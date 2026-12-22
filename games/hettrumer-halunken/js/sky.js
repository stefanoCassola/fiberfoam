'use strict';
/* Renderer, light, sky dome, day/night cycle, weather. */
{
  const M = Math, K = H.Sky = {};
  /** inside a room everything else that reaches into it is cut away */
  H.boxU = { uBx: { value: new THREE.Vector4(0, 0, 1, 0) }, uBh: { value: new THREE.Vector4(-1, -1, 0, 0) } };
  H.BOXFN = 'uniform vec4 uBx,uBh;void roomCut(vec3 w){vec2 q=w.xz-uBx.xy;q=abs(vec2(q.x*uBx.z-q.y*uBx.w,q.x*uBx.w+q.y*uBx.z));if(q.x<uBh.x&&q.y<uBh.y&&w.y>uBh.z&&w.y<uBh.w)discard;}';
  H.U = { t: { value: 0 }, night: { value: 0 }, wet: { value: 0 } };
  // reflected sky for glass, car paint, water and wet roads: gradient, sun and a jagged skyline of houses and trees
  H.skyU = { sT: { value: new THREE.Color() }, sH: { value: new THREE.Color() }, sD: { value: new THREE.Vector3(0, 1, 0) }, sC: { value: new THREE.Color() }, sG: { value: new THREE.Color(.2, .19, .16) } };
  H.SKYFN = `uniform vec3 sT,sH,sD,sC,sG;vec3 skyR(vec3 d){d=normalize(d);float y=max(d.y,0.);vec3 c=mix(sH,sT,pow(y,.5));float s=max(dot(d,sD),0.);c+=sC*(pow(s,400.)*6.+pow(s,16.)*.25);float a=atan(d.x,d.z);float sk=.045+.03*sin(a*7.)+.03*step(0.,sin(a*19.))+.02*sin(a*43.);return mix(sG*(.6+.4*sin(a*31.)*sin(a*11.)),c,smoothstep(sk-.03,sk+.05,d.y));}`;
  H.initGfx = canvas => {
    const r = H.ren = new THREE.WebGLRenderer({ canvas, antialias: H.quality > 0, powerPreference: 'high-performance', stencil: false }); r.shadowMap.enabled = H.quality > 0; r.shadowMap.type = THREE.PCFShadowMap; THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', 'vec3 CustomToneMapping(vec3 c){c*=toneMappingExposure;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.02);c=1.-exp(-c*(1.+.35*c));return clamp(c,0.,1.);}');
    r.toneMapping = THREE.CustomToneMapping; r.toneMappingExposure = 1.12;
    H.scene = new THREE.Scene(); H.cam = new THREE.PerspectiveCamera(62, 1, .12, 2600); H.scene.fog = new THREE.Fog(0xcfd8dc, 200, 1200);
    H.hemi = new THREE.HemisphereLight(0xbfd6ee, 0x8a7a58, 1.2); H.sun = new THREE.DirectionalLight(0xffe2b8, 3); H.scene.add(H.hemi, H.sun, H.sun.target); const s = H.sun.shadow; H.sun.castShadow = H.quality > 0; s.mapSize.set(H.quality > 1 ? 2048 : 1024, H.quality > 1 ? 2048 : 1024); const d = H.quality > 1 ? 62 : 42; Object.assign(s.camera, { left: -d, right: d, top: d, bottom: -d, near: 1, far: 420 }); s.bias = -.0006; s.normalBias = d * 2 / s.mapSize.x * 1.8; K.sd = d;
    H.spot = new THREE.SpotLight(0xffeccb, 0, 46, .52, .6, 1.1); H.scene.add(H.spot, H.spot.target);
    const vm = sh => { const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = s => { s.uniforms.uNight = H.U.night; Object.assign(s.uniforms, H.boxU, { uM: { value: H.Bld.walls }, uSc: { value: H.Bld.SC }, uAv: { value: H.Bld.avg } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aE;varying float vE;varying vec3 vBw,vBn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=aE;vBw=(modelMatrix*vec4(position,1.)).xyz;vBn=mat3(modelMatrix)*normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vE;uniform float uNight,uSc[16];uniform vec3 uAv[16];uniform mediump sampler2DArray uM;varying vec3 vBw,vBn;' + H.BOXFN).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + (sh ? '' : 'roomCut(vBw);')).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor*(vE>1.?(vE-1.)*2.:max(vE,0.)*uNight*2.6);').replace('#include <color_fragment>', `#include <color_fragment>
// photo materials from the wall set, laid over the thing in metres: extra value -10 - layer
if(vE<-9.5){int k=int(-vE-9.5);vec3 n=normalize(vBn);vec2 q=abs(n.y)>.6?vBw.xz:vec2(dot(vBw.xz,normalize(vec2(-n.z,n.x)+1e-5)),vBw.y);diffuseColor.rgb*=min(texture(uM,vec3(q/uSc[k],float(k))).rgb/uAv[k],vec3(2.));}`); }; m.customProgramCacheKey = () => 'vmat' + (sh || ''); return m; };
    H.vmat = vm(); H.vmat2 = vm(1); H.poolMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
    K.dome = new THREE.Mesh(new THREE.SphereGeometry(2300, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, sc: { value: new THREE.Color() }, night: H.U.night, t: H.U.t, cl: { value: .45 }, high: { value: 0 } },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sun,sc;uniform float night,t,cl,high;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float a=0.,w=.5;for(int i=0;i<4;i++){a+=w*n(p);p=p*2.07+3.1;w*=.5;}return a;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(y,.52));float s=max(dot(v,sun),0.);c+=sc*(pow(s,900.)*7.+pow(s,24.)*.32+pow(s,4.)*.12);
      if(v.y>.015){vec2 p=v.xz/(v.y+.12)*1.5+t*.006;float f=fb(p),k=smoothstep(1.-cl,1.18-cl*.5,f+.22);vec3 w=mix(hor*1.12+sc*.22,vec3(1.)*(1.-night*.86),.5);w-=.22*(1.-night)*smoothstep(.3,.9,fb(p+sun.xz*.2));c=mix(c,w,k*smoothstep(.015,.2,v.y)*.85);
      if(night>.3){vec2 q=v.xz/(v.y+.3)*90.;float st=step(.9965,h(floor(q)))*(1.-k);c+=st*(night-.3)*(.6+.4*sin(t*3.+h(floor(q))*40.));}}
      if(high>.01)c=mix(c,c.gbr*1.15,high*(.35+.35*sin(t*.5+v.x*4.+v.y*6.)));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); K.dome.frustumCulled = false; K.dome.renderOrder = -5; H.scene.add(K.dome);
    K.resize(); addEventListener('resize', K.resize);
  };
  K.scale = 1;
  K.resize = () => { const w = innerWidth, h = innerHeight; const pr = M.min(devicePixelRatio || 1, H.quality === 2 ? 2 : H.quality === 1 ? 1.6 : 1.1) * K.scale; H.ren.setPixelRatio(pr); H.ren.setSize(w, h, false); H.cam.aspect = w / h; H.baseFov = w < h ? 74 : 60; H.cam.fov = H.baseFov; H.cam.updateProjectionMatrix(); H.emit('resize'); };
  // hour, top, horizon, sunlight, sun strength, hemisphere sky, ground, hemisphere strength
  const KEY = [[0, '#0a1226', '#1b2942', '#93a9da', .75, '#5a72a4', '#383a40', 1.25], [4.8, '#0f1a33', '#3a3f58', '#8b9ac4', .5, '#5a6e9c', '#3a3a3e', 1.2], [6, '#38588f', '#eda878', '#ffb27a', 1.2, '#8397bd', '#6b5b4b', 1.1], [7.5, '#5b8fce', '#f2d3ae', '#ffd6a0', 3.4, '#a9c3e6', '#8a7a5c', 1.35], [11, '#3f7fcb', '#cfe0ea', '#fff0d6', 4.7, '#b4cdee', '#a09373', 1.75], [15.5, '#4382ca', '#d6e0e2', '#ffe6bd', 4.6, '#b2c9ea', '#a08e6c', 1.7], [18.6, '#4d79b8', '#f3c98f', '#ffbd74', 3.9, '#a9b5d6', '#8b7150', 1.2], [20.2, '#3a4a86', '#f08d58', '#ff8a4a', 1.7, '#8088b4', '#6a5244', 1.0], [21.2, '#1b2550', '#8c5866', '#c07a86', .7, '#6470a4', '#4a4248', 1.1], [22.3, '#0a1126', '#1c2741', '#8fa5d6', .7, '#5870a2', '#36383e', 1.2], [24, '#0a1226', '#1b2942', '#93a9da', .75, '#5a72a4', '#383a40', 1.25]];
  const a = new THREE.Color(), b = new THREE.Color(), mix = (o, x, y, t) => o.copy(a.set(x)).lerp(b.set(y), t); K.rain = 0; K.rainT = 0;
  K.update = (hour, dt) => {
    let i = 0; while (i < KEY.length - 2 && KEY[i + 1][0] <= hour) i++; const p = KEY[i], q = KEY[i + 1], t = (hour - p[0]) / (q[0] - p[0]), u = K.dome.material.uniforms, wet = K.rain;
    H.U.t.value += dt; const day = hour > 5.4 && hour < 21, ph = day ? (hour - 5.4) / 15.6 : ((hour - 21 + 24) % 24) / 8.4, el = M.sin(ph * M.PI) * (day ? .98 : .7) + .06, az = H.lerp(-1.45, 1.45, ph); const sv = u.sun.value.set(M.sin(az) * -1, el, .55 - el * .25).normalize(); K.dir = sv;
    H.U.night.value = H.clamp(1 - H.smooth(5, 6.7, hour) + H.smooth(20, 21.3, hour), 0, 1); mix(u.top.value, p[1], q[1], t); mix(u.hor.value, p[2], q[2], t); mix(u.sc.value, p[3], q[3], t); if (!day) u.sc.value.multiplyScalar(.12);
    const g = a.set(0x8a939b).multiplyScalar(1 - H.U.night.value * .85); if (wet) { u.top.value.lerp(g, wet * .75); u.hor.value.lerp(g, wet * .7); } u.cl.value = .42 + wet * .5; H.skyU.sT.value.copy(u.top.value); H.skyU.sH.value.copy(u.hor.value); H.skyU.sD.value.copy(sv); H.skyU.sC.value.copy(u.sc.value).multiplyScalar(1 - wet); H.skyU.sG.value.set(0x5a5242).lerp(a.set(0x0a0c12), H.U.night.value); g.set(0x8a939b);
    mix(H.sun.color, p[3], q[3], t); H.sun.intensity = H.lerp(p[4], q[4], t) * (1 - wet * .75) * (K.indoor ? .25 : 1); mix(H.hemi.color, p[5], q[5], t); mix(H.hemi.groundColor, p[6], q[6], t); H.hemi.intensity = H.lerp(p[7], q[7], t) * (1 + wet * .15);
    if (K.indoor) { H.hemi.color.lerp(a.set(0xfff0dc), .8 * K.indoor); H.hemi.groundColor.lerp(a.set(0xa08c74), .8 * K.indoor); H.hemi.intensity = H.lerp(H.hemi.intensity, K.indoorI || 2.5, K.indoor); }
    H.scene.fog.color.copy(u.hor.value).lerp(u.top.value, .12); const far = H.S.cfg().far; H.scene.fog.near = far * (.28 - wet * .16); H.scene.fog.far = far * (.98 - wet * .3); H.U.wet.value = H.damp(H.U.wet.value, wet, .3, dt); H.poolMat.opacity = H.U.night.value * .5; if (H.Props.mBoard) H.Props.mBoard.emissiveIntensity = .08 + H.U.night.value * .95;
    const f = H.focus || H.cam.position, sd = K.sd, st = sd * 2 / H.sun.shadow.mapSize.x; const cx = M.round(f.x / 4) * 4, cz = M.round(f.z / 4) * 4; H.sun.target.position.set(cx, f.y, cz); H.sun.position.set(cx + sv.x * 180, f.y + sv.y * 180, cz + sv.z * 180); K.dome.position.copy(H.cam.position);
  };
}
