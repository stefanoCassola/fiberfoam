#!/usr/bin/env python3
"""Official open geodata of Rhineland-Palatinate (© GeoBasis-DE / LVermGeoRP, dl-de/by-2-0).

usage: rlp.py DIR      downloads LoD2 buildings and the 1 m terrain and surface grids for the game area
build_world.py imports `load(DIR)` from here."""
import collections, glob, math, os, subprocess, sys
import numpy as np
from xml.etree.ElementTree import iterparse
LON0, LAT0 = 8.0665, 49.5305
KX = 111412.84 * math.cos(math.radians(LAT0)) - 93.5 * math.cos(math.radians(3 * LAT0))
KY = 111132.95 - 559.85 * math.cos(math.radians(2 * LAT0))
URL = 'https://geobasis-rlp.de/data'
BL, GM = '{http://www.opengis.net/citygml/building/1.0}', '{http://www.opengis.net/gml}'


def utm(lon, lat):
    """WGS84/ETRS89 degrees -> UTM zone 32 metres"""
    a, f, k0 = 6378137, 1 / 298.257222101, .9996; n = f / (2 - f); A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64)
    al = [n / 2 - 2 / 3 * n * n + 5 / 16 * n ** 3, 13 / 48 * n * n - 3 / 5 * n ** 3, 61 / 240 * n ** 3]
    p, l = np.radians(lat), np.radians(np.asarray(lon) - 9); s = 2 * math.sqrt(n) / (1 + n); t = np.sinh(np.arctanh(np.sin(p)) - s * np.arctanh(s * np.sin(p)))
    x, y = np.arctan2(t, np.cos(l)), np.arctanh(np.sin(l) / np.sqrt(1 + t * t))
    return 500000 + k0 * A * (y + sum(al[j] * np.cos(2 * (j + 1) * x) * np.sinh(2 * (j + 1) * y) for j in range(3))), k0 * A * (x + sum(al[j] * np.sin(2 * (j + 1) * x) * np.cosh(2 * (j + 1) * y) for j in range(3)))


def to_utm(x, z): return utm(LON0 + np.asarray(x) / KX, LAT0 - np.asarray(z) / KY)


# inverse as a fitted polynomial, exact to a few millimetres inside the game area
_g = np.array([(x, z) for x in np.linspace(-1700, 1700, 12) for z in np.linspace(-2300, 2200, 14)]); _e, _n = to_utm(_g[:, 0], _g[:, 1]); E0, N0 = 432450., 5486850.
_t = lambda e, n: np.stack([np.ones_like(e), e, n, e * e, e * n, n * n, e ** 3, e * e * n, e * n * n, n ** 3], -1)
_C = np.linalg.lstsq(_t((_e - E0) / 1e3, (_n - N0) / 1e3), _g, rcond=None)[0]


def local(e, n): return _t((np.asarray(e, float) - E0) / 1e3, (np.asarray(n, float) - N0) / 1e3) @ _C


def files():
    for e in (430, 432):
        for n in (5484, 5486, 5488): yield f'{URL}/geb3dlo/current/gml/LoD2_32_{e}_{n}_2_RP.gml'
    for d in ('dgm1', 'dom1'):
        for e in (431, 432, 433):
            for n in range(5484, 5489): yield f'{URL}/{d}/current/tif/{d}_32_{e}_{n}_1_rp_2026.tif'


def grid(d, kind):
    """mosaic of the 1 m grid; returns sampler(x, z) for arrays of game coordinates"""
    from PIL import Image
    T = np.full((5000, 3000), np.nan, np.float32)
    for e in range(3):
        for n in range(5): T[(4 - n) * 1000:(5 - n) * 1000, e * 1000:e * 1000 + 1000] = np.asarray(Image.open(f'{d}/{kind}_32_{431 + e}_{5484 + n}_1_rp_2026.tif'), np.float32)

    def at(x, z, blur=0):
        e, n = to_utm(x, z); u = np.clip(e - 431000 - .5, 0, 2998.999); v = np.clip(5489000 - n - .5, 0, 4998.999); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; S = blur_(T, blur)
        return (S[j, i] * (1 - a) + S[j, i + 1] * a) * (1 - b) + (S[j + 1, i] * (1 - a) + S[j + 1, i + 1] * a) * b
    return at


_bl = {}


def blur_(T, r):
    if not r: return T
    if (id(T), r) not in _bl:
        S = T
        for ax in (0, 1):
            p = np.pad(S, [(r, r) if i == ax else (0, 0) for i in (0, 1)], 'edge').astype(np.float64); c = np.cumsum(np.insert(p, 0, 0, ax), ax)
            S = ((np.take(c, range(2 * r + 1, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), ax)) / (2 * r + 1)).astype(np.float32)
        _bl[(id(T), r)] = S
    return _bl[(id(T), r)]


def ring(e):
    v = np.array([float(t) for q in e.find('.//' + GM + 'exterior').iter(GM + 'posList') for t in q.text.split()]).reshape(-1, 3)[:-1]
    return np.column_stack([local(v[:, 0], v[:, 1]), v[:, 2]])


def buildings(d):
    """every building part: function, roof type, ground, wall and roof polygons as arrays of x, z, height"""
    out = []
    for f in sorted(glob.glob(d + '/LoD2_*.gml')):
        for _, e in iterparse(f):
            if e.tag != BL + 'Building': continue
            fn = (e.findtext(BL + 'function') or '').split('_')
            for i, q in enumerate([e] + list(e.iter(BL + 'BuildingPart'))):
                s = dict(id=e.get(GM + 'id'), part=i, fn=int(fn[-1]) if fn[-1].isdigit() else 0, over=fn[0] == '51009', rt=int(q.findtext(BL + 'roofType') or 9999), G=[], W=[], R=[])
                for bb in q.findall(BL + 'boundedBy'):
                    for t in bb:
                        k = {'GroundSurface': 'G', 'WallSurface': 'W', 'RoofSurface': 'R'}.get(t.tag.split('}')[1])
                        if k: s[k] += [ring(p) for p in t.iter(GM + 'Polygon')]
                if s['G'] and s['R']: out.append(s)
            e.clear()
    return out


AX, AZ, AW, AH = -1408, -2048, 2816, 3968  # aerial picture: game area at half a metre per pixel


def aerial(d, res=.5):
    """official aerial photo as uint8 array [z][x][rgb] of the whole game area"""
    from PIL import Image
    f = f'{d}/aerial.npy'
    if os.path.exists(f): return np.load(f)
    out = np.zeros((int(AH / res), int(AW / res), 3), np.uint8); w = 704; ys = [round(j * AH / 6 / res) for j in range(7)]
    for j in range(6):
        for i in range(4):
            t = f'{d}/dop_{i}_{j}.jpg'
            if not os.path.exists(t):
                x0, z0 = AX + i * w, AZ + j * AH / 6; b = (LON0 + x0 / KX, LAT0 - (z0 + AH / 6) / KY, LON0 + (x0 + w) / KX, LAT0 - z0 / KY)
                subprocess.run(['curl', '-sS', '--retry', '3', '-o', t, 'https://geo4.service24.rlp.de/wms/rp_dop20.fcgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=rp_dop20&STYLES=&SRS=EPSG:4326&FORMAT=image/jpeg&WIDTH=2816&HEIGHT=2645&BBOX=' + ','.join(f'{v:.7f}' for v in b)], check=True)
            out[ys[j]:ys[j + 1], int(i * w / res):int((i + 1) * w / res)] = np.asarray(Image.open(t).convert('RGB').resize((int(w / res), ys[j + 1] - ys[j]), Image.BOX))
    np.save(f, out); return out


if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for u in files():
        o = os.path.join(sys.argv[1], u.rsplit('/', 1)[1])
        if not os.path.exists(o): subprocess.run(['curl', '-sS', '--retry', '3', '-o', o, u], check=True)
    aerial(sys.argv[1]); b = buildings(sys.argv[1]); print(len(b), 'building parts', collections.Counter(q['rt'] for q in b).most_common(6))


def fine(d):
    """samples the aerial photo at its full 0.25 m: brightness minus its surroundings, shows the grid lines of solar panels"""
    from PIL import Image
    from scipy import ndimage as nd
    T = {}; w = 704; q = AH / 6

    def f(x, z):
        x, z = np.asarray(x, float), np.asarray(z, float); out = np.zeros(x.shape, np.float32); I = np.clip((x - AX) // w, 0, 3).astype(int); J = np.clip((z - AZ) // q, 0, 5).astype(int)
        for i, j in set(zip(I.ravel().tolist(), J.ravel().tolist())):
            if (i, j) not in T: a = np.asarray(Image.open(f'{d}/dop_{i}_{j}.jpg').convert('L'), np.float32); T[i, j] = (a - nd.uniform_filter(a, 9)).astype(np.float16)
            a = T[i, j]; m = (I == i) & (J == j); out[m] = a[np.clip(((z[m] - AZ - j * q) * a.shape[0] / q).astype(int), 0, a.shape[0] - 1), np.clip(((x[m] - AX - i * w) * a.shape[1] / w).astype(int), 0, a.shape[1] - 1)]
        return out
    return f
