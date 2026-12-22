#!/usr/bin/env python3
"""Builds the villagers: MakeHuman-derived CC0 bodies, clothes and hair -> small skinned meshes in the game's own pose.

usage: build_people.py ASSET_DIR OUT_DIR   (ASSET_DIR = assets folder of the npm package named in CREDITS.md)"""
import gzip, json, math, os, shutil, struct, sys, tempfile
import numpy as np
from PIL import Image
import pymeshlab as ml
from scipy.spatial import cKDTree
P, OUT = sys.argv[1] + '/', sys.argv[2] + '/'
def pack(f):
    b = gzip.decompress(open(P + f, 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = (8 + n + 3) // 4 * 4; T = dict(Uint32Array='<u4', Float32Array='<f4', Uint8Array='u1', Uint16Array='<u2'); return h['meta'], {a['name']: np.frombuffer(b, T[a['type']], a['length'], o + a['offset']) for a in h['arrays']}
BM, BA = pack('base.pack'); TM, TA = pack('targets.pack'); base = BA['positions'].reshape(-1, 3).astype('f8'); NV = len(base)
def target(name):
    o, c, s = TM['targets'][name]; i = np.cumsum(TA['idx'][o:o + c].astype('i8')); d = np.stack([(TA[k + 'lo'][o:o + c].astype('i4') | TA[k + 'hi'][o:o + c].astype('i4') << 8).astype('u2').astype('i2') for k in 'xyz'], 1) * s; out = np.zeros((NV, 3)); out[i] = d; return out
# ten rigid parts of the game's skeleton
PART = {}
for b in BM['bones']:
    n = b['name']; s = 0 if n.endswith('.L') else 1 if n.endswith('.R') else -1; r = n.split('.')[0]
    if r.startswith(('upperarm',)): p = 2 + s
    elif r.startswith(('lowerarm', 'wrist', 'finger', 'metacarpal')): p = 4 + s
    elif r.startswith('upperleg'): p = 6 + s
    elif r.startswith(('lowerleg', 'foot', 'toe')): p = 8 + s
    elif r.startswith(('head', 'jaw', 'eye', 'levator', 'oculi', 'orbic', 'oris', 'risor', 'special', 'temporal', 'tongue', 'neck02', 'neck03')): p = 1
    else: p = 0
    PART[len(PART)] = p
W10 = np.zeros((NV, 10)); off, bone, val = BA['wOff'], BA['wBone'], BA['wVal']
for v in range(NV):
    for k in range(off[v], off[v + 1]): W10[v, PART[int(bone[k])]] += val[k]
W10 /= np.maximum(W10.sum(1, keepdims=True), 1e-6)
J = lambda pos, n: pos[BM['joints'][n]].mean(0)
def quads(sizes, fv, fu):
    o = 0; tv, tu = [], []
    if len(sizes) == 0: sizes = np.full(len(fv) // 4, 4)
    step = 4 if len(fv) == 4 * len(sizes) else 0
    for n in map(int, sizes):
        a, b = fv[o:o + n], fu[o:o + n]
        for i in range(1, int(n) - 1): tv.append((a[0], a[i], a[i + 1])); tu.append((b[0], b[i], b[i + 1]))
        o += step or n
    return np.array(tv), np.array(tu)
bf, bu = quads([], BA['faceVerts'], BA['faceUVs']); real = (BA['regions'][bf] != 255).all(1); bf, bu = bf[real], bu[real]; buv = BA['uvs'].reshape(-1, 2)
def fit(f, pos):
    m, A = pack('proxies/' + f + '.pack'); r = A['refs'].reshape(-1, 3); w = A['weights'].reshape(-1, 3); sc = np.array([abs(pos[a][k] - pos[b][k]) / d for k, (a, b, d) in enumerate(m['scale'])]); v = (pos[r] * w[..., None]).sum(1) + A['offsets'].reshape(-1, 3) * sc
    wt = (W10[r] * np.clip(w, 0, 1)[..., None]).sum(1); wt /= np.maximum(wt.sum(1, keepdims=True), 1e-6); tv, tu = quads(A['faceSizes'], A['faceVerts'], A['faceUVs']); return dict(v=v, w=wt, f=tv, fu=tu, uv=A['uvs'].reshape(-1, 2), hide=A['deleteVerts'], tex=m.get('material', {}).get('diffuse'))
def split(v, w, f, uv, fu):
    key = f.reshape(-1).astype('i8') * 1000003 + fu.reshape(-1); u, first, inv = np.unique(key, return_index=True, return_inverse=True); return v[f.reshape(-1)[first]], w[f.reshape(-1)[first]], uv[fu.reshape(-1)[first]], inv.reshape(-1, 3)
def reduce(v, w, f, uv, fu, target):
    if len(f) > target:
        d = tempfile.mkdtemp(); Image.new('RGB', (4, 4)).save(d + '/t.png'); open(d + '/m.mtl', 'w').write('newmtl a\nmap_Kd t.png\n')
        with open(d + '/m.obj', 'w') as o:
            o.write('mtllib m.mtl\n'); o.writelines('v %.6f %.6f %.6f\n' % tuple(p) for p in v); o.writelines('vt %.6f %.6f\n' % tuple(p) for p in uv); o.write('usemtl a\n'); o.writelines('f %d/%d %d/%d %d/%d\n' % (p[0] + 1, t[0] + 1, p[1] + 1, t[1] + 1, p[2] + 1, t[2] + 1) for p, t in zip(f, fu))
        ms = ml.MeshSet(verbose=False); ms.load_new_mesh(d + '/m.obj'); shutil.rmtree(d)
        ms.apply_filter('meshing_decimation_quadric_edge_collapse_with_texture', targetfacenum=int(target), qualitythr=.3, extratcoordw=1., preserveboundary=True, boundaryweight=2., optimalplacement=True, preservenormal=True)
        m = ms.current_mesh(); nv, nf, nt = m.vertex_matrix(), m.face_matrix(), m.wedge_tex_coord_matrix(); d, i = cKDTree(v).query(nv, k=4); q = 1 / (d + 1e-4); nw = (w[i] * q[..., None]).sum(1) / q.sum(1)[:, None]; ft = np.arange(len(nf) * 3).reshape(-1, 3); t = np.round(nt, 4); ut, inv = np.unique(t, axis=0, return_inverse=True); return split(nv, nw, nf, ut, inv.reshape(-1, 3))
    return split(v, w, f, uv, fu)
# target joints of the game skeleton (metres, left side), arms hanging
def rest(pos):
    """returns a function that moves points from the A-pose into the hanging rest pose with the game's joint positions"""
    j = lambda n: J(pos, n); foot = pos[BA['regions'] != 255][:, 1].min(); S = {}
    hip, kn, an, sh, el, wr, neck = j('upperleg01.L____head'), j('lowerleg01.L____head'), j('foot.L____head'), j('upperarm01.L____head'), j('lowerarm01.L____head'), j('wrist.L____head'), j('neck02____head')
    legk = .92 / (hip[1] - foot); T = {}
    def seg(a, b, A, B, wide):
        a, b, A, B = map(np.asarray, (a, b, A, B)); d0, d1 = b - a, B - A; l0, l1 = np.linalg.norm(d0), np.linalg.norm(d1); u, v = d0 / l0, d1 / l1; c = np.cross(u, v); s = np.linalg.norm(c); co = u @ v; K = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]]); R = np.eye(3) + K + K @ K * ((1 - co) / (s * s + 1e-12)); along = l1 / l0
        def f(p): q = p - a; t = (q @ u)[:, None] * u; return ((t * along + (q - t) * wide) @ R.T) + A
        return f
    k = .1 * (1.0); wide = legk
    for s, sg in ((0, 1), (1, -1)):
        m = np.array([sg, 1, 1]); f = lambda *a: None
        T[6 + s] = seg(hip * m, kn * m, (.092 * sg, .92, 0), (.095 * sg, .5, .004), wide); T[8 + s] = seg(kn * m, an * m, (.095 * sg, .5, .004), (.098 * sg, .082, -.012), wide)
        T[2 + s] = seg(sh * m, el * m, (.19 * sg, 1.425, 0), (.245 * sg, 1.165, -.005), .1); T[4 + s] = seg(el * m, wr * m, (.245 * sg, 1.165, -.005), (.262 * sg, .925, .03), .1)
    y0, y1 = hip[1], neck[1]; kt = (1.50 - .92) / (y1 - y0)
    T[0] = lambda p: np.stack([p[:, 0] * .1, .92 + (p[:, 1] - y0) * kt, (p[:, 2] - hip[2]) * .1], 1); T[1] = lambda p: np.stack([p[:, 0] * .1, 1.50 + (p[:, 1] - y1) * .1, (p[:, 2] - neck[2]) * .1 - .012], 1)
    def go(v, w): out = np.zeros((len(v), 3)); [np.add(out, T[k](v) * w[:, k:k + 1], out=out) for k in range(10)]; return out
    return go
def texture(name, skin=False):
    im = Image.open(P + 'textures/' + name); return im.convert('RGBA')
def islands(f, uv):
    """connected texture islands of a reduced mesh: label per vertex"""
    p = np.arange(len(uv)); _, same = np.unique(np.round(uv, 4), axis=0, return_inverse=True); same = same.reshape(-1); first = {}; [first.setdefault(int(k), i) for i, k in enumerate(same)]; p = np.array([first[int(k)] for k in same])
    def root(i):
        while p[i] != i: p[i] = p[p[i]]; i = p[i]
        return i
    for a, b, c in f: ra = root(a); p[root(b)] = ra; p[root(c)] = ra
    return np.array([root(i) for i in range(len(uv))])
def repack(im, v, w, uv, f, cw, ch):
    """keeps only the skin that is really visible and packs its islands tightly; everything else becomes plain skin tone"""
    lab = islands(f, uv); ids, cnt = np.unique(lab[f[:, 0]], return_counts=True); a = np.asarray(im.convert('RGB')).astype('f4'); boxes = []
    for i in ids: q = uv[lab == i]; boxes.append((i, q.min(0), q.max(0)))
    boxes.sort(key=lambda b: -(b[2] - b[1])[1]); scale = 6000.
    while True:
        x = y = 2; row = 0; put = {}; ok = True
        for i, lo, hi in boxes:
            bw, bh = ((hi - lo) * scale).astype(int) + 5
            if x + bw > cw: x = 2; y += row; row = 0
            if x + bw > cw or y + bh > ch: ok = False; break
            put[i] = (x, y); x += bw; row = max(row, bh)
        if ok: break
        scale *= .97
    mean = a[::16, ::16].reshape(-1, 3); mean = np.median(mean, 0); out = Image.new('RGB', (cw, ch), tuple(int(k) for k in mean)); nuv = np.zeros_like(uv); from PIL import ImageDraw, ImageFilter
    for i, lo, hi in boxes:
        bw, bh = ((hi - lo) * scale).astype(int) + 4; X, Y = put[i]; m = 2 / scale; src = im.convert('RGB').crop((int((lo[0] - m) * im.width), int((1 - hi[1] - m) * im.height), int((hi[0] + m) * im.width), int((1 - lo[1] + m) * im.height))).resize((bw, bh), Image.LANCZOS); mk = Image.new('L', (bw, bh)); d = ImageDraw.Draw(mk); loc = np.stack([(uv[:, 0] - lo[0]) * scale + 2, (hi[1] - uv[:, 1]) * scale + 2], 1)
        for t in f[lab[f[:, 0]] == i]: d.polygon([tuple(loc[k]) for k in t], fill=255)
        out.paste(src, (X, Y), mk.filter(ImageFilter.MaxFilter(5))); sel = lab == i; nuv[sel] = np.stack([(X + loc[sel, 0]) / cw, 1 - (Y + loc[sel, 1]) / ch], 1)
    return out.convert('RGBA'), nuv
def unprint(im, rects):
    """removes shirt prints: fills the patch from its left and right neighbours"""
    a = np.asarray(im).astype('f4').copy(); h, w = a.shape[:2]; r = np.random.default_rng(1)
    for x0, y0, x1, y1 in rects:
        x0, x1, y0, y1 = int(x0 * w), int(x1 * w), int(y0 * h), int(y1 * h); L, R = a[y0:y1, x0 - 6:x0].mean(1, keepdims=True), a[y0:y1, x1:x1 + 6].mean(1, keepdims=True); t = np.linspace(0, 1, x1 - x0)[None, :, None]; a[y0:y1, x0:x1] = L * (1 - t) + R * t + r.normal(0, 2.2, (y1 - y0, x1 - x0, 1)) * [1, 1, 1, 0]
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA')
PRINT = {'male_casualsuit06': [(.17, .1, .32, .16), (.44, .09, .7, .21)], 'male_casualsuit02': [(.45, .05, .68, .29)], 'male_casualsuit04': [(.45, .05, .68, .29)], 'female_casualsuit01': [(.6, .08, .86, .33)], 'female_casualsuit02': [(.6, .08, .86, .33)]}
BUDGET = dict(outfit=1500, head=700, hands=420, hair=520, shoes=200, eyes=48)
CELL = dict(outfit=(0, 0, 640, 640), head=(640, 0, 384, 512), hair=(640, 512, 384, 384), hands=(0, 640, 320, 384), shoes=(320, 640, 256, 256), eyes=(576, 896, 64, 64))
def make(c):
    g, age = c['sex'], c.get('age', 0); m, w = c.get('muscle', 'average'), c.get('weight', 'average'); pos = base.copy()
    for t, k in ((f'caucasian-{g}-young', 1 - age), (f'caucasian-{g}-old', age)): pos += k * target('macrodetails/' + (t if c.get('race') is None else t.replace('caucasian', c['race'])))
    for a, k in (('young', 1 - age), ('old', age)): pos += k * target(f'macrodetails/universal-{g}-{a}-{m}muscle-{w}weight')
    for t, k in c.get('mod', {}).items(): pos += k * target(t)
    go = rest(pos); parts = []; hidden = np.zeros(NV, bool); clothes = []
    for slot in ('outfit', 'shoes'): q = fit(f"{'shoes' if slot == 'shoes' else 'outfit'}_{c[slot]}", pos); hidden[q['hide']] = True; clothes.append((slot, q))
    vis = ~hidden[bf].any(1); ishead = (W10[bf][..., 1].mean(1) > .5)
    for slot, sel in (('head', vis & ishead), ('hands', vis & ~ishead)):
        if sel.sum() > 5: parts.append((slot, reduce(pos, W10, bf[sel], buv, bu[sel], BUDGET[slot]), c['skin']))
    for slot, q in clothes: parts.append((slot, reduce(q['v'], q['w'], q['f'], q['uv'], q['fu'], BUDGET[slot]), c.get('tex') if slot == 'outfit' and c.get('tex') else q['tex']))
    if c.get('hair'): q = fit('hair_' + c['hair'], pos); q['w'][:] = 0; q['w'][:, 1] = 1; low = np.clip((J(pos, 'neck02____head')[1] - 1.2 - q['v'][:, 1]) / 1.2, 0, 1); q['w'][:, 0] = low; q['w'][:, 1] = 1 - low; parts.append(('hair', reduce(q['v'], q['w'], q['f'], q['uv'], q['fu'], c.get('hairn', BUDGET['hair'])), q['tex']))
    q = fit('eyes_low-poly', pos); q['w'][:] = 0; q['w'][:, 1] = 1; parts.append(('eyes', reduce(q['v'], q['w'], q['f'], q['uv'], q['fu'], 200), 'eyes_' + c.get('eyes', 'brown') + '.png'))
    atlas = Image.new('RGBA', (1024, 1024), (90, 80, 70, 255)); V, Wt, U, F, S = [], [], [], [], []; n = 0
    for slot, (v, w, uv, f), tex in parts:
        im = texture(tex); x0, y0, cw, ch = CELL[slot]
        if slot in ('head', 'hands'): im, uv = repack(im, v, w, uv, f, cw, ch); atlas.paste(im, (x0, y0)); U.append(np.stack([(x0 + uv[:, 0] * cw) / 1024, (y0 + (1 - uv[:, 1]) * ch) / 1024], 1)); V.append(go(v, w)); Wt.append(w); F.append(f + n); S.append(np.full(len(v), 1 if slot == 'head' else 2)); n += len(v); continue
        lo, hi = np.clip(uv.min(0) - .004, 0, 1), np.clip(uv.max(0) + .004, 0, 1); bx = (lo[0] * im.width, (1 - hi[1]) * im.height, hi[0] * im.width, (1 - lo[1]) * im.height); im = im.crop(tuple(map(int, bx))).resize((cw, ch), Image.LANCZOS)
        if slot == 'hair':
            a = np.asarray(im).astype('f4'); al = a[..., 3:] / 255; blur = np.asarray(im.resize((cw // 16, ch // 16), Image.BOX).resize((cw, ch))).astype('f4'); mean = (a[..., :3] * al).sum((0, 1)) / max(al.sum(), 1); rgb = a[..., :3] * al + (1 - al) * mean; g0 = rgb.mean(-1, keepdims=True); rgb = g0 / max(g0[al[..., 0] > .5].mean(), 1) * 118; im = Image.fromarray(np.dstack([np.repeat(np.clip(rgb, 0, 255), 3, -1), np.clip(a[..., 3] * 1.25, 0, 255)]).astype('uint8'), 'RGBA')
        else: im.putalpha(255)
        if slot == 'outfit' and c['outfit'] in PRINT: im = unprint(im, PRINT[c['outfit']])
        atlas.paste(im, (x0, y0)); t = (uv - lo) / (hi - lo); t = np.clip(t, .004, .996); U.append(np.stack([(x0 + t[:, 0] * cw) / 1024, (y0 + (1 - t[:, 1]) * ch) / 1024], 1)); V.append(go(v, w)); Wt.append(w); F.append(f + n); S.append(np.full(len(v), ['outfit', 'head', 'hands', 'hair', 'shoes', 'eyes'].index(slot))); n += len(v)
    V, Wt, U, F, S = map(np.concatenate, (V, Wt, U, F, S)); V[:, 1] -= V[:, 1].min()
    N = np.zeros_like(V); e = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); [np.add.at(N, F[:, k], e) for k in range(3)]
    _, inv = np.unique(np.round(V, 4), axis=0, return_inverse=True); inv = inv.reshape(-1); acc = np.zeros((inv.max() + 1, 3)); np.add.at(acc, inv, N); N = acc[inv]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    o = np.argsort(-Wt, 1)[:, :2]; a = np.take_along_axis(Wt, o, 1); bw = a[:, 0] / np.maximum(a.sum(1), 1e-6)
    print(f"{c['id']:9} verts {len(V)} tris {len(F)} height {V[:, 1].max():.2f}", {s: len(p[3]) for s, p, _ in parts}); return V, N, U, np.column_stack([o, (bw * 255).round(), S]), F, atlas
D = 'macrodetails/'; ST = 'stomach/stomach-pregnant-incr'
WHO = [
    dict(id='jockel', sex='male', outfit='male_casualsuit06', shoes='shoes01', hair='short04', skin='skin_young_caucasian_male.jpg', eyes='blue'),
    dict(id='m1', sex='male', age=.35, outfit='male_casualsuit02', shoes='shoes02', hair='short02', skin='skin_middleage_caucasian_male.jpg'),
    dict(id='m2', sex='male', age=1, weight='max', outfit='male_casualsuit03', shoes='shoes04', hair='short03', skin='skin_old_caucasian_male.jpg', mod={ST: .45}),
    dict(id='m3', sex='male', age=.1, race='african', outfit='male_casualsuit04', shoes='shoes05', hair='short03', skin='skin_young_african_male.jpg', eyes='darkbrown'),
    dict(id='m4', sex='male', age=.5, weight='max', outfit='male_casualsuit05', shoes='shoes06', hair='short01', skin='skin_middleage_caucasian_male.jpg', mod={ST: .5}),
    dict(id='work', sex='male', age=.4, muscle='max', outfit='male_worksuit01', shoes='shoes04', hair='short04', skin='skin_middleage_caucasian_male.jpg', eyes='grey'),
    dict(id='suit', sex='male', age=.7, outfit='male_elegantsuit01', shoes='shoes02', hair='short02', skin='skin_old_caucasian_male.jpg', eyes='ice', mod={ST: .25}),
    dict(id='m5', sex='male', outfit='male_casualsuit01', shoes='shoes01', hair='short02', skin='skin_young_caucasian_male2.jpg', eyes='green'),
    dict(id='aenne', sex='female', outfit='female_casualsuit01', shoes='shoes01', hair='ponytail01', skin='skin_young_caucasian_female.jpg', eyes='green'),
    dict(id='f1', sex='female', age=.3, outfit='female_casualsuit02', shoes='shoes03', hair='long01', skin='skin_middleage_caucasian_female.jpg'),
    dict(id='f2', sex='female', outfit='female_sportsuit01', shoes='shoes01', hair='braid01', skin='skin_young_african_female.jpg', race='african', eyes='darkbrown'),
    dict(id='f3', sex='female', age=.45, outfit='female_elegantsuit01', shoes='shoes03', hair='bob02', skin='skin_middleage_caucasian_female.jpg', eyes='blue'),
    dict(id='f4', sex='female', age=1, weight='max', outfit='female_casualsuit02', shoes='shoes06', hair='toigo_curled_under_bob', skin='skin_old_caucasian_female.jpg', eyes='grey', tex='outfit_female_casualsuit02.jpg'),
    dict(id='f5', sex='female', age=.1, race='asian', outfit='female_casualsuit01', shoes='shoes05', hair='toigo_blunt_bob_with_bangs', skin='skin_young_asian_female.jpg', eyes='darkbrown'),
]
if len(sys.argv) > 3: WHO = [w for w in WHO if w['id'] in sys.argv[3].split(',')]
bins, meta, sheet = [], [], Image.new('RGBA', (1024 * 4, 1024 * math.ceil(len(WHO) / 4)))
for i, c in enumerate(WHO):
    V, N, U, A, F, at = make(c); q = [np.round(V * 8192).clip(-32767, 32767).astype('<i2'), np.round(N * 127).astype('i1'), np.round(U * 65535).clip(0, 65535).astype('<u2'), A.astype('u1'), F.astype('<u2')]; bins += [x.tobytes() + b'\0' * (-len(x.tobytes()) % 4) for x in q]; meta.append([c['id'], 1 if c['sex'] == 'female' else 0, len(V), len(F)]); sheet.paste(at, (i % 4 * 1024, i // 4 * 1024))
h = json.dumps(meta).encode(); h += b' ' * (-(len(h) + 4) % 4); open(OUT + 'people.bin', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(bins)); S = sheet.resize((sheet.width // 2, sheet.height // 2), Image.LANCZOS); S.save(OUT + 'people.webp', quality=82, alpha_quality=70, method=6, exact=True); print(os.path.getsize(OUT + 'people.bin') // 1024, 'KB mesh', os.path.getsize(OUT + 'people.webp') // 1024, 'KB texture')
