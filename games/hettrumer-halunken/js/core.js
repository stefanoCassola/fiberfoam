'use strict';
/* Hettrumer Halunken - shared helpers. Everything hangs off the global H. */
const H = window.H = { V: '1.0', lang: 'de', time: 0, dt: 0, quality: 1, mobile: matchMedia('(pointer:coarse)').matches };
{
  const M = Math;
  H.mobile = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad|iPod/.test(navigator.userAgent); H.lang = /^de/i.test(navigator.language || 'de') ? 'de' : 'en'; H.time = 0;
  H.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  H.lerp = (a, b, t) => a + (b - a) * t;
  H.damp = (a, b, k, dt) => a + (b - a) * (1 - M.exp(-k * dt));
  H.smooth = (a, b, v) => { v = H.clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  H.ang = a => { a %= 6.283185307; return a > M.PI ? a - 6.283185307 : a < -M.PI ? a + 6.283185307 : a; };
  H.rng = s => { s |= 0; return () => { s = s + 0x6D2B79F5 | 0; let t = M.imul(s ^ s >>> 15, 1 | s); t = t + M.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  H.hash = (x, z) => { let h = M.imul(M.round(x) | 0, 374761393) + M.imul(M.round(z) | 0, 668265263) | 0; h = M.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  H.noise = (x, z) => {
    const i = M.floor(x), j = M.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
    return H.lerp(H.lerp(H.hash(i, j), H.hash(i + 1, j), u), H.lerp(H.hash(i, j + 1), H.hash(i + 1, j + 1), u), v);
  };
  H.fbm = (x, z) => H.noise(x, z) * .5 + H.noise(x * 2.1, z * 2.1) * .3 + H.noise(x * 4.3, z * 4.3) * .2;
  H.pick = (a, r = M.random()) => a[M.floor(r * a.length) % a.length];
  H.t = (de, en) => H.lang === 'en' ? en : de;           // every visible text is written as a de/en pair
  H.L = v => Array.isArray(v) ? H.t(v[0], v[1]) : v;
  H.dist = (a, b) => M.hypot(a.x - b.x, a.z - b.z);
  H.eur = v => M.round(v).toLocaleString('de-DE') + ' €';
  H.canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  H.el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  H.$ = id => document.getElementById(id);
  const ev = {};
  H.on = (n, f) => { (ev[n] = ev[n] || []).push(f); };
  H.emit = (n, a) => { for (const f of ev[n] || []) f(a); };

  /** Collects coloured triangles; every hand-made model in the game is written with it. */
  H.Builder = class {
    constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.x = null; this.ex = []; this.m = null; this.tmp = [0, 0, 0]; }
    /** frame: origin + y rotation applied to everything added afterwards */
    at(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.m = { x, y, z, c: M.cos(ry) * s, s: M.sin(ry) * s, k: s, c1: M.cos(ry), s1: M.sin(ry) }; return this; }
    v(x, y, z, nx, ny, nz, r, g, b, e = 0) {
      const m = this.m;
      if (m) { const X = x * m.c + z * m.s + m.x, Z = -x * m.s + z * m.c + m.z, N = nx * m.c1 + nz * m.s1; nz = -nx * m.s1 + nz * m.c1; nx = N; x = X; z = Z; y = y * m.k + m.y; }
      this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(r, g, b); this.ex.push(e); return this.p.length / 3 - 1;
    }
    tri(a, b, c) { this.i.push(a, b, c); }
    /** four corners counter clockwise seen from outside */
    quad(a, b, c, d, col, e = 0) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = M.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const [r, g, bl] = H.rgb(col); if (col === '#b9c0c5') e = -3; const q = [a, b, c, d].map(p => this.v(p[0], p[1], p[2], nx, ny, nz, r, g, bl, e));
      this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
    /** box centred on x,z standing on y; tx/tz taper the top */
    box(x, y, z, w, h, d, col, ry = 0, tx = 1, tz = tx, e = 0) {
      const c = M.cos(ry), s = M.sin(ry), P = (a, b, k) => [x + a * c + b * s, y + k, z - a * s + b * c], W = w / 2, D = d / 2, A = W * tx, B = D * tz;
      const b0 = P(-W, -D, 0), b1 = P(W, -D, 0), b2 = P(W, D, 0), b3 = P(-W, D, 0), t0 = P(-A, -B, h), t1 = P(A, -B, h), t2 = P(A, B, h), t3 = P(-A, B, h);
      this.quad(b3, b2, t2, t3, col, e); this.quad(b1, b0, t0, t1, col, e); this.quad(b2, b1, t1, t2, col, e); this.quad(b0, b3, t3, t0, col, e); this.quad(t3, t2, t1, t0, col, e);
      if (y > .02) this.quad(b0, b1, b2, b3, col, e);
      return this;
    }
    /** cylinder/cone; axis y (default), x or z */
    cyl(x, y, z, r, h, col, n = 8, r2 = r, axis = 'y', e = 0, caps = true) {
      if (col === '#b9c0c5') e = -3; const [cr, cg, cb] = H.rgb(col), A = (a, b, t) => axis === 'y' ? [x + a, y + t, z + b] : axis === 'x' ? [x + t, y + a, z + b] : [x + b, y + a, z + t];
      const N = (a, b, t) => axis === 'y' ? [a, t, b] : axis === 'x' ? [t, a, b] : [b, a, t]; const sl = (r - r2) / (h || 1), ring = [[], []];
      for (let k = 0; k <= n; k++) { const t = k / n * M.PI * 2, c = M.cos(t), s = M.sin(t), L = M.hypot(1, sl), q = N(c / L, s / L, sl / L); ring[0].push(this.v(...A(c * r, s * r, 0), ...q, cr, cg, cb, e)); ring[1].push(this.v(...A(c * r2, s * r2, h), ...q, cr, cg, cb, e)); }
      const fl = axis !== 'x' ? 1 : 0;
      for (let k = 0; k < n; k++) { const a = ring[0][k], b = ring[0][k + 1], c = ring[1][k + 1], d = ring[1][k]; fl ? this.i.push(a, d, c, a, c, b) : this.i.push(a, c, d, a, b, c); }
      if (caps) for (const [t, R, sg] of [[0, r, -1], [h, r2, 1]]) {
        if (R < .001) continue; const o = this.v(...A(0, 0, t), ...N(0, 0, sg), cr, cg, cb, e), q = [];
        for (let k = 0; k <= n; k++) { const u = k / n * M.PI * 2; q.push(this.v(...A(M.cos(u) * R, M.sin(u) * R, t), ...N(0, 0, sg), cr, cg, cb, e)); }
        for (let k = 0; k < n; k++) (sg > 0) === !!fl ? this.i.push(o, q[k + 1], q[k]) : this.i.push(o, q[k], q[k + 1]);
      }
      return this;
    }
    ball(x, y, z, r, col, n = 8, sy = 1, sz = 1, e = 0) {
      const [cr, cg, cb] = H.rgb(col), R = M.max(3, n >> 1), id = [];
      for (let j = 0; j <= R; j++) for (let k = 0; k <= n; k++) { const a = j / R * M.PI, b = k / n * M.PI * 2, nx = M.sin(a) * M.cos(b), ny = M.cos(a), nz = M.sin(a) * M.sin(b); id.push(this.v(x + nx * r, y + ny * r * sy, z + nz * r * sz, nx, ny / sy, nz / sz, cr, cg, cb, e)); }
      for (let j = 0; j < R; j++) for (let k = 0; k < n; k++) { const a = id[j * (n + 1) + k], b = a + 1, c = a + n + 1, d = c + 1; this.i.push(a, b, c, b, d, c); }
      return this;
    }
    /** rod between two points */
    rod(a, b, r, col, n = 6, r2 = r, e = 0) {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = M.hypot(dx, dy, dz) || 1, ax = dx / L, ay = dy / L, az = dz / L;
      let ux = ay, uy = -ax, uz = 0; let l = M.hypot(ux, uy); if (l < .01) { ux = 1; uy = 0; l = 1; } ux /= l; uy /= l; const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux, [cr, cg, cb] = H.rgb(col), q = [[], []]; if (col === '#b9c0c5') e = -3;
      for (let k = 0; k <= n; k++) { const t = k / n * M.PI * 2, c = M.cos(t), s = M.sin(t), nx = ux * c + vx * s, ny = uy * c + vy * s, nz = uz * c + vz * s; q[0].push(this.v(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz, cr, cg, cb, e)); q[1].push(this.v(b[0] + nx * r2, b[1] + ny * r2, b[2] + nz * r2, nx, ny, nz, cr, cg, cb, e)); }
      for (let k = 0; k < n; k++) this.i.push(q[0][k], q[0][k + 1], q[1][k + 1], q[0][k], q[1][k + 1], q[1][k]);
      return this;
    }
    geo(extra) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (extra) g.setAttribute(extra, new THREE.Float32BufferAttribute(this.ex, 1)); g.setIndex(this.i.length && this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); return g;
    }
  };
  const cc = new Map();
  /** css hex -> linear rgb triple (cached) */
  H.rgb = c => { if (Array.isArray(c)) return c; let v = cc.get(c); if (!v) { const k = new THREE.Color(c); v = [k.r, k.g, k.b]; if (cc.size < 4000) cc.set(c, v); } return v; };
  H.mix = (a, b, t) => { a = H.rgb(a); b = H.rgb(b); return [H.lerp(a[0], b[0], t), H.lerp(a[1], b[1], t), H.lerp(a[2], b[2], t)]; };
}
