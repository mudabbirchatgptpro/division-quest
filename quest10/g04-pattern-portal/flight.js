// FLIGHT LAYER: Parker pilots a voxel ship through space between question encounters.
// WASD/arrows steer, SPACE boosts (and dives into answer gates). Rings = gems, Grumble Rocks and
// Bloblings are hazards (boost into a Blobling to send it home). Forgiving: no game over, only
// shield pips and a checkpoint respawn. Rule gates: steer into the lane with the right answer.
import * as THREE from 'three';
import * as S from './scene.js';
import { sfx } from './audio.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const rand = Math.random;
const XMAX = 7.5, YMIN = 1.3, YMAX = 8.6, SPAWN_Z = -135;

let scene, camera, glow, root, ship, heroHead, rolfTail, rolfHead, flames = [], rival, rivalHead, light;
let paused = () => false, hooks = {}, coreFar;
function disposeTree(g) { g.traverse((o) => { if (o.geometry && o.geometry !== BOX && o.geometry !== RING) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); }); }
const keys = {};
const F = {
  active: false, x: 0, y: 4, vx: 0, vy: 0, roll: 0, boost: 0, boostCd: 0, inv: 0, shield: 3, speed: 20, t: 0,
  objs: [], mode: 'idle', burstT: 0, burstLen: 0, spawnT: 0, boss: false, ringCombo: 0, moved: false, auto: null,
  gates: null, dock: null, resolve: null, cp: false, tutorial: true, rivalT: 0, celebrate: 0,
};
const mats = {};
const lam = (c, e) => { const k = c + (e || ''); if (!mats[k]) mats[k] = new THREE.MeshLambertMaterial({ color: c, emissive: e || '#000000', emissiveIntensity: e ? 0.6 : 0 }); return mats[k]; };
const BOX = new THREE.BoxGeometry(1, 1, 1);
function vox(g, w, h, d, x, y, z, c, e) { const m = new THREE.Mesh(BOX, lam(c, e)); m.scale.set(w, h, d); m.position.set(x, y, z); g.add(m); return m; }
function glowSprite(color, s, op = 0.8) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.set(s, s, 1); return sp; }

// ---------- characters ----------
function buildHeroHead() {
  // Parker's pilot avatar (original): orange spiky hair, teal goggles, yellow headphones, purple hoodie
  const h = new THREE.Group();
  vox(h, 0.62, 0.6, 0.6, 0, 0, 0, '#f1c08f');
  vox(h, 0.66, 0.2, 0.64, 0, 0.3, 0, '#ff8a2b'); vox(h, 0.18, 0.18, 0.18, -0.18, 0.46, 0.05, '#ff8a2b'); vox(h, 0.18, 0.22, 0.18, 0.12, 0.48, -0.1, '#ff8a2b'); vox(h, 0.16, 0.16, 0.16, 0.26, 0.42, 0.18, '#e06a10');
  vox(h, 0.66, 0.42, 0.18, 0, 0.08, 0.26, '#ff8a2b'); // back of head hair
  vox(h, 0.7, 0.1, 0.7, 0, 0.16, 0, '#0a6a80'); vox(h, 0.2, 0.14, 0.06, -0.15, 0.17, -0.33, '#19f0ff', '#19f0ff'); vox(h, 0.2, 0.14, 0.06, 0.15, 0.17, -0.33, '#19f0ff', '#19f0ff');
  vox(h, 0.12, 0.26, 0.26, -0.36, -0.02, 0, '#ffd23f'); vox(h, 0.12, 0.26, 0.26, 0.36, -0.02, 0, '#ffd23f'); vox(h, 0.76, 0.06, 0.1, 0, 0.36, 0, '#ffd23f');
  // face (front = -z): eyes + grin, visible when he turns to the camera
  vox(h, 0.1, 0.12, 0.04, -0.13, -0.02, -0.31, '#ffffff'); vox(h, 0.1, 0.12, 0.04, 0.13, -0.02, -0.31, '#ffffff');
  vox(h, 0.05, 0.08, 0.05, -0.11, -0.03, -0.33, '#1b2a6b'); vox(h, 0.05, 0.08, 0.05, 0.11, -0.03, -0.33, '#1b2a6b');
  vox(h, 0.26, 0.06, 0.04, 0, -0.18, -0.31, '#7a2d2d');
  return h;
}
function buildShip() {
  const g = new THREE.Group();
  vox(g, 1.3, 0.55, 2.4, 0, 0, 0, '#e9ecff'); vox(g, 0.9, 0.42, 0.8, 0, -0.02, -1.5, '#c9d0ff'); vox(g, 0.5, 0.3, 0.4, 0, -0.04, -2.05, '#ff2bd6', '#ff2bd6');
  vox(g, 3.4, 0.14, 1.0, 0, -0.08, 0.35, '#5b2bd6'); vox(g, 0.5, 0.5, 0.9, -1.75, 0.05, 0.5, '#19f0ff', '#0a5f80'); vox(g, 0.5, 0.5, 0.9, 1.75, 0.05, 0.5, '#19f0ff', '#0a5f80');
  vox(g, 0.12, 0.6, 0.6, -1.75, 0.5, 0.7, '#5b2bd6'); vox(g, 0.12, 0.6, 0.6, 1.75, 0.5, 0.7, '#5b2bd6'); vox(g, 1.34, 0.1, 2.44, 0, 0.3, 0, '#ff2bd6', '#ff2bd6');
  vox(g, 0.6, 0.3, 0.2, -0.36, -0.05, 1.25, '#333355'); vox(g, 0.6, 0.3, 0.2, 0.36, -0.05, 1.25, '#333355');
  // pilot body + head
  vox(g, 0.6, 0.45, 0.45, 0, 0.45, -0.25, '#7b3cff'); vox(g, 0.62, 0.1, 0.47, 0, 0.6, -0.25, '#ffd23f');
  heroHead = buildHeroHead(); heroHead.position.set(0, 1.0, -0.25); g.add(heroHead);
  // Rolf the cat rides on the tail, in his bubble helmet
  const r = new THREE.Group(); r.position.set(0, 0.55, 0.75); g.add(r);
  vox(r, 0.42, 0.3, 0.55, 0, 0, 0, '#8a8f99');
  rolfHead = new THREE.Group(); rolfHead.position.set(0, 0.3, -0.18); r.add(rolfHead);
  vox(rolfHead, 0.4, 0.34, 0.34, 0, 0, 0, '#8a8f99'); vox(rolfHead, 0.1, 0.14, 0.08, -0.13, 0.22, 0, '#8a8f99'); vox(rolfHead, 0.1, 0.14, 0.08, 0.13, 0.22, 0, '#8a8f99');
  vox(rolfHead, 0.06, 0.08, 0.04, -0.13, 0.22, 0.05, '#f2a6b5');
  const bub = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.18, depthWrite: false })); rolfHead.add(bub);
  rolfTail = new THREE.Group(); rolfTail.position.set(0, 0.05, 0.28); r.add(rolfTail); vox(rolfTail, 0.1, 0.1, 0.45, 0, 0.12, 0.18, '#7d828c'); rolfTail.rotation.x = -0.7;
  // engine flames
  [-0.36, 0.36].forEach((x) => { const f = glowSprite('#ff9a3c', 0.9, 0.95); f.position.set(x, -0.05, 1.45); g.add(f); flames.push(f); });
  [-1.75, 1.75].forEach((x) => { const f = glowSprite('#19f0ff', 0.7, 0.8); f.position.set(x, 0.05, 1.05); g.add(f); flames.push(f); });
  return g;
}
function buildRival() {
  // Mr. Mudabbir's gold teacher-cruiser: square glasses, bow tie, mustache, very proud of himself
  const g = new THREE.Group();
  vox(g, 1.1, 0.5, 2.0, 0, 0, 0, '#ffb000'); vox(g, 2.6, 0.12, 0.8, 0, -0.06, 0.3, '#c46a00'); vox(g, 0.8, 0.36, 0.6, 0, -0.04, -1.25, '#ffd76a');
  vox(g, 0.16, 0.6, 0.6, 0, 0.4, 0.85, '#c46a00');
  vox(g, 0.55, 0.4, 0.4, 0, 0.42, -0.2, '#2a2f6b'); vox(g, 0.18, 0.12, 0.06, 0, 0.6, -0.42, '#ff1e56');
  const h = new THREE.Group(); h.position.set(0, 0.92, -0.2); g.add(h); rivalHead = h;
  vox(h, 0.56, 0.56, 0.56, 0, 0, 0, '#c88a5a'); vox(h, 0.6, 0.16, 0.6, 0, 0.28, 0, '#1a1a1a'); vox(h, 0.6, 0.3, 0.12, 0, 0.12, 0.26, '#1a1a1a');
  vox(h, 0.2, 0.14, 0.04, -0.14, 0.04, -0.3, '#ffffff'); vox(h, 0.2, 0.14, 0.04, 0.14, 0.04, -0.3, '#ffffff'); vox(h, 0.58, 0.04, 0.05, 0, 0.1, -0.31, '#111111');
  vox(h, 0.34, 0.07, 0.05, 0, -0.12, -0.3, '#1a1a1a');
  const f = glowSprite('#ffd23f', 1.1, 0.9); f.position.set(0, 0, 1.2); g.add(f); g.userData.flame = f;
  return g;
}
function grumbleRock(boss) {
  const g = new THREE.Group(); const c = boss ? '#5a0018' : pickOne(['#6b4a8c', '#7a5236', '#4a5a7a']); const c2 = boss ? '#ff0040' : '#3a2a50';
  vox(g, 1.6, 1.4, 1.4, 0, 0, 0, c); vox(g, 0.8, 0.7, 0.8, 0.7, 0.55, 0.2, c); vox(g, 0.7, 0.6, 0.7, -0.75, -0.4, 0.1, c2, boss ? '#ff0040' : null); vox(g, 0.6, 0.5, 0.6, 0.2, -0.75, -0.3, c);
  // grumpy face toward the player (+z)
  vox(g, 0.36, 0.3, 0.1, -0.35, 0.18, 0.72, '#ffffff'); vox(g, 0.36, 0.3, 0.1, 0.35, 0.18, 0.72, '#ffffff');
  vox(g, 0.14, 0.18, 0.1, -0.3, 0.14, 0.76, '#111111'); vox(g, 0.14, 0.18, 0.1, 0.3, 0.14, 0.76, '#111111');
  const b1 = vox(g, 0.46, 0.1, 0.1, -0.35, 0.4, 0.76, '#111111'); b1.rotation.z = -0.4; const b2 = vox(g, 0.46, 0.1, 0.1, 0.35, 0.4, 0.76, '#111111'); b2.rotation.z = 0.4;
  vox(g, 0.5, 0.08, 0.1, 0, -0.3, 0.76, '#111111');
  if (boss) g.add(glowSprite('#ff0040', 4, 0.5));
  return g;
}
function blobling() {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body); g.userData.body = body;
  const c = pickOne(['#5dff8a', '#ff7be6', '#ffd23f']);
  const m = new THREE.Mesh(BOX, new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, transparent: true, opacity: 0.88 })); m.scale.set(1.3, 1.1, 1.1); body.add(m);
  vox(body, 0.5, 0.5, 0.1, 0, 0.12, 0.56, '#ffffff'); vox(body, 0.22, 0.26, 0.1, 0.06, 0.08, 0.6, '#111111'); vox(body, 0.3, 0.12, 0.1, 0, -0.3, 0.56, '#7a1a3a');
  vox(body, 0.12, 0.3, 0.12, 0, 0.7, 0, c); vox(body, 0.2, 0.2, 0.2, 0, 0.9, 0, '#ffffff', '#ffffff');
  return g;
}
const pickOne = (a) => a[Math.floor(rand() * a.length)];
const RING = new THREE.TorusGeometry(1.25, 0.16, 8, 32);
function ring(color) { const g = new THREE.Group(); const t = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color })); g.add(t); g.add(glowSprite(color, 3.4, 0.35)); return g; }
function textTex(txt, color, badge) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = 'rgba(6,0,24,.82)'; x.beginPath(); x.roundRect(8, 40, 496, 176, 40); x.fill(); x.lineWidth = 10; x.strokeStyle = color; x.stroke();
  let fs = 120; x.font = `900 ${fs}px "Arial Rounded MT Bold", Arial, sans-serif`; while (x.measureText(txt).width > 380 && fs > 40) { fs -= 6; x.font = `900 ${fs}px "Arial Rounded MT Bold", Arial, sans-serif`; }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = '#000'; x.strokeText(txt, 280, 130); x.fillStyle = '#fff'; x.fillText(txt, 280, 130);
  if (badge) { x.fillStyle = color; x.beginPath(); x.arc(58, 52, 46, 0, 7); x.fill(); x.fillStyle = '#12002b'; x.font = '900 60px Arial'; x.fillText(badge, 58, 56); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function gate(label, color, n) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.2, 10, 40), new THREE.MeshBasicMaterial({ color })));
  const disk = new THREE.Mesh(new THREE.CircleGeometry(1.85, 36), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })); g.add(disk);
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), new THREE.MeshBasicMaterial({ map: textTex(label, color, String(n)), transparent: true, depthWrite: false })); lab.position.z = 0.05; g.add(lab);
  const gl = glowSprite(color, 7, 0.35); gl.position.z = -0.3; g.add(gl); g.userData = { disk, gl, lab };
  return g;
}

// ---------- comm portraits (2D pixel faces with expressions) ----------
const commEl = el('div', 'comm hidden', '<canvas width="96" height="96"></canvas><div><b class="cn"></b><div class="ct"></div></div>');
let commT = 0;
function face(who, ex) {
  const cv = commEl.querySelector('canvas'), g = cv.getContext('2d'); g.clearRect(0, 0, 96, 96);
  const p = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x * 8, y * 8, w * 8, h * 8); };
  if (who === 'parker') {
    p(0, 0, 12, 12, '#1d0b3a'); p(2, 2, 8, 9, '#f1c08f'); p(1, 0, 10, 3, '#ff8a2b'); p(2, 0, 2, 1, '#1d0b3a'); p(7, 0, 1, 1, '#1d0b3a'); p(1, 3, 1, 2, '#ff8a2b'); p(10, 3, 1, 2, '#ff8a2b');
    p(2, 2, 3, 2, '#0a6a80'); p(7, 2, 3, 2, '#0a6a80'); p(3, 2, 1, 1, '#19f0ff'); p(8, 2, 1, 1, '#19f0ff'); p(5, 2, 2, 1, '#0a6a80');
    p(0, 4, 2, 4, '#ffd23f'); p(10, 4, 2, 4, '#ffd23f'); p(2, 11, 8, 1, '#7b3cff');
    if (ex === 'happy') { p(3, 5, 2, 1, '#1b2a6b'); p(7, 5, 2, 1, '#1b2a6b'); p(3, 8, 6, 1, '#7a2d2d'); p(3, 7, 1, 1, '#7a2d2d'); p(8, 7, 1, 1, '#7a2d2d'); }
    else if (ex === 'ouch') { p(3, 5, 1, 1, '#1b2a6b'); p(4, 6, 1, 1, '#1b2a6b'); p(8, 5, 1, 1, '#1b2a6b'); p(7, 6, 1, 1, '#1b2a6b'); p(4, 8, 4, 1, '#7a2d2d'); p(5, 9, 2, 1, '#7a2d2d'); }
    else if (ex === 'wow') { p(3, 5, 2, 2, '#fff'); p(7, 5, 2, 2, '#fff'); p(4, 6, 1, 1, '#1b2a6b'); p(7, 6, 1, 1, '#1b2a6b'); p(5, 8, 2, 2, '#7a2d2d'); }
    else { p(3, 5, 2, 2, '#fff'); p(7, 5, 2, 2, '#fff'); p(4, 5, 1, 2, '#1b2a6b'); p(8, 5, 1, 2, '#1b2a6b'); p(3, 4, 2, 1, '#c0703a'); p(7, 4, 2, 1, '#c0703a'); p(4, 8, 4, 1, '#7a2d2d'); p(8, 7, 1, 1, '#7a2d2d'); }
  } else if (who === 'rolf') {
    p(0, 0, 12, 12, '#160a2e'); p(2, 1, 2, 3, '#8a8f99'); p(8, 1, 2, 3, '#8a8f99'); p(3, 2, 1, 1, '#f2a6b5'); p(8, 2, 1, 1, '#f2a6b5');
    p(1, 3, 10, 8, '#8a8f99'); p(4, 3, 1, 2, '#5c6069'); p(7, 3, 1, 2, '#5c6069'); p(5, 8, 2, 1, '#f2a6b5');
    if (ex === 'happy') { p(3, 6, 2, 1, '#2a2a2a'); p(7, 6, 2, 1, '#2a2a2a'); } else { p(3, 5, 2, 2, '#b6ff6a'); p(7, 5, 2, 2, '#b6ff6a'); p(4, 5, 1, 2, '#111'); p(7, 5, 1, 2, '#111'); }
    p(4, 9, 1, 1, '#333'); p(7, 9, 1, 1, '#333'); g.strokeStyle = 'rgba(190,230,255,.7)'; g.lineWidth = 4; g.beginPath(); g.arc(48, 52, 44, 0, 7); g.stroke();
  } else if (who === 'mud') {
    p(0, 0, 12, 12, '#2a1400'); p(2, 2, 8, 9, '#c88a5a'); p(2, 1, 8, 2, '#1a1a1a'); p(1, 2, 1, 3, '#1a1a1a'); p(10, 2, 1, 3, '#1a1a1a');
    p(2, 4, 3, 3, '#111'); p(7, 4, 3, 3, '#111'); p(3, 5, 1, 1, '#fff'); p(8, 5, 1, 1, '#fff'); p(5, 5, 2, 1, '#111');
    if (ex === 'wow') { p(3, 4, 2, 2, '#fff'); p(8, 4, 1, 2, '#fff'); p(5, 8, 2, 2, '#5a1010'); } else { p(3, 5, 2, 1, '#fff'); p(8, 5, 1, 1, '#fff'); }
    p(3, 7, 6, 1, '#1a1a1a'); if (ex !== 'wow') { p(4, 9, 4, 1, '#5a1010'); p(8, 8, 1, 1, '#5a1010'); }
    p(4, 11, 4, 1, '#ff1e56'); p(5, 11, 2, 1, '#b8002f');
  } else if (who === 'blob') {
    p(0, 0, 12, 12, '#002a14'); p(1, 2, 10, 9, '#5dff8a'); p(5, 0, 2, 2, '#5dff8a'); p(5, 0, 2, 1, '#fff'); p(4, 4, 4, 3, '#fff'); p(5, 5, 2, 2, '#111'); p(4, 8, 4, 1, '#7a1a3a');
  }
}
export function say(who, ex, text, ms = 2600) {
  const NAMES = { parker: 'PARKER', rolf: 'ROLF', mud: 'MR. MUDABBIR', blob: 'BLOBLING' };
  face(who, ex); commEl.querySelector('.cn').textContent = NAMES[who]; commEl.querySelector('.ct').textContent = text;
  commEl.className = 'comm ' + who; void commEl.offsetWidth; commEl.classList.add('pop');
  clearTimeout(commT); commT = setTimeout(() => commEl.classList.add('hidden'), ms);
}

// ---------- HUD ----------
const hudEl = el('div', 'flyhud hidden', `<div class="fh-row"><div class="fh-shield"></div><div class="fh-prog"><div></div></div><div class="fh-rings">◯ <b>0</b></div><div class="fh-boost">BOOST</div></div>`);
const tutEl = el('div', 'flytut hidden', `<div class="kc"><span>W</span><span>A</span><span>S</span><span>D</span></div><div>or <span class="kc1">← ↑ → ↓</span> to fly</div><div><span class="kc1 wide">SPACE</span> = boost</div><div class="small">Fly through rings for gems · dodge the Grumble Rocks · boost into Bloblings to send them home</div>`);
const msgEl = el('div', 'flymsg hidden');
let msgT = 0;
export function msg(html, color = '#fff', ms = 1600) { msgEl.innerHTML = html; msgEl.style.color = color; msgEl.className = 'flymsg'; void msgEl.offsetWidth; msgEl.classList.add('pop'); clearTimeout(msgT); msgT = setTimeout(() => msgEl.classList.add('hidden'), ms); }
function hudUpd() {
  hudEl.querySelector('.fh-shield').innerHTML = [0, 1, 2].map((i) => `<i class="${i < F.shield ? 'on' : ''}"></i>`).join('');
  hudEl.querySelector('.fh-prog div').style.width = (F.mode === 'burst' ? Math.min(1, F.burstT / F.burstLen) * 100 : 100) + '%';
  hudEl.querySelector('.fh-boost').classList.toggle('ready', F.boostCd <= 0);
}

// ---------- lifecycle ----------
export function initFlight(opts) {
  ({ scene, camera, glowTex: glow } = S.getCtx()); paused = opts.paused; hooks = opts;
  root = new THREE.Group(); root.visible = false; scene.add(root);
  ship = buildShip(); ship.scale.setScalar(0.95); root.add(ship);
  rival = buildRival(); rival.position.set(5, 6, -10); root.add(rival);
  light = new THREE.DirectionalLight(0xffffff, 2.2); light.position.set(-4, 10, 8); root.add(light); root.add(new THREE.HemisphereLight(0xbfd7ff, 0x40104a, 1.2));
  // the Chaos Core looms on the horizon during the boss flight
  coreFar = new THREE.Group(); coreFar.position.set(0, 7.5, -120); coreFar.visible = false; root.add(coreFar);
  coreFar.add(new THREE.Mesh(new THREE.IcosahedronGeometry(7, 1), new THREE.MeshStandardMaterial({ color: '#330010', emissive: '#ff0040', emissiveIntensity: 0.7, flatShading: true })));
  coreFar.add(new THREE.Mesh(new THREE.IcosahedronGeometry(8.2, 1), new THREE.MeshBasicMaterial({ color: '#b6ff00', wireframe: true, transparent: true, opacity: 0.5 })));
  coreFar.add(glowSprite('#ff0040', 40, 0.6));
  $('#app').append(hudEl, tutEl, msgEl, commEl);
  window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', (e) => { keys[e.code] = false; }, true);
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
}
const FLY_CODES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
function onKey(e) {
  if (!F.active || paused() || (e.target && e.target.tagName === 'INPUT')) return;
  if (FLY_CODES.includes(e.code)) { e.preventDefault(); e.stopPropagation(); keys[e.code] = true; if (e.code !== 'Space') { F.moved = true; F.auto = null; } if (e.code === 'Space' && !e.repeat) space(); }
  if (/^Digit[1-4]$/.test(e.code) && F.gates) { const i = +e.code.slice(5) - 1; const g = F.gates.list[i]; if (g) { F.auto = { x: g.position.x, y: g.position.y }; e.preventDefault(); e.stopPropagation(); } }
}
function space() {
  if (F.mode === 'gate' && F.gates && !F.gates.diving) {
    const g = alignedGate(); if (!g) { msg('Line up with a gate first! ⬅ ➡', '#ffd23f'); sfx.wrong(); return; }
    F.gates.diving = true; doBoost(true); return;
  }
  doBoost(false);
}
function doBoost(force) {
  if (F.boostCd > 0 && !force) return; F.boost = 1.1; F.boostCd = force ? F.boostCd : 2.0; F.roll = 1; F.inv = Math.max(F.inv, 0.6); sfx.warp();
}
export function isActive() { return F.active; }
export function enter(theme) {
  if (F.active) return; F.active = true; root.visible = true; F.x = 0; F.y = 4; F.vx = F.vy = 0; F.shield = 3; F.mode = 'idle'; F.inv = 1;
  hudEl.classList.remove('hidden'); setTheme(theme); hudUpd(); coreFar.visible = !!(theme && theme.boss);
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  S.setFlightHook(update);
}
export function exit() {
  endDecoy(); F.active = false; root.visible = false; F.wasStop = false; document.body.classList.remove('flypause'); F.mode = 'idle'; clearObjs(true); hudEl.classList.add('hidden'); tutEl.classList.add('hidden'); commEl.classList.add('hidden'); msgEl.classList.add('hidden'); S.setFlightHook(null); S.setFlightSpeed(0);
}
let themeA = '#ff2bd6', themeB = '#19f0ff';
function setTheme(t) { if (t) { themeA = t.a; themeB = t.b; } }
function clearObjs(all) { for (let i = F.objs.length - 1; i >= 0; i--) { const o = F.objs[i]; if (all || o.g.position.z < -8) { o.dead = true; disposeObj(o); F.objs.splice(i, 1); } } }
function disposeObj(o) { root.remove(o.g); }

// ---------- decoy (pq:decoy): rocks and Bloblings get distracted and turn harmless ----------
let decoyObj = null, qTex = null;
function qSprite() {
  if (!qTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = '900 56px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 8; x.strokeStyle = '#14003a'; x.fillStyle = '#7df9ff'; x.strokeText('?', 32, 34); x.fillText('?', 32, 34); qTex = new THREE.CanvasTexture(c); }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: qTex, transparent: true, depthTest: false })); sp.position.y = 1.9; sp.scale.set(1.8, 1.8, 1); return sp;
}
function endDecoy() {
  F.decoyT = 0;
  if (decoyObj) { root.remove(decoyObj); decoyObj.material.dispose(); decoyObj = null; }
  F.objs.forEach((o) => { if (o.q) { o.g.remove(o.q); o.q.material.dispose(); o.q = null; } });
}
function startDecoy(ms) {
  if (!F.active) return; endDecoy(); F.decoyT = ms / 1000;
  decoyObj = glowSprite('#7df9ff', 5, 0.9); decoyObj.position.set(F.x > 0 ? -5.5 : 5.5, 5.5, -9); root.add(decoyObj);
  sfx.power && sfx.power(); msg('🛸 DECOY! Rocks and Bloblings are distracted', '#7df9ff', 2200);
}
window.addEventListener('pq:decoy', (e) => startDecoy((e.detail && e.detail.ms) || 8000));

// ---------- public phases ----------
export function burst(secs, opts = {}) {
  F.mode = 'burst'; F.burstT = 0; F.burstLen = secs; F.spawnT = 1.2; F.boss = !!opts.boss; F.cp = false; F.ringCombo = 0; F.rings = 0;
  if (F.tutorial) { tutEl.classList.remove('hidden'); setTimeout(() => say('parker', 'happy', 'Engines hot! Rolf, hold on to your helmet!'), 600); }
  else if (opts.boss) say('mud', 'smug', 'The Chaos Core is throwing rocks! Good luck, rookie!');
  else setTimeout(() => say(pickOne(['parker', 'rolf', 'mud']), 'happy', pickOne(opts.lines || ['Warp lane open!'])), 400);
  return new Promise((res) => { F.resolve = res; });
}
export function laneGate(labels, colors) {
  F.mode = 'gate'; clearObjs(false); F.auto = null; F.tutorial = false; tutEl.classList.add('hidden');
  const xs = labels.length === 4 ? [-6.3, -2.1, 2.1, 6.3] : labels.length === 3 ? [-4.8, 0, 4.8] : [-3, 3];
  const list = labels.map((l, i) => { const g = gate(l, colors[i % colors.length], i + 1); g.position.set(xs[i], 4.2, SPAWN_Z * 0.7); root.add(g); g.userData.label = l; return g; });
  F.gates = { list, diving: false, hoverZ: -11, missed: 0 };
  setTimeout(() => say('parker', 'focus', 'Which gate is right? Steer in, then SPACE!'), 300);
  return new Promise((res) => { F.resolve = res; });
}
export function dock() {
  F.mode = 'dock'; clearObjs(false);
  const g = new THREE.Group(); const t = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.3, 12, 60), new THREE.MeshBasicMaterial({ color: themeA })); g.add(t);
  const t2 = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.08, 6, 60), new THREE.MeshBasicMaterial({ color: themeB })); g.add(t2);
  const d = new THREE.Mesh(new THREE.CircleGeometry(3.5, 40), new THREE.MeshBasicMaterial({ color: themeB, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide })); g.add(d);
  g.add(glowSprite(themeA, 14, 0.55)); g.position.set(Math.max(-4, Math.min(4, F.x)), Math.max(3, Math.min(6, F.y)), SPAWN_Z * 0.8); root.add(g); F.dock = { g, t, t2 };
  msg('🌀 LOCK PORTAL AHEAD · fly in!', themeB, 2200);
  return new Promise((res) => { F.resolve = res; });
}
export function zapFx(ok) {
  if (ok && coreFar.visible) coreFar.userData.hit = 1;
  if (ok) { F.celebrate = 1.2; ship.add(Object.assign(glowSprite('#b6ff00', 6, 1), { userData: { fx: 0.5 } })); S.doShake(0.3); }
  else { F.inv = 0.4; S.doShake(0.5); }
}
export function state() { return { active: F.active, mode: F.mode, x: F.x, y: F.y, shield: F.shield, gates: F.gates ? F.gates.list.map((g) => ({ label: g.userData.label, x: g.position.x, y: g.position.y, z: g.position.z })) : null }; }
export function noTutorial() { F.tutorial = false; tutEl.classList.add('hidden'); }
function finish(v) { const r = F.resolve; F.resolve = null; if (r) r(v); }

// ---------- spawning ----------
function spawnPattern() {
  const r = rand(); const z = SPAWN_Z;
  if (r < 0.45) { // ring trail along a curve
    const x0 = (rand() - 0.5) * 10, y0 = 2.5 + rand() * 4.5, dx = (rand() - 0.5) * 1.6, dy = (rand() - 0.5) * 1.0, col = rand() < 0.15 ? '#ffd700' : themeB;
    for (let i = 0; i < 5; i++) add('ring', ring(col), clampX(x0 + dx * i), clampY(y0 + dy * i + Math.sin(i) * 0.3), z - i * 7, { gold: col === '#ffd700' });
  } else if (r < 0.82) {
    const n = F.boss ? 3 : 2; for (let i = 0; i < n; i++) { const g = grumbleRock(F.boss); add('rock', g, (rand() - 0.5) * 13, 2 + rand() * 6, z - rand() * 14, { spin: (rand() - 0.5) * 1.5, rad: 1.25 }); }
  } else { const g = blobling(); add('blob', g, (rand() - 0.5) * 10, 2.5 + rand() * 5, z, { ph: rand() * 6, x0: 0, rad: 1.1 }); }
}
const clampX = (x) => Math.max(-XMAX + 0.5, Math.min(XMAX - 0.5, x)); const clampY = (y) => Math.max(YMIN + 0.4, Math.min(YMAX - 0.4, y));
function add(type, g, x, y, z, ud = {}) { g.position.set(x, y, z); root.add(g); const o = { type, g, ...ud }; if (type === 'blob') o.x0 = x; F.objs.push(o); return o; }
function checkpoint() { const g = ring('#3dff8a'); g.scale.setScalar(2.6); add('cp', g, 0, 4.6, SPAWN_Z); }

// ---------- per-frame ----------
const camPos = new THREE.Vector3(0, 5, 9), camLook = new THREE.Vector3();
function update(dt, t, shake) {
  const stop = paused();
  if (stop !== F.wasStop) { F.wasStop = stop; document.body.classList.toggle('flypause', stop); }
  if (stop) { S.setFlightSpeed(0); placeCam(dt, shake); animChars(dt, t); return; }
  F.t += dt;
  if (F.decoyT > 0) { F.decoyT -= dt; if (decoyObj) { decoyObj.scale.setScalar(5 + Math.sin(t * 10) * 0.8); decoyObj.position.y = 5.5 + Math.sin(t * 4) * 0.4; } if (F.decoyT <= 0) endDecoy(); }
  // input → velocity (smooth, snappy)
  let ax = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  let ay = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  if (F.auto) { const dx = F.auto.x - F.x, dy = F.auto.y - F.y; ax = Math.max(-1, Math.min(1, dx * 0.8)); ay = Math.max(-1, Math.min(1, dy * 0.8)); if (Math.abs(dx) + Math.abs(dy) < 0.15) F.auto = null; }
  const k = Math.min(1, dt * 7); F.vx += (ax * 13 - F.vx) * k; F.vy += (ay * 9 - F.vy) * k;
  F.x = Math.max(-XMAX, Math.min(XMAX, F.x + F.vx * dt)); F.y = Math.max(YMIN, Math.min(YMAX, F.y + F.vy * dt));
  F.boost = Math.max(0, F.boost - dt); F.boostCd = Math.max(0, F.boostCd - dt); F.inv = Math.max(0, F.inv - dt); F.roll = Math.max(0, F.roll - dt * 2.2);
  if (F.tutorial && F.mode === 'burst' && ((F.moved && F.burstT > 5) || F.burstT > 9)) { F.tutorial = false; tutEl.classList.add('hidden'); }
  // world speed by phase
  let sp = 21 + (F.boost > 0 ? 16 : 0);
  if (F.mode === 'gate') { const gz = F.gates.list[0].position.z; sp = F.gates.diving ? 34 : (gz < F.gates.hoverZ ? Math.max(4, (F.gates.hoverZ - gz) * 1.6) : 0); }
  if (F.mode === 'idle') sp = 12;
  F.speed += (sp - F.speed) * Math.min(1, dt * 4); S.setFlightSpeed(Math.max(F.speed, F.mode === 'gate' ? 6 : 0));
  // ship pose
  ship.position.set(F.x, F.y, 0);
  ship.rotation.z = -F.vx * 0.045 + (F.roll > 0 ? (1 - F.roll) * Math.PI * 2 : 0);
  ship.rotation.x = F.vy * 0.035; ship.rotation.y = -F.vx * 0.02;
  ship.visible = F.inv <= 0 || F.mode !== 'burst' || Math.floor(F.inv * 14) % 2 === 0;
  // phases
  if (F.mode === 'burst') {
    F.burstT += dt; F.spawnT -= dt;
    if (F.spawnT <= 0 && F.burstT < F.burstLen - 3) { spawnPattern(); F.spawnT = (F.boss ? 1.15 : 1.4) + rand() * 0.5; }
    if (!F.cp && F.burstT > F.burstLen * 0.45) { F.cp = true; checkpoint(); }
    if (F.burstT >= F.burstLen) { F.mode = 'idle'; finish(); }
  }
  moveObjs(dt, t);
  if (F.mode === 'gate') gatesStep(dt, t);
  if (F.mode === 'dock' && F.dock) dockStep(dt, t);
  // rival weaves around, sometimes zooms ahead
  F.rivalT += dt; const rv = rival.position; rv.x += ((Math.sin(F.rivalT * 0.6) * 5.5) - rv.x) * dt * 1.5; rv.y += ((5.8 + Math.sin(F.rivalT * 1.1) * 1.4) - rv.y) * dt * 1.5; rv.z += ((-11 + Math.sin(F.rivalT * 0.35) * 5) - rv.z) * dt;
  if (F.mode === 'gate' || F.mode === 'dock') { rv.z += (-30 - rv.z) * dt; }
  rival.rotation.z = Math.cos(F.rivalT * 0.6) * -0.3; rival.userData.flame.scale.setScalar(1 + Math.sin(t * 30) * 0.2);
  if (F.mode === 'burst' && F.rivalT > 9 && rand() < dt * 0.12) { F.rivalT = 0; hooks.rivalLine && hooks.rivalLine(); }
  if (coreFar.visible) { coreFar.rotation.y += dt * 0.5; coreFar.rotation.x += dt * 0.2; const h = coreFar.userData.hit || 0; coreFar.userData.hit = Math.max(0, h - dt * 2); coreFar.scale.setScalar(1 + Math.sin(t * 4) * 0.04 - h * 0.25); }
  animChars(dt, t);
  placeCam(dt, shake);
  if ((Math.floor(t * 10) % 3) === 0) hudUpd();
}
function placeCam(dt, shake) {
  camPos.set(F.x * 0.5, F.y * 0.4 + 5.6, 10); camera.position.lerp(camPos, Math.min(1, dt * 5));
  camera.position.x += (rand() - 0.5) * shake; camera.position.y += (rand() - 0.5) * shake;
  camLook.set(F.x * 0.3, F.y * 0.3 + 3.0, -18); camera.lookAt(camLook);
  const fov = 64 + (F.boost > 0 ? 10 : 0) + Math.min(10, F.speed * 0.1); camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix();
}
function animChars(dt, t) {
  heroHead.position.y = 1.0 + Math.sin(t * 3) * 0.03;
  if (F.celebrate > 0) { F.celebrate -= dt; heroHead.rotation.y = Math.PI * Math.min(1, Math.sin(Math.min(1, (1.2 - F.celebrate) / 1.2) * Math.PI) * 1.4); heroHead.position.y += Math.abs(Math.sin(t * 14)) * 0.15; }
  else heroHead.rotation.y = -F.vx * 0.05;
  heroHead.rotation.z = F.vx * 0.02;
  rolfTail.rotation.y = Math.sin(t * 4) * 0.6; rolfHead.rotation.y = Math.sin(t * 0.7) * 0.5; rolfHead.rotation.z = Math.sin(t * 1.3) * 0.1;
  const fl = 0.8 + Math.min(1.2, F.speed / 25) + (F.boost > 0 ? 0.8 : 0); flames.forEach((f, i) => { const s = (i < 2 ? 0.9 : 0.6) * fl * (0.85 + Math.sin(t * 40 + i) * 0.15); f.scale.set(s, s, 1); });
  ship.children.forEach((c) => { if (c.userData && c.userData.fx) { c.userData.fx -= dt; c.material.opacity = Math.max(0, c.userData.fx * 2); c.scale.setScalar(6 + (0.5 - c.userData.fx) * 14); if (c.userData.fx <= 0) ship.remove(c); } });
}
function hitShip(o) {
  if (F.inv > 0 || F.decoyT > 0) return;
  F.shield--; F.inv = 1.3; F.ringCombo = 0; sfx.boom(); S.doShake(0.7); S.doHitStop(70); hooks.flash && hooks.flash(0.25);
  say('parker', 'ouch', pickOne(['Oof! That rock has a FACE!', 'Ouch! Shields!', 'Rolf, stop laughing!', 'Who put a rock there?!']), 1800);
  if (F.shield <= 0) { // forgiving checkpoint respawn
    msg('↺ CHECKPOINT! Shields restored', '#3dff8a', 1800); F.shield = 3; F.inv = 2.2; F.x = 0; F.y = 4; F.vx = F.vy = 0;
    F.objs.forEach((q) => { if (q.type !== 'ring' && q.g.position.z > -45) q.dead = true; });
  }
  hudUpd();
}
function moveObjs(dt, t) {
  const sp = F.speed;
  for (let i = F.objs.length - 1; i >= 0; i--) {
    const o = F.objs[i]; const g = o.g; const prevZ = g.position.z; g.position.z += sp * dt;
    if (o.type === 'ring') { g.rotation.z += dt * 1.5; }
    if (o.type === 'cp') { g.rotation.z += dt * 0.8; }
    if (F.decoyT > 0 && (o.type === 'rock' || o.type === 'blob')) { // distracted: drift toward the decoy, wearing a "?"
      if (!o.q) { o.q = qSprite(); g.add(o.q); }
      const tx = decoyObj ? decoyObj.position.x : g.position.x; if (o.type === 'blob') o.x0 += (tx - o.x0) * dt * 1.5; else g.position.x += (tx - g.position.x) * dt * 1.5;
    } else if (o.q) { g.remove(o.q); o.q.material.dispose(); o.q = null; }
    if (o.type === 'rock') { g.rotation.y += o.spin * dt; g.rotation.x += o.spin * dt * 0.4; }
    if (o.type === 'blob') { const b = g.userData.body; const s = Math.sin(t * 6 + o.ph); b.scale.set(1 + s * 0.12, 1 - s * 0.12, 1); g.position.x = o.x0 + Math.sin(t * 1.4 + o.ph) * 2.2; g.position.y += Math.cos(t * 3 + o.ph) * dt; if (o.poof) { o.poof -= dt; g.scale.setScalar(Math.max(0.01, o.poof * 2)); g.position.y += dt * 6; if (o.poof <= 0) o.dead = true; } }
    // collision when the object crosses the ship's plane
    if (!o.done && prevZ < 0.6 && g.position.z >= -0.6) {
      const dx = g.position.x - F.x, dy = g.position.y - F.y, d = Math.hypot(dx, dy);
      if (o.type === 'ring' && d < 1.5) { o.done = true; o.dead = true; F.ringCombo++; F.rings = (F.rings || 0) + 1; sfx.coin(); hooks.gem && hooks.gem(o.gold ? 10 : 2 + Math.min(F.ringCombo, 5), g.position); hudEl.querySelector('.fh-rings b').textContent = F.rings; if (F.ringCombo === 5) say('rolf', 'happy', 'Mrrrp! Five rings! (Rolf is impressed.)', 1800); }
      else if (o.type === 'cp' && d < 4.5) { o.done = true; F.shield = 3; hudUpd(); msg('✔ CHECKPOINT', '#3dff8a', 1200); sfx.power(); }
      else if (o.type === 'rock' && d < o.rad + 0.55) { o.done = true; hitShip(o); }
      else if (o.type === 'blob' && d < o.rad + 0.6 && !o.poof) { o.done = true; if (F.boost > 0) { o.poof = 0.5; sfx.zap(); hooks.gem && hooks.gem(15, g.position); say('blob', 'happy', pickOne(['Bloop! Going home now!', 'Wheee, bye-bye!', 'Bloop bloop… okay you win.']), 1600); } else hitShip(o); }
    }
    if (o.dead || g.position.z > 14) { disposeObj(o); F.objs.splice(i, 1); }
  }
}
function alignedGate() { if (!F.gates) return null; let best = null, bd = 1e9; F.gates.list.forEach((g) => { const d = Math.hypot(g.position.x - F.x, g.position.y - F.y); if (d < bd) { bd = d; best = g; } }); return bd < 2.0 ? best : null; }
function gatesStep(dt, t) {
  const G = F.gates; const al = alignedGate();
  G.list.forEach((g, i) => {
    if (!G.diving && g.position.z < G.hoverZ) g.position.z = Math.min(G.hoverZ, g.position.z + Math.max(4, (G.hoverZ - g.position.z) * 1.6) * dt);
    else if (G.diving) g.position.z += F.speed * dt;
    const on = g === al; const s = on ? 1.12 + Math.sin(t * 8) * 0.03 : 1; g.scale.setScalar(g.scale.x + (s - g.scale.x) * dt * 10);
    g.userData.disk.material.opacity = on ? 0.42 : 0.16; g.userData.gl.material.opacity = on ? 0.7 : 0.3; g.position.y = 4.2 + Math.sin(t * 1.5 + i) * 0.15;
  });
  if (G.diving && G.list[0].position.z >= 0) {
    const pick = alignedGate();
    if (!pick) { G.diving = false; G.missed++; G.list.forEach((g) => { g.position.z = -60; }); msg('Missed every gate! They looped back. Steer in, then SPACE', '#ffd23f', 2200); return; }
    const label = pick.userData.label; S.warp(); sfx.power();
    G.list.forEach((g) => { root.remove(g); disposeTree(g); }); F.gates = null; F.mode = 'idle'; finish(label);
  }
}
function dockStep(dt, t) {
  const D = F.dock; const g = D.g; g.position.z += F.speed * dt; D.t.rotation.z += dt; D.t2.rotation.z -= dt * 1.6;
  if (g.position.z >= 0) {
    if (Math.hypot(g.position.x - F.x, g.position.y - F.y) < 3.6) { root.remove(g); disposeTree(g); F.dock = null; F.mode = 'idle'; S.warp(); sfx.warp(); finish(); }
    else { g.position.set(Math.max(-4, Math.min(4, F.x)), Math.max(3, Math.min(6, F.y)), -70); msg('Missed the portal! It swung back around ↺', '#ffd23f', 1800); }
  }
}
