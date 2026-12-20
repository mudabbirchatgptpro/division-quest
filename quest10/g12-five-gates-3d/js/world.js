// Five Gates 3D: the three.js world. Exposes window.W for the game logic in game.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SU from 'three/addons/utils/SkeletonUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Particles, glowTexture } from './fx.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = t => t * t * (3 - 2 * t);

// ---------- layout (z runs toward the gates, so "forward" is -z) ----------
const GZ = [-24, -48, -72, -96, -144];              // gate z for chambers 0..4
const SPOT = [-16, -40, -64, -88, -120];            // where the fight happens (z)
const HERO_X = [-3.5, -3.5, -3.5, -3.5, -6], MON_X = [3.5, 3.5, 3.5, 3.5, 6.5];
const START_Z = 5, WALL_Z = 16;
const TINT = [0x7dff9a, 0x6aa8ff, 0xff6a7a, 0xffd36a, 0xff7a3a];
const BANNER = ['green', 'blue', 'red', 'yellow', 'brown'];
const halfW = z => (z < -96 ? 10 : 6);
const chamberOf = z => { for (let i = 0; i < 5; i++) if (z > GZ[i]) return i; return 4; };

const HEROES = {
  Knight:    { name: 'Captain Ironwick', hide: ['1H_Sword_Offhand', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield', '2H_Sword'], atk: '1H_Melee_Attack_Chop', col: 0xffd86b, col2: 0xffffff, release: 0.36 },
  Mage:      { name: 'Moonweaver',       hide: ['Spellbook_open', '2H_Staff', 'Spellbook'], atk: 'Spellcast_Shoot', col: 0x8aa0ff, col2: 0xd9b8ff, release: 0.30 },
  Rogue:     { name: 'Shadowfox',        hide: ['1H_Crossbow', '2H_Crossbow', 'Throwable'], atk: 'Throw', col: 0x6bffa0, col2: 0xeaffd0, release: 0.30 },
  Barbarian: { name: 'Stonefist',        hide: ['1H_Axe_Offhand', '2H_Axe', 'Mug'], atk: '1H_Melee_Attack_Chop', col: 0xff8a3a, col2: 0xffe0a0, release: 0.36 }
};
const MONS = [
  { file: 'Skeleton_Minion',  scale: 1.2, weapon: ['Skeleton_Blade', null],            atk: '1H_Melee_Attack_Chop', eye: 0x66ff99 },
  { file: 'Skeleton_Rogue',   scale: 1.2, weapon: ['Skeleton_Blade', 'Skeleton_Shield_Small_A'], atk: '1H_Melee_Attack_Slice_Diagonal', eye: 0x66d9ff },
  { file: 'Skeleton_Mage',    scale: 1.2, weapon: ['Skeleton_Staff', null],            atk: 'Spellcast_Shoot', eye: 0xff6677 },
  { file: 'Skeleton_Warrior', scale: 1.4, weapon: ['Skeleton_Axe', 'Skeleton_Shield_Large_A'], atk: '2H_Melee_Attack_Chop', eye: 0xffd24a },
  { file: 'Skeleton_Warrior', scale: 2.6, weapon: ['Skeleton_Axe', 'Skeleton_Shield_Large_A'], atk: '2H_Melee_Attack_Chop', eye: 0xff4a1a, boss: true }
];

// ---------- renderer, scene, camera ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const FOG = 0x0a0814;
scene.background = new THREE.Color(FOG); scene.fog = new THREE.Fog(FOG, 22, 78);
const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 220);
const camPos = new V3(0, 3.2, 12), camLook = new V3(0, 1.2, 0), camTP = new V3(0, 3.2, 12), camTL = new V3(0, 1.2, 0);
let camMode = 'pick', camRate = 3, shake = 0;

const hemi = new THREE.HemisphereLight(0x8fa4e6, 0x4a3524, 0.8); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xb9c8ff, 1.15);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 70 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun); scene.add(sun.target);
const torchLights = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xff9a45, 40, 20, 2); l.position.set(0, -50, 0); scene.add(l); torchLights.push(l); }
const tintLight = new THREE.PointLight(0xffffff, 0, 34, 2); scene.add(tintLight);
const fxLight = new THREE.PointLight(0xffffff, 0, 16, 2); scene.add(fxLight);
const auraLight = new THREE.PointLight(0xffffff, 0, 9, 2); scene.add(auraLight);

let composer = null, bloomPass = null, bloomOn = true;
function buildComposer() {
  const w = innerWidth, h = innerHeight, pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt); composer.setPixelRatio(pr); composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.3, 0.5, 0.95); composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
}
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w / h < 1.4 ? 56 : 45; camera.updateProjectionMatrix(); if (composer) composer.setSize(w, h);
}
addEventListener('resize', resize);

const particles = new Particles(scene, 2800);
const glow = glowTexture();

// ---------- assets ----------
const loader = new GLTFLoader(); const cache = {};
let loadedN = 0, totalN = 0;
function loadGLB(url) { if (cache[url]) return cache[url]; totalN++; return cache[url] = new Promise((res, rej) => loader.load(url, g => { loadedN++; W.onProgress && W.onProgress(loadedN / totalN); res(g); }, undefined, e => { console.error('load failed', url, e); rej(e); })); }
const DUN = n => loadGLB('assets/dungeon/' + n + '.glb');
const CH = n => loadGLB('assets/chars/' + n + '.glb');
const DUNGEON = ['floor_tile_large', 'floor_tile_large_rocks', 'floor_dirt_large', 'wall', 'wall_cracked', 'wall_pillar', 'pillar_decorated', 'torch_mounted', 'torch_lit',
  'banner_patternA_green', 'banner_patternA_blue', 'banner_patternA_red', 'banner_patternA_yellow', 'banner_patternA_brown', 'banner_shield_green', 'banner_shield_blue', 'banner_shield_red', 'banner_shield_yellow', 'banner_shield_brown',
  'chest', 'chest_gold', 'key', 'coin_stack_large', 'coin_stack_medium', 'barrel_large', 'barrel_small', 'keg', 'crates_stacked', 'box_stacked', 'table_long', 'candle_triple', 'rubble_large', 'sword_shield_gold'];
const G = {};   // dungeon pieces
const hall = new THREE.Group(); scene.add(hall);
const stage = new THREE.Group(); stage.position.set(0, 0, 80); scene.add(stage);
const torchSpots = [], stageTorchSpots = [];

function instanced(parent, piece, mats, opt) {
  opt = opt || {}; const g = G[piece]; if (!g) return; g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => {
    if (!o.isMesh) return; const m = new THREE.InstancedMesh(o.geometry, o.material, mats.length);
    mats.forEach((M, i) => m.setMatrixAt(i, M.clone().multiply(o.matrixWorld)));
    m.castShadow = opt.cast !== false; m.receiveShadow = true; m.instanceMatrix.needsUpdate = true; parent.add(m);
  });
}
const M4 = (x, y, z, ry, s) => { const m = new THREE.Matrix4(); m.compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), ry || 0), new V3(s || 1, s || 1, s || 1)); return m; };
const M4s = (x, y, z, ry, sx, sy, sz) => { const m = new THREE.Matrix4(); m.compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), ry || 0), new V3(sx, sy, sz)); return m; };
function clonePiece(name) { const c = G[name].scene.clone(true); c.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return c; }

// ---------- gates (iron portcullis that rises) ----------
const gates = []; // {grp, open:0..1, target}
const ironMat = new THREE.MeshStandardMaterial({ color: 0x2b2b36, metalness: 0.85, roughness: 0.45 });
function buildPortcullis(width) {
  const g = new THREE.Group(), barG = new THREE.CylinderGeometry(0.07, 0.07, 3.0, 8), spikeG = new THREE.ConeGeometry(0.09, 0.4, 8);
  const n = Math.round(width / 0.42);
  for (let i = 0; i < n; i++) { const x = -width / 2 + 0.2 + i * ((width - 0.4) / (n - 1)); const b = new THREE.Mesh(barG, ironMat); b.position.set(x, 1.5, 0); b.castShadow = true; g.add(b); const s = new THREE.Mesh(spikeG, ironMat); s.rotation.x = Math.PI; s.position.set(x, -0.08, 0); g.add(s); }
  [0.5, 1.5, 2.6].forEach(y => { const r = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, 0.14), ironMat); r.position.set(0, y, 0); r.castShadow = true; g.add(r); });
  return g;
}
function buildGateWall(parent, z, spanHalf, idx) {
  // wall pieces either side of a 4 wide gap, a lintel, two framing pillars, the portcullis
  const walls = [];
  for (let x = -spanHalf + 2; x <= -2; x += 4) { walls.push(M4(x, 0, z, 0)); walls.push(M4(-x, 0, z, 0)); }
  instanced(parent, 'wall', walls);
  instanced(parent, 'wall', [M4s(0, 3.0, z, 0, 1, 0.26, 1)], {});
  instanced(parent, 'pillar_decorated', [M4(-2.25, 0, z, 0), M4(2.25, 0, z, Math.PI)]);
  const grp = buildPortcullis(3.6); grp.position.set(0, 0, z); parent.add(grp);
  gates[idx] = { grp, open: 0, target: 0, z };
}

// ---------- hall ----------
function buildHall() {
  const floor = { floor_tile_large: [], floor_tile_large_rocks: [], floor_dirt_large: [] };
  for (let k = 0; k < 40; k++) {
    const zc = 14 - 4 * k, cols = zc < -96 ? [-8, -4, 0, 4, 8] : [-4, 0, 4];
    cols.forEach((x, j) => { const h = (k * 7 + j * 13 + (k * j) % 5) % 11; const p = h < 7 ? 'floor_tile_large' : h < 9 ? 'floor_tile_large_rocks' : 'floor_dirt_large'; floor[p].push(M4(x, 0, zc, (((k + j) % 4) * Math.PI) / 2)); });
  }
  for (const p in floor) instanced(hall, p, floor[p], { cast: false });

  const wall = [], wallC = [], wallP = [], banners = {}, torchM = [], pillarD = [];
  BANNER.forEach(c => banners[c] = []);
  for (let k = 0; k < 40; k++) {
    const zc = 14 - 4 * k; if (Math.abs(zc - (-96)) < 0.1 || Math.abs(zc + 144) < 0.1) { /* gate walls handled separately */ }
    const hw = zc < -96 ? 10 : 6, ch = chamberOf(zc);
    [-1, 1].forEach(side => {
      const x = side * (hw + 0.5), ry = side < 0 ? Math.PI / 2 : -Math.PI / 2, m = M4(x, 0, zc, ry);
      const inFace = side < 0 ? -hw : hw;   // the wall plane the room sees
      if (k % 2 === 1) { wallP.push(m); const tx = inFace - side * 0.27; torchM.push({ m: M4(tx, 2.3, zc, ry), p: new V3(tx - side * 0.3, 2.95, zc) }); }
      else { ((k * 3 + (side > 0 ? 1 : 0)) % 7 === 0 ? wallC : wall).push(m); banners[BANNER[ch]].push(M4(inFace - side * 0.06, 0.15, zc, ry)); }
    });
  }
  // entrance wall and the far wall
  for (let x = -4; x <= 4; x += 4) wall.push(M4(x, 0, WALL_Z + 0.5, Math.PI));
  instanced(hall, 'wall', wall); instanced(hall, 'wall_cracked', wallC); instanced(hall, 'wall_pillar', wallP);
  BANNER.forEach(c => instanced(hall, 'banner_patternA_' + c, banners[c], { cast: false }));
  instanced(hall, 'torch_mounted', torchM.map(t => t.m), { cast: false });
  torchM.forEach(t => torchSpots.push(t.p));
  // gate walls
  buildGateWall(hall, GZ[0], 6, 0); buildGateWall(hall, GZ[1], 6, 1); buildGateWall(hall, GZ[2], 6, 2);
  buildGateWall(hall, GZ[3], 10, 3); buildGateWall(hall, GZ[4], 10, 4);
  // shields over each gate, in the chamber colour
  for (let i = 0; i < 5; i++) instanced(hall, 'banner_shield_' + BANNER[i], [M4(-3.4, 0.4, GZ[i] + 0.55, 0), M4(3.4, 0.4, GZ[i] + 0.55, 0)], { cast: false });
  // chamber dressing
  const props = [
    [0, [['barrel_large', -5.0, 3, 0.4], ['barrel_small', -4.9, 5.2, 1], ['crates_stacked', 5.0, 2, 0.2], ['keg', 5.1, 5.4, 0.5], ['table_long', -5.1, -6, Math.PI / 2], ['candle_triple', -5.1, -4.5, 0], ['barrel_large', 5.0, -12, 0.9], ['box_stacked', -4.8, -19, 0]]],
    [1, [['crates_stacked', -5.0, -30, 1.3], ['barrel_large', -5.0, -33, 0], ['table_long', 5.1, -34, Math.PI / 2], ['keg', 5.1, -37, 0.3], ['barrel_small', 5.0, -29, 0.7], ['box_stacked', -4.9, -45, 2], ['candle_triple', 5.0, -31.5, 0]]],
    [2, [['rubble_large', 0, -50.2, Math.PI], ['barrel_large', 5.0, -55, 0], ['crates_stacked', -5.0, -57, 0.6], ['keg', -5.0, -60.5, 0], ['table_long', 5.1, -62, Math.PI / 2], ['candle_triple', 5.1, -60, 0], ['barrel_small', -5.0, -68, 1]]],
    [3, [['crates_stacked', 5.0, -76, 0.4], ['barrel_large', -5.0, -78, 0], ['keg', -5.0, -80.5, 0.5], ['table_long', -5.1, -90, Math.PI / 2], ['barrel_large', 5.0, -83, 1], ['box_stacked', 4.8, -92, 0], ['candle_triple', -5.1, -88.3, 0]]],
    [4, [['coin_stack_large', -9.0, -100, 0], ['coin_stack_large', 9.0, -102, 1], ['coin_stack_medium', -8.6, -104, 2], ['coin_stack_large', 9.0, -130, 3], ['coin_stack_large', -9.0, -134, 0], ['coin_stack_medium', 8.5, -126, 1], ['sword_shield_gold', 0, -143.4, 0, 1.6, 2.6]]]
  ];
  props.forEach(([, list]) => { const by = {}; list.forEach(([n, x, z, ry, s, y]) => (by[n] = by[n] || []).push(M4(x, y || 0, z, ry, s || 1))); for (const n in by) instanced(hall, n, by[n]); });
  // arena pillars in the boss chamber with standing braziers
  const ar = []; for (let z = -104; z >= -140; z -= 12) { ar.push(M4(-7.2, 0, z, 0), M4(7.2, 0, z, 0)); torchSpots.push(new V3(-7.2, 3.1, z), new V3(7.2, 3.1, z)); }
  instanced(hall, 'pillar_decorated', ar);
  const braz = []; ar.forEach(m => { const p = new V3().setFromMatrixPosition(m); braz.push(M4(p.x, 4.0, p.z, 0, 1.4)); });
  instanced(hall, 'torch_lit', braz, { cast: false });
  // floor runes where the fight happens
  const runeMat = i => new THREE.MeshBasicMaterial({ color: TINT[i], transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const hx = HERO_X[i], mx = MON_X[i], big = i === 4 ? 1.7 : 1;
    [[hx, 1.5], [mx, 1.5 * big + (i === 4 ? 1 : 0)]].forEach(([x, r]) => { const rg = new THREE.Mesh(new THREE.RingGeometry(r * 0.78, r, 48), runeMat(i)); rg.rotation.x = -Math.PI / 2; rg.position.set(x, 0.08, SPOT[i]); rg.userData.rune = true; hall.add(rg); });
  }
  // golden glow behind the last gate
  const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffc060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.0 }));
  gl.scale.set(16, 12, 1); gl.position.set(0, 2.5, GZ[4] - 1.5); hall.add(gl); W._endGlow = gl;
  // flames (one Points object, flickered each frame)
  buildFlames();
}

let flameGeo, flamePts, flameBase = [], flameSpots = [];
function buildFlames() {
  flameSpots = torchSpots.concat(); const n = flameSpots.length;
  flameGeo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3), size = new Float32Array(n), col = new Float32Array(n * 3), al = new Float32Array(n);
  flameSpots.forEach((p, i) => { pos.set([p.x, p.y, p.z], i * 3); col.set([1, 0.55, 0.15], i * 3); size[i] = 0.9; al[i] = 0.8; });
  flameGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); flameGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  flameGeo.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); flameGeo.setAttribute('aAlpha', new THREE.BufferAttribute(al, 1));
  flamePts = new THREE.Points(flameGeo, particles.points.material); flamePts.frustumCulled = false; flamePts.renderOrder = 9; hall.add(flamePts);
}
function flickerFlames(t) {
  if (!flameGeo) return; const s = flameGeo.attributes.aSize, a = flameGeo.attributes.aAlpha;
  for (let i = 0; i < s.count; i++) { const f = 0.8 + 0.25 * Math.sin(t * 9 + i * 1.7) + 0.15 * Math.sin(t * 23 + i * 4.1); s.array[i] = 0.85 * f; a.array[i] = 0.8; }
  s.needsUpdate = true; a.needsUpdate = true;
}

// ---------- stage for the hero pick ----------
function buildStage() {
  const f = []; for (let x = -8; x <= 8; x += 4) for (let z = -8; z <= 12; z += 4) f.push(M4(x, 0, z, 0));
  instanced(stage, 'floor_tile_large', f, { cast: false });
  const w = [], bn = []; for (let x = -8; x <= 8; x += 4) { w.push(M4(x, 0, -9.5, 0)); }
  instanced(stage, 'wall', w); instanced(stage, 'banner_patternA_red', [M4(-6, 0.15, -9, 0), M4(6, 0.15, -9, 0)], { cast: false });
  instanced(stage, 'banner_patternA_blue', [M4(-2, 0.15, -9, 0), M4(2, 0.15, -9, 0)], { cast: false });
  const tm = [], tp = [[-4, -9], [0, -9], [4, -9], [-8, -9], [8, -9]]; tp.forEach(([x, z]) => { tm.push(M4(x, 2.3, z, 0)); stageTorchSpots.push(new V3(x, 2.95, z + 0.9 + 80)); });
  instanced(stage, 'torch_mounted', tm, { cast: false });
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 8.0, 0.5, 48), new THREE.MeshStandardMaterial({ color: 0x4a4458, roughness: 0.8 }));
  dais.position.y = 0.2; dais.receiveShadow = true; dais.castShadow = false; stage.add(dais);
  const ringM = new THREE.Mesh(new THREE.RingGeometry(6.9, 7.2, 64), new THREE.MeshBasicMaterial({ color: 0xffc34a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.47; stage.add(ringM);
  const st = []; for (let i = 0; i < 5; i++) { const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xff9a45, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 })); fl.scale.set(1.3, 1.3, 1); fl.position.copy(tp[i] ? new V3(tp[i][0], 2.95, -8.1) : new V3()); stage.add(fl); stage.userData.fl = (stage.userData.fl || []).concat(fl); }
}

// ---------- actors ----------
class Actor {
  constructor(gltf, base) {
    this.root = new THREE.Group(); this.model = SU.clone(gltf.scene); this.root.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model); this.actions = {}; this.dur = {};
    gltf.animations.forEach(c => { this.actions[c.name] = this.mixer.clipAction(c); this.dur[c.name] = c.duration; });
    this.base = base; this.cur = null; this.curName = ''; this.timer = 0; this.then = null; this.mats = [];
    this.model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (Array.isArray(o.material)) o.material = o.material.map(m => m.clone()); else o.material = o.material.clone(); this.mats.push(o.material); } });
  }
  play(name, o) {
    o = o || {}; const a = this.actions[name]; if (!a) return 0; const fade = o.fade == null ? 0.18 : o.fade, loop = o.loop !== false;
    if (this.cur === a && loop) { a.timeScale = o.speed || 1; return this.dur[name]; }
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.timeScale = o.speed || 1; a.enabled = true; a.setEffectiveWeight(1); a.fadeIn(fade).play();
    if (this.cur && this.cur !== a) this.cur.fadeOut(fade); this.cur = a; this.curName = name; this.then = null; this.timer = 0;
    return this.dur[name] / (o.speed || 1);
  }
  once(name, o) { o = o || {}; const d = this.play(name, { loop: false, fade: o.fade, speed: o.speed }); this.timer = d - 0.12; this.then = o.stay ? null : (o.then || this.base); return d; }
  update(dt) { this.mixer.update(dt); if (this.then) { this.timer -= dt; if (this.timer <= 0) { const n = this.then; this.then = null; this.play(n, { fade: 0.25 }); } } }
  setAlpha(a) { this.mats.forEach(m => { m.transparent = a < 1; m.opacity = a; m.depthWrite = a > 0.5; }); }
  bone(name) { let r = null; this.model.traverse(o => { if (!r && o.name === name) r = o; }); return r; }
  glowTint(hex, k) { this.mats.forEach(m => { if (m.emissive) { m.emissive.set(hex); m.emissiveIntensity = k; } }); }
}

let hero = null, heroKey = '', monster = null, monIdx = -1, boss = null;
const heroGltf = {}, monGltf = {};
let loadingMon = {};

function makeHero(key, glt) {
  const a = new Actor(glt, 'Idle'); const h = HEROES[key];
  a.model.traverse(o => { if (h.hide.includes(o.name)) o.visible = false; });
  a.play('Idle', { fade: 0 }); a.hero = true; a.key = key; return a;
}
function attach(actor, boneName, weaponGltf, extra) {
  const b = actor.bone(boneName); if (!b || !weaponGltf) return; const w = SU.clone(weaponGltf.scene); w.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  if (extra && extra.scale) w.scale.setScalar(extra.scale); b.add(w); return w;
}
async function ensureMonster(i) {
  if (monGltf[i]) return monGltf[i]; if (loadingMon[i]) return loadingMon[i];
  const d = MONS[i]; return loadingMon[i] = (async () => {
    const parts = await Promise.all([CH(d.file), d.weapon[0] ? CH(d.weapon[0]) : null, d.weapon[1] ? CH(d.weapon[1]) : null]);
    monGltf[i] = { body: parts[0], w1: parts[1], w2: parts[2] }; return monGltf[i];
  })();
}
function makeMonster(i) {
  const d = MONS[i], g = monGltf[i]; const a = new Actor(g.body, 'Idle_Combat'); a.idx = i; a.cfg = d;
  attach(a, 'handslotr', g.w1); attach(a, 'handslotl', g.w2);
  a.model.traverse(o => { if (o.isMesh && /Eyes/.test(o.name)) { o.material.emissive = new THREE.Color(d.eye); o.material.emissiveIntensity = 2.5; } if (o.isMesh && /Hat|Hood|Helmet/.test(o.name)) { } });
  a.root.scale.setScalar(d.scale);
  if (d.boss) {
    a.glowTint(0x6a1400, 0.7);
    const head = a.bone('head'); if (head) {
      const gold = new THREE.MeshStandardMaterial({ color: 0xffc933, metalness: 0.9, roughness: 0.3, emissive: 0xff9a00, emissiveIntensity: 0.6 }); const crown = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.1, 16, 1, true), gold); ring.material.side = THREE.DoubleSide; crown.add(ring);
      for (let k = 0; k < 7; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 6), gold); const an = k / 7 * 6.283; sp.position.set(Math.cos(an) * 0.21, 0.14, Math.sin(an) * 0.21); crown.add(sp); }
      crown.position.set(0, 0.34, 0.02); head.add(crown); a.crown = crown;
    }
  }
  return a;
}

// ---------- state ----------
const keys = {}; let walkOn = false, auto = null, round = 0, heroLock = false, arrivedCb = null;
let monsterAlive = false, fightPos = null;
const projs = [], rings = [], shards = [], flyers = [];
let aura = { col: 0, on: false, t: 0 };
let stones = null, chestObj = null, keyObj = null, boltT = 0;

function setSun(p) { sun.position.set(p.x - 9, 20, p.z + 11); sun.target.position.set(p.x, 0, p.z); }
const clampHero = p => { const hw = halfW(p.z) - 1.9; p.x = clamp(p.x, -hw, hw); const zmin = round < 5 ? SPOT[round] : -9999; p.z = clamp(p.z, Math.min(zmin, p.z), WALL_Z - 2.2); };

// ---------- hero placement and movement ----------
function addHero(key) {
  if (hero) { scene.remove(hero.root); hero = null; }
  hero = makeHero(key, heroGltf[key]); heroKey = key; scene.add(hero.root); hero.root.position.set(0, 0, START_Z); hero.root.rotation.y = Math.PI; hero.heading = Math.PI; hero.root.visible = true;
  if (aura.on) setAura(aura.col);
}
const faceTo = (a, x, z, rate, dt) => { const want = Math.atan2(x, z); let d = want - a.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); a.heading += d * (1 - Math.exp(-rate * dt)); a.root.rotation.y = a.heading; };

function updateHero(dt) {
  if (!hero || camMode === 'pick') return; const p = hero.root.position; let vx = 0, vz = 0, spd = 0;
  if (walkOn && !heroLock) {
    const k = keys; vx = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0); vz = (k.ArrowDown || k.KeyS ? 1 : 0) - (k.ArrowUp || k.KeyW ? 1 : 0);
    if (vx || vz) { auto = null; const l = Math.hypot(vx, vz); vx /= l; vz /= l; spd = 7.2; }
    else if (auto) { const dx = auto.x - p.x, dz = auto.z - p.z, l = Math.hypot(dx, dz); if (l < 0.25) { auto = null; } else { vx = dx / l; vz = dz / l; spd = Math.min(9, 3 + l * 3); } }
  }
  if (spd) {
    p.x += vx * spd * dt; p.z += vz * spd * dt; clampHero(p); faceTo(hero, vx, vz, 12, dt);
    if (hero.curName !== 'Running_A') hero.play('Running_A', { fade: 0.15 });
    boltT -= dt; if (boltT < 0) { boltT = 0.22; particles.burst(p.x, 0.12, p.z, 2, { speed: 1.2, size: 0.35, life: 0.6, c0: 0x8a7a66, c1: 0x3a3028, grav: -0.5, up: 0.3 }); window.SFX && SFX.play('step'); }
  } else if (!heroLock && hero.curName === 'Running_A' && !hero.then) hero.play('Idle', { fade: 0.2 });
  if (walkOn && !heroLock && p.z <= SPOT[round] + 0.9) beginLock();
  if (heroLock && fightPos) { const dx = fightPos.x - p.x, dz = fightPos.z - p.z, l = Math.hypot(dx, dz); if (l > 0.06) { const s = Math.min(l, 6 * dt); p.x += dx / l * s; p.z += dz / l * s; if (hero.curName !== 'Running_A' && !hero.then) hero.play('Running_A', { fade: 0.15 }); faceTo(hero, dx, dz, 12, dt); }
    else { faceTo(hero, 1, 0, 10, dt); if (hero.curName === 'Running_A' && !hero.then) hero.play('Idle', { fade: 0.2 }); } }
}
function beginLock() {
  heroLock = true; walkOn = false; auto = null; fightPos = new V3(HERO_X[round], 0, SPOT[round]); setCam('fight');
  arrivedCb && arrivedCb();
}

// ---------- camera ----------
function setCam(mode) { camMode = mode; camRate = mode === 'walk' ? 4 : 2.4; }
function camTargets() {
  const r = Math.min(round, 4), hp = hero ? hero.root.position : new V3();
  if (camMode === 'pick') { camTP.set(0, 3.1, 91.5); camTL.set(0, 1.35, 80.8); }
  else if (camMode === 'walk') { camTP.set(hp.x * 0.5, 5.4, hp.z + 8.6); camTL.set(hp.x * 0.7, 0.8, hp.z - 2.6); }
  else if (camMode === 'fight' || camMode === 'loot') {
    const sz = SPOT[r], b = r === 4;
    if (camMode === 'loot') { camTP.set(2.2, 4.4, sz + 9.4); camTL.set(1.2, -0.1, sz); }
    else if (b) { camTP.set(0, 7.4, sz + 17.5); camTL.set(0.2, -0.7, sz - 0.5); }
    else { camTP.set(0, 4.9, sz + 9.8); camTL.set(0, -0.35, sz - 0.2); }
  } else if (camMode === 'report') { camTP.set(hp.x + 2.2, 2.3, hp.z + 6.2); camTL.set(hp.x, 1.1, hp.z); }
}
function updateCam(dt) {
  camTargets(); const k = 1 - Math.exp(-camRate * dt); camPos.lerp(camTP, k); camLook.lerp(camTL, k);
  camera.position.copy(camPos); if (shake > 0.001) { camera.position.x += rnd(-1, 1) * shake; camera.position.y += rnd(-1, 1) * shake * 0.7; shake *= Math.exp(-6 * dt); }
  camera.lookAt(camLook);
}

// ---------- effects ----------
function glowSprite(col, sz) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.set(sz, sz, 1); return s; }
function ringFx(x, y, z, col, r1, dur) { const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); rings.push({ m, t: 0, dur, r1 }); }
function headPos(a, k) { const b = a.bone(k || 'chest'); const v = new V3(); if (b) b.getWorldPosition(v); else a.root.getWorldPosition(v); return v; }
function shoot(from, to, col, col2, dur, done) { const s = glowSprite(col, 1.5), c = glowSprite(0xffffff, 0.6); scene.add(s); scene.add(c); projs.push({ s, c, from, to, t: 0, dur, col, col2, done }); }
function impact(pos, col, col2, n) { particles.burst(pos.x, pos.y, pos.z, n || 46, { speed: 7, size: 0.5, life: 0.9, c0: col2 || 0xffffff, c1: col, grav: 5 }); ringFx(pos.x, 0.12, pos.z, col, 3.2, 0.55); flash(pos, col, 90, 0.35); }
function flash(pos, col, intensity, dur) { fxLight.color.set(col); fxLight.position.copy(pos); fxLight.userData = { i: intensity, t: dur, d: dur }; }
function setAura(col) { aura.col = col; aura.on = true; auraLight.color.set(col); }
function clearAura() { aura.on = false; auraLight.intensity = 0; }

function updateFx(dt, t) {
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i]; p.t += dt; const k = Math.min(1, p.t / p.dur), e = k * k * (3 - 2 * k) * 0.35 + k * 0.65;
    const pos = new V3().lerpVectors(p.from, p.to, e); pos.y += Math.sin(k * Math.PI) * 1.2; p.s.position.copy(pos); p.c.position.copy(pos);
    const pulse = 1 + 0.25 * Math.sin(t * 40); p.s.scale.setScalar(1.5 * pulse); fxLight.color.set(p.col); fxLight.position.copy(pos); fxLight.intensity = 70; fxLight.userData = { i: 0, t: 0, d: 1, hold: true };
    for (let n = 0; n < 3; n++) particles.emit({ x: pos.x + rnd(-.1, .1), y: pos.y + rnd(-.1, .1), z: pos.z + rnd(-.1, .1), vx: rnd(-.5, .5), vy: rnd(-.3, .6), vz: rnd(-.5, .5), life: 0.5, s0: 0.45, s1: 0, c0: p.col2, c1: p.col, grav: 0, drag: 2 });
    if (k >= 1) { scene.remove(p.s); scene.remove(p.c); projs.splice(i, 1); fxLight.userData = { i: 0, t: 0, d: 1 }; p.done && p.done(); }
  }
  const fl = fxLight.userData; if (fl && !fl.hold) { if (fl.t > 0) { fl.t -= dt; fxLight.intensity = Math.max(0, fl.i * fl.t / fl.d); } else fxLight.intensity = 0; }
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t += dt; const k = r.t / r.dur; r.m.scale.setScalar(0.3 + (r.r1 - 0.3) * ease(Math.min(1, k))); r.m.material.opacity = 0.9 * (1 - k); if (k >= 1) { scene.remove(r.m); rings.splice(i, 1); } }
  for (let i = flyers.length - 1; i >= 0; i--) { const f = flyers[i]; f.t += dt; f.fn(f.t); if (f.t >= f.dur) { f.end && f.end(); flyers.splice(i, 1); } }
  // ambient dust + embers drifting through the torchlight
  if (Math.random() < 0.5 && hero && camMode !== 'pick') { const p = camLook; particles.emit({ x: p.x + rnd(-9, 9), y: rnd(0.3, 5), z: p.z + rnd(-12, 6), vx: rnd(-0.2, 0.2), vy: rnd(0.1, 0.5), vz: rnd(-0.2, 0.2), life: rnd(3, 5), s0: 0.16, s1: 0.1, c0: 0xffc88a, c1: 0xff7a30, grav: 0, drag: 0.1 }); }
  if (aura.on && hero && camMode !== 'pick') {
    const p = hero.root.position, a0 = t * 2.4; aura.t += dt;
    for (let k = 0; k < 2; k++) { const an = a0 + k * Math.PI + rnd(-0.2, 0.2), r = 0.95; particles.emit({ x: p.x + Math.cos(an) * r, y: rnd(0.1, 2.0), z: p.z + Math.sin(an) * r, vx: -Math.sin(an) * 1.1, vy: rnd(0.1, 0.9), vz: Math.cos(an) * 1.1, life: 0.9, s0: 0.28, s1: 0, c0: 0xffffff, c1: aura.col, grav: 0, drag: 0.2 }); }
    auraLight.position.set(p.x, 1.3, p.z); auraLight.intensity = 11 + Math.sin(t * 4) * 2;
  }
  // stones
  if (stones) { stones.t += dt; stones.list.forEach((s, i) => { s.mesh.position.y = 2.1 + Math.sin(stones.t * 2 + i * 2) * 0.12 + (s.lift || 0); s.mesh.rotation.y = Math.sin(stones.t * 0.8 + i) * 0.25; s.glow.material.opacity = 0.55 + 0.25 * Math.sin(stones.t * 3 + i); }); stones.tab.position.y = 4.1 + Math.sin(stones.t * 1.5) * 0.08; }
  if (chestObj) chestObj.update(dt, t);
  if (keyObj) { keyObj.g.rotation.y += dt * 2.2; keyObj.g.position.y = 0.55 + Math.sin(t * 2.6) * 0.08; if (Math.random() < 0.35) { const p = keyObj.g.position; particles.emit({ x: p.x + rnd(-.3, .3), y: p.y + rnd(-.2, .4), z: p.z + rnd(-.3, .3), vx: 0, vy: rnd(.3, 1), vz: 0, life: 0.8, s0: 0.28, s1: 0, c0: 0xffffff, c1: 0xffd24a, grav: 0, drag: 0.5 }); } }
}

// ---------- the public API ----------
const W = window.W = { ready: null, onProgress: null, onFrame: null, onArrive: null, fps: 0, bloom: true, THREE, scene, camera, ensureMonster,
  get hero() { return hero; }, get monster() { return monster; }, get camMode() { return camMode; }, get shakeLevel() { return shake; },
  project(v) { const p = v.clone().project(camera); return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight, behind: p.z > 1 }; },
  heroInfo: HEROES, gateNames: null,
  mode(m) { setCam(m); },
  spot(r) { return SPOT[r]; },
  clearAura() { clearAura(); },
  setAura(c) { setAura(c); },
  setHero(k) { addHero(k); },
  showStage(on) { hall.visible = !on; stage.visible = on; W.stage = on; W.stageHeroes.forEach(a => a.root.visible = on); if (on) { camPos.set(0, 3.1, 91.5); camLook.set(0, 1.35, 80.8); } },
  startWalk(r) { round = r; heroLock = false; walkOn = true; auto = null; fightPos = null; arrivedCb = () => W.onArrive && W.onArrive(); setCam('walk'); if (hero && hero.curName !== 'Idle') hero.play('Idle'); },
  autoWalk() { if (!walkOn) return false; auto = { x: HERO_X[round], z: SPOT[round] + 0.2 }; return true; },
  isWalking() { return walkOn; },
  placeHero(r, atFight) {
    round = r; heroLock = false; walkOn = false; auto = null;
    const p = hero.root.position; if (atFight) { p.set(HERO_X[r], 0, SPOT[r]); hero.root.rotation.y = hero.heading = Math.PI / 2; fightPos = new V3(HERO_X[r], 0, SPOT[r]); heroLock = true; }
    else { p.set(0, 0, r === 0 ? START_Z : SPOT[r - 1] - 1.5); hero.root.rotation.y = hero.heading = Math.PI; fightPos = null; }
    hero.play('Idle', { fade: 0 }); camPos.set(p.x * 0.5, 5.4, p.z + 8.6); camLook.set(p.x * 0.7, 0.8, p.z - 2.6);
  },
  hallState(r, bossDone) { gates.forEach((g, i) => { const o = i < r || (i === 4 && bossDone) ? 1 : 0; g.open = g.target = o; g.grp.position.y = o * 3.3; }); if (W._endGlow) W._endGlow.material.opacity = bossDone ? 0.9 : 0; },
  openGate(i) { const g = gates[i]; if (!g) return; g.target = 1; window.SFX && SFX.play('gate'); shake = Math.max(shake, 0.05); if (i === 4 && W._endGlow) W._tweenGlow = true; },
  resetRun() { gates.forEach(g => { g.open = g.target = 0; g.grp.position.y = 0; }); clearAura(); W.clearMonster(); W.hideStones(); W.hideChest(); W.hideKey(); if (W._endGlow) W._endGlow.material.opacity = 0; },
  tint(i) { tintLight.color.set(TINT[i]); tintLight.position.set(0, 4.2, SPOT[i] - 1); tintLight.intensity = i === 4 ? 110 : 38; tintLight.distance = i === 4 ? 44 : 30; },
  // ----- monsters
  async fightBegin(r, instant) {
    await ensureMonster(r); W.clearMonster(); monster = makeMonster(r); monIdx = r; monster.root.position.set(MON_X[r], 0, SPOT[r]); monster.root.rotation.y = -Math.PI / 2; monster.heading = -Math.PI / 2;
    scene.add(monster.root); monsterAlive = true; monster.root.visible = true; W.tint(r);
    if (instant) { monster.play('Idle_Combat', { fade: 0 }); return 0; }
    const d = monster.once('Spawn_Ground_Skeletons', { then: 'Idle_Combat', fade: 0 }); monster.spawnT = 0;
    window.SFX && SFX.play('spawn'); particles.burst(MON_X[r], 0.1, SPOT[r], 60, { speed: 3, size: 0.9, life: 1.4, c0: 0xb59a78, c1: 0x3b3028, grav: -0.3, up: 0.25 }); ringFx(MON_X[r], 0.12, SPOT[r], TINT[r], 3.4, 1.2);
    if (r === 4) { shake = 0.1; particles.burst(MON_X[r], 0.5, SPOT[r], 90, { speed: 6, size: 1.2, life: 1.8, c0: 0xff9a40, c1: 0x401000, grav: -0.5, up: 0.5 }); }
    return d;
  },
  clearMonster() { if (monster) { scene.remove(monster.root); monster = null; } monsterAlive = false; if (boss) boss = null; if (W._orb) { scene.remove(W._orb); W._orb = null; } },
  hasMonster() { return !!monster; },
  fxRight(done) {
    const h = HEROES[heroKey]; const d = hero.once(h.atk, { speed: 1.25 }); window.SFX && SFX.play('cast');
    const from = headPos(hero, 'handslotr'); from.x += 0.3; const to = headPos(monster, 'chest');
    setTimeout(() => { const f = headPos(hero, 'handslotr'); shoot(f, headPos(monster, 'chest'), h.col, h.col2, 0.5, () => {
      const p = headPos(monster, 'chest'); impact(p, h.col, h.col2, monster.cfg.boss ? 80 : 46); window.SFX && SFX.play('impact');
      monster.once(Math.random() < 0.5 ? 'Hit_A' : 'Hit_B', { speed: 1.1 }); knock(monster, 0.55);
      done && done(); }); }, h.release * 1000 / 1.25);
    return d;
  },
  fxMiss(done) {
    const mcfg = monster.cfg; const ad = monster.once(mcfg.atk, { speed: 1.15 }); window.SFX && SFX.play('miss');
    setTimeout(() => { hero.once(Math.random() < 0.5 ? 'Hit_A' : 'Hit_B', { speed: 1 }); knock(hero, -0.6); shake = 0.22; particles.burst(hero.root.position.x, 1.2, hero.root.position.z, 30, { speed: 5, size: 0.4, life: 0.7, c0: 0xffb080, c1: 0xff3030, grav: 4 }); done && done(); }, 520);
    return ad;
  },
  fxBlock() { hero.once('Block', { speed: 1.0 }); },
  fxJunk() { monster && monster.once('Cheer', { speed: 1.0 }); window.SFX && SFX.play('junk'); },
  fxTaunt() { monster && monster.once('Taunt', { speed: 1 }); },
  cheerHero() { hero && hero.once('Cheer', { speed: 1, stay: false }); },
  charge(n, total) {
    if (!monster) return; const k = n / total, c = headPos(monster, 'chest'); c.y += 0.6 * monster.cfg.scale * 0.5; c.x -= 1.5;
    if (!W._orb) { W._orb = glowSprite(0xff5a20, 1); scene.add(W._orb); }
    W._orb.position.copy(c); W._orb.scale.setScalar(1.2 + k * 6); W._orb.material.opacity = 0.55 + k * 0.45; W._orbK = k;
    window.SFX && SFX.play('charge', n); monster.once('Spellcast_Raise', { speed: 1.4 }); particles.burst(c.x, c.y, c.z, 24, { speed: 5, size: 0.5, life: 0.7, c0: 0xffe0a0, c1: 0xff4a10, grav: 0, drag: 4 }); shake = Math.max(shake, 0.04 + k * 0.06);
    const hp = fxLight; flash(c, 0xff6a20, 60 + k * 120, 0.5);
  },
  async fall(won, boss) {
    if (!monster) return; const m = monster;
    if (W._orb) { scene.remove(W._orb); W._orb = null; }
    if (won) {
      const d = m.once('Death_C_Skeletons', { stay: true, speed: 1 }); window.SFX && SFX.play('collapse'); shake = boss ? 0.3 : 0.12;
      const p = m.root.position; particles.burst(p.x, 1.2, p.z, boss ? 140 : 60, { speed: 6, size: 0.7, life: 1.3, c0: 0xf0e6c8, c1: 0x8a7a5a, grav: 7 }); ringFx(p.x, 0.12, p.z, 0xfff0c0, boss ? 7 : 4, 0.9);
      setTimeout(() => { let t0 = 0; flyers.push({ t: 0, dur: 1.5, fn: t => { m.setAlpha(1 - clamp(t / 1.4, 0, 1)); if (Math.random() < 0.8) particles.emit({ x: p.x + rnd(-1, 1) * m.cfg.scale, y: rnd(0.1, 1.2), z: p.z + rnd(-1, 1) * m.cfg.scale, vx: rnd(-.3, .3), vy: rnd(0.6, 1.8), vz: rnd(-.3, .3), life: 1, s0: 0.35, s1: 0, c0: 0xffffff, c1: 0xc8b98a, grav: -0.5, drag: 1 }); }, end: () => { if (monster === m) { scene.remove(m.root); monster = null; monsterAlive = false; } } }); }, Math.max(900, d * 1000 - 100));
    } else {
      // the monster slips away into the floor
      m.once('Taunt', { stay: false }); const p = m.root.position;
      setTimeout(() => { flyers.push({ t: 0, dur: 1.3, fn: t => { m.root.position.y = -ease(clamp(t / 1.2, 0, 1)) * 2.6; particles.emit({ x: p.x + rnd(-.6, .6), y: 0.1, z: p.z + rnd(-.6, .6), vx: rnd(-.5, .5), vy: rnd(1, 2), vz: rnd(-.5, .5), life: 0.8, s0: 0.5, s1: 0, c0: 0xb59a78, c1: 0x3b3028, grav: 2, drag: 1 }); }, end: () => { if (monster === m) { scene.remove(m.root); monster = null; monsterAlive = false; } } }); }, 900);
    }
  },
  bossRoar() { if (!monster) return; monster.once('Taunt', { speed: 0.9 }); window.SFX && SFX.play('roar'); shake = 0.35; const p = monster.root.position; ringFx(p.x, 0.12, p.z, 0xff6a20, 12, 1.1); particles.burst(p.x, 4, p.z, 120, { speed: 9, size: 0.9, life: 1.6, c0: 0xffd080, c1: 0xff3a00, grav: 2 }); if (W._orb) { scene.remove(W._orb); W._orb = null; } flash(new V3(p.x, 3, p.z), 0xff5a20, 220, 0.8); },
  // ----- traitor stones
  showStones(claim, kind) {
    W.hideStones(); const r = Math.min(round, 4), sz = SPOT[r], list = []; const grp = new THREE.Group(); grp.position.set(0, 0, sz); scene.add(grp);
    const mk = (label, x, col) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), new THREE.MeshStandardMaterial({ color: 0x3a3a48, roughness: 0.55, metalness: 0.1, flatShading: true, emissive: col, emissiveIntensity: 0.25 })); m.scale.set(1, 1.35, 0.8); m.position.set(x, 2.1, 0.5); m.castShadow = true;
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#' + new THREE.Color(col).getHexString(); g.font = '900 86px Bungee, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#' + new THREE.Color(col).getHexString(); g.shadowBlur = 28; g.fillText(label, 256, 128);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); pl.position.set(0, 0.1, 1.05); pl.scale.set(1, 0.74, 1); m.add(pl);
      const gl = glowSprite(col, 4.2); gl.position.set(0, 0, 0.2); m.add(gl); m.userData.stone = label; grp.add(m); return { mesh: m, glow: gl, label, col }; };
    list.push(mk('TRUE', -1.5, 0x4dffb0)); list.push(mk('TRAITOR!', 1.5, 0xff5a7a));
    // claim tablet
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 300; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const tab = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.82), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); tab.position.set(0, 4.1, 0.5); grp.add(tab);
    stones = { grp, list, tab, tex, cv, t: 0 }; W.setClaim(claim, kind); return stones;
  },
  setClaim(text, sub) {
    if (!stones) return; const g = stones.cv.getContext('2d'), w = 1024, h = 300; g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(16,12,28,0.86)'; g.strokeStyle = '#ffc34a'; g.lineWidth = 8; const rr = (x, y, ww, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath(); };
    rr(8, 8, w - 16, h - 16, 36); g.fill(); g.stroke();
    g.textAlign = 'center'; g.fillStyle = '#ffc34a'; g.font = '700 34px Nunito, Arial, sans-serif'; g.fillText('THE TUTOR SAYS', w / 2, 62);
    g.fillStyle = '#fff6e0'; let fs = 92; g.font = '900 ' + fs + 'px Nunito, Arial, sans-serif'; while (g.measureText(text).width > w - 90 && fs > 36) { fs -= 4; g.font = '900 ' + fs + 'px Nunito, Arial, sans-serif'; } g.fillText(text, w / 2, 160 + (sub ? 0 : 20));
    if (sub) { g.fillStyle = '#b9b2d6'; g.font = '700 40px Nunito, Arial, sans-serif'; g.fillText(sub, w / 2, 236); }
    stones.tex.needsUpdate = true;
  },
  stoneAnswer(correctLabel, shatter) {
    if (!stones) return; stones.list.forEach(s => { if (s.label === correctLabel) { s.lift = 0.5; s.mesh.material.emissiveIntensity = 1.6; flash(s.mesh.getWorldPosition(new V3()), s.col, 80, 0.5); } });
    if (shatter) { const s = stones.list[1], p = s.mesh.getWorldPosition(new V3()); particles.burst(p.x, p.y, p.z, 90, { speed: 7, size: 0.5, life: 1.1, c0: 0xffd0d8, c1: 0xff3a5a, grav: 9 }); ringFx(p.x, p.y, p.z, 0xff5a7a, 3, 0.6); s.mesh.visible = false; window.SFX && SFX.play('shatter'); shake = 0.16; }
  },
  hideStones() { if (stones) { scene.remove(stones.grp); stones = null; } },
  stoneAt(ndc) { if (!stones) return null; const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera); const hits = ray.intersectObjects(stones.list.filter(s => s.mesh.visible).map(s => s.mesh), true); if (!hits.length) return null; let o = hits[0].object; while (o && !o.userData.stone) o = o.parent; return o ? o.userData.stone : null; },
  // ----- chest, relic, key
  showChest(tier) {
    W.hideChest(); const r = Math.min(round, 4), g = clonePiece(tier === 2 ? 'chest_gold' : 'chest'); g.scale.setScalar(1.25);
    const grp = new THREE.Group(); grp.add(g); grp.position.set(r === 4 ? 1.5 : 1.2, 0, SPOT[r] + 0.5); grp.rotation.y = -0.35; scene.add(grp);
    let lid = null; g.traverse(o => { if (o.name === 'chest_lid') lid = o; });
    const beam = glowSprite(TINT[r], 4); beam.position.set(0, 1.2, 0); grp.add(beam);
    const o = { grp, lid, beam, open: 0, target: 0, t: 0, orb: null, update(dt, t) { this.t += dt; this.open += (this.target - this.open) * (1 - Math.exp(-6 * dt)); if (this.lid) this.lid.rotation.x = -this.open * 1.9; beam.material.opacity = 0.4 + 0.3 * Math.sin(t * 3) + this.open * 0.6; beam.scale.setScalar(3 + this.open * 4); if (this.t < 0.9) grp.position.y = (1 - ease(this.t / 0.9)) * 7 ; else grp.position.y = 0; } };
    chestObj = o; o.t = 0; window.SFX && SFX.play('rise'); setTimeout(() => { if (chestObj === o) { particles.burst(grp.position.x, 0.2, grp.position.z, 40, { speed: 4, size: 0.7, life: 1.0, c0: 0xb59a78, c1: 0x3b3028, grav: -0.3, up: 0.3 }); shake = 0.1; } }, 880);
  },
  openChest(col, emoji, done) {
    const c = chestObj; if (!c) { done && done(); return; } c.target = 1; window.SFX && SFX.play('chest'); const p = c.grp.position, h = hero.root.position;
    particles.burst(p.x, 1.2, p.z, 80, { speed: 5, size: 0.5, life: 1.2, c0: 0xffffff, c1: col, grav: 1 }); flash(new V3(p.x, 1.5, p.z), col, 120, 0.9);
    const orb = glowSprite(col, 1.7); orb.position.set(p.x, 1.2, p.z); scene.add(orb); const sy = 1.2, ex = h.x, ez = h.z;
    flyers.push({ t: 0, dur: 1.8, fn: t => { const k = clamp(t / 1.8, 0, 1); if (k < 0.45) { orb.position.set(p.x, sy + ease(k / 0.45) * 1.8, p.z); } else { const q = ease((k - 0.45) / 0.55); orb.position.set(p.x + (ex - p.x) * q, 3 - q * 1.8, p.z + (ez - p.z) * q); } orb.scale.setScalar(1.7 * (1 + Math.sin(t * 20) * 0.15)); particles.emit({ x: orb.position.x, y: orb.position.y, z: orb.position.z, vx: rnd(-.4, .4), vy: rnd(-.2, .4), vz: rnd(-.4, .4), life: 0.6, s0: 0.4, s1: 0, c0: 0xffffff, c1: col, grav: 0, drag: 1 }); },
      end: () => { scene.remove(orb); setAura(col); impact(new V3(h.x, 1.2, h.z), col, 0xffffff, 60); hero.once('Cheer', { speed: 1.2 }); done && done(); setTimeout(() => W.hideChest(), 1800); } });
  },
  hideChest() { if (chestObj) { scene.remove(chestObj.grp); chestObj = null; } },
  showKey(x, z) {
    W.hideKey(); const g = clonePiece('key'); g.scale.setScalar(1.4); const grp = new THREE.Group(); grp.add(g); g.position.x = -0.3; grp.position.set(x, 0.55, z); scene.add(grp);
    const gl = glowSprite(0xffd24a, 1.8); gl.position.y = 0.1; grp.add(gl); keyObj = { g: grp, x, z };
  },
  hideKey() { if (keyObj) { scene.remove(keyObj.g); keyObj = null; } },
  keyGrab() { if (!keyObj) return; const p = keyObj.g.position; particles.burst(p.x, p.y, p.z, 50, { speed: 4, size: 0.4, life: 0.9, c0: 0xffffff, c1: 0xffd24a, grav: 3 }); window.SFX && SFX.play('key'); W.hideKey(); },
  keyScreen() { if (!keyObj) return null; const p = keyObj.g.position.clone(); p.y += 0.1; return W.project(p); },
  shake(a) { shake = Math.max(shake, a); },
  // pick stage: four heroes standing on a lit dais
  stageHeroes: [],
  heroScreenX() { return W.stageHeroes.map(a => W.project(new V3(a.root.position.x, 0, a.root.position.z))); },
  pickHighlight(i) { W.stageHeroes.forEach((a, j) => { a.targetZ = j === i ? 80 + 2.6 : 80 + 0.2; if (j === i) { a.once('Cheer', { speed: 1.1 }); } }); },
  pulseStage() { }
};

// ---------- boot ----------
async function boot() {
  resize(); buildComposer();
  await Promise.all(DUNGEON.map(DUN)).then(a => DUNGEON.forEach((n, i) => G[n] = a[i]));
  buildHall(); buildStage(); hall.visible = false;
  const keys4 = ['Knight', 'Mage', 'Rogue', 'Barbarian']; const gl = await Promise.all(keys4.map(CH)); keys4.forEach((k, i) => heroGltf[k] = gl[i]);
  keys4.forEach((k, i) => { const a = makeHero(k, heroGltf[k]); a.root.position.set(-5.4 + i * 3.6, 0.45, 80 + 0.2); a.root.rotation.y = a.heading = 0; a.targetZ = 80.2; scene.add(a.root); W.stageHeroes.push(a); a.mixer.setTime(i * 0.37); });
  W.stage = true; stage.visible = true; hall.visible = false;
  // warm the monsters in the background so the first fight does not wait
  setTimeout(() => { [0, 1, 2, 3, 4].reduce((p, i) => p.then(() => ensureMonster(i)), Promise.resolve()); }, 300);
}
W.ready = boot();
W.hideStageHeroes = () => { W.stageHeroes.forEach(a => scene.remove(a.root)); W.stageHeroes.length = 0; };
function knock(a, d) { const base = a.root.position.x; const dirx = d; let t0 = 0; flyers.push({ t: 0, dur: 0.5, fn: t => { const k = t / 0.5; a.root.position.x = (a.knockBase == null ? (a.knockBase = base) : a.knockBase) + dirx * Math.sin(k * Math.PI) * 0.7; }, end: () => { a.root.position.x = a.knockBase; a.knockBase = null; } }); }

// ---------- input ----------
const kc = e => e.code || (/^Arrow/.test(e.key) ? e.key : (e.key.length === 1 ? 'Key' + e.key.toUpperCase() : e.key));
addEventListener('keydown', e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; const c = kc(e); keys[c] = true; if (/^Arrow/.test(c) && walkOn) e.preventDefault(); });
addEventListener('keyup', e => { keys[kc(e)] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
canvas.addEventListener('pointerdown', e => {
  window.SFX && SFX.init();
  const ndc = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (stones) { const s = W.stoneAt(ndc); if (s && W.onStone) { W.onStone(s); return; } }
  if (walkOn && !heroLock) { const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera); const pt = new V3(); if (ray.ray.intersectPlane(new THREE.Plane(new V3(0, 1, 0), 0), pt)) { auto = { x: clamp(pt.x, -4.2, 4.2), z: Math.max(pt.z, SPOT[round] + 0.2) }; } }
});

// ---------- frame loop ----------
const clock = new THREE.Clock(); let T = 0, fAcc = 0, fN = 0, fpsT = 0, lowT = 0, fpsEl = null;
if (/[?&]fps=1/.test(location.search)) { fpsEl = document.createElement('div'); fpsEl.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99;font:700 14px monospace;color:#9f9;background:#0008;padding:3px 7px;border-radius:6px;pointer-events:none'; document.body.appendChild(fpsEl); }
const lampSpot = new V3();
function frame() {
  requestAnimationFrame(frame); const dt = Math.min(clock.getDelta(), 0.05); T += dt;
  if (W.stage) {
    // pick stage animation
    W.stageHeroes.forEach(a => { a.root.position.z += (a.targetZ - a.root.position.z) * (1 - Math.exp(-4 * dt)); a.update(dt); });
    if (stage.userData.fl) stage.userData.fl.forEach((s, i) => s.scale.setScalar(1.3 + 0.35 * Math.sin(T * 9 + i * 1.7)));
  }
  if (hero) hero.update(dt); if (monster) monster.update(dt);
  updateHero(dt); updateCam(dt); updateFx(dt, T);
  // torch lights follow the nearest torches
  const focus = camMode === 'pick' ? new V3(0, 0, 80) : (hero ? hero.root.position : lampSpot);
  const spots = camMode === 'pick' ? stageTorchSpots : torchSpots;
  const sorted = spots.slice().sort((a, b) => a.distanceToSquared(focus) - b.distanceToSquared(focus));
  torchLights.forEach((l, i) => { const s = sorted[i]; if (s) { if (l.position.y < -40) l.position.copy(s); l.position.lerp(s, 1 - Math.exp(-6 * dt)); } l.intensity = (camMode === 'pick' ? 14 : 15) + Math.sin(T * 8 + i * 2.2) * 2.5 + Math.sin(T * 21 + i) * 1.5; });
  flickerFlames(T); setSun(focus);
  if (camMode === 'pick') { tintLight.color.set(0xffe2b8); tintLight.position.set(0, 4.5, 88); tintLight.intensity = 55; tintLight.distance = 20; }
  if (W._tweenGlow && W._endGlow) { W._endGlow.material.opacity = Math.min(0.95, W._endGlow.material.opacity + dt * 0.5); }
  gates.forEach(g => { if (g.open !== g.target) { g.open = Math.min(g.target, g.open + dt / 2.2); g.grp.position.y = ease(g.open) * 3.3 + Math.sin(g.open * 60) * 0.02 * (g.open < 1 ? 1 : 0); } });
  if (rings.length === 0) { /* nothing */ }
  particles.update(dt, renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))));
  if (W.onFrame) W.onFrame(dt);
  if (composer && W.bloom) composer.render(dt); else renderer.render(scene, camera);
  // fps counter and automatic quality drop
  fAcc += dt; fN++; if (fAcc >= 0.5) { W.fps = fN / fAcc; if (fpsEl) fpsEl.textContent = W.fps.toFixed(0) + ' fps' + (W.bloom ? ' bloom' : '') + ' calls ' + renderer.info.render.calls; fAcc = 0; fN = 0; }
  fpsT += dt; if (W.fps) { if (W.fps < 40) lowT += dt; else lowT = 0; if (lowT > 3 && W.bloom && !/[?&]bloom=keep/.test(location.search)) { W.bloom = false; W.bloomDropped = true; console.info('bloom dropped, fps', W.fps.toFixed(1)); } }
}
requestAnimationFrame(frame);
