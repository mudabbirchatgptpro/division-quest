import * as THREE from 'three';
import { RULES, RULE_ORDER, ITEMS, COMBINE } from './items.js?v=2';
import { makeHero, makeRival, makeRolf, makeGremlin, setFace, tickFace, pose, faceURL } from './chars.js?v=3';

const GAME_ID = 'g06-sentence-racer';
const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// =====================================================================
// AUDIO (all synthesized)
// =====================================================================
const Sfx = (() => {
  let ctx = null, master, music, fx, engOsc, engOsc2, engGain, engFilt, noiseBuf, humOsc, humGain, humLfo;
  let muted = false, playing = false, timer = null, step = 0, nextT = 0, style = 'race';
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; return; }
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.85; master.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = 0.2; music.connect(master);
    fx = ctx.createGain(); fx.gain.value = 0.55; fx.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    engOsc = ctx.createOscillator(); engOsc.type = 'sawtooth';
    engOsc2 = ctx.createOscillator(); engOsc2.type = 'square';
    engFilt = ctx.createBiquadFilter(); engFilt.type = 'lowpass'; engFilt.frequency.value = 300; engFilt.Q.value = 4;
    engGain = ctx.createGain(); engGain.gain.value = 0;
    engOsc.connect(engFilt); engOsc2.connect(engFilt); engFilt.connect(engGain); engGain.connect(fx);
    engOsc.start(); engOsc2.start();
    humOsc = ctx.createOscillator(); humOsc.type = 'sine'; humOsc.frequency.value = 62;
    humGain = ctx.createGain(); humGain.gain.value = 0;
    humLfo = ctx.createOscillator(); humLfo.frequency.value = 6; const lg = ctx.createGain(); lg.gain.value = 18; humLfo.connect(lg); lg.connect(humOsc.frequency);
    humOsc.connect(humGain); humGain.connect(fx); humOsc.start(); humLfo.start();
  }
  function tone(f, dur, type = 'square', vol = 0.15, t0 = 0, glide = null, dest = null) {
    if (!ctx) return;
    const t = ctx.currentTime + t0, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || fx); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol = 0.2, f0 = 1000, f1 = null, type = 'bandpass', t0 = 0, dest = null, q = 1) {
    if (!ctx) return;
    const t = ctx.currentTime + t0, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || fx); s.start(t); s.stop(t + dur + 0.05);
  }
  // ---- music: synthwave loop. Race: Am F C G. Boss: Dm Bb Gm A ----
  const SONGS = {
    race: { bpm: 112, roots: [45, 41, 48, 43], q: [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]], lead: [76, null, 74, 72, null, 72, 71, 72, 69, null, null, 67, 69, null, 72, null] },
    boss: { bpm: 132, roots: [38, 46, 43, 45], q: [[0, 3, 7], [0, 4, 7], [0, 3, 7], [0, 4, 7]], lead: [74, null, 77, null, 76, 74, null, 73, 74, null, 70, null, 69, null, 73, null] },
    title: { bpm: 100, roots: [45, 41, 48, 43], q: [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]], lead: null },
  };
  const ARP = [0, 1, 2, 1, 0, 2, 3, 2, 0, 1, 2, 3, 2, 1, 2, 3];
  function schedule() {
    const song = SONGS[style]; const sp = 60 / song.bpm / 4;
    while (nextT < ctx.currentTime + 0.15) {
      const bar = Math.floor(step / 16) % 4, s16 = step % 16, root = song.roots[bar], q = song.q[bar];
      const t0 = nextT - ctx.currentTime;
      if (s16 % 2 === 0) tone(mtof(root - 12 + (s16 % 4 === 2 ? 12 : 0)), sp * 1.8, 'sawtooth', 0.11, t0, null, music);
      const ci = ARP[s16], m = root + 24 + (ci === 3 ? 12 : q[ci]);
      tone(mtof(m), sp * 0.9, 'square', 0.035, t0, null, music);
      if (s16 % 4 === 0) tone(110, 0.16, 'sine', 0.35, t0, 40, music);
      if (s16 % 4 === 2) noise(0.05, 0.08, 8000, null, 'highpass', t0, music);
      if (s16 === 4 || s16 === 12) noise(0.14, 0.12, 1800, 600, 'bandpass', t0, music);
      if (song.lead && bar % 2 === 1) { const ln = song.lead[s16]; if (ln) tone(mtof(ln), sp * 1.7, 'triangle', 0.07, t0, null, music); }
      nextT += sp; step++;
    }
  }
  function startMusic(st) {
    if (!ctx) return; style = st || style;
    if (playing) return; playing = true; nextT = ctx.currentTime + 0.05;
    timer = setInterval(schedule, 30);
  }
  function setStyle(st) { style = st; }
  function stopMusic() { playing = false; clearInterval(timer); }
  function setMute(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, 0.05); }
  function engine(v, on) {
    if (!ctx) return;
    const t = ctx.currentTime;
    engGain.gain.setTargetAtTime(on ? 0.05 : 0, t, 0.1);
    engOsc.frequency.setTargetAtTime(40 + v * 1.4, t, 0.08);
    engOsc2.frequency.setTargetAtTime(20 + v * 0.7, t, 0.08);
    engFilt.frequency.setTargetAtTime(200 + v * 9, t, 0.1);
  }
  function hum(level) { if (ctx) humGain.gain.setTargetAtTime(level * 0.22, ctx.currentTime, 0.1); }
  const api = {
    init, startMusic, stopMusic, setStyle, setMute, engine, hum, get muted() { return muted; },
    click() { tone(880, 0.06, 'square', 0.08); tone(1320, 0.05, 'square', 0.05, 0.03); },
    hover() { tone(1500, 0.03, 'sine', 0.03); },
    correct() { [72, 76, 79, 84].forEach((m, i) => tone(mtof(m), 0.18, 'square', 0.1, i * 0.06)); },
    boost() { noise(0.7, 0.3, 400, 4000, 'bandpass', 0, null, 2); tone(160, 0.6, 'sawtooth', 0.09, 0, 640); },
    wrong() { tone(330, 0.25, 'sawtooth', 0.12, 0, 200); tone(240, 0.35, 'sawtooth', 0.12, 0.15, 110); },
    spin() { for (let i = 0; i < 6; i++) tone(500 - i * 50, 0.09, 'triangle', 0.08, i * 0.08, 300 - i * 30); noise(0.6, 0.15, 3000, 500, 'bandpass'); },
    gate() { tone(1200, 0.08, 'sine', 0.08); },
    beep(hi) { tone(hi ? 1046 : 523, hi ? 0.5 : 0.18, 'square', 0.14); },
    loot(r) { const n = { common: 3, rare: 4, epic: 6, legendary: 9 }[r] || 3; for (let i = 0; i < n; i++) tone(mtof(79 + i * 3), 0.16, 'triangle', 0.1, i * 0.055); if (r === 'legendary') noise(1.2, 0.12, 6000, 12000, 'highpass', 0.1); },
    horn(kind) { if (kind === 'meow') { tone(700, 0.18, 'sawtooth', 0.12, 0, 1100); tone(1100, 0.3, 'sawtooth', 0.1, 0.17, 600); } else if (kind === 'air') { tone(220, 0.5, 'sawtooth', 0.14); tone(277, 0.5, 'sawtooth', 0.12); } else { tone(440, 0.15, 'square', 0.12); tone(554, 0.2, 'square', 0.1, 0.12); } },
    warp() { noise(1.8, 0.35, 200, 6000, 'bandpass', 0, null, 3); tone(80, 1.8, 'sawtooth', 0.12, 0, 900); },
    roar() { noise(0.9, 0.45, 300, 90, 'lowpass', 0, null, 6); tone(90, 0.8, 'sawtooth', 0.12, 0, 55); },
    zap() { tone(2400, 0.35, 'sawtooth', 0.08, 0, 300); noise(0.4, 0.2, 9000, 2000, 'highpass'); },
    freeze() { [96, 91, 88, 84, 79].forEach((m, i) => tone(mtof(m), 0.25, 'sine', 0.09, i * 0.05)); },
    fanfare() { [60, 64, 67, 72, 67, 72, 76, 79].forEach((m, i) => tone(mtof(m), 0.22, 'square', 0.1, i * 0.11)); },
    type() { tone(1800 + Math.random() * 400, 0.025, 'square', 0.025); },
    gem() { const b = 84 + Math.floor(Math.random() * 4); tone(mtof(b), 0.08, 'square', 0.06); tone(mtof(b + 7), 0.1, 'square', 0.05, 0.05); },
    bonk() { tone(180, 0.12, 'square', 0.12, 0, 90); noise(0.12, 0.2, 900, 300, 'bandpass'); },
    slip() { tone(900, 0.5, 'sine', 0.08, 0, 200); noise(0.5, 0.12, 2500, 600, 'bandpass', 0, null, 4); },
    jump() { tone(300, 0.3, 'square', 0.08, 0, 900); },
    land() { noise(0.15, 0.25, 400, 120, 'lowpass'); },
    poof() { tone(700, 0.25, 'triangle', 0.09, 0, 1600); noise(0.3, 0.15, 3000, 8000, 'highpass'); },
    check() { [72, 79, 84].forEach((m, i) => tone(mtof(m), 0.14, 'triangle', 0.09, i * 0.07)); },
    turbo(l) { tone(200 + l * 80, 0.45, 'sawtooth', 0.1, 0, 900 + l * 300); noise(0.5, 0.25, 600, 5000, 'bandpass', 0, null, 2); },
    meow() { tone(650, 0.16, 'sawtooth', 0.07, 0, 1000); tone(1000, 0.26, 'sawtooth', 0.06, 0.15, 560); },
  };
  return api;
})();

// =====================================================================
// THREE SETUP
// =====================================================================
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.5, 9000);
scene.add(new THREE.HemisphereLight(0xbfb0ff, 0x220044, 1.4));
const sunLight = new THREE.DirectionalLight(0xffffff, 1.6); sunLight.position.set(200, 400, 100); scene.add(sunLight);
const UP = new THREE.Vector3(0, 1, 0);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const GLOW = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });

// ---- sky dome group (follows camera) ----
const skyGroup = new THREE.Group(); scene.add(skyGroup);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying vec3 vP; void main(){ float h = vP.y; vec3 c = mix(mid, top, smoothstep(0.05, 0.6, h)); c = mix(c, hor, smoothstep(0.18, 0.0, abs(h)) * 0.9); if (h < -0.02) c = mix(hor * 0.25, vec3(0.0), smoothstep(-0.02, -0.4, h)); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), skyMat); skyGroup.add(sky);
{
  const n = 1400, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const th = Math.random() * Math.PI * 2, y = rand(0.08, 1); const r = Math.sqrt(1 - y * y); pos[i * 3] = Math.cos(th) * r * 3600; pos[i * 3 + 1] = y * 3600; pos[i * 3 + 2] = Math.sin(th) * r * 3600; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  skyGroup.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 })));
}
let sunTexs = {};
function sunTex(c1, c2) {
  const k = c1 + c2; if (sunTexs[k]) return sunTexs[k];
  return (sunTexs[k] = canvasTex(512, 512, (g) => {
    const lg = g.createLinearGradient(0, 0, 0, 512); lg.addColorStop(0, c1); lg.addColorStop(1, c2);
    g.fillStyle = lg; g.beginPath(); g.arc(256, 256, 250, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) { const y = 280 + i * 26, h = 3 + i * 2.2; g.fillRect(0, y, 512, h); }
  }));
}
const sunMat = new THREE.SpriteMaterial({ map: sunTex('#ffd23d', '#ff2bd6'), fog: false, depthWrite: false, transparent: true });
const sun = new THREE.Sprite(sunMat); sun.scale.set(1500, 1500, 1); sun.position.set(0, 420, -3300); skyGroup.add(sun);
const mountGroup = new THREE.Group(); skyGroup.add(mountGroup);
const mountMat = new THREE.MeshBasicMaterial({ color: 0x12052a, fog: false });
const mountLineMat = new THREE.LineBasicMaterial({ color: 0xff3df2, fog: false, transparent: true, opacity: 0.8 });
for (let i = 0; i < 46; i++) {
  const a = (i / 46) * Math.PI * 2 + rand(-0.04, 0.04), r = 2900, h = rand(180, 520), w = rand(220, 420);
  const geo = new THREE.ConeGeometry(w, h, 4, 1); const m = new THREE.Mesh(geo, mountMat);
  m.position.set(Math.cos(a) * r, h / 2 - 40, Math.sin(a) * r); m.rotation.y = rand(0, 3);
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo), mountLineMat); l.position.copy(m.position); l.rotation.copy(m.rotation);
  mountGroup.add(m, l);
}
// ground grid (snaps to camera)
const groundMat = new THREE.MeshBasicMaterial({ color: 0x05010f });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), groundMat); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.6; scene.add(ground);
let grid = new THREE.GridHelper(6000, 120, 0x7a2cff, 0x7a2cff); grid.material.transparent = true; grid.material.opacity = 0.45; grid.position.y = -0.5; scene.add(grid);
scene.fog = new THREE.Fog(0x1b0636, 160, 1500);

// =====================================================================
// THEMES + TRACK
// =====================================================================
const THEMES = [
  { name: 'NEON NEBULA SPEEDWAY', icon: '🌌', top: '#05010f', mid: '#2a0a52', hor: '#ff2bd6', road: '#170a2e', edge: '#ff3df2', edge2: '#22e8ff', grid: 0x7a2cff, sun: ['#ffd23d', '#ff2bd6'], fog: 0x24083f, mount: 0xff3df2, a: 140, b: 70, p: 0.3, q: 1.2 },
  { name: 'GLITCH CANYON', icon: '🏜️', top: '#000a0c', mid: '#063a3e', hor: '#22e8ff', road: '#08191d', edge: '#b6ff3b', edge2: '#22e8ff', grid: 0x14d68c, sun: ['#eaff7a', '#22e8ff'], fog: 0x062a30, mount: 0xb6ff3b, a: 190, b: 90, p: 1.7, q: 0.4 },
  { name: 'VOLCANO LOOP', icon: '🌋', top: '#0a0100', mid: '#3d0c02', hor: '#ff6a00', road: '#1d0905', edge: '#ff8a3d', edge2: '#ffd23d', grid: 0xff3d00, sun: ['#ffe27a', '#ff3d00'], fog: 0x3a0e04, mount: 0xff5a1f, a: 120, b: 130, p: 2.4, q: 2.0 },
  { name: "DRAGON'S SPIRE", icon: '🐉', top: '#03000a', mid: '#1c0452', hor: '#9d4dff', road: '#110525', edge: '#ffd23d', edge2: '#9d4dff', grid: 0x9d4dff, sun: ['#fff1a8', '#9d4dff'], fog: 0x1a0640, mount: 0x9d4dff, a: 160, b: 100, p: 0.9, q: 2.7 },
];
const W = 22, LANE_W = 7, NS = 2400, SPACING = 150;
const laneX = (l) => (l - 1) * LANE_W;
let track = null;

function disposeTree(o) {
  o.traverse((c) => { if (c.geometry) c.geometry.dispose(); if (c.material) { const ms = Array.isArray(c.material) ? c.material : [c.material]; ms.forEach((m) => { if (m.map && m.map !== GLOW) m.map.dispose(); m.dispose(); }); } });
}

function buildTrack(ti) {
  const th = THEMES[ti];
  if (track) { scene.remove(track.group); disposeTree(track.group); }
  const group = new THREE.Group(); scene.add(group);
  const pts = [];
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const r = 640 + th.a * Math.sin(2 * a + th.p) + th.b * Math.sin(3 * a + th.q); pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const L = curve.getLength();
  const P = new Float32Array(NS * 3), T = new Float32Array(NS * 3);
  const tmp = new THREE.Vector3();
  for (let i = 0; i < NS; i++) { curve.getPointAt(i / NS, tmp); P.set([tmp.x, tmp.y, tmp.z], i * 3); curve.getTangentAt(i / NS, tmp); T.set([tmp.x, tmp.y, tmp.z], i * 3); }
  // road ribbon
  const pos = [], uv = [], idx = [];
  const p = new THREE.Vector3(), t = new THREE.Vector3(), side = new THREE.Vector3();
  for (let i = 0; i <= NS; i++) {
    const k = (i % NS) * 3; p.set(P[k], P[k + 1], P[k + 2]); t.set(T[k], T[k + 1], T[k + 2]); side.crossVectors(t, UP).normalize();
    pos.push(p.x - side.x * W / 2, 0.02, p.z - side.z * W / 2, p.x + side.x * W / 2, 0.02, p.z + side.z * W / 2);
    const v = (i / NS) * L / 16; uv.push(0, v, 1, v);
    if (i < NS) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); rg.setIndex(idx); rg.computeVertexNormals();
  const roadTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = th.road; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    g.fillStyle = th.edge2; g.globalAlpha = 0.18; g.fillRect(0, 0, w, 3); g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,.55)'; [0.341, 0.659].forEach((u) => g.fillRect(u * w - 3, 0, 6, h * 0.5));
    g.fillStyle = th.edge; g.fillRect(0, 0, 9, h); g.fillRect(w - 9, 0, 9, h);
    g.fillStyle = th.edge; g.globalAlpha = 0.25; g.fillRect(9, 0, 10, h); g.fillRect(w - 19, 0, 10, h); g.globalAlpha = 1;
  });
  roadTex.wrapT = THREE.RepeatWrapping; roadTex.wrapS = THREE.ClampToEdgeWrapping; roadTex.anisotropy = 8;
  group.add(new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ map: roadTex })));
  // rails
  const railMat = new THREE.MeshBasicMaterial({ color: th.edge });
  const glowMat = new THREE.MeshBasicMaterial({ color: th.edge, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
  [-1, 1].forEach((sd) => {
    const rp = [];
    for (let i = 0; i < NS; i += 8) { const k = i * 3; p.set(P[k], 0, P[k + 2]); t.set(T[k], T[k + 1], T[k + 2]); side.crossVectors(t, UP).normalize(); rp.push(p.clone().addScaledVector(side, sd * (W / 2 + 0.5)).setY(0.7)); }
    const rc = new THREE.CatmullRomCurve3(rp, true);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(rc, 900, 0.32, 6, true), railMat));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(rc, 600, 1.0, 6, true), glowMat));
  });
  // posts
  const nPost = Math.floor(L / 26) * 2;
  const postM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 3.2, 0.5), new THREE.MeshBasicMaterial({ color: 0x1a1030 }), nPost);
  const topM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshBasicMaterial({ color: th.edge2 }), nPost);
  const m4 = new THREE.Matrix4(); let pi = 0;
  for (let s = 0; s < L - 1 && pi < nPost; s += 26) {
    const f = frameAtRaw(P, T, L, s);
    [-1, 1].forEach((sd) => { if (pi >= nPost) return; const x = f.p.x + f.side.x * sd * (W / 2 + 2.2), z = f.p.z + f.side.z * sd * (W / 2 + 2.2); m4.makeTranslation(x, 1.6, z); postM.setMatrixAt(pi, m4); m4.makeTranslation(x, 3.4, z); topM.setMatrixAt(pi, m4); pi++; });
  }
  postM.count = topM.count = pi; group.add(postM, topM);
  // decorative half-ring arches
  const archMats = [new THREE.MeshBasicMaterial({ color: th.edge2 }), new THREE.MeshBasicMaterial({ color: th.edge })];
  const archGeo = new THREE.TorusGeometry(16, 0.45, 8, 48, Math.PI);
  for (let s = 75, i = 0; s < L - 40; s += 300, i++) {
    const f = frameAtRaw(P, T, L, s); const a = new THREE.Mesh(archGeo, archMats[i % 2]);
    a.position.copy(f.p); a.lookAt(f.p.clone().add(f.t)); group.add(a);
  }
  // themed scenery: floating crystals / rocks off-track
  const decoGeo = ti === 2 ? new THREE.DodecahedronGeometry(1, 0) : new THREE.OctahedronGeometry(1, 0);
  const decoMat = new THREE.MeshBasicMaterial({ color: th.edge2, wireframe: true });
  const decoMat2 = new THREE.MeshBasicMaterial({ color: ti === 2 ? 0x3a0e04 : 0x150630 });
  for (let i = 0; i < 70; i++) {
    const s = rand(0, L), f = frameAtRaw(P, T, L, s), sd = Math.random() < 0.5 ? -1 : 1, d = rand(40, 160), sc = rand(4, 16);
    const m = new THREE.Mesh(decoGeo, Math.random() < 0.5 ? decoMat : decoMat2); m.scale.setScalar(sc);
    m.position.copy(f.p).addScaledVector(f.side, sd * d); m.position.y = ti === 1 ? sc * 0.8 : rand(sc, sc + 40); m.rotation.set(rand(0, 3), rand(0, 3), 0);
    m.userData.spin = rand(-0.4, 0.4); group.add(m);
  }
  // apply theme colors
  skyMat.uniforms.top.value.set(th.top); skyMat.uniforms.mid.value.set(th.mid); skyMat.uniforms.hor.value.set(th.hor);
  sunMat.map = sunTex(th.sun[0], th.sun[1]); sunMat.needsUpdate = true;
  scene.fog.color.setHex(th.fog); mountLineMat.color.setHex(th.mount);
  scene.remove(grid); grid.geometry.dispose(); grid.material.dispose();
  grid = new THREE.GridHelper(6000, 120, th.grid, th.grid); grid.material.transparent = true; grid.material.opacity = 0.4; grid.position.y = -0.5; scene.add(grid);
  track = { group, curve, L, P, T, theme: th, ti };
  return track;
}
function frameAtRaw(P, T, L, s) {
  const u = ((((s % L) + L) % L) / L) * NS, i0 = Math.floor(u) % NS, i1 = (i0 + 1) % NS, f = u - Math.floor(u);
  const a = i0 * 3, b = i1 * 3;
  const p = new THREE.Vector3(P[a] + (P[b] - P[a]) * f, 0, P[a + 2] + (P[b + 2] - P[a + 2]) * f);
  const t = new THREE.Vector3(T[a] + (T[b] - T[a]) * f, 0, T[a + 2] + (T[b + 2] - T[a + 2]) * f).normalize();
  const side = new THREE.Vector3().crossVectors(t, UP).normalize();
  return { p, t, side };
}
const frameAt = (s) => frameAtRaw(track.P, track.T, track.L, s);

// =====================================================================
// KARTS
// =====================================================================
function makeKart({ color = 0xffd23d, accent = 0xff3df2, ghost = false, scale = 1 } = {}) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const op = ghost ? { transparent: true, opacity: 0.55, depthWrite: false } : {};
  const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.3, emissive: color, emissiveIntensity: 0.18, ...op });
  const acc = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.8, ...op });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15122a, roughness: 0.55, metalness: 0.3, ...op });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); body.add(o); return o; };
  add(new THREE.BoxGeometry(2.4, 0.5, 3.6), mat, 0, 0.6, 0);
  add(new THREE.BoxGeometry(1.5, 0.38, 1.4), mat, 0, 0.55, 2.3);
  add(new THREE.BoxGeometry(2.9, 0.18, 0.5), acc, 0, 0.42, 3.0);
  add(new THREE.BoxGeometry(0.5, 0.55, 2.2), acc, 1.4, 0.6, -0.1); add(new THREE.BoxGeometry(0.5, 0.55, 2.2), acc, -1.4, 0.6, -0.1);
  add(new THREE.BoxGeometry(1.3, 1.0, 0.3), dark, 0, 1.2, -0.95);
  const helmet = add(new THREE.SphereGeometry(0.56, 18, 14), mat, 0, 1.62, -0.35);
  const visor = add(new THREE.BoxGeometry(0.78, 0.24, 0.2), new THREE.MeshBasicMaterial({ color: 0x22e8ff, ...op }), 0, 1.66, 0.12);
  add(new THREE.TorusGeometry(0.32, 0.06, 6, 16), dark, 0, 1.1, 0.55, -0.6);
  add(new THREE.BoxGeometry(3.0, 0.14, 0.7), acc, 0, 1.6, -1.95); add(new THREE.BoxGeometry(0.14, 0.75, 0.14), dark, 0.8, 1.2, -1.85); add(new THREE.BoxGeometry(0.14, 0.75, 0.14), dark, -0.8, 1.2, -1.85);
  const wheels = [];
  [[1.45, 1.3], [-1.45, 1.3], [1.5, -1.3], [-1.5, -1.3]].forEach(([x, z], i) => {
    const w = new THREE.Group(); w.position.set(x, 0.55, z); body.add(w);
    const r = i < 2 ? 0.5 : 0.6;
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.55, 16), dark); tire.rotation.z = Math.PI / 2; w.add(tire);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.66, 0.07, 6, 16), acc); rim.rotation.y = Math.PI / 2; rim.position.x = x > 0 ? 0.29 : -0.29; w.add(rim);
    wheels.push(w);
  });
  const ex = [];
  [0.5, -0.5].forEach((x) => { add(new THREE.CylinderGeometry(0.16, 0.2, 0.6, 10), dark, x, 0.75, -2.0, Math.PI / 2); ex.push(new THREE.Vector3(x, 0.75, -2.35)); });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 6.4), new THREE.MeshBasicMaterial({ map: GLOW, color: accent, transparent: true, opacity: ghost ? 0.35 : 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.06; g.add(glow);
  // cat ears (cosmetic loot)
  const ears = new THREE.Group(); ears.visible = false; body.add(ears);
  [0.28, -0.28].forEach((x) => { const e = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 4), acc); e.position.set(x, 2.15, -0.35); e.rotation.z = -x * 0.8; ears.add(e); });
  g.scale.setScalar(scale);
  return { group: g, body, wheels, mat, acc, ex, ears, helmet, visor, glow, lat: 0, tilt: 0 };
}
function labelSprite(text, bg, fg = '#fff', w = 256) {
  const t = canvasTex(w, 72, (g) => { g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, w - 8, 64, 20); g.fill(); g.fillStyle = fg; g.font = '900 40px Futura, "Avenir Next", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 38); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true })); s.scale.set((w / 72) * 1.3, 1.3, 1); return s;
}

const player = makeKart({ color: 0xffd23d, accent: 0xff3df2 }); scene.add(player.group);
const ghost = makeKart({ color: 0x1fa3a8, accent: 0xffd23d }); scene.add(ghost.group);
{ const l = labelSprite('MR. MUDABBIR', 'rgba(20,60,90,.85)', '#bff4ff', 380); l.position.set(0, 4.2, 0); l.scale.multiplyScalar(0.8); ghost.group.add(l); }
// the cast: ZIP drives, Rolf rides the spoiler, Mr. Mudabbir drives the teal kart
const SEAT = new THREE.Vector3(0, 0.1, -0.4);
const hero = makeHero(); player.helmet.visible = false; player.visor.visible = false; player.body.add(hero.g); hero.g.position.copy(SEAT);
const rolf = makeRolf(); rolf.g.position.set(0.95, 1.68, -1.9); rolf.g.scale.setScalar(0.85); player.body.add(rolf.g);
const rival = makeRival(); ghost.helmet.visible = false; ghost.visor.visible = false; ghost.body.add(rival.g); rival.g.position.copy(SEAT);
hero.anchor = new THREE.Object3D(); hero.anchor.position.set(0, 3.1, 0); hero.g.add(hero.anchor);
rival.anchor = new THREE.Object3D(); rival.anchor.position.set(0, 3.4, 0); rival.g.add(rival.anchor);
rolf.anchor = new THREE.Object3D(); rolf.anchor.position.set(0, 1.6, 0); rolf.g.add(rolf.anchor);

// Dragon kart
function makeDragon() {
  const k = makeKart({ color: 0x2bd46a, accent: 0x9d4dff, scale: 2.1 });
  const b = k.body;
  const green = new THREE.MeshStandardMaterial({ color: 0x23b45a, roughness: 0.4, metalness: 0.2, emissive: 0x0b4020, emissiveIntensity: 0.4 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffd23d, emissive: 0xffa000, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.3 });
  const eye = new THREE.MeshBasicMaterial({ color: 0xfff35a });
  k.helmet.visible = false;
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), green); torso.scale.set(1, 1.2, 1); torso.position.set(0, 1.9, -0.4); b.add(torso);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.4, 10), green); neck.position.set(0, 2.9, 0.1); neck.rotation.x = 0.5; b.add(neck);
  const head = new THREE.Group(); head.position.set(0, 3.6, 0.55); b.add(head);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), green); head.add(skull);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.9), green); snout.position.set(0, -0.15, 0.85); head.add(snout);
  [0.32, -0.32].forEach((x) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), eye); e.position.set(x, 0.18, 0.55); head.add(e); const h = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.8, 6), gold); h.position.set(x, 0.75, -0.25); h.rotation.x = -0.5; head.add(h); });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x9d4dff, emissive: 0x5a1fb0, emissiveIntensity: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  const wings = [];
  [1, -1].forEach((sd) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.6, sd * 3.2, 1.2, -0.2, sd * 2.4, -0.4, -1.4, 0, 0, 0.6, sd * 2.4, -0.4, -1.4, 0, 0, -0.9], 3)); geo.computeVertexNormals();
    const piv = new THREE.Group(); piv.position.set(sd * 0.6, 2.2, -0.5); piv.add(new THREE.Mesh(geo, wingMat)); b.add(piv); wings.push(piv);
  });
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.4, 8), green); tail.position.set(0, 1.4, -2.6); tail.rotation.x = -1.9; b.add(tail);
  k.head = head; k.wings = wings; k.greenMat = green; k.wingMat = wingMat;
  const l = labelSprite('DRAGON KART', 'rgba(60,10,90,.9)', '#ffd23d', 360); l.position.set(0, 2.6, -1.5); l.scale.multiplyScalar(0.6); k.group.add(l);
  return k;
}
let dragon = null;

// =====================================================================
// PARTICLES
// =====================================================================
const parts = [];
for (let i = 0; i < 280; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.visible = false; scene.add(s); parts.push({ s, life: 0, max: 1, v: new THREE.Vector3(), size: 1, grav: 0, drag: 1 });
}
let pi = 0;
function emit(pos, vel, color, size = 1, life = 0.6, grav = 0, drag = 0.2) {
  const p = parts[pi++ % parts.length];
  p.s.position.copy(pos); p.v.copy(vel); p.s.material.color.set(color); p.size = size; p.life = p.max = life; p.grav = grav; p.drag = drag; p.s.visible = true;
}
function burst(pos, color, n = 30, spd = 14, size = 1.2, life = 0.8) {
  for (let i = 0; i < n; i++) { const v = new THREE.Vector3(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(spd * 0.4, spd)); emit(pos, v, Array.isArray(color) ? pick(color) : color, size * rand(0.6, 1.3), life * rand(0.6, 1.2), -12, 1.5); }
}
function updateParts(dt) {
  for (const p of parts) {
    if (p.life <= 0) continue;
    p.life -= dt; if (p.life <= 0) { p.s.visible = false; continue; }
    p.v.y += p.grav * dt; p.v.multiplyScalar(Math.exp(-p.drag * dt)); p.s.position.addScaledVector(p.v, dt);
    const k = p.life / p.max; p.s.material.opacity = Math.min(1, k * 1.5); p.s.scale.setScalar(p.size * (0.4 + k * 0.8));
  }
}

// =====================================================================
// GAME STATE
// =====================================================================
const UPGRADES = [
  { id: 'aura', name: 'Dark Energy Aura', icon: '🔮', desc: 'A purple aura swirls around your kart. 3 right in a row = free MEGA-boost.' },
  { id: 'nitro', name: 'Nitro Coil', icon: '🔥', desc: 'Every correct-gate boost is 35% stronger.' },
  { id: 'grip', name: 'Grip Tires', icon: '🛞', desc: 'Spin-outs end way faster (45% shorter).' },
  { id: 'magnet', name: 'Gem Magnet', icon: '🧲', desc: '+50% gems from every right answer.' },
  { id: 'shield', name: 'Bubble Shield', icon: '🫧', desc: 'Once per race, a wrong lane pops the bubble instead of spinning you out.' },
  { id: 'lucky', name: 'Lucky Charm', icon: '🍀', desc: 'Loot drops way more often. Better rarity odds.' },
  { id: 'turbo', name: 'Turbo Launch', icon: '🚀', desc: 'Giant boost the moment the light turns green.' },
];
const LOOT = {
  common: [{ id: 'stk_bolt', name: 'Lightning Sticker', icon: '⚡' }, { id: 'stk_rolf', name: 'Rolf Sticker', icon: '🐱' }, { id: 'horn_meow', name: 'Meow Horn (press H)', icon: '📯', horn: 'meow' }, { id: 'stk_star', name: 'Gold Star Sticker', icon: '⭐' }, { id: 'stk_comma', name: 'Comma Crew Sticker', icon: '🔸' }],
  rare: [{ id: 'trail_cyan', name: 'Cyan Comet Trail', icon: '☄️', trail: 0x22e8ff }, { id: 'trail_lime', name: 'Lime Zap Trail', icon: '💚', trail: 0xb6ff3b }, { id: 'horn_air', name: 'Air Horn (press H)', icon: '📢', horn: 'air' }],
  epic: [{ id: 'ears', name: 'Rolf Ears Hood Ornament', icon: '😺', ears: true }, { id: 'trail_rainbow', name: 'Rainbow Trail', icon: '🌈', trail: 'rainbow' }],
  legendary: [{ id: 'galaxy', name: 'Galaxy Shift Paint', icon: '🪐', galaxy: true }],
};
const SECRET_LOOT = { id: 'darkengine', name: "Rolf's Dark Matter Engine", icon: '🕳️', aura: true };
const RARITY_COL = { common: '#cfd8ff', rare: '#22e8ff', epic: '#ff3df2', legendary: '#ffd23d' };
// 20 gates per race (B = typed combo gate). Golden bet gates are gates 5 and 11.
const RACES = [
  { theme: 0, seq: 'F F T F V T F T B F T V F T F V T F B T', ghostV: 52 },
  { theme: 1, seq: 'S S C S P C S C B S P C T S C P F C B S', ghostV: 54 },
  { theme: 2, seq: 'R R C R P R T R B R V R S R C R F R B R', ghostV: 56 },
];
const BOSS_SEQ = 'B B V B P B B T B R B B C B B B'.split(' ');
const BOSS_HP = 220;
const SKILL_OF = { F: 'fanboys', T: 'types', S: 'subord', C: 'comma', R: 'runon', V: 'review', P: 'parts', B: 'combine' };
const PRAISE = {
  R1: ['You matched the MEANING, not just the word. That is real FANBOYS skill.', 'Comma BEFORE the FANBOYS. Exactly where it belongs.', 'You heard the surprise in that sentence. "But" was perfect.'],
  R2: ['You counted clauses, not "and"s. That is how pros sort sentences.', 'You spotted the dependent clause hiding in there.', 'Two "and"s did not fool you. Still one clause!'],
  R3: ['You spotted the dependent clause. It cannot stand alone, and you knew it.', 'You picked the starter by meaning. That is the whole trick.'],
  R4: ['Dependent clause first, comma after. You flipped it like a pro.', 'No comma when it comes second. Clean!'],
  R5: ['Comma splice? Not on your track.', 'You know a comma alone is too weak. Fixed it right.'],
  R6: ['You found the hidden (You)!', 'You read the sentence\'s JOB, not just its end mark.'],
  R7: ['Clean split between subject and predicate.', 'Fragment spotted. Something was missing and you caught it.'],
};
const MRM = {
  start: ["Ready to lose, Parker? I know my FANBOYS by heart.", "I'll save you a seat at the finish line.", "My kart runs on perfect grammar. Good luck!"],
  passed: ["Hey! How did you get ahead of me?!", "Whoa, those boosts are no joke.", "Okay, okay... you're fast."],
  ahead: ["See you at the finish line!", "Beep beep! Coming through!", "Spin-outs slow you down, my friend."],
  wrong: ["Oof. Read the rule card, it's a good one.", "Comma splice city! Ha!", "Happens to the best of us. Not me, though."],
  streak: ["Three in a row?! Who taught you this?", "You're making my glasses fog up.", "Stop being so good at this!"],
  tunnelHint: ["Hmm... I never check the LEFT wall when it hums. Never mind!"],
  nitro: ["NITRO TIME! Catch me if you can!", "Watch this, Parker! Teacher boost!", "Ha! I saved my nitro for this part."],
  close: ["Neck and neck! Don't you dare pass me.", "I can see your bumper, Parker...", "This is closer than I planned!"],
};

const G = {
  tok: 0, mode: 'title', modalOpen: false, counting: false, hitstop: 0, slow: 1,
  raceIdx: 0, kS: 0, gS: 0, v: 0, gV: 57, lane: 1, boostT: 0, boostAmt: 0, spinT: 0, spinDur: 1, startS: 0,
  gate: null, gateIdx: 0, seq: [], extra: 0, lastGateS: 0, finishS: Infinity, finishObj: null, raceStartT: 0,
  locked: false, choice: -1, bet: 0, typed: null,
  gems: 0, correct: 0, answered: 0, streak: 0, bestStreak: 0, raceCorrect: 0, raceAnswered: 0,
  mastery: {}, introduced: new Set(), used: new Set(),
  upg: new Set(), loot: [], cos: { trail: null, horn: 'beep', ears: false, galaxy: false, aura: false },
  results: [], raceRule: {}, gBoostT: 0, decoyT: 0, closeShown: false, secret: false, crack: null, shieldUsed: false, leader: 0, lastMrm: 0, skip: false, boss: null, pendingFix: null,
  shake: 0, fovKick: 0, time: 0, onFinish: null, hintShown: 0,
  // driving layer
  latV: 0, auto: null, y: 0, vy: 0, airT: 0, bigAir: false, drift: { on: false, dir: 0, t: 0 }, wallCd: 0, board: 1, lookBack: 0,
  objs: [], oldGates: [], tut: -1, tutSteer: 0, tutGas: 0, tutTurbo: false, tutT: 0, cpS: 0, idleSay: 0,
};
RULE_ORDER.forEach((r) => (G.mastery[r] = { c: 0, n: 0, h: 0 }));
// Mastered = enough right answers, at least 75% accuracy, AND at least one stretch item (difficulty 4-5) right.
const NEED = { R1: 5, R2: 5, R3: 4, R4: 4, R5: 5, R6: 4, R7: 4 };
const isMastered = (r) => { const m = G.mastery[r]; return m.c >= NEED[r] && m.c / Math.max(1, m.n) >= 0.75 && m.h >= 1; };

// =====================================================================
// ITEM SELECTION
// =====================================================================
const POOLS = {};
function buildPools() {
  const all = ITEMS.concat(COMBINE);
  for (const it of all) (POOLS[it.skill] = POOLS[it.skill] || []).push(it);
  for (const k in POOLS) POOLS[k] = shuffle(POOLS[k]).sort((a, b) => a.d - b.d);
}
buildPools();
// HARDEST FIRST: race 1 opens with stretch items (d5), each race and each back half gets lighter,
// and the boss climbs back to d4 then finishes on d5 (hard finish).
function targetD(skill) {
  const half = G.gateIdx >= G.seq.length / 2 ? 1 : 0;
  if (G.mode === 'boss') return 4 + half;
  const t = Math.max(2, [5, 4, 3][G.raceIdx] - half);
  return skill === 'combine' ? Math.min(4, t) : t; // save the d5 combos for the boss
}
function takeItem(skill) {
  const tD = targetD(skill);
  const ruleOk = (x) => skill !== 'combine' || G.mode === 'boss' || G.introduced.has(x.rule);
  const fresh = POOLS[skill].filter((x) => !G.used.has(x.id) && ruleOk(x));
  let it = null, best = 1e9;
  for (const x of fresh) { const sc = Math.abs(x.d - tD) * 2 + (x.d < tD ? 1 : 0); if (sc < best) { best = sc; it = x; } }
  if (!it) { // fall back to any unused item from an introduced rule (never repeat)
    const pool = skill === 'combine' ? COMBINE : ITEMS.filter((x) => G.introduced.has(x.rule) || x.skill === skill);
    it = pool.find((x) => !G.used.has(x.id)) || pick(POOLS[skill]);
  }
  G.used.add(it.id); return it;
}

// =====================================================================
// SPEECH BUBBLES (original cast lines)
// =====================================================================
const LINES = {
  hero: {
    start: ["Let's GO, Rolf!", 'Buckle up, whiskers!', 'Commas, here I come!'],
    ramp: ['WHEEEE!', 'Air time!', "Rolf, we're FLYING!"], oil: ['Whoa, slippery!', 'Not the oil!', 'Slidey slidey!'],
    cone: ['Sorry, cone!', 'Cone bowling!', 'Oops!'], correct: ['Nailed it!', 'Comma power!', 'BOOM! Clean sentence!', 'Too easy!', 'Yesss!'],
    wrong: ['My head is spinning...', 'Ohhh, I see it now.', 'Okay. Rule card. Got it.'], turbo: ['Mini-turbo!', 'ZOOOM!', 'Sparks!'],
    pass: ['See ya, Mr. M!', 'Bye-bye, bow tie!'], wall: ['Ow! Wall!', 'Rails are not my friend.'], gate: ['Hmm... let me read this.', 'Think first, then drive.'],
  },
  rolf: {
    ramp: ['MEEEOW!', 'Purrfect landing.'], gremlin: ['Mrrow! Gremlin sent home.', 'Hssss! Shoo!'], check: ['*purr* Checkpoint.', 'Mrrp. Safe spot.'],
    idle: ['*licks paw*', "Meow. (That means 'faster'.)", 'Mrrp?', '*stares at a gem*'], correct: ['*happy purr*', 'Mrrp! Good human.'], wrong: ['*pats you with a paw*', 'Mrrp. Read the card.'],
  },
  gremlin: ['Eep! Commas EVERYWHERE!', 'Splice! Splice!', "Boing! I'm going home!", 'Not fair! I was splicing!', 'Run-on forever! ...ow.'],
};
const SPEAK = { hero: { name: 'ZIP', col: '#ff8a3d' }, mrm: { name: 'MR. MUDABBIR', col: '#22e8ff' }, rolf: { name: 'ROLF', col: '#b6ff3b' }, gremlin: { name: 'COMMA GREMLIN', col: '#ff3df2' } };
const bubbles = {};
const bubV = new THREE.Vector3();
function say(who, text, opts = {}) {
  const sp = SPEAK[who]; const key = opts.key || who;
  let b = bubbles[key];
  if (!b) { const el = document.createElement('div'); el.className = 'bub'; $('bubbles').appendChild(el); b = bubbles[key] = { el }; }
  const expr = opts.expr || (who === 'mrm' ? 'smug' : who === 'gremlin' ? 'happy' : 'happy');
  b.el.style.setProperty('--bc', sp.col);
  b.el.innerHTML = `<img src="${faceURL(who, expr)}" alt=""><div><b>${sp.name}</b>${esc(text)}</div>`;
  b.anchor = opts.anchor || (who === 'hero' ? hero.anchor : who === 'mrm' ? rival.anchor : who === 'rolf' ? rolf.anchor : null);
  b.until = G.time + (opts.dur || 2.6); b.el.classList.remove('out'); b.el.classList.add('on');
  b.el.style.animation = 'none'; void b.el.offsetWidth; b.el.style.animation = '';
}
function sayLine(who, kind, chance = 1, opts) { if (Math.random() > chance) return; const L = who === 'gremlin' ? LINES.gremlin : LINES[who][kind]; if (L) say(who, pick(L), opts); }
function updateBubbles() {
  let dock = 0;
  for (const k in bubbles) {
    const b = bubbles[k];
    if (G.time > b.until || (b.anchor && !b.anchor.parent)) { if (b.el.classList.contains('on')) { b.el.classList.remove('on'); b.el.classList.add('out'); } continue; }
    let x = -1, y = -1;
    if (b.anchor) { b.anchor.getWorldPosition(bubV); bubV.project(camera); if (bubV.z < 1 && Math.abs(bubV.x) < 0.95 && bubV.y < 0.92 && bubV.y > -0.6) { x = (bubV.x + 1) / 2 * innerWidth; y = (1 - bubV.y) / 2 * innerHeight; } }
    if (x < 0) { b.el.classList.add('dock'); b.el.style.left = '16px'; b.el.style.top = (innerHeight - 330 - dock * 78) + 'px'; dock++; }
    else { b.el.classList.remove('dock'); b.el.style.left = clamp(x, 170, innerWidth - 170) + 'px'; b.el.style.top = Math.max(90, y) + 'px'; }
  }
}

// =====================================================================
// TRACK OBJECTS: cones, oil, ramps, boost pads, gems, Comma Gremlins, checkpoints
// =====================================================================
const objGroup = new THREE.Group(); scene.add(objGroup);
const OG = {
  coneA: new THREE.BoxGeometry(1.3, 0.22, 1.3), coneB: new THREE.BoxGeometry(0.85, 0.6, 0.85), coneC: new THREE.BoxGeometry(0.66, 0.22, 0.66), coneD: new THREE.BoxGeometry(0.42, 0.55, 0.42),
  oil: new THREE.CircleGeometry(2.1, 18), sheen: new THREE.CircleGeometry(1.1, 14), ramp: new THREE.BoxGeometry(5.2, 0.5, 7), rampSide: new THREE.BoxGeometry(0.5, 1.6, 7),
  pad: new THREE.PlaneGeometry(4.6, 6), gem: new THREE.OctahedronGeometry(0.75, 0), pillar: new THREE.BoxGeometry(1.2, 12, 1.2), banner: new THREE.PlaneGeometry(16, 3),
};
const OM = {
  orange: new THREE.MeshLambertMaterial({ color: 0xff7a1a, emissive: 0x662200 }), white: new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x333333 }),
  oil: new THREE.MeshBasicMaterial({ color: 0x14081f }), sheen: new THREE.MeshBasicMaterial({ color: 0x7a4cff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }),
  ramp: new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffd23d'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a0a2e'; for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 32 + 32); g.lineTo(w / 2, i * 32); g.lineTo(w, i * 32 + 32); g.lineTo(w, i * 32 + 46); g.lineTo(w / 2, i * 32 + 14); g.lineTo(0, i * 32 + 46); g.fill(); } }) }),
  rampSide: new THREE.MeshLambertMaterial({ color: 0x3a1a6b, emissive: 0x220a44 }),
  pad: new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: canvasTex(128, 160, (g, w, h) => { g.strokeStyle = '#22e8ff'; g.lineWidth = 14; g.lineJoin = 'round'; for (let i = 0; i < 3; i++) { const y = 120 - i * 44; g.beginPath(); g.moveTo(18, y + 26); g.lineTo(w / 2, y - 8); g.lineTo(w - 18, y + 26); g.stroke(); } g.strokeStyle = 'rgba(34,232,255,.5)'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8); }) }),
  gem: new THREE.MeshLambertMaterial({ color: 0x22e8ff, emissive: 0x0b7a99 }), pillar: new THREE.MeshBasicMaterial({ color: 0xb6ff3b }),
  banner: new THREE.MeshBasicMaterial({ map: panelTex('✓ CHECKPOINT', '#b6ff3b', ''), transparent: true, side: THREE.DoubleSide, depthWrite: false }),
};
const tmpO = new THREE.Vector3();
function placeObj(o) { const f = frameAt(o.s); o.grp.position.copy(f.p).addScaledVector(f.side, o.lat); o.grp.position.y = o.y || 0; o.grp.lookAt(tmpO.copy(o.grp.position).add(f.t)); }
function addObj(kind, s, lat, extra = {}) {
  const grp = new THREE.Group(); const o = { kind, s, lat, w: 1, grp, t: 0, hit: false, used: false, ...extra };
  const m = (geo, mat, x, y, z) => { const me = new THREE.Mesh(geo, mat); me.position.set(x, y, z); grp.add(me); return me; };
  if (kind === 'cone') { m(OG.coneA, OM.orange, 0, 0.11, 0); m(OG.coneB, OM.orange, 0, 0.52, 0); m(OG.coneC, OM.white, 0, 0.93, 0); m(OG.coneD, OM.orange, 0, 1.3, 0); o.w = 0.7; }
  else if (kind === 'oil') { const a = m(OG.oil, OM.oil, 0, 0.04, 0); a.rotation.x = -Math.PI / 2; a.scale.set(rand(1, 1.3), 1, 1); const b = m(OG.sheen, OM.sheen, 0.5, 0.06, 0.4); b.rotation.x = -Math.PI / 2; o.w = 1.9; o.sheen = b; }
  else if (kind === 'ramp') { const r = m(OG.ramp, OM.ramp, 0, 0.85, 0); r.rotation.x = -0.27; m(OG.rampSide, OM.rampSide, 2.75, 0.8, 0).rotation.x = -0.27; m(OG.rampSide, OM.rampSide, -2.75, 0.8, 0).rotation.x = -0.27; o.w = 2.4; o.len = 3.4; }
  else if (kind === 'pad') { const p = m(OG.pad, OM.pad, 0, 0.07, 0); p.rotation.x = -Math.PI / 2; p.rotation.z = Math.PI; o.w = 2.1; o.len = 2.8; o.padM = p; }
  else if (kind === 'gem') { o.mesh = m(OG.gem, OM.gem, 0, 0, 0); o.w = 1.0; o.len = 1.6; }
  else if (kind === 'gremlin') { const c = makeGremlin(extra.tint); c.g.rotation.y = Math.PI; grp.add(c.g); o.c = c; o.w = 1.1; o.anchor = new THREE.Object3D(); o.anchor.position.set(0, 3.2, 0); grp.add(o.anchor); }
  else if (kind === 'check') { [-1, 1].forEach((sd) => m(OG.pillar, OM.pillar, sd * (W / 2 + 1.4), 6, 0)); const bn = m(OG.banner, OM.banner, 0, 12.5, 0); bn.rotation.y = Math.PI; o.w = 99; o.len = 1.5; }
  placeObj(o); objGroup.add(grp); G.objs.push(o); return o;
}
function clearObjs() { G.objs.forEach((o) => objGroup.remove(o.grp)); G.objs = []; G.oldGates.forEach((g) => { if (g.parent) g.parent.remove(g); }); G.oldGates = []; }
const GREM_TINT = [0x7a2cff, 0x14b88c, 0xff5a1f, 0x9d4dff];
// one driving burst: a shuffled deck of patterns, about one every 60-80 m
function spawnSegment(a, b) {
  const boss = G.mode === 'boss';
  const deck = shuffle(['ramp', 'cones', 'gems', 'oil', 'pad', 'gremlin', 'cones', 'gems', 'oil', 'ramp', 'gremlin', 'pad', 'gems', 'cones'].concat(boss ? ['oil', 'gremlin'] : []));
  let s = a + 30, i = 0;
  while (s < b - 30) {
    const k = deck[i++ % deck.length];
    if (k === 'cones') { const gap = pick([-1, 0, 1]); [-1, 0, 1].forEach((l) => { if (l === gap) return; const c = l * LANE_W; addObj('cone', s, c - 1.3); addObj('cone', s + 0.5, c + 1.3); }); }
    else if (k === 'oil') { addObj('oil', s, rand(-7.5, 7.5)); if (Math.random() < 0.5) addObj('oil', s + 14, rand(-7.5, 7.5)); }
    else if (k === 'ramp') { const l = rand(-5, 5); addObj('ramp', s, l); for (let j = 0; j < 5; j++) addObj('gem', s + 9 + j * 5, l, { y: 2.2 + Math.sin((j / 4) * Math.PI) * 3.2 }); }
    else if (k === 'gems') { const l0 = rand(-6, 6); for (let j = 0; j < 6; j++) addObj('gem', s + j * 5, clamp(l0 + Math.sin(j * 0.9) * 4, -8, 8), { y: 1.2 }); }
    else if (k === 'pad') addObj('pad', s, rand(-6.5, 6.5));
    else if (k === 'gremlin') addObj('gremlin', s, 0, { base: rand(-3, 3), amp: rand(3, 5.5), ph: rand(0, 6), tint: GREM_TINT[boss ? 3 : G.raceIdx] });
    s += rand(58, 80);
  }
}
function knock(o, up = 9) { o.hit = true; const f = frameAt(o.s); o.kv = new THREE.Vector3().addScaledVector(f.t, rand(10, 16)).addScaledVector(f.side, Math.sign(o.lat - player.lat || 1) * rand(6, 10)); o.kv.y = up; }
function hitObj(o) {
  const kp = player.group.position;
  if (o.kind === 'gem') { o.hit = true; o.grp.visible = false; setGems(G.gems + 2); Sfx.gem(); burst(o.grp.position, ['#22e8ff', '#ffffff'], 8, 8, 0.8, 0.4); return; }
  if (o.kind === 'cone') { knock(o); G.v *= 0.8; G.shake = Math.max(G.shake, 0.35); Sfx.bonk(); setFace(hero, 'wow', 0.8); sayLine('hero', 'cone', 0.3); return; }
  if (o.kind === 'oil') { o.used = true; G.spinDur = G.upg.has('grip') ? 0.45 : 0.75; G.spinT = G.spinDur; G.v *= 0.7; G.drift.on = false; Sfx.slip(); setFace(hero, 'dizzy', 1.2); sayLine('hero', 'oil', 0.45); return; }
  if (o.kind === 'ramp') { o.used = true; if (G.y < 0.3) { G.vy = 10 + G.v * 0.09; G.y = 0.01; G.bigAir = true; G.airT = 0; Sfx.jump(); setFace(hero, 'wow', 1.2); setFace(rolf, 'wow', 1.2); sayLine('hero', 'ramp', 0.4); } return; }
  if (o.kind === 'pad') { o.used = true; G.boostT = Math.max(G.boostT, 1.3); G.boostAmt = Math.max(G.boostAmt, 26); G.fovKick = 0.8; Sfx.boost(); setFace(hero, 'grin', 1); burst(kp.clone().setY(0.5), ['#22e8ff', '#ffffff'], 18, 12, 1, 0.5); return; }
  if (o.kind === 'gremlin') { knock(o, 16); setFace(o.c, 'poof', 5); G.v *= 0.72; G.shake = Math.max(G.shake, 0.4); Sfx.poof(); burst(o.grp.position.clone().setY(1.5), ['#9d4dff', '#ff3df2', '#ffffff'], 24, 12, 1.2, 0.6); say('gremlin', pick(LINES.gremlin), { anchor: o.anchor, key: 'grem', dur: 1.8 }); setTimeout(() => sayLine('rolf', 'gremlin', 0.6), 700); return; }
  if (o.kind === 'check') {
    o.used = true; Sfx.check(); toast('✓ CHECKPOINT', 'big', 1.1); G.cpS = o.s;
    // forgiving checkpoint: Mr. M's lead gets trimmed to 3 seconds so a rough patch never ends the race
    if (G.mode === 'race' && G.gS - G.kS > G.gV * 3) { G.gS = G.kS + G.gV * 3; toast('🐢 Checkpoint catch-up: Mr. M\'s lead trimmed!', 'praise', 2); }
    sayLine('rolf', 'check', 0.5);
  }
}
function updateObjs(pdt) {
  for (let i = G.objs.length - 1; i >= 0; i--) {
    const o = G.objs[i]; const ds = o.s - G.kS;
    if (ds < -35 || (o.hit && o.kind === 'gem')) { if (ds < -35 || o.hit) { objGroup.remove(o.grp); G.objs.splice(i, 1); } continue; }
    if (ds > 320) continue;
    if (o.hit) { o.kv.y -= 30 * pdt; o.grp.position.addScaledVector(o.kv, pdt); o.grp.rotation.x += pdt * 9; o.grp.rotation.z += pdt * 5; if (o.grp.position.y < -6 || o.grp.position.y > 60) o.grp.visible = false; continue; }
    if (o.kind === 'gem') { o.mesh.rotation.y += pdt * 3 + 0.02; o.mesh.position.y = Math.sin(G.time * 3 + o.s) * 0.2; }
    else if (o.kind === 'gremlin') { if (!(G.decoyT > 0)) o.lat = o.base + Math.sin(G.time * 1.4 + o.ph) * o.amp; placeObj(o); o.c.body.position.y = Math.abs(Math.sin(G.time * 5 + o.ph)) * 0.9; o.c.arms[0].rotation.z = Math.sin(G.time * 10) * 0.5; o.c.arms[1].rotation.z = -Math.sin(G.time * 10) * 0.5; if (!o.said && ds < 70 && ds > 30) { o.said = true; if (Math.random() < 0.35) say('gremlin', pick(['Hee hee! No commas allowed!', 'I eat periods for breakfast!', 'Splice time!']), { anchor: o.anchor, key: 'grem', dur: 1.8 }); } }
    else if (o.kind === 'pad') o.padM.material.opacity = 0.65 + Math.sin(G.time * 10) * 0.3;
    else if (o.kind === 'oil') o.sheen.rotation.z += pdt;
    if (o.used || G.mode === 'title') continue;
    if (G.decoyT > 0 && (o.kind === 'cone' || o.kind === 'oil' || o.kind === 'gremlin')) continue; // decoy: hazards harmless
    const len = o.len || 2.2;
    if (ds > len || ds < -len) continue;
    if (Math.abs(o.lat - player.lat) > o.w + 1.15) continue;
    if (o.kind === 'gem') { if (Math.abs((o.y || 0) - (G.y + 0.9)) > 1.9) continue; }
    else if (o.kind === 'gremlin') { if (G.y > 1.8) continue; }
    else if (o.kind !== 'check' && G.y > 0.7) continue;
    hitObj(o);
  }
}

// =====================================================================
// UI HELPERS
// =====================================================================
function toast(html, cls = '', dur = 2.4) {
  const d = document.createElement('div'); d.className = 'toast ' + cls; d.innerHTML = html; d.style.setProperty('--d', dur + 's');
  const box = cls.includes('big') ? $('bigtoasts') : $('toasts');
  box.appendChild(d); while (box.children.length > (box.id === 'bigtoasts' ? 1 : 2)) box.firstChild.remove(); setTimeout(() => d.remove(), (dur + 0.5) * 1000);
}
function mrm(kind, force) {
  if (G.mode !== 'race') return;
  if (!force && G.time - G.lastMrm < 7) return; G.lastMrm = G.time;
  const expr = { wrong: 'laugh', ahead: 'laugh', passed: 'shocked', streak: 'shocked', close: 'shocked' }[kind] || 'smug';
  setFace(rival, expr, 3); say('mrm', pick(MRM[kind]), { expr, dur: 3.6 });
}
function flash(good) { const f = $('flash'); f.className = good ? 'good' : ''; void f.offsetWidth; f.className = 'go' + (good ? ' good' : ''); }
function setGems(n) { G.gems = Math.max(0, n); $('gemN').textContent = G.gems; const g = $('gems'); g.classList.remove('pop'); void g.offsetWidth; g.classList.add('pop'); }
function renderMastery() {
  $('mastery').innerHTML = RULE_ORDER.map((r) => {
    const R = RULES[r], m = G.mastery[r], intro = G.introduced.has(r), w = Math.min(100, (m.c / NEED[r]) * 100);
    const tip = intro ? `${R.name}: ${m.c}/${NEED[r]} right${m.h ? '' : ' · needs 1 stretch win'}` : 'Locked rule: it unlocks on the track';
    return `<div class="mchip ${intro ? '' : 'locked'} ${isMastered(r) ? 'done' : ''}" style="--c:${R.color}" data-rule="${r}" title="${esc(tip)}">${intro ? R.icon : '🔒'}<div class="mbar"><i style="width:${w}%"></i></div></div>`;
  }).join('');
  $('bookN').textContent = G.introduced.size;
  $('mastery').querySelectorAll('.mchip').forEach((c) => c.addEventListener('click', () => { Sfx.click(); openBook(); }));
}
function renderUpg() {
  const icons = [...G.upg].map((u) => UPGRADES.find((x) => x.id === u)).map((u) => `<span title="${esc(u.name)}">${u.icon}</span>`);
  if (G.cos.aura) icons.push(`<span title="${esc(SECRET_LOOT.name)}">${SECRET_LOOT.icon}</span>`);
  $('upg').innerHTML = icons.join('');
}

// ---------- modal queue ----------
const mq = []; let mcur = null;
function modal(html, opts = {}) { return new Promise((res) => { mq.push({ html, opts, res }); if (!mcur) nextModal(); }); }
function nextModal() {
  mcur = mq.shift() || null;
  if (!mcur) { $('modal').classList.add('hidden'); G.modalOpen = false; if (G.gate && G.gate.typed && !G.locked) setTimeout(() => $('tin').focus(), 60); return; }
  G.modalOpen = true; mcur.t0 = performance.now();
  const card = $('mcard'); card.style.setProperty('--mc', mcur.opts.color || '#ff3df2'); card.innerHTML = mcur.html; card.scrollTop = 0;
  $('modal').classList.remove('hidden'); card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
  card.querySelectorAll('[data-act]').forEach((b) => { b.addEventListener('click', () => { Sfx.click(); closeModal(b.dataset.act); }); b.addEventListener('mouseenter', () => Sfx.hover()); });
  if (mcur.opts.onOpen) mcur.opts.onOpen(card);
}
function closeModal(val) {
  if (!mcur) return; const c = mcur; mcur = null; if (c.opts.onClose) c.opts.onClose(); c.res(val); nextModal();
}
function clearModals() { const all = mq.splice(0); all.forEach((m) => m.res('__skip')); if (mcur) { const c = mcur; mcur = null; if (c.opts.onClose) c.opts.onClose(); c.res('__skip'); } $('modal').classList.add('hidden'); G.modalOpen = false; }

// ---------- worked example animator ----------
function tokHtml(t) {
  const [txt, cls, isNew] = t; const punct = /^[,;.]$/.test(txt);
  return `<span class="tok tk-${cls} ${isNew ? 'new' : ''} ${punct ? 'punct' : ''}">${esc(txt)}</span>`;
}
function runExample(el, rule) {
  const R = RULES[rule]; let i = 0, timer = null;
  const sent = el.querySelector('.wsent'), cap = el.querySelector('.wcap'), dots = el.querySelector('.wdots');
  dots.innerHTML = R.frames.map(() => '<i></i>').join('');
  const show = () => {
    const f = R.frames[i];
    sent.innerHTML = f.t.map(tokHtml).join(' ') + (f.tag ? `<span class="wtag ${f.tag[1]}">${f.tag[0]}</span>` : '');
    cap.textContent = f.cap; dots.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k <= i));
    if (f.t.some((x) => x[2])) Sfx.hover();
    i++; if (i < R.frames.length) timer = setTimeout(show, 2300);
  };
  show();
  return () => clearTimeout(timer);
}
function ruleBoxHtml(rule) {
  const R = RULES[rule];
  return `<div class="rulebox" style="--rc:${R.color}"><div class="rname">${R.icon} RULE: ${esc(R.name)}</div>${R.box}<div class="rkey">${esc(R.key)}</div></div>`;
}
function exampleHtml() { return `<div class="wex"><div class="wlabel">WORKED EXAMPLE</div><div class="wsent"></div><div class="wcap"></div><div class="wdots"></div></div>`; }

async function ruleIntro(rule) {
  G.introduced.add(rule); renderMastery();
  if (G.skip) { toast(`${RULES[rule].icon} Rule card collected: <b>${esc(RULES[rule].name)}</b>`, 'praise'); return; }
  let stop = null;
  Sfx.loot('epic');
  await modal(`<div class="newrule">NEW RULE CARD</div><h2>${RULES[rule].icon} ${esc(RULES[rule].name)}</h2>${ruleBoxHtml(rule)}${exampleHtml()}
    <div class="acts"><button class="btn ghost" data-replay>↻ Replay example</button><button class="btn" data-act="go">Got it, let's race! ⏎</button></div>`,
  { color: RULES[rule].color, enterDelay: 1500, onOpen: (card) => { const ex = card.querySelector('.wex'); stop = runExample(ex, rule); card.querySelector('[data-replay]').addEventListener('click', () => { Sfx.click(); stop(); stop = runExample(ex, rule); }); }, onClose: () => stop && stop() });
}

function openBook() {
  if (G.mode === 'title' || mcur) return;
  const cards = RULE_ORDER.filter((r) => G.introduced.has(r)).map((r) => {
    const m = G.mastery[r]; const st = isMastered(r) ? '★★★' : m.c >= NEED[r] / 2 ? '★★☆' : m.c >= 1 ? '★☆☆' : '☆☆☆';
    const need = isMastered(r) ? 'MASTERED' : `${Math.max(0, NEED[r] - m.c)} more right${m.h ? '' : ' + 1 stretch win'} to master`;
    return `<div class="rulebox" style="--rc:${RULES[r].color}"><span class="stars-mini">${st} ${m.c}/${m.n} · ${need}</span><div class="rname">${RULES[r].icon} ${esc(RULES[r].name)}</div>${RULES[r].box}<div class="rkey">${esc(RULES[r].key)}</div></div>`;
  }).join('') || '<div class="sub">No rule cards yet. They drop when a new rule shows up on the track.</div>';
  const note = G.raceIdx >= 1 && !G.secret ? `<div class="note">📝 Torn page from Mr. Mudabbir's notebook: "Note to self: never steer into the LEFT wall when it hums and glows purple. Nobody needs to know about that tunnel."</div>` : '';
  modal(`<h2>📖 RULE BOOK</h2><div class="sub">Cards collected: ${G.introduced.size}/${RULE_ORDER.length} · Mastered: ${RULE_ORDER.filter(isMastered).length}</div><div class="book">${cards}</div>${note}<div class="acts"><button class="btn" data-act="x">Back to the race ⏎</button></div>`, { color: '#22e8ff' });
}

// =====================================================================
// GATES
// =====================================================================
const LANE_COL = ['#22e8ff', '#ff3df2', '#ffd23d'];
function panelTex(label, color, key) {
  return canvasTex(512, 400, (g, w, h) => {
    g.fillStyle = color; g.globalAlpha = 0.28; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, 40); g.fill(); g.globalAlpha = 1;
    g.lineWidth = 16; g.strokeStyle = color; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, 40); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 120; g.font = `900 ${fs}px Futura, "Avenir Next", sans-serif`; while (g.measureText(label).width > w - 70 && fs > 40) { fs -= 6; g.font = `900 ${fs}px Futura, "Avenir Next", sans-serif`; }
    g.shadowColor = color; g.shadowBlur = 24; g.fillText(label, w / 2, h / 2 - 20);
    if (key) { g.shadowBlur = 0; g.fillStyle = color; g.beginPath(); g.roundRect(w / 2 - 40, h - 104, 80, 64, 14); g.fill(); g.fillStyle = '#120327'; g.font = '900 46px Futura, sans-serif'; g.fillText(key, w / 2, h - 70); }
  });
}
function laneMap(n) { return n === 2 ? [0, 2] : [0, 1, 2]; }

// Gates come in question zones (5 gates in a race, 4 at the boss). Before each zone: a 20-30 s driving burst.
const zoneSize = () => (G.mode === 'boss' ? 4 : 5);
function segLen() { return G.mode === 'boss' ? 1050 : G.raceIdx === 0 && G.gateIdx === 0 ? 1200 : 1150; }
function createGate(item) {
  const zoneStart = G.gateIdx % zoneSize() === 0;
  const s = G.lastGateS + (zoneStart ? segLen() : SPACING);
  if (zoneStart) { spawnSegment(G.lastGateS + 40, s - 90); addObj('check', s - 70, 0); }
  G.lastGateS = s;
  const f = frameAt(s), th = track.theme;
  const grp = new THREE.Group(); grp.position.copy(f.p); grp.lookAt(f.p.clone().add(f.t)); track.group.add(grp);
  const typed = item.skill === 'combine';
  const golden = G.mode === 'race' && !typed && (G.gateIdx === 4 || G.gateIdx === 10);
  const frameCol = golden ? 0xffd23d : typed ? 0x9d4dff : new THREE.Color(th.edge2).getHex();
  const fm = new THREE.MeshBasicMaterial({ color: frameCol });
  [-1, 1].forEach((sd) => { const pl = new THREE.Mesh(new THREE.BoxGeometry(1.1, 11, 1.1), fm); pl.position.set(sd * (W / 2 + 1.2), 5.5, 0); grp.add(pl); });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(W + 4.5, 1.2, 1.2), fm); beam.position.y = 11; grp.add(beam);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshBasicMaterial({ map: panelTex(golden ? '★ GOLDEN GATE ★' : typed ? 'COMBO GATE' : `GATE ${G.gateIdx + 1}`, golden ? '#ffd23d' : typed ? '#9d4dff' : th.edge2, ''), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  sign.position.set(0, 13.4, 0); sign.rotation.y = Math.PI; grp.add(sign);
  const order = typed ? [] : item.fixed ? item.c.map((_, i) => i) : shuffle(item.c.map((_, i) => i));
  const n = typed ? 0 : item.c.length, lanes = laneMap(n), panels = [];
  const short = !typed && item.c.every((c) => c.length <= 13);
  if (typed) {
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.4), new THREE.MeshBasicMaterial({ map: panelTex('TYPE IT!', '#9d4dff', ''), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    pm.position.set(0, 9, 0); pm.rotation.y = Math.PI; grp.add(pm); panels.push(pm);
  } else {
    order.forEach((ci, k) => {
      const ln = lanes[k], lab = short ? item.c[ci] : 'ABC'[k];
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5), new THREE.MeshBasicMaterial({ map: panelTex(lab, LANE_COL[ln], String(k + 1)), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
      pm.position.set(-laneX(ln), 3.2, 0); pm.rotation.y = Math.PI; grp.add(pm); panels[ln] = pm;
    });
    if (n === 2) {
      const bm = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5), new THREE.MeshBasicMaterial({ map: panelTex('✕', '#ff4d6d', ''), transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
      bm.position.set(0, 3.2, 0); bm.rotation.y = Math.PI; grp.add(bm); panels[1] = bm;
    }
  }
  if (n === 2) { const wall = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.6, 1.2), new THREE.MeshLambertMaterial({ color: 0xff4d6d, emissive: 0x661020 })); wall.position.set(0, 0.8, 0); grp.add(wall); }
  G.gate = { s, item, order, lanes, panels, grp, golden, typed, short, n, done: false, fade: 0, shown: false, shownT: 0 };
  G.locked = false; G.choice = -1; G.bet = 0; G.typed = null; G.auto = null;
  $('qpanel').classList.add('hidden'); $('lanes').innerHTML = '';
}

function showQuestion() {
  const gt = G.gate, it = gt.item, R = RULES[it.rule];
  const qp = $('qpanel'); qp.classList.remove('hidden', 'gold', 'boss'); if (gt.golden) qp.classList.add('gold'); if (gt.typed || G.mode === 'boss') qp.classList.add('boss');
  qp.style.animation = 'none'; void qp.offsetWidth; qp.style.animation = '';
  const total = G.seq.length;
  $('qtag').innerHTML = `${gt.golden ? '★ GOLDEN GATE · ' : ''}${G.mode === 'boss' ? 'COMBO ' : ''}GATE ${G.gateIdx + 1} / ${total} · ${R.icon} ${esc(R.name)}`;
  $('gatecount').textContent = `GATE ${G.gateIdx + 1} / ${total}`;
  $('crawl').classList.add('hidden');
  if (gt.typed) {
    $('qprompt').textContent = `${it.how}. Type the new sentence, then press Enter.`;
    $('qsent').innerHTML = '';
    $('typebox').classList.remove('hidden');
    $('tparts').innerHTML = `<span class="tp">${esc(it.s1)}</span><span>+</span><span class="tp b">${esc(it.s2)}</span><span>→ glue:</span><span class="tglue">${esc(it.glue)}</span>`;
    const tin = $('tin'); tin.value = ''; tin.disabled = false; $('tgo').disabled = false; setTimeout(() => { if (!G.modalOpen) tin.focus(); }, 60);
    $('lanes').innerHTML = ''; $('ctrlhint').classList.add('hidden'); $('betbar').classList.add('hidden');
    return;
  }
  $('typebox').classList.add('hidden');
  $('qprompt').textContent = it.p;
  $('qsent').innerHTML = it.s ? esc(it.s).replace('___', '<span class="blank">&nbsp;</span>') : '';
  // bet bar
  const bb = $('betbar');
  if (gt.golden) {
    bb.classList.remove('hidden');
    bb.innerHTML = `★ BET GEMS? <button class="bet on" data-b="0">No bet</button><button class="bet" data-b="25">25 💎</button><button class="bet" data-b="50">50 💎</button><span style="color:#e5dcff;font-weight:600">Right = double it. Wrong = lose it.</span>`;
    bb.querySelectorAll('.bet').forEach((b) => {
      const amt = +b.dataset.b; if (amt > G.gems) b.disabled = true;
      b.addEventListener('click', () => { if (G.locked) return; G.bet = amt; Sfx.click(); bb.querySelectorAll('.bet').forEach((x) => x.classList.toggle('on', x === b)); });
    });
  } else bb.classList.add('hidden');
  // lane cards
  const cards = [null, null, null];
  gt.order.forEach((ci, k) => { cards[gt.lanes[k]] = { ci, k }; });
  $('lanes').classList.toggle('two', gt.n === 2);
  $('lanes').innerHTML = cards.map((c, ln) => {
    if (!c) return '';
    return `<div class="lane ${gt.short ? 'short' : ''}" style="--lc:${LANE_COL[ln]}" data-lane="${ln}"><span class="k">${c.k + 1}</span>${gt.short ? '' : `<b style="color:${LANE_COL[ln]};margin-right:8px">${'ABC'[c.k]}</b>`}${esc(it.c[c.ci])}</div>`;
  }).join('');
  $('lanes').querySelectorAll('.lane[data-lane]').forEach((el) => {
    el.addEventListener('click', () => lockLane(+el.dataset.lane));
    el.addEventListener('mouseenter', () => Sfx.hover());
  });
  $('ctrlhint').classList.toggle('hidden', G.hintShown > 6);
  updateLaneCards();
}
function updateLaneCards() {
  $('lanes').querySelectorAll('.lane[data-lane]').forEach((el) => {
    const ln = +el.dataset.lane; el.classList.toggle('sel', ln === G.lane); el.classList.toggle('locked', G.locked && ln === G.lane); el.classList.toggle('dim', G.locked && ln !== G.lane);
  });
}
// Commit = "drive through". The answer is the lane the kart is physically in when it crosses the gate.
// ln given (1/2/3 keys or a clicked card) = autopilot steers into that lane.
function lockLane(ln) {
  const gt = G.gate; if (!gt || gt.done || gt.typed || G.locked || G.modalOpen || G.counting || !gt.shown) return;
  if (!(G.mode === 'race' || G.mode === 'boss')) return;
  if (ln == null) { if (G.time - gt.shownT < 0.5 || gt.s - G.kS > 40) return; }
  else { const k = gt.lanes.indexOf(ln); if (k < 0) { toast('That lane is a wall! Pick a glowing lane.', 'bad', 1.4); Sfx.wrong(); return; } G.auto = laneX(ln); }
  G.locked = true; G.hintShown++;
  Sfx.click(); $('crawl').classList.add('hidden');
  $('betbar').querySelectorAll('.bet').forEach((b) => (b.disabled = true));
  updateLaneCards();
}
function submitTyped() {
  const gt = G.gate; if (!gt || !gt.typed || G.locked || G.modalOpen) return;
  const val = $('tin').value.trim();
  if (val.length < 6) { $('tin').classList.remove('shake'); void $('tin').offsetWidth; $('tin').classList.add('shake'); Sfx.wrong(); return; }
  G.typed = { val, ...checkTyped(val, gt.item) }; G.locked = true; G.auto = 0;
  $('tin').disabled = true; $('tgo').disabled = true; $('tin').blur(); $('crawl').classList.add('hidden'); Sfx.click();
}

// typed-answer checker
// Contractions count as the same words (wasn't = was not). Capitals are graded: first word, names, and
// lowercase after a semicolon. "!" is accepted in place of the period.
const CONTR = [[/\bcan['’]t\b/gi, 'cannot'], [/\bcan not\b/gi, 'cannot'], [/\bwon['’]t\b/gi, 'will not'], [/n['’]t\b/gi, ' not'], [/['’]ll\b/gi, ' will'], [/['’]re\b/gi, ' are'], [/['’]ve\b/gi, ' have'], [/\bI['’]m\b/g, 'I am']];
function normTyped(s, keepCase) {
  s = s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  CONTR.forEach(([re, r]) => { s = s.replace(re, r); });
  s = s.replace(/\s+/g, ' ').replace(/\s+([,.;!?])/g, '$1').replace(/([,;])(?=\S)/g, '$1 ').trim();
  return keepCase ? s : s.toLowerCase();
}
const cnt = (x, ch) => x.split(ch).length - 1;
function capDiag(raw, exp) {
  const rw = raw.split(' '), ew = exp.split(' ');
  for (let i = 0; i < ew.length; i++) {
    if (rw[i] === ew[i]) continue;
    const w = (rw[i] || '').replace(/[,;.!?]/g, ''), e = ew[i].replace(/[,;.!?]/g, '');
    if (i === 0) return `Right words and commas! Capital check: a sentence starts with a capital letter. Write "${e}", not "${w}".`;
    if (e[0] !== e[0].toLowerCase()) return `Right words and commas! Capital check: "${e}" is a name, so it always gets a capital letter.`;
    if (/;$/.test(ew[i - 1])) return `Right words and marks! Capital check: after a semicolon (;) the sentence keeps going, so "${e}" stays lowercase.`;
    return `Right words and commas! Capital check: "${w}" is in the MIDDLE of the new sentence now, so it stays lowercase: "${e}".`;
  }
  return 'Right words! Check your capital letters.';
}
function punctDiag(a, e0, it) {
  if (a.slice(0, -1) === e0.slice(0, -1)) return a.endsWith('?') ? 'Right words and commas! But this sentence TELLS something, so it ends with a period, not a question mark.' : 'Right words! Just fix the end mark: finish with a period.';
  const how = /\bhowever\b/.test(e0);
  if (cnt(e0, ';') > cnt(a, ';')) return how ? 'Right words! "however" is not a FANBOYS, so it needs a semicolon BEFORE it: "; however,". A comma there makes a comma splice.' : 'Right words! But this gate asks for a semicolon (;) between the two sentences. A comma alone would be a comma splice.';
  if (cnt(a, ';') > cnt(e0, ';')) return 'Right words, but a semicolon snuck in where it does not belong. A semicolon only goes between two complete sentences.';
  const ce = cnt(e0, ','), ca = cnt(a, ',');
  if (ca < ce) {
    if (how) return 'Almost! Put a comma right AFTER "however": "; however, ..."';
    if (it.rule === 'R1') return 'Right words, but the comma is missing. It goes right BEFORE the FANBOYS word.';
    if (it.rule === 'R2') return 'Right words! This one needs TWO commas: one where the dependent clause ends, and one before "and".';
    return 'Right words! But the dependent clause comes FIRST, so it needs a comma where it ends.';
  }
  if (ca > ce) {
    if (ce === 0) return 'Right words! But the dependent clause comes SECOND, so NO comma.';
    return `Right words, but there is an extra comma. Follow the gate: ${it.how}.`;
  }
  if (it.rule === 'R1') return 'Right words, but the comma is in the wrong spot. It goes right BEFORE the FANBOYS word.';
  if (how) return 'Right words, but the marks are in the wrong spots: semicolon BEFORE "however", comma AFTER it.';
  return 'Right words, but the comma is in the wrong spot. Put it where the dependent clause ENDS.';
}
function checkTyped(input, item) {
  let raw = normTyped(input, true); let nudge = '';
  if (/!$/.test(raw)) raw = raw.slice(0, -1) + '.';
  if (!/[.!?]$/.test(raw)) { raw += '.'; nudge = "Nice! (Don't forget the period at the end.)"; }
  const a = raw.toLowerCase();
  const expC = item.ans.map((x) => normTyped(x, true)), exp = expC.map((x) => x.toLowerCase());
  const hit = exp.indexOf(a);
  if (hit >= 0) return raw === expC[hit] ? { ok: true, nudge } : { ok: false, diag: capDiag(raw, expC[hit]) };
  const e0 = exp[0], strip = (x) => x.replace(/[,;.!?]/g, ' ').replace(/\s+/g, ' ').trim();
  if (strip(a) === strip(e0)) return { ok: false, diag: punctDiag(a, e0, item) };
  const gw = (item.glue.match(/[a-z]+/i) || [''])[0].toLowerCase();
  if (gw && !a.split(/[^a-z']+/).includes(gw)) return { ok: false, diag: `This gate needs the glue word "${gw}". ${item.how}.` };
  if (strip(a).split(' ').length < strip(e0).split(' ').length - 1) return { ok: false, diag: 'Some words went missing. Keep every word from both sentences, just glue them together.' };
  if (gw === 'nor') return { ok: false, diag: 'Close! With "nor", flip the second sentence: "she did not slow down" becomes "nor did she slow down".' };
  return { ok: false, diag: `Close, but some words changed. Use the exact words from both sentences (contractions like "wasn't" are fine) and follow the gate: ${item.how}.` };
}

// =====================================================================
// RESOLVE A GATE
// =====================================================================
function resolveGate() {
  const gt = G.gate; gt.done = true; const it = gt.item; G.oldGates.push(gt.grp); gt.grp.userData.s = gt.s; G.auto = null;
  const ok = gt.typed ? G.typed.ok : G.choice === it.a;
  G.answered++; G.raceAnswered++; const m = G.mastery[it.rule]; m.n++;
  const rr = (G.raceRule[it.rule] = G.raceRule[it.rule] || { c: 0, n: 0 }); rr.n++; if (ok) rr.c++;
  if (ok && it.d >= 4) m.h++;
  // Mr. M fires his own nitro every few gates, so the race stays a race
  if (G.mode === 'race' && G.gateIdx > 0 && G.gateIdx % 6 === 3) { G.gBoostT = 2.2; mrm('nitro', true); }
  $('qpanel').classList.add('hidden'); $('lanes').innerHTML = ''; $('betbar').classList.add('hidden'); $('ctrlhint').classList.add('hidden'); $('crawl').classList.add('hidden');
  const kp = player.group.position.clone().add(new THREE.Vector3(0, 2, 0));
  if (ok) {
    window.PQ && window.PQ.correct();
    m.c++; G.correct++; G.raceCorrect++; G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak);
    const boostMul = G.upg.has('nitro') ? 1.35 : 1;
    G.boostT = 2.1; G.boostAmt = 30 * boostMul; G.hitstop = 0.09; G.fovKick = 1;
    if (G.upg.has('aura') && G.streak > 0 && G.streak % 3 === 0) { G.boostAmt *= 1.7; G.boostT = 2.8; toast('🌌 DARK ENERGY MEGA-BOOST!', 'big', 1.6); }
    Sfx.correct(); Sfx.boost(); flash(true);
    let gems = Math.round(10 * (G.upg.has('magnet') ? 1.5 : 1)) + (G.streak >= 3 ? 5 : 0);
    if (G.bet) { gems += G.bet; toast(`★ BET WON! +${G.bet * 2} 💎`, 'praise', 2); }
    setGems(G.gems + gems);
    const panel = gt.panels[gt.typed ? 0 : G.lane];
    if (panel) { const wp = new THREE.Vector3(); panel.getWorldPosition(wp); burst(wp, [LANE_COL[G.lane], '#ffffff', '#ffd23d'], 46, 22, 1.6, 0.9); panel.scale.setScalar(1.3); }
    player.body.scale.set(0.9, 0.8, 1.35);
    const short = gt.typed ? (G.typed.nudge || 'Perfect combo!') : it.why;
    const praise = Math.random() < 0.38 && PRAISE[it.rule] ? `<div class="tpraise">💬 ${esc(pick(PRAISE[it.rule]))}</div>` : '';
    toast(`✔ ${esc(short)}${praise}`, praise ? 'praise' : '', 2.8);
    if (G.streak === 3 || G.streak === 6) mrm('streak', true);
    setFace(hero, 'grin', 1.8); setFace(rolf, 'smug', 1.8); G.lookBack = 1.2; if (Math.random() < 0.3) sayLine('hero', 'correct'); else sayLine('rolf', 'correct', 0.12);
    rollLoot();
    if (G.mode === 'boss') bossHit(gt.typed ? 20 : 10);
    renderMastery();
    afterGate(false);
  } else {
    G.streak = 0;
    if (G.bet) { setGems(G.gems - G.bet); toast(`Bet lost: -${G.bet} 💎`, 'bad', 2); }
    const shielded = G.mode === 'race' && G.upg.has('shield') && !G.shieldUsed;
    if (shielded) { G.shieldUsed = true; toast('🫧 Bubble Shield popped! No spin-out.', 'praise', 2); burst(kp, ['#9fe9ff', '#ffffff'], 40, 16, 1.4, 0.8); }
    else { G.spinDur = G.upg.has('grip') ? 0.75 : 1.35; G.spinT = G.spinDur; Sfx.spin(); G.shake = 1; }
    Sfx.wrong(); flash(false); setFace(hero, 'dizzy', 2.4); setFace(rolf, 'wow', 2); sayLine('hero', 'wrong', 0.4);
    const panel = gt.panels[gt.typed ? 0 : G.lane]; if (panel) panel.material.color.set('#ff4d6d');
    burst(kp, ['#8a7fa8', '#ff4d6d', '#ffffff'], 26, 10, 1.5, 0.9);
    if (G.mode === 'boss') dragonPuff();
    mrm('wrong');
    renderMastery();
    // spaced retry: a fresh item of the same skill two gates from now
    if (G.extra < 4 && G.mode === 'race') { G.seq.splice(Math.min(G.gateIdx + 2, G.seq.length), 0, Object.keys(SKILL_OF).find((k) => SKILL_OF[k] === it.skill)); G.extra++; }
    G.pendingFix = { t: shielded ? 0.15 : 1.0, gate: gt };
  }
}
function afterGate() {
  G.gateIdx++;
  if (G.mode === 'boss' && G.boss.hp <= 0) return; // boss defeated -> handled by bossHit
  if (G.gateIdx >= G.seq.length) { if (G.mode === 'race') spawnFinish(); else bossOutOfGates(); return; }
  spawnNextGate(G.tok);
}
async function spawnNextGate(tok) {
  const item = takeItem(SKILL_OF[G.seq[G.gateIdx]]);
  if (!G.introduced.has(item.rule)) { await ruleIntro(item.rule); if (tok !== G.tok) return; }
  createGate(item);
}

async function showFix(gt) {
  const it = gt.item, R = RULES[it.rule];
  let body;
  if (gt.typed) {
    const model = it.ans[0];
    const glueRe = /(,|;|\b(?:so|but|or|yet|and|for|nor|because|while|although|when|if|after|since|unless|before)\b)/gi;
    const fixed = esc(model).replace(glueRe, (m) => `<span class="tok tk-G new ${/^[,;]$/.test(m) ? 'punct' : ''}">${m}</span>`);
    body = `<div class="fixrow bad"><span class="lbl">YOUR TRY</span>${esc(G.typed.val)}<div style="margin-top:6px">⚠️ ${esc(G.typed.diag)}</div></div>
      <div class="fixrow good"><span class="lbl">WORKED FIX</span><span class="tok tk-A">${esc(it.s1)}</span> + <span class="tok tk-B">${esc(it.s2)}</span> → glue <b style="color:#ffd23d">${esc(it.glue)}</b><div class="fixsent">${fixed}</div></div>`;
  } else {
    const ans = it.c[it.a], mine = it.c[G.choice];
    const mis = (it.mis && it.mis[G.choice]) || 'That choice breaks the rule above.';
    const filled = it.s && it.s.includes('___') ? `<div class="fixsent">${esc(it.s).replace('___', `<span class="tok tk-G new">${esc(ans)}</span>`)}</div>` : `<div class="fixsent">${esc(ans)}</div>`;
    body = `<div class="fixrow bad"><span class="lbl">YOU PICKED</span><b>${esc(mine)}</b><div style="margin-top:4px">🧠 Likely mix-up: ${esc(mis)}</div></div>
      <div class="fixrow good"><span class="lbl">WORKED FIX</span>${filled}<div style="margin-top:4px">${esc(it.why)}</div></div>`;
  }
  await modal(`<h2>SPIN-OUT! 🌀</h2><div class="sub">No problem. Here is the fix for this exact sentence, and the rule behind it.</div>${body}${ruleBoxHtml(it.rule)}
    <div class="sub" style="margin-top:8px">${G.mode === 'race' ? 'A fresh one on this rule is coming up soon. Grab it!' : 'Next combo gate is coming. Freeze that dragon!'}</div>
    <div class="acts"><button class="btn" data-act="ok">Got it! Back to racing ⏎</button></div>`, { color: R.color, enterDelay: 1800 });
}

// ---------- loot ----------
function rollLoot(force) {
  const chance = G.upg.has('lucky') ? 0.36 : 0.2;
  if (!force && Math.random() > chance) return;
  const r = Math.random(), lb = G.upg.has('lucky') ? 0.05 : 0;
  let rar = force || (r < 0.03 + lb ? 'legendary' : r < 0.15 + lb ? 'epic' : r < 0.42 ? 'rare' : 'common');
  giveLoot(pick(LOOT[rar]), rar);
}
function giveLoot(item, rar) {
  if (G.loot.find((l) => l.id === item.id)) {
    const g = { common: 15, rare: 30, epic: 60, legendary: 120 }[rar]; setGems(G.gems + g);
    toast(`📦 ${rar.toUpperCase()} duplicate: ${item.icon} → +${g} 💎`, 'loot ' + rar, 2.4); Sfx.loot(rar); return;
  }
  G.loot.push({ ...item, rar });
  if (item.trail) G.cos.trail = item.trail; if (item.horn) G.cos.horn = item.horn; if (item.ears) G.cos.ears = true; if (item.galaxy) G.cos.galaxy = true; if (item.aura) G.cos.aura = true;
  player.ears.visible = G.cos.ears;
  toast(`📦 ${rar.toUpperCase()} LOOT! ${item.icon} ${esc(item.name)}`, 'loot ' + rar, 3); Sfx.loot(rar);
  if (rar === 'legendary' || rar === 'epic') burst(player.group.position.clone().add(new THREE.Vector3(0, 3, 0)), [RARITY_COL[rar], '#fff'], 50, 14, 1.4, 1.1);
  renderUpg();
}

// =====================================================================
// SECRET: shortcut tunnel on the left wall
// =====================================================================
function spawnCrack() {
  const s = G.lastGateS + 85, f = frameAt(s);
  const grp = new THREE.Group(); grp.position.copy(f.p).addScaledVector(f.side, -(W / 2 + 0.3)); grp.lookAt(grp.position.clone().add(f.side)); track.group.add(grp);
  const tex = canvasTex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 10, 128, 128, 128); r.addColorStop(0, '#000'); r.addColorStop(0.45, '#2a0060'); r.addColorStop(0.7, 'rgba(157,77,255,.9)'); r.addColorStop(1, 'rgba(157,77,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); g.font = '60px serif'; g.textAlign = 'center'; g.fillText('🐾', 128, 150); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 7), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.position.y = 3.5; grp.add(m);
  G.crack = { s, grp, m, used: false };
}
function tryTunnel() {
  const c = G.crack; if (!c || c.used || G.mode !== 'race') return false;
  const d = c.s - G.kS; if (d > 95 || d < -6 || player.lat > -(W / 2 - 2.6)) return false;
  c.used = true; c.grp.visible = false;
  const w = $('warp'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); Sfx.warp();
  G.hitstop = 0.5; G.gS -= 95; G.boostT = 3; G.boostAmt = 40; G.fovKick = 1.5;
  setTimeout(() => {
    toast('🕳️ SECRET SHORTCUT! Mr. M lost 3 seconds!', 'big', 2.4);
    if (!G.secret) { G.secret = true; giveLoot(SECRET_LOOT, 'legendary'); toast('Rolf found this tunnel first... 🐱', 'praise', 3); }
  }, 900);
  return true;
}

// =====================================================================
// RACE FLOW
// =====================================================================
function placeKarts() {
  const f = frameAt(G.kS); player.lat = 0;
  player.group.position.copy(f.p).addScaledVector(f.side, player.lat); player.group.lookAt(player.group.position.clone().add(f.t));
  camera.position.copy(player.group.position).addScaledVector(f.t, -13).add(new THREE.Vector3(0, 5.4, 0));
  camera.lookAt(player.group.position.clone().addScaledVector(f.t, 14));
}
function resetRaceVars() {
  clearObjs(); G.latV = 0; G.auto = null; G.y = 0; G.vy = 0; G.drift = { on: false, dir: 0, t: 0 }; G.cpS = 0;
  G.kS = 0; G.gS = 0; G.v = 0; G.lane = 1; G.boostT = 0; G.spinT = 0; G.gateIdx = 0; G.extra = 0; G.lastGateS = -20; G.finishS = Infinity; G.finishObj = null;
  G.gate = null; G.locked = false; G.raceCorrect = 0; G.raceAnswered = 0; G.raceRule = {}; G.gBoostT = 0; G.closeShown = false; G.shieldUsed = false; G.crack = null; G.pendingFix = null; G.leader = 0;
  $('qpanel').classList.add('hidden'); $('lanes').innerHTML = '';
}
async function countdown(tok) {
  G.counting = true; const cd = $('countdown'); cd.classList.remove('hidden'); G.board = 0; setFace(hero, 'determined', 3);
  for (const n of ['3', '2', '1', 'GO!']) {
    if (tok !== G.tok) break;
    cd.innerHTML = `<span>${n}</span>`; Sfx.beep(n === 'GO!');
    await new Promise((r) => setTimeout(r, n === 'GO!' ? 600 : 750));
  }
  cd.classList.add('hidden'); G.counting = false; G.board = 1;
  if (tok === G.tok) { sayLine('hero', 'start'); setTimeout(() => { if (tok === G.tok) say('rolf', 'Mrrp!', { dur: 1.4 }); }, 900); }
  if (tok === G.tok && G.mode === 'race' && G.raceIdx === 0 && !G.skip && G.tut < 0) { G.tut = 0; G.tutSteer = 0; G.tutGas = 0; G.tutTurbo = false; G.tutT = 0; }
  if (G.upg.has('turbo') && G.mode === 'race') { G.boostT = 2.6; G.boostAmt = 45; G.fovKick = 1.2; Sfx.boost(); toast('🚀 TURBO LAUNCH!', 'big', 1.2); }
}
async function runRace(r, tok) {
  G.raceIdx = r; const R = RACES[r]; buildTrack(R.theme); resetRaceVars();
  G.mode = 'race'; G.gV = R.ghostV; G.seq = R.seq.split(' ');
  ghost.group.visible = true; if (dragon) dragon.group.visible = false;
  $('prog').classList.remove('hidden'); $('bossbar').classList.add('hidden');
  $('trackname').textContent = `${THEMES[R.theme].icon} ${THEMES[R.theme].name}`; $('trackname').classList.remove('hidden');
  placeKarts(); Sfx.setStyle('race');
  const blurbs = [
    'You drive ZIP\'s kart (Rolf rides on the spoiler). Dodge cones, oil and Comma Gremlins, jump ramps, grab 💎. Then a <b>question zone</b>: each gate has answer lanes. <b>Drive into the RIGHT lane</b> = BOOST. Wrong lane = spin-out + a rule card. Beat Mr. Mudabbir to the finish!',
    'New rules unlock in this canyon: dependent clauses and the Comma Flip. Mr. Mudabbir got a faster engine. Watch the walls...',
    'Lava, speed, and the sneakiest mistake in writing: the COMMA SPLICE. Last race before the dragon!',
  ];
  if (!G.skip || r === 0) {
    const go = await modal(`<div class="newrule">RACE ${r + 1} OF 3</div><h2>${THEMES[R.theme].icon} ${THEMES[R.theme].name}</h2><div class="sub" style="font-size:22px;color:#fff">${blurbs[r]}</div>
      <div class="statrow"><div class="stat"><b>${R.seq.split(' ').length}</b><small>gates</small></div><div class="stat"><b>2</b><small>★ golden bet gates</small></div><div class="stat"><b>🤓</b><small>Mr. M is racing</small></div></div>
      <div class="ctlgrid"><div><span class="kbd">←</span><span class="kbd">→</span> / <span class="kbd">A</span><span class="kbd">D</span><small>steer</small></div><div><span class="kbd">↑</span> / <span class="kbd">W</span><small>gas</small></div><div><span class="kbd">↓</span> / <span class="kbd">S</span><small>brake</small></div><div><span class="kbd">SPACE</span><small>hold + steer = drift, let go = turbo</small></div></div>
      <div class="sub">At a gate the kart stops at the line and waits (no timer). Steer into your answer lane, then press <span class="kbd">↑</span> or <span class="kbd">Enter</span> to drive through. Shortcut: <span class="kbd">1</span><span class="kbd">2</span><span class="kbd">3</span> or click a card.</div>
      <div class="acts"><button class="btn big" data-act="go">LET'S RACE ⏎</button></div>`, { color: THEMES[R.theme].edge });
    if (tok !== G.tok || go === '__skip') return;
  }
  $('hud').classList.remove('hidden');
  await spawnNextGate(tok); if (tok !== G.tok) return;
  await countdown(tok); if (tok !== G.tok) return;
  mrm('start', true);
  G.raceStartT = G.time;
  if (r >= 1 && !G.secret) setTimeout(() => { if (tok === G.tok && G.mode === 'race') mrm('tunnelHint', true); }, 9000);
  return new Promise((res) => (G.onFinish = res));
}
function spawnFinish() {
  const s = G.lastGateS + 520, f = frameAt(s); spawnSegment(G.lastGateS + 40, s - 40);
  const grp = new THREE.Group(); grp.position.copy(f.p); grp.lookAt(f.p.clone().add(f.t)); track.group.add(grp);
  const ck = canvasTex(512, 128, (g) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#fff' : '#111'; g.fillRect(x * 32, y * 32, 32, 32); } });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(W + 4, 3.5), new THREE.MeshBasicMaterial({ map: ck, side: THREE.DoubleSide })); banner.position.y = 10; grp.add(banner);
  const fm = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-1, 1].forEach((sd) => { const pl = new THREE.Mesh(new THREE.BoxGeometry(1, 11.5, 1), fm); pl.position.set(sd * (W / 2 + 1.2), 5.7, 0); grp.add(pl); });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 2.4), new THREE.MeshBasicMaterial({ map: ck })); line.rotation.x = -Math.PI / 2; line.position.y = 0.05; grp.add(line);
  G.finishS = s; G.finishObj = grp; G.gate = null;
  $('gatecount').textContent = 'FINAL STRETCH!';
  toast('🏁 FINAL STRETCH!', 'big', 1.4);
}
async function finishRace() {
  const tok = G.tok;
  G.mode = 'finished';
  const win = G.gS < G.finishS;
  const margin = Math.abs(G.finishS - G.gS) / G.gV;
  G.results.push({ win, acc: G.raceAnswered ? G.raceCorrect / G.raceAnswered : 0 });
  if (win) { Sfx.fanfare(); for (let i = 0; i < 4; i++) setTimeout(() => burst(player.group.position.clone().add(new THREE.Vector3(rand(-5, 5), 4, rand(-2, 6))), ['#ff3df2', '#22e8ff', '#ffd23d', '#b6ff3b'], 40, 20, 1.4, 1.2), i * 250); }
  else Sfx.beep(false);
  await new Promise((r) => setTimeout(r, 1300)); if (tok !== G.tok) return;
  const crateRar = win ? (Math.random() < 0.25 ? 'legendary' : 'epic') : 'rare';
  let opened = false;
  await modal(`<div class="newrule">RACE ${G.raceIdx + 1} COMPLETE</div><h2>${win ? '🏆 YOU BEAT MR. MUDABBIR!' : '🤓 Mr. Mudabbir wins this one'}</h2>
    <div class="verdict ${win ? 'win' : 'lose'}">${win ? `You crossed the line ${margin.toFixed(1)} seconds ahead of him!` : `He was ${margin.toFixed(1)} seconds ahead. Rematch next track!`}</div>
    <div class="statrow"><div class="stat"><b>${G.raceCorrect}/${G.raceAnswered}</b><small>gates right</small></div><div class="stat"><b>${G.bestStreak}</b><small>best streak</small></div><div class="stat"><b>${G.gems}</b><small>💎 gems</small></div></div>
    <div class="rrow">${RULE_ORDER.filter((r) => G.raceRule[r]).map((r) => { const x = G.raceRule[r]; return `<span class="rr ${x.c === x.n ? 'perfect' : ''}" style="--c:${RULES[r].color}">${RULES[r].icon} ${esc(RULES[r].name)} <b>${x.c}/${x.n}</b></span>`; }).join('')}</div>
    <h3>${win ? 'Winner\'s crate!' : 'Consolation crate'} Click to open:</h3><div class="crate" id="crate">🎁</div><div id="crateOut" class="sub"></div>
    <div class="acts"><button class="btn" data-act="next">${G.raceIdx < 2 ? 'Pick an upgrade ⏎' : 'Face the dragon ⏎'}</button></div>`,
  { color: win ? '#b6ff3b' : '#9fe9ff', enterDelay: 1500, onOpen: (card) => { const c = card.querySelector('#crate'); c.addEventListener('click', () => { if (opened) return; opened = true; c.textContent = '✨'; c.style.animation = 'none'; const it = pick(LOOT[crateRar]); giveLoot(it, crateRar); card.querySelector('#crateOut').innerHTML = `<b style="color:${RARITY_COL[crateRar]}">${crateRar.toUpperCase()}</b>: ${it.icon} ${esc(it.name)}`; }); }, onClose: () => { if (!opened) { opened = true; giveLoot(pick(LOOT[crateRar]), crateRar); } } });
  if (G.onFinish) { const f = G.onFinish; G.onFinish = null; f(win); }
}

async function pickUpgrade(tok) {
  const avail = UPGRADES.filter((u) => !G.upg.has(u.id));
  let offer = shuffle(avail).slice(0, 3);
  if (!G.upg.has('aura') && !offer.find((u) => u.id === 'aura')) offer[0] = UPGRADES[0];
  offer = shuffle(offer);
  const v = await modal(`<h2>🔧 PIT STOP: PICK YOUR UPGRADE</h2><div class="sub">Your kart, your choice. Pick 1 of 3 (or press 1, 2, 3).</div>
    <div class="cards3">${offer.map((u, i) => `<div class="ucard" data-act="${u.id}"><div class="ui">${u.icon}</div><b>${esc(u.name)}</b>${esc(u.desc)}<div class="uk">press ${i + 1}</div></div>`).join('')}</div>`,
  { color: '#9d4dff', keys: offer.map((u) => u.id) });
  if (tok !== G.tok || v === '__skip') return;
  G.upg.add(v); renderUpg(); Sfx.loot('epic');
  if (v === 'aura') toast('🌌 Dark Energy Aura equipped!', 'big', 1.8);
}

// =====================================================================
// BOSS
// =====================================================================
async function runBoss(tok) {
  G.raceIdx = 3; buildTrack(3); resetRaceVars();
  G.mode = 'boss'; G.seq = BOSS_SEQ.slice(); G.boss = { hp: BOSS_HP, max: BOSS_HP, frozen: false, leave: 0, defeated: false };
  ghost.group.visible = false;
  if (!dragon) { dragon = makeDragon(); scene.add(dragon.group); }
  dragon.group.visible = true; dragon.greenMat.color.set(0x23b45a); dragon.group.position.set(0, 0, 0);
  $('prog').classList.add('hidden'); $('bossbar').classList.remove('hidden'); $('hp').style.width = '100%';
  $('trackname').classList.add('hidden');
  placeKarts(); Sfx.setStyle('boss');
  const go = await modal(`<div class="newrule">FINAL BOSS</div><h2>🐉 THE DRAGON KART</h2>
    <div class="sub" style="font-size:22px;color:#fff">The Dragon Kart guards the Spire. Every <b>COMBO GATE</b> gives you two short sentences and a glue word. <b>Type them as ONE sentence</b> and press Enter to fire a freeze beam ❄️. A few review gates sneak in too.</div>
    <div class="cheat"><div><b>, so · , but · , nor did she</b><small>comma BEFORE the FANBOYS</small></div><div><b>When ..., the</b><small>dependent clause FIRST: comma after it</small></div><div><b>... because ...</b><small>dependent clause SECOND: no comma</small></div><div><b>; however,</b><small>semicolon before, comma after</small></div></div>
    <div class="sub">A combo freeze takes 20 off its energy, a review zap takes 10. Drain all ${BOSS_HP} to send it home.<br><b style="color:#ffd23d">Capitals count too:</b> start with a capital, keep names capitalized, and make the second sentence's first word lowercase (unless it's a name).</div>
    <div class="acts"><button class="btn big pink" data-act="go">FACE THE DRAGON ⏎</button></div>`, { color: '#9d4dff' });
  if (tok !== G.tok || go === '__skip') return;
  $('hud').classList.remove('hidden');
  Sfx.roar();
  await spawnNextGate(tok); if (tok !== G.tok) return;
  await countdown(tok); if (tok !== G.tok) return;
  return new Promise((res) => (G.onFinish = res));
}
function bossHit(dmg) {
  const b = G.boss; b.hp = Math.max(0, b.hp - dmg); $('hp').style.width = (b.hp / b.max) * 100 + '%';
  // freeze beam
  const from = player.group.position.clone().add(new THREE.Vector3(0, 2, 0)), to = dragon.group.position.clone().add(new THREE.Vector3(0, 4, 0));
  for (let i = 0; i < 26; i++) { const p = from.clone().lerp(to, i / 26); emit(p, new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)), i % 2 ? '#9fe9ff' : '#ffffff', 2.2, 0.35 + i * 0.012, 0, 0); }
  Sfx.zap(); setTimeout(() => { Sfx.freeze(); burst(to, ['#9fe9ff', '#ffffff', '#22e8ff'], 50, 18, 1.8, 1.0); dragon.flash = 0.6; }, 250);
  toast(`❄️ FREEZE HIT! -${dmg}`, 'big', 1.3);
  if (b.hp <= 0 && !b.defeated) {
    b.defeated = true; G.gate = null;
    setTimeout(async () => {
      const tok = G.tok; b.frozen = true; dragon.greenMat.color.set(0x9fe9ff); Sfx.fanfare(); toast('🐉❄️ DRAGON FROZEN SOLID!', 'big', 2);
      await new Promise((r) => setTimeout(r, 1600)); if (tok !== G.tok) return;
      b.leave = 0.001; toast('...and it flies home for a long nap. 💤', 'praise', 2.5);
      await new Promise((r) => setTimeout(r, 2200)); if (tok !== G.tok) return;
      if (G.onFinish) { const f = G.onFinish; G.onFinish = null; f(true); }
    }, 700);
  }
}
async function bossOutOfGates() {
  const tok = G.tok; G.gate = null; toast('The dragon is worn out!', 'big', 2);
  G.boss.leave = 0.001; await new Promise((r) => setTimeout(r, 2600)); if (tok !== G.tok) return;
  if (G.onFinish) { const f = G.onFinish; G.onFinish = null; f(false); }
}
function dragonPuff() {
  if (!dragon || G.decoyT > 0) return; Sfx.roar();
  const from = dragon.group.position.clone().add(new THREE.Vector3(0, 4, 0)), to = player.group.position.clone().add(new THREE.Vector3(0, 2, 0));
  const dir = to.clone().sub(from).normalize();
  for (let i = 0; i < 40; i++) emit(from, dir.clone().multiplyScalar(rand(25, 45)).add(new THREE.Vector3(rand(-4, 4), rand(-2, 4), rand(-4, 4))), pick(['#7d6e9e', '#b8a9d9', '#5d5276']), rand(2, 3.5), rand(0.7, 1.1), 0, 0.8);
  toast('💨 The dragon puffed smoke at you!', 'bad', 1.6);
}

// =====================================================================
// RESULTS + PROGRESS
// =====================================================================
function showResults(dragonWin) {
  G.mode = 'results'; $('hud').classList.add('hidden'); Sfx.setStyle('title');
  const acc = G.answered ? G.correct / G.answered : 0;
  const wins = G.results.filter((r) => r.win).length;
  const mastered = RULE_ORDER.filter(isMastered).length;
  let stars = 1; if (acc >= 0.7 && (dragonWin || wins >= 2)) stars = 2; if (acc >= 0.85 && dragonWin && wins >= 2) stars = 3;
  const score = G.correct * 100 + G.bestStreak * 50 + G.gems + wins * 300 + (dragonWin ? 500 : 0) + (G.secret ? 250 : 0);
  try { localStorage.setItem('pq10:' + GAME_ID, JSON.stringify({ done: true, stars, score, rulesMastered: mastered, rulesTotal: RULE_ORDER.length, secret: G.secret, ts: Date.now() })); } catch (e) { /* storage blocked */ }
  try { if (window.parent && window.parent !== window) window.parent.postMessage({ pq10: 'done', game: GAME_ID }, '*'); } catch (e) { /* ignore */ }
  const mrows = RULE_ORDER.map((r) => { const m = G.mastery[r], R = RULES[r], w = Math.min(100, (m.c / NEED[r]) * 100); return `<div class="mrow">${isMastered(r) ? '⭐' : '▫️'} <span class="mn">${R.icon} ${esc(R.name)}</span><div class="mb"><i style="width:${w}%;background:${R.color}"></i></div><span class="mc">${m.c}/${m.n}</span></div>`; }).join('');
  const verdict = wins >= 2 ? `You beat Mr. Mudabbir in <b>${wins} of 3</b> races. He wants a rematch. 🤓💦` : wins === 1 ? 'You beat Mr. Mudabbir in <b>1 of 3</b> races. Close fight!' : 'Mr. Mudabbir won all 3 races... this time. Rematch?';
  const raceLine = G.results.length ? verdict : 'Races skipped (jumped straight to the boss).';
  modal(`<div class="newrule">GRAND PRIX COMPLETE</div><h2>🏁 CLAUSE KART CHAMPION</h2>
    <div class="stars">${[0, 1, 2].map((i) => `<span class="${i < stars ? '' : 'off'}">★</span>`).join('')}</div>
    <div class="statrow"><div class="stat"><b>${score}</b><small>score</small></div><div class="stat"><b>${G.correct}/${G.answered}</b><small>gates right (${Math.round(acc * 100)}%)</small></div><div class="stat"><b>${G.bestStreak}</b><small>best streak</small></div><div class="stat"><b>${G.gems}</b><small>💎 gems</small></div></div>
    <div class="res2"><div><h3>Rules mastered: ${mastered}/${RULE_ORDER.length}</h3><div class="mlist">${mrows}</div></div>
    <div class="resR"><div>🤓 ${raceLine}</div><div>${dragonWin ? '🐉 Dragon Kart: <b>FROZEN and sent home!</b>' : '🐉 Dragon Kart: flew home tired. It will be back...'}</div><div>${G.secret ? '🕳️ Secret tunnel: <b>FOUND!</b> Rolf is proud.' : '🕳️ Secret tunnel: not found... something hums on the left wall.'}</div>
    <h3>Loot (${G.loot.length})</h3><div class="lootgrid">${G.loot.map((l) => `<span class="li" style="--lc:${RARITY_COL[l.rar]}" title="${esc(l.rar.toUpperCase() + ': ' + l.name)}">${l.icon}</span>`).join('') || '<span>none yet</span>'}</div>${G.loot.length ? `<div class="sub" style="font-size:20px;margin-top:6px">Best: ${(() => { const order = ['legendary', 'epic', 'rare', 'common']; const b = G.loot.slice().sort((x, y) => order.indexOf(x.rar) - order.indexOf(y.rar))[0]; return `<b style="color:${RARITY_COL[b.rar]}">${b.icon} ${esc(b.name)}</b>`; })()}</div>` : ''}</div></div>
    <div class="acts"><button class="btn ghost" data-act="again">↻ Race again</button><button class="btn" data-act="map">Back to Quest Map ⏎</button></div>`, { color: '#ffd23d', enterDelay: 5000 })
    .then((v) => { if (v === 'again') location.reload(); else if (v === 'map') location.href = '../index.html'; });
}

async function runGame(tok) {
  for (let r = 0; r < 3; r++) {
    await runRace(r, tok); if (tok !== G.tok) return;
    if (r < 2) { await pickUpgrade(tok); if (tok !== G.tok) return; }
  }
  await bossFlow(tok);
}
async function bossFlow(tok) {
  const win = await runBoss(tok); if (tok !== G.tok) return;
  showResults(!!win);
}

// =====================================================================
// INPUT
// =====================================================================
// Held-key state for real-time driving (WASD + arrows + Space). Typing in the combo box never drives.
const keys = {};
const held = (...c) => c.some((k) => keys[k]);
const kcode = (e) => (e.code ? e.code : e.key === ' ' ? 'Space' : e.key.length === 1 ? 'Key' + e.key.toUpperCase() : e.key);
window.addEventListener('keyup', (e) => { keys[kcode(e)] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
window.addEventListener('keydown', (e) => {
  if (e.target && e.target.id === 'tin') { if (e.key === 'Enter') { e.preventDefault(); submitTyped(); } else if (e.key.length === 1) Sfx.type(); return; }
  if (G.mode === 'title') { if (e.key === 'Enter') startGame(false); return; }
  if (G.modalOpen && mcur) {
    if ((e.key === 'Enter' || e.key === ' ') && performance.now() - mcur.t0 < (mcur.opts.enterDelay || 700)) { e.preventDefault(); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const b = $('mcard').querySelector('.acts [data-act]:last-child') || $('mcard').querySelector('[data-act]'); if (b && !(mcur.opts.keys)) { Sfx.click(); closeModal(b.dataset.act); } }
    else if (mcur.opts.keys && /^[1-3]$/.test(e.key)) { const v = mcur.opts.keys[+e.key - 1]; if (v) { Sfx.click(); closeModal(v); } }
    else if (e.key === 'Escape' && $('mcard').querySelector('[data-act="x"]')) closeModal('x');
    return;
  }
  keys[kcode(e)] = true;
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
  if (/^[1-3]$/.test(k) && G.gate && !G.gate.typed) { const ki = +k - 1; if (ki < G.gate.lanes.length) lockLane(G.gate.lanes[ki]); }
  else if ((k === 'enter' || k === 'arrowup' || k === 'w') && !e.repeat) { if (G.gate && !G.gate.typed) lockLane(null); else if (G.gate && G.gate.typed && G.gate.shown && !G.locked) $('tin').focus(); }
  else if (k === 'h') Sfx.horn(G.cos.horn);
  else if (k === 'm') toggleMute();
  else if (k === 'r') openBook();
});
$('tgo').addEventListener('click', submitTyped);
$('bookBtn').addEventListener('click', () => { Sfx.click(); openBook(); });
function toggleMute() { Sfx.setMute(!Sfx.muted); $('muteBtn').textContent = Sfx.muted ? '🔇' : '🔊'; }
$('muteBtn').addEventListener('click', toggleMute);
$('fsBtn').addEventListener('click', () => { try { if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen(); } catch (e) { /* ignore */ } });
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
canvas.addEventListener('click', (e) => {
  if (!G.crack || G.crack.used || G.mode !== 'race') return;
  mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(mouse, camera);
  if (ray.intersectObject(G.crack.m).length) { player.lat = -(W / 2 - 1.7); tryTunnel(); }
});
document.querySelectorAll('.btn, .ibtn, .backbtn').forEach((b) => b.addEventListener('mouseenter', () => Sfx.hover()));
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

function startGame(skip) {
  if (G.mode !== 'title') return;
  Sfx.init(); Sfx.startMusic('race'); Sfx.click();
  G.skip = skip; $('title').classList.add('hidden');
  const tok = ++G.tok; runGame(tok);
}
$('startBtn').addEventListener('click', () => startGame(false));
$('quickBtn').addEventListener('click', () => startGame(true));

// debug: jump straight to the boss
function debugSkip() {
  Sfx.init(); Sfx.startMusic('boss');
  const tok = ++G.tok; clearModals();
  $('title').classList.add('hidden'); $('countdown').classList.add('hidden'); G.counting = false;
  RULE_ORDER.forEach((r) => G.introduced.add(r)); renderMastery();
  G.onFinish = null; G.mode = 'boss';
  bossFlow(tok);
}

// =====================================================================
// MAIN LOOP
// =====================================================================
let last = performance.now();
const tmpV = new THREE.Vector3();
const HOLD = 9, LIM = W / 2 - 2.3;
const nearestLane = (lat) => (lat < -LANE_W / 2 ? 0 : lat > LANE_W / 2 ? 2 : 1);
const TUT = [
  { t: 'Steer with <span class="kbd">←</span><span class="kbd">→</span> or <span class="kbd">A</span><span class="kbd">D</span>', done: () => G.tutSteer > 0.5 },
  { t: 'Hold <span class="kbd">↑</span> / <span class="kbd">W</span> for GAS. <span class="kbd">↓</span> / <span class="kbd">S</span> brakes.', done: () => G.tutGas > 0.7 },
  { t: 'Hold <span class="kbd">SPACE</span> while steering to DRIFT. Let go for a mini-turbo!', done: () => G.tutTurbo },
  { t: 'Jump ramps, grab 💎, dodge oil, cones and Comma Gremlins!', done: () => G.tutT > 4.5 },
];
let tutShown = -2;
function setText(id, txt) { const el = $(id); if (el._t !== txt) { el._t = txt; el.innerHTML = txt; } }
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, (now - last) / 1000); last = now; G.time += dt;
  const racing = (G.mode === 'race' || G.mode === 'boss' || G.mode === 'finished') && !G.modalOpen && !G.counting;
  if (G.decoyT > 0 && racing) { G.decoyT -= dt; if (G.decoyT <= 0) { G.decoyT = 0; decoyBeacon.visible = false; toast('Decoy faded. Everything is back to normal!', 'praise', 2); } }
  if (G.mode === 'title' || !track) { titleCam(dt); render(dt); updateBubbles(); return; }
  if (G.hitstop > 0) { G.hitstop -= dt; dt = 0; }
  const pdt = racing ? dt : 0;
  const active = G.mode === 'race' || G.mode === 'boss';
  const gt = G.gate;
  // a gate's question appears as the kart gets close (no question floats over the driving bursts)
  if (gt && !gt.done && !gt.shown && active && racing && gt.s - G.kS < 150) { gt.shown = true; gt.shownT = G.time; showQuestion(); if (Math.random() < 0.15) sayLine('hero', 'gate'); }
  const dGate = gt && !gt.done ? gt.s - G.kS : Infinity;
  const focus = !!(gt && !gt.done && !G.locked && active && dGate < 80);
  // reading time is free: the world (Mr. M, dragon, gremlins) goes slow-mo while you decide
  G.slow += ((focus ? 0.04 : 1) - G.slow) * Math.min(1, dt * (focus ? 3 : 4));
  const wdt = pdt * G.slow;
  const atLine = focus && dGate - HOLD < 6;
  $('crawl').classList.toggle('hidden', !(atLine && racing));
  if (atLine) setText('crawl', gt.typed ? '⌨️ Type the combo, then Enter to FIRE!' : gt.n === 2 ? '🏎️ Steer LEFT or RIGHT into your answer, then <span class="kbd">↑</span> / <span class="kbd">Enter</span> to GO' : '🏎️ Steer into your answer lane, then <span class="kbd">↑</span> / <span class="kbd">Enter</span> to GO');
  // ---------- driving input ----------
  const canDrive = racing && G.board >= 1;
  const gas = canDrive && held('ArrowUp', 'KeyW'), brake = canDrive && held('ArrowDown', 'KeyS'), dk = canDrive && held('Space', 'ShiftLeft', 'ShiftRight', 'Shift');
  const steerIn = canDrive ? (held('ArrowRight', 'KeyD') ? 1 : 0) - (held('ArrowLeft', 'KeyA') ? 1 : 0) : 0;
  if (steerIn) { G.auto = null; if (G.tut === 0) G.tutSteer += pdt; }
  if (gas && G.tut === 1) G.tutGas += pdt;
  // forward speed
  let target = G.mode === 'finished' ? 12 : gas ? 64 : brake ? 0 : 40;
  if (G.boostT > 0) { G.boostT -= pdt; target += G.boostAmt; }
  if (G.spinT > 0) { G.spinT -= pdt; target = Math.min(target, 9); }
  if (G.locked && gt && !gt.done) target = Math.max(target, 30);
  G.v += (target - G.v) * Math.min(1, pdt * (target < G.v ? (brake ? 3.5 : 1.5) : 1.8));
  if (focus) G.v = Math.min(G.v, Math.sqrt(Math.max(0, gt.s - HOLD - G.kS) * 140));
  G.kS += G.v * pdt;
  if (focus) G.kS = Math.min(G.kS, gt.s - HOLD);
  // lateral: steer, drift, walls
  let want = steerIn;
  if (G.auto != null && !steerIn) want = clamp((G.auto - player.lat) * 0.55, -1, 1);
  if (G.spinT > 0) want *= 0.3;
  const spdF = clamp(G.v / 40, 0.45, 1.25), dr = G.drift;
  G.latV += (want * 12.5 * spdF * (dr.on ? 1.25 : 1) + (dr.on ? dr.dir * 3.5 : 0) - G.latV) * Math.min(1, pdt * (dr.on ? 3.5 : 8));
  player.lat += G.latV * pdt;
  G.wallCd -= pdt;
  if (Math.abs(player.lat) > LIM) {
    const sd = Math.sign(player.lat); player.lat = sd * LIM;
    if (G.latV * sd > 6 && G.wallCd <= 0) { G.wallCd = 0.6; G.v *= 0.85; G.shake = Math.max(G.shake, 0.3); Sfx.bonk(); burst(player.group.position.clone().addScaledVector(frameAt(G.kS).side, sd * 1.4).setY(0.8), ['#ffd23d', '#ffffff'], 14, 10, 0.7, 0.35); sayLine('hero', 'wall', 0.2); }
    G.latV *= -0.3;
    if (sd < 0) tryTunnel();
  }
  G.lane = nearestLane(player.lat);
  // drift: hold Space + steer; the longer the drift, the bigger the mini-turbo (blue -> orange -> purple)
  if (!dr.on && dk && steerIn && G.v > 24 && G.y <= 0 && G.spinT <= 0) { G.drift = { on: true, dir: steerIn, t: 0 }; G.vy = 4.5; G.y = 0.01; }
  else if (dr.on) {
    dr.t += pdt;
    if (!dk || G.v < 14 || G.spinT > 0) {
      const lvl = dr.t > 2.2 ? 3 : dr.t > 1.3 ? 2 : dr.t > 0.6 ? 1 : 0;
      if (lvl) { G.boostT = Math.max(G.boostT, [0, 0.7, 1.1, 1.5][lvl]); G.boostAmt = Math.max(G.boostAmt * (G.boostT > 0 ? 1 : 0), [0, 16, 24, 32][lvl]); G.fovKick = 0.6 + lvl * 0.2; Sfx.turbo(lvl); toast(['', '💨 MINI-TURBO', '🔥 SUPER TURBO', '🌌 ULTRA TURBO!'][lvl], 'big', 0.9); setFace(hero, 'grin', 1); G.tutTurbo = true; if (lvl >= 2) sayLine('hero', 'turbo', 0.4); }
      G.drift = { on: false, dir: 0, t: 0 };
    }
  }
  // air time (ramps, drift hops)
  if (G.y > 0 || G.vy > 0) {
    G.vy -= 34 * pdt; G.y += G.vy * pdt; G.airT += pdt;
    if (G.y <= 0) {
      G.y = 0; G.vy = 0; player.body.scale.set(1.15, 0.8, 1.1);
      if (G.bigAir) { Sfx.land(); if (G.airT > 0.5) { setGems(G.gems + 5); G.boostT = Math.max(G.boostT, 0.9); G.boostAmt = Math.max(G.boostAmt, 20); toast('🛹 NICE AIR! +5 💎', 'praise', 1.4); setFace(hero, 'grin', 1.2); sayLine('rolf', 'ramp', 0.3); } }
      G.bigAir = false; G.airT = 0;
    }
  }
  // pending fix modal after the spin plays out
  if (G.pendingFix && racing) { G.pendingFix.t -= dt; if (G.pendingFix.t <= 0) { const pf = G.pendingFix; G.pendingFix = null; const tok = G.tok; showFix(pf.gate).then(() => { if (tok === G.tok) afterGate(); }); } }
  if (G.mode === 'race') {
    const gap = G.kS - G.gS; let gv = G.gV + clamp(gap * 0.1, -12, 20);
    if (G.gBoostT > 0) { G.gBoostT -= wdt; gv += 28; }
    if (G.decoyT > 0) gv *= 0.2; // decoy: Mr. M is chasing the glowing decoy
    G.gS += gv * wdt;
    if (!G.closeShown && G.finishS < Infinity && Math.abs(gap) < 14) { G.closeShown = true; toast('⚔️ NECK AND NECK!', 'big', 1.4); mrm('close', true); }
  }
  // gate crossing: the lane you are physically in is your answer
  if (gt && !gt.done && G.locked && G.kS >= gt.s) {
    if (gt.typed) resolveGate();
    else {
      const ln = nearestLane(player.lat), k = gt.lanes.indexOf(ln);
      if (k < 0) { G.kS = gt.s - HOLD - 2; G.v = 0; G.locked = false; G.auto = null; G.shake = 0.6; Sfx.bonk(); Sfx.wrong(); toast('🧱 BONK! The middle is a wall. Steer into a glowing lane.', 'bad', 2); setFace(hero, 'dizzy', 1); updateLaneCards(); }
      else { G.lane = ln; G.choice = gt.order[k]; resolveGate(); }
    }
  }
  // remove passed gates
  for (let i = G.oldGates.length - 1; i >= 0; i--) { const g = G.oldGates[i]; if (G.kS > g.userData.s + 45) { if (g.parent) g.parent.remove(g); disposeTree(g); G.oldGates.splice(i, 1); } }
  if (G.mode === 'race' && !G.crack && G.gateIdx === 6 && G.gate && !G.gate.done && G.kS > G.lastGateS - 140) spawnCrack();
  if (G.mode === 'race' && G.kS >= G.finishS) finishRace();
  if (G.mode === 'race') { const lead = G.kS > G.gS + 3 ? 1 : G.kS < G.gS - 3 ? -1 : G.leader; if (lead !== G.leader && G.time - G.raceStartT > 4) { mrm(lead > 0 ? 'passed' : 'ahead'); if (lead > 0) setTimeout(() => sayLine('hero', 'pass', 0.5), 1200); } G.leader = lead; }
  if (G.crack && !G.crack.used && G.mode === 'race') { const d = G.crack.s - G.kS; Sfx.hum(d < 160 && d > -10 ? 1 - Math.abs(d - 20) / 160 : 0); G.crack.m.material.opacity = 0.55 + Math.sin(G.time * 9) * 0.35; G.crack.m.rotation.z += dt * 1.5; } else Sfx.hum(0);
  // Rolf chatters now and then on the open road
  if (racing && active && !focus) { G.idleSay += pdt; if (G.idleSay > 16) { G.idleSay = 0; sayLine('rolf', 'idle', 0.6); } }
  // tutorial prompts (race 1, first driving burst)
  if (G.tut >= 0 && racing) { if (G.tut === 3) G.tutT += pdt; if (TUT[G.tut].done()) { Sfx.check(); G.tut++; if (G.tut >= TUT.length) G.tut = -9; } }
  const tshow = G.tut >= 0 && !focus ? G.tut : -1;
  if (tshow !== tutShown) { tutShown = tshow; const el = $('tut'); if (tshow < 0) el.classList.add('hidden'); else { el.classList.remove('hidden'); el.innerHTML = `<small>TRAINING ${tshow + 1}/${TUT.length}</small>${TUT[tshow].t}`; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; } }
  // zone / distance readout
  if (active) {
    if (gt && !gt.done && !gt.shown) setText('gatecount', `NEXT GATE ▸ ${Math.max(0, Math.round(dGate))} m`);
    else if (gt && !gt.done) setText('gatecount', `GATE ${G.gateIdx + 1} / ${G.seq.length}`);
  }
  updateObjs(pdt);
  updateWorld(dt, pdt, wdt);
  render(dt);
  updateBubbles();
  if (active && G.gate && !G.gate.typed && !G.gate.done && G.time % 0.15 < dt) updateLaneCards();
}
const skidCols = ['#9fe9ff', '#22b8ff', '#ff8a3d', '#d04dff'];
function updateWorld(dt, sdt, wdt) {
  if (decoyBeacon.visible) { const bf = frameAt(G.kS + 30); decoyBeacon.position.copy(bf.p).setY(3.2 + Math.sin(G.time * 6) * 0.4); const k = 1 + Math.sin(G.time * 9) * 0.15; decoyBeacon.scale.set(k, k, k); decoyBeacon.rotation.y += dt * 3; }
  // player kart
  const f = frameAt(G.kS);
  const pp = player.group.position; pp.copy(f.p).addScaledVector(f.side, player.lat); pp.y = G.y;
  player.group.lookAt(tmpV.copy(pp).add(f.t));
  const dr = G.drift;
  const yaw = -Math.atan2(G.latV, Math.max(G.v, 10)) * 0.9 - (dr.on ? dr.dir * 0.42 : 0);
  player.body.rotation.y += (yaw - player.body.rotation.y) * Math.min(1, dt * 10);
  player.tilt += (clamp(G.latV * 0.018, -0.3, 0.3) - player.tilt) * Math.min(1, dt * 8);
  player.body.rotation.z = player.tilt; player.body.rotation.x = G.y > 0 ? -clamp(G.vy * 0.02, -0.25, 0.25) : 0;
  if (G.spinT > 0) player.body.rotation.y = (1 - G.spinT / G.spinDur) * Math.PI * 4;
  player.body.scale.lerp(tmpV.set(1, 1, 1), Math.min(1, dt * 6));
  player.body.position.y = G.y > 0 ? 0 : Math.sin(G.time * 30) * 0.03 * (G.v / 46);
  player.wheels.forEach((w) => (w.children[0].rotation.x += G.v * sdt * 0.9));
  if (G.cos.galaxy) player.mat.color.setHSL((G.time * 0.15) % 1, 0.8, 0.55);
  // drift sparks
  if (dr.on && sdt > 0) {
    const lvl = dr.t > 2.2 ? 3 : dr.t > 1.3 ? 2 : dr.t > 0.6 ? 1 : 0;
    for (let i = 0; i < 2; i++) { tmpV.set(i ? 1.5 : -1.5, 0.3, -1.3).applyMatrix4(player.body.matrixWorld); emit(tmpV, new THREE.Vector3(rand(-3, 3), rand(2, 5), rand(-3, 3)), skidCols[lvl], lvl ? rand(0.6, 1.1) : 0.45, 0.25, -10, 1); }
  }
  // exhaust/boost particles
  if (sdt > 0 && G.v > 20) {
    const boosting = G.boostT > 0; const n = boosting ? 3 : Math.random() < 0.4 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const ex = pick(player.ex); tmpV.copy(ex).applyMatrix4(player.group.matrixWorld);
      let col = boosting ? pick(['#ff8a3d', '#ff3df2', '#ffd23d']) : '#8a7fff';
      if (boosting && G.cos.trail) col = G.cos.trail === 'rainbow' ? new THREE.Color().setHSL(Math.random(), 1, 0.6) : G.cos.trail;
      emit(tmpV, f.t.clone().multiplyScalar(-rand(8, 18)).add(new THREE.Vector3(rand(-1, 1), rand(0, 2), rand(-1, 1))), col, boosting ? rand(0.7, 1.3) : 0.6, rand(0.2, 0.4), 2, 1);
    }
  }
  if ((G.upg.has('aura') || G.cos.aura) && Math.random() < 0.6) {
    const a = rand(0, Math.PI * 2); tmpV.copy(pp).add(new THREE.Vector3(Math.cos(a) * 2.6, rand(0.3, 2.6), Math.sin(a) * 2.6));
    emit(tmpV, new THREE.Vector3(0, rand(1, 3), 0), pick(['#9d4dff', '#5a1fb0', '#ff3df2']), rand(0.8, 1.5), 0.6, 0, 0.5);
  }
  if (G.spinT > 0 && Math.random() < 0.7) emit(pp.clone().add(new THREE.Vector3(rand(-1, 1), 0.6, rand(-1, 1))), new THREE.Vector3(rand(-3, 3), rand(1, 4), rand(-3, 3)), '#bdb3d6', rand(1.5, 2.5), 0.6, 0, 1);
  // the cast
  animateCast(dt);
  // Mr. M's kart
  if (G.mode === 'race' || G.mode === 'finished') {
    const gs = Math.min(G.gS, G.finishS + 30);
    const gf = frameAt(gs); const glat = laneX(2) * 0.85 + Math.sin(G.time * 0.7) * 2;
    ghost.group.position.copy(gf.p).addScaledVector(gf.side, glat); ghost.group.lookAt(tmpV.copy(ghost.group.position).add(gf.t));
    ghost.wheels.forEach((w) => (w.children[0].rotation.x += G.gV * wdt * 0.9));
  }
  // dragon
  if (dragon && dragon.group.visible && G.mode === 'boss') {
    const b = G.boss; const lead = 26 + Math.sin(G.time * 0.8) * 4;
    let ds = G.kS + lead; const df = frameAt(ds); const dlat = Math.sin(G.time * 0.5) * 5;
    dragon.group.position.copy(df.p).addScaledVector(df.side, dlat);
    if (b.leave > 0) { b.leave += dt; dragon.group.position.y = b.leave * b.leave * 14; dragon.group.position.addScaledVector(df.t, b.leave * 30); if (Math.random() < 0.8) emit(dragon.group.position.clone().add(new THREE.Vector3(0, 2, 0)), new THREE.Vector3(rand(-3, 3), -4, rand(-3, 3)), pick(['#9fe9ff', '#ffffff', '#ffd23d']), 1.5, 0.8); }
    dragon.group.lookAt(tmpV.copy(dragon.group.position).add(df.t));
    const flap = b.frozen ? 0.1 : Math.sin(G.time * 8) * 0.5; dragon.wings[0].rotation.z = flap; dragon.wings[1].rotation.z = -flap;
    dragon.head.rotation.y = Math.sin(G.time * 1.3) * 0.3 + (G.pendingFix ? Math.PI * 0.8 : 0);
    if (dragon.flash > 0) { dragon.flash -= dt; dragon.greenMat.emissive.setHex(0x66ccff); } else dragon.greenMat.emissive.setHex(b.frozen ? 0x3388aa : 0x0b4020);
  }
  // gate panel juice: the lane you are in glows and grows
  const gt = G.gate;
  if (gt && gt.panels) gt.panels.forEach((p, i) => { if (!p) return; const sel = !gt.done && i === G.lane && !gt.typed; const tgt = sel ? (G.locked ? 1.14 : 1.08) : 1; p.scale.x += (tgt - p.scale.x) * 0.2; p.scale.y = p.scale.x; });
  if (track) track.group.children.forEach((c) => { if (c.userData.spin) c.rotation.y += c.userData.spin * dt; });
  updateParts(dt);
  // HUD
  $('spd').textContent = Math.round(G.v * 3.2);
  const dm = $('driftm'); const dl = dr.on ? (dr.t > 2.2 ? 3 : dr.t > 1.3 ? 2 : dr.t > 0.6 ? 1 : 0) : -1;
  if (dm._l !== dl) { dm._l = dl; dm.className = dl < 0 ? '' : 'on l' + dl; }
  if (dr.on) dm.firstChild.style.width = Math.min(100, (dr.t / 2.2) * 100) + '%';
  if (G.mode === 'race') {
    const tot = (G.finishS < Infinity ? G.finishS : G.lastGateS + (G.seq.length - G.gateIdx - 1) * SPACING + 520) || 1;
    $('pmY').style.left = clamp(G.kS / tot, 0, 1) * 94 + '%'; $('pmM').style.left = clamp(G.gS / tot, 0, 1) * 94 + '%';
  }
  const sl = G.boostT > 0 && sdt > 0 ? 0.55 : 0; $('speedlines').style.opacity = sl; if (sl) $('speedlines').style.transform = `rotate(${rand(-2, 2)}deg)`;
  Sfx.engine(G.v, (G.mode === 'race' || G.mode === 'boss') && !G.modalOpen);
  // chase camera: follows lateral moves and jumps, swings a little into drifts
  const ct = tmpV.copy(pp).addScaledVector(f.t, -13).addScaledVector(f.side, -player.lat * 0.25 - (dr.on ? dr.dir * 2.2 : 0)); ct.y = 5.4 + G.y * 0.55;
  camera.position.lerp(ct, 1 - Math.exp(-dt * 7));
  G.fovKick = Math.max(0, G.fovKick - dt * 1.2);
  const fovT = 68 + (G.boostT > 0 ? 10 : 0) + G.fovKick * 6; camera.fov += (fovT - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix();
  const look = pp.clone().addScaledVector(f.t, 15); look.y = 1.6 + G.y * 0.7;
  if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt * 2); camera.position.add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(G.shake * 0.6)); }
  camera.lookAt(look);
}
// ZIP: run to the kart and hop in during the countdown, then sit/steer/jump/cheer; Rolf wags; Mr. M drives
function animateCast(dt) {
  tickFace(hero, dt); tickFace(rival, dt); tickFace(rolf, dt);
  const t = G.time;
  if (G.board < 1) {
    G.board = Math.min(1, G.board + dt / 2.3); const b = G.board;
    if (b < 0.55) { const u = b / 0.55; hero.g.position.set(-5 + u * 2.8, 0, SEAT.z); hero.g.rotation.y = Math.PI / 2; pose(hero, 'run', t * 14); }
    else { const u = (b - 0.55) / 0.45; hero.g.position.set(-2.2 + u * 2.2, SEAT.y + Math.sin(u * Math.PI) * 1.8, SEAT.z); hero.g.rotation.y = (1 - u) * Math.PI / 2; pose(hero, 'jump', t * 8); }
  } else {
    hero.g.position.copy(SEAT); hero.g.rotation.y = 0;
    if (G.mode === 'finished' || (G.boss && G.boss.frozen)) pose(hero, 'cheer', t * 8);
    else if (G.y > 0.6) pose(hero, 'jump', t * 8);
    else pose(hero, 'sit', t * 6, clamp(G.latV / 12, -1, 1));
  }
  G.lookBack = Math.max(0, G.lookBack - dt);
  const ly = G.lookBack > 0 && G.board >= 1 ? Math.PI * 0.9 : 0; hero.neck.rotation.y += (ly - hero.neck.rotation.y) * Math.min(1, dt * 10);
  rolf.tail.rotation.y = Math.sin(t * 5) * 0.6; rolf.t2.rotation.z = Math.sin(t * 5 + 1) * 0.4;
  rolf.neck.rotation.y = G.lookBack > 0 ? Math.PI * 0.85 : Math.sin(t * 0.7) * 0.4;
  rolf.body.position.y = G.y > 0.6 ? 0.5 + Math.sin(t * 20) * 0.1 : Math.abs(Math.sin(t * 3)) * 0.05;
  pose(rival, G.mode === 'title' ? 'idle' : 'sit', t * 6, Math.sin(t * 0.7) * 0.4);
}
let titleA = 0;
function titleCam(dt) {
  if (!track) { buildTrack(0); G.kS = 30; placeKarts(); ghost.group.visible = true; }
  titleA += dt * 0.18;
  const f = frameAt(30); const pp = player.group.position;
  pp.copy(f.p).addScaledVector(f.side, -3.5); player.group.lookAt(tmpV.copy(pp).add(f.t));
  const gp = ghost.group.position; gp.copy(f.p).addScaledVector(f.side, 4).addScaledVector(f.t, -2); ghost.group.lookAt(tmpV.copy(gp).add(f.t));
  player.body.position.y = Math.sin(G.time * 24) * 0.04;
  // ZIP stands beside the kart and waves; the camera sways across the front so faces stay visible
  hero.g.position.set(-3.4, 0, 1.4); hero.g.rotation.y = -0.5; pose(hero, 'idle', G.time); pose(rival, 'sit', G.time * 4, Math.sin(G.time) * 0.3);
  rolf.tail.rotation.y = Math.sin(G.time * 5) * 0.6; rolf.neck.rotation.y = Math.sin(G.time * 0.9) * 0.5;
  const a = Math.sin(titleA * 1.6) * 1.0;
  camera.position.copy(pp).addScaledVector(f.t, Math.cos(a) * 13).addScaledVector(f.side, 3 + Math.sin(a) * 13); camera.position.y = 3.6 + Math.sin(titleA * 0.7) * 1.0;
  camera.lookAt(pp.x + f.side.x * 2.5, 1.7, pp.z + f.side.z * 2.5);
  if (Math.random() < 0.5) { const ex = pick(player.ex); tmpV.copy(ex).applyMatrix4(player.group.matrixWorld); emit(tmpV, new THREE.Vector3(rand(-0.5, 0.5), rand(1, 2), rand(-0.5, 0.5)), pick(['#ff3df2', '#9d4dff']), 0.8, 0.5, 0, 0.5); }
  updateParts(dt);
}
function render() {
  skyGroup.position.copy(camera.position);
  grid.position.x = Math.round(camera.position.x / 50) * 50; grid.position.z = Math.round(camera.position.z / 50) * 50;
  ground.position.x = camera.position.x; ground.position.z = camera.position.z;
  renderer.render(scene, camera);
}

// =====================================================================
// QA HOOK
// =====================================================================
// Decoy power-up (pq-beat.js): a glowing beacon lures Mr. Mudabbir (he slows to a crawl), and cones, oil and Comma Gremlins go harmless
const decoyBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(1.6), new THREE.MeshBasicMaterial({ color: 0xffd23d, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
decoyBeacon.visible = false; scene.add(decoyBeacon);
window.addEventListener('pq:decoy', (e) => {
  if (!(G.mode === 'race' || G.mode === 'boss')) return;
  G.decoyT = ((e.detail && e.detail.ms) || 8000) / 1000; decoyBeacon.visible = true;
  Sfx.boost(); toast('🎯 DECOY! Mr. Mudabbir is chasing the glow. Cones, oil and gremlins are harmless!', 'big', 2.6);
  setFace(rival, 'wow', 3); say('mrm', '? Ooh, shiny! Wait, which way...?', { expr: 'wow', dur: 3.4 });
  G.objs.forEach((o) => { if (o.kind === 'gremlin' && !o.hit && o.s - G.kS > -20 && o.s - G.kS < 120) say('gremlin', '?', { anchor: o.anchor, key: 'grem', dur: 2.5 }); });
});

window.__pq10 = {
  gameId: GAME_ID,
  items: ITEMS.map((it) => ({ id: it.id, skill: it.skill, rule: it.rule, prompt: (it.p + (it.s ? ' ' + it.s : '')).trim(), answer: it.c[it.a], choices: it.c.slice() }))
    .concat(COMBINE.map((it) => ({ id: it.id, skill: it.skill, rule: it.rule, prompt: `${it.how}: "${it.s1}" + "${it.s2}"`, answer: it.ans[0] }))),
  debugSkip,
  checkTyped: (input, id) => checkTyped(input, COMBINE.find((c) => c.id === id)),
  state: G,
  drive: () => ({ lat: +player.lat.toFixed(2), keys: Object.keys(keys).filter((k) => keys[k]), kS: Math.round(G.kS), v: Math.round(G.v), y: +G.y.toFixed(2), tut: G.tut }),
};

renderMastery();
requestAnimationFrame(loop);
