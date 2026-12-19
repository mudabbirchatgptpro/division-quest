import * as THREE from 'three';
import { RULES, CORE_RULES, USAGE, buildBossBank, BOSS_GAPS, PRAISE } from './items.js';

const GAME_ID = 'g10-grammar-arena';
const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const stripTok = w => w.replace(/^[^\w']+|[^\w']+$/g, '');
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };

// ======================================================================
// ITEM BANK
// ======================================================================
const BANK = USAGE.slice();
const BOSS_BANK = buildBossBank();
const ALL = BANK.concat(BOSS_BANK);
const BY_ID = Object.fromEntries(ALL.map(it => [it.id, it]));

// ======================================================================
// STATE
// ======================================================================
const S = {
  gems: 50, ghost: 50, streak: 0, bestStreak: 0,
  stats: {}, used: new Set(), introduced: [], bossSeen: new Set(),
  powers: [], loot: [], hint: 0, phoenix: 0, shieldUsedRound: false,
  keyFound: false, secret: false, crownClaimed: false,
  skip: false, paused: false, inPlay: false, phase: 'title',
  answered: 0, correct: 0, goldenUsedRound: false,
  champHP: 0, champMax: 0, ko: false, overtime: false,
  boss: false, shields: 5, bossHP: 0, bossMax: 0, phase2: false,
  skipIntros: false, keyHandler: null, rq: 0, roundTotal: 0, ui: {}, finished: false
};
const stat = k => (S.stats[k] ||= { c: 0, n: 0 });
function starsFor(k) { const s = stat(k); if (s.c >= 4 && s.c / s.n >= 0.7) return 3; if (s.c >= 2) return 2; if (s.c >= 1) return 1; return 0; }
const has = id => S.powers.includes(id);

// ======================================================================
// CLOCK, WAITS, TWEENS
// ======================================================================
let clock = 0;
const waits = [], pendings = new Set(), tweens = [];
function pend() {
  let res; const p = new Promise(r => (res = r));
  const o = { done: false, resolve(v) { if (o.done) return; o.done = true; pendings.delete(o); res(v); } };
  pendings.add(o); return [p, o];
}
function wait(ms) { const [p, o] = pend(); waits.push({ t: clock + ms, o }); return p; }
const ease = {
  out: t => 1 - Math.pow(1 - t, 3), inOut: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  lin: t => t, in: t => t * t * t
};
function tween(dur, fn, e = ease.out) { return new Promise(res => tweens.push({ t: 0, dur, fn, e, res })); }

// ======================================================================
// AUDIO (WebAudio synth, no files)
// ======================================================================
const AU = { ctx: null, master: null, mus: null, sfx: null, noise: null, muted: lsGet('pq10:mute') === '1' };
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const C = window.AudioContext || window.webkitAudioContext; AU.ctx = new C();
    const comp = AU.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(AU.ctx.destination);
    AU.master = AU.ctx.createGain(); AU.master.gain.value = AU.muted ? 0 : 0.8; AU.master.connect(comp);
    AU.mus = AU.ctx.createGain(); AU.mus.gain.value = 0.42; AU.mus.connect(AU.master);
    AU.sfx = AU.ctx.createGain(); AU.sfx.gain.value = 0.9; AU.sfx.connect(AU.master);
    const len = AU.ctx.sampleRate * 2, buf = AU.ctx.createBuffer(1, len, AU.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    AU.noise = buf;
    musicStart();
  } catch (e) { AU.ctx = null; }
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function tone(f, dur, o = {}) {
  if (!AU.ctx) return; const c = AU.ctx, t = o.t ?? c.currentTime;
  const osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.slide || dur));
  if (o.det) osc.detune.value = o.det;
  const v = o.vol ?? 0.2, a = o.a ?? 0.005;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = osc;
  if (o.lp) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; node.connect(f2); node = f2; }
  node.connect(g); g.connect(o.dest || AU.sfx); osc.start(t); osc.stop(t + dur + 0.05);
}
function noise(dur, o = {}) {
  if (!AU.ctx) return; const c = AU.ctx, t = o.t ?? c.currentTime;
  const src = c.createBufferSource(); src.buffer = AU.noise; src.loop = true;
  const f = c.createBiquadFilter(); f.type = o.ft || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); f.Q.value = o.q ?? 1;
  if (o.fto) f.frequency.exponentialRampToValueAtTime(o.fto, t + dur);
  const g = c.createGain(), v = o.vol ?? 0.2, a = o.a ?? 0.003;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a);
  if (o.hold) g.gain.setValueAtTime(v, t + o.hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(o.dest || AU.sfx); src.start(t, Math.random()); src.stop(t + dur + 0.05);
}
const sfx = {
  click() { tone(720, .06, { type: 'square', vol: .06 }); },
  hover() { tone(1250, .035, { vol: .025 }); },
  coins(n = 3) { for (let i = 0; i < n; i++) { const t = AU.ctx ? AU.ctx.currentTime + i * .07 : 0; tone(1300 + i * 120, .12, { type: 'triangle', vol: .1, t }); tone(1950 + i * 160, .1, { type: 'sine', vol: .06, t: t + .03 }); } },
  bet(k) { if (!AU.ctx) return; const t = AU.ctx.currentTime; if (k === 2) { for (let i = 0; i < 10; i++) noise(.06, { f: 300, q: .8, vol: .18, t: t + i * .045 }); tone(110, .7, { type: 'sawtooth', to: 440, vol: .12, lp: 1400, t }); } else { sfx.coins(k + 2); } },
  correct() { if (!AU.ctx) return; const t = AU.ctx.currentTime;[72, 76, 79, 84].forEach((m, i) => tone(mtof(m), .22, { type: 'triangle', vol: .14, t: t + i * .06 })); },
  wrong() { tone(220, .45, { type: 'sawtooth', to: 98, vol: .12, lp: 900 }); noise(.5, { f: 400, q: .7, vol: .06, a: .05 }); },
  zap() { tone(1800, .28, { type: 'sawtooth', to: 140, vol: .1, lp: 3000 }); noise(.22, { ft: 'highpass', f: 3000, vol: .1 }); },
  hit() { tone(140, .25, { type: 'sine', to: 40, vol: .35 }); noise(.18, { ft: 'lowpass', f: 600, vol: .25 }); },
  crack() { if (!AU.ctx) return; const t = AU.ctx.currentTime; for (let i = 0; i < 4; i++) noise(.05, { ft: 'highpass', f: 2500 + i * 700, vol: .22, t: t + i * .03 }); tone(300, .3, { type: 'square', to: 80, vol: .08 }); },
  whoosh() { noise(.6, { f: 300, fto: 3000, q: .6, vol: .18, a: .15 }); },
  ko() { sfx.whoosh(); if (!AU.ctx) return; const t = AU.ctx.currentTime;[60, 64, 67, 72, 76].forEach((m, i) => tone(mtof(m), .4, { type: 'square', vol: .07, lp: 2600, t: t + .25 + i * .09 })); },
  chest() { tone(140, .5, { type: 'sawtooth', to: 260, vol: .08, lp: 700 }); },
  reveal(tier) { if (!AU.ctx) return; const t = AU.ctx.currentTime; const n = [4, 6, 8, 12][tier]; for (let i = 0; i < n; i++) tone(mtof(72 + [0, 4, 7, 12, 16, 19, 24, 28][i % 8]), .3, { type: 'triangle', vol: .09, t: t + i * .06 }); if (tier >= 2) tone(mtof(48), 1.2, { type: 'sawtooth', vol: .08, lp: 900, t }); },
  meow() { if (!AU.ctx) return; const c = AU.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(900, t + .15); o.frequency.linearRampToValueAtTime(600, t + .45);
    f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 2; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + .5);
    o.connect(f); f.connect(g); g.connect(AU.sfx); o.start(t); o.stop(t + .55); },
  cheer(v = .12, dur = 1.6) { if (!AU.ctx) return; const t = AU.ctx.currentTime; noise(dur, { f: 1000, q: .5, vol: v, a: .12, hold: dur * .4 }); noise(dur, { f: 2400, q: .8, vol: v * .5, a: .2, hold: dur * .3 });
    for (let i = 0; i < 5; i++) tone(rand(500, 800), .5, { to: rand(900, 1400), vol: v * .25, a: .05, t: t + rand(0, dur * .6) }); },
  ooh() { noise(1.1, { f: 500, fto: 320, q: 2, vol: .1, a: .15, hold: .3 }); },
  fanfare() { if (!AU.ctx) return; const t = AU.ctx.currentTime; const seq = [[67, 0], [72, .14], [76, .28], [79, .42], [84, .7]]; seq.forEach(([m, d]) => { tone(mtof(m), .6, { type: 'sawtooth', vol: .07, lp: 2400, t: t + d }); tone(mtof(m - 12), .6, { type: 'square', vol: .04, lp: 1200, t: t + d }); }); },
  golden() { if (!AU.ctx) return; const t = AU.ctx.currentTime; for (let i = 0; i < 9; i++) tone(mtof(84 + (i % 3) * 4), .18, { type: 'sine', vol: .08, t: t + i * .05 }); },
  boom() { tone(80, 1.2, { type: 'sine', to: 30, vol: .5 }); noise(1.2, { ft: 'lowpass', f: 400, vol: .3 }); },
  laugh() { if (!AU.ctx) return; const t = AU.ctx.currentTime; for (let i = 0; i < 4; i++) tone(300 - i * 20, .12, { type: 'square', to: 220 - i * 20, vol: .05, lp: 1200, t: t + i * .13 }); },
  levelup() { if (!AU.ctx) return; const t = AU.ctx.currentTime;[60, 67, 72, 79, 84].forEach((m, i) => tone(mtof(m), .3, { type: 'triangle', vol: .1, t: t + i * .07 })); }
};

// ---- Music: stadium "stomp stomp CLAP" motif + brass, per mode ----
const MUS = { mode: 'title', step: 0, next: 0, timer: null };
const MODES = {
  title: { bpm: 96, bass: [38, 38, 34, 36], chords: [[62, 65, 69], [62, 65, 69], [58, 62, 65], [60, 64, 67]], lead: null, hats: false },
  round: { bpm: 112, bass: [38, 38, 34, 36], chords: [[62, 65, 69], [62, 65, 69], [58, 62, 65], [60, 64, 67]], lead: [74, 0, 0, 72, 0, 0, 69, 0, 65, 0, 67, 0, 69, 0, 0, 0], hats: true },
  boss: { bpm: 128, bass: [40, 40, 36, 38], chords: [[64, 67, 71], [64, 67, 70], [60, 64, 67], [62, 66, 69]], lead: [76, 0, 79, 0, 76, 0, 75, 0, 76, 0, 0, 71, 0, 72, 0, 0], hats: true, drone: true },
  victory: { bpm: 120, bass: [36, 41, 43, 36], chords: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]], lead: [72, 0, 76, 0, 79, 0, 84, 0, 79, 0, 76, 0, 79, 0, 0, 0], hats: true }
};
function musicStart() { if (MUS.timer || !AU.ctx) return; MUS.next = AU.ctx.currentTime + .1; MUS.timer = setInterval(musicTick, 40); }
function setMusic(m) { MUS.mode = m; MUS.step = 0; }
function musicTick() {
  const c = AU.ctx; if (!c) return;
  while (MUS.next < c.currentTime + .18) { musicStep(MUS.step, MUS.next); MUS.next += 60 / MODES[MUS.mode].bpm / 4; MUS.step++; }
}
function musicStep(step, t) {
  const M = MODES[MUS.mode], s = step % 16, bar = Math.floor(step / 16) % 4, D = AU.mus;
  if (s === 0 || s === 2 || s === 8 || s === 10) { tone(150, .22, { to: 42, slide: .12, vol: .55, t, dest: D }); }
  if (s === 4 || s === 12) { for (let i = 0; i < 3; i++) noise(.09, { f: 1500, q: .9, vol: .22, t: t + i * .011, dest: D }); }
  if (M.hats && s % 2 === 1) noise(.04, { ft: 'highpass', f: 7500, vol: s % 4 === 3 ? .07 : .035, t, dest: D });
  if ([0, 3, 6, 8, 11, 14].includes(s)) tone(mtof(M.bass[bar]), .2, { type: 'sawtooth', vol: .16, lp: 520, t, dest: D });
  if (s === 0) M.chords[bar].forEach((m, i) => tone(mtof(m), 60 / M.bpm * 3.6, { type: 'sawtooth', vol: .028, lp: 1300, a: .08, det: (i - 1) * 6, t, dest: D }));
  if (s === 0 && M.drone) tone(mtof(28), 60 / M.bpm * 4, { type: 'sawtooth', vol: .06, lp: 200, a: .3, t, dest: D });
  if (M.lead && (bar === 0 || bar === 2) && M.lead[s]) tone(mtof(M.lead[s]), .16, { type: 'square', vol: .045, lp: 2600, t, dest: D });
}
function toggleMute() {
  AU.muted = !AU.muted; lsSet('pq10:mute', AU.muted ? '1' : '0');
  $('#muteBtn').textContent = AU.muted ? '🔇' : '🔊';
  if (AU.master) AU.master.gain.setTargetAtTime(AU.muted ? 0 : .8, AU.ctx.currentTime, .05);
}

// ======================================================================
// THREE.JS ARENA
// ======================================================================
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0318);
scene.fog = new THREE.Fog(0x14062e, 34, 110);
const camera = new THREE.PerspectiveCamera(54, 1, .1, 500);
const cam = { pos: new THREE.Vector3(0, 9, 26), look: new THREE.Vector3(0, 2, 0), shake: 0, shift: 0, orbit: true, follow: false };
function applyView() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false);
  const fullH = h * (1 + .45 * cam.shift);
  camera.aspect = w / fullH; camera.setViewOffset(w, fullH, 0, fullH - h, w, h); camera.updateProjectionMatrix();
}
addEventListener('resize', applyView);

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .1, ...o });
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { c, g }; return t; }
const glowTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });

// Lights
scene.add(new THREE.HemisphereLight(0x9b7dff, 0x1a0630, 1.1));
const key = new THREE.DirectionalLight(0xfff0dd, 1.6); key.position.set(6, 14, 16); scene.add(key);
const champLight = new THREE.PointLight(0xff2e63, 14, 14, 1.5); champLight.position.set(1.8, 4, -1); scene.add(champLight);
const flashLight = new THREE.PointLight(0xffffff, 0, 18, 1.5); flashLight.position.set(1.8, 3, -2); scene.add(flashLight);

// Floor
const floorTex = canvasTex(1024, 1024, (g, w) => {
  const c = w / 2; const bg = g.createRadialGradient(c, c, 0, c, c, c); bg.addColorStop(0, '#3a1478'); bg.addColorStop(.7, '#1d0840'); bg.addColorStop(1, '#0e0322'); g.fillStyle = bg; g.fillRect(0, 0, w, w);
  g.lineCap = 'round';
  for (let i = 0; i < 24; i++) { g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 3; g.beginPath(); g.moveTo(c, c); const a = i / 24 * Math.PI * 2; g.lineTo(c + Math.cos(a) * c, c + Math.sin(a) * c); g.stroke(); }
  [[480, '#ff2e63', 10], [430, '#ffc93c', 5], [300, '#2de2e6', 6], [170, '#ffc93c', 8], [120, '#ff2e63', 4]].forEach(([r, col, lw]) => { g.shadowColor = col; g.shadowBlur = 24; g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); });
  g.shadowBlur = 30; g.shadowColor = '#ffc93c'; g.fillStyle = '#ffc93c'; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 48 : 110; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.closePath(); g.fill();
  g.shadowBlur = 0; g.fillStyle = '#2a0f4a'; g.font = '900 60px Futura, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GA', c, c + 6);
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '900 44px Futura, Arial Black, sans-serif';
  ['GRAMMAR', 'ARENA', 'GRAMMAR', 'ARENA'].forEach((wd, i) => { g.save(); g.translate(c, c); g.rotate(i * Math.PI / 2); g.fillText(wd, 0, -370); g.restore(); });
});
const floor = new THREE.Mesh(new THREE.CircleGeometry(15, 96), M(0xffffff, { map: floorTex, emissiveMap: floorTex, emissive: 0xffffff, emissiveIntensity: .45, roughness: .3, metalness: .3 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);
const outerFloor = new THREE.Mesh(new THREE.RingGeometry(15, 60, 64), M(0x120428, { roughness: .9 })); outerFloor.rotation.x = -Math.PI / 2; outerFloor.position.y = -.01; scene.add(outerFloor);

// Wall with rule ad-boards
const wallTex = canvasTex(2048, 128, (g, w, h) => {
  g.fillStyle = '#12042a'; g.fillRect(0, 0, w, h);
  const msgs = ['GRAMMAR ARENA', 'THEIR · THERE · THEY\'RE', 'BETWEEN YOU AND ME', 'ONE NO IS ENOUGH', 'STAY IN YOUR TIME ZONE', 'THE BOX OF CRAYONS IS'];
  const cols = ['#ffc93c', '#2de2e6', '#ff2e63', '#b48cff', '#3ddc84', '#ff9f1c'];
  g.font = '900 58px Futura, Arial Black, sans-serif'; g.textBaseline = 'middle'; let x = 30;
  msgs.forEach((m, i) => { g.shadowColor = cols[i]; g.shadowBlur = 18; g.fillStyle = cols[i]; g.fillText(m, x, h / 2 + 4); x += g.measureText(m).width + 40; g.fillStyle = '#fff'; g.fillText('★', x, h / 2 + 4); x += 80; });
});
wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(-2, 1);
const wall = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 1.7, 128, 1, true), new THREE.MeshBasicMaterial({ map: wallTex, side: THREE.BackSide }));
wall.position.y = .85; scene.add(wall);
const rim = new THREE.Mesh(new THREE.TorusGeometry(15, .07, 8, 160), new THREE.MeshBasicMaterial({ color: 0xffc93c })); rim.rotation.x = Math.PI / 2; rim.position.y = 1.72; scene.add(rim);

// Stands (lathe) + neon risers
{
  const pts = [new THREE.Vector2(15.05, 0), new THREE.Vector2(15.05, 1.7), new THREE.Vector2(16.2, 1.7)];
  let x = 16.2, y = 1.7;
  for (let i = 0; i < 8; i++) { y += 1; pts.push(new THREE.Vector2(x, y)); x += 1.5; pts.push(new THREE.Vector2(x, y)); }
  pts.push(new THREE.Vector2(x, y + 4));
  const stands = new THREE.Mesh(new THREE.LatheGeometry(pts, 128), M(0x2a1052, { roughness: .85, side: THREE.DoubleSide }));
  scene.add(stands);
  for (let i = 0; i < 8; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(16.2 + i * 1.5, .045, 6, 180), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x2de2e6 : 0xff2e63 }));
    r.rotation.x = Math.PI / 2; r.position.y = 2.7 + i; scene.add(r);
  }
}

// Crowd (instanced)
const crowd = { body: null, head: null, data: [], excite: .2, waveT: -99 };
{
  const seats = [];
  for (let i = 0; i < 8; i++) {
    const r = 16.2 + i * 1.5 + .7, y = 2.7 + i, n = Math.floor(2 * Math.PI * r / .8);
    for (let k = 0; k < n; k++) { if (Math.random() < .12) continue; const a = k / n * Math.PI * 2 + i * .13; seats.push({ a, r: r + rand(-.12, .12), y, ph: rand(0, 6.28), sp: rand(5, 9) }); }
  }
  const N = seats.length;
  crowd.body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.24, .38, 3, 8), M(0xffffff, { roughness: .7 }), N);
  crowd.head = new THREE.InstancedMesh(new THREE.SphereGeometry(.2, 10, 8), M(0xffffff, { roughness: .6 }), N);
  const bodyCols = ['#ff2e63', '#ffc93c', '#2de2e6', '#8f6bff', '#ffffff', '#ff7a1c', '#3ddc84', '#ff4dd2'].map(c => new THREE.Color(c));
  const skin = ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac', '#a0673c'].map(c => new THREE.Color(c));
  seats.forEach((s, i) => { crowd.body.setColorAt(i, pick(bodyCols)); crowd.head.setColorAt(i, pick(skin)); });
  crowd.data = seats; scene.add(crowd.body, crowd.head);
}
const dummy = new THREE.Object3D();
function updateCrowd(t) {
  const ex = crowd.excite, wt = t - crowd.waveT;
  for (let i = 0; i < crowd.data.length; i++) {
    const s = crowd.data[i];
    let b = Math.max(0, Math.sin(t * s.sp + s.ph)) * .32 * ex;
    if (wt < 5) { let d = Math.abs(((s.a - (wt * 2.4 - 1.57)) % 6.283 + 6.283) % 6.283); d = Math.min(d, 6.283 - d); if (d < .5) b += (1 - d / .5) * .9; }
    const x = Math.cos(s.a) * s.r, z = Math.sin(s.a) * s.r;
    dummy.position.set(x, s.y + .45 + b, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); crowd.body.setMatrixAt(i, dummy.matrix);
    dummy.position.y = s.y + 1.02 + b; dummy.updateMatrix(); crowd.head.setMatrixAt(i, dummy.matrix);
  }
  crowd.body.instanceMatrix.needsUpdate = true; crowd.head.instanceMatrix.needsUpdate = true;
  crowd.excite += (.2 - crowd.excite) * .015;
}
function cheer(level = 1, wave = false) { crowd.excite = Math.max(crowd.excite, level); if (wave) crowd.waveT = clockSec; }

// Light towers + beams
const towers = [];
for (let k = 0; k < 4; k++) {
  const a = Math.PI / 4 + k * Math.PI / 2, R = 27, hx = Math.cos(a) * R, hz = Math.sin(a) * R, hy = 18;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.35, .6, hy, 10), M(0x2a2240, { metalness: .6 })); pole.position.set(hx, hy / 2, hz); scene.add(pole);
  const head = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.8, .6), M(0x22183a, { emissive: 0xfff3c4, emissiveIntensity: 1.4 })); head.position.set(hx, hy, hz); head.lookAt(0, 0, 0); scene.add(head);
  const col = [0xff2e63, 0x2de2e6, 0xffc93c, 0xb48cff][k];
  const spot = new THREE.SpotLight(col, 420, 80, .32, .6, 1.4); spot.position.set(hx, hy, hz); scene.add(spot); scene.add(spot.target);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1, 32, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.geometry.translate(0, -.5, 0); scene.add(beam);
  towers.push({ pos: new THREE.Vector3(hx, hy, hz), spot, beam, ph: k * 1.7, col, target: new THREE.Vector3() });
}
const beamFocus = { v: new THREE.Vector3(0, 0, 0), amt: 4 };
const _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3();
function updateTowers(t) {
  towers.forEach(tw => {
    tw.target.set(beamFocus.v.x + Math.sin(t * .5 + tw.ph) * beamFocus.amt, 0, beamFocus.v.z + Math.cos(t * .37 + tw.ph) * beamFocus.amt);
    tw.spot.target.position.copy(tw.target);
    _dir.subVectors(tw.pos, tw.target); const L = _dir.length(); _dir.normalize();
    tw.beam.position.copy(tw.pos); tw.beam.scale.set(1, L, 1); tw.beam.quaternion.setFromUnitVectors(_up, _dir);
  });
}

// Jumbotron
const jumboTex = canvasTex(1024, 384, () => { });
const jumbo = new THREE.Group();
{
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshBasicMaterial({ map: jumboTex }));
  const frame = new THREE.Mesh(new THREE.BoxGeometry(16.8, 6.8, .6), M(0x1a1030, { metalness: .7, roughness: .3, emissive: 0x2a0f4a }));
  frame.position.z = -.35; jumbo.add(frame, scr);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(.5, 12, .5), M(0x2a2240)); legs.position.set(0, -9, -.4); jumbo.add(legs);
  jumbo.position.set(0, 17, -33); scene.add(jumbo);
}
function drawJumbo(top, big, bottom, col = '#ffc93c') {
  const g = jumboTex.userData.g, w = 1024, h = 384;
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#22094a'); bg.addColorStop(1, '#0b0318'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = col; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#2de2e6'; g.font = '800 44px Futura, Arial Black, sans-serif'; g.fillText(top, w / 2, 70);
  g.shadowColor = col; g.shadowBlur = 30; g.fillStyle = '#fff'; g.font = '900 104px Futura, Arial Black, sans-serif'; g.fillText(big, w / 2, 190, w - 60); g.shadowBlur = 0;
  g.fillStyle = col; g.font = '800 46px Futura, Arial Black, sans-serif'; g.fillText(bottom, w / 2, 310, w - 60);
  jumboTex.needsUpdate = true;
}
drawJumbo('TONIGHT', 'GRAMMAR ARENA', 'THE FINAL SHOWDOWN');

// Stars
{
  const n = 900, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const th = rand(0, 6.283), ph = rand(.05, 1.3), r = 160; p[i * 3] = Math.cos(th) * Math.cos(ph) * r; p[i * 3 + 1] = Math.sin(ph) * r * .6 + 10; p[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * r; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: .9, fog: false, transparent: true, opacity: .8 })));
}

// ---------- word sprites ----------
function textSprite(text, color = '#ffc93c', scale = 1) {
  const t = canvasTex(256, 128, (g) => { g.font = '900 64px Futura, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 20; g.fillStyle = color; g.fillText(text, 128, 66); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = .55; g.fillText(text, 128, 66); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(2 * scale, 1 * scale, 1); return s;
}
function labelSprite(text, color = '#ffc93c', w = 3, h = .75) {
  const t = canvasTex(1024, 256, (g) => { g.font = '900 150px Futura, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 30; g.fillStyle = color; g.fillText(text, 512, 134, 980); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(w, h, 1); return s;
}
function glowSprite(color, size) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(size, size, 1); return s; }

// ======================================================================
// CHARACTERS
// ======================================================================
const CHAMP_POS = new THREE.Vector3(1.9, 0, -3.4);
const PLAYER_POS = new THREE.Vector3(-2.5, 0, 4.4);
function finish(g, mats, words, wordCol, update) {
  mats.forEach(m => { m.userData.e0 = m.emissive.clone(); m.userData.i0 = m.emissiveIntensity; });
  const orbit = new THREE.Group(); g.add(orbit);
  (words || []).forEach((w, i, a) => { const s = textSprite(w, wordCol, .9); s.userData.a = i / a.length * Math.PI * 2; orbit.add(s); });
  return { group: g, mats, orbit, update, flashT: 0 };
}
function buildGolem() {
  const g = new THREE.Group(), stone = M(0xc0692c, { roughness: .9 }), dark = M(0x6e3a17, { roughness: .9 }), glow = M(0x332200, { emissive: 0xffb300, emissiveIntensity: 2.2 }), crys = M(0x1a6670, { emissive: 0x2de2e6, emissiveIntensity: 1.2, roughness: .2 });
  const box = (w, h, d, m, x, y, z, p = g) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; };
  box(.8, 1.1, .9, dark, -.55, .55, 0); box(.8, 1.1, .9, dark, .55, .55, 0);
  box(2.3, 2, 1.4, stone, 0, 2.05, 0); box(1.3, .9, .1, dark, 0, 2.05, .72);
  box(.9, .08, .05, glow, 0, 2.2, .78); box(.08, .5, .05, glow, -.2, 1.95, .78); box(.08, .4, .05, glow, .25, 2.0, .78);
  const head = new THREE.Group(); head.position.set(0, 3.55, 0); g.add(head);
  box(1.3, 1.05, 1.15, stone, 0, 0, 0, head); box(1.4, .22, .2, dark, 0, .25, .55, head);
  box(.3, .16, .06, glow, -.3, .02, .59, head); box(.3, .16, .06, glow, .3, .02, .59, head);
  const arms = [];
  [-1, 1].forEach(s => { const p = new THREE.Group(); p.position.set(s * 1.45, 2.85, 0); g.add(p); box(.8, 2, .85, stone, 0, -.95, 0, p); box(.9, .5, .95, dark, 0, -1.9, 0, p); arms.push(p);
    const c = new THREE.Mesh(new THREE.ConeGeometry(.22, .7, 5), crys); c.position.set(s * 1.4, 3.3, 0); c.rotation.z = -s * .4; g.add(c); });
  return finish(g, [stone, dark], ['IS', 'ARE'], '#ffb300', (t) => { arms[0].rotation.x = Math.sin(t * 2) * .25; arms[1].rotation.x = -Math.sin(t * 2) * .25; head.rotation.y = Math.sin(t * .7) * .25; g.children[0].parent.position.y = Math.abs(Math.sin(t * 2)) * .08; });
}
// ---------- voxel kit (original blocky style) ----------
const BOXG = new THREE.BoxGeometry(1, 1, 1);
const PLANEG = new THREE.PlaneGeometry(1, 1);
function voxKit() {
  const cache = {};
  const mat = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); return cache[k] ||= M(c, { roughness: .78, metalness: .04, ...(o || {}) }); };
  const box = (p, w, h, d, c, x, y, z, o) => { const m = new THREE.Mesh(BOXG, c && c.isMaterial ? c : mat(c, o)); m.scale.set(w, h, d); m.position.set(x, y, z); p.add(m); return m; };
  return { mat, box };
}
function pivot(p, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; }
function pixTex(rows, pal) {
  const t = canvasTex(rows[0].length, rows.length, (g) => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } })));
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.anisotropy = 1; return t;
}
function facePlane(p, w, h, x, y, z, tex) { const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .5, roughness: .7 }); const f = new THREE.Mesh(PLANEG, m); f.scale.set(w, h, 1); f.position.set(x, y, z); p.add(f); return m; }
const shadowTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.6)'); r.addColorStop(.6, 'rgba(0,0,0,.3)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
function blobShadow(p, s) { const m = new THREE.Mesh(PLANEG, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.scale.set(s, s, 1); m.position.y = .03; p.add(m); return m; }

const HERO_PAL = { k: '#1a1030', w: '#ffffff', p: '#ff8fa3', m: '#6b1f2a', t: '#ff6b81', b: '#3b2414' };
const HFACE = (r2, r3, r4, r5, r6, r7) => pixTex(['........', '........', r2, r3, r4, r5, r6, r7], HERO_PAL);
const FACES = {
  happy: HFACE('........', '.wk..wk.', '.kk..kk.', 'p......p', '..m..m..', '...mm...'),
  blink: HFACE('........', '........', '.kk..kk.', 'p......p', '..m..m..', '...mm...'),
  focus: HFACE('bbb..bbb', '.wk..wk.', '.kk..kk.', '........', '..mmmm..', '........'),
  ouch: HFACE('k.k..k.k', '.k....k.', 'k.k..k.k', '........', '..mmmm..', '..mttm..'),
  wow: HFACE('.b....b.', '.wk..wk.', '.kk..kk.', '........', '...mm...', '...mm...'),
  grin: HFACE('........', '..k..k..', '.k.kk.k.', 'p......p', '.mmmmmm.', '..mttm..')
};

function clockTex() { return canvasTex(256, 256, (g) => { g.fillStyle = '#fff6e8'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#2a0f4a'; g.font = '900 34px Futura, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2 - Math.PI / 2; g.fillText(i, 128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); } }); }
function buildPhantom() {
  const { box, mat } = voxKit(), g = new THREE.Group();
  const ghost = mat(0x9ff8ff, { transparent: true, opacity: .84, emissive: 0x1aa3b8, emissiveIntensity: .9, roughness: .25 }), black = mat(0x05121a, { roughness: .3 }), white = mat(0xffffff);
  const body = pivot(g, 0, 0, 0);
  box(body, 2.0, 1.8, 1.6, ghost, 0, 3.0, 0); box(body, 1.8, 1.0, 1.45, ghost, 0, 1.75, 0);
  for (let i = 0; i < 6; i++) box(body, .3, i % 2 ? .45 : .8, 1.3, ghost, -.75 + i * .3, i % 2 ? 1.05 : .85, 0);
  [-1, 1].forEach(s => { box(body, .34, .56, .06, black, s * .42, 3.1, .81); box(body, .12, .14, .07, white, s * .38, 3.25, .82); });
  const mouth = box(body, .4, .4, .06, black, 0, 2.45, .81);
  const hands = [-1, 1].map(() => box(body, .5, .5, .5, ghost, 0, 0, 0));
  const halo = glowSprite(0x2de2e6, 6); halo.position.y = 2.6; halo.material.opacity = .35; body.add(halo);
  return finish(g, [ghost], ['I', 'ME', 'HIM'], '#2de2e6', (t) => { body.position.y = .5 + Math.sin(t * 1.6) * .3; body.rotation.z = Math.sin(t * 1.1) * .08; mouth.scale.y = .3 + Math.abs(Math.sin(t * 3)) * .3; hands.forEach((h, i) => h.position.set((i ? 1 : -1) * (1.5 + Math.sin(t * 2 + i) * .15), 2.3 + Math.sin(t * 2.4 + i * 2) * .25, .4)); });
}
function buildChrono() {
  const { box, mat } = voxKit(), g = new THREE.Group();
  const gold = mat(0xffc93c, { metalness: .8, roughness: .3, emissive: 0x3a2200 }), dark = mat(0x2a1a3a, { metalness: .4 }), red = mat(0x400010, { emissive: 0xff2e63, emissiveIntensity: 2 }), plumeM = mat(0xff2e63, { emissive: 0x550015 }), cape = M(0xb3123f, { side: THREE.DoubleSide });
  [-1, 1].forEach(s => { box(g, .5, 1.3, .55, dark, s * .42, .65, 0); box(g, .6, .25, .75, gold, s * .42, .12, .08); });
  box(g, 1.7, 1.7, 1.1, gold, 0, 2.15, 0); box(g, 1.75, .22, 1.15, dark, 0, 1.5, 0);
  [-1, 1].forEach(s => box(g, .75, .6, .95, gold, s * 1.1, 2.85, 0));
  const head = pivot(g, 0, 3.15, 0); box(head, 1.0, 1.0, 1.0, gold, 0, .5, 0); box(head, .84, .16, .06, red, 0, .52, .52);
  [0, 1, 2].forEach(i => box(head, .24, .24, .5, plumeM, 0, 1.12 + i * .2, -.1 - i * .18));
  const cp = new THREE.Mesh(PLANEG, cape); cp.scale.set(1.9, 2.5, 1); cp.position.set(0, 2.1, -.6); cp.rotation.x = .08; g.add(cp);
  const shield = pivot(g, -1.4, 2.3, .75); box(shield, 1.8, 1.8, .16, dark, 0, 0, 0);
  const face = new THREE.Mesh(PLANEG, new THREE.MeshStandardMaterial({ map: clockTex(), emissive: 0x332211 })); face.scale.set(1.55, 1.55, 1); face.position.z = .09; shield.add(face);
  const hg = new THREE.BoxGeometry(.08, .5, .04); hg.translate(0, .22, 0); const mg = new THREE.BoxGeometry(.06, .72, .04); mg.translate(0, .33, 0);
  const hh = new THREE.Mesh(hg, dark); hh.position.z = .12; shield.add(hh); const mh = new THREE.Mesh(mg, M(0x000000, { emissive: 0xff2e63, emissiveIntensity: 1.5 })); mh.position.z = .14; shield.add(mh);
  return finish(g, [gold, dark], ['-ED?', 'SWAM', 'LAIN'], '#ffc93c', (t) => { mh.rotation.z = -t * 3; hh.rotation.z = -t * .4; g.position.y = Math.abs(Math.sin(t * 1.8)) * .06; shield.rotation.y = Math.sin(t) * .2; cp.rotation.x = .08 + Math.sin(t * 2) * .06; head.rotation.y = Math.sin(t * .8) * .2; });
}
function buildTwins() {
  const { box, mat } = voxKit(), g = new THREE.Group();
  const mA = mat(0xff3fa4, { emissive: 0x5a0033, roughness: .3 }), mB = mat(0x7dff4d, { emissive: 0x1a5500, roughness: .3 }), white = mat(0xffffff), black = mat(0x111111), goldM = mat(0xffc93c, { metalness: .8, roughness: .3, emissive: 0x332200 });
  const twins = [mA, mB].map((m, i) => {
    const t = new THREE.Group(); g.add(t);
    box(t, 1.5, 1.5, 1.5, m, 0, 0, 0);
    [-1, 1].forEach(s => { box(t, .42, .42, .06, white, s * .35, .2, .76); box(t, .2, .2, .07, black, s * .35 + (i ? -.08 : .08), .16, .79); });
    box(t, .6, .12, .06, black, 0, -.35, .76);
    box(t, .9, .2, .9, goldM, 0, .85, 0); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(t, .2, .3, .2, goldM, sx * .35, 1.08, sz * .35));
    const echo = new THREE.Mesh(BOXG, new THREE.MeshBasicMaterial({ color: m.color, transparent: true, opacity: .18, depthWrite: false })); echo.scale.setScalar(1.5); g.add(echo);
    return { t, echo, i };
  });
  return finish(g, [mA, mB], ['THEIR', 'THERE', 'NO NO'], '#ff3fa4', (t) => {
    twins.forEach(o => { const a = t * 1.4 + o.i * Math.PI; o.t.position.set(Math.cos(a) * 1.25, 2.3 + Math.sin(t * 3 + o.i) * .35, Math.sin(a) * .6); o.t.rotation.y = -a * .3; o.echo.position.set(Math.cos(a - .5) * 1.25, 2.3 + Math.sin(t * 3 + o.i - .5) * .35, Math.sin(a - .5) * .6); o.echo.rotation.y = o.t.rotation.y; });
  });
}
const MUD_PAL = { k: '#111111', b: '#17110d', m: '#5a1a1a', t: '#ff6b81' };
const MFACE = (r2, r3, r4, r6, r7) => pixTex(['........', '........', r2, r3, r4, '........', r6, r7], MUD_PAL);
const MUD_FACES = {
  smug: MFACE('bb....bb', '.kk..kk.', '........', '..mmmmm.', '......m.'),
  shock: MFACE('.bb..bb.', '.kk..kk.', '.kk..kk.', '...mm...', '...mm...'),
  laugh: MFACE('bb....bb', '........', '.kk..kk.', '.mmmmmm.', '..mttm..')
};
function buildMudabbir() {
  const { box, mat } = voxKit(), g = new THREE.Group();
  const suit = mat(0x24337e, { roughness: .6 }), skin = mat(0xc68a5c, { roughness: .6 }), hair = mat(0x17110d), shirt = mat(0xf4f1ea), tie = mat(0xff2e63, { emissive: 0x550015 }),
    gold = mat(0xffc93c, { metalness: .8, roughness: .3, emissive: 0x332200 }), pants = mat(0x161d40), black = mat(0x111111), lapel = mat(0x1a2560), cape = M(0x6a2ac0, { side: THREE.DoubleSide, emissive: 0x220a44 });
  [-1, 1].forEach(s => { box(g, .44, 1.3, .48, pants, s * .27, .75, 0); box(g, .5, .2, .66, black, s * .27, .1, .08); });
  box(g, 1.35, 1.5, .8, suit, 0, 2.15, 0); box(g, 1.15, .55, .25, suit, 0, 1.75, .45);
  box(g, .42, 1.25, .06, shirt, 0, 2.3, .41); box(g, .18, .95, .07, tie, 0, 2.2, .45); box(g, .26, .16, .08, tie, 0, 2.75, .45);
  [-1, 1].forEach(s => box(g, .18, .9, .06, lapel, s * .3, 2.4, .42));
  const emblem = textSprite('M', '#ffc93c', .45); emblem.position.set(-.47, 2.5, .52); g.add(emblem);
  const armL = pivot(g, -.86, 2.8, 0); box(armL, .36, 1.15, .42, suit, 0, -.52, 0); box(armL, .32, .28, .34, skin, 0, -1.2, 0);
  box(armL, .08, .72, .56, mat(0x8a5a2a), .2, -1.15, .22); box(armL, .09, .55, .42, shirt, .22, -1.1, .22);
  const armR = pivot(g, .86, 2.8, 0); box(armR, .36, 1.15, .42, suit, 0, -.52, 0); box(armR, .32, .28, .34, skin, 0, -1.2, 0);
  armL.rotation.z = .12; armL.rotation.x = -.5; armR.rotation.z = -2.4; armR.rotation.x = -.3;
  box(g, .4, .2, .4, skin, 0, 2.95, 0);
  const head = pivot(g, 0, 3.02, 0);
  box(head, .95, 1.0, .9, skin, 0, .5, 0); box(head, 1.0, .28, .95, hair, 0, 1.02, 0); box(head, 1.0, .5, .3, hair, 0, .75, -.33);
  [-1, 1].forEach(s => box(head, .08, .4, .5, hair, s * .5, .7, -.05));
  const faceM = facePlane(head, .95, 1.0, 0, .5, .452, MUD_FACES.smug);
  const lens = mat(0x9fe8ff, { transparent: true, opacity: .28, emissive: 0x2de2e6, emissiveIntensity: .3, roughness: .05 });
  [-1, 1].forEach(s => { const x = s * .23; box(head, .4, .07, .06, gold, x, .76, .48); box(head, .4, .07, .06, gold, x, .48, .48); box(head, .07, .35, .06, gold, x - .17, .62, .48); box(head, .07, .35, .06, gold, x + .17, .62, .48); box(head, .3, .22, .02, lens, x, .62, .47); });
  box(head, .14, .05, .06, gold, 0, .66, .48); box(head, .14, .2, .14, skin, 0, .48, .5);
  const stache = box(head, .56, .11, .08, hair, 0, .36, .48);
  const cp = new THREE.Mesh(PLANEG, cape); cp.scale.set(2.1, 2.9, 1); cp.position.set(0, 1.75, -.48); cp.rotation.x = .1; g.add(cp);
  const orbM = M(0x3a0a6e, { emissive: 0xb048ff, emissiveIntensity: 2, roughness: .1 });
  const orb = new THREE.Mesh(new THREE.BoxGeometry(.55, .55, .55), orbM); g.add(orb);
  const orbGlow = glowSprite(0xb048ff, 2.2); orb.add(orbGlow); const q = textSprite('?', '#ffffff', .6); q.position.z = .4; orb.add(q);
  const aura = new THREE.Mesh(new THREE.TorusGeometry(1.6, .05, 8, 60), new THREE.MeshBasicMaterial({ color: 0xb048ff, transparent: true, opacity: .7 })); aura.rotation.x = Math.PI / 2; aura.position.y = .1; g.add(aura);
  const aura2 = aura.clone(); aura2.material = aura.material.clone(); aura2.scale.setScalar(1.3); g.add(aura2);
  blobShadow(g, 2.4);
  const handWorld = new THREE.Vector3();
  let faceT = 0;
  const o = finish(g, [suit, skin, shirt, hair], [], '#fff', (t) => {
    head.rotation.y = Math.sin(t * .6) * .2; head.rotation.z = Math.sin(t * .9) * .05;
    g.position.y = Math.sin(t * 1.5) * .05 + (o.hover || 0);
    stache.rotation.z = Math.sin(t * 5) * .06;
    if (!o.orbFree) { armR.updateWorldMatrix(true, false); handWorld.set(0, -1.45, 0); armR.localToWorld(handWorld); g.worldToLocal(handWorld); orb.position.copy(handWorld); }
    orb.rotation.y = t * 2; orb.rotation.x = t * 1.3; aura.rotation.z = t; aura2.rotation.z = -t * .7; aura.position.y = .1 + Math.sin(t * 2) * .05;
    cp.rotation.x = .1 + Math.sin(t * 1.7) * .08; armR.rotation.z = -2.4 + Math.sin(t * 1.3) * .12;
    if (faceT > 0) { faceT -= 1 / 60; if (faceT <= 0) faceM.map = MUD_FACES.smug; }
  });
  Object.assign(o, { orb, orbM, aura, aura2, armR, skin, isBoss: true, setFace(n, dur = 1.5) { faceM.map = MUD_FACES[n] || MUD_FACES.smug; faceT = dur; } });
  o.group.scale.setScalar(1.3); o.group.userData.bubH = 6.4;
  return o;
}
const CAT_FACE = pixTex(['........', '.gg..gg.', '.gk..kg.', '........', '........', '........', '........'], { g: '#7dff4d', k: '#0b1a00' });
function buildRolf() {
  const { box, mat } = voxKit(), g = new THREE.Group(), body = pivot(g, 0, 0, 0);
  const OR = 0xf2a03d, ST = 0xb8661c, CR = 0xffe6c0, PK = 0xff9fb2;
  box(body, .5, .4, .82, OR, 0, .46, 0); [-.22, 0, .22].forEach(z => box(body, .52, .06, .1, ST, 0, .67, z)); box(body, .36, .12, .5, CR, 0, .27, .05);
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => { const p = pivot(body, sx * .16, .3, sz * .28); box(p, .13, .3, .13, OR, 0, -.15, 0); box(p, .14, .06, .16, CR, 0, -.28, .02); return p; });
  const head = pivot(body, 0, .66, .42); box(head, .54, .46, .44, OR, 0, .12, 0);
  [-1, 1].forEach(s => { box(head, .14, .18, .08, OR, s * .17, .43, -.02); box(head, .07, .1, .09, PK, s * .17, .41, 0); });
  box(head, .26, .12, .08, CR, 0, -.02, .23); box(head, .08, .06, .04, PK, 0, .05, .28);
  [-1, 1].forEach(s => box(head, .2, .02, .02, 0xffffff, s * .22, 0, .26));
  facePlane(head, .54, .46, 0, .12, .222, CAT_FACE);
  const tail = []; let tp = pivot(body, 0, .6, -.4); for (let i = 0; i < 3; i++) { box(tp, .1, .1, .26, i === 2 ? ST : OR, 0, 0, -.13); tail.push(tp); tp = pivot(tp, 0, 0, -.26); }
  tail[0].rotation.x = .8;
  const hit = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); hit.position.y = .5; g.add(hit);
  blobShadow(g, 1);
  g.userData = { hit, tail, legs, head, body, ph: 0, yaw: 0, bubH: 1.5 }; g.visible = false; g.scale.setScalar(1.1);
  return g;
}
function buildPlayer() {
  const { box } = voxKit(), g = new THREE.Group(), body = pivot(g, 0, 0, 0), rig = pivot(body, 0, 0, 0);
  const SK = 0xf0b98a, HOOD = 0x19b6c9, HOOD2 = 0x0f7c8c, PANTS = 0x2b3a8f, SHOE = 0xffffff, HAIR = 0x4a2c17, CAP = 0xff2e63;
  const legs = [-1, 1].map(s => { const p = pivot(rig, s * .21, .78, 0); box(p, .32, .62, .34, PANTS, 0, -.31, 0); box(p, .36, .17, .48, SHOE, 0, -.7, .05); box(p, .37, .05, .49, CAP, 0, -.6, .05); return p; });
  box(rig, .92, .86, .54, HOOD, 0, 1.2, 0); box(rig, .6, .2, .08, HOOD2, 0, .95, .27);
  box(rig, .24, .3, .06, 0xffc93c, 0, 1.32, .28, { emissive: 0xffa000, emissiveIntensity: .8 });
  [-1, 1].forEach(s => box(rig, .05, .22, .04, 0xffffff, s * .12, 1.5, .28));
  const arms = [-1, 1].map(s => { const p = pivot(rig, s * .6, 1.56, 0); box(p, .27, .62, .3, HOOD, 0, -.27, 0); box(p, .25, .2, .27, SK, 0, -.66, 0); return p; });
  const head = pivot(rig, 0, 1.64, 0);
  box(head, .9, .86, .86, SK, 0, .43, 0); box(head, .96, .3, .92, HAIR, 0, .8, -.02); box(head, .96, .5, .25, HAIR, 0, .55, -.34);
  [-1, 1].forEach(s => box(head, .08, .3, .5, HAIR, s * .47, .6, -.1));
  box(head, 1.0, .2, .98, CAP, 0, .98, 0); box(head, .62, .07, .42, CAP, 0, .92, -.66); box(head, .14, .08, .14, 0xffffff, 0, 1.1, 0);
  const faceM = facePlane(head, .9, .86, 0, .43, .432, FACES.happy);
  const capeTex = canvasTex(128, 160, (gg) => { gg.fillStyle = '#14143a'; gg.fillRect(0, 0, 128, 160); gg.strokeStyle = '#ffc93c'; gg.lineWidth = 8; gg.strokeRect(6, 6, 116, 148); gg.fillStyle = '#ffc93c'; gg.font = '900 96px Futura, Arial Black, sans-serif'; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText('P', 64, 84); });
  const capeP = pivot(rig, 0, 1.62, -.29); const cp = new THREE.Mesh(PLANEG, M(0xffffff, { map: capeTex, side: THREE.DoubleSide, emissive: 0x0a0a22 })); cp.scale.set(.8, 1.05, 1); cp.position.y = -.52; cp.rotation.y = Math.PI; capeP.add(cp);
  blobShadow(g, 1.5);
  const auraM = new THREE.MeshBasicMaterial({ color: 0x2de2e6, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.95, .06, 8, 48), auraM); ring.rotation.x = Math.PI / 2; ring.position.y = .06; g.add(ring);
  const n = 40, pp = new Float32Array(n * 3), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pm = new THREE.PointsMaterial({ color: 0x2de2e6, size: .2, map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const pts = new THREE.Points(pg, pm); body.add(pts);
  const seeds = Array.from({ length: n }, () => ({ a: rand(0, 6.28), r: rand(.6, 1.1), h: rand(0, 3), s: rand(.6, 1.4) }));
  const A = { run: 0, air: false, land: 0, cheer: 0, ph: 0, blink: 2.5, base: 'happy', faceT: 0 };
  const setFace = (nm, dur = 1) => { faceM.map = FACES[nm]; A.faceT = dur; };
  const update = (t, dt) => {
    A.ph += dt * (4 + A.run * 9);
    const sw = Math.sin(A.ph) * .95 * A.run;
    if (A.air) { legs[0].rotation.x = -.7; legs[1].rotation.x = .35; arms[0].rotation.x = -2.6; arms[1].rotation.x = -2.6; arms[0].rotation.z = -.3; arms[1].rotation.z = .3; }
    else if (A.cheer > 0) { A.cheer -= dt; legs[0].rotation.x = legs[1].rotation.x = 0; arms.forEach((a, i) => { a.rotation.x = -2.9 + Math.sin(t * 14 + i * 2) * .25; a.rotation.z = (i ? .25 : -.25); }); }
    else { legs[0].rotation.x = sw; legs[1].rotation.x = -sw; arms[0].rotation.x = -sw * .9; arms[1].rotation.x = sw * .9; arms[0].rotation.z = -.08 - (1 - A.run) * Math.sin(t * 2.4) * .04; arms[1].rotation.z = .08 + (1 - A.run) * Math.sin(t * 2.4) * .04; }
    rig.rotation.x = A.run * .16;
    A.land *= Math.exp(-dt * 9);
    const breathe = Math.sin(t * 2.4) * .02 * (1 - A.run), bob = A.air ? 0 : Math.abs(Math.sin(A.ph)) * .08 * A.run;
    rig.scale.set(1 + A.land * .22, 1 - A.land * .28 + breathe, 1 + A.land * .22); rig.position.y = bob;
    head.rotation.z = Math.sin(t * 1.3) * .06 * (1 - A.run); head.rotation.y = Math.sin(t * .7) * .18 * (1 - A.run);
    capeP.rotation.x = .12 + A.run * .7 + (A.air ? .5 : 0) + Math.sin(t * 2.5) * .06;
    if (A.faceT > 0) { A.faceT -= dt; if (A.faceT <= 0) faceM.map = FACES[A.base]; }
    else { A.blink -= dt; if (A.blink < 0) { faceM.map = FACES.blink; if (A.blink < -.12) { A.blink = rand(1.8, 4.5); faceM.map = FACES[A.base]; } } }
    ring.rotation.z = t * .8;
    seeds.forEach((s, i) => { const h = (s.h + t * s.s * .7) % 3; pp[i * 3] = Math.cos(s.a + t * s.s) * s.r * (1 - h / 5); pp[i * 3 + 1] = h; pp[i * 3 + 2] = Math.sin(s.a + t * s.s) * s.r * (1 - h / 5); });
    pg.attributes.position.needsUpdate = true;
  };
  return { group: g, body, rig, update, setFace, anim: A, setBase(nm) { A.base = nm; if (A.faceT <= 0) faceM.map = FACES[nm]; }, setAura(c) { auraM.color.set(c); pm.color.set(c); } };
}
function buildSlime(col) {
  const { box, mat } = voxKit(), g = new THREE.Group(), body = pivot(g, 0, 0, 0);
  const jelly = mat(col, { transparent: true, opacity: .86, emissive: col, emissiveIntensity: .35, roughness: .2 });
  box(body, .95, .72, .95, jelly, 0, .36, 0); box(body, .5, .36, .5, mat(0xffffff, { emissive: col, emissiveIntensity: .6 }), 0, .32, 0);
  [-1, 1].forEach(s => { box(body, .24, .26, .06, 0xffffff, s * .22, .5, .48); box(body, .12, .14, .07, 0x111111, s * .22, .46, .5); });
  box(body, .3, .08, .06, 0x111111, 0, .24, .48);
  blobShadow(g, 1.2); g.userData.bubH = 1.6;
  return { g, body };
}

const player = buildPlayer(); player.group.position.copy(PLAYER_POS); player.body.rotation.y = Math.PI; scene.add(player.group);
const mudabbir = buildMudabbir(); scene.add(mudabbir.group); mudabbir.group.position.set(0, 0, 0);
const rolf = buildRolf(); scene.add(rolf);
let champ = null; // current champion object
const CHAMP_BUILDERS = { golem: buildGolem, phantom: buildPhantom, chrono: buildChrono, twins: buildTwins };

// Secret door in the wall
const DOOR_A = -Math.PI * .655;
const doorTex = canvasTex(256, 192, (g) => {
  g.fillStyle = '#1a0d2e'; g.fillRect(0, 0, 256, 192); g.fillStyle = '#2b1648'; g.beginPath(); g.moveTo(40, 192); g.lineTo(40, 70); g.arc(128, 70, 88, Math.PI, 0); g.lineTo(216, 192); g.fill();
  g.strokeStyle = '#4a2a78'; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#3a2160'; g.lineWidth = 3; for (let x = 70; x < 200; x += 30) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 192); g.stroke(); }
  g.fillStyle = '#8a6a3a';[[128, 120, 9], [116, 106, 4], [124, 102, 4], [132, 102, 4], [140, 106, 4]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
});
const doorMat = M(0xffffff, { map: doorTex, emissiveMap: doorTex, emissive: 0x000000, roughness: .7 });
const door = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), doorMat);
door.position.set(Math.cos(DOOR_A) * 14.92, .82, Math.sin(DOOR_A) * 14.92); door.lookAt(0, .82, 0); scene.add(door);
const doorLight = new THREE.PointLight(0xffc93c, 0, 8, 1.5); doorLight.position.copy(door.position).multiplyScalar(.93); doorLight.position.y = 1.5; scene.add(doorLight);

// Loot chest
const chest = new THREE.Group();
const chestLid = new THREE.Group();
const chestGlowM = new THREE.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
{
  const wood = M(0x8a4f22, { roughness: .8 }), band = M(0xffc93c, { metalness: .8, roughness: .3, emissive: 0x332200 }), inner = M(0x1a0d05);
  const add = (geo, m, x, y, z, p = chest) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };
  add(new THREE.BoxGeometry(1.7, 1, 1.15), wood, 0, .5, 0); add(new THREE.BoxGeometry(1.5, .05, .95), inner, 0, 1.0, 0);
  [-.6, .6].forEach(x => add(new THREE.BoxGeometry(.14, 1.04, 1.19), band, x, .5, 0));
  add(new THREE.BoxGeometry(1.74, .12, 1.19), band, 0, .08, 0);
  chestLid.position.set(0, 1, -.575); chest.add(chestLid);
  const lid = add(new THREE.CylinderGeometry(.58, .58, 1.7, 24, 1, false, 0, Math.PI), wood, 0, 0, .575, chestLid); lid.rotation.z = Math.PI / 2;
  [-.6, .6].forEach(x => { const b = add(new THREE.CylinderGeometry(.6, .6, .14, 24, 1, false, 0, Math.PI), band, x, 0, .575, chestLid); b.rotation.z = Math.PI / 2; });
  add(new THREE.BoxGeometry(.28, .34, .1), band, 0, .95, .6);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(.55, .75, 4, 24, 1, true), chestGlowM); glow.position.y = 3; chest.add(glow);
  chest.position.set(-.2, 0, .6); chest.visible = false; chest.scale.setScalar(1.25); scene.add(chest);
}
const chestLight = new THREE.PointLight(0xffc93c, 0, 10, 1.5); chestLight.position.set(-.2, 2.2, .8); scene.add(chestLight);

// Hidden trophy room (far behind the stands)
const ROOM = new THREE.Vector3(0, 0, -100);
const room = new THREE.Group(); room.position.copy(ROOM); scene.add(room);
const trophies = [];
let crown = null;
{
  const walls = new THREE.Mesh(new THREE.BoxGeometry(22, 10, 22), M(0x24104a, { side: THREE.BackSide, roughness: .9 })); walls.position.y = 5; room.add(walls);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), M(0xffffff, { map: canvasTex(512, 512, (g) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#3a1478' : '#22094a'; g.fillRect(i * 64, j * 64, 64, 64); } }), roughness: .25, metalness: .4 }));
  fl.rotation.x = -Math.PI / 2; fl.position.y = .01; room.add(fl);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(21.8, .15, 21.8), new THREE.MeshBasicMaterial({ color: 0xffc93c })); trim.position.y = 9.9; room.add(trim);
  const sign = labelSprite('HALL OF CHAMPIONS', '#ffc93c', 14, 3.5); sign.position.set(0, 7.6, -10.5); room.add(sign);
  const rp = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.6), new THREE.MeshBasicMaterial({ map: canvasTex(256, 300, (g) => { g.fillStyle = '#ffc93c'; g.fillRect(0, 0, 256, 300); g.fillStyle = '#2a0f4a'; g.fillRect(12, 12, 232, 276); g.font = '120px serif'; g.textAlign = 'center'; g.fillText('🐱', 128, 150); g.fillStyle = '#ffc93c'; g.font = '900 30px Futura, Arial Black, sans-serif'; g.fillText('ROLF', 128, 230); g.font = '700 20px Futura, Arial, sans-serif'; g.fillText('KEEPER OF THE KEY', 128, 262); }) }));
  rp.position.set(-10.9, 4, 0); rp.rotation.y = Math.PI / 2; room.add(rp);
  const ped = M(0x3a2a5a, { metalness: .4, roughness: .4 });
  const cupProfile = [[0, 0], [.4, 0], [.42, .08], [.12, .2], [.1, .55], [.18, .65], [.45, .85], [.55, 1.35], [.5, 1.37], [0, 1.0]].map(([x, y]) => new THREE.Vector2(x, y));
  const cupGeo = new THREE.LatheGeometry(cupProfile, 32);
  CORE_RULES.forEach((k, i) => {
    const a = Math.PI * (.1 + i / 5 * .8), r = 8, x = -Math.cos(a) * r, z = -Math.sin(a) * r * .8 - .5;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.7, .8, 1.3, 20), ped); p.position.set(x, .65, z); room.add(p);
    const cupM = M(0x99a0c0, { metalness: .2, roughness: .1, transparent: true, opacity: .35 });
    const cup = new THREE.Mesh(cupGeo, cupM); cup.position.set(x, 1.3, z); cup.scale.setScalar(1.3); room.add(cup);
    const lab = labelSprite(RULES[k].short.toUpperCase(), '#2de2e6', 2.4, .6); lab.position.set(x, 3.55, z); room.add(lab);
    trophies.push({ k, cup, cupM });
  });
  crown = new THREE.Group();
  const gold = M(0xffc93c, { metalness: .9, roughness: .2, emissive: 0x553300 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, .45, 32, 1, true), gold); crown.add(band);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const c = new THREE.Mesh(new THREE.ConeGeometry(.2, .6, 8), gold); c.position.set(Math.cos(a) * .78, .5, Math.sin(a) * .78); crown.add(c);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(.1, 10, 8), M([0xff2e63, 0x2de2e6, 0x7dff4d][i % 3], { emissive: [0xff2e63, 0x2de2e6, 0x7dff4d][i % 3], emissiveIntensity: .8 })); gem.position.set(Math.cos(a) * .82, 0, Math.sin(a) * .82); crown.add(gem); }
  const cp = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.2, 1.6, 24), ped); cp.position.set(0, .8, 1.2); room.add(cp);
  crown.position.set(0, 2.5, 1.2); room.add(crown);
  const cg = glowSprite(0xffc93c, 4.5); cg.position.copy(crown.position); room.add(cg);
  const l1 = new THREE.PointLight(0xffe2a0, 60, 26, 1.2); l1.position.set(0, 8, 2); room.add(l1);
  const l2 = new THREE.PointLight(0xb48cff, 30, 20, 1.2); l2.position.set(0, 4, 1.2); room.add(l2);
}

// ======================================================================
// FX: particles, confetti, beams
// ======================================================================
const bursts = [];
function burst(pos, color, n = 60, speed = 6, life = 1, size = .35, grav = -7) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = [], col = new Float32Array(n * 3), base = new THREE.Color(color);
  for (let i = 0; i < n; i++) { p[i * 3] = pos.x; p[i * 3 + 1] = pos.y; p[i * 3 + 2] = pos.z; const d = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(.3, 1)); v.push(d);
    const c = base.clone().offsetHSL(rand(-.04, .04), 0, rand(-.1, .2)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const pts = new THREE.Points(g, m); scene.add(pts); bursts.push({ pts, v, life, t: 0, grav });
}
function updateBursts(dt) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i]; b.t += dt; const p = b.pts.geometry.attributes.position;
    for (let j = 0; j < b.v.length; j++) { b.v[j].y += b.grav * dt; b.v[j].multiplyScalar(.985); p.array[j * 3] += b.v[j].x * dt; p.array[j * 3 + 1] += b.v[j].y * dt; p.array[j * 3 + 2] += b.v[j].z * dt; }
    p.needsUpdate = true; b.pts.material.opacity = Math.max(0, 1 - b.t / b.life);
    if (b.t >= b.life) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(i, 1); }
  }
}
const CONF_N = 500;
const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(.26, .14), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONF_N);
const confData = [];
{ const cols = ['#ffc93c', '#ff2e63', '#2de2e6', '#7dff4d', '#b48cff', '#ffffff'].map(c => new THREE.Color(c));
  for (let i = 0; i < CONF_N; i++) { confetti.setColorAt(i, pick(cols)); confData.push({ p: new THREE.Vector3(0, -50, 0), v: new THREE.Vector3(), r: new THREE.Euler(), s: rand(2, 6), alive: false }); dummy.position.set(0, -50, 0); dummy.updateMatrix(); confetti.setMatrixAt(i, dummy.matrix); }
  confetti.frustumCulled = false; scene.add(confetti); }
function confettiRain(n = 200, center = new THREE.Vector3(0, 0, 0)) {
  let made = 0;
  for (const c of confData) { if (made >= n) break; if (c.alive) continue; c.alive = true; made++; c.p.set(center.x + rand(-9, 9), rand(9, 16), center.z + rand(-7, 7)); c.v.set(rand(-1, 1), rand(-2.5, -1), rand(-1, 1)); c.r.set(rand(0, 6), rand(0, 6), rand(0, 6)); }
}
function updateConfetti(dt) {
  let any = false;
  confData.forEach((c, i) => { if (!c.alive) return; any = true; c.p.addScaledVector(c.v, dt); c.v.x += Math.sin(clockSec * 2 + i) * dt * 2; c.r.x += c.s * dt; c.r.y += c.s * .7 * dt;
    if (c.p.y < 0) { c.alive = false; c.p.y = -50; } dummy.position.copy(c.p); dummy.rotation.copy(c.r); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); confetti.setMatrixAt(i, dummy.matrix); });
  if (any || confetti.userData.wasAny) confetti.instanceMatrix.needsUpdate = true; confetti.userData.wasAny = any;
}
function flashScreen(op = .5, col = '#fff') { const f = $('#flash'); f.style.background = col; f.style.transition = 'none'; f.style.opacity = op; requestAnimationFrame(() => { f.style.transition = 'opacity .35s'; f.style.opacity = 0; }); }
function shake(m) { cam.shake = Math.max(cam.shake, m); }
let hitstop = 0;
async function zapBeam(from, to, color = 0x2de2e6) {
  const L = from.distanceTo(to), mid = from.clone().add(to).multiplyScalar(.5);
  const mk = (r, op) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 10, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.copy(mid); m.quaternion.setFromUnitVectors(_up, to.clone().sub(from).normalize()); scene.add(m); return m; };
  const core = mk(.07, 1), outer = mk(.32, .35); core.material.color.lerp(new THREE.Color(0xffffff), .6);
  burst(from, color, 20, 3, .4, .3, 0);
  await tween(260, e => { core.scale.set(1 - e * .8, 1, 1 - e * .8); outer.scale.set(1 + e, 1, 1 + e); core.material.opacity = 1 - e; outer.material.opacity = .35 * (1 - e); });
  [core, outer].forEach(m => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); });
}
function champFlash(obj) { if (!obj) return; obj.flashT = .14; obj.mats.forEach(m => { m.emissive.set(0xffffff); m.emissiveIntensity = 1.2; }); }
function updateChampFlash(obj, dt) { if (!obj || obj.flashT <= 0) return; obj.flashT -= dt; if (obj.flashT <= 0) obj.mats.forEach(m => { m.emissive.copy(m.userData.e0); m.emissiveIntensity = m.userData.i0; }); }
async function squash(obj, amt = .25) { const g = obj.group, s0 = g.scale.x; await tween(260, e => { const k = Math.sin(e * Math.PI) * amt; g.scale.set(s0 * (1 + k), s0 * (1 - k), s0 * (1 + k)); }); g.scale.setScalar(s0); }

// ======================================================================
// RAYCAST CLICKS (Rolf, secret door, chest)
// ======================================================================
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
function hitTest(ev) {
  const r = canvas.getBoundingClientRect(); mouse.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const targets = [];
  if (rolf.visible) targets.push(rolf.userData.hit);
  targets.push(door);
  if (chest.visible) targets.push(...chest.children);
  if (S.inRoom && crown) targets.push(...crown.children);
  const hits = ray.intersectObjects(targets, false); return hits[0]?.object || null;
}
let hoverT = 0;
canvas.addEventListener('pointermove', ev => { const now = performance.now(); if (now - hoverT < 70) return; hoverT = now; canvas.style.cursor = hitTest(ev) ? 'pointer' : 'default'; });
canvas.addEventListener('pointerdown', ev => {
  const o = hitTest(ev); if (!o) return;
  if (o === rolf.userData.hit) petRolf();
  else if (o === door) clickDoor();
  else if (chest.visible && chest.children.includes(o)) S.ui.openChest?.();
  else if (S.inRoom) S.ui.claimCrown?.();
});

// ======================================================================
// MOVEMENT LAYER: hero control, bursts, hazards, answer pads, sidekick, bubbles
// ======================================================================
const START = new THREE.Vector3(0, 0, 8.6), PAD_Z = 4.0, ARENA_R = 13.4, ENC_SIZE = 4, BOSS_ENC = 3;
const QCAM = { pos: new THREE.Vector3(0, 8.6, 19.5), look: new THREE.Vector3(0, 1.6, -.5) };
const keys = { up: false, down: false, left: false, right: false };
const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const PLAY = { ctrl: false, explore: false, y: 0, vy: 0, vel: new THREE.Vector3(), grounded: true, coyote: 0, jumpBuf: 0, hearts: 3, inv: 0, stun: 0, cp: START.clone(), burst: null, pads: null, padsArmed: false, onPick: null, burstN: 0, tutShown: false, yaw: Math.PI, dustT: 0, keyPos: null, sniff: 0, doorLock: false };
addEventListener('keydown', e => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  const k = KEYMAP[e.code];
  if (k) { keys[k] = true; if (PLAY.ctrl) e.preventDefault(); }
  if (e.code === 'Space' && PLAY.ctrl) { e.preventDefault(); PLAY.jumpBuf = .16; }
});
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

const GO_LINES = ["Let's GO!", 'Crystals, here I come!', 'Watch this!', 'Easy peasy... I hope!', 'Time to move!'];
const DODGE_LINES = ['Too slow!', 'Missed me!', 'Hop!', 'Nope!', 'Whoa, close one!'];
const HIT_LINES = ['BOOM! Rule power!', 'Read the rule, win the duel!', 'Ha! Got it!', 'Nailed it!', 'Too easy!'];
const OOPS_LINES = ['Hmm... rule check!', 'Oops. Reading the card...', 'Okay, okay, I see it now.'];
const OUCH_LINES = ['Oof!', 'Ow ow ow!', 'Hey!', 'Ouch!'];
const BOP_LINES = ['Back to the dictionary!', 'Boop! Fixed!', 'Sent home!', 'Spell-checked!'];
const PET_LINES = ['Mrrp! *purr*', 'Mrow? (snacks?)', '*headbutt*', 'Purrrrr...', 'Mrrow! Go get them!'];
const TYPO_LINES = ['me and him goed!', 'THEIR here!!', "I ain't got no rules!", 'between you and I!', 'the box of crayons ARE mine', 'I swimmed here!', 'there going down!'];
const ROUND_TAUNTS = [
  ['GRUMBLOCK SMASH... agreeably!', 'The box of crayons ARE... IS... GRRR!'],
  ['Between you and I... oooOOO!', 'Boo! Him and me will stop you!'],
  ['Tick-tock! I swimmed here yesterday!', 'TIME WAVES, incoming!'],
  ["We ain't got no mercy!", 'Their coming! THERE coming!']
];
const BOSS_TAUNTS = ['Shockwave of SUBJECT-VERB AGREEMENT!', 'Did you CHECK your work?', 'Behold: my long-division wave!', 'Estimate THIS!', 'Quotient zero... of ESCAPE!'];

// --- letter crates (obstacles) ---
const OBST = [];
function letterTex(ch) { return canvasTex(128, 128, (g) => { g.fillStyle = '#8a4f22'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#6e3a17'; g.fillRect(0, 40, 128, 6); g.fillRect(0, 84, 128, 6); g.strokeStyle = '#ffc93c'; g.lineWidth = 10; g.strokeRect(5, 5, 118, 118); g.fillStyle = '#ffc93c'; g.font = '900 78px Futura, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 70); }); }
const CRATE_MATS = ['A', 'B', 'C', '?', '!', 'Z'].map(ch => M(0xffffff, { map: letterTex(ch), roughness: .8 }));
[[-9.6, -1.5], [9.8, -1.2], [-9.2, 6.6], [9.4, 6.4], [-5.5, -9.5], [6, -9.6]].forEach(([x, z], i) => {
  const m = new THREE.Mesh(BOXG, CRATE_MATS[i]); m.scale.setScalar(1.6); m.position.set(x, .8, z); m.rotation.y = rand(-.4, .4); scene.add(m);
  OBST.push({ x, z, r: 1.2 });
});

// --- helpers ---
function foeCenter() { return S.boss ? mudabbir.group.position : CHAMP_POS; }
function foeObj() { return S.boss ? mudabbir : champ; }
function heroAt(p, faceTo) {
  const g = player.group; g.position.set(p.x, 0, p.z); PLAY.y = 0; PLAY.vy = 0; PLAY.vel.set(0, 0, 0); player.body.position.y = 0;
  if (faceTo) PLAY.yaw = Math.atan2(faceTo.x - p.x, faceTo.z - p.z); player.body.rotation.y = PLAY.yaw; PLAYER_POS.set(p.x, 0, p.z);
  rolf.position.set(p.x - 1.4, 0, p.z + .8);
}
async function heroHop(to, ms = 520) {
  const a = player.group.position.clone(); PLAY.ctrl = false; PLAY.vel.set(0, 0, 0);
  if (a.distanceTo(to) < .3) return;
  PLAY.yaw = Math.atan2(to.x - a.x, to.z - a.z); player.anim.air = true; player.anim.hop = true;
  tone(380, .18, { type: 'square', to: 760, vol: .05, lp: 2200 });
  await tween(ms, e => { player.group.position.lerpVectors(a, to, e); player.body.position.y = Math.sin(e * Math.PI) * 1.7; });
  player.body.position.y = 0; player.anim.air = false; player.anim.hop = false; player.anim.land = .6; PLAY.y = 0;
  const f = foeCenter(); PLAY.yaw = Math.atan2(f.x - to.x, f.z - to.z);
  burst(to.clone().setY(.15), 0xcbb8ff, 10, 2.5, .35, .25, 0);
}
function collide(p, r) {
  const L = Math.hypot(p.x, p.z); if (L > ARENA_R) { p.x *= ARENA_R / L; p.z *= ARENA_R / L; }
  for (const o of OBST) push(p, o.x, o.z, o.r + r);
  if (S.boss ? mudabbir.group.visible : champ) { const f = foeCenter(); push(p, f.x, f.z, (S.boss ? 2.0 : 1.6) + r); }
}
function push(p, x, z, m) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < m && d > 1e-4) { p.x = x + dx / d * m; p.z = z + dz / d * m; } }

// --- speech bubbles (anchored to characters) ---
const bubbles = [], _bp = new THREE.Vector3();
function say(obj, text, ms = 2200, kind = '') {
  if (!obj) return;
  const old = bubbles.findIndex(b => b.obj === obj); if (old >= 0) { bubbles[old].el.remove(); bubbles.splice(old, 1); }
  const el = document.createElement('div'); el.className = 'bub ' + kind; el.textContent = text; $('#bubbles').appendChild(el);
  bubbles.push({ obj, el, until: performance.now() + ms, h: obj === player.body ? 3.0 : (obj.userData.bubH || 5.2) });
}
function updateBubbles() {
  const now = performance.now();
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    let vis = true; for (let o = b.obj; o; o = o.parent) if (!o.visible) { vis = false; break; }
    if (now > b.until || !b.obj.parent || !vis || S.inRoom) { b.el.remove(); bubbles.splice(i, 1); continue; }
    b.obj.getWorldPosition(_bp); _bp.y += b.h; _bp.project(camera);
    if (_bp.z > 1) { b.el.style.opacity = 0; continue; }
    const x = Math.max(120, Math.min(innerWidth - 120, (_bp.x + 1) / 2 * innerWidth)), y = Math.max(70, (1 - _bp.y) / 2 * innerHeight);
    b.el.style.opacity = 1; b.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
  }
}
function heroSay(text, ms) { say(player.body, text, ms, 'hero'); }

// --- HUD for bursts ---
function renderHUD() {
  const B = PLAY.burst, el = $('#obj'); if (!B) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.innerHTML = `<div class="ob-t">${B.title}</div><div class="ob-row"><span class="pips">${[0, 1, 2].map(i => `<i class="${i < B.got ? 'on' : ''}">◆</i>`).join('')}</span><span class="hearts">${[0, 1, 2].map(i => `<i class="${i < PLAY.hearts ? '' : 'lost'}">❤</i>`).join('')}</span></div>`;
}
function showTut() { $('#tut').classList.remove('hidden'); PLAY.tutShown = true; }
function hideTut() { $('#tut').classList.add('hidden'); }

// --- crystals ---
const crystalGeo = new THREE.OctahedronGeometry(.5, 0), beamGeo = new THREE.CylinderGeometry(.28, .5, 9, 16, 1, true), ringGeo = new THREE.RingGeometry(.7, .95, 32);
function makeCrystal(p) {
  const g = new THREE.Group(); g.position.set(p.x, 0, p.z);
  const gem = new THREE.Mesh(crystalGeo, new THREE.MeshStandardMaterial({ color: 0x9ff8ff, emissive: 0x2de2e6, emissiveIntensity: 1.6, roughness: .15, metalness: .2 })); gem.position.y = 1.1; gem.scale.set(1, 1.4, 1); g.add(gem);
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0x2de2e6, transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 4.5; g.add(beam);
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x2de2e6, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .05; g.add(ring);
  const glow = glowSprite(0x2de2e6, 2.6); glow.position.y = 1.1; g.add(glow);
  g.scale.setScalar(.01); tween(350, e => g.scale.setScalar(Math.max(.01, e)), ease.back);
  scene.add(g); return { g, gem, ring, beam, t: 0 };
}
function disposeTree(o) { scene.remove(o); o.traverse(n => { if (n.material) { if (n.material.map && n.material.map.userData && n.material.map.userData.tmp) n.material.map.dispose(); n.material.dispose(); } }); }
function freeSpot(minFromHero = 5) {
  const hp = player.group.position, foe = foeCenter();
  for (let i = 0; i < 80; i++) {
    const a = rand(0, Math.PI * 2), r = rand(3.5, 12), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - hp.x, z - hp.z) < minFromHero || Math.hypot(x - hp.x, z - hp.z) > 13) continue;
    if (Math.hypot(x - foe.x, z - foe.z) < 3.2) continue;
    if (OBST.some(o => Math.hypot(x - o.x, z - o.z) < o.r + 1.3)) continue;
    return new THREE.Vector3(x, 0, z);
  }
  return new THREE.Vector3(-4, 0, 6);
}
// ground arrow that points at the current crystal
const arrow = new THREE.Mesh((() => { const s = new THREE.Shape(); s.moveTo(0, .55); s.lineTo(.42, -.1); s.lineTo(.15, -.1); s.lineTo(.15, -.45); s.lineTo(-.15, -.45); s.lineTo(-.15, -.1); s.lineTo(-.42, -.1); s.closePath(); return new THREE.ShapeGeometry(s); })(), new THREE.MeshBasicMaterial({ color: 0x2de2e6, transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide }));
arrow.visible = false; scene.add(arrow);

// --- hazards ---
const waveGeo = new THREE.CylinderGeometry(1, 1, .8, 72, 1, true), teleGeo = new THREE.RingGeometry(1.5, 2.3, 48), markGeo = new THREE.RingGeometry(.85, 1.15, 40), discGeo = new THREE.CircleGeometry(.85, 32);
function spawnWave(B) {
  const o = foeCenter().clone().setY(0);
  const col = S.boss ? (S.phase2 ? 0xff2e63 : 0xb048ff) : (ROUNDS[S.round] ? ROUNDS[S.round].color : 0xff2e63);
  const mesh = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  mesh.position.set(o.x, .4, o.z); mesh.scale.set(1.6, 1, 1.6); scene.add(mesh);
  const tele = new THREE.Mesh(teleGeo, new THREE.MeshBasicMaterial({ color: 0xff2e63, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false })); tele.rotation.x = -Math.PI / 2; tele.position.set(o.x, .06, o.z); scene.add(tele);
  const speed = S.boss ? (S.phase2 ? 7.6 : 6.8) : 5.6 + Math.min(1.4, PLAY.burstN * .12);
  B.haz.push({ kind: 'wave', o, r: 1.6, t: 0, tele: .9, mesh, teleM: tele, speed, hit: false, air: false, praised: false });
  const f = foeObj(); if (f) { squash(f, .18); if (f.setFace) f.setFace('laugh', 1); }
  tone(90, .8, { type: 'sawtooth', to: 50, vol: .07, lp: 500 });
}
function spawnBlock(B) {
  const hp = player.group.position, p = new THREE.Vector3(hp.x + PLAY.vel.x * .5 + rand(-.7, .7), 0, hp.z + PLAY.vel.z * .5 + rand(-.7, .7));
  const L = Math.hypot(p.x, p.z); if (L > 12.5) p.multiplyScalar(12.5 / L);
  const marker = new THREE.Group(); marker.position.set(p.x, .07, p.z);
  const ring = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: 0xff2e63, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; marker.add(ring);
  const disc = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color: 0xff2e63, transparent: true, opacity: .25, side: THREE.DoubleSide, depthWrite: false })); disc.rotation.x = -Math.PI / 2; marker.add(disc);
  scene.add(marker);
  const mesh = new THREE.Mesh(BOXG, pick(CRATE_MATS)); mesh.scale.setScalar(1.3); mesh.position.set(p.x, 14, p.z); mesh.visible = false; scene.add(mesh);
  B.haz.push({ kind: 'block', p, t: 0, tele: 1.1, marker, mesh, vy: 0, landed: false, life: 0 });
  tone(1400, .25, { type: 'sine', to: 700, vol: .04 });
}
function spawnSlime(B) {
  const hp = player.group.position; let p;
  for (let i = 0; i < 20; i++) { const a = rand(0, 6.28); p = new THREE.Vector3(Math.cos(a) * 12, 0, Math.sin(a) * 12); if (p.distanceTo(hp) > 7) break; }
  const s = buildSlime(pick([0x7dff4d, 0xff4dd2, 0xffa94d, 0x4dc3ff])); s.g.position.copy(p); s.g.scale.setScalar(.01); scene.add(s.g);
  tween(300, e => s.g.scale.setScalar(Math.max(.01, e)), ease.back);
  burst(p.clone().setY(.5), 0x7dff4d, 25, 4, .5, .3, -3);
  B.haz.push({ kind: 'slime', s, t: 0, ph: rand(0, 6), alive: true, talkT: rand(1, 3), yaw: 0 });
}
function removeHaz(h, poof) {
  if (h.kind === 'wave') { disposeTree(h.mesh); disposeTree(h.teleM); }
  else if (h.kind === 'block') { scene.remove(h.mesh); disposeTree(h.marker); if (poof && h.landed) burst(h.p.clone().setY(.6), 0xffc93c, 14, 3, .4, .3, -2); }
  else if (h.kind === 'slime') { if (poof && h.alive) burst(h.s.g.position.clone().setY(.5), 0xffffff, 20, 4, .5, .3, -2); disposeTree(h.s.g); }
}
// --- decoy power-up (pq-beat.js): foes chase a glowing decoy and go harmless for a while ---
const DECOY = { left: 0, g: null };
function decoyOff() {
  DECOY.left = 0;
  if (DECOY.g) { disposeTree(DECOY.g); DECOY.g = null; }
}
window.addEventListener('pq:decoy', e => {
  decoyOff(); DECOY.left = e.detail.ms / 1000;
  const hp = player.group.position, a = Math.atan2(hp.x, hp.z) + 2.2, L = Math.min(9, Math.hypot(hp.x, hp.z) + 5);
  const g = new THREE.Group(); g.position.set(Math.sin(a) * L, 0, Math.cos(a) * L);
  const mat = o => new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(.9, 20, 14), mat(.95)); orb.position.y = 1.6; g.add(orb);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 9, 16, 1, true), mat(.35)); beam.position.y = 4.5; g.add(beam);
  const ring = new THREE.Mesh(markGeo, mat(.8)); ring.rotation.x = -Math.PI / 2; ring.position.y = .08; ring.scale.setScalar(2); g.add(ring);
  scene.add(g); DECOY.g = g; say(g, '?', e.detail.ms, 'typo');
  burst(g.position.clone().setY(1.1), 0xffe066, 30, 4, .6, .3, 1);
  tone(880, .15, { type: 'triangle', to: 1760, vol: .1 }); tone(660, .3, { type: 'sine', to: 330, vol: .06, t: AU.ctx ? AU.ctx.currentTime + .12 : 0 });
  const f = foeObj(); if (f && f.setFace) f.setFace('shock', 1.5);
  if (PLAY.burst) for (const h of PLAY.burst.haz) { if (h.kind === 'slime') say(h.s.g, '?', 1500, 'typo'); }
});
function heroHit(from) {
  if (PLAY.inv > 0 || !PLAY.ctrl || DECOY.left > 0) return;
  PLAY.hearts--; PLAY.inv = 1.5; PLAY.stun = .35;
  const g = player.group.position, dx = g.x - from.x, dz = g.z - from.z, d = Math.hypot(dx, dz) || 1;
  PLAY.vel.set(dx / d * 9, 0, dz / d * 9); PLAY.vy = 7; PLAY.y = Math.max(PLAY.y, .01); PLAY.grounded = false;
  player.setFace('ouch', 1); heroSay(pick(OUCH_LINES), 1200);
  sfx.hit(); shake(.25); flashScreen(.22, '#ff2e63'); burst(g.clone().setY(1.4), 0xff2e63, 30, 5, .5, .3, -4);
  renderHUD();
  if (PLAY.hearts <= 0) setTimeout(respawn, 450);
}
function respawn() {
  if (!PLAY.burst) return;
  const g = player.group.position; burst(g.clone().setY(1.2), 0x2de2e6, 50, 5, .6, .35, 1);
  heroAt(PLAY.cp, foeCenter()); PLAY.hearts = 3; PLAY.inv = 2.2; renderHUD();
  burst(PLAY.cp.clone().setY(1), 0x2de2e6, 70, 6, .8, .4, 2); sfx.levelup();
  banner('CHECKPOINT!', 'no harm done, keep going', '#2de2e6');
  say(rolf, 'Mrrow! Back on your paws!', 2000, 'cat');
}

// --- burst (movement segment between question encounters) ---
async function runBurst(boss) {
  if (S.skip) return;
  const first = !PLAY.tutShown;
  hidePanel(); S.phase = boss ? 'bossmove' : 'move';
  const r0 = Math.min(3, S.round || 0);
  const B = {
    t: 0, got: 0, haz: [], crystal: null, ended: false, first,
    title: boss ? '⚡ DODGE MR. M · GRAB 3 CRYSTALS' : '⚡ GRAB 3 WORD CRYSTALS TO CHARGE YOUR ATTACK',
    nextWave: first ? 4 : 2.2, nextBlock: 3.5, slimeT: first ? 3.5 : 1, slimeMax: first ? 1 : boss ? 3 : 2,
    blocks: !first && (boss || PLAY.burstN >= 2),
    waveGap: boss ? (S.phase2 ? [2.4, 3.2] : [2.8, 3.6]) : [3.6 - r0 * .25, 4.8 - r0 * .3],
    sniffAt: !S.keyFound && PLAY.burstN >= 1 && PLAY.burstN % 2 === 1 ? rand(5, 9) : 0
  };
  PLAY.burst = B; PLAY.hearts = 3; PLAY.inv = 0; PLAY.cp.copy(player.group.position); PLAY.explore = true; PLAY.ctrl = true; PLAY.doorLock = false;
  player.setBase('focus');
  B.crystal = makeCrystal(freeSpot());
  renderHUD(); if (first) showTut();
  heroSay(pick(GO_LINES), 1800);
  setTimeout(() => { const f = foeObj(); if (f && PLAY.burst === B) say(f.group, pick(boss ? BOSS_TAUNTS : (ROUND_TAUNTS[S.round] || ['GRRR!'])), 2400, 'foe'); }, 1500);
  const [prom, o] = pend(); B.done = o;
  S.ui.burst = () => o.resolve('OK');
  const r = await prom;
  S.ui.burst = null;
  endBurst(B);
  PLAY.burstN++;
  if (r === 'SKIP' || S.skip) return;
  banner('ATTACK CHARGED!', boss ? 'counter-attack Mr. M!' : 'answer pads incoming', '#2de2e6'); sfx.levelup(); cheer(.9, true);
  player.anim.cheer = 1.1; player.setFace('grin', 1.4);
  await wait(650);
  await heroHop(START);
  player.setBase('happy');
}
function endBurst(B) {
  if (!B || B.ended) return; B.ended = true;
  if (PLAY.burst === B) PLAY.burst = null;
  PLAY.explore = false; PLAY.ctrl = false; hideTut(); PLAY.sniff = 0; keyGlint.visible = false;
  B.haz.forEach(h => removeHaz(h, true)); B.haz.length = 0;
  if (B.crystal) { disposeTree(B.crystal.g); B.crystal = null; }
  arrow.visible = false; player.rig.visible = true; renderHUD();
}
function collectCrystal(B) {
  const c = B.crystal, p = c.g.position.clone().setY(1.1);
  B.got++; burst(p, 0x2de2e6, 60, 6, .8, .35, -2); burst(p, 0xffffff, 25, 4, .5, .3, 0); sfx.coins(3); tone(mtof(84 + B.got * 4), .25, { type: 'triangle', vol: .12 });
  floaterAt('+3 💎', p, '#9ff8ff'); setGems(3); PLAY.cp.copy(c.g.position).setY(0);
  disposeTree(c.g); B.crystal = null; renderHUD();
  if (B.first && B.got === 1) setTimeout(hideTut, 1200);
  if (B.got >= 3) { B.done.resolve('OK'); return; }
  if (Math.random() < .5) heroSay(pick(['One more!', 'Shiny!', 'Got one!', 'Yoink!']), 1200);
  B.crystal = makeCrystal(freeSpot());
}
function burstTick(dt) {
  const B = PLAY.burst; if (!B || B.ended) return;
  B.t += dt;
  const hp = player.group.position;
  if (DECOY.left > 0) { DECOY.left -= dt; if (DECOY.g) { DECOY.g.children[0].position.y = 1.6 + Math.sin(B.t * 6) * .15; DECOY.g.children[1].scale.setScalar(2 + Math.sin(B.t * 8) * .3); } if (DECOY.left <= 0) decoyOff(); }
  const dec = DECOY.left > 0 && DECOY.g ? DECOY.g.position : null;
  if (B.crystal) {
    const c = B.crystal; c.t += dt; c.gem.rotation.y += dt * 2.5; c.gem.position.y = 1.1 + Math.sin(B.t * 3) * .18; c.ring.scale.setScalar(1 + Math.sin(B.t * 5) * .12);
    if (c.t > 16) { const dx = hp.x - c.g.position.x, dz = hp.z - c.g.position.z, d = Math.hypot(dx, dz); if (d > .1) { c.g.position.x += dx / d * 1.6 * dt; c.g.position.z += dz / d * 1.6 * dt; } }
    const d = Math.hypot(hp.x - c.g.position.x, hp.z - c.g.position.z);
    if (d < 1.2 && PLAY.y < 2.4) collectCrystal(B);
    else if (B.crystal) {
      arrow.visible = d > 3.2; if (arrow.visible) { const a = Math.atan2(c.g.position.x - hp.x, c.g.position.z - hp.z); arrow.position.set(hp.x + Math.sin(a) * 1.6, .08, hp.z + Math.cos(a) * 1.6); arrow.rotation.set(-Math.PI / 2, 0, a + Math.PI); arrow.material.opacity = .6 + Math.sin(B.t * 8) * .3; }
    }
  }
  if (B.ended) return;
  // spawns
  if ((B.nextWave -= dt) <= 0) { spawnWave(B); B.nextWave = rand(B.waveGap[0], B.waveGap[1]); }
  if (B.blocks && (B.nextBlock -= dt) <= 0) { spawnBlock(B); B.nextBlock = rand(S.boss ? 2.4 : 3.2, S.boss ? 3.4 : 4.6); }
  if (B.haz.filter(h => h.kind === 'slime').length < B.slimeMax && (B.slimeT -= dt) <= 0) { spawnSlime(B); B.slimeT = 3.5; }
  if (B.sniffAt && B.t > B.sniffAt && !S.keyFound) { B.sniffAt = 0; PLAY.sniff = 10; sfx.meow(); say(rolf, 'Mrrp? *sniff sniff*', 2400, 'cat'); setTimeout(() => { if (PLAY.sniff > 0) say(rolf, 'Something SHINY over here!', 2800, 'cat'); }, 2600); }
  // hazards
  for (let i = B.haz.length - 1; i >= 0; i--) {
    const h = B.haz[i]; h.t += dt;
    if (h.kind === 'wave') {
      if (h.t < h.tele) { const k = h.t / h.tele; h.teleM.material.opacity = .4 + Math.abs(Math.sin(h.t * 18)) * .5; h.teleM.scale.setScalar(1 + k * .4); continue; }
      if (h.teleM.visible) { h.teleM.visible = false; tone(70, .5, { type: 'sine', to: 35, vol: .3 }); noise(.4, { ft: 'lowpass', f: 500, vol: .15 }); shake(.1); }
      h.r += h.speed * dt * (dec ? .3 : 1); h.mesh.scale.set(h.r, 1, h.r); h.mesh.material.opacity = .8 * Math.max(0, 1 - h.r / 16) * (dec ? .25 : 1);
      const d = Math.hypot(hp.x - h.o.x, hp.z - h.o.z), band = Math.abs(d - h.r);
      if (band < .45 && PLAY.y < .55 && !h.hit && PLAY.inv <= 0) { h.hit = true; heroHit(h.o); }
      if (band < 1 && PLAY.y >= .55) h.air = true;
      if (h.air && !h.hit && !h.praised && h.r > d + 1) { h.praised = true; if (Math.random() < .4) heroSay(pick(DODGE_LINES), 1100); cheer(.5); }
      if (h.r > 15.5) { removeHaz(h); B.haz.splice(i, 1); }
    } else if (h.kind === 'block') {
      if (h.t < h.tele) { const k = h.t / h.tele; h.marker.scale.setScalar(1.25 - k * .3 + Math.sin(h.t * 20) * .05); h.marker.children[1].material.opacity = .15 + k * .45; continue; }
      if (!h.landed) {
        h.mesh.visible = true; h.vy -= 70 * dt; h.mesh.position.y += h.vy * dt; h.mesh.rotation.y += dt * 4;
        if (h.mesh.position.y <= .65) {
          h.mesh.position.y = .65; h.landed = true; h.marker.visible = false; shake(.14); burst(h.p.clone().setY(.2), 0xcbb8ff, 24, 4, .5, .3, -2);
          tone(110, .3, { type: 'sine', to: 50, vol: .25 }); noise(.2, { ft: 'lowpass', f: 700, vol: .15 });
          if (Math.hypot(hp.x - h.p.x, hp.z - h.p.z) < 1.2 && PLAY.y < 1.3) heroHit(h.p);
        }
      } else { h.life += dt; if (h.life > 1.3) h.mesh.scale.setScalar(Math.max(.01, 1.3 * (1 - (h.life - 1.3) / .3))); if (h.life > 1.6) { removeHaz(h); B.haz.splice(i, 1); } }
    } else if (h.kind === 'slime') {
      const tg = dec || hp, sg = h.s.g.position, dx = tg.x - sg.x, dz = tg.z - sg.z, d = Math.hypot(dx, dz), dh = Math.hypot(hp.x - sg.x, hp.z - sg.z);
      const sp = h.t < .5 ? 0 : (S.boss ? 2.2 : 1.7);
      if (d > .1) { sg.x += dx / d * sp * dt; sg.z += dz / d * sp * dt; h.yaw = Math.atan2(dx, dz); }
      collide(sg, .45); h.s.g.rotation.y = h.yaw;
      const hop = Math.abs(Math.sin(h.t * 5 + h.ph)); h.s.body.position.y = hop * .45; h.s.body.scale.set(1 + (1 - hop) * .15, 1 - (1 - hop) * .2, 1 + (1 - hop) * .15);
      if ((h.talkT -= dt) <= 0) { h.talkT = rand(5, 9); say(h.s.g, pick(TYPO_LINES), 1800, 'typo'); }
      if (dh < 1.05 && PLAY.vy < 0 && PLAY.y > .3) {
        h.alive = false; PLAY.vy = 9.5; PLAY.grounded = false; player.anim.land = -.3;
        burst(sg.clone().setY(.6), 0xffffff, 30, 5, .5, .3, -3); burst(sg.clone().setY(.6), 0x7dff4d, 30, 6, .6, .3, -4);
        tone(660, .12, { type: 'square', to: 1320, vol: .07 }); sfx.coins(2); floaterAt('+5 💎', sg.clone().setY(1.2), '#7dff4d'); setGems(5); cheer(.6);
        if (Math.random() < .6) heroSay(pick(BOP_LINES), 1200);
        removeHaz(h); B.haz.splice(i, 1); B.slimeT = 3.5;
      } else if (dh < .9 && PLAY.y < .3 && h.t > .5) heroHit(sg);
    }
  }
}

// --- answer pads ---
function padTex(i, text, out) {
  return canvasTex(512, 200, (g) => {
    const r = 34; g.beginPath(); g.roundRect(8, 8, 496, 184, r); const bg = g.createLinearGradient(0, 0, 0, 200); bg.addColorStop(0, out ? '#444' : '#4a1f8a'); bg.addColorStop(1, out ? '#222' : '#22094a'); g.fillStyle = bg; g.fill();
    g.lineWidth = 8; g.strokeStyle = out ? '#666' : '#ffc93c'; g.stroke();
    g.fillStyle = out ? '#666' : '#ffc93c'; g.beginPath(); g.arc(62, 100, 36, 0, 7); g.fill(); g.fillStyle = '#22094a'; g.font = '900 46px Futura, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), 62, 103);
    g.fillStyle = out ? '#888' : '#ffffff'; g.textAlign = 'left';
    let fs = 62; const maxW = 400; g.font = `800 ${fs}px Avenir Next, Trebuchet MS, sans-serif`;
    const words = String(text).split(' '); let lines = [String(text)];
    while (fs > 30) { g.font = `800 ${fs}px Avenir Next, Trebuchet MS, sans-serif`; if (g.measureText(text).width <= maxW) { lines = [String(text)]; break; }
      let best = null; for (let k = 1; k < words.length; k++) { const a = words.slice(0, k).join(' '), b = words.slice(k).join(' '); const w = Math.max(g.measureText(a).width, g.measureText(b).width); if (!best || w < best.w) best = { w, l: [a, b] }; }
      if (best && best.w <= maxW && fs <= 52) { lines = best.l; break; } fs -= 4; }
    g.font = `800 ${fs}px Avenir Next, Trebuchet MS, sans-serif`;
    lines.forEach((l, k) => g.fillText(l, 112, 100 + (k - (lines.length - 1) / 2) * fs * 1.05, maxW));
    if (out) { g.strokeStyle = '#ff2e63'; g.lineWidth = 6; g.beginPath(); g.moveTo(110, 100); g.lineTo(490, 100); g.stroke(); }
  });
}
function spawnPads(btns) {
  clearPads();
  const n = btns.length, gap = n >= 4 ? 3.15 : 3.7, x0 = -(n - 1) / 2 * gap;
  PLAY.pads = btns.map((b, i) => {
    const out = b.classList.contains('out');
    const g = new THREE.Group(); g.position.set(x0 + i * gap, 0, PAD_Z);
    const baseM = new THREE.MeshStandardMaterial({ color: out ? 0x333344 : 0x3a1a6e, emissive: out ? 0x000000 : 0x6c2bd9, emissiveIntensity: .6, roughness: .4 });
    const base = new THREE.Mesh(BOXG, baseM); base.scale.set(2.6, .2, 1.9); base.position.y = .1; g.add(base);
    const fill = new THREE.Mesh(PLANEG, new THREE.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, opacity: .9, depthWrite: false })); fill.rotation.x = -Math.PI / 2; fill.position.y = .215; fill.scale.set(.001, 1.7, 1); g.add(fill);
    const tex = padTex(i, b.dataset.v, out); tex.userData.tmp = true;
    const lab = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); lab.scale.set(2.95, 1.15, 1); lab.position.y = 1.6; g.add(lab);
    g.scale.setScalar(.01); scene.add(g); setTimeout(() => tween(320, e => g.scale.setScalar(Math.max(.01, e)), ease.back), i * 70);
    return { g, b, val: b.dataset.v, out, hold: 0, fill, baseM, lab };
  });
  PLAY.padsArmed = false; PLAY.ctrl = true; PLAY.explore = false; PLAY.inv = 0;
}
function clearPads(delay = 0) {
  const pads = PLAY.pads; PLAY.pads = null; if (!pads) return;
  const kill = () => pads.forEach(p => disposeTree(p.g));
  if (delay) setTimeout(kill, delay); else kill();
}
function padsTick(dt) {
  const hp = player.group.position; let on = null;
  for (const p of PLAY.pads) if (!p.out && Math.abs(hp.x - p.g.position.x) < 1.3 && Math.abs(hp.z - p.g.position.z) < 1.05 && PLAY.y < .45) on = p;
  if (!on) PLAY.padsArmed = true;
  for (const p of PLAY.pads) {
    if (p !== on || !PLAY.padsArmed) p.hold = Math.max(0, p.hold - dt * 2); else p.hold += dt;
    p.fill.scale.x = Math.max(.001, Math.min(1, p.hold / .5) * 2.5); p.baseM.emissiveIntensity = p === on ? 1.5 : .6;
    p.lab.position.y = 1.6 + (p === on ? .2 : 0) + Math.sin(clockSec * 3 + p.g.position.x) * .05;
  }
  if (on && on.hold >= .5 && PLAY.onPick) { const f = PLAY.onPick; PLAY.onPick = null; f(on); }
}
function padsResult(val, answer) {
  const pads = PLAY.pads; if (!pads) return; PLAY.ctrl = false; PLAY.onPick = null;
  pads.forEach(p => {
    if (p.val === answer) { p.baseM.color.set(0x22b36a); p.baseM.emissive.set(0x3ddc84); p.baseM.emissiveIntensity = 1.4; burst(p.g.position.clone().setY(.5), 0x3ddc84, 30, 4, .6, .3, -2); }
    else if (p.val === val) { p.baseM.color.set(0xd93355); p.baseM.emissive.set(0xff2e63); p.baseM.emissiveIntensity = 1.4; }
    else p.lab.material.opacity = .35;
  });
  clearPads(1300);
}

// --- sidekick Rolf + secret key ---
const keyGlint = glowSprite(0xffd75e, 1.4); keyGlint.visible = false; scene.add(keyGlint);
function placeKey() {
  for (let i = 0; i < 80; i++) {
    const a = rand(0, Math.PI * 2), p = new THREE.Vector3(Math.cos(a) * 12.2, 0, Math.sin(a) * 12.2);
    if (Math.abs(Math.atan2(Math.sin(a - DOOR_A), Math.cos(a - DOOR_A))) < 1.0) continue;
    if (OBST.some(o => Math.hypot(p.x - o.x, p.z - o.z) < 2.4)) continue;
    if (p.z > 1 && Math.abs(p.x) < 7) continue;
    PLAY.keyPos = p; break;
  }
  if (!PLAY.keyPos) PLAY.keyPos = new THREE.Vector3(-11, 0, -5);
  keyGlint.position.copy(PLAY.keyPos).setY(.35);
}
function petRolf() { sfx.meow(); say(rolf, pick(PET_LINES), 1800, 'cat'); burst(rolf.position.clone().setY(1.3), 0xff9fb2, 14, 2.5, .6, .3, 2); }
function rolfTick(dt, t) {
  if (!rolf.visible) return;
  const u = rolf.userData, hp = player.group.position;
  let tx, tz;
  if (PLAY.sniff > 0 && PLAY.keyPos && !S.keyFound) { PLAY.sniff -= dt; tx = PLAY.keyPos.x * .93; tz = PLAY.keyPos.z * .93; }
  else { tx = hp.x - 1.4; tz = hp.z + .8; }
  const dx = tx - rolf.position.x, dz = tz - rolf.position.z, d = Math.hypot(dx, dz);
  const sp = d > .35 ? Math.min(10, d * 3.2) : 0;
  if (sp) { rolf.position.x += dx / d * sp * dt; rolf.position.z += dz / d * sp * dt; u.yaw = Math.atan2(dx, dz); }
  else if (PLAY.sniff > 0 && PLAY.keyPos) u.yaw = Math.atan2(PLAY.keyPos.x - rolf.position.x, PLAY.keyPos.z - rolf.position.z);
  else u.yaw = Math.atan2(hp.x - rolf.position.x, hp.z - rolf.position.z);
  const L = Math.hypot(rolf.position.x, rolf.position.z); if (L > 13.6) { rolf.position.x *= 13.6 / L; rolf.position.z *= 13.6 / L; }
  let dy = u.yaw - rolf.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); rolf.rotation.y += dy * Math.min(1, dt * 10);
  const run = Math.min(1, sp / 4); u.ph += dt * (3 + sp * 2.4);
  u.legs.forEach((l, i) => { l.rotation.x = Math.sin(u.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * .8 * run; });
  u.body.position.y = Math.abs(Math.sin(u.ph)) * .12 * run;
  u.body.rotation.x += ((run > .1 ? 0 : -.3) - u.body.rotation.x) * Math.min(1, dt * 6);
  u.tail[0].rotation.y = Math.sin(t * (PLAY.sniff > 0 ? 12 : 4)) * .5; u.tail[1].rotation.x = .3 + Math.sin(t * 3) * .2;
  u.head.rotation.z = Math.sin(t * 1.1) * .12; u.head.rotation.x = PLAY.sniff > 0 && !sp ? .35 + Math.sin(t * 14) * .08 : 0;
}

// --- hero physics ---
function heroTick(dt, t) {
  const g = player.group, A = player.anim;
  if (PLAY.ctrl) {
    let ix = 0, iz = 0;
    PLAY.stun -= dt; PLAY.inv -= dt; PLAY.jumpBuf -= dt; PLAY.coyote -= dt;
    if (PLAY.stun <= 0) { ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); iz = (keys.down ? 1 : 0) - (keys.up ? 1 : 0); }
    const L = Math.hypot(ix, iz); if (L > 1) { ix /= L; iz /= L; }
    const SPD = 7.4, k = 1 - Math.exp(-(PLAY.grounded ? 14 : 5) * dt);
    if (PLAY.stun <= 0) { PLAY.vel.x += (ix * SPD - PLAY.vel.x) * k; PLAY.vel.z += (iz * SPD - PLAY.vel.z) * k; }
    if (PLAY.jumpBuf > 0 && (PLAY.grounded || PLAY.coyote > 0)) {
      PLAY.vy = 10.8; PLAY.grounded = false; PLAY.coyote = 0; PLAY.jumpBuf = 0; A.land = -.35;
      tone(380, .16, { type: 'square', to: 760, vol: .05, lp: 2200 }); burst(g.position.clone().setY(.1), 0xcbb8ff, 6, 2, .3, .22, 0);
    }
    PLAY.vy -= 32 * dt; PLAY.y += PLAY.vy * dt;
    if (PLAY.y <= 0) {
      if (!PLAY.grounded) { A.land = Math.min(1, -PLAY.vy / 16); if (PLAY.vy < -6) burst(g.position.clone().setY(.1), 0xcbb8ff, 10, 2.5, .35, .25, 0); tone(120, .08, { vol: .08 }); }
      PLAY.y = 0; PLAY.vy = 0; PLAY.grounded = true;
    } else if (PLAY.grounded) { PLAY.grounded = false; PLAY.coyote = .1; }
    g.position.x += PLAY.vel.x * dt; g.position.z += PLAY.vel.z * dt;
    collide(g.position, .5);
    const sp = Math.hypot(PLAY.vel.x, PLAY.vel.z);
    if (sp > .8 && (ix || iz)) PLAY.yaw = Math.atan2(PLAY.vel.x, PLAY.vel.z);
    A.run = Math.min(1, sp / SPD); A.air = !PLAY.grounded;
    player.body.position.y = PLAY.y;
    if (PLAY.grounded && sp > 4 && (PLAY.dustT -= dt) < 0) { PLAY.dustT = .1; burst(g.position.clone().setY(.15), 0x9d86d8, 3, 1.2, .3, .22, 1); }
    player.rig.visible = PLAY.inv > 0 ? Math.floor(t * 16) % 2 === 0 : true;
    // secrets: the key (Rolf sniffs it out) and the glowing door
    if (PLAY.explore && !S.keyFound && PLAY.keyPos) {
      keyGlint.visible = true; keyGlint.scale.setScalar(.4 + Math.pow(Math.max(0, Math.sin(t * 2.6)), 6) * 1.8);
      if (Math.hypot(g.position.x - PLAY.keyPos.x, g.position.z - PLAY.keyPos.z) < 1.2) foundRolf();
    }
    if (PLAY.explore && S.keyFound && !S.crownClaimed) {
      const dd = Math.hypot(g.position.x - door.position.x, g.position.z - door.position.z);
      if (dd < 2.4 && !PLAY.doorLock && !S.inRoom) { PLAY.doorLock = true; clickDoor(); } else if (dd > 3.6) PLAY.doorLock = false;
    }
  } else { if (!A.hop) { A.air = false; A.run += (0 - A.run) * Math.min(1, dt * 8); } player.rig.visible = true; }
  let d = PLAY.yaw - player.body.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); player.body.rotation.y += d * Math.min(1, dt * 14);
  PLAYER_POS.set(g.position.x, 0, g.position.z);
}

// ======================================================================
// MAIN LOOP
// ======================================================================
let last = performance.now(), clockSec = 0;
const _cp = new THREE.Vector3(), _cl = new THREE.Vector3();
const _v = new THREE.Vector3();
function loop(now) {
  requestAnimationFrame(loop);
  const rdt = Math.min(.05, (now - last) / 1000); last = now;
  if (!S.paused) clock += rdt * 1000;
  for (let i = waits.length - 1; i >= 0; i--) if (clock >= waits[i].t) { const w = waits.splice(i, 1)[0]; w.o.resolve(); }
  for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += rdt * 1000; const e = Math.min(1, tw.t / tw.dur); tw.fn(tw.e(e)); if (e >= 1) { tweens.splice(i, 1); tw.res(); } }
  let dt = rdt; if (hitstop > 0) { hitstop -= rdt; dt = rdt * .05; }
  clockSec += dt; const t = clockSec;
  updateCrowd(t); updateTowers(t); updateBursts(rdt); updateConfetti(rdt);
  if (!S.paused) { heroTick(rdt, t); if (PLAY.burst) burstTick(rdt); if (PLAY.pads) padsTick(rdt); rolfTick(rdt, t); }
  player.update(t, rdt); updateBubbles();
  if (champ) { champ.update(t); champ.orbit.children.forEach(s => { const a = s.userData.a + t * .8; s.position.set(Math.cos(a) * 2.6, 3 + Math.sin(t * 2 + s.userData.a) * .4, Math.sin(a) * 2.6); }); updateChampFlash(champ, rdt); }
  if (mudabbir.group.visible) { mudabbir.update(t); updateChampFlash(mudabbir, rdt); }
  if (S.keyFound && !S.crownClaimed) { const p = .6 + Math.sin(t * 4) * .4; doorMat.emissive.setRGB(1 * p, .75 * p, .2 * p); doorLight.intensity = 20 * p; }
  if (crown) crown.rotation.y = t * .8;
  if (chest.visible) chest.rotation.y = Math.sin(t * 1.4) * .12;
  flashLight.intensity *= .86;
  // camera
  if (cam.orbit) { const a = t * .12; cam.pos.set(Math.sin(a) * 22, 8.5 + Math.sin(t * .3) * 1.2, Math.cos(a) * 22); cam.look.set(0, 2.2, 0); }
  else if (cam.follow && !S.inRoom) {
    const hp = player.group.position;
    if (PLAY.explore) { _cp.set(hp.x * .8, 13.5, hp.z + 10.5); _cl.set(hp.x * .8, .4, hp.z - 2.2); }
    else { _cp.copy(QCAM.pos); _cl.copy(QCAM.look); }
    const k = 1 - Math.exp(-rdt * 4); cam.pos.lerp(_cp, k); cam.look.lerp(_cl, k);
  }
  const pnl = $('#panel'), pOpen = !pnl.classList.contains('hidden'), padQ = pnl.classList.contains('padmode');
  const wantShift = S.phase === 'title' || S.inRoom ? 0 : PLAY.explore ? .05 : pOpen && !padQ ? 1 : .2;
  if (Math.abs(wantShift - cam.shift) > .002) { cam.shift += (wantShift - cam.shift) * .08; applyView(); }
  _v.copy(cam.pos); if (!cam.orbit && !S.inRoom) { _v.x += Math.sin(t * .4) * .25; _v.y += Math.sin(t * .55) * .12; }
  if (cam.shake > .001) { _v.x += rand(-1, 1) * cam.shake; _v.y += rand(-1, 1) * cam.shake; cam.shake *= .88; }
  camera.position.copy(_v); camera.lookAt(cam.look);
  renderer.render(scene, camera);
}

// ======================================================================
// UI HELPERS
// ======================================================================
function showPanel(html, cls = '') {
  const p = $('#panel'); p.className = cls; p.innerHTML = html; p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '';
  $('#ui').classList.toggle('padq', p.classList.contains('padmode'));
  requestAnimationFrame(() => document.documentElement.style.setProperty('--panelH', (p.classList.contains('padmode') ? 0 : p.offsetHeight) + 'px'));
  p.querySelectorAll('button').forEach(b => b.addEventListener('mouseenter', () => sfx.hover()));
  return p;
}
const hidePanel = () => { $('#panel').classList.add('hidden'); $('#ui').classList.remove('padq'); };
function banner(text, sub = '', color = '#ff2e63') { const b = $('#banner'); b.innerHTML = text + (sub ? `<small>${sub}</small>` : ''); b.style.setProperty('--bc', color); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function toast(html, color = '#ffc93c', ms = 3400) {
  const t = document.createElement('div'); t.className = 'toast'; t.style.setProperty('--tc', color); t.innerHTML = html; $('#toasts').appendChild(t);
  while ($('#toasts').children.length > 2) $('#toasts').firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, ms);
}
function floater(text, el, neg = false) {
  const r = (typeof el === 'string' ? $(el) : el).getBoundingClientRect(); const f = document.createElement('div'); f.className = 'floater' + (neg ? ' neg' : ''); f.textContent = text;
  f.style.left = (r.left + r.width / 2 - 40) + 'px'; f.style.top = (r.top + r.height + 4) + 'px'; $('#floaters').appendChild(f); setTimeout(() => f.remove(), 1400);
}
function floaterAt(text, pos3, col) {
  const v = pos3.clone().project(camera); const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
  const f = document.createElement('div'); f.className = 'floater'; f.textContent = text; if (col) f.style.color = col; f.style.left = (x - 40) + 'px'; f.style.top = (y - 20) + 'px'; f.style.fontSize = '40px';
  $('#floaters').appendChild(f); setTimeout(() => f.remove(), 1400);
}
function modal(html) { $('#modalBox').innerHTML = html; $('#modal').classList.remove('hidden'); $('#modalBox').querySelectorAll('button').forEach(b => b.addEventListener('mouseenter', () => sfx.hover())); return $('#modalBox'); }
const closeModal = () => $('#modal').classList.add('hidden');
async function speech(text, ms = 2600, who = 'MR. MUDABBIR') { const s = $('#speech'); $('#spTxt').textContent = text; s.querySelector('.sp-who').textContent = who; s.classList.remove('hidden'); s.style.animation = 'none'; void s.offsetWidth; s.style.animation = ''; await wait(ms); s.classList.add('hidden'); }
function setGems(delta, src) {
  S.gems = Math.max(0, S.gems + delta); $('#gemN').textContent = S.gems; const g = $('#gems'); g.classList.remove('pop'); void g.offsetWidth; g.classList.add('pop');
  if (delta) floater((delta > 0 ? '+' : '−') + Math.abs(delta) + ' 💎', '#gems', delta < 0);
  updateRace();
}
function updateRace() { $('#ghostN').textContent = S.ghost; const r = $('#race'); r.classList.toggle('losing', S.ghost > S.gems); r.classList.toggle('winning', S.gems >= S.ghost); }
function ghostTurn(boss) { const right = Math.random() < (boss ? .72 : .78), bet = Math.random() < .2 ? Math.min(150, Math.max(30, S.ghost)) : 30; S.ghost = Math.max(20, S.ghost + (right ? bet : -bet)); updateRace(); }
function setHP(cur, max) {
  const pct = Math.max(0, cur / max * 100); $('#hpFill').style.width = pct + '%'; $('#hpGhost').style.width = pct + '%'; $('#hpTxt').textContent = `${Math.max(0, Math.ceil(cur))} / ${max}`;
}
function diffStars(d) { return '★'.repeat(d) + `<i>${'★'.repeat(5 - d)}</i>`; }
function renderMastery(flashKey) {
  const rows = S.introduced.map(k => { const s = starsFor(k); return `<div class="mrow${k === flashKey ? ' up' : ''}"><span class="mi">${RULES[k].icon}</span><span class="mn">${RULES[k].short}</span><span class="ms">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></span></div>`; }).join('');
  $('#mrows').innerHTML = rows; $('#mastery').classList.toggle('hidden', !S.introduced.length || S.phase === 'title');
}
function renderPowers() {
  const el = $('#powers'); el.innerHTML = S.powers.map(id => { const p = POWERS.find(x => x.id === id); return `<div class="pw" style="--c:${p.css}" title="${esc(p.desc)}">${p.icon} ${p.name}${id === 'lens' ? ` ×${S.hint}` : ''}</div>`; }).join('');
  el.classList.toggle('hidden', !S.powers.length);
}
function renderShields() { const el = $('#shields'); el.innerHTML = `<span class="lbl">FOCUS SHIELDS</span>` + Array.from({ length: 5 }, (_, i) => `<span class="${i < S.shields ? '' : 'cracked'}">🛡️</span>`).join(''); }
function renderStreak() { const el = $('#streak'); if (S.streak >= 2) { el.textContent = `🔥 ×${S.streak}`; el.classList.remove('hidden'); } else el.classList.add('hidden'); }

// ======================================================================
// RULE BOOK
// ======================================================================
function openBook() {
  if ($('#bookOv')) { closeBook(); return; }
  sfx.click();
  const card = k => { const R = RULES[k], s = stat(k), st = starsFor(k);
    return `<div class="rulecard ${R.boss ? 'bossfile' : ''}"><div class="rc-icon">${R.icon}</div><div class="rc-title">${R.title}</div><div class="rc-text">${R.text}</div>
      ${R.boss ? `<div class="st">Boss file · ${s.c}/${s.n} correct</div>` : `<div class="bar"><i style="width:${st / 3 * 100}%"></i></div><div class="st">${'★'.repeat(st)}${'☆'.repeat(3 - st)} · ${s.c} correct of ${s.n}</div>`}</div>`; };
  const core = S.introduced.map(card).join('') || '<div class="rulecard locked"><div class="rc-title">No cards yet</div><div class="rc-text">Win rule cards by entering the arena.</div></div>';
  const locked = CORE_RULES.filter(k => !S.introduced.includes(k)).map(() => `<div class="rulecard locked"><div class="rc-title">🔒 Locked card</div><div class="rc-text">A champion is guarding this rule.</div></div>`).join('');
  const boss = [...S.bossSeen].map(card).join('');
  const secret = S.secret ? `<div class="rulecard"><div class="rc-icon">👑</div><div class="rc-title">Rolf's Crown (LEGENDARY)</div><div class="rc-text">You found the Hidden Trophy Room. Only real explorers get this.</div></div>`
    : S.keyFound ? `<div class="rulecard"><div class="rc-icon">🗝️</div><div class="rc-title">Golden Paw Key</div><div class="rc-text">A door in the arena wall is glowing. Run into it (or click it)!</div></div>`
      : `<div class="rulecard locked"><div class="rc-icon">🐾</div><div class="rc-title">??? Secret card</div><div class="rc-text">Rolf has a good nose. When he sniffs, follow him...</div></div>`;
  const ov = document.createElement('div'); ov.id = 'bookOv';
  ov.innerHTML = `<div id="bookBox"><div class="mh">📖 RULE BOOK</div><div class="msub">Your collected rule cards. Stars = mastery (3 stars = mastered).</div>
    <div class="book">${core}${locked}</div>${boss ? `<div class="sect">BOSS FILES</div><div class="book">${boss}</div>` : ''}<div class="sect">SECRETS</div><div class="book">${secret}</div>
    <div class="mbtns"><button class="btn" id="bookClose">Close (R) ✕</button></div></div>`;
  $('#ui').appendChild(ov); $('#bookClose').onclick = closeBook; ov.addEventListener('pointerdown', e => { if (e.target === ov) closeBook(); });
}
function closeBook() { $('#bookOv')?.remove(); }
$('#bookBtn').onclick = openBook;
$('#mastery').onclick = openBook;
$('#muteBtn').onclick = () => { audioInit(); toggleMute(); };
$('#muteBtn').textContent = AU.muted ? '🔇' : '🔊';
addEventListener('keydown', e => {
  if (e.repeat) return;
  const inInput = document.activeElement && document.activeElement.tagName === 'INPUT';
  if (!inInput && (e.key === 'm' || e.key === 'M')) { audioInit(); toggleMute(); return; }
  if (!inInput && (e.key === 'r' || e.key === 'R') && S.phase !== 'title') { openBook(); return; }
  if (e.key === 'Escape' && $('#bookOv')) { closeBook(); return; }
  if ($('#bookOv') || S.paused) return;
  if (S.keyHandler) S.keyHandler(e);
});

// ======================================================================
// POWERS + LOOT
// ======================================================================
const POWERS = [
  { id: 'dark', name: 'Dark Energy Aura', icon: '🌌', rar: 'legendary', desc: 'ALL-IN wins pay DOUBLE gems. Your aura turns dark violet.', color: 0x8a2cff, css: '#8a2cff' },
  { id: 'shield', name: "Rolf's Shield", icon: '🐱', rar: 'rare', desc: 'Your first miss each round costs 0 gems.', color: 0xffa94d, css: '#ffa94d' },
  { id: 'lens', name: 'Hint Lens', icon: '🔍', rar: 'common', desc: 'Knocks out 1 wrong choice on your next 5 multiple-choice attacks.', color: 0x2de2e6, css: '#2de2e6' },
  { id: 'thunder', name: 'Thunder Fist', icon: '⚡', rar: 'rare', desc: 'Every correct answer does +6 damage.', color: 0xffe14d, css: '#ffe14d' },
  { id: 'crowd', name: 'Crowd Favorite', icon: '📣', rar: 'common', desc: 'Every 3-in-a-row streak: +25 bonus gems from the fans.', color: 0xff2e63, css: '#ff2e63' },
  { id: 'clover', name: 'Lucky Clover', icon: '🍀', rar: 'epic', desc: 'Every loot chest rolls one rarity higher.', color: 0x3ddc84, css: '#3ddc84' },
  { id: 'phoenix', name: 'Phoenix Heart', icon: '🔥', rar: 'epic', desc: 'In the boss fight, your first 2 misses do not crack a shield.', color: 0xff6b2c, css: '#ff6b2c' },
  { id: 'magnet', name: 'Gem Magnet', icon: '🧲', rar: 'rare', desc: '+6 gems on every correct answer.', color: 0xff4dd2, css: '#ff4dd2' }
];
const TIERS = [
  { name: 'COMMON', cls: 'rar-common', col: 0x9fb3c8, gems: 30 }, { name: 'RARE', cls: 'rar-rare', col: 0x3fa9ff, gems: 60 },
  { name: 'EPIC', cls: 'rar-epic', col: 0xc04dff, gems: 120 }, { name: 'LEGENDARY', cls: 'rar-legendary', col: 0xffb321, gems: 250 }
];
function rollTier() {
  const r = Math.random(); let t = r < .45 ? 0 : r < .75 ? 1 : r < .93 ? 2 : 3;
  if (S.ko && Math.random() < .5) t++;
  if (has('clover')) t++;
  return Math.min(3, t);
}

// ======================================================================
// ROUNDS
// ======================================================================
const ROUNDS = [
  { key: 'golem', name: 'GRUMBLOCK', title: 'the Agreement Golem', color: 0xff9f1c, taunt: 'The box of crayons ARE mine! ...Wait. IS? GRRR.', segs: [{ teach: 'SVA' }, { play: [['SVA', 9]] }] },
  { key: 'phantom', name: 'PHANTASMA', title: 'the Pronoun Phantom', color: 0x2de2e6, taunt: 'Between you and I... oooOOOooo... you will never beat me!', segs: [{ teach: 'PRON' }, { play: [['PRON', 7], ['SVA', 2]] }] },
  { key: 'chrono', name: 'SIR TICKTOCK', title: 'the Chrono Knight', color: 0xffc93c, taunt: 'Yesterday I bringed my clock. Tomorrow I swimmed. TIME IS MINE!', segs: [{ teach: 'IRR' }, { play: [['IRR', 3]] }, { teach: 'TENSE' }, { play: [['TENSE', 3]] }, { play: [['IRR', 2], ['TENSE', 2]] }] },
  { key: 'twins', name: 'THE ECHO TWINS', title: 'twice the trouble', color: 0xff3fa4, taunt: "We don't need no rules! Their going down... THERE going down!", segs: [{ teach: 'NEG' }, { play: [['NEG', 3]] }, { teach: 'HOMO' }, { play: [['HOMO', 3]] }, { play: [['NEG', 2], ['HOMO', 2], ['PRON', 1]] }] }
];
// HARDEST FIRST: round 1 opens with difficulty 4-5, later rounds get lighter; the boss keeps the hardest finish.
const ROUND_BAND = [[4, 5], [4, 5], [3, 4], [2, 3]];
function pickFresh(skill, n, band = [2, 5]) {
  const free = BANK.filter(it => it.skill === skill && !S.used.has(it.id));
  let out = shuffle(free.filter(it => it.d >= band[0] && it.d <= band[1])).sort((a, b) => b.d - a.d).slice(0, n);
  if (out.length < n) out = out.concat(shuffle(free.filter(it => !out.includes(it))).sort((a, b) => Math.abs(a.d - band[0]) - Math.abs(b.d - band[0])).slice(0, n - out.length));
  out.forEach(it => S.used.add(it.id)); return out;
}
function pickRetry(skill, d, boss) {
  const pool = (BOSS_GAPS.includes(skill) ? BOSS_BANK : BANK).filter(it => it.skill === skill && !S.used.has(it.id) && (boss || it.d <= 4 || true));
  if (!pool.length) return null;
  const sorted = shuffle(pool).sort((a, b) => Math.abs(a.d - d) - Math.abs(b.d - d) + (boss ? 0 : (a.d === 5) - (b.d === 5)));
  const it = sorted[0]; S.used.add(it.id); return it;
}
function buildPlayList(spec) {
  const band = ROUND_BAND[S.round] || [2, 5];
  const items = []; spec.forEach(([k, n]) => items.push(...pickFresh(k, n, band)));
  return items.map(it => ({ it, key: it.d + Math.random() * .9 })).sort((a, b) => b.key - a.key).map(o => o.it);
}

// ======================================================================
// QUESTION FLOW
// ======================================================================
function promptHTML(item) {
  let p = esc(item.prompt);
  if (item.type === 'type') p = p.replace(/\((\w+)\)\s*___/, '<span style="color:#2de2e6">($1)</span> <span class="blank" id="blank">?</span>');
  p = p.replace('___', '<span class="blank" id="blank">&nbsp;?&nbsp;</span>');
  return p;
}
function fixHTML(item) {
  if (item.fix) return item.fix;
  if (item.type === 'spot') return item.prompt.split(' ').map(t => { const core = stripTok(t); if (core !== item.answer) return esc(t); const [pre, post] = [t.slice(0, t.indexOf(core)), t.slice(t.indexOf(core) + core.length)]; return esc(pre) + '<b>' + esc(item.fixWord) + '</b>' + esc(post); }).join(' ');
  let p = esc(item.prompt.replace(/^Type[^:]*:\s*/, ''));
  if (p.includes('___')) { p = p.replace(/\(\w+\)\s*___/, '___').replace('___', `<b>${esc(item.answer)}</b>`); return p; }
  return `The answer: <b>${esc(item.answer)}</b>`;
}
function checkAnswer(item, given) {
  if (item.type === 'choice') return given === item.answer;
  if (item.type === 'spot') return stripTok(given) === item.answer;
  const g = String(given).trim().replace(/[’‘]/g, "'").replace(/[.!?]+$/, '');
  if (item.num) { const v = Number(g.replace(/[,\s]/g, '')); return g !== '' && isFinite(v) && Math.abs(v - Number(item.answer)) < 1e-9; }
  if (item.frac) { const m = g.replace(/\s/g, '').match(/^(\d+)\/(\d+)$/); if (!m || +m[2] === 0) return false; const [an, ad] = item.answer.split('/').map(Number); return +m[1] * ad === an * +m[2]; }
  return [item.answer, ...(item.alt || [])].some(a => a.toLowerCase() === g.toLowerCase());
}

function betPhase(item, ctx, golden) {
  const R = RULES[item.skill];
  const a0 = Math.min(10, S.gems), a1 = Math.min(30, S.gems), a2 = Math.min(ALLIN_MAX, S.gems);
  const th = has('thunder') ? 6 : 0;
  const dmg = [10 + th, 16 + th, 24 + th];
  const label = ctx.boss ? `<span class="tag boss">BOSS ATTACK</span>` : `<span class="tag">${R.icon} ${R.short}</span>`;
  const p = showPanel(`<div class="bethead">${label}${ctx.boss ? `<span class="tag">${R.icon} ${R.short}</span>` : ''}<span class="diff">${diffStars(item.d)}</span>${item.retry ? '<span class="tag" style="background:#2de2e6">REMATCH</span>' : ''}<span class="qcount">${ctx.label}</span></div>
    <div class="betq">${golden ? '✨ GOLDEN QUESTION: wins pay ×3! ' : ''}How sure are you? <b style="color:var(--gold)">Place your bet.</b></div>
    <div class="bets">
      <button class="bet" data-b="0"><span class="k">1</span><big>1×</big><small>Bet ${a0} 💎</small><em>Hit for ${dmg[0]} dmg</em></button>
      <button class="bet" data-b="1"><span class="k">2</span><big>2×</big><small>Bet ${a1} 💎</small><em>Hit for ${dmg[1]} dmg</em></button>
      <button class="bet allin" data-b="2"><span class="k">3</span><big>ALL-IN</big><small>Bet ${a2} 💎${a2 === ALLIN_MAX && S.gems > ALLIN_MAX ? ' (max)' : ''}</small><em>Hit for ${dmg[2]} dmg${has('dark') ? ' · 🌌 ×2 gems' : ''}</em></button>
    </div>`, golden ? 'golden' : ctx.boss ? 'boss' : '');
  const [prom, o] = pend();
  const choose = k => { const amt = [a0, a1, a2][k]; sfx.bet(k); if (k === 2) { shake(.15); flashScreen(.25, '#ff2e63'); cheer(.8); } S.keyHandler = null; o.resolve({ kind: k, amount: amt, dmg: dmg[k] }); };
  p.querySelectorAll('.bet').forEach(b => b.onclick = () => choose(+b.dataset.b));
  S.keyHandler = e => { if (['1', '2', '3'].includes(e.key)) choose(+e.key - 1); };
  S.ui.bet = choose;
  return prom;
}

function questionPhase(item, ctx, golden) {
  const R = RULES[item.skill];
  const head = `<div class="qhead">${ctx.boss ? '<span class="tag boss">BOSS ATTACK</span>' : ''}<span class="tag">${R.icon} ${R.short}</span><span class="diff">${diffStars(item.d)}</span>${golden ? '<span class="tag">✨ GOLDEN ×3</span>' : ''}<span class="qcount">${ctx.label}</span></div>`;
  let body = '';
  if (item.type === 'choice') {
    const opts = shuffle(item.choices.slice());
    const long = opts.some(o => o.length > 20);
    body = `<div class="prompt">${promptHTML(item)}</div><div class="choices${long ? ' long' : ''}">${opts.map((c, i) => `<button class="ch" data-v="${esc(c)}"><span class="k">${i + 1}</span>${esc(c)}</button>`).join('')}</div><div class="padhint">🏃 RUN onto an answer pad and stand on it (or press 1-${opts.length})</div>`;
  } else if (item.type === 'type') {
    body = `<div class="prompt">${promptHTML(item)}</div><div class="typerow"><input id="tin" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="Type your answer..."><button class="btn" id="tgo">STRIKE ⚡</button></div><div class="typehint">Type it, then press <b>Enter</b>.</div>`;
  } else {
    body = `<div class="spotlbl">🎯 CLICK THE WORD THAT BREAKS THE RULE</div><div class="spot">${item.prompt.split(' ').map(w => `<button class="wd" data-v="${esc(w)}">${esc(w)}</button>`).join('')}</div>`;
  }
  const p = showPanel(head + body, (golden ? 'golden' : ctx.boss ? 'boss' : '') + (item.type === 'choice' ? ' padmode' : ''));
  const [prom, o] = pend();
  let done = false;
  const submit = (val, el) => { if (done) return; done = true; S.keyHandler = null; p.querySelectorAll('button,input').forEach(b => b.disabled = true); if (PLAY.pads) padsResult(val, item.answer); o.resolve({ correct: checkAnswer(item, val), given: val, el }); };
  if (item.type === 'choice') {
    const btns = [...p.querySelectorAll('.ch')];
    if (S.hint > 0 && has('lens') && btns.length >= 2) { const wrong = btns.filter(b => b.dataset.v !== item.answer); if (wrong.length >= 1 && btns.length >= 3) { pick(wrong).classList.add('out'); S.hint--; renderPowers(); } }
    btns.forEach(b => b.onclick = () => submit(b.dataset.v, b));
    PLAY.onPick = pad => submit(pad.val, pad.b); spawnPads(btns);
    S.keyHandler = e => { const i = '1234'.indexOf(e.key); if (i >= 0 && btns[i] && !btns[i].classList.contains('out')) submit(btns[i].dataset.v, btns[i]); };
  } else if (item.type === 'type') {
    const inp = p.querySelector('#tin'); setTimeout(() => inp.focus(), 50);
    const go = () => { if (!inp.value.trim()) { inp.style.animation = 'shake .4s'; setTimeout(() => inp.style.animation = '', 400); return; } submit(inp.value, inp); };
    p.querySelector('#tgo').onclick = go; inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  } else {
    p.querySelectorAll('.wd').forEach(b => b.onclick = () => submit(b.dataset.v, b));
  }
  S.ui.answer = (correct) => { if (item.type === 'choice') { const b = [...p.querySelectorAll('.ch')].find(x => (x.dataset.v === item.answer) === correct); submit(b.dataset.v, b); } else if (item.type === 'spot') { const b = [...p.querySelectorAll('.wd')].find(x => (stripTok(x.dataset.v) === item.answer) === correct); submit(b.dataset.v, b); } else { submit(correct ? item.answer : 'zzz', p.querySelector('#tin')); } };
  return prom;
}

const ALLIN_MAX = 250;
const BIG_WORDS = ['ZAP!', 'BOOM!', 'NAILED IT!', 'SMASH!', 'CLEAN HIT!'];
async function resolveAnswer(item, ctx, bet, res, golden) {
  const st = stat(item.skill); st.n++; S.answered++;
  const before = starsFor(item.skill);
  if (RULES[item.skill].boss) S.bossSeen.add(item.skill);
  const targetObj = ctx.boss ? mudabbir : (S.ko ? null : champ);
  const targetPos = ctx.boss ? mudabbir.group.position.clone().add(new THREE.Vector3(0, 3, 0)) : CHAMP_POS.clone().add(new THREE.Vector3(0, 2.4, 0));
  const fromPos = PLAYER_POS.clone().add(new THREE.Vector3(.2, 1.9, -.2));
  if (res.correct) {
    window.PQ && window.PQ.correct();
    st.c++; S.correct++; S.streak++; S.bestStreak = Math.max(S.bestStreak, S.streak);
    res.el?.classList.add('right');
    const blank = $('#blank'); if (blank) { blank.textContent = item.answer; blank.classList.add('filled'); }
    let gain = bet.amount * (golden ? 3 : 1) * (bet.kind === 2 && has('dark') ? 2 : 1) * (S.overtime && !ctx.boss ? 2 : 1) + (has('magnet') ? 6 : 0);
    gain = Math.min(gain, golden ? 900 : 500);
    sfx.correct(); player.anim.cheer = .9; player.setFace('grin', 1.3); if (Math.random() < .35) heroSay(pick(HIT_LINES), 1400);
    { const f = foeObj(); if (f && f.setFace) f.setFace('shock', 1.4); }
    // the hit
    if (ctx.boss && mudabbir.orbFree) { burst(mudabbir.orb.getWorldPosition(new THREE.Vector3()), 0xb048ff, 50, 6, .7); mudabbir.orb.visible = false; }
    if (targetObj) {
      sfx.zap(); await zapBeam(fromPos, targetPos, has('dark') ? 0x9a4dff : 0x2de2e6);
      sfx.hit(); hitstop = .08; champFlash(targetObj); squash(targetObj, .2); burst(targetPos, 0xffffff, 40, 7, .6); burst(targetPos, has('dark') ? 0x8a2cff : 0xffc93c, 50, 9, .9);
      flashLight.position.copy(targetPos); flashLight.intensity = 80; shake(bet.kind === 2 ? .35 : .15);
      floaterAt(`−${bet.dmg}`, targetPos, '#ff7a93');
      if (ctx.boss) { S.bossHP -= bet.dmg; setHP(S.bossHP, S.bossMax); } else { S.champHP -= bet.dmg; setHP(S.champHP, S.champMax); }
    } else { burst(new THREE.Vector3(rand(-6, 6), rand(9, 13), rand(-12, -4)), pick([0xffc93c, 0x2de2e6, 0xff2e63]), 90, 8, 1.3, .4, -3); sfx.boom(); }
    setGems(gain);
    if (golden) { banner('GOLDEN HIT!', `+${gain} 💎`, '#ffc93c'); confettiRain(150, CHAMP_POS); cheer(1, true); sfx.golden(); }
    else if (bet.kind === 2) { banner('ALL-IN WIN!', `+${gain} 💎`, '#ff2e63'); confettiRain(160, CHAMP_POS); cheer(1, true); sfx.cheer(.16, 2); flashScreen(.35, '#ffc93c'); }
    else { cheer(.7); sfx.cheer(.08, 1.2); if (Math.random() < .3) banner(pick(BIG_WORDS), '', '#2de2e6'); }
    if (has('crowd') && S.streak % 3 === 0) { setTimeout(() => { setGems(25); toast('📣 The crowd chants your name! +25 💎', '#ff2e63'); sfx.coins(4); }, 600); }
    if (S.streak === 3 || S.streak === 6 || S.streak === 10) { setTimeout(() => { banner(`ON FIRE ×${S.streak}`, 'streak!', '#ff9f1c'); }, 500); }
    // honest, specific praise, unpredictably
    if (!golden && bet.kind !== 2 && Math.random() < .38) toast('💬 ' + pick(PRAISE[item.skill] || ['Nice.']), '#3ddc84', 3000);
    renderStreak();
    const after = starsFor(item.skill);
    if (after > before) { renderMastery(item.skill); if (after === 3 && !RULES[item.skill].boss) { setTimeout(() => { banner('RULE MASTERED!', `${RULES[item.skill].icon} ${RULES[item.skill].short}`, '#3ddc84'); sfx.levelup(); }, 900); } } else renderMastery();
    await wait(ctx.boss ? 1000 : 900);
  } else {
    res.el?.classList.add('wrong');
    if (item.type === 'choice') $('#panel').querySelectorAll('.ch').forEach(b => { if (b.dataset.v === item.answer) b.classList.add('right'); });
    if (item.type === 'spot') $('#panel').querySelectorAll('.wd').forEach(b => { if (stripTok(b.dataset.v) === item.answer) b.classList.add('right'); });
    S.streak = 0; renderStreak(); player.setFace('wow', 1.6); if (Math.random() < .4) heroSay(pick(OOPS_LINES), 1600);
    { const f = foeObj(); if (f && f.setFace) f.setFace('laugh', 1.6); }
    let loss = bet.amount, note = '';
    if (has('shield') && !S.shieldUsedRound && !ctx.boss) { loss = 0; S.shieldUsedRound = true; note = "🐱 Rolf's Shield blocked the loss!"; }
    sfx.wrong(); sfx.ooh(); shake(.22); flashScreen(.25, '#ff2e63');
    if (targetObj) { sfx.laugh(); squash(targetObj, -.15); }
    if (ctx.boss) {
      if (mudabbir.orbFree) { const pp = PLAYER_POS.clone().add(new THREE.Vector3(0, 1.6, 0)); const o0 = mudabbir.orb.position.clone(); const w0 = mudabbir.orb.getWorldPosition(new THREE.Vector3());
        await tween(220, e => { const w = w0.clone().lerp(pp, e); mudabbir.group.worldToLocal(w); mudabbir.orb.position.copy(w); }, ease.in); burst(pp, 0xb048ff, 70, 8, .8); mudabbir.orb.visible = false; mudabbir.orb.position.copy(o0); }
      if (S.phoenix > 0) { S.phoenix--; note = `🔥 Phoenix Heart saved your shield! (${S.phoenix} left)`; }
      else { S.shields--; sfx.crack(); renderShields(); burst(PLAYER_POS.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x2de2e6, 60, 6, .8); }
    }
    if (loss) setGems(-loss);
    const R = RULES[item.skill];
    const you = item.type === 'choice' || item.type === 'spot' ? `You picked “${esc(res.given)}”.` : `You typed “${esc(res.given)}”.`;
    const p = showPanel(`<div class="fbt">${ctx.boss ? 'BLOCKED!' : 'COUNTERED!'} <span class="loss">${loss ? `−${loss} 💎` : ''}</span></div>
      <div class="fbrow"><div class="trap">🪤 <b>The trap:</b> ${esc(item.trap)}<div style="margin-top:6px;opacity:.8">${you}</div></div>
      <div class="rulecard"><div class="rc-icon">${R.icon}</div><div class="rc-title">${R.title}</div><div class="rc-text">${R.text}</div></div></div>
      <div class="fix">✅ <b style="text-decoration:none;color:#7dffb0">Fixed:</b> ${fixHTML(item)}</div>
      <div class="fbfoot"><span>${note || (ctx.boss ? 'Shake it off. A fresh one like this is coming back.' : 'A fresh one like this comes back soon. You will get it.')}</span><button class="btn" id="gotit">Got it ➜</button></div>`, ctx.boss ? 'boss' : '');
    const [prom, o] = pend();
    const go = () => { S.keyHandler = null; sfx.click(); o.resolve(); };
    p.querySelector('#gotit').onclick = go; setTimeout(() => p.querySelector('#gotit')?.focus(), 50);
    S.keyHandler = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    S.ui.gotit = go;
    renderMastery();
    await prom;
    if (ctx.boss && S.shields <= 0) {
      S.bossHP = Math.min(S.bossMax, S.bossHP + 15); setHP(S.bossHP, S.bossMax); S.shields = 3; renderShields();
      hidePanel(); await speech('Shields down! I recharge 15 HP... but I will give you 3 fresh shields. Fair is fair.', 2600);
    }
  }
  ghostTurn(ctx.boss);
  drawJumbo(ctx.boss ? 'FINAL BOSS' : `ROUND ${S.round + 1}`, `PARKER ${S.gems} 💎`, `MR. M's GHOST: ${S.ghost} 💎`, S.gems >= S.ghost ? '#3ddc84' : '#ff2e63');
  return res.correct;
}

async function playQuestion(item, ctx) {
  S.used.add(item.id);
  let golden = false;
  if (!ctx.boss && !S.goldenUsedRound && ctx.n > 2 && Math.random() < .16) {
    golden = true; S.goldenUsedRound = true; banner('✨ GOLDEN QUESTION ✨', 'correct answers pay ×3', '#ffc93c'); sfx.golden(); cheer(.8); await wait(1300); if (S.skip) return;
  }
  if (S.gems < 10) { const gift = 25; setGems(gift); toast(`The crowd tosses you ${gift} 💎! Keep fighting!`, '#2de2e6'); sfx.coins(5); }
  if (ctx.boss) { await bossThrow(); if (S.skip) return; }
  const bet = await betPhase(item, ctx, golden); if (bet === 'SKIP' || S.skip) return;
  const res = await questionPhase(item, ctx, golden); if (res === 'SKIP' || S.skip) return;
  const ok = await resolveAnswer(item, ctx, bet, res, golden);
  if (!S.skip && player.group.position.distanceTo(START) > .5) { hidePanel(); await heroHop(START, 480); }
  return ok;
}

async function playQueue(queue, R) {
  let retries = 0;
  while (queue.length) {
    if (S.skip) return;
    if (S.encLeft <= 0) { await runBurst(false); if (S.skip) return; S.encLeft = ENC_SIZE; }
    const item = queue.shift(); S.encLeft--;
    if (!item.retry) S.rq++;
    const ok = await playQuestion(item, { boss: false, n: S.rq, label: item.retry ? 'Rematch' : `Attack ${S.rq} / ${S.roundTotal}` });
    if (S.skip) return;
    if (ok === false && retries < 4) { const r = pickRetry(item.skill, item.d, false); if (r) { queue.splice(Math.min(2, queue.length), 0, { ...r, retry: true }); retries++; } }
    if (ok && !S.ko && S.champHP <= 0) { await championKO(R); if (S.skip) return; }
  }
}

// ======================================================================
// TEACHING
// ======================================================================
async function teachRule(k) {
  const R = RULES[k];
  if (!S.introduced.includes(k)) S.introduced.push(k);
  renderMastery(k);
  hidePanel(); sfx.levelup();
  const steps = R.steps;
  const box = modal(`<div class="newrule">✦ NEW RULE CARD ✦</div>
    <div class="rulecard big"><div class="rc-icon">${R.icon}</div><div class="rc-title">${R.title}</div><div class="rc-text">${R.text}</div></div>
    ${S.skipIntros ? '' : `<div class="worked"><div class="wk-label">▶ WORKED EXAMPLE</div><div class="wk-sent" id="wkS"></div><div class="wk-cap" id="wkC"></div><div class="wk-dots">${steps.map(() => '<i></i>').join('')}</div></div>`}
    <div class="mbtns"><button class="btn alt" id="wkReplay" ${S.skipIntros ? 'style="display:none"' : ''}>↺ Replay</button><button class="btn" id="wkGo">${S.skipIntros ? 'BATTLE! ▶' : 'Next step ▶'}</button></div>`);
  const [prom, o] = pend();
  let i = -1, auto = null;
  const show = n => {
    i = n; const [html, cap] = steps[i]; box.querySelector('#wkS').innerHTML = html; box.querySelector('#wkC').textContent = cap;
    box.querySelectorAll('.wk-dots i').forEach((d, j) => d.classList.toggle('on', j <= i)); sfx.click();
    box.querySelector('#wkGo').textContent = i >= steps.length - 1 ? 'BATTLE! ▶' : 'Next step ▶';
    clearTimeout(auto); if (i < steps.length - 1) auto = setTimeout(() => { if (!o.done && !S.paused) show(i + 1); }, 3600);
  };
  const next = () => { if (S.skipIntros || i >= steps.length - 1) { clearTimeout(auto); S.keyHandler = null; o.resolve(); } else show(i + 1); };
  box.querySelector('#wkGo').onclick = next;
  box.querySelector('#wkReplay').onclick = () => show(0);
  S.keyHandler = e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); next(); } };
  S.ui.next = next;
  if (!S.skipIntros) show(0);
  await prom; clearTimeout(auto);
  closeModal(); if (S.skip) return;
  // fly the card into the rule book
  const fly = document.createElement('div'); fly.className = 'rulecard'; fly.style.cssText = 'position:fixed;left:50%;top:40%;width:360px;transform:translate(-50%,-50%);z-index:40;transition:all .7s cubic-bezier(.5,0,.2,1)';
  fly.innerHTML = `<div class="rc-title">${R.icon} ${R.title}</div>`; document.body.appendChild(fly);
  const br = $('#bookBtn').getBoundingClientRect();
  requestAnimationFrame(() => requestAnimationFrame(() => { fly.style.left = (br.left + br.width / 2) + 'px'; fly.style.top = (br.top + br.height / 2) + 'px'; fly.style.transform = 'translate(-50%,-50%) scale(.1) rotate(20deg)'; fly.style.opacity = '.3'; }));
  setTimeout(() => { fly.remove(); const b = $('#bookBtn'); b.style.animation = 'pop .4s'; setTimeout(() => b.style.animation = '', 400); sfx.coins(2); }, 750);
  await wait(500);
}

// ======================================================================
// CHAMPIONS
// ======================================================================
async function championEntrance(R, ri) {
  if (champ) { scene.remove(champ.group); champ = null; }
  heroAt(START, CHAMP_POS); PLAY.ctrl = false;
  champ = CHAMP_BUILDERS[R.key](); champ.group.userData.bubH = 5.4; champ.group.position.copy(CHAMP_POS); champ.group.position.y = -6; champ.group.rotation.y = -.35; scene.add(champ.group);
  champLight.color.set(R.color); beamFocus.v.copy(CHAMP_POS); beamFocus.amt = 1.5;
  S.roundTotal = R.segs.reduce((a, s) => a + (s.play ? s.play.reduce((x, p) => x + p[1], 0) : 0), 0);
  S.champMax = Math.round(S.roundTotal * 9.5); S.champHP = S.champMax; S.rq = 0;
  $('#roundLbl').textContent = `ROUND ${ri + 1} OF 4`; $('#champName').textContent = `${R.name}`; setHP(S.champHP, S.champMax); $('#champ').classList.remove('hidden');
  drawJumbo(`ROUND ${ri + 1}`, `PARKER vs ${R.name}`, R.title.toUpperCase(), '#' + R.color.toString(16).padStart(6, '0'));
  banner(`ROUND ${ri + 1}`, R.name + ', ' + R.title, '#' + R.color.toString(16).padStart(6, '0'));
  sfx.boom(); cheer(1, true); sfx.cheer(.14, 2.2);
  burst(CHAMP_POS.clone().add(new THREE.Vector3(0, .3, 0)), R.color, 120, 10, 1.2, .45, -4);
  await tween(900, e => { champ.group.position.y = -6 + 6 * e; }, ease.back);
  shake(.3); burst(CHAMP_POS.clone().add(new THREE.Vector3(0, .2, 0)), 0xffffff, 60, 8, .7, .35, -2);
  beamFocus.amt = 4;
  if (!S.skipIntros) {
    modal(`<div class="vs"><div class="side">PARKER<small>💎 ${S.gems} gems · ${S.powers.length} powers</small></div><div class="v">VS</div><div class="side" style="color:#${R.color.toString(16).padStart(6, '0')}">${R.name}<small>${R.title}</small></div></div>`);
    await wait(1700); closeModal(); if (S.skip) return;
    await speech(`“${R.taunt}”`, 2800, R.name);
  } else await wait(600);
}
async function championKO(R) {
  S.ko = true; S.overtime = true; const c = champ; if (!c) return;
  hidePanel(); sfx.ko(); hitstop = .2; flashScreen(.6); shake(.5); cheer(1, true); sfx.cheer(.18, 2.5);
  banner('K.O.!', `${R.name} is sent home!`, '#ffc93c');
  const start = c.group.position.clone();
  await tween(1300, e => { c.group.position.set(start.x + e * 3, start.y + e * e * 30, start.z - e * 8); c.group.rotation.y += .25; c.group.scale.setScalar(1 - e * .6); if (Math.random() < .5) burst(c.group.position.clone().add(new THREE.Vector3(0, 2, 0)), 0xffc93c, 8, 2, .5, .3, 0); }, ease.in);
  scene.remove(c.group); champ = null; confettiRain(250, CHAMP_POS);
  $('#champName').textContent = 'OVERTIME'; $('#roundLbl').textContent = 'CHAMPION K.O.’D'; setHP(0, S.champMax);
  if (S.skip) return;
  await wait(600); banner('OVERTIME!', 'every win pays DOUBLE gems', '#3ddc84'); await wait(1300);
}
async function championRetreat() {
  const c = champ; if (!c) return; hidePanel();
  await speech('“Hmph. You win this time... I am going home.”', 1800, champ ? $('#champName').textContent : 'CHAMPION');
  await tween(900, e => { c.group.position.y = -6 * e; }, ease.in); scene.remove(c.group); champ = null; sfx.whoosh();
}

// ======================================================================
// CHEST + POWER PICK
// ======================================================================
async function chestSequence(ri) {
  hidePanel(); $('#champ').classList.add('hidden'); $('#streak').classList.add('hidden');
  const tier = rollTier(), T = TIERS[tier];
  banner('LOOT CHEST!', S.ko ? 'K.O. bonus: better odds' : '', '#ffc93c');
  chest.visible = true; chest.position.y = 8; chestLid.rotation.x = 0; chestGlowM.opacity = 0; chestGlowM.color.set(T.col); chestLight.color.set(T.col);
  cam.follow = false; const p0 = cam.pos.clone(), l0 = cam.look.clone();
  tween(700, e => { cam.pos.lerpVectors(p0, new THREE.Vector3(.6, 5.4, 12.5), e); cam.look.lerpVectors(l0, new THREE.Vector3(-.2, 1.6, .6), e); }, ease.inOut);
  await tween(650, e => { chest.position.y = 8 * (1 - e); }, ease.in); sfx.boom(); shake(.3); burst(chest.position.clone(), 0xffffff, 50, 6, .6, .3, -2);
  chestLight.intensity = 6;
  const p = showPanel(`<div style="text-align:center"><div class="betq" style="margin:4px 0 12px">A loot chest crashed into the arena! What's inside?</div><button class="btn" id="openChest">OPEN THE CHEST ▶</button></div>`);
  const [prom, o] = pend();
  const open = () => { S.keyHandler = null; S.ui.openChest = null; o.resolve(); };
  p.querySelector('#openChest').onclick = open; S.ui.openChest = open; S.keyHandler = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
  await prom; if (S.skip) { chest.visible = false; cam.follow = true; return; }
  hidePanel(); sfx.chest();
  for (let i = 0; i < 3; i++) { await tween(120, e => { chest.rotation.z = Math.sin(e * Math.PI * 2) * .08 * (i + 1); }); }
  sfx.reveal(tier); flashScreen(.5, '#' + T.col.toString(16).padStart(6, '0'));
  tween(500, e => { chestLid.rotation.x = -1.9 * e; chestGlowM.opacity = .5 * e; chestLight.intensity = 6 + 40 * e; }, ease.back);
  burst(chest.position.clone().add(new THREE.Vector3(0, 1.4, 0)), T.col, 120 + tier * 60, 7 + tier * 2, 1.4, .45, -5);
  if (tier >= 2) { confettiRain(200, chest.position); cheer(1, true); sfx.cheer(.15, 2); }
  const gems = T.gems + Math.round(rand(0, T.gems * .3));
  await wait(1150);
  modal(`<div class="${T.cls}"><div class="chestmsg">${T.name} CHEST!</div><div class="msub" style="margin-top:8px">+${gems} 💎 &nbsp;and a champion power. <b>Pick ONE:</b></div><div class="powers3" id="pw3"></div></div>`);
  setGems(gems); sfx.coins(5); S.loot.push(`${T.name} chest (+${gems} 💎)`);
  S.ghost += Math.round(rand(50, 110)); updateRace();
  // power choice (agency): 3 offers
  let pool = POWERS.filter(x => !has(x.id));
  let offers = shuffle(pool.slice()).slice(0, 3);
  if (ri >= 1 && !has('dark') && !offers.some(x => x.id === 'dark')) offers[0] = POWERS.find(x => x.id === 'dark');
  if (ri < 3 && offers.some(x => x.id === 'phoenix') && pool.length > 3 && ri === 0) offers = offers.map(x => x.id === 'phoenix' ? pool.find(y => !offers.includes(y) && y.id !== 'phoenix') || x : x);
  shuffle(offers);
  const wrap = $('#pw3');
  wrap.innerHTML = offers.map((pw, i) => `<button class="pcard rar-${pw.rar}" data-id="${pw.id}"><span class="k">${i + 1}</span><div class="pi">${pw.icon}</div><div class="pr">${pw.rar.toUpperCase()}</div><div class="pn">${pw.name}</div><div class="pd">${pw.desc}</div></button>`).join('');
  wrap.querySelectorAll('button').forEach(b => b.addEventListener('mouseenter', () => sfx.hover()));
  const [prom2, o2] = pend();
  const choose = id => { S.keyHandler = null; o2.resolve(id); };
  wrap.querySelectorAll('.pcard').forEach(b => b.onclick = () => choose(b.dataset.id));
  S.keyHandler = e => { const i = '123'.indexOf(e.key); if (i >= 0 && offers[i]) choose(offers[i].id); };
  S.ui.power = i => choose(offers[i || 0].id);
  const id = await prom2; closeModal();
  if (id !== 'SKIP' && id) {
    const pw = POWERS.find(x => x.id === id); S.powers.push(id); S.loot.push(`${pw.icon} ${pw.name}`);
    if (id === 'lens') S.hint += 5; if (id === 'phoenix') S.phoenix = 2;
    player.setAura(pw.color); burst(PLAYER_POS.clone().add(new THREE.Vector3(0, 1.2, 0)), pw.color, 120, 6, 1.2, .4, 2);
    sfx.levelup(); toast(`${pw.icon} <b>${pw.name}</b> equipped! ${pw.desc}`, pw.css, 3800); renderPowers();
  }
  await tween(400, e => { chest.scale.setScalar(1.25 * (1 - e)); }, ease.in); chest.visible = false; chest.scale.setScalar(1.25); chestLight.intensity = 0;
  cam.follow = true; await wait(600);
}

// ======================================================================
// BOSS
// ======================================================================
async function bossThrow() {
  const m = mudabbir; m.orbFree = false; m.orb.visible = true;
  await wait(250);
  const start = m.orb.getWorldPosition(new THREE.Vector3()), end = new THREE.Vector3(-.4, 3.2, 1.2);
  m.orbFree = true; sfx.whoosh();
  await tween(450, e => { const w = start.clone().lerp(end, e); w.y += Math.sin(e * Math.PI) * 1.5; m.group.worldToLocal(w); m.orb.position.copy(w); }, ease.out);
}
async function runBoss() {
  S.boss = true; S.phase = 'boss'; S.skip = false; S.ko = false; S.overtime = false;
  for (const o of [...pendings]) o.resolve('SKIP');
  closeModal(); hidePanel(); if (champ) { scene.remove(champ.group); champ = null; } chest.visible = false;
  if (PLAY.burst) endBurst(PLAY.burst); clearPads(); PLAY.ctrl = false; S.encLeft = 0; cam.orbit = false; cam.follow = true; $('#title').classList.add('hidden');
  player.group.visible = true; rolf.visible = true; $('#topright').classList.remove('hidden');
  setMusic('boss'); scene.fog.color.set(0x2a0612); scene.background.set(0x14020a);
  towers.forEach(t => { t.spot.color.set(0xff2e63); t.beam.material.color.set(0xff2e63); }); champLight.color.set(0xb048ff);
  const BP = new THREE.Vector3(1.6, 0, -3.8); heroAt(START, BP);
  mudabbir.group.visible = true; mudabbir.orb.visible = true; mudabbir.orbFree = false; mudabbir.group.position.set(BP.x, 25, BP.z); mudabbir.group.rotation.y = -.3;
  $('#champ').classList.remove('hidden'); $('#roundLbl').textContent = 'FINAL BOSS'; $('#champName').textContent = 'MR. MUDABBIR';
  S.bossMax = 220; S.bossHP = S.bossMax; setHP(S.bossHP, S.bossMax); S.shields = 5; renderShields(); $('#shields').classList.remove('hidden');
  drawJumbo('FINAL BOSS', 'MR. MUDABBIR', 'THE TUTOR HIMSELF', '#ff2e63');
  banner('FINAL BOSS', 'MR. MUDABBIR', '#ff2e63'); sfx.boom(); cheer(1, true); sfx.ooh();
  await tween(1200, e => { mudabbir.group.position.y = 25 * (1 - e); }, ease.in);
  sfx.boom(); shake(.6); flashScreen(.5, '#b048ff'); burst(BP.clone().add(new THREE.Vector3(0, .3, 0)), 0xb048ff, 200, 14, 1.4, .5, -3); beamFocus.v.copy(BP);
  await speech('So... you beat all four of my champions. Impressive. But I know EVERY rule from all ten quests. Decimals. Division. Fractions. Commas. Let us see what you have got!', S.skipIntros ? 2600 : 4600);
  modal(`<div class="mh">⚠ BOSS RULES ⚠</div><div class="msub" style="font-size:22px;line-height:1.5">Mr. M throws his <b style="color:#ff2e63">hardest moves from ALL TEN quests</b>.<br>Every correct answer zaps him. Every miss cracks one of your 5 🛡️ Focus Shields.<br>Bets still count. Beat his HP to zero to become champion of the arena!</div><div class="mbtns"><button class="btn" id="bossGo">BRING IT ON ▶</button></div>`);
  { const [prom, o] = pend(); const go = () => { S.keyHandler = null; o.resolve(); }; $('#bossGo').onclick = go; S.ui.next = go; S.keyHandler = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; await prom; closeModal(); }
  S.inPlay = true; scheduleRolf();
  // queue: 1 hardest per usage rule + 1 per other gap + 1 extra, interleaved
  const usage = S.bossReserve && S.bossReserve.length ? S.bossReserve.slice() : CORE_RULES.map(k => { const c = BANK.filter(it => it.skill === k && !S.used.has(it.id)).sort((a, b) => b.d - a.d)[0]; if (c) S.used.add(c.id); return c; }).filter(Boolean);
  const others = shuffle(BOSS_GAPS.slice()).map(k => { const c = shuffle(BOSS_BANK.filter(it => it.skill === k && !S.used.has(it.id)))[0]; if (c) S.used.add(c.id); return c; }).filter(Boolean);
  { const extra = shuffle(BOSS_BANK.filter(it => !S.used.has(it.id)))[0]; if (extra) { S.used.add(extra.id); others.push(extra); } }
  shuffle(usage);
  const queue = []; let u = 0, ob = 0;
  while (u < usage.length || ob < others.length) { if (ob < others.length) queue.push(others[ob++]); if (u < usage.length) queue.push(usage[u++]); if (ob < others.length) queue.push(others[ob++]); }
  const total = queue.length; let count = 0, retries = 0, asked = 0;
  while (S.bossHP > 0 && asked < 26) {
    let item = queue.shift();
    if (!item) { const pool = BOSS_BANK.filter(it => !S.used.has(it.id)).concat(BANK.filter(it => !S.used.has(it.id) && it.d >= 4)); item = pick(pool); if (!item) break; S.used.add(item.id); }
    if (S.encLeft <= 0) { await runBurst(true); S.encLeft = BOSS_ENC; if (S.skip) break; }
    S.encLeft--;
    if (!item.retry) count++; asked++;
    const ok = await playQuestion(item, { boss: true, n: count, label: item.retry ? 'Rematch' : count <= total ? `Boss attack ${count} / ${total}` : 'OVERTIME' });
    if (ok === false && retries < 5) { const r = pickRetry(item.skill, item.d, true); if (r) { queue.splice(Math.min(2, queue.length), 0, { ...r, retry: true }); retries++; } }
    if (!S.phase2 && S.bossHP > 0 && S.bossHP <= S.bossMax / 2) {
      S.phase2 = true; hidePanel(); sfx.boom(); shake(.5); flashScreen(.5, '#ff2e63');
      mudabbir.aura.material.color.set(0xff2e63); mudabbir.aura2.material.color.set(0xff2e63); champLight.color.set(0xff2e63); champLight.intensity = 60;
      banner('PHASE 2', 'Mr. M is getting serious', '#ff2e63');
      await speech('Hmm. Glasses off... no, wait, I need those to read. FINE. Phase two!', 2800);
    }
  }
  S.inPlay = false; hidePanel();
  if (S.bossHP > 0) { await speech('Out of moves?! ...I never run out of moves. You have out-lasted me, Parker. I surrender!', 3000); }
  await bossDefeat();
}
async function bossDefeat() {
  S.bossBeaten = true; S.bossHP = 0; if (PLAY.burst) endBurst(PLAY.burst); clearPads(); PLAY.ctrl = false; cam.follow = false; heroAt(START, mudabbir.group.position); mudabbir.setFace('shock', 4); setHP(0, S.bossMax); $('#shields').classList.add('hidden'); $('#streak').classList.add('hidden');
  hitstop = .3; sfx.ko(); flashScreen(.8); shake(.7);
  await speech('Impossible! You... you actually KNOW the rules. Well played, Parker. WELL played!', 3000);
  // freeze into ice, then send him home
  const ice = M(0x9fe8ff, { emissive: 0x2de2e6, emissiveIntensity: .6, roughness: .1, metalness: .3, transparent: true, opacity: .9 });
  mudabbir.group.traverse(o => { if (o.isMesh && o.material !== ice) { o.userData.m0 = o.material; o.material = ice; } });
  sfx.crack(); burst(mudabbir.group.position.clone().add(new THREE.Vector3(0, 3, 0)), 0x9fe8ff, 120, 6, 1.2, .4, -2); await wait(900);
  sfx.whoosh(); setMusic('victory');
  const s0 = mudabbir.group.position.clone();
  await tween(1500, e => { mudabbir.group.position.set(s0.x, s0.y + e * e * 45, s0.z - e * 10); mudabbir.group.rotation.y += .3; if (Math.random() < .6) burst(mudabbir.group.position.clone().add(new THREE.Vector3(0, 3, 0)), 0x9fe8ff, 8, 2, .6, .3, 0); }, ease.in);
  mudabbir.group.visible = false; mudabbir.group.traverse(o => { if (o.isMesh && o.userData.m0) o.material = o.userData.m0; });
  // celebration
  scene.fog.color.set(0x14062e); scene.background.set(0x0b0318);
  towers.forEach(t => { t.spot.color.set(t.col); t.beam.material.color.set(t.col); });
  $('#champ').classList.add('hidden'); $('#mastery').classList.add('hidden'); $('#powers').classList.add('hidden');
  banner('YOU BEAT MR. MUDABBIR!', 'CHAMPION OF THE ARENA', '#ffc93c'); sfx.fanfare(); sfx.cheer(.2, 4); cheer(1.4, true);
  setGems(200); S.loot.push('🏆 Arena Championship (+200 💎)');
  const p0 = cam.pos.clone(), l0 = cam.look.clone(), target = PLAYER_POS.clone().add(new THREE.Vector3(0, 1.6, 0));
  beamFocus.v.copy(PLAYER_POS); beamFocus.amt = 1.5;
  const fireworks = setInterval(() => { const c = pick([0xffc93c, 0xff2e63, 0x2de2e6, 0x7dff4d, 0xb48cff]); burst(new THREE.Vector3(rand(-14, 14), rand(12, 22), rand(-20, -2)), c, 140, 11, 1.6, .5, -2.5); sfx.boom(); confettiRain(60, PLAYER_POS); }, 520);
  const hop = tween(5200, e => { player.group.position.y = Math.abs(Math.sin(e * Math.PI * 6)) * .9; player.group.rotation.y += .02; });
  await tween(5200, e => { const a = e * Math.PI * 1.2; cam.pos.set(target.x + Math.sin(a) * 12, 5.5 + Math.sin(e * Math.PI) * 2.5, target.z + Math.cos(a) * 12); cam.look.lerpVectors(l0, target, Math.min(1, e * 3)); }, ease.inOut);
  await hop; clearInterval(fireworks); player.group.position.y = 0;
}

// ======================================================================
// SECRET: Rolf in the crowd -> golden key -> door -> hidden trophy room
// ======================================================================
// The secret: Rolf (the sidekick) sniffs out a buried GOLDEN PAW KEY during a run.
// Walk over the glint to dig it up, then run into the glowing door in the arena wall.
function scheduleRolf() { /* Rolf now runs with you as a sidekick; see rolfTick */ }
function showRolf() { if (!PLAY.keyPos) placeKey(); PLAY.sniff = 10; return PLAY.keyPos; }
function foundRolf() {
  if (S.keyFound) return; S.keyFound = true; keyGlint.visible = false; PLAY.sniff = 0;
  sfx.meow(); setTimeout(() => sfx.reveal(3), 250);
  const p = (PLAY.keyPos || player.group.position).clone().setY(1);
  burst(p, 0xffc93c, 150, 7, 1.4, .45, -3); flashScreen(.3, '#ffc93c');
  say(rolf, 'MROW! The Golden Paw Key!', 2600, 'cat'); player.setFace('wow', 1.5);
  toast('🗝️ You dug up the <b>GOLDEN PAW KEY</b>. Rolf smelled it!<br>A door in the arena wall just started glowing... run into it!', '#ffc93c', 6500);
  S.loot.push('🗝️ Golden Paw Key');
}
function clickDoor() {
  if (S.inRoom) return;
  if (!S.keyFound) { tone(90, .2, { type: 'square', vol: .1, lp: 400 }); toast('🔒 Locked tight. There is a tiny paw-shaped keyhole... 🐾', '#b48cff', 3000); return; }
  if (S.crownClaimed) { toast('👑 You already claimed Rolf\'s Crown!', '#ffc93c', 2200); return; }
  enterRoom();
}
async function enterRoom() {
  S.inRoom = true; S.paused = true; const panelWasHidden = $('#panel').classList.contains('hidden'); hidePanel();
  const modalWasHidden = $('#modal').classList.contains('hidden'); $('#modal').classList.add('hidden');
  const p0 = cam.pos.clone(), l0 = cam.look.clone(), orb0 = cam.orbit, fol0 = cam.follow; cam.orbit = false; cam.follow = false; for (const k in keys) keys[k] = false;
  sfx.whoosh();
  await tween(700, e => { cam.pos.lerpVectors(p0, door.position.clone().multiplyScalar(.85).setY(1.2), e); cam.look.lerpVectors(l0, door.position, e); }, ease.in);
  $('#fade').style.opacity = 1; await new Promise(r => setTimeout(r, 480));
  trophies.forEach(t => { const on = starsFor(t.k) >= 3; t.cupM.color.set(on ? 0xffc93c : 0x99a0c0); t.cupM.metalness = on ? .9 : .2; t.cupM.opacity = on ? 1 : .35; t.cupM.transparent = !on; t.cupM.emissive.set(on ? 0x553300 : 0x000000); t.cupM.needsUpdate = true; });
  cam.pos.set(ROOM.x, 4.6, ROOM.z + 10.5); cam.look.set(ROOM.x, 1.9, ROOM.z - 3);
  const hudHidden = ['#champ', '#shields', '#streak'].filter(sel => !$(sel).classList.contains('hidden'));
  hudHidden.forEach(sel => $(sel).classList.add('hidden')); document.querySelectorAll('.toast').forEach(t => t.remove());
  $('#mastery').classList.add('hidden'); $('#powers').classList.add('hidden');
  $('#fade').style.opacity = 0; sfx.reveal(3);
  const ui = document.createElement('div'); ui.id = 'trophyUI';
  const mastered = CORE_RULES.filter(k => starsFor(k) >= 3).length;
  ui.innerHTML = `<div class="mh">🏆 THE HIDDEN TROPHY ROOM</div><div class="msub">One golden trophy for every rule you master (${mastered}/6 so far). And on the center pedestal...</div><div class="mbtns">${S.crownClaimed ? '' : '<button class="btn" id="claim">👑 CLAIM ROLF\'S CROWN</button>'}<button class="btn alt" id="leave">⟵ Back to the arena</button></div>`;
  $('#ui').appendChild(ui);
  const [prom, o] = pend();
  const claim = () => {
    if (S.crownClaimed) return; S.crownClaimed = true; S.secret = true; sfx.reveal(3); sfx.fanfare(); flashScreen(.6, '#ffc93c');
    burst(crown.getWorldPosition(new THREE.Vector3()), 0xffc93c, 200, 8, 1.6, .5, -2);
    tween(800, e => crown.scale.setScalar(1 + Math.sin(e * Math.PI) * .6));
    S.gems += 150; $('#gemN').textContent = S.gems; updateRace(); S.loot.push("👑 Rolf's Crown (LEGENDARY, +150 💎)");
    toast("👑 <b>LEGENDARY: Rolf's Crown!</b> +150 💎. Only true explorers find this room.", '#ffb321', 5000);
    $('#claim')?.remove(); if (S.finished) saveProgress();
  };
  S.ui.claimCrown = claim;
  $('#claim') && ($('#claim').onclick = claim);
  $('#leave').onclick = () => o.resolve();
  const kh = e => { if (e.key === 'Escape') o.resolve(); }; addEventListener('keydown', kh);
  await prom; removeEventListener('keydown', kh); S.ui.claimCrown = null; ui.remove();
  $('#fade').style.opacity = 1; await new Promise(r => setTimeout(r, 480));
  cam.pos.copy(p0); cam.look.copy(l0); cam.orbit = orb0; cam.follow = fol0; S.inRoom = false;
  { const hp = player.group.position, L = Math.hypot(hp.x, hp.z) || 1; if (PLAY.ctrl) { hp.x -= hp.x / L * 2.5; hp.z -= hp.z / L * 2.5; } } renderMastery(); renderPowers(); hudHidden.forEach(sel => $(sel).classList.remove('hidden'));
  $('#fade').style.opacity = 0;
  if (!panelWasHidden) $('#panel').classList.remove('hidden');
  if (!modalWasHidden) $('#modal').classList.remove('hidden');
  S.paused = false;
}

// ======================================================================
// RESULTS + PROGRESS
// ======================================================================
function computeResult() {
  const mastered = CORE_RULES.filter(k => starsFor(k) >= 3).length;
  const acc = S.answered ? S.correct / S.answered : 0;
  const stars = !S.bossBeaten ? 1 : acc >= .85 && mastered >= 5 ? 3 : acc >= .65 ? 2 : 1;
  return { mastered, acc, stars };
}
function saveProgress() {
  const r = computeResult();
  const rec = { done: true, stars: r.stars, score: S.gems, rulesMastered: r.mastered, rulesTotal: CORE_RULES.length, secret: S.secret, ts: Date.now() };
  lsSet('pq10:' + GAME_ID, JSON.stringify(rec));
  try { window.parent && window.parent.postMessage({ pq10: 'done', game: GAME_ID }, '*'); } catch (e) { /* no parent */ }
  return rec;
}
function showResults() {
  S.phase = 'results'; S.finished = true; hidePanel(); closeBook();
  const rec = saveProgress(), r = computeResult();
  const beatGhost = S.gems > S.ghost;
  const bars = CORE_RULES.map(k => { const s = stat(k), st = starsFor(k); return `<div class="mbar">${RULES[k].icon} ${RULES[k].short} <span style="float:right;color:var(--gold)">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</span><div class="bar"><i class="${st === 3 ? 'm' : ''}" style="width:${s.n ? Math.round(s.c / s.n * 100) : 0}%"></i></div></div>`; }).join('');
  const boss = [...S.bossSeen].map(k => { const s = stat(k); return `${RULES[k].icon} ${RULES[k].short} ${s.c}/${s.n}`; }).join(' · ');
  const box = modal(`<div class="mh" style="font-size:44px">🏆 CHAMPION OF THE ARENA 🏆</div>
    <div class="res-stars">${[0, 1, 2].map(i => `<span class="${i < r.stars ? 'on' : ''}" style="animation-delay:${.3 + i * .35}s">★</span>`).join('')}</div>
    <div class="stats"><div class="stat"><b>${r.mastered}/6</b><span>Rules mastered</span></div><div class="stat"><b>${Math.round(r.acc * 100)}%</b><span>${S.correct} of ${S.answered} right</span></div><div class="stat"><b>${S.gems}</b><span>💎 gems (score)</span></div><div class="stat"><b>${S.bestStreak}</b><span>🔥 best streak</span></div></div>
    <div class="verdict ${beatGhost ? 'win' : 'lose'}">${beatGhost ? `🤓 BEAT THE TUTOR: you ${S.gems} 💎 vs Mr. Mudabbir's ghost ${S.ghost} 💎. You out-bet him!` : `🤓 Mr. Mudabbir's ghost finished with ${S.ghost} 💎 vs your ${S.gems}. You beat him in the arena, but bet bigger next time to win the gem race too!`}</div>
    <div class="sect">RULE MASTERY</div><div class="mbars">${bars}</div>
    ${boss ? `<div class="sect">BOSS FILES</div><div style="font-size:19px;color:var(--dim)">${boss}</div>` : ''}
    <div class="sect">LOOT</div><div class="loot">${S.loot.map(l => `<span>${esc(l)}</span>`).join('') || '<span>none</span>'}</div>
    <div class="sect">SECRET</div><div style="font-size:20px">${S.secret ? '👑 Found! You discovered the Hidden Trophy Room.' : S.keyFound ? '🗝️ You have the key... but never used the door! Try it now.' : '🐾 Not found. When Rolf sniffs the ground during a run... follow that cat!'}</div>
    <div class="mbtns sticky">${S.keyFound && !S.crownClaimed ? '<button class="btn" id="goRoom">🐾 Enter the Trophy Room</button>' : ''}<button class="btn alt" id="again">↺ Play again</button><a class="btn" href="../index.html" style="text-decoration:none">🗺️ Quest Map</a></div>`);
  cam.follow = false;
  box.querySelector('#again').onclick = () => { lsSet('pq10:g10:skip', '1'); location.reload(); };
  const gr = box.querySelector('#goRoom'); if (gr) gr.onclick = async () => { await enterRoom(); showResults(); };
  cam.orbit = true;
}

// ======================================================================
// GAME FLOW
// ======================================================================
const ARENA_CAM = { pos: new THREE.Vector3(0, 7.6, 20.5), look: new THREE.Vector3(.3, 2.3, -2.5) };
async function titleScreen() {
  S.phase = 'title'; mudabbir.group.visible = true; mudabbir.group.position.set(0, 0, 0); mudabbir.group.rotation.y = 0; player.group.visible = false;
  setMusic('title');
  const remember = lsGet('pq10:g10:skip') === '1' || !!lsGet('pq10:' + GAME_ID);
  $('#skipIntro').checked = remember;
  const [prom, o] = pend();
  const start = () => { audioInit(); sfx.click(); S.skipIntros = $('#skipIntro').checked; lsSet('pq10:g10:skip', S.skipIntros ? '1' : '0'); S.keyHandler = null; o.resolve(); };
  $('#startBtn').onclick = start; $('#startBtn').addEventListener('mouseenter', () => sfx.hover());
  S.keyHandler = e => { if (e.key === 'Enter') start(); };
  await prom;
  $('#title').classList.add('hidden');
}
async function intro() {
  S.phase = 'intro'; setMusic('round');
  $('#topright').classList.remove('hidden'); setGems(0); updateRace();
  cam.orbit = false;
  const p0 = cam.pos.clone(), l0 = cam.look.clone();
  mudabbir.group.position.set(1.6, 0, -3.8); mudabbir.group.rotation.y = -.3; player.group.visible = true; heroAt(START, mudabbir.group.position); rolf.visible = true;
  burst(PLAYER_POS.clone().add(new THREE.Vector3(0, 1, 0)), 0x2de2e6, 100, 6, 1, .4, 1);
  await tween(1400, e => { cam.pos.lerpVectors(p0, ARENA_CAM.pos, e); cam.look.lerpVectors(l0, ARENA_CAM.look, e); }, ease.inOut);
  if (S.skip) return;
  cheer(1, true); sfx.cheer(.14, 2.4);
  await speech('So YOU are Parker. Beat my four arena champions... and then you face ME. Bet your gems wisely!', S.skipIntros ? 2200 : 3800);
  if (S.skip) return;
  heroSay('Bring it on, Mr. M!', 1800); await wait(900); say(rolf, 'Mrrow! (I am helping!)', 1800, 'cat'); await wait(S.skipIntros ? 500 : 1100);
  sfx.whoosh(); burst(mudabbir.group.position.clone().add(new THREE.Vector3(0, 3, 0)), 0xb048ff, 120, 9, 1.2, .45, -2);
  await tween(900, e => { mudabbir.group.position.y = e * e * 30; mudabbir.group.rotation.y += .2; }, ease.in);
  mudabbir.group.visible = false; cam.follow = true;
}
async function main() {
  placeKey();
  S.bossReserve = CORE_RULES.map(k => { const c = shuffle(BANK.filter(it => it.skill === k && !S.used.has(it.id))).sort((a, b) => b.d - a.d)[0]; if (c) S.used.add(c.id); return c; }).filter(Boolean);
  await titleScreen();
  await intro();
  S.inPlay = true; scheduleRolf();
  for (let i = 0; i < ROUNDS.length; i++) {
    if (S.skip) break;
    S.round = i; S.encLeft = 0; S.ko = false; S.overtime = false; S.shieldUsedRound = false; S.goldenUsedRound = false; setMusic('round');
    await championEntrance(ROUNDS[i], i); if (S.skip) break;
    for (const seg of ROUNDS[i].segs) {
      if (S.skip) break;
      if (seg.teach) await teachRule(seg.teach);
      else await playQueue(buildPlayList(seg.play), ROUNDS[i]);
    }
    if (S.skip) break;
    if (!S.ko) await championRetreat();
    if (S.skip) break;
    S.inPlay = false;
    await chestSequence(i);
    S.inPlay = true;
  }
  S.inPlay = false;
  await runBoss();
  showResults();
}

// ======================================================================
// QA HOOKS
// ======================================================================
function debugSkip() {
  if (S.boss || S.phase === 'results') return false;
  S.skip = true;
  if (S.phase === 'title') { $('#title').classList.add('hidden'); }
  for (const o of [...pendings]) o.resolve('SKIP');
  CORE_RULES.forEach(k => { if (!S.introduced.includes(k)) S.introduced.push(k); });
  return true;
}
window.__pq10 = {
  gameId: GAME_ID,
  items: ALL.map(it => it.type === 'spot'
    ? { id: it.id, skill: it.skill, type: it.type, d: it.d, prompt: 'Click the word that breaks the rule: ' + it.prompt, answer: it.answer, choices: it.prompt.split(' ').map(stripTok), fix: it.fixWord }
    : { id: it.id, skill: it.skill, type: it.type, d: it.d, prompt: it.prompt, answer: it.answer, ...(it.choices ? { choices: it.choices.slice() } : {}) }),
  debugSkip,
  state: S,
  // automation helpers for QA: bet (0/1/2), answer (true=correct), continue
  bet: k => S.ui.bet && S.ui.bet(k || 0),
  answer: c => S.ui.answer && S.ui.answer(c !== false),
  hero: () => ({ x: +player.group.position.x.toFixed(2), z: +player.group.position.z.toFixed(2), y: +PLAY.y.toFixed(2), ctrl: PLAY.ctrl, explore: PLAY.explore, pads: !!PLAY.pads, hearts: PLAY.hearts }),
  target: () => PLAY.burst && PLAY.burst.crystal ? { x: PLAY.burst.crystal.g.position.x, z: PLAY.burst.crystal.g.position.z } : PLAY.pads ? PLAY.pads.map(p => ({ val: p.val, x: p.g.position.x, z: p.g.position.z })) : null,
  finishBurst: () => S.ui.burst && S.ui.burst(),
  keyPos: () => PLAY.keyPos,
  next: () => { S.ui.burst && S.ui.burst(); S.ui.gotit && S.ui.gotit(); S.ui.next && S.ui.next(); S.ui.openChest && S.ui.openChest(); S.ui.power && S.ui.power(0); },
  revealRolf: () => { S.inPlay = true; showRolf(); return rolf.position.clone(); },
  findRolf: () => foundRolf(),
  screenOf: what => { const o = what === 'door' ? door.getWorldPosition(new THREE.Vector3()) : rolf.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, .8, 0)); const v = o.project(camera); return { x: Math.round((v.x + 1) / 2 * innerWidth), y: Math.round((1 - v.y) / 2 * innerHeight) }; },
  openDoor: () => clickDoor()
};

// ======================================================================
// BOOT
// ======================================================================
applyView();
renderShields();
requestAnimationFrame(loop);
const startAudioOnce = () => { audioInit(); removeEventListener('pointerdown', startAudioOnce); };
addEventListener('pointerdown', startAudioOnce);
main().catch(e => { console.warn('Game flow error', e); });
