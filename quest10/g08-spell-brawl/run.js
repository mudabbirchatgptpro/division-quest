// SPELL BRAWL: real-time "Gate Run" movement layer.
// Between spell encounters the player's monster runs a short voxel arena (20-45 s):
// WASD / arrows to move, SPACE to jump. Mr. Mudabbir (or the dragon) throws pop-quiz planes,
// dodging charges the DODGE METER (full = next 3 spells hit x1.5). Reaching the SPELL GATE starts the next encounter.
// All characters here are original designs (no copied game characters).
(function () {
  'use strict';
  const TILE = 48, ROWS = 13;
  const FONT = '"Futura","Avenir Next Condensed","Arial Black","Impact",sans-serif';
  const BODYF = '"Avenir Next","Nunito","Trebuchet MS","Segoe UI",system-ui,sans-serif';

  const THEMES = {
    pit: { f1: '#7a3d8c', f2: '#6c3380', edge: '#3a1466', wall: '#c46a52', wallTop: '#f0a070', sky1: '#ff9a5a', sky2: '#5a1f86', accent: '#ffd27a', spike: '#ff7a3d' },
    caves: { f1: '#1f5a7a', f2: '#1a4f6c', edge: '#082a4e', wall: '#2f86b0', wallTop: '#8fe6ff', sky1: '#0f5a7e', sky2: '#040a22', accent: '#4fe3ff', spike: '#ff6ad5' },
    storm: { f1: '#4a3a80', f2: '#413272', edge: '#1a0e38', wall: '#6a5aa8', wallTop: '#b7a8ff', sky1: '#3c2c6e', sky2: '#0e0624', accent: '#ffd23f', spike: '#ffd23f' },
    library: { f1: '#6a2a1a', f2: '#5c2416', edge: '#2a0410', wall: '#8a3a2a', wallTop: '#d08a5a', sky1: '#6a1030', sky2: '#14020a', accent: '#ffb070', spike: '#ff3b6b' }
  };

  // ---------- helpers ----------
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (k >= 1) { r += (255 - r) * (k - 1); g += (255 - g) * (k - 1); b += (255 - b) * (k - 1); } else { r *= k; g *= k; b *= k; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }
  // a voxel block: front face + lighter top face (3/4 top-down view)
  function block(c, x, y, w, h, d, col, topCol) {
    c.fillStyle = topCol || shade(col, 1.3); c.fillRect(x, y - d, w, d);
    c.fillStyle = col; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x, y + h - 3, w, 3);
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  const LINES = {
    heroStart: ['Let\'s GO!', 'Gate run! Woo!', 'Catch me if you can!', 'My feet are ready!'],
    heroHit: ['Oof!', 'Hey! Rude!', 'Ow ow ow!', 'Bonk!'],
    heroDodge: ['Too slow!', 'Missed me!', 'Nope!', 'Whoosh!'],
    heroOrb: ['Shiny!', 'Mine!', 'Ooh, sparkly!'],
    rolf: ['Mrrp! The gate is that way ➜', 'SPACE jumps over holes!', 'Nice dodge, buddy!', 'Mrow! Grab the orbs!', 'Watch the glowing floor!'],
    rolfTut: ['Mrrp! Hold the keys to run!', 'Dodge his paper planes!'],
    mr: ['POP QUIZ, catch!', 'Hold still, I am aiming!', 'Homework delivery!', 'This one has your name on it!', 'Hmph, lucky dodge.', 'My planes never miss! ...Usually.'],
    mrHit: ['Ha! Got you!', 'Gold star for ME!', 'Bullseye!'],
    mrDodged: ['WHAT? How?!', 'Stop being so fast!', 'Hmph!'],
    dragon: ['ROAAAR! Catch a page!', 'Chapter one: DODGE THIS!', 'My pages are HEAVY!'],
    blorb: ['blorb!', 'boing boing', 'blub?'],
    glitch: ['Zzzt!', 'Beep boop, mix-up!', 'Zap zap!']
  };
  const pickL = (a, r) => a[Math.floor((r ? r() : Math.random()) * a.length)];

  // ---------- state ----------
  let R = null; // active run
  const keys = Object.create(null);
  const KEYMAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j' };
  window.addEventListener('keydown', e => {
    if (!R) return;
    const k = KEYMAP[e.code] || (e.key === ' ' ? 'j' : null) || ({ a: 'l', d: 'r', w: 'u', s: 'd', ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' })[e.key];
    if (k) { e.preventDefault(); if (!keys[k] && k === 'j') R.jumpQ = 0.15; keys[k] = true; R.moved = true; }
  }, true);
  window.addEventListener('keyup', e => {
    const k = KEYMAP[e.code] || (e.key === ' ' ? 'j' : null) || ({ a: 'l', d: 'r', w: 'u', s: 'd', ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' })[e.key];
    if (k) keys[k] = false;
  }, true);
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  // ---------- level ----------
  function buildLevel(o) {
    const r = rng(o.seed);
    const W = o.boss ? 46 : 52;
    const g = []; for (let y = 0; y < ROWS; y++) { g.push(new Array(W).fill(0)); }
    for (let x = 0; x < W; x++) { g[0][x] = 1; g[1][x] = 1; g[ROWS - 1][x] = 1; }
    for (let y = 0; y < ROWS; y++) { g[y][0] = 1; g[y][W - 1] = 1; }
    const free = (x, y) => y > 1 && y < ROWS - 1 && x > 0 && x < W - 1 && g[y][x] === 0;
    let c = 8;
    const feats = o.boss ? ['pit', 'spike', 'pillar', 'wall', 'pit', 'spike'] : ['pillar', 'pit', 'spike', 'wall', 'pit', 'pillar', 'spike'];
    while (c < W - 9) {
      const f = feats[Math.floor(r() * feats.length)];
      if (f === 'pillar') { const y = 2 + Math.floor(r() * 8), h = 1 + Math.floor(r() * 2), w = 1 + Math.floor(r() * 2); for (let yy = y; yy < Math.min(ROWS - 1, y + h); yy++) for (let xx = c; xx < c + w; xx++) g[yy][xx] = 1; }
      else if (f === 'wall') { const gap = 3 + Math.floor(r() * 6), len = 4 + Math.floor(r() * 2); for (let yy = 2; yy < ROWS - 1; yy++) if (Math.abs(yy - gap) > 1 && (yy < gap ? gap - yy : yy - gap) <= len) g[yy][c] = 1; }
      else if (f === 'pit') { const y = 2 + Math.floor(r() * 7), w = 2 + Math.floor(r() * 2), h = 2 + Math.floor(r() * 2); for (let yy = y; yy < Math.min(ROWS - 1, y + h); yy++) for (let xx = c; xx < c + w; xx++) if (g[yy][xx] === 0) g[yy][xx] = 2; }
      else { const y = 2 + Math.floor(r() * 8), w = 2 + Math.floor(r() * 2), h = 1 + Math.floor(r() * 2); for (let yy = y; yy < Math.min(ROWS - 1, y + h); yy++) for (let xx = c; xx < c + w; xx++) if (g[yy][xx] === 0) g[yy][xx] = 3; }
      c += 4 + Math.floor(r() * 3);
    }
    // keep the gate lane and start clear
    for (let y = 2; y < ROWS - 1; y++) { for (let x = 1; x < 6; x++) g[y][x] = 0; for (let x = W - 7; x < W - 1; x++) g[y][x] = 0; }
    const cps = [Math.floor(W / 3), Math.floor(W * 2 / 3)].map(x => { for (let d = 0; d < 6; d++) for (const y of [6, 5, 7, 4, 8]) if (free(x + d, y)) return { x: (x + d) * TILE + TILE / 2, y: y * TILE + TILE / 2, on: false, t: 0 }; return { x: x * TILE + 24, y: 6 * TILE + 24, on: false, t: 0 }; });
    cps.forEach(cp => { const tx = Math.floor(cp.x / TILE), ty = Math.floor(cp.y / TILE); g[ty][tx] = 0; });
    const orbs = []; let tries = 0;
    while (orbs.length < (o.boss ? 12 : 16) && tries++ < 500) {
      const x = 6 + Math.floor(r() * (W - 13)), y = 2 + Math.floor(r() * (ROWS - 3));
      if (free(x, y) && !orbs.some(q => Math.abs(q.tx - x) + Math.abs(q.ty - y) < 3)) orbs.push({ tx: x, ty: y, x: x * TILE + 24, y: y * TILE + 24, got: false, ph: r() * 6 });
    }
    const mobs = []; tries = 0;
    const nB = o.boss ? 4 : 3, nG = o.boss ? 2 : 1 + (o.seed % 2);
    while (mobs.length < nB + nG && tries++ < 400) {
      const x = 10 + Math.floor(r() * (W - 20)), y = 3 + Math.floor(r() * (ROWS - 5));
      if (!free(x, y) || mobs.some(m => Math.abs(m.x / TILE - x) < 5)) continue;
      const glitch = mobs.length >= nB;
      mobs.push({ kind: glitch ? 'glitch' : 'blorb', x: x * TILE + 24, y: y * TILE + 24, vx: glitch ? 0 : 0, vy: glitch ? 0 : (r() < 0.5 ? -1 : 1) * (90 + r() * 50), ph: r() * 6, sayT: 2 + r() * 6 });
    }
    return { g, W, cps, orbs, mobs, gate: { x: (W - 3) * TILE, y: 6 * TILE + 24 } };
  }

  // ---------- floor prerender ----------
  function renderFloor(L, T) {
    const cv = document.createElement('canvas'); cv.width = L.W * TILE; cv.height = ROWS * TILE;
    const c = cv.getContext('2d');
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < L.W; x++) {
      const v = L.g[y][x];
      c.fillStyle = (x + y) % 2 ? T.f1 : T.f2; c.fillRect(x * TILE, y * TILE, TILE, TILE);
      // pixel speckles for a crafted-block look
      c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x * TILE + ((x * 7 + y * 13) % 30) + 4, y * TILE + ((x * 11 + y * 5) % 30) + 4, 8, 8);
      c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(x * TILE + ((x * 5 + y * 3) % 28) + 10, y * TILE + ((x * 3 + y * 17) % 26) + 12, 6, 6);
      if (v === 2) {
        c.fillStyle = '#050010'; c.fillRect(x * TILE, y * TILE, TILE, TILE);
        if (y > 0 && L.g[y - 1][x] !== 2) { c.fillStyle = T.edge; c.fillRect(x * TILE, y * TILE, TILE, 14); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(x * TILE, y * TILE + 14, TILE, 6); }
      }
    }
    return cv;
  }

  // ---------- characters (original voxel designs) ----------
  function drawHero(c, h, t) {
    const L = h.look, f = h.face;
    const run = Math.hypot(h.vx, h.vy) > 40 && h.z <= 0;
    const ph = h.step;
    const bob = run ? Math.abs(Math.sin(ph)) * 5 : Math.sin(t * 2.6) * 1.6;
    let sx = 1, sy = 1;
    if (h.squash > 0) { sx = 1 + h.squash * 0.35; sy = 1 - h.squash * 0.3; }
    else if (h.z > 0) { sx = 0.9; sy = 1.12; }
    else if (!run) { sy = 1 + Math.sin(t * 2.6) * 0.025; sx = 2 - sy; }
    // shadow
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(h.x, h.y, 22 - Math.min(10, h.z / 8), 8 - Math.min(3, h.z / 20), 0, 0, 6.3); c.fill();
    if (h.invT > 0 && Math.floor(h.invT * 14) % 2 === 0) return;
    c.save(); c.translate(h.x, h.y - h.z - bob); c.scale(sx * f * 1.3, sy * 1.3);
    if (run) c.rotate(0.08);
    const c1 = L.c1, c2 = L.c2, belly = L.belly || L.c3;
    // aura when charged
    if (h.charged) { c.fillStyle = 'rgba(79,227,255,' + (0.18 + Math.sin(t * 8) * 0.08) + ')'; c.beginPath(); c.arc(0, -28, 40, 0, 6.3); c.fill(); }
    // wings (stage 3)
    if (L.stage >= 3) { const fl = Math.sin(t * (h.z > 0 ? 22 : 7)) * 6; block(c, -34, -46 + fl, 14, 22, 5, c2); block(c, 20, -48 - fl, 14, 22, 5, c2); }
    // tail
    if (L.stage >= 2) { const w = Math.sin(t * 5) * 3; block(c, -30, -20 + w, 12, 8, 4, c2); block(c, -38, -26 + w, 8, 8, 4, c1); }
    // feet
    const fA = run ? Math.sin(ph) * 6 : 0;
    block(c, -16 + fA, -8, 12, 8, 3, c2); block(c, 4 - fA, -8, 12, 8, 3, c2);
    // body cube
    block(c, -22, -44, 44, 36, 10, c1);
    c.fillStyle = shade(c1, 0.78); c.fillRect(14, -44, 8, 36); // side shade
    c.fillStyle = belly; c.fillRect(-12, -26, 20, 14);
    // ears / horns
    if (L.stage === 1) { block(c, -20, -58, 8, 6, 4, c1); block(c, 10, -58, 8, 6, 4, c1); }
    if (L.stage >= 2) { block(c, -18, -64, 7, 12, 4, '#fff0c8', '#ffffff'); block(c, 9, -64, 7, 12, 4, '#fff0c8', '#ffffff'); }
    if (L.acc && L.acc.crown) { c.fillStyle = '#ffd23f'; c.fillRect(-12, -66, 24, 8); c.fillRect(-12, -72, 5, 6); c.fillRect(-2, -74, 5, 8); c.fillRect(7, -72, 5, 6); }
    else if (L.acc && L.acc.hat) { block(c, -18, -60, 36, 6, 3, '#3a1d86'); block(c, -10, -78, 20, 18, 4, '#5126b3'); c.fillStyle = '#ffd23f'; c.fillRect(-10, -64, 20, 4); }
    // face
    const ex = 2, ey = -38;
    const e = h.expr;
    c.fillStyle = '#14092b';
    if (e === 'hurt') {
      for (const ox of [-12, 6]) { c.save(); c.translate(ex + ox + 4, ey + 5); c.rotate(0.785); c.fillRect(-6, -1.5, 12, 3); c.rotate(1.57); c.fillRect(-6, -1.5, 12, 3); c.restore(); }
    } else if (e === 'happy') {
      for (const ox of [-12, 6]) { c.fillRect(ex + ox, ey + 6, 3, 3); c.fillRect(ex + ox + 3, ey + 3, 3, 3); c.fillRect(ex + ox + 6, ey + 6, 3, 3); }
    } else if (h.blink > 0) {
      c.fillRect(ex - 12, ey + 5, 9, 3); c.fillRect(ex + 6, ey + 5, 9, 3);
    } else {
      c.fillStyle = '#fff'; c.fillRect(ex - 14, ey - 1, 12, 13); c.fillRect(ex + 4, ey - 1, 12, 13);
      const lx = clamp(h.vx / 120, -1, 1) * f, ly = clamp(h.vy / 160, -1, 1);
      c.fillStyle = '#14092b'; c.fillRect(ex - 10 + lx * 2 + 1, ey + 3 + ly * 2, 5, 6); c.fillRect(ex + 8 + lx * 2 + 1, ey + 3 + ly * 2, 5, 6);
      c.fillStyle = '#fff'; c.fillRect(ex - 9 + lx * 2 + 1, ey + 3 + ly * 2, 2, 2); c.fillRect(ex + 9 + lx * 2 + 1, ey + 3 + ly * 2, 2, 2);
      if (e === 'determined') { c.fillStyle = shade(c1, 0.45); c.fillRect(ex - 14, ey - 4, 11, 3); c.fillRect(ex + 5, ey - 4, 11, 3); }
    }
    if (L.acc && L.acc.shades) { c.fillStyle = '#111'; c.fillRect(ex - 15, ey, 32, 9); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(ex - 12, ey + 2, 6, 2); }
    // cheeks
    c.fillStyle = 'rgba(255,120,170,.55)'; c.fillRect(ex - 19, ey + 13, 6, 4); c.fillRect(ex + 14, ey + 13, 6, 4);
    // mouth
    c.fillStyle = '#3a0a1a';
    if (h.z > 0 || e === 'hurt') { c.fillRect(ex - 3, ey + 15, 8, 8); }
    else if (run || e === 'happy') { c.fillRect(ex - 6, ey + 15, 14, 6); c.fillStyle = '#ff6a8a'; c.fillRect(ex - 2, ey + 18, 6, 3); c.fillStyle = '#fff'; c.fillRect(ex - 5, ey + 15, 3, 3); c.fillRect(ex + 4, ey + 15, 3, 3); }
    else { c.fillRect(ex - 4, ey + 16, 10, 3); c.fillRect(ex - 6, ey + 14, 3, 3); c.fillRect(ex + 5, ey + 14, 3, 3); }
    if (L.acc && L.acc.scarf) { c.fillStyle = '#ff3b6b'; c.fillRect(-22, -14, 44, 6); c.fillRect(-26 + Math.sin(t * 8) * 2, -12, 8, 12); }
    c.restore();
  }
  function drawRolf(c, k, t) {
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(k.x, k.y, 15, 5, 0, 0, 6.3); c.fill();
    const run = Math.hypot(k.vx, k.vy) > 30;
    const bob = run ? Math.abs(Math.sin(k.step)) * 4 : 0;
    c.save(); c.translate(k.x, k.y - bob); c.scale(k.face * 1.2, 1.2);
    const g1 = '#9a9caa', g2 = '#6b6d78';
    const tw = Math.sin(t * 6) * 4;
    block(c, -22, -26 + tw, 6, 16, 3, g2); // tail
    block(c, -14, -6, 6, 6, 2, g2); block(c, 8, -6, 6, 6, 2, g2);
    block(c, -16, -22, 30, 16, 6, g1); // body
    c.fillStyle = g2; c.fillRect(-10, -22, 4, 10); c.fillRect(-2, -22, 4, 10);
    block(c, 4, -38, 20, 18, 6, '#a8aab6'); // head
    block(c, 5, -46, 5, 6, 2, '#a8aab6'); block(c, 18, -46, 5, 6, 2, '#a8aab6');
    c.fillStyle = '#ffb3c8'; c.fillRect(6, -44, 3, 3); c.fillRect(19, -44, 3, 3);
    c.fillStyle = '#8fe36a'; c.fillRect(8, -33, 5, 5); c.fillRect(16, -33, 5, 5);
    c.fillStyle = '#111'; c.fillRect(10, -33, 2, 5); c.fillRect(18, -33, 2, 5);
    c.fillStyle = '#ff8aa5'; c.fillRect(13, -27, 3, 2);
    c.fillStyle = '#fff'; c.fillRect(22, -28, 6, 1); c.fillRect(22, -25, 6, 1);
    c.restore();
  }
  function drawMr(c, m, t) {
    const bob = Math.sin(t * 2) * 5;
    c.save(); c.translate(m.x, m.y + bob);
    // hover cloud of blocks
    for (let i = -3; i <= 3; i++) block(c, i * 14 - 7, 8 + Math.abs(i) * 2, 14, 10, 5, '#e8e6ff', '#ffffff');
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-48, 22, 96, 4);
    const wind = m.wind > 0 ? 1 : 0;
    // legs + body
    block(c, -12, -6, 10, 14, 3, '#3a2a6a'); block(c, 2, -6, 10, 14, 3, '#3a2a6a');
    block(c, -18, -40, 36, 34, 8, '#ff9440');
    c.fillStyle = '#ffd23f'; c.fillRect(-3, -40, 6, 26); // tie
    // arms (throwing arm raised during wind-up)
    block(c, -28, -36, 10, 24, 4, '#ff9440');
    if (wind) block(c, 18, -66, 10, 28, 4, '#ff9440'); else block(c, 18, -36, 10, 24, 4, '#ff9440');
    if (wind) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(14, -72); c.lineTo(36, -66); c.lineTo(18, -62); c.fill(); }
    // head
    block(c, -16, -72, 32, 30, 8, '#d9a27a');
    block(c, -18, -80, 36, 10, 6, '#2b1a10', '#4a2e1a'); c.fillStyle = '#2b1a10'; c.fillRect(-18, -72, 6, 10);
    // glasses
    c.strokeStyle = '#14092b'; c.lineWidth = 3; c.strokeRect(-12, -62, 11, 9); c.strokeRect(3, -62, 11, 9); c.fillStyle = '#14092b'; c.fillRect(-1, -59, 4, 2);
    c.fillStyle = 'rgba(180,230,255,.45)'; c.fillRect(-10, -60, 7, 5); c.fillRect(5, -60, 7, 5);
    c.fillStyle = '#14092b'; c.fillRect(-7 + m.look * 2, -59, 3, 3); c.fillRect(8 + m.look * 2, -59, 3, 3);
    // mouth: smug grin / shocked O
    c.fillStyle = '#6a2a10';
    if (m.mood === 'shock') c.fillRect(-3, -50, 7, 7); else { c.fillRect(-7, -48, 14, 3); c.fillRect(5, -51, 3, 3); }
    if (m.wind > 0) { c.fillStyle = '#ffd23f'; c.font = '900 30px ' + FONT; c.textAlign = 'center'; c.fillText('!', 30, -84); }
    c.restore();
  }
  function drawDragon(c, m, t) {
    const bob = Math.sin(t * 1.6) * 7;
    c.save(); c.translate(m.x, m.y + bob);
    const fl = Math.sin(t * 6) * 10;
    // page wings
    c.fillStyle = '#fff3d6'; c.fillRect(-90, -60 - fl, 50, 40); c.fillRect(40, -60 + fl, 50, 40);
    c.fillStyle = '#c9a87a'; for (let i = 0; i < 4; i++) { c.fillRect(-84, -52 - fl + i * 9, 38, 2); c.fillRect(46, -52 + fl + i * 9, 38, 2); }
    block(c, -40, -50, 80, 50, 12, '#d8283c'); // body
    c.fillStyle = '#ffd2a8'; c.fillRect(-22, -34, 44, 26);
    block(c, -30, -96, 60, 44, 10, '#e8364a'); // head
    block(c, -26, -110, 10, 14, 4, '#ffd23f'); block(c, 16, -110, 10, 14, 4, '#ffd23f');
    c.fillStyle = '#fff'; c.fillRect(-18, -84, 14, 14); c.fillRect(6, -84, 14, 14);
    c.fillStyle = '#14092b'; c.fillRect(-14 + m.look * 3, -80, 6, 8); c.fillRect(10 + m.look * 3, -80, 6, 8);
    c.fillStyle = '#ffd23f'; c.fillRect(-22, -88, 22, 3); // monocle-ish brow
    c.fillStyle = '#3a0010'; c.fillRect(-18, -62, 36, m.wind > 0 ? 9 : 4);
    c.fillStyle = '#fff'; c.fillRect(-14, -62, 4, 4); c.fillRect(10, -62, 4, 4);
    c.restore();
  }
  function drawBlorb(c, m, t) {
    const sq = Math.sin(t * 9 + m.ph);
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(m.x, m.y, 20, 6, 0, 0, 6.3); c.fill();
    c.save(); c.translate(m.x, m.y - Math.max(0, sq) * 10); c.scale(1 + (sq < 0 ? -sq * 0.15 : 0), 1 - (sq < 0 ? -sq * 0.12 : 0));
    c.globalAlpha = 0.9; block(c, -18, -32, 36, 30, 8, '#36d88a', '#8affc4'); c.globalAlpha = 1;
    c.fillStyle = '#1b8a55'; c.fillRect(-10, -24, 6, 6); c.fillRect(-2, -12, 5, 5);
    c.fillStyle = '#fff'; c.fillRect(-12, -26, 9, 9); c.fillRect(4, -26, 9, 9);
    c.fillStyle = '#14092b'; c.fillRect(-9, -23, 4, 5); c.fillRect(7, -23, 4, 5);
    c.fillRect(-5, -12, 10, 3);
    c.restore();
  }
  function drawGlitch(c, m, t) {
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(m.x, m.y, 14, 5, 0, 0, 6.3); c.fill();
    const j = Math.sin(t * 30) > 0.7 ? 2 : 0;
    c.save(); c.translate(m.x + j, m.y - Math.abs(Math.sin(t * 10 + m.ph)) * 4);
    block(c, -10, -8, 6, 8, 2, '#3a1466'); block(c, 4, -8, 6, 8, 2, '#3a1466');
    block(c, -14, -34, 28, 26, 6, '#b04dff', '#e2b8ff');
    c.fillStyle = '#ff4fd8'; c.fillRect(-16, -44, 4, 10); c.fillRect(12, -44, 4, 10);
    c.fillStyle = '#b6ff3b'; c.fillRect(-9, -28, 7, 7); c.fillRect(3, -28, 7, 7);
    c.fillStyle = '#14092b'; c.fillRect(-7, -26, 3, 3); c.fillRect(5, -26, 3, 3);
    c.fillStyle = '#fff'; c.fillRect(-6, -16, 12, 3); c.fillRect(-6, -16, 2, 5); c.fillRect(4, -16, 2, 5);
    if (j) { c.fillStyle = 'rgba(79,227,255,.6)'; c.fillRect(-16, -22, 32, 3); }
    c.restore();
  }

  // ---------- run lifecycle ----------
  function ensureLayer() {
    let el = document.getElementById('runLayer');
    if (!el) {
      el = document.createElement('div'); el.id = 'runLayer';
      el.innerHTML = '<canvas id="runCv"></canvas>';
      document.body.appendChild(el);
    }
    return el;
  }
  function start(o) {
    if (R) abort();
    const layer = ensureLayer();
    const tb = document.getElementById('topbar');
    const top = tb ? Math.round(tb.getBoundingClientRect().bottom) : 0;
    layer.style.top = top + 'px';
    layer.classList.add('show');
    const cv = document.getElementById('runCv');
    const T = THEMES[o.theme] || THEMES.pit;
    const L = buildLevel(o);
    const floor = renderFloor(L, T);
    for (const k in keys) keys[k] = false;
    return new Promise(resolve => {
      R = {
        o, T, L, floor, cv, ctx: cv.getContext('2d'), layer, resolve, t: 0, last: performance.now(), raf: 0,
        hero: { x: 3.2 * TILE, y: 6.5 * TILE, vx: 0, vy: 0, z: 0, vz: 0, face: 1, step: 0, squash: 0, invT: 0, blink: 0, blinkT: 2, expr: 'normal', exprT: 0, look: o.hero, charged: false },
        rolf: { x: 1.4 * TILE, y: 7.2 * TILE, vx: 0, vy: 0, face: 1, step: 0 },
        rival: { x: 9 * TILE, y: 1.2 * TILE, cd: 2.2, wind: 0, n: 0, look: 0, mood: 'smug', kind: o.boss ? 'dragon' : 'mr' },
        proj: [], parts: [], texts: [], bubbles: [], cam: { x: 0, y: 0 }, shake: 0, stop: 0,
        meter: 0, dodges: 0, streak: 0, orbs: 0, hits: 0, falls: 0, cp: { x: 2.5 * TILE, y: 6.5 * TILE },
        moved: false, jumpQ: 0, ending: 0, done: false, cap: o.boss ? 40 : 46, tutT: o.first ? 0 : 99, flash: 0, gateOpen: 0
      };
      say(R.hero, pickL(LINES.heroStart), 1.8);
      setTimeout(() => { if (R) say(R.rolf, o.first ? LINES.rolfTut[0] : pickL(LINES.rolf), 2.6); }, 900);
      setTimeout(() => { if (R) say(R.rival, R.rival.kind === 'dragon' ? pickL(LINES.dragon) : 'Ready for my POP QUIZ?', 2.4); }, 1900);
      resize();
      R.raf = requestAnimationFrame(loop);
    });
  }
  function resize() {
    if (!R) return;
    // layout size (ignores the entrance scale animation)
    const r = { width: R.layer.offsetWidth || window.innerWidth, height: R.layer.offsetHeight || (window.innerHeight - 66) };
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    R.vw = r.width; R.vh = r.height; R.dpr = dpr;
    R.cv.width = Math.round(r.width * dpr); R.cv.height = Math.round(r.height * dpr);
    R.cv.style.width = r.width + 'px'; R.cv.style.height = r.height + 'px';
    R.zoom = clamp(r.height / 640, 0.8, 1.5);
  }
  window.addEventListener('resize', resize);
  function finish(res) {
    if (!R) return;
    const run = R;
    cancelAnimationFrame(run.raf);
    run.layer.classList.remove('show');
    R = null;
    for (const k in keys) keys[k] = false;
    run.resolve(Object.assign({ orbs: run.orbs, dodges: run.dodges, hits: run.hits, falls: run.falls, charged: run.meter >= 100, time: Math.round(run.t) }, res || {}));
  }
  function abort() { finish({ aborted: true }); }

  function say(ent, text, dur) {
    if (!R) return;
    R.bubbles = R.bubbles.filter(b => b.ent !== ent);
    R.bubbles.push({ ent, text, t: dur || 2.2 });
  }
  function sfx(n) { try { R && R.o.sfx && R.o.sfx[n] && R.o.sfx[n](); } catch (e) { /* audio is optional */ } }
  function tone(f, d, ty, v, f2) { try { R && R.o.tone && R.o.tone(f, d, ty, v, null, f2); } catch (e) { /* optional */ } }
  function puff(x, y, cols, n, spd, size, up) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = spd * (0.4 + Math.random() * 0.8); R.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6 - (up || 0), life: 0.5 + Math.random() * 0.4, max: 0.9, col: cols[i % cols.length], size: size * (0.6 + Math.random() * 0.6) }); }
  }
  function floatText(x, y, txt, col, big) { R.texts.push({ x, y, txt, col, t: 1.1, big }); }
  function tileAt(px, py) { const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE); if (ty < 0 || ty >= ROWS || tx < 0 || tx >= R.L.W) return 1; return R.L.g[ty][tx]; }
  function blocked(x, y) { // hero feet box 30x18
    return tileAt(x - 15, y - 14) === 1 || tileAt(x + 15, y - 14) === 1 || tileAt(x - 15, y + 2) === 1 || tileAt(x + 15, y + 2) === 1;
  }
  function decoyOn() { return !!(R && R.decoy && R.decoy.t > 0); } // PQ decoy: threats distracted
  function hurt(src, kb) {
    const h = R.hero;
    if (h.invT > 0 || R.ending || decoyOn()) return;
    h.invT = 1.3; h.expr = 'hurt'; h.exprT = 0.7;
    R.hits++; R.streak = 0;
    if (!h.charged) R.meter = Math.max(0, R.meter - 12);
    const a = Math.atan2(h.y - src.y, h.x - src.x);
    h.vx = Math.cos(a) * (kb || 420); h.vy = Math.sin(a) * (kb || 420);
    R.shake = 12; R.stop = 0.07; sfx('hit');
    puff(h.x, h.y - 28, ['#fff', '#ff6b8f', h.look.c1], 18, 260, 7, 60);
    floatText(h.x, h.y - 80, h.charged ? 'OOF!' : 'OOF! -12', '#ff6b8f');
    if (Math.random() < 0.7) say(h, pickL(LINES.heroHit), 1.2);
    if (Math.random() < 0.6) { const rv = R.rival; rv.mood = 'smug'; say(rv, rv.kind === 'dragon' ? 'HA! Overdue fine!' : pickL(LINES.mrHit), 1.6); }
  }
  function addMeter(n, x, y, label, col) {
    const was = R.meter;
    R.meter = Math.min(100, R.meter + n);
    floatText(x, y, label + ' +' + n, col || '#4fe3ff');
    if (was < 100 && R.meter >= 100) {
      R.hero.charged = true; R.shake = 8; sfx('legendary');
      puff(R.hero.x, R.hero.y - 30, ['#4fe3ff', '#fff', '#b6ff3b'], 40, 320, 8, 80);
      floatText(R.hero.x, R.hero.y - 110, 'SPELL CHARGE READY!', '#b6ff3b', true);
      say(R.rolf, 'Mrrow! You are CHARGED!', 2);
    }
  }

  function loop(now) {
    if (!R) return;
    let dt = Math.min(0.05, (now - R.last) / 1000); R.last = now;
    const book = document.getElementById('book');
    const paused = (book && book.classList.contains('show')) || document.hidden;
    if (!paused) {
      if (R.stop > 0) { R.stop -= dt; dt = 0; }
      update(dt);
    }
    if (R) { draw(); R.raf = requestAnimationFrame(loop); }
  }

  function update(dt) {
    const h = R.hero, L = R.L, o = R.o;
    R.t += dt;
    if (R.decoy && R.decoy.t > 0) R.decoy.t -= dt;
    if (R.tutT < 99) R.tutT += dt;
    // ----- ending into the gate -----
    if (R.ending > 0) {
      R.ending += dt;
      h.x = lerp(h.x, L.gate.x + 24, 0.12); h.y = lerp(h.y, L.gate.y, 0.12); h.z = Math.sin(Math.min(1, R.ending / 0.6) * 3.14) * 40;
      R.flash = clamp((R.ending - 0.45) / 0.45, 0, 1);
      if (R.ending > 0.95) { finish({}); return; }
      stepParts(dt);
      return;
    }
    // ----- hero input -----
    let ix = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), iy = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
    if (ix && iy) { ix *= 0.7071; iy *= 0.7071; }
    const ACC = 2600, MAX = 310;
    if (h.exprT <= 0 || h.expr !== 'hurt') {
      h.vx += ix * ACC * dt; h.vy += iy * ACC * dt;
    }
    const fr = Math.pow(ix || iy ? 0.9 : 0.78, dt * 60);
    if (!ix) h.vx *= fr; if (!iy) h.vy *= fr;
    const sp = Math.hypot(h.vx, h.vy), mx = h.invT > 1.0 ? 480 : MAX;
    if (sp > mx) { h.vx *= mx / sp; h.vy *= mx / sp; }
    if (ix) h.face = ix > 0 ? 1 : -1;
    // jump
    if (R.jumpQ > 0) { R.jumpQ -= dt; if (h.z <= 0) { h.vz = 560; h.z = 0.1; R.jumpQ = 0; h.squash = 0.6; tone(300, 0.16, 'square', 0.07, 760); puff(h.x, h.y, ['#fff', R.T.wallTop], 6, 120, 5); } }
    if (h.z > 0 || h.vz > 0) {
      h.vz -= 1750 * dt; h.z += h.vz * dt;
      if (h.z <= 0) { h.z = 0; h.vz = 0; h.squash = 0.8; sfx('thump'); puff(h.x, h.y, ['#fff', R.T.wallTop], 8, 140, 5); }
    }
    h.squash = Math.max(0, h.squash - dt * 4);
    // move with collision (axis separated)
    const nx = h.x + h.vx * dt; if (!blocked(nx, h.y)) h.x = nx; else h.vx *= -0.2;
    const ny = h.y + h.vy * dt; if (!blocked(h.x, ny)) h.y = ny; else h.vy *= -0.2;
    if (sp > 40 && h.z <= 0) { h.step += dt * 15; if (Math.random() < dt * 10) R.parts.push({ x: h.x - h.face * 14, y: h.y, vx: -h.vx * 0.1, vy: -20, life: 0.35, max: 0.35, col: 'rgba(255,255,255,.5)', size: 5 }); }
    h.invT = Math.max(0, h.invT - dt);
    if (h.exprT > 0) { h.exprT -= dt; if (h.exprT <= 0) h.expr = 'normal'; }
    else if (h.expr === 'normal' && sp > 200) h.expr = 'determined';
    else if (h.expr === 'determined' && sp < 100) h.expr = 'normal';
    h.blinkT -= dt; if (h.blinkT <= 0) { h.blink = 0.12; h.blinkT = 2 + Math.random() * 2.5; } if (h.blink > 0) h.blink -= dt;
    // ground hazards (only when on the ground)
    if (h.z <= 0) {
      const tl = tileAt(h.x, h.y - 6);
      if (tl === 2) { // fell in a pit: forgiving respawn at checkpoint
        R.falls++; R.shake = 10; sfx('whoosh'); tone(600, 0.5, 'sine', 0.08, 120);
        puff(h.x, h.y, ['#000', '#3a1466', '#fff'], 16, 200, 7);
        floatText(h.x, h.y - 60, 'FELL! Back to checkpoint', '#ff6b8f');
        h.x = R.cp.x; h.y = R.cp.y; h.vx = h.vy = 0; h.invT = 1.2; h.expr = 'hurt'; h.exprT = 0.6;
        if (!h.charged) R.meter = Math.max(0, R.meter - 10);
        say(R.rolf, 'Mrrp! SPACE jumps over holes!', 2.2);
      } else if (tl === 3 && spikeOn(Math.floor(h.x / TILE), Math.floor((h.y - 6) / TILE))) hurt({ x: h.x, y: h.y + 10 }, 300);
    }
    // ----- Rolf follows (sidekick) -----
    const k = R.rolf, tx = h.x - h.face * 46, ty = h.y + 16;
    const dx = tx - k.x, dy = ty - k.y, dd = Math.hypot(dx, dy);
    if (dd > 8) { const s = Math.min(dd * 5, 380); k.vx = dx / dd * s; k.vy = dy / dd * s; } else { k.vx *= 0.8; k.vy *= 0.8; }
    if (dd > 400) { k.x = tx; k.y = ty; }
    k.x += k.vx * dt; k.y += k.vy * dt; if (Math.abs(k.vx) > 20) k.face = k.vx > 0 ? 1 : -1; k.step += dt * 14;
    if (Math.random() < dt * 0.09 && !R.bubbles.some(b => b.ent === k)) say(k, pickL(LINES.rolf), 2.2);
    if (o.first && R.tutT > 7 && R.tutT < 7.1) say(k, LINES.rolfTut[1], 2.4);
    // ----- camera -----
    const vw = R.vw / R.zoom, vh = R.vh / R.zoom;
    const camTX = clamp(h.x - vw * 0.38 + h.vx * 0.25, 0, L.W * TILE - vw), camTY = clamp(h.y - vh * 0.55, -70, Math.max(-70, ROWS * TILE - vh));
    R.cam.x = lerp(R.cam.x, camTX, 1 - Math.pow(0.0015, dt)); R.cam.y = lerp(R.cam.y, camTY, 1 - Math.pow(0.0015, dt));
    // ----- rival throws -----
    const rv = R.rival;
    const rx = clamp(R.cam.x + vw * 0.66, 6 * TILE, L.W * TILE - 5 * TILE);
    rv.x = lerp(rv.x, rx, 1 - Math.pow(0.2, dt)); rv.y = R.cam.y + (rv.kind === 'dragon' ? 200 : 168);
    rv.look = clamp((h.x - rv.x) / 200, -1, 1);
    const started = R.moved || R.t > 3.5;
    if (decoyOn()) { rv.wind = 0; rv.mood = 'shock'; rv.look = clamp((R.decoy.x - rv.x) / 200, -1, 1); }
    else if (started && h.x < L.gate.x - 200) {
      if (rv.wind > 0) {
        rv.wind -= dt;
        if (rv.wind <= 0) {
          rv.n++;
          const fx = rv.x + 30, fy = rv.y - 60;
          const lead = 0.38, px = h.x + h.vx * lead, py = h.y - 20 + h.vy * lead;
          const base = Math.atan2(py - fy, px - fx), spd = o.boss ? 330 : 290;
          const spread = (rv.n % 4 === 0) ? [-0.28, 0, 0.28] : (o.boss && rv.n % 3 === 0) ? [-0.16, 0.16] : [0];
          spread.forEach(s => R.proj.push({ x: fx, y: fy, vx: Math.cos(base + s) * spd, vy: Math.sin(base + s) * spd, life: 4, minD: 1e9, done: false, kind: rv.kind === 'dragon' ? 'page' : 'plane', rot: base + s }));
          sfx('whoosh');
          if (Math.random() < 0.22) say(rv, rv.kind === 'dragon' ? pickL(LINES.dragon) : pickL(LINES.mr), 1.8);
        }
      } else {
        rv.cd -= dt;
        if (rv.cd <= 0) { rv.wind = 0.42; rv.cd = (o.boss ? 0.95 : 1.25) + Math.random() * 0.5; rv.mood = 'smug'; }
      }
    }
    // ----- projectiles -----
    for (const p of R.proj) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      const d = Math.hypot(p.x - h.x, p.y - (h.y - 30));
      if (!p.done && !decoyOn()) {
        if (d < 28 && h.z < 24 && h.invT <= 0) { p.done = true; p.life = 0; hurt(p, 380); }
        else {
          p.minD = Math.min(p.minD, d);
          if (p.minD < 64 && d > p.minD + 40) { // it passed close by: a real dodge
            p.done = true; R.dodges++; R.streak++;
            addMeter(p.minD < 40 ? 10 : 7, h.x, h.y - 90, p.minD < 40 ? 'CLOSE DODGE!' : 'DODGE!', p.minD < 40 ? '#ffd23f' : '#4fe3ff');
            tone(880, 0.08, 'square', 0.05, 1320);
            if (R.streak >= 3) floatText(h.x, h.y - 120, 'x' + R.streak + ' DODGE STREAK', '#ff4fd8');
            if (Math.random() < 0.3) say(h, pickL(LINES.heroDodge), 1.1);
            if (Math.random() < 0.25) { rv.mood = 'shock'; say(rv, rv.kind === 'dragon' ? 'GRRR! Hold STILL!' : pickL(LINES.mrDodged), 1.4); }
          }
        }
      }
      if (Math.random() < dt * 30) R.parts.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.25, max: 0.25, col: p.kind === 'page' ? 'rgba(255,176,112,.7)' : 'rgba(255,255,255,.55)', size: 4 });
    }
    R.proj = R.proj.filter(p => p.life > 0);
    // ----- mobs -----
    for (const m of L.mobs) {
      m.sayT -= dt;
      if (m.kind === 'blorb') {
        const ny2 = m.y + m.vy * dt;
        if (tileAt(m.x, ny2 + (m.vy > 0 ? 12 : -12)) === 1) m.vy = -m.vy; else m.y = ny2;
      } else {
        const tg = decoyOn() ? R.decoy : h, ddx = tg.x - m.x, ddy = tg.y - m.y, d2 = Math.hypot(ddx, ddy);
        if (d2 < 360 && d2 > 1) { const s = 110; const nx2 = m.x + ddx / d2 * s * dt, ny3 = m.y + ddy / d2 * s * dt; if (tileAt(nx2, m.y) !== 1) m.x = nx2; if (tileAt(m.x, ny3) !== 1) m.y = ny3; }
      }
      if (m.sayT <= 0) { m.sayT = 5 + Math.random() * 6; if (Math.abs(m.x - h.x) < 600) say(m, pickL(m.kind === 'blorb' ? LINES.blorb : LINES.glitch), 1.4); }
      if (Math.hypot(m.x - h.x, m.y - h.y) < 30 && h.z < 18) hurt(m, 400);
    }
    // ----- orbs -----
    for (const q of L.orbs) {
      if (q.got) continue;
      if (Math.hypot(q.x - h.x, q.y - (h.y - 10)) < 34) {
        q.got = true; R.orbs++; sfx('coin');
        puff(q.x, q.y - 16, ['#ffd23f', '#fff', R.o.ruleColor || '#ff4fd8'], 14, 220, 6, 60);
        addMeter(6, q.x, q.y - 50, '💎+1  ⚡', '#ffd23f');
        if (Math.random() < 0.3) { h.expr = 'happy'; h.exprT = 0.6; say(h, pickL(LINES.heroOrb), 1); }
      }
    }
    // ----- checkpoints -----
    for (const cp of L.cps) {
      if (!cp.on && h.x > cp.x - 20) { /* crossing the flag's column counts: forgiving */
        cp.on = true; cp.t = 0; R.cp = { x: cp.x, y: cp.y + 4 };
        sfx('fanfare'); puff(cp.x, cp.y - 40, ['#b6ff3b', '#fff', '#ffd23f'], 26, 260, 7, 80);
        floatText(cp.x, cp.y - 110, 'CHECKPOINT!', '#b6ff3b', true);
        h.expr = 'happy'; h.exprT = 0.9; say(R.rolf, 'Checkpoint saved! Mrrp!', 1.8);
      }
      cp.t += dt;
    }
    // ----- gate -----
    R.gateOpen = Math.min(1, R.gateOpen + dt * (h.x > L.gate.x - 700 ? 2 : 0));
    if (h.x > L.gate.x - 30) { /* the whole gate column is the trigger */ R.ending = 0.001; sfx('legendary'); say(h, 'SPELL TIME!', 1.2); }
    // safety cap so a stuck player is never trapped: Rolf "finds a shortcut"
    if (R.t > R.cap && !R.ending) {
      puff(h.x, h.y - 30, ['#fff', '#c77dff'], 30, 300, 8);
      h.x = L.gate.x - 120; h.y = L.gate.y; R.cam.x = clamp(h.x - vw * 0.5, 0, L.W * TILE - vw);
      say(R.rolf, 'Psst! I found a shortcut!', 2); R.cap = 1e9; R.proj = []; R.ending = 0.001; sfx('legendary');
    }
    // bubbles
    for (const b of R.bubbles) b.t -= dt;
    R.bubbles = R.bubbles.filter(b => b.t > 0);
    stepParts(dt);
    R.shake = Math.max(0, R.shake - dt * 40);
  }
  function stepParts(dt) {
    for (const p of R.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt * 0.4; p.vx *= 0.96; p.life -= dt; }
    R.parts = R.parts.filter(p => p.life > 0);
    if (R.parts.length > 400) R.parts.splice(0, R.parts.length - 400);
    for (const t of R.texts) { t.t -= dt; t.y -= 40 * dt; }
    R.texts = R.texts.filter(t => t.t > 0);
  }
  function spikeOn(tx, ty) { return !decoyOn() && ((R.t + (tx + ty) * 0.15) % 2.4) > 1.3; }

  // ---------- drawing ----------
  function draw() {
    const c = R.ctx, T = R.T, L = R.L, z = R.zoom, dpr = R.dpr, t = R.t;
    const vw = R.vw / z, vh = R.vh / z;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.imageSmoothingEnabled = false;
    // sky
    const sg = c.createLinearGradient(0, 0, 0, R.vh); sg.addColorStop(0, T.sky1); sg.addColorStop(1, T.sky2);
    c.fillStyle = sg; c.fillRect(0, 0, R.vw, R.vh);
    // parallax blocky skyline
    c.fillStyle = 'rgba(0,0,0,.25)';
    for (let i = 0; i < 30; i++) { const bx = ((i * 97 - R.cam.x * 0.3) % (R.vw + 200) + R.vw + 200) % (R.vw + 200) - 100; const bh = 40 + (i * 53) % 90; c.fillRect(bx, R.vh * 0.18 - bh * 0.4, 70, bh); }
    const sx = R.shake ? (Math.random() - 0.5) * R.shake : 0, sy = R.shake ? (Math.random() - 0.5) * R.shake : 0;
    c.setTransform(dpr * z, 0, 0, dpr * z, (-R.cam.x * z + sx) * dpr, (-R.cam.y * z + sy) * dpr);
    // floor (prerendered), cropped to view
    const x0 = Math.max(0, Math.floor(R.cam.x)), w0 = Math.min(R.floor.width - x0, Math.ceil(vw) + 2);
    const y0 = Math.max(0, Math.floor(R.cam.y)), h0 = Math.min(R.floor.height - y0, Math.ceil(vh) + 2);
    if (w0 > 0 && h0 > 0) c.drawImage(R.floor, x0, y0, w0, h0, x0, y0, w0, h0);
    // spikes (animated glowing floor)
    const tx0 = Math.max(0, Math.floor(R.cam.x / TILE) - 1), tx1 = Math.min(L.W - 1, Math.ceil((R.cam.x + vw) / TILE) + 1);
    for (let y = 2; y < ROWS - 1; y++) for (let x = tx0; x <= tx1; x++) if (L.g[y][x] === 3) {
      const on = spikeOn(x, y), ph = ((t + (x + y) * 0.15) % 2.4);
      c.fillStyle = on ? T.spike : 'rgba(0,0,0,.35)'; c.fillRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
      if (!on && ph > 0.9) { c.fillStyle = 'rgba(255,255,255,' + (0.15 + Math.sin(t * 30) * 0.1) + ')'; c.fillRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6); }
      if (on) { c.fillStyle = '#fff6'; for (let i = 0; i < 3; i++) c.fillRect(x * TILE + 8 + i * 13, y * TILE + 10 + ((i * 7 + Math.floor(t * 8)) % 20), 6, 10); }
    }
    // gate (behind entities)
    drawGate(c, L.gate, t);
    // depth-sorted drawables
    const ds = [];
    for (let y = 0; y < ROWS; y++) for (let x = tx0; x <= tx1; x++) if (L.g[y][x] === 1) ds.push({ y: (y + 1) * TILE, f: 'wall', x, ty: y });
    for (const q of L.orbs) if (!q.got && q.x > R.cam.x - 60 && q.x < R.cam.x + vw + 60) ds.push({ y: q.y + 10, f: 'orb', q });
    for (const cp of L.cps) ds.push({ y: cp.y + 6, f: 'cp', cp });
    for (const m of L.mobs) if (m.x > R.cam.x - 80 && m.x < R.cam.x + vw + 80) ds.push({ y: m.y, f: m.kind, m });
    ds.push({ y: R.hero.y, f: 'hero' }); ds.push({ y: R.rolf.y, f: 'rolf' });
    ds.sort((a, b) => a.y - b.y);
    for (const d of ds) {
      if (d.f === 'wall') {
        const top = d.ty <= 1;
        block(c, d.x * TILE, d.ty * TILE + 8, TILE, TILE - 8, 16, top ? shade(T.wall, 0.7) : T.wall, top ? shade(T.wallTop, 0.8) : T.wallTop);
        c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(d.x * TILE + 8, d.ty * TILE + 18, 10, 10); c.fillRect(d.x * TILE + 28, d.ty * TILE + 30, 8, 8);
      } else if (d.f === 'orb') {
        const q = d.q, b = Math.sin(t * 4 + q.ph) * 5;
        c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(q.x, q.y + 8, 10, 4, 0, 0, 6.3); c.fill();
        c.save(); c.translate(q.x, q.y - 14 + b); c.rotate(0.785 + t * 1.5 % 6.28 * 0);
        c.fillStyle = 'rgba(255,210,63,.3)'; c.fillRect(-14, -14, 28, 28);
        c.fillStyle = '#ffd23f'; c.fillRect(-9, -9, 18, 18); c.fillStyle = '#fff7c0'; c.fillRect(-9, -9, 8, 8);
        c.restore();
      } else if (d.f === 'cp') drawCheckpoint(c, d.cp, t);
      else if (d.f === 'blorb') drawBlorb(c, d.m, t);
      else if (d.f === 'glitch') drawGlitch(c, d.m, t);
      else if (d.f === 'hero') drawHero(c, R.hero, t);
      else if (d.f === 'rolf') drawRolf(c, R.rolf, t);
    }
    if (decoyOn()) { // glowing decoy lure + "?" over distracted threats
      const dc = R.decoy, gr = c.createRadialGradient(dc.x, dc.y - 14, 2, dc.x, dc.y - 14, 50);
      gr.addColorStop(0, 'rgba(255,230,120,0.9)'); gr.addColorStop(1, 'rgba(255,210,94,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(dc.x, dc.y - 14, 50, 0, 7); c.fill();
      c.fillStyle = '#ffd25e'; c.fillRect(dc.x - 9, dc.y - 32, 18, 24); c.fillStyle = '#fff'; c.fillRect(dc.x - 4, dc.y - 27, 8, 7);
      c.textAlign = 'center'; c.font = `900 22px ${FONT}`; c.lineWidth = 5; c.strokeStyle = '#14092b'; c.fillStyle = '#fff';
      c.strokeText('DECOY', dc.x, dc.y - 42); c.fillText('DECOY', dc.x, dc.y - 42);
      c.font = `900 34px ${FONT}`; c.fillStyle = '#ffd23f';
      const q = (x, y) => { c.strokeText('?', x, y + Math.sin(t * 8) * 3); c.fillText('?', x, y + Math.sin(t * 8) * 3); };
      q(R.rival.x, R.rival.y - 90); for (const m of L.mobs) q(m.x, m.y - 50);
    }
    // projectiles (fly above everything on the ground)
    for (const p of R.proj) {
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(p.x, p.y + 26, 10, 4, 0, 0, 6.3); c.fill();
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1.45, 1.45);
      if (p.kind === 'page') { c.rotate(t * 8); c.fillStyle = '#fff3d6'; c.fillRect(-12, -15, 24, 30); c.fillStyle = '#c9a87a'; for (let i = 0; i < 4; i++) c.fillRect(-8, -10 + i * 6, 16, 2); }
      else { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(18, 0); c.lineTo(-14, -12); c.lineTo(-8, 0); c.lineTo(-14, 12); c.closePath(); c.fill(); c.fillStyle = '#cfd6ff'; c.beginPath(); c.moveTo(18, 0); c.lineTo(-8, 0); c.lineTo(-14, 12); c.closePath(); c.fill(); c.fillStyle = '#ff3b6b'; c.fillRect(-6, -2, 6, 4); }
      c.restore();
    }
    // rival in the sky
    if (R.rival.kind === 'dragon') drawDragon(c, R.rival, t); else drawMr(c, R.rival, t);
    // particles
    for (const p of R.parts) { c.globalAlpha = clamp(p.life / p.max, 0, 1); c.fillStyle = p.col; c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
    c.globalAlpha = 1;
    // floating texts
    c.textAlign = 'center';
    for (const ft of R.texts) {
      c.globalAlpha = clamp(ft.t * 2, 0, 1); c.font = `900 ${ft.big ? 32 : 24}px ${FONT}`;
      c.lineWidth = 5; c.strokeStyle = '#14092b'; c.strokeText(ft.txt, ft.x, ft.y); c.fillStyle = ft.col; c.fillText(ft.txt, ft.x, ft.y);
    }
    c.globalAlpha = 1;
    // speech bubbles (screen-scale text)
    R._bub = [];
    for (const b of R.bubbles) drawBubble(c, b);
    // ---- HUD (screen space) ----
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawHUD(c);
    if (R.flash > 0) { c.fillStyle = `rgba(255,255,255,${R.flash})`; c.fillRect(0, 0, R.vw, R.vh); }
  }
  function drawGate(c, g, t) {
    const col = R.o.ruleColor || '#ff4fd8', op = R.gateOpen;
    const x = g.x - 10, y = g.y + 30;
    // pillars
    block(c, x - 30, y - 150, 26, 150, 10, '#3a2a6a', '#6a5aa8'); block(c, x + 72, y - 150, 26, 150, 10, '#3a2a6a', '#6a5aa8');
    block(c, x - 34, y - 176, 136, 26, 10, '#4a3a80', '#8a7ad8');
    // portal swirl
    const gr = c.createRadialGradient(x + 34, y - 75, 4, x + 34, y - 75, 70);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, col); gr.addColorStop(1, 'rgba(20,8,52,0)');
    c.globalAlpha = 0.55 + op * 0.45; c.fillStyle = gr; c.fillRect(x - 4, y - 150, 76, 150);
    c.globalAlpha = 1;
    for (let i = 0; i < 6; i++) { const a = t * 3 + i * 1.05, r = 22 + (i % 3) * 8; c.fillStyle = i % 2 ? '#fff' : col; c.fillRect(x + 34 + Math.cos(a) * r - 3, y - 75 + Math.sin(a) * r * 1.4 - 3, 6, 6); }
    c.font = `900 20px ${FONT}`; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#14092b';
    c.strokeText('SPELL GATE', x + 34, y - 186); c.fillStyle = '#ffd23f'; c.fillText('SPELL GATE', x + 34, y - 186);
  }
  function drawCheckpoint(c, cp, t) {
    block(c, cp.x - 4, cp.y - 70, 8, 70, 3, '#cfd8e3');
    const up = cp.on ? Math.min(1, cp.t * 3) : 0;
    const fy = cp.y - 30 - up * 34, wav = Math.sin(t * 8) * 3;
    c.fillStyle = cp.on ? '#b6ff3b' : '#6b6d78';
    c.fillRect(cp.x + 4, fy - 14 + wav * 0.3, 30, 9); c.fillRect(cp.x + 4, fy - 5, 24 + wav, 9);
    block(c, cp.x - 14, cp.y - 6, 28, 8, 4, '#4a3a80');
  }
  function drawBubble(c, b) {
    const e = b.ent;
    let x = e.x, y = e.y;
    if (e === R.rival) y -= R.rival.kind === 'dragon' ? 130 : 100; else if (e === R.hero) y -= 112 + R.hero.z; else if (e === R.rolf) y -= 66; else y -= 52;
    c.font = `800 19px ${BODYF}`;
    const w = c.measureText(b.text).width + 26, h = 34;
    const a = clamp(b.t * 4, 0, 1);
    c.globalAlpha = a;
    let bx = x - w / 2;
    let by = y - h;
    if (e === R.rival) { bx = x + 48; by = y + 10; } // beside his head, clear of the HUD
    const vw = R.vw / R.zoom; bx = clamp(bx, R.cam.x + 10, R.cam.x + vw - w - 10); // keep on screen
    // stack bubbles so two speakers never cover each other
    for (let k = 0; k < 4; k++) { const hit = R._bub.find(q => bx < q.x + q.w && bx + w > q.x && by < q.y + q.h + 6 && by + h + 6 > q.y); if (!hit) break; by = hit.y - h - 8; }
    R._bub.push({ x: bx, y: by, w, h });
    y = by + h;
    c.fillStyle = '#fff'; rr(c, bx, by, w, h, 12); c.fill();
    c.lineWidth = 3; c.strokeStyle = e === R.rival ? '#ff9440' : e === R.hero ? (R.hero.look.c1 || '#ff4fd8') : '#14092b'; c.stroke();
    if (e === R.rival) { c.beginPath(); c.moveTo(bx + 1, by + 10); c.lineTo(bx - 12, by + 20); c.lineTo(bx + 1, by + 24); c.closePath(); c.fillStyle = '#fff'; c.fill(); }
    else { const tx = clamp(x, bx + 14, bx + w - 14); c.beginPath(); c.moveTo(tx - 7, by + h - 1); c.lineTo(tx, by + h + 10); c.lineTo(tx + 7, by + h - 1); c.closePath(); c.fillStyle = '#fff'; c.fill(); }
    c.fillStyle = '#2a0f5c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.text, bx + w / 2, by + h / 2 + 1); c.textBaseline = 'alphabetic';
    c.globalAlpha = 1;
  }
  function drawHUD(c) {
    const W = R.vw, H = R.vh;
    // dodge meter (left)
    const mx = 18, my = 16, mw = Math.min(300, W * 0.26);
    c.fillStyle = 'rgba(10,3,30,.82)'; rr(c, mx, my, mw + 24, 64, 14); c.fill();
    c.strokeStyle = R.meter >= 100 ? '#b6ff3b' : 'rgba(79,227,255,.6)'; c.lineWidth = 2; c.stroke();
    c.font = `900 18px ${FONT}`; c.textAlign = 'left'; c.fillStyle = R.meter >= 100 ? '#b6ff3b' : '#4fe3ff';
    c.fillText(R.meter >= 100 ? '⚡ CHARGED: next 3 spells x1.5' : '⚡ DODGE METER', mx + 12, my + 24);
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(mx + 12, my + 36, mw, 16);
    const gg = c.createLinearGradient(mx + 12, 0, mx + 12 + mw, 0); gg.addColorStop(0, '#4fe3ff'); gg.addColorStop(1, '#b6ff3b');
    c.fillStyle = gg; c.fillRect(mx + 12, my + 36, mw * R.meter / 100, 16);
    c.fillStyle = 'rgba(10,3,30,.9)'; for (let i = 1; i < 10; i++) c.fillRect(mx + 12 + mw * i / 10 - 1, my + 36, 2, 16);
    // progress track (center)
    const pw = Math.min(420, W * 0.32), px = W / 2 - pw / 2, py = 30;
    c.fillStyle = 'rgba(10,3,30,.82)'; rr(c, px - 16, 12, pw + 32, 46, 14); c.fill();
    c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(px, py + 6, pw, 6);
    const gx = R.L.gate.x, prog = clamp((R.hero.x - 2.5 * TILE) / (gx - 2.5 * TILE), 0, 1);
    c.fillStyle = '#b6ff3b'; c.fillRect(px, py + 6, pw * prog, 6);
    R.L.cps.forEach(cp => { const q = (cp.x - 2.5 * TILE) / (gx - 2.5 * TILE); c.fillStyle = cp.on ? '#b6ff3b' : '#9a86d8'; c.fillRect(px + pw * q - 3, py, 6, 18); });
    c.fillStyle = R.o.ruleColor || '#ff4fd8'; c.fillRect(px + pw - 8, py - 4, 16, 26);
    c.fillStyle = R.hero.look.c1; c.fillRect(px + pw * prog - 9, py, 18, 18); c.fillStyle = '#fff'; c.fillRect(px + pw * prog - 5, py + 5, 4, 4); c.fillRect(px + pw * prog + 2, py + 5, 4, 4);
    c.font = `800 15px ${BODYF}`; c.textAlign = 'center'; c.fillStyle = '#cbb8ff'; c.fillText('to the SPELL GATE', W / 2, py + 34);
    // orbs (right)
    const ox = W - 18;
    c.fillStyle = 'rgba(10,3,30,.82)'; rr(c, ox - 150, 16, 150, 48, 14); c.fill();
    c.font = `900 24px ${FONT}`; c.textAlign = 'right'; c.fillStyle = '#ffd23f'; c.fillText('💎 +' + R.orbs, ox - 16, 49);
    // controls chip (bottom)
    const txt = 'WASD / ARROWS move  ·  SPACE jump  ·  dodge planes, grab 💎, reach the gate';
    c.font = `800 18px ${BODYF}`; const tw = c.measureText(txt).width + 36;
    c.fillStyle = 'rgba(10,3,30,.78)'; rr(c, W / 2 - tw / 2, H - 50, tw, 36, 12); c.fill();
    c.fillStyle = '#fff6ff'; c.textAlign = 'center'; c.fillText(txt, W / 2, H - 26);
    // first-run tutorial card
    if (R.tutT < 6.5 && !(R.moved && R.tutT > 2.5)) {
      const a = clamp(Math.min(R.tutT * 3, (6.5 - R.tutT) * 2), 0, 1);
      c.globalAlpha = a;
      const bw = 560, bh = 190, bx = W / 2 - bw / 2, by = H * 0.36 - bh / 2;
      c.fillStyle = 'rgba(14,5,40,.92)'; rr(c, bx, by, bw, bh, 22); c.fill(); c.strokeStyle = '#ff4fd8'; c.lineWidth = 4; c.stroke();
      c.font = `900 28px ${FONT}`; c.fillStyle = '#ffd23f'; c.textAlign = 'center'; c.fillText('GATE RUN!', W / 2, by + 40);
      const key = (k, x, y, w) => { c.fillStyle = '#3a1d86'; rr(c, x, y, w || 44, 44, 9); c.fill(); c.fillStyle = '#5126b3'; rr(c, x, y, w || 44, 38, 9); c.fill(); c.fillStyle = '#fff'; c.font = `900 20px ${BODYF}`; c.fillText(k, x + (w || 44) / 2, y + 27); };
      const kx = bx + 60, ky = by + 62;
      key('W', kx + 48, ky); key('A', kx, ky + 48); key('S', kx + 48, ky + 48); key('D', kx + 96, ky + 48);
      key('SPACE', kx + 190, ky + 48, 130);
      c.font = `800 18px ${BODYF}`; c.fillStyle = '#cbb8ff'; c.fillText('move (or arrows)', kx + 70, by + 178); c.fillText('jump holes + planes', kx + 255, by + 178);
      c.fillStyle = '#b6ff3b'; c.font = `900 20px ${BODYF}`; c.textAlign = 'left'; c.fillText('Dodges fill the', kx + 345, ky + 30); c.fillText('meter ⚡ = x1.5', kx + 345, ky + 56); c.fillText('spell damage!', kx + 345, ky + 82);
      c.globalAlpha = 1;
    }
  }

  window.addEventListener('pq:decoy', (e) => {
    if (!R || R.ending) return;
    R.decoy = { x: R.hero.x, y: R.hero.y, t: ((e.detail && e.detail.ms) || 8000) / 1000 };
    tone(500, 0.15, 'square', 0.08, 1200); say(R.hero, 'Decoy out!', 1.4);
  });
  window.SBRun = {
    start, abort,
    active: () => !!R,
    state: () => R ? { t: +R.t.toFixed(2), x: Math.round(R.hero.x), y: Math.round(R.hero.y), z: Math.round(R.hero.z), gateX: R.L.gate.x, meter: R.meter, dodges: R.dodges, orbs: R.orbs, hits: R.hits, falls: R.falls, ending: R.ending > 0, moved: R.moved } : null,
    // QA only: teleport next to the gate (the real path is walking there)
    warpToGate: () => { if (R) { R.hero.x = R.L.gate.x - 90; R.hero.y = R.L.gate.y; } }
  };
})();
