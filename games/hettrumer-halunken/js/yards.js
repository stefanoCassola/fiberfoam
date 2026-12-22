'use strict';
/* What lies in front of and around the houses, as surveyed from the aerial photo: ground areas, garden walls, planting, parked cars. */
{
  const M = Math, W = H.W, Y = H.Yards = { ar: new Map(), ed: new Map(), cars: [], ok: false };
  const ASPHALT = 0, PAVING = 1, GRAVEL = 2, LAWN = 3, BED = 4, key = (i, j) => i + j * 64;
  /** hard ground keeps its brightness from the photo but loses the green cast of what grows around it */
  const tone = q => { const c = q.c, l = c[0] * .35 + c[1] * .45 + c[2] * .2; if (q.k > GRAVEL) { if (c[2] > c[1] * .82) { q.sh = 1; const t = q.k === LAWN ? [.86, 1.04, .56] : [1.04, .96, .7], v = H.clamp(l, 74, 150); q.c = t.map((k, i) => M.round(v * k * .85 + c[i] * .15)); } return; } const t = q.k === ASPHALT ? [1, .995, .985] : q.k === PAVING ? c[0] > c[2] * 1.28 && c[0] > c[1] * 1.08 ? [1.13, .96, .86] : [1.03, 1, .94] : [1.06, 1, .88], v = H.clamp(l, q.k === ASPHALT ? 98 : 120, 205); q.c = t.map((k, i) => M.round(H.clamp(v * k * .8 + c[i] * .2, 0, 235))); };
  Y.read = j => {
    const un = s => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; }, put = (m, k, v) => { let l = m.get(k); if (!l) m.set(k, l = []); l.push(v); };
    const a = un(j.areas); let i = 0; const u = () => { const v = a[i] | a[i + 1] << 8; i += 2; return v; }, s8 = v => v > 127 ? v - 256 : v, s16 = v => v > 32767 ? v - 65536 : v;
    while (i < a.length) {
      const h = a[i], q = { k: h >> 4, c: [a[i + 1], a[i + 2], a[i + 3]], r: [], bb: [1e9, 1e9, -1e9, -1e9] }; i += 4;
      for (let n = h & 15; n--;) { const m = a[i++], p = new Float32Array(m * 2); let x = u() / 10 + W.x0, z = u() / 10 + W.z0; p[0] = x; p[1] = z; for (let e = 1; e < m; e++) { let dx, dz; if (a[i] === 128) { i++; dx = s16(u()); dz = s16(u()); } else { dx = s8(a[i++]); dz = s8(a[i++]); } x += dx / 5; z += dz / 5; p[e * 2] = x; p[e * 2 + 1] = z; } q.r.push(p); }
      const p = q.r[0], b = q.bb; let ar = 0; for (let e = 0; e < p.length; e += 2) { const f = (e + 2) % p.length; ar += p[e] * p[f + 1] - p[f] * p[e + 1]; b[0] = M.min(b[0], p[e]); b[2] = M.max(b[2], p[e]); b[1] = M.min(b[1], p[e + 1]); b[3] = M.max(b[3], p[e + 1]); } q.s = M.abs(ar) / 2; tone(q);
      for (let ci = M.floor((b[0] - W.x0) / W.C); ci <= M.floor((b[2] - W.x0) / W.C); ci++) for (let cj = M.floor((b[1] - W.z0) / W.C); cj <= M.floor((b[3] - W.z0) / W.C); cj++) put(Y.ar, key(ci, cj), q);
    }
    const e = un(j.edges); for (let k = 0; k < e.length; k += 13) { const g = o => (e[k + o] | e[k + o + 1] << 8) / 10, q = { x1: g(0) + W.x0, z1: g(2) + W.z0, x2: g(4) + W.x0, z2: g(6) + W.z0, h: e[k + 8] / 50, ridge: (e[k + 9] & 254) / 2, diff: e[k + 9] & 1, c: [e[k + 10], e[k + 11], e[k + 12]] }; put(Y.ed, W.ck((q.x1 + q.x2) / 2, (q.z1 + q.z2) / 2), q); }
    const c = un(j.cars); for (let k = 0; k < c.length; k += 8) Y.cars.push({ x: (c[k] | c[k + 1] << 8) / 10 + W.x0, z: (c[k + 2] | c[k + 3] << 8) / 10 + W.z0, a: c[k + 4] / 200 * M.PI, c: [c[k + 5], c[k + 6], c[k + 7]] }); Y.ok = true;
  };
  /** surface at a point: 0 asphalt, 1 paving, 2 gravel, 3 lawn, 4 bed, -1 not surveyed */
  Y.at = (x, z) => { for (const q of Y.ar.get(W.ck(x, z)) || []) { const b = q.bb; if (x > b[0] && x < b[2] && z > b[1] && z < b[3] && W.inPoly(q.r[0], x, z) && !q.r.some((h, i) => i && W.inPoly(h, x, z))) return q.k; } return -1; };
  /** the way to a door one can enter: 2.4 m wide, 8 m long */
  Y.way = (a, b) => Object.values(W.poi).some(d => { if (d.dx == null) return false; const f = p => { const x = p[0] - d.dx, z = p[1] - d.dz; return [x * d.ux + z * d.uz, x * d.nx + z * d.nz]; }, p = f(a), q = f(b); if (M.min(M.hypot(...p), M.hypot(...q)) > 14) return false; for (let i = 0; i <= 12; i++) { const u = H.lerp(p[0], q[0], i / 12), n = H.lerp(p[1], q[1], i / 12); if (M.abs(u) < 1.4 && n > -.5 && n < 8) return true; } return false; });
  Y.has = (ci, cj) => Y.ar.has(key(ci, cj));
  const path = (g, q) => { g.beginPath(); for (const p of q.r) { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); } };
  /** crisp ground areas under the streets; mk paints the material mask */
  Y.paint = (g, x0, z0, x1, z1, lod, mk) => {
    const seen = new Set(), L = []; for (let i = M.floor((x0 - W.x0) / W.C); i <= M.floor((x1 - W.x0 - .01) / W.C); i++) for (let j = M.floor((z0 - W.z0) / W.C); j <= M.floor((z1 - W.z0 - .01) / W.C); j++) for (const q of Y.ar.get(key(i, j)) || []) if (!seen.has(q)) { seen.add(q); L.push(q); }
    L.sort((a, b) => b.s - a.s); const m = ['#f00', '#0f0', '#000', '#00f', '#00f'];
    for (const q of L) { path(g, q); g.fillStyle = g.strokeStyle = mk ? m[q.k] : `rgb(${q.c})`; g.lineWidth = .3; if (!mk) g.globalAlpha = q.k < LAWN || q.sh ? .82 : .55; g.fill('evenodd'); g.globalAlpha = 1; if (mk) g.stroke(); }
    if (!mk && lod === 0) for (const q of L) if (q.k <= PAVING && q.s > 14) { path(g, q); g.strokeStyle = 'rgba(70,67,60,.3)'; g.lineWidth = .1; g.stroke(); }
  };
  // ------------------------------------------------------------- car park of the supermarket, laid out as on site
  const ISL = [[7.9, -76.2, 33.3, -87], [14.2, -57.2, 39.6, -69.9]], ROW = [[6.8, -35.75, 5], [23.3, -42.6, 5], [39.3, -50, 5], [56.5, -57, 5], [12.7, -96.8, 8]];
  Y.trolleys = [[20.2, -85.6], [23.6, -79.4], [31.7, -62.2]]; Y.isl = ISL;
  Y.trees = [[37.1, -41.8, 5], [40, -43.2, 5.4], [42.9, -45.1, 5], [46.2, -46.3, 5.6], [49.3, -47.8, 5.2], [52.5, -48.7, 5]];
  Y.noTree = (x, z) => Y.trolleys.some(q => M.hypot(q[0] - x, q[1] - z) < 2.6);
  /** is this the supermarket's car park? */
  Y.lot = l => l.k === 17 && l.bb[0] < 0 && l.bb[2] > 50 && l.bb[1] < -95 && l.bb[3] > -40 && l.bb[3] < 0;
  Y.stalls = l => { if (!Y.lot(l)) return null; const r = [], put = (x, z, a) => { if (!Y.trolleys.some(q => M.hypot(q[0] - x, q[1] - z) < 2.7)) r.push({ x, z, a }); };
    for (const [x1, z1, x2, z2] of ISL) { const L = M.hypot(x2 - x1, z2 - z1), u = (x2 - x1) / L, v = (z2 - z1) / L, a = M.atan2(v, u) + M.PI / 2; for (const s of [-1, 1]) for (let t = 1.3; t < L - 1; t += 2.5) put(x1 + u * t - v * s * 3.3, z1 + v * t + u * s * 3.3, a); }
    for (const [x, z, n] of ROW) for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * 2.5; put(x + t * .92, z - t * .392, M.atan2(-.392, .92) + M.PI / 2); } return r; };
  /** ground on which the survey takes crop edges, tree rows or parked cars for walls */
  Y.wild = (x, z) => { const l = W.landAt(x, z); if (l && (l.k < 8 && l.k !== 5 || l.k === 17 || l.k === 13 || l.k === 14)) return true; for (const b of W.bchunk.get(W.ck(x, z)) || []) if (x > b.bb[0] - 28 && x < b.bb[2] + 28 && z > b.bb[1] - 28 && z < b.bb[3] + 28) return false; return true; };
  /** a short piece that touches neither another wall nor a house is a van or a stack of wood, not a garden wall */
  Y.lone = (q, l) => { if (l > 6 || q.h < .3) return false; const E = [[q.x1, q.z1], [q.x2, q.z2]], g = (a, b) => (Y.ed.get(W.ck(a, b)) || []).some(o => o !== q && o.h >= .3 && E.some(e => { const dx = o.x2 - o.x1, dz = o.z2 - o.z1, t = H.clamp(((e[0] - o.x1) * dx + (e[1] - o.z1) * dz) / (dx * dx + dz * dz), 0, 1); return M.hypot(e[0] - o.x1 - dx * t, e[1] - o.z1 - dz * t) < 1.5; })); if (E.some(e => g(...e))) return false; return !E.some(e => { for (let a = 0; a < 6.28; a += .785) for (const r of [.5, 1.3]) if (W.bAt(e[0] + M.cos(a) * r, e[1] + M.sin(a) * r)) return true; return false; }); };
  Y.real = q => q.ok ??= !Y.wild((q.x1 + q.x2) / 2, (q.z1 + q.z2) / 2) && !Y.lone(q, M.hypot(q.x2 - q.x1, q.z2 - q.z1));
  // ------------------------------------------------------------- garden walls
  /** look of a wall, judged by its colour in the photo: texture code and tint */
  const look = q => { const [r, g, b] = q.c, l = (r + g + b) / 3, v = H.hash(q.x1, q.z1); return r > b * 1.22 && l < 190 ? v < .55 ? [-27, '#a07f6e'] : [-14, '#a86650'] : l > 175 ? v < .6 ? [-10, '#dcd7cb'] : [-19, '#cfcac0'] : l > 120 ? v < .4 ? [-19, '#b4afa5'] : v < .7 ? [-27, '#b8a894'] : [-12, '#b3a896'] : v < .5 ? [-12, '#9c907f'] : [-19, '#97938b']; };
  Y.walls = (B, ci, cj, ok, seg) => {
    for (const q of Y.ed.get(key(ci, cj)) || []) {
      if (!Y.real(q)) continue; const l = M.hypot(q.x2 - q.x1, q.z2 - q.z1), n = M.max(1, M.round(l / 3.4)), v = H.hash(q.z1, q.x1), low = q.h < .3; if (low && !(q.ridge > 13 || q.diff && v < .35)) continue;
      const h = low ? .22 + v * .2 : H.clamp(q.h * 1.25 + .12, .5, 1.95), [m, col] = look(q), top = !low && h < .85 && v < .55 || low && v < .16, ry = -M.atan2(q.z2 - q.z1, q.x2 - q.x1), P = t => [H.lerp(q.x1, q.x2, t), H.lerp(q.z1, q.z2, t)];
      for (let i = 0; i < n; i++) {
        const a = P(i / n), b = P((i + 1) / n), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (!ok(a, b, mx, mz) || Y.skip(mx, mz) || Y.way(a, b)) continue; const y0 = W.h(...a), y1 = W.h(...b), y = M.min(y0, y1), d = M.min(.7, M.abs(y0 - y1)), w = l / n, k0 = B.p.length / 3;
        B.box(mx, y - .3, mz, w + .02, h + d + .3, .24, col, ry, 1, 1, m); B.box(mx, y + h + d, mz, w + .03, .06, .34, m === -27 ? '#a48876' : '#a19c92', ry, 1, 1, -19);
        if (top && H.quality > 0) { const c = v < .3 ? '#43504a' : '#6d5a44', T = h + d + .06, nn = M.round(w / .16); for (let k = 0; k < nn; k++) { const t = (k + .5) / nn; B.box(H.lerp(a[0], b[0], t), y + T, H.lerp(a[1], b[1], t), v < .3 ? .018 : .09, .62, .02, c, ry); } for (const e of [.08, .52]) B.box(mx, y + T + e, mz, w, .035, .035, c, ry); }
        if (h > .4) seg(W.seg(a[0], a[1], b[0], b[1], null, h + (top ? .6 : 0)), { a: k0, b: B.p.length / 3, v: 11, k: 'wall' });
      }
    }
  };
  /** is there a surveyed wall within r metres? */
  Y.wallNear = (x, z, r) => (Y.ed.get(W.ck(x, z)) || []).some(q => { if (q.h < .3 && q.ridge < 14 || !Y.real(q)) return false; const dx = q.x2 - q.x1, dz = q.z2 - q.z1, t = H.clamp(((x - q.x1) * dx + (z - q.z1) * dz) / (dx * dx + dz * dz), 0, 1); return M.hypot(x - q.x1 - dx * t, z - q.z1 - dz * t) < r; });
  // ------------------------------------------------------------- planting and things by the door
  Y.plants = (C, ci, cj, ok, F) => { for (const q of Y.ar.get(key(ci, cj)) || []) { if (q.k !== BED || q.s > 420) continue; const b = q.bb, n = M.min(16, 1 + q.s / 3.5 | 0) * (H.quality ? 1 : .5); for (let i = 0; i < n; i++) { const u = H.hash(b[0] + i * 1.7, b[1]), v = H.hash(b[1] + i * 2.3, b[0]), x = H.lerp(b[0], b[2], u), z = H.lerp(b[1], b[3], v); if (W.ck(x, z) !== key(ci, cj) || !W.inPoly(q.r[0], x, z) || !ok(x, z)) continue; const t = H.hash(x, z), h = t < .45 ? .35 + t * .5 : .55 + t * .6; C.x(x, W.h(x, z) - .06, z, h * (t < .45 ? 1.5 : 1.35), h, t < .2 ? F.daisy : t < .3 ? F.poppy : t < .45 ? F.grass : t < .75 ? F.bush : F.bush2, [.72 + t * .25, .74 + t * .2, .62 + t * .1], t * 6); } } };
  const BIN = ['#2f3336', '#2b5f9e', '#5a4030', '#2f3336', '#d9b32a'];
  Y.doors = (B, list, ok) => { for (const b of list) { if (b.kind || b.poi || b.door < 0 || b.dx == null) continue; const v = H.hash(b.dx, b.dz), at = (t, d) => [b.dx + b.ux * t + b.nx * d, b.dz + b.uz * t + b.nz * d], ry = M.atan2(-b.uz, b.ux);
    if (v < .42) for (const s of v < .2 ? [-1, 1] : [1]) { const [x, z] = at(s * 1.15, .38); if (!ok(x, z)) continue; const y = W.h(x, z), c = ['#a65a3a', '#8d8a84', '#b9b2a2'][b.seed % 3]; B.cyl(x, y, z, .15, .34, c, 8, .2); B.ball(x, y + .5, z, .24, b.seed & 1 ? '#3f6b35' : '#4d7a3c'); if (H.quality > 0) for (let i = 0; i < 5; i++) { const a = i * 1.26 + v * 6; B.ball(x + M.cos(a) * .17, y + .58, z + M.sin(a) * .17, .05, ['#d84b6a', '#f2c530', '#e9e4ea', '#c23a34'][b.seed % 4]); } }
    if (v > .55) { const n = 1 + (b.seed % 3), s = b.seed & 1 ? 1 : -1; for (let i = 0; i < n; i++) { const [x, z] = at(s * (2 + i * .66), .42), k = Y.at(x + b.nx * .6, z + b.nz * .6); if (k < 0 || k > GRAVEL || !ok(x, z)) continue; const y = W.h(x, z), c = BIN[(b.seed + i) % 5]; B.at(x, y, z, ry); B.box(0, .06, 0, .52, .92, .56, c, 0, .92, .92); B.box(0, .98, .02, .58, .07, .64, c); for (const e of [-.22, .22]) B.cyl(e, .09, -.24, .09, .05, '#17181a', 8, .09, 'x'); B.m = null; } } } };
}
// ------------------------------------------------------------- squares and forecourts everybody knows, positions from the aerial photo
{
  const M = Math, W = H.W, Y = H.Yards;
  const SQ = [['#b7907f', [356, -575, 364.5, -570.5, 363.6, -566, 359.6, -553.5, 352, -545.5, 347, -549, 346, -555]], ['#b0897a', [28, -416, 42, -421.5, 44, -416.5, 33, -411, 27, -406, 25, -398, 20.5, -398, 22, -414]],
    ['#c2ab9d', [385.6, -390.5, 392.6, -394.6, 396, -392, 404.6, -368.5, 409.6, -366.6, 411.4, -357, 378, -333.5, 366.8, -340, 400, -361.2, 393, -372.6, 391, -376.2, 388, -381.2, 386, -380]]];
  const GREEN = [[2.5, -79.5, 5.4, -80.3, 7.5, -74.1, 9.3, -70.3, 4.2, -67.7, 2.5, -73.3], [6.1, -60.3, 10, -61.4, 12.9, -55.3, 14.8, -51.6, 8.6, -48.7, 6.7, -52.8], [13.4, -41.6, 15.4, -42.4, 17.2, -38.1, 15.2, -37.2], [30.1, -49, 32, -49.8, 33.8, -45.4, 31.9, -44.6], [46.7, -56.6, 48.8, -57.5, 50.6, -53.1, 48.5, -52.2]];
  const WALL = [[27, -406.2], [27.6, -402], [29.5, -399.6], [32.8, -400.6], [41.6, -407.5], [49.2, -413.2], [54.2, -416.4], [57.8, -418.9], [60.6, -422], [62, -426]];
  /** the measured pieces of the church wall are replaced by the whole curve */
  Y.skip = (x, z) => x > 25 && x < 64 && z > -428 && z < -397 || x > 346 && x < 368 && z > -574 && z < -544 || x > 386 && x < 410 && z > -394 && z < -360;
  const ex = H.T.extra; H.T.extra = (g, lod, x0, z0, x1, z1, mk, F, K) => {
    if (ex) ex(g, lod, x0, z0, x1, z1, mk, F, K); if (lod > 1) return;
    if (x0 < 60 && x1 > 0 && z0 < -30 && z1 > -90) for (const p of GREEN) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fillStyle = K('#7d8152', '#00f'); g.fill(); g.strokeStyle = K('#b5b1a8', '#0f0'); g.lineWidth = .18; g.stroke(); }
    for (const [c, p] of SQ) { if (p[0] < x0 - 45 || p[0] > x1 + 45 || p[1] < z0 - 45 || p[1] > z1 + 45) continue; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fillStyle = K(c, '#0f0'); g.fill(); g.strokeStyle = K('#8d827a', '#0f0'); g.lineWidth = .16; g.stroke(); }
  };
  const lamp = (B, x, z, a) => { const y = W.h(x, z), c = '#5f86ad', u = M.sin(a), v = M.cos(a); B.cyl(x, y, z, .07, 3.9, c, 8, .05); let p = [x, y + 3.85, z]; for (let i = 1; i <= 6; i++) { const t = i / 6 * M.PI, q = [x + u * (1 - M.cos(t)) * .36, y + 3.85 + M.sin(t) * .42, z + v * (1 - M.cos(t)) * .36]; B.rod(p, q, .032, c, 5); p = q; } B.cyl(p[0], p[1] - .2, p[2], .24, .2, c, 10, .07); B.ball(p[0], p[1] - .2, p[2], .12, '#fff1cf', 8, .8, 1, .9); };
  const tub = (B, C, x, z, a) => { const y = W.h(x, z), F = H.X.F; B.box(x, y - .05, z, 1.9, .55, .75, '#b79c92', a, 1, 1, -19); B.box(x, y + .46, z, 1.72, .06, .58, '#4a3b2c', a); for (const t of [-.6, 0, .6]) C.x(x + M.cos(a) * t, y + .46, z - M.sin(a) * t, .75, .42, t ? F.poppy : F.daisy, [1, .95, .85], a + t); };
  const old = H.extraProps; H.extraProps = (B, C, S, out, o) => {
    if (old) old(B, C, S, out, o); const post = (x, z, r, h, f) => { if (!o.inC(x, z)) return; const k = B.p.length / 3; f(W.h(x, z)); const q = W.seg(x, z, x, z, null, h); q.r = r; o.seg(q, { a: k, b: B.p.length / 3, v: r > .15 ? 99 : 6, k: 'sign' }); };
    // town hall: plain stone columns, posts along the street, curved blue lamps, flower tubs, glass canopy in the corner
    for (const [x, z] of [[354.5, -567], [357.2, -562], [360.2, -559.4], [356.8, -556], [354.3, -549.8]]) post(x, z, .22, 9, y => { B.cyl(x, y - .1, z, .3, .2, '#a08a80', 14); B.cyl(x, y, z, .21, 2.5, '#b08d82', 14, .2, 'y', -19); B.cyl(x, y + 2.5, z, .25, .12, '#a08a80', 14); });
    for (let i = 0; i < 9; i++) { const x = H.lerp(362.9, 354.2, i / 8), z = H.lerp(-564.5, -546.2, i / 8); post(x, z, .06, 1, y => { B.cyl(x, y, z, .045, .95, '#2c3033', 8); B.ball(x, y + .96, z, .055, '#2c3033', 6); }); }
    for (const [x, z, a] of [[349.4, -558.6, 1.1], [352.6, -566.6, 1.1], [21, -407, 1.4], [38, -410.5, .6], [400.6, -371.6, 0], [400.6, -371.6, M.PI], [396.4, -386, 1.2], [396.4, -386, 1.2 + M.PI]]) post(x, z, .08, 9, () => lamp(B, x, z, a));
    for (const [x, z, a] of [[350.4, -549.4, .75], [361.2, -567.6, 1.1], [348.2, -553.4, 1.1]]) if (o.inC(x, z)) { tub(B, C, x, z, a); const c = M.cos(a) * .8, s = M.sin(a) * .8; o.seg(W.seg(x - c, z + s, x + c, z - s, null, .6), { a: 0, b: 0, v: 99, k: 'tub' }); }
    if (o.inC(359, -572)) { const y = W.h(359, -571.5) + 2.75, a = M.atan2(-5, 8), P = (u, v) => [356.6 + u * .85 - v * .53, 0, -574.3 + u * .53 + v * .85]; for (const [u, v] of [[.3, 2.6], [3, 2.6], [5.7, 2.6]]) { const q = P(u, v); B.cyl(q[0], y - 2.75, q[2], .05, 2.8, '#8f989d', 8); } for (let i = 0; i <= 6; i++) { const q = P(i, .2), r = P(i, 2.9); B.rod([q[0], y + .35, q[2]], [r[0], y, r[2]], .035, '#8f989d', 5); } for (const [v, h] of [[.2, .35], [1.5, .18], [2.9, 0]]) { const q = P(0, v), r = P(6, v); B.rod([q[0], y + h, q[2]], [r[0], y + h, r[2]], .035, '#8f989d', 5); } const e = [P(0, 2.9), P(6, 2.9), P(6, .2), P(0, .2)]; B.quad([e[0][0], y + .04, e[0][2]], [e[1][0], y + .04, e[1][2]], [e[2][0], y + .39, e[2][2]], [e[3][0], y + .39, e[3][2]], '#a9bcc4'); }
    // supermarket car park: low hedges on the islands, trolley shelters, lamps
    for (const [x1, z1, x2, z2] of Y.isl) { const L = M.hypot(x2 - x1, z2 - z1), n = M.round(L / 2.3), a = M.atan2(z2 - z1, x2 - x1); for (let i = 0; i < n; i++) { const p = [H.lerp(x1, x2, i / n), H.lerp(z1, z2, i / n)], q = [H.lerp(x1, x2, (i + 1) / n), H.lerp(z1, z2, (i + 1) / n)], x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; if (!o.inC(x, z)) continue; const k = B.p.length / 3; B.box(x, W.h(x, z) - .1, z, L / n + .02, .24, 1.3, '#b5b1a8', -a, 1, 1, -19); H.Fence.hedge(B, C, p, q, () => 0); o.seg(W.seg(p[0], p[1], q[0], q[1], null, 1), { a: k, b: B.p.length / 3, v: 14, k: 'hedge' }); }
      for (const t of [.14, .86]) { const x = H.lerp(x1, x2, t), z = H.lerp(z1, z2, t); post(x, z, .12, 9, y => { B.cyl(x, y, z, .08, 5.4, '#5c6266', 8, .055); for (const s of [-1, 1]) B.box(x - M.sin(a) * s * .5, y + 5.35, z + M.cos(a) * s * .5, .24, .09, .8, '#3f4548', -a); }); } }
    for (const [x, z] of Y.trolleys) if (o.inC(x, z)) for (const s of [-1, 1]) { const u = .92 * 1.25 * s, v = -.39 * 1.25 * s; o.seg(W.seg(x + u - .8, z + v - 1.9, x + u + .8, z + v + 1.9, null, 2.2), { a: 0, b: 0, v: 99, k: 'shelter' }); }
    // festival hall: planted bed with stone edging, plant pots by the porch
    for (const [x, z, l, w, a] of [[403.2, -365.2, 5.6, 2.2, 1.1], [396.6, -369.6, 5, 1.5, -1.02]]) { if (!o.inC(x, z)) continue; const c = M.cos(a), s = M.sin(a), P = (u, v) => [x + u * c + v * s, z - u * s + v * c]; for (const [u, v, L, D] of [[0, -w / 2, l, .2], [0, w / 2, l, .2], [-l / 2, 0, .2, w], [l / 2, 0, .2, w]]) { const q = P(u, v); B.box(q[0], W.h(...q) - .1, q[1], L, .36, D, '#9a6f63', a, 1, 1, -19); } const q = P(0, 0); B.box(q[0], W.h(...q) - .1, q[1], l - .1, .24, w - .1, '#54432f', a); for (let i = 0; i < 12; i++) { const e = P((H.hash(i, x) - .5) * (l - .8), (H.hash(z, i) - .5) * (w - .6)), h = .55 + H.hash(i, 3) * .35; C.x(e[0], W.h(...e) + .1, e[1], h * 1.5, h, i % 3 ? H.X.F.bush : H.X.F.bush2, [.62, .7, .52], i); } }
    for (const [x, z] of [[397.4, -379], [399.2, -383], [398, -372.6]]) if (o.inC(x, z)) { const y = W.h(x, z); B.cyl(x, y, z, .28, .42, '#8a5a4a', 12, .42); C.x(x, y + .38, z, .8, .5, H.X.F.bush, [.7, .75, .55], 1); }
    // Protestant church: clipped hedge along the bend, open towards the door in the west
    { const H2 = [[641.6, -575.9], [646.1, -577.1], [649.2, -580.9], [650.2, -585], [649.8, -589], [647.8, -591]]; H2.forEach((s, i) => { const e = H2[i + 1]; if (!e) return; const n = M.max(1, M.round(M.hypot(e[0] - s[0], e[1] - s[1]) / 1.2)); for (let j = 0; j < n; j++) { const p = [H.lerp(s[0], e[0], j / n), H.lerp(s[1], e[1], j / n)], q = [H.lerp(s[0], e[0], (j + 1) / n), H.lerp(s[1], e[1], (j + 1) / n)]; if (!o.inC((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) || Y.way(p, q)) continue; const k = B.p.length / 3; H.Fence.hedge(B, C, p, q, () => .3); o.seg(W.seg(p[0], p[1], q[0], q[1], null, 1.1), { a: k, b: B.p.length / 3, v: 12, k: 'hedge' }); } }); }
    // St. Peter: curved wall of yellowish ashlar with an opening in front of the door, shrubs behind it
    WALL.forEach((p, i) => { const q = WALL[i + 1]; if (!q || i === 5) return; const l = M.hypot(q[0] - p[0], q[1] - p[1]), n = M.max(1, M.round(l / 2.2)), ry = -M.atan2(q[1] - p[1], q[0] - p[0]); for (let k = 0; k < n; k++) { const a = [H.lerp(p[0], q[0], k / n), H.lerp(p[1], q[1], k / n)], b = [H.lerp(p[0], q[0], (k + 1) / n), H.lerp(p[1], q[1], (k + 1) / n)], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; if (!o.inC(x, z) || W.onRoad(x, z, .1)) continue; const y = M.min(W.h(...a), W.h(...b)), s = B.p.length / 3; B.box(x, y - .4, z, l / n + .04, 1.3, .36, '#c6b08d', ry, 1, 1, -27); B.box(x, y + .9, z, l / n + .08, .09, .48, '#b5a488', ry, 1, 1, -19); o.seg(W.seg(a[0], a[1], b[0], b[1], null, 1), { a: s, b: B.p.length / 3, v: 99, k: 'wall' }); } });
    for (let i = 0; i < 26; i++) { const t = i / 25 * 6.9, k = M.min(8, t | 0), p = WALL[k], q = WALL[k + 1], f = t - k, l = M.hypot(q[0] - p[0], q[1] - p[1]), d = 1.1 + H.hash(i, 4) * 1.6, x = H.lerp(p[0], q[0], f) + (q[1] - p[1]) / l * d, z = H.lerp(p[1], q[1], f) - (q[0] - p[0]) / l * d; if (!o.inC(x, z) || M.hypot(x - 51.7, z + 416) < 2.8 || W.bAt(x, z)) continue; const h = .7 + H.hash(i, 9) * .7; C.x(x, W.h(x, z) - .08, z, h * 1.5, h, i % 3 ? H.X.F.bush : H.X.F.bush2, [.62, .68, .55], i); }
  };
}
