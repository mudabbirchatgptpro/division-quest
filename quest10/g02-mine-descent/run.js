/* Deep Mine Descent: the movement layer.
   A side-scrolling platformer run between question encounters: run, jump, stomp Glumps,
   dodge bats and falling rocks, grab ore, and reach the DRILL SITE wall to start the next division.
   Original characters only: Drillbit (hero), Rolf (his cat), Mr. Mudabbir (rival in a mine cart),
   Pebble (rock-golem guide), Glumps (slime cubes), Flutterbats. */
(function () {
  'use strict';
  window.MDRun = function (K) {
    var T = 48, ROWS = 15, HW = 28, HH = 50;
    var G = 2300, JUMP = 830, SPEED = 340, ACC_G = 2800, ACC_A = 1900, FRIC = 3000;
    var R = null, keys = {}, resolveFn = null;
    var g = null;
    var rand = K.rand, pick = K.pick, clamp = K.clamp;

    var BG = {
      topsoil: ['#3a2416', '#1a0f08', '#4a2f1c', '#5fbf3a', '#3f8f2a'],
      stone: ['#262634', '#0e0e16', '#353547', '#9aa6b8', '#6f7a8c'],
      granite: ['#33202a', '#120a0e', '#4a2c38', '#e08aa6', '#a85a78'],
      crystal: ['#22184a', '#0a0720', '#2f2260', '#c58bff', '#7ee8ff'],
      core: ['#4a160c', '#160503', '#5a2010', '#ff7a2a', '#ffd23d']
    };

    // ---------------------------------------------------------------- input
    var MAP = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'J', KeyW: 'J', Space: 'J' };
    function keyOf(e) { return MAP[e.code] || (e.key === ' ' ? 'J' : e.key === 'a' || e.key === 'A' ? 'L' : e.key === 'd' || e.key === 'D' ? 'R' : null); }
    window.addEventListener('keydown', function (e) {
      if (!R || !R.active || K.paused()) return;
      var k = keyOf(e); if (!k) return;
      e.preventDefault(); e.stopPropagation();
      if (!keys[k] && k === 'J') { R.jumpBuf = 0.14; }
      if (k === 'L' || k === 'R') R.tap[k] = 0.09;
      keys[k] = true; R.moved = true;
    }, true);
    window.addEventListener('keyup', function (e) {
      var k = keyOf(e); if (!k) return;
      keys[k] = false;
      if (R && R.active) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    window.addEventListener('blur', function () { keys = {}; });

    // ---------------------------------------------------------------- sounds
    function sfx(n) {
      var A = K.AU; if (!A.ctx) return;
      if (n === 'jump') A.tone(330, 0.14, { type: 'square', vol: 0.06, slide: 720 });
      else if (n === 'land') A.noise(0.08, { ft: 'lowpass', freq: 500, vol: 0.12 });
      else if (n === 'ore') { A.tone(1568, 0.09, { type: 'square', vol: 0.05 }); A.tone(2093, 0.12, { type: 'triangle', vol: 0.07, when: 0.05 }); }
      else if (n === 'stomp') { A.tone(260, 0.18, { type: 'square', vol: 0.12, slide: 90 }); A.tone(880, 0.12, { type: 'triangle', vol: 0.08, when: 0.08, slide: 1400 }); }
      else if (n === 'hurt') { A.tone(300, 0.25, { type: 'sawtooth', vol: 0.1, slide: 120 }); }
      else if (n === 'bonk') { A.tone(180, 0.1, { type: 'square', vol: 0.12 }); A.play('chip'); }
      else if (n === 'cp') { [784, 988, 1175].forEach(function (f, i) { A.tone(f, 0.16, { type: 'triangle', vol: 0.1, when: i * 0.07 }); }); }
      else A.play(n);
    }

    // ---------------------------------------------------------------- level
    function build(o) {
      var len = o.cols || (88 + (o.hazard || 0) * 6);
      var COLS = len + 22;
      var grid = new Uint8Array(COLS * ROWS);
      var gtop = new Int16Array(COLS).fill(ROWS);
      function set(c, r, v) { if (c >= 0 && c < COLS && r >= 0 && r < ROWS) grid[r * COLS + c] = v; }
      var L = { COLS: COLS, grid: grid, gtop: gtop, ents: [], ores: [], cps: [], torches: [], npcs: [], deco: [], lava: [] };
      var c = 0, h = 3, lastCP = 0;
      function col(hh) { for (var r = ROWS - hh; r < ROWS; r++) set(c, r, 1); gtop[c] = hh ? ROWS - hh : ROWS; if (!hh && o.lava) L.lava.push(c); c++; }
      function flat(n) { for (var i = 0; i < n; i++) col(h); }
      function gy() { return (ROWS - h) * T; }
      function oreArc(c0, n, lift) { for (var i = 0; i < n; i++) { var f = n > 1 ? i / (n - 1) : 0.5; L.ores.push({ x: (c0 + i) * T + T / 2, y: gy() - T * (lift || 1.4) - Math.sin(f * Math.PI) * T * 1.2, big: false, got: false, ph: Math.random() * 6 }); } }
      flat(9);
      L.start = { x: 3 * T, y: gy() };
      L.cps.push({ x: 3 * T, y: gy(), on: true, start: true });
      L.npcs.push({ t: 'pebble', x: 6.4 * T, y: gy(), said: false });
      for (var tc = 4; tc < len + 10; tc += 9) L.torches.push({ x: tc * T + 20, row: 0, ph: Math.random() * 6 });

      var hz = o.hazard || 0;
      var base = ['pit', 'glump', 'step', 'ore', 'float', 'bat', 'rocks', 'step', 'pit', 'glump', 'float', 'bat', 'stairs'];
      if (hz >= 1) base = base.concat(['rocks', 'glump', 'pit', 'bat']);
      if (hz >= 2) base = base.concat(['rocks', 'rocks', 'float', 'glump2']);
      var bag = [], prev = '';
      function next() { if (!bag.length) bag = K.shuffle(base); var t = bag.pop(); if (t === prev && bag.length) { var t2 = bag.pop(); bag.unshift(t); t = t2; } prev = t; return t; }
      var secretPlaced = !o.secret;
      while (c < len) {
        var t = next();
        if (!secretPlaced && c > len * 0.35) t = 'secret';
        if (t === 'pit') {
          var w = 2 + (Math.random() < 0.5 ? 1 : 0); var c0 = c;
          for (var i = 0; i < w; i++) col(0);
          if (Math.random() < 0.5 && h > 2) h--;
          oreArc(c0 - 0.5, w + 1, 2.2);
          flat(3);
        } else if (t === 'glump' || t === 'glump2') {
          var s = c; flat(9);
          L.ents.push({ t: 'glump', x: (s + 5) * T, y: gy(), vx: -70 - hz * 15, minX: (s + 1) * T + 22, maxX: (s + 8) * T - 22, alive: true, sq: 0, ph: Math.random() * 6 });
          if (t === 'glump2') L.ents.push({ t: 'glump', x: (s + 2) * T, y: gy(), vx: 80, minX: (s + 1) * T + 22, maxX: (s + 8) * T - 22, alive: true, sq: 0, ph: 2 });
          oreArc(s + 2, 3, 1.4);
        } else if (t === 'step') {
          var dir = h >= 5 ? -1 : h <= 2 ? 1 : (Math.random() < 0.55 ? 1 : -1);
          h += dir; flat(5); oreArc(c - 4, 3, 1.2);
        } else if (t === 'ore') {
          flat(7); oreArc(c - 6, 5, 1.3);
        } else if (t === 'float') {
          var p0 = c;
          for (i = 0; i < 6; i++) col(0);
          var pr = ROWS - h - 2;
          set(p0 + 2, pr, 1); set(p0 + 3, pr, 1);
          L.ores.push({ x: (p0 + 2) * T + T, y: pr * T - T * 0.8, big: Math.random() < 0.5, got: false, ph: 0 });
          flat(3);
        } else if (t === 'bat') {
          var b0 = c; flat(8);
          L.ents.push({ t: 'bat', ax: (b0 + 4) * T, ay: gy() - T * 1.55, x: 0, y: 0, ph: Math.random() * 6, alive: true, range: 90 + hz * 20 });
          oreArc(b0 + 1, 2, 2.6);
        } else if (t === 'rocks') {
          var r0 = c; flat(8);
          [3, 6].forEach(function (k) { L.ents.push({ t: 'rock', x: (r0 + k) * T + T / 2, y: 2 * T + 6, y0: 2 * T + 6, vy: 0, st: 'hang', tm: 0, lava: !!o.lava, gy: gy() }); });
          oreArc(r0 + 1, 6, 1.2);
        } else if (t === 'stairs') {
          var s0 = c; flat(8);
          var br = ROWS - h - 2; set(s0 + 2, br, 1); set(s0 + 3, br, 1); set(s0 + 5, br - 2, 1); set(s0 + 6, br - 2, 1);
          L.ores.push({ x: (s0 + 6) * T, y: (br - 2) * T - T * 0.8, big: true, got: false, ph: 0 });
        } else if (t === 'secret') {
          secretPlaced = true;
          var q0 = c; flat(8);
          var sr = ROWS - h - 4; set(q0 + 4, sr, 4); set(q0 + 3, sr, 1); set(q0 + 5, sr, 1);
          L.secret = { c: q0 + 4, r: sr, hits: 0 };
        }
        if (c - lastCP >= 24) {
          var cc = c - 2; while (cc > 0 && gtop[cc] >= ROWS) cc--;
          L.cps.push({ x: cc * T + T / 2, y: gtop[cc] * T, on: false });
          if (o.tips && o.tips.length && L.npcs.length < 3) L.npcs.push({ t: 'pebble', x: cc * T - T * 1.2, y: gtop[cc] * T, said: false, tip: o.tips[(L.npcs.length) % o.tips.length] });
          lastCP = c;
        }
      }
      flat(6);
      L.wallC = c;
      for (i = 0; i < 6; i++) { for (var r = 2; r < ROWS - h; r++) set(c, r, 3); col(h); }
      while (c < COLS) col(h);
      for (c = 0; c < COLS; c++) { set(c, 0, 2); if ((c * 7) % 5 < 2) set(c, 1, 2); }
      L.wallX = L.wallC * T;
      L.W = COLS * T;
      return L;
    }

    function tileAt(L, c, r) { if (c < 0 || c >= L.COLS || r < 0) return 2; if (r >= ROWS) return 0; return L.grid[r * L.COLS + c]; }

    // ---------------------------------------------------------------- background art (pre-rendered once per run)
    function bakeBg(pal, W, H) {
      var B = BG[pal] || BG.stone;
      function layer(col, hi, count, seed, crystals) {
        var c = document.createElement('canvas'); c.width = 1200; c.height = H; var x = c.getContext('2d');
        var s = seed; function rnd() { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }
        x.fillStyle = col;
        for (var i = 0; i < count; i++) {
          var px = rnd() * 1200, w = 40 + rnd() * 120, top = rnd() * H * 0.35;
          x.fillRect(Math.floor(px / 12) * 12, 0, Math.floor(w / 12) * 12, top + 40);
          var bh = H * (0.25 + rnd() * 0.35);
          x.fillRect(Math.floor((px + 60) / 12) * 12, H - bh, Math.floor(w * 0.8 / 12) * 12, bh);
          for (var k = 0; k < 4; k++) x.fillRect(Math.floor((px + rnd() * w) / 12) * 12, top + 40, 12, 12 + rnd() * 60);
        }
        if (crystals) for (i = 0; i < 12; i++) {
          var cx = Math.floor(rnd() * 100) * 12, cy = Math.floor(H * (0.35 + rnd() * 0.5) / 12) * 12, ch = 12 + Math.floor(rnd() * 3) * 12;
          x.globalAlpha = 0.28; x.fillStyle = hi; x.fillRect(cx, cy - ch, 12, ch); x.fillRect(cx - 12, cy - ch / 2, 12, ch / 2); x.fillRect(cx + 12, cy - ch / 3, 12, ch / 3);
          x.globalAlpha = 0.5; x.fillRect(cx + 3, cy - ch + 3, 4, 4); x.globalAlpha = 1;
        }
        return c;
      }
      var bg = document.createElement('canvas'); bg.width = W; bg.height = H; var bx = bg.getContext('2d');
      var gr = bx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, B[0]); gr.addColorStop(1, B[1]);
      bx.fillStyle = gr; bx.fillRect(0, 0, W, H);
      var vg = document.createElement('canvas'); vg.width = W; vg.height = H; var vx = vg.getContext('2d');
      var rg = vx.createRadialGradient(W * 0.45, H * 0.55, Math.min(W, H) * 0.3, W * 0.45, H * 0.55, Math.max(W, H) * 0.75);
      rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,.55)'); vx.fillStyle = rg; vx.fillRect(0, 0, W, H);
      return { bg: bg, far: layer(shade(B[0], -0.25), B[3], 9, 7, true), mid: layer(B[2], B[4], 7, 99, false), vig: vg, W: W, H: H };
    }
    function shade(hex, k) {
      var n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
      function f(v) { return clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255); }
      return 'rgb(' + f(r) + ',' + f(gg) + ',' + f(b) + ')';
    }
    var glowSpr = (function () { var c = document.createElement('canvas'); c.width = c.height = 200; var x = c.getContext('2d'); var r = x.createRadialGradient(100, 100, 4, 100, 100, 100); r.addColorStop(0, 'rgba(255,190,90,.55)'); r.addColorStop(0.4, 'rgba(255,150,60,.18)'); r.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = r; x.fillRect(0, 0, 200, 200); return c; })();

    // ---------------------------------------------------------------- particles + bubbles
    function puff(x, y, n, o) {
      for (var i = 0; i < n; i++) {
        var a = (o.ang != null ? o.ang : -Math.PI / 2) + rand(-1, 1) * (o.spread || Math.PI), sp = rand(o.min || 60, o.max || 260);
        R.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rand(0.4, 0.9) * (o.life || 1), s: rand(o.smin || 3, o.smax || 7), c: o.cols ? pick(o.cols) : o.col, g: o.g == null ? 900 : o.g, t: o.t || 'sq' });
      }
    }
    function say(who, txt, dur) {
      for (var i = R.bubbles.length - 1; i >= 0; i--) if (R.bubbles[i].who === who) R.bubbles.splice(i, 1);
      R.bubbles.push({ who: who, txt: txt, t: 0, max: dur || 2.4 });
    }
    function floatTxt(x, y, txt, col) { R.texts.push({ x: x, y: y, txt: txt, c: col || '#ffd57a', t: 0 }); }

    // ---------------------------------------------------------------- start / stop
    function start(o) {
      o = o || {};
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      keys = {};
      var L = build(o);
      R = {
        o: o, L: L, active: true, t: 0, moved: false, done: false, endT: 0,
        hero: { x: L.start.x, y: L.start.y, vx: 0, vy: 0, face: 1, onGround: true, coyote: 0, sq: 0, run: 0, hurtT: 0, inv: 0, mood: 'go', moodT: 0, blinkT: 2, wasGround: true },
        hearts: 3, cp: L.cps[0], jumpBuf: 0, camX: 0, camY: 0, parts: [], bubbles: [], texts: [], hist: [],
        mr: { x: -260, started: false, speed: (L.wallX + 200) / (o.mTime || 30), sayT: 5, passed: false, won: null },
        gems: 0, stomps: 0, falls: 0, pal: o.pal || 'stone', bake: null, tut: !!o.tutorial, tutA: 1, sign: 0, endFx: 0,
        trail: [], tap: { L: 0, R: 0 }
      };
      R.bake = bakeBg(R.pal, K.SC.W, K.SC.H);
      R.camX = 0;
      document.body.classList.add('running');
      setTimeout(function () { if (R && R.active) say('hero', o.boss ? 'The core is close. Let\'s go!' : pick(['Drill time!', 'Let\'s dig!', 'I can do this!', 'Ore, here I come!'])); }, 500);
      if (o.blast) { puff(L.start.x - 120, L.start.y - 60, 40, { cols: ['#c9a27e', '#7a5a40', '#ffd23d', '#fff'], min: 120, max: 520, smin: 4, smax: 11 }); K.SC.shake = 12; sfx('break'); }
      return new Promise(function (res) { resolveFn = res; });
    }
    window.addEventListener('pq:decoy', function (e) {
      if (!R || !R.active || R.done) return;
      R.decoy = e.detail.ms / 1000; R.dcx = R.hero.x + R.hero.face * 320; R.dcy = R.hero.y - 150; sfx('cp');
      K.sceneToast('🛸 Decoy beacon! Bats, Glumps and rocks are distracted.', 'epic');
    });
    function abort() { if (R) R.active = false; R = null; resolveFn = null; keys = {}; document.body.classList.remove('running'); }
    function finish() {
      var res = { gems: R.gems, stomps: R.stomps, falls: R.falls, beatMr: R.mr.won === 'hero', secret: R.secretHit || false };
      R.active = false; R = null; keys = {}; document.body.classList.remove('running');
      var f = resolveFn; resolveFn = null; if (f) f(res);
    }

    // ---------------------------------------------------------------- update
    function hurt(fromX) {
      var h = R.hero; if (h.inv > 0 || R.done || R.decoy > 0) return; // PQ decoy: threats are harmless
      R.hearts--; h.inv = 1.3; h.hurtT = 0.35; h.vx = (h.x < fromX ? -1 : 1) * 380; h.vy = -520; h.mood = 'ouch'; h.moodT = 0.9;
      K.SC.shake = 9; sfx('hurt'); say('hero', pick(['Oof!', 'Ouch!', 'Hey!']), 1.1); say('rolf', 'Mrow?!', 1.1);
      puff(h.x, h.y - 30, 10, { cols: ['#fff', '#ffd57a'], t: 'star', g: 400 });
      if (R.hearts <= 0) setTimeout(function () { if (R && R.active) respawn('Back to the lantern! Hearts refilled.'); }, 450);
    }
    function respawn(msg) {
      var h = R.hero, cp = R.cp;
      h.x = cp.x; h.y = cp.y - 2; h.vx = 0; h.vy = 0; h.inv = 1.2; R.hearts = 3; h.mood = 'go';
      puff(h.x, h.y - 30, 18, { cols: ['#ffd57a', '#fff'], t: 'star', g: 0, min: 40, max: 160 });
      K.sceneToast(msg || 'Whoops! Back to the lantern.', '');
    }
    function bonk(c, r) {
      var L = R.L, v = tileAt(L, c, r);
      if (v === 4 && L.secret) {
        L.secret.hits++; sfx('bonk'); K.SC.shake = 5;
        puff(c * T + T / 2, (r + 1) * T, 10, { cols: ['#e8fdff', '#7ee8ff', '#fff'], g: 600, min: 80, max: 240 });
        if (L.secret.hits >= 3) {
          L.grid[r * L.COLS + c] = 0; R.secretHit = true;
          puff(c * T + T / 2, r * T + T / 2, 50, { cols: ['#e8fdff', '#7ee8ff', '#ffffff', '#c58bff'], t: 'star', min: 120, max: 480, g: 300 });
          K.SC.flash = 0.6; K.SC.flashCol = '#c8f8ff'; sfx('break');
          K.onSecret();
          say('hero', 'Whoa! A hidden diamond tunnel!', 2.6); say('rolf', 'Mrrrp!!', 2);
        } else { floatTxt(c * T + T / 2, r * T, L.secret.hits === 1 ? 'tink...' : 'crack!', '#bff6ff'); }
      } else if (v === 1 || v === 2) { sfx('land'); }
    }
    function moveHero(dt) {
      var h = R.hero, L = R.L;
      h.x += h.vx * dt;
      var top = h.y - HH, bot = h.y - 0.5, r0 = Math.floor(top / T), r1 = Math.floor(bot / T), c, r;
      if (h.vx > 0) { c = Math.floor((h.x + HW / 2) / T); for (r = r0; r <= r1; r++) if (tileAt(L, c, r)) { h.x = c * T - HW / 2 - 0.01; h.vx = 0; if (tileAt(L, c, r) === 3) reachWall(); break; } }
      else if (h.vx < 0) { c = Math.floor((h.x - HW / 2) / T); for (r = r0; r <= r1; r++) if (tileAt(L, c, r)) { h.x = (c + 1) * T + HW / 2 + 0.01; h.vx = 0; break; } }
      h.vy = Math.min(h.vy + G * dt, 1150);
      h.y += h.vy * dt;
      var c0 = Math.floor((h.x - HW / 2 + 2) / T), c1 = Math.floor((h.x + HW / 2 - 2) / T);
      h.onGround = false;
      if (h.vy >= 0) { r = Math.floor(h.y / T); for (c = c0; c <= c1; c++) if (tileAt(L, c, r)) { h.y = r * T; h.vy = 0; h.onGround = true; break; } }
      else { r = Math.floor((h.y - HH) / T); for (c = c0; c <= c1; c++) if (tileAt(L, c, r)) { h.y = (r + 1) * T + HH; h.vy = 40; bonk(c, r); break; } }
    }
    function reachWall() {
      if (R.done) return;
      R.done = true; R.endT = 0; var h = R.hero; h.vx = 0; h.mood = 'happy'; h.moodT = 9;
      var mrAhead = R.mr.x + 40 >= R.L.wallX;
      R.mr.won = mrAhead ? 'mr' : 'hero';
      K.onWall(R.mr.won === 'hero');
      say('hero', R.o.boss ? 'Here it is: the CORE!' : pick(['Drill site! Let\'s blast it!', 'Found it! Drill time!', 'This rock is going down!']), 1.8);
      if (R.mr.won === 'mr') say('mr', 'Beat you here! Ha!', 1.8); else say('mr', 'What?! You beat my cart!', 1.8);
      sfx('drill');
    }
    function update(dt) {
      var h = R.hero, L = R.L, W = K.SC.W, H = K.SC.H;
      R.t += dt; R.decoy = Math.max(0, (R.decoy || 0) - dt);
      if (R.bake.W !== W || R.bake.H !== H) R.bake = bakeBg(R.pal, W, H);
      // controls
      R.tap.L = Math.max(0, R.tap.L - dt); R.tap.R = Math.max(0, R.tap.R - dt);
      var dir = R.done ? 0 : (keys.R || R.tap.R > 0 ? 1 : 0) - (keys.L || R.tap.L > 0 ? 1 : 0);
      if (h.hurtT > 0) { h.hurtT -= dt; dir = 0; }
      var acc = h.onGround ? ACC_G : ACC_A;
      if (dir) { h.vx += dir * acc * dt; h.vx = clamp(h.vx, -SPEED, SPEED); h.face = dir; }
      else if (h.onGround && h.hurtT <= 0) { var f = FRIC * dt; h.vx = Math.abs(h.vx) <= f ? 0 : h.vx - Math.sign(h.vx) * f; }
      h.coyote = h.onGround ? 0.1 : Math.max(0, h.coyote - dt);
      R.jumpBuf = Math.max(0, R.jumpBuf - dt);
      if (R.jumpBuf > 0 && h.coyote > 0 && !R.done) {
        h.vy = -JUMP; h.coyote = 0; R.jumpBuf = 0; h.onGround = false; h.sq = -1; sfx('jump');
        puff(h.x, h.y, 6, { col: 'rgba(230,210,180,.7)', t: 'dust', g: -40, min: 20, max: 90, smin: 5, smax: 9 });
      }
      if (!keys.J && h.vy < -280) h.vy = -280 + (h.vy + 280) * 0.5;
      // physics with substeps
      var steps = Math.ceil(dt / (1 / 120));
      for (var s = 0; s < steps; s++) moveHero(dt / steps);
      if (h.onGround && !h.wasGround) { h.sq = 1; sfx('land'); puff(h.x, h.y, 5, { col: 'rgba(230,210,180,.6)', t: 'dust', g: -30, min: 20, max: 80, smin: 4, smax: 8 }); }
      h.wasGround = h.onGround;
      h.sq *= Math.pow(0.0008, dt);
      h.run += Math.abs(h.vx) * dt * 0.045;
      h.inv = Math.max(0, h.inv - dt); h.moodT -= dt; if (h.moodT <= 0 && !R.done) h.mood = Math.abs(h.vx) > 200 ? 'go' : 'idle';
      h.blinkT -= dt; if (h.blinkT < -0.12) h.blinkT = 2 + Math.random() * 2.5;
      if (h.y > ROWS * T + 160) { R.falls++; sfx('whoosh'); say('rolf', 'Mew!', 1); respawn(pick(['Whoops! Into the pit. Back to the lantern!', 'Big drop! Try that jump again.'])); }
      // trail for Rolf
      R.trail.push({ x: h.x, y: h.y, t: R.t, f: h.face, g: h.onGround });
      while (R.trail.length > 2 && R.trail[0].t < R.t - 0.45) R.trail.shift();
      // checkpoints
      L.cps.forEach(function (cp) { if (!cp.on && Math.abs(h.x - cp.x) < 40 && Math.abs(h.y - cp.y) < 80) { cp.on = true; R.cp = cp; sfx('cp'); floatTxt(cp.x, cp.y - 90, 'CHECKPOINT!', '#ffe7a0'); puff(cp.x, cp.y - 70, 14, { cols: ['#ffd57a', '#fff'], t: 'star', g: 100 }); } });
      // pebble tips
      L.npcs.forEach(function (n) {
        if (!n.said && Math.abs(h.x - n.x) < 190) {
          n.said = true;
          var txt = n.tip ? n.tip : R.tut ? 'Hi! I\'m Pebble. Run right to the DRILL SITE!' : pick(['Pebble says: watch for Glumps!', 'Pebble says: jump on Glumps to send them home!', 'Pebble says: rocks above you shake before they drop!']);
          n.bub = { txt: txt, t: 0, max: 3.6 };
        }
        if (n.bub) { n.bub.t += dt; if (n.bub.t > n.bub.max) n.bub = null; }
      });
      // ores
      L.ores.forEach(function (o) {
        if (o.got) return;
        if (Math.abs(h.x - o.x) < 30 && Math.abs(h.y - HH / 2 - o.y) < 38) {
          o.got = true; var n = o.big ? 5 : 1; R.gems += n; K.addGems(n);
          sfx(o.big ? 'coin' : 'ore');
          puff(o.x, o.y, o.big ? 18 : 6, { cols: o.big ? ['#c58bff', '#7ee8ff', '#fff'] : ['#ffd23d', '#fff'], t: 'star', g: 200, min: 40, max: 200, smin: 3, smax: 6 });
          floatTxt(o.x, o.y - 20, '+' + n, o.big ? '#e1ccff' : '#ffe27a');
          if (o.big) { h.mood = 'happy'; h.moodT = 1; say('rolf', pick(['Mrrp! Shiny!', '*happy purr*']), 1.4); }
        }
      });
      // enemies
      L.ents.forEach(function (e) {
        if (e.t === 'glump') {
          if (!e.alive) { e.sq += dt; return; }
          var dz = R.decoy > 0; e.ph += dt * 6; if (!dz) e.x += e.vx * dt;
          if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); } if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
          var gw = 40, gh = 34;
          if (Math.abs(h.x - e.x) < (HW + gw) / 2 && h.y > e.y - gh && h.y - HH < e.y) {
            if (h.vy > 60 && h.y - e.y < -gh + 20) {
              e.alive = false; e.sq = 0; h.vy = keys.J ? -760 : -560; h.sq = -0.8; R.stomps++;
              sfx('stomp'); K.SC.shake = 6; K.addGems(2); R.gems += 2;
              puff(e.x, e.y - 18, 22, { cols: ['#9bf05a', '#d6ff9a', '#fff'], t: 'star', g: 200, min: 80, max: 300 });
              floatTxt(e.x, e.y - 60, pick(['Bloop! Going home!', 'Boing! Bye!', 'Sent home!']), '#c8ff9a');
            } else hurt(e.x);
          }
        } else if (e.t === 'bat') {
          if (!e.alive) { e.sq = (e.sq || 0) + dt; return; }
          if (e.ax0 == null) { e.ax0 = e.ax; e.ay0 = e.ay; }
          var bx = R.decoy > 0 ? R.dcx : e.ax0, by = R.decoy > 0 ? R.dcy - 70 : e.ay0; // PQ decoy: bats flock to the beacon
          e.ax += clamp(bx - e.ax, -260 * dt, 260 * dt); e.ay += clamp(by - e.ay, -260 * dt, 260 * dt);
          e.ph += dt; e.x = e.ax + Math.sin(e.ph * 1.3) * e.range; e.y = e.ay + Math.sin(e.ph * 3.1) * 26;
          if (Math.abs(h.x - e.x) < (HW + 30) / 2 && Math.abs(h.y - HH / 2 - e.y) < (HH + 22) / 2) {
            if (h.vy > 60 && h.y < e.y + 4) { e.alive = false; e.sq = 0; h.vy = -600; R.stomps++; sfx('stomp'); K.addGems(2); R.gems += 2; puff(e.x, e.y, 18, { cols: ['#c58bff', '#fff'], t: 'star', g: 100 }); floatTxt(e.x, e.y - 40, 'Eek! Bye!', '#e1ccff'); }
            else hurt(e.x);
          }
        } else if (e.t === 'rock') {
          if (e.st === 'hang' && !(R.decoy > 0) && h.x > e.x - 170 && h.x < e.x + 20) { e.st = 'shake'; e.tm = 0.55; }
          else if (e.st === 'shake') { e.tm -= dt; if (e.tm <= 0) { e.st = 'fall'; e.vy = 0; } }
          else if (e.st === 'fall') {
            e.vy += 1800 * dt; e.y += e.vy * dt;
            if (Math.abs(h.x - e.x) < (HW + 26) / 2 && h.y - HH < e.y + 30 && h.y > e.y) hurt(e.x);
            if (e.y + 30 >= e.gy) { e.st = 'gone'; puff(e.x, e.gy - 6, 16, { cols: e.lava ? ['#ff7a2a', '#ffd23d', '#5a2010'] : ['#8a8f9a', '#5a5f6a', '#c9a27e'], min: 80, max: 300 }); K.SC.shake = Math.max(K.SC.shake, 5); sfx('clunk'); }
          }
        }
      });
      // Mr. M cart race
      var M = R.mr;
      if (!M.started && (R.moved || R.t > 6)) M.started = true;
      if (M.started && !R.done) {
        M.x += M.speed * dt * (M.x < h.x - 500 ? 1.5 : 1) * (R.decoy > 0 ? 0.2 : 1); // PQ decoy: rival cart slows
        M.sayT -= dt;
        if (!M.passed && M.x > 0 && h.x > M.x + 120 && R.t > 3) { M.passed = true; say('mr', pick(['What?! How are you so fast?', 'Hey! No fair passing me!']), 2); }
        if (M.sayT <= 0) { M.sayT = 7 + Math.random() * 5; say('mr', pick(K.mrLines), 2.4); }
        if (M.x >= L.wallX - 40) M.x = L.wallX - 40;
      }
      // Rolf banter
      if (Math.random() < dt * 0.04 && !R.done) say('rolf', pick(['Mrrp!', 'Meow!', '*purr*']), 1.2);
      // tutorial fade
      if (R.tut && (h.x > L.start.x + 380 || R.t > 14)) R.tutA = Math.max(0, R.tutA - dt * 1.5);
      // end sequence
      if (R.done) {
        R.endT += dt; h.face = 1;
        if (R.endT > 0.2 && R.endT < 1.4) { K.SC.shake = Math.max(K.SC.shake, 4); if (Math.random() < 0.5) puff(L.wallX, h.y - 26, 3, { cols: ['#ffd23d', '#fff', '#c9a27e'], ang: -Math.PI * 0.9, spread: 0.6, min: 150, max: 380, smin: 3, smax: 6 }); }
        if (R.endT > 1.5) { finish(); return; }
      }
      // particles, bubbles, text
      for (var i = R.parts.length - 1; i >= 0; i--) { var p = R.parts[i]; p.life += dt; if (p.life > p.max) { R.parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      for (i = R.bubbles.length - 1; i >= 0; i--) { R.bubbles[i].t += dt; if (R.bubbles[i].t > R.bubbles[i].max) R.bubbles.splice(i, 1); }
      for (i = R.texts.length - 1; i >= 0; i--) { R.texts[i].t += dt; R.texts[i].y -= 50 * dt; if (R.texts[i].t > 1.2) R.texts.splice(i, 1); }
      // camera
      var tx = clamp(h.x - W * 0.36 + h.face * 40, 0, L.W - W);
      R.camX += (tx - R.camX) * Math.min(1, dt * 6);
      if (H >= ROWS * T) R.camY = ROWS * T - H;
      else R.camY += (clamp(h.y - H * 0.6, 0, ROWS * T - H) - R.camY) * Math.min(1, dt * 5);
      R.sign += dt;
    }

    // ---------------------------------------------------------------- drawing helpers
    function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function px(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }

    // Drillbit: the hero. Blocky miner kid with an orange hard hat and headlamp.
    function drawHero(x, y, o) {
      o = o || {};
      var face = o.face || 1, run = o.run || 0, sq = o.sq || 0, mood = o.mood || 'idle', air = o.air;
      g.save(); g.translate(Math.round(x), Math.round(y));
      if (o.scale) g.scale(o.scale, o.scale);
      var sx = 1 + sq * 0.16, sy = 1 - sq * 0.16; g.scale(sx * face, sy);
      var moving = o.moving, sw = moving ? Math.sin(run) : 0;
      var bob = moving ? Math.abs(Math.sin(run)) * -2 : Math.sin((o.t || 0) * 2.2) * 1;
      // shadow
      if (!air) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(0, 0, 16, 4, 0, 0, 7); g.fill(); }
      // back leg / arm
      g.save(); g.translate(-3, -16 + bob); g.rotate(air ? 0.5 : -sw * 0.7); px(-4, 0, 9, 11, '#24407a'); px(-5, 10, 11, 6, '#5a3520'); g.restore();
      g.save(); g.translate(-2, -32 + bob); g.rotate(air ? -2.4 : sw * 0.8); px(-3, 0, 7, 13, '#18a08e'); px(-3, 12, 7, 5, '#f2b98a'); g.restore();
      // drill pack on back
      px(-17, -36 + bob, 8, 18, '#6b707a'); px(-16, -38 + bob, 6, 3, '#9aa0aa'); px(-15, -19 + bob, 4, 4, '#ffd23d');
      // body
      px(-11, -34 + bob, 22, 19, '#1fb5a0'); px(-11, -27 + bob, 22, 12, '#2d4a8a'); px(-8, -34 + bob, 4, 8, '#2d4a8a'); px(4, -34 + bob, 4, 8, '#2d4a8a');
      px(-3, -24 + bob, 6, 5, '#ffd23d'); px(-11, -18 + bob, 22, 3, '#1c2f5c');
      // front leg
      g.save(); g.translate(4, -16 + bob); g.rotate(air ? -0.4 : sw * 0.7); px(-4, 0, 9, 11, '#2d4a8a'); px(-4, 10, 11, 6, '#6b4026'); g.restore();
      // head
      var hy = -56 + bob;
      px(-12, hy, 24, 22, '#f2b98a'); px(-12, hy + 18, 24, 4, '#e0a274');
      px(-12, hy, 24, 5, '#6b3a1e'); px(-12, hy + 5, 5, 4, '#6b3a1e');
      // eyes + mouth by mood
      var blink = o.blink;
      if (mood === 'ouch') { px(2, hy + 9, 6, 2, '#1a1010'); px(2, hy + 13, 6, 2, '#1a1010'); px(-6, hy + 9, 2, 6, '#1a1010'); px(-3, hy + 17, 8, 2, '#7a2a1a'); }
      else if (mood === 'happy') { px(1, hy + 10, 2, 2, '#1a1010'); px(3, hy + 8, 2, 2, '#1a1010'); px(5, hy + 10, 2, 2, '#1a1010'); px(-8, hy + 10, 2, 2, '#1a1010'); px(-6, hy + 8, 2, 2, '#1a1010'); px(-4, hy + 10, 2, 2, '#1a1010'); px(-2, hy + 15, 10, 3, '#7a2a1a'); px(0, hy + 15, 6, 2, '#fff'); }
      else if (blink) { px(1, hy + 11, 7, 2, '#1a1010'); px(-8, hy + 11, 6, 2, '#1a1010'); px(0, hy + 16, 7, 2, '#7a2a1a'); }
      else {
        px(1, hy + 8, 7, 7, '#fff'); px(-8, hy + 8, 6, 7, '#fff'); px(4, hy + 10, 4, 4, '#1a1010'); px(-5, hy + 10, 3, 4, '#1a1010');
        if (mood === 'go') { px(0, hy + 6, 8, 2, '#4a2a14'); px(-8, hy + 6, 6, 2, '#4a2a14'); px(1, hy + 16, 7, 2, '#7a2a1a'); }
        else { px(0, hy + 16, 6, 2, '#7a2a1a'); px(6, hy + 15, 2, 2, '#7a2a1a'); }
      }
      px(-12, hy + 15, 3, 3, 'rgba(255,120,120,.45)');
      // hard hat
      px(-14, hy - 8, 28, 10, '#ff9a1f'); px(-10, hy - 12, 20, 5, '#ffb347'); px(-16, hy + 1, 32, 3, '#e07a10');
      px(-14, hy - 4, 28, 3, '#2a2a33'); px(-6, hy - 6, 6, 6, '#7ee8ff'); px(-5, hy - 5, 2, 2, '#fff');
      px(10, hy - 7, 7, 7, '#333'); px(12, hy - 5, 5, 4, '#fff6b0');
      // front arm
      g.save(); g.translate(2, -32 + bob); g.rotate(air ? -2.6 : -sw * 0.8); px(-3, 0, 7, 13, '#1fb5a0'); px(-3, 12, 7, 5, '#f2b98a'); g.restore();
      g.restore();
      // headlamp beam (screen space, additive)
      if (o.lamp) {
        g.save(); g.globalCompositeOperation = 'lighter';
        var ks = o.scale || 1, bx = x + face * 16 * ks, by = y + (-58 + bob) * ks;
        var lg = g.createLinearGradient(bx, by, bx + face * 230, by + 40);
        lg.addColorStop(0, 'rgba(255,230,150,.28)'); lg.addColorStop(1, 'rgba(255,230,150,0)');
        g.fillStyle = lg; g.beginPath(); g.moveTo(bx, by - 2); g.lineTo(bx + face * 240, by - 50); g.lineTo(bx + face * 240, by + 90); g.closePath(); g.fill();
        g.restore();
      }
    }
    // Rolf: Parker's black cat, voxel style.
    function drawRolf(x, y, face, moving, t) {
      g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(face, 1);
      var st = moving ? Math.sin(t * 16) : 0;
      px(-14 + st * 2, -6, 5, 6, '#141018'); px(6 - st * 2, -6, 5, 6, '#141018'); px(-8 - st * 2, -6, 5, 6, '#1d1822'); px(10 + st * 2, -6, 5, 6, '#1d1822');
      px(-16, -18, 30, 13, '#17131a'); px(-14, -18, 26, 3, '#2a2430');
      px(6, -30, 18, 15, '#17131a'); px(7, -35, 5, 6, '#17131a'); px(18, -35, 5, 6, '#17131a'); px(8, -33, 3, 3, '#ff9ab0'); px(19, -33, 3, 3, '#ff9ab0');
      var blink = (t % 3.7) < 0.12;
      if (blink) { px(10, -24, 4, 1, '#ffd23d'); px(17, -24, 4, 1, '#ffd23d'); }
      else { px(10, -26, 4, 5, '#ffd23d'); px(17, -26, 4, 5, '#ffd23d'); px(12, -26, 1, 5, '#111'); px(19, -26, 1, 5, '#111'); }
      px(15, -20, 2, 2, '#ff9ab0');
      var tw = Math.sin(t * 4) * 4;
      px(-20, -24 + tw * 0.3, 5, 9, '#17131a'); px(-23, -32 + tw, 5, 9, '#17131a');
      g.restore();
    }
    // Mr. Mudabbir in his blue mine cart.
    function drawMr(x, y, t, cheer) {
      g.save(); g.translate(Math.round(x), Math.round(y));
      // body
      px(-12, -64, 24, 22, '#d9a57a'); px(-12, -66, 24, 6, '#1e1a1a'); px(-13, -64, 3, 8, '#1e1a1a');
      px(-8, -56, 7, 6, '#cfe0ff'); px(2, -56, 7, 6, '#cfe0ff'); px(-1, -54, 3, 2, '#222'); px(-6, -54, 3, 3, '#222'); px(4, -54, 3, 3, '#222');
      px(-7, -48, 14, 3, '#2a1a14'); px(-3, -45, 6, 2, '#7a2a1a');
      px(-14, -42, 28, 16, '#3a6cd0'); px(-4, -42, 8, 5, '#fff');
      var wave = cheer ? Math.sin(t * 12) * 0.6 : Math.sin(t * 2) * 0.15;
      g.save(); g.translate(13, -40); g.rotate(-1.2 + wave); px(0, -3, 16, 7, '#3a6cd0'); px(14, -5, 12, 14, '#f4ead2'); px(16, -2, 8, 2, '#7a8aa8'); px(16, 2, 8, 2, '#7a8aa8'); g.restore();
      // cart
      px(-30, -32, 60, 26, '#4a6cb0'); px(-30, -32, 60, 5, '#a8c4ff'); px(-30, -10, 60, 4, '#2f4a80');
      for (var i = 0; i < 4; i++) px(-26 + i * 15, -24, 3, 10, '#2f4a80');
      [-18, 18].forEach(function (wx) { g.save(); g.translate(wx, -4); g.rotate(t * 8); px(-7, -7, 14, 14, '#2a2a33'); px(-2, -7, 4, 14, '#6b707a'); px(-7, -2, 14, 4, '#6b707a'); g.restore(); });
      g.restore();
      g.font = '900 16px Futura, "Avenir Next", sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText('MR. M', x, y - 74); g.fillStyle = '#9ec0ff'; g.fillText('MR. M', x, y - 74);
    }
    function drawGlump(e, t) {
      var x = Math.round(e.x), y = Math.round(e.y);
      if (!e.alive) { if (e.sq > 0.4) return; g.globalAlpha = 1 - e.sq / 0.4; g.save(); g.translate(x, y); g.scale(1 + e.sq * 2, 1 - e.sq * 2); px(-20, -14, 40, 14, '#7ad04a'); g.restore(); g.globalAlpha = 1; return; }
      var j = Math.sin(e.ph) * 2;
      g.save(); g.translate(x, y);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(0, 0, 20, 4, 0, 0, 7); g.fill();
      px(-20, -34 - j, 40, 34 + j, '#6cc23e'); px(-20, -34 - j, 40, 6, '#9bf05a'); px(-20, -6, 40, 6, '#4a9a2a');
      px(-14, -26 - j, 4, 4, '#4a9a2a'); px(10, -14, 4, 4, '#9bf05a'); px(-6, -10, 3, 3, '#4a9a2a');
      var look = clamp((R.hero.x - e.x) / 80, -1, 1) * 2;
      px(-13, -26 - j, 10, 10, '#fff'); px(3, -26 - j, 10, 10, '#fff'); px(-10 + look, -23 - j, 4, 5, '#111'); px(6 + look, -23 - j, 4, 5, '#111');
      px(-14, -29 - j, 10, 3, '#2a5a14'); px(4, -29 - j, 10, 3, '#2a5a14');
      px(-6, -12 - j, 12, 3, '#2a5a14');
      g.restore();
    }
    function drawBat(e, t) {
      if (!e.alive) { if ((e.sq || 0) > 0.3) return; }
      var x = Math.round(e.x), y = Math.round(e.y), f = Math.sin(t * 22) > 0;
      g.save(); g.translate(x, y);
      if (!e.alive) g.globalAlpha = 1 - e.sq / 0.3;
      g.fillStyle = '#5a3a8a';
      if (f) { g.fillRect(-26, -10, 14, 6); g.fillRect(-20, -4, 8, 4); g.fillRect(12, -10, 14, 6); g.fillRect(12, -4, 8, 4); }
      else { g.fillRect(-24, 0, 12, 6); g.fillRect(-18, 6, 6, 4); g.fillRect(12, 0, 12, 6); g.fillRect(12, 6, 6, 4); }
      px(-12, -12, 24, 22, '#7a4ab0'); px(-12, -16, 6, 5, '#7a4ab0'); px(6, -16, 6, 5, '#7a4ab0');
      px(-8, -6, 6, 6, '#ffe066'); px(2, -6, 6, 6, '#ffe066'); px(-6, -4, 2, 3, '#111'); px(4, -4, 2, 3, '#111');
      px(-3, 4, 6, 2, '#2a1440');
      g.restore(); g.globalAlpha = 1;
    }
    function drawRock(e) {
      if (e.st === 'gone') return;
      var x = Math.round(e.x + (e.st === 'shake' ? rand(-3, 3) : 0)), y = Math.round(e.y);
      var c1 = e.lava ? '#ff7a2a' : '#7a7f8a', c2 = e.lava ? '#ffd23d' : '#a0a6b2', c3 = e.lava ? '#a83a10' : '#4a4f5a';
      px(x - 14, y - 6, 28, 12, c1); px(x - 10, y + 6, 20, 10, c1); px(x - 6, y + 16, 12, 8, c1); px(x - 3, y + 24, 6, 6, c2);
      px(x - 14, y - 6, 6, 12, c2); px(x + 8, y - 6, 6, 12, c3);
      if (e.st === 'shake') { g.fillStyle = 'rgba(255,255,255,.8)'; g.font = '900 24px Futura, sans-serif'; g.textAlign = 'center'; g.fillText('!', x, y - 14); }
    }
    function drawPebble(n, t) {
      var x = Math.round(n.x), y = Math.round(n.y), b = Math.sin(t * 2 + n.x) * 1.5;
      g.save(); g.translate(x, y);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(0, 0, 18, 4, 0, 0, 7); g.fill();
      px(-16, -30 + b, 32, 30 - b, '#8a8f9a'); px(-16, -30 + b, 32, 5, '#b0b6c2'); px(10, -24 + b, 6, 24, '#6a6f7a');
      px(-14, -36 + b, 20, 7, '#4fae3a'); px(-10, -40 + b, 8, 5, '#6fd04e');
      px(-9, -22 + b, 6, 6, '#fff'); px(3, -22 + b, 6, 6, '#fff'); px(-7, -20 + b, 3, 4, '#111'); px(5, -20 + b, 3, 4, '#111');
      px(-5, -11 + b, 10, 2, '#3a3d45');
      g.restore();
      g.font = '900 15px Futura, "Avenir Next", sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText('PEBBLE', x, y - 48); g.fillStyle = '#d9e2ff'; g.fillText('PEBBLE', x, y - 48);
    }
    function bubbleAt(x, y, txt, a, col) {
      g.save(); g.globalAlpha = a;
      g.font = '800 20px "Avenir Next", "Trebuchet MS", sans-serif';
      var w = Math.min(360, g.measureText(txt).width + 26), lines = wrap(txt, w - 22), h = lines.length * 24 + 14;
      var bx = clamp(x - w / 2, 8, K.SC.W - w - 8), by = y - h - 14;
      g.fillStyle = 'rgba(0,0,0,.35)'; rr(bx + 3, by + 4, w, h, 12); g.fill();
      g.fillStyle = '#fff8ea'; rr(bx, by, w, h, 12); g.fill();
      g.strokeStyle = col || '#2a1a10'; g.lineWidth = 3; g.stroke();
      g.beginPath(); g.moveTo(clamp(x, bx + 14, bx + w - 14) - 8, by + h - 1); g.lineTo(clamp(x, bx + 14, bx + w - 14), by + h + 12); g.lineTo(clamp(x, bx + 14, bx + w - 14) + 8, by + h - 1); g.closePath(); g.fillStyle = '#fff8ea'; g.fill();
      g.fillStyle = '#21140c'; g.textAlign = 'left';
      lines.forEach(function (l, i) { g.fillText(l, bx + 12, by + 28 + i * 24); });
      g.restore();
    }
    function wrap(txt, maxW) {
      var words = txt.split(' '), lines = [], cur = '';
      words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
      if (cur) lines.push(cur); return lines;
    }
    function keycap(x, y, label, w) {
      w = w || 44;
      g.fillStyle = '#1a120c'; rr(x, y + 4, w, 40, 8); g.fill();
      g.fillStyle = '#fff3dc'; rr(x, y, w, 40, 8); g.fill();
      g.fillStyle = '#21140c'; g.font = '900 20px "Avenir Next", sans-serif'; g.textAlign = 'center'; g.fillText(label, x + w / 2, y + 27);
    }

    // ---------------------------------------------------------------- draw
    function draw() {
      var W = K.SC.W, H = K.SC.H, L = R.L, h = R.hero, cx = Math.round(R.camX), cy = Math.round(R.camY), t = R.t, pal = R.pal;
      g.drawImage(R.bake.bg, 0, 0);
      var fo = -(cx * 0.25) % 1200; for (var fx = fo; fx < W; fx += 1200) g.drawImage(R.bake.far, Math.round(fx), 0);
      var mo = -(cx * 0.5) % 1200; for (fx = mo; fx < W; fx += 1200) g.drawImage(R.bake.mid, Math.round(fx), 0);
      g.save(); g.translate(-cx, -cy);
      // Mr. M rail + cart (behind the tiles row line)
      var railY = 3 * T + 30;
      g.fillStyle = 'rgba(40,30,24,.85)'; g.fillRect(cx, railY, W, 6); g.fillStyle = 'rgba(150,120,90,.5)'; g.fillRect(cx, railY, W, 2);
      for (var rx0 = Math.floor(cx / 60) * 60; rx0 < cx + W; rx0 += 60) { g.fillStyle = 'rgba(60,40,28,.8)'; g.fillRect(rx0, railY - 4, 8, 14); }
      // torches
      L.torches.forEach(function (tc) {
        if (tc.x < cx - 100 || tc.x > cx + W + 100) return;
        var ty = (L.gtop[Math.min(L.COLS - 1, Math.floor(tc.x / T))] || ROWS) * T - T * 2.3; if (ty > (ROWS - 2) * T) ty = (ROWS - 5) * T;
        var fl = 0.8 + Math.sin(t * 9 + tc.ph) * 0.1 + Math.sin(t * 23 + tc.ph) * 0.06;
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = fl; g.drawImage(glowSpr, tc.x - 100, ty - 110); g.restore();
        px(tc.x - 3, ty - 6, 6, 22, '#6b4026'); px(tc.x - 5, ty - 14, 10, 9, '#ffb43d'); px(tc.x - 3, ty - 19 - fl * 3, 6, 7, '#ffe27a');
      });
      // tiles
      g.imageSmoothingEnabled = false;
      var c0 = Math.max(0, Math.floor(cx / T)), c1 = Math.min(L.COLS - 1, Math.ceil((cx + W) / T));
      var r0 = Math.max(0, Math.floor(cy / T)), r1 = Math.min(ROWS - 1, Math.ceil((cy + H) / T));
      var B = BG[pal] || BG.stone;
      if (cy < 0) {
        for (var ur = Math.floor(cy / T); ur < 0; ur++) for (var uc = c0; uc <= c1; uc++) g.drawImage(K.blockTex(pal, (uc * 7 + ur * 13 + 400) % 4, null), uc * T, ur * T, T, T);
        g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(cx, cy, W, -cy);
      }
      for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) {
        var v = L.grid[r * L.COLS + c]; if (!v) continue;
        var X = c * T, Y = r * T, vv = (c * 7 + r * 13) % 4;
        if (v === 3) {
          g.drawImage(K.blockTex(pal, vv, '#ffd23d'), X, Y, T, T);
          g.fillStyle = 'rgba(255,210,61,' + (0.12 + Math.sin(t * 4 + r) * 0.08) + ')'; g.fillRect(X, Y, T, T);
          g.strokeStyle = 'rgba(20,10,5,.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(X + 8, Y + 4); g.lineTo(X + 22, Y + 22); g.lineTo(X + 14, Y + 40); g.stroke();
          continue;
        }
        g.drawImage(K.blockTex(pal, vv, v === 1 && (c * 31 + r * 17) % 23 === 0 ? B[4] : null), X, Y, T, T);
        if (v === 2) { g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(X, Y, T, T); if (r === 1 || !tileAt(L, c, r + 1)) { px(X + 10, Y + T, 8, 8, shade(B[2], -0.3)); px(X + 30, Y + T, 6, 12, shade(B[2], -0.3)); } }
        if (v === 4) { var tw = (Math.sin(t * 3) + 1) / 2; if (tw > 0.85) { g.fillStyle = '#e8fdff'; g.fillRect(X + 30, Y + 10, 4, 4); g.fillRect(X + 26, Y + 14, 12, 2); } }
        if (v === 1 && !tileAt(L, c, r - 1)) {
          px(X, Y, T, 7, B[3]); px(X, Y + 7, T, 3, B[4]);
          for (var k = 0; k < 4; k++) if ((c * 5 + k * 3) % 4 !== 0) px(X + k * 12 + 2, Y + 10, 5, 4 + ((c + k) % 3) * 3, B[4]);
          if (pal === 'topsoil' && (c % 5 === 0)) { px(X + 16, Y - 8, 3, 8, '#5fbf3a'); px(X + 13, Y - 10, 9, 4, '#ff6e9a'); }
          if (pal === 'crystal' && (c % 6 === 0)) { g.fillStyle = '#c58bff'; g.beginPath(); g.moveTo(X + 20, Y - 18); g.lineTo(X + 27, Y); g.lineTo(X + 13, Y); g.fill(); }
          if (pal === 'stone' && (c % 7 === 0)) { px(X + 18, Y - 7, 10, 7, '#c9b48a'); px(X + 16, Y - 10, 14, 4, '#e07a5a'); }
        }
      }
      g.imageSmoothingEnabled = true;
      // lava in pits
      if (R.o.lava) L.lava.forEach(function (lc) { var X = lc * T; if (X < cx - T || X > cx + W) return; g.fillStyle = '#ff5a2a'; g.fillRect(X, (ROWS - 1) * T + 8 + Math.sin(t * 3 + lc) * 3, T, T); g.fillStyle = '#ffd23d'; g.fillRect(X + ((t * 40 + lc * 13) % T), (ROWS - 1) * T + 10, 6, 3); });
      // drill site sign
      var wx = L.wallX, wgy = L.gtop[L.wallC - 1] * T;
      px(wx - 130, wgy - 96, 10, 96, '#6b4026');
      g.fillStyle = '#3a2416'; rr(wx - 196, wgy - 150, 150, 62, 8); g.fill(); g.fillStyle = '#ffb43d'; rr(wx - 192, wgy - 146, 142, 54, 6); g.fill();
      g.fillStyle = '#21140c'; g.font = '900 20px Futura, "Avenir Next", sans-serif'; g.textAlign = 'center'; g.fillText('DRILL SITE', wx - 121, wgy - 124); g.font = '900 16px Futura, sans-serif'; g.fillText(R.o.boss ? 'THE CORE ⛏' : 'BLAST IT ⛏', wx - 121, wgy - 104);
      var ab = Math.sin(R.sign * 6) * 8;
      g.fillStyle = '#ffe066'; g.beginPath(); g.moveTo(wx - 40 + ab, wgy - 60); g.lineTo(wx - 12 + ab, wgy - 40); g.lineTo(wx - 40 + ab, wgy - 20); g.closePath(); g.fill(); g.fillRect(wx - 70 + ab, wgy - 48, 32, 16);
      // checkpoints
      L.cps.forEach(function (cp) {
        if (cp.start) return;
        px(cp.x - 3, cp.y - 70, 6, 70, '#6b4026'); px(cp.x - 12, cp.y - 92, 24, 24, cp.on ? '#ffd23d' : '#5a4636'); px(cp.x - 8, cp.y - 88, 16, 16, cp.on ? '#fff6b0' : '#2a1f18');
        if (cp.on) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6 + Math.sin(t * 5) * 0.1; g.drawImage(glowSpr, cp.x - 70, cp.y - 150, 140, 140); g.restore(); }
      });
      // ores
      L.ores.forEach(function (o) {
        if (o.got || o.x < cx - 40 || o.x > cx + W + 40) return;
        var yy = o.y + Math.sin(t * 3 + o.ph + o.x * 0.01) * 4;
        if (o.big) { g.fillStyle = '#c58bff'; g.beginPath(); g.moveTo(o.x, yy - 20); g.lineTo(o.x + 12, yy); g.lineTo(o.x, yy + 14); g.lineTo(o.x - 12, yy); g.closePath(); g.fill(); g.fillStyle = '#7ee8ff'; g.fillRect(o.x - 3, yy - 12, 6, 14); g.fillStyle = '#fff'; g.fillRect(o.x - 6, yy - 8, 3, 6); }
        else { var sp = Math.abs(Math.sin(t * 4 + o.x)); px(o.x - 8, yy - 8, 16, 16, '#c98a18'); px(o.x - 6, yy - 6, 12, 12, '#ffd23d'); px(o.x - 4, yy - 4, 4, 4, sp > 0.7 ? '#fff' : '#fff3a6'); }
      });
      // NPCs
      L.npcs.forEach(function (n) { if (n.x > cx - 60 && n.x < cx + W + 60) drawPebble(n, t); });
      // enemies
      L.ents.forEach(function (e) {
        var ex = e.t === 'bat' ? e.x : e.x; if (ex < cx - 80 || ex > cx + W + 80) return;
        if (e.t === 'glump') drawGlump(e, t); else if (e.t === 'bat') drawBat(e, t); else drawRock(e);
      });
      // PQ decoy beacon and "?" over distracted enemies
      if (R.decoy > 0) {
        var pu = 0.5 + 0.5 * Math.sin(t * 8);
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; g.drawImage(glowSpr, R.dcx - 90, R.dcy - 90, 180, 180); g.restore();
        g.fillStyle = '#5de0ff'; g.beginPath(); g.ellipse(R.dcx, R.dcy, 20 + pu * 3, 8, 0, 0, 7); g.fill(); g.fillStyle = '#e8fbff'; g.beginPath(); g.ellipse(R.dcx, R.dcy - 8, 10, 8, 0, 0, 7); g.fill();
        g.fillStyle = '#ffd23d'; g.font = '900 28px Futura, sans-serif'; g.textAlign = 'center';
        L.ents.forEach(function (e) { if (e.alive !== false && (e.t === 'glump' || e.t === 'bat') && e.x > cx - 80 && e.x < cx + W + 80) g.fillText('?', e.x, e.y - (e.t === 'bat' ? 34 : 46)); });
      }
      // Mr. M cart
      var M = R.mr; if (M.x > cx - 120 && M.x < cx + W + 120) drawMr(M.x, railY + 2, t, R.done && M.won === 'mr');
      // Rolf follows
      var tr = R.trail[0] || { x: h.x, y: h.y, f: 1 };
      var rolfX = tr.x - tr.f * 40, rolfY = Math.min(tr.y, h.y + 200);
      drawRolf(rolfX, rolfY, h.x >= rolfX ? 1 : -1, Math.abs(h.vx) > 30, t);
      // hero
      if (!(h.inv > 0 && Math.floor(t * 18) % 2)) drawHero(h.x, h.y, { face: h.face, run: h.run, sq: h.sq, mood: h.mood, air: !h.onGround, moving: Math.abs(h.vx) > 30 && h.onGround, blink: h.blinkT < 0, t: t, lamp: true, scale: 1.25 });
      // drill sparks at end
      if (R.done && R.endT < 1.5) { px(h.x + 14, h.y - 30, 24, 10, '#9aa0aa'); g.fillStyle = '#d9dde4'; g.beginPath(); g.moveTo(h.x + 38, h.y - 32); g.lineTo(h.x + 52, h.y - 25); g.lineTo(h.x + 38, h.y - 18); g.fill(); }
      // particles
      R.parts.forEach(function (p) {
        var a = 1 - p.life / p.max; g.globalAlpha = clamp(a * 1.5, 0, 1); g.fillStyle = p.c;
        if (p.t === 'dust') { g.globalAlpha = a * 0.5; g.beginPath(); g.arc(p.x, p.y, p.s * (2 - a), 0, 7); g.fill(); }
        else if (p.t === 'star') { g.fillRect(p.x - p.s / 2, p.y - 1, p.s, 2); g.fillRect(p.x - 1, p.y - p.s / 2, 2, p.s); g.fillRect(p.x - 2, p.y - 2, 4, 4); }
        else g.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      });
      g.globalAlpha = 1;
      R.texts.forEach(function (tx) { g.globalAlpha = clamp(1.6 - tx.t * 1.4, 0, 1); g.font = '900 24px Futura, "Avenir Next", sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(tx.txt, tx.x, tx.y); g.fillStyle = tx.c; g.fillText(tx.txt, tx.x, tx.y); });
      g.globalAlpha = 1;
      g.restore();
      // bubbles (world anchored, drawn in screen space)
      R.bubbles.forEach(function (b) {
        var a = clamp(Math.min(b.t * 6, (b.max - b.t) * 4), 0, 1), bx, by, col;
        if (b.who === 'hero') { bx = h.x; by = h.y - 84; col = '#ff9a1f'; }
        else if (b.who === 'rolf') { bx = rolfX; by = rolfY - 40; col = '#17131a'; }
        else { bx = clamp(M.x, cx + 120, cx + W - 120); by = railY - 76; col = '#3a6cd0'; }
        bubbleAt(bx - cx, by - cy, (b.who === 'mr' ? 'Mr. M: ' : b.who === 'rolf' ? 'Rolf: ' : '') + b.txt, a, col);
      });
      L.npcs.forEach(function (n) { if (n.bub) bubbleAt(n.x - cx, n.y - 58 - cy, n.bub.txt, clamp(Math.min(n.bub.t * 6, (n.bub.max - n.bub.t) * 3), 0, 1), '#6a6f7a'); });
      g.drawImage(R.bake.vig, 0, 0);
      drawUI(W, H);
    }
    function drawUI(W, H) {
      var h = R.hero, L = R.L, top = 78;
      // hearts
      for (var i = 0; i < 3; i++) {
        var x = 18 + i * 40, y = top, on = i < R.hearts, c = on ? '#ff4a5a' : 'rgba(255,255,255,.18)';
        px(x + 4, y, 10, 8, c); px(x + 18, y, 10, 8, c); px(x, y + 4, 32, 12, c); px(x + 4, y + 16, 24, 6, c); px(x + 10, y + 22, 12, 6, c);
        if (on) px(x + 6, y + 3, 5, 5, '#ffc2c8');
      }
      // objective + race bar
      var bw = Math.min(560, W - 380), bx = (W - bw) / 2, by = top + 6;
      g.fillStyle = 'rgba(10,6,4,.75)'; rr(bx - 14, by - 10, bw + 28, 42, 14); g.fill();
      g.fillStyle = 'rgba(255,255,255,.12)'; rr(bx, by + 8, bw, 8, 4); g.fill();
      var ph = clamp(h.x / L.wallX, 0, 1), pm = clamp(R.mr.x / L.wallX, 0, 1);
      g.fillStyle = '#ffb43d'; rr(bx, by + 8, Math.max(8, bw * ph), 8, 4); g.fill();
      px(bx + bw * pm - 4, by + 2, 8, 20, '#9ec0ff'); g.font = '900 15px Futura, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#9ec0ff'; g.fillText('MR. M', clamp(bx + bw * pm, bx + 20, bx + bw - 20), by - 1 + 34);
      g.save(); g.translate(bx + bw * ph, by + 26); g.scale(0.5, 0.5); drawHero(0, 0, { face: 1, mood: 'go', t: R.t }); g.restore();
      g.font = '900 22px Futura, sans-serif'; g.fillStyle = '#ffd57a'; g.fillText('⛏', bx + bw + 2, by + 22);
      g.textAlign = 'left'; g.font = '800 20px "Avenir Next", sans-serif'; g.fillStyle = '#fff3dc';
      g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.8)';
      var obj = R.o.boss ? 'Reach the CORE GATE ➜' : 'Run to the DRILL SITE ➜';
      g.strokeText(obj, 18, top + 56); g.fillText(obj, 18, top + 56);
      // tutorial keycaps
      if (R.tut && R.tutA > 0) {
        g.save(); g.globalAlpha = R.tutA;
        var tw = 940, tx = (W - tw) / 2, ty = 150;
        g.fillStyle = 'rgba(10,6,4,.86)'; rr(tx, ty, tw, 120, 18); g.fill(); g.strokeStyle = '#ffb43d'; g.lineWidth = 3; g.stroke();
        keycap(tx + 24, ty + 18, '←'); keycap(tx + 74, ty + 18, '→');
        g.fillStyle = '#fff3dc'; g.font = '800 20px "Avenir Next", sans-serif'; g.textAlign = 'center'; g.fillText('or', tx + 141, ty + 44);
        keycap(tx + 164, ty + 18, 'A'); keycap(tx + 214, ty + 18, 'D');
        g.fillStyle = '#ffd57a'; g.font = '900 22px Futura, sans-serif'; g.textAlign = 'center'; g.fillText('RUN', tx + 141, ty + 96);
        keycap(tx + 300, ty + 18, 'SPACE', 140);
        g.fillStyle = '#ffd57a'; g.textAlign = 'center'; g.fillText('JUMP', tx + 370, ty + 88); g.font = '700 17px "Avenir Next", sans-serif'; g.fillStyle = '#ffe2b0'; g.fillText('hold for higher', tx + 370, ty + 110);
        g.textAlign = 'left'; g.font = '800 20px "Avenir Next", sans-serif';
        g.fillStyle = '#c8ff9a'; g.fillText('🟩 Land on Glumps to send them home', tx + 480, ty + 40);
        g.fillStyle = '#ffd57a'; g.fillText('🟨 Grab ore · rocks shake before they drop', tx + 480, ty + 70);
        g.fillStyle = '#9ec0ff'; g.fillText('🛒 Beat Mr. M\'s cart to the drill site!', tx + 480, ty + 100);
        g.restore();
      }
    }

    // ---------------------------------------------------------------- frame hook
    function frame(dt, ctx) {
      g = ctx;
      if (!R) return;
      if (!K.paused()) update(dt);
      if (R) draw();
    }
    function drawTitle(ctx, t) {
      g = ctx; var W = K.SC.W, H = K.SC.H;
      var x = W * 0.09, y = Math.min(H - 30, Math.max(200, -K.SC.camY - 4));
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x + 10, y + 2, 90, 10, 0, 0, 7); g.fill();
      drawRolf(x - 70, y, 1, false, t);
      drawHero(x, y, { face: 1, scale: 1.6, mood: Math.floor(t / 3) % 3 === 2 ? 'happy' : 'go', t: t, blink: (t % 3.3) < 0.12, lamp: false });
    }

    return {
      start: start, abort: abort, frame: frame, drawTitle: drawTitle,
      drawHero: function (ctx, x, y, o) { var keep = g; g = ctx; drawHero(x, y, o); g = keep; },
      active: function () { return !!(R && R.active); },
      state: function () { if (!R) return { active: false }; var h = R.hero; return { active: R.active, x: Math.round(h.x), y: Math.round(h.y), vx: Math.round(h.vx), onGround: h.onGround, hearts: R.hearts, wallX: R.L.wallX, mrX: Math.round(R.mr.x), gems: R.gems, stomps: R.stomps, secret: R.L.secret ? { x: R.L.secret.c * T + T / 2, hits: R.L.secret.hits } : null, done: R.done, ahead: (function () { var c = Math.floor(h.x / T), n = Math.floor((h.x + 40) / T); return R.L.gtop[n] >= ROWS || R.L.gtop[n] < R.L.gtop[c] ? 'jump' : ''; })() }; },
      warp: function (x) { if (!R) return false; var L = R.L, c = Math.floor(x / T); while (c < L.COLS - 1 && L.gtop[c] >= ROWS) c++; R.hero.x = c * T + T / 2; R.hero.y = L.gtop[c] * T - 1; R.hero.vy = 0; return true; }
    };
  };
})();
