/* Castaway Craft: isometric voxel island renderer (plain Canvas 2D). */
(function (root) {
'use strict';
const cv = document.getElementById('world'), g = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, TW = 44, TH = 22, CH = 20, skyH = 120;
const N = 16;
let ox = 0, oy = 0, targetOx = 0, layout = 'title';
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/* ---------- colors ---------- */
function hex(c) { c = c.replace('#', ''); return [parseInt(c.substr(0, 2), 16), parseInt(c.substr(2, 2), 16), parseInt(c.substr(4, 2), 16)]; }
function rgb(a, k) { return `rgb(${Math.max(0, Math.min(255, a[0] * k)) | 0},${Math.max(0, Math.min(255, a[1] * k)) | 0},${Math.max(0, Math.min(255, a[2] * k)) | 0})`; }
const shadeCache = {};
function shades(c) {
  if (shadeCache[c]) return shadeCache[c];
  const a = hex(c); return (shadeCache[c] = [rgb(a, 1.06), rgb(a, 0.84), rgb(a, 0.66)]);
}
function lerpC(a, b, t) { a = hex(a); b = hex(b); return `rgb(${a[0] + (b[0] - a[0]) * t | 0},${a[1] + (b[1] - a[1]) * t | 0},${a[2] + (b[2] - a[2]) * t | 0})`; }
function lerpHex(a, b, t) { const A = hex(a), B = hex(b); return '#' + [0, 1, 2].map(i => ((A[i] + (B[i] - A[i]) * t) | 0).toString(16).padStart(2, '0')).join(''); }

/* ---------- terrain ---------- */
const T = []; // T[x][y] = top z (0 = water)
const HILL = [5, 3.5];
const SLOTS = [[8, 3], [11, 6], [8, 7], [5, 7], [11, 10], [8, 11], [6, 9], [2, 7]];
function genTerrain() {
  for (let x = 0; x < N; x++) { T[x] = [];
    for (let y = 0; y < N; y++) {
      const d = Math.hypot(x - 7.5, (y - 7.5) * 1.04) + (hash(x, y) - 0.5) * 1.1;
      let h = d > 7.3 ? 0 : d > 5.6 ? 0.4 : 0.7;
      const dh = Math.hypot(x - HILL[0], y - HILL[1]);
      if (h === 0.7 && dh < 2.0) h = 1.3;
      if (h > 0.4 && dh < 1.1) h = 2.0;
      T[x][y] = h;
    } }
  SLOTS.forEach(([sx, sy]) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) T[sx + i][sy + j] = 0.7; });
  [[4, 12], [5, 12], [5, 13], [4, 13]].forEach(([x, y]) => { if (T[x][y] === 0) T[x][y] = 0.4; });
}
const topAt = (x, y) => { x = Math.floor(x); y = Math.floor(y); return (x >= 0 && y >= 0 && x < N && y < N) ? T[x][y] : 0; };

/* ---------- voxel models (0.5 voxels on a 2x2-tile footprint, i,j in 0..3) ---------- */
function M_box(list, i0, i1, j0, j1, k0, k1, c) { for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) list.push([i, j, k, typeof c === 'function' ? c(i, j, k) : c]); }
const MODELS = {
  shelter() { const L = []; M_box(L, 0, 3, 0, 3, 0, 1, (i, j, k) => (i === 0 || j === 0 || i === 3 || j === 3) && !(j === 3 && (i === 1 || i === 2) && k === 0) ? ((i + j + k) % 2 ? '#9a6431' : '#8a5628') : null);
    M_box(L, 0, 3, 0, 3, 2, 2, (i, j) => (i + j) % 2 ? '#3fae4a' : '#359a40'); M_box(L, 1, 2, 0, 3, 3, 3, '#2f8a3a'); return L.filter(v => v[3]); },
  campfire() { const L = []; M_box(L, 0, 3, 0, 3, 0, 0, (i, j) => (i === 0 || j === 0 || i === 3 || j === 3) && !((i === 0 || i === 3) && (j === 0 || j === 3)) ? '#8d969e' : (i > 0 && i < 3 && j > 0 && j < 3 ? '#6b3f1f' : null));
    L.push([1, 1, 1, '#ff8c1a'], [2, 2, 1, '#ffb703'], [2, 1, 1, '#ff5d1a'], [1, 2, 2, '#ffd23f']); return L.filter(v => v[3]); },
  hut() { const L = []; M_box(L, 0, 3, 0, 3, 0, 0, (i, j) => (i + j) % 2 ? '#b07a3c' : '#9c6a33'); M_box(L, 0, 0, 0, 0, 1, 3, '#6b4a2b'); M_box(L, 3, 3, 0, 0, 1, 3, '#6b4a2b'); M_box(L, 0, 0, 3, 3, 1, 3, '#6b4a2b'); M_box(L, 3, 3, 3, 3, 1, 3, '#6b4a2b');
    M_box(L, 0, 3, 0, 3, 4, 4, (i, j) => (i + j) % 2 ? '#e8c36a' : '#d9b257'); L.push([1, 2, 1, '#4fb3ff'], [2, 1, 1, '#ff9e5e']); return L; },
  tower() { const L = []; [[0, 0], [3, 0], [0, 3], [3, 3]].forEach(([i, j]) => M_box(L, i, i, j, j, 0, 4, '#7a4f27')); M_box(L, 0, 3, 0, 3, 5, 5, (i, j) => (i + j) % 2 ? '#a0692f' : '#8b5a2b');
    M_box(L, 0, 0, 0, 0, 6, 8, '#5a3a1c'); L.push([1, 0, 8, '#ff4d6d'], [1, 0, 7, '#ff4d6d'], [2, 0, 8, '#ff4d6d']); return L; },
  garden() { const L = []; M_box(L, 0, 3, 0, 3, 0, 0, (i, j) => j % 2 ? '#6b4a2b' : '#7a5530');
    [[0, 0], [1, 0], [2, 0], [3, 0], [0, 2], [1, 2], [2, 2], [3, 2]].forEach(([i, j], n) => L.push([i, j, 1, n % 3 === 1 ? '#ff3b3b' : n % 3 === 2 ? '#ffd23f' : '#4cd964'])); return L; },
  rain() { const L = []; M_box(L, 1, 2, 1, 2, 0, 2, (i, j, k) => k === 1 ? '#5b3a1c' : '#2f7fbf'); M_box(L, 1, 2, 1, 2, 3, 3, '#8fe3ff');
    [[0, 0], [3, 0], [0, 3], [3, 3]].forEach(([i, j]) => L.push([i, j, 3, '#3fae4a'])); return L; },
  workshop() { const L = []; [[0, 0], [3, 0], [0, 3], [3, 3]].forEach(([i, j]) => L.push([i, j, 0, '#6b4a2b'])); M_box(L, 0, 3, 0, 3, 1, 1, (i, j) => (i + j) % 2 ? '#b07a3c' : '#9c6a33');
    M_box(L, 1, 2, 1, 1, 2, 2, '#9aa3ad'); L.push([1, 2, 2, '#5a3a1c'], [1, 2, 3, '#c0c6cc'], [3, 3, 2, '#e84a5f']); return L; },
  cattower() { const L = []; M_box(L, 1, 2, 1, 2, 0, 3, '#c9a27a'); M_box(L, 0, 3, 0, 3, 1, 1, (i, j) => (i === 1 || i === 2) && (j === 1 || j === 2) ? null : '#8e5bd6');
    M_box(L, 0, 3, 0, 3, 4, 4, '#b07ce8'); M_box(L, 1, 2, 1, 2, 5, 5, '#ff6f91'); return L.filter(v => v[3]); },
  lighthouse() { const L = []; M_box(L, 1, 2, 1, 2, 0, 6, (i, j, k) => k % 2 ? '#ffffff' : '#e84a5f'); M_box(L, 1, 2, 1, 2, 7, 7, '#ffe066'); L.push([1, 1, 8, '#3d405b'], [2, 2, 8, '#3d405b'], [1, 2, 8, '#3d405b'], [2, 1, 8, '#3d405b']); return L; },
};

/* ---------- state ---------- */
const S = {
  t: 0, tod: 0.1, night: 0, nightT: 0, storm: 0, stormT: 0, stormHP: 1, built: [], anim: null, raft: 0, raftShow: 0, raftSail: 0,
  aura: false, collar: false, hat: false, fireflies: false, glint: false, xmark: false, dug: false,
  shake: 0, freeze: 0, flash: 0, jump: 0, rolfPurr: 0, zap: null, sendHome: 0, rainbow: 0,
  cHurt: 0, cAttack: 0, cHeal: 0, cCharge: 0, mrRaft: 0
};
const parts = [], texts = [];
let cache = null, cacheDirty = true;

/* ---------- projection ---------- */
const P = (x, y, z, X, Y) => [X + (x - y) * TW / 2, Y + (x + y) * TH / 2 - z * CH];
function face(c, pts, fill) { c.fillStyle = fill; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fill(); }
function box(c, X, Y, x, y, z, sx, sy, sz, col, edge) {
  const sh = shades(col);
  const a = P(x, y, z + sz, X, Y), b = P(x + sx, y, z + sz, X, Y), cc = P(x + sx, y + sy, z + sz, X, Y), d = P(x, y + sy, z + sz, X, Y);
  const e = P(x + sx, y + sy, z, X, Y), f = P(x, y + sy, z, X, Y), h = P(x + sx, y, z, X, Y);
  face(c, [d, cc, e, f], sh[1]); face(c, [b, cc, e, h], sh[2]); face(c, [a, b, cc, d], sh[0]);
  if (edge !== false) { c.strokeStyle = 'rgba(0,0,0,0.13)'; c.lineWidth = 1; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(cc[0], cc[1]); c.lineTo(d[0], d[1]); c.closePath(); c.stroke(); }
}

/* ---------- static cache (terrain, trees, buildings) ---------- */
const TREES = [[12, 3], [13, 9], [2, 5], [10, 13], [13, 6], [3, 3]];
function buildCache() {
  const cw = N * TW + 8, chh = N * TH + 10 * CH + 20;
  if (!cache) cache = document.createElement('canvas');
  cache.width = cw; cache.height = chh;
  const c = cache.getContext('2d'); c.clearRect(0, 0, cw, chh);
  const X = cw / 2, Y = 9 * CH;
  const tiles = [];
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) if (T[x][y] > 0) tiles.push([x, y]);
  tiles.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]) || a[0] - b[0]);
  tiles.forEach(([x, y]) => {
    const h = T[x][y], j = 0.93 + hash(x * 3, y * 7) * 0.12;
    if (h === 0.4) { box(c, X, Y, x, y, -0.25, 1, 1, h + 0.25, lerpHex('#e9c77b', '#f6dc96', hash(x, y)), true); }
    else if (h >= 1.2) { box(c, X, Y, x, y, -0.25, 1, 1, h + 0.25 - 0.14, '#8b8f96'); box(c, X, Y, x, y, h - 0.14, 1, 1, 0.14, h >= 2.0 ? '#b9c0c8' : lerpHex('#58b84f', '#6fcf5a', hash(y, x))); }
    else { box(c, X, Y, x, y, -0.25, 1, 1, h + 0.25 - 0.14, '#9a6a3a'); box(c, X, Y, x, y, h - 0.14, 1, 1, 0.14, lerpHex('#5ec455', '#79d660', hash(y, x) * j)); }
  });
  const objs = [];
  // tiny details: flowers + pebbles
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
    const h = T[x][y], r = hash(x + 11, y + 5);
    if (!h || SLOTS.some(([sx, sy]) => x >= sx && x < sx + 2 && y >= sy && y < sy + 2) || TREES.some(t => t[0] === x && t[1] === y)) continue;
    if (h === 0.7 && r > 0.72) objs.push([x + 0.3 + r * 0.3, y + 0.4, h, 0.12, 0.12, 0.16, r > 0.86 ? '#ff6f91' : '#ffe066']);
    if (h === 0.4 && r > 0.85) objs.push([x + 0.4, y + 0.3, h, 0.2, 0.16, 0.1, '#c9c2b0']);
  }
  TREES.forEach(([tx, ty], n) => {
    const h = T[tx] && T[tx][ty]; if (!h) return;
    const bx = tx + 0.38, by = ty + 0.38;
    for (let k = 0; k < 5; k++) objs.push([bx + (k > 2 ? 0.06 * (n % 2 ? 1 : -1) * (k - 2) : 0), by, h + k * 0.42, 0.24, 0.24, 0.42, k % 2 ? '#8a5a2b' : '#a06a35']);
    const top = h + 2.1, lc = ['#2e9e48', '#38b552', '#2a8c3f'];
    [[-0.5, 0], [0.5, 0], [0, -0.5], [0, 0.5], [0, 0]].forEach(([dx, dy], i) => objs.push([bx - 0.13 + dx * 1.1, by - 0.13 + dy * 1.1, top + (i === 4 ? 0.18 : -0.05), 0.5, 0.5, 0.22, lc[i % 3]]));
    objs.push([bx + 0.12, by + 0.12, top - 0.2, 0.16, 0.16, 0.16, '#7a4a1f']);
  });
  S.built.forEach(b => { if (S.anim && S.anim.idx === b.idx) return; modelBoxes(b, 0).forEach(o => objs.push(o)); });
  objs.sort((a, b) => (a[0] + a[3] / 2 + a[1] + a[4] / 2) - (b[0] + b[3] / 2 + b[1] + b[4] / 2) || a[2] - b[2]);
  objs.forEach(o => box(c, X, Y, o[0], o[1], o[2], o[3], o[4], o[5], o[6]));
  cache._X = X; cache._Y = Y; cacheDirty = false;
}
function modelBoxes(b, lift) {
  const [sx, sy] = SLOTS[b.slot], base = 0.7 + lift, out = [];
  MODELS[b.key]().forEach(([i, j, k, col]) => out.push([sx + i * 0.5, sy + j * 0.5, base + k * 0.5, 0.5, 0.5, 0.5, col]));
  return out;
}

/* ---------- layout ---------- */
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  skyH = Math.round(H * 0.15);
  const cardW = Math.min(600, Math.max(480, W * 0.42));
  const leftW = W - cardW - 40;
  let tw = Math.min(leftW / 13.2, (H - skyH - 70) / (N / 2 + 2.2));
  tw = Math.max(26, Math.min(56, Math.floor(tw / 2) * 2));
  if (tw !== TW) { TW = tw; TH = tw / 2; CH = Math.round(tw * 0.46); cacheDirty = true; }
  oy = skyH + 3.2 * CH + Math.max(0, (H - skyH - 3.2 * CH - N * TH - 40) * 0.45);
  root.World.cardW = cardW;
  setLayout(layout, true);
}
function setLayout(m, snap) {
  layout = m;
  const cardW = root.World.cardW || 520;
  targetOx = m === 'play' ? Math.max(N * TW / 2 + 10, (W - cardW - 24) / 2) : W / 2;
  if (snap) ox = targetOx;
}

/* ---------- characters ---------- */
const parkerPos = () => [4.6, 11.3, topAt(4.6, 11.3)];
const rolfPos = () => [6.1, 12.2, topAt(6.1, 12.2)];
const U = 1.7; // character scale
function drawParker(X, Y) {
  const [x, y, z0] = parkerPos();
  const jp = S.jump > 0 ? Math.sin((1 - S.jump) * Math.PI) * 0.9 : 0;
  const sq = S.jump > 0.85 ? 0.8 : 1, bob = Math.sin(S.t * 3) * 0.03;
  const z = z0 + jp;
  const bx = (dx, dy, dz, sx, sy, sz, c) => box(g, X, Y, x + dx * U, y + dy * U, z + dz * U, sx * U, sy * U, sz * U, c);
  if (S.aura) {
    const [ax, ay] = P(x + 0.2 * U, y + 0.2 * U, z + 0.6 * U, X, Y), r = TW * (1.5 + Math.sin(S.t * 4) * 0.12);
    const gr = g.createRadialGradient(ax, ay, 2, ax, ay, r); gr.addColorStop(0, 'rgba(170,80,255,0.6)'); gr.addColorStop(1, 'rgba(90,0,180,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(ax, ay, r, 0, 7); g.fill();
    for (let i = 0; i < 6; i++) { const a = S.t * 2.2 + i * 1.047; g.fillStyle = i % 2 ? '#c77dff' : '#6a00f4'; g.fillRect(ax + Math.cos(a) * r * 0.75 - 3, ay + Math.sin(a) * r * 0.4 - 3, 6, 6); }
  }
  const [sxp, syp] = P(x + 0.2 * U, y + 0.2 * U, z0, X, Y); g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(sxp, syp, TW * 0.36 * (1 - jp * 0.3), TH * 0.36, 0, 0, 7); g.fill();
  const s = sq;
  bx(0.02, 0.12, 0, 0.14, 0.14, 0.32 * s, '#2a5db0'); bx(0.22, 0.12, 0, 0.14, 0.14, 0.32 * s, '#2a5db0');
  bx(0, 0.08, 0.32 * s + bob, 0.38, 0.24, 0.38 * s, '#ff7a3d');
  bx(-0.1, 0.12, 0.38 * s + bob, 0.1, 0.14, 0.3, '#f2c094'); bx(0.38, 0.12, 0.38 * s + bob, 0.1, 0.14, 0.3, '#f2c094');
  const hz = 0.7 * s + bob;
  bx(0.03, 0.05, hz, 0.32, 0.32, 0.32, '#f2c094');
  bx(0.01, 0.03, hz + 0.26, 0.36, 0.36, 0.1, '#3b2414');
  bx(0.0, 0.02, hz + 0.19, 0.38, 0.38, 0.07, '#e23d3d'); // red bandana, matches the explore hero
  const e1 = P(x + 0.1 * U, y + 0.37 * U, z + (hz + 0.18) * U, X, Y), e2 = P(x + 0.24 * U, y + 0.37 * U, z + (hz + 0.18) * U, X, Y);
  g.fillStyle = '#1b1b2f'; g.fillRect(e1[0] - 2.5, e1[1] - 4, 5, 7); g.fillRect(e2[0] - 2.5, e2[1] - 4, 5, 7);
  if (S.hat) { bx(-0.04, -0.02, hz + 0.36, 0.44, 0.44, 0.08, '#1d1d2c'); bx(0.06, 0.08, hz + 0.44, 0.24, 0.24, 0.14, '#1d1d2c'); bx(0.14, 0.31, hz + 0.47, 0.08, 0.02, 0.08, '#ffd23f'); }
}
function drawRolf(X, Y) {
  const [x, y, z0] = rolfPos();
  const hop = S.rolfPurr > 0 ? Math.abs(Math.sin(S.rolfPurr * 12)) * 0.25 : 0, z = z0 + hop;
  const U = 2.4, look = Math.sin(S.t * 0.8) > 0.6 ? 0.03 : 0;
  const bx = (dx, dy, dz, sx, sy, sz, c) => box(g, X, Y, x + dx * U, y + dy * U, z + dz * U, sx * U, sy * U, sz * U, c);
  const [sx, sy] = P(x + 0.2 * U, y + 0.1 * U, z0, X, Y); g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.ellipse(sx, sy, TW * 0.45, TH * 0.32, 0, 0, 7); g.fill();
  bx(0.4, 0.05, 0.12, 0.06, 0.06, 0.3 + Math.sin(S.t * 5) * 0.05, '#5e5e6a');
  bx(0, 0, 0, 0.42, 0.2, 0.2, '#8a8a96');
  bx(-0.12, -0.01, 0.12, 0.22, 0.22, 0.2, '#9a9aa6');
  bx(-0.11, 0.0, 0.32 + look, 0.06, 0.06, 0.07, '#6e6e7a'); bx(-0.11, 0.14, 0.32 + look, 0.06, 0.06, 0.07, '#6e6e7a');
  const e = P(x - 0.06 * U, y + 0.21 * U, z + 0.24 * U, X, Y), blink = (S.t % 4) < 0.15;
  g.fillStyle = '#9dff6b'; if (blink) { g.fillRect(e[0] - 4, e[1] - 1, 6, 2); g.fillRect(e[0] + 5, e[1] + 1, 6, 2); } else { g.fillRect(e[0] - 4, e[1] - 4, 6, 6); g.fillRect(e[0] + 5, e[1] - 2, 6, 6); }
  g.fillStyle = '#ff9ec7'; g.fillRect(e[0] + 1, e[1] + 6, 4, 3);
  if (S.collar) bx(-0.1, 0.0, 0.1, 0.18, 0.22, 0.04, '#ffd23f');
}
function drawRaft(X, Y) {
  const n = Math.max(1, Math.round(S.raftShow * 8)), bob = Math.sin(S.t * 1.8) * 0.06, sail = S.raftSail;
  const x0 = 1.2 + sail * 2.5, y0 = 12.6 + sail * 4.5;
  for (let i = 0; i < n; i++) box(g, X, Y, x0 + i * 0.27, y0, bob - 0.05, 0.25, 1.9, 0.22, i % 2 ? '#8a5628' : '#a0692f');
  if (n >= 3) box(g, X, Y, x0, y0 + 0.3, bob + 0.17, n * 0.27, 0.12, 0.06, '#6b4a2b');
  if (n >= 3) box(g, X, Y, x0, y0 + 1.5, bob + 0.17, n * 0.27, 0.12, 0.06, '#6b4a2b');
  if (S.raftShow >= 0.99) {
    const mx = x0 + n * 0.135 - 0.06, my = y0 + 0.9;
    box(g, X, Y, mx, my, bob + 0.2, 0.12, 0.12, 2.2, '#5a3a1c');
    const a = P(mx + 0.06, my + 0.06, bob + 2.3, X, Y), b = P(mx + 0.06, my + 0.06, bob + 0.6, X, Y), c2 = P(mx + 0.06, my + 1.0 + Math.sin(S.t * 3) * 0.08, bob + 1.2, X, Y);
    g.fillStyle = '#fff6e0'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(c2[0], c2[1]); g.lineTo(b[0], b[1]); g.closePath(); g.fill();
    g.fillStyle = '#ff7a59'; g.beginPath(); g.arc((a[0] + b[0] + c2[0]) / 3, (a[1] + b[1] + c2[1]) / 3, TW * 0.12, 0, 7); g.fill();
  }
}
function drawMrM(X, Y) {
  const x = 4.4, y = -5.0, bob = Math.sin(S.t * 1.5 + 1) * 0.06, K = 1.6, n = 3 + Math.round(S.mrRaft * 6);
  const b = (dx, dy, dz, sx, sy, sz, c) => box(g, X, Y, x + dx * K, y + dy * K, bob + dz * K, sx * K, sy * K, sz * K, c);
  for (let i = 0; i < n; i++) b(i * 0.26, 0, -0.03, 0.24, 1.4, 0.2, i % 2 ? '#7a5a3a' : '#8e6a44');
  const paddle = Math.sin(S.t * 3) * 0.12;
  b(0.3, 0.5, 0.15, 0.36, 0.22, 0.36, '#3d8bfd'); b(0.33, 0.47, 0.51, 0.3, 0.3, 0.3, '#e9b48a');
  b(0.31, 0.45, 0.75, 0.34, 0.34, 0.08, '#555'); b(0.33, 0.47, 0.83, 0.3, 0.3, 0.06, '#555');
  b(0.64, 0.6 + paddle, 0.2, 0.06, 0.06, 0.7, '#a0692f');
  const mx = n * 0.26 - 0.2; b(mx, 0.2, 0.15, 0.06, 0.06, 0.6 + S.mrRaft * 1.2, '#5a3a1c');
  const f = P(x + (mx + 0.03) * K, y + 0.23 * K, bob + (0.75 + S.mrRaft * 1.2) * K, X, Y), fl = TW * (0.4 + S.mrRaft * 0.8), wv = Math.sin(S.t * 4) * 3;
  g.fillStyle = '#3d8bfd'; g.beginPath(); g.moveTo(f[0], f[1]); g.lineTo(f[0] + fl, f[1] + 6 + wv); g.lineTo(f[0], f[1] + 14 + fl * 0.3); g.fill();
  const t = P(x + 0.5 * K, y + 0.6 * K, bob + 1.55 * K, X, Y);
  g.font = '900 15px "Arial Rounded MT Bold","Avenir Next",system-ui,sans-serif'; g.textAlign = 'center';
  const label = `MR. M · ${Math.round(S.mrRaft * 100)}%`, w = g.measureText(label).width + 16;
  g.fillStyle = 'rgba(8,35,44,.85)'; g.fillRect(t[0] - w / 2, t[1] - 18, w, 22); g.strokeStyle = '#7cc0ff'; g.lineWidth = 2; g.strokeRect(t[0] - w / 2, t[1] - 18, w, 22);
  g.fillStyle = '#7cc0ff'; g.fillText(label, t[0], t[1] - 2);
}

/* ---------- sky + sea ---------- */
const clouds = Array.from({ length: 5 }, (_, i) => ({ x: Math.random(), y: 0.2 + Math.random() * 0.5, s: 0.6 + Math.random() * 0.6, v: 0.004 + Math.random() * 0.006 }));
const stars = Array.from({ length: 60 }, () => [Math.random(), Math.random(), Math.random()]);
function skyColors() {
  const tod = S.tod;
  let top = tod < 0.5 ? lerpHex('#7fc8ff', '#52b6ff', tod * 2) : lerpHex('#52b6ff', '#ff8a5c', (tod - 0.5) * 2);
  let hor = tod < 0.5 ? lerpHex('#ffe3b0', '#c8f0ff', tod * 2) : lerpHex('#c8f0ff', '#ffc27a', (tod - 0.5) * 2);
  let sea1 = '#29c2d1', sea2 = '#0b6f8c';
  top = lerpHex(top, '#0a1240', S.night); hor = lerpHex(hor, '#2b2f6e', S.night);
  sea1 = lerpHex(sea1, '#0f3560', S.night); sea2 = lerpHex(sea2, '#061a33', S.night);
  top = lerpHex(top, '#262a36', S.storm); hor = lerpHex(hor, '#4b5262', S.storm); sea1 = lerpHex(sea1, '#2d4b55', S.storm); sea2 = lerpHex(sea2, '#10232b', S.storm);
  return { top, hor, sea1, sea2 };
}
function drawBackground(X, Y) {
  const C = skyColors();
  let gr = g.createLinearGradient(0, 0, 0, skyH); gr.addColorStop(0, C.top); gr.addColorStop(1, C.hor);
  g.fillStyle = gr; g.fillRect(0, 0, W, skyH + 2);
  gr = g.createLinearGradient(0, skyH, 0, H); gr.addColorStop(0, C.sea1); gr.addColorStop(1, C.sea2);
  g.fillStyle = gr; g.fillRect(0, skyH, W, H - skyH);
  // stars
  if (S.night > 0.05) { g.fillStyle = `rgba(255,255,255,${S.night * 0.9})`; stars.forEach(([sx, sy, tw]) => { const a = 0.5 + Math.sin(S.t * 2 + tw * 9) * 0.5; g.globalAlpha = S.night * a; g.fillRect(sx * W, sy * skyH * 0.95, 2, 2); }); g.globalAlpha = 1; }
  // sun / moon
  const arcW = Math.max(300, ox * 1.6);
  const sx = ox - arcW / 2 + S.tod * arcW, sy = skyH * 0.9 - Math.sin(S.tod * Math.PI) * skyH * 0.6;
  if (S.night < 0.95 && S.storm < 0.9) {
    const a = (1 - S.night) * (1 - S.storm);
    const sg = g.createRadialGradient(sx, sy, 4, sx, sy, 60); sg.addColorStop(0, `rgba(255,240,170,${a})`); sg.addColorStop(1, 'rgba(255,200,80,0)');
    g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, 60, 0, 7); g.fill();
    g.fillStyle = `rgba(255,233,140,${a})`; g.fillRect(sx - 16, sy - 16, 32, 32); g.fillStyle = `rgba(255,250,210,${a})`; g.fillRect(sx - 10, sy - 10, 20, 20);
  }
  if (S.night > 0.1) { const mx = W * 0.12, my = skyH * 0.42; g.globalAlpha = S.night; g.fillStyle = '#f4f1de'; g.fillRect(mx - 14, my - 14, 28, 28); g.fillStyle = C.top; g.fillRect(mx - 4, my - 16, 20, 20); g.globalAlpha = 1; }
  // clouds
  clouds.forEach(c => { c.x += c.v / 60; if (c.x > 1.15) c.x = -0.15;
    const cx = c.x * W, cy = c.y * skyH, s = c.s * 26; g.fillStyle = S.storm > 0.3 ? `rgba(70,76,90,0.9)` : `rgba(255,255,255,${0.85 - S.night * 0.5})`;
    g.fillRect(cx - s * 1.6, cy - s * 0.3, s * 3.2, s * 0.7); g.fillRect(cx - s * 0.9, cy - s * 0.8, s * 1.6, s * 0.6); g.fillRect(cx - s * 0.2, cy - s * 1.1, s * 1.0, s * 0.5); });
  // horizon line shimmer
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, skyH, W, 2);
  // water tiles (animated)
  const t = S.t;
  for (let x = -7; x < N + 7; x++) for (let y = -7; y < N + 7; y++) {
    const land = x >= 0 && y >= 0 && x < N && y < N && T[x][y] > 0; if (land) continue;
    const p = P(x, y, 0, X, Y); if (p[1] < skyH - TH || p[1] > H + TH || p[0] < -TW || p[0] > W + TW) continue;
    const w = Math.sin(t * 1.4 + (x + y) * 0.55) * 0.5 + Math.sin(t * 0.9 + x * 0.8 - y * 0.3) * 0.5;
    let near = 0; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < N && b < N && T[a][b] > 0) near = 1; }
    const alpha = 0.06 + (w + 1) * 0.05 + near * (0.18 + Math.sin(t * 2 + x + y) * 0.08);
    g.fillStyle = near ? `rgba(220,255,250,${alpha})` : `rgba(255,255,255,${alpha * 0.6})`;
    g.beginPath(); g.moveTo(p[0], p[1] + 1); g.lineTo(p[0] + TW / 2 - 1, p[1] + TH / 2); g.lineTo(p[0], p[1] + TH - 1); g.lineTo(p[0] - TW / 2 + 1, p[1] + TH / 2); g.closePath(); g.fill();
  }
}

/* ---------- storm cloud boss ---------- */
function cloudPos() {
  const [rx, ry] = screenOf('raft'), bx = ox - TW * 1.5, by = skyH + CH * 1.2 + Math.sin(S.t * 1.3) * 6 - S.sendHome * 400, a = S.cAttack;
  return [bx + (rx - bx) * 0.22 * a + Math.sin(S.t * 0.7) * 14, by + (ry - by) * 0.22 * a - S.cHurt * 34];
}
function drawStormCloud() {
  if (S.storm < 0.05) return;
  const [cx, cy] = cloudPos(), t = S.t;
  const sc = (0.45 + 0.4 * S.stormHP) * (1 + S.cHeal * 0.3 + S.cAttack * 0.12) * Math.min(1, S.storm * 1.5) * (TW / 50);
  const sq = 1 + Math.sin(t * 2.4) * 0.05 + S.cHurt * 0.12, angry = S.cAttack > 0.2 || S.cCharge > 0.2;
  g.save(); g.translate(cx, cy); g.rotate(Math.sin(t * 1.1) * 0.03 - S.cHurt * 0.12); g.scale(sc / sq, sc * sq); g.globalAlpha = Math.min(1, S.storm * 1.5) * (1 - S.sendHome);
  const dark = lerpHex('#2c2f3e', '#9aa4b8', 1 - S.stormHP), sh = shades(dark);
  // rain curtain under him
  g.fillStyle = 'rgba(150,170,210,0.18)'; for (let i = 0; i < 9; i++) { const x = -130 + i * 32 + ((t * 60 + i * 13) % 20); g.fillRect(x, 50, 6, 70 + (i % 3) * 25 + S.cAttack * 60); }
  // shadow puffs then lit puffs, each breathing on its own
  const puffs = [[-120, 14, 62], [-60, -26, 84], [24, -36, 92], [100, 0, 74], [-10, 26, 96], [150, 30, 50], [-165, 36, 44]];
  puffs.forEach(([x, y, r], i) => { const k = 1 + Math.sin(t * 2 + i * 1.7) * 0.06, dy = Math.sin(t * 1.6 + i) * 5; g.fillStyle = sh[2]; g.fillRect(x - r * k + 8, y + dy - r * 0.6 * k + 10, r * 2 * k, r * 1.2 * k); });
  puffs.forEach(([x, y, r], i) => { const k = 1 + Math.sin(t * 2 + i * 1.7) * 0.06, dy = Math.sin(t * 1.6 + i) * 5; g.fillStyle = i % 2 ? dark : sh[0]; g.fillRect(x - r * k, y + dy - r * 0.6 * k, r * 2 * k, r * 1.2 * k); });
  g.fillStyle = sh[1]; g.fillRect(-150, 30, 300, 26);
  // crackling lightning inside the cloud (always a little, a lot when charging/attacking)
  const crackle = Math.max(S.cCharge, S.cAttack, (t % 2.3) < 0.18 ? 0.6 : 0);
  if (crackle > 0.05) { g.strokeStyle = `rgba(255,240,140,${crackle})`; g.lineWidth = 5; g.beginPath();
    for (let j = 0; j < 3; j++) { let x = -140 + j * 100, y = -40 + hash(j, (t * 8) | 0) * 30; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += 22; y += (hash(k + j * 7, (t * 12) | 0) - 0.5) * 50; g.lineTo(x, y); } } g.stroke(); }
  // heal glow
  if (S.cHeal > 0.02) { g.fillStyle = `rgba(190,120,255,${S.cHeal * 0.45})`; g.fillRect(-170, -100, 340, 190); }
  // face
  const ex = Math.sin(t * 2) * 4;
  if (S.cHurt > 0.35) { // dizzy X eyes
    g.strokeStyle = '#1b1b2f'; g.lineWidth = 8; [[-38, 5], [37, 5]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x - 14, y - 14); g.lineTo(x + 14, y + 14); g.moveTo(x + 14, y - 14); g.lineTo(x - 14, y + 14); g.stroke(); });
    g.fillStyle = '#1b1b2f'; g.fillRect(-16, 32, 32, 22); g.fillStyle = '#ff6f91'; g.fillRect(-8, 44, 16, 10);
  } else {
    g.fillStyle = '#fff'; g.fillRect(-55, -10, 34, 30); g.fillRect(20, -10, 34, 30);
    g.fillStyle = angry ? '#ff4d4d' : '#ffde59'; g.fillRect(-45 + ex, 0, 14, 14); g.fillRect(30 + ex, 0, 14, 14);
    g.fillStyle = '#1b1b2f';
    if (S.stormHP > 0.3 || angry) { const tilt = angry ? 0.5 : 0.35; g.save(); g.translate(-38, -16); g.rotate(tilt); g.fillRect(-22, -4, 44, 9); g.restore(); g.save(); g.translate(37, -16); g.rotate(-tilt); g.fillRect(-22, -4, 44, 9); g.restore(); }
    else { g.fillRect(-58, -22, 40, 7); g.fillRect(18, -22, 40, 7); }
    if (S.cAttack > 0.2) { g.fillRect(-34, 30, 68, 30); g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) g.fillRect(-30 + i * 17, 30, 10, 9); g.fillStyle = '#1b1b2f'; }
    else { g.fillRect(-25, 36, 50, 10); if (S.stormHP > 0.3) { g.fillRect(-32, 44, 10, 8); g.fillRect(22, 44, 10, 8); } else { g.fillRect(-32, 28, 10, 8); g.fillRect(22, 28, 10, 8); } }
  }
  // flash white when hit
  if (S.cHurt > 0.5) { g.fillStyle = `rgba(255,255,255,${(S.cHurt - 0.5) * 1.4})`; puffs.forEach(([x, y, r]) => g.fillRect(x - r, y - r * 0.6, r * 2, r * 1.2)); }
  g.restore();
}
function drawRain() {
  if (S.storm < 0.1) return;
  g.strokeStyle = `rgba(200,220,255,${0.35 * S.storm})`; g.lineWidth = 2; g.beginPath();
  for (let i = 0; i < 140 * S.storm; i++) { const x = (hash(i, 3) * W + S.t * 200 * (0.6 + hash(i, 5))) % (W + 100) - 50, y = (hash(i, 9) * H + S.t * 900 * (0.8 + hash(i, 1) * 0.5)) % H; g.moveTo(x, y); g.lineTo(x - 8, y + 22); }
  g.stroke();
}

/* ---------- particles ---------- */
function burst(x, y, o) {
  o = o || {}; const n = o.n || 24, cols = o.colors || ['#ffd23f', '#ff7a59', '#3fd0c9', '#ffffff'];
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (o.speed || 6) * (0.4 + Math.random());
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 2), life: 1, decay: 0.012 + Math.random() * 0.02, size: (o.size || 7) * (0.6 + Math.random() * 0.8), c: cols[i % cols.length], g: o.grav == null ? 0.25 : o.grav, star: o.star && i % 3 === 0 }); }
}
function text(x, y, str, col, size) { texts.push({ x, y, str, c: col || '#fff', life: 1, size: size || 34 }); }
function drawParts() {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i];
    if (S.freeze <= 0) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= 0.985; p.life -= p.decay; }
    if (p.life <= 0) { parts.splice(i, 1); continue; }
    g.globalAlpha = Math.min(1, p.life * 1.5); g.fillStyle = p.c;
    if (p.star) { g.save(); g.translate(p.x, p.y); g.rotate(p.life * 6); g.fillRect(-p.size / 2, -p.size / 6, p.size, p.size / 3); g.fillRect(-p.size / 6, -p.size / 2, p.size / 3, p.size); g.restore(); }
    else g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
  g.globalAlpha = 1;
  for (let i = texts.length - 1; i >= 0; i--) { const t = texts[i]; t.life -= 0.012; t.y -= 1.1; if (t.life <= 0) { texts.splice(i, 1); continue; }
    g.globalAlpha = Math.min(1, t.life * 2); g.font = `900 ${t.size}px "Arial Rounded MT Bold","Avenir Next",system-ui,sans-serif`; g.textAlign = 'center';
    g.lineWidth = 6; g.strokeStyle = 'rgba(10,30,40,0.85)'; g.strokeText(t.str, t.x, t.y); g.fillStyle = t.c; g.fillText(t.str, t.x, t.y); }
  g.globalAlpha = 1;
}

/* ---------- secret: glint + X ---------- */
let GLINT = [14, 8];
function pickGlint() { const cand = [[14, 8], [13, 12], [14, 6], [12, 13], [13, 10]]; for (const c of cand) if (T[c[0]][c[1]] === 0.4 && !TREES.some(t => t[0] === c[0] && t[1] === c[1])) { GLINT = c; return; } }
function glintScreen() { return P(GLINT[0] + 0.5, GLINT[1] + 0.5, 0.4, ox - cache._X + cache._X, oy); }

/* ---------- main loop ---------- */
let last = performance.now();
function frame(now) {
  if (S.paused) { last = now; requestAnimationFrame(frame); return; }
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (S.freeze > 0) S.freeze = Math.max(0, S.freeze - dt * 1000); else S.t += dt;
  ox += (targetOx - ox) * Math.min(1, dt * 4);
  S.night += ((S.nightT) - S.night) * Math.min(1, dt * 1.5);
  S.storm += (S.stormT - S.storm) * Math.min(1, dt * 1.2);
  S.raftShow += (S.raft - S.raftShow) * Math.min(1, dt * 3);
  if (S.jump > 0) S.jump = Math.max(0, S.jump - dt * 2.4);
  if (S.rolfPurr > 0) S.rolfPurr = Math.max(0, S.rolfPurr - dt);
  if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 2.5);
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 30);
  if (S.rainbow > 0 && S.rainbow < 1) S.rainbow = Math.min(1, S.rainbow + dt * 0.5);
  S.cHurt = Math.max(0, S.cHurt - dt * 1.6); S.cAttack = Math.max(0, S.cAttack - dt * 1.3); S.cHeal = Math.max(0, S.cHeal - dt * 0.7); S.cCharge = Math.max(0, S.cCharge - dt * 0.9);
  if (cacheDirty) buildCache();
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const shx = (Math.random() - 0.5) * S.shake, shy = (Math.random() - 0.5) * S.shake;
  g.save(); g.translate(shx, shy);
  const X = ox, Y = oy;
  drawBackground(X, Y);
  drawMrM(X, Y);
  // raft first (it is in the water, back-left)
  drawRaft(X, Y);
  g.drawImage(cache, X - cache._X, Y - cache._Y);
  // dropping building
  if (S.anim) {
    const p = Math.min(1, (now - S.anim.t0) / 750), lift = p < 1 ? Math.pow(1 - p, 2) * 7 : 0;
    const bx = modelBoxes(S.anim, lift); bx.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]) || a[2] - b[2]); bx.forEach(o => box(g, X, Y, o[0], o[1], o[2], o[3], o[4], o[5], o[6]));
    if (p >= 1) { const [sx, sy] = SLOTS[S.anim.slot]; const sp = P(sx + 1, sy + 1, 0.7, X, Y); burst(sp[0], sp[1], { n: 40, colors: ['#e9c77b', '#ffffff', '#9a6a3a', '#ffd23f'], speed: 7, up: 3 }); S.shake = 14; S.anim = null; cacheDirty = true; root.Sound && Sound.play('build'); }
  }
  // secret
  if (S.glint && !S.xmark) { const p = P(GLINT[0] + 0.5, GLINT[1] + 0.5, 0.4, X, Y), ph = (S.t % 2.4);
    g.fillStyle = `rgba(255,240,170,${0.35 + Math.sin(S.t * 5) * 0.2})`; g.fillRect(p[0] - 9, p[1] - 3, 3, 3); g.fillRect(p[0] + 7, p[1] + 1, 3, 3); g.fillRect(p[0] - 1, p[1] + 5, 3, 3);
    if (ph < 0.7) { const k = Math.sin(ph / 0.7 * Math.PI);
      const gr = g.createRadialGradient(p[0], p[1], 1, p[0], p[1], 22 * k + 1); gr.addColorStop(0, `rgba(255,240,160,${0.7 * k})`); gr.addColorStop(1, 'rgba(255,240,160,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1], 22 * k + 1, 0, 7); g.fill();
      g.fillStyle = `rgba(255,255,230,${k})`; g.fillRect(p[0] - 2.5, p[1] - 18 * k, 5, 36 * k); g.fillRect(p[0] - 18 * k, p[1] - 2.5, 36 * k, 5); } }
  if (S.xmark && !S.dug) { const p = P(GLINT[0] + 0.5, GLINT[1] + 0.5, 0.4, X, Y); g.save(); g.translate(p[0], p[1]); g.scale(1, 0.5); g.rotate(Math.PI / 4); g.fillStyle = '#d7263d'; g.fillRect(-16, -4, 32, 8); g.fillRect(-4, -16, 8, 32); g.restore(); }
  if (S.dug) { const p = P(GLINT[0] + 0.15, GLINT[1] + 0.25, 0.4, X, Y); box(g, X, Y, GLINT[0] + 0.25, GLINT[1] + 0.25, 0.4, 0.5, 0.4, 0.35, '#8a5628'); box(g, X, Y, GLINT[0] + 0.25, GLINT[1] + 0.25, 0.75, 0.5, 0.4, 0.08, '#ffd23f'); }
  drawRolf(X, Y); drawParker(X, Y);
  // night overlay + glows
  const dark = Math.max(S.night * 0.5, S.storm * 0.32);
  if (dark > 0.01) { g.fillStyle = `rgba(6,10,40,${dark})`; g.fillRect(-20, skyH, W + 40, H); }
  if (S.night > 0.05) {
    g.globalCompositeOperation = 'lighter';
    S.built.forEach(b => { if (b.key === 'campfire' || b.key === 'lighthouse') { const [sx, sy] = SLOTS[b.slot]; const p = P(sx + 1, sy + 1, b.key === 'lighthouse' ? 4.4 : 1.4, X, Y), r = TW * (2.6 + Math.sin(S.t * 9) * 0.15);
      const gr = g.createRadialGradient(p[0], p[1], 2, p[0], p[1], r); gr.addColorStop(0, `rgba(255,170,60,${0.55 * S.night})`); gr.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); } });
    if (S.fireflies) for (let i = 0; i < 14; i++) { const fx = X + Math.sin(S.t * 0.7 + i * 2.1) * TW * 5, fy = Y + TH * 7 + Math.cos(S.t * 0.9 + i * 1.3) * TH * 4, a = (Math.sin(S.t * 3 + i) + 1) / 2;
      g.fillStyle = `rgba(220,255,120,${a * S.night})`; g.fillRect(fx - 2, fy - 2, 4, 4); }
    g.globalCompositeOperation = 'source-over';
  }
  drawRain();
  drawStormCloud();
  if (S.zap) { const z = S.zap, p = (now - z.t0) / 380; if (p >= 1) S.zap = null; else {
    const [ax, ay] = screenOf('parker'), [bx, by] = cloudPos(); g.strokeStyle = `rgba(255,240,150,${1 - p})`; g.lineWidth = 14 * (1 - p) + 2; g.beginPath(); g.moveTo(ax, ay - 20); g.lineTo(bx, by); g.stroke();
    g.strokeStyle = `rgba(255,255,255,${1 - p})`; g.lineWidth = 4; g.stroke(); } }
  if (S.bolt) { const b = S.bolt, p = (now - b.t0) / 300; if (p >= 1) S.bolt = null; else { g.strokeStyle = `rgba(255,255,200,${1 - p})`; g.lineWidth = 5; g.beginPath(); let x = b.x0, y = b.y0; g.moveTo(x, y); for (let i = 1; i <= 7; i++) { x = b.x0 + (b.x1 - b.x0) * i / 7 + (i < 7 ? (hash(i, b.seed) - 0.5) * 60 : 0); y = b.y0 + (b.y1 - b.y0) * i / 7; g.lineTo(x, y); } g.stroke(); } }
  if (S.rainbow > 0) { const cx = ox, cy = oy + TH * 6, cols = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93']; g.globalAlpha = 0.55 * S.rainbow; cols.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 12; g.beginPath(); g.arc(cx, cy, TW * 9 - i * 12, Math.PI, Math.PI + Math.PI * S.rainbow); g.stroke(); }); g.globalAlpha = 1; }
  g.restore();
  if (S.flash > 0) { g.fillStyle = `rgba(255,255,255,${S.flash * 0.7})`; g.fillRect(0, 0, W, H); }
  drawParts();
  requestAnimationFrame(frame);
}

function screenOf(what) {
  const X = ox, Y = oy;
  if (what === 'parker') { const [x, y, z] = parkerPos(); return P(x + 0.3, y + 0.3, z + 1.5, X, Y); }
  if (what === 'rolf') { const [x, y, z] = rolfPos(); return P(x + 0.2, y + 0.2, z + 0.6, X, Y); }
  if (what === 'raft') return P(2.2 + S.raftSail * 2.5, 13.5 + S.raftSail * 4.5, 0.3, X, Y);
  if (what === 'mrm') return P(5.4, -4.2, 2.6, X, Y);
  if (what === 'cloud') return cloudPos();
  if (what === 'glint') return P(GLINT[0] + 0.5, GLINT[1] + 0.5, 0.4, X, Y);
  if (what === 'island') return P(8, 8, 1, X, Y);
  if (what === 'slot') return P(8, 8, 1, X, Y);
  return [X, Y];
}

/* ---------- input on the canvas ---------- */
const handlers = {};
function hit(e) {
  const x = e.clientX, y = e.clientY, near = (p, r) => Math.hypot(p[0] - x, p[1] - y) < r;
  if (S.glint && !S.xmark && near(screenOf('glint'), TW * 0.7)) return 'glint';
  if (S.xmark && !S.dug && near(screenOf('glint'), TW * 0.8)) return 'x';
  if (near(screenOf('rolf'), TW * 0.9)) return 'rolf';
  if (near(screenOf('parker'), TW * 0.6)) return 'parker';
  return null;
}
cv.addEventListener('mousemove', e => { cv.style.cursor = hit(e) ? 'pointer' : 'default'; });
cv.addEventListener('click', e => { const h = hit(e); if (h && handlers[h]) handlers[h](); });

root.World = {
  cardW: 520,
  init() { genTerrain(); pickGlint(); resize(); window.addEventListener('resize', resize); requestAnimationFrame(frame); },
  setLayout,
  on(name, fn) { handlers[name] = fn; },
  addBuilding(key) { const idx = S.built.length; const b = { key, slot: idx % SLOTS.length, idx, t0: performance.now() }; S.built.push(b); S.anim = b; cacheDirty = true;
    return P(SLOTS[b.slot][0] + 1, SLOTS[b.slot][1] + 1, 1.5, ox, oy); },
  slotScreen(i) { const s = SLOTS[i % SLOTS.length]; return P(s[0] + 1, s[1] + 1, 1.5, ox, oy); },
  setBuilt(keys) { S.built = keys.map((key, idx) => ({ key, slot: idx, idx })); cacheDirty = true; },
  setRaft(p) { S.raft = Math.max(0, Math.min(1, p)); },
  setTime(tod) { S.tod = tod; },
  setNight(n) { S.nightT = n; },
  setStorm(s) { S.stormT = s; },
  setStormHP(h) { S.stormHP = h; },
  sendHome() { const t0 = performance.now(); const step = () => { S.sendHome = Math.min(1, (performance.now() - t0) / 1800); if (S.sendHome < 1) requestAnimationFrame(step); else { S.stormT = 0; S.storm = 0; } }; step(); S.rainbow = 0.01; },
  sail() { const t0 = performance.now(); const step = () => { S.raftSail = Math.min(1, (performance.now() - t0) / 5000); if (S.raftSail < 1) requestAnimationFrame(step); }; step(); },
  burst, text, screenOf,
  shake(a) { S.shake = Math.max(S.shake, a); },
  hitstop(ms) { S.freeze = ms; },
  flash() { S.flash = 1; },
  jump() { S.jump = 1; },
  purr() { S.rolfPurr = 1.2; },
  zap() { S.zap = { t0: performance.now() }; },
  cloudHurt() { S.cHurt = 1; }, cloudAttack() { S.cAttack = 1; }, cloudHeal() { S.cHeal = 1; }, cloudCharge() { S.cCharge = 1; },
  bolt(target) { const [cx, cy] = cloudPos(), [tx, ty] = screenOf(target || 'raft'); S.bolt = { x0: cx, y0: cy + 30, x1: tx, y1: ty, t0: performance.now(), seed: Math.random() * 99 | 0 }; S.flash = 0.8; },
  pause(v) { S.paused = !!v; },
  set(k, v) { S[k] = v; },
  get(k) { return S[k]; },
  get layout() { return layout; }
};
})(window);
