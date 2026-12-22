#!/usr/bin/env python3
"""Cleans the official aerial photo into ground tiles and reads trees and hedges from the measured surface.

usage: build_ground.py RLP_DIR WORLD_JSON OUT_DIR
Cars, roofs, tree crowns and shadows are removed; what lies beneath is filled in from the surroundings.
Each tile holds the colour (0.5 m per pixel) and below it a material mask (1 m): red asphalt, green paving, blue plants, black soil."""
import base64, json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rlp
RLP, WORLD, OUT = sys.argv[1:4]; w = json.load(open(WORLD)); X0, Z0 = w['x0'], w['z0']; W, Hh = 5632, 7936
air = rlp.aerial(RLP).astype(np.float32)
x, z = np.meshgrid(np.arange(W // 2) + X0 + .5, np.arange(Hh // 2) + Z0 + .5); dgm, dom = rlp.grid(RLP, 'dgm1'), rlp.grid(RLP, 'dom1'); veg = np.clip(dom(x, z) - dgm(x, z), 0, 60).astype(np.float32)
im = Image.new('L', (W, Hh)); g = ImageDraw.Draw(im); land = Image.new('L', (W // 2, Hh // 2)); gl = ImageDraw.Draw(land)
pts = lambda a, k: [(px, pz) for px, pz in ((np.array(a).reshape(-1, 2).cumsum(0) / 10 - [X0, Z0]) * k)]
for r in w['buildings']: g.polygon(pts(r[9], 2), fill=255)
for l in w['land']: gl.polygon(pts(l[2], 1), fill=l[0])
land = np.asarray(land); disk = lambda r: np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r + .3
house = np.asarray(im) > 0; house2 = nd.binary_dilation(house, disk(4)); hm = house[::2, ::2]; hmd = nd.binary_dilation(hm, disk(2)); up = lambda a: np.repeat(np.repeat(a, 2, 0), 2, 1)

# ---- trees and hedges
v = np.where(hmd, 0, veg); v[nd.uniform_filter(np.asarray(land == 9, 'float32'), 3) > .9] *= .999
grn = air[::2, ::2]; green = grn[..., 1] > grn[..., 0] * .97  # lorries, lamps and roofs are not green
green = nd.uniform_filter(green.astype('float32'), 5) > .42; v = np.where(green, v, 0); v[nd.uniform_filter((v > 1.6).astype('float32'), 3) < .3] = 0
h4 = v.reshape(992, 4, 704, 4).max((1, 3)); Image.fromarray(np.clip(h4 * 6, 0, 255).astype('uint8')).save(f'{OUT}/trees.png', optimize=True)
sm = nd.gaussian_filter(v, 1.1); dens = nd.uniform_filter((v > 4).astype('float32'), 61); m = (sm == nd.maximum_filter(sm, 7)) & (v > 2.8) & (dens < .6); zz, xx = np.nonzero(m); hh = nd.maximum_filter(v, 3)[zz, xx]
o = np.lexsort((xx // 128, zz // 128)); T = np.zeros((len(o), 5), 'uint8'); T[:, 0] = xx[o] & 255; T[:, 1] = xx[o] >> 8; T[:, 2] = zz[o] & 255; T[:, 3] = zz[o] >> 8; T[:, 4] = np.clip(hh[o] * 6, 0, 255)
low = np.where((v > .7) & (v < 2.8) & (nd.maximum_filter(v, 5) < 3.2), v, 0); hz, hx = np.nonzero(low[::2, ::2] > .8); L = np.zeros((len(hz), 5), 'uint8'); L[:, 0] = hx & 255; L[:, 1] = hx >> 8; L[:, 2] = hz & 255; L[:, 3] = hz >> 8; L[:, 4] = np.clip(low[::2, ::2][hz, hx] * 60, 0, 255)
json.dump(dict(about='Trees (x, z in metres, height / 6) and bushes (x, z in 2 m, height / 60), measured, see tools/build_ground.py', base64=base64.b64encode(T.tobytes()).decode(), low=base64.b64encode(L.tobytes()).decode()), open(f'{OUT}/trees.json', 'w')); print('trees', len(o), 'median', np.median(hh), 'bush cells', len(hz))

# ---- shadows: dark bluish pixels close to something tall get the light of their sunny neighbours
lum = air.mean(-1); tall = nd.binary_dilation(up(hm | (v > 2.5)), iterations=1); near = nd.uniform_filter(tall.astype('float32'), 61) > .002
hide = house2 | up(nd.binary_dilation(v > 1.7, disk(1))); forest = up(nd.uniform_filter((v > 4).astype('float32'), 41) > .7)
sh = (lum < 84) & near & ~hide & ~forest & (air[..., 2] > air[..., 0] * .8); sh = nd.binary_opening(sh, disk(1)); lit = ~nd.binary_dilation(sh, disk(1)) & ~hide
G = lambda a, s: nd.gaussian_filter(a, s, truncate=2.5)
ls, ss = G(lit.astype('float32'), 14) + 1e-4, G(sh.astype('float32'), 10) + 1e-4; f = np.clip(G(sh.astype('float32'), .8) * 1.3, 0, 1)
for c in range(3):
    a = air[..., c]; k = np.clip((G(a * lit, 14) / ls) / np.maximum(12, G(a * sh, 10) / ss), 1, 3.6); air[..., c] = a * (1 - f) + np.clip(a * k, 0, 235) * f
print('shadow share', sh.mean())
# ---- cars and other small things on hard ground
med = np.asarray(Image.fromarray(np.clip(air, 0, 255).astype('uint8')).filter(ImageFilter.MedianFilter(9)), dtype='float32'); sat = (med.max(-1) - med.min(-1)) / np.maximum(1, med.max(-1)); hard = sat < .16; d = np.abs(air - med).max(-1); air = np.where((hard & (d > 14))[..., None], med, air)


def fill(a, bad):
    """push-pull: replaces bad pixels by averages of good ones at the finest level that has any"""
    lv = [(a * ~bad[..., None], (~bad).astype('float32'))]
    while min(lv[-1][1].shape) > 8:
        A, q = lv[-1]; n = (A.shape[0] + 1) // 2, (A.shape[1] + 1) // 2; A2, q2 = np.zeros((*n, 3), 'float32'), np.zeros(n, 'float32')
        for i in (0, 1):
            for j in (0, 1): t = A[i::2, j::2]; A2[:t.shape[0], :t.shape[1]] += t; t = q[i::2, j::2]; q2[:t.shape[0], :t.shape[1]] += t
        k = np.maximum(1, q2); lv.append((A2 / k[..., None], np.minimum(1, q2)))
    A = lv[-1][0]
    for B, q in lv[-2::-1]:
        U = nd.zoom(A, (2, 2, 1), order=1)[:B.shape[0], :B.shape[1]]
        if U.shape != B.shape: U = np.pad(U, ((0, B.shape[0] - U.shape[0]), (0, B.shape[1] - U.shape[1]), (0, 0)), 'edge')
        A = np.where(q[..., None] > 0, B, U)
    return A


lm = air.mean(-1); town = up(nd.uniform_filter(hm.astype('float32'), 41) > .06); bright = town & (lm > 178) | up(nd.binary_dilation(hm, disk(4))) & (air[..., 0] > air[..., 2] * 1.45) & (lm > 105); hide |= nd.binary_dilation(bright, disk(1))
air = fill(air, hide); r_ = np.random.default_rng(3); air[hide] *= (1 + nd.gaussian_filter(r_.normal(0, 1, (Hh, W)).astype('float32'), 2)[hide] * .35)[:, None]
# ---- material mask
R, Gr, B = (nd.uniform_filter(air[..., c], 3)[::2, ::2] for c in range(3)); mx = np.maximum(np.maximum(R, Gr), B); mn = np.minimum(np.minimum(R, Gr), B); sat = (mx - mn) / np.maximum(mx, 1); open_ = np.isin(land, (0, 1, 2, 3, 4, 5, 6, 7, 12, 16, 11))
plant = ((Gr > R * 1.0) & (Gr - B > 7)) | ((Gr > R * .93) & (B < R * .84)); soil = ~plant & (sat > np.where(open_, .13, .24)); hardm = ~plant & ~soil
mask = np.zeros((*plant.shape, 3), 'float32'); mask[..., 2] = plant; big = nd.uniform_filter(hardm.astype('float32'), 15) > .72; mask[..., 0] = hardm & big; mask[..., 1] = hardm & ~big
mask = np.stack([nd.gaussian_filter(mask[..., c], .7) for c in range(3)], -1) * 255
print('plants', plant.mean(), 'hard', hardm.mean(), 'soil', soil.mean(), 'mean', air.mean((0, 1)), 'hard mean', [float(q[hardm].mean()) for q in (R, Gr, B)], 'plant mean', [float(q[plant].mean()) for q in (R, Gr, B)])
air = (air - [18, 20, 30]) * [.97, .98, 1.14]  # takes the haze out
g_ = air.mean(-1, keepdims=True); hf = up(nd.gaussian_filter(hardm.astype('float32'), .8))[..., None]; pf = up(nd.gaussian_filter(plant.astype('float32'), .8))[..., None]
air = g_ + (air - g_) * (1.25 + .3 * pf - .75 * hf); R, Gr, B = air[..., 0], air[..., 1], air[..., 2]; pool = (B > R * 1.35) & (B > 120) & ~hide  # keep swimming pools blue
air[..., 2] = np.where(pool, B, np.minimum(B, .96 * np.minimum(R, Gr) + 6)); air[..., 1] = np.where(pool, Gr, np.maximum(Gr, (R + air[..., 2]) / 2 * .985))
lm = air.mean(-1, keepdims=True); T = 150.; air = air * (1 + hf * .62 * np.clip(T - lm, 0, None) / np.maximum(lm, 24)); lm = air.mean(-1, keepdims=True); air = air * (1 + (1 - hf) * .5 * np.clip(78 - lm, 0, None) / np.maximum(lm, 20))  # lifts the shadows that are left in the picture
air = np.clip(air, 0, 255).astype('uint8'); tot = 0
for f in os.listdir(OUT):
    if f.startswith('air_'): os.remove(f'{OUT}/{f}')
for j in range(8):
    for i in range(4):
        c = air[j * 992:j * 992 + 992, i * 1408:i * 1408 + 1408]; m = mask[j * 496:j * 496 + 496, i * 704:i * 704 + 704].astype('uint8'); m = np.pad(m, ((0, 0), (0, 704), (0, 0)), mode='edge')
        t = Image.fromarray(np.concatenate([c, np.repeat(c[-1:], 16, 0), np.repeat(m[:1], 16, 0), m]))  # the gap keeps both pictures apart when compressed
        f = f'{OUT}/air_{i}_{j}.webp'; t.save(f, quality=66, method=6); tot += os.path.getsize(f)
s = np.asarray(Image.fromarray(air).resize((1408, 1984), Image.BOX)); Image.fromarray(s).save(f'{OUT}/sat.webp', quality=86, method=6); print('tiles', tot // 1024, 'KB')
