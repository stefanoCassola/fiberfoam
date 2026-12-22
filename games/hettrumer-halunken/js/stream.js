'use strict';
/* Streams chunks around the camera: ground texture detail, house detail, props. Work is spread over frames. */
{
  const M = Math, W = H.W, S = H.S = { ch: new Map(), jobs: [], n: 0 };
  S.cfg = () => H.quality === 2 ? { tex: 1024, tn: 1.05, tm: 420, bn: 250, pn: 120, pf: 620, far: 1500 } : H.quality === 1 ? { tex: 1024, tn: .8, tm: 330, bn: 190, pn: 85, pf: 430, far: 1050 } : { tex: 512, tn: .7, tm: 230, bn: 130, pn: 55, pf: 300, far: 760 };
  const free = m => { if (!m) return; H.scene.remove(m); m.geometry && m.geometry.dispose(); };
  const mk = (ci, cj) => ({ ci, cj, x: W.x0 + (ci + .5) * W.C, z: W.z0 + (cj + .5) * W.C, ground: null, tl: 2, bl: -1, pl: -1, busy: 0 });
  S.dist = (c, x, z) => M.hypot(M.max(0, M.abs(c.x - x) - W.C / 2), M.max(0, M.abs(c.z - z) - W.C / 2));
  S.update = (x, z, force) => {
    const K = S.cfg(), ci = M.floor((x - W.x0) / W.C), cj = M.floor((z - W.z0) / W.C), R = M.ceil(K.far / W.C) + 1, nx = (W.x1 - W.x0) / W.C, nz = (W.z1 - W.z0) / W.C; S.jobs.length = 0;
    for (let i = M.max(0, ci - R); i <= M.min(nx - 1, ci + R); i++) for (let j = M.max(0, cj - R); j <= M.min(nz - 1, cj + R); j++) { const k = i + j * 64; let c = S.ch.get(k); if (!c) S.ch.set(k, c = mk(i, j)); }
    for (const [k, c] of S.ch) {
      const d = S.dist(c, x, z); if (d > K.far + 200) { drop(c); S.ch.delete(k); continue; } if (d > K.far) continue;
      if (!c.ground) S.jobs.push([d, ground, c]);
      const tl = d < W.C * (K.tn - .5) || d < 8 ? 0 : d < K.tm ? 1 : 2; if (tl < c.tl || tl > c.tl && (tl === 2 ? d > K.tm + 60 : d > W.C * (K.tn - .5) + 30)) S.jobs.push([d + (tl ? 40 : 5), tex, c, tl]);
      const bl = d < K.bn ? 1 : 0; if (c.bl < 0 || bl > c.bl || bl < c.bl && d > K.bn + 50) S.jobs.push([d + 10, houses, c, bl]);
      const pl = d < K.pn ? 1 : d < K.pf ? 0 : -1; if (pl !== c.pl && (pl > c.pl || d > (pl === 0 ? K.pn + 35 : K.pf + 60))) S.jobs.push([d + 20, props, c, pl]);
    }
    S.jobs.sort((a, b) => a[0] - b[0]); if (force) while (S.jobs.length) run();
  };
  const run = () => { const j = S.jobs.shift(); if (j) j[1](j[2], j[3]); };
  S.work = ms => { const t = performance.now(); while (S.jobs.length && performance.now() - t < ms) run(); };
  const ground = c => { const m = c.ground = new THREE.Mesh(H.T.geo(c.ci, c.cj), H.T.farMat); farUV(c); m.receiveShadow = true; m.matrixAutoUpdate = false; H.scene.add(m); };
  const farUV = c => { const u = c.ground.geometry.attributes.uv, n = 17, w = W.x1 - W.x0, h = W.z1 - W.z0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) u.setXY(j * n + i, (c.ci * W.C + i * 8) / w, 1 - (c.cj * W.C + j * 8) / h); u.needsUpdate = true; };
  const nearUV = c => { const u = c.ground.geometry.attributes.uv, n = 17; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) u.setXY(j * n + i, i / 16, 1 - j / 16); u.needsUpdate = true; };
  const tex = (c, tl) => {
    if (!c.ground) return; const old = c.mat; if (tl === 2) { c.ground.material = H.T.farMat; farUV(c); c.mat = null; }
    else {
      const K = S.cfg(), n = tl ? K.tex >> 2 : K.tex, s = n / W.C, x0 = W.x0 + c.ci * W.C, z0 = W.z0 + c.cj * W.C, one = mk => { const cv = H.canvas(n, n); H.T.paint(cv.getContext('2d', { willReadFrequently: !!(mk && !tl) }), x0, z0, x0 + W.C, z0 + W.C, s, tl, mk); if (mk && !tl) c.gm = grassMask(cv); const t = H.X.tex(cv, false, !mk); t.anisotropy = tl ? 4 : 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.onUpdate = () => { cv.width = cv.height = 1; t.onUpdate = null; }; return t; };
      c.mat = H.T.mat(one(false), one(true)); c.ground.material = c.mat; nearUV(c);
    }
    if (old) { old.map.dispose(); old.userData.mask.dispose(); old.dispose(); } c.tl = tl;
  };
  /** 1 m raster of where grass may grow, taken from the painted material mask */
  const grassMask = cv => { const n = 128, q = H.canvas(n, n), g = q.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, o = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) o[i] = d[i * 4 + 2] > 200 && d[i * 4] < 30 && d[i * 4 + 1] < 30 ? 1 : 0; return o; };
  const houses = (c, bl) => {
    const list = W.bchunk.get(c.ci + c.cj * 64) || [], buf = new H.Bld.Buf(); for (const b of list) { if (b.poi && bl) { shell(b); continue; } if (b.poi) unshell(b); H.Bld.emit(b, bl, buf); }
    const g = buf.geo(); free(c.bm); c.bm = null; if (g) { const m = c.bm = new THREE.Mesh(g, H.bmat); m.castShadow = !!bl; m.receiveShadow = !!bl; m.matrixAutoUpdate = false; H.scene.add(m); } c.bl = bl;
  };
  /** enterable buildings get their own mesh so the shell can be hidden while you are inside */
  const shell = b => { if (b.shell) return; const buf = new H.Bld.Buf(); H.Bld.emit(b, 1, buf); const m = b.shell = new THREE.Mesh(buf.geo(), H.bmat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; H.scene.add(m); };
  const unshell = b => { if (b.shell) { free(b.shell); b.shell = null; } };
  const props = (c, pl) => { const o = c.props; if (pl >= 0) { c.props = H.Props.build(c.ci, c.cj, pl === 1); H.scene.add(c.props.grp); for (const s of c.props.seg) s.ch = c.props; } else c.props = null; if (o) { H.scene.remove(o.grp); o.drop(); } c.pl = pl; };
  const drop = c => { free(c.ground); free(c.bm); if (c.mat) { c.mat.map.dispose(); c.mat.userData.mask.dispose(); c.mat.dispose(); } if (c.props) { H.scene.remove(c.props.grp); c.props.drop(); } for (const b of W.bchunk.get(c.ci + c.cj * 64) || []) if (b.poi) unshell(b); };
  S.reset = () => { for (const c of S.ch.values()) drop(c); S.ch.clear(); };
}
