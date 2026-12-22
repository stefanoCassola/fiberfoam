'use strict';
/* Decodes data/world.json and answers spatial questions: ground height, nearest road, land use, collisions, routes. */
{
  const M = Math, W = H.W = {}, G = 32;
  const undelta = (a, k = 10) => { const o = new Float32Array(a.length); let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o[i] = x / k; o[i + 1] = z / k; } return o; };
  const key = (i, j) => (i + 512) * 2048 + j + 512;
  const bb = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = M.min(a, p[i]); c = M.max(c, p[i]); b = M.min(b, p[i + 1]); d = M.max(d, p[i + 1]); } return [a, b, c, d]; };
  W.inPoly = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const zi = p[i + 1], zj = p[j + 1]; if (zi > z !== zj > z && x < (p[j] - p[i]) * (z - zi) / (zj - zi) + p[i]) r = !r; } return r; };

  W.load = d => {
    Object.assign(W, { x0: d.x0, x1: d.x1, z0: d.z0, z1: d.z1, cell: d.cell, nx: d.nx, nz: d.nz, names: d.names, cls: d.cls, wid: d.wid, attribution: d.attribution, signs: d.signs, pts: {} });
    // --- heights
    const s = atob(d.height), n = s.length, dl = new Int16Array(n), h = W.H = new Float32Array(n);
    for (let i = 0; i < n; i++) dl[i] = s.charCodeAt(i) << 24 >> 24;
    for (let i = 0; i < d.hover.length; i += 2) dl[d.hover[i]] = d.hover[i + 1];
    for (let j = 0, k = 0, row = 0; j < d.nz; j++) { row += dl[k]; let v = row; h[k++] = v / d.hscale; for (let i = 1; i < d.nx; i++) { v += dl[k]; h[k++] = v / d.hscale; } }
    // --- roads
    W.nodes = []; for (let i = 0; i < d.nodes.length; i += 2) W.nodes.push({ x: d.nodes[i] / 10, z: d.nodes[i + 1] / 10, e: [] });
    W.edges = d.edges.map((r, i) => {
      const p = undelta(r[6]), cum = new Float32Array(p.length / 2); for (let k = 2; k < p.length; k += 2) cum[k / 2] = cum[k / 2 - 1] + M.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
      const e = { i, c: r[0], cls: d.cls[r[0]], name: r[1], one: r[2] & 1, br: r[2] >> 1 & 1, sp: r[3], a: r[4], b: r[5], p, cum, len: cum[cum.length - 1], w: d.wid[r[0]], bb: bb(p) };
      e.drive = r[0] <= 8; W.nodes[e.a].e.push(i); W.nodes[e.b].e.push(i); return e;
    });
    W.rgrid = new Map();
    for (const e of W.edges) for (let k = 0; k < e.p.length - 2; k += 2) {
      const x0 = M.floor((M.min(e.p[k], e.p[k + 2]) - 8) / G), x1 = M.floor((M.max(e.p[k], e.p[k + 2]) + 8) / G), z0 = M.floor((M.min(e.p[k + 1], e.p[k + 3]) - 8) / G), z1 = M.floor((M.max(e.p[k + 1], e.p[k + 3]) + 8) / G);
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const q = key(i, j); let c = W.rgrid.get(q); if (!c) W.rgrid.set(q, c = []); c.push(e, k); }
    }
    W.decks = d.bridges.map(r => ({ w: r[0], h: r[1] / 100 - d.hbase * 0, p: undelta(r[2]) })); for (const k of W.decks) k.bb = bb(k.p);
    W.water = d.water.map(r => ({ pool: r[0], h: r[1] / 100, name: r[2], p: undelta(r[3]) })); for (const k of W.water) k.bb = bb(k.p);
    W.streams = d.streams.map(r => undelta(r)); W.streams.forEach(s => s.bb = bb(s));
    W.land = d.land.map(r => { const p = undelta(r[2]); return { k: r[0], name: r[1], p, bb: bb(p), holes: r.slice(3).map(q => undelta(q)) }; });
    for (const k in d.pts) { W.pts[k] = []; for (let i = 0; i < d.pts[k].length; i += 2) W.pts[k].push({ x: d.pts[k][i] / 10, z: d.pts[k][i + 1] / 10 }); }
    // --- buildings + wall colliders
    W.poi = {}; W.sgrid = new Map(); W.bchunk = new Map();
    W.b = d.buildings.map((r, i) => {
      const p = undelta(r[9]), q = r[10], rs = []; for (let k = 0; k < q.length; k += 5) rs.push({ x: q[k] / 10, z: q[k + 1] / 10, w: q[k + 2] / 10, d: q[k + 3] / 10, a: q[k + 4] / 1000 });
      const x = bb(p), b = { i, kind: r[0], roof: r[1], old: r[2], eave: r[3] / 10, st: r[4], no: r[5], door: r[6], dt: r[7] / 100, poi: r[8], p, r: rs, bb: x, x: (x[0] + x[2]) / 2, z: (x[1] + x[3]) / 2, party: r[17] || 0 }; if (b.poi === 'rathaus') { b.door = 5; b.dt = .42; } else if (b.poi === 'gutheil') { b.door = 5; b.dt = .5; } // entrances as on site: inner corner by the square, porch at the gable
      if (r[11]) { const s = r[11], n = s.length / 3, v = new Float32Array(s.length); let a = 0, c = 0, y = 0; for (let k = 0; k < n; k++) { a += s[k * 3]; c += s[k * 3 + 1]; y += s[k * 3 + 2]; v[k * 3] = a / 10; v[k * 3 + 1] = y / 10; v[k * 3 + 2] = c / 10; } b.rf = { v, f: r[12], w: r[13], col: r[14], pv: r[15], dm: r[16] }; if (r[18]) { const t = r[18]; b.tw = { x: t[0] / 10, z: t[1] / 10, w: t[2] / 10, y: t[3] / 10, top: t[4] / 10, a: t[5] / 1000 }; } }
      let lo = 1e9, hi = -1e9; for (let k = 0; k < p.length; k += 2) { const y = W.h(p[k], p[k + 1]); lo = M.min(lo, y); hi = M.max(hi, y); } b.lo = lo; b.hi = hi; b.seed = M.floor(H.hash(b.x * 3, b.z * 5) * 1e9);
      const n = p.length / 2;
      if (b.door >= 0) { const a = b.door * 2, c = (b.door + 1) % n * 2, l = M.hypot(p[c] - p[a], p[c + 1] - p[a + 1]); b.dl = l; b.ux = (p[c] - p[a]) / l; b.uz = (p[c + 1] - p[a + 1]) / l; b.dx = H.lerp(p[a], p[c], b.dt); b.dz = H.lerp(p[a + 1], p[c + 1], b.dt); b.nx = b.uz; b.nz = -b.ux; if (W.inPoly(p, b.dx + b.nx * .3, b.dz + b.nz * .3)) { b.nx *= -1; b.nz *= -1; } }
      b.dw = b.poi ? M.min(2.4, (b.dl || 3) - .6) : 0; b.fl = b.poi ? W.h(b.dx, b.dz) + .05 : hi;
      if (b.poi) W.poi[b.poi] = b;
      if (b.kind !== 1) for (let k = 0; k < n; k++) {
        const a = k * 2, c = (k + 1) % n * 2;
        if (b.poi && k === b.door) { const g = b.dw / 2; W.seg(p[a], p[a + 1], b.dx - b.ux * g, b.dz - b.uz * g, b); W.seg(b.dx + b.ux * g, b.dz + b.uz * g, p[c], p[c + 1], b); }
        else W.seg(p[a], p[a + 1], p[c], p[c + 1], b);
      }
      const ck = W.ck(b.x, b.z); let l = W.bchunk.get(ck); if (!l) W.bchunk.set(ck, l = []); l.push(b); return b;
    });
  };
  W.C = 128;
  W.ck = (x, z) => M.floor((x - W.x0) / W.C) + M.floor((z - W.z0) / W.C) * 64;
  // ------------------------------------------------------------- ground
  W.h = (x, z) => {
    let u = (x - W.x0) / W.cell, v = (z - W.z0) / W.cell; u = u < 0 ? 0 : u > W.nx - 1.001 ? W.nx - 1.001 : u; v = v < 0 ? 0 : v > W.nz - 1.001 ? W.nz - 1.001 : v;
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W.nx + i, h = W.H, q = h[k], r = h[k + W.nx + 1];
    return a > b ? q + a * (h[k + 1] - q) + b * (r - h[k + 1]) : q + b * (h[k + W.nx] - q) + a * (r - h[k + W.nx]);
  };
  W.deckAt = (x, z, m = 0) => { for (const d of W.decks) if (x > d.bb[0] - 8 && x < d.bb[2] + 8 && z > d.bb[1] - 8 && z < d.bb[3] + 8) { const p = d.p; for (let k = 0; k < p.length - 2; k += 2) if (segd(p, k, x, z) < d.w / 2 + m) return d; } return null; };
  let st = 0, sx = 0, sz = 0;
  const segd = (p, k, x, z) => { const ax = p[k], az = p[k + 1], bx = p[k + 2] - ax, bz = p[k + 3] - az, l = bx * bx + bz * bz || 1e-6; let t = ((x - ax) * bx + (z - az) * bz) / l; t = t < 0 ? 0 : t > 1 ? 1 : t; sx = ax + bx * t; sz = az + bz * t; st = t; return M.hypot(x - sx, z - sz); };
  /** walkable height; y decides whether you are on top of or below a bridge */
  W.ground = (x, z, y = 1e9) => { const t = W.h(x, z), d = W.deckAt(x, z); if (d && y > d.h - 1.7) return M.max(t, d.h); const b = W.inside && W.inside.fl; return b != null && W.inPoly(W.inside.p, x, z) ? b : t; };
  W.waterAt = (x, z) => { for (const w of W.water) { const b = w.bb; if (x > b[0] && x < b[2] && z > b[1] && z < b[3] && W.inPoly(w.p, x, z)) return w; } return null; };
  W.landAt = (x, z) => { let r = null; for (const l of W.land) { const b = l.bb; if (x > b[0] && x < b[2] && z > b[1] && z < b[3] && W.inPoly(l.p, x, z) && !l.holes.some(q => W.inPoly(q, x, z))) r = l; } return r; };
  // ------------------------------------------------------------- roads
  W.near = (x, z, max = 40, ok = null) => {
    let best = null, bd = max; const R = M.ceil(max / G), ci = M.floor(x / G), cj = M.floor(z / G);
    for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) { const c = W.rgrid.get(key(i, j)); if (c) for (let q = 0; q < c.length; q += 2) { const e = c[q]; if (ok && !ok(e)) continue; const k = c[q + 1], d = segd(e.p, k, x, z); if (d < bd) { bd = d; best = { e, k, d, x: sx, z: sz, s: e.cum[k / 2] + st * (e.cum[k / 2 + 1] - e.cum[k / 2]) }; } } }
    return best;
  };
  W.onRoad = (x, z, m = .3) => { const c = W.rgrid.get(key(M.floor(x / G), M.floor(z / G))); if (!c) return null; for (let q = 0; q < c.length; q += 2) if (c[q].c < 9 && segd(c[q].p, c[q + 1], x, z) < c[q].w / 2 + m) return c[q]; return null; };
  /** point + direction at distance s on an edge */
  W.along = (e, s, o = {}) => { const c = e.cum; s = H.clamp(s, 0, e.len); let k = 0; while (k < c.length - 2 && c[k + 1] < s) k++; const l = c[k + 1] - c[k] || 1e-6, t = (s - c[k]) / l, p = e.p, a = k * 2; o.x = H.lerp(p[a], p[a + 2], t); o.z = H.lerp(p[a + 1], p[a + 3], t); o.dx = (p[a + 2] - p[a]) / l; o.dz = (p[a + 3] - p[a + 1]) / l; return o; };
  /** A* over the road graph, returns a list of points */
  W.route = (x, z, tx, tz, foot = false) => {
    const ok = e => e.cls !== 'rail' && (foot || e.drive || e.c === 9), s = W.near(x, z, 260, ok), t = W.near(tx, tz, 260, ok); if (!s || !t) return null;
    const cost = new Map(), from = new Map(), open = [], T = W.nodes, hh = n => M.hypot(T[n].x - tx, T[n].z - tz), push = (n, c, f) => { if (c >= (cost.get(n) ?? 1e9)) return; cost.set(n, c); from.set(n, f); open.push([c + hh(n), n]); };
    if (s.e === t.e) return [{ x: s.x, z: s.z }, ...slice(s.e, s.s, t.s), { x: tx, z: tz }];
    push(s.e.b, s.e.len - s.s, [-1, s.e]); if (!s.e.one || foot) push(s.e.a, s.s, [-1, s.e]);
    let end = -1, best = 1e9, it = 0; const done = new Set();
    while (open.length && it++ < 3000) {
      let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i; const [f, n] = open[m]; open[m] = open[open.length - 1]; open.pop(); if (done.has(n)) continue; done.add(n); if (f >= best) break; const c = cost.get(n);
      for (const [nn, dd] of [[t.e.a, t.s], [t.e.b, t.e.len - t.s]]) if (nn === n && c + dd < best) { best = c + dd; end = n; }
      for (const i of T[n].e) { const e = W.edges[i]; if (!ok(e)) continue; const fw = e.a === n; if (e.one && !fw && !foot) continue; push(fw ? e.b : e.a, c + e.len * (e.c === 9 ? 1.8 : e.c >= 7 ? 1.25 : 1), [n, e]); }
    }
    if (end < 0) return null;
    let out = [{ x: tx, z: tz }, { x: t.x, z: t.z }], n = end; out.push(...slice(t.e, t.s, t.e.a === n ? 0 : t.e.len));
    while (n >= 0) { const [p, e] = from.get(n); if (p < 0) { out.push(...slice(e, e.a === n ? 0 : e.len, s.s)); break; } out.push(...slice(e, e.a === n ? 0 : e.len, e.a === n ? e.len : 0)); n = p; }
    out.push({ x: s.x, z: s.z }); return out.reverse();
  };
  const slice = (e, a, b) => { const o = [], n = e.cum.length; if (a <= b) { for (let i = 0; i < n; i++) if (e.cum[i] >= a && e.cum[i] <= b) o.push({ x: e.p[i * 2], z: e.p[i * 2 + 1] }); } else for (let i = n - 1; i >= 0; i--) if (e.cum[i] <= a && e.cum[i] >= b) o.push({ x: e.p[i * 2], z: e.p[i * 2 + 1] }); return o; };
  // ------------------------------------------------------------- collisions
  const S = 16;
  W.seg = (x1, z1, x2, z2, b, h = 99) => {
    const s = { x1, z1, x2, z2, b, h, off: false }; W.sgrid = W.sgrid || new Map();
    for (let i = M.floor((M.min(x1, x2) - 1) / S); i <= M.floor((M.max(x1, x2) + 1) / S); i++) for (let j = M.floor((M.min(z1, z2) - 1) / S); j <= M.floor((M.max(z1, z2) + 1) / S); j++) { const q = key(i, j); let c = W.sgrid.get(q); if (!c) W.sgrid.set(q, c = []); c.push(s); }
    return s;
  };
  W.unseg = s => { s.off = true; for (let i = M.floor((M.min(s.x1, s.x2) - 1) / S); i <= M.floor((M.max(s.x1, s.x2) + 1) / S); i++) for (let j = M.floor((M.min(s.z1, s.z2) - 1) / S); j <= M.floor((M.max(s.z1, s.z2) + 1) / S); j++) { const c = W.sgrid.get(key(i, j)); if (c) { const k = c.indexOf(s); if (k >= 0) c.splice(k, 1); } } };
  /** pushes a circle out of walls; o needs x,z; returns the last hit wall (with normal in W.hn) or null. y = feet height above ground for low obstacles */
  W.hn = { x: 0, z: 0 };
  W.collide = (o, r, y = 0, smash = null) => {
    let hit = null;
    for (let pass = 0; pass < 2; pass++) for (let i = M.floor((o.x - r) / S); i <= M.floor((o.x + r) / S); i++) for (let j = M.floor((o.z - r) / S); j <= M.floor((o.z + r) / S); j++) {
      const c = W.sgrid.get(key(i, j)); if (c) for (let q = c.length - 1; q >= 0; q--) {
        const s = c[q]; if (!s || s.off || y > s.h) continue; const bx = s.x2 - s.x1, bz = s.z2 - s.z1, l = bx * bx + bz * bz || 1e-6; let t = ((o.x - s.x1) * bx + (o.z - s.z1) * bz) / l; t = t < 0 ? 0 : t > 1 ? 1 : t;
        let dx = o.x - s.x1 - bx * t, dz = o.z - s.z1 - bz * t, d = M.hypot(dx, dz); const rr = r + (s.r || 0);
        if (d < rr) { if (smash && smash(s)) continue; if (d < 1e-4) { dx = -bz; dz = bx; d = M.hypot(dx, dz) || 1; } dx /= d; dz /= d; o.x = s.x1 + bx * t + dx * (rr + .001); o.z = s.z1 + bz * t + dz * (rr + .001); W.hn.x = dx; W.hn.z = dz; hit = s; }
      }
    }
    return hit;
  };
  /** distance until a ray hits a tall wall */
  W.ray = (x, z, dx, dz, max) => {
    let best = max; const seen = new Set();
    for (let t = 0; t <= max + S / 2; t += S / 2) { const cx = M.floor((x + dx * t) / S), cz = M.floor((z + dz * t) / S); for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) { const k = key(i, j); if (seen.has(k)) continue; seen.add(k); const c = W.sgrid.get(k); if (c) for (const s of c) { if (s.off || s.h < 3) continue; const ex = s.x2 - s.x1, ez = s.z2 - s.z1, den = dx * ez - dz * ex; if (M.abs(den) < 1e-9) continue; const qx = s.x1 - x, qz = s.z1 - z, u = (qx * ez - qz * ex) / den, v = (qx * dz - qz * dx) / den; if (u > 0 && u < best && v >= 0 && v <= 1) best = u; } } }
    return best;
  };
  W.freeSpot = (x, z, r = 1.2, road = false) => { for (let i = 0; i < 60; i++) { const a = i * 2.4, d = M.sqrt(i) * 1.6, o = { x: x + M.cos(a) * d, z: z + M.sin(a) * d }; if (W.collide({ x: o.x, z: o.z }, r)) continue; if (W.waterAt(o.x, o.z)) continue; if (W.bAt(o.x, o.z)) continue; if (road && !W.onRoad(o.x, o.z)) continue; return o; } return { x, z }; };
  W.bAt = (x, z) => { const ci = M.floor((x - W.x0) / W.C), cj = M.floor((z - W.z0) / W.C); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const b of W.bchunk.get(i + j * 64) || []) if (x > b.bb[0] && x < b.bb[2] && z > b.bb[1] && z < b.bb[3] && b.kind !== 1 && W.inPoly(b.p, x, z)) return b; return null; };
  W.inNb = (b, x, z) => { const q = W.bAt(x, z); return q && q !== b; };
  W.village = (x, z) => z < 370 ? 'Hettenleidelheim' : 'Wattenheim';
  W.place = (x, z) => {
    const r = W.near(x, z, 60, e => e.name >= 0) || (z < 250 && x < 1100 && x > -900 && z > -1300 || z > 520 ? W.near(x, z, 150, e => e.name >= 0) : null), l = W.landAt(x, z);
    if (l && l.name >= 0 && [12, 16, 15].includes(l.k)) return W.names[l.name];
    if (x > 330 && x < 900 && z < -1330) return 'Erdekaut'; if (r) return W.names[r.e.name]; if (M.abs(z - 330) < 90) return 'A6'; return l && l.k === 6 ? H.t('Pälzerwald', 'Palatinate Forest') : l && l.k === 3 ? H.t('Wingert', 'Vineyard') : H.t('Feld un Flur', 'Fields');
  };
}
