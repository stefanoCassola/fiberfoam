'use strict';
/* Boot, frame loop, adaptive resolution. */
{
  const M = Math, G = H.G, U = H.UI, N = H.People, V = H.V8; H.frame = 0; H.time = H.time || 0;
  H.CREDITS = [
    ['Straßen, Gebäude, Orte: © OpenStreetMap-Mitwirkende (ODbL), Overture Maps Foundation.', 'Streets, buildings, places: © OpenStreetMap contributors (ODbL), Overture Maps Foundation.'],
    ['Adressen: © GeoBasis-DE / LVermGeoRP, dl-de/by-2-0 (verändert).', 'Addresses: © GeoBasis-DE / LVermGeoRP, dl-de/by-2-0 (modified).'],
    ['Geländehöhen: Terrain Tiles auf AWS (Mapzen, SRTM, EU-DEM u. a.). Baumhöhen: Meta & World Resources Institute, CC BY 4.0.', 'Elevation: Terrain Tiles on AWS (Mapzen, SRTM, EU-DEM and others). Canopy height: Meta & World Resources Institute, CC BY 4.0.'],
    ['Farben der Landschaft: enthält modifizierte Copernicus-Sentinel-Daten 2026.', 'Landscape colours: contains modified Copernicus Sentinel data 2026.'],
    ['Oberflächen: Poly Haven und ambientCG (CC0); 0 A.D., Wildfire Games (CC BY-SA 3.0); SuperTuxKart-Mitwirkende (CC BY-SA 3.0).', 'Surfaces: Poly Haven and ambientCG (CC0); 0 A.D., Wildfire Games (CC BY-SA 3.0); SuperTuxKart contributors (CC BY-SA 3.0).'],
    ['Figuren: MakeHuman (CC0). Bäume: ez-tree von Daniel Greenheck (MIT). 3D: three.js (MIT).', 'Characters: MakeHuman (CC0). Trees: ez-tree by Daniel Greenheck (MIT). 3D: three.js (MIT).'],
  ];
  const Q = 'halunken-q'; let q = null; try { q = localStorage.getItem(Q); } catch (_) { } const mem = navigator.deviceMemory || (devicePixelRatio >= 2.9 ? 6 : 3); H.quality = q != null ? +q : H.mobile ? (mem >= 6 ? 1 : 0) : 2; const url = new URLSearchParams(location.search); if (url.has('q')) H.quality = +url.get('q');
  H.setQuality = v => { try { localStorage.setItem(Q, v); } catch (_) { } if (v === H.quality) return; H.quality = v; const sh = v > 0; H.ren.shadowMap.enabled = H.sun.castShadow = sh; H.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); H.Sky.scale = 1; H.Sky.resize(); H.S.update(G.p.x, G.p.z); };
  // ------------------------------------------------------------- frame
  const vis = new THREE.Vector3(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere(new THREE.Vector3(), 1.4);
  const draw = dt => {
    H.cam.updateMatrixWorld(); pm.multiplyMatrices(H.cam.projectionMatrix, H.cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); const c = H.cam.position, R = H.quality === 2 ? 130 : H.quality ? 95 : 65, all = [], put = (p, r = R) => { const d = M.hypot(p.x - c.x, p.z - c.z); if (d > r) return; sp.center.set(p.x, p.y + .9, p.z); if (d > 3 && !fr.intersectsSphere(sp)) return; N.pose(p, dt); N.put(p); all.push(p); };
    N.begin(); if (!G.hide) put(G.p); for (const p of H.Mi.actors) put(p); for (const r of H.Int.live.values()) { const near = r === H.Int.cur; if (!near && (H.Int.cur || M.hypot(r.b.x - c.x, r.b.z - c.z) > 40)) continue; for (const n of r.npc) { room(n, dt, near); put(n, near ? 40 : 30); } }
    if (!H.Int.cur || H.Int.cur.open > .2) { for (const p of H.Tr.peds) put(p); for (const v of V.list) if (v.rider && (v.traf || v.drv)) { const d = M.hypot(v.x - c.x, v.z - c.z); if (d < (v.t.two ? R : H.quality ? 45 : 18)) { V.rider(v, v.rider); if (!v.t.two) v.rider.hid = 1; put(v.rider); } } } for (const p of H.Pol.cops) put(p); N.end(); G.blobs(all.filter(p => !p.hid && p.st !== 'drive' && p.st !== 'ride' && p.st !== 'cycle')); V.draw();
  };
  const room = (n, dt, near) => { if (n.st === 'fall') { if ((n.down = (n.down || 8) - dt) < 0) { n.st = n.home.st; n.hpn = 40; } return; } if (n.scared > 0) { n.scared -= dt; n.st = 'hands'; if (n.scared <= 0) n.st = n.home.st; return; } if (n.fight && near && !G.busy) { const d = H.dist(n, G.p); n.h = M.atan2(G.p.x - n.x, G.p.z - n.z); if (d > 1.2 && d < 7) { n.v = 2.6; n.x += M.sin(n.h) * n.v * dt; n.z += M.cos(n.h) * n.v * dt; H.W.collide(n, .28); n.st = 'idle'; } else if (d <= 1.2) { n.v = 0; n.st = 'punch'; n.act = ((n.act || 0) + dt * 1.5) % 1.7; if (n.act > .5 && !n.hitd) { n.hitd = 1; H.Snd.at('punch', n.x, n.z); G.hurt(5); } if (n.act < .4) n.hitd = 0; } else { n.fight = false; } return; } if (n.wait > 0) { n.wait -= dt; if (n.wait <= 0) n.h = n.home.h; } if (!n.fight && n.v) { n.v = 0; n.x = n.home.x; n.z = n.home.z; n.h = n.home.h; n.st = n.home.st; } };
  let last = 0, su = 0, slow = 0, fast = 0, ema = 16;
  const tick = t => {
    requestAnimationFrame(tick); const raw = t - last; last = t; if (raw > 400) return; const dt = M.min(.05, raw / 1000); H.frame++; if (H.hold) return; if (!H.playing) return title(dt); if (H.lost) return;
    if (H.paused) { if (H.frame % 4 === 0 && !U.open) G.render(); return; } step(dt, true); adapt(raw, dt);
  };
  const step = H.step = (dt, see) => {
    H.time += dt; if (U.line) { U.poll(); H.in.mx = H.in.my = 0; H.in.jump = H.in.fist = H.in.enter = false; H.in.kg = H.in.kb = H.in.gas = H.in.brake = 0; } const p = G.p; H.Mi.update(dt); G.update(dt); H.Tr.update(dt); H.Pol.update(dt); V.bump(); H.Int.update(G.p, dt); su -= dt; if (su < 0) { su = .5; const v = G.v, k = v ? 1.6 : 0; H.S.update(p.x + (v ? v.vx * k : 0), p.z + (v ? v.vz * k : 0)); } H.S.work(H.quality ? 5 : 4); H.Sky.update(G.s.hour, dt); lamp(); draw(dt); if (see) G.render(); U.hud(dt);
    const v = G.v; H.Snd.update({ veh: v, gas: v ? v.gas : 0, speed: v ? M.abs(v.v) : 0, inside: !!H.Int.cur, siren: H.Pol.dist(), night: H.U.night.value, rain: H.Sky.rain, high: G.s.high, hour: G.s.hour, pub: H.Int.cur && { pub: 1, arcade: 3, hut: 2, hemp: 2, diner: 4, resto: 4, barber: 4, garage: 3 }[H.Int.cur.kind] }, dt);
  };
  // resolution follows the frame rate
  const adapt = (raw, dt) => {
    if (raw < 200) ema += (raw - ema) * .06; if (ema > 30) { slow += dt; fast = 0; } else if (ema < 18.5) { fast += dt; slow = 0; } else slow = fast = 0; if (slow > 1.6 && H.Sky.scale > .55) { H.Sky.scale = M.max(.55, H.Sky.scale * .86); H.Sky.resize(); slow = 0; } else if (fast > 14 && H.Sky.scale < 1) { H.Sky.scale = M.min(1, H.Sky.scale * 1.12); H.Sky.resize(); fast = 0; } if (H.frame % 1800 === 0) H.save();
  };
  const lamp = () => { const v = G.v, n = H.U.night.value, s = H.spot; s.visible = n > .25 && !!v && H.quality > 0; if (s.visible) { s.intensity = n * (v.t.two ? 60 : 130); const c = M.cos(v.h), q = M.sin(v.h); s.position.set(v.x + q * v.t.L * .5, v.y + .75, v.z + c * v.t.L * .5); s.target.position.set(v.x + q * 18, v.y - .6, v.z + c * 18); } };
  // slow camera flight behind the title
  const TV = [[210, -520, 16, 60, -455, 6], [640, -1150, 9, 700, -1178, 3], [-30, 1010, 22, -100, 950, 8], [-90, -190, 12, 60, -80, 3]]; let tt = 0, tb = 0;
  const title = dt => { if (!H.ready) return; if (H.frame % 2) return; tt += dt * 2; const i = M.floor(tt / 14) % TV.length, k = tt % 14 / 14, a = TV[i]; if (i !== tb || !H.tv) { tb = i; H.tv = 1; H.S.update(a[0], a[1]); } H.S.work(6); H.time += dt * 2; const x = a[0] + (k - .5) * 26, z = a[1] + (k - .5) * 9, y = H.W.h(x, z) + a[2]; H.cam.position.set(x, y, z); H.cam.lookAt(a[3], H.W.h(a[3], a[4]) + a[5], a[4]); H.focus = { x: (x + a[3]) / 2, y: H.W.h(x, z), z: (z + a[4]) / 2 }; H.Sky.update([19.2, 9, 17.5, 20.9][i], dt); H.ren.setRenderTarget(null); H.ren.render(H.scene, H.cam); };
  // ------------------------------------------------------------- boot
  const frame = () => new Promise(r => setTimeout(r, 30));
  const boot = async snap => {
    try {
      U.load(.05); if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL2'); const j = window.HASSET && HASSET['world.json'] ? JSON.parse(HASSET['world.json']) : await (await fetch('data/world.json')).json(); U.load(.2); await frame(); H.W.load(j); U.load(.32); await H.A.load(); U.load(.55); try { await Promise.race([Promise.all(['400 20px "Bowlby One"', '700 20px "Barlow Semi Condensed"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch (_) { } H.initPlaces(); await frame(); H.initGfx(H.$('c')); H.bmat = H.Bld.material(); H.In.init(); U.load(.68); await frame(); H.Props.init(); H.T.init(); U.load(.84); await frame(); N.init(); V.init(); U.init(); G.world(); U.load(.95); await frame(); H.S.update(TV[0][0], TV[0][1]); H.S.work(900); H.ready = true; U.load(1);
      const c = H.$('c'); c.addEventListener('webglcontextlost', e => { e.preventDefault(); H.lost = 1; H.save(); location.reload(); }); const go = (fresh, who, saved) => { G.begin(fresh, who, saved); H.S.update(G.p.x, G.p.z); H.S.work(1500); H.Int.update(G.p, .016); G.camera(0); H.emit('go'); }; requestAnimationFrame(tick); const s = snap && snap.s ? snap.s : H.loadSave(); if (s && s.lang) H.lang = s.lang; if (snap && snap.s) { H.$('title').style.display = 'none'; H.$('hud').hidden = false; go(false, s.who, s); return; }
      U.title({ saved: !!s, who: s ? s.who : 'jockel' }, (fresh, who) => go(fresh, who, s));
    } catch (e) { console.error(e); const t = H.$('title'); t.className = 'load'; t.innerHTML = '<h1><span>Ach du</span><span>liewer</span></h1>'; t.append(H.el('p', '', /WebGL2/.test(e.message) ? 'Dein Browser kann kein WebGL 2. / Your browser does not support WebGL 2.' : 'Laden fehlgeschlagen: ' + e.message)); }
  };
  const hot = window.claude && window.claude.hot; try { if (hot && hot.snapshot) hot.snapshot(() => { if (!H.playing) return {}; H.save(); return { s: G.s }; }); } catch (_) { } if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data || {});
}
