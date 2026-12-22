'use strict';
/* Ground: height-field chunks whose texture (roads, kerbs, fields, yards) is painted on the fly. */
{
  const M = Math, W = H.W, T = H.T = { map: null };
  const path = (g, p, close) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); if (close) g.closePath(); };
  const hit = (a, x0, z0, x1, z1, m = 0) => a[0] - m < x1 && a[2] + m > x0 && a[1] - m < z1 && a[3] + m > z0;
  const offset = (p, o) => { const r = new Float32Array(p.length), n = p.length; for (let i = 0; i < n; i += 2) { const a = M.max(0, i - 2), b = M.min(n - 2, i + 2), dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], l = M.hypot(dx, dz) || 1; r[i] = p[i] - dz / l * o; r[i + 1] = p[i + 1] + dx / l * o; } return r; };
  T.offset = offset;
  const axis = l => { if (l.ax != null) return l.ax; let b = 0, a = 0; for (let i = 0; i < l.p.length - 2; i += 2) { const d = M.hypot(l.p[i + 2] - l.p[i], l.p[i + 3] - l.p[i + 1]); if (d > b) { b = d; a = M.atan2(l.p[i + 3] - l.p[i + 1], l.p[i + 2] - l.p[i]); } } return l.ax = a; };
  T.axis = axis;
  /** average satellite colour over a polygon: [r,g,b] 0..255 */
  T.landCol = l => { if (l.lc) return l.lc; const b = l.bb, c = [0, 0, 0]; let n = 0; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const x = H.lerp(b[0], b[2], (i + .5) / 7), z = H.lerp(b[1], b[3], (j + .5) / 7); if (!W.inPoly(l.p, x, z)) continue; const q = H.A.colour(x, z); c[0] += q[0]; c[1] += q[1]; c[2] += q[2]; n++; } return l.lc = n ? c.map(v => v / n) : H.A.colour((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); };
  /** what grows on a field, read from the satellite picture: 0 stubble, 1 green crop, 2 maize, 3 ploughed, 4 sunflowers */
  T.crop = l => { if (l.crop != null) return l.crop; const [r, g, b] = T.landCol(l), v = r + g + b, h = H.hash(l.p[0], l.p[1]); return l.crop = g > r * 1.02 ? (v < 250 && h < .5 ? 2 : 1) : v > 390 ? 0 : h < .07 ? 4 : v > 330 ? 0 : 3; };
  // mask colours: red asphalt, green pavers, blue grass, black bare soil, white road paint
  const MK = { grass: '#00f', meadow: '#00f', forest: '#000', soil: '#000', straw: '#000', crop: '#00f', asphalt: '#f00', asphalt2: '#f00', patch: '#f00', pavers: '#0f0', cobble: '#0f0', slabs: '#0f0', gravel: '#000', clay: '#000' };
  const CL = { asphalt2: 'rgb(132,131,129)', patch: 'rgb(98,99,102)' };

  /** paints the rectangle x0..x1,z0..z1 at s pixels per metre. mk=true paints the material mask instead of colours */
  T.paint = (g, x0, z0, x1, z1, s, lod, mk = false) => {
    const fine = lod === 0, A = H.A, F = n => mk ? MK[n] : CL[n] || (CL[n] = A.css(n)), K = (c, m) => mk ? m : c, big = !mk;
    g.setTransform(s, 0, 0, s, -x0 * s, -z0 * s); g.lineJoin = g.lineCap = 'round'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.globalAlpha = 1;
    if (mk) { g.fillStyle = MK.grass; g.fillRect(x0, z0, x1 - x0, z1 - z0); } else g.drawImage(A.img['sat.webp'], W.x0, W.z0, W.x1 - W.x0, W.z1 - W.z0);
    const bs = []; { const c0 = M.floor((x0 - 40 - W.x0) / W.C), c1 = M.floor((x1 + 40 - W.x0) / W.C), d0 = M.floor((z0 - 40 - W.z0) / W.C), d1 = M.floor((z1 + 40 - W.z0) / W.C); for (let i = c0; i <= c1; i++) for (let j = d0; j <= d1; j++) for (const b of W.bchunk.get(i + j * 64) || []) if (hit(b.bb, x0, z0, x1, z1, 24)) bs.push(b); }
    // gardens: between houses the satellite pixels are mixed with roofs, so lawn is laid over them
    if (big) { g.strokeStyle = F('grass'); g.globalAlpha = .45; for (const [w, n] of [[34, 1], [22, 1], [12, 1]]) { g.lineWidth = w; for (const b of bs) { path(g, b.p, 1); g.stroke(); } } g.globalAlpha = 1; }
    const fillL = (l, c, a = 1) => { g.fillStyle = c; g.globalAlpha = a; g.fill('evenodd'); g.globalAlpha = 1; };
    const rows = (l, st, w, c, al, off = 0) => { const b = l.bb, a = axis(l), cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, R = M.hypot(b[2] - b[0], b[3] - b[1]) / 2, lim = M.hypot(x1 - x0, z1 - z0) / 2 + 2, ca = M.cos(a), sa = M.sin(a), ox = (x0 + x1) / 2 - cx, oz = (z0 + z1) / 2 - cz, mx = ox * ca + oz * sa, mz = -ox * sa + oz * ca; g.save(); g.clip('evenodd'); g.translate(cx, cz); g.rotate(a); g.strokeStyle = c; g.globalAlpha = al; g.lineWidth = w; g.beginPath(); for (let v = M.floor(M.max(-R, mz - lim) / st) * st + off; v < M.min(R, mz + lim); v += st) { g.moveTo(M.max(-R, mx - lim), v); g.lineTo(M.min(R, mx + lim), v); } g.stroke(); g.restore(); };
    for (const l of W.land) {
      if (!hit(l.bb, x0, z0, x1, z1) || l.k === 17) continue;
      path(g, l.p, 1); for (const h of l.holes) { g.moveTo(h[0], h[1]); for (let i = 2; i < h.length; i += 2) g.lineTo(h[i], h[i + 1]); g.closePath(); }
      const a = axis(l);
      switch (l.k) {
        case 1: { const c = T.crop(l); if (mk) { fillL(l, c === 1 || c === 2 ? MK.grass : MK.soil); break; } const q = T.landCol(l); fillL(l, `rgb(${q.map(v => v | 0)})`, .45); if (lod < 2) { if (c === 3) rows(l, 1.5, .5, 'rgb(60,42,28)', .22); else if (c === 0) rows(l, 1.2, .35, 'rgb(225,205,160)', .3); else rows(l, 1.1, .45, 'rgb(40,58,22)', .25); for (const o of [0, 1.8]) rows(l, 18, .45, 'rgb(105,82,58)', fine ? .5 : .35, o); } break; }
        case 2: if (mk) fillL(l, MK.meadow); else fillL(l, F('meadow'), .3); break;
        case 3: if (mk) { fillL(l, MK.grass); rows(l, 2.4, .9, MK.soil, 1); } else { fillL(l, F('meadow'), .5); if (lod < 2) rows(l, 2.4, .9, F('soil'), .7); } break;
        case 4: fillL(l, F('meadow'), mk ? 1 : .5); break;
        case 5: fillL(l, F('grass'), mk ? 1 : .7); if (fine) { g.save(); g.clip('evenodd'); g.fillStyle = F('soil'); const b = l.bb; for (let x = M.floor(b[0] / 7) * 7; x < b[2]; x += 7) for (let z = M.floor(b[1] / 9) * 9; z < b[3]; z += 9) if (H.hash(x, z) < .5) g.fillRect(x, z, 4.5, 2.4); g.restore(); } break;
        case 6: if (mk || lod < 2) fillL(l, F('forest')); else fillL(l, '#39482a', .35); break;
        case 7: fillL(l, F('meadow'), mk ? 1 : .35); break;
        case 8: fillL(l, F('grass'), mk ? 1 : .8); break;
        case 9: fillL(l, F('asphalt2'), mk ? 1 : .75); break;
        case 10: fillL(l, F('gravel'), mk ? 1 : .75); break;
        case 11: case 14: fillL(l, F('clay'), mk ? 1 : .35); break;
        case 12: fillL(l, F('grass'), mk ? 1 : .75); if (lod < 2) { g.save(); g.clip('evenodd'); const b = l.bb; g.translate((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); g.rotate(a); g.strokeStyle = F('gravel'); g.lineWidth = 1.5; const R = 160; g.beginPath(); for (let v = -R; v < R; v += 13) { g.moveTo(-R, v); g.lineTo(R, v); } for (let v = -R; v < R; v += 34) { g.moveTo(v, -R); g.lineTo(v, R); } g.stroke(); g.restore(); } break;
        case 13: { g.save(); g.clip(); g.fillStyle = K('#5f7f3e', '#00f'); g.fill(); const b = l.bb, cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2; g.translate(cx, cz); g.rotate(a); let u = 0, v = 0; for (let i = 0; i < l.p.length; i += 2) { const dx = l.p[i] - cx, dz = l.p[i + 1] - cz; u = M.max(u, M.abs(dx * M.cos(a) + dz * M.sin(a))); v = M.max(v, M.abs(-dx * M.sin(a) + dz * M.cos(a))); } if (big) { g.globalAlpha = .22; g.fillStyle = '#86a356'; for (let x = -u; x < u; x += 10) g.fillRect(x, -v, 5, v * 2); g.globalAlpha = 1; } g.strokeStyle = K('#d9dccf', '#fff'); g.lineWidth = .18; const U = u - 1.5, V = v - 1.5; g.strokeRect(-U, -V, U * 2, V * 2); if (u > 28) { g.beginPath(); g.moveTo(0, -V); g.lineTo(0, V); g.moveTo(9.1, 0); g.arc(0, 0, 9.1, 0, 7); g.stroke(); for (const q of [-1, 1]) { g.strokeRect(q > 0 ? U - 16.5 : -U, -M.min(20, V), 16.5, M.min(40, V * 2)); g.strokeRect(q > 0 ? U - 5.5 : -U, -9, 5.5, 18); } } g.restore(); break; }
        case 15: fillL(l, F('pavers')); break;
        case 16: fillL(l, F('grass'), mk ? 1 : .7); break;
      }
    }
    for (const p of W.streams) if (hit(p.bb, x0, z0, x1, z1, 4)) { path(g, p); if (big) { g.strokeStyle = '#5d6a3a'; g.lineWidth = 3.4; g.stroke(); g.strokeStyle = '#4a5a50'; } else g.strokeStyle = '#000'; g.lineWidth = 1.1; g.stroke(); }
    // paved courtyards of the old centres, workshop yards, terraces
    for (const b of bs) if (b.old || b.kind === 4 || b.kind === 7) { path(g, b.p, 1); g.strokeStyle = F(b.kind === 4 ? 'asphalt2' : b.seed % 3 ? 'pavers' : 'cobble'); g.lineWidth = b.kind === 4 ? 14 : 7; g.stroke(); }
    if (fine) for (const b of bs) if (b.kind === 0 && !b.old) { path(g, b.p, 1); g.strokeStyle = F(b.seed % 3 ? 'pavers' : 'gravel'); g.lineWidth = b.seed % 4 ? 1.6 : 5; g.stroke(); }
    if (lod < 2) for (const b of bs) if (b.door >= 0 && b.kind !== 5) { const r = b.rd === undefined ? (b.rd = W.near(b.dx, b.dz, 34, e => e.c > 0 && e.c < 9)) : b.rd; if (r) { g.strokeStyle = F(b.seed % 3 ? 'pavers' : 'asphalt2'); g.lineWidth = b.kind === 2 ? 3.2 : b.poi ? 4 : b.seed % 5 < 2 ? 3.4 : 1.6; g.beginPath(); g.moveTo(b.dx, b.dz); g.lineTo(r.x, r.z); g.stroke(); } }
    const E = W.edges.filter(e => hit(e.bb, x0, z0, x1, z1, 9) && e.cls !== 'rail');
    for (const e of E) if (e.c === 9 || e.c === 10) { path(g, e.p); if (big) g.globalAlpha = .85; g.strokeStyle = F(e.c === 9 ? 'gravel' : 'soil'); g.lineWidth = e.w; g.stroke(); if (e.c === 9 && lod < 2) { if (big) g.globalAlpha = .7; g.strokeStyle = F('meadow'); g.lineWidth = .7; g.stroke(); } g.globalAlpha = 1; }
    for (const e of E) if (e.c === 11 || e.c === 12) { path(g, e.p); g.strokeStyle = F('pavers'); g.lineWidth = e.w; g.stroke(); }
    for (const l of W.land) if (l.k === 17 && hit(l.bb, x0, z0, x1, z1)) { path(g, l.p, 1); const pv = T.pavedLot(l); g.fillStyle = g.strokeStyle = F(pv ? 'pavers' : 'asphalt'); g.fill(); g.lineWidth = 2.8; g.lineJoin = 'round'; g.stroke(); if (lod < 2) for (const q of T.stalls(l)) { g.strokeStyle = K('#c9c9c2', '#fff'); g.lineWidth = .13; g.beginPath(); const c = M.cos(q.a), s = M.sin(q.a); for (const o of [-1.25, 1.25]) { g.moveTo(q.x - c * 2.4 - s * o, q.z - s * 2.4 + c * o); g.lineTo(q.x + c * 2.4 - s * o, q.z + s * 2.4 + c * o); } g.stroke(); if (q.ev) { g.fillStyle = K('#3f7f58', '#f00'); g.save(); g.translate(q.x, q.z); g.rotate(q.a); g.fillRect(-2.3, -1.15, 4.6, 2.3); g.restore(); } } }
    const walk = T.walk;
    for (const e of E) if (walk(e)) { path(g, e.p); g.strokeStyle = F('pavers'); g.lineWidth = e.w + (e.c === 6 ? 1.6 : 3.4); g.stroke(); }
    const lot = e => e.lot ??= (n => (l => !!l && l.k === 17)(W.landAt(e.p[n], e.p[n + 1])))((e.p.length >> 2) * 2); for (const e of E) if (e.c <= 8 && (walk(e) || !lot(e))) { path(g, e.p); g.strokeStyle = walk(e) ? K('#b3afa6', '#0f0') : F('gravel'); g.lineWidth = e.w + (walk(e) ? .36 : .9); g.stroke(); }
    for (const e of E) if (e.c <= 8) { path(g, e.p); g.strokeStyle = F(e.c === 6 ? 'pavers' : e.c === 7 || e.c === 8 || e.i % 5 === 0 ? 'asphalt2' : 'asphalt'); g.lineWidth = e.w; g.stroke(); }
    const WH = K('#c9c9c2', '#fff');
    if (lod < 2) {
      g.lineCap = 'butt'; g.strokeStyle = WH;
      for (const e of E) {
        if (e.c === 0) { g.lineWidth = .22; for (const o of [-5.2, 4.9]) { path(g, offset(e.p, o)); g.stroke(); } g.setLineDash([6, 12]); path(g, offset(e.p, -1.2)); g.stroke(); g.setLineDash([]); path(g, offset(e.p, 2.6)); g.stroke(); continue; }
        if (e.c === 1 || e.c === 2 && !T.urban(e)) { g.lineWidth = .14; for (const o of [-e.w / 2 + .3, e.w / 2 - .3]) { path(g, offset(e.p, o)); g.stroke(); } }
        if (e.c >= 2 && e.c <= 4 && !e.one && e.len > 12) { g.lineWidth = .13; g.setLineDash(e.c === 2 ? [4, 8] : [3, 6]); path(g, e.p); g.stroke(); g.setLineDash([]); }
      }
    }
    if (fine) { // tar seams, patches, manholes, gullies
      for (const e of E) if (e.c >= 2 && e.c <= 7) {
        const r = H.rng(e.i * 91 + 7), o = {}; for (let s = 6 + r() * 14; s < e.len - 4; s += 8 + r() * 20) {
          W.along(e, s, o); if (o.x < x0 - 6 || o.x > x1 + 6 || o.z < z0 - 6 || o.z > z1 + 6) { r(); r(); r(); continue; } g.save(); g.translate(o.x, o.z); g.rotate(M.atan2(o.dz, o.dx)); const k = r(), v = (r() - .5) * e.w * .6, u = r();
          if (mk) { if (k < .55 && k >= .3 && e.c !== 6) { g.fillStyle = '#f00'; g.fillRect(-1.6, v - .7, 2 + k * 6, 1.5); } }
          else if (k < .3) { g.fillStyle = '#3f4042'; g.beginPath(); g.arc(0, v, .34, 0, 7); g.fill(); g.strokeStyle = '#8d8d8a'; g.lineWidth = .07; g.beginPath(); g.arc(0, v, .26, 0, 7); g.stroke(); }
          else if (k < .55) { g.globalAlpha = .55; g.fillStyle = k < .42 ? '#4d4e51' : '#8b8a87'; g.fillRect(-1.6, v - .7, 2 + k * 9, 1 + u); g.globalAlpha = 1; }
          else if (k < .85) { g.strokeStyle = 'rgba(38,39,41,.7)'; g.lineWidth = .07; g.beginPath(); g.moveTo(-3, v); for (let q = -3; q < 3 + u * 4; q += .7) g.lineTo(q, v + (H.hash(q * 9 + e.i, s) - .5) * .6); g.stroke(); }
          else { g.fillStyle = '#38393b'; for (const sd of [-1, 1]) g.fillRect(-.25, sd * (e.w / 2 - .22) - .18, .5, .36); }
          g.restore();
        }
      }
    }
    if (lod < 2) for (const z of T.zebras()) if (z.x > x0 - 9 && z.x < x1 + 9 && z.z > z0 - 9 && z.z < z1 + 9) { g.save(); g.translate(z.x, z.z); g.rotate(z.a); g.fillStyle = WH; for (let v = -z.w / 2 + .3; v < z.w / 2 - .3; v += 1) g.fillRect(-1.5, v, 3, .5); g.restore(); }
    // contact shadow round every house
    if (big) for (const b of bs) { if (b.kind === 1) continue; path(g, b.p, 1); if (lod < 2) { g.strokeStyle = 'rgba(20,18,14,.13)'; for (const w of [3, 1.8, .9]) { g.lineWidth = w; g.stroke(); } } g.fillStyle = lod === 2 ? '#6e5a50' : '#5d574f'; g.fill(); }
    for (const w of W.water) if (hit(w.bb, x0, z0, x1, z1, 6)) { path(g, w.p, 1); g.strokeStyle = w.pool ? K('#b9b5a8', '#0f0') : K('#776a48', '#000'); g.lineWidth = w.pool ? 3 : 2.4; g.stroke(); g.fillStyle = w.pool ? K('#49b8d6', '#0f0') : K('#36504e', '#000'); g.fill(); }
    if (T.extra) T.extra(g, lod, x0, z0, x1, z1, mk, F, K);
    g.setTransform(1, 0, 0, 1, 0, 0);
  };
  T.walk = e => e.c >= 2 && e.c <= 6 && T.urban(e);
  T.pavedLot = l => l.pv ?? (l.pv = H.hash(l.bb[0], l.bb[1]) < .35);
  /** a street counts as urban when houses stand close by */
  T.urban = e => { if (e.urb != null) return e.urb; const o = W.along(e, e.len / 2, {}); let n = 0; const ci = M.floor((o.x - W.x0) / W.C), cj = M.floor((o.z - W.z0) / W.C); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const b of W.bchunk.get(i + j * 64) || []) if (M.abs(b.x - o.x) < 38 && M.abs(b.z - o.z) < 38) n++; return e.urb = n > 2; };
  T.stalls = l => {
    if (l.st) return l.st; l.st = []; const a = axis(l), c = M.cos(a), s = M.sin(a), b = l.bb, cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, R = M.hypot(b[2] - b[0], b[3] - b[1]) / 2;
    for (let v = -R; v < R; v += 11.5) for (const q of [0, 5]) for (let u = -R; u < R; u += 2.5) { const x = cx + u * c - (v + q) * s, z = cz + u * s + (v + q) * c; let ok = true; for (const [i, j] of [[-1.2, -2.3], [1.2, -2.3], [-1.2, 2.3], [1.2, 2.3]]) if (!W.inPoly(l.p, x + i * c - j * s, z + i * s + j * c)) ok = false; if (ok && !W.onRoad(x, z, 1.2)) l.st.push({ x, z, a: a + M.PI / 2 }); }
    return l.st;
  };
  T.zebras = () => { if (T._z) return T._z; T._z = []; for (const e of W.edges) if (e.c >= 3 && e.c <= 5 && e.len > 60 && T.urban(e) && H.hash(e.i, 3) < .28) { const o = W.along(e, 9, {}); T._z.push({ x: o.x, z: o.z, a: M.atan2(o.dz, o.dx), w: e.w }); } return T._z; };

  // ------------------------------------------------------------- meshes
  T.init = () => {
    const s = .62, w = (W.x1 - W.x0) * s | 0, h = (W.z1 - W.z0) * s | 0, c = H.canvas(w, h), k = H.canvas(w, h); T.paint(c.getContext('2d'), W.x0, W.z0, W.x1, W.z1, s, 2); T.paint(k.getContext('2d'), W.x0, W.z0, W.x1, W.z1, s, 2, true);
    T.map = c; T.far = H.X.tex(c); T.far.anisotropy = 8; T.farMask = H.X.tex(k, false, false); T.det = H.X.detail(); T.arr = H.A.array('ground', H.quality > 0 ? 512 : 256);
    const lin = v => M.pow(v / 255, 2.2), av = n => H.A.avg.ground[H.A.L.ground.indexOf(n)].map(lin), v3 = a => new THREE.Vector3(...a), ga = [v3(av('asphalt')), v3(av('pavers')), v3(av('grass')), v3(av('soil'))];
    T.mat = (tex, mask) => { const m = new THREE.MeshLambertMaterial({ map: tex }); m.userData.mask = mask; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, H.skyU, H.boxU, { det: { value: T.det }, uK: { value: mask }, uG: { value: T.arr }, uAv: { value: ga }, uWet: H.U.wet }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform sampler2D det,uK;uniform mediump sampler2DArray uG;uniform vec3 uAv[4];uniform float uWet;' + H.SKYFN + H.BOXFN).replace('#include <clipping_planes_fragment>', 'roomCut(vW);').replace('#include <map_fragment>', `#include <map_fragment>
        vec3 mk=texture2D(uK,vMapUv).rgb;float sum=mk.r+mk.g+mk.b,wl=smoothstep(.34,.6,(sum-1.)*.5);mk=clamp(mk-vec3(max(0.,(sum-1.)*.5)*vec3(0.,1.,1.)),0.,1.);
        vec3 w=smoothstep(.2,.8,mk);float so=smoothstep(.3,.75,1.-min(1.,sum));{float q=w.r+w.g+w.b+so+1e-4;w/=q;so/=q;}float dist=length(vW-cameraPosition),nr=clamp(1.-dist/95.,0.,1.);float n1=texture2D(det,vW.xz*.021).r,n2=texture2D(det,vW.xz*.13+.3).r;
        vec3 d=vec3(1.);
        if(nr>.01){vec2 p=vW.xz;vec3 gr=mix(texture(uG,vec3(p/2.6,0.)).rgb,texture(uG,vec3(p.yx*vec2(1.,-1.)/3.7+.37,0.)).rgb,smoothstep(.35,.65,n2));
          vec3 as=texture(uG,vec3(p/1.7,5.)).rgb/uAv[0],pa=texture(uG,vec3(p/2.2,6.)).rgb/uAv[1],si=mix(texture(uG,vec3(p/2.4,3.)).rgb,texture(uG,vec3(p.yx/3.9+.2,3.)).rgb,smoothstep(.4,.6,n2))/uAv[3];
          d=as*w.r+pa*w.g+gr/uAv[2]*w.b+si*so;d=mix(vec3(1.),d,nr*vec3(.8+.1*w.b));}
        float big=(n1-.5)*(.22+.5*w.b)+(n2-.5)*(.16+.25*w.b);diffuseColor.rgb*=d*(1.+big);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.62,.59)*(.75+.5*texture2D(det,vW.xz*.9).r)*(.85+.3*n2),wl*.86);
        float hard=clamp(w.r+w.g,0.,1.);diffuseColor.rgb*=1.-uWet*(.18+.27*hard);`)
        .replace('#include <opaque_fragment>', `if(uWet>.02){vec3 V=normalize(vW-cameraPosition),Nn=normalize(vec3((n2-.5)*.05,1.,(n1-.5)*.05));float pud=smoothstep(.5,.62,texture2D(det,vW.xz*.045).r+n2*.12);float fr=.03+.6*pow(1.-max(0.,-V.y),5.);outgoingLight+=skyR(reflect(V,Nn))*fr*uWet*hard*(.35+.9*pud);}
        #include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'ground'; return m; };
    T.farMat = T.mat(T.far, T.farMask);
    T.wmat = new THREE.MeshPhongMaterial({ color: 0x2f4a48, transparent: true, opacity: .9, shininess: 90, specular: 0x99aabb }); T.wmat.onBeforeCompile = sh => { Object.assign(sh.uniforms, H.skyU); sh.uniforms.uT = H.U.t; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform float uT;' + H.SKYFN).replace('#include <normal_fragment_maps>', 'normal=normalize(normal+vec3(sin(vW.x*1.7+uT*1.3)+sin(vW.z*2.3-uT),0.,cos(vW.z*1.9+uT*1.1)+sin(vW.x*2.9+uT*.7))*.03);').replace('#include <opaque_fragment>', 'vec3 V=normalize(vW-cameraPosition);vec3 rn=normalize(vec3(sin(vW.x*1.7+uT*1.3)*.03+sin(vW.z*4.3-uT*1.7)*.02,1.,cos(vW.z*1.9+uT*1.1)*.03));float fr=.04+.9*pow(1.-max(0.,-V.y),4.);outgoingLight=mix(outgoingLight,skyR(reflect(V,rn)),fr);\n#include <opaque_fragment>'); };
    const pool = T.wmat.clone(); pool.onBeforeCompile = T.wmat.onBeforeCompile; pool.color.set(0x3fc0dd); pool.opacity = .72;
    for (const w of W.water) { const g = T.flat(w.p, w.h); const m = new THREE.Mesh(g, w.pool ? pool : T.wmat); m.receiveShadow = true; H.scene.add(m); }
    // bridge decks
    const B = new H.Builder();
    for (const d of W.decks) { const L = offset(d.p, d.w / 2), Q = offset(d.p, -d.w / 2), y = d.h, big = d.w > 5; for (let i = 0; i < d.p.length - 2; i += 2) { const a = [Q[i], y, Q[i + 1]], b = [Q[i + 2], y, Q[i + 3]], c = [L[i + 2], y, L[i + 3]], e = [L[i], y, L[i + 1]], dn = p => [p[0], p[1] - 1, p[2]]; B.quad(e, c, b, a, big ? '#77787a' : '#a09a8e'); B.quad(dn(a), dn(b), dn(c), dn(e), '#8f8b84'); B.quad(a, b, dn(b), dn(a), '#b5b0a6'); B.quad(c, e, dn(e), dn(c), '#b5b0a6'); B.quad(dn(a), dn(b), b, a, '#b5b0a6'); B.quad(dn(c), dn(e), e, c, '#b5b0a6'); for (const [p, q] of [[a, b], [e, c]]) { const l = M.hypot(q[0] - p[0], q[2] - p[2]), n = M.max(1, M.round(l / 2)); for (let k = 0; k <= n; k++) { const x = H.lerp(p[0], q[0], k / n), z = H.lerp(p[2], q[2], k / n); B.box(x, y, z, .08, 1.05, .08, '#7d868b'); } for (const h of [.5, 1.05]) B.rod([p[0], y + h, p[2]], [q[0], y + h, q[2]], .035, '#8d969b', 4); W.seg(p[0], p[2], q[0], q[2], null, 1).deck = d.h; } } const mid = d.p.length >> 2 << 1, px = (d.p[0] + d.p[d.p.length - 2]) / 2, pz = (d.p[1] + d.p[d.p.length - 1]) / 2; if (big) for (const o of [-2.5, 2.5]) B.box(px + o, W.h(px, pz) - .5, pz, 1, y - W.h(px, pz) - .4, 1, '#a9a49a'); }
    const dm = new THREE.Mesh(B.geo(), H.vmat); dm.castShadow = dm.receiveShadow = true; H.scene.add(dm);
    T.ring();
  };
  T.flat = (p, y) => { const v = []; for (let i = 0; i < p.length; i += 2) v.push(new THREE.Vector2(p[i], p[i + 1])); const f = THREE.ShapeUtils.triangulateShape(v, []), g = new THREE.BufferGeometry(), a = [], n = [], ix = []; for (const q of v) { a.push(q.x, y, q.y); n.push(0, 1, 0); } for (const t of f) { const [A, B, C] = t, cr = (v[B].x - v[A].x) * (v[C].y - v[A].y) - (v[B].y - v[A].y) * (v[C].x - v[A].x); cr > 0 ? ix.push(A, C, B) : ix.push(A, B, C); } g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; };
  T.geo = (ci, cj) => {
    const c = W.cell, n = W.C / c, x0 = W.x0 + ci * W.C, z0 = W.z0 + cj * W.C, P = new Float32Array((n + 1) ** 2 * 3), N = new Float32Array(P.length), U = new Float32Array((n + 1) ** 2 * 2), I = [], h = (i, j) => { i = H.clamp(i, 0, W.nx - 1); j = H.clamp(j, 0, W.nz - 1); return W.H[j * W.nx + i]; };
    const oi = ci * n, oj = cj * n; let k = 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) { const nx = h(oi + i - 1, oj + j) - h(oi + i + 1, oj + j), nz = h(oi + i, oj + j - 1) - h(oi + i, oj + j + 1), l = M.hypot(nx, 2 * c, nz); P.set([x0 + i * c, h(oi + i, oj + j), z0 + j * c], k * 3); N.set([nx / l, 2 * c / l, nz / l], k * 3); U.set([i / n, 1 - j / n], k * 2); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1; I.push(a, e, b, a, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingSphere(); return g;
  };
  /** surroundings: hills that fade into the haze beyond the playable area */
  T.ring = () => {
    const B = new H.Builder(), n = 96, cx = (W.x0 + W.x1) / 2, cz = (W.z0 + W.z1) / 2, hw = (W.x1 - W.x0) / 2, hh = (W.z1 - W.z0) / 2, rows = [];
    const edge = t => { const c = M.cos(t), s = M.sin(t), k = M.min(hw / M.max(1e-6, M.abs(c)), hh / M.max(1e-6, M.abs(s))); return [cx + c * k, cz + s * k]; };
    for (const [q, d] of [[0, 0], [1, 60], [2, 260], [3, 700], [4, 1500]]) { const row = []; for (let i = 0; i <= n; i++) { const t = i / n * M.PI * 2, [ex, ez] = edge(t), x = ex + M.cos(t) * d, z = ez + M.sin(t) * d, west = H.clamp((-M.cos(t) + M.sin(t) * .5) * .8 + .35, 0, 1), y0 = W.h(ex, ez), y = q === 0 ? y0 - .4 : H.lerp(y0, 70 + west * 120 + H.fbm(x * .003, z * .003) * 70, H.smooth(0, 1500, d)) - (q === 1 ? .6 : 0); const f = H.fbm(x * .006 + 9, z * .006), col = q < 2 ? H.mix('#77804c', '#b59a70', f) : west > .4 || f > .52 ? H.mix('#2c3b20', '#41522c', f) : H.mix('#7d8450', '#b39a6e', f); row.push([x, y, z, col]); } rows.push(row); }
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const a = rows[j][i], b = rows[j][i + 1], c = rows[j + 1][i + 1], d = rows[j + 1][i]; B.quad(a, b, c, d, a[3]); }
    const g = B.geo(), m = new THREE.Mesh(g, H.vmat2); m.frustumCulled = false; H.scene.add(m);
  };
}
