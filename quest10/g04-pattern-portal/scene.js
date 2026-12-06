import * as THREE from 'three';

export const PALETTES = [
  { name: 'NEON NEBULA', sky: ['#07001a', '#3b0066', '#ff2bd6'], a: '#ff2bd6', b: '#19f0ff', sun: ['#ffe14d', '#ff2bd6'], grid: '#ff2bd6' },
  { name: 'CRYSTAL CANYON', sky: ['#000d12', '#00404a', '#00ffc6'], a: '#00ffc6', b: '#ffd23f', sun: ['#fff6a8', '#00c2a8'], grid: '#00ffc6' },
  { name: 'HYPERSPACE HIGHWAY', sky: ['#120200', '#4d0f00', '#ff7a18'], a: '#ff7a18', b: '#ff1e56', sun: ['#ffee55', '#ff1e56'], grid: '#ff5a1f' },
  { name: 'COORDINATE COSMOS', sky: ['#01001a', '#0b1a5c', '#7df9ff'], a: '#7df9ff', b: '#b388ff', sun: ['#e8fbff', '#7a5cff'], grid: '#7df9ff' },
  { name: 'THE CHAOS CORE', sky: ['#000000', '#2a0010', '#ff0040'], a: '#ff0040', b: '#b6ff00', sun: ['#ff6a00', '#5a0018'], grid: '#ff0040' },
  { name: 'GOLDEN PORTAL', sky: ['#120a00', '#4a3100', '#ffd700'], a: '#ffd700', b: '#ffffff', sun: ['#ffffff', '#ffb000'], grid: '#ffd700' },
];

let renderer, scene, camera, clock;
let skyMat, sunMat, floorMat, stars, starSpeed = 0.4, portal, portalRing, portalDisk, portalGlow, chargeRing, charge = 0;
let core, coreWire, coreShards, latt, plotGroup, plotLine;
const parts = []; let shake = 0, hitStop = 0, fovKick = 0; let curPal = 0;
const col = (c) => new THREE.Color(c);
let glowTex;
let flightHook = null, flightSpd = 0, savedVis = null;
export function getCtx() { return { scene, camera, glowTex }; }
export function setFlightHook(f) { flightHook = f; }
export function setFlightSpeed(v) { flightSpd = v; }
// flight mode hides the portal/lattice/core set and lets flight.js drive the camera
export function flightMode(on) {
  if (on) { if (!savedVis) savedVis = { p: portal.visible, l: latt.visible, c: core.visible }; portal.visible = false; latt.visible = false; core.visible = false; }
  else if (savedVis) { portal.visible = savedVis.p; latt.visible = savedVis.l; core.visible = savedVis.c; savedVis = null; camera.fov = 60; }
}

function makeGlowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}

export function initScene(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 400);
  camera.position.set(0, 2.4, 11); camera.lookAt(0, 4.2, 0);
  clock = new THREE.Clock();
  glowTex = makeGlowTex();

  // sky gradient dome
  skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { c0: { value: col('#07001a') }, c1: { value: col('#3b0066') }, c2: { value: col('#ff2bd6') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
    fragmentShader: 'uniform vec3 c0,c1,c2; varying vec3 vP; void main(){ float h = vP.y; vec3 c = mix(c2, c1, smoothstep(-0.02, 0.18, h)); c = mix(c, c0, smoothstep(0.18, 0.7, h)); gl_FragColor = vec4(c,1.0);} ' });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), skyMat));

  // striped synth sun
  sunMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, a: { value: col('#ffe14d') }, b: { value: col('#ff2bd6') } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
    fragmentShader: 'uniform float t; uniform vec3 a,b; varying vec2 vU; void main(){ vec2 p = vU-0.5; float r = length(p); if(r>0.5) discard; vec3 c = mix(b, a, vU.y); float y = vU.y; float band = step(0.5, fract(y*14.0 - t*0.4)); float cut = (y < 0.55) ? band : 1.0; float glow = smoothstep(0.5,0.42,r); gl_FragColor = vec4(c, cut*glow);} ' });
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), sunMat); sun.position.set(-62, 13, -150); scene.add(sun);

  // scrolling neon floor grid
  floorMat = new THREE.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, c: { value: col('#ff2bd6') }, speed: { value: 1 } },
    vertexShader: 'varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xz; gl_Position = projectionMatrix*viewMatrix*w;} ',
    fragmentShader: 'uniform float t; uniform vec3 c; varying vec2 vW; void main(){ vec2 g = vec2(vW.x/2.0, vW.y/2.0 + t); vec2 gr = abs(fract(g-0.5)-0.5)/(fwidth(g)*1.5); float l = 1.0 - min(min(gr.x, gr.y), 1.0); float fade = smoothstep(-160.0,-30.0,vW.y); vec3 base = vec3(0.015,0.0,0.05); gl_FragColor = vec4(mix(base, c*1.4, l*(0.35+0.65*fade)), 0.25 + 0.75*fade);} ' });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -100); scene.add(floor);

  // stars
  const N = 1400, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 160; pos[i * 3 + 1] = Math.random() * 70 + 1; pos[i * 3 + 2] = -Math.random() * 160 + 10; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(stars);

  // portal
  portal = new THREE.Group(); portal.position.set(0, 5.9, 0); scene.add(portal);
  portalRing = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.16, 20, 90), new THREE.MeshBasicMaterial({ color: '#ff2bd6' })); portal.add(portalRing);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.04, 8, 90), new THREE.MeshBasicMaterial({ color: '#19f0ff', transparent: true, opacity: 0.7 })); portal.add(ring2); portal.userData.ring2 = ring2;
  portalDisk = new THREE.Mesh(new THREE.CircleGeometry(2.2, 64), new THREE.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, a: { value: col('#ff2bd6') }, b: { value: col('#19f0ff') }, power: { value: 0.2 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
    fragmentShader: 'uniform float t, power; uniform vec3 a,b; varying vec2 vU; void main(){ vec2 p = vU-0.5; float r = length(p)*2.0; float ang = atan(p.y,p.x); float sw = sin(ang*5.0 + r*14.0 - t*(2.0+power*5.0)); float m = 0.5+0.5*sw; vec3 c = mix(a,b,m*r); float core = smoothstep(0.6,0.0,r)*power; vec3 deep = mix(vec3(0.02,0.0,0.06), c, 0.35+0.65*m*(0.4+0.6*power)); gl_FragColor = vec4(deep + core, 0.96*smoothstep(1.0,0.9,r));} ' }));
  portal.add(portalDisk);
  portalGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ff2bd6', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); portalGlow.scale.set(10, 10, 1); portalGlow.position.z = -0.6; portal.add(portalGlow);
  setCharge(0);

  // chaos core (hidden until boss)
  core = new THREE.Group(); core.position.set(0, 6.0, 0); core.visible = false; scene.add(core);
  const cm = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), new THREE.MeshStandardMaterial({ color: '#330010', emissive: '#ff0040', emissiveIntensity: 0.6, flatShading: true, roughness: 0.3, metalness: 0.6 }));
  core.add(cm); core.userData.body = cm;
  coreWire = new THREE.Mesh(new THREE.IcosahedronGeometry(2.25, 1), new THREE.MeshBasicMaterial({ color: '#b6ff00', wireframe: true, transparent: true, opacity: 0.55 })); core.add(coreWire);
  const cg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ff0040', transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })); cg.scale.set(11, 11, 1); core.add(cg); core.userData.glow = cg;
  coreShards = [];
  for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.25), new THREE.MeshBasicMaterial({ color: i % 2 ? '#b6ff00' : '#ff0040' })); s.userData = { r: 3 + Math.random(), sp: 0.6 + Math.random(), ph: Math.random() * 6, y: (Math.random() - 0.5) * 2 }; core.add(s); coreShards.push(s); }
  scene.add(new THREE.AmbientLight(0xffffff, 0.5)); const pl = new THREE.PointLight(0xffffff, 60, 30); pl.position.set(3, 8, 8); scene.add(pl);

  // star lattice for plotting
  latt = new THREE.Group(); latt.position.set(0, 7.5, -1); latt.visible = false; scene.add(latt);
  const S = 0.34, off = -5 * S;
  const dotMat = new THREE.SpriteMaterial({ map: glowTex, color: '#7df9ff', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  for (let x = 0; x <= 10; x++) for (let y = 0; y <= 10; y++) { const d = new THREE.Sprite(dotMat); d.scale.set(0.16, 0.16, 1); d.position.set(off + x * S, off + y * S, 0); latt.add(d); }
  const axMat = new THREE.LineBasicMaterial({ color: '#b388ff' });
  latt.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(off, off, 0), new THREE.Vector3(off + 10.6 * S, off, 0)]), axMat));
  latt.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(off, off, 0), new THREE.Vector3(off, off + 10.6 * S, 0)]), axMat));
  plotGroup = new THREE.Group(); latt.add(plotGroup); latt.userData = { S, off };

  window.addEventListener('resize', () => { renderer.setSize(window.innerWidth, window.innerHeight, false); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); });
  setPalette(0, true);
  renderer.setAnimationLoop(tick);
}

let palT = 1, palFrom = null, palTo = null;
export function setPalette(i, instant = false) {
  curPal = i; const P = PALETTES[i];
  const target = { c0: col(P.sky[0]), c1: col(P.sky[1]), c2: col(P.sky[2]), sa: col(P.sun[0]), sb: col(P.sun[1]), g: col(P.grid), a: col(P.a), b: col(P.b) };
  palFrom = { c0: skyMat.uniforms.c0.value.clone(), c1: skyMat.uniforms.c1.value.clone(), c2: skyMat.uniforms.c2.value.clone(), sa: sunMat.uniforms.a.value.clone(), sb: sunMat.uniforms.b.value.clone(), g: floorMat.uniforms.c.value.clone(), a: portalRing.material.color.clone(), b: portal.userData.ring2.material.color.clone() };
  palTo = target; palT = instant ? 1 : 0; if (instant) applyPal(1);
}
function applyPal(k) {
  const L = (f, t) => f.clone().lerp(t, k);
  skyMat.uniforms.c0.value.copy(L(palFrom.c0, palTo.c0)); skyMat.uniforms.c1.value.copy(L(palFrom.c1, palTo.c1)); skyMat.uniforms.c2.value.copy(L(palFrom.c2, palTo.c2));
  sunMat.uniforms.a.value.copy(L(palFrom.sa, palTo.sa)); sunMat.uniforms.b.value.copy(L(palFrom.sb, palTo.sb)); floorMat.uniforms.c.value.copy(L(palFrom.g, palTo.g));
  const a = L(palFrom.a, palTo.a), b = L(palFrom.b, palTo.b);
  portalRing.material.color.copy(a); portal.userData.ring2.material.color.copy(b); portalGlow.material.color.copy(a); portalDisk.material.uniforms.a.value.copy(a); portalDisk.material.uniforms.b.value.copy(b);
  if (chargeRing) chargeRing.material.color.copy(b);
}

export function setCharge(c) {
  charge = Math.max(0, Math.min(1, c));
  if (chargeRing) { portal.remove(chargeRing); chargeRing.geometry.dispose(); }
  chargeRing = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.12, 10, 90, Math.max(0.001, charge * Math.PI * 2)), new THREE.MeshBasicMaterial({ color: PALETTES[curPal].b }));
  chargeRing.rotation.z = Math.PI / 2; portal.add(chargeRing);
  portalDisk.material.uniforms.power.value = 0.2 + charge * 0.8;
}

export function burst(color = '#ffffff', n = 40, where = 'portal', spread = 1) {
  const origin = typeof where === 'object' ? new THREE.Vector3(where.x, where.y, where.z || 0) : where === 'portal' ? portal.position.clone() : where === 'core' ? core.position.clone() : new THREE.Vector3(0, 1, 6);
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const sc = 0.3 + Math.random() * 0.5; s.scale.set(sc, sc, 1); s.position.copy(origin);
    const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar((3 + Math.random() * 6) * spread);
    scene.add(s); parts.push({ s, v, life: 1, decay: 0.8 + Math.random() * 0.8 });
  }
}
export function beam(color = '#b6ff00') {
  const g = new THREE.CylinderGeometry(0.12, 0.35, 1, 8, 1, true); const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
  const b = new THREE.Mesh(g, m); const from = new THREE.Vector3(0, -1, 9), to = core.position.clone();
  const len = from.distanceTo(to); b.scale.set(1, len, 1); b.position.copy(from).add(to).multiplyScalar(0.5); b.lookAt(to); b.rotateX(Math.PI / 2);
  scene.add(b); parts.push({ s: b, v: new THREE.Vector3(), life: 1, decay: 3, beam: true });
}
export function doShake(a = 0.4) { shake = Math.max(shake, a); }
export function doHitStop(ms = 90) { hitStop = ms / 1000; }
export function warp() { starSpeed = 60; fovKick = 30; setTimeout(() => { starSpeed = 0.4; }, 1300); }
export function showCore(v) { core.visible = v; portal.visible = !v; if (v) core.scale.setScalar(1); }
export function coreHit(hpFrac) { const b = core.userData.body; b.material.emissive.set('#ffffff'); setTimeout(() => b.material.emissive.set('#ff0040'), 120); core.userData.target = 0.55 + 0.45 * hpFrac; burst('#b6ff00', 30, 'core'); }
export function coreHeal() { coreWire.material.color.set('#ff00ff'); setTimeout(() => coreWire.material.color.set('#b6ff00'), 400); core.userData.pulse = 1; }
export function coreExplode() { burst('#ff0040', 120, 'core', 2); burst('#b6ff00', 80, 'core', 1.5); burst('#ffffff', 60, 'core', 2.5); core.userData.dying = 1; }
export function showLattice(v) { latt.visible = v; portal.visible = !v && !core.visible; if (!v) { plotGroup.clear(); } }
export function plotPoint(x, y, color = '#ffffff') {
  const { S, off } = latt.userData; const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  p.position.set(off + x * S, off + y * S, 0.05); p.scale.set(0.01, 0.01, 1); p.userData.grow = 0.9; plotGroup.add(p);
  const pts = plotGroup.children.filter((c) => c.isSprite).map((c) => c.position.clone()).sort((a, b) => a.x - b.x || a.y - b.y);
  if (plotLine) plotGroup.remove(plotLine);
  if (pts.length > 1) { plotLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color })); plotGroup.add(plotLine); }
}
export function clearPlot() { plotGroup.clear(); plotLine = null; }
// screen position + radius of the Chaos Core, so the DOM face can ride on it
const _v = new THREE.Vector3();
export function coreScreen() {
  if (!core || !core.visible) return { visible: false };
  _v.copy(core.position).project(camera); const x = (_v.x + 1) / 2 * innerWidth, y = (1 - _v.y) / 2 * innerHeight;
  _v.copy(core.position).add(new THREE.Vector3(1.9 * core.scale.x, 0, 0)).project(camera); const r = Math.abs((_v.x + 1) / 2 * innerWidth - x);
  return { visible: true, x, y, r };
}

function tick() {
  let dt = Math.min(clock.getDelta(), 0.05);
  if (hitStop > 0) { hitStop -= dt; dt *= 0.05; }
  const t = clock.elapsedTime;
  if (palT < 1) { palT = Math.min(1, palT + dt * 0.9); applyPal(palT); }
  sunMat.uniforms.t.value = t; floorMat.uniforms.t.value += dt * (0.6 + starSpeed * 0.05 + flightSpd * 0.5);
  portalDisk.material.uniforms.t.value = t;
  portal.rotation.z = Math.sin(t * 0.3) * 0.05; portalRing.rotation.z += dt * 0.3; portal.userData.ring2.rotation.z -= dt * 0.5;
  portal.position.y = 5.9 + Math.sin(t * 1.2) * 0.12;
  portalGlow.material.opacity = 0.35 + charge * 0.35 + Math.sin(t * 3) * 0.05;
  const p = stars.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let z = p.getZ(i) + dt * (starSpeed + flightSpd); if (z > 12) z -= 170; p.setZ(i, z); } p.needsUpdate = true;
  stars.material.size = 0.35 + Math.min(starSpeed, 60) * 0.02;
  if (core.visible) {
    const u = core.userData; core.rotation.y += dt * 0.7; core.rotation.x += dt * 0.31; coreWire.rotation.y -= dt * 1.3;
    const tgt = u.dying ? 0.01 : (u.target || 1); const sc = core.scale.x + (tgt - core.scale.x) * Math.min(1, dt * 4); const pulse = (u.pulse || 0); u.pulse = Math.max(0, pulse - dt * 2);
    core.scale.setScalar(sc * (1 + Math.sin(t * 5) * 0.03 + pulse * 0.2));
    u.glow.material.opacity = 0.5 + Math.sin(t * 7) * 0.15;
    coreShards.forEach((s) => { const d = s.userData; s.position.set(Math.cos(t * d.sp + d.ph) * d.r, d.y + Math.sin(t * 2 + d.ph) * 0.4, Math.sin(t * d.sp + d.ph) * d.r); s.rotation.x += dt * 3; });
    if (u.dying && sc < 0.05) { core.visible = false; u.dying = 0; }
  }
  if (latt.visible) { latt.rotation.y = Math.sin(t * 0.4) * 0.25; latt.rotation.x = -0.08; plotGroup.children.forEach((c) => { if (c.userData.grow) { const g = c.scale.x + (c.userData.grow - c.scale.x) * dt * 6; c.scale.set(g, g, 1); } }); }
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.life -= dt * q.decay;
    if (q.beam) { q.s.material.opacity = Math.max(0, q.life); }
    else { q.s.position.addScaledVector(q.v, dt); q.v.multiplyScalar(0.96); q.v.y -= dt * 2; q.s.material.opacity = Math.max(0, q.life); }
    if (q.life <= 0) { scene.remove(q.s); q.s.material.dispose(); if (q.beam) q.s.geometry.dispose(); parts.splice(i, 1); }
  }
  fovKick *= 0.93; shake *= 0.88;
  if (flightHook) flightHook(dt, t, shake);
  else {
    camera.fov = 60 + fovKick; camera.updateProjectionMatrix();
    camera.position.set((Math.random() - 0.5) * shake, 2.4 + (Math.random() - 0.5) * shake, 11);
    camera.lookAt(0, 4.2, 0);
  }
  renderer.render(scene, camera);
}
