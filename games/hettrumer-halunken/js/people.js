'use strict';
/* One instanced, shader-posed body for everybody: hero, pedestrians, bar staff, police. */
{
  const M = Math, N = H.People = {}; let geo, mesh, max = 64;
  const PART = `
  mat3 RX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}mat3 RZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}mat3 RY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
  vec3 up3(float f){return vec3(mod(floor(f/65536.),256.),mod(floor(f/256.),256.),mod(f,256.))/255.;}
  void part(float k,inout vec3 p,inout vec3 n){bool L=k<1.5?p.x>0.:mod(k,2.)<.5;float sd=L?1.:-1.;
   if(k<1.5||(k>1.5&&k<5.5)){float b=iD.w;if(k<.5){float q=smoothstep(1.4,1.,p.y)*smoothstep(.78,1.,p.y);p.z+=max(p.z,0.)*b*1.7*q;p.x*=1.+b*.35*q;}}
   if(k>3.5&&k<5.5){mat3 r=RX(-(L?iB.z:iB.w));vec3 o=vec3(sd*.245,1.165,0.);p=o+r*(p-o);n=r*n;}
   if(k>1.5&&k<5.5){mat3 r=RX(-(L?iB.x:iB.y))*RZ(sd*iC.z);vec3 o=vec3(sd*.205,1.425,0.);p=o+r*(p-o);n=r*n;}
   if(k>.5&&k<1.5){mat3 r=RX(iD.x)*RZ(iC.y*.4);vec3 o=vec3(0.,1.49,0.);p=o+r*(p-o);n=r*n;}
   if(k<5.5){mat3 r=RX(iC.x)*RZ(iC.y);vec3 o=vec3(0.,.94,0.);p=o+r*(p-o);n=r*n;}
   if(k>7.5){mat3 r=RX(L?iA.z:iA.w);vec3 o=vec3(p.x,.5,0.);p=o+r*(p-o);n=r*n;}
   if(k>5.5){mat3 r=RX(-(L?iA.x:iA.y));vec3 o=vec3(p.x,.92,0.);p=o+r*(p-o);n=r*n;}
   p.y-=iC.w;{mat3 r=RX(iD.y);p.y-=.1*step(.01,abs(iD.y));p=r*p;n=r*n;p.y+=.12*sin(min(abs(iD.y),1.57));}
   p*=iD.z;mat3 r=RY(iPos.w);p=r*p+iPos.xyz;n=r*n;}`;
  const PRIM = `void body(inout vec3 p,inout vec3 n){if(aP.z>.5&&abs(aP.z-iV.x)>.1&&abs(aP.z-iV.y)>.1&&abs(aP.z-iV.z)>.1||aP.z<.5&&iV.w>.5){p=vec3(0.,-50.,0.);return;}if(iV.w>.5&&aP.x>.5&&aP.x<1.5)p.y-=.028;part(aP.x,p,n);}`;
  const REAL = `void body(inout vec3 p,inout vec3 n){if(aP.w>2.5&&aP.w<3.5&&iV.x>.5&&p.y>1.6)p=mix(vec3(0.,1.6,-.01),p,.88);vec3 q=p,m=n;part(aP.x,p,n);if(aP.z<250.){part(aP.y,q,m);float w=aP.z/255.;p=mix(q,p,w);n=normalize(mix(m,n,w));}}`;
  const HEAD = 'attribute vec3 aP;attribute vec4 iPos,iA,iB,iC,iD,iK,iV;' + PART + PRIM, HEADR = 'attribute vec4 aP;attribute vec4 iPos,iA,iB,iC,iD,iK,iV;' + PART + REAL;

  const build = () => {
    const B = new H.Builder(), parts = [], tag = (part, slot, v, f) => { const a = B.p.length / 3; f(); for (let i = a; i < B.p.length / 3; i++) parts.push(part, slot, v); }, w = '#ffffff', n = 8;
    /** soft tube through rings [x,y,z,rx,rz] */
    const tube = (rs, col, sides = 10) => { const [r, g, b] = H.rgb(col), id = []; rs.forEach((q, i) => { const a = rs[M.max(0, i - 1)], c = rs[M.min(rs.length - 1, i + 1)], sl = ((a[3] + a[4]) - (c[3] + c[4])) / 2 / (M.abs(c[1] - a[1]) || 1) * M.sign(c[1] - a[1] || 1); for (let k = 0; k <= sides; k++) { const t = k / sides * M.PI * 2, x = M.cos(t), z = M.sin(t), l = M.hypot(x, z, sl); id.push(B.v(q[0] + x * q[3], q[1], q[2] + z * q[4], x / l, sl / l, z / l, r, g, b)); } }); const m = sides + 1; for (let j = 0; j < rs.length - 1; j++) for (let k = 0; k < sides; k++) { const a = id[j * m + k], b2 = a + 1, c = a + m, d = c + 1; rs[j + 1][1] > rs[j][1] ? B.i.push(a, c, b2, b2, c, d) : B.i.push(a, b2, c, b2, d, c); } };
    // torso
    tag(0, 2, 0, () => tube([[0, .8, 0, .02, .02], [0, .82, 0, .13, .1], [0, .9, 0, .168, .118], [0, .985, 0, .16, .112]], w));
    tag(0, 1, 0, () => tube([[0, .955, 0, .165, .118], [0, 1.05, .005, .16, .115], [0, 1.2, .012, .18, .125], [0, 1.33, .005, .195, .12], [0, 1.42, -.005, .175, .1], [0, 1.475, -.01, .085, .07], [0, 1.49, -.01, .06, .055]], w, 12)); tag(0, 6, 0, () => tube([[0, .955, 0, .17, .122], [0, .99, 0, .168, .12]], '#2a231d')); tag(0, 5, 0, () => B.box(0, .955, .12, .045, .035, .012, '#c9b06a'));
    // head
    tag(1, 0, 0, () => { tube([[0, 1.46, -.01, .05, .05], [0, 1.545, 0, .047, .05]], w); B.ball(0, 1.645, .005, .098, w, 12, 1.24, 1.06); B.ball(0, 1.57, .035, .06, w, 8, .75, .8); B.ball(0, 1.635, .112, .017, w, 6, 1.3, 1); for (const s of [-1, 1]) B.ball(s * .098, 1.64, 0, .02, w, 6, 1.5, 1); });
    tag(1, 5, 0, () => { for (const s of [-1, 1]) B.ball(s * .036, 1.664, .092, .0155, '#f6f4ee', 6); }); tag(1, 6, 0, () => { for (const s of [-1, 1]) B.ball(s * .036, 1.664, .104, .008, '#1d1a18', 5); B.box(0, 1.585, .098, .042, .007, .008, '#8c4a42'); }); tag(1, 3, 0, () => { for (const s of [-1, 1]) B.box(s * .037, 1.692, .1, .036, .008, .01, w); });
    // hair styles 1 short 2 long 3 bun 4 ring of hair 5 mohawk 6 curls
    const hair = (v, f) => tag(1, 3, v, f); hair(1, () => { B.ball(0, 1.675, -.012, .108, w, 12, 1.12, 1.04); }); hair(2, () => { B.ball(0, 1.675, -.014, .11, w, 12, 1.12, 1.04); tube([[0, 1.42, -.07, .1, .035], [0, 1.55, -.062, .112, .055], [0, 1.68, -.03, .108, .09]], w); }); hair(3, () => { B.ball(0, 1.675, -.012, .107, w, 12, 1.1, 1.03); B.ball(0, 1.78, -.06, .05, w, 8); }); hair(4, () => tube([[0, 1.6, -.02, .1, .1], [0, 1.68, -.015, .108, .108], [0, 1.7, -.015, .1, .1]], w)); hair(5, () => { for (let i = 0; i < 6; i++) B.box(0, 1.735 - M.abs(i - 2.2) * .012, .07 - i * .034, .026, .09, .034, w, 0, .6); }); hair(6, () => { for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 1.69 + (i % 4) * .032; B.ball(M.cos(a) * .078, y, -.02 + M.sin(a) * .075, .042, w, 6); } });
    // accessories
    const acc = (id, part, slot, f) => tag(part, slot, id, f);
    acc(11, 1, 7, () => { tube([[0, 1.71, 0, .112, .118], [0, 1.755, 0, .115, .12], [0, 1.775, -.005, .135, .135], [0, 1.8, -.01, .125, .125], [0, 1.805, -.01, .01, .01]], '#1f3556'); B.box(0, 1.72, .125, .15, .014, .07, '#11161f'); B.box(0, 1.745, .122, .035, .035, .01, '#d8c25a'); }); // police cap
    acc(12, 0, 7, () => { tube([[0, .7, .02, .19, .14], [0, .98, .01, .178, .13], [0, 1.24, .015, .186, .132]], '#f3f1ea', 10); }); // apron
    acc(13, 1, 1, () => { B.ball(0, 1.672, -.003, .118, w, 12, 1.05, 1.08); B.box(0, 1.69, .13, .13, .016, .09, w); }); // baseball cap in shirt colour
    acc(14, 1, 7, () => { B.ball(0, 1.665, 0, .134, '#e8e6df', 12, 1.12, 1.1); }); acc(14, 1, 6, () => B.box(0, 1.62, .105, .19, .085, .075, '#1c2126')); // helmet
    acc(15, 1, 7, () => { tube([[0, 1.72, 0, .2, .2], [0, 1.732, 0, .2, .2], [0, 1.735, 0, .115, .12], [0, 1.82, -.005, .1, .105], [0, 1.835, -.005, .01, .01]], '#c9b07a', 12); }); // straw hat
    acc(16, 1, 6, () => { for (const s of [-1, 1]) B.box(s * .037, 1.645, .108, .056, .036, .014, '#15171a'); B.box(0, 1.665, .11, .02, .008, .01, '#15171a'); }); // shades
    acc(17, 1, 3, () => { B.ball(0, 1.565, .05, .062, w, 8, .95, .8); }); // beard
    acc(18, 0, 7, () => { B.box(0, 1.08, -.19, .29, .38, .15, '#7a4e2e', 0, .9); B.box(0, 1.1, -.275, .2, .18, .05, '#6a4227'); }); // backpack
    acc(19, 1, 7, () => { tube([[0, 1.5, 0, .12, .125], [0, 1.62, .002, .124, .13], [0, 1.78, 0, .115, .12], [0, 1.83, 0, .118, .122]], '#c69c6d', 8); }); acc(19, 1, 6, () => { for (const s of [-1, 1]) B.ball(s * .042, 1.668, .118, .02, '#1a1412', 6); B.box(0, 1.585, .125, .07, .012, .01, '#1a1412'); }); // paper bag mask
    acc(20, 0, 7, () => { tube([[0, .97, 0, .176, .13], [0, 1.2, .012, .192, .135], [0, 1.4, 0, .19, .115]], '#e8e23c', 12); B.box(0, 1.12, .0, .4, .04, .27, '#d9dcdd'); }); // hi-vis vest
    // skirt (21)
    tag(0, 2, 21, () => tube([[0, .6, 0, .23, .2], [0, .8, 0, .2, .15], [0, .97, 0, .165, .118]], w, 12));
    // held items in right hand: 31 dubbeglas, 32 joint, 33 plank, 34 flare gun
    const hy = .865, hx = -.262; tag(5, 7, 31, () => { B.cyl(hx, hy - .1, .06, .04, .16, '#cfe0d2', 10, .048); B.cyl(hx, hy - .085, .06, .036, .12, '#d9c35a', 10, .043); }); tag(5, 7, 32, () => { B.rod([hx, hy - .03, .035], [hx, hy - .03, .11], .006, '#efe9da', 6, .009); B.ball(hx, hy - .03, .115, .011, '#ff7a2a', 6, 1, 1); }); tag(5, 7, 33, () => B.box(hx, hy - .75, .02, .05, .9, .09, '#a8814f')); tag(5, 7, 34, () => { B.box(hx, hy - .2, .02, .04, .2, .05, '#2d3338'); B.box(hx, hy - .06, .05, .04, .05, .1, '#d8572a'); });
    // limbs
    for (const s of [1, -1]) {
      tag(s > 0 ? 2 : 3, 1, 0, () => { B.ball(s * .205, 1.415, -.003, .064, w, 8, 1, 1); tube([[s * .212, 1.42, 0, .06, .06], [s * .232, 1.28, 0, .053, .054], [s * .243, 1.16, 0, .045, .046]], w, 8); }); tag(s > 0 ? 4 : 5, 1, 0, () => tube([[s * .243, 1.175, 0, .046, .047], [s * .25, 1.08, .004, .043, .044], [s * .254, 1.0, .004, .042, .042]], w, 8)); tag(s > 0 ? 4 : 5, 0, 0, () => { tube([[s * .252, 1.03, .003, .036, .036], [s * .256, .92, .006, .028, .031]], w, 8); B.ball(s * .258, .872, .012, .036, w, 8, 1.35, .9); B.ball(s * .238, .89, .042, .014, w, 5, 1.6, 1); });
      tag(s > 0 ? 6 : 7, 2, 0, () => tube([[s * .088, .95, 0, .088, .1], [s * .092, .8, 0, .083, .092], [s * .094, .64, .002, .068, .074], [s * .095, .5, .004, .056, .06]], w, 8)); tag(s > 0 ? 8 : 9, 2, 0, () => { B.ball(s * .095, .5, .006, .057, w, 8); tube([[s * .095, .5, .004, .056, .06], [s * .096, .34, -.006, .054, .058], [s * .096, .1, 0, .046, .05]], w, 8); }); tag(s > 0 ? 8 : 9, 4, 0, () => { tube([[s * .096, .12, 0, .043, .046], [s * .097, .05, .01, .046, .06], [s * .097, .0, .015, .046, .07]], '#3a332c', 8); B.ball(s * .098, .035, .085, .046, '#3a332c', 8, .8, 1.6); });
    }
    const g = B.geo(); g.setAttribute('aP', new THREE.Float32BufferAttribute(parts, 3)); return g;
  };
  N.init = () => {
    const b = build(); geo = new THREE.InstancedBufferGeometry(); geo.index = b.index; for (const k in b.attributes) geo.setAttribute(k, b.attributes[k]);
    N.buf = {}; for (const [k, s] of [['iPos', 4], ['iA', 4], ['iB', 4], ['iC', 4], ['iD', 4], ['iK', 4], ['iV', 4]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); N.buf[k] = a; }
    const patch = (m, col) => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD + (col ? 'varying vec3 vK;' : '')); if (col) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal,bp=position;body(bp,objectNormal);float sl=aP.y;vec3 kc=sl<.5?up3(iK.x):sl<1.5?up3(iK.y):sl<2.5?up3(iK.z):sl<3.5?up3(iK.w):vec3(1.);vK=pow(kc,vec3(2.2))*color;').replace('#include <begin_vertex>', 'vec3 transformed=bp;').replace('#include <color_vertex>', ''); else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position,nn=vec3(0.,1.,0.);body(transformed,nn);'); if (col) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vK;').replace('#include <color_fragment>', 'diffuseColor.rgb=vK;'); }; m.customProgramCacheKey = () => 'ppl' + col; return m; };
    mesh = N.mesh = new THREE.Mesh(geo, patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 1)); mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 0); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = false; H.scene.add(mesh); real(patch);
  };
  // ------------------------------------------------------------- anatomical bodies near the camera
  N.kin = []; N.id = {};
  const real = () => {
    const bin = H.A.people, dv = new DataView(bin), hl = dv.getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, hl))); let o = 4 + hl; const im = H.A.img['people.webp'], tx = new THREE.Texture(im); tx.colorSpace = THREE.SRGBColorSpace; tx.flipY = false; tx.anisotropy = 4; tx.premultiplyAlpha = false; tx.needsUpdate = true; const cv = H.canvas(256, 256), g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 256, 256); const px = g.getImageData(0, 0, 256, 256).data, rows = M.ceil(meta.length / 4), pad = n => n + 3 & ~3, cap = 40;
    const mat = new THREE.MeshLambertMaterial({ map: tx, alphaTest: .35, side: THREE.DoubleSide });
    mat.onBeforeCompile = s => { Object.assign(s.uniforms, H.skyU); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEADR + 'varying vec3 vK,vHr,vPw;varying float vSl,vTn;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal,bp=position;body(bp,objectNormal);vSl=aP.w;vTn=iV.z;vK=pow(up3(iK.y),vec3(2.2));vHr=pow(up3(iK.w),vec3(2.2));vPw=bp;').replace('#include <begin_vertex>', 'vec3 transformed=bp;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vK,vHr,vPw;varying float vSl,vTn;').replace('#include <map_fragment>', '#include <map_fragment>\nif(vSl<.5){float l=dot(diffuseColor.rgb,vec3(.3,.55,.15));diffuseColor.rgb=mix(diffuseColor.rgb,vK*(.35+l*2.2),vTn);diffuseColor.a=1.;}else if(vSl>2.5&&vSl<3.5)diffuseColor.rgb*=vHr*5.2;else diffuseColor.a=1.;').replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin); }; mat.customProgramCacheKey = () => 'real';
    const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dep.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEADR).replace('#include <begin_vertex>', 'vec3 transformed=position,nn=vec3(0.,1.,0.);body(transformed,nn);'); }; dep.customProgramCacheKey = () => 'realD';
    meta.forEach(([id, f, nv, nf], i) => {
      const P = new Int16Array(bin.slice(o, o += nv * 6)); o = pad(o); const Nn = new Int8Array(bin.slice(o, o += nv * 3)); o = pad(o); const U = new Uint16Array(bin.slice(o, o += nv * 4)), A = new Uint8Array(bin.slice(o, o += nv * 4)), I = new Uint16Array(bin.slice(o, o += nf * 6)); o = pad(o);
      const p = new Float32Array(nv * 3), u = new Float32Array(nv * 2), sum = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (let k = 0; k < nv; k++) { for (let j = 0; j < 3; j++) p[k * 3 + j] = P[k * 3 + j] / 8192; u[k * 2] = (i % 4 + U[k * 2] / 65535) / 4; u[k * 2 + 1] = ((i >> 2) + U[k * 2 + 1] / 65535) / rows; const sl = A[k * 4 + 3], y = p[k * 3 + 1], b = sl === 1 ? 0 : sl === 0 && y > 1.05 ? 1 : sl === 0 && y < .8 ? 2 : -1; if (b >= 0) { const q = ((u[k * 2 + 1] * 255 | 0) * 256 + (u[k * 2] * 255 | 0)) * 4; sum[b][0] += px[q]; sum[b][1] += px[q + 1]; sum[b][2] += px[q + 2]; sum[b][3]++; } }
      const ge = new THREE.InstancedBufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(p, 3)); ge.setAttribute('normal', new THREE.BufferAttribute(Nn, 3, true)); ge.setAttribute('uv', new THREE.BufferAttribute(u, 2)); ge.setAttribute('aP', new THREE.BufferAttribute(A, 4)); ge.setIndex(new THREE.BufferAttribute(I, 1)); const buf = {}; for (const k of ['iPos', 'iA', 'iB', 'iC', 'iD', 'iK', 'iV']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); ge.setAttribute(k, a); buf[k] = a; }
      const m = new THREE.Mesh(ge, mat); m.customDepthMaterial = dep; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = false; m.visible = false; H.scene.add(m); const hx = q => q[3] ? (q[0] / q[3] << 16) + (q[1] / q[3] << 8) + (q[2] / q[3] | 0) : 0x555555; N.id[id] = i; N.kin.push({ id, f, geo: ge, buf, m, n: 0, cap, skin: hx(sum[0]), shirt: hx(sum[1]), pants: hx(sum[2]) });
    });
  };
  // who looks like whom; everybody else is drawn from the matching pool
  N.CAST = { jockel: ['jockel', '#5a3b22'], aenne: ['aenne', '#7a4a26'], gerlinde: ['f4', '#b9b3a6'], schorsch: ['m2', '#c9c6c0'], uschi: ['f1', '#8a2f1c'], ede: ['m4', '#6b6258'], verkaeufer: ['suit', '#3a332c'], betonski: ['suit', '#d8d5cc'], police: ['work', '#3a2a1c'], mechanic: ['work', '#4a3222'], medic: ['f3', '#7a5230'] };
  const pool = (f, r) => { const l = f ? ['aenne', 'f1', 'f2', 'f3', 'f4', 'f5', 'f1', 'f3'] : ['m1', 'm2', 'm3', 'm4', 'm5', 'm1', 'm5', 'work', 'suit']; return N.id[l[r * l.length | 0]]; };
  /** gives a person a body from the cast */
  N.dress = (p, r) => { if (!N.kin.length) return; const c = N.CAST[p.who]; p.k = c ? N.id[c[0]] : p.k ?? pool(p.f, r()); const K = N.kin[p.k]; p.f = !!K.f; if (c) p.hair = hex(c[1]); else if (['m2', 'f4', 'suit'].includes(K.id)) p.hair = hex(H.pick(['#b9b5ac', '#8d8a86', '#d6d2c8'], r())); else if (['m3', 'f2', 'f5'].includes(K.id)) p.hair = 0x241a14; if (p.tint != null) { p.tn ??= .75; p.shirt = hex(p.tint); } else { p.tn = c ? 0 : r() < .6 ? .35 + r() * .4 : 0; if (!p.tn) p.shirt = K.shirt; } p.skin = K.skin; p.pants = p.tn > .3 ? hex(H.pick(PA, r())) : K.pants; };
  const hex = c => typeof c === 'number' ? c : parseInt(c.slice(1), 16);
  const SK = ['#f0c8a8', '#e6b591', '#d9a17a', '#c68a62', '#8d5a3c', '#6b4230', '#f3d3ba'], HA = ['#2a1d15', '#4a3222', '#7a5230', '#b58a4e', '#d9c08a', '#8d8a86', '#c9c6c0', '#8a3a1e'], SH = ['#4a6d8c', '#a3452f', '#d9c9a8', '#55713f', '#2e3b4e', '#c98a3a', '#7d4a68', '#e6e2d8', '#6d7a7f', '#30584f', '#b0453f', '#e0a94c'], PA = ['#2f3b52', '#4a4a48', '#6b5a43', '#23262b', '#5b6b7d', '#8a7b60'];
  N.person = (o = {}) => { const r = o.seed != null ? H.rng(o.seed) : M.random, f = o.f ?? r() < .5; const p = { x: 0, y: 0, z: 0, h: r() * 6.28, f, skin: hex(H.pick(SK, r() * r())), shirt: hex(H.pick(SH, r())), pants: hex(H.pick(PA, r())), hair: hex(H.pick(HA, r())), hs: f ? H.pick([2, 3, 2, 6, 1], r()) : H.pick([1, 1, 4, 1, 6, 5], r() * .98), a1: 0, a2: 0, sc: (f ? .94 : 1) * (.95 + r() * .09), belly: r() < .35 ? r() * .55 : 0, ph: r() * 6, st: 'idle', v: 0, P: new Float32Array(16), ...o }; if (!o.a1 && r() < .16) p.a1 = H.pick([13, 16, 15, 17], r()); if (typeof p.skin === 'string') p.skin = hex(p.skin); for (const k of ['shirt', 'pants', 'hair']) if (typeof p[k] === 'string') p[k] = hex(p[k]); if (o.shirt != null && p.tint == null && !p.who) { p.tint = o.shirt; } N.dress(p, r); return p; };
  /** pose vector: hipL hipR kneeL kneeR | shL shR elL elR | lean roll armsOut drop | head fall */
  const T = new Float32Array(14);
  N.pose = (p, dt) => {
    const t = H.time, s = p.st, S = M.sin; T.fill(0); T[10] = .035; p.ph += dt * (p.v < 2.4 ? 3.2 + p.v * 2.4 : 6 + p.v * 1.25);
    const breathe = S(t * 1.8 + p.sc * 40) * .02; let k = 12;
    if (s === 'idle' || s === 'walk' || s === 'talk' || s === 'drink' || s === 'smoke' || s === 'aim' || s === 'carry' || s === 'phone') {
      const v = p.v; if (v > .15) { const run = H.clamp((v - 2) / 3, 0, 1), a = H.lerp(.42, .85, run) * M.min(1, .35 + v * .5), q = S(p.ph), c = M.cos(p.ph); T[0] = q * a + run * .15; T[1] = -q * a + run * .15; T[2] = M.max(0, -c) * a * H.lerp(1.1, 1.9, run) + .06; T[3] = M.max(0, c) * a * H.lerp(1.1, 1.9, run) + .06; T[4] = -q * a * .85; T[5] = q * a * .85; T[6] = H.lerp(.25, 1.45, run); T[7] = T[6]; T[8] = H.lerp(.03, .22, run); T[9] = q * .035; T[11] = M.abs(q) * H.lerp(.025, .07, run); k = 22; } else { T[4] = breathe; T[5] = -breathe; T[6] = T[7] = .16; T[8] = breathe * .5; T[12] = S(t * .5 + p.sc * 90) * .06; }
      if (s === 'talk') { T[5] = .7 + S(t * 4 + p.sc * 9) * .35; T[7] = 1.1 + S(t * 5.3) * .3; T[12] = S(t * 6) * .05; } if (s === 'drink') { const q = H.smooth(0, 1, p.act ?? .5 + S(t * .9 + p.sc * 50) * .8); T[5] = .55 + q * .95; T[7] = 1.35 + q * .75; T[12] = -q * .3; } if (s === 'smoke') { const q = H.smooth(0, 1, p.act ?? .5 + S(t * .7 + p.sc * 50) * .9); T[5] = .35 + q * .85; T[7] = 1.1 + q * 1.25; } if (s === 'aim') { T[5] = 1.5; T[7] = .05; T[8] = 0; } if (s === 'phone') { T[5] = .8; T[7] = 1.6; T[12] = .35; }
    } else if (s === 'sit') { T[0] = T[1] = 1.5; T[2] = T[3] = 1.45; T[11] = .46; T[4] = T[5] = .55; T[6] = T[7] = 1; if (p.a3 === 31) { const q = H.smooth(.2, 1, .5 + S(t * .8 + p.sc * 70) * .7); T[5] = .7 + q * .8; T[7] = 1.3 + q * .75; } T[8] = breathe; }
    else if (s === 'drive') { T[0] = T[1] = 1.35; T[2] = T[3] = 1.05; T[11] = .46; T[4] = 1.05 + (p.steer || 0) * .25; T[5] = 1.05 - (p.steer || 0) * .25; T[6] = T[7] = .5; T[8] = -.12; }
    else if (s === 'cycle') { const q = p.crank || 0; T[0] = .95 + S(q) * .42; T[1] = .95 - S(q) * .42; T[2] = 1.15 + M.cos(q) * .5; T[3] = 1.15 - M.cos(q) * .5; T[11] = -.02; T[8] = .5; T[4] = T[5] = 1.35; T[6] = T[7] = .2; T[12] = -.35; }
    else if (s === 'ride') { T[0] = T[1] = 1.12; T[2] = T[3] = 1.42; T[11] = p.drop ?? .12; T[8] = p.fwd ?? .25; T[4] = T[5] = 1.12; T[6] = T[7] = .35; T[10] = .2; T[12] = -.15; }
    else if (s === 'hands') { T[4] = T[5] = 2.75 + S(t * 7) * .06; T[6] = T[7] = .35; T[10] = .3; T[2] = T[3] = .15; T[0] = T[1] = .12; }
    else if (s === 'punch') { const q = p.act || 0, a = S(M.min(1, q) * M.PI); T[p.fist ? 5 : 4] = .8 + a * .8; T[p.fist ? 7 : 6] = 2 - a * 1.9; T[p.fist ? 4 : 5] = .9; T[p.fist ? 6 : 7] = 2; T[8] = .12 + a * .12; T[0] = .3; T[1] = -.3; T[2] = .2; T[3] = .3; k = 40; if (p.a3 === 33) { T[5] = 2.8 - q * 2.2; T[7] = .5; } }
    else if (s === 'fall') { T[13] = -1.5; T[4] = 1.4 + S(t * 2) * .04; T[5] = .5; T[10] = .7; T[0] = .3; T[2] = .6; T[3] = .2; k = 7; }
    else if (s === 'dance') { const q = t * 7.2 + p.sc * 60; T[0] = M.max(0, S(q)) * .55; T[1] = M.max(0, -S(q)) * .55; T[2] = T[0] * 1.5; T[3] = T[1] * 1.5; T[4] = 1.9 + S(q) * .7; T[5] = 1.9 - S(q) * .7; T[6] = T[7] = 1.1; T[9] = S(q * .5) * .14; T[11] = M.abs(S(q)) * .05; T[10] = .3; }
    else if (s === 'swim') { const q = p.ph * .8; T[13] = 1.35; T[4] = 2.6 + S(q) * .7; T[5] = 2.6 - S(q) * .7; T[0] = S(q * 2) * .3; T[1] = -T[0]; T[6] = T[7] = .4; T[12] = -.8; }
    else if (s === 'jump') { T[0] = .8; T[1] = .15; T[2] = 1; T[3] = .7; T[4] = T[5] = 1.1; T[6] = T[7] = .8; T[10] = .4; }
    else if (s === 'work') { T[4] = .5 + S(t * 1.3 + p.sc * 40) * .14; T[5] = .55 + S(t * 1.7 + p.sc * 70) * .2; T[6] = .95 + S(t * 1.1) * .12; T[7] = .9 + S(t * 1.9 + 2) * .2; T[8] = .12; T[12] = .25; }
    if (p.sway) { T[9] += S(t * 1.6 + p.sc * 20) * .13 * p.sway; T[8] += S(t * 1.1 + p.sc * 33) * .1 * p.sway; }
    if (p.scared && p.v > 2) { T[4] = T[5] = 2.6; }
    const a = 1 - M.exp(-k * dt); for (let i = 0; i < 14; i++) p.P[i] += (T[i] - p.P[i]) * a;
  };
  let n = 0;
  N.near = 30;
  const HAT = new Set([11, 13, 14, 15, 19]);
  N.begin = () => { n = 0; for (const k of N.kin) k.n = 0; };
  const fill = (b, i, p, v0, v1, v2, v3) => { const q = p.P; b.iPos.setXYZW(i, p.x, p.y, p.z, p.h); b.iA.setXYZW(i, q[0], q[1], q[2], q[3]); b.iB.setXYZW(i, q[4], q[5], q[6], q[7]); b.iC.setXYZW(i, q[8], q[9], q[10], q[11]); b.iD.setXYZW(i, q[12], q[13], p.sc, p.belly * (v3 ? .3 : 1)); b.iK.setXYZW(i, p.skin, p.shirt, p.pants, p.hair); b.iV.setXYZW(i, v0, v1, v2, v3); };
  N.put = p => {
    const c = H.cam.position, K = N.kin[p.k], hat = HAT.has(p.a1), near = K && K.n < K.cap && M.hypot(p.x - c.x, p.y - c.y, p.z - c.z) < (H.quality > 1 ? 45 : H.quality ? 28 : 16);
    if (near) fill(K.buf, K.n++, p, hat ? 1 : 0, 0, p.tn || 0, 1);
    if (n < max && (!near || p.a1 || p.a3 || p.a2)) fill(N.buf, n++, p, hat || near ? 0 : p.hs, p.a1, p.a3 || p.a2, near ? 1 : 0);
  };
  N.end = () => { geo.instanceCount = n; for (const k in N.buf) N.buf[k].needsUpdate = true; mesh.visible = n > 0; for (const K of N.kin) { K.geo.instanceCount = K.n; K.m.visible = K.n > 0; if (K.n) for (const k in K.buf) K.buf[k].needsUpdate = true; } };
}
