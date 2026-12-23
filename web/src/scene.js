import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
// One pose per section: mic place, turn, tilt, size; blades open; waves; nodes; two background colours.
const POSE = [
  { x: 1.62, y: .02, ry: -.5, rz: -.13, s: 1.04, open: .2, wave: .0, node: 0, w: 6.5, a: '#13763a', b: '#07383a' },
  { x: 1.25, y: -1.0, ry: .7, rz: -.26, s: 1.75, open: .95, wave: 1, node: 0, w: 6.5, a: '#7a4413', b: '#1a2a16' },
  { x: 1.7, y: .15, ry: 1.7, rz: .1, s: .72, open: 1.05, wave: .06, node: 1, w: 6.5, a: '#11695a', b: '#0b2c1c' },
  { x: -1.75, y: .05, ry: 2.75, rz: .07, s: 1.08, open: .8, wave: .4, node: 0, w: 2.5, a: '#16763a', b: '#083634' },
];
const POSE_M = [
  { x: 0, y: .95, s: .72 }, { x: .1, y: .3, s: 1.05 }, { x: 0, y: .72, s: .46 }, { x: 0, y: 1.02, s: .4 },
];

function buildMic(small) {
  const mic = new THREE.Group();
  // Grille: staggered golden beads over an egg shape.
  const spots = [], rows = small ? 24 : 30;
  for (let i = 0; i < rows; i++) {
    const phi = .1 + (i / (rows - 1)) * 1.95, r = .6 * Math.sin(phi), y = .8 * Math.cos(phi), n = Math.max(5, Math.round(2 * Math.PI * r / (2.05 / rows)));
    for (let j = 0; j < n; j++) { const th = (j + (i % 2) / 2) / n * Math.PI * 2; spots.push([r * Math.cos(th), y, r * Math.sin(th)]); }
  }
  const gold = new THREE.MeshPhysicalMaterial({ color: '#e8ab33', metalness: .82, roughness: .26, clearcoat: .7, clearcoatRoughness: .25 });
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(.04 * 30 / rows, 12, 9), gold, spots.length), o = new THREE.Object3D(), c = new THREE.Color();
  spots.forEach((p, i) => {
    o.position.set(...p); o.lookAt(p[0] * 2, p[1] * 1.4, p[2] * 2); o.scale.set(1, 1.08, .8); o.updateMatrix(); beads.setMatrixAt(i, o.matrix);
    beads.setColorAt(i, c.setHSL(.108 + Math.random() * .022, .85, .6 + Math.random() * .22));
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(.57, 32, 24).scale(1, 1.33, 1), new THREE.MeshBasicMaterial({ color: '#5a2c04' }));
  mic.add(beads, core);
  // Body.
  const lathe = (pts, m) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 72), m);
  const dark = new THREE.MeshPhysicalMaterial({ color: '#14241c', metalness: .9, roughness: .34, clearcoat: .5, side: THREE.DoubleSide });
  const trim = new THREE.MeshStandardMaterial({ color: '#f0c25a', metalness: 1, roughness: .2 });
  mic.add(lathe([[.5, -.34], [.62, -.36], [.64, -.42], [.62, -.5], [.54, -.56], [.47, -.68], [.42, -.95], [.36, -1.7], [.31, -2.5], [.25, -3.6], [.2, -7], [0, -7.01]], dark));
  for (const [r, y, t] of [[.632, -.375, .014], [.632, -.475, .014], [.437, -.88, .011], [.345, -1.9, .009]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, 90), trim); m.rotation.x = Math.PI / 2; m.position.y = y; mic.add(m); }
  const led = new THREE.Mesh(new THREE.SphereGeometry(.028, 14, 10), new THREE.MeshBasicMaterial({ color: '#78e6b4' })); led.position.set(0, -1.08, .415); mic.add(led);
  // Blades: curved leaves of dark metal that fold open around the body.
  const blades = [], leaf = (len, wide) => {
    const g = new THREE.PlaneGeometry(1, 1, 12, 34), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2, t = p.getY(i) + .5, w = wide * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, .001, .999), .62)), .8), x = u * w * .5;
      p.setXYZ(i, x + .1 * Math.sin(t * 3) * t, t * len, .3 + .44 * Math.sin(Math.PI * Math.min(t * .72, 1)) + .5 * Math.pow(t, 5) - x * x * 1.15 + .018 * Math.cos(u * 9) * (1 - t));
    }
    g.computeVertexNormals(); return g;
  };
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 8; const cx = cv.getContext('2d');
  for (let i = 0; i < 256; i++) { const k = 128 + 60 * Math.sin(i * .5) + 40 * Math.sin(i * 1.27) + (Math.abs(i - 128) < 3 ? 60 : 0); cx.fillStyle = `rgb(${k},${k},${k})`; cx.fillRect(i, 0, 1, 8); }
  const vein = new THREE.CanvasTexture(cv); vein.anisotropy = 8;
  const m1 = new THREE.MeshPhysicalMaterial({ color: '#2f8a5a', metalness: .5, roughness: .4, bumpMap: vein, bumpScale: 2.2, clearcoat: .6, clearcoatRoughness: .3, side: THREE.DoubleSide });
  const m2 = m1.clone(); m2.color.set('#1b6350');
  [[5, 2.5, .74, 0, m1], [6, 1.95, .84, .5, m2]].forEach(([n, len, w, off, m], k) => {
    for (let i = 0; i < n; i++) {
      const pivot = new THREE.Group(); pivot.rotation.y = (i + off) / n * Math.PI * 2 + .25; pivot.position.y = -2.45;
      const b = new THREE.Mesh(leaf(len * (1 + .1 * Math.sin(i * 2.3)), w), m); b.position.z = k * .07; pivot.add(b); mic.add(pivot); blades.push({ b, k, i });
    }
  });
  mic.position.y = .35;
  const g = new THREE.Group(); g.add(mic); g.userData = { blades, core, led, beads };
  return g;
}

export function createScene(canvas, labels) {
  const small = matchMedia('(max-width:760px)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const gl = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .1, 60); cam.position.z = 7.4;
  const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42;
  const key = new THREE.DirectionalLight('#ffe2ae', 2.6); key.position.set(3, 4, 5);
  const rim = new THREE.PointLight('#2dff96', 42, 14); rim.position.set(-2.4, 1.4, -2.6);
  const rim2 = new THREE.PointLight('#2aa8c9', 26, 14); rim2.position.set(4, -1, -2);
  const glow = new THREE.PointLight('#ffb13b', 0, 5); scene.add(key, rim, rim2, glow);

  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Vector2(.65, .5) }, r: { value: 1 }, t: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: 'varying vec2 v;uniform vec3 a,b;uniform vec2 c;uniform float r,t;void main(){vec2 d=(v-c)*vec2(r,1.);float n=length(d+.06*vec2(sin(t*.2+v.y*4.),cos(t*.17+v.x*3.)));vec3 k=mix(a*.8,b*.5,smoothstep(0.,.85,n));k*=1.-.72*smoothstep(.5,1.35,n);gl_FragColor=vec4(k,1.);}' }));
  back.frustumCulled = false; back.renderOrder = -10; scene.add(back);

  const mic = buildMic(small); scene.add(mic);

  // Drifting dust, some of it large and soft.
  const N = small ? 420 : 1100, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N), cc = new THREE.Color();
  for (let i = 0; i < N; i++) { pos.set([(Math.random() - .5) * 13, (Math.random() - .5) * 9, (Math.random() - .7) * 7], i * 3); cc.set(['#55d9a0', '#55d9a0', '#2f9c78', '#e8d24a', '#d0563c'][i % 5]); col.set([cc.r, cc.g, cc.b], i * 3); sz[i] = Math.random() < .05 ? 16 + Math.random() * 16 : 1.4 + Math.random() * 3; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); dg.setAttribute('color', new THREE.BufferAttribute(col, 3)); dg.setAttribute('sz', new THREE.BufferAttribute(sz, 1));
  const dustM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, uniforms: { t: { value: 0 }, s: { value: 0 }, px: { value: 1 } },
    vertexShader: 'attribute float sz;uniform float t,s,px;varying vec3 c;varying float o;void main(){c=color;vec3 p=position;p.y=mod(p.y+t*.06+s*2.2+4.5,9.)-4.5;p.x+=.25*sin(t*.2+position.z*3.);vec4 m=modelViewMatrix*vec4(p,1.);o=sz>10.?.1:.75;gl_PointSize=sz*px*7./-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying vec3 c;varying float o;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,o*smoothstep(.5,.12,d));}' });
  scene.add(new THREE.Points(dg, dustM));

  // Voice strands: a rope of glowing lines that swells with the agent's voice.
  const L = small ? 18 : 34, P = 170, sp = [], sd = [];
  for (let l = 0; l < L; l++) for (let i = 0; i < P - 1; i++) for (const k of [i, i + 1]) { sp.push(k / (P - 1), 0, 0); sd.push(l / L); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('sd', new THREE.Float32BufferAttribute(sd, 1));
  const waveM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, amp: { value: 0 }, o: { value: 0 }, w: { value: 6.5 }, x: { value: 0 }, y: { value: 0 } },
    vertexShader: 'attribute float sd;uniform float t,amp,x,y,w;varying float f;void main(){float u=position.x*2.-1.;float e=.12+exp(-u*u*5.);float h=sd*6.283;vec3 p=vec3(u*w+x,0.,-.2);p.y=y+e*(.34+amp)*sin(u*7.+t*1.1+h)+.16*e*(1.+amp*3.)*sin(u*17.-t*1.9+h*2.);p.z+=.95*e*cos(u*7.+t*1.1+h);f=(1.-u*u)*(.35+.65*sin(sd*40.+u*9.-t)*.5+.33);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: 'uniform float o;varying float f;void main(){gl_FragColor=vec4(mix(vec3(.75,.25,.05),vec3(1.,.72,.25),f),f*o*.5);}' });
  const waves = new THREE.LineSegments(sg, waveM); waves.frustumCulled = false; scene.add(waves);

  // Four checks as a small constellation around the mic.
  const spot = small ? [[-.62, 1.42], [.62, 1.28], [-.66, .2], [.64, -.02]] : [[.2, 1.4], [2.75, 1.2], [.1, -1.0], [2.8, -1.15]];
  const nodeV = spot.map(p => new THREE.Vector3(p[0], p[1], .5)), nodes = nodeV.map((v, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(small ? .035 : .07, 20, 16), new THREE.MeshBasicMaterial({ color: i === 3 ? '#f3d33c' : '#78e6b4', transparent: true })); m.position.copy(v); scene.add(m); return m; });
  const D = 34, linkG = new THREE.BufferGeometry(), lp = new Float32Array(3 * D * 3); for (let k = 0; k < 3; k++) for (let i = 0; i < D; i++) new THREE.Vector3().lerpVectors(nodeV[k], nodeV[k + 1], (i + .5) / D).toArray(lp, (k * D + i) * 3);
  linkG.setAttribute('position', new THREE.BufferAttribute(lp, 3)); const linkM = new THREE.PointsMaterial({ color: '#8ff0c4', size: .028, transparent: true, depthWrite: false }); const links = new THREE.Points(linkG, linkM); scene.add(links);

  const comp = small ? null : new EffectComposer(gl), bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .42, .6, .82);
  if (comp) { comp.addPass(new RenderPass(scene, cam)); comp.addPass(bloom); comp.addPass(new OutputPass()); }
  let W = 1, H = 1; const size = () => { W = innerWidth; H = canvas.clientHeight || innerHeight; const d = Math.min(devicePixelRatio, small ? 1.4 : 1); gl.setPixelRatio(d); gl.setSize(W, H, false); if (comp) { comp.setPixelRatio(d); comp.setSize(W, H); } cam.aspect = W / H; cam.updateProjectionMatrix(); back.material.uniforms.r.value = W / H; dustM.uniforms.px.value = d; };
  addEventListener('resize', size); size();

  const A = new THREE.Color(), B = new THREE.Color(), v = new THREE.Vector3(), mouse = { x: 0, y: 0 }, st = { s: 0, m: [0, 0], vol: 0, live: 0, in: 0 };
  addEventListener('pointermove', e => { mouse.x = e.clientX / W - .5; mouse.y = e.clientY / H - .5; });
  const api = { target: 0, volume: 0, live: false }, t0 = performance.now(); let last = t0, prev = t0, slow = 0, lite = false;
  function frame(now) {
    requestAnimationFrame(frame); if (document.hidden || now - last < (api.live ? 31 : 15)) return; // 60 fps, 30 fps on a call
    const dt = Math.min((now - last) / 1000, .05), t = calm ? 0 : (now - t0) / 1000, ease = calm ? 1 : 1 - Math.exp(-dt * 5); last = now;
    st.s = lerp(st.s, api.target, ease); st.vol = lerp(st.vol, api.volume, 1 - Math.exp(-dt * 14)); st.live = lerp(st.live, api.live ? 1 : 0, ease); st.in = calm ? 1 : lerp(st.in, 1, 1 - Math.exp(-dt * 1.5));
    st.m[0] = lerp(st.m[0], mouse.x, ease * .6); st.m[1] = lerp(st.m[1], mouse.y, ease * .6);
    const i = Math.min(Math.floor(st.s), POSE.length - 2), f0 = clamp(st.s - i, 0, 1), f = f0 * f0 * (3 - 2 * f0);
    const g = k => { const src = small && POSE_M[i][k] !== undefined ? POSE_M : POSE; return lerp(src[i][k], src[i + 1][k], f); };
    const fit = small ? 1 : clamp(W / H / 1.6, .72, 1.12), x = g('x') * fit, y = g('y'), intro = 1 - st.in;
    mic.position.set(x, y - intro * 1.6 + .04 * Math.sin(t * .8), 0); mic.rotation.set(st.m[1] * .25 + intro * .4, g('ry') + st.m[0] * .5 + t * .1 - intro * 2, g('rz')); mic.scale.setScalar(g('s') * (1 + st.vol * .03));
    const open = Math.min(1.15, g('open') + st.live * .25 + st.vol * .15);
    for (const { b, k, i: n } of mic.userData.blades) b.rotation.x = (.02 + open * (.3 + k * .2)) + .012 * Math.sin(t * .9 + n * 1.7) - intro * .08;
    mic.userData.core.material.color.setRGB(.34 + st.vol * 2.4 + st.live * .35, .15 + st.vol * 1.2 + st.live * .16, .02);
    mic.userData.led.material.color.set(api.live ? '#ff5a45' : '#78e6b4'); glow.position.set(x, y + .5, 1.4); glow.intensity = st.vol * 16 + st.live * 2;
    A.set(POSE[i].a).lerp(v2.set(POSE[i + 1].a), f); B.set(POSE[i].b).lerp(v2.set(POSE[i + 1].b), f); back.material.uniforms.a.value.copy(A); back.material.uniforms.b.value.copy(B); back.material.uniforms.t.value = t;
    v.set(x, y + .2, 0).project(cam); back.material.uniforms.c.value.set(v.x * .5 + .5, v.y * .5 + .5);
    dustM.uniforms.t.value = t; dustM.uniforms.s.value = st.s;
    waveM.uniforms.t.value = t; waveM.uniforms.w.value = g('w'); waveM.uniforms.o.value = clamp(g('wave') + st.live * .4, 0, 1) * st.in; waveM.uniforms.amp.value = st.vol * 1.5; waveM.uniforms.x.value = x * .8; waveM.uniforms.y.value = y + (small ? .3 : .45) * g('s');
    const nd = clamp((g('node') - .55) / .45, 0, 1); links.visible = nd > .01; linkM.opacity = nd * .8;
    nodes.forEach((n, k) => { n.visible = nd > .01; const pulse = Math.max(0, Math.sin(t * 1.6 - k * .9)); n.material.opacity = nd; n.scale.setScalar(nd * (.85 + pulse * .45)); v.copy(n.position).project(cam); labels[k].style.opacity = nd; labels[k].style.transform = small ? `translate(${(v.x * .5 + .5) * W}px,${(-v.y * .5 + .5) * H + 12}px) translateX(-50%)` : `translate(${(v.x * .5 + .5) * W + 24}px,${(-v.y * .5 + .5) * H - 12}px)`; });
    // Drop the glow pass for good if this computer cannot keep up.
    slow = now - prev > 28 && !api.live ? slow + 1 : Math.max(0, slow - 1); prev = now; if (slow > 25) lite = true;
    comp && !lite && !api.live ? comp.render() : gl.render(scene, cam);
  }
  const v2 = new THREE.Color(); requestAnimationFrame(frame); return api;
}
