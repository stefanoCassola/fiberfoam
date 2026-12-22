#!/usr/bin/env python3
"""Turn raw Overture/OSM geodata + elevation tiles into data/world.json.

usage: build_world.py RAW_DIR OUT_JSON      (needs: numpy, pillow, shapely)
Local frame: metres, x = east, z = south, origin near the A6 junction.
"""
import base64, collections, json, math, random, sys
import numpy as np
from PIL import Image
from shapely import affinity
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree

RAW, OUT = sys.argv[1], sys.argv[2]
LON0, LAT0 = 8.0665, 49.5305
KX = 111412.84 * math.cos(math.radians(LAT0)) - 93.5 * math.cos(math.radians(3 * LAT0))
KY = 111132.95 - 559.85 * math.cos(math.radians(2 * LAT0))
X0, X1, Z0, Z1, CELL = -1408, 1408, -2048, 1920, 8
AREA = box(X0, Z0, X1, Z1)
load = lambda t: json.load(open(f'{RAW}/{t}.geojson'))['features']
P = lambda c: ((c[0] - LON0) * KX, (LAT0 - c[1]) * KY)


def loc(g):
    import shapely
    return shapely.transform(g, lambda a: np.column_stack([(a[:, 0] - LON0) * KX, (LAT0 - a[:, 1]) * KY]))


def polys(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polys(q)]


def nm(p): return (p.get('names') or {}).get('primary')


def plain(o):
    return o.item() if hasattr(o, 'item') else str(o)


def flat(pts, k=10):
    """delta coded integer list (1/k m)"""
    out, lx, lz = [], 0, 0
    for x, z in pts:
        ix, iz = round(x * k), round(z * k); out += [ix - lx, iz - lz]; lx, lz = ix, iz
    return out


# ------------------------------------------------------------------ terrain
def dem():
    n = 2 ** 14; T = np.zeros((5 * 256, 4 * 256), np.float32)
    for x in range(4):
        for y in range(5):
            a = np.asarray(Image.open(f'{RAW}/dem/{8557 + x}-{5587 + y}.png').convert('RGB')).astype(np.float32)
            T[y * 256:y * 256 + 256, x * 256:x * 256 + 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    for _ in range(3):  # soften DEM stair steps
        p = np.pad(T, 1, 'edge'); T = (p[1:-1, 1:-1] * 4 + p[:-2, 1:-1] * 2 + p[2:, 1:-1] * 2 + p[1:-1, :-2] * 2 + p[1:-1, 2:] * 2 + p[:-2, :-2] + p[2:, 2:] + p[:-2, 2:] + p[2:, :-2]) / 16

    def at(x, z):
        lon, lat = LON0 + x / KX, LAT0 - z / KY
        u = ((lon + 180) / 360 * n - 8557) * 256 - .5
        v = ((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n - 5587) * 256 - .5
        i, j = int(u), int(v); a, b = u - i, v - j
        return (T[j, i] * (1 - a) + T[j, i + 1] * a) * (1 - b) + (T[j + 1, i] * (1 - a) + T[j + 1, i + 1] * a) * b
    nx, nz = (X1 - X0) // CELL + 1, (Z1 - Z0) // CELL + 1
    return np.array([[at(X0 + i * CELL, Z0 + j * CELL) for i in range(nx)] for j in range(nz)], np.float32)


H = dem(); HB = float(np.floor(H.min())) - 4; H -= HB
NZ, NX = H.shape


def hat(x, z):
    u = min(max((x - X0) / CELL, 0), NX - 1.001); v = min(max((z - Z0) / CELL, 0), NZ - 1.001)
    i, j = int(u), int(v); a, b = u - i, v - j
    return float((H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b)


# ------------------------------------------------------------------ roads
CLS = ['motorway', 'motorway_link', 'primary', 'secondary', 'tertiary', 'residential', 'living_street', 'service', 'parking', 'track', 'path', 'footway', 'steps', 'rail']
WID = dict(motorway=11.5, motorway_link=5.5, primary=7.5, secondary=7, tertiary=6.5, residential=5.6, living_street=5, service=4, parking=5, track=2.8, path=1.4, footway=1.9, steps=2.2, rail=3)
names, nidx = [], {}


def nid(s):
    if not s: return -1
    if s not in nidx: nidx[s] = len(names); names.append(s)
    return nidx[s]


segs = []
for f in load('segment'):
    p = f['properties']; c, sub = p.get('class'), p.get('subclass')
    if p['subtype'] == 'rail': c = 'rail'
    elif c == 'motorway' and sub == 'link': c = 'motorway_link'
    elif c == 'service' and sub == 'parking_aisle': c = 'parking'
    elif c == 'unclassified': c = 'residential'
    elif c in ('unknown', 'cycleway', 'pedestrian', 'bridleway', None): c = 'path' if c != 'pedestrian' else 'living_street'
    g = loc(shape(f['geometry']))
    if not g.intersects(AREA): continue
    fl = [r for r in (p.get('road_flags') or [])]
    one = any(a.get('access_type') == 'denied' and (a.get('when') or {}).get('heading') == 'backward' and not (a.get('when') or {}).get('mode') for a in (p.get('access_restrictions') or []))
    sp = 0
    for s in (p.get('speed_limits') or []):
        if s.get('max_speed') and not (s.get('when') or {}).get('during'): sp = max(sp, s['max_speed']['value'])
    segs.append(dict(c=c, g=g, name=nm(p), one=one, sp=sp, con=p.get('connectors') or [], fl=fl))
use = collections.Counter()
for s in segs:
    for k in s['con']: use[k['connector_id']] += 1
nodes, nindex, edges = [], {}, []


def cut(g, a, b):
    from shapely.ops import substring
    return substring(g, a, b, normalized=True)


for s in segs:
    L = s['g'].length
    ks = [(k['at'], k['connector_id']) for k in s['con'] if k['at'] in (0, 1) or use[k['connector_id']] > 1]
    if not ks: ks = [(0, id(s)), (1, id(s) + 1)]
    ks = sorted(ks); ks[0] = (0, ks[0][1]); ks[-1] = (1, ks[-1][1])
    for (a, ka), (b, kb) in zip(ks, ks[1:]):
        if (b - a) * L < .4: continue
        g = cut(s['g'], a, b)
        if not g.intersects(AREA): continue
        g2 = g.simplify(.25); br = 0
        for r in s['fl']:
            if 'is_bridge' in (r.get('values') or []):
                x = r.get('between') or [0, 1]
                if x[0] < b and x[1] > a: br = 1
        ids = []
        for k, q in ((ka, g.coords[0]), (kb, g.coords[-1])):
            if k not in nindex: nindex[k] = len(nodes); nodes.append((q[0], q[1]))
            ids.append(nindex[k])
        edges.append(dict(c=s['c'], g=g2, name=s['name'], one=s['one'], sp=s['sp'], n=ids, br=br, seg=s))
print('edges', len(edges), 'nodes', len(nodes))

# --- motorway: smooth its long profile into the terrain, cut it below the overpasses
gx, gz = np.meshgrid(np.arange(NX) * CELL + X0, np.arange(NZ) * CELL + Z0)
mw = [e for e in edges if e['c'] == 'motorway']
mwu = unary_union([e['g'] for e in mw])


def carve(line, half, fade, fn):
    """blend terrain near a line toward fn(distance along line)"""
    x0, z0, x1, z1 = line.buffer(half + fade).bounds
    for j in range(max(0, int((z0 - Z0) // CELL)), min(NZ, int((z1 - Z0) // CELL) + 2)):
        for i in range(max(0, int((x0 - X0) // CELL)), min(NX, int((x1 - X0) // CELL) + 2)):
            q = Point(X0 + i * CELL, Z0 + j * CELL); d = line.distance(q)
            if d < half + fade:
                w = 1 if d <= half else 1 - (d - half) / fade
                w = w * w * (3 - 2 * w); H[j, i] += (fn(line.project(q)) - H[j, i]) * w


# merge the two carriageways into one centre line sampled west->east
xs = np.arange(X0 - 20, X1 + 21, 16.); mid = []
for x in xs:
    hit = mwu.intersection(LineString([(x, Z0), (x, Z1)]))
    zz = [q.y for q in (hit.geoms if hasattr(hit, 'geoms') else [hit]) if q.geom_type == 'Point']
    if zz: mid.append((x, (min(zz) + max(zz)) / 2))
MID = LineString(mid); smp = np.arange(0, MID.length, 10.)
prof = np.array([hat(*MID.interpolate(d).coords[0]) for d in smp])
k = np.exp(-(np.arange(-24, 25) / 10.) ** 2); k /= k.sum(); prof = np.convolve(np.pad(prof, 24, 'edge'), k, 'valid')
bridges = []
over = [e for e in edges if e['br'] and e['c'] in ('primary', 'track', 'path', 'service') and e['g'].distance(MID) < 1]
done = []
for e in over:
    d = MID.project(e['g'].intersection(MID).centroid)
    if e['c'] == 'primary' and all(abs(d - q) > 20 for q in done): prof -= 3.4 * np.exp(-((smp - d) / 95) ** 2); done.append(d)
    print('overpass', e['c'], [round(v) for v in e['g'].intersection(MID).centroid.coords[0]])
carve(MID, 24, 34, lambda d: float(np.interp(d, smp, prof)))

# decks: straight run across the motorway corridor, approaches ramped up in the terrain
for e in over:
    g = e['g']; c = g.project(g.intersection(MID).centroid); half = 27
    base = float(np.interp(MID.project(g.intersection(MID).centroid), smp, prof)) + 6.6
    w = WID[e['c']]
    # find whole chain length available
    a, b = max(0, c - half), min(g.length, c + half)
    ha = hat(*g.interpolate(max(0, a - 40)).coords[0]); hb = hat(*g.interpolate(min(g.length, b + 40)).coords[0])
    for side, (s, t) in (('a', (a, max(0, a - 70))), ('b', (b, min(g.length, b + 70)))):
        if abs(s - t) < 3: continue
        ln = cut(g, min(s, t) / g.length, max(s, t) / g.length)
        end = hat(*g.interpolate(t).coords[0]); LL = ln.length
        if side == 'a': fn = lambda d, end=end, LL=LL: base + (end - base) * (1 - (d / LL)) ** 1.0 if d < LL else base
        else: fn = lambda d, end=end, LL=LL: base + (end - base) * (d / LL)
        carve(ln, w / 2 + 3.5, 13, lambda d, fn=fn: max(fn(d), 0))
    deck = cut(g, max(0, a - 6) / g.length, min(g.length, b + 6) / g.length)
    bridges.append([round(w + (2.4 if e['c'] == 'primary' else 1), 1), round(base * 100), flat(deck.coords)])
# keep the carriageway itself clear after the ramps were raised
carve(MID, 17, 6, lambda d: float(np.interp(d, smp, prof)))
# light smoothing under every paved road so cars do not bounce
for e in edges:
    if e['c'] in ('primary', 'secondary', 'tertiary', 'residential', 'living_street') and not e['br'] and e['g'].distance(MID) > 45 and e['g'].length > 30:
        s = np.arange(0, e['g'].length + 10, 10.); q = np.array([hat(*e['g'].interpolate(v).coords[0]) for v in s])
        qq = np.convolve(np.pad(q, 3, 'edge'), np.ones(7) / 7, 'valid')
        carve(e['g'], 4, 10, lambda d, s=s, qq=qq: float(np.interp(d, s, qq)))

# ------------------------------------------------------------------ water
water = []
for f in load('water'):
    g = loc(shape(f['geometry'])); p = f['properties']; k = p['class']
    if g.geom_type in ('Polygon', 'MultiPolygon') and g.intersects(AREA) and k != 'wastewater':
        for q in polys(g.intersection(AREA)):
            q = q.simplify(.5)
            if q.area < 20: continue
            lvl = min(hat(*c) for c in q.exterior.coords) - (.25 if k == 'swimming_pool' else .5)
            if k != 'swimming_pool':
                x0, z0, x1, z1 = q.bounds
                for j in range(max(0, int((z0 - Z0) // CELL)), min(NZ, int((z1 - Z0) // CELL) + 2)):
                    for i in range(max(0, int((x0 - X0) // CELL)), min(NX, int((x1 - X0) // CELL) + 2)):
                        pt = Point(X0 + i * CELL, Z0 + j * CELL)
                        if q.contains(pt): H[j, i] = min(H[j, i], lvl - min(2.2, .5 + q.exterior.distance(pt) * .25))
            water.append([1 if k == 'swimming_pool' else 0, round(lvl * 100), nid(nm(p)), flat(q.exterior.coords[:-1])])
streams = [flat(loc(shape(f['geometry'])).simplify(.8).coords) for f in load('water') if f['geometry']['type'] == 'LineString' and loc(shape(f['geometry'])).intersects(AREA)]

# ------------------------------------------------------------------ land
LK = dict(farmland=1, meadow=2, grass=2, grassland=2, vineyard=3, orchard=4, garden=5, allotments=5, forest=6, wood=6, scrub=7, residential=8, industrial=9, commercial=9, retail=9, works=9, farmyard=10,
          quarry=11, landfill=11, cemetery=12, grave_yard=12, pitch=13, playground=14, school=15, kindergarten=15, water_park=16, recreation_ground=2, park=2, plant_nursery=5, camp_site=2, sand=11, parking=17, wetland=7)
land = []
for t in ('land_use', 'land', 'infrastructure'):
    for f in load(t):
        k = LK.get(f['properties'].get('class'))
        if not k or f['geometry']['type'] not in ('Polygon', 'MultiPolygon'): continue
        g = loc(shape(f['geometry']))
        if not g.intersects(AREA): continue
        for q in polys(g.buffer(0).intersection(AREA)):
            a = q.area; q = q.simplify(1.2 if a > 4000 else .4)
            for r in polys(q):
                if r.area > 25: land.append((k, r.area, r, nm(f['properties'])))
land.sort(key=lambda r: (r[0] == 17, r[0] in (13, 14, 16), -r[1]))

# ------------------------------------------------------------------ addresses + buildings
adr = []
for f in load('address'):
    p = f['properties']; lv = p['address_levels'][-1]['value'] if p.get('address_levels') else ''
    x, z = P(f['geometry']['coordinates'])
    if X0 < x < X1 and Z0 < z < Z1: adr.append((x, z, p['street'], p['number'], lv))
print('addresses in area', len(adr), collections.Counter(a[4] for a in adr))
B = []
for f in load('building'):
    p = f['properties']; g = loc(shape(f['geometry']))
    for q in polys(g):
        q = q.simplify(.25)
        if q.geom_type != 'Polygon' or q.area < 7 or not AREA.contains(q.centroid): continue
        q = Polygon([c for c in q.exterior.coords]).buffer(0)
        if q.geom_type != 'Polygon': continue
        if q.exterior.is_ccw: q = Polygon(list(q.exterior.coords)[::-1])
        B.append(dict(g=q, c=p.get('class') or '', st=p.get('subtype') or '', h=p.get('height'), fl=p.get('num_floors'), name=nm(p), a=None, poi=None))
tree = STRtree([b['g'] for b in B])
for x, z, st, no, lv in adr:
    pt = Point(x, z); best, bd = None, 14
    for i in tree.query(pt.buffer(14)):
        b = B[i]; d = b['g'].distance(pt) + (4 if b['g'].area < 45 else 0)
        if b['a']: d += 3
        if d < bd: best, bd = b, d
    if best is not None and not best['a']: best['a'] = (st, no, lv)
print('buildings', len(B), 'with address', sum(1 for b in B if b['a']))

OLD = {'Hauptstraße', 'Obergasse', 'Backgasse', 'Schloßgasse', 'Kirchengasse', 'Pfarrgasse', 'Bahnhofstraße', 'Mittelhaide', 'Staufergasse', 'Hirtenweg', 'Dautengasse', 'Kirchenstraße', 'Villastraße', 'Carlsberger Straße', 'Speyerer Straße', 'Hettenleidelheimer Straße', 'Poststraße'}
drive = [e for e in edges if e['c'] in ('primary', 'secondary', 'tertiary', 'residential', 'living_street', 'service')]
dtree = STRtree([e['g'] for e in drive])
otree = STRtree([e['g'] for e in edges if e['name'] in OLD])


def rects(poly):
    """cover a mostly rectilinear footprint with a few overlapping rectangles"""
    mr = poly.minimum_rotated_rectangle; c = list(mr.exterior.coords)
    e = max(((math.dist(c[i], c[i + 1]), i) for i in range(2)))[1]
    ang = math.atan2(c[e + 1][1] - c[e][1], c[e + 1][0] - c[e][0]); ctr = poly.centroid
    r = affinity.rotate(poly, -ang, origin=ctr, use_radians=True)

    def mk(x0, z0, x1, z1):
        m = affinity.rotate(Point((x0 + x1) / 2, (z0 + z1) / 2), ang, origin=ctr, use_radians=True); w, d = x1 - x0, z1 - z0
        return (m.x, m.y, w, d, ang) if w >= d else (m.x, m.y, d, w, ang + math.pi / 2)
    bx = r.bounds
    if r.area / box(*bx).area > .9 or len(r.exterior.coords) < 6 or r.area < 40: return [mk(*bx)]

    def cuts(v):
        v = sorted(v); o = [v[0]]
        for q in v[1:]:
            if q - o[-1] > .9: o.append(q)
        return o
    xs, zs = cuts([p[0] for p in r.exterior.coords]), cuts([p[1] for p in r.exterior.coords])
    if len(xs) > 14 or len(zs) > 14 or len(xs) < 2 or len(zs) < 2: return [mk(*bx)]
    ins = [[box(xs[i], zs[j], xs[i + 1], zs[j + 1]).intersection(r).area > .6 * (xs[i + 1] - xs[i]) * (zs[j + 1] - zs[j]) for i in range(len(xs) - 1)] for j in range(len(zs) - 1)]
    cov = [[not c for c in row] for row in ins]; out = []
    for _ in range(4):
        best = None
        for i in range(len(xs) - 1):
            for i2 in range(i, len(xs) - 1):
                for j in range(len(zs) - 1):
                    for j2 in range(j, len(zs) - 1):
                        if all(ins[b][a] for b in range(j, j2 + 1) for a in range(i, i2 + 1)):
                            new = sum((xs[a + 1] - xs[a]) * (zs[b + 1] - zs[b]) for b in range(j, j2 + 1) for a in range(i, i2 + 1) if not cov[b][a])
                            tot = (xs[i2 + 1] - xs[i]) * (zs[j2 + 1] - zs[j])
                            if new > 6 and (best is None or new + tot * .15 > best[0]): best = (new + tot * .15, i, i2, j, j2)
        if not best: break
        _, i, i2, j, j2 = best
        for b in range(j, j2 + 1):
            for a in range(i, i2 + 1): cov[b][a] = True
        q = (xs[i], zs[j], xs[i2 + 1], zs[j2 + 1])
        if min(q[2] - q[0], q[3] - q[1]) > 1.6: out.append(mk(*q))
    return out or [mk(*bx)]


# ------------------------------------------------------------------ places you can walk into
# key, how to find the footprint: OSM name | (street, number, place) | (lon, lat)
POI = [
    ('markt', 'REWE'), ('pfennig', 'Penny'), ('bruddo', 'Netto Marken-Discount'), ('tanke', (8.06590, 49.53166)), ('raststop', (8.07166, 49.52758)), ('rasttanke', (8.07341, 49.52740)),
    ('runkel', ('Tiefenthaler Straße', '6', 'Hettenleidelheim')), ('wasserdorm', 'Gemeindehalle'), ('schoppe', ('Leininger Straße', '1', 'Wattenheim')),
    ('stpeter', 'St. Peter'), ('stalban', 'St. Alban'), ('protkirche', 'Protestantische Kirche Wattenheim'), ('evkirche', 'Evangelische Kirche'),
    ('rathaus', 'Verbandsgemeinde Leiningerland Außenstelle Hettenleidelheim'), ('gutheil', 'Festhalle Gut-Heil'), ('jahnhalle', 'Jahnhalle'), ('bergbau', 'Bergbaumuseum Tongrube Riegelstein'),
    ('museum', ('Hauptstraße', '42', 'Hettenleidelheim')), ('feuerwehr', (8.06517, 49.53109)), ('apotheke', ('Hauptstraße', '27A', 'Hettenleidelheim')),
    ('baecker', ('Hauptstraße', '48', 'Hettenleidelheim')), ('kass', ('Hauptstraße', '43', 'Hettenleidelheim')), ('spielhoelle', ('Hauptstraße', '55', 'Hettenleidelheim')),
    ('doener', ('Brunnenwiesenstraße', '21', 'Hettenleidelheim')), ('taverna', ('Hauptstraße', '26', 'Hettenleidelheim')), ('pizza', ('Hauptstraße', '44', 'Hettenleidelheim')),
    ('friseur', ('Mittelhaide', '1', 'Hettenleidelheim')), ('blumen', ('Mittelhaide', '5', 'Hettenleidelheim')), ('kiosk', ('Hauptstraße', '40', 'Hettenleidelheim')), ('buecherei', 'kath.Bücherei'),
    ('klamotte', ('Staufergasse', '2', 'Wattenheim')), ('getraenke', ('Hauptstraße', '49', 'Wattenheim')), ('metzger', ('Hauptstraße', '62', 'Wattenheim')), ('kasswatt', ('Hauptstraße', '87', 'Wattenheim')),
    ('schrauber', ('Lochberg', '17', 'Wattenheim')), ('zweirad', ('Turnhallenstraße', '21', 'Hettenleidelheim')), ('bahnhof', (8.07608, 49.54110)), ('hanfverein', ('Schamottestraße', '2', 'Hettenleidelheim')),
    ('praxis', ('Hauptstraße', '20', 'Hettenleidelheim')), ('autohaus', 'Opel Roth'), ('meisterei', 'Autobahnmeisterei'), ('fischer', 'Fischerverein Forelle e.V.'),
]
pois = {}
for key, how in POI:
    b = None
    if isinstance(how, str): b = next((q for q in B if q['name'] == how), None)
    elif isinstance(how[0], str):
        hit = [a for a in adr if a[2] == how[0] and a[3].upper() == how[1] and a[4] == how[2]] or [a for a in adr if a[2] == how[0] and a[4] == how[2] and a[3].upper().startswith(how[1])]
        if hit:
            pt = Point(hit[0][0], hit[0][1]); c = [(q['g'].distance(pt) + (5 if q['g'].area < 45 else 0) + (50 if q['poi'] else 0), i) for i, q in enumerate(B)]; b = B[min(c)[1]]
    else:
        pt = Point(*P(how)); c = [(q['g'].distance(pt) + (12 if q['g'].area < 45 or q['c'] == 'roof' else 0) + (50 if q['poi'] else 0), i) for i, q in enumerate(B)]; b = B[min(c)[1]]
    if b is None: print('MISSING', key, how); continue
    b['poi'] = key; mr = b['g'].minimum_rotated_rectangle; c = list(mr.exterior.coords)
    print(f"{key:12} area {b['g'].area:6.0f}  {math.dist(c[0], c[1]):.0f}x{math.dist(c[1], c[2]):.0f}  n={len(b['g'].exterior.coords) - 1} at {b['g'].centroid.x:.0f},{b['g'].centroid.y:.0f} {b['a']} {b['name']} {b['c']}")

# entrances facing the car park (ATM, parking and driveway positions in the map data)
DOOR = dict(markt=(57.5, -77), tanke=(-35, -133), rasttanke=None, pfennig=(-76, -22), bruddo=(798, -1115), feuerwehr=(-83, -60)); DOOR = {k: v for k, v in DOOR.items() if v}
# ------------------------------------------------------------------ emit buildings
out_b, lst = [], []
KIND = dict(roof=1, garages=2, garage=2, shed=3, industrial=4, supermarket=4, retail=4, church=5, chapel=5, greenhouse=6, hut=3, shelter=1, farm_auxiliary=7)
for b in B:
    g = b['g']; ctr = g.centroid; area = g.area; rnd = random.Random(int(ctr.x * 7 + ctr.y * 13)); kind = KIND.get(b['c'], 0)
    if b['poi'] in ('stpeter', 'stalban', 'protkirche', 'evkirche'): kind = 5
    if not kind and not b['a'] and not b['poi']: kind = 3 if area < 30 else (2 if area < 58 else 7)
    if kind == 7 and area > 420: kind = 4
    hm = b['h'] or 0
    if kind == 5: eave = 7.5
    elif kind == 4: eave = max(4.6, min(8, hm or 5))
    elif kind == 1: eave = 2.6 if area < 120 else 5
    elif kind in (2, 3): eave = 2.35 if kind == 3 else 2.6
    elif kind == 7: eave = 4.2 if area > 110 else 3
    elif kind == 6: eave = 2.5
    else:
        fl = b['fl'] or (2 if (hm >= 4.2 if hm else rnd.random() < .62) else 1)
        if b['c'] == 'apartments' or (area > 260 and hm > 5.5): fl = 3
        eave = .45 + 2.85 * fl + (.6 if rnd.random() < .3 else 0)
    rs = rects(g); near = [drive[i] for i in dtree.query(ctr.buffer(70))]
    if b['poi'] and not near: near = [e for e in edges if e['c'] != 'rail' and e['g'].distance(ctr) < 150]
    rd = min(near, key=lambda e: e['g'].distance(ctr) + (8 if e['c'] == 'service' else 0), default=None)
    old = 1 if any(True for i in otree.query(ctr.buffer(45))) and min((otree.geometries[i].distance(ctr) for i in otree.query(ctr.buffer(45))), default=99) < 34 else 0
    roof = 0  # 0 gable, 1 flat, 2 hip, 3 shed
    if kind == 4 or area > 700: roof = 1 if (area > 500 or rnd.random() < .5) and kind != 5 else 0
    elif kind == 1: roof = 1
    elif kind == 2: roof = 1 if rnd.random() < .6 else 0
    elif kind == 3: roof = 3
    elif kind == 0 and not old and len(rs) == 1 and rnd.random() < .16: roof = 2
    if kind == 0 and not old and area > 90 and rnd.random() < .05: roof = 1
    roof = dict(pfennig=2, tanke=1).get(b['poi'], roof)  # seen on the satellite picture: tiled roof / flat roof
    eave = dict(markt=6.4, pfennig=3.9, bruddo=5.2, tanke=4.2, feuerwehr=6.2).get(b['poi'], eave)
    if len(rs) == 1 and rs[0][2] / rs[0][3] < 1.18 and rd is not None and roof == 0:  # near square: ridge parallel to street
        x, z, w, d, a = rs[0]; s = rd['g'].project(ctr); p0, p1 = rd['g'].interpolate(max(0, s - 2)), rd['g'].interpolate(s + 2); ra = math.atan2(p1.y - p0.y, p1.x - p0.x)
        if abs(math.cos(a - ra)) < .7: rs = [(x, z, d, w, a + math.pi / 2)]
    # door: longest-ish wall that faces the street
    pts = list(g.exterior.coords)[:-1]; n = len(pts); door = [-1, 0]
    if (b['a'] or b['poi'] or kind in (2, 7)) and rd is not None:
        best = -1e9
        q = rd['g'].interpolate(rd['g'].project(ctr))
        for i in range(n):
            a, c = pts[i], pts[(i + 1) % n]; L = math.dist(a, c)
            if L < (2.2 if not b['poi'] else 3): continue
            m = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2); nx, nz = (c[1] - a[1]) / L, -(c[0] - a[0]) / L
            if g.contains(Point(m[0] + nx * .3, m[1] + nz * .3)): nx, nz = -nx, -nz
            v = Point(q.x - m[0], q.y - m[1]); dd = math.hypot(v.x, v.y) + 1e-6; face = (v.x * nx + v.y * nz) / dd
            blocked = any(B[k]['g'] is not g and B[k]['g'].distance(Point(m[0] + nx * 1.2, m[1] + nz * 1.2)) < .7 for k in tree.query(Point(m[0] + nx * 1.2, m[1] + nz * 1.2).buffer(1)))
            sc = face * 6 - dd * .25 + min(L, 9) * .35 - (30 if blocked else 0)
            if sc > best: best = sc; door = [i, .5 if b['poi'] or kind == 2 else [.3, .5, .7][rnd.randrange(3)]]
    if b['poi'] in DOOR:  # entrances that are known from the map: nearest wall point wins
        q = Point(*DOOR[b['poi']]); best = min(range(n), key=lambda i: LineString([pts[i], pts[(i + 1) % n]]).distance(q)); ln = LineString([pts[best], pts[(best + 1) % n]]); door = [best, ln.project(q) / ln.length]
    base = min(hat(*c) for c in pts); top = max(hat(*c) for c in pts)
    floor = hat(*[(pts[door[0]][k] * (1 - door[1]) + pts[(door[0] + 1) % n][k] * door[1]) for k in (0, 1)]) if door[0] >= 0 else top
    if b['poi']: lst.append((g, floor))
    b.update(kind=kind)
    st, no = (nid(b['a'][0]), b['a'][1]) if b['a'] else (-1, '')
    row = [kind, roof, old, round(eave * 10), st, no, door[0], round(door[1] * 100), b['poi'] or '', flat(pts)]
    row.append([round(v * 10) if i < 4 else round(v * 1000) for r in rs for i, v in enumerate(r)] if roof != 1 else [])
    out_b.append((ctr.x, ctr.y, row))
# level the ground below enterable buildings so floors are flat
for g, fl in lst:
    x0, z0, x1, z1 = g.buffer(9).bounds
    for j in range(int((z0 - Z0) // CELL), int((z1 - Z0) // CELL) + 2):
        for i in range(int((x0 - X0) // CELL), int((x1 - X0) // CELL) + 2):
            if 0 <= i < NX and 0 <= j < NZ and g.distance(Point(X0 + i * CELL, Z0 + j * CELL)) < 11.5: H[j, i] = fl
out_b.sort(key=lambda r: ((r[1] - Z0) // 128, (r[0] - X0) // 128))

# ------------------------------------------------------------------ signs, trees, misc points
bun = unary_union([b['g'] for b in B]); bt = STRtree([b['g'] for b in B])
free = lambda x, z, r=.6: not any(B[i]['g'].distance(Point(x, z)) < r for i in bt.query(Point(x, z).buffer(r)))
rt = STRtree([e['g'] for e in edges if e['c'] not in ('path', 'footway', 'steps', 'track', 'rail')]); rte = [e for e in edges if e['c'] not in ('path', 'footway', 'steps', 'track', 'rail')]
offroad = lambda x, z, m=.8: not any(rte[i]['g'].distance(Point(x, z)) < WID[rte[i]['c']] / 2 + m for i in rt.query(Point(x, z).buffer(9)))
inc = collections.defaultdict(list)
for e in edges:
    if e['name'] and e['c'] in ('primary', 'secondary', 'tertiary', 'residential', 'living_street', 'service'):
        inc[e['n'][0]].append((e, e['g'], 0)); inc[e['n'][1]].append((e, e['g'], 1))
signs = []
for n, L in inc.items():
    if len({e['name'] for e, _, _ in L}) < 2: continue
    done = set(); posts = []
    for e, g, end in L:
        if e['name'] in done or g.length < 6: continue
        done.add(e['name']); s = 7 if end == 0 else g.length - 7
        if g.length < 10: s = g.length / 2
        a, b2 = g.interpolate(max(0, s - 1)), g.interpolate(min(g.length, s + 1)); dx, dz = b2.x - a.x, b2.y - a.y; l = math.hypot(dx, dz) or 1; dx, dz = dx / l, dz / l
        for sd in (1, -1, 1.5, -1.5):
            o = (WID[e['c']] / 2 + 1.1) * sd; x, z = (a.x + b2.x) / 2 - dz * o, (a.y + b2.y) / 2 + dx * o
            if free(x, z, .4) and offroad(x, z, .4): signs += [round(x * 10), round(z * 10), round(math.atan2(dz, dx) * 100), nid(e['name'])]; break
pts_out = collections.defaultdict(list)
for f in load('infrastructure'):
    p = f['properties']; k = p['class']
    if f['geometry']['type'] == 'Point' and k in ('bench', 'bus_stop', 'post_box', 'fire_hydrant', 'power_pole', 'vending_machine', 'fountain', 'communication_tower', 'mobile_phone_tower', 'charging_station', 'atm', 'recycling', 'waste_basket', 'information'):
        x, z = P(f['geometry']['coordinates'])
        if X0 < x < X1 and Z0 < z < Z1: pts_out[k] += [round(x * 10), round(z * 10)]
for f in load('land'):
    if f['properties']['class'] == 'tree':
        x, z = P(f['geometry']['coordinates'])
        if X0 < x < X1 and Z0 < z < Z1: pts_out['tree'] += [round(x * 10), round(z * 10)]
    elif f['properties']['class'] == 'tree_row':
        g = loc(shape(f['geometry']))
        for d in np.arange(0, g.length, 9): q = g.interpolate(d); pts_out['tree'] += [round(q.x * 10), round(q.y * 10)]

Hq = np.round(H * 25).astype(np.int32); D = Hq.copy(); D[:, 1:] = Hq[:, 1:] - Hq[:, :-1]; D[1:, 0] = Hq[1:, 0] - Hq[:-1, 0]
print('delta range', D.min(), D.max(), 'height', H.min(), H.max(), 'base', HB)
ov = [(j * NX + i, int(D[j, i])) for j, i in zip(*np.where((D > 127) | (D < -128)))]
D8 = np.clip(D, -128, 127).astype(np.int8)
world = dict(
    v=1, x0=X0, x1=X1, z0=Z0, z1=Z1, cell=CELL, nx=NX, nz=NZ, hbase=HB, hscale=25, hover=[v for o in ov for v in o], names=names, cls=CLS, wid=[WID[c] for c in CLS],
    nodes=[round(v * 10) for n in nodes for v in n],
    edges=[[CLS.index(e['c']), nid(e['name']), (1 if e['one'] else 0) | (2 if e['br'] else 0), e['sp'], e['n'][0], e['n'][1], flat(e['g'].coords)] for e in edges],
    bridges=bridges, water=water, streams=streams, land=[[k, nid(n), flat(q.exterior.coords[:-1])] + [flat(r.coords[:-1]) for r in q.interiors if Polygon(r).area > 60] for k, a, q, n in land],
    signs=signs, pts=pts_out, buildings=[r[2] for r in out_b],
    attribution='© OpenStreetMap contributors (ODbL), Overture Maps Foundation; Adressen © GeoBasis-DE / LVermGeoRP (DL-DE/BY-2.0); terrain: AWS Terrain Tiles (EU-DEM, SRTM)')
world['height'] = base64.b64encode(D8.tobytes()).decode()
s = '{\n' + ',\n'.join(json.dumps(k) + ':' + (json.dumps(v, ensure_ascii=False, separators=(',', ':'), default=plain) if k != 'buildings' else '[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':'), default=plain) for r in v) + '\n]') for k, v in world.items()) + '\n}\n'
open(OUT, 'w').write(s)
print('bytes', len(s), 'names', len(names), 'signs', len(signs) // 4, 'land', len(land), 'bridges', len(bridges), {k: len(v) // 2 for k, v in pts_out.items()})
for k in ('edges', 'buildings', 'land', 'height', 'nodes'): print(k, len(json.dumps(world[k], separators=(',', ':'), default=plain)))
