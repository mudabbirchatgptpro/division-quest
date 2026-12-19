// SNEAK MODE: real-time top-down (3/4 view) voxel stealth between vault encounters.
// Plain 2D canvas. The static map is pre-rendered once per room, so a frame is one blit plus a few sprites (60fps on a MacBook Air).
// Legend: # wall  B crate  . floor  S start  V vault door  C checkpoint  o coin  * gem
//         T tripwire (low beam, blinks, JUMP over it)  R spinning laser (tall, dodge it)
//         D drone patrolling left/right  d drone patrolling up/down  Z Snorebot (sleepy guard NPC)  M Mr. Mudabbir
export const TILE = 48;
export const MAPS = [
  [ // 0 Lobby Hall (gentle: one tripwire gate, one spinner, two drones)
    '####################################',
    '#S...#.....o.....#...........#....V#',
    '#....#...........#.....o.....#.....#',
    '#.o..T.....R.....B...........T.....#',
    '#....T...........#...D.......T.....#',
    '#....T.....o.....C...........T..*..#',
    '#.M..#...........#.......o...#.....#',
    '#....#.....BB....#...........#.....#',
    '#....#.....BB....#....d......#.....#',
    '#.o..#...........#...........#.....#',
    '####################################'],
  [ // 1 Office Maze (side rooms with loot, drones in the doorways)
    '####################################',
    '#S.......o...#.........#...........#',
    '#............#....o....#.....*.....#',
    '#..######....#..######.#..######...#',
    '#..#....#....d..#....#....#....#...#',
    '#..#.o..#.......#.o..#.D..#.Z..#.V.#',
    '#..#....#....#..#....#....#....#...#',
    '#..##.###....#..###.##.#..###.##...#',
    '#.....C......#.........#.....C.....#',
    '#..M.........#....R....#...........#',
    '####################################'],
  [ // 2 Laser Garden (four spinners, tripwire gates, a bottom detour)
    '####################################',
    '#S.....#.............#.........#...#',
    '#......#...R.....R...#....o....#.V.#',
    '#..o...#.............#.........#...#',
    '#......C.....o.......T....D....T...#',
    '#..M...#.............T.........T...#',
    '#......#...R.....R...T....*....T...#',
    '#......#.............#.........#...#',
    '#...o..#......o......#....d....#...#',
    '#.....................T.....C..T...#',
    '####################################'],
  [ // 3 Drone Hall (crate cover, three drones)
    '####################################',
    '#S.......#..........o..........#...#',
    '#........#...BB.........BB.....#.V.#',
    '#........#...BB....D....BB.....T...#',
    '#..M.....T.....................T...#',
    '#........T....o....C.....o.....T...#',
    '#..o.....T.....................#...#',
    '#........#...BB....d....BB.....#...#',
    '#....*...#...BB.........BB.....#...#',
    '#........#..........o..........#...#',
    '####################################'],
  [ // 4 Twin Corridors (upper loot path or lower fast path)
    '####################################',
    '#S...........#...o.......#.........#',
    '#............R...........#....*....#',
    '#..M.....o...#.....D.....T.........#',
    '#######.######...........T....R....#',
    '#.....C......#######.#####.........#',
    '#..o.........T...........#.........#',
    '#............T.....d.....#######.###',
    '#..######....T...........#.........#',
    '#........................C.......V.#',
    '####################################'],
  [ // 5 Gauntlet (gates and spinners in every wing)
    '####################################',
    '#S....T.....#.....o.....#.....T...V#',
    '#.....T..R..#...........#..R..T....#',
    '#..M..T.....T.....D.....T.....T....#',
    '#.....T.....T...........T.....#....#',
    '#..o..#.....T.....*.....T.....#.C..#',
    '#.....#.....#...........#.....#....#',
    '#.....#..R..#.....d.....#..R..#....#',
    '#.....#.....#...........#.....T....#',
    '#.....C.....#.....o.....#.....T....#',
    '####################################'],
];
const SOLID = new Set(['#', 'B', 'R', 'Z']);
const FONT = '"Avenir Next", "Trebuchet MS", "Segoe UI", sans-serif';
const rnd = a => a[Math.floor(Math.random() * a.length)];
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

const HERO_LINES = { start: ['Ninja mode: ON.', 'Quiet feet. Big brain.', 'Let\'s crack this.', 'Smooth and silent.'], coin: ['Ka-ching!', 'Mine now.', 'Shiny!'], gem: ['Ooh, a gem!', 'JACKPOT!'],
  cp: ['Checkpoint. Smooth.', 'Saved!'], caught: ['Oops...', 'Not my best ninja move.', 'Okay, okay. Again!'], door: ['Vault time.', 'Found it!', 'Here we go...'] };
const ROLF_LINES = ['mrrp?', '*sniffs the gold*', 'meow (that drone smells)', '*purrs*', 'mrrrow.', '*tail swish*'];
const DRONE_LINES = ['INTRUDER! ...wait, is that a kid?', 'BEEP! Spotted you!', 'Eyeball says: NOPE.', 'Halt! Show me your homework!'];
const DRONE_IDLE = ['beep boop', 'scanning...', '*whirr*', 'all clear... I think'];
const SNORE_LINES = ['zzz... 0.3 times 0.2 is... zzz', 'five more minutes, Mom...', '*snore* ...0.06... *snore*', 'zzz... count BOTH places... zzz', 'mmf... who moved my donut...'];

export function createSneak(canvas, hooks) {
  const ctx = canvas.getContext('2d');
  const stat = document.createElement('canvas'), sctx = stat.getContext('2d');
  let W = 0, H = 0, dpr = 1, zoom = 1, ox = 0, oy = 0, active = false, raf = 0, last = 0, onDone = null;
  let R = null; // the room
  const keys = {}; let jumpEdge = false;

  // ---------- input ----------
  const KEYMAP = { ArrowLeft: 'L', a: 'L', A: 'L', ArrowRight: 'Rt', d: 'Rt', D: 'Rt', ArrowUp: 'U', w: 'U', W: 'U', ArrowDown: 'Dn', s: 'Dn', S: 'Dn', ' ': 'J' };
  function kd(e) {
    if (e.target && e.target.tagName === 'INPUT') return;
    const k = KEYMAP[e.key]; if (!k) return;
    e.preventDefault(); if (k === 'J' && !keys.J) jumpEdge = true; keys[k] = true;
  }
  function ku(e) { const k = KEYMAP[e.key]; if (k) keys[k] = false; }
  function blur() { for (const k in keys) keys[k] = false; }

  // ---------- room build ----------
  function build(o) {
    let rows = (o.boss ? MAPS[5] : MAPS[o.variant % MAPS.length]).slice();
    if (o.boss || Math.floor(o.variant / MAPS.length) % 2 === 1) rows = rows.slice().reverse();
    const g = rows.map(r => r.split('')), h = g.length, w = g[0].length;
    const r = { w, h, g, coins: [], drones: [], rotors: [], trips: [], cps: [], npcs: [], start: null, door: null, mr: null, t: 0, parts: [], bubbles: [],
      spots: 0, blind: 0, state: 'play', winT: 0, color: o.color || '#2ef2d0', heat: o.heat ?? 0.5, o, shake: 0, redFlash: 0, banner: 2.6, tut: o.tutorial ? 1 : 0, moved: 0, nextChat: 5 };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = g[y][x], p = { x: x + 0.5, y: y + 0.5 };
      if (c === 'S') { r.start = p; g[y][x] = '.'; }
      else if (c === 'V') r.door = p;
      else if (c === 'C') r.cps.push(Object.assign(p, { on: false }));
      else if (c === 'o' || c === '*') { r.coins.push(Object.assign(p, { gem: c === '*', got: false, ph: Math.random() * 6 })); g[y][x] = '.'; }
      else if (c === 'T') r.trips.push({ tx: x, ty: y, vert: false, ph: (x * 0.37) % 2.4 });
      else if (c === 'R') r.rotors.push(Object.assign(p, { a: Math.random() * 6, w: (0.75 + r.heat * 0.55) * (x % 2 ? 1 : -1), ends: [] }));
      else if (c === 'D' || c === 'd') { const hz = c === 'D'; r.drones.push(Object.assign(p, { dx: hz ? 1 : 0, dy: hz ? 0 : 1, ang: hz ? 0 : Math.PI / 2, pause: 0, alert: 0, prop: Math.random() * 6, chat: 3 + Math.random() * 6 })); g[y][x] = '.'; }
      else if (c === 'Z') r.npcs.push(Object.assign(p, { kind: 'snore', said: -9 }));
      else if (c === 'M') { r.mr = Object.assign(p, { kind: 'mr', state: 'wait', t: 0 }); g[y][x] = '.'; }
    }
    for (const t of r.trips) { const up = t.ty > 0 && g[t.ty - 1][t.tx], dn = t.ty < h - 1 && g[t.ty + 1][t.tx]; t.vert = up === 'T' || dn === 'T' || (SOLID.has(up) && SOLID.has(dn)); }
    const s = r.start;
    r.hero = { x: s.x, y: s.y, vx: 0, vy: 0, z: 0, vz: 0, face: 1, run: 0, step: 0, expr: 'normal', exprT: 0, blink: 2, caught: 0, inv: 0.8, sq: 0, cp: { x: s.x, y: s.y } };
    r.rolf = { x: s.x - 0.8, y: s.y + 0.3, face: 1, moving: false, t: 0 };
    r.trail = [];
    r.cam = { x: 0, y: 0 };
    return r;
  }
  const solidAt = (x, y) => { const tx = Math.floor(x), ty = Math.floor(y); if (tx < 0 || ty < 0 || tx >= R.w || ty >= R.h) return true; return SOLID.has(R.g[ty][tx]); };
  const HR = 0.3;
  const hits = (x, y) => solidAt(x - HR, y - HR) || solidAt(x + HR, y - HR) || solidAt(x - HR, y + HR) || solidAt(x + HR, y + HR);
  function los(ax, ay, bx, by) { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.2); for (let i = 1; i < n; i++) { const t = i / n; const c = R.g[Math.floor(ay + (by - ay) * t)][Math.floor(ax + (bx - ax) * t)]; if (c === '#' || c === 'B' || c === 'Z') return false; } return true; }
  const tripOn = t => ((R.t + t.ph) % 2.4) < 1.35 && R.blindTrips <= 0;

  // ---------- speech, particles ----------
  function say(ent, text, ttl = 2.4, col = '#ffffff') { R.bubbles = R.bubbles.filter(b => b.ent !== ent); R.bubbles.push({ ent, text, t: 0, ttl, col }); }
  function burst(x, y, col, n = 16, sp = 3, up = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random()); R.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up * Math.random() * 2, life: 0.5 + Math.random() * 0.5, max: 1, col, s: 3 + Math.random() * 4 }); } }

  // ---------- sizing & static pre-render ----------
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    if (R) layout();
  }
  function layout() {
    const top = 82, bot = 58, avail = H - top - bot;
    zoom = Math.max(0.7, Math.min(1.7, avail / (R.h * TILE)));
    oy = top + Math.max(0, (avail - R.h * TILE * zoom) / 2);
    const mapW = R.w * TILE * zoom; ox = mapW < W ? (W - mapW) / 2 : 0;
    prerender();
  }
  function prerender() {
    const S = zoom * dpr; stat.width = Math.ceil(R.w * TILE * S); stat.height = Math.ceil(R.h * TILE * S);
    const c = sctx; c.setTransform(S, 0, 0, S, 0, 0); c.imageSmoothingEnabled = false;
    const col = R.color;
    let seed = 7; const rr = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
      const ch = R.g[y][x], X = x * TILE, Y = y * TILE;
      // floor: dark marble checker with soft speckle
      c.fillStyle = (x + y) % 2 ? '#161d3a' : '#121832'; c.fillRect(X, Y, TILE, TILE);
      c.fillStyle = 'rgba(255,255,255,0.035)'; for (let i = 0; i < 3; i++) c.fillRect(X + rr() * 44, Y + rr() * 44, 4, 4);
      c.strokeStyle = 'rgba(120,160,255,0.07)'; c.lineWidth = 1; c.strokeRect(X + 0.5, Y + 0.5, TILE - 1, TILE - 1);
      if (ch === '#' || ch === 'R') {
        const below = y < R.h - 1 ? R.g[y + 1][x] : '#', open = !SOLID.has(below);
        const topH = open ? 32 : TILE;
        const gr = c.createLinearGradient(0, Y, 0, Y + topH); gr.addColorStop(0, '#343e6c'); gr.addColorStop(1, '#262e55');
        c.fillStyle = gr; c.fillRect(X, Y, TILE, topH);
        c.fillStyle = 'rgba(255,255,255,0.06)'; for (let i = 0; i < 4; i++) c.fillRect(X + Math.floor(rr() * 5) * 8 + 4, Y + Math.floor(rr() * 3) * 8 + 4, 8, 8);
        c.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i < 3; i++) c.fillRect(X + Math.floor(rr() * 5) * 8 + 4, Y + Math.floor(rr() * 3) * 8 + 4, 8, 8);
        if (open) { c.fillStyle = '#141933'; c.fillRect(X, Y + topH, TILE, TILE - topH); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(X, Y + TILE, TILE, 6); }
        // neon trim on edges that face the floor
        c.fillStyle = col; c.globalAlpha = 0.55;
        if (open) c.fillRect(X, Y + topH - 2, TILE, 2);
        if (y > 0 && !SOLID.has(R.g[y - 1][x])) c.fillRect(X, Y, TILE, 2);
        if (x > 0 && !SOLID.has(R.g[y][x - 1])) c.fillRect(X, Y, 2, topH);
        if (x < R.w - 1 && !SOLID.has(R.g[y][x + 1])) c.fillRect(X + TILE - 2, Y, 2, topH);
        c.globalAlpha = 1;
      } else if (ch === 'B') { // wooden crate, voxel style
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(X + 3, Y + 40, 44, 7);
        c.fillStyle = '#b07a42'; c.fillRect(X + 3, Y + 2, 42, 28);
        c.fillStyle = '#8a5a2c'; c.fillRect(X + 3, Y + 30, 42, 12);
        c.fillStyle = '#5e3c1c'; c.fillRect(X + 3, Y + 2, 42, 3); c.fillRect(X + 3, Y + 27, 42, 3); c.fillRect(X + 3, Y + 2, 3, 40); c.fillRect(X + 42, Y + 2, 3, 40);
        c.fillStyle = '#c99256'; for (let i = 0; i < 3; i++) c.fillRect(X + 9 + i * 12, Y + 7, 6, 18);
        c.fillStyle = '#5e3c1c'; c.fillRect(X + 3, Y + 35, 42, 2);
      } else if (ch === 'T') {
        c.fillStyle = 'rgba(255,51,85,0.08)'; c.fillRect(X, Y, TILE, TILE);
      }
    }
  }

  // ---------- update ----------
  function update(dt) {
    const r = R; r.t += dt; r.banner -= dt; r.blind = Math.max(0, r.blind - dt); r.decoy = Math.max(0, (r.decoy || 0) - dt); r.blindTrips = r.decoy > 0 ? 1 : 0;
    r.shake *= Math.pow(0.02, dt); r.redFlash = Math.max(0, r.redFlash - dt * 2);
    const h = r.hero;
    for (const p of r.parts) { p.life -= dt; p.x += p.vx * dt * 48; p.y += p.vy * dt * 48; p.vy += 6 * dt; }
    r.parts = r.parts.filter(p => p.life > 0);
    r.bubbles.forEach(b => b.t += dt); r.bubbles = r.bubbles.filter(b => b.t < b.ttl);
    h.blink -= dt; if (h.blink < -0.12) h.blink = 2 + Math.random() * 3;
    if (h.exprT > 0) { h.exprT -= dt; if (h.exprT <= 0) h.expr = 'normal'; }
    for (const ro of r.rotors) { ro.a += ro.w * dt * (r.blind > 0 ? 0.5 : 1); ro.ends = [0, Math.PI].map(off => { const a = ro.a + off, dx = Math.cos(a), dy = Math.sin(a); let L = 0.5; while (L < 3.2) { const nx = ro.x + dx * (L + 0.1), ny = ro.y + dy * (L + 0.1); const c = r.g[Math.floor(ny)] && r.g[Math.floor(ny)][Math.floor(nx)]; if (!c || c === '#' || c === 'B' || c === 'Z') break; L += 0.1; } return { x: ro.x + dx * L, y: ro.y + dy * L }; }); }
    for (const d of r.drones) updateDrone(d, dt);
    if (r.state === 'win') { r.winT += dt; h.z = Math.max(0, h.z); camera(dt); if (r.winT > 1.0 && onDone) { const f = onDone; onDone = null; f(); } return; }
    if (h.caught > 0) { h.caught -= dt; if (h.caught <= 0) respawn(); camera(dt); followRolf(dt); return; }
    h.inv = Math.max(0, h.inv - dt);
    // movement with acceleration
    let ax = (keys.Rt ? 1 : 0) - (keys.L ? 1 : 0), ay = (keys.Dn ? 1 : 0) - (keys.U ? 1 : 0);
    const m = Math.hypot(ax, ay); if (m) { ax /= m; ay /= m; }
    const SPD = 5.2, k = Math.min(1, dt * (m ? 16 : 12));
    h.vx += (ax * SPD - h.vx) * k; h.vy += (ay * SPD - h.vy) * k;
    if (ax) h.face = ax > 0 ? 1 : -1;
    let nx = h.x + h.vx * dt;
    if (hits(nx, h.y)) { const cy = Math.floor(h.y) + 0.5; if (Math.abs(h.vx) > 1 && !hits(nx, cy)) h.y += Math.max(-dt * 4, Math.min(dt * 4, cy - h.y)); h.vx = 0; } else h.x = nx;
    let ny = h.y + h.vy * dt;
    if (hits(h.x, ny)) { const cx = Math.floor(h.x) + 0.5; if (Math.abs(h.vy) > 1 && !hits(cx, ny)) h.x += Math.max(-dt * 4, Math.min(dt * 4, cx - h.x)); h.vy = 0; } else h.y = ny;
    const sp = Math.hypot(h.vx, h.vy); h.run = sp > 0.6 ? h.run + dt * sp * 2.4 : 0;
    if (sp > 0.6) { r.moved += sp * dt; if (h.z === 0) { h.step -= dt; if (h.step <= 0) { h.step = 0.27; hooks.sfx.step && hooks.sfx.step(); if (Math.random() < 0.5) R.parts.push({ x: h.x * TILE, y: h.y * TILE + 14, vx: -h.vx * 0.15, vy: -0.4, life: 0.35, max: 0.35, col: 'rgba(200,210,255,.5)', s: 5 }); } } }
    if (r.tut && r.moved > 2.5 && r.t > 5) r.tut = Math.max(0, r.tut - dt * 2);
    // jump
    if (jumpEdge && h.z === 0) { h.vz = 6.6; h.sq = -0.25; hooks.sfx.jump && hooks.sfx.jump(); }
    jumpEdge = false;
    if (h.z > 0 || h.vz > 0) { h.vz -= 24 * dt; h.z += h.vz * dt; if (h.z <= 0) { h.z = 0; h.vz = 0; h.sq = 0.3; hooks.sfx.land && hooks.sfx.land(); burst(h.x * TILE, h.y * TILE + 14, 'rgba(200,210,255,.6)', 6, 1.5, 0.2); } }
    h.sq += (0 - h.sq) * Math.min(1, dt * 10);
    // pickups
    for (const c of r.coins) if (!c.got && Math.hypot(c.x - h.x, c.y - h.y) < 0.6) {
      c.got = true; burst(c.x * TILE, c.y * TILE, c.gem ? '#5cc8ff' : '#ffd23f', c.gem ? 28 : 14, c.gem ? 4 : 3);
      if (c.gem) { hooks.onGem && hooks.onGem(); setExpr('happy', 1.2); say(h, rnd(HERO_LINES.gem), 1.6, '#5cc8ff'); }
      else { hooks.onCoin && hooks.onCoin(); if (Math.random() < 0.35) { setExpr('happy', 0.8); say(h, rnd(HERO_LINES.coin), 1.2, '#ffd23f'); } }
    }
    for (const c of r.cps) if (!c.on && Math.hypot(c.x - h.x, c.y - h.y) < 0.7) { r.cps.forEach(q => q.on = false); c.on = true; h.cp = { x: c.x, y: c.y }; hooks.sfx.checkpoint && hooks.sfx.checkpoint(); burst(c.x * TILE, c.y * TILE, '#7dff6b', 20, 3); say(h, rnd(HERO_LINES.cp), 1.5, '#7dff6b'); }
    // door
    if (Math.hypot(r.door.x - h.x, r.door.y - h.y) < 0.85) {
      r.state = 'win'; setExpr('happy', 3); say(h, rnd(HERO_LINES.door), 1.6, '#ffd23f'); say(r.rolf, '*purrs*', 1.4);
      hooks.sfx.checkpoint && hooks.sfx.checkpoint(); hooks.sfx.whoosh && hooks.sfx.whoosh();
      for (let i = 0; i < 3; i++) burst(r.door.x * TILE, r.door.y * TILE, ['#ffd23f', '#2ef2d0', '#ff4fd8'][i], 26, 5);
      h.vx = h.vy = 0; return;
    }
    // hazards
    if (h.inv <= 0) {
      for (const t of r.trips) if (tripOn(t) && h.z < 0.35) {
        const inX = h.x + 0.22 > t.tx && h.x - 0.22 < t.tx + 1, inY = h.y + 0.22 > t.ty && h.y - 0.22 < t.ty + 1;
        const onBeam = t.vert ? Math.abs(h.x - (t.tx + 0.5)) < 0.3 && inY : Math.abs(h.y - (t.ty + 0.5)) < 0.3 && inX;
        if (onBeam) return caught(null, 'TRIPWIRE! (Jump with SPACE)');
      }
      if (!(r.decoy > 0)) for (const ro of r.rotors) for (const e of ro.ends) if (segDist(h.x, h.y, ro.x, ro.y, e.x, e.y) < 0.3) return caught(null, 'ZAPPED by a spinning laser!');
      if (r.blind <= 0) for (const d of r.drones) {
        const dx = h.x - d.x, dy = h.y - d.y, dist = Math.hypot(dx, dy);
        if (dist < 0.55 || (dist < 3.2 && Math.abs(angDiff(Math.atan2(dy, dx), d.ang)) < 0.52 && los(d.x, d.y, h.x, h.y))) return caught(d, 'A Peeper drone saw you!');
      }
    }
    // NPCs and rivals
    for (const n of r.npcs) if (Math.hypot(n.x - h.x, n.y - h.y) < 2.2 && r.t - n.said > 4) { n.said = r.t; say(n, rnd(SNORE_LINES), 2.6, '#cfd8ee'); }
    if (r.mr) mrUpdate(dt);
    r.nextChat -= dt; if (r.nextChat <= 0) { r.nextChat = 8 + Math.random() * 6; say(r.rolf, rnd(ROLF_LINES), 1.8); if (Math.random() < 0.5) hooks.sfx.meow && hooks.sfx.meow(); }
    for (const d of r.drones) { d.chat -= dt; if (d.chat <= 0) { d.chat = 7 + Math.random() * 8; if (Math.hypot(d.x - h.x, d.y - h.y) < 6) say(d, rnd(DRONE_IDLE), 1.6, '#bfe8ff'); } }
    followRolf(dt); camera(dt);
  }
  function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1; let t = ((px - ax) * vx + (py - ay) * vy) / L; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - ax - vx * t, py - ay - vy * t); }
  function setExpr(e, t) { R.hero.expr = e; R.hero.exprT = t; }
  function updateDrone(d, dt) {
    d.prop += dt * 30; d.alert = Math.max(0, d.alert - dt);
    const spd = 1.5 + R.heat * 0.9;
    if (R.decoy > 0 && R.dcy) { const t = Math.atan2(R.dcy.y - d.y, R.dcy.x - d.x); d.ang += angDiff(t, d.ang) * Math.min(1, dt * 6); return; } // PQ decoy: stare at the beacon
    if (d.pause > 0) { d.pause -= dt; const target = Math.atan2(d.dy, d.dx); d.ang += angDiff(target, d.ang) * Math.min(1, dt * 5); return; }
    if (R.state !== 'play' || R.hero.caught > 0) return;
    const nx = d.x + d.dx * spd * dt, ny = d.y + d.dy * spd * dt;
    const fx = nx + d.dx * 0.45, fy = ny + d.dy * 0.45;
    if (solidAt(fx, fy) || R.g[Math.floor(fy)][Math.floor(fx)] === 'T') { d.dx = -d.dx; d.dy = -d.dy; d.pause = 0.7; return; }
    d.x = nx; d.y = ny; d.ang += angDiff(Math.atan2(d.dy, d.dx), d.ang) * Math.min(1, dt * 8);
  }
  function caught(d, why) {
    const r = R, h = r.hero; r.spots++; h.caught = 1.0; h.expr = 'surprised'; h.exprT = 1.4; h.vx = h.vy = 0;
    r.shake = 14; r.redFlash = 1; hooks.sfx.spotted && hooks.sfx.spotted();
    if (d) { d.alert = 1.2; say(d, rnd(DRONE_LINES), 1.8, '#ff8aa0'); } else say(h, rnd(HERO_LINES.caught), 1.6, '#ff8aa0');
    r.why = why; r.whyT = 1.8;
    say(r.rolf, 'MRAOW?!', 1.2, '#ffd23f');
    burst(h.x * TILE, h.y * TILE - 20, '#ff3355', 18, 3);
    hooks.onSpotted && hooks.onSpotted(why);
  }
  function respawn() {
    const r = R, h = r.hero; h.x = h.cp.x; h.y = h.cp.y; h.z = 0; h.vz = 0; h.inv = 1.4; h.expr = 'normal';
    r.rolf.x = h.x - 0.7; r.rolf.y = h.y + 0.3; r.trail = [];
    burst(h.x * TILE, h.y * TILE, '#2ef2d0', 18, 2.5); hooks.sfx.poof && hooks.sfx.poof();
    if (r.spots === 3) { r.blind = 7; say(r.rolf, 'MEOW! I\'ll distract them! GO!', 2.6, '#ffd23f'); hooks.sfx.meow && hooks.sfx.meow(); }
  }
  function mrUpdate(dt) {
    const m = R.mr, h = R.hero; m.t += dt;
    if (m.state === 'wait') { if (m.t > 0.5) { say(m, R.o.mrLine || 'You will NEVER reach that vault.', 3, '#ffb3f0'); m.state = 'talk'; } }
    else if (m.state === 'talk') { if (Math.hypot(m.x - h.x, m.y - h.y) < 2.6 || m.t > 7) { say(m, rnd(['Eep! Too fast!', 'Fine, FINE. Catch you at the vault!', 'Rolf, stop looking at me like that.']), 1.4, '#ffb3f0'); m.state = 'leave'; m.t = 0; } }
    else if (m.state === 'leave') { if (m.t > 1.1) { burst(m.x * TILE, m.y * TILE - 20, '#b18cff', 30, 4); hooks.sfx.poof && hooks.sfx.poof(); R.bubbles = R.bubbles.filter(b => b.ent !== m); R.mr = null; } }
  }
  function followRolf(dt) {
    const r = R, h = r.hero, c = r.rolf; c.t += dt;
    const lastP = r.trail[r.trail.length - 1];
    if (!lastP || Math.hypot(lastP.x - h.x, lastP.y - h.y) > 0.12) r.trail.push({ x: h.x, y: h.y });
    if (r.trail.length > 60) r.trail.shift();
    const tgt = r.trail.length > 9 ? r.trail[r.trail.length - 9] : null;
    if (tgt && Math.hypot(tgt.x - c.x, tgt.y - c.y) > 0.05) { const dx = tgt.x - c.x, dy = tgt.y - c.y, d = Math.hypot(dx, dy), s = Math.min(d, dt * 7); c.x += dx / d * s; c.y += dy / d * s; c.moving = s > dt * 0.6; if (Math.abs(dx) > 0.02) c.face = dx > 0 ? 1 : -1; }
    else c.moving = false;
  }
  function camera(dt) {
    const r = R, h = r.hero, viewW = W / zoom, mapW = r.w * TILE;
    let tx = h.x * TILE - viewW / 2 + h.vx * 14; tx = Math.max(0, Math.min(mapW - viewW, tx)); if (mapW <= viewW) tx = 0;
    r.cam.x += (tx - r.cam.x) * Math.min(1, dt * 6);
  }

  // ---------- drawing ----------
  function px(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
  function drawHero(c, h) {
    const fx = h.x * TILE, fy = h.y * TILE + 16, lift = h.z * 30;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(fx, fy, 14 - h.z * 4, 5 - h.z, 0, 0, 7); c.fill();
    if (h.inv > 0 && Math.floor(h.inv * 12) % 2 === 0) return;
    c.save(); c.translate(fx, fy - lift); c.scale(h.face * (1 + h.sq * 0.5), 1 - h.sq * 0.5);
    const runA = Math.sin(h.run * 3.2), moving = h.run > 0, bob = moving ? Math.abs(runA) * 2 : Math.sin(R.t * 2.5) * 1;
    const air = h.z > 0.05;
    // legs + white sneakers
    const l1 = air ? -3 : moving ? runA * 4 : 0, l2 = air ? -5 : moving ? -runA * 4 : 0;
    px(c, -8, -14 + Math.min(0, l1), 7, 12 - Math.abs(l1) * 0.3, '#2c3a6b'); px(c, 1, -14 + Math.min(0, l2), 7, 12 - Math.abs(l2) * 0.3, '#24305a');
    px(c, -9 + (moving ? runA * 2 : 0), -3 + Math.min(0, l1), 9, 4, '#f4f6ff'); px(c, 0 - (moving ? runA * 2 : 0), -3 + Math.min(0, l2), 9, 4, '#dfe3f5');
    c.translate(0, -bob);
    // hoodie body
    px(c, -12, -32, 24, 19, '#1fc8b0'); px(c, 4, -32, 8, 19, '#18a592'); px(c, -12, -15, 24, 3, '#138878');
    px(c, -1, -30, 2, 14, '#0e6f62'); px(c, -7, -21, 12, 5, '#18a592');
    // arms swing (back arm darker)
    const arm = air ? -8 : moving ? runA * 5 : 0;
    px(c, -16, -30 - Math.max(0, arm), 5, 14, '#18a592'); px(c, -16, -17 - Math.max(0, arm), 5, 4, '#c98f62');
    px(c, 11, -30 - Math.max(0, -arm), 5, 14, '#1fc8b0'); px(c, 11, -17 - Math.max(0, -arm), 5, 4, '#d9a070');
    // head (blocky)
    px(c, -13, -56, 26, 24, '#d9a070'); px(c, 7, -56, 6, 24, '#c98f62');
    px(c, -14, -60, 28, 8, '#3a2516'); px(c, -14, -54, 5, 10, '#3a2516'); px(c, 6, -54, 4, 3, '#3a2516');
    // goggles on forehead (heist gear)
    px(c, -14, -53, 28, 3, '#2a2a3a'); px(c, -2, -55, 7, 6, '#ffd23f'); px(c, 7, -55, 6, 6, '#ffd23f'); px(c, 0, -54, 3, 2, '#fff7c2'); px(c, 8, -54, 2, 2, '#fff7c2');
    // face
    const e = h.expr, blink = h.blink < 0;
    if (e === 'surprised') { px(c, -2, -46, 5, 7, '#fff'); px(c, 7, -46, 5, 7, '#fff'); px(c, 0, -44, 3, 3, '#111'); px(c, 9, -44, 3, 3, '#111'); px(c, 3, -37, 5, 5, '#5a1f1f'); }
    else if (e === 'happy') { px(c, -2, -44, 5, 2, '#111'); px(c, -3, -43, 2, 2, '#111'); px(c, 2, -43, 2, 2, '#111'); px(c, 7, -44, 5, 2, '#111'); px(c, 6, -43, 2, 2, '#111'); px(c, 11, -43, 2, 2, '#111'); px(c, 1, -38, 10, 3, '#5a1f1f'); px(c, 2, -36, 8, 2, '#ff8a8a'); }
    else {
      if (blink) { px(c, -1, -43, 4, 1, '#111'); px(c, 8, -43, 4, 1, '#111'); }
      else { px(c, -1, -45, 4, 5, '#111'); px(c, 8, -45, 4, 5, '#111'); px(c, 0, -45, 2, 2, '#fff'); px(c, 9, -45, 2, 2, '#fff'); }
      if (moving) { px(c, -2, -48, 6, 2, '#3a2516'); px(c, 7, -48, 6, 2, '#3a2516'); }
      px(c, 2, -37, 7, 2, '#7a2f2f'); px(c, 8, -38, 2, 2, '#7a2f2f');
    }
    px(c, -10, -40, 3, 2, 'rgba(255,120,120,.35)');
    c.restore();
  }
  function drawRolf(c, k) {
    const fx = k.x * TILE, fy = k.y * TILE + 14;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(fx, fy, 11, 4, 0, 0, 7); c.fill();
    c.save(); c.translate(fx, fy); c.scale(k.face, 1);
    const step = k.moving ? Math.sin(k.t * 18) * 2 : 0, wag = Math.sin(k.t * (k.moving ? 9 : 3)) * 4;
    if (k.moving) { px(c, -10, -7 + step, 4, 7, '#0e0e14'); px(c, 5, -7 - step, 4, 7, '#0e0e14'); px(c, -11, -17, 22, 11, '#1a1a24'); px(c, -11, -17, 22, 3, '#2a2a38'); }
    else { px(c, -9, -16, 16, 16, '#1a1a24'); px(c, -9, -16, 16, 3, '#2a2a38'); px(c, -6, -3, 4, 3, '#0e0e14'); px(c, 2, -3, 4, 3, '#0e0e14'); }
    // tail
    c.fillStyle = '#1a1a24'; c.save(); c.translate(-11, -12); c.rotate(-0.9 + wag * 0.06); c.fillRect(-2, -14, 4, 15); c.restore();
    // head + ears + yellow eyes
    const hy = k.moving ? -24 : -28;
    px(c, 4, hy, 13, 11, '#1f1f2b'); px(c, 4, hy - 4, 4, 4, '#1f1f2b'); px(c, 13, hy - 4, 4, 4, '#1f1f2b'); px(c, 5, hy - 3, 2, 2, '#ff9ac4'); px(c, 14, hy - 3, 2, 2, '#ff9ac4');
    const bl = Math.sin(k.t * 0.9) > 0.97;
    px(c, 7, hy + 3, 3, bl ? 1 : 3, '#ffd23f'); px(c, 12, hy + 3, 3, bl ? 1 : 3, '#ffd23f'); px(c, 10, hy + 7, 2, 1, '#ff9ac4');
    c.restore();
  }
  function drawDrone(c, d) {
    const fx = d.x * TILE, fy = d.y * TILE, hov = 26 + Math.sin(R.t * 4 + d.prop * 0.01) * 3;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(fx, fy + 12, 12, 4, 0, 0, 7); c.fill();
    const y = fy - hov + 12;
    const pw = Math.abs(Math.cos(d.prop)) * 18 + 4; px(c, fx - pw, y - 20, pw * 2, 3, 'rgba(220,230,255,.8)'); px(c, fx - 1, y - 18, 2, 5, '#8b93b5');
    px(c, fx - 14, y - 14, 28, 22, '#c7cfe0'); px(c, fx - 14, y + 4, 28, 4, '#8b93b5'); px(c, fx + 8, y - 14, 6, 22, '#a7b0c8');
    const alert = d.alert > 0 && R.blind <= 0;
    px(c, fx - 9, y - 10, 18, 14, '#fff');
    const lx = Math.cos(d.ang) * 4, ly = Math.sin(d.ang) * 3;
    px(c, fx - 4 + lx, y - 6 + ly, 8, 7, R.blind > 0 ? '#8b93b5' : alert ? '#ff3355' : '#2a6cff'); px(c, fx - 2 + lx, y - 4 + ly, 3, 3, '#05060f');
    if (R.blind > 0) { c.fillStyle = '#ffd23f'; c.font = `900 18px ${FONT}`; c.textAlign = 'center'; c.fillText('?', fx, y - 26); }
    px(c, fx - 16, y - 4, 3, 6, Math.sin(R.t * 8) > 0 ? '#ff3355' : '#5a1020'); px(c, fx + 13, y - 4, 3, 6, Math.sin(R.t * 8) > 0 ? '#5a1020' : '#ff3355');
    if (alert) { c.fillStyle = '#ff3355'; c.font = `900 30px ${FONT}`; c.textAlign = 'center'; c.fillText('!', fx, y - 26); }
  }
  function drawDecoy(c, p) {
    const x = p.x * TILE, y = p.y * TILE, pu = 0.5 + 0.5 * Math.sin(R.t * 8);
    const g = c.createRadialGradient(x, y - 6, 2, x, y - 6, 46); g.addColorStop(0, 'rgba(93,224,255,.75)'); g.addColorStop(1, 'rgba(93,224,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y - 6, 46 + pu * 6, 0, 7); c.fill();
    c.fillStyle = '#5de0ff'; c.beginPath(); c.ellipse(x, y - 8, 12, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#e8fbff'; c.beginPath(); c.ellipse(x, y - 12, 6, 5, 0, 0, 7); c.fill();
  }
  function drawCone(c, d) {
    if (R.blind > 0) return;
    const x = d.x * TILE, y = d.y * TILE, Rr = 3.2 * TILE, alert = d.alert > 0;
    const g = c.createRadialGradient(x, y, 4, x, y, Rr); g.addColorStop(0, alert ? 'rgba(255,51,85,.55)' : 'rgba(255,230,120,.42)'); g.addColorStop(1, 'rgba(255,230,120,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(x, y);
    const N = 14; for (let i = 0; i <= N; i++) { const a = d.ang - 0.52 + 1.04 * i / N; let L = 0.2; const dx = Math.cos(a), dy = Math.sin(a); while (L < 3.2) { const cc = R.g[Math.floor(d.y + dy * L)] && R.g[Math.floor(d.y + dy * L)][Math.floor(d.x + dx * L)]; if (!cc || cc === '#' || cc === 'B' || cc === 'Z') break; L += 0.15; } c.lineTo(x + dx * L * TILE, y + dy * L * TILE); }
    c.closePath(); c.fill();
  }
  function drawSnore(c, n) {
    const fx = n.x * TILE, fy = n.y * TILE + 18;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(fx, fy - 2, 20, 6, 0, 0, 7); c.fill();
    const br = Math.sin(R.t * 1.6) * 1.5;
    px(c, -17 + fx, fy - 30, 34, 28, '#8a93b8'); px(c, fx + 9, fy - 30, 8, 28, '#6d7698'); px(c, fx - 12, fy - 22, 24, 10, '#5a6285'); px(c, fx - 9, fy - 20, 4, 4, '#7dff6b'); px(c, fx - 3, fy - 20, 4, 4, '#ffd23f'); px(c, fx + 3, fy - 20, 4, 4, '#ff3355');
    px(c, fx - 13, fy - 50 + br, 26, 20, '#a7b0d0'); px(c, fx + 7, fy - 50 + br, 6, 20, '#8a93b8');
    px(c, fx - 8, fy - 41 + br, 7, 2, '#20243a'); px(c, fx + 2, fy - 41 + br, 7, 2, '#20243a'); px(c, fx - 3, fy - 35 + br, 6, 2, '#20243a');
    px(c, fx - 1, fy - 58 + br, 2, 8, '#6d7698'); px(c, fx - 3, fy - 61 + br, 6, 4, Math.sin(R.t * 3) > 0 ? '#ff3355' : '#7a1a2a');
    // donut on his belly
    c.fillStyle = '#ff9ac4'; c.beginPath(); c.arc(fx + 14, fy - 6, 6, 0, 7); c.fill(); c.fillStyle = '#5a6285'; c.beginPath(); c.arc(fx + 14, fy - 6, 2, 0, 7); c.fill();
    c.fillStyle = 'rgba(200,220,255,.85)'; c.textAlign = 'center';
    for (let i = 0; i < 3; i++) { const p = (R.t * 0.5 + i / 3) % 1; c.globalAlpha = 1 - p; c.font = `900 ${12 + p * 12}px ${FONT}`; c.fillText('z', fx + 12 + p * 18, fy - 56 - p * 34); }
    c.globalAlpha = 1;
  }
  function drawMr(c, m) {
    const fx = m.x * TILE, fy = m.y * TILE + 16, b = Math.sin(R.t * 3) * 1.2, shake = m.state === 'leave' ? Math.sin(R.t * 50) * 2 : 0;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(fx, fy, 14, 5, 0, 0, 7); c.fill();
    c.save(); c.translate(fx + shake, fy);
    px(c, -9, -16, 8, 16, '#23232f'); px(c, 1, -16, 8, 16, '#1b1b26'); px(c, -10, -2, 9, 3, '#0b0b10'); px(c, 1, -2, 9, 3, '#0b0b10');
    c.translate(0, -b);
    px(c, -14, -42, 28, 27, '#6a3fb8'); px(c, 7, -42, 7, 27, '#55309a'); px(c, -4, -42, 8, 12, '#f0f0f6'); px(c, -2, -40, 4, 14, '#e0263f');
    px(c, -18, -40, 5, 18, '#55309a'); px(c, 13, -46, 5, 12, '#6a3fb8'); px(c, 13, -50, 5, 5, '#b07a52'); // waving arm
    px(c, -12, -68, 24, 26, '#b07a52'); px(c, 6, -68, 6, 26, '#9a6844'); px(c, -13, -72, 26, 8, '#141414'); px(c, -13, -66, 4, 8, '#141414');
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(-9, -60, 8, 7); c.strokeRect(2, -60, 8, 7); px(c, -1, -58, 3, 2, '#fff');
    px(c, -6, -58, 3, 3, '#111'); px(c, 5, -58, 3, 3, '#111');
    px(c, -7, -50, 14, 3, '#141414'); px(c, -3, -46, 7, 2, '#6a2a2a');
    c.restore();
    c.fillStyle = '#ffb3f0'; c.font = `900 14px ${FONT}`; c.textAlign = 'center'; c.fillText('MR. M', fx, fy - 82 - b);
  }
  function drawDoor(c, d) {
    const x = d.x * TILE, y = d.y * TILE, p = 0.5 + 0.5 * Math.sin(R.t * 4);
    const g = c.createRadialGradient(x, y, 6, x, y, 90); g.addColorStop(0, `rgba(255,210,63,${0.35 + p * 0.25})`); g.addColorStop(1, 'rgba(255,210,63,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, 90, 0, 7); c.fill();
    const bg = c.createLinearGradient(0, y - 120, 0, y); bg.addColorStop(0, 'rgba(255,210,63,0)'); bg.addColorStop(1, `rgba(255,210,63,${0.25 + p * 0.2})`);
    c.fillStyle = bg; c.fillRect(x - 14, y - 120, 28, 120);
    c.fillStyle = '#3c4470'; c.beginPath(); c.arc(x, y - 4, 24, 0, 7); c.fill();
    c.lineWidth = 4; c.strokeStyle = R.color; c.beginPath(); c.arc(x, y - 4, 24, 0, 7); c.stroke();
    c.strokeStyle = '#ffd23f'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { const a = R.t * 0.8 + i * Math.PI / 2; c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x + Math.cos(a) * 16, y - 4 + Math.sin(a) * 16); c.stroke(); }
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x, y - 4, 5, 0, 7); c.fill();
    c.font = `900 15px ${FONT}`; c.textAlign = 'center'; c.fillStyle = '#ffd23f'; c.fillText('VAULT', x, y - 36 - p * 4);
  }
  function drawTrip(c, t) {
    const on = tripOn(t), X = t.tx * TILE, Y = t.ty * TILE;
    const [x1, y1, x2, y2] = t.vert ? [X + 24, Y, X + 24, Y + TILE] : [X, Y + 30, X + TILE, Y + 30];
    if (on) { c.strokeStyle = 'rgba(255,51,85,.35)'; c.lineWidth = 10; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.strokeStyle = '#ff5a75'; c.lineWidth = 3; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
    else { c.strokeStyle = 'rgba(255,90,117,.3)'; c.lineWidth = 2; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.setLineDash([]); }
    if (t.vert) { px(c, X + 19, Y + 2, 10, 5, '#5a6285'); px(c, X + 21, Y + 3, 6, 3, on ? '#ff3355' : '#3a1a24'); }
  }
  function drawRotor(c, ro) {
    const x = ro.x * TILE, y = ro.y * TILE;
    for (const e of ro.ends) { c.strokeStyle = 'rgba(255,51,85,.3)'; c.lineWidth = 12; c.beginPath(); c.moveTo(x, y - 18); c.lineTo(e.x * TILE, e.y * TILE - 18); c.stroke(); c.strokeStyle = '#ff6a85'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y - 18); c.lineTo(e.x * TILE, e.y * TILE - 18); c.stroke(); c.fillStyle = '#ffd0d8'; c.beginPath(); c.arc(e.x * TILE, e.y * TILE - 18, 4, 0, 7); c.fill(); }
    px(c, x - 12, y - 30, 24, 14, '#5a6285'); px(c, x - 8, y - 26, 16, 8, Math.sin(R.t * 10) > 0 ? '#ff3355' : '#ff8aa0');
  }
  function drawCoin(c, k) {
    if (k.got) return;
    const x = k.x * TILE, y = k.y * TILE - 6 + Math.sin(R.t * 3 + k.ph) * 4;
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(k.x * TILE, k.y * TILE + 12, 9, 3, 0, 0, 7); c.fill();
    if (k.gem) {
      const s = 1 + Math.sin(R.t * 5 + k.ph) * 0.08; c.save(); c.translate(x, y); c.scale(s, s);
      c.fillStyle = '#5cc8ff'; c.beginPath(); c.moveTo(0, -14); c.lineTo(12, -3); c.lineTo(0, 14); c.lineTo(-12, -3); c.closePath(); c.fill();
      c.fillStyle = '#b8ecff'; c.beginPath(); c.moveTo(0, -14); c.lineTo(5, -3); c.lineTo(0, 6); c.lineTo(-5, -3); c.closePath(); c.fill(); c.restore();
      if (Math.sin(R.t * 6 + k.ph) > 0.8) { c.fillStyle = '#fff'; c.fillRect(x + 8, y - 14, 3, 9); c.fillRect(x + 5, y - 11, 9, 3); }
    } else {
      const w = Math.max(2, Math.abs(Math.cos(R.t * 4 + k.ph)) * 10);
      c.fillStyle = '#b8860b'; c.fillRect(x - w, y - 10, w * 2, 20); c.fillStyle = '#ffd23f'; c.fillRect(x - w + 2, y - 8, Math.max(1, w * 2 - 4), 16);
      if (w > 6) { c.fillStyle = '#fff3b0'; c.fillRect(x - 2, y - 6, 3, 10); }
    }
  }
  function drawCP(c, k) {
    const x = k.x * TILE, y = k.y * TILE, p = 0.5 + 0.5 * Math.sin(R.t * 3);
    c.fillStyle = k.on ? `rgba(125,255,107,${0.25 + p * 0.2})` : 'rgba(46,242,208,.12)'; c.beginPath(); c.ellipse(x, y + 6, 20, 10, 0, 0, 7); c.fill();
    c.strokeStyle = k.on ? '#7dff6b' : 'rgba(46,242,208,.6)'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y + 6, 18, 9, 0, 0, 7); c.stroke();
    px(c, x - 2, y - 26, 3, 30, '#cfd8ee'); c.fillStyle = k.on ? '#7dff6b' : '#5a6285'; c.beginPath(); c.moveTo(x + 1, y - 26); c.lineTo(x + 18, y - 20); c.lineTo(x + 1, y - 14); c.fill();
  }
  function bubble(c, b) {
    const e = b.ent; if (!e) return;
    const head = e === R.hero ? 72 + R.hero.z * 30 : e === R.rolf ? 40 : e === R.mr || e.kind === 'mr' ? 100 : e.kind === 'snore' ? 76 : 60;
    const sx = ox + (e.x * TILE - R.cam.x) * zoom, sy = Math.max(132, oy + (e.y * TILE - head) * zoom);
    const a = Math.min(1, b.t * 8, (b.ttl - b.t) * 4), pop = 1 + Math.max(0, 0.15 - b.t) * 1.5;
    c.save(); c.globalAlpha = a; c.translate(sx, sy); c.scale(pop, pop);
    c.font = `800 18px ${FONT}`; const tw = Math.min(360, c.measureText(b.text).width), w = tw + 24, hh = 34;
    let bx = -w / 2; if (sx + bx < 8) bx = 8 - sx; if (sx + bx + w > W - 8) bx = W - 8 - w - sx;
    c.fillStyle = 'rgba(8,10,26,.92)'; c.strokeStyle = b.col; c.lineWidth = 2;
    c.beginPath(); c.roundRect(bx, -hh - 10, w, hh, 10); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-6, -11); c.lineTo(0, -1); c.lineTo(6, -11); c.closePath(); c.fill();
    c.fillStyle = b.col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.text, bx + w / 2, -hh / 2 - 10, 360);
    c.restore();
  }
  function pill(c, x, y, text, col, size = 20, bg = 'rgba(6,8,22,.86)') {
    c.font = `800 ${size}px ${FONT}`; const w = c.measureText(text).width + 32, h = size + 18;
    c.fillStyle = bg; c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, h / 2); c.fill(); c.stroke();
    c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 1);
  }
  function draw() {
    const r = R, c = ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#070915'; c.fillRect(0, 0, W, H);
    const sh = r.shake > 0.3 ? [(Math.random() - 0.5) * r.shake, (Math.random() - 0.5) * r.shake] : [0, 0];
    const S = zoom * dpr, sx = Math.max(0, Math.round(r.cam.x * S)), sw = Math.min(stat.width - sx, Math.ceil(W * dpr));
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false;
    c.drawImage(stat, sx, 0, sw, stat.height, Math.round((ox + sh[0]) * dpr), Math.round((oy + sh[1]) * dpr), sw, stat.height);
    c.setTransform(S, 0, 0, S, (ox + sh[0]) * dpr - r.cam.x * S, (oy + sh[1]) * dpr);
    for (const cp of r.cps) drawCP(c, cp);
    for (const t of r.trips) drawTrip(c, t);
    drawDoor(c, r.door);
    for (const d of r.drones) drawCone(c, d);
    for (const k of r.coins) drawCoin(c, k);
    const ents = [{ y: r.hero.y + 0.01, f: () => drawHero(c, r.hero) }, { y: r.rolf.y, f: () => drawRolf(c, r.rolf) }];
    for (const d of r.drones) ents.push({ y: d.y + 0.4, f: () => drawDrone(c, d) });
    for (const n of r.npcs) ents.push({ y: n.y, f: () => drawSnore(c, n) });
    for (const ro of r.rotors) ents.push({ y: ro.y, f: () => drawRotor(c, ro) });
    if (r.mr) ents.push({ y: r.mr.y, f: () => drawMr(c, r.mr) });
    if (r.decoy > 0 && r.dcy) ents.push({ y: r.dcy.y, f: () => drawDecoy(c, r.dcy) });
    ents.sort((a, b) => a.y - b.y).forEach(e => e.f());
    for (const p of r.parts) { c.globalAlpha = Math.max(0, p.life / p.max); c.fillStyle = p.col; c.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
    c.globalAlpha = 1;
    // screen space overlays
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (r.redFlash > 0) { c.fillStyle = `rgba(255,30,60,${r.redFlash * 0.35})`; c.fillRect(0, 0, W, H); }
    if (r.state === 'win') { c.fillStyle = `rgba(255,230,140,${Math.min(0.5, r.winT * 0.6)})`; c.fillRect(0, 0, W, H); }
    for (const b of r.bubbles) bubble(c, b);
    // off-screen arrow to the vault
    const dsx = ox + (r.door.x * TILE - r.cam.x) * zoom, dsy = oy + r.door.y * TILE * zoom;
    if (dsx > W - 30) { const bob = Math.sin(r.t * 6) * 6; c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(W - 14 + bob, dsy); c.lineTo(W - 44 + bob, dsy - 20); c.lineTo(W - 44 + bob, dsy + 20); c.closePath(); c.fill(); c.font = `900 16px ${FONT}`; c.textAlign = 'right'; c.fillText('VAULT', W - 50 + bob, dsy + 6); }
    if (r.banner > 0) { c.globalAlpha = Math.min(1, r.banner); pill(c, W / 2, oy + 34, r.o.label || 'SNEAK TO THE VAULT', r.color, 26); c.globalAlpha = 1; }
    if (r.whyT > 0) { r.whyT -= 1 / 60; pill(c, W / 2, H * 0.42, r.why, '#ff8aa0', 26); }
    if (r.decoy > 0) pill(c, W / 2, oy + 80, `🛸 Decoy beacon: drones and lasers are distracted ${Math.ceil(r.decoy)}s`, '#5de0ff', 20);
    else if (r.blind > 0) pill(c, W / 2, oy + 80, `🐈‍⬛ Rolf is distracting the drones: ${Math.ceil(r.blind)}s`, '#ffd23f', 20);
    pill(c, W / 2, H - 30, 'WASD / ARROWS: sneak   ·   SPACE: jump tripwires   ·   reach the glowing VAULT', 'rgba(220,230,255,.9)', 17);
    if (r.tut > 0) {
      c.globalAlpha = r.tut; const w = Math.min(760, W - 40), x = W / 2 - w / 2, y = H - 252;
      c.fillStyle = 'rgba(6,8,22,.93)'; c.strokeStyle = r.color; c.lineWidth = 3; c.beginPath(); c.roundRect(x, y, w, 176, 18); c.fill(); c.stroke();
      c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = r.color; c.font = `900 28px ${FONT}`; c.fillText('HOW TO SNEAK', W / 2, y + 40);
      c.fillStyle = '#eaf6ff'; c.font = `700 21px ${FONT}`;
      c.fillText('⌨️  WASD or ARROW keys to move.   SPACE to jump.', W / 2, y + 78);
      c.fillText('🔴 Low blinking tripwires: JUMP over.  Spinning lasers: dodge.', W / 2, y + 110);
      c.fillText('👁️ Stay out of the drones\' yellow eye-beams. 🚪 Reach the VAULT.', W / 2, y + 142);
      c.globalAlpha = 1;
    }
  }

  function loop(ts) {
    if (!active) return;
    const dt = Math.min(0.033, (ts - last) / 1000 || 0.016); last = ts;
    if (!(hooks.isPaused && hooks.isPaused())) update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  window.addEventListener('resize', () => { if (active) resize(); });
  return {
    start(o, done) {
      R = build(o); onDone = done; active = true;
      canvas.classList.remove('hidden'); document.body.classList.add('sneaking'); canvas.style.opacity = '0'; requestAnimationFrame(() => { canvas.style.opacity = '1'; });
      resize(); R.cam.x = Math.max(0, R.hero.x * TILE - (W / zoom) / 2);
      window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);
      blur(); jumpEdge = false;
      setTimeout(() => R && R.state === 'play' && say(R.hero, rnd(HERO_LINES.start), 1.8, '#2ef2d0'), 900);
      last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    },
    stop() {
      if (!active) return; active = false; onDone = null; cancelAnimationFrame(raf);
      window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur); blur();
      document.body.classList.remove('sneaking'); canvas.style.opacity = '0'; setTimeout(() => { if (!active) canvas.classList.add('hidden'); }, 260);
    },
    decoy(ms) { if (!R || !active || R.state !== 'play') return; const s = ms / 1000; R.decoy = s; R.blind = Math.max(R.blind, s); R.dcy = { x: R.hero.x, y: R.hero.y }; hooks.sfx.zap && hooks.sfx.zap(); },
    active: () => active,
    state: () => R && { x: +R.hero.x.toFixed(2), y: +R.hero.y.toFixed(2), z: +R.hero.z.toFixed(2), door: R.door, spots: R.spots, caught: R.hero.caught > 0, state: R.state, coins: R.coins.filter(c => c.got).length, t: +R.t.toFixed(1) },
    warpToDoor() { if (R && active) { R.hero.x = R.door.x - 1; R.hero.y = R.door.y; R.hero.inv = 2; R.hero.caught = 0; R.hero.cp = { x: R.hero.x, y: R.hero.y }; } },
  };
}
