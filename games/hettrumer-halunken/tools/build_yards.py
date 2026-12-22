#!/usr/bin/env python3
"""Surveys what lies in front of and around the houses, from the official 20 cm aerial photo and the measured surface.

usage: build_yards.py RLP_DIR DOP20_DIR WORLD_JSON ASSETS_DIR [debug x,z ...]
Writes assets/yards.json: surface areas (asphalt, paving, gravel, lawn, bed), edges (walls, low walls, kerbs) and parked cars."""
import base64, json, os, subprocess, sys
import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rlp
RLP, DOP, WORLD, OUT = sys.argv[1:5]; w = json.load(open(WORLD)); X0, Z0 = w['x0'], w['z0']; C, R, MG = 128, .25, 14
dgm, dom = rlp.grid(RLP, 'dgm1'), rlp.grid(RLP, 'dom1'); cum = lambda a: np.array(a, float).reshape(-1, 2).cumsum(0) / 10
BLD = [cum(r[9]) for r in w['buildings']]; BC = np.array([b.mean(0) for b in BLD]); EDG = [(e[0], w['wid'][e[0]] if e[0] < len(w['wid']) else 4, cum(e[6])) for e in w['edges']]
ASPHALT, PAVING, GRAVEL, LAWN, BED = range(5)


def kernel(an):
    """a car seen from above: inside of a 4.3 x 1.8 m box minus the rim around it"""
    r = np.arange(-14, 15) * R; x, y = np.meshgrid(r, r); u, v = x * np.cos(an) + y * np.sin(an), -x * np.sin(an) + y * np.cos(an); i = (abs(u) < 2.15) & (abs(v) < .9); o = (abs(u) < 2.9) & (abs(v) < 1.6) & ~((abs(u) < 2.4) & (abs(v) < 1.1)); return (i / i.sum() - o / o.sum()).astype('float32')


KER = [kernel(i * np.pi / 20) for i in range(20)]
disk = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)); _t = {}


def tile(a, b):
    """400 m square of the photo, 2000 x 2000 pixels, fetched once"""
    if (a, b) not in _t:
        f = f'{DOP}/{a}_{b}.jpg'
        if not os.path.exists(f) or open(f, 'rb').read()[-2:] != b'\xff\xd9': subprocess.run(['curl', '-sS', '--retry', '3', '-o', f, f'https://geo4.service24.rlp.de/wms/rp_dop20.fcgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=rp_dop20&STYLES=&SRS=EPSG:25832&BBOX={a * 400},{b * 400},{a * 400 + 400},{b * 400 + 400}&WIDTH=2000&HEIGHT=2000&FORMAT=image/jpeg'], check=True)
        _t[a, b] = np.asarray(Image.open(f).convert('RGB'))
    return _t[a, b]


def photo(x, z):
    e, n = rlp.to_utm(x, z); out = np.zeros((*x.shape, 3), 'uint8'); A, B = (e // 400).astype(int), (n // 400).astype(int)
    for k in np.unique(A * 100000 + B):
        a, b = int(k) // 100000, int(k) % 100000; m = (A == a) & (B == b); out[m] = tile(a, b)[np.clip(((b * 400 + 400 - n[m]) * 5).astype(int), 0, 1999), np.clip(((e[m] - a * 400) * 5).astype(int), 0, 1999)]
    return out


def shade():
    """how much darker each colour gets in the shade, from sunny and shaded asphalt"""
    P = []
    for c, wd, p in EDG:
        if 3 <= c <= 5: P += [p[i] + (p[i + 1] - p[i]) * t for i in range(len(p) - 1) for t in np.arange(0, 1, .7 / max(1, np.hypot(*(p[i + 1] - p[i]))))]
    P = np.array(P); P = P[[np.abs(BC - q).max(1).min() < 25 for q in P]]; c = photo(P[:, 0], P[:, 1]).astype('float32'); L = c.mean(-1); lit, dark = c[(L > 105) & (L < 175)], c[(L < 72) & (c[:, 2] > c[:, 0] * .95)]
    k = np.median(lit, 0) / np.median(dark, 0); print('shade gain', k.round(2), 'asphalt', np.median(lit.mean(-1))); return k.astype('float32'), float(np.median(lit.mean(-1)))


def survey(cx, cz, dbg=False):
    x0, z0 = X0 + cx * C - MG, Z0 + cz * C - MG; n = int((C + 2 * MG) / R); xs, zs = np.meshgrid(x0 + (np.arange(n) + .5) * R, z0 + (np.arange(n) + .5) * R); im = photo(xs, zs); h = np.clip(dom(xs, zs) - dgm(xs, zs), 0, 40).astype('float32')
    px = lambda p: np.round((np.asarray(p) - [x0, z0]) / R * 8).astype(np.int32); near = lambda p, m=0: (p[:, 0].max() > x0 - m) & (p[:, 0].min() < x0 + n * R + m) & (p[:, 1].max() > z0 - m) & (p[:, 1].min() < z0 + n * R + m)
    house = np.zeros((n, n), 'uint8'); road = np.zeros((n, n), 'uint8'); lane = np.zeros((n, n), 'uint8')
    for b in BLD:
        if near(b): cv2.fillPoly(house, [px(b)], 1, shift=3)
    for c, wd, p in EDG:
        if c <= 8 and near(p, 8):
            cv2.polylines(road, [px(p)], False, 1, max(1, round((wd + (3 if 2 <= c <= 6 else .4)) / R)), shift=3); cv2.polylines(lane, [px(p)], False, 1, max(1, round(wd / R)), shift=3)
    a = im.astype('float32'); lum = a.mean(-1); hd = cv2.dilate(house, disk(3)) > 0
    # ---- shadows get the light of the sunny ground around them
    tall = cv2.dilate(((h > 2.2) | (house > 0)).astype('uint8'), disk(2)) > 0; sh = (lum < 92) & (a[..., 2] > a[..., 0] * .86); sh = cv2.morphologyEx(sh.astype('uint8'), cv2.MORPH_OPEN, disk(1)) > 0; sh &= ~(cv2.dilate((house > 0).astype('uint8'), disk(1)) > 0)
    crown = (h > 2.4) & ~(house > 0); G = lambda q, s: cv2.GaussianBlur(q.astype('float32'), (0, 0), s); f = G(sh, 1.2)
    fx = a * (1 - f)[..., None] + np.minimum(235, a * SHADE) * f[..., None]
    sm = cv2.bilateralFilter(np.clip(fx, 0, 255).astype('uint8'), 9, 26, 3).astype('float32'); r, g, b = sm[..., 0], sm[..., 1], sm[..., 2]; L = sm.mean(-1); sat = (sm.max(-1) - sm.min(-1)) / np.maximum(sm.max(-1), 1)
    # ---- what the ground is made of
    gr = f > .4; plant = np.where(gr, (g > r * 1.0) & (g - b > 4), ((g > r * 1.015) & (g - b > 9)) | ((g > r * .95) & (b < r * .82))); soil = ~plant & (sat > .24) & (L < 150) & ~gr; red = ~plant & (r > b * 1.13) & (r > g * 1.04); lx = fx.mean(-1); rough = np.sqrt(np.maximum(0, G(lx * lx, 2) - G(lx, 2) ** 2)) / (1 + 1.2 * f); hard = ~plant & ~soil
    cls = np.full((n, n), ASPHALT); cls[hard & ((L > ASPH + 24) | red & (L > 84))] = PAVING; cls[hard & ~red & (L > ASPH + 10) & (rough > 19)] = GRAVEL; cls[soil & ~red] = GRAVEL; cls[plant] = LAWN; cls[plant & ((h > .3) | (rough > 19))] = BED
    hide = (house > 0) | crown | (cv2.dilate((h > 1.2).astype('uint8'), disk(1)) > 0) & ~plant; w1 = (~hide).astype('float32') + 1e-3; P = np.stack([cv2.GaussianBlur((cls == k) * w1, (0, 0), 2.6) for k in range(5)], -1)
    far = np.stack([cv2.GaussianBlur((cls == k) * w1, (0, 0), 14) for k in range(5)], -1) * 1e-3; best = (P + far).argmax(-1).astype('uint8')
    # small islands join their surroundings
    for _ in range(2):
        for k in range(5):
            nl, lab, st, _c = cv2.connectedComponentsWithStats((best == k).astype('uint8'), connectivity=4); bad = np.isin(lab, np.nonzero(st[:, 4] < 7 / R / R)[0]) & (best == k)
            if bad.any(): iy, ix = nd.distance_transform_edt(bad, return_distances=False, return_indices=True); best = np.where(bad, best[iy, ix], best)
    areas = []
    for k in range(5):
        m = ((best == k) & (cv2.erode((house | road), disk(3)) == 0)).astype('uint8'); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, disk(1)); cs, hi = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        for i, c in enumerate(cs):
            if hi[0][i][3] >= 0 or cv2.contourArea(c) * R * R < 4: continue
            rings = [c]; j = hi[0][i][2]
            while j >= 0: rings.append(cs[j]) if cv2.contourArea(cs[j]) * R * R > 3 else None; j = hi[0][j][0]
            # hard ground in the middle of a garden is mostly a patch of shade or dry grass
            if k <= GRAVEL and cv2.contourArea(c) * R * R < 60 and k != PAVING:
                q = cv2.dilate(cv2.drawContours(np.zeros((n, n), 'uint8'), [c], -1, 1, -1), disk(6)) > 0
                if not (house[q].any() or road[q].any()) and np.isin(best[q], (LAWN, BED)).mean() > .4: continue
            areas.append((k, [cv2.approxPolyDP(q, 1.7, True)[:, 0] * R + [x0 + R / 2, z0 + R / 2] for q in rings]))
    # ---- edges of plots: thin light lines and changes of surface that run straight
    big = cv2.resize(np.clip(fx, 0, 255).astype('uint8'), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC); gray = cv2.cvtColor(big, cv2.COLOR_RGB2GRAY); seg = cv2.createLineSegmentDetector(cv2.LSD_REFINE_STD).detect(gray)[0]; edges = []; S_ = lambda M_, x, z: M_[np.clip(((z - z0) / R).astype(int), 0, n - 1), np.clip(((x - x0) / R).astype(int), 0, n - 1)]
    kerb = cv2.dilate(lane, disk(2)) > 0; Lf = fx.mean(-1)
    for s in (seg.reshape(-1, 4) if seg is not None else []):
        p, q = s[:2] / 2 * R + [x0, z0], s[2:] / 2 * R + [x0, z0]; d = q - p; l = np.hypot(*d)
        if l < 1.9: continue
        t = np.arange(.25, l, .5) / l; u = d / l; N = np.array([-u[1], u[0]]); o = lambda k: (p[0] + d[0] * t + N[0] * k, p[1] + d[1] * t + N[1] * k)
        if S_(hd, *o(0)).mean() > .25 or S_(kerb, *o(0)).mean() > .3 or S_(crown, *o(0)).mean() > .3 or S_(sh, *o(.4)).mean() > .5 and S_(sh, *o(-.4)).mean() < .2 or S_(sh, *o(-.4)).mean() > .5 and S_(sh, *o(.4)).mean() < .2: continue
        # the detector returns the two flanks of a wall; the bright or tall middle is the wall itself
        prof = np.array([S_(Lf, *o(k)).mean() for k in np.arange(-1, 1.01, .25)]); at = int(prof[2:7].argmax()) + 2; ridge = prof[at] - max(prof[max(0, at - 3)], prof[min(8, at + 3)]); hs = np.max([S_(h, *o(k)) for k in (-.75, 0, .75)], 0); ht = float(np.percentile(hs, 65)); grn = np.mean([S_(plant, *o(k)).mean() for k in (-.25, 0, .25)]); A, B = [np.bincount(S_(best, *o(k)).astype(int), minlength=5) for k in (-.9, .9)]; diff = A.argmax() != B.argmax() and (A.argmax() >= LAWN) != (B.argmax() >= LAWN)
        if grn > .6 and ht > .6 or ht > 2.3: continue  # hedges are measured on their own
        if not (ridge > 11 or ht > .29 or diff): continue
        off = N * ((at - 4) * .25 if ridge > 8 else 0); edges.append([*(p + off), *(q + off), ht, ridge, float(diff), *S_(fx, *o((at - 4) * .25)).mean(0)])
    edges = merge(edges)
    # ---- parked cars: car-sized boxes that differ from the pavement they stand on
    base = cv2.medianBlur(np.clip(fx, 0, 255).astype('uint8'), 31).astype('float32'); dv = np.minimum(70, np.abs(fx - base).max(-1)); _n, lb, st, _c = cv2.connectedComponentsWithStats(sh.astype('uint8')); bigsh = cv2.dilate(np.isin(lb, np.nonzero(st[1:, 4] > 13 / R / R)[0] + 1).astype('uint8'), disk(2)) > 0; dv[hd | crown | bigsh | plant & (g > r * 1.03) | (h > 2.2)] = 0; hardm = cv2.GaussianBlur((best <= GRAVEL).astype('float32'), (0, 0), 6); top = np.full((n, n), -99, 'float32'); arg = np.zeros((n, n), int)
    for i, K in enumerate(KER): v = cv2.filter2D(dv, cv2.CV_32F, K); m = v > top; top[m] = v[m]; arg[m] = i
    top[(hardm < .55) | hd] = -99; pk = (top == cv2.dilate(top, disk(4))) & (top > 25); cars = []; used = []
    for iz, ix in sorted(zip(*np.nonzero(pk)), key=lambda q: -top[q]):
        x, z = xs[iz, ix], zs[iz, ix]; an = arg[iz, ix] * np.pi / len(KER); u = np.array([np.cos(an), np.sin(an)]); v = np.array([-u[1], u[0]])
        if any(abs((x - q[0]) * q[2][0] + (z - q[1]) * q[2][1]) < 4 and abs(-(x - q[0]) * q[2][1] + (z - q[1]) * q[2][0]) < 1.75 for q in used): continue
        T, V = np.meshgrid(np.arange(-1.9, 2, .25), np.arange(-.7, .8, .25)); X, Z = x + u[0] * T + v[0] * V, z + u[1] * T + v[1] * V; body = S_(a, X, Z).reshape(-1, 3)
        if S_(crown, X, Z).mean() > .1 or S_(house, X, Z).mean() > 0 or S_(bigsh, X, Z).mean() > .12 or (S_(dv, X, Z) > 20).mean() < .72: continue
        rim = [S_(dv, x + u[0] * t + v[0] * q, z + u[1] * t + v[1] * q) for t, q in ((np.arange(-1.8, 1.9, .3), 1.45), (np.arange(-1.8, 1.9, .3), -1.45), (2.75, np.arange(-.6, .7, .3)), (-2.75, np.arange(-.6, .7, .3)))]
        if sum(q.mean() < 17 for q in rim) < 3: continue
        used.append((x, z, u)); cars.append([x, z, float(an), float(top[iz, ix]), *np.percentile(body, 60, axis=0)])
    inn = lambda x, z: X0 + cx * C <= x < X0 + cx * C + C and Z0 + cz * C <= z < Z0 + cz * C + C
    return areas, [e for e in edges if inn((e[0] + e[2]) / 2, (e[1] + e[3]) / 2)], [c for c in cars if inn(*c[:2])], (im, best, h, x0, z0, house, fx)


def merge(E):
    """joins the flanks of one wall and pieces that continue each other"""
    E = sorted(E, key=lambda e: -np.hypot(e[2] - e[0], e[3] - e[1])); out = []
    for e in E:
        p, q = np.array(e[:2]), np.array(e[2:4]); hit = False
        for o in out:
            a, b = np.array(o[:2]), np.array(o[2:4]); l = np.hypot(*(b - a)); u = (b - a) / l; v = (q - p) / np.hypot(*(q - p))
            if abs(u @ v) < .985: continue
            N = np.array([-u[1], u[0]]); d1, d2 = (p - a) @ N, (q - a) @ N; t1, t2 = sorted(((p - a) @ u, (q - a) @ u))
            if max(abs(d1), abs(d2)) < .7 and t1 < l + 1.1 and t2 > -1.1:
                n1, n2 = min(0, t1), max(l, t2); o[0], o[1] = a + u * n1; o[2], o[3] = a + u * n2; o[4] = max(o[4], e[4]); o[5] = max(o[5], e[5]); o[6] = max(o[6], e[6]); hit = True; break
        if not hit: out.append(list(e))
    return [o for o in out if np.hypot(o[2] - o[0], o[3] - o[1]) > 2.6]


if __name__ == '__main__':
    SHADE, ASPH = shade()
    if len(sys.argv) > 5:
        from PIL import ImageDraw
        for q in sys.argv[6:]:
            x, z = map(float, q.split(',')); cx, cz = int((x - X0) // C), int((z - Z0) // C); ar, ed, ca, (im, best, h, x0, z0, house, fx) = survey(cx, cz); K = 6; f = lambda p: [((a - x0) / R * K / 4 * 1, (b - z0) / R * K / 4) for a, b in p]; sz = int(im.shape[0] * K / 4); A = Image.fromarray(im).resize((sz, sz), Image.LANCZOS); B = Image.new('RGB', (sz, sz), (60, 60, 60)); dA, dB = ImageDraw.Draw(A), ImageDraw.Draw(B); COL = [(120, 122, 126), (196, 178, 160), (170, 150, 110), (110, 160, 70), (50, 100, 40)]
            for k, rs in sorted(ar, key=lambda t: -cv2.contourArea(t[1][0].astype('float32'))):
                dB.polygon(f(rs[0]), fill=COL[k])
            for b in BLD:
                if np.abs(b.mean(0) - [x, z]).max() < 120: dB.polygon(f(b), fill=(200, 80, 60)); dA.line(f(list(b) + [b[0]]), fill=(255, 70, 60), width=1)
            for e in ed:
                for d in (dA, dB): d.line(f([e[:2], e[2:4]]), fill=(255, 0, 255) if e[4] > .32 else (0, 255, 255) if e[5] > 14 else (255, 255, 0), width=3)
            for c in ca:
                u = np.array([np.cos(c[2]), np.sin(c[2])]) * 2.15; v = np.array([-np.sin(c[2]), np.cos(c[2])]) * .9; P = np.array(c[:2])
                for d in (dA, dB): d.line(f([P + u + v, P + u - v, P - u - v, P - u + v, P + u + v]), fill=(255, 255, 255), width=3)
            o = Image.new('RGB', (sz * 2 + 8, sz)); o.paste(A, (0, 0)); o.paste(B, (sz + 8, 0)); o.save(f'{sys.argv[5]}_{int(x)}_{int(z)}.png'); print(q, len(ar), 'areas', len(ed), 'edges', len(ca), 'cars')
        sys.exit()
    import multiprocessing as mp
    AIR = {}

    def tint(q):
        """colour of an area in the cleaned picture the game draws beneath it"""
        lo, hi = q.min(0), q.max(0); T = [np.random.default_rng(1).uniform(lo, hi, (60, 2)), q]; c = []
        for x, z in T[0]:
            if cv2.pointPolygonTest(q.astype('float32'), (float(x), float(z)), False) < 0: continue
            i, j = int((x - X0) // 704), int((z - Z0) // 496)
            if not (0 <= i < 4 and 0 <= j < 8): continue
            if (i, j) not in AIR: AIR[i, j] = np.asarray(Image.open(f'{OUT}/air_{i}_{j}.webp').convert('RGB'))
            c.append(AIR[i, j][int((z - Z0 - j * 496) * 2), int((x - X0 - i * 704) * 2)])
        return np.median(c, 0).astype(int) if c else None

    def one(k):
        ar, ed, ca, _ = survey(*k); out = []; ox, oz = X0 + k[0] * C, Z0 + k[1] * C
        for t, rs in ar:
            m = rs[0].mean(0)
            if not (ox <= m[0] < ox + C and oz <= m[1] < oz + C) or np.hypot(*(BC - m).T).min() > 42 or len(rs[0]) < 3: continue
            col = tint(rs[0])
            if col is not None: out.append((t, col, rs))
        return out, ed, ca
    K = sorted({(int((x - X0) // C), int((z - Z0) // C)) for x, z in BC}); K = [k for k in K if (np.abs(BC - [X0 + k[0] * C + 64, Z0 + k[1] * C + 64]).max(1) < 80).sum() > 3]
    for k in K:  # the photo is fetched before the work is shared out
        cx, cz = np.meshgrid([X0 + k[0] * C - MG, X0 + k[0] * C + C + MG], [Z0 + k[1] * C - MG, Z0 + k[1] * C + C + MG]); photo(cx, cz)
    with mp.get_context('fork').Pool(4) as pool: res = pool.map(one, K, chunksize=2)
    A, E_, V = bytearray(), bytearray(), bytearray(); na = 0; u16 = lambda v: int(np.clip(round(v), 0, 65535)).to_bytes(2, 'little')
    for ar, ed, ca in res:
        for t, col, rs in ar:
            if sum(map(len, rs)) > 250 or len(rs) > 9 or max(map(len, rs)) > 250: rs = [cv2.approxPolyDP(np.float32(r), .8, True)[:, 0] for r in rs[:9]]; rs = [r for r in rs if 3 <= len(r) <= 250]
            if not rs: continue
            na += 1; A += bytes([t * 16 + len(rs), *np.clip(col, 0, 255)])
            for r in rs:
                A += bytes([len(r)]); A += u16((r[0][0] - X0) * 10) + u16((r[0][1] - Z0) * 10); q = np.round((r - [X0, Z0]) * 5).astype(int); q0 = np.round((r[0] - [X0, Z0]) * 5).astype(int)
                for a in q[1:]:
                    d = a - q0; big = np.abs(d).max() > 126
                    A += (b'\x80' + int(d[0]).to_bytes(2, 'little', signed=True) + int(d[1]).to_bytes(2, 'little', signed=True)) if big else int(d[0]).to_bytes(1, 'little', signed=True) + int(d[1]).to_bytes(1, 'little', signed=True); q0 = a
        for e in ed: E_ += b''.join(u16((v - o) * 10) for v, o in zip(e[:4], (X0, Z0, X0, Z0))) + bytes([int(np.clip(e[4] * 50, 0, 255)), int(np.clip(e[5] * 2, 0, 254)) // 2 * 2 + int(e[6]), *(int(np.clip(v, 0, 255)) for v in e[7:10])])
        for c in ca: V += u16((c[0] - X0) * 10) + u16((c[1] - Z0) * 10) + bytes([int(c[2] / np.pi * 200), *(int(np.clip(v, 0, 255)) for v in c[4:7])])
    b64 = lambda b: base64.b64encode(bytes(b)).decode()
    json.dump(dict(about='What lies around the houses, surveyed from the official aerial photo and surface model (GeoBasis-DE / LVermGeoRP 2026, dl-de/by-2-0, data modified), see tools/build_yards.py', areas=b64(A), edges=b64(E_), cars=b64(V)), open(f'{OUT}/yards.json', 'w'))
    print(len(K), 'chunks', na, 'areas', len(E_) // 13, 'edges', len(V) // 8, 'cars', os.path.getsize(f'{OUT}/yards.json') // 1024, 'KB')
