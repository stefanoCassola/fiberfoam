'use strict';
/* Turns footprints into houses. near = full detail, far = walls and roofs only. */
{
  const M = Math, W = H.W, B = H.Bld = {};
  // plaster colours of the region: mostly off-white, cream and sand, few stronger ones
  const PL = ['#e9e6de', '#e6e0d2', '#eceae5', '#ded2ba', '#d9c8a8', '#e2dfd8', '#d3d3cd', '#e0d3bf', '#d6c4aa', '#dcdcd4', '#dccda6', '#cfc5b6', '#e8e5de', '#e4dfd3'], PO = ['#d8c49a', '#c9a884', '#e0d7c2', '#c79c80', '#d9c9a2', '#c4c5b0', '#e3ded1', '#c8ae8e', '#b98e78', '#dad4c7', '#b4b8b2', '#d6c288'];
  const RT = ['#9a5542', '#8e4d3c', '#7d4639', '#a4614a', '#74483d', '#8a5545'], RM = ['#4b4d52', '#585a5e', '#45474c'];
  const L = n => H.X.id[n];
  class Buf {
    constructor() { this.p = []; this.n = []; this.u = []; this.l = []; this.c = []; this.i = []; this.mat = 0; this.s0 = this.s1 = 1; }
    q(a, b, c, d, lay, col, uv = [0, 0, 1, 1], seed = 0, lit = 0) { // a b c d ccw from outside, a = lower left
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = M.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const k = this.p.length / 3; col = H.rgb(col); const U = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
      [a, b, c, d].forEach((v, i) => { this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.u.push(U[i][0], U[i][1]); this.l.push(lay, seed * (lit ? 1 : -1), this.mat, i < 2 ? this.s0 : this.s1); this.c.push(col[0], col[1], col[2]); });
      this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    t(a, b, c, lay, col, ua, ub, uc) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = M.hypot(nx, ny, nz) || 1; const k = this.p.length / 3; col = H.rgb(col); [[a, ua], [b, ub], [c, uc]].forEach(([v, u]) => { this.p.push(v[0], v[1], v[2]); this.n.push(nx / l, ny / l, nz / l); this.u.push(u[0], u[1]); this.l.push(lay, 0, this.mat, 1); this.c.push(col[0], col[1], col[2]); }); this.i.push(k, k + 1, k + 2); }
    box(x, y, z, w, h, d, a, lay, col, s = .5) { const c = M.cos(a), n = M.sin(a), P = (i, j, k) => [x + i * w / 2 * c - j * d / 2 * n, y + k * h, z + i * w / 2 * n + j * d / 2 * c]; const f = (p, q, l) => this.q(P(...p, 0), P(...q, 0), P(...q, 1), P(...p, 1), lay, col, [0, 0, l * s, h * s]); f([-1, 1], [1, 1], w); f([1, -1], [-1, -1], w); f([1, 1], [1, -1], d); f([-1, -1], [-1, 1], d); this.q(P(-1, 1, 1), P(1, 1, 1), P(1, -1, 1), P(-1, -1, 1), lay, col, [0, 0, w * s, d * s]); }
    geo() { if (!this.i.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Int8BufferAttribute(this.n.map(v => v * 127), 3, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aL', new THREE.Float32BufferAttribute(this.l, 4)); g.setAttribute('color', new THREE.Uint8BufferAttribute(this.c.map(v => M.min(255, v * 255)), 3, true)); g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); return g; }
  }
  B.Buf = Buf;
  B.SC = [1.7, 2.2, 1.9, 1.5, 1.05, 1.5, 1.1, 2, 2, 2.4, 1.2, 1.35, 1.35, 1.3, 1.1, 2]; // metres per texture tile, same order as the wall layers
  B.material = () => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.FrontSide }); B.arr = H.X.facades(); B.walls = H.A.array('walls', H.quality > 0 ? 512 : 256);
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, H.skyU, H.boxU, { uA: { value: B.arr }, uM: { value: B.walls }, uSc: { value: B.SC }, uNight: H.U.night, uWet: H.U.wet });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aL;varying vec3 vT;varying vec3 vS;varying vec3 vW,vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=vec3(uv,aL.x);vS=aL.yzw;vW=position;vNw=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', 'roomCut(vW);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray uA,uM;uniform float uNight,uWet,uSc[16];varying vec3 vT,vS,vW,vNw;float gGl,gSp;' + H.BOXFN + H.SKYFN).replace('#include <map_fragment>', `
        float lay=floor(vT.z+.5);int wm=int(lay>99.5?lay-100.:vS.y+.5);vec3 Ng=normalize(vNw);vec3 V=normalize(vW-cameraPosition);if(dot(Ng,V)>0.)Ng=-Ng;bool up=abs(Ng.y)>.12;
        vec2 tg=normalize(vec2(-Ng.z,Ng.x)+1e-5);vec2 wc=up&&lay>99.5?vT.xy*2.:vec2(dot(vW.xz,tg),vW.y);
        vec3 wt=texture(uM,vec3(wc/uSc[wm],float(wm))).rgb;gGl=0.;gSp=0.;float shade=vS.z;
        if(lay>99.5){diffuseColor.rgb=wt*vColor;if(wm==15)gSp=.25;if(wm==6||wm==7)gSp=.5;}
        else{
          vec4 t0=texture(uA,vec3(vT.xy,lay));float a=t0.a;vec2 gx=dFdx(vT.xy),gy=dFdy(vT.xy);vec3 px=dFdx(vW),py=dFdy(vW);
          float ww=length(px)/max(length(gx),1e-5);
          // windows sit about 13 cm behind the wall: shift the lookup along the view ray, what is still wall becomes the reveal
          vec4 tx=t0;float rev=0.;
          if(a<.5&&length(vW-cameraPosition)<60.){vec3 b1=vec3(tg.x,0.,tg.y);float vz=max(.18,-dot(V,Ng));vec2 k=vec2(dot(V,b1),V.y)/vz*.13;
            // metres to uv: solve with the screen derivatives of the along-wall coordinate
            float du=dot(px,b1)*gx.x+dot(py,b1)*gy.x,dd=dot(px,b1)*dot(px,b1)+dot(py,b1)*dot(py,b1);float ux=dd>1e-12?du/dd:0.;float dv=px.y*gx.y+py.y*gy.y,de=px.y*px.y+py.y*py.y;float uy=de>1e-12?dv/de:0.;
            vec2 q=vT.xy+vec2(k.x*ux,k.y*uy);tx=textureGrad(uA,vec3(q,lay),gx,gy);if(tx.a>.5){rev=1.;}}
          float wall=smoothstep(.72,.96,tx.a);gGl=(1.-smoothstep(.05,.28,tx.a))*(1.-rev);
          diffuseColor.rgb=mix(tx.rgb,tx.rgb*vColor*wt,wall);if(rev>.5)diffuseColor.rgb=vColor*wt*(V.y>0.&&false?.5:.62);
          gSp=gGl;
        }
        diffuseColor.rgb*=shade;if(!up)diffuseColor.rgb*=1.-uWet*.12;else diffuseColor.rgb*=1.-uWet*.35;`).replace('#include <color_fragment>', '')
        .replace('#include <emissivemap_fragment>', 'float on=step(0.0001,vS.x)*step(1.-uNight*.62,fract(vS.x*7.31));vec3 lit=mix(vec3(1.,.66,.3),vec3(.95,.86,.7),fract(vS.x*3.7));totalEmissiveRadiance+=gGl*on*lit*(.12+diffuseColor.rgb*2.6)*1.5*uNight;')
        .replace('#include <opaque_fragment>', `if(gSp>.01){vec3 Rf=reflect(V,normalize(Ng+(gGl>.1?vec3(sin(vW.x*1.3+vW.y*2.1),sin(vW.y*1.7),cos(vW.z*1.5+vW.y))*.012:vec3(0.))));float f0=gGl>.1?.13:.03;float fr=f0+(1.-f0)*pow(1.-max(0.,-dot(V,Ng)),5.);outgoingLight+=skyR(Rf)*fr*gSp*(gGl>.1?(1.-.75*on):.5);}
        if(uWet>.02&&up&&Ng.y>0.)outgoingLight+=skyR(reflect(V,Ng))*uWet*.12;
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'bld'; return m;
  };
  B.style = b => {
    if (b.sty) return b.sty; const r = H.rng(b.seed), s = b.sty = {}; s.col = H.pick(b.old ? PO : PL, r()); { const [R, G, Bb] = H.A.colour(b.x, b.z), red = R / (G + Bb) * 2; s.roof = r() < H.clamp((red - 1.04) * 7, b.old ? .75 : .12, .97) ? H.pick(RT, r()) : H.pick(RM, r()); } s.tile = r() < (b.old ? .55 : .2) ? 'biber' : 'tile'; s.mat = b.old ? (r() < .1 ? 2 : r() < .06 ? 3 : 1) : r() < .06 ? 4 : 0; if (s.mat > 1) s.raw = 1; s.fold = r() * 4 | 0; s.fach = b.old && r() < .13; s.pitch = b.old ? .92 : .62 + r() * .22; s.pv = !b.old && r() < .26; s.dorm = r() < .22; s.door = r() * 5 | 0; s.trim = r() < .55 ? '#d9d5cb' : '#5d4433'; if (s.raw) s.col = '#ffffff';
    const p = b.poi && H.P[b.poi]; if (p) { s.pv = s.dorm = false; if (p.kind === 'church') s.col = p.style === 'baroque' ? '#e3cfa4' : '#fff'; if (p.kind === 'church') { s.mat = p.style === 'baroque' ? 0 : 3; s.tile = 'biber'; } if (b.poi === 'bahnhof') { s.col = '#c99463'; s.roof = '#8a4536'; } if (b.poi === 'fischer') s.col = '#fff'; }
    return s;
  };
  B.y0 = b => b.poi ? b.fl : H.lerp(b.lo, b.hi, .7);
  const wallMode = b => { const p = b.poi && H.P[b.poi]; if (p) { if (p.kind === 'church') return 'church'; if (['super', 'cardealer', 'hemp', 'gym', 'depot', 'fire'].includes(p.kind)) return 'indu'; if (p.kind === 'hut') return 'wood'; return 'shop'; } return ['house', 'roof', 'garage', 'wood', 'indu', 'church', 'glass', 'barn'][b.kind]; };

  B.emit = (b, near, o, inside = false) => {
    if (b.kind === 1) { const big = b.bb[2] - b.bb[0] > 7 && b.bb[3] - b.bb[1] > 7 && [W.poi.tanke, W.poi.rasttanke].some(q => q && M.hypot(q.x - b.x, q.z - b.z) < 60); return big ? B.land.canopy(b, near, o) : canopy(b, near, o); }
    if (b.poi && B.land[b.poi]) { o.mat = 0; o.s0 = o.s1 = 1; return B.land[b.poi](b, near, o, inside); }
    const s = B.style(b), r = H.rng(b.seed + 9), n = b.p.length / 2, y0 = B.y0(b), top = y0 + b.eave, bot = b.lo - .4, mode = wallMode(b), p = b.p, sd = () => .05 + r() * .95;
    o.mat = mode === 'church' ? s.mat : mode === 'indu' ? 7 : mode === 'house' || mode === 'shop' ? s.mat || 0 : b.old ? 1 : 0; const plM = b.old ? L('sand') : L('blank'), pl = mode === 'church' ? '#e8d6c2' : b.old ? '#e6d2bd' : '#8f8c86', flo = mode === 'house' || mode === 'shop' ? M.max(1, M.round((b.eave - .45) / 2.85)) : 1;
    for (let k = 0; k < n; k++) {
      const a = k * 2, c = (k + 1) % n * 2, x1 = p[a], z1 = p[a + 1], x2 = p[c], z2 = p[c + 1], len = M.hypot(x2 - x1, z2 - z1); if (len < .15) continue; const ux = (x2 - x1) / len, uz = (z2 - z1) / len, front = k === b.door;
      // orient so that the quad winds counter clockwise from outside: walk the wall right to left
      const ox = uz, oz = -ux, out = !W.inPoly(p, (x1 + x2) / 2 + ox * .05, (z1 + z2) / 2 + oz * .05), nx = out ? ox : -ox, nz = out ? oz : -oz;
      const P = (t, y, d = 0) => [x1 + ux * t + nx * d, y, z1 + uz * t + nz * d], Q = (t0, t1, a0, a1, lay, col, uv, seed, lit, d = 0) => out ? o.q(P(t1, a0, d), P(t0, a0, d), P(t0, a1, d), P(t1, a1, d), lay, col, uv, seed, lit) : o.q(P(t0, a0, d), P(t1, a0, d), P(t1, a1, d), P(t0, a1, d), lay, col, uv, seed, lit);
      const base = mode === 'house' || mode === 'shop' ? .45 : 0, hole = front && b.poi && near ? b.dw : 0, dt = b.dt * len;
      if (!near) { const bays = M.max(1, M.round(len / 2.9)), lay = mode === 'house' || mode === 'shop' ? (b.old ? L('old' + s.fold) : L('win')) : mode === 'indu' ? L('metal') : mode === 'church' ? L(s.col === '#fff' ? 'sandwin' : 'win') : mode === 'garage' ? L('blank') : L('barn'); if (base) Q(0, len, bot, y0 + base, plM, pl); Q(0, len, base ? y0 + base : bot, top, lay, mode === 'indu' ? '#cfd2d0' : s.col, [0, 0, bays, flo], .3 + (k * .17) % .6, 1); continue; }
      if (mode === 'house' || mode === 'shop') {
        const H1 = 2.85, fh = (top - y0 - base) / flo, bays = M.max(1, M.round(len / 2.9)), bw = len / bays, gable = len < 9 && k % 2 === (b.seed & 1), db = front ? M.min(bays - 1, M.floor(b.dt * bays)) : -1;
        if (!hole) { o.s0 = .72; Q(0, len, bot, y0 + base, plM, pl, [0, 0, len / 2, .4]); o.s0 = 1; } else { Q(0, dt - hole / 2, bot, y0 + base, plM, pl, [0, 0, 1, .3]); Q(dt + hole / 2, len, bot, y0 + base, plM, pl, [0, 0, 1, .3]); Q(dt - hole / 2, dt + hole / 2, bot, y0 - .02, L('blank'), pl); }
        for (let f = 0; f < flo; f++) for (let i = 0; i < bays; i++) {
          let t0 = i * bw, t1 = t0 + bw, a0 = y0 + base + f * fh, a1 = a0 + fh, v = r(), lay, d = 0; o.s0 = f ? 1 : .86; o.s1 = f === flo - 1 ? .74 : 1;
          if (s.fach && f > 0) lay = v < .6 ? L('fachA') : L('fachB');
          else if (mode === 'shop' && f === 0 && front) lay = L('shop');
          else if (b.old) lay = gable && v < .55 ? L('blank') : front || v < .5 ? L('old' + s.fold) : L('oldN');
          else lay = gable && v < .5 ? L('blank') : v < .1 ? L('winC') : v < .24 ? L('winB') : v < .36 ? L('winW') : v < .43 ? L('winS') : v < .52 && f === 0 && !front ? L('terr') : v < .6 ? L('blank') : L('win');
          if (hole && f === 0 && t1 > dt - hole / 2 && t0 < dt + hole / 2) { o.s0 = o.s1 = 1;
            const h0 = dt - hole / 2, h1 = dt + hole / 2, hy = y0 + 2.25; if (t0 < h0) Q(t0, h0, a0, a1, L('blank'), s.col, [0, 0, (h0 - t0) / bw, 1]); if (t1 > h1) Q(h1, t1, a0, a1, L('blank'), s.col, [0, 0, (t1 - h1) / bw, 1]); Q(M.max(t0, h0), M.min(t1, h1), hy, a1, L('blank'), s.col, [0, .8, .3, 1]); continue;
          }
          if (i === db && f === 0 && !b.poi) lay = L('blank');
          Q(t0, t1, a0, a1, lay, s.col, [0, 0, 1, 1], sd(), 1, d);
        } o.s0 = o.s1 = 1;
        if (front && !b.poi) { const w = M.min(1.5, len * .8), yy = y0 + .3, gx = dt; Q(gx - w * .62, gx + w * .62, yy, yy + 2.45, L('door' + s.door), s.col, [.16, 0, .84, .92], sd(), 1, .03); const gy = W.h(b.dx + nx, b.dz + nz), hh = yy - gy; const st = H.clamp(M.ceil(hh / .18), 1, 7); for (let i = 0; i < st; i++) { const y = yy - i * .18, dd = .5 + i * .3; o.q(P(gx - .75, y, dd), P(gx + .75, y, dd), P(gx + .75, y, 0), P(gx - .75, y, 0), L('blank'), '#a9a49b'); o.q(...(out ? [P(gx + .75, y - .3, dd), P(gx - .75, y - .3, dd), P(gx - .75, y, dd), P(gx + .75, y, dd)] : [P(gx - .75, y - .3, dd), P(gx + .75, y - .3, dd), P(gx + .75, y, dd), P(gx - .75, y, dd)]), L('blank'), '#8f8a82'); }
          if (r() < .5) { const y = yy + 2.55; o.q(P(gx - 1, y, 1), P(gx + 1, y, 1), P(gx + 1, y + .22, 0), P(gx - 1, y + .22, 0), L('slate'), '#8b8f94'); } b.plate = [P(gx + (out ? -1 : 1) * w * .8, yy + 1.7, .04), nx, nz, out ? -1 : 1, ux, uz]; }
      } else if (mode === 'garage') { Q(0, len, bot, front ? y0 : top, L('blank'), s.col); if (front) { const g = M.max(1, M.floor(len / 2.8)); for (let i = 0; i < g; i++) Q(i * len / g, (i + 1) * len / g, y0, top, L('garage'), s.col); } }
      else if (mode === 'wood') { const h1 = hole ? y0 + 2.2 : 0; if (hole) { Q(0, dt - hole / 2, bot, top, L('barn'), s.col === '#fff' ? '#fff' : '#d8c8b0', [0, 0, 1, 1]); Q(dt + hole / 2, len, bot, top, L('barn'), '#fff', [0, 0, 1, 1]); Q(dt - hole / 2, dt + hole / 2, h1, top, L('barn'), '#fff'); } else Q(0, len, bot, top, L('barn'), b.seed & 1 ? '#fff' : '#cbbfae', [0, 0, len / 3, (top - bot) / 3]); if (len > 4 && b.poi && !front) Q(len / 2 - 1.3, len / 2 + 1.3, y0 + .1, y0 + 2.5, L('winS'), '#a98a66', [0, 0, 1, 1], sd(), 1, .03); }
      else if (mode === 'barn') { const g = M.max(1, M.round(len / 3.6)); for (let i = 0; i < g; i++) Q(i * len / g, (i + 1) * len / g, bot, top, front && i === (g >> 1) ? L('barndoor') : b.old && b.seed % 3 ? L('sand') : b.seed % 3 === 1 ? L('blank') : L('barn'), front && i === (g >> 1) ? '#fff' : b.old ? '#f0e2d2' : s.col); }
      else if (mode === 'indu') {
        const g = M.max(1, M.round(len / 4)), col = b.poi === 'markt' ? '#e9e3d4' : b.poi ? '#dfe0dc' : H.pick(['#c9ced0', '#d8d4c4', '#b9c4c9', '#d2c8b8'], (b.seed % 97) / 97), h1 = y0 + 2.7, sh = front && b.poi && !['hemp', 'depot', 'gym'].includes(H.P[b.poi].kind);
        for (let i = 0; i < g; i++) { let t0 = i * len / g, t1 = t0 + len / g; const mid = i === (g >> 1), hol = hole && t1 > dt - hole / 2 && t0 < dt + hole / 2; if (hol) { const h0 = dt - hole / 2, h2 = dt + hole / 2; if (t0 < h0) Q(t0, h0, bot, h1, L('blank'), col, [0, 0, .5, 1]); if (t1 > h2) Q(h2, t1, bot, h1, L('blank'), col, [0, 0, .5, 1]); Q(M.max(t0, h0), M.min(t1, h2), y0 + 2.45, h1, L('blank'), col, [0, 0, 1, .1]); } else Q(t0, t1, bot, h1, sh ? L('shop') : mid && k % 2 && !b.poi ? L('gate') : L('metal'), col, [0, 0, 1, 1], sd(), 1); Q(t0, t1, h1, top, !sh && r() < .6 && top - h1 > 1.4 ? L('metalwin') : L('metal'), col, [0, 0, 1, 1], sd(), 1); }
      } else if (mode === 'glass') Q(0, len, bot, top, L('metalwin'), '#dfe8e4', [0, 0, len / 3, 1]);
      else { const g = M.max(1, M.round(len / 4.4)), bar = s.col !== '#fff'; for (let i = 0; i < g; i++) { let t0 = i * len / g, t1 = t0 + len / g; if (hole && t1 > dt - hole / 2 && t0 < dt + hole / 2) { const h0 = dt - hole / 2, h2 = dt + hole / 2, hy = y0 + 3; if (t0 < h0) Q(t0, h0, bot, hy, L('sand'), '#f3e4d0'); if (t1 > h2) Q(h2, t1, bot, hy, L('sand'), '#f3e4d0'); Q(t0, t1, hy, top, L(bar ? 'blank' : 'sand'), s.col); } else { const w = len / g > 2.6; Q(t0, t1, bot, y0 + 1, L('sand'), '#f3e4d0', [0, 0, 1, .3]); Q(t0, t1, y0 + 1, top, L(bar ? (w ? 'sandwin' : 'blank') : w ? 'sandwin' : 'sand'), bar ? '#f7ead0' : '#fff', [0, 0, 1, 1], sd(), 1); } } }
    }
    if (inside) return; roof(b, s, near, o, y0, top, mode); if (mode === 'church') tower(b, s, near, o, y0, top);
  };
  const cap = (b, o, y, lay, col, down) => { const v = []; for (let i = 0; i < b.p.length; i += 2) v.push(new THREE.Vector2(b.p[i], b.p[i + 1])); for (const t of THREE.ShapeUtils.triangulateShape(v, [])) { let [A, C, D] = t; const cr = (v[C].x - v[A].x) * (v[D].y - v[A].y) - (v[C].y - v[A].y) * (v[D].x - v[A].x); if ((cr > 0) !== !!down) [C, D] = [D, C]; const q = i => [v[i].x, y, v[i].y], u = i => [v[i].x / 2, v[i].y / 2]; o.t(q(A), q(C), q(D), lay, col, u(A), u(C), u(D)); } };
  const canopy = (b, near, o) => { const y = b.hi + b.eave, big = b.bb[2] - b.bb[0] > 9 || b.bb[3] - b.bb[1] > 9, col = big ? '#e8e8e4' : '#b9a78f'; cap(b, o, y + .35, L('flat'), '#d8d6cf'); if (near) cap(b, o, y, L('white'), '#cfccc4', 1); const n = b.p.length / 2; for (let k = 0; k < n; k++) { const a = k * 2, c = (k + 1) % n * 2, A = [b.p[a], y, b.p[a + 1]], C = [b.p[c], y, b.p[c + 1]], U = p => [p[0], y + .35, p[2]]; const out = W.inPoly(b.p, (A[0] + C[0]) / 2 + (C[2] - A[2]) * .01, (A[2] + C[2]) / 2 - (C[0] - A[0]) * .01); out ? o.q(A, C, U(C), U(A), L('white'), col) : o.q(C, A, U(A), U(C), L('white'), col); if (near && n < 12) { const x = H.lerp(A[0], b.x, .09), z = H.lerp(A[2], b.z, .09); o.box(x, W.h(x, z) - .2, z, big ? .32 : .14, y - W.h(x, z) + .2, big ? .32 : .14, 0, L('white'), big ? '#d9d9d6' : '#8a6d4e'); } } };
  B.roofOf = (b, near, o, y0, top) => roof(b, B.style(b), near, o, y0, top, 'land');
  B.capDown = (b, o, y) => cap(b, o, y, L('white'), '#d8d8d2', 1);
  const roof = (b, s, near, o, y0, top, mode) => {
    const slab = mode === 'church' && s.col === '#fff' ? L('slate') : L(s.tile), col = mode === 'church' ? (s.col === '#fff' ? '#6b7078' : '#8a4d3c') : mode === 'garage' || mode === 'wood' ? H.pick(RT, (b.seed % 31) / 31) : s.roof;
    if (b.roof === 1 || !b.r.length) { cap(b, o, top - .02, L('flat'), mode === 'indu' ? '#cbc9c2' : '#bdbab2'); if (near) { const n = b.p.length / 2; for (let k = 0; k < n; k++) { const a = k * 2, c = (k + 1) % n * 2, x1 = b.p[a], z1 = b.p[a + 1], x2 = b.p[c], z2 = b.p[c + 1], l = M.hypot(x2 - x1, z2 - z1); if (l > .5) o.box((x1 + x2) / 2, top - .1, (z1 + z2) / 2, l + .24, .42, .26, M.atan2(z2 - z1, x2 - x1), L('white'), mode === 'indu' ? (b.poi && H.P[b.poi].c ? H.P[b.poi].c[0] : '#8d9498') : '#a9a49a'); } if (mode === 'indu') for (let i = 0; i < 3; i++) { const x = b.x + (H.hash(b.i, i) - .5) * 14, z = b.z + (H.hash(i, b.i) - .5) * 14; if (W.inPoly(b.p, x, z)) o.box(x, top, z, 1.6, 1.1, 1.2, .3, L('metal'), '#c5cacc'); } } return; }
    b.r.forEach((q, ri) => {
      const c = M.cos(q.a), n = M.sin(q.a), P = (u, v, y) => [q.x + u * c - v * n, y, q.z + u * n + v * c], hw = q.w / 2, hd = q.d / 2, ov = mode === 'wood' || mode === 'garage' ? .18 : .42, og = ov * .7, pit = mode === 'church' ? 1.25 : mode === 'indu' ? .25 : mode === 'garage' ? .45 : s.pitch;
      if (b.roof === 3) { const h = q.d * .22, e = .2; o.q(P(-hw - e, hd + e, top - .02), P(hw + e, hd + e, top - .02), P(hw + e, -hd - e, top + h), P(-hw - e, -hd - e, top + h), slab, col, [0, 0, (q.w + .4) / 2, q.d / 2]); o.q(P(hw, -hd, top), P(-hw, -hd, top), P(-hw, -hd, top + h), P(hw, -hd, top + h), L('barn'), '#d8c8b0'); o.t(P(hw, hd, top), P(hw, -hd, top), P(hw, -hd, top + h), L('barn'), '#d8c8b0', [0, 0], [1, 0], [1, .3]); o.t(P(-hw, -hd, top), P(-hw, hd, top), P(-hw, -hd, top + h), L('barn'), '#d8c8b0', [0, 0], [1, 0], [0, .3]); return; }
      const rise = M.min(hd * pit, mode === 'church' ? 11 : 6), hip = b.roof === 2 ? M.min(hw * .8, hd * .95) : 0, sl = M.hypot(hd + ov, rise * (hd + ov) / hd), ye = top - rise * ov / hd, yr = top + rise, U = (q.w + 2 * og) / 2, V = sl / 2, he = hip ? ov : og, rl = hip ? hw - hip : hw + og;
      o.q(P(-hw - he, hd + ov, ye), P(hw + he, hd + ov, ye), P(rl, 0, yr), P(-rl, 0, yr), slab, col, [0, 0, U, V]); o.q(P(hw + he, -hd - ov, ye), P(-hw - he, -hd - ov, ye), P(-rl, 0, yr), P(rl, 0, yr), slab, col, [0, 0, U, V]);
      if (hip) { o.t(P(hw + he, hd + ov, ye), P(hw + he, -hd - ov, ye), P(rl, 0, yr), slab, col, [0, 0], [q.d / 2, 0], [q.d / 4, V]); o.t(P(-hw - he, -hd - ov, ye), P(-hw - he, hd + ov, ye), P(-rl, 0, yr), slab, col, [0, 0], [q.d / 2, 0], [q.d / 4, V]); }
      else { const gl = mode === 'indu' ? L('metal') : mode === 'church' ? L(s.col === '#fff' ? 'sand' : 'blank') : mode === 'wood' ? L('barn') : mode === 'barn' ? L(b.old ? 'sand' : 'barn') : L('blank'), gc = mode === 'indu' ? '#cfd2d0' : mode === 'wood' || mode === 'barn' ? '#e6d8c4' : s.col; o.t(P(hw, hd, top - .01), P(hw, -hd, top - .01), P(hw, 0, yr), gl, gc, [0, 0], [q.d / 3, 0], [q.d / 6, rise / 3]); o.t(P(-hw, -hd, top - .01), P(-hw, hd, top - .01), P(-hw, 0, yr), gl, gc, [0, 0], [q.d / 3, 0], [q.d / 6, rise / 3]); }
      if (!near) return;
      const T = .16, tc = mode === 'church' ? '#c9a57f' : s.trim, W1 = L('white'); // fascia, verge boards, gutters
      for (const g of [1, -1]) { o.q(...(g > 0 ? [P(-hw - he, hd + ov, ye - T), P(hw + he, hd + ov, ye - T), P(hw + he, hd + ov, ye), P(-hw - he, hd + ov, ye)] : [P(hw + he, -hd - ov, ye - T), P(-hw - he, -hd - ov, ye - T), P(-hw - he, -hd - ov, ye), P(hw + he, -hd - ov, ye)]), W1, '#8f9497'); o.q(...(g > 0 ? [P(-hw - he, hd + ov, ye - T), P(-hw - he, hd - .02, ye - T), P(hw + he, hd - .02, ye - T), P(hw + he, hd + ov, ye - T)] : [P(hw + he, -hd - ov, ye - T), P(hw + he, -hd + .02, ye - T), P(-hw - he, -hd + .02, ye - T), P(-hw - he, -hd - ov, ye - T)]), W1, tc); if (!hip) for (const v of [1, -1]) { const e = g * (hw + og), A = P(e, v * (hd + ov), ye - T), Bb = P(e, 0, yr - T), C = P(e, 0, yr), D = P(e, v * (hd + ov), ye); g * v > 0 ? o.q(A, Bb, C, D, W1, tc) : o.q(Bb, A, D, C, W1, tc); } }
      if (mode === 'house' || mode === 'shop') {
        if (ri === 0) { const u = (H.hash(b.i, 1) - .5) * q.w * .6, v = (b.seed & 2 ? 1 : -1) * hd * .22, h = yr - rise * .22; o.box(...[P(u, v, 0)].flatMap(k => [k[0], h - .4, k[2]]), .62, 1.55, .5, q.a, L('brick'), '#fff'); o.box(...[P(u, v, 0)].flatMap(k => [k[0], h + 1.15, k[2]]), .74, .1, .62, q.a, W1, '#6d6964'); }
        const south = M.cos(q.a) >= 0 ? 1 : -1; if (s.pv && q.w > 5 && hd > 2.4) { const nx = M.floor((q.w - 1.6) / 1.7), v0 = hd * .88, v1 = hd * .2, y = v => top + rise * (1 - v / hd) + .1, w = nx * .85; if (nx > 1) { const g = south; g > 0 ? o.q(P(-w, v0, y(v0)), P(w, v0, y(v0)), P(w, v1, y(v1)), P(-w, v1, y(v1)), L('pv'), '#fff', [0, 0, nx / 2, 1]) : o.q(P(w, -v0, y(v0)), P(-w, -v0, y(v0)), P(-w, -v1, y(v1)), P(w, -v1, y(v1)), L('pv'), '#fff', [0, 0, nx / 2, 1]); } }
        else if (s.dorm && !hip && q.w > 6 && rise > 2) for (const g of [1, -1]) { const k = q.w > 10 ? [-q.w * .24, q.w * .24] : [0]; for (const u of k) { const v = hd * .62 * g, yb = top + rise * .38, dw = .85, yt = yb + 1.35, vb = g * hd * .1; const A = P(u - dw * g, v, yb - .3), C = P(u + dw * g, v, yb - .3), D = P(u + dw * g, v, yt), E = P(u - dw * g, v, yt); o.q(A, C, D, E, L('winS'), s.col, [.18, .18, .82, .9], H.hash(b.i, u), 1); const F = P(u + dw * g, vb, yt), G = P(u - dw * g, vb, yt), F0 = P(u + dw * g, vb, yb - .3), G0 = P(u - dw * g, vb, yb - .3); o.q(C, F0, F, D, L('slate'), '#aab'); o.q(G0, A, E, G, L('slate'), '#aab'); const ex = .15, Y = .28; o.q(P(u - (dw + ex) * g, v + g * .2, yt - .02), P(u + (dw + ex) * g, v + g * .2, yt - .02), P(u + (dw + ex) * g, vb, yt + Y), P(u - (dw + ex) * g, vb, yt + Y), slab, col); } }
        for (const g of [1, -1]) o.box(...[P(hw - .12, g * (hd + .07), 0)].flatMap(k => [k[0], b.lo - .2, k[2]]), .09, ye - b.lo, .09, q.a, W1, '#8f9497');
      }
    });
  };
  const tower = (b, s, near, o, y0, top) => {
    const st = b.poi ? H.P[b.poi].style : 'small', q = b.r[0]; if (!q) return; const c = M.cos(q.a), n = M.sin(q.a); let e = 1; if (st === 'baroque') e = ((b.dx - q.x) * c + (b.dz - q.z) * n) > 0 ? 1 : -1; else if (st === 'gothic') e = c > 0 ? -1 : 1; else e = c > 0 ? 1 : -1;
    const w = st === 'small' ? 2.6 : M.min(6.4, q.d * .6), hgt = { baroque: 24, gothic: 25, early: 19, small: 11 }[st], x = q.x + c * e * (q.w / 2 - w / 2 + (st === 'small' ? -1 : .3)), z = q.z + n * e * (q.w / 2 - w / 2 + (st === 'small' ? -1 : .3)); b.tower = { x, z, y: y0 + hgt }; const lay = st === 'baroque' || st === 'small' ? L('blank') : L('sand'), col = st === 'baroque' ? '#f0dfb8' : st === 'small' ? '#efe8da' : '#fff';
    const y1 = st === 'small' ? top : y0 - .5, H0 = y0 + hgt - y1; const N = near ? 4 : 1; const P = (i, j, y, k = 1) => [x + i * w / 2 * k * c - j * w / 2 * k * n, y, z + i * w / 2 * k * n + j * w / 2 * k * c], C4 = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    for (let f = 0; f < 4; f++) { const A = C4[f], D = C4[(f + 1) % 4]; for (let k = 0; k < N; k++) { const a0 = y1 + H0 * k / N, a1 = y1 + H0 * (k + 1) / N; o.q(P(...A, a0), P(...D, a0), P(...D, a1), P(...A, a1), k === N - 1 && near ? L('sandwin') : lay, col, [0, 0, 1, (a1 - a0) / 5], .4, 1); } if (near && st !== 'small') { const a = P(...A, y0 + hgt - .2, 1.07), d = P(...D, y0 + hgt - .2, 1.07); o.q(a, d, P(...D, y0 + hgt + .25, 1.1), P(...A, y0 + hgt + .25, 1.1), L('sand'), '#ead3b4'); if (st !== 'early') { const m = P((A[0] + D[0]) / 2 * 1.015, (A[1] + D[1]) / 2 * 1.015, y0 + hgt - 6.5), tx = (d[0] - a[0]) / w / 1.07, tz = (d[2] - a[2]) / w / 1.07; const k = .95; o.q([m[0] - tx * k, m[1], m[2] - tz * k], [m[0] + tx * k, m[1], m[2] + tz * k], [m[0] + tx * k, m[1] + 2 * k, m[2] + tz * k], [m[0] - tx * k, m[1] + 2 * k, m[2] - tz * k], L('white'), '#1c2a3a'); (b.clocks = b.clocks || []).push([m[0], m[1] + k, m[2], tx, tz]); } } }
    const prof = { baroque: [[1.1, 0], [1.02, .8], [.78, 2.1], [.5, 3], [.42, 3.5], [.42, 5], [.6, 5.4], [.46, 6.8], [.16, 8], [.03, 10.5]], gothic: [[1.06, 0], [.86, 1.6], [.02, 17]], early: [[1.12, 0], [.62, 3.2], [.03, 8.5]], small: [[1.2, 0], [.03, 5]] }[st], yb = y0 + hgt + .2, sides = st === 'early' ? 4 : 8;
    for (let k = 0; k < prof.length - 1; k++) for (let i = 0; i < sides; i++) { const R = (r, a) => { const u = a / sides * M.PI * 2 + (sides === 4 ? M.PI / 4 : M.PI / 8), f = sides === 4 ? 1.414 : 1.082; return [x + M.cos(u + q.a) * r * w / 2 * f, z + M.sin(u + q.a) * r * w / 2 * f]; }, a = R(prof[k][0], i), d = R(prof[k][0], i + 1), a2 = R(prof[k + 1][0], i), d2 = R(prof[k + 1][0], i + 1); o.q([d[0], yb + prof[k][1], d[1]], [a[0], yb + prof[k][1], a[1]], [a2[0], yb + prof[k + 1][1], a2[1]], [d2[0], yb + prof[k + 1][1], d2[1]], L('slate'), st === 'baroque' ? '#6b7178' : '#7a8087', [0, 0, 1, 1.4]); }
    const yt = yb + prof[prof.length - 1][1]; o.box(x, yt - .2, z, .1, 1.7, .1, 0, L('white'), '#d8b04a'); o.box(x, yt + .8, z, .8, .1, .1, q.a, L('white'), '#d8b04a');
  };
}
