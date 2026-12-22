'use strict';
/* Loads the photo textures, satellite colour and measured tree heights. */
{
  const M = Math, A = H.A = { L: { ground: ['grass', 'meadow', 'forest', 'soil', 'straw', 'asphalt', 'pavers', 'cobble', 'gravel', 'clay', 'slabs', 'crop'], walls: ['plaster', 'plasterold', 'rubble', 'sandstone', 'brick', 'planks', 'metal', 'panel', 'slats', 'concrete', 'pan', 'biber', 'slate', 'roofgravel', 'oldwood', 'white', 'clinker', 'ashlar'], inner: ['parquet', 'woodfloor', 'tiles', 'terracotta', 'carpet', 'marble', 'ceiling', 'wood'] }, img: {}, avg: {} };
  const src = n => window.HASSET && window.HASSET[n] || 'assets/' + n;
  const image = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => { A.img[n] = i; ok(i); }; i.onerror = () => no(new Error('missing ' + n)); i.src = src(n); });
  /** binary data travels as base64 inside JSON, so every host serves it and anyone can review it */
  const un = s => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; }, bytes = async n => { const h = window.HASSET && window.HASSET[n], j = h ? JSON.parse(h) : await (await fetch('assets/' + n)).json(); return j.low ? [un(j.base64), un(j.low)] : un(j.base64); };
  A.load = async tick => {
    const fol = H.quality > 0 ? 'foliage.webp' : 'foliage_s.webp', list = ['ground.webp', 'walls.webp', 'inner.webp', fol, 'bark.webp', 'sat.webp', 'trees.png', 'people.webp']; let n = 0; for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) list.push(`air_${i}_${j}.webp`);
    await Promise.all([...list.map(f => image(f).then(() => tick && tick(++n / (list.length + 1)))), bytes('people.json').then(b => { A.people = b.buffer; }), (async () => { const h = window.HASSET && window.HASSET['yards.json']; H.Yards.read(h ? JSON.parse(h) : await (await fetch('assets/yards.json')).json()); })(), bytes('trees.json').then(([b, l]) => { A.bin = b; A.low = l; tick && tick(++n / (list.length + 1)); })]);
    A.img.fol = A.img[fol]; for (const k of ['ground', 'walls', 'inner']) A.img[k] = A.img[k + '.webp'];
    { // two materials of the area made from the photos: ochre clinker of the local clay works and grey-red ashlar
      const im = A.img.walls, S = im.width, n = A.L.walls.length, c = H.canvas(S, S * n), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const turn = (from, to, f) => { const d = g.getImageData(0, S * A.L.walls.indexOf(from), S, S), p = d.data; for (let i = 0; i < p.length; i += 4) { const q = f(p[i], p[i + 1], p[i + 2], i); p[i] = M.min(255, q[0]); p[i + 1] = M.min(255, q[1]); p[i + 2] = M.min(255, q[2]); } g.putImageData(d, 0, S * A.L.walls.indexOf(to)); };
      turn('brick', 'clinker', (r, a, b, i) => { const v = (r * .5 + a * .35 + b * .15) / 118, red = H.clamp((r - b) / 90, 0, 1), y = (i / 4 / S | 0) / S * 14 | 0, x = (i / 4 % S) / S * 5 + (y % 2 ? .5 : 0) | 0, t = H.hash(x + 3, y + 7) * .3 - .15; return [H.lerp(170, 184 + t * 60, red) * v, H.lerp(160, 145 + t * 90, red) * v, H.lerp(142, 104 + t * 70, red) * v]; });
      turn('sandstone', 'ashlar', (r, a, b, i) => { const l = r * .45 + a * .4 + b * .15, X = i / 4 % S, y = (i / 4 / S | 0) / S * 15 | 0, t = H.hash((X / S * 7 + (y % 2) * .5) | 0, y) - .5; return [H.lerp(l, r, .3) * (1 + t * .1), H.lerp(l, a, .3) * (1 + t * .02), H.lerp(l, b, .3) * (1 - t * .1)]; }); A.img.walls = c; }
    const px = (im, w, h) => { const c = H.canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
    // average colour of every layer, linear and css
    for (const k in A.L) { const m = A.L[k].length, d = px(A.img[k], 8, 8 * m); A.avg[k] = A.L[k].map((_, i) => { let r = 0, g = 0, b = 0; for (let j = 0; j < 64; j++) { const q = (i * 64 + j) * 4; r += d[q]; g += d[q + 1]; b += d[q + 2]; } return [r / 64, g / 64, b / 64]; }); }
    A.css = n => { const a = A.avg.ground[A.L.ground.indexOf(n)]; return `rgb(${a.map(v => v | 0)})`; };
    A.sat = px(A.img['sat.webp'], 704, 992); A.chm = px(A.img['trees.png'], 704, 992);
    A.byChunk = new Map(); const W = H.W, B = A.bin; for (let i = 0; i < B.length; i += 5) { const x = B[i] + B[i + 1] * 256 + W.x0 + .5, z = B[i + 2] + B[i + 3] * 256 + W.z0 + .5, k = W.ck(x, z); let l = A.byChunk.get(k); if (!l) A.byChunk.set(k, l = []); if (H.Yards.noTree(x, z)) continue; l.push({ x, z, h: B[i + 4] / 6 }); } for (const [x, z, h] of H.Yards.trees) { const k = W.ck(x, z); if (!A.byChunk.has(k)) A.byChunk.set(k, []); A.byChunk.get(k).push({ x, z, h }); }
    A.bush = new Map(); const Lw = A.low; for (let i = 0; i < Lw.length; i += 5) { const x = (Lw[i] + Lw[i + 1] * 256) * 2 + W.x0 + 1, z = (Lw[i + 2] + Lw[i + 3] * 256) * 2 + W.z0 + 1, k = W.ck(x, z); if (H.Yards.noTree(x, z) || H.Yards.isl.some(q => { const a = q[2] - q[0], b = q[3] - q[1], t = H.clamp(((x - q[0]) * a + (z - q[1]) * b) / (a * a + b * b), 0, 1); return Math.hypot(x - q[0] - a * t, z - q[1] - b * t) < 2.4; })) continue; let l = A.bush.get(k); if (!l) A.bush.set(k, l = []); l.push(x, z, Lw[i + 4] / 60); }
  };
  const at = (x, z) => (H.clamp((z - H.W.z0) / 4 | 0, 0, 991) * 704 + H.clamp((x - H.W.x0) / 4 | 0, 0, 703)) * 4;
  /** satellite colour, 0..255 */
  A.colour = (x, z) => { const k = at(x, z), s = A.sat; return [s[k], s[k + 1], s[k + 2]]; };
  /** measured vegetation height in metres */
  A.tall = (x, z) => A.chm[at(x, z)] / 6;
  A.green = (x, z) => { const [r, g, b] = A.colour(x, z); return (g - r) / (r + g + b) * 3; };
  /** draws the cleaned aerial picture (or its material mask) for x0..x1, z0..z1 in the current metre transform */
  A.air = (g, x0, z0, x1, z1, mk) => { const W = H.W, T = 704, U = 496, k = mk ? 1 : 2, y0 = mk ? 1024 : 0; for (let j = M.max(0, M.floor((z0 - W.z0) / U)); j <= M.min(7, M.floor((z1 - W.z0) / U)); j++) for (let i = M.max(0, M.floor((x0 - W.x0) / T)); i <= M.min(3, M.floor((x1 - W.x0) / T)); i++) { const X = W.x0 + i * T, Z = W.z0 + j * U, a = M.max(0, M.floor(x0 - X) - 2), b = M.min(T, M.ceil(x1 - X) + 2), c = M.max(0, M.floor(z0 - Z) - 2), d = M.min(U, M.ceil(z1 - Z) + 2); if (b > a && d > c) g.drawImage(A.img[`air_${i}_${j}.webp`], a * k, y0 + c * k, (b - a) * k, (d - c) * k, X + a, Z + c, b - a, d - c); } };
  /** strip image -> array texture; extra = canvases [colour, mask] appended after the photos */
  A.array = (k, S) => { const n = A.L[k].length, c = H.canvas(S, S * n), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(A.img[k], 0, 0, S, S * n); const d = g.getImageData(0, 0, S, S * n).data, t = new THREE.DataArrayTexture(new Uint8Array(d.buffer.slice(0)), S, S, n); c.width = 1; return A.setup(t); };
  A.setup = t => { t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = H.quality > 0 ? 8 : 4; t.needsUpdate = true; return t; };
}
