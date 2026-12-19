/* Castaway Craft: top-down island exploration (movement layer between question encounters). */
(function (root) {
'use strict';
const cv = document.createElement('canvas'); cv.id = 'explore'; cv.className = 'hidden';
document.body.insertBefore(cv, document.getElementById('hud'));
const g = cv.getContext('2d');
const FONT = '"Arial Rounded MT Bold","Avenir Next","Trebuchet MS",system-ui,sans-serif';
let W = 0, H = 0, DPR = 1, TS = 52;
const MW = 44, MH = 30;
const tiles = new Uint8Array(MW * MH), tideD = new Float32Array(MW * MH); // 0 deep, 1 shallow, 2 sand, 3 grass
let mapCv = null;
let active = false, opts = null, raf = 0, last = 0, firstEver = true;
const keys = {}, tapUntil = {};
let E = null; // per-burst state

/* ---------- helpers ---------- */
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const T = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH) ? 0 : tiles[y * MW + x];
const walkable = (px, py) => T(Math.floor(px / TS), Math.floor(py / TS)) >= 2;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pick = (r, a) => a[Math.floor(r() * a.length)];
const pickR = a => a[Math.floor(Math.random() * a.length)];
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * k)))); return `rgb(${c[0]},${c[1]},${c[2]})`; }
function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const SND = n => root.Sound && Sound.play(n);

const THEMES = [
  { grass: '#5fcf5a', grass2: '#4fbf4c', sand: '#f3d98e', trees: 24, rocks: 9, vines: 8, fish: 7, crabs: 5, kings: 0 },
  { grass: '#3fae4f', grass2: '#349a43', sand: '#ecd28a', trees: 34, rocks: 7, vines: 12, fish: 5, crabs: 5, kings: 0 },
  { grass: '#78b85a', grass2: '#6aa64f', sand: '#e3cf98', trees: 18, rocks: 20, vines: 7, fish: 5, crabs: 6, kings: 1 },
  { grass: '#57c98a', grass2: '#48b67a', sand: '#f6dfa0', trees: 22, rocks: 9, vines: 9, fish: 10, crabs: 6, kings: 1 },
  { grass: '#4f9a5c', grass2: '#447f50', sand: '#c9b98a', trees: 20, rocks: 10, vines: 8, fish: 6, crabs: 6, kings: 1 },
];
const GOALS = {
  bench: { name: 'Crafting Bench', icon: '🔨', color: '#ffd23f', lines: ['Bring me 5 things to build with!', 'Wood, stone, rope, fish. Anything!'] },
  trader: { name: 'Tiko the Trader', icon: '🐢', color: '#63e68a', lines: ['Tiko trades fair! Bring 5 things!', 'Shiny raft parts, friend!', 'No crabs allowed in my shop.'] },
  dock: { name: 'Raft Dock', icon: '🛶', color: '#29c2d1', lines: ['Bring 5 things for the raft deck!', 'The storm is coming. Hurry!'] },
};
const LINES = {
  mrSteal: ['Mine! Too slow, Parker!', 'Ooh, that one is for MY raft!', 'Finders keepers!', 'Ha! My mustache is faster!'],
  mrNear: ['Race you to the bench!', 'I will solve it first!', 'Nice hat... oh wait, no hat.', 'Rolf likes ME better.'],
  mrLaugh: ['Ha! Watch the crabs!', 'Swimming lessons, Parker?'],
  crab: ['Clack clack!', 'MY beach!', 'Snip snap!', 'Pinchy time!'],
  king: ['I am KING CLACK!', 'Bow to the claw!'],
  rolf: ['Mrrp!', 'Fish? FISH?!', 'Purrr...', '*sniff sniff*'],
  hero: ['Got it!', 'Easy!', 'One more!', 'Boom!'],
};

/* ---------- map ---------- */
function genMap(seed, theme) {
  const r = rng(seed), cx = MW / 2, cy = MH / 2, rx = MW * 0.43, ry = MH * 0.41;
  const ph = [r() * 9, r() * 9, r() * 9, r() * 9];
  const noise = (x, y) => (Math.sin(x * 0.37 + ph[0]) * Math.cos(y * 0.41 + ph[1]) + Math.sin((x + y) * 0.23 + ph[2]) * 0.6 + Math.cos(x * 0.71 - y * 0.53 + ph[3]) * 0.3) / 1.9;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) + noise(x, y) * 0.11;
    const i = y * MW + x;
    tiles[i] = d > 1.1 ? 0 : d > 1.0 ? 1 : d > 0.8 ? 2 : 3;
    tideD[i] = tiles[i] === 2 && d > 0.85 ? Math.min(1, (d - 0.85) / 0.15) : 0;
  }
  // pre-render the static ground (pixel-block style, darker front faces where the ground steps down)
  mapCv = document.createElement('canvas'); mapCv.width = MW * TS; mapCv.height = MH * TS;
  const m = mapCv.getContext('2d'), p = TS / 8;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const t = T(x, y), X = x * TS, Y = y * TS, h = ((x * 73856093) ^ (y * 19349663)) >>> 0, v = (h % 100) / 100;
    if (t === 0) { m.fillStyle = shade('#1c8fb0', 0.95 + v * 0.08); m.fillRect(X, Y, TS, TS); }
    else if (t === 1) { m.fillStyle = shade('#35c2d6', 0.96 + v * 0.06); m.fillRect(X, Y, TS, TS); }
    else if (t === 2) {
      const wet = tideD[y * MW + x] > 0;
      m.fillStyle = shade(theme.sand, (wet ? 0.84 : 0.95) + v * 0.08); m.fillRect(X, Y, TS, TS);
      if (wet) { m.fillStyle = 'rgba(40,120,140,.12)'; m.fillRect(X, Y + p * 2, TS, p * 0.5); m.fillRect(X + p * 2, Y + p * 5.5, TS - p * 4, p * 0.5); }
      m.fillStyle = 'rgba(160,110,40,.18)'; for (let k = 0; k < 3; k++) { const q = (h >> (k * 5)) & 31; m.fillRect(X + (q % 6) * p + p / 2, Y + ((q >> 2) % 7) * p, p * 0.8, p * 0.8); }
    } else {
      m.fillStyle = (x + y) % 2 ? theme.grass : theme.grass2; m.fillRect(X, Y, TS, TS);
      m.fillStyle = 'rgba(255,255,255,.10)'; m.fillRect(X, Y, TS, p * 0.6);
      m.fillStyle = 'rgba(0,60,0,.18)'; for (let k = 0; k < 3; k++) { const q = (h >> (k * 6)) & 63; m.fillRect(X + (q % 7) * p, Y + ((q >> 3) % 7) * p + p, p * 0.6, p * 1.3); }
      if (v > 0.86) { m.fillStyle = v > 0.93 ? '#ff6f91' : '#ffd23f'; m.fillRect(X + 3 * p, Y + 3 * p, p * 1.2, p * 1.2); m.fillStyle = '#fff'; m.fillRect(X + 3.3 * p, Y + 3.3 * p, p * 0.5, p * 0.5); }
    }
    // block edges: show a darker "side" where the tile below is lower
    const below = T(x, y + 1);
    if (t >= 2 && below < t) { m.fillStyle = t === 3 ? '#7a5230' : shade(theme.sand, 0.72); m.fillRect(X, Y + TS - p * 1.6, TS, p * 1.6); if (t === 3) { m.fillStyle = 'rgba(0,0,0,.15)'; m.fillRect(X, Y + TS - p * 0.5, TS, p * 0.5); } }
    if (t === 1 && T(x, y - 1) >= 2) { m.fillStyle = 'rgba(255,255,255,.55)'; m.fillRect(X, Y, TS, p * 0.7); }
  }
}

/* ---------- entities ---------- */
function freeTile(r, pred, avoid, minD) {
  for (let k = 0; k < 400; k++) {
    const x = 1 + Math.floor(r() * (MW - 2)), y = 1 + Math.floor(r() * (MH - 2));
    if (!pred(T(x, y), x, y)) continue;
    const c = { x: (x + 0.5) * TS, y: (y + 0.5) * TS };
    if (avoid.every(a => dist(a, c) > (a.rad || minD) * TS)) return c;
  }
  return null;
}
function build(o) {
  const theme = THEMES[Math.min(o.day, 4)], seed = o.day * 101 + (o.goal === 'trader' ? 7 : o.goal === 'dock' ? 13 : 1) + o.visit * 17;
  genMap(seed, theme);
  const r = rng(seed + 5);
  const ents = [];
  const row = Math.floor(MH / 2);
  const findX = (from, dir, y) => { for (let x = from; x > 0 && x < MW - 1; x += dir) if (T(x, y) === 3 && T(x + dir * 2, y) === 3) return x; return from; };
  const sx = findX(3, 1, row), gx = findX(MW - 4, -1, row + 2);
  const spawn = { x: (sx + 1.5) * TS, y: (row + 0.5) * TS, rad: 3 };
  const goal = { kind: 'goal', type: o.goal, x: (gx - 0.5) * TS, y: (row + 2.5) * TS, solid: false, rad: 3, bob: 0 };
  ents.push(goal);
  const avoid = [spawn, goal];
  const place = (n, pred, mk, minD) => { for (let i = 0; i < n; i++) { const c = freeTile(r, pred, avoid, minD); if (!c) continue; const e = mk(c); e.rad = e.solid ? 1.25 : 0.9; ents.push(e); avoid.push(e); } };
  place(theme.trees, t => t === 3, c => ({ kind: 'res', res: 'wood', sprite: r() < 0.5 ? 'palm' : 'oak', x: c.x, y: c.y, hp: 3, max: 3, solid: true, wob: 0 }), 1.3);
  place(theme.rocks, t => t >= 2, c => ({ kind: 'res', res: 'stone', sprite: 'rock', x: c.x, y: c.y, hp: 3, max: 3, solid: true, wob: 0, ore: r() < 0.3 }), 1.3);
  place(theme.vines, t => t === 3, c => ({ kind: 'res', res: 'rope', sprite: 'vine', x: c.x, y: c.y, hp: 1, max: 1, solid: false, wob: 0 }), 1.3);
  place(theme.fish, (t, x, y) => t === 2 && tideD[y * MW + x] > 0.3, c => ({ kind: 'res', res: 'food', sprite: 'fish', x: c.x, y: c.y, hp: 1, max: 1, solid: false, wob: 0, ph: r() * 6 }), 1.3);
  place(12, t => t >= 2, c => ({ kind: 'gem', x: c.x, y: c.y, ph: r() * 6 }), 1);
  // hidden chest: far corner, tucked behind trees (Rolf sniffs it out)
  const chestC = freeTile(r, (t, x, y) => t === 3 && y < MH * 0.35 && Math.abs(x - MW / 2) > 6, avoid, 1.1) || freeTile(r, t => t === 3, avoid, 1.1);
  if (chestC) { const ch = { kind: 'chest', x: chestC.x, y: chestC.y, rad: 1 }; ents.push(ch); avoid.push(ch); for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4; ents.push({ kind: 'res', res: 'wood', sprite: 'oak', x: ch.x + Math.cos(a) * TS * 1.3, y: ch.y + Math.sin(a) * TS * 1.15 + TS * 0.4, hp: 3, max: 3, solid: true, wob: 0 }); } }
  // checkpoints along the way
  [0.36, 0.68].forEach(f => { const x = spawn.x + (goal.x - spawn.x) * f, y = (Math.floor((spawn.y + (goal.y - spawn.y) * f) / TS) - 2.5) * TS; const c = { kind: 'flag', x, y: walkable(x, y) ? y : spawn.y - TS * 2, on: false, rad: 1 };
    ents.push(c); });
  // crabs (patrol sideways); King Clack on later days
  for (let i = 0; i < theme.crabs + theme.kings; i++) {
    const king = i >= theme.crabs;
    const c = freeTile(r, t => t >= 2, [spawn, { x: spawn.x, y: spawn.y, rad: 5 }, goal], 2); if (!c) continue;
    ents.push({ kind: 'crab', king, x: c.x, y: c.y, x0: c.x - TS * (2 + r() * 2), x1: c.x + TS * (2 + r() * 2), dir: r() < 0.5 ? -1 : 1, sp: TS * (king ? 1.4 : 1.9 + r() * 1.3), ph: r() * 6, snap: 0, talkT: 3 + r() * 8 });
  }
  const mr = { kind: 'mr', x: spawn.x + TS * 1.5, y: spawn.y - TS * 3, tgt: null, work: 0, steals: 0, talkT: 6, delay: 7, face: 1, ph: 0, idle: 0 };
  if (!walkable(mr.x, mr.y)) { mr.x = spawn.x; mr.y = spawn.y - TS; }
  ents.push(mr);
  const rolf = { kind: 'rolf', x: spawn.x - TS, y: spawn.y + TS * 0.6, face: 1, ph: 0, talkT: 8, sniffed: false };
  ents.push(rolf);
  const hero = { kind: 'hero', x: spawn.x, y: spawn.y, vx: 0, vy: 0, face: 'down', flip: 1, jump: 0, jz: 0, inv: 0, expr: 'idle', exprT: 0, ph: 0, sq: 1, chopCD: 0, moved: 0, stepT: 0 };
  ents.push(hero);
  return { ents, hero, mr, rolf, goal, spawn, checkpoint: { x: spawn.x, y: spawn.y }, cam: { x: spawn.x, y: spawn.y }, theme,
    t: 0, got: 0, need: 5, unlocked: false, done: false, doneT: 0, tide: 0, tideT: 3, parts: [], texts: [], bubbles: [], shake: 0, flash: 0, fade: 0, fadeTo: null,
    tut: firstEver ? 1 : 0, tutT: 0, goalTalkT: 0, storm: o.day >= 4 };
}

/* ---------- bubbles / particles ---------- */
function say(ent, text, ms, col) { E.bubbles = E.bubbles.filter(b => b.ent !== ent); E.bubbles.push({ ent, text, life: (ms || 2200) / 1000, max: (ms || 2200) / 1000, col: col || '#3d8bfd' }); }
function burst(x, y, n, cols, sp, up) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = (0.4 + Math.random()) * (sp || 4); E.parts.push({ x, y, vx: Math.cos(a) * s * 60, vy: Math.sin(a) * s * 60 - (up || 2) * 60, life: 0.6 + Math.random() * 0.5, c: cols[i % cols.length], s: TS / 10 * (0.6 + Math.random() * 0.8) }); } }
function floatText(x, y, str, col) { E.texts.push({ x, y, str, c: col || '#ffd23f', life: 1.1 }); }

/* ---------- input ---------- */
const MAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
window.addEventListener('keydown', e => {
  if (!active || (e.target && e.target.tagName === 'INPUT')) return;
  const k = MAP[e.code] || MAP[e.key];
  if (k) { keys[k] = true; tapUntil[k] = performance.now() + 140; e.preventDefault(); }
  if (e.code === 'Space' || e.key === ' ') { e.preventDefault(); if (!paused()) jump(); }
});
window.addEventListener('keyup', e => { const k = MAP[e.code] || MAP[e.key]; if (k) keys[k] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const held = k => keys[k] || performance.now() < (tapUntil[k] || 0);
const paused = () => !E || (opts && opts.isPaused && opts.isPaused());

function jump() { const h = E.hero; if (h.jump > 0 || E.done) return; h.jump = 1; h.sq = 1.25; SND('jump'); }

/* ---------- collisions ---------- */
const HR = () => TS * 0.27;
function blockedAt(x, y, self) {
  const r = HR();
  if (!walkable(x - r, y - r * 0.3) || !walkable(x + r, y - r * 0.3) || !walkable(x - r, y + r * 0.6) || !walkable(x + r, y + r * 0.6)) return { water: true };
  for (const e of E.ents) if (e.solid && e.hp > 0 && e !== self) { const dx = e.x - x, dy = (e.y - TS * 0.1) - y; if (dx * dx + dy * dy < (TS * 0.36 + r) * (TS * 0.36 + r)) return e; }
  return null;
}

/* ---------- update ---------- */
function update(dt) {
  E.t += dt; const h = E.hero;
  // input
  let ix = (held('r') ? 1 : 0) - (held('l') ? 1 : 0), iy = (held('d') ? 1 : 0) - (held('u') ? 1 : 0);
  if (E.done || E.fade > 0) { ix = 0; iy = 0; }
  const il = Math.hypot(ix, iy) || 1; ix /= il; iy /= il;
  const sp = TS * 5.6;
  h.vx += (ix * sp - h.vx) * Math.min(1, dt * 14); h.vy += (iy * sp - h.vy) * Math.min(1, dt * 14);
  if (ix || iy) { if (Math.abs(ix) > Math.abs(iy) * 0.9) { h.face = 'side'; h.flip = ix > 0 ? 1 : -1; } else h.face = iy < 0 ? 'up' : 'down'; }
  const moving = Math.hypot(h.vx, h.vy) > TS * 0.6;
  if (moving) { h.ph += dt * 13; h.moved += dt; h.stepT -= dt; if (h.stepT <= 0 && h.jump === 0) { h.stepT = 0.26; SND('step'); if (Math.random() < 0.5) E.parts.push({ x: h.x + (Math.random() - 0.5) * TS * 0.3, y: h.y + TS * 0.2, vx: -h.vx * 0.1, vy: -20, life: 0.4, c: T(Math.floor(h.x / TS), Math.floor(h.y / TS)) === 3 ? '#cfeeb0' : '#fff1c8', s: TS / 12 }); } }
  h.chopCD = Math.max(0, h.chopCD - dt);
  // move per axis, chop what we bump into
  const tryMove = (nx, ny) => { const b = blockedAt(nx, ny, h); if (!b) { h.x = nx; h.y = ny; return; } if (b.kind === 'res' && h.chopCD === 0) chop(b); };
  tryMove(h.x + h.vx * dt, h.y); tryMove(h.x, h.y + h.vy * dt);
  // jump
  if (h.jump > 0) { h.jump = Math.max(0, h.jump - dt / 0.55); h.jz = Math.sin((1 - h.jump) * Math.PI) * TS * 0.75; if (h.jump === 0) { h.sq = 0.7; h.jz = 0; burst(h.x, h.y + TS * 0.2, 6, ['#fff1c8', '#ffffff'], 1.5, 0.5); } }
  h.sq += (1 - h.sq) * Math.min(1, dt * 10);
  h.inv = Math.max(0, h.inv - dt);
  if (h.exprT > 0) { h.exprT -= dt; if (h.exprT <= 0) h.expr = 'idle'; }
  // tutorial
  if (E.tut === 1 && h.moved > 1.0) { E.tut = 2; E.tutT = 5; }
  if (E.tut === 2) { E.tutT -= dt; if (E.tutT <= 0) E.tut = 0; }
  // pickups, flags, goal
  for (const e of E.ents) {
    if (e.gone) continue;
    const d = dist(e, h);
    if (e.kind === 'res' && !e.solid && e.hp > 0 && d < TS * 0.6) { e.hp = 0; collect(e); }
    else if (e.kind === 'gem' && d < TS * 0.55) { e.gone = true; SND('coin'); burst(e.x, e.y, 10, ['#9ff3ff', '#ffffff', '#4fb3ff'], 2.5); floatText(e.x, e.y - TS * 0.4, '+1 💎', '#9ff3ff'); opts.onGem && opts.onGem(); }
    else if (e.kind === 'chest' && !e.open && d < TS * 0.7) { e.open = true; SND('build'); E.shake = 10; E.flash = 0.5; burst(e.x, e.y - TS * 0.3, 40, ['#ffd23f', '#fff6a0', '#ffffff', '#ff7a59'], 5, 3); floatText(e.x, e.y - TS, 'SECRET CHEST!', '#ffd23f'); say(h, 'Treasure!!', 1800, '#ffd23f'); h.expr = 'wow'; h.exprT = 1.5; say(E.rolf, 'Mrrow! Told you!', 2000, '#ff6f91'); opts.onChest && opts.onChest(); }
    else if (e.kind === 'flag' && !e.on && d < TS * 0.8) { e.on = true; E.checkpoint = { x: e.x + TS * 0.6, y: e.y + TS * 0.3 }; SND('correct'); burst(e.x, e.y - TS * 0.6, 18, ['#63e68a', '#ffffff', '#ffd23f'], 3); floatText(e.x, e.y - TS, 'CHECKPOINT', '#63e68a'); }
    else if (e.kind === 'goal' && d < TS * 1.05 && !E.done) {
      if (E.got >= E.need || E.unlocked) finish();
      else if (E.goalTalkT <= 0) { E.goalTalkT = 2.5; say(e, `Bring me ${E.need - E.got} more thing${E.need - E.got === 1 ? '' : 's'}!`, 2200, GOALS[e.type].color); SND('wrong'); }
    }
  }
  E.goalTalkT -= dt;
  if (!E.unlocked && (E.got >= E.need || E.t > 35)) { E.unlocked = true; SND('loot'); say(E.goal, E.got >= E.need ? 'That is enough! Come over!' : 'Okay okay, come on over!', 2600, GOALS[E.goal.type].color); }
  const dcy = E.decoy && E.t < E.decoy.until ? E.decoy : null;
  if (E.decoy && !dcy) { E.ents = E.ents.filter(e => e !== E.decoy); E.decoy = null; h.inv = Math.max(h.inv, 1.2); } // decoy over: short grace, then back to normal
  if (dcy) h.inv = Math.max(h.inv, 0.3); // tide + crabs are distracted: harmless to Parker
  // crabs
  for (const c of E.ents) if (c.kind === 'crab') {
    if (dcy) { const dd = dcy.x - c.x; if (Math.abs(dd) > TS * 0.4) { c.dir = dd > 0 ? 1 : -1; const dx2 = c.x + c.dir * c.sp * 1.3 * dt; if (walkable(dx2 + c.dir * TS * 0.4, c.y)) c.x = dx2; } if (!c.qq || E.t > c.qq) { c.qq = E.t + 1.6; say(c, '?', 1500, '#ff5a4f'); } }
    else {
    if (c.x < c.x0 || c.x > c.x1) { c.dir = c.x < c.x0 ? 1 : -1; const bx = c.x + c.dir * c.sp * dt; if (walkable(bx + c.dir * TS * 0.4, c.y)) c.x = bx; } // back to the patrol after a decoy
    else {
    const nx = c.x + c.dir * c.sp * dt;
    if (nx < c.x0 || nx > c.x1 || !walkable(nx + c.dir * TS * 0.4, c.y)) c.dir *= -1; else c.x = nx;
    }
    }
    c.ph += dt * 10; c.snap = Math.max(0, c.snap - dt);
    c.talkT -= dt; if (c.talkT <= 0) { c.talkT = 7 + Math.random() * 9; if (dist(c, h) < TS * 7) say(c, pickR(c.king ? LINES.king : LINES.crab), 1600, '#ff5a4f'); }
    const hitR = TS * (c.king ? 0.75 : 0.5);
    if (!dcy && h.inv === 0 && h.jz < TS * 0.25 && !E.done && Math.abs(c.x - h.x) < hitR && Math.abs(c.y - h.y) < hitR * 0.8) pinch(c);
  }
  // tide: calm -> warning -> flood -> ebb
  E.tideT -= dt;
  const cyc = 12, ph = E.t < 4.5 ? 0 : (E.t - 4.5) % cyc; // first tide warning ~12 s in
  E.tidePhase = ph < 7.5 ? 'calm' : ph < 9 ? 'warn' : 'flood';
  const target = E.tidePhase === 'flood' ? (ph < 10.8 ? 1 : 0) : 0;
  E.tide += (target - E.tide) * Math.min(1, dt * (target ? 2.2 : 1.4));
  if (E.tidePhase === 'warn' && !E.warned) { E.warned = true; SND('whoosh'); }
  if (E.tidePhase === 'calm') E.warned = false;
  { const i = Math.floor(h.y / TS) * MW + Math.floor(h.x / TS); if (tideD[i] > 0 && tideD[i] > 1 - E.tide && h.inv === 0 && !E.done && E.fade === 0) washed(); }
  // Mr. Mudabbir: races you for resources (max 3 steals)
  const mr = E.mr; mr.ph += dt * 9; mr.talkT -= dt;
  mr.delay -= dt;
  if (dcy) { const dx = dcy.x - mr.x, dy = dcy.y - mr.y, d = Math.hypot(dx, dy); mr.tgt = null; mr.work = 0; mr.idle = 1; if (d > TS * 1.2) { const k = TS * 1.4 * dt / d; if (walkable(mr.x + dx * k, mr.y + dy * k)) { mr.x += dx * k; mr.y += dy * k; } mr.idle = 0; } mr.face = dx > 0 ? 1 : -1; if (!mr.qq || E.t > mr.qq) { mr.qq = E.t + 1.6; say(mr, '? ooh, shiny!', 1500, '#3d8bfd'); } } else
  if (!mr.tgt || mr.tgt.hp <= 0) { mr.tgt = null; if (mr.steals < 3 && mr.delay <= 0) { let best = null, bd = 1e9; for (const e of E.ents) if (e.kind === 'res' && e.hp > 0 && e.sprite !== 'fish') { const d = dist(e, mr), dh = dist(e, h); if (dh > TS * 5 && d < bd) { bd = d; best = e; } } mr.tgt = best; mr.work = 0; } }
  if (mr.tgt) {
    const dx = mr.tgt.x - mr.x, dy = mr.tgt.y + TS * 0.55 - mr.y, d = Math.hypot(dx, dy);
    if (d > TS * 0.3) { const s = TS * 2.4 * dt / d, nx = mr.x + dx * s, ny = mr.y + dy * s; if (walkable(nx, ny)) { mr.x = nx; mr.y = ny; } else mr.tgt = null; mr.face = dx > 0 ? 1 : -1; mr.idle = 0; }
    else { mr.work += dt; mr.idle = 1; if (mr.work > 1.6) { mr.tgt.hp = 0; mr.tgt.gone = true; mr.steals++; burst(mr.tgt.x, mr.tgt.y, 14, ['#7cc0ff', '#ffffff'], 3); say(mr, pickR(LINES.mrSteal), 2000); SND('wrong'); opts.onMrSteal && opts.onMrSteal(); mr.tgt = null; } }
  } else mr.idle = 1;
  if (mr.talkT <= 0) { mr.talkT = 9 + Math.random() * 6; if (dist(mr, h) < TS * 6) say(mr, pickR(LINES.mrNear), 2200); }
  // Rolf follows, and sniffs out the secret chest
  const rf = E.rolf, hv = Math.hypot(h.vx, h.vy), tx = hv > TS ? h.x - h.vx / hv * TS * 1.1 : h.x - TS * 0.95, ty = hv > TS ? h.y - h.vy / hv * TS * 0.8 + TS * 0.25 : h.y + TS * 0.3;
  const rdx = tx - rf.x, rdy = ty - rf.y, rd = Math.hypot(rdx, rdy);
  if (rd > TS * 0.5) { const s = Math.min(rd, TS * 6.2 * dt) / rd; rf.x += rdx * s; rf.y += rdy * s; rf.ph += dt * 14; if (Math.abs(rdx) > 2) rf.face = rdx > 0 ? 1 : -1; }
  rf.talkT -= dt;
  const chest = E.ents.find(e => e.kind === 'chest');
  if (chest && !chest.open && !rf.sniffed && dist(chest, h) < TS * 7) { rf.sniffed = true; say(rf, 'Mrrow? Something shiny in the trees!', 2600, '#ff6f91'); SND('meow'); }
  else if (rf.talkT <= 0) { rf.talkT = 12 + Math.random() * 8; say(rf, pickR(LINES.rolf), 1500, '#ff6f91'); }
  // fade (washed back)
  if (E.fade > 0) { E.fade -= dt; if (E.fadeTo && E.fade < 0.35) { h.x = E.fadeTo.x; h.y = E.fadeTo.y; E.fadeTo = null; } if (E.fade <= 0) E.fade = 0; }
  // particles etc.
  for (const p of E.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 600 * dt * (TS / 52); }
  E.parts = E.parts.filter(p => p.life > 0);
  for (const t of E.texts) { t.life -= dt; t.y -= dt * TS * 1.2; }
  E.texts = E.texts.filter(t => t.life > 0);
  for (const b of E.bubbles) b.life -= dt;
  E.bubbles = E.bubbles.filter(b => b.life > 0);
  for (const e of E.ents) if (e.wob > 0) e.wob = Math.max(0, e.wob - dt * 4);
  E.shake = Math.max(0, E.shake - dt * 30); E.flash = Math.max(0, E.flash - dt * 2);
  // camera
  const cx = Math.max(W / 2, Math.min(MW * TS - W / 2, h.x)), cy = Math.max(H / 2, Math.min(MH * TS - H / 2, h.y));
  E.cam.x += (cx - E.cam.x) * Math.min(1, dt * 6); E.cam.y += (cy - E.cam.y) * Math.min(1, dt * 6);
  if (E.done) { E.doneT += dt; if (E.doneT > 1.3 && !E.fired) { E.fired = true; const cb = opts.onDone; stop(); cb && cb(); } }
}
function chop(e) {
  const h = E.hero; h.chopCD = 0.2; e.hp--; e.wob = 1; E.shake = Math.max(E.shake, 3); SND('chop');
  burst(e.x, e.y - TS * 0.3, 6, e.res === 'wood' ? ['#8a5628', '#c08a4a', '#4fbf4c'] : ['#9aa4b8', '#d9dde6', '#6b7488'], 2.5);
  if (e.hp <= 0) collect(e);
}
function collect(e) {
  const h = E.hero; e.gone = true; E.got++;
  const icon = { wood: '🪵', stone: '🪨', rope: '🧵', food: '🐟' }[e.res];
  SND('pop'); burst(e.x, e.y - TS * 0.3, 16, ['#ffd23f', '#ffffff', e.res === 'wood' ? '#8a5628' : e.res === 'stone' ? '#9aa4b8' : e.res === 'rope' ? '#d9b46a' : '#4fb3ff'], 3.5, 2.5);
  floatText(e.x, e.y - TS * 0.6, '+1 ' + icon);
  h.expr = 'happy'; h.exprT = 0.9; h.sq = 1.2;
  if (Math.random() < 0.25) say(h, pickR(LINES.hero), 1200, '#ff7a3d');
  opts.onCollect && opts.onCollect(e.res);
}
function pinch(c) {
  const h = E.hero; h.inv = 1.4; h.expr = 'ouch'; h.exprT = 1.2; c.snap = 0.4; E.shake = 12; E.flash = 0.25; SND('pinch');
  const dx = h.x - c.x, dy = h.y - c.y, d = Math.hypot(dx, dy) || 1;
  for (let k = 0; k < 8; k++) { const nx = h.x + dx / d * TS * 0.25, ny = h.y + dy / d * TS * 0.25; if (blockedAt(nx, ny, h)) break; h.x = nx; h.y = ny; }
  burst(h.x, h.y - TS * 0.5, 12, ['#ff6b6b', '#ffffff'], 3);
  say(h, 'OW! Crab!', 1300, '#ff7a3d'); if (dist(E.mr, h) < TS * 8 && Math.random() < 0.6) setTimeout(() => E && say(E.mr, LINES.mrLaugh[0], 1800), 500);
  const lost = opts.onHit ? opts.onHit() : null; if (lost) floatText(h.x, h.y - TS, '-1 ' + lost, '#ff9b9b');
}
function washed() {
  const h = E.hero; h.inv = 2; h.expr = 'ouch'; h.exprT = 1.6; E.fade = 0.9; E.fadeTo = { x: E.checkpoint.x, y: E.checkpoint.y }; SND('splash');
  burst(h.x, h.y - TS * 0.3, 24, ['#ffffff', '#9ff3ff', '#29c2d1'], 4, 3);
  say(h, 'Blub! Washed back!', 1600, '#ff7a3d'); if (Math.random() < 0.5) setTimeout(() => E && say(E.mr, LINES.mrLaugh[1], 1800), 900);
}
function finish() {
  E.done = true; const h = E.hero; h.jump = 1; h.expr = 'wow'; h.exprT = 2; SND('fanfare'); E.flash = 0.4;
  burst(E.goal.x, E.goal.y - TS * 0.6, 40, ['#ffd23f', '#ffffff', '#ff7a59', '#63e68a'], 5, 3);
  say(E.goal, E.goal.type === 'trader' ? 'Deal! Show me your math!' : E.goal.type === 'dock' ? 'Let\'s finish this raft!' : 'Time to craft!', 1500, GOALS[E.goal.type].color);
}

/* ---------- drawing: characters ---------- */
function px(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h)); }
function shadow(x, y, w, a) { g.fillStyle = `rgba(0,0,0,${a || 0.25})`; g.beginPath(); g.ellipse(x, y, w, w * 0.38, 0, 0, 6.283); g.fill(); }
function drawHero(h) {
  const p = TS / 16, x = h.x, y = h.y, blink = (E.t % 3.2) < 0.12, run = Math.hypot(h.vx, h.vy) > TS * 0.6 && h.jz === 0;
  const sw = run ? Math.sin(h.ph) : 0, bob = run ? Math.abs(Math.cos(h.ph)) * p : Math.sin(E.t * 3) * p * 0.4;
  shadow(x, y + p * 2, p * 5.5 * (1 - h.jz / TS * 0.4), 0.28);
  if (h.inv > 0 && Math.floor(h.inv * 14) % 2 === 0 && h.expr === 'ouch') return;
  g.save(); g.translate(x, y + p * 2 - h.jz); g.scale((2 - h.sq) * (h.face === 'side' ? h.flip : 1), h.sq); g.translate(0, -bob);
  // aura upgrade
  if (opts.aura) { g.globalAlpha = 0.45 + Math.sin(E.t * 5) * 0.15; g.fillStyle = '#a050ff'; g.beginPath(); g.arc(0, -p * 9, p * 10, 0, 6.283); g.fill(); g.globalAlpha = 1; }
  // legs
  const legC = '#2a5db0';
  if (h.face === 'side') { px(-p * 2 + sw * p * 2.5, -p * 4, p * 2.5, p * 4, legC); px(-p * 0.5 - sw * p * 2.5, -p * 4, p * 2.5, p * 4, shade('#2a5db0', 0.8)); px(-p * 2 + sw * p * 2.5, -p * 1, p * 3, p, '#3a2a1a'); px(-p * 0.5 - sw * p * 2.5, -p, p * 3, p, '#3a2a1a'); }
  else { px(-p * 3, -p * 4 - Math.max(0, sw) * p, p * 2.6, p * 4, legC); px(p * 0.4, -p * 4 - Math.max(0, -sw) * p, p * 2.6, p * 4, legC); px(-p * 3, -p - Math.max(0, sw) * p, p * 2.6, p, '#3a2a1a'); px(p * 0.4, -p - Math.max(0, -sw) * p, p * 2.6, p, '#3a2a1a'); }
  // body (orange tee with a stripe)
  px(-p * 3.6, -p * 9.5, p * 7.2, p * 5.8, '#ff7a3d'); px(-p * 3.6, -p * 7.2, p * 7.2, p * 1.1, '#ffd23f'); px(-p * 3.6, -p * 4.4, p * 7.2, p * 0.7, shade('#ff7a3d', 0.75));
  // arms
  if (h.face === 'side') px(-p * 1 - sw * p * 2, -p * 9, p * 2, p * 5, '#f2c094');
  else { px(-p * 5.2, -p * 9.2 + sw * p, p * 1.8, p * 4.6, '#f2c094'); px(p * 3.4, -p * 9.2 - sw * p, p * 1.8, p * 4.6, '#f2c094'); }
  // head
  const hy = -p * 17.5;
  px(-p * 4.5, hy, p * 9, p * 8.2, '#f2c094'); px(-p * 4.5, hy + p * 7.4, p * 9, p * 0.8, shade('#f2c094', 0.85));
  // hair + red bandana
  px(-p * 4.9, hy - p * 1.2, p * 9.8, p * 2.6, '#4a2c16'); px(-p * 2, hy - p * 2.2, p * 3, p * 1.2, '#4a2c16');
  px(-p * 4.9, hy + p * 1.2, p * 9.8, p * 1.1, '#e23d3d');
  if (h.face === 'side') { px(-p * 6.2, hy + p * 1.4, p * 1.6, p * 0.9, '#e23d3d'); px(-p * 7, hy + p * 2.1, p * 1.4, p * 0.9, '#e23d3d'); }
  if (h.face === 'up') { px(-p * 4.9, hy + p * 2.3, p * 9.8, p * 4.5, '#4a2c16'); px(-p * 0.8, hy + p * 1.6, p * 1.6, p * 2.2, '#e23d3d'); }
  else {
    const ex = h.face === 'side' ? [p * 1.4] : [-p * 2.4, p * 1.2], ey = hy + p * 3.4;
    for (const e of ex) {
      if (h.expr === 'ouch') { px(e, ey + p * 0.6, p * 1.6, p * 0.6, '#1b1b2f'); px(e + p * 0.5, ey + p * 0.1, p * 0.6, p * 1.6, '#1b1b2f'); }
      else if (blink) px(e, ey + p * 0.9, p * 1.4, p * 0.5, '#1b1b2f');
      else if (h.expr === 'happy') { px(e, ey + p * 0.6, p * 0.5, p * 0.5, '#1b1b2f'); px(e + p * 0.5, ey + p * 0.1, p * 0.6, p * 0.5, '#1b1b2f'); px(e + p * 1.1, ey + p * 0.6, p * 0.5, p * 0.5, '#1b1b2f'); }
      else { px(e, ey, p * 1.4, p * 1.8, '#1b1b2f'); px(e + p * 0.2, ey + p * 0.2, p * 0.5, p * 0.5, '#ffffff'); }
    }
    const mx = h.face === 'side' ? p * 1.6 : -p * 1, my = hy + p * 6;
    if (h.expr === 'ouch' || h.expr === 'wow') px(mx + p * 0.4, my - p * 0.3, p * 1.4, p * 1.4, '#7a2a18');
    else if (h.expr === 'happy') { px(mx - p * 0.4, my - p * 0.4, p * 2.8, p * 1.1, '#7a2a18'); px(mx, my - p * 0.4, p * 2, p * 0.5, '#ffffff'); }
    else px(mx, my, p * 2, p * 0.6, '#7a2a18');
    if (h.face !== 'side') { g.fillStyle = 'rgba(255,120,120,.45)'; g.fillRect(-p * 4, hy + p * 5.2, p * 1.4, p * 0.8); g.fillRect(p * 2.6, hy + p * 5.2, p * 1.4, p * 0.8); }
  }
  if (opts.hat) { px(-p * 5.5, hy - p * 2.4, p * 11, p * 1.4, '#1d1d2c'); px(-p * 3, hy - p * 5, p * 6, p * 2.8, '#1d1d2c'); px(-p * 0.6, hy - p * 4.4, p * 1.2, p * 1.2, '#ffd23f'); }
  g.restore();
}
function drawMr(m) {
  const p = TS / 16, x = m.x, y = m.y, walk = !m.idle, sw = walk ? Math.sin(m.ph) : 0, work = m.idle && m.tgt ? Math.sin(E.t * 18) * p : 0;
  shadow(x, y + p * 2, p * 5.5, 0.25);
  g.save(); g.translate(x, y + p * 2); g.scale(m.face, 1);
  px(-p * 3, -p * 4 - Math.max(0, sw) * p, p * 2.6, p * 4, '#3b3b4f'); px(p * 0.4, -p * 4 - Math.max(0, -sw) * p, p * 2.6, p * 4, '#3b3b4f');
  px(-p * 4, -p * 10.5, p * 8, p * 6.6, '#3d8bfd'); px(-p * 0.6, -p * 10.5, p * 1.2, p * 6.6, '#ffffff'); px(-p * 0.6, -p * 9.4, p * 1.2, p * 2.4, '#ff5a4f');
  px(-p * 5.6, -p * 10 + sw * p, p * 1.8, p * 5, '#e9b48a'); px(p * 3.8, -p * 10 - sw * p + work, p * 1.8, p * 5, '#e9b48a');
  // basket
  px(p * 3.2, -p * 5.5 + work, p * 3.6, p * 2.6, '#b07a3a'); px(p * 3.2, -p * 5.5 + work, p * 3.6, p * 0.6, '#8a5628');
  const hy = -p * 18.5;
  px(-p * 4.5, hy, p * 9, p * 8.4, '#e9b48a');
  px(-p * 5.2, hy - p * 1.6, p * 10.4, p * 2.4, '#5d5d6a'); px(-p * 1, hy - p * 1, p * 7.6, p * 1.4, '#4a4a56'); // flat cap with brim
  px(-p * 3.4, hy + p * 2.6, p * 2.8, p * 2.4, '#ffffff'); px(p * 0.4, hy + p * 2.6, p * 2.8, p * 2.4, '#ffffff');
  px(-p * 3.6, hy + p * 2.4, p * 7, p * 0.5, '#222'); // glasses
  px(-p * 2.4, hy + p * 3.4, p * 1.1, p * 1.2, '#1b1b2f'); px(p * 1.4, hy + p * 3.4, p * 1.1, p * 1.2, '#1b1b2f');
  px(-p * 3.6, hy + p * 5.6, p * 7.2, p * 1.6, '#2a1a10'); px(-p * 4.2, hy + p * 6.6, p * 1.4, p * 1, '#2a1a10'); px(p * 2.8, hy + p * 6.6, p * 1.4, p * 1, '#2a1a10'); // big mustache
  g.restore();
  g.font = `900 ${Math.round(TS * 0.3)}px ${FONT}`; g.textAlign = 'center';
  const lw = g.measureText('MR. M').width + 12; g.fillStyle = 'rgba(8,35,44,.8)'; rr(x - lw / 2, y - p * 23.5, lw, TS * 0.38, 6); g.fill(); g.fillStyle = '#7cc0ff'; g.fillText('MR. M', x, y - p * 23.5 + TS * 0.3);
}
function drawRolf(r) {
  const p = TS / 16, x = r.x, y = r.y, sw = Math.sin(r.ph) * p * 0.8, blink = (E.t % 4) < 0.15;
  shadow(x, y + p, p * 4.5, 0.22);
  g.save(); g.translate(x, y + p); g.scale(r.face, 1);
  px(-p * 5, -p * 6 + Math.sin(E.t * 5) * p, p * 1.2, p * 4, '#5e5e6a');
  px(-p * 4, -p * 5, p * 7, p * 3.4, '#8a8a96'); px(-p * 3.5, -p * 1.6 - Math.max(0, sw), p * 1.4, p * 1.6, '#7a7a86'); px(p * 1.2, -p * 1.6 - Math.max(0, -sw), p * 1.4, p * 1.6, '#7a7a86');
  px(p * 1, -p * 9, p * 5, p * 4.6, '#9a9aa6'); px(p * 1, -p * 10.4, p * 1.4, p * 1.6, '#6e6e7a'); px(p * 4.6, -p * 10.4, p * 1.4, p * 1.6, '#6e6e7a');
  if (blink) { px(p * 2, -p * 7, p * 1.2, p * 0.4, '#1b1b2f'); px(p * 4, -p * 7, p * 1.2, p * 0.4, '#1b1b2f'); }
  else { px(p * 2, -p * 7.6, p * 1.1, p * 1.2, '#9dff6b'); px(p * 4, -p * 7.6, p * 1.1, p * 1.2, '#9dff6b'); }
  px(p * 3.2, -p * 6, p * 0.8, p * 0.6, '#ff9ec7');
  if (opts.collar) px(p * 1, -p * 5, p * 5, p * 0.8, '#ffd23f');
  g.restore();
}
function drawCrab(c) {
  const p = TS / 16 * (c.king ? 1.6 : 1), x = c.x, y = c.y, leg = Math.sin(c.ph) * p * 0.8, h = E.hero;
  shadow(x, y + p, p * 6, 0.22);
  const col = c.king ? '#ff8a3d' : '#ff5a4f', dk = shade(col, 0.72);
  g.save(); g.translate(x, y);
  for (let i = 0; i < 3; i++) { px(-p * 6 - (i % 2 ? leg : -leg), -p * 1.2 + i * p * 1.1, p * 2, p * 0.7, dk); px(p * 4 + (i % 2 ? leg : -leg), -p * 1.2 + i * p * 1.1, p * 2, p * 0.7, dk); }
  px(-p * 5, -p * 4, p * 10, p * 5, col); // body
  px(-p * 5, -p * 4, p * 10, p * 1, shade(col, 1.15)); px(-p * 5, 0, p * 10, p * 1, dk);
  const open = c.snap > 0 || Math.sin(E.t * 6 + c.ph) > 0.6 ? p * 1.2 : 0;
  [-1, 1].forEach(s => { px(s * p * 6.5 - p * 1.5, -p * 6.4 - open, p * 3, p * 1.6, col); px(s * p * 6.5 - p * 1.5, -p * 4.6 + open * 0.3, p * 3, p * 1.4, dk); });
  // googly eyes on stalks, pupils track the hero
  const ax = Math.max(-1, Math.min(1, (h.x - x) / (TS * 3))), ay = Math.max(-1, Math.min(1, (h.y - y) / (TS * 3)));
  [-1, 1].forEach(s => { px(s * p * 2 - p * 0.4, -p * 6.5, p * 0.8, p * 2.6, dk); px(s * p * 2 - p * 1.5, -p * 8.6, p * 3, p * 3, '#ffffff'); px(s * p * 2 - p * 0.6 + ax * p * 0.7, -p * 7.6 + ay * p * 0.7, p * 1.2, p * 1.2, '#1b1b2f'); });
  if (c.king) { px(-p * 3, -p * 10.6, p * 6, p * 1.4, '#ffd23f'); px(-p * 3, -p * 11.8, p, p * 1.2, '#ffd23f'); px(-p * 0.5, -p * 12.2, p, p * 1.6, '#ffd23f'); px(p * 2, -p * 11.8, p, p * 1.2, '#ffd23f'); }
  px(-p * 1.5, -p * 2.4, p * 3, p * 0.6, '#7a1a10');
  g.restore();
}
function drawRes(e) {
  const p = TS / 16, wob = e.wob ? Math.sin(e.wob * 20) * p * e.wob : 0, x = e.x + wob, y = e.y;
  if (e.sprite === 'palm' || e.sprite === 'oak') {
    const hh = E.hero; if (hh.y < y - p && hh.y > y - TS * 1.7 && Math.abs(hh.x - x) < TS * 0.7) g.globalAlpha = 0.5;
    shadow(x, y + p * 2, p * 7, 0.22);
    px(x - p * 1.6, y - p * 12, p * 3.2, p * 13.5, '#8a5628'); px(x + p * 0.6, y - p * 12, p * 1, p * 13.5, '#6b4320');
    if (e.sprite === 'oak') { px(x - p * 7, y - p * 21, p * 14, p * 10, '#2f9a3a'); px(x - p * 5, y - p * 25, p * 10, p * 5, '#3cb648'); px(x - p * 7, y - p * 12, p * 14, p * 1.4, '#237a2c'); px(x - p * 4, y - p * 19, p * 2, p * 2, '#5fd46a'); px(x + p * 2, y - p * 23, p * 2, p * 2, '#5fd46a'); }
    else { const lf = '#3fbf4a'; px(x - p * 8, y - p * 15, p * 16, p * 3, lf); px(x - p * 3, y - p * 19, p * 6, p * 10, lf); px(x - p * 9, y - p * 13, p * 3, p * 3, '#2f9a3a'); px(x + p * 6, y - p * 13, p * 3, p * 3, '#2f9a3a'); px(x - p * 2, y - p * 13, p * 4, p * 2, '#6b4320'); px(x - p * 1, y - p * 12, p * 2, p * 2, '#a0692f'); }
    g.globalAlpha = 1;
  } else if (e.sprite === 'rock') {
    shadow(x, y + p * 2, p * 6.5, 0.22);
    px(x - p * 6, y - p * 7, p * 12, p * 9, '#8f98ab'); px(x - p * 6, y - p * 7, p * 12, p * 2.6, '#c3c9d6'); px(x - p * 6, y + p * 0.6, p * 12, p * 1.4, '#666e80');
    px(x - p * 3, y - p * 3, p * 2, p * 1.4, '#727b8e'); px(x + p * 2, y - p * 1.6, p * 2.4, p * 1.2, '#727b8e');
    if (e.ore) { px(x - p * 2, y - p * 4.6, p * 1.6, p * 1.6, '#9ff3ff'); px(x + p * 3, y - p * 3.4, p * 1.4, p * 1.4, '#9ff3ff'); }
    if (e.hp < e.max) { g.strokeStyle = '#3a3f4c'; g.lineWidth = p * 0.6; g.beginPath(); g.moveTo(x - p, y - p * 7); g.lineTo(x + p * 0.5, y - p * 3.5); g.lineTo(x - p * 1.5, y - p * 0.5); g.stroke(); }
  } else if (e.sprite === 'vine') {
    shadow(x, y + p, p * 5.5, 0.2);
    // jungle vine post: a stick wrapped in vine, with a coil of rope at the base
    px(x - p * 0.8, y - p * 12, p * 1.6, p * 12, '#8a5628');
    for (let i = 0; i < 4; i++) { const yy = y - p * (11 - i * 2.6), sw = Math.sin(E.t * 2 + i) * p * 0.5; px(x - p * 3 + sw, yy, p * 6, p * 1.4, i % 2 ? '#3cb648' : '#2f9a3a'); px(x + (i % 2 ? p * 2.2 : -p * 3.6) + sw, yy - p, p * 1.6, p * 1.6, '#5fd46a'); }
    px(x - p * 4, y - p * 2, p * 8, p * 2.6, '#d9b46a'); px(x - p * 3, y - p * 1.4, p * 6, p * 1, '#b88e45'); px(x - p * 1, y - p * 2.6, p * 2, p * 1, '#f0d08a');
  } else if (e.sprite === 'fish') {
    const t = (E.t + e.ph) % 2.2, j = t < 0.8 ? Math.sin(t / 0.8 * Math.PI) : 0;
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = p * 0.6; g.beginPath(); g.ellipse(x, y, p * (4 + (E.t * 3 + e.ph) % 2), p * 1.6, 0, 0, 6.283); g.stroke();
    g.save(); g.translate(x, y - j * p * 7); g.rotate((t / 0.8 - 0.5) * 1.6 * (j > 0 ? 1 : 0));
    px(-p * 3, -p * 1.3, p * 5, p * 2.6, '#4fb3ff'); px(p * 2, -p * 1.8, p * 2, p * 3.6, '#2f86d0'); px(-p * 2.2, -p * 0.8, p * 0.9, p * 0.9, '#1b1b2f');
    g.restore();
  }
  if (e.hp < e.max && e.hp > 0) for (let i = 0; i < e.max; i++) px(x - p * 3.5 + i * p * 2.6, y - p * (e.sprite === 'rock' ? 10 : 27), p * 2, p * 1, i < e.hp ? '#ffd23f' : 'rgba(0,0,0,.4)');
}
function drawGoal(e) {
  g.save(); g.translate(e.x, e.y); g.scale(1.35, 1.35);
  const p = TS / 16, x = 0, y = 0, b = Math.sin(E.t * 3) * p, G = GOALS[e.type], ready = E.got >= E.need || E.unlocked;
  if (ready) { const r = TS * (1.4 + Math.sin(E.t * 4) * 0.12); const gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, 'rgba(255,230,120,.55)'); gr.addColorStop(1, 'rgba(255,230,120,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
  shadow(x, y + p * 2, p * 9, 0.25);
  if (e.type === 'bench') {
    px(x - p * 8, y - p * 9, p * 16, p * 3, '#c08a4a'); px(x - p * 8, y - p * 9, p * 16, p * 1, '#e0ae6a'); px(x - p * 7, y - p * 6, p * 2.4, p * 8, '#8a5628'); px(x + p * 4.6, y - p * 6, p * 2.4, p * 8, '#8a5628');
    px(x - p * 5, y - p * 13, p * 1.6, p * 5, '#6b4320'); px(x - p * 6.2, y - p * 14, p * 4, p * 2, '#9aa4b8'); px(x + p * 1, y - p * 11, p * 5, p * 2, '#ffd23f');
  } else if (e.type === 'trader') {
    // Tiko: a blocky turtle merchant with goggles and a tiny hat
    px(x - p * 8, y - p * 7 + b * 0.3, p * 12, p * 7, '#3e9a52'); px(x - p * 8, y - p * 7 + b * 0.3, p * 12, p * 1.6, '#62c776');
    for (let i = 0; i < 3; i++) px(x - p * 7 + i * p * 4, y - p * 4.6 + b * 0.3, p * 2.4, p * 2.4, '#2f7a3e');
    px(x - p * 7, y - p * 1, p * 2.4, p * 2.4, '#8fd18a'); px(x + p * 1.5, y - p * 1, p * 2.4, p * 2.4, '#8fd18a');
    px(x + p * 3, y - p * 12 + b, p * 6.4, p * 6, '#8fd18a'); px(x + p * 3.6, y - p * 10.6 + b, p * 5.2, p * 1.8, '#d9b46a'); px(x + p * 4.2, y - p * 10.2 + b, p * 1.6, p * 1.2, '#9ff3ff'); px(x + p * 6.6, y - p * 10.2 + b, p * 1.6, p * 1.2, '#9ff3ff');
    px(x + p * 5, y - p * 7.6 + b, p * 2.6, p * 0.6, '#2f5a32'); px(x + p * 3.4, y - p * 13.4 + b, p * 5.6, p * 1.4, '#7a3fb0'); px(x + p * 4.4, y - p * 15.6 + b, p * 3.6, p * 2.4, '#7a3fb0');
    px(x - p * 10, y - p * 12, p * 4, p * 5, '#c08a4a'); px(x - p * 9.4, y - p * 11.4, p * 2.8, p * 1, '#ffd23f');
  } else {
    for (let i = 0; i < 5; i++) px(x - p * 9 + i * p * 3.6, y - p * 6, p * 3.2, p * 8, i % 2 ? '#8a5628' : '#a0692f');
    px(x - p * 1, y - p * 20, p * 1.4, p * 14, '#5a3a1c'); g.fillStyle = '#fff6e0'; g.beginPath(); g.moveTo(x + p * 0.4, y - p * 19); g.lineTo(x + p * 8, y - p * 10 + Math.sin(E.t * 3) * p); g.lineTo(x + p * 0.4, y - p * 8); g.closePath(); g.fill();
  }
  // bouncing marker + name
  const my = y - p * (e.type === 'dock' ? 26 : 22) + b * 2;
  g.font = `900 ${Math.round(TS * 0.62)}px ${FONT}`; g.textAlign = 'center';
  g.fillStyle = ready ? '#ffd23f' : 'rgba(255,255,255,.7)'; g.strokeStyle = '#08232c'; g.lineWidth = 5; g.strokeText(ready ? '!' : '?', x, my); g.fillText(ready ? '!' : '?', x, my);
  g.font = `900 ${Math.max(15, Math.round(TS * 0.28))}px ${FONT}`; const label = G.name, lw = g.measureText(label).width + 16;
  g.fillStyle = 'rgba(8,35,44,.85)'; rr(x - lw / 2, y + p * 3, lw, TS * 0.46, 8); g.fill(); g.fillStyle = G.color; g.fillText(label, x, y + p * 3 + TS * 0.35);
  g.restore();
}
function drawEnt(e) {
  const p = TS / 16;
  if (e.gone) return;
  if (e.kind === 'res') return drawRes(e);
  if (e.kind === 'hero') return drawHero(e);
  if (e.kind === 'mr') return drawMr(e);
  if (e.kind === 'rolf') return drawRolf(e);
  if (e.kind === 'crab') return drawCrab(e);
  if (e.kind === 'goal') return drawGoal(e);
  if (e.kind === 'decoy') { const k = Math.max(0, Math.min(1, (e.until - E.t) / 1.2)), pu = 1 + Math.sin(E.t * 9) * 0.12; shadow(e.x, e.y + p * 2, p * 6, 0.25);
    g.save(); g.globalAlpha = 0.35 * k + 0.1; g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(e.x, e.y - p * 8, p * 14 * pu, 0, 6.283); g.fill(); g.globalAlpha = 0.5; g.fillStyle = '#fff6a0'; g.beginPath(); g.arc(e.x, e.y - p * 8, p * 9 * pu, 0, 6.283); g.fill(); g.globalAlpha = 1;
    g.font = `900 ${Math.round(TS * 0.8)}px ${FONT}`; g.textAlign = 'center'; g.fillText('🐟', e.x, e.y - p * 4 + Math.sin(E.t * 6) * p); g.restore(); return; }
  if (e.kind === 'gem') { const s = Math.cos(E.t * 3 + e.ph), y = e.y - p * 3 + Math.sin(E.t * 4 + e.ph) * p; shadow(e.x, e.y + p, p * 2.5, 0.18);
    g.save(); g.translate(e.x, y); g.scale(Math.abs(s) * 0.8 + 0.2, 1); g.fillStyle = '#4fe3ff'; g.beginPath(); g.moveTo(0, -p * 3); g.lineTo(p * 2.4, 0); g.lineTo(0, p * 3); g.lineTo(-p * 2.4, 0); g.closePath(); g.fill(); g.fillStyle = '#d8fbff'; g.fillRect(-p * 0.8, -p * 1.6, p * 1, p * 1.4); g.restore(); return; }
  if (e.kind === 'chest') { shadow(e.x, e.y + p * 2, p * 6, 0.22);
    px(e.x - p * 5, e.y - p * 6, p * 10, p * 7, '#a0692f'); px(e.x - p * 5, e.y - p * 6, p * 10, p * 1, '#ffd23f'); px(e.x - p * 1, e.y - p * 4, p * 2, p * 2.4, '#ffd23f');
    if (e.open) { px(e.x - p * 5, e.y - p * 10, p * 10, p * 3, '#8a5628'); px(e.x - p * 3, e.y - p * 7, p * 6, p * 1.2, '#fff6a0'); }
    else if ((E.t % 2) < 0.4) { px(e.x + p * 4, e.y - p * 9, p, p * 3, '#fff'); px(e.x + p * 3, e.y - p * 8, p * 3, p, '#fff'); }
    return; }
  if (e.kind === 'flag') { shadow(e.x, e.y + p, p * 3, 0.2); px(e.x - p * 0.6, e.y - p * 16, p * 1.2, p * 17, '#6b4320');
    const w = Math.sin(E.t * 5) * p; g.fillStyle = e.on ? '#63e68a' : '#ff5a4f'; g.beginPath(); g.moveTo(e.x + p * 0.6, e.y - p * 16); g.lineTo(e.x + p * 8, e.y - p * 13 + w); g.lineTo(e.x + p * 0.6, e.y - p * 10); g.closePath(); g.fill();
    if (e.on) { g.font = `900 ${Math.round(TS * 0.3)}px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('✓', e.x + p * 3.5, e.y - p * 11.6); } }
}
const entH = e => e.kind === 'res' ? (e.sprite === 'rock' ? TS * 0.7 : TS * 1.6) : e.kind === 'mr' ? TS * 1.55 : e.kind === 'hero' ? TS * 1.2 + (e.jz || 0) : e.kind === 'rolf' ? TS * 0.75 : e.kind === 'crab' ? TS * (e.king ? 0.9 : 0.6) : e.kind === 'goal' ? TS * 2.3 : e.kind === 'decoy' ? TS * 1.1 : TS;

/* ---------- drawing: frame ---------- */
function render() {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.imageSmoothingEnabled = false;
  const sx = (Math.random() - 0.5) * E.shake, sy = (Math.random() - 0.5) * E.shake;
  const ox = Math.round(E.cam.x - W / 2 + sx), oy = Math.round(E.cam.y - H / 2 + sy);
  g.fillStyle = '#1c8fb0'; g.fillRect(0, 0, W, H);
  g.drawImage(mapCv, -ox, -oy);
  g.save(); g.translate(-ox, -oy);
  // water shimmer + tide
  const x0 = Math.max(0, Math.floor(ox / TS)), x1 = Math.min(MW - 1, Math.ceil((ox + W) / TS)), y0 = Math.max(0, Math.floor(oy / TS)), y1 = Math.min(MH - 1, Math.ceil((oy + H) / TS));
  const p = TS / 8;
  g.fillStyle = 'rgba(255,255,255,.35)';
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const t = tiles[y * MW + x];
    if (t <= 1) { const k = Math.sin(E.t * 2 + x * 0.9 + y * 1.7); if (k > 0.55) g.fillRect(x * TS + ((x * 7 + y * 3) % 5) * p, y * TS + ((x + y * 5) % 6) * p + k * p, p * 2.2, p * 0.6); }
  }
  if (E.tide > 0.02) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const d = tideD[y * MW + x]; if (d > 0 && d > 1 - E.tide) { const edge = d < 1 - E.tide + 0.16; g.fillStyle = edge ? 'rgba(240,253,255,.92)' : 'rgba(64,206,226,.85)'; g.fillRect(x * TS, y * TS, TS, TS);
        if (!edge) { g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x * TS + ((E.t * 40 + y * 13) % TS), y * TS + TS * 0.45, TS * 0.35, p * 0.6); } else { g.fillStyle = 'rgba(160,230,240,.9)'; g.fillRect(x * TS, y * TS + Math.sin(E.t * 8 + x) * p, TS, p); } } }
  }
  if (E.tidePhase === 'warn') { g.fillStyle = `rgba(255,255,255,${0.25 + Math.sin(E.t * 14) * 0.2})`; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const d = tideD[y * MW + x]; if (d > 0.75) g.fillRect(x * TS, y * TS + TS * 0.4, TS, TS * 0.2); } }
  // entities (y-sorted)
  const vis = E.ents.filter(e => !e.gone && e.x > ox - TS * 3 && e.x < ox + W + TS * 3 && e.y > oy - TS * 2 && e.y < oy + H + TS * 4);
  vis.sort((a, b) => a.y - b.y);
  for (const e of vis) drawEnt(e);
  // particles
  for (const q of E.parts) { g.globalAlpha = Math.min(1, q.life * 2); g.fillStyle = q.c; g.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s); }
  g.globalAlpha = 1;
  g.textAlign = 'center';
  for (const t of E.texts) { g.globalAlpha = Math.min(1, t.life * 2); g.font = `900 ${Math.max(22, Math.round(TS * 0.5))}px ${FONT}`; g.lineWidth = 5; g.strokeStyle = '#08232c'; g.strokeText(t.str, t.x, t.y); g.fillStyle = t.c; g.fillText(t.str, t.x, t.y); }
  g.globalAlpha = 1;
  // speech bubbles
  g.font = `900 20px ${FONT}`;
  for (const b of E.bubbles) {
    if (b.ent.gone && b.ent.kind !== 'res') continue;
    const a = Math.min(1, b.life * 4, (b.max - b.life) * 8), w = g.measureText(b.text).width + 22, bx = b.ent.x, by = b.ent.y - entH(b.ent) - TS * 0.55;
    g.globalAlpha = a; g.fillStyle = '#ffffff'; g.strokeStyle = b.col; g.lineWidth = 3; rr(bx - w / 2, by - 34, w, 36, 10); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(bx - 8, by + 1); g.lineTo(bx, by + 11); g.lineTo(bx + 8, by + 1); g.closePath(); g.fill(); g.stroke(); g.fillRect(bx - 9, by - 3, 18, 4);
    g.fillStyle = '#08232c'; g.fillText(b.text, bx, by - 9);
  }
  g.globalAlpha = 1;
  g.restore();
  // storm day: rain + darkness
  if (E.storm) { g.fillStyle = 'rgba(10,20,50,.28)'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(200,230,255,.45)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 70; i++) { const rx = (i * 97 + E.t * 900) % (W + 100) - 50, ry = (i * 53 + E.t * 1300) % H; g.moveTo(rx, ry); g.lineTo(rx - 8, ry + 22); } g.stroke(); }
  // overlays
  if (E.flash > 0) { g.fillStyle = `rgba(255,255,255,${E.flash * 0.6})`; g.fillRect(0, 0, W, H); }
  if (E.fade > 0) { const a = E.fade > 0.45 ? (0.9 - E.fade) / 0.45 : E.fade / 0.45; g.fillStyle = `rgba(20,120,150,${Math.max(0, Math.min(1, a)) * 0.9})`; g.fillRect(0, 0, W, H); }
  drawUI(ox, oy);
}
function pill(x, y, w, h, fill, stroke) { g.fillStyle = fill; g.strokeStyle = stroke; g.lineWidth = 3; rr(x, y, w, h, 14); g.fill(); g.stroke(); }
function drawUI(ox, oy) {
  const G = GOALS[E.goal.type], ready = E.got >= E.need || E.unlocked;
  // objective (top right, under the HUD)
  const left = Math.max(0, E.need - E.got);
  const line1 = ready ? `GO TO THE ${G.name.toUpperCase()} ${G.icon}` : `COLLECT ${left} MORE`;
  const line2 = ready ? 'Walk into it to start the recipes' : 'Walk into trees, rocks, vines & fish';
  g.textAlign = 'left'; g.font = `900 24px ${FONT}`;
  const w = Math.max(g.measureText(line1).width, (g.font = `900 20px ${FONT}`, g.measureText(line2).width)) + 36 + (ready ? 0 : 0);
  const bx = W - w - 16, by = 84;
  pill(bx, by, w, ready ? 74 : 104, 'rgba(8,35,44,.86)', ready ? '#ffd23f' : 'rgba(246,220,150,.6)');
  g.font = `900 24px ${FONT}`; g.fillStyle = ready ? '#ffd23f' : '#fff6e0'; g.fillText(line1, bx + 18, by + 32);
  g.font = `900 20px ${FONT}`; g.fillStyle = 'rgba(255,246,224,.85)'; g.fillText(line2, bx + 18, by + 60);
  if (!ready) for (let i = 0; i < E.need; i++) { const filled = i < E.got; g.fillStyle = filled ? '#ffd23f' : 'rgba(0,0,0,.4)'; g.strokeStyle = filled ? '#fff' : 'rgba(255,255,255,.35)'; g.lineWidth = 2; rr(bx + 18 + i * 30, by + 72, 22, 22, 5); g.fill(); g.stroke(); }
  // compass arrow to the goal when it is off screen
  const gx = E.goal.x - ox, gy = E.goal.y - oy;
  if (gx < 40 || gx > W - 40 || gy < 90 || gy > H - 40) {
    const cx = W / 2, cy = H / 2 + 30, ang = Math.atan2(gy - cy, gx - cx);
    const axp = cx + Math.cos(ang) * (W / 2 - 80), ayp = cy + Math.sin(ang) * (H / 2 - 130);
    g.save(); g.translate(axp, ayp); g.rotate(ang); const pulse = 1 + Math.sin(E.t * 6) * 0.1; g.scale(pulse, pulse);
    g.fillStyle = ready ? '#ffd23f' : 'rgba(255,246,224,.75)'; g.strokeStyle = '#08232c'; g.lineWidth = 4; g.beginPath(); g.moveTo(26, 0); g.lineTo(-14, -18); g.lineTo(-6, 0); g.lineTo(-14, 18); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.font = '30px system-ui'; g.textAlign = 'center'; g.fillText(G.icon, axp - Math.cos(ang) * 40, ayp - Math.sin(ang) * 40 + 10);
  }
  // tide warning
  if (E.tidePhase === 'warn' || (E.tidePhase === 'flood' && E.tide > 0.3)) {
    const txt = E.tidePhase === 'warn' ? '🌊 TIDE! Off the wet sand!' : '🌊 HIGH TIDE!';
    g.font = `900 28px ${FONT}`; g.textAlign = 'center'; const tw = g.measureText(txt).width + 40;
    pill(W / 2 - tw / 2, 84, tw, 50, 'rgba(41,194,209,.92)', '#ffffff'); g.fillStyle = '#08232c'; g.fillText(txt, W / 2, 119);
  }
  // tutorial
  if (E.tut) {
    const msg = E.tut === 1 ? ['MOVE: W A S D  or  ← ↑ ↓ →', 'SPACE = jump over crabs'] : ['Walk INTO trees and rocks to chop them!', 'Collect 5, then find the glowing "!"'];
    g.font = `900 30px ${FONT}`; g.textAlign = 'center'; const tw = Math.max(g.measureText(msg[0]).width, g.measureText(msg[1]).width) + 60;
    const ty = H - 230 + Math.sin(E.t * 3) * 4;
    pill(W / 2 - tw / 2, ty, tw, 100, 'rgba(8,35,44,.9)', '#ffd23f');
    g.fillStyle = '#ffd23f'; g.fillText(msg[0], W / 2, ty + 42); g.font = `900 24px ${FONT}`; g.fillStyle = '#fff6e0'; g.fillText(msg[1], W / 2, ty + 80);
  }
}

/* ---------- loop / API ---------- */
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2); W = window.innerWidth; H = window.innerHeight;
  cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
}
function loop(now) {
  if (!active) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!paused()) update(dt);
  if (active) { render(); raf = requestAnimationFrame(loop); }
}
function start(o) {
  opts = o || {}; resize();
  const ts = Math.round(Math.max(42, Math.min(60, H / 13.5)));
  if (ts !== TS) TS = ts;
  E = build(opts); firstEver = false;
  if (opts.need) E.need = opts.need;
  active = true; cv.classList.remove('hidden'); for (const k in keys) keys[k] = false;
  setTimeout(() => { if (E && active) say(E.hero, E.tut ? 'Let\'s go, Rolf!' : pickR(['Here we go!', 'Race you, Mr. M!', 'Let\'s gather!']), 1800, '#ff7a3d'); }, 400);
  setTimeout(() => { if (E && active) say(E.goal, pickR(GOALS[E.goal.type].lines), 2400, GOALS[E.goal.type].color); }, 1600);
  last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
}
function stop() { active = false; cancelAnimationFrame(raf); cv.classList.add('hidden'); E = null; }
window.addEventListener('resize', () => { if (active) resize(); });

/* Decoy power-up (pq-beat.js): a glowing fish lures crabs + Mr. Mudabbir, and the tide goes harmless, for e.detail.ms */
window.addEventListener('pq:decoy', ev => {
  if (!active || !E) return;
  const h = E.hero, fx = h.face === 'side' ? h.flip : 0, fy = h.face === 'up' ? -1 : h.face === 'down' ? 1 : 0;
  let x = h.x + (fx || (fy ? 0 : 1)) * TS * 3, y = h.y + fy * TS * 3;
  if (!walkable(x, y)) { x = h.x - (fx || 1) * TS * 2.5; y = h.y; } if (!walkable(x, y)) { x = h.x; y = h.y; }
  if (E.decoy) E.ents = E.ents.filter(e => e !== E.decoy);
  E.decoy = { kind: 'decoy', x, y, until: E.t + ((ev.detail && ev.detail.ms) || 8000) / 1000 }; E.ents.push(E.decoy);
  SND('whoosh'); SND('pop'); burst(x, y - TS * 0.5, 22, ['#ffd23f', '#fff6a0', '#ffffff'], 4, 2); floatText(h.x, h.y - TS, 'DECOY!', '#ffd23f');
});

root.Explore = {
  start, stop,
  get active() { return active; },
  get state() { return E && { hero: { x: E.hero.x / TS, y: E.hero.y / TS }, goal: { x: E.goal.x / TS, y: E.goal.y / TS }, got: E.got, need: E.need, unlocked: E.unlocked, t: E.t, tide: E.tidePhase, crabs: E.ents.filter(e => e.kind === 'crab').map(e => ({ x: e.x / TS, y: e.y / TS })), res: E.ents.filter(e => e.kind === 'res' && !e.gone).map(e => ({ x: e.x / TS, y: e.y / TS, k: e.res })) }; },
};
})(window);
