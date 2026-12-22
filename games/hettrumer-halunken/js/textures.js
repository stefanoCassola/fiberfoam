'use strict';
/* All artwork is painted at start-up on canvases: facades, roofs, foliage, street signs, noise. */
{
  const M = Math, X = H.X = {};
  const N = 256;
  // alpha channel of facade tiles: 1 = takes the house colour, ~.35 = keeps its own colour, 0 = glass (glows at night)
  const own = 'rgba', layers = []; X.id = {};
  const add = (name, fn) => { X.id[name] = layers.length; layers.push(fn); };
  const R = (g, c, x, y, w, h) => { g.c.fillStyle = c; g.c.fillRect(x, y, w, h); };
  /** g.c colour canvas ctx, g.a mask canvas ctx (grey = alpha) */
  const mask = (g, v, x, y, w, h) => { g.a.fillStyle = `rgb(${v},${v},${v})`; g.a.fillRect(x, y, w, h); };
  const solid = (g, c, x, y, w, h, v = 90) => { R(g, c, x, y, w, h); mask(g, v, x, y, w, h); };
  const speck = (c, n, a, r, sz = 2) => { for (let i = 0; i < n; i++) { const v = r() < .5 ? 0 : 255; c.fillStyle = `rgba(${v},${v},${v},${r() * a})`; c.fillRect(r() * N, r() * N, 1 + r() * sz, 1 + r() * sz); } };
  const plaster = (g, r) => { R(g, '#ffffff', 0, 0, N, N); mask(g, 255, 0, 0, N, N); };
  // what you see behind a pane: dark room, curtains, a plant, sometimes a half drawn blind
  const glass = (g, x, y, w, h, r) => {
    const c = g.c, gr = c.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, '#2a2f33'); gr.addColorStop(.5, '#1b1f22'); gr.addColorStop(1, '#23211e'); c.fillStyle = gr; c.fillRect(x, y, w, h); mask(g, 0, x, y, w, h);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); const k = r() * 6 | 0, net = (a, b, op) => { const n = 9; for (let i = 0; i < n; i++) { const q = a + (b - a) * i / n, e = (b - a) / n; const l = c.createLinearGradient(q, 0, q + e, 0); l.addColorStop(0, `rgba(205,202,192,${op})`); l.addColorStop(.5, `rgba(238,236,228,${op})`); l.addColorStop(1, `rgba(180,177,168,${op})`); c.fillStyle = l; c.fillRect(q, y, e + .5, h); } };
    if (k < 2) { net(x, x + w * .24, .85); net(x + w * .76, x + w, .85); } else if (k === 2) net(x, x + w, .5); else if (k === 3) { c.fillStyle = 'rgba(226,220,205,.9)'; c.fillRect(x, y, w, h * .42); for (let i = 0; i < h * .42; i += 3) { c.fillStyle = 'rgba(90,80,65,.25)'; c.fillRect(x, y + i, w, .8); } }
    if (k === 1 || k === 4) { for (let i = 0; i < 26; i++) { c.fillStyle = `rgb(${40 + r() * 30},${70 + r() * 45},${35 + r() * 20})`; c.beginPath(); c.ellipse(x + w * .5 + (r() - .5) * w * .5, y + h - 8 - r() * h * .28, 4.5, 2, r() * 3, 0, 7); c.fill(); } }
    c.restore(); const sh = c.createLinearGradient(x, y, x, y + 12); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sh; c.fillRect(x, y, w, 12);
  };
  const bevel = (g, x, y, w, h, c, v = 90) => { solid(g, c, x, y, w, h, v); R(g, 'rgba(255,255,255,.45)', x, y, w, 1); R(g, 'rgba(0,0,0,.28)', x, y + h - 1, w, 1); R(g, 'rgba(0,0,0,.18)', x + w - 1, y, 1, h); };
  // alpha codes: 255 wall, 150 raised own colour (surrounds, shutters), 90 recessed frame, 0 glass
  const win = (g, r, o = {}) => {
    const { x = 78, y = 62, w = 100, h = 116, frame = '#e9e9e4', surr = null, sill = '#bdb7aa', bars = 2, shut = 0, fold = null } = o;
    if (surr) { solid(g, surr, x - 14, y - 14, w + 28, h + 24, 150); speck(g.c, 0, 0, r); for (let i = y - 14; i < y + h + 8; i += 32) { R(g, 'rgba(60,35,20,.25)', x - 14, i, 14, .8); R(g, 'rgba(60,35,20,.25)', x + w, i + 12, 14, .8); } R(g, 'rgba(0,0,0,.3)', x - 14, y + h + 9.5, w + 28, 1.5); R(g, 'rgba(0,0,0,.16)', x + w + 13, y - 14, 1, h + 24); }
    solid(g, '#5a5853', x, y, w, h); const pane = (px, pw, py = y, ph = h) => { bevel(g, px, py, pw, ph, frame); glass(g, px + 5, py + 5, pw - 10, ph - 10, r); R(g, 'rgba(0,0,0,.4)', px + 5, py + 5, 1, ph - 10); };
    if (bars === 3) { const t = h * .3; for (let i = 0; i < 2; i++) { pane(x + 1 + i * w / 2, w / 2 - 1, y + 1, t); pane(x + 1 + i * w / 2, w / 2 - 1, y + t + 1, h - t - 1); } } else if (bars > 1) for (let i = 0; i < 2; i++) pane(x + 1 + i * w / 2, w / 2 - 1, y + 1, h - 1); else pane(x + 1, w - 2, y + 1, h - 1);
    if (shut > 0) { const H2 = h * shut; for (let i = 0; i < H2; i += 5) { solid(g, i % 10 ? '#c9c8c1' : '#cfcec8', x + 1, y + i, w - 2, 5); R(g, 'rgba(0,0,0,.3)', x + 1, y + i + 4.2, w - 2, .9); R(g, 'rgba(255,255,255,.3)', x + 1, y + i, w - 2, .8); } }
    if (fold) for (const s of [x - w * .5 - 10, x + w + 10]) { const fw = w * .5, fy = y - 2, fh = h + 5; solid(g, fold, s, fy, fw, fh, 150); for (const [py, ph] of [[fy + 5, fh * .46], [fy + fh * .52, fh * .44]]) { R(g, 'rgba(0,0,0,.32)', s + 5, py, fw - 10, ph); for (let i = 1; i < ph - 2; i += 4) { solid(g, fold, s + 6, py + i, fw - 12, 3, 150); R(g, 'rgba(255,255,255,.18)', s + 6, py + i, fw - 12, .8); R(g, 'rgba(0,0,0,.35)', s + 6, py + i + 2.6, fw - 12, 1); } } R(g, 'rgba(0,0,0,.35)', s + fw - 1, fy, 1.4, fh); R(g, 'rgba(255,255,255,.2)', s, fy, 1, fh); R(g, 'rgba(0,0,0,.4)', s, fy + fh, fw, 2); }
    if (sill) { solid(g, sill, x - 8, y + h, w + 16, 6, 150); R(g, 'rgba(255,255,255,.3)', x - 8, y + h, w + 16, 1); R(g, 'rgba(0,0,0,.35)', x - 8, y + h + 6, w + 16, 2.5); }
  };
  const stone = (g, r, pal, big = 34) => { R(g, pal[0], 0, 0, N, N); mask(g, 200, 0, 0, N, N); for (let y = 0, j = 0; y < N; y += big, j++) for (let x = -(j % 2) * 26; x < N;) { const w = 34 + r() * 34; g.c.fillStyle = pal[1 + (r() * (pal.length - 1) | 0)]; g.c.globalAlpha = .75; g.c.fillRect(x + 1.5, y + 1.5, w - 3, big - 3); g.c.globalAlpha = 1; x += w; } speck(g.c, 1800, .12, r); };
  const beams = (g, list, col = '#5b3d2a') => { for (const [x0, y0, x1, y1] of list) for (const [c, st] of [[g.c, col], [g.a, 'rgb(90,90,90)']]) { c.strokeStyle = st; c.lineWidth = 17; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } };

  add('blank', (g, r) => plaster(g, r));
  add('win', (g, r) => { plaster(g, r); win(g, r); });
  add('winB', (g, r) => { plaster(g, r); win(g, r, { shut: .45 }); });
  add('winC', (g, r) => { plaster(g, r); win(g, r, { shut: 1 }); });
  add('winW', (g, r) => { plaster(g, r); win(g, r, { x: 40, w: 176, frame: '#4a4e52', bars: 2, sill: '#8d9296' }); });
  add('winS', (g, r) => { plaster(g, r); win(g, r, { x: 100, y: 70, w: 56, h: 60, bars: 1 }); });
  add('terr', (g, r) => { plaster(g, r); win(g, r, { x: 44, y: 34, w: 168, h: 212, frame: '#f2f2ee' }); });
  for (const [i, f] of ['#5d7a4a', '#7a3a2c', '#8a8d86', '#4c6478'].entries()) add('old' + i, (g, r) => { plaster(g, r); win(g, r, { x: 82, w: 92, surr: '#c79a78', fold: f, bars: 3 }); });
  add('oldN', (g, r) => { plaster(g, r); win(g, r, { x: 82, w: 92, surr: '#c79a78', bars: 3 }); });
  add('fachA', (g, r) => { plaster(g, r); beams(g, [[8, 0, 8, N], [0, 8, N, 8], [0, 248, N, 248], [70, 0, 70, N], [186, 0, 186, N], [70, 182, 186, 182]]); win(g, r, { x: 82, y: 58, w: 92, h: 112, bars: 3, sill: '#5b3d2a' }); });
  add('fachB', (g, r) => { plaster(g, r); beams(g, [[8, 0, 8, N], [0, 8, N, 8], [0, 248, N, 248], [128, 0, 128, N], [16, 250, 122, 12], [240, 250, 134, 12], [0, 130, N, 130]]); });
  add('sandwin', (g, r) => { plaster(g, r); for (const [c, col] of [[g.c, '#c9a780'], [g.a, 'rgb(150,150,150)']]) { c.fillStyle = col; c.beginPath(); c.arc(128, 100, 58, M.PI, 0); c.lineTo(186, 256); c.lineTo(70, 256); c.fill(); } g.c.save(); g.c.beginPath(); g.c.arc(128, 100, 44, M.PI, 0); g.c.lineTo(172, 244); g.c.lineTo(84, 244); g.c.clip(); g.a.save(); g.a.beginPath(); g.a.arc(128, 100, 44, M.PI, 0); g.a.lineTo(172, 244); g.a.lineTo(84, 244); g.a.clip(); mask(g, 0, 0, 0, N, N); g.a.restore(); const pal = ['#3b2024', '#1f2c42', '#42361d', '#21362a', '#2f2238', '#2a2c30', '#2a2c30']; for (let y = 50; y < 250; y += 22) for (let x = 80; x < 180; x += 16) { g.c.fillStyle = H.pick(pal, r()); g.c.fillRect(x, y, 15, 21); } g.c.restore(); });
  add('barndoor', (g, r) => { plaster(g, r); solid(g, '#5f4632', 26, 30, 204, 226); for (let x = 26; x < 230; x += 17) R(g, 'rgba(20,10,5,.45)', x, 30, 2, 226); for (const y of [70, 180]) solid(g, '#3c2a1c', 26, y, 204, 14); R(g, '#2a1c12', 126, 30, 4, 226); });
  add('garage', (g, r) => { plaster(g, r); solid(g, '#d4d4ce', 22, 44, 212, 212, 90); for (let y = 44; y < 256; y += 35) { R(g, 'rgba(0,0,0,.3)', 22, y, 212, 2); R(g, 'rgba(255,255,255,.4)', 22, y + 2, 212, 1); for (let x = 30; x < 226; x += 51) { g.c.strokeStyle = 'rgba(0,0,0,.1)'; g.c.strokeRect(x, y + 7, 43, 21); } } solid(g, '#333', 122, 214, 14, 5); });
  add('metalwin', (g, r) => { plaster(g, r); solid(g, '#50565b', 0, 60, N, 74); for (let x = 6; x < N; x += 62) glass(g, x, 66, 54, 62, r); });
  add('gate', (g, r) => { plaster(g, r); solid(g, '#8b9298', 14, 12, 228, 244); for (let y = 12; y < 256; y += 30) R(g, 'rgba(0,0,0,.25)', 14, y, 228, 3); for (let x = 30; x < 220; x += 50) glass(g, x, 74, 40, 24, r); });
  add('shop', (g, r) => { plaster(g, r); solid(g, '#3f4448', 6, 26, 244, 230); glass(g, 14, 34, 110, 214, r); glass(g, 132, 34, 110, 214, r); const p = ['#d8a13a', '#b8482f', '#4d7f56', '#e6ddc8', '#466c8c']; for (let i = 0; i < 16; i++) { const x = 18 + (i % 8) * 28, y = 186 + (i > 7 ? 26 : 0); g.c.fillStyle = H.pick(p, r()); g.c.fillRect(x, y, 18, 22); } });
  add('shopdoor', (g, r) => { plaster(g, r); solid(g, '#3f4448', 60, 20, 136, 236); glass(g, 68, 28, 56, 224, r); glass(g, 132, 28, 56, 224, r); solid(g, '#d9d9d9', 118, 130, 4, 44); solid(g, '#d9d9d9', 134, 130, 4, 44); });
  for (const [i, c] of ['#6b4630', '#3d5a45', '#e9e7e0', '#7c2f2a', '#41525f'].entries()) add('door' + i, (g, r) => { plaster(g, r); solid(g, i % 2 ? '#c79a78' : '#d9d2c4', 66, 24, 124, 232); solid(g, c, 78, 36, 100, 220); for (const y of [50, 150]) { g.c.strokeStyle = 'rgba(0,0,0,.3)'; g.c.lineWidth = 3; g.c.strokeRect(90, y, 76, y === 50 ? 84 : 92); } glass(g, 98, 58, 60, 66, r); solid(g, '#d8c27a', 164, 144, 6, 18); });
  add('pv', (g, r) => { solid(g, '#c9ccd0', 0, 0, N, N); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { solid(g, '#16223a', 5 + i * 128, 5 + j * 128, 118, 118); g.c.strokeStyle = 'rgba(150,175,215,.28)'; g.c.lineWidth = 1.5; for (let k = 1; k < 6; k++) { g.c.beginPath(); g.c.moveTo(5 + i * 128 + k * 20, 5 + j * 128); g.c.lineTo(5 + i * 128 + k * 20, 123 + j * 128); g.c.moveTo(5 + i * 128, 5 + j * 128 + k * 20); g.c.lineTo(123 + i * 128, 5 + j * 128 + k * 20); g.c.stroke(); } } });

  // storefront glazing in three moods, full tile = 4 m x 3 m of post-and-beam facade
  add('glaze', (g, r) => { solid(g, '#3a3e41', 0, 0, N, N); for (let i = 0; i < 2; i++) { glass(g, 3 + i * 128, 5, 122, 78, () => .99); glass(g, 3 + i * 128, 89, 122, 164, () => .99); } R(g, 'rgba(210,205,190,.16)', 0, 89, N, 90); for (let i = 0; i < 22; i++) { g.c.fillStyle = H.pick(['#6b5a45', '#7f3f33', '#56663f', '#8b8574', '#3f5568'], r()); g.c.globalAlpha = .6; g.c.fillRect(8 + r() * 230, 190 + r() * 30, 10 + r() * 16, 30); } g.c.globalAlpha = 1; });
  add('glazedoor', (g, r) => { solid(g, '#33373a', 0, 0, N, N); glass(g, 4, 4, N - 8, 56, () => .99); for (let i = 0; i < 4; i++) glass(g, 5 + i * 63, 66, 57, 186, () => .99); R(g, '#d8d8d4', 0, 150, N, 5); });

  // ---- single openings: the whole tile is one window or door with its stone surround (alpha 175 = takes the trim colour of the house)
  const TR = 175, hole = (c, x0, y0, x1, y1, q) => { c.beginPath(); c.moveTo(x0, y1); c.lineTo(x0, y0 + q); if (q) c.ellipse((x0 + x1) / 2, y0 + q, (x1 - x0) / 2, q, 0, M.PI, M.PI * 2); else c.lineTo(x1, y0); c.lineTo(x1, y1); c.closePath(); };
  const inside = (g, a, f) => { for (const c of [g.c, g.a]) { c.save(); hole(c, ...a); c.clip(); } f(); g.c.restore(); g.a.restore(); };
  const unit = (g, r, o = {}) => {
    const { sx = 30, sy = 20, sb = 12, rise = 0, fr = '#f1f1ed', rows = 0, fan = .3, blind = 0, bc = '#e6e4dc', wings = 2, dark = 0 } = o, W2 = N - 2 * sx, q0 = rise ? rise * N / W2 : 0; plaster(g, r);
    for (const [c, v] of [[g.c, '#fff'], [g.a, `rgb(${TR},${TR},${TR})`]]) { c.fillStyle = v; hole(c, 0, 0, N, N, q0); c.fill(); }
    speck(g.c, 260, .05, r, 3); for (const y of [70, 128, 186]) { R(g, 'rgba(60,35,20,.3)', 0, y, sx, 1.2); R(g, 'rgba(60,35,20,.3)', N - sx, y + 14, sx, 1.2); }
    if (rise) { g.c.strokeStyle = 'rgba(60,35,20,.28)'; g.c.lineWidth = 1.4; for (let i = 1; i < 8; i++) { const a = M.PI + i * M.PI / 8, c = M.cos(a), n = M.sin(a); g.c.beginPath(); g.c.moveTo(N / 2 + c * W2 / 2, sy + rise + n * rise); g.c.lineTo(N / 2 + c * N / 2, q0 + n * q0); g.c.stroke(); } } else { R(g, 'rgba(60,35,20,.3)', sx, 0, 1.2, sy); R(g, 'rgba(60,35,20,.3)', N - sx, 0, 1.2, sy); }
    R(g, 'rgba(255,255,255,.35)', 0, N - sb, N, 1.5); R(g, 'rgba(0,0,0,.35)', 0, N - 2, N, 2);
    const x0 = sx, y0 = sy, x1 = N - sx, y1 = N - sb; g.c.strokeStyle = 'rgba(0,0,0,.4)'; g.c.lineWidth = 3; hole(g.c, x0, y0, x1, y1, rise); g.c.stroke();
    inside(g, [x0, y0, x1, y1, rise], () => {
      solid(g, dark ? '#0f0e0d' : fr, x0, y0, x1 - x0, y1 - y0, dark ? 100 : 90); if (dark) { const l = g.c.createLinearGradient(0, y0, 0, y1); l.addColorStop(0, '#0c0b0a'); l.addColorStop(1, '#37322b'); g.c.fillStyle = l; g.c.fillRect(x0, y0, x1 - x0, y1 - y0); return; }
      const ty = y0 + (y1 - y0) * fan, ww = (x1 - x0) / wings; for (let i = 0; i < wings; i++) { const px = x0 + i * ww + 6, pw = ww - 10; if (fan) glass(g, px, y0 + 6, pw, ty - y0 - 10, r); glass(g, px, ty + 4, pw, y1 - ty - 11, r); if (rows) { const n = rows; for (let j = 1; j < n; j++) solid(g, fr, px, ty + 4 + (y1 - ty - 11) * j / n - 1.6, pw, 3.4); solid(g, fr, px + pw / 2 - 1.8, y0 + 6, 3.6, y1 - y0 - 12); } if (i) R(g, 'rgba(0,0,0,.3)', x0 + i * ww, y0, 1.4, y1 - y0); }
      R(g, 'rgba(0,0,0,.28)', x0, ty + 2, x1 - x0, 1.2); if (blind) { const h = (y1 - y0) * blind; for (let y = 0; y < h; y += 7) { solid(g, y % 14 ? bc : '#dbd9d0', x0 + 1, y0 + y, x1 - x0 - 2, 7, 100); R(g, 'rgba(0,0,0,.26)', x0 + 1, y0 + y + 6, x1 - x0 - 2, 1); } solid(g, '#a9a7a0', x0 + 1, y0 + h, x1 - x0 - 2, 3, 100); }
      const l = g.c.createLinearGradient(0, y0, 0, y0 + 16); l.addColorStop(0, 'rgba(0,0,0,.5)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.c.fillStyle = l; g.c.fillRect(x0, y0, x1 - x0, 16);
    });
  };
  const DK = '#4a3527';
  for (const [k, o] of Object.entries({ uA: {}, uB: { rows: 2 }, uC: { fr: DK }, uD: { blind: .93 }, uE: { blind: .42 }, uF: { rise: 78, fan: .36 }, uG: { rise: 78, fan: .36, fr: DK }, uO: { rise: 48, rows: 3, fr: DK }, uH: { rise: 78, blind: .95 }, uI: { rise: 20, rows: 2, sy: 18 }, uJ: { rise: 20, sy: 18, fr: DK }, uK: { rise: 20, sy: 18, blind: .94 }, uL: { fr: '#5b7fa6', fan: 0, sx: 16, sy: 10 }, uM: { fan: 0, sx: 10, sy: 8, sb: 8 }, uN: { rise: 84, dark: 1, sx: 26 } })) add(k, (g, r) => unit(g, r, o));
  // parts that take the colour they are given: louvred shutter, panelled door, boarded gate, round-arched door
  add('lou', (g, r) => { plaster(g, r); R(g, '#fff', 0, 0, N, N); for (const [y, h] of [[14, 106], [134, 108]]) { R(g, 'rgba(0,0,0,.3)', 30, y, N - 60, h); for (let i = 2; i < h - 4; i += 9) { R(g, '#fff', 34, y + i, N - 68, 6); R(g, 'rgba(0,0,0,.42)', 34, y + i + 6, N - 68, 3); } } R(g, 'rgba(0,0,0,.35)', N - 5, 0, 5, N); R(g, 'rgba(0,0,0,.18)', 0, 0, 4, N); R(g, 'rgba(0,0,0,.4)', 0, N - 4, N, 4); });
  add('leaf', (g, r) => { plaster(g, r); for (const x of [0, 128]) { for (const [y, h] of [[96, 60], [166, 76]]) { R(g, 'rgba(0,0,0,.35)', x + 20, y, 88, h); R(g, '#fff', x + 24, y + 4, 82, h - 7); R(g, 'rgba(0,0,0,.14)', x + 34, y + 12, 62, h - 24); } glass(g, x + 24, 16, 80, 68, r); R(g, 'rgba(0,0,0,.45)', x + 126, 0, 3, N); } solid(g, '#c9b06a', 140, 132, 9, 20); });
  add('leaf1', (g, r) => { plaster(g, r); glass(g, 60, 24, 136, 78, r); for (let i = 0; i < 3; i++) { R(g, 'rgba(0,0,0,.3)', 40, 118 + i * 42, 176, 32); R(g, '#fff', 43, 121 + i * 42, 170, 26); } solid(g, '#d6d6d2', 214, 126, 10, 26); });
  add('tor', (g, r) => { plaster(g, r); for (let x = 0; x < N; x += 16) { R(g, `rgba(0,0,0,${.04 + r() * .14})`, x, 0, 16, N); R(g, 'rgba(0,0,0,.45)', x, 0, 1.6, N); } for (const y of [34, 200]) { R(g, 'rgba(0,0,0,.35)', 4, y + 18, N - 8, 4); R(g, 'rgba(255,255,255,.35)', 4, y, N - 8, 18); } R(g, 'rgba(0,0,0,.7)', 126, 0, 4, N); });
  add('atuer', (g, r) => { unit(g, r, { rise: 70, dark: 1, sx: 34 }); inside(g, [34, 20, N - 34, N, 70], () => { solid(g, '#5a3c28', 34, 84, N - 68, 172, 145); for (const x of [44, 134]) for (const [y, h] of [[96, 60], [168, 72]]) { R(g, 'rgba(0,0,0,.35)', x, y, 78, h); R(g, '#6d4a32', x + 4, y + 4, 70, h - 8); } R(g, 'rgba(0,0,0,.6)', 126, 84, 3, 172); glass(g, 44, 26, 168, 50, r); }); });
  add('uhr', (g, r) => { plaster(g, r); for (const [c, v] of [[g.c, '#f7f6f1'], [g.a, 'rgb(110,110,110)']]) { c.fillStyle = v; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.fill(); } g.c.save(); g.c.translate(128, 128); g.c.fillStyle = '#17181a'; for (let i = 0; i < 60; i++) { g.c.save(); g.c.rotate(i * M.PI / 30); i % 5 ? g.c.fillRect(-1.5, -112, 3, 10) : g.c.fillRect(-5, -112, 10, 28); g.c.restore(); } for (const [a, l, w] of [[1.35, 66, 11], [-1.6, 98, 7]]) { g.c.save(); g.c.rotate(a); g.c.fillRect(-w / 2, -l, w, l + 18); g.c.restore(); } g.c.restore(); });
  for (const [i, [t, c]] of [['GASTHAUS ZUM KRIEGERHAIN', '#3a2a22'], ['LUITPOLDSCHULE', '#6b4a3c']].entries()) add('sgn' + i, g => { plaster(g); for (const [q, v] of [[g.c, c], [g.a, 'rgb(110,110,110)']]) { q.save(); q.scale(1, 6); q.fillStyle = v; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = (i ? 'bold 30px Arial, sans-serif' : 'bold 19px Georgia, serif'); q.fillText(t, 128, 21.5, 246); q.restore(); } });
  X.sharp = () => [256, 384, 512][H.quality] || 256;
  // photo materials live in a second array; their ids start at 100
  for (const [k, v] of Object.entries({ sand: 'sandstone', rubble: 'rubble', brick: 'brick', barn: 'planks', metal: 'metal', panel: 'panel', slats: 'slats', concrete: 'concrete', tile: 'pan', biber: 'biber', slate: 'slate', clink: 'clinker', ashl: 'ashlar', flat: 'roofgravel', wood: 'oldwood', white: 'white', plaster: 'plaster', plasterold: 'plasterold' })) X.id[k] = 100 + H.A.L.walls.indexOf(v);
  X.facades = () => {
    const n = layers.length, Z = X.sharp(), q = Z / N, data = new Uint8Array(Z * Z * 4 * n), A = H.canvas(Z, Z), B = H.canvas(Z, Z), g = { c: A.getContext('2d', { willReadFrequently: true }), a: B.getContext('2d', { willReadFrequently: true }) };
    layers.forEach((fn, k) => {
      const r = H.rng(77 + k * 13); g.c.setTransform(q, 0, 0, q, 0, 0); g.a.setTransform(q, 0, 0, q, 0, 0); g.c.clearRect(0, 0, N, N); g.a.fillStyle = '#fff'; g.a.fillRect(0, 0, N, N); fn(g, r);
      const c = g.c.getImageData(0, 0, Z, Z).data, m = g.a.getImageData(0, 0, Z, Z).data, o = k * Z * Z * 4;
      for (let y = 0; y < Z; y++) for (let x = 0; x < Z; x++) { const s = ((Z - 1 - y) * Z + x) * 4, d = o + (y * Z + x) * 4; data[d] = c[s]; data[d + 1] = c[s + 1]; data[d + 2] = c[s + 2]; data[d + 3] = m[s]; }
    });
    const t = new THREE.DataArrayTexture(data, Z, Z, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = H.quality > 0 ? 8 : 4; t.needsUpdate = true; return t;
  };
  X.tex = (c, rep = false, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };

  // ------------------------------------------------------------- foliage atlas, 4 x 4 photo cells
  X.F = { leaf: 0, ash: 1, needle: 2, branch: 3, bush: 4, bush2: 5, hedge: 6, ivy: 7, turf: 8, grass: 9, dry: 10, poppy: 11, daisy: 12, lavender: 13, maize: 14, vine: 15, flower: 12 };
  X.foliage = () => { const t = new THREE.Texture(H.A.img.fol); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = false; t.anisotropy = 4; t.needsUpdate = true; return t; };
  X.uvF = (i, m = .004) => { const x = i % 4 / 4, y = 1 - (i >> 2) / 4; return [x + m, y - .25 + m, x + .25 - m, y - m]; };
  X.detail = () => { const n = 256, c = H.canvas(n, n), g = c.getContext('2d'), r = H.rng(9), d = g.createImageData(n, n); const a = new Float32Array(n * n); for (let o = 1; o < 5; o++) { const q = 256 >> (o + 2), s = n / q, v = []; for (let i = 0; i < q * q; i++) v.push(r()); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / s, w = y / s, i = u | 0, j = w | 0, f = u - i, k = w - j, V = (a, b) => v[(b % q) * q + a % q]; a[y * n + x] += (H.lerp(H.lerp(V(i, j), V(i + 1, j), f), H.lerp(V(i, j + 1), V(i + 1, j + 1), f), k) - .5) * .5; } } for (let i = 0; i < n * n; i++) { const v = H.clamp(128 + (a[i] * .55 + (r() - .5) * .5) * 150, 0, 255); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); return X.tex(c, true, false); };

  // ------------------------------------------------------------- lettering atlas: street name plates, shop signs, number digits
  const font = (s, w = 700) => `${w} ${s}px "Barlow Semi Condensed","DIN Alternate","Arial Narrow",sans-serif`;
  X.font = font;
  X.signs = names => {
    const W = 2048, h = 48, cols = 4, w = W / cols, rows = M.ceil((names.length + 8) / cols), Hh = 1024 < rows * h ? 2048 : 1024, c = H.canvas(W, Hh), g = c.getContext('2d'); X.signUV = [];
    names.forEach((s, i) => {
      const x = i % cols * w, y = (i / cols | 0) * h; g.fillStyle = '#f8f8f4'; g.fillRect(x, y, w, h); g.strokeStyle = '#111'; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, w - 8, h - 8); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; let z = 32; g.font = font(z, 600); while (g.measureText(s).width > w - 30 && z > 14) g.font = font(--z, 600); g.fillText(s, x + w / 2, y + h / 2 + 2);
      X.signUV[i] = [(x + 1) / W, 1 - (y + h - 1) / Hh, (x + w - 1) / W, 1 - (y + 1) / Hh];
    });
    const t = X.tex(c); t.anisotropy = 8; return t;
  };
  /** one free-form board, returned as a texture */
  X.board = (w, h, f) => { const c = H.canvas(w, h), g = c.getContext('2d'); f(g, w, h); const t = X.tex(c); t.anisotropy = 8; return t; };
  X.digits = () => { const c = H.canvas(512, 64), g = c.getContext('2d'); g.fillStyle = '#1d3f77'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#fff'; g.font = font(54, 700); g.textAlign = 'center'; g.textBaseline = 'middle'; '0123456789abcdef'.split('').forEach((s, i) => g.fillText(s, i * 32 + 16, 35)); return X.tex(c); };
}
