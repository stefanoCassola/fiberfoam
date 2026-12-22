'use strict';
/* Loads the photo textures, satellite colour and measured tree heights. */
{
  const M = Math, A = H.A = { L: { ground: ['grass', 'meadow', 'forest', 'soil', 'straw', 'asphalt', 'pavers', 'cobble', 'gravel', 'clay', 'slabs', 'crop'], walls: ['plaster', 'plasterold', 'rubble', 'sandstone', 'brick', 'planks', 'metal', 'panel', 'slats', 'concrete', 'pan', 'biber', 'slate', 'roofgravel', 'oldwood', 'white'], inner: ['parquet', 'woodfloor', 'tiles', 'terracotta', 'carpet', 'marble', 'ceiling', 'wood'] }, img: {}, avg: {} };
  const src = n => window.HASSET && window.HASSET[n] || 'assets/' + n;
  const image = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => { A.img[n] = i; ok(i); }; i.onerror = () => no(new Error('missing ' + n)); i.src = src(n); });
  /** binary data travels as base64 inside JSON, so every host serves it and anyone can review it */
  const bytes = async n => { const h = window.HASSET && window.HASSET[n], j = h ? JSON.parse(h) : await (await fetch('assets/' + n)).json(), t = atob(j.base64), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };
  A.load = async tick => {
    const fol = H.quality > 0 ? 'foliage.webp' : 'foliage_s.webp', list = ['ground.webp', 'walls.webp', 'inner.webp', fol, 'bark.webp', 'sat.webp', 'trees.png', 'people.webp']; let n = 0;
    await Promise.all([...list.map(f => image(f).then(() => tick && tick(++n / (list.length + 1)))), bytes('people.json').then(b => { A.people = b.buffer; }), bytes('trees.json').then(b => { A.bin = b; tick && tick(++n / (list.length + 1)); })]);
    A.img.fol = A.img[fol]; for (const k of ['ground', 'walls', 'inner']) A.img[k] = A.img[k + '.webp'];
    const px = (im, w, h) => { const c = H.canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
    // average colour of every layer, linear and css
    for (const k in A.L) { const m = A.L[k].length, d = px(A.img[k], 8, 8 * m); A.avg[k] = A.L[k].map((_, i) => { let r = 0, g = 0, b = 0; for (let j = 0; j < 64; j++) { const q = (i * 64 + j) * 4; r += d[q]; g += d[q + 1]; b += d[q + 2]; } return [r / 64, g / 64, b / 64]; }); }
    A.css = n => { const a = A.avg.ground[A.L.ground.indexOf(n)]; return `rgb(${a.map(v => v | 0)})`; };
    A.sat = px(A.img['sat.webp'], 704, 992); A.chm = px(A.img['trees.png'], 704, 992);
    A.byChunk = new Map(); const W = H.W, B = A.bin; for (let i = 0; i < B.length; i += 5) { const x = B[i] + B[i + 1] * 256 + W.x0 + .5, z = B[i + 2] + B[i + 3] * 256 + W.z0 + .5, k = W.ck(x, z); let l = A.byChunk.get(k); if (!l) A.byChunk.set(k, l = []); l.push({ x, z, h: B[i + 4] / 6 }); }
  };
  const at = (x, z) => (H.clamp((z - H.W.z0) / 4 | 0, 0, 991) * 704 + H.clamp((x - H.W.x0) / 4 | 0, 0, 703)) * 4;
  /** satellite colour, 0..255 */
  A.colour = (x, z) => { const k = at(x, z), s = A.sat; return [s[k], s[k + 1], s[k + 2]]; };
  /** measured vegetation height in metres */
  A.tall = (x, z) => A.chm[at(x, z)] / 6;
  A.green = (x, z) => { const [r, g, b] = A.colour(x, z); return (g - r) / (r + g + b) * 3; };
  /** strip image -> array texture; extra = canvases [colour, mask] appended after the photos */
  A.array = (k, S) => { const n = A.L[k].length, c = H.canvas(S, S * n), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(A.img[k], 0, 0, S, S * n); const d = g.getImageData(0, 0, S, S * n).data, t = new THREE.DataArrayTexture(new Uint8Array(d.buffer.slice(0)), S, S, n); c.width = 1; return A.setup(t); };
  A.setup = t => { t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = H.quality > 0 ? 8 : 4; t.needsUpdate = true; return t; };
}
