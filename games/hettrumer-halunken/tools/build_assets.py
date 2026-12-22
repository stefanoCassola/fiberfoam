#!/usr/bin/env python3
"""Packs openly licensed photo textures, satellite colour and measured tree heights into assets/.

usage: build_assets.py RES_DIR GEO_DIR OUT_DIR
RES_DIR holds the unpacked npm/deb packages named in CREDITS.md, GEO_DIR the rasters made by fetch_rasters.py."""
import base64, io, os, sys, zipfile, json
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
RES, GEO, OUT = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(7)
MV = RES + '/npm_com.mavrodiev.asset-library/package/'; EZ = RES + '/npm__dgreenheck_ez-tree/package/src/'; EV = RES + '/npm_aframe-enviropacks/package/asset/'; STK = RES + '/deb0/stk/usr/share/games/supertuxkart/data/textures/'
Z = zipfile.ZipFile(RES + '/deb0/zad/usr/share/games/0ad/mods/public/public.zip'); names = Z.namelist()
idx = {k: [l.split(' ', 1)[1] for l in open(f'{RES}/zout/{k}.txt').read().split('\n')] for k in ('ter', 'gaia', 'st2')}
zad = lambda k, i: Image.open(io.BytesIO(Z.read(idx[k][i])))
def amb(n):
    for r in ('Textures/ambientCG/', 'Textures/PolyHaven/'):
        d = MV + r + n
        if os.path.isdir(d):
            f = [f for f in os.listdir(d) if f.lower().endswith(('.jpg', '.png')) and any(k in f.lower() for k in ('_diff', '_color'))][0]; return Image.open(d + '/' + f)
    raise KeyError(n)
N = 512
lin = lambda im: np.asarray(im.convert('RGB').resize((N, N), Image.LANCZOS), dtype='float32') / 255
def flat(a, s=70, k=.8):
    """removes large blotches so a tile does not show when repeated"""
    lo = np.stack([nd.gaussian_filter(a[..., c], s, mode='wrap') for c in range(3)], -1); return np.clip(a - k * (lo - a.mean((0, 1))), 0, 1)
def tone(a, mean, sat=1., con=1.):
    g = a.mean(-1, keepdims=True); a = g + (a - g) * sat; m = a.mean((0, 1)); a = (a - m) * con + m; return np.clip(a * (np.array(mean) / a.mean((0, 1))), 0, 1)
hexc = lambda h: [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
grey = lambda a: np.repeat(a.mean(-1, keepdims=True), 3, -1)
def noise(s, seed=0): r = np.random.default_rng(seed); n = nd.gaussian_filter(r.standard_normal((N, N)), s, mode='wrap'); return n / n.std()
def strip(name, layers, q=84):
    im = Image.new('RGB', (N, N * len(layers)))
    for i, (k, a) in enumerate(layers): im.paste(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')), (0, i * N))
    im.save(f'{OUT}/{name}.webp', quality=q, method=6); print(name, [k for k, _ in layers], os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB'); return [k for k, _ in layers]

# ---------------------------------------------------------------- ground (tile = 3 m)
ground = [
    ('grass', tone(flat(lin(zad('ter', 56))), hexc('#616d3f'), .62)), ('meadow', tone(flat(lin(zad('ter', 50))), hexc('#8a8a52'), .8)),
    ('forest', tone(flat(lin(amb('brown_mud_leaves_01'))) * .6 + flat(lin(zad('ter', 35))) * .4, hexc('#5f5138'), .75)), ('soil', tone(flat(lin(Image.open(EZ + 'app/public/dirt_color.jpg'))), hexc('#8a6a4c'), .8, .9)),
    ('straw', tone(flat(lin(zad('ter', 49))), hexc('#b89f68'), .8, 1.2)), ('asphalt', tone(grey(flat(lin(zad('ter', 65)))) * .55 + lin(amb('clean_asphalt')) * .45, hexc('#75767a'), .5, 1.05)),
    ('pavers', tone(lin(amb('PavingStones038')), hexc('#96938d'), .7)), ('cobble', tone(lin(zad('ter', 24)), hexc('#8d867c'), .75)), ('gravel', tone(flat(lin(amb('rocky_trail'))), hexc('#a29682'), .55)),
    ('clay', tone(flat(lin(amb('coast_sand_01'))), hexc('#d6c7a6'), .75, .9)), ('slabs', tone(lin(amb('concrete_pavement_02')), hexc('#a5a098'), .6)), ('crop', tone(flat(lin(zad('st2', 131))), hexc('#7a8248'), .8))]

# ---------------------------------------------------------------- walls and roofs; most are neutral so the house colour can tint them
def height_light(h, k=6., lx=-.5, ly=.7):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = 1 / np.sqrt(1 + gx * gx + gy * gy); return np.clip((-gx * lx - gy * ly * -1 * -1 + .75) * l / .75, 0, 1.7)
def tiles(kind):
    y, x = np.mgrid[0:N, 0:N] / N; nx, ny = (8, 7) if kind == 'pan' else (14, 14); v = y * ny; row = np.floor(v); fv = v - row; u = x * nx + (0 if kind == 'pan' else .5 * (row % 2)); col = np.floor(u) % nx; fu = u - np.floor(u)
    if kind == 'pan': h = .5 + .42 * np.sin(fu * 2 * np.pi * 1. + .6) + .1 * np.sin(fu * 4 * np.pi); h = h * .5 + fv * .55; edge = np.where(fv > .93, .42, 1.) * np.where(fu < .05, .6, 1.)
    else: cut = .72 + .28 * np.sqrt(np.clip(1 - (2 * fu - 1) ** 2, 0, 1)); h = np.where(fv < cut, fv * .8, 0) + .06 * np.cos((fu - .5) * 3); edge = np.where(np.abs(fv - cut) < .045, .42, np.where(fv > cut, .62, 1.)) * np.where((fu < .035) | (fu > .965), .55, 1.)
    r = np.random.default_rng(3); t = r.uniform(.8, 1.12, (ny, nx)); tint = t[row.astype(int) % ny, col.astype(int)]
    ph = grey(flat(lin(amb('Concrete034')), 40, 1)); ph = 1 + (ph / ph.mean() - 1) * 1.6; g = height_light(nd.gaussian_filter(h, (1.2, 1.2), mode='wrap') * 9, .55) * .55 + .45
    wave = (.80 + .30 * np.sin(fu * 2 * np.pi + .9) - .16 * np.exp(-((fu - .97) / .05) ** 2)) * (1.08 - .2 * fv) if kind == 'pan' else 1.04 - .12 * fv
    a = (g * edge * tint * wave)[..., None] * ph; moss = np.clip(noise(9, 5) * .6 + noise(2, 6) * .5 - 1.05 + fv * .35, 0, 1)[..., None]; a = nd.gaussian_filter(a, (.6, .6, 0), mode='wrap'); a = a / a.mean() * .74; return np.clip(a * (1 - moss * .55) + moss * np.array([.42, .44, .34]) * .55, 0, 1)
def trapez(p=16):
    x = np.mgrid[0:N, 0:N][1] / N * p; f = x - np.floor(x); s = .86 + .1 * np.where(f < .42, 1, np.where(f < .5, -2.6, np.where(f < .92, -.25, 1.6))); d = grey(lin(amb('Metal041A'))); return np.clip(nd.gaussian_filter(s, .7, mode='wrap')[..., None] * (d / d.mean()), 0, 1)
def panel():
    y, x = np.mgrid[0:N, 0:N] / N; s = np.where((y * 4) % 1 < .018, .5, 1.) * np.where(x < .006, .55, 1.); d = grey(lin(amb('Metal041A'))); return np.clip(s[..., None] * .92 * (1 + (d / d.mean() - 1) * .5), 0, 1)
def slats():
    x = np.mgrid[0:N, 0:N][1] / N * 20; f = x - np.floor(x); w = lin(amb('Wood048').rotate(90, expand=True)); w = tone(flat(w, 40, .7), hexc('#a9835a'), .85, .8); r = np.random.default_rng(2).uniform(.82, 1.12, 20)[np.floor(x).astype(int) % 20]; return np.clip(w * (np.where(f > .8, .3, 1.) * r)[..., None], 0, 1)
pl = grey(flat(lin(amb('PaintedPlaster004')), 50, .9)); pl = np.clip(1 + (pl / pl.mean() - 1) * .8, 0, 2); fine = 1 + noise(.8, 11)[..., None] * .022 + noise(26, 12)[..., None] * .012
old = grey(flat(lin(amb('plaster_grey_04')), 120, .5)); old = np.clip(1 + (old / old.mean() - 1) * .85, 0, 2)
stone = lambda im, h, s=.7: tone(flat(lin(im), 120, .7), hexc(h), s)
rub = Image.open(STK + 'HortonStone6.jpg').convert('RGB'); rub2 = Image.new('RGB', (512, 512)); rub2.paste(rub, (0, 0)); rub2.paste(rub.transpose(Image.FLIP_LEFT_RIGHT), (0, 256))
walls = [('plaster', np.clip((1 + (pl - 1) * .28) * fine * .95, 0, 1)), ('plasterold', np.clip((1 + (old - 1) * .6) * fine * .92, 0, 1)), ('rubble', stone(rub2, '#b3a58c', .8)), ('sandstone', tone(stone(zad('st2', 53), '#c0a07c'), hexc('#c39d76'), 1.2, 1.15)), ('brick', stone(amb('Bricks051'), '#a4573f', .85)),
    ('planks', tone(lin(Image.open(EV + 'brown_planks_04_2k_jpg/brown_planks_04_diff_2k.jpg')), hexc('#7c6148'), .8)), ('metal', trapez()), ('panel', panel()), ('slats', slats()), ('concrete', grey(flat(lin(amb('Concrete034')), 60)) / .75 * .8), ('pan', tiles('pan')), ('biber', tiles('biber')),
    ('slate', np.clip(tiles('biber') ** 1.1 * .92, 0, 1)), ('roofgravel', tone(grey(flat(lin(zad('ter', 65)))), hexc('#a7a5a0'), .4, .8)), ('oldwood', tone(lin(Image.open(STK + 'oldWood.png')), hexc('#8b7355'), .7)), ('white', np.ones((N, N, 3), 'float32') * .97)]
meta = {'ground': strip('ground', ground, 80), 'walls': strip('walls', walls, 84)}

# interior floors etc.
inn = [('parquet', lin(amb('rectangular_parquet'))), ('woodfloor', tone(lin(Image.open(EV + 'WoodFloor041_2K-JPG/WoodFloor041_2K_Color.jpg')), hexc('#96714c'), .9)), ('tiles', lin(amb('large_floor_tiles_02'))), ('terracotta', lin(amb('floor_tiles_08'))), ('carpet', grey(lin(amb('Carpet011'))) * 1.2), ('marble', lin(amb('Marble012'))), ('ceiling', lin(amb('OfficeCeiling001'))), ('wood', lin(amb('Wood048')))]
meta['inner'] = strip('inner', inn, 78)

# ---------------------------------------------------------------- foliage atlas, 4 x 4 cells of 512
def cell(im, box=None, size=512, pad=8, rot=0, green=None, br=1., bottom=False):
    im = im.convert('RGBA'); im = im.crop(box) if box else im; im = im.rotate(rot, expand=True) if rot else im; bb = im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox(); im = im.crop(bb); s = min((size - 2 * pad) / im.width, (size - 2 * pad) / im.height); im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    c = Image.new('RGBA', (size, size)); c.paste(im, ((size - im.width) // 2, size - im.height - (0 if bottom else pad)), im); a = np.asarray(c).astype('float32'); rgb = a[..., :3] / 255
    if green: m = a[..., 3] > 128; mean = rgb[m].mean(0); rgb = np.clip(rgb * (np.array(hexc(green)) / mean) ** .75, 0, 1)
    rgb = np.clip(rgb * br, 0, 1); al = a[..., 3]; hard = al > 100
    ix = nd.distance_transform_edt(~hard, return_distances=False, return_indices=True); rgb = rgb[ix[0], ix[1]]  # bleed colour outwards, no dark halos
    return np.dstack([rgb * 255, al]).astype('uint8')
P = MV + 'Plants/'; op = lambda *p: Image.open(os.path.join(*p)); find = lambda d, k: [os.path.join(r, f) for r, _, fs in os.walk(P + d) for f in fs if f.endswith('.png') and k in f][0]
def merged(d, c, o):
    a = op(find(d, c)).convert('RGBA'); return a
oakb = merged('Oak', 'Leaves_Color', ''); W0, H0 = oakb.size
A = [cell(op(EZ, 'lib/assets/leaves/oak_color.png'), green='#48622a'), cell(op(EZ, 'lib/assets/leaves/ash_color.png'), green='#4d682e'), cell(op(EZ, 'lib/assets/leaves/pine_color.png'), green='#3f5a34'), cell(zad('gaia', 40), green='#4f6a30'),
     cell(zad('gaia', 184), green='#567634'), cell(zad('gaia', 166), green='#506b38'), None, cell(zad('gaia', 87), green='#4a6434'),
     cell(zad('gaia', 58), bottom=True, green='#6f8447'), cell(zad('gaia', 57), bottom=True, green='#868d52'), cell(zad('gaia', 88), bottom=True, green='#c1a566'), cell(zad('gaia', 138), bottom=True, br=.95),
     cell(zad('gaia', 78), bottom=True, green='#8a9350'), cell(zad('gaia', 95), bottom=True), cell(op(STK, 'stklib_cornField_a.png'), bottom=True, green='#647a3a'), cell(zad('gaia', 56).crop((0, 0, int(zad('gaia', 56).width * .42), zad('gaia', 56).height)), green='#5f7a35')]
hd = np.asarray(zad('gaia', 141).convert('RGB').resize((512, 512))).astype('float32') / 255; hm = hd.mean((0, 1)); hd = np.clip((hm + (hd - hm) * .5) * (np.array(hexc('#46602c')) / hm), 0, 1); A[6] = np.dstack([hd * 255, np.full((512, 512), 255)]).astype('uint8')
atlas = np.zeros((2048, 2048, 4), 'uint8')
for i, c in enumerate(A): atlas[i // 4 * 512:(i // 4 + 1) * 512, i % 4 * 512:(i % 4 + 1) * 512] = c
Image.fromarray(atlas, 'RGBA').resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/foliage_s.webp', quality=82, alpha_quality=80, method=6, exact=True); Image.fromarray(atlas, 'RGBA').save(f'{OUT}/foliage.webp', quality=80, alpha_quality=80, method=6, exact=True)
bark = Image.new('RGB', (512, 512)); b1 = op(EZ, 'lib/assets/bark/oak_color_1k.jpg').convert('RGB').resize((256, 512)); b2 = op(EZ, 'lib/assets/bark/pine_color_1k.jpg').convert('RGB').resize((256, 512)); bark.paste(b1, (0, 0)); bark.paste(b2, (256, 0)); bark.save(f'{OUT}/bark.webp', quality=80)

# ---------------------------------------------------------------- satellite colour (4 m per pixel) and tree heights
jul = np.load(GEO + '/20260704.npy').astype('float32') / 255; may = np.load(GEO + '/20260528.npy').astype('float32') / 255
s = jul * .72 + may * .28; g = s.mean(-1, keepdims=True); s = g + (s - g) * .78; s = np.clip(s, 0, 1) ** .72; warm = (s[..., 0] > s[..., 1] * 1.04)[..., None]; s = np.where(warm, s * np.array([.9, .93, .84]), s * np.array([.98, .98, .82])); s = np.clip(s * .98, 0, 1)
Image.fromarray((s * 255).astype('uint8')).save(f'{OUT}/sat.webp', quality=86, method=6)
chm = np.load(GEO + '/chm.npy').astype('float32'); h4 = chm.reshape(992, 4, 704, 4).max((1, 3)); Image.fromarray(np.clip(h4 * 6, 0, 255).astype('uint8')).save(f'{OUT}/trees.png', optimize=True)
sm = nd.gaussian_filter(chm, 1.1); dens = nd.uniform_filter((chm > 4).astype('float32'), 61); m = (sm == nd.maximum_filter(sm, 7)) & (chm > 2.5) & (dens < .55); zz, xx = np.nonzero(m); hh = nd.maximum_filter(chm, 3)[zz, xx]
o = np.lexsort((xx // 128, zz // 128)); T = np.zeros((len(o), 5), 'uint8'); T[:, 0] = xx[o] & 255; T[:, 1] = xx[o] >> 8; T[:, 2] = zz[o] & 255; T[:, 3] = zz[o] >> 8; T[:, 4] = np.clip(hh[o] * 6, 0, 255); json.dump(dict(about='Tree positions and heights, see tools/build_assets.py', base64=base64.b64encode(T.tobytes()).decode()), open(f'{OUT}/trees.json', 'w')); print('single trees', len(o), 'median height', np.median(hh))
json.dump(meta, open(f'{OUT}/layers.json', 'w'))
for f in sorted(os.listdir(OUT)): print(f'{os.path.getsize(OUT + "/" + f) / 1024:8.0f} KB  {f}')
