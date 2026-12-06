/* Robot Commander: top-down movement layer (plain Canvas 2D, pixel-voxel art).
   The hero walks the factory, pushes crates, dodges conveyors, lasers and Grumblebots,
   and reaches terminals where the sentence challenges (game.js) unlock doors and robots. */
(function () {
  const TS = 64, U = TS / 16; // tile size, art unit
  const AU = window.RC_AUDIO;
  const sfx = (n) => { try { AU && AU.sfx(n); } catch (e) {} };

  // Legend: # wall, % fake wall (secret), $ disco cube, S start, T/t terminals, D/d doors, E exit,
  // C crate, P plate, G gate, > < ^ v conveyor, i vertical laser, l horizontal laser, x spark pit,
  // g gear, e/f Grumblebot (horizontal/vertical), n Mopbot, o sleeping robot, K checkpoint.
  const MAPS = [
    ['################################',
     '#.....#.........##.....2.#.....#',
     '#.S...#..g...e..##..g....#.....#',
     '#.....i.........D...C....#..E..#',
     '#..g..i...xxx...D........d.....#',
     '#.....i...xxx...##.oP....d..g..#',
     '#..n..#....1....##.....2.#.....#',
     '###.###..T....g.####G#####.o...#',
     '#.....#.........#.......########',
     '#.g...#..>>>>>..#...t...########',
     '#..K..#.......1.#.2g....########',
     '#....1#..g......#.......########',
     '################################'],
    ['################################',
     '#......#........1.#.....2#.....#',
     '#.S....#..e.......#..g...#..E..#',
     '#......#..........D...C..d.....#',
     '#..g...#vvvv......D.f....d.....#',
     '#......#vvvv...g..#.o.P..#..o..#',
     '#...n..i..T.......#......#.....#',
     '####...#..........###G####%%####',
     '#......#xx....xx..#......#.....#',
     '#.g....#...1......#.....2#..$..#',
     '#..K...#....g.....#..t...#.g...#',
     '#....1.#..........#2..g..#.....#',
     '################################'],
    ['################################',
     '#.......#.............1.#......#',
     '#.S.....#..g.....g......#......#',
     '#.......i...............d...E..#',
     '#...g...i..>>>>>>>>>....d......#',
     '#.......i...............#..o...#',
     '#########......T........#..g...#',
     '#2....2.#...............#......#',
     '#..o....D...............########',
     '#.......D.xx....1..xx...########',
     '#.g..t..#...e......e....########',
     '#..n...2#.1g.........K..########',
     '################################'],
  ];
  const STAGE_MAP = [
    { m: 0, theme: 0, sweeps: [] },
    { m: 1, theme: 1, sweeps: [] },
    { m: 2, theme: 2, sweeps: [{ x0: 10, x1: 22, y0: 1, y1: 11, sp: 2.1 }] },
    { m: 0, theme: 3, mirror: true, sweeps: [{ x0: 7, x1: 15, y0: 1, y1: 11, sp: 2.0 }] },
    { m: 1, theme: 4, mirror: true, sweeps: [{ x0: 8, x1: 17, y0: 1, y1: 11, sp: 2.3 }] },
  ];
  const THEMES = [
    { floor: '#1b2f52', floor2: '#1f3660', wallTop: '#4a6a9c', wallFace: '#2a3f66', accent: '#3df5c4', name: 'SORTING BAY' },
    { floor: '#2a2050', floor2: '#30255c', wallTop: '#6b55a8', wallFace: '#3e2f6e', accent: '#ff5fa2', name: 'DECODER LAB' },
    { floor: '#13353a', floor2: '#173e44', wallTop: '#3f7f86', wallFace: '#25545a', accent: '#ffd23f', name: 'LASER LINE' },
    { floor: '#3a2318', floor2: '#43291c', wallTop: '#9a6a44', wallFace: '#5c3d27', accent: '#ff8a1f', name: 'REPAIR BAY' },
    { floor: '#1d2a3a', floor2: '#223246', wallTop: '#5a7890', wallFace: '#34495c', accent: '#4cc3ff', name: 'SPLICE SHOP' },
  ];
  const LINES = {
    heroStart: ['Let\'s GO, squad!', 'Commander, rolling out!', 'Time to fix this factory!'],
    heroHurt: ['Ow! Zappy!', 'Bzzt! My hair!', 'Not the goggles!'],
    heroGear: ['Shiny!', 'Ooh, a gear!', 'Mine!'],
    rolf: ['Mrrp!', '*purr*', 'Mrow, this way!', 'Meow? (follow the arrow)'],
    rolfHurt: ['MROW?!', 'Hiss! Careful!'],
    mrmStart: ['I\'ll beat you to the terminal!', 'My hover-scooter never misses!', 'Race you, Commander!', 'Ha! I already know the answer!'],
    mrmWin: ['Ha! I win this sprint!', 'Too slow, Parker!', 'Mustache power!'],
    mrmLose: ['WHAT?! You\'re fast!', 'My scooter needs new batteries...', 'Impossible! Rematch!'],
    mrmLaugh: ['Hee hee!', 'Ouch, lasers!', 'Ha! Watch the floor!'],
    grumble: ['GRUMBLE.', 'NO RUNNING!', 'Beep... grr.', 'I HATE SPLICES.'],
    mop: ['I mop up run-on sentences!', 'Shiny floor! No slipping!', 'Psst... some cracked walls are fake.'],
    bot: ['BEEP! Thanks, Commander!', 'Rebooted! I follow you!', 'Boop! Squad reporting!'],
  };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // ================= STATE =================
  const W = (window.WORLD = { active: false });
  let cv, ctx, dpr = 1, vw = 0, vh = 0, zoom = 1;
  let map = null, theme = THEMES[0], cols = 0, rows = 0, staticLayer = null;
  let cores = [], hero, followers = [], crates = [], plates = [], gates = [], beams = [], sweeps = [], enemies = [], gears = [], npcs = [], bots = [], checkpoints = [], particles = [], floats = [], bubbles = [];
  let terminals = {}, doors = { D: [], d: [] }, exitT = null, secretT = null, fakeWalls = [];
  let doorOpen = { D: 0, d: 0 }, doorAnim = { D: 0, d: 0 };
  let mrm = null, seg = 0, objective = null, onDone = null, arrived = false, segT = 0, gateOpen = false, gateHintT = 0;
  let decoyUntil = 0, decoy = null; const decoyOn = () => performance.now() < decoyUntil; // PQ decoy: threats distracted
  let cam = { x: 0, y: 0, shake: 0 }, time = 0, raf = 0, lastT = 0, hooks = {}, firstTime = true, puzzleHinted = false;
  const keys = {};

  function setup() {
    cv = document.createElement('canvas'); cv.id = 'world';
    document.body.insertBefore(cv, document.getElementById('ui'));
    ctx = cv.getContext('2d');
    resize(); window.addEventListener('resize', resize);
    const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump', KeyR: 'reset' };
    const KEY2 = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', ' ': 'jump', r: 'reset' };
    const keyOf = (e) => KEYMAP[e.code] || KEY2[(e.key || '').toLowerCase()];
    window.addEventListener('keydown', (e) => {
      if (!W.active) return;
      if (e.target && e.target.tagName === 'INPUT') return;
      const k = keyOf(e); if (!k) return;
      e.preventDefault();
      if (!keys[k]) { keys[k] = true; if (k === 'jump') jump(); if (k === 'reset') resetCrates(); }
    });
    window.addEventListener('keyup', (e) => { const k = keyOf(e); if (k) keys[k] = false; });
    window.addEventListener('blur', () => Object.keys(keys).forEach((k) => (keys[k] = false)));
  }
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    vw = window.innerWidth; vh = window.innerHeight;
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    cv.style.width = vw + 'px'; cv.style.height = vh + 'px';
    zoom = Math.max(0.75, Math.min(1.5, vh / (9.2 * TS)));
  }

  // ================= MAP BUILD =================
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? '#' : map[y][x]);
  const crateAt = (x, y) => crates.find((c) => c.tx === x && c.ty === y);
  function solidTile(x, y, forCrate) {
    const c = at(x, y);
    if (c === '#' || c === 'T' || c === 't') return true;
    if (c === 'D' || c === 'd') return doorAnim[c] < 0.85;
    if (c === 'G') return !gateOpen;
    if (forCrate && (c === 'x' || c === 'E' || c === '%' || c === '$' || c === 'G' || c === 'D' || c === 'd')) return true;
    return !!crateAt(x, y);
  }
  W.loadStage = function (si) {
    const cfg = STAGE_MAP[si] || STAGE_MAP[0];
    theme = THEMES[cfg.theme];
    let src = MAPS[cfg.m].map((r) => r);
    if (cfg.mirror) src = src.map((r) => r.split('').reverse().map((c) => (c === '>' ? '<' : c === '<' ? '>' : c)).join(''));
    rows = src.length; cols = src[0].length;
    map = src.map((r) => r.split(''));
    cores = []; crates = []; plates = []; gates = []; beams = []; enemies = []; gears = []; npcs = []; bots = []; checkpoints = []; particles = []; floats = []; bubbles = []; fakeWalls = [];
    terminals = {}; doors = { D: [], d: [] }; exitT = null; secretT = null; doorOpen = { D: 0, d: 0 }; doorAnim = { D: 0, d: 0 }; gateOpen = false;
    let start = [2, 2];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const c = map[y][x], cx = (x + 0.5) * TS, cy = (y + 0.5) * TS;
      const floor = () => (map[y][x] = '.');
      if (c === 'S') { start = [x, y]; floor(); }
      else if (c === 'C') { crates.push({ tx: x, ty: y, hx: x, hy: y, ax: x, ay: y, push: 0 }); floor(); }
      else if (c === 'P') plates.push({ tx: x, ty: y, on: false });
      else if (c === 'G') gates.push({ tx: x, ty: y });
      else if (c === 'T' || c === 't') terminals[c] = { tx: x, ty: y, done: false };
      else if (c === 'D' || c === 'd') doors[c].push({ tx: x, ty: y });
      else if (c === 'E') exitT = { tx: x, ty: y };
      else if (c === '$') secretT = { tx: x, ty: y, found: false };
      else if (c === '%') fakeWalls.push({ tx: x, ty: y });
      else if (c === 'g') { gears.push({ x: cx, y: cy, got: false, ph: Math.random() * 6 }); floor(); }
      else if (c === 'e' || c === 'f') { enemies.push({ x: cx, y: cy, dx: c === 'e' ? 1 : 0, dy: c === 'f' ? 1 : 0, sp: 2.2 * TS, ph: Math.random() * 6, sayT: 2 + Math.random() * 4 }); floor(); }
      else if (c === 'n') { npcs.push({ x: cx, y: cy, hx: cx, hy: cy, ph: 0, sayT: 1.5, face: 1 }); floor(); }
      else if (c === 'o') { bots.push({ x: cx, y: cy, awake: false, col: ['#3df5c4', '#ff8a1f', '#4cc3ff'][bots.length % 3], face: 1, ph: Math.random() * 6 }); floor(); }
      else if (c === 'K') { checkpoints.push({ x: cx, y: cy, on: false }); floor(); }
      else if (c === '1' || c === '2') { cores.push({ x: cx, y: cy, seg: c === '1' ? 0 : 1, got: false, ph: Math.random() * 6 }); floor(); }
    }
    // laser beams from contiguous runs
    const seen = new Set();
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const c = map[y][x]; if ((c !== 'i' && c !== 'l') || seen.has(x + ',' + y)) continue;
      const tiles = []; let nx = x, ny = y;
      while (at(nx, ny) === c) { tiles.push([nx, ny]); seen.add(nx + ',' + ny); if (c === 'i') ny++; else nx++; }
      beams.push({ vert: c === 'i', tiles, ph: beams.length * 1.1, on: false, warn: false });
    }
    beams.forEach((b) => b.tiles.forEach(([x, y]) => (map[y][x] = b.vert ? 'i' : 'l')));
    sweeps = cfg.sweeps.map((s) => {
      const x0 = cfg.mirror ? cols - 1 - s.x1 : s.x0, x1 = cfg.mirror ? cols - 1 - s.x0 : s.x1;
      return { a: (x0 + 0.5) * TS, b: (x1 + 0.5) * TS, y0: s.y0 * TS, y1: (s.y1 + 1) * TS, sp: s.sp * TS, x: (x0 + 0.5) * TS, dir: 1 };
    });
    const hx = (start[0] + 0.5) * TS, hy = (start[1] + 0.5) * TS;
    hero = { x: hx, y: hy, vx: 0, vy: 0, z: 0, vz: 0, face: 'down', flip: 1, run: 0, blink: 0, expr: 'normal', exprT: 0, hurtT: 0, inv: 0, squash: 0, trail: [], respawn: { x: hx, y: hy }, landed: true };
    followers = [{ kind: 'rolf', x: hx - TS * 0.6, y: hy, flip: 1, lag: 14, moving: 0 }];
    buildStatic();
  };

  // ================= STATIC LAYER =================
  function buildStatic() {
    staticLayer = document.createElement('canvas');
    staticLayer.width = cols * TS; staticLayer.height = rows * TS;
    const g = staticLayer.getContext('2d');
    g.fillStyle = '#050a16'; g.fillRect(0, 0, staticLayer.width, staticLayer.height);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const c = at(x, y), px = x * TS, py = y * TS;
      if (c === '#' || c === '%') continue;
      g.fillStyle = (x + y) % 2 ? theme.floor : theme.floor2; g.fillRect(px, py, TS, TS);
      g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(px, py, TS, 2); g.fillRect(px, py, 2, TS);
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(px, py + TS - 2, TS, 2); g.fillRect(px + TS - 2, py, 2, TS);
      g.fillStyle = 'rgba(255,255,255,0.08)'; [[6, 6], [TS - 10, 6], [6, TS - 10], [TS - 10, TS - 10]].forEach(([a, b]) => g.fillRect(px + a, py + b, 4, 4));
      if (c === 'x') {
        g.fillStyle = '#ffc23d'; g.fillRect(px + 1, py + 1, TS - 2, TS - 2);
        g.save(); g.beginPath(); g.rect(px + 1, py + 1, TS - 2, TS - 2); g.clip(); g.fillStyle = '#111a2a'; for (let k = -8; k < 8; k++) { g.beginPath(); g.moveTo(px + k * 12, py); g.lineTo(px + k * 12 + 6, py); g.lineTo(px + k * 12 + 6 + TS, py + TS); g.lineTo(px + k * 12 + TS, py + TS); g.fill(); } g.restore();
        g.fillStyle = '#02040a'; g.fillRect(px + 7, py + 7, TS - 14, TS - 14);
        const gr = g.createRadialGradient(px + TS / 2, py + TS / 2, 2, px + TS / 2, py + TS / 2, TS * 0.4); gr.addColorStop(0, 'rgba(76,195,255,0.45)'); gr.addColorStop(1, 'rgba(76,195,255,0)'); g.fillStyle = gr; g.fillRect(px + 7, py + 7, TS - 14, TS - 14);
      }
      if ('<>^v'.includes(c)) { g.fillStyle = '#20242c'; g.fillRect(px, py + 2, TS, TS - 4); }
      if (c === 'i' || c === 'l') { g.fillStyle = 'rgba(255,77,109,0.10)'; g.fillRect(px, py, TS, TS); }
      if (c === 'E') { g.fillStyle = '#0d3b30'; g.fillRect(px + 4, py + 4, TS - 8, TS - 8); g.strokeStyle = theme.accent; g.lineWidth = 3; g.strokeRect(px + 7, py + 7, TS - 14, TS - 14); }
      if (c === 'P') { g.fillStyle = '#0b1320'; g.beginPath(); g.arc(px + TS / 2, py + TS / 2, TS * 0.36, 0, 7); g.fill(); }
      if (c === 'G') { g.fillStyle = '#10151f'; g.fillRect(px, py + TS / 2 - 4, TS, 8); }
    }
    // walls: top face shifted up, front face below
    const H = TS * 0.32;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const c = at(x, y); if (c !== '#' && c !== '%') continue;
      const px = x * TS, py = y * TS, belowOpen = y + 1 < rows && at(x, y + 1) !== '#' && at(x, y + 1) !== '%';
      g.fillStyle = theme.wallTop; g.fillRect(px, py - H, TS, TS);
      g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(px, py - H, TS, 4);
      g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(px + TS / 2 - 1, py - H, 2, TS / 2); g.fillRect(px, py - H + TS / 2 - 1, TS, 2); g.fillRect(px + TS / 4, py - H + TS / 2, 2, TS / 2);
      if (belowOpen) {
        g.fillStyle = theme.wallFace; g.fillRect(px, py + TS - H, TS, H);
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px, py + TS - 3, TS, 3);
        g.fillStyle = 'rgba(255,210,63,0.5)'; if ((x + y) % 5 === 0) for (let k = 0; k < 4; k++) g.fillRect(px + 6 + k * 14, py + TS - H + 6, 8, 5);
      }
      if (c === '%') { g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(px + 12, py - H + 10); g.lineTo(px + 24, py - H + 26); g.lineTo(px + 18, py - H + 38); g.moveTo(px + 24, py - H + 26); g.lineTo(px + 40, py - H + 30); g.stroke(); }
    }
  }

  // ================= ART HELPERS =================
  // parts: [x, y, w, h, color] in art units relative to feet; drawn with a dark outline pass
  function sprite(px, py, parts, flip, alpha, outline) {
    ctx.save(); ctx.translate(px, py); if (flip < 0) ctx.scale(-1, 1);
    if (alpha != null) ctx.globalAlpha = alpha;
    const o = 1.5;
    ctx.fillStyle = outline || '#0a0f1c';
    for (const p of parts) if (!p[5]) ctx.fillRect(p[0] * U - o, p[1] * U - o, p[2] * U + o * 2, p[3] * U + o * 2);
    for (const p of parts) { ctx.fillStyle = p[4]; ctx.fillRect(p[0] * U, p[1] * U, p[2] * U, p[3] * U); }
    ctx.restore();
  }
  function shadow(x, y, r, a) { ctx.fillStyle = `rgba(0,0,0,${a || 0.3})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.38, 0, 0, 7); ctx.fill(); }

  function drawHero() {
    const h = hero, t = time;
    const moving = Math.hypot(h.vx, h.vy) > 30 && h.hurtT <= 0;
    const bob = h.z > 0 ? 0 : moving ? Math.abs(Math.sin(h.run * 2)) * -1.2 : Math.sin(t * 3) * 0.5;
    const leg = moving && h.z <= 0 ? Math.sin(h.run * 2) * 1.6 : 0;
    const arm = moving ? Math.sin(h.run * 2) * 1.2 : h.expr === 'happy' ? -3 : 0;
    if (h.inv > 0 && Math.floor(t * 16) % 2) return;
    shadow(h.x, h.y + 2, TS * 0.3 * (1 - Math.min(0.5, h.z / 120)), 0.32);
    const sq = h.squash; // >0 squash (landing), <0 stretch (rising)
    const back = h.face === 'up', side = h.face === 'left' || h.face === 'right';
    const SKIN = '#f5c99b', HOOD = '#ff8a1f', HOOD2 = '#d96a0c', PANTS = '#2b3a67', HAIR = '#3b2416', GOG = '#2ec4a0';
    const by = bob, tuck = h.z > 0 ? -1.5 : 0;
    const p = [];
    // legs + shoes
    p.push([-3.2, -5 + tuck - Math.max(0, leg), 3, 5, PANTS], [0.2, -5 + tuck - Math.max(0, -leg), 3, 5, PANTS]);
    p.push([-3.4, -1.2 + tuck - Math.max(0, leg), 3.4, 1.4, '#1a1a22', 1], [0.1, -1.2 + tuck - Math.max(0, -leg), 3.4, 1.4, '#1a1a22', 1]);
    // backpack (seen from back or side)
    if (back) p.push([-3.5, -11.5 + by, 7, 6, '#3a7bd5']);
    else if (side) p.push([-5.2, -11 + by, 2, 5, '#3a7bd5']);
    // body
    p.push([-4, -11 + by, 8, 6.5, HOOD]);
    p.push([-4, -6.2 + by, 8, 1.3, HOOD2, 1]);
    if (!back) p.push([-0.4, -10.6 + by, 0.8, 4.2, '#ffd23f', 1]);
    if (back) p.push([-3, -11 + by, 6, 5, '#3a7bd5', 1], [-0.5, -15.5 + by, 1, 3, '#9fb4d4', 1], [-1, -16.5 + by, 2, 1.5, '#ff4d6d', 1]);
    // arms
    p.push([-6, -10.8 + by + arm, 2, 5, HOOD], [4, -10.8 + by - arm, 2, 5, HOOD]);
    p.push([-6, -6.3 + by + arm, 2, 1.4, SKIN, 1], [4, -6.3 + by - arm, 2, 1.4, SKIN, 1]);
    // head
    p.push([-4.5, -20 + by, 9, 9, SKIN]);
    p.push([-4.5, -20.6 + by, 9, back ? 8 : 2.6, HAIR, 1]);
    if (!back) p.push([-4.5, -18.2 + by, 1.4, 3, HAIR, 1], [3.1, -18.2 + by, 1.4, 3, HAIR, 1], [-1, -18.4 + by, 3, 1, HAIR, 1]);
    // goggles on forehead
    p.push([-4.7, -18.6 + by, 9.4, 1.2, '#1b6b5a', 1]);
    if (!back) {
      p.push([-3.6, -19.2 + by, 3, 2.2, GOG, 1], [0.6, -19.2 + by, 3, 2.2, GOG, 1], [-3.1, -18.9 + by, 1, 0.8, '#e8fffa', 1], [1.1, -18.9 + by, 1, 0.8, '#e8fffa', 1]);
      // face
      const ey = -15.2 + by, ex = side ? 1 : 0;
      const E = h.expr, blink = h.blink > 0;
      if (E === 'dizzy') {
        [[-2.8 + ex, ey], [1.2 + ex, ey]].forEach(([a, b]) => { p.push([a, b, 0.7, 0.7, '#111', 1], [a + 1, b + 1, 0.7, 0.7, '#111', 1], [a + 1, b, 0.7, 0.7, '#111', 1], [a, b + 1, 0.7, 0.7, '#111', 1]); });
        p.push([-1.5 + ex, -12.6 + by, 3, 0.8, '#7a2a2a', 1]);
      } else if (E === 'happy') {
        p.push([-3 + ex, ey + 0.4, 0.8, 0.8, '#111', 1], [-2.3 + ex, ey - 0.3, 0.8, 0.8, '#111', 1], [-1.6 + ex, ey + 0.4, 0.8, 0.8, '#111', 1]);
        p.push([1 + ex, ey + 0.4, 0.8, 0.8, '#111', 1], [1.7 + ex, ey - 0.3, 0.8, 0.8, '#111', 1], [2.4 + ex, ey + 0.4, 0.8, 0.8, '#111', 1]);
        p.push([-2 + ex, -13 + by, 4, 1.4, '#7a2a2a', 1], [-1.4 + ex, -12.2 + by, 2.8, 0.6, '#ff8fa3', 1]);
      } else if (E === 'shock') {
        p.push([-2.9 + ex, ey - 0.6, 1.8, 2.2, '#fff', 1], [1 + ex, ey - 0.6, 1.8, 2.2, '#fff', 1], [-2.4 + ex, ey, 0.9, 1, '#111', 1], [1.5 + ex, ey, 0.9, 1, '#111', 1]);
        p.push([-0.8 + ex, -13 + by, 1.6, 1.6, '#7a2a2a', 1]);
      } else {
        if (blink) p.push([-2.8 + ex, ey + 0.8, 1.4, 0.5, '#111', 1], [1.2 + ex, ey + 0.8, 1.4, 0.5, '#111', 1]);
        else p.push([-2.6 + ex, ey, 1.1, 2, '#111', 1], [1.4 + ex, ey, 1.1, 2, '#111', 1], [-2.5 + ex, ey, 0.5, 0.6, '#fff', 1], [1.5 + ex, ey, 0.5, 0.6, '#fff', 1]);
        if (moving) p.push([-3 + ex, ey - 1.2, 1.8, 0.6, HAIR, 1], [1.2 + ex, ey - 1.2, 1.8, 0.6, HAIR, 1]); // determined brows
        p.push([-1.2 + ex, -12.4 + by, 2.4, 0.7, '#7a2a2a', 1]);
        p.push([-3.6 + ex, -13.6 + by, 1.2, 0.7, 'rgba(255,120,120,0.55)', 1], [2.6 + ex, -13.6 + by, 1.2, 0.7, 'rgba(255,120,120,0.55)', 1]);
      }
    }
    sprite(h.x, h.y - h.z, p.map((q) => [q[0] * (1 + sq * 0.25), q[1] * (1 - sq * 0.25), q[2] * (1 + sq * 0.25), q[3] * (1 - sq * 0.25), q[4], q[5]]), h.flip);
    if (h.expr === 'dizzy') for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; ctx.fillStyle = '#ffd23f'; star(h.x + Math.cos(a) * 22, h.y - h.z - 21 * U + Math.sin(a) * 7, 6); }
  }
  function star(x, y, r) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); }

  function drawRolf(f) {
    const t = time, mv = f.moving > 0.2;
    const hop = mv ? Math.abs(Math.sin(t * 12)) * 1.2 : 0;
    const tail = Math.sin(t * (mv ? 10 : 3)) * 1.5;
    shadow(f.x, f.y + 2, TS * 0.22);
    const G = '#8d93a3', G2 = '#6b7182', W_ = '#f2f2f2';
    sprite(f.x, f.y, [
      [-5.5, -9 - hop + tail * 0.3, 1.5, 5, G2],
      [-4.5, -6 - hop, 8, 4, G], [-2.5, -6 - hop, 1, 4, G2, 1], [0, -6 - hop, 1, 4, G2, 1],
      [-4, -2 - hop + (mv ? Math.sin(t * 12) : 0), 1.6, 2, W_], [1.8, -2 - hop - (mv ? Math.sin(t * 12) : 0), 1.6, 2, W_],
      [1.5, -10.5 - hop, 6, 5, G], [1.8, -12 - hop, 1.6, 1.8, G], [5.5, -12 - hop, 1.6, 1.8, G], [2.1, -11.6 - hop, 0.8, 0.9, '#ff9fb2', 1], [5.8, -11.6 - hop, 0.8, 0.9, '#ff9fb2', 1],
      [3, -8.8 - hop, 1, 1.2, '#9be15d', 1], [5.4, -8.8 - hop, 1, 1.2, '#9be15d', 1], [3.3, -8.6 - hop, 0.5, 0.9, '#111', 1], [5.7, -8.6 - hop, 0.5, 0.9, '#111', 1],
      [4.4, -7.4 - hop, 0.9, 0.7, '#ff7a9a', 1], [7.2, -7.5 - hop, 1.6, 0.3, '#ddd', 1], [7.2, -6.8 - hop, 1.6, 0.3, '#ddd', 1],
    ], f.flip);
  }
  function drawMrM() {
    if (!mrm || mrm.hidden) return;
    const t = time, fl = Math.sin(t * 4) * 1.2;
    shadow(mrm.x, mrm.y + 2, TS * 0.32, 0.22);
    const P = '#7b4dd8', P2 = '#5a33a8', SK = '#d9a066';
    const flame = 1 + Math.random() * 1.6;
    sprite(mrm.x, mrm.y, [
      [-2, -1.5 + fl, 4, flame, '#ffd23f', 1], [-1, -1.5 + fl, 2, flame + 1, '#ff8a1f', 1],
      [-7, -4 + fl, 14, 2.2, '#9aa6c0'], [-7, -2.2 + fl, 14, 0.8, '#5c6680', 1],
      [-3, -9 + fl, 2.4, 5, '#2a2440'], [0.6, -9 + fl, 2.4, 5, '#2a2440'],
      [-4.5, -16 + fl, 9, 7.5, P], [-1.2, -16 + fl, 2.4, 3, '#f4f4f4', 1], [-0.5, -15.4 + fl, 1, 4.5, '#ff4d6d', 1], [-4.5, -10 + fl, 9, 1, P2, 1],
      [-6.3, -15.6 + fl, 1.8, 5.5, P], [4.5, -15.6 + fl, 1.8, 5.5, P],
      [-4, -24.5 + fl, 8, 8.5, SK], [-4.2, -25 + fl, 8.4, 2, '#1a1a1a', 1], [-4.4, -24 + fl, 1.2, 3.5, '#1a1a1a', 1], [3.2, -24 + fl, 1.2, 3.5, '#1a1a1a', 1],
      [-3.4, -21.6 + fl, 3, 2.2, '#c9e8ff', 1], [0.4, -21.6 + fl, 3, 2.2, '#c9e8ff', 1], [-0.4, -21 + fl, 0.8, 0.6, '#222', 1],
      [-2.6, -21 + fl, 1, 1.2, '#111', 1], [1.2, -21 + fl, 1, 1.2, '#111', 1],
      [-3.8, -18.6 + fl, 7.6, 1.6, '#1a1a1a', 1], [-4.4, -18 + fl, 1.2, 1.4, '#1a1a1a', 1], [3.2, -18 + fl, 1.2, 1.4, '#1a1a1a', 1],
      [-1.2, -16.8 + fl, 2.4, 0.6, '#7a2a2a', 1],
    ], mrm.flip, 0.92);
    ctx.font = '800 15px "Avenir Next", "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(123,77,216,0.9)'; const ty = mrm.y - 28 * U + fl * U;
    ctx.fillRect(mrm.x - 30, ty - 15, 60, 20); ctx.fillStyle = '#fff'; ctx.fillText('MR. M', mrm.x, ty);
  }
  function drawGrumble(e) {
    const t = time, wob = Math.sin(t * 10 + e.ph) * 1;
    shadow(e.x, e.y + 2, TS * 0.3);
    const angry = Math.sin(t * 2 + e.ph) > 0.6;
    const look = e.look || e.dx || 0;
    sprite(e.x, e.y, [
      [-4.5, -2.5, 3, 2.5, '#222'], [1.5, -2.5, 3, 2.5, '#222'],
      [-5.5, -11, 11, 8.5, '#c0475a'], [-5.5, -4, 11, 1.5, '#8a2c3c', 1], [-4.5, -10, 9, 1, '#e06a7c', 1],
      [-0.4, -16 + wob, 0.8, 5, '#555'], [-1.2, -17.5 + wob, 2.4, 2, angry ? '#ffd23f' : '#ff4d6d'],
      [-3, -9.5, 6, 4.6, '#f4f4f4'], [-1.2 + look * 1.2, -8.4, 2.4, 2.6, '#111', 1],
      [-3.4, -10.6 + (angry ? 0.2 : 0), 3, 0.9, '#3a0d16', 1], [0.4, -10.6 - (angry ? 0.2 : 0), 3, 0.9, '#3a0d16', 1],
      [-2, -4.2, 4, 0.7, '#3a0d16', 1],
    ], (e.look || e.dx) < 0 ? -1 : 1);
    if (decoyOn()) { ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f'; ctx.fillText('?', e.x, e.y - 62 + Math.sin(t * 8) * 3); }
  }
  function drawDecoy() {
    if (!decoy || !decoyOn()) return;
    const t = time, r = 16 + Math.sin(t * 10) * 3;
    const gr = ctx.createRadialGradient(decoy.x, decoy.y - 14, 2, decoy.x, decoy.y - 14, 46); gr.addColorStop(0, 'rgba(255,230,120,0.9)'); gr.addColorStop(1, 'rgba(255,210,94,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(decoy.x, decoy.y - 14, 46, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd25e'; ctx.fillRect(decoy.x - 8, decoy.y - 28, 16, 20); ctx.fillStyle = '#fff'; ctx.fillRect(decoy.x - 4, decoy.y - 24, 8, 6);
    ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('DECOY', decoy.x, decoy.y - 36 - r * 0.2);
  }
  function drawMop(n) {
    const t = time, sw = Math.sin(t * 5) * 1.5;
    shadow(n.x, n.y + 2, TS * 0.25);
    sprite(n.x, n.y, [
      [-3.5 + sw, -1.6, 7, 1.8, '#d9d0a0'], [-0.3, -9, 0.8, 8, '#9a6a44', 1],
      [-3, -11, 6, 8, '#2ec4a0'], [-2.2, -10, 4.4, 3, '#06201a'], [-1.6, -9.2, 0.8, 0.8, '#3df5c4', 1], [0.8, -9.2, 0.8, 0.8, '#3df5c4', 1], [-1, -8, 2, 0.5, '#3df5c4', 1],
      [-3.6, -12.6, 7.2, 1.8, '#1f8a72'],
    ], n.face);
  }
  function drawBot(b) {
    const t = time, bob = b.awake ? Math.sin(t * 6 + b.ph) * 0.8 : 0;
    shadow(b.x, b.y + 2, TS * 0.26);
    const parts = [
      [-3, -2.4, 2, 2.4, '#334'], [1, -2.4, 2, 2.4, '#334'],
      [-4, -9 + bob, 8, 7, b.awake ? b.col : '#56627a'], [-1.5, -7.4 + bob, 3, 2, b.awake ? '#ffd23f' : '#3a4458', 1],
      [-4.5, -16 + bob, 9, 7, b.awake ? b.col : '#56627a'], [-3.5, -14.8 + bob, 7, 4.4, '#0a1428'],
      [-0.4, -18.5 + bob, 0.8, 2.6, '#9fb4d4'], [-1, -19.4 + bob, 2, 1.4, b.awake ? '#ff4d6d' : '#444'],
    ];
    if (b.awake) parts.push([-2.6, -13.6 + bob, 1.6, 1.6, b.col, 1], [1, -13.6 + bob, 1.6, 1.6, b.col, 1], [-1.4, -11.6 + bob, 2.8, 0.6, b.col, 1]);
    else parts.push([-2.6, -12.8, 1.6, 0.5, '#9fb4d4', 1], [1, -12.8, 1.6, 0.5, '#9fb4d4', 1]);
    sprite(b.x, b.y, parts, b.face);
    if (!b.awake) { ctx.fillStyle = 'rgba(200,220,255,0.8)'; ctx.font = '800 18px "Avenir Next", sans-serif'; ctx.fillText('z', b.x + 18, b.y - 70 - (t * 20 % 20)); }
  }

  // ================= ACTIONS =================
  function jump() {
    if (hero.z > 0 || hero.hurtT > 0 || arrived) return;
    hero.vz = 520; hero.squash = -0.6; hero.landed = false; sfx('jump');
    puff(hero.x, hero.y, '#c8d6f0', 6);
  }
  function resetCrates() {
    let moved = 0;
    crates.forEach((c) => { if (c.tx === c.hx && c.ty === c.hy) return; if (overlapsTile(c.hx, c.hy)) return; c.tx = c.hx; c.ty = c.hy; c.ax = c.hx; c.ay = c.hy; moved++; puff((c.hx + 0.5) * TS, (c.hy + 0.5) * TS, '#ffd23f', 10); });
    if (moved) { sfx('powerup'); say(followers[0], 'Crates reset! Mrrp.'); }
  }
  const HW = TS * 0.28, HT = TS * 0.14, HB = TS * 0.34; // hero footprint: deeper below the feet so walls to the south overlap correctly
  function overlapsTile(tx, ty) { return hero.x + HW > tx * TS && hero.x - HW < (tx + 1) * TS && hero.y + HB > ty * TS && hero.y - HT < (ty + 1) * TS; }
  function say(ent, text, dur) { if (!ent) return; bubbles = bubbles.filter((b) => b.ent !== ent); bubbles.push({ ent, text, t: dur || 2.4 }); }
  function puff(x, y, col, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = 40 + Math.random() * 120; particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.5 + Math.random() * 0.4, max: 0.9, col, sz: 4 + Math.random() * 5 }); } if (particles.length > 400) particles.splice(0, particles.length - 400); }
  function floatTxt(x, y, txt, col) { floats.push({ x, y, txt, col, t: 1.2 }); }
  function hurt() {
    if (hero.hurtT > 0 || hero.inv > 0 || arrived) return;
    hero.hurtT = 0.75; hero.expr = 'dizzy'; hero.vx = hero.vy = 0;
    sfx('zap'); cam.shake = 14; puff(hero.x, hero.y - 30, '#ffd23f', 18); puff(hero.x, hero.y - 30, '#4cc3ff', 10);
    say(hero, pick(LINES.heroHurt), 1.4); say(followers[0], pick(LINES.rolfHurt), 1.4);
    if (mrm && !mrm.done && Math.random() < 0.6) say(mrm, pick(LINES.mrmLaugh), 1.5);
    hooks.onHurt && hooks.onHurt();
  }

  // ================= UPDATE =================
  function update(dt) {
    time += dt; segT += dt;
    const h = hero;
    h.blink -= dt; if (h.blink < -3 - Math.random() * 2) h.blink = 0.12;
    if (h.exprT > 0) { h.exprT -= dt; if (h.exprT <= 0 && h.expr !== 'dizzy') h.expr = 'normal'; }
    if (h.inv > 0) h.inv -= dt;
    h.squash *= Math.pow(0.0005, dt);
    if (h.hurtT > 0) {
      h.hurtT -= dt;
      if (h.hurtT <= 0) { puff(h.x, h.y - 20, '#ffffff', 12); h.x = h.respawn.x; h.y = h.respawn.y; h.z = 0; h.vz = 0; h.expr = 'normal'; h.inv = 1.3; puff(h.x, h.y - 20, '#3df5c4', 16); sfx('powerup'); h.trail = []; followers.forEach((f, i) => { f.x = h.x - (i + 1) * 20; f.y = h.y + 6; }); }
    } else if (!arrived) {
      let ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), iy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      if (ix && iy) { ix *= 0.7071; iy *= 0.7071; }
      const MAX = 5.6 * TS, ACC = 38 * TS, FR = 30 * TS;
      const steer = (v, i) => { if (i) { v += i * ACC * dt; return Math.max(-MAX, Math.min(MAX, v)); } const s = Math.sign(v), m = Math.max(0, Math.abs(v) - FR * dt); return s * m; };
      h.vx = steer(h.vx, ix); h.vy = steer(h.vy, iy);
      if (ix || iy) { h.face = Math.abs(ix) >= Math.abs(iy) ? (ix > 0 ? 'right' : 'left') : (iy > 0 ? 'down' : 'up'); if (ix) h.flip = ix > 0 ? 1 : -1; }
      // conveyor
      let cvx = 0, cvy = 0;
      const ct = at(Math.floor(h.x / TS), Math.floor(h.y / TS));
      if (h.z <= 0) { if (ct === '>') cvx = 3.4 * TS; if (ct === '<') cvx = -3.4 * TS; if (ct === 'v') cvy = 3.4 * TS; if (ct === '^') cvy = -3.4 * TS; }
      moveHero((h.vx + cvx) * dt, 0, ix, 0, dt);
      moveHero(0, (h.vy + cvy) * dt, 0, iy, dt);
      const sp = Math.hypot(h.vx, h.vy);
      h.run += dt * sp / TS * 1.6;
      if (sp > 60 && h.z <= 0 && Math.random() < dt * 9) particles.push({ x: h.x - h.vx * 0.03, y: h.y, vx: -h.vx * 0.1, vy: -20, life: 0.35, max: 0.35, col: 'rgba(200,215,240,0.6)', sz: 4 });
    }
    // jump physics
    if (h.z > 0 || h.vz > 0) {
      h.vz -= 1700 * dt; h.z += h.vz * dt;
      if (h.z <= 0) { h.z = 0; h.vz = 0; h.squash = 0.7; puff(h.x, h.y, '#c8d6f0', 5); sfx('land'); }
    }
    // trail + followers
    h.trail.unshift({ x: h.x, y: h.y }); if (h.trail.length > 120) h.trail.length = 120;
    followers.forEach((f, i) => {
      const idx = Math.min(h.trail.length - 1, (i + 1) * 13);
      const tp = h.trail[idx]; if (!tp) return;
      const dx = tp.x - f.x, dy = tp.y - f.y; f.moving = Math.hypot(dx, dy) / Math.max(dt, 0.001) / TS;
      const d = Math.hypot(h.x - f.x, h.y - f.y);
      if (d > TS * 0.7 || i > 0) { f.x += dx * Math.min(1, dt * 10); f.y += dy * Math.min(1, dt * 10); }
      if (Math.abs(dx) > 1) f.flip = dx > 0 ? 1 : -1;
    });
    // crates anim
    crates.forEach((c) => { c.ax += (c.tx - c.ax) * Math.min(1, dt * 18); c.ay += (c.ty - c.ay) * Math.min(1, dt * 18); });
    // plates + gate
    let pressed = plates.length > 0;
    plates.forEach((p) => { p.on = !!crateAt(p.tx, p.ty) || (Math.floor(h.x / TS) === p.tx && Math.floor(h.y / TS) === p.ty); if (!p.on) pressed = false; });
    if (pressed !== gateOpen) {
      const heroOnGate = gates.some((g) => overlapsTile(g.tx, g.ty));
      if (pressed || !heroOnGate) { gateOpen = pressed; sfx(pressed ? 'powerup' : 'click'); gates.forEach((g) => puff((g.tx + 0.5) * TS, (g.ty + 0.5) * TS, pressed ? '#3df5c4' : '#4cc3ff', 10)); if (pressed) { cam.shake = 5; say(hero, 'The gate opened!', 1.4); } updateGoal(); }
    }
    // doors anim
    ['D', 'd'].forEach((k) => { if (doorOpen[k] && doorAnim[k] < 1) { doorAnim[k] = Math.min(1, doorAnim[k] + dt * 1.6); if (Math.random() < 0.5) doors[k].forEach((d) => puff((d.tx + 0.5) * TS, (d.ty + 0.8) * TS, '#c8d6f0', 1)); } });
    // beams
    beams.forEach((b) => { const ph = (time + b.ph) % 2.8; b.on = ph < 1.35 && !decoyOn(); b.warn = !b.on && ph > 2.35 && !decoyOn(); });
    sweeps.forEach((s) => { s.x += s.dir * s.sp * dt; if (s.x > s.b) { s.x = s.b; s.dir = -1; } if (s.x < s.a) { s.x = s.a; s.dir = 1; } });
    // enemies
    enemies.forEach((e) => {
      if (decoyOn() && decoy) { // chase the glowing decoy, never hurt the hero
        const ddx = decoy.x - e.x, ddy = decoy.y - e.y, dd = Math.hypot(ddx, ddy);
        if (dd > TS * 0.4) { const sx = e.x + ddx / dd * e.sp * 0.6 * dt, sy = e.y + ddy / dd * e.sp * 0.6 * dt; if (!solidTile(Math.floor(sx / TS), Math.floor(sy / TS))) { e.x = sx; e.y = sy; } }
        e.look = ddx < 0 ? -1 : 1; return;
      }
      e.look = 0;
      const nx = e.x + e.dx * e.sp * dt, ny = e.y + e.dy * e.sp * dt;
      const lx = Math.floor((nx + e.dx * TS * 0.36) / TS), ly = Math.floor((ny + e.dy * TS * 0.36) / TS);
      if (solidTile(lx, ly)) { e.dx *= -1; e.dy *= -1; } else { e.x = nx; e.y = ny; }
      e.sayT -= dt; if (e.sayT <= 0 && Math.hypot(h.x - e.x, h.y - e.y) < TS * 4) { say(e, pick(LINES.grumble), 1.6); e.sayT = 5 + Math.random() * 4; }
      if (h.z < 18 && h.hurtT <= 0 && Math.hypot(h.x - e.x, h.y - e.y) < TS * 0.55) hurt();
    });
    npcs.forEach((n) => {
      n.ph += dt; n.x = n.hx + Math.sin(n.ph * 0.7) * TS * 0.8; n.face = Math.cos(n.ph * 0.7) > 0 ? 1 : -1;
      n.sayT -= dt; if (n.sayT <= 0 && Math.hypot(h.x - n.x, h.y - n.y) < TS * 3) { say(n, pick(LINES.mop), 2.6); n.sayT = 7; }
    });
    bots.forEach((b) => {
      if (!b.awake && Math.hypot(h.x - b.x, h.y - b.y) < TS * 1.6) {
        b.awake = true; sfx('boot'); puff(b.x, b.y - 40, b.col, 20); say(b, pick(LINES.bot), 2); cam.shake = 6;
        followers.push({ kind: 'bot', bot: b, x: b.x, y: b.y, flip: 1, moving: 0 });
        hooks.onReward && hooks.onReward(5, 50, 'ROBOT FREED');
        floatTxt(b.x, b.y - 90, '+50 ROBOT FREED', b.col);
      }
    });
    followers.forEach((f) => { if (f.bot) { f.bot.x = f.x; f.bot.y = f.y; f.bot.face = f.flip; } });
    // hazards on hero
    if (h.hurtT <= 0 && h.inv <= 0 && !arrived && h.z < 14 && !decoyOn()) {
      const tx = Math.floor(h.x / TS), ty = Math.floor(h.y / TS);
      if (at(tx, ty) === 'x') hurt();
      beams.forEach((b) => { if (!b.on) return; for (const [bx, by] of b.tiles) { if (b.vert ? (Math.abs(h.x - (bx + 0.5) * TS) < TS * 0.32 && ty === by) : (Math.abs(h.y - (by + 0.5) * TS) < TS * 0.28 && tx === bx)) { hurt(); return; } } });
      sweeps.forEach((s) => { if (!decoyOn() && Math.abs(h.x - s.x) < TS * 0.3 && h.y > s.y0 && h.y < s.y1) hurt(); });
    }
    // pickups
    gears.forEach((gr) => { if (!gr.got && Math.hypot(h.x - gr.x, h.y - gr.y) < TS * 0.55) { gr.got = true; sfx('coin'); puff(gr.x, gr.y, '#ffd23f', 12); floatTxt(gr.x, gr.y - 30, '+2 ⚙', '#ffd23f'); hooks.onReward && hooks.onReward(2, 15); if (Math.random() < 0.3) { say(hero, pick(LINES.heroGear), 1); hero.expr = 'happy'; hero.exprT = 0.6; } } });
    cores.forEach((c) => {
      if (c.got || c.seg !== seg || Math.hypot(h.x - c.x, h.y - c.y) > TS * 0.6) return;
      c.got = true; sfx('loot'); cam.shake = 5; puff(c.x, c.y - 20, theme.accent, 22); puff(c.x, c.y - 20, '#ffffff', 8);
      const left = coresLeft();
      floatTxt(c.x, c.y - 50, left ? 'POWER CORE ' + (coresTotal() - left) + '/' + coresTotal() : 'TERMINAL POWERED!', theme.accent);
      hooks.onReward && hooks.onReward(3, 40);
      if (!left) { say(hero, 'All cores! To the terminal!', 1.8); hero.expr = 'happy'; hero.exprT = 1; sfx('powerup'); }
      updateGoal();
    });
    checkpoints.forEach((k) => { if (!k.on && Math.hypot(h.x - k.x, h.y - k.y) < TS * 0.6) { k.on = true; h.respawn = { x: k.x, y: k.y }; sfx('card'); puff(k.x, k.y - 40, '#3df5c4', 16); floatTxt(k.x, k.y - 70, 'CHECKPOINT', '#3df5c4'); } });
    if (secretT && !secretT.found && Math.hypot(h.x - (secretT.tx + 0.5) * TS, h.y - (secretT.ty + 0.5) * TS) < TS * 0.7) {
      secretT.found = true; sfx('disco'); cam.shake = 10; puff(h.x, h.y - 40, '#ff5fa2', 30); puff(h.x, h.y - 40, '#ffd23f', 30);
      say(hero, 'A SECRET DISCO ROOM?!', 2.2); hero.expr = 'happy'; hero.exprT = 2; hooks.onSecret && hooks.onSecret();
    }
    if (secretT && !secretT.found && !secretT.hinted && Math.hypot(h.x - (secretT.tx + 0.5) * TS, h.y - (secretT.ty - 1.5) * TS) < TS * 2.6) { secretT.hinted = true; say(followers[0], 'Mrrp? That wall is humming...', 2.6); }
    // Mr. M race
    if (mrm && !mrm.done) {
      if (mrm.delay > 0) mrm.delay -= dt;
      else if (mrm.path.length) {
        const tgt = mrm.path[0], dx = tgt[0] - mrm.x, dy = tgt[1] - mrm.y, d = Math.hypot(dx, dy), st = mrm.sp * (decoyOn() ? 0.3 : 1) * dt;
        if (Math.abs(dx) > 2) mrm.flip = dx > 0 ? 1 : -1;
        if (d <= st) { mrm.x = tgt[0]; mrm.y = tgt[1]; mrm.path.shift(); } else { mrm.x += dx / d * st; mrm.y += dy / d * st; }
      } else if (!arrived) { mrm.done = true; mrm.won = true; say(mrm, pick(LINES.mrmWin), 2.2); sfx('glitch'); hooks.onMrm && hooks.onMrm(); }
    }
    // puzzle hint
    if (objective && objective.needGate && !gateOpen && !puzzleHinted && segT > 22) { puzzleHinted = true; say(followers[0], 'Push the crate onto the glowing plate! (R = reset)', 3.4); }
    // objective reached?
    if (!arrived && objective && h.hurtT <= 0) {
      const ox = (objective.tx + 0.5) * TS, oy = (objective.ty + 0.5) * TS;
      if (coresLeft()) {
        if (Math.hypot(h.x - ox, h.y - oy) < TS * 1.05 && time - (W._lockSay || 0) > 2.5) { W._lockSay = time; say(hero, 'No power! Need ' + coresLeft() + ' more core' + (coresLeft() > 1 ? 's' : '') + '.', 1.8); sfx('click'); }
      } else {
        const reach = objective.kind === 'exit' ? (Math.floor(h.x / TS) === objective.tx && Math.floor(h.y / TS) === objective.ty) : Math.hypot(h.x - ox, h.y - oy) < TS * 1.05;
        if (reach) arrive();
      }
    }
    // fx
    particles.forEach((p) => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; });
    particles = particles.filter((p) => p.life > 0);
    floats.forEach((f) => { f.t -= dt; f.y -= 40 * dt; }); floats = floats.filter((f) => f.t > 0);
    bubbles.forEach((b) => (b.t -= dt)); bubbles = bubbles.filter((b) => b.t > 0);
    if (Math.random() < dt * 0.08 && followers[0]) say(followers[0], pick(LINES.rolf), 1.6);
    // camera
    const lookX = h.vx * 0.18, lookY = h.vy * 0.12;
    const tx = h.x + lookX - vw / zoom / 2, ty = h.y - TS * 0.6 + lookY - vh / zoom / 2;
    cam.x += (tx - cam.x) * Math.min(1, dt * 6); cam.y += (ty - cam.y) * Math.min(1, dt * 6);
    clampCam();
    cam.shake *= Math.pow(0.002, dt);
  }
  function clampCam() {
    const ww = cols * TS, wh = rows * TS, sw = vw / zoom, sh = vh / zoom;
    const top = -TS * 1.6; // room for the HUD
    if (ww <= sw) cam.x = (ww - sw) / 2; else cam.x = Math.max(-TS * 0.5, Math.min(ww - sw + TS * 0.5, cam.x));
    if (wh - top <= sh) cam.y = (wh + top - sh) / 2; else cam.y = Math.max(top, Math.min(wh - sh + TS * 0.5, cam.y));
  }
  function moveHero(dx, dy, ix, iy, dt) {
    const h = hero, hw = HW;
    h.x += dx; h.y += dy;
    const x0 = Math.floor((h.x - hw) / TS), x1 = Math.floor((h.x + hw) / TS), y0 = Math.floor((h.y - HT) / TS), y1 = Math.floor((h.y + HB) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!solidTile(tx, ty)) continue;
      if (dx) {
        h.x = dx > 0 ? tx * TS - hw - 0.01 : (tx + 1) * TS + hw + 0.01; h.vx = 0;
        tryPush(tx, ty, Math.sign(dx), 0, ix, dt);
      }
      if (dy) {
        h.y = dy > 0 ? ty * TS - HB - 0.01 : (ty + 1) * TS + HT + 0.01; h.vy = 0;
        tryPush(tx, ty, 0, Math.sign(dy), iy, dt);
      }
      return;
    }
  }
  function tryPush(tx, ty, sx, sy, input, dt) {
    const c = crateAt(tx, ty); if (!c || !input || Math.sign(input) !== (sx || sy)) return;
    if (at(c.tx, c.ty) === 'P') return; // a crate on a plate locks in place (no overshoot soft-locks)
    // only push when roughly lined up with the crate
    if (sx && Math.abs(hero.y - (ty + 0.5) * TS) > TS * 0.42) return;
    if (sy && Math.abs(hero.x - (tx + 0.5) * TS) > TS * 0.42) return;
    c.push += dt;
    if (c.push > 0.12) {
      c.push = 0;
      const nx = tx + sx, ny = ty + sy;
      if (!solidTile(nx, ny, true)) { c.tx = nx; c.ty = ny; sfx('push'); if (at(nx, ny) === 'P') { setTimeout(() => { sfx('stomp'); floatTxt((nx + 0.5) * TS, ny * TS - 20, 'CLUNK! LOCKED', '#3df5c4'); }, 120); } cam.shake = 3; puff((tx + 0.5) * TS, (ty + 1) * TS, '#c8a070', 5); if (sx) hero.y += ((ty + 0.5) * TS - hero.y) * 0.5; else hero.x += ((tx + 0.5) * TS - hero.x) * 0.5; }
      else { sfx('click'); }
    }
  }
  function coresTotal() { return cores.filter((c) => c.seg === seg && objective && objective.kind === 'terminal').length; }
  function coresLeft() { return cores.filter((c) => c.seg === seg && !c.got && objective && objective.kind === 'terminal').length; }
  function target() { // where the arrow points: nearest core first, then the objective
    let best = null, bd = 1e9;
    cores.forEach((c) => { if (c.got || c.seg !== seg || !objective || objective.kind !== 'terminal') return; const d = Math.hypot(c.x - hero.x, c.y - hero.y); if (d < bd) { bd = d; best = c; } });
    if (best) return { x: best.x, y: best.y, top: best.y - TS * 0.9 };
    return { x: (objective.tx + 0.5) * TS, y: (objective.ty + 0.5) * TS, top: objective.ty * TS - 30 };
  }
  function updateGoal() {
    const g = document.querySelector('#wbanner .goal'); if (!g || !objective) return;
    const left = coresLeft(), tot = coresTotal();
    if (objective.kind === 'exit') g.innerHTML = '🚪 Run to the EXIT pad';
    else if (left) g.innerHTML = `⚡ Power cores <b>${tot - left}/${tot}</b> then the terminal` + (objective.needGate && !gateOpen ? ' · 📦 crate on plate = gate' : '');
    else g.innerHTML = '🖥 Terminal powered! Reach it!';
  }
  function drawCore(c) {
    const y = c.y - 14 + Math.sin(time * 3 + c.ph) * 5, x = c.x;
    shadow(x, c.y + 8, 14, 0.3);
    ctx.save(); ctx.globalAlpha = 0.25 + Math.sin(time * 5 + c.ph) * 0.1; ctx.fillStyle = theme.accent; ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(time * 2 + c.ph) * 0.2);
    ctx.fillStyle = '#0a0f1c'; ctx.fillRect(-13, -19, 26, 38);
    ctx.fillStyle = '#d8e6ff'; ctx.fillRect(-10, -16, 20, 5); ctx.fillRect(-10, 11, 20, 5);
    ctx.fillStyle = theme.accent; ctx.fillRect(-8, -11, 16, 22);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-5, -9, 4, 14);
    ctx.fillStyle = '#0a0f1c'; ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(-4, 1); ctx.lineTo(1, 1); ctx.lineTo(-2, 9); ctx.lineTo(5, -1); ctx.lineTo(0, -1); ctx.fill();
    ctx.restore();
  }
  function arrive() {
    arrived = true; hero.vx = hero.vy = 0;
    hero.expr = 'happy'; hero.exprT = 3; hero.vz = 380; hero.squash = -0.5;
    sfx('powerup'); cam.shake = 6;
    const ox = (objective.tx + 0.5) * TS, oy = (objective.ty + 0.5) * TS;
    puff(ox, oy - 30, theme.accent, 26); puff(ox, oy - 30, '#ffd23f', 14);
    say(hero, objective.kind === 'exit' ? 'Sector cleared!' : 'Terminal online!', 1.4);
    let won = null;
    if (mrm && !mrm.done) { mrm.done = true; won = true; say(mrm, pick(LINES.mrmLose), 1.8); }
    else if (mrm && mrm.won) won = false;
    if (won !== null) hooks.onRace && hooks.onRace(won);
    setTimeout(() => { const cb = onDone; onDone = null; W.hide(); cb && cb(); }, 1100);
  }

  // ================= RENDER =================
  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#050a16'; ctx.fillRect(0, 0, cv.width, cv.height);
    const sx = (Math.random() - 0.5) * cam.shake, sy = (Math.random() - 0.5) * cam.shake;
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, (-cam.x + sx) * dpr * zoom, (-cam.y + sy) * dpr * zoom);
    ctx.imageSmoothingEnabled = false;
    // static layer (only the visible part)
    const vx0 = Math.max(0, Math.floor(cam.x - TS)), vy0 = Math.max(0, Math.floor(cam.y - TS));
    const vw0 = Math.min(staticLayer.width - vx0, Math.ceil(vw / zoom + TS * 2)), vh0 = Math.min(staticLayer.height - vy0, Math.ceil(vh / zoom + TS * 2));
    if (vw0 > 0 && vh0 > 0) ctx.drawImage(staticLayer, vx0, vy0, vw0, vh0, vx0, vy0, vw0, vh0);
    const tx0 = Math.max(0, Math.floor(cam.x / TS) - 1), tx1 = Math.min(cols - 1, Math.ceil((cam.x + vw / zoom) / TS) + 1);
    const ty0 = Math.max(0, Math.floor(cam.y / TS) - 1), ty1 = Math.min(rows - 1, Math.ceil((cam.y + vh / zoom) / TS) + 1);
    // animated floor bits
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const c = at(x, y), px = x * TS, py = y * TS;
      if ('<>^v'.includes(c)) {
        ctx.fillStyle = 'rgba(255,210,63,0.75)';
        const off = (time * 3.4 * TS) % (TS / 2);
        ctx.save(); ctx.beginPath(); ctx.rect(px, py, TS, TS); ctx.clip();
        for (let k = -1; k < 3; k++) {
          const o = k * TS / 2 + off;
          ctx.beginPath();
          if (c === '>') { ctx.moveTo(px + o, py + 14); ctx.lineTo(px + o + 12, py + TS / 2); ctx.lineTo(px + o, py + TS - 14); ctx.lineTo(px + o + 7, py + TS / 2); }
          if (c === '<') { ctx.moveTo(px + TS - o, py + 14); ctx.lineTo(px + TS - o - 12, py + TS / 2); ctx.lineTo(px + TS - o, py + TS - 14); ctx.lineTo(px + TS - o - 7, py + TS / 2); }
          if (c === 'v') { ctx.moveTo(px + 14, py + o); ctx.lineTo(px + TS / 2, py + o + 12); ctx.lineTo(px + TS - 14, py + o); ctx.lineTo(px + TS / 2, py + o + 7); }
          if (c === '^') { ctx.moveTo(px + 14, py + TS - o); ctx.lineTo(px + TS / 2, py + TS - o - 12); ctx.lineTo(px + TS - 14, py + TS - o); ctx.lineTo(px + TS / 2, py + TS - o - 7); }
          ctx.fill();
        }
        ctx.restore();
      } else if (c === 'x') {
        ctx.lineWidth = 3; ctx.lineJoin = 'round';
        for (let k = 0; k < 2; k++) {
          ctx.strokeStyle = k ? 'rgba(255,240,120,0.95)' : 'rgba(120,220,255,0.9)';
          ctx.beginPath(); let zx = px + 10, zy = py + 14 + Math.random() * (TS - 28); ctx.moveTo(zx, zy);
          while (zx < px + TS - 12) { zx += 6 + Math.random() * 6; zy = Math.max(py + 10, Math.min(py + TS - 10, zy + (Math.random() - 0.5) * 22)); ctx.lineTo(zx, zy); }
          ctx.stroke();
        }
        if (Math.random() < 0.12) particles.push({ x: px + 10 + Math.random() * (TS - 20), y: py + 10 + Math.random() * (TS - 20), vx: (Math.random() - 0.5) * 60, vy: -80 - Math.random() * 80, life: 0.4, max: 0.4, col: '#ffd23f', sz: 3 });
      } else if (c === 'P') {
        const on = plates.find((p) => p.tx === x && p.ty === y);
        ctx.fillStyle = on && on.on ? '#3df5c4' : `rgba(255,210,63,${0.5 + Math.sin(time * 5) * 0.3})`;
        ctx.beginPath(); ctx.arc(px + TS / 2, py + TS / 2, TS * 0.28, 0, 7); ctx.fill();
        ctx.fillStyle = '#0b1320'; ctx.beginPath(); ctx.arc(px + TS / 2, py + TS / 2, TS * 0.16, 0, 7); ctx.fill();
      } else if (c === 'E') {
        const a = 0.5 + Math.sin(time * 5) * 0.4;
        ctx.fillStyle = `rgba(61,245,196,${a})`;
        for (let k = 0; k < 3; k++) { const yy = py + TS - 14 - ((time * 40 + k * 16) % 44); ctx.beginPath(); ctx.moveTo(px + 20, yy + 8); ctx.lineTo(px + TS / 2, yy); ctx.lineTo(px + TS - 20, yy + 8); ctx.lineTo(px + TS - 20, yy + 12); ctx.lineTo(px + TS / 2, yy + 4); ctx.lineTo(px + 20, yy + 12); ctx.fill(); }
      }
    }
    // gates (energy bars)
    gates.forEach((g) => {
      const px = g.tx * TS, py = g.ty * TS;
      if (gateOpen) { ctx.fillStyle = 'rgba(61,245,196,0.25)'; ctx.fillRect(px, py + TS / 2 - 3, TS, 6); return; }
      ctx.fillStyle = '#2a3446'; ctx.fillRect(px, py - 10, 8, TS + 4); ctx.fillRect(px + TS - 8, py - 10, 8, TS + 4);
      for (let k = 0; k < 4; k++) { ctx.fillStyle = `rgba(76,195,255,${0.6 + Math.sin(time * 12 + k) * 0.3})`; ctx.fillRect(px + 8, py + 4 + k * 14, TS - 16, 4); }
    });
    // laser beams
    beams.forEach((b) => b.tiles.forEach(([bx, by]) => {
      const px = bx * TS, py = by * TS;
      if (b.on) {
        const w = 6 + Math.sin(time * 40) * 2;
        ctx.fillStyle = 'rgba(255,77,109,0.35)'; if (b.vert) ctx.fillRect(px + TS / 2 - w * 1.6, py, w * 3.2, TS); else ctx.fillRect(px, py + TS / 2 - w * 1.6, TS, w * 3.2);
        ctx.fillStyle = '#ffd0da'; if (b.vert) ctx.fillRect(px + TS / 2 - w / 2, py, w, TS); else ctx.fillRect(px, py + TS / 2 - w / 2, TS, w);
      } else if (b.warn && Math.floor(time * 14) % 2) {
        ctx.fillStyle = 'rgba(255,77,109,0.5)'; if (b.vert) ctx.fillRect(px + TS / 2 - 1, py, 2, TS); else ctx.fillRect(px, py + TS / 2 - 1, TS, 2);
      }
    }));
    beams.forEach((b) => { // emitters
      const [fx, fy] = b.tiles[0], [lx, ly] = b.tiles[b.tiles.length - 1];
      ctx.fillStyle = b.on ? '#ff4d6d' : b.warn ? '#ffd23f' : '#5a2030';
      if (b.vert) { ctx.fillRect(fx * TS + TS / 2 - 10, fy * TS - 26, 20, 16); ctx.fillRect(lx * TS + TS / 2 - 10, (ly + 1) * TS - 6, 20, 12); }
      else { ctx.fillRect(fx * TS - 10, fy * TS + TS / 2 - 10, 14, 20); ctx.fillRect((lx + 1) * TS - 4, ly * TS + TS / 2 - 10, 14, 20); }
    });
    sweeps.forEach((s) => {
      if (decoyOn()) ctx.globalAlpha = 0.25;
      ctx.fillStyle = 'rgba(255,95,162,0.3)'; ctx.fillRect(s.x - 12, s.y0, 24, s.y1 - s.y0);
      ctx.fillStyle = '#ffd6ea'; ctx.fillRect(s.x - 3, s.y0, 6, s.y1 - s.y0);
      ctx.fillStyle = '#ff5fa2'; ctx.fillRect(s.x - 14, s.y0 - 22, 28, 18); ctx.fillRect(s.x - 14, s.y1 - 8, 28, 14); ctx.globalAlpha = 1;
    });
    // drawables sorted by y
    const list = [];
    crates.forEach((c) => list.push([(c.ay + 0.99) * TS, () => drawCrate(c)]));
    Object.keys(terminals).forEach((k) => { const t = terminals[k]; list.push([(t.ty + 0.98) * TS, () => drawTerminal(t, objective && objective.key === k)]); });
    ['D', 'd'].forEach((k) => doors[k].forEach((d) => list.push([(d.ty + 0.97) * TS, () => drawDoor(d, doorAnim[k])])));
    if (secretT) list.push([(secretT.ty + 0.9) * TS, () => drawDisco(secretT)]);
    checkpoints.forEach((k) => list.push([k.y, () => drawFlag(k)]));
    gears.forEach((g) => { if (!g.got) list.push([g.y, () => drawGear(g)]); });
    cores.forEach((c) => { if (!c.got && c.seg === seg && objective && objective.kind === 'terminal') list.push([c.y, () => drawCore(c)]); });
    enemies.forEach((e) => list.push([e.y, () => drawGrumble(e)]));
    list.push([decoy ? decoy.y : 0, drawDecoy]);
    npcs.forEach((n) => list.push([n.y, () => drawMop(n)]));
    bots.forEach((b) => list.push([b.y, () => drawBot(b)]));
    followers.forEach((f) => { if (f.kind === 'rolf') list.push([f.y, () => drawRolf(f)]); });
    if (mrm && !mrm.hidden) list.push([mrm.y + 4, drawMrM]);
    list.push([hero.y + 1, drawHero]);
    list.sort((a, b) => a[0] - b[0]).forEach((d) => d[1]());
    // fake walls redraw on top so the hero walking "into" them looks hidden-ish
    // particles
    particles.forEach((p) => { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.col; ctx.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz); });
    ctx.globalAlpha = 1;
    // objective beacon
    if (objective && !arrived) {
      const tg = target(), ox = tg.x, oy = tg.top - Math.abs(Math.sin(time * 4)) * 16;
      ctx.fillStyle = theme.accent; ctx.beginPath(); ctx.moveTo(ox - 16, oy - 18); ctx.lineTo(ox + 16, oy - 18); ctx.lineTo(ox, oy + 4); ctx.fill();
      ctx.strokeStyle = '#0a0f1c'; ctx.lineWidth = 3; ctx.stroke();
    }
    floats.forEach((f) => { ctx.globalAlpha = Math.min(1, f.t * 2); txt(f.txt, f.x, f.y, f.col, 22); }); ctx.globalAlpha = 1;
    bubbles.forEach(drawBubble);
    // screen-space: offscreen arrow
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (objective && !arrived) {
      const tg = target(), ox = (tg.x - cam.x) * zoom, oy = (tg.y - cam.y) * zoom;
      const m = 70;
      if (ox < m || oy < 110 || ox > vw - m || oy > vh - m) {
        const cx = vw / 2, cy = vh / 2, ang = Math.atan2(oy - cy, ox - cx);
        const ax = Math.max(m, Math.min(vw - m, ox)), ay = Math.max(120, Math.min(vh - m, oy));
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
        const pul = 1 + Math.sin(time * 8) * 0.12; ctx.scale(pul, pul);
        ctx.fillStyle = theme.accent; ctx.strokeStyle = '#0a0f1c'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, -20); ctx.lineTo(-6, 0); ctx.lineTo(-14, 20); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.restore();
      }
    }
    // vignette
    const vg = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.35, vw / 2, vh / 2, Math.max(vw, vh) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, vw, vh);
  }
  function txt(s, x, y, col, size) {
    ctx.font = `900 ${size || 20}px "Avenir Next", "Trebuchet MS", sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = '#0a0f1c'; ctx.strokeText(s, x, y); ctx.fillStyle = col || '#fff'; ctx.fillText(s, x, y);
  }
  function drawBubble(b) {
    const e = b.ent; if (!e || e.x == null) return;
    const headY = e === hero ? hero.y - hero.z - 24 * U : e === mrm ? e.y - 31 * U : e.kind === 'rolf' ? e.y - 15 * U : e.y - 22 * U;
    ctx.font = '800 17px "Avenir Next", "Trebuchet MS", sans-serif';
    const w = ctx.measureText(b.text).width + 22, h = 32, x = e.x - w / 2, y = headY - h - 10;
    const pop = Math.min(1, (2.6 - Math.min(2.6, b.t)) * 8 + 0.4);
    ctx.save(); ctx.globalAlpha = Math.min(1, b.t * 3); ctx.translate(e.x, y + h); ctx.scale(pop > 1 ? 1 : pop, pop > 1 ? 1 : pop); ctx.translate(-e.x, -(y + h));
    ctx.fillStyle = '#0a0f1c'; roundRect(x - 2, y - 2, w + 4, h + 4, 12); ctx.fill();
    ctx.fillStyle = e === mrm ? '#efe4ff' : e.kind === 'rolf' ? '#fff4e0' : '#ffffff'; roundRect(x, y, w, h, 10); ctx.fill();
    ctx.beginPath(); ctx.moveTo(e.x - 8, y + h - 1); ctx.lineTo(e.x, y + h + 10); ctx.lineTo(e.x + 8, y + h - 1); ctx.fill();
    ctx.fillStyle = '#0a1428'; ctx.textAlign = 'center'; ctx.fillText(b.text, e.x, y + 22);
    ctx.restore();
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function drawCrate(c) {
    const px = c.ax * TS, py = c.ay * TS, H = TS * 0.3;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(px + 4, py + TS - 6, TS - 6, 8);
    ctx.fillStyle = '#0a0f1c'; ctx.fillRect(px + 2, py - H + 2, TS - 4, TS + H - 4);
    ctx.fillStyle = '#c8873e'; ctx.fillRect(px + 5, py - H + 5, TS - 10, TS - 10);
    ctx.fillStyle = '#9a5f24'; ctx.fillRect(px + 5, py + TS - H - 5, TS - 10, H);
    ctx.strokeStyle = '#7a4518'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(px + 9, py - H + 9); ctx.lineTo(px + TS - 9, py + TS - H - 9); ctx.moveTo(px + TS - 9, py - H + 9); ctx.lineTo(px + 9, py + TS - H - 9); ctx.stroke();
    ctx.strokeStyle = '#e0a860'; ctx.lineWidth = 3; ctx.strokeRect(px + 7, py - H + 7, TS - 14, TS - 14);
    const onPlate = plates.some((p) => p.tx === c.tx && p.ty === c.ty);
    if (onPlate) { ctx.fillStyle = 'rgba(61,245,196,0.35)'; ctx.fillRect(px + 5, py - H + 5, TS - 10, TS - 10); }
  }
  function drawTerminal(t, isObj) {
    const px = t.tx * TS, py = t.ty * TS, H = TS * 0.45;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(px + 2, py + TS - 6, TS - 4, 8);
    ctx.fillStyle = '#0a0f1c'; ctx.fillRect(px + 2, py - H, TS - 4, TS + H - 2);
    ctx.fillStyle = '#3a4c6e'; ctx.fillRect(px + 5, py - H + 3, TS - 10, TS + H - 8);
    ctx.fillStyle = '#25324a'; ctx.fillRect(px + 5, py + TS * 0.55, TS - 10, TS * 0.4);
    const col = t.done ? '#3df5c4' : isObj ? theme.accent : '#4cc3ff';
    const fl = t.done ? 1 : 0.7 + Math.sin(time * 6) * 0.3;
    ctx.fillStyle = '#06101f'; ctx.fillRect(px + 10, py - H + 8, TS - 20, TS * 0.6);
    ctx.globalAlpha = fl; ctx.fillStyle = col;
    if (t.done) { ctx.fillRect(px + 20, py - H + 30, 8, 8); ctx.fillRect(px + 26, py - H + 36, 8, 8); ctx.fillRect(px + 32, py - H + 28, 8, 8); ctx.fillRect(px + 38, py - H + 20, 8, 8); }
    else for (let k = 0; k < 4; k++) ctx.fillRect(px + 14, py - H + 14 + k * 8, (TS - 28) * (0.4 + ((Math.sin(time * 3 + k * 1.7) + 1) / 2) * 0.6), 4);
    ctx.globalAlpha = 1;
    if (isObj) { ctx.fillStyle = `rgba(61,245,196,${0.15 + Math.sin(time * 5) * 0.1})`; ctx.beginPath(); ctx.ellipse(px + TS / 2, py + TS * 0.9, TS * 0.9, TS * 0.35, 0, 0, 7); ctx.fill(); }
    for (let k = 0; k < 3; k++) { ctx.fillStyle = ['#ff4d6d', '#ffd23f', '#3df5c4'][k]; ctx.fillRect(px + 14 + k * 14, py + TS * 0.68, 8, 8); }
  }
  function drawDoor(d, open) {
    const px = d.tx * TS, py = d.ty * TS, H = TS * 0.32;
    const h = (TS + H) * (1 - open);
    if (h < 2) { ctx.fillStyle = 'rgba(61,245,196,0.2)'; ctx.fillRect(px + 4, py + 4, TS - 8, TS - 8); return; }
    const top = py + TS - h;
    ctx.fillStyle = '#0a0f1c'; ctx.fillRect(px, top - 2, TS, h + 2);
    ctx.save(); ctx.beginPath(); ctx.rect(px + 3, top, TS - 6, h - 3); ctx.clip();
    for (let k = -2; k < 8; k++) { ctx.fillStyle = k % 2 ? '#ffc23d' : '#1d2638'; ctx.beginPath(); ctx.moveTo(px + k * 16, top); ctx.lineTo(px + k * 16 + 16, top); ctx.lineTo(px + k * 16 - 24, top + TS + H); ctx.lineTo(px + k * 16 - 40, top + TS + H); ctx.fill(); }
    ctx.fillStyle = 'rgba(10,15,28,0.85)'; ctx.fillRect(px + TS / 2 - 14, top + h / 2 - 14, 28, 26);
    ctx.fillStyle = open > 0 ? '#3df5c4' : '#ff4d6d'; ctx.fillRect(px + TS / 2 - 8, top + h / 2 - 6, 16, 12); ctx.fillRect(px + TS / 2 - 5, top + h / 2 - 12, 3, 7); ctx.fillRect(px + TS / 2 + 2, top + h / 2 - 12, 3, 7); ctx.fillRect(px + TS / 2 - 5, top + h / 2 - 13, 10, 3);
    ctx.restore();
  }
  function drawGear(g) {
    const y = g.y - 10 + Math.sin(time * 4 + g.ph) * 4, x = g.x;
    shadow(x, g.y + 8, 12, 0.25);
    ctx.save(); ctx.translate(x, y); ctx.rotate(time * 2 + g.ph);
    ctx.fillStyle = '#0a0f1c'; for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-5, -16, 10, 9); }
    ctx.fillStyle = '#ffd23f'; for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-3.5, -14.5, 7, 7); }
    ctx.fillStyle = '#0a0f1c'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#b8860b'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
    ctx.restore();
  }
  function drawFlag(k) {
    const x = k.x, y = k.y;
    ctx.fillStyle = '#0a0f1c'; ctx.fillRect(x - 3, y - 56, 6, 58);
    ctx.fillStyle = '#c8d6f0'; ctx.fillRect(x - 1.5, y - 55, 3, 55);
    const wave = Math.sin(time * 6) * 4;
    ctx.fillStyle = k.on ? '#3df5c4' : '#6b7a94'; ctx.beginPath(); ctx.moveTo(x + 2, y - 55); ctx.lineTo(x + 30 + wave, y - 46); ctx.lineTo(x + 2, y - 36); ctx.fill();
  }
  function drawDisco(s) {
    const x = (s.tx + 0.5) * TS, y = (s.ty + 0.5) * TS - 18 + Math.sin(time * 3) * 5;
    const cols = ['#ff5fa2', '#ffd23f', '#3df5c4', '#4cc3ff', '#9b5cff'];
    ctx.fillStyle = '#0a0f1c'; ctx.fillRect(x - 20, y - 20, 40, 40);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { ctx.fillStyle = cols[(i + j + Math.floor(time * 6)) % 5]; ctx.fillRect(x - 17 + i * 9, y - 17 + j * 9, 7, 7); }
    if (s.found) { ctx.globalAlpha = 0.3; ctx.fillStyle = cols[Math.floor(time * 6) % 5]; ctx.beginPath(); ctx.arc(x, y, 60, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  }

  // ================= LOOP / API =================
  function frame(now) {
    if (!W.active) { raf = 0; return; }
    const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016); lastT = now;
    if (!(hooks.isPaused && hooks.isPaused())) update(dt);
    render();
    raf = requestAnimationFrame(frame);
  }
  function bfsPath(from, to, inclusive) {
    const key = (x, y) => y * cols + x, prev = new Map(), q = [from]; prev.set(key(from[0], from[1]), null);
    const passable = (x, y) => { const c = at(x, y); return !(c === '#' || ((c === 'D' || c === 'd') && !doorOpen[c])); };
    while (q.length) {
      const [x, y] = q.shift();
      if (x === to[0] && y === to[1]) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = key(nx, ny);
        if (prev.has(k)) continue;
        if (!(nx === to[0] && ny === to[1]) && !passable(nx, ny)) continue;
        if ((at(nx, ny) === 'T' || at(nx, ny) === 't') && !(nx === to[0] && ny === to[1])) continue;
        prev.set(k, [x, y]); q.push([nx, ny]);
      }
    }
    const path = []; let cur = to;
    if (!prev.has(key(to[0], to[1]))) return path;
    while (cur) { path.unshift([(cur[0] + 0.5) * TS, (cur[1] + 0.5) * TS]); cur = prev.get(key(cur[0], cur[1])); }
    if (!inclusive) path.pop(); // stop next to the target
    return path;
  }
  W.init = function (h) { hooks = h || {}; setup(); };
  // seg 0: start -> terminal T; seg 1: door D opens -> terminal t; seg 2: door d opens -> exit
  W.go = function (s, cb) {
    seg = s; onDone = cb; arrived = false; segT = 0; puzzleHinted = false;
    if (s >= 1) { terminals.T && (terminals.T.done = true); doorOpen.D = 1; }
    if (s >= 2) { terminals.t && (terminals.t.done = true); doorOpen.d = 1; }
    const tgt = s === 0 ? terminals.T : s === 1 ? terminals.t : exitT;
    objective = { tx: tgt.tx, ty: tgt.ty, kind: s === 2 ? 'exit' : 'terminal', key: s === 0 ? 'T' : s === 1 ? 't' : 'E', needGate: s === 1 && gates.length > 0 };
    hero.respawn = { x: hero.x, y: hero.y }; hero.vx = hero.vy = 0; hero.z = 0; hero.hurtT = 0; hero.expr = 'normal';
    // Mr. M flies a tour past every core of this segment, then to the target
    let from = [Math.floor(hero.x / TS), Math.floor(hero.y / TS)], path = [];
    const todo = cores.filter((c) => c.seg === s && s < 2).map((c) => [Math.floor(c.x / TS), Math.floor(c.y / TS)]);
    while (todo.length) {
      todo.sort((a, b) => Math.hypot(a[0] - from[0], a[1] - from[1]) - Math.hypot(b[0] - from[0], b[1] - from[1]));
      const nx = todo.shift(); const seg2 = bfsPath(from, nx, true); path = path.concat(seg2); from = nx;
    }
    path = path.concat(bfsPath(from, [tgt.tx, tgt.ty]));
    mrm = { x: hero.x + TS * 0.2, y: hero.y - TS * 0.4, flip: 1, path, sp: (s === 2 ? 3.4 : s === 1 && gates.length ? 2.35 : 2.7) * TS, delay: 1.6, done: false, won: false };
    if (s === 0) { mrm.x = hero.x + TS; mrm.y = hero.y; }
    cam.x = hero.x - vw / zoom / 2; cam.y = hero.y - vh / zoom / 2; clampCam();
    W.active = true;
    document.body.classList.add('inworld');
    cv.classList.add('on');
    hooks.onShow && hooks.onShow();
    setTimeout(() => { say(mrm, pick(LINES.mrmStart), 2.2); }, 300);
    setTimeout(() => { if (s === 0) say(hero, pick(LINES.heroStart), 1.8); else if (s === 1) say(followers[0], 'The door is open! Go go go!', 2); else say(followers[0], 'Exit pad! Mrrp!', 1.8); }, s === 0 ? 1400 : 700);
    if (s >= 1) { cam.shake = 8; sfx('stomp'); }
    showBanner(s); updateGoal();
    if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); }
  };
  function showBanner(s) {
    let b = document.getElementById('wbanner');
    if (!b) { b = document.createElement('div'); b.id = 'wbanner'; document.getElementById('ui').appendChild(b); }
    const goal = s === 0 ? '🖥 Reach the TERMINAL' : s === 1 ? (gates.length ? '🖥 Reach terminal 2 · push the crate onto the plate to open the gate' : '🖥 Reach terminal 2') : '🚪 Run to the EXIT pad';
    b.innerHTML = `<span class="zone">${theme.name}</span><span class="goal">${goal}</span><span class="race">🛴 Beat Mr. M!</span>`;
    let tip = document.getElementById('wtip');
    if (!tip) { tip = document.createElement('div'); tip.id = 'wtip'; document.getElementById('ui').appendChild(tip); }
    tip.innerHTML = '<span><kbd>WASD</kbd>/<kbd>⬅⬆⬇➡</kbd> move</span><span><kbd>SPACE</kbd> jump</span><span><kbd>R</kbd> reset crates</span>';
    tip.classList.toggle('big', firstTime);
    if (firstTime) { firstTime = false; setTimeout(() => tip.classList.remove('big'), 6000); }
  }
  W.hide = function () {
    W.active = false; cv.classList.remove('on'); document.body.classList.remove('inworld');
    Object.keys(keys).forEach((k) => (keys[k] = false));
    hooks.onHide && hooks.onHide();
  };
  // QA: put the hero next to the current objective
  W.debugWarp = function () {
    if (!objective) return;
    const c = cores.find((k) => !k.got && k.seg === seg && objective.kind === 'terminal');
    if (c) { hero.x = c.x; hero.y = c.y + 1; return 'core'; }
    const ox = objective.tx, oy = objective.ty;
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1], [0, 0]]) { const c = at(ox + dx, oy + dy); if (c !== '#' && !solidTile(ox + dx, oy + dy)) { hero.x = (ox + dx + 0.5) * TS; hero.y = (oy + dy + 0.5) * TS; break; } }
  };
  window.addEventListener('pq:decoy', (e) => {
    if (!hero) return;
    decoy = { x: hero.x, y: hero.y }; decoyUntil = performance.now() + ((e.detail && e.detail.ms) || 8000);
    sfx('glitch'); if (W.active) say(hero, 'Decoy deployed!', 1.6);
  });
  W.debugPlace = (tx, ty) => { hero.x = (tx + 0.5) * TS; hero.y = (ty + 0.5) * TS; };
  W.state = () => ({ coresLeft: objective ? coresLeft() : null, x: hero && hero.x, y: hero && hero.y, seg, objective, arrived, gateOpen, mrm: mrm && { x: mrm.x, y: mrm.y, done: mrm.done } });
})();
