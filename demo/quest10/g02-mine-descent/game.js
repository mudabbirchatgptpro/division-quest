/* Deep Mine Descent (g02-mine-descent). Plain Canvas 2D scene + DOM console. */
(function () {
  'use strict';
  var GAME_ID = 'g02-mine-descent';
  var MD = window.MD, fmt = MD.fmt, ansStr = MD.ansStr;
  var $ = function (s) { return document.querySelector(s); };
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function tween(ms, fn) {
    return new Promise(function (r) {
      var t0 = Date.now();
      (function tick() { var f = Math.min(1, (Date.now() - t0) / ms); fn(f); if (f < 1) setTimeout(tick, 16); else r(); })();
    });
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  // =====================================================================
  // AUDIO (WebAudio synth only)
  // =====================================================================
  var AU = {
    ctx: null, muted: lsGet('pq10:mute') === '1', mode: 'mine', step: 0, nextT: 0,
    init: function () {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      try { this.ctx = new C(); } catch (e) { this.ctx = null; return; }
      var c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.8; this.master.connect(c.destination);
      this.sfx = c.createGain(); this.sfx.gain.value = 0.75; this.sfx.connect(this.master);
      this.music = c.createGain(); this.music.gain.value = 0.2; this.music.connect(this.master);
      var dl = c.createDelay(1); dl.delayTime.value = 0.29; var fb = c.createGain(); fb.gain.value = 0.32; var wet = c.createGain(); wet.gain.value = 0.3;
      this.music.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(this.master);
      var len = c.sampleRate; var b = c.createBuffer(1, len, c.sampleRate); var d = b.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.nbuf = b;
      this.nextT = c.currentTime + 0.1;
      var self = this; setInterval(function () { self.sched(); }, 60);
    },
    setMute: function (m) { this.muted = m; lsSet('pq10:mute', m ? '1' : '0'); if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05); },
    tone: function (f, dur, o) {
      if (!this.ctx) return; o = o || {}; var c = this.ctx, t = c.currentTime + (o.when || 0);
      var os = c.createOscillator(), g = c.createGain();
      os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t);
      if (o.slide) os.frequency.exponentialRampToValueAtTime(o.slide, t + dur);
      var v = o.vol == null ? 0.25 : o.vol;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      os.connect(g); g.connect(o.dest || this.sfx); os.start(t); os.stop(t + dur + 0.05);
    },
    noise: function (dur, o) {
      if (!this.ctx) return; o = o || {}; var c = this.ctx, t = c.currentTime + (o.when || 0);
      var s = c.createBufferSource(); s.buffer = this.nbuf; var f = c.createBiquadFilter(); f.type = o.ft || 'bandpass'; f.frequency.setValueAtTime(o.freq || 800, t);
      if (o.slide) f.frequency.exponentialRampToValueAtTime(o.slide, t + dur); f.Q.value = o.q || 1;
      var g = c.createGain(); var v = o.vol == null ? 0.2 : o.vol; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(o.dest || this.sfx); s.start(t); s.stop(t + dur + 0.05);
    },
    play: function (n, x) {
      if (!this.ctx) return; var T = this;
      switch (n) {
        case 'hover': T.tone(1200, 0.03, { type: 'square', vol: 0.025 }); break;
        case 'key': T.tone(520 + (x || 0) * 45, 0.05, { type: 'square', vol: 0.05 }); break;
        case 'drill': T.noise(0.38, { freq: 380, slide: 110, vol: 0.35, q: 2 }); T.tone(72, 0.32, { type: 'sawtooth', vol: 0.12, slide: 55 }); break;
        case 'clunk': T.tone(110, 0.25, { vol: 0.5, slide: 40 }); T.noise(0.16, { ft: 'lowpass', freq: 900, vol: 0.3 }); break;
        case 'good': T.tone(660, 0.12, { type: 'triangle', vol: 0.22 }); T.tone(990, 0.18, { type: 'triangle', vol: 0.22, when: 0.08 }); break;
        case 'wrong': T.tone(240, 0.28, { type: 'triangle', vol: 0.18, slide: 170 }); break;
        case 'coin':
          var arp = { common: [1318], rare: [988, 1318, 1568], epic: [784, 988, 1318, 1568, 1976], legendary: [523, 659, 784, 1046, 1318, 1568, 2093] }[x || 'common'];
          arp.forEach(function (f, i) { T.tone(f, 0.22, { type: i % 2 ? 'triangle' : 'sine', vol: 0.16, when: i * 0.06 }); });
          if (x === 'legendary') { [261, 329, 392].forEach(function (f) { T.tone(f, 1.4, { type: 'triangle', vol: 0.12, attack: 0.1 }); }); }
          break;
        case 'sonar': [0, 0.28, 0.56].forEach(function (w, i) { T.tone(1250, 0.55, { vol: 0.2 / (i + 1), when: w }); T.tone(1875, 0.4, { vol: 0.06 / (i + 1), when: w }); }); break;
        case 'zap': T.tone(1500, 0.28, { type: 'sawtooth', vol: 0.12, slide: 180 }); T.noise(0.25, { ft: 'highpass', freq: 3000, vol: 0.15 }); break;
        case 'roar': T.tone(70, 0.9, { type: 'sawtooth', vol: 0.18, slide: 45, attack: 0.08 }); T.noise(0.9, { ft: 'lowpass', freq: 500, slide: 150, vol: 0.35 }); break;
        case 'meow': T.tone(680, 0.16, { type: 'triangle', vol: 0.18, slide: 1100 }); T.tone(1100, 0.24, { type: 'triangle', vol: 0.16, slide: 600, when: 0.15 }); break;
        case 'whoosh': T.noise(0.5, { freq: 300, slide: 3000, vol: 0.25, q: 0.8 }); break;
        case 'fanfare': [523, 659, 784, 1046].forEach(function (f, i) { T.tone(f, i === 3 ? 0.7 : 0.18, { type: 'square', vol: 0.09, when: i * 0.13 }); T.tone(f / 2, i === 3 ? 0.7 : 0.18, { type: 'triangle', vol: 0.12, when: i * 0.13 }); }); break;
        case 'chip': T.tone(2400, 0.08, { type: 'square', vol: 0.06 }); T.noise(0.08, { ft: 'highpass', freq: 4000, vol: 0.12 }); break;
        case 'break': T.noise(0.6, { ft: 'lowpass', freq: 1200, slide: 100, vol: 0.5 }); T.tone(60, 0.6, { vol: 0.5, slide: 30 }); break;
      }
    },
    sched: function () {
      if (!this.ctx) return; var c = this.ctx;
      var boss = this.mode === 'boss';
      var spb = 60 / (boss ? 132 : 100) / 4;
      while (this.nextT < c.currentTime + 0.25) { this.beat(this.step, this.nextT, boss); this.nextT += spb; this.step = (this.step + 1) % 32; }
    },
    beat: function (s, t, boss) {
      var c = this.ctx, M = this.music, T = this;
      var w = t - c.currentTime; if (w < 0) w = 0;
      if (s % 8 === 0) { T.tone(boss ? 60 : 55, 0.22, { vol: 0.5, slide: 35, when: w, dest: M }); }
      if (s % 8 === 4) { T.noise(0.07, { ft: 'highpass', freq: 5000, vol: 0.18, when: w, dest: M }); T.tone(boss ? 1480 : 1760, 0.09, { type: 'triangle', vol: 0.07, when: w, dest: M }); }
      if (boss && s % 2 === 1) T.noise(0.03, { ft: 'highpass', freq: 8000, vol: 0.05, when: w, dest: M });
      var bassA = [73.4, 0, 0, 73.4, 0, 0, 87.3, 0, 98, 0, 0, 87.3, 0, 0, 65.4, 0];
      var bassB = [73.4, 0, 73.4, 0, 77.8, 0, 73.4, 0, 65.4, 0, 69.3, 0, 73.4, 0, 98, 0];
      var bn = (boss ? bassB : bassA)[s % 16];
      if (bn) T.tone(bn, boss ? 0.16 : 0.26, { type: 'sawtooth', vol: 0.09, when: w, dest: M });
      var melA = [293.7, 0, 349.2, 0, 392, 0, 440, 0, 0, 0, 523.3, 0, 440, 0, 0, 0, 392, 0, 349.2, 0, 293.7, 0, 0, 0, 349.2, 0, 329.6, 0, 293.7, 0, 0, 0];
      var melB = [293.7, 311.1, 0, 293.7, 0, 440, 0, 415.3, 0, 0, 293.7, 0, 349.2, 0, 311.1, 0, 293.7, 0, 0, 220, 0, 233.1, 0, 0, 293.7, 0, 349.2, 0, 440, 0, 415.3, 0];
      var mn = (boss ? melB : melA)[s];
      if (mn) T.tone(mn, 0.2, { type: 'triangle', vol: 0.07, when: w, dest: M });
    }
  };

  // =====================================================================
  // STATE
  // =====================================================================
  var RULES = {
    start: { name: 'Pick the First Chunk', cls: 'est', text: 'Start with the <b>fewest front digits the divisor fits into</b>. 32 does not fit in 4, but it fits in <b>45</b>, so 4,512 ÷ 32 starts with 45. The first quotient digit goes <b>above the last digit</b> of that chunk.', short: 'Use the fewest front digits the divisor fits into.' },
    dmsb: { name: 'The DMSB Loop', cls: '', text: '<b>Divide → Multiply → Subtract → Bring down.</b> Then loop again until there is nothing left to bring down. What is left is the remainder.', short: 'Divide, Multiply, Subtract, Bring down. Repeat.' },
    est: { name: 'Estimate the Digit', cls: 'est', text: 'Round the divisor to the nearest ten (47 → 50) and divide. If digit × divisor is <b>too big</b>, go down 1. If what is left is <b>still ≥ the divisor</b>, go up 1.', short: 'Round the divisor to tens, then fix up or down.' },
    check: { name: 'Sonar Check', cls: 'check', text: '<b>quotient × divisor + remainder = dividend.</b> If it matches, your answer is right. If it does not, something slipped.', short: 'quotient × divisor + remainder = dividend' },
    zero: { name: 'Zero Holds the Place', cls: 'zero', text: 'If the divisor <b>does not fit</b>, write <b>0</b> in the quotient, then bring down. Every bring-down needs a quotient digit.', short: 'Divisor does not fit? Write 0, then bring down.' },
    crate: { name: 'Remainder Crates', cls: 'crate', text: 'Read what the question asks. <b>DROP</b> it (only full groups count), <b>ROUND UP</b> (everyone needs a spot), or the <b>REMAINDER IS THE ANSWER</b> (how many are left over).', short: 'Drop it, round up, or the remainder is the answer.' }
  };
  var REVIEW_RULES = {
    decimal: { name: 'Decimal Places (review)', cls: 'dec', text: 'Multiply like whole numbers. Then count decimal places in <b>BOTH</b> factors. The answer gets that many places. (0.3 × 0.2 = 0.06)' },
    convert: { name: 'Convert by Dividing (review)', cls: 'dec', text: 'Small unit → big unit: <b>divide</b> by how many small units fit in one big unit. (1,440 min ÷ 60 = 24 h)' }
  };
  var RULE_ORDER = ['est', 'start', 'dmsb', 'check', 'zero', 'crate'];
  var RULES_TOTAL = RULE_ORDER.length;

  var UPGRADES = [
    { id: 'dark', icon: '🌌', name: 'Dark Energy Aura', desc: 'A swirling purple aura. Double gems on every correct step and better loot luck.', dark: true },
    { id: 'bit', icon: '💠', name: 'Diamond Drill Bit', desc: 'Drills 15 m per correct step instead of 10.' },
    { id: 'rolf', icon: '🐈‍⬛', name: 'Rolf the Mine Cat', desc: 'Rolf rides along. He sniffs out cave pockets: every 0 you place drops a RARE gem.' },
    { id: 'sonar', icon: '📡', name: 'Sonar Booster', desc: 'Sonar checks pay x3 depth instead of x2.' },
    { id: 'turbo', icon: '⚙️', name: 'Turbo Pistons', desc: 'Streak bonus every 4 in a row (not 5), worth +40 m.' },
    { id: 'lantern', icon: '🏮', name: 'Estimator Lantern', desc: 'Shows the rounded divisor on every Divide step.' },
    { id: 'magnet', icon: '🧲', name: 'Ore Magnet', desc: 'Every loot drop rolls twice and keeps the better one.' }
  ];

  var S;
  function freshState() {
    S = {
      gems: 0, depth: 0, tutor: 0, tutorSteps: 0, streak: 0, best: 0, correct: 0, answered: 0,
      upgrades: [], loot: { common: 0, rare: 0, epic: 0, legendary: 0 }, trophies: [],
      rules: {}, unlocked: [], stage: -1, secretFound: false, secretPending: false, secretDone: false,
      used: {}, praiseCool: 0, tutorPenalty: 0, bag: [], leader: 0, boss: false, bossHP: 100, bossDmg: 5, startT: Date.now(), finished: false, sonarUses: 0, busted: 0
    };
    RULE_ORDER.concat(['decimal', 'convert']).forEach(function (r) { S.rules[r] = { r: 0, w: 0 }; });
  }
  freshState();
  function has(u) { return S.upgrades.indexOf(u) >= 0; }

  // Item pools
  var POOLS = {};
  MD.items.forEach(function (it) { (POOLS[it.pool] = POOLS[it.pool] || []).push(it); });
  Object.keys(POOLS).forEach(function (k) { if (k !== 'secret') POOLS[k] = shuffle(POOLS[k]); });
  function draw(pool) {
    var list = POOLS[pool];
    for (var i = 0; i < list.length; i++) if (!S.used[list[i].id]) { S.used[list[i].id] = 1; return list[i]; }
    var it = list[Math.floor(Math.random() * list.length)]; return it;
  }

  // =====================================================================
  // SCENE (canvas)
  // =====================================================================
  var cv = $('#scene'), g = cv.getContext('2d');
  var LH = 44;
  var PAL = {
    topsoil: { name: 'topsoil', cols: ['#6b4226', '#5e3a22', '#74492a', '#553420'], speck: '#8a5a36', deco: 'roots' },
    stone: { name: 'stone', cols: ['#4a4a58', '#424250', '#52525f', '#3c3c49'], speck: '#6a6a7c', deco: 'fossil' },
    granite: { name: 'granite', cols: ['#5a3a44', '#4e323b', '#64414b', '#472d35'], speck: '#9a6c78', deco: 'pockets' },
    crystal: { name: 'crystal', cols: ['#2c2048', '#261c40', '#33264f', '#211838'], speck: '#5a4a8a', deco: 'crystals' },
    core: { name: 'core', cols: ['#3a1410', '#30100c', '#441812', '#2a0d09'], speck: '#8a3018', deco: 'lava' }
  };
  var SC = {
    W: 0, H: 0, dpr: 1, t: 0, camY: -300, rigLayer: 0, rigY: 0, rigVisY: 0, spin: 0, spinV: 1, shake: 0, flash: 0, flashCol: '#fff',
    layers: [], pal: PAL.topsoil, mode: 'title', ghostY: 0, ghostVisY: 0, parts: [], ui: [], squash: 0, panelOn: false,
    worm: { rise: 0, hit: 0, frozen: 0, sleep: 0, sink: 0, hx: 0, hy: 0, laugh: 0 }, zap: 0, secret: null, sonarRing: 0, hover: false, bossT: 0, embers: []
  };
  function sceneW() { return SC.panelOn ? Math.max(360, SC.W - $('#panel').offsetWidth - 24) : SC.W; }
  function rigX() { return SC.mode === 'boss' ? sceneW() * 0.7 : SC.mode === 'title' ? SC.W * 0.85 : sceneW() * 0.6; }
  function ghostX() { return sceneW() * 0.2; }
  function resize() {
    SC.dpr = Math.min(2, window.devicePixelRatio || 1); SC.W = window.innerWidth; SC.H = window.innerHeight;
    cv.width = SC.W * SC.dpr; cv.height = SC.H * SC.dpr; g.setTransform(SC.dpr, 0, 0, SC.dpr, 0, 0);
  }
  window.addEventListener('resize', resize); resize();

  // Minecraft-style block textures (pre-rendered, 11x11 "pixels" of 4px each)
  var BT = {}, NCOL = 64;
  function blockTex(palName, v, ore) {
    var key = palName + '|' + v + '|' + (ore || '');
    if (BT[key]) return BT[key];
    var c = document.createElement('canvas'); c.width = c.height = LH; var x = c.getContext('2d');
    var P = PAL[palName], cols = P.cols, seed = 0;
    for (var q = 0; q < key.length; q++) seed = (seed * 31 + key.charCodeAt(q)) | 0;
    function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
    for (var i = 0; i < 11; i++) for (var j = 0; j < 11; j++) {
      var r = rnd(); x.fillStyle = r < 0.08 ? P.speck : cols[Math.floor(rnd() * cols.length)];
      x.fillRect(i * 4, j * 4, 4, 4);
    }
    if (ore) {
      for (var k = 0; k < 3; k++) {
        var cx = 1 + Math.floor(rnd() * 8), cy = 1 + Math.floor(rnd() * 8);
        [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1]].forEach(function (d, n) {
          if (n > 3 && rnd() < 0.5) return;
          x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect((cx + d[0]) * 4 + 1, (cy + d[1]) * 4 + 1, 4, 4);
          x.fillStyle = ore; x.fillRect((cx + d[0]) * 4, (cy + d[1]) * 4, 4, 4);
        });
        x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(cx * 4, cy * 4, 2, 2);
      }
    }
    x.fillStyle = 'rgba(255,255,255,.13)'; x.fillRect(0, 0, LH, 2); x.fillRect(0, 0, 2, LH);
    x.fillStyle = 'rgba(0,0,0,.38)'; x.fillRect(0, LH - 3, LH, 3); x.fillRect(LH - 3, 0, 3, LH);
    BT[key] = c; return c;
  }
  function makeLayer(i, pal) {
    var cells = [], deco = [];
    var oreCols = pal.name === 'crystal' ? ['#c58bff', '#7ee8ff', '#ff7ad9'] : pal.name === 'core' ? ['#ff7a2a', '#ffd23d'] : pal.name === 'topsoil' ? ['#ffb43d', '#d9e2ff', '#38e3c0'] : ['#38e3c0', '#ffb43d', '#6fb6ff', '#ff6e6e'];
    for (var k = 0; k < NCOL; k++) cells.push({ v: Math.floor(Math.random() * 4), ore: Math.random() < 0.09 ? pick(oreCols) : null });
    if (pal.deco === 'roots' && i < 6) for (k = 0; k < 4; k++) deco.push({ t: 'root', x: Math.random(), l: 10 + Math.random() * 26 });
    if (pal.deco === 'crystals' && Math.random() < 0.5) deco.push({ t: 'crystal', x: Math.random(), y: LH * Math.random(), h: 12 + Math.random() * 18, c: pick(oreCols) });
    if (pal.deco === 'lava' && Math.random() < 0.5) deco.push({ t: 'lava', x: Math.random(), w: 0.1 + Math.random() * 0.2 });
    return { cells: cells, deco: deco, pal: pal.name, col: pal.cols[0] };
  }
  function ensureLayers(n) { while (SC.layers.length < n) SC.layers.push(makeLayer(SC.layers.length, SC.pal)); }
  function setPalette(name) {
    SC.pal = PAL[name];
    var keep = SC.rigLayer + 1;
    SC.layers.length = Math.min(SC.layers.length, keep);
    ensureLayers(keep + 40);
  }
  ensureLayers(60);

  // Particles
  function burst(x, y, n, o) {
    for (var i = 0; i < n; i++) {
      var a = (o.ang != null ? o.ang : -Math.PI / 2) + rand(-1, 1) * (o.spread || Math.PI);
      var sp = rand(o.min || 80, o.max || 320);
      SC.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rand(0.5, 1) * (o.life || 1), s: rand(o.smin || 3, o.smax || 8), c: o.cols ? pick(o.cols) : o.col || '#fff', g: o.g == null ? 900 : o.g, rot: Math.random() * 6, vr: rand(-8, 8), t: o.type || 'chunk', world: o.world !== false });
    }
  }
  function floatText(x, y, txt, col, size) { SC.parts.push({ x: x, y: y, vx: 0, vy: -60, life: 0, max: 1.2, s: size || 24, c: col || '#ffd57a', g: 0, t: 'text', txt: txt, world: false }); }

  function screenToWorldY(y) { return y + SC.camY; }

  function gemFly(fromX, fromY, rarity, n, onArrive) {
    var tgt = $('#statGems').getBoundingClientRect();
    var tx = tgt.left + 30, ty = tgt.top + tgt.height / 2;
    var col = { common: '#ffb46a', rare: '#6fb6ff', epic: '#b98bff', legendary: '#fff07a' }[rarity];
    for (var i = 0; i < n; i++) {
      SC.ui.push({ x: fromX + rand(-20, 20), y: fromY + rand(-20, 20), sx: fromX, sy: fromY, tx: tx, ty: ty, t: -i * 0.06, d: 0.75 + Math.random() * 0.25, c: col, s: rarity === 'legendary' ? 12 : rarity === 'epic' ? 10 : 8, cb: i === n - 1 ? onArrive : null, arc: rand(-180, -60) });
    }
  }

  function drawRig(x, y, o) {
    o = o || {};
    g.save(); g.translate(x, y);
    var sq = o.ghost ? 0 : SC.squash;
    g.scale(1 + sq * 0.12, 1 - sq * 0.12);
    if (o.alpha != null) g.globalAlpha = o.alpha;
    var k = o.scale || 1; g.scale(k, k);
    var bob = o.ghost ? Math.sin(SC.t * 3) * 1.5 : 0;
    g.translate(0, bob);
    // aura
    if (o.aura) {
      var rg = g.createRadialGradient(0, -70, 10, 0, -70, 120);
      rg.addColorStop(0, 'rgba(164,107,255,0.55)'); rg.addColorStop(1, 'rgba(80,20,160,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(0, -70, 120, 0, Math.PI * 2); g.fill();
      for (var a = 0; a < 6; a++) {
        var an = SC.t * 2 + a * Math.PI / 3; g.fillStyle = 'rgba(200,160,255,0.85)';
        g.beginPath(); g.arc(Math.cos(an) * 84, -70 + Math.sin(an) * 50, 3 + Math.sin(SC.t * 5 + a) * 1.5, 0, Math.PI * 2); g.fill();
      }
    }
    // headlamp beam
    if (!o.ghost) {
      var lg = g.createLinearGradient(40, -60, 170, 40);
      lg.addColorStop(0, 'rgba(255,230,150,0.35)'); lg.addColorStop(1, 'rgba(255,230,150,0)');
      g.fillStyle = lg; g.beginPath(); g.moveTo(52, -64); g.lineTo(190, 20); g.lineTo(120, 70); g.closePath(); g.fill();
    }
    // pistons
    g.fillStyle = o.ghost ? '#7aa0d8' : '#8b8f99';
    g.fillRect(-58, -50, 10, 36); g.fillRect(48, -50, 10, 36);
    // drill bit
    g.save(); g.beginPath(); g.moveTo(-34, -48); g.lineTo(34, -48); g.lineTo(0, 0); g.closePath();
    var bg = g.createLinearGradient(-34, 0, 34, 0);
    if (o.ghost) { bg.addColorStop(0, '#6f8fd0'); bg.addColorStop(1, '#a8c4ff'); }
    else if (has('bit')) { bg.addColorStop(0, '#5fd8ff'); bg.addColorStop(0.5, '#e6fbff'); bg.addColorStop(1, '#3aa8e0'); }
    else { bg.addColorStop(0, '#7d828c'); bg.addColorStop(0.5, '#d9dde4'); bg.addColorStop(1, '#6b707a'); }
    g.fillStyle = bg; g.fill(); g.clip();
    g.strokeStyle = o.ghost ? 'rgba(40,60,120,.5)' : 'rgba(40,40,50,.55)'; g.lineWidth = 5;
    var off = (SC.spin * (o.ghost ? 0.5 : 1)) % 18;
    for (var s = -80; s < 80; s += 18) { g.beginPath(); g.moveTo(s + off - 30, -48); g.lineTo(s + off + 10, 0); g.stroke(); }
    g.restore();
    // body
    var bx = -62, by = -128, bw = 124, bh = 82;
    g.fillStyle = o.ghost ? '#4a6cb0' : '#2a1a10'; roundRect(bx - 3, by - 3, bw + 6, bh + 6, 16); g.fill();
    var gb = g.createLinearGradient(0, by, 0, by + bh);
    if (o.ghost) { gb.addColorStop(0, '#a8c4ff'); gb.addColorStop(1, '#5a7cc8'); }
    else { gb.addColorStop(0, '#ffd36a'); gb.addColorStop(0.6, '#f59a2c'); gb.addColorStop(1, '#c76a18'); }
    g.fillStyle = gb; roundRect(bx, by, bw, bh, 14); g.fill();
    // hazard band
    g.save(); roundRect(bx, by + bh - 18, bw, 18, 6); g.clip();
    g.fillStyle = o.ghost ? '#3a5090' : '#222'; g.fillRect(bx, by + bh - 18, bw, 18);
    g.fillStyle = o.ghost ? '#c8d8ff' : '#ffcc33';
    for (var h = -20; h < bw + 20; h += 20) { g.beginPath(); g.moveTo(bx + h, by + bh); g.lineTo(bx + h + 10, by + bh); g.lineTo(bx + h + 20, by + bh - 18); g.lineTo(bx + h + 10, by + bh - 18); g.closePath(); g.fill(); }
    g.restore();
    // cab window
    var wg = g.createLinearGradient(bx + 12, by + 10, bx + 60, by + 50);
    wg.addColorStop(0, o.ghost ? '#e0ecff' : '#bff8ff'); wg.addColorStop(1, o.ghost ? '#7a9ad8' : '#2a8fa8');
    g.fillStyle = '#1a1410'; roundRect(bx + 10, by + 10, 56, 40, 10); g.fill();
    g.fillStyle = wg; roundRect(bx + 13, by + 13, 50, 34, 8); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(bx + 18, by + 17, 6, 22);
    // driver silhouette
    if (o.ghost) {
      g.fillStyle = 'rgba(30,50,100,.6)';
      g.beginPath(); g.arc(bx + 40, by + 32, 9, 0, Math.PI * 2); g.fill(); g.fillRect(bx + 30, by + 38, 20, 10);
    } else {
      // Drillbit himself drives the rig
      g.save(); roundRect(bx + 13, by + 13, 50, 34, 8); g.clip();
      RUN.drawHero(g, bx + 40, by + 62 + Math.sin(SC.t * 3) * 1, { face: 1, scale: 0.78, mood: S.streak >= 3 ? 'happy' : 'go', t: SC.t, blink: (SC.t % 3.1) < 0.12 });
      g.fillStyle = 'rgba(190,248,255,.18)'; g.fillRect(bx + 13, by + 13, 50, 34);
      g.restore();
    }
    // helmet light
    g.fillStyle = o.ghost ? '#fff' : '#fff6b0'; g.beginPath(); g.arc(bx + 40, by + 23, 3, 0, Math.PI * 2); g.fill();
    // headlamp
    g.fillStyle = '#333'; roundRect(48, -72, 18, 16, 4); g.fill();
    g.fillStyle = o.ghost ? '#dfe9ff' : '#fff2a8'; g.beginPath(); g.arc(60, -64, 6, 0, Math.PI * 2); g.fill();
    // exhaust
    g.fillStyle = o.ghost ? '#4a6cb0' : '#3a3a42'; g.fillRect(36, by - 20, 12, 22);
    // rivets
    g.fillStyle = 'rgba(0,0,0,.35)';
    [[bx + 76, by + 14], [bx + 108, by + 14], [bx + 76, by + 44], [bx + 108, by + 44]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 3, 0, Math.PI * 2); g.fill(); });
    // Rolf
    if (o.cat) drawCat(bx + 92, by - 4);
    if (o.lantern) { g.fillStyle = '#ff5a3a'; roundRect(-74, by + 4, 14, 22, 5); g.fill(); g.fillStyle = 'rgba(255,170,90,.5)'; g.beginPath(); g.arc(-67, by + 15, 16 + Math.sin(SC.t * 6) * 2, 0, Math.PI * 2); g.fill(); }
    // label
    if (o.label) { g.globalAlpha = 1; g.font = '800 30px "Avenir Next", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#cfe0ff'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 4; g.strokeText(o.label, 0, by - 34); g.fillText(o.label, 0, by - 34); }
    g.restore();
  }
  function drawCat(x, y) {
    var blink = (SC.t % 4) < 0.12;
    g.save(); g.translate(x, y);
    g.fillStyle = '#17131a';
    g.beginPath(); g.ellipse(0, -14, 20, 15, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(-17, -20); g.lineTo(-13, -38); g.lineTo(-4, -26); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(17, -20); g.lineTo(13, -38); g.lineTo(4, -26); g.closePath(); g.fill();
    g.fillStyle = '#ffd23d';
    if (blink) { g.fillRect(-11, -16, 8, 2); g.fillRect(3, -16, 8, 2); }
    else { g.beginPath(); g.ellipse(-7, -16, 4.5, 5.5, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(7, -16, 4.5, 5.5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#111'; g.fillRect(-8, -20, 2, 8); g.fillRect(6, -20, 2, 8); }
    g.fillStyle = '#ff9ab0'; g.beginPath(); g.moveTo(-2, -9); g.lineTo(2, -9); g.lineTo(0, -7); g.fill();
    g.strokeStyle = '#17131a'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(18, -8); g.quadraticCurveTo(34, -10 + Math.sin(SC.t * 3) * 6, 30, -28); g.stroke();
    g.restore();
  }
  function roundRect(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function star(x, y, r, a) { g.save(); g.translate(x, y); g.rotate(a || 0); g.beginPath(); for (var i = 0; i < 8; i++) { var rr = i % 2 ? r * 0.28 : r; var an = i * Math.PI / 4; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } g.closePath(); g.fill(); g.restore(); }

  function drawSky(sw) {
    var y0 = -SC.camY; // screen y of surface
    if (y0 <= 0) return;
    var sg = g.createLinearGradient(0, y0 - SC.H, 0, y0);
    sg.addColorStop(0, '#1b1036'); sg.addColorStop(0.55, '#5a2a5a'); sg.addColorStop(0.85, '#e0703a'); sg.addColorStop(1, '#ffb46a');
    g.fillStyle = sg; g.fillRect(0, 0, SC.W, y0);
    g.fillStyle = 'rgba(255,255,255,.8)';
    for (var i = 0; i < 40; i++) { var sx = (i * 137.5) % SC.W, sy = y0 - SC.H + ((i * 71) % (SC.H * 0.6)); if (sy < y0 - 120) { g.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(SC.t + i)); g.fillRect(sx, sy, 2, 2); } }
    g.globalAlpha = 1;
    // sun
    g.fillStyle = 'rgba(255,200,120,.9)'; g.beginPath(); g.arc(sw * 0.82, y0 - 40, 46, 0, Math.PI * 2); g.fill();
    // mountains
    g.fillStyle = '#3a1f3a'; g.beginPath(); g.moveTo(0, y0);
    for (var x = 0; x <= SC.W; x += 60) g.lineTo(x, y0 - 70 - Math.abs(Math.sin(x * 0.011)) * 110 - Math.sin(x * 0.03) * 20);
    g.lineTo(SC.W, y0); g.fill();
    g.fillStyle = '#26142a'; g.beginPath(); g.moveTo(0, y0);
    for (x = 0; x <= SC.W; x += 40) g.lineTo(x, y0 - 30 - Math.abs(Math.sin(x * 0.02 + 1)) * 50);
    g.lineTo(SC.W, y0); g.fill();
    // derrick at surface
    var rx = rigX();
    g.strokeStyle = '#2a1a10'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(rx - 70, y0); g.lineTo(rx - 10, y0 - 170); g.lineTo(rx + 50, y0); g.moveTo(rx - 50, y0 - 60); g.lineTo(rx + 30, y0 - 60); g.moveTo(rx - 30, y0 - 115); g.lineTo(rx + 10, y0 - 115); g.stroke();
    g.fillStyle = '#ff5a3a'; g.beginPath(); g.arc(rx - 10, y0 - 174, 6 + Math.sin(SC.t * 4) * 1.5, 0, Math.PI * 2); g.fill();
  }

  function drawMine() {
    var sw = sceneW();
    var first = Math.max(0, Math.floor(SC.camY / LH)), last = Math.ceil((SC.camY + SC.H) / LH) + 1;
    ensureLayers(last + 2);
    drawSky(sw);
    var rx = rigX(), gx = ghostX();
    for (var i = first; i <= last; i++) {
      var L = SC.layers[i]; if (!L) continue;
      var y = i * LH - SC.camY;
      for (var k = 0; k * LH < SC.W && k < NCOL; k++) { var ce = L.cells[k]; g.drawImage(blockTex(L.pal, ce.v, ce.ore), k * LH, y); }
      for (k = 0; k < L.deco.length; k++) {
        var d = L.deco[k], dx = d.x * SC.W;
        if (d.t === 'root') { g.strokeStyle = '#3b2414'; g.lineWidth = 3; g.beginPath(); g.moveTo(dx, y); g.quadraticCurveTo(dx + 8, y + d.l / 2, dx - 4, y + d.l); g.stroke(); }
        if (d.t === 'crystal') { g.fillStyle = d.c; g.globalAlpha = 0.75 + Math.sin(SC.t * 2 + dx) * 0.2; g.beginPath(); g.moveTo(dx, y + d.y - d.h); g.lineTo(dx + 6, y + d.y); g.lineTo(dx - 6, y + d.y); g.closePath(); g.fill(); g.globalAlpha = 1; }
        if (d.t === 'lava') { g.fillStyle = 'rgba(255,90,30,' + (0.35 + Math.sin(SC.t * 2 + dx) * 0.15) + ')'; g.fillRect(dx, y + LH * 0.45, d.w * SC.W, 4); }
      }
    }
    // surface grass
    var gy = -SC.camY;
    if (gy > -20 && gy < SC.H) { g.fillStyle = '#3f8a3a'; g.fillRect(0, gy - 6, SC.W, 10); g.fillStyle = '#62b04e'; for (var gx2 = 0; gx2 < SC.W; gx2 += 14) g.fillRect(gx2, gy - 10 - (gx2 % 3) * 2, 4, 8); }
    // ghost shaft
    var gTop = -SC.camY, gBot = SC.ghostVisY - SC.camY - 20;
    if (gBot > gTop) {
      g.fillStyle = 'rgba(10,14,30,.55)'; g.fillRect(gx - 34, Math.max(gTop, -10), 68, gBot - Math.max(gTop, -10));
      g.fillStyle = 'rgba(120,160,255,.18)'; g.fillRect(gx - 36, Math.max(gTop, -10), 3, gBot - Math.max(gTop, -10)); g.fillRect(gx + 33, Math.max(gTop, -10), 3, gBot - Math.max(gTop, -10));
    }
    // parker shaft
    var top = -SC.camY, bot = SC.rigVisY - SC.camY - 30;
    if (bot > top) {
      var st = Math.max(top, -10);
      var shg = g.createLinearGradient(rx - 64, 0, rx + 64, 0);
      shg.addColorStop(0, '#0d0807'); shg.addColorStop(0.15, '#1e1410'); shg.addColorStop(0.85, '#1e1410'); shg.addColorStop(1, '#0d0807');
      g.fillStyle = shg; g.fillRect(rx - 64, st, 128, bot - st);
      for (var b = Math.max(0, Math.floor(SC.camY / (LH * 3))); b * LH * 3 < SC.rigVisY - 40; b++) {
        var by = b * LH * 3 - SC.camY; if (by < -40 || by > SC.H) continue;
        g.fillStyle = '#5a3a22'; g.fillRect(rx - 66, by, 132, 8); g.fillStyle = '#3a2414'; g.fillRect(rx - 66, by + 8, 132, 2);
        var ph2 = Math.min(LH * 3, bot - by); if (ph2 > 0) { g.fillStyle = '#4a2f1c'; g.fillRect(rx - 66, by, 10, ph2); g.fillRect(rx + 56, by, 10, ph2); }
        if (b % 2 === 1) { var lgw = g.createRadialGradient(rx - 50, by + 22, 2, rx - 50, by + 22, 50); lgw.addColorStop(0, 'rgba(255,190,90,.55)'); lgw.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = lgw; g.beginPath(); g.arc(rx - 50, by + 22, 50, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(rx - 50, by + 22, 5, 0, Math.PI * 2); g.fill(); }
      }
      // cable
      g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); g.moveTo(rx, st); g.lineTo(rx, SC.rigVisY - SC.camY - 130); g.stroke();
    }
    drawSecret();
    // ghost rig
    if (SC.mode !== 'title') drawRig(gx, SC.ghostVisY - SC.camY, { ghost: true, alpha: 0.75, scale: 0.6, label: 'Mr. M' });
    drawRig(rx, SC.rigVisY - SC.camY, { aura: has('dark'), cat: has('rolf'), lantern: has('lantern') });
    // depth fog
    var deep = clamp(SC.camY / 4000, 0, 0.45);
    var vg = g.createRadialGradient(rx, SC.H * 0.5, 120, rx, SC.H * 0.5, Math.max(SC.W, SC.H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (0.35 + deep) + ')');
    g.fillStyle = vg; g.fillRect(0, 0, SC.W, SC.H);
  }

  function drawSecret() {
    var s = SC.secret; if (!s || s.gone) return;
    var x = s.x, y = s.layer * LH + LH / 2 - SC.camY;
    if (y < -40 || y > SC.H + 40) return;
    // crack
    g.strokeStyle = 'rgba(20,10,10,.8)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x - 8, y - 6); g.lineTo(x - 2, y); g.lineTo(x - 6, y + 7); g.moveTo(x + 2, y - 2); g.lineTo(x + 9, y + 4); g.stroke();
    if (s.clicks > 0) { g.strokeStyle = 'rgba(126,232,255,.8)'; g.lineWidth = 2; for (var i = 0; i < s.clicks * 3; i++) { var a = i * 2.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * (10 + s.clicks * 6), y + Math.sin(a) * (8 + s.clicks * 5)); g.stroke(); } }
    if (s.open) {
      var og = g.createRadialGradient(x, y, 4, x, y, 60); og.addColorStop(0, 'rgba(200,250,255,.95)'); og.addColorStop(1, 'rgba(126,232,255,0)');
      g.fillStyle = og; g.beginPath(); g.arc(x, y, 60, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8fdff'; star(x, y, 16 + Math.sin(SC.t * 4) * 3, SC.t);
      return;
    }
    var ph = (SC.t % 2.4);
    var a2 = ph < 1.1 ? Math.sin(ph / 1.1 * Math.PI) : 0;
    if (a2 > 0) { var tg = g.createRadialGradient(x, y, 2, x, y, 34); tg.addColorStop(0, 'rgba(200,250,255,' + (a2 * 0.55) + ')'); tg.addColorStop(1, 'rgba(126,232,255,0)'); g.fillStyle = tg; g.beginPath(); g.arc(x, y, 34, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(230,252,255,' + (0.4 + a2 * 0.6) + ')';
    star(x, y, 6 + a2 * 13, ph * 1.5);
    if (SC.hover) { g.strokeStyle = 'rgba(126,232,255,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 18, 0, Math.PI * 2); g.stroke(); }
  }

  function drawBoss() {
    var sw = sceneW(), H = SC.H, W = SC.worm;
    var bgr = g.createRadialGradient(sw * 0.45, H * 0.75, 50, sw * 0.45, H * 0.6, Math.max(sw, H));
    bgr.addColorStop(0, '#6a1e0e'); bgr.addColorStop(0.5, '#2a0c08'); bgr.addColorStop(1, '#0c0403');
    g.fillStyle = bgr; g.fillRect(0, 0, SC.W, H);
    // pillars
    g.fillStyle = 'rgba(0,0,0,.35)';
    [0.08, 0.32, 0.9].forEach(function (p, i) { g.beginPath(); g.moveTo(sw * p - 40, H); g.lineTo(sw * p - 20, 0); g.lineTo(sw * p + 25, 0); g.lineTo(sw * p + 50, H); g.fill(); });
    // stalactites
    g.fillStyle = '#1a0806';
    for (var x = 0; x < SC.W; x += 46) { var h = 40 + ((x * 31) % 70); g.beginPath(); g.moveTo(x, 60); g.lineTo(x + 23, 60 + h); g.lineTo(x + 46, 60); g.fill(); }
    g.fillRect(0, 0, SC.W, 62);
    // embers
    if (Math.random() < 0.5) SC.embers.push({ x: Math.random() * sw, y: H + 10, vy: rand(-40, -90), l: 0, c: pick(['#ff8a3a', '#ffd23d', '#ff5a2a']) });
    for (var i = SC.embers.length - 1; i >= 0; i--) { var e = SC.embers[i]; e.l += 1 / 60; e.y += e.vy / 60; e.x += Math.sin(SC.t * 2 + i) * 0.4; if (e.l > 6) { SC.embers.splice(i, 1); continue; } g.fillStyle = e.c; g.globalAlpha = Math.max(0, 1 - e.l / 6); g.fillRect(e.x, e.y, 3, 3); }
    g.globalAlpha = 1;
    // worm
    drawWorm(sw);
    // lava
    var ly = H - 70;
    var lgd = g.createLinearGradient(0, ly - 30, 0, H); lgd.addColorStop(0, '#ffd23d'); lgd.addColorStop(0.3, '#ff7a1a'); lgd.addColorStop(1, '#a2210a');
    g.fillStyle = lgd; g.beginPath(); g.moveTo(0, H);
    for (x = 0; x <= SC.W; x += 16) g.lineTo(x, ly + Math.sin(x * 0.02 + SC.t * 2) * 7 + Math.sin(x * 0.05 - SC.t * 3) * 4);
    g.lineTo(SC.W, H); g.fill();
    var glow = g.createLinearGradient(0, ly - 160, 0, ly); glow.addColorStop(0, 'rgba(255,120,40,0)'); glow.addColorStop(1, 'rgba(255,120,40,.35)');
    g.fillStyle = glow; g.fillRect(0, ly - 160, SC.W, 160);
    // rig hovering
    var rx = rigX(), ry = H * 0.44 + Math.sin(SC.t * 2) * 8;
    SC.bossRig = { x: rx, y: ry };
    drawRig(rx, ry, { aura: has('dark'), cat: has('rolf'), lantern: has('lantern') });
    // zap
    if (SC.zap > 0) {
      g.strokeStyle = 'rgba(160,240,255,' + clamp(SC.zap * 3, 0, 1) + ')'; g.lineWidth = 6; g.shadowColor = '#7ee8ff'; g.shadowBlur = 20;
      g.beginPath(); g.moveTo(rx, ry); var steps = 9;
      for (var z = 1; z <= steps; z++) { var f = z / steps; g.lineTo(rx + (W.hx - rx) * f + (z < steps ? rand(-16, 16) : 0), ry + (W.hy - ry) * f + (z < steps ? rand(-16, 16) : 0)); }
      g.stroke(); g.shadowBlur = 0;
    }
    if (SC.sonarRing > 0) {
      var rr = (1 - SC.sonarRing) * 600;
      g.strokeStyle = 'rgba(126,232,255,' + SC.sonarRing + ')'; g.lineWidth = 5;
      g.beginPath(); g.arc(rx, ry, rr, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(rx, ry, rr * 0.6, 0, Math.PI * 2); g.stroke();
    }
  }
  function drawWorm(sw) {
    var W = SC.worm, H = SC.H;
    if (W.rise <= 0) return;
    var baseX = sw * 0.22, baseY = H + 60;
    var headX = sw * 0.36, headY = H * 0.5 + (1 - W.rise) * H * 0.6 + W.sink * H * 0.7;
    var shakeX = W.hit > 0 ? Math.sin(SC.t * 80) * 8 * W.hit : 0;
    var segs = 16;
    var pts = [];
    for (var i = 0; i <= segs; i++) {
      var s = i / segs; // 0 tail(base) .. 1 head
      var cx = baseX + (headX - baseX) * s + Math.sin(s * Math.PI) * -sw * 0.14;
      var cy = baseY + (headY - baseY) * s;
      var wig = W.sleep > 0.5 || W.frozen > 0.5 ? 0 : Math.sin(SC.t * 2.5 - s * 7) * 16 * s;
      pts.push([cx + wig + shakeX * s, cy]);
    }
    for (i = 0; i < segs; i++) {
      var p = pts[i], r = 30 + (i / segs) * 34;
      g.fillStyle = '#2a1410'; g.beginPath(); g.arc(p[0], p[1], r + 4, 0, Math.PI * 2); g.fill();
      var gr = g.createRadialGradient(p[0] - r * 0.3, p[1] - r * 0.3, 4, p[0], p[1], r);
      gr.addColorStop(0, '#9a6a5a'); gr.addColorStop(1, '#5a3028');
      g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1], r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,120,40,' + (0.5 + Math.sin(SC.t * 3 + i) * 0.3) + ')'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(p[0] - r * 0.5, p[1] - r * 0.1); g.lineTo(p[0], p[1] + r * 0.2); g.lineTo(p[0] + r * 0.4, p[1] - r * 0.3); g.stroke();
    }
    var hx = pts[segs][0], hy = pts[segs][1]; W.hx = hx; W.hy = hy;
    var R = 78;
    g.save(); g.translate(hx, hy);
    var sq = W.hit > 0 ? 1 + W.hit * 0.15 : 1; g.scale(sq, 2 - sq);
    g.fillStyle = '#2a1410'; g.beginPath(); g.arc(0, 0, R + 5, 0, Math.PI * 2); g.fill();
    var hg = g.createRadialGradient(-20, -24, 8, 0, 0, R); hg.addColorStop(0, '#b07a66'); hg.addColorStop(1, '#5e3229');
    g.fillStyle = hg; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
    // horns (rock spikes)
    g.fillStyle = '#3a1e18'; [-1, 1].forEach(function (sd) { g.beginPath(); g.moveTo(sd * 40, -58); g.lineTo(sd * 62, -104); g.lineTo(sd * 66, -50); g.fill(); });
    var asleep = W.sleep > 0.3;
    // eyes
    var rb = SC.bossRig || { x: hx + 200, y: hy - 100 };
    var ang = Math.atan2(rb.y - hy, rb.x - hx);
    [-1, 1].forEach(function (sd) {
      var ex = sd * 28, ey = -14;
      if (asleep) { g.strokeStyle = '#1a0a08'; g.lineWidth = 5; g.beginPath(); g.arc(ex, ey, 14, 0.2, Math.PI - 0.2); g.stroke(); return; }
      g.fillStyle = '#fff6e6'; g.beginPath(); g.arc(ex, ey, 20, 0, Math.PI * 2); g.fill();
      g.fillStyle = W.frozen > 0.3 ? '#3aa8e0' : '#ff5a1a'; g.beginPath(); g.arc(ex + Math.cos(ang) * 8, ey + Math.sin(ang) * 8, 10, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.arc(ex + Math.cos(ang) * 9, ey + Math.sin(ang) * 9, 5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#1a0a08'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(ex - sd * 18, ey - 30 - (W.laugh > 0 ? 6 : 0)); g.lineTo(ex + sd * 14, ey - 22); g.stroke();
    });
    // mouth
    g.fillStyle = '#1a0806';
    if (asleep) { g.beginPath(); g.ellipse(0, 34, 12, 8, 0, 0, Math.PI * 2); g.fill(); }
    else if (W.laugh > 0) { g.beginPath(); g.arc(0, 26, 30, 0, Math.PI); g.fill(); g.fillStyle = '#e8d6c0'; for (var t = -24; t <= 18; t += 14) { g.beginPath(); g.moveTo(t, 26); g.lineTo(t + 6, 36); g.lineTo(t + 12, 26); g.fill(); } }
    else { g.beginPath(); g.moveTo(-30, 40); g.quadraticCurveTo(0, 22, 30, 40); g.lineTo(26, 46); g.quadraticCurveTo(0, 32, -26, 46); g.fill(); }
    // frozen overlay
    if (W.frozen > 0) {
      g.globalAlpha = W.frozen * 0.55; g.fillStyle = '#9ff0ff'; g.beginPath(); g.arc(0, 0, R + 6, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      g.fillStyle = 'rgba(230,252,255,' + W.frozen + ')';
      for (var c = 0; c < 6; c++) { var a = c * 1.05 + 0.3; g.save(); g.rotate(a); g.beginPath(); g.moveTo(R - 10, -8); g.lineTo(R + 24, 0); g.lineTo(R - 10, 8); g.fill(); g.restore(); }
    }
    if (W.hit > 0) { g.globalAlpha = W.hit * 0.6; g.fillStyle = '#c8f8ff'; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
    g.restore();
    if (asleep && Math.random() < 0.03) SC.parts.push({ x: hx + 60, y: hy - 70, vx: 30, vy: -50, life: 0, max: 2, s: 34, c: '#e6f6ff', g: 0, t: 'text', txt: 'Z', world: false });
  }

  function updateParts(dt) {
    for (var i = SC.parts.length - 1; i >= 0; i--) {
      var p = SC.parts[i]; p.life += dt; if (p.life > p.max) { SC.parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.t !== 'text') { p.vx *= 0.99; }
    }
    for (i = SC.ui.length - 1; i >= 0; i--) {
      var u = SC.ui[i]; u.t += dt; if (u.t < 0) continue;
      var f = clamp(u.t / u.d, 0, 1), e = f * f * (3 - 2 * f);
      u.x = u.sx + (u.tx - u.sx) * e; u.y = u.sy + (u.ty - u.sy) * e + Math.sin(f * Math.PI) * u.arc;
      if (f >= 1) { if (u.cb) u.cb(); SC.ui.splice(i, 1); }
    }
  }
  function drawParts() {
    for (var i = 0; i < SC.parts.length; i++) {
      var p = SC.parts[i], a = 1 - p.life / p.max;
      var x = p.x, y = p.world ? p.y - SC.camY : p.y;
      g.globalAlpha = clamp(a * 1.4, 0, 1);
      if (p.t === 'text') { g.font = '900 ' + p.s + 'px Futura, "Avenir Next", sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(p.txt, x, y); g.fillStyle = p.c; g.fillText(p.txt, x, y); continue; }
      g.fillStyle = p.c;
      if (p.t === 'spark') { g.fillRect(x - p.s / 2, y - p.s / 2, p.s, p.s); continue; }
      if (p.t === 'dust') { g.globalAlpha = a * 0.5; g.beginPath(); g.arc(x, y, p.s * (2 - a), 0, Math.PI * 2); g.fill(); continue; }
      if (p.t === 'gem') { star(x, y, p.s, p.rot); continue; }
      g.save(); g.translate(x, y); g.rotate(p.rot); g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.8); g.restore();
    }
    g.globalAlpha = 1;
    for (i = 0; i < SC.ui.length; i++) {
      var u = SC.ui[i]; if (u.t < 0) continue;
      g.fillStyle = u.c; g.shadowColor = u.c; g.shadowBlur = 12; star(u.x, u.y, u.s, SC.t * 6); g.shadowBlur = 0;
    }
  }

  var last = performance.now(), hitStop = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (hitStop > 0) { hitStop -= dt; dt *= 0.05; }
    SC.t += dt;
    SC.spin += dt * 60 * SC.spinV; SC.spinV += (1.2 - SC.spinV) * dt * 3;
    SC.squash *= Math.pow(0.002, dt);
    SC.rigY = SC.rigLayer * LH + 4;
    SC.rigVisY += (SC.rigY - SC.rigVisY) * Math.min(1, dt * 7);
    if (SC.mode === 'mine' && S.stage >= 0) SC.ghostY = SC.rigY + clamp((S.tutor - S.depth) / 12, -5, 5) * LH;
    SC.ghostVisY += (SC.ghostY - SC.ghostVisY) * Math.min(1, dt * 3);
    if (SC.secret && !SC.secret.open) { SC.secret.layer = SC.rigLayer + 2; SC.secret.x = Math.max(ghostX() + 80, rigX() - 150); }
    var target = SC.mode === 'title' ? -SC.H * 0.62 : SC.rigVisY - SC.H * 0.5;
    SC.camY += (target - SC.camY) * Math.min(1, dt * 4);
    SC.zap = Math.max(0, SC.zap - dt); SC.sonarRing = Math.max(0, SC.sonarRing - dt * 0.8);
    var W = SC.worm; W.hit = Math.max(0, W.hit - dt * 2.5); W.laugh = Math.max(0, W.laugh - dt);
    updateParts(dt);
    g.save();
    if (SC.shake > 0) { SC.shake = Math.max(0, SC.shake - dt * 30); g.translate(rand(-1, 1) * SC.shake, rand(-1, 1) * SC.shake); }
    g.clearRect(-20, -20, SC.W + 40, SC.H + 40);
    if (SC.mode === 'run') RUN.frame(dt, g);
    else if (SC.mode === 'boss') drawBoss();
    else { drawMine(); if (SC.mode === 'title') RUN.drawTitle(g, SC.t); }
    drawParts();
    g.restore();
    if (SC.flash > 0) { SC.flash = Math.max(0, SC.flash - dt * 2.5); g.fillStyle = SC.flashCol; g.globalAlpha = SC.flash; g.fillRect(0, 0, SC.W, SC.H); g.globalAlpha = 1; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Secret click detection
  function secretHit(mx, my) {
    var s = SC.secret; if (!s || s.open || SC.mode !== 'mine') return false;
    var y = s.layer * LH + LH / 2 - SC.camY;
    return Math.hypot(mx - s.x, my - y) < 26;
  }
  cv.addEventListener('mousemove', function (e) { var h = secretHit(e.clientX, e.clientY); SC.hover = h; cv.style.cursor = h ? 'pointer' : 'default'; });
  cv.addEventListener('click', function (e) {
    AU.init();
    if (!secretHit(e.clientX, e.clientY)) return;
    var s = SC.secret; s.clicks++;
    var wy = s.layer * LH + LH / 2;
    burst(s.x, wy, 10, { cols: ['#e8fdff', '#7ee8ff', '#9a6c78'], smin: 2, smax: 5, max: 220 });
    AU.play('chip'); SC.shake = 4;
    if (s.clicks >= 3) {
      s.open = true; S.secretFound = true; S.secretPending = true;
      AU.play('break'); SC.flash = 0.7; SC.flashCol = '#c8f8ff'; SC.shake = 12;
      burst(s.x, wy, 40, { cols: ['#e8fdff', '#7ee8ff', '#ffffff'], smin: 3, smax: 8, max: 420 });
      toast('💎 A HIDDEN DIAMOND TUNNEL!', 'legendary', s.x, e.clientY - 40);
      setTimeout(function () { toast('Finish this problem, then explore it!', 'praise', sceneW() / 2, SC.H - 150); }, 900);
    } else {
      toast(s.clicks === 1 ? 'tink...' : 'crack!', '', s.x, e.clientY - 30);
    }
  });

  // =====================================================================
  // UI helpers
  // =====================================================================
  // Toasts live in the scene area only: never over the HUD, the boss bar or the console panel.
  function safeTop() {
    var t = $('#hud').getBoundingClientRect().bottom;
    var bb = $('#bossBar'); if (!bb.classList.contains('hidden')) t = Math.max(t, bb.getBoundingClientRect().bottom);
    return t + 34;
  }
  function toast(txt, cls, x, y) {
    var t = el('div', 'toast ' + (cls || ''), txt);
    var sw = sceneW();
    x = x != null ? x : sw / 2;
    y = y != null ? y : SC.H * 0.3;
    var top = safeTop();
    y = Math.max(top, Math.min(SC.H - 120, y));
    var stackN = 0;
    Array.prototype.forEach.call(document.querySelectorAll('#toastLayer .toast'), function (o) { if (Math.abs(o._bx - x) < 260 && Math.abs(o._by - y) < 90) stackN++; });
    t._bx = x; t._by = y;
    t.style.visibility = 'hidden';
    $('#toastLayer').appendChild(t);
    var w = t.offsetWidth, h = t.offsetHeight;
    var cx = Math.max(w / 2 + 10, Math.min(sw - w / 2 - 10, x));
    var ty = y + stackN * (h + 8);
    if (ty + h > SC.H - 20) ty = Math.max(top, y - stackN * (h + 8));
    t.style.left = cx + 'px'; t.style.top = ty + 'px'; t.style.visibility = '';
    setTimeout(function () { t.remove(); }, cls && cls.indexOf('praise') >= 0 ? 3500 : 1700);
  }
  function sceneToast(txt, cls) { toast(txt, (cls || '') + ' wrap', sceneW() / 2, safeTop()); }
  function banner(a, b, c) {
    var B = $('#banner'); B.innerHTML = '<div class="b1">' + a + '</div><div class="b2">' + b + '</div>' + (c ? '<div class="b3">' + c + '</div>' : '');
    B.classList.remove('show'); void B.offsetWidth; B.classList.add('show');
  }
  function pop(id) { var e = $(id); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  function hud() {
    $('#depthVal').textContent = S.depth; $('#rivalVal').textContent = S.tutor; $('#streakVal').textContent = S.streak;
    $('#ruleCount').textContent = rulesMastered() + '★ / ' + RULES_TOTAL;
  }
  var gemShown = 0;
  function addGems(n, rarity, fromX, fromY) {
    S.gems += n;
    if (fromX == null) { gemShown = S.gems; $('#gemVal').textContent = gemShown; pop('#statGems'); return; }
    gemFly(fromX, fromY, rarity || 'common', Math.min(8, 2 + Math.floor(n / 10)), function () { gemShown = S.gems; $('#gemVal').textContent = gemShown; pop('#statGems'); AU.play('coin', rarity); });
  }
  function rigScreen() {
    if (SC.mode === 'boss' && SC.bossRig) return { x: SC.bossRig.x, y: SC.bossRig.y };
    return { x: rigX(), y: SC.rigVisY - SC.camY };
  }

  // Modals
  var MODAL = null;
  function modal(html, buttons, o) {
    o = o || {};
    return new Promise(function (res) {
      var bd = el('div', 'backdrop'), m = el('div', 'modal ' + (o.cls || ''), html);
      if (o.width) m.style.width = o.width;
      var row = el('div', 'btnrow');
      (buttons || []).forEach(function (b, i) {
        var btn = el('button', 'mbtn ' + (b.alt ? 'alt' : ''), b.label);
        btn.addEventListener('mouseenter', function () { AU.play('hover'); });
        btn.addEventListener('click', function () { close(b.id); });
        row.appendChild(btn);
      });
      if (buttons && buttons.length) m.appendChild(row);
      bd.appendChild(m); $('#modalLayer').appendChild(bd);
      var prev = MODAL;
      function close(id) { if (!bd.parentNode) return; bd.remove(); MODAL = prev; if (o.onClose) o.onClose(); res(id); }
      MODAL = { close: close, el: m, onKey: function (e) {
        if (o.onKey && o.onKey(e)) return;
        if (e.key === 'Enter' && buttons && buttons.length) { e.preventDefault(); var prim = buttons.filter(function (b) { return !b.alt; })[0] || buttons[0]; close(prim.id); }
        if (e.key === 'Escape' && o.esc) close(o.esc);
      } };
      if (o.onOpen) o.onOpen(m, close);
    });
  }
  function closeAllModals() { $('#modalLayer').innerHTML = ''; MODAL = null; }

  // Input
  var INPUT = null;
  document.addEventListener('keydown', function (e) {
    AU.init();
    if (MODAL) { MODAL.onKey(e); return; }
    if (INPUT && INPUT.onKey) INPUT.onKey(e);
  });
  function hov(b) { b.addEventListener('mouseenter', function () { AU.play('hover'); }); return b; }

  var EXP = null; // expected answer of the open prompt (read by automated QA only)
  function askNumber(o) {
    EXP = { kind: 'num', v: o.expect != null ? String(o.expect) : null };
    return new Promise(function (res) {
      var typed = '';
      var C = $('#controls'); C.innerHTML = '';
      var kp = el('div', 'keypad');
      var layout = o.dot ? ['1', '2', '3', '4', '5', '.', '6', '7', '8', '9', '0', '⌫', 'GO'] : ['1', '2', '3', '4', '5', '⌫', '6', '7', '8', '9', '0', 'GO'];
      var keyEls = {};
      layout.forEach(function (k) {
        var b = hov(el('button', 'key' + (k === 'GO' ? ' go' + (o.dot ? ' wide' : '') : '') + (k === '⌫' ? ' back' : ''), k === 'GO' ? (o.goLabel || 'DRILL ⏎') : k));
        if (k === 'GO' && o.dot) b.style.gridColumn = 'span 6';
        b.addEventListener('click', function () { press(k); });
        keyEls[k] = b; kp.appendChild(b);
      });
      C.appendChild(kp);
      function render() { o.render(typed); }
      function flash(k) { var b = keyEls[k]; if (!b) return; b.classList.add('press'); setTimeout(function () { b.classList.remove('press'); }, 90); }
      function press(k) {
        if (fired) return;
        if (k === 'GO') { if (!typed || typed === '.') { o.render(typed, true); AU.play('wrong'); return; } done({ value: typed }); return; }
        if (k === '⌫') { typed = typed.slice(0, -1); AU.play('key', 0); render(); return; }
        if (k === '.' && (!o.dot || typed.indexOf('.') >= 0)) return;
        if (typed.length >= (o.max || 6)) return;
        typed += k; AU.play('key', k === '.' ? 10 : Number(k)); render();
      }
      var fired = false;
      function done(v) { if (fired) return; fired = true; INPUT = null; C.innerHTML = ''; res(v); }
      INPUT = { onKey: function (e) {
        if (/^[0-9]$/.test(e.key)) { press(e.key); flash(e.key); }
        else if (e.key === '.' && o.dot) { press('.'); flash('.'); }
        else if (e.key === 'Backspace') { e.preventDefault(); press('⌫'); flash('⌫'); }
        else if (e.key === 'Enter') { e.preventDefault(); press('GO'); flash('GO'); }
      } };
      render();
    });
  }
  function askChoice(choices, o) {
    o = o || {};
    EXP = { kind: 'choice', i: o.expect != null ? o.expect : null, n: choices.length };
    return new Promise(function (res) {
      var C = $('#controls'); C.innerHTML = '';
      var wrap = el('div', o.verdict ? 'verdict' : 'choices');
      var btns = choices.map(function (c, i) {
        var b = hov(el('button', 'choice ' + (o.cls || ''), '<span class="kn">' + (i + 1) + '</span>' + c));
        b.addEventListener('click', function () { done(i); });
        wrap.appendChild(b); return b;
      });
      C.appendChild(wrap);
      var fired = false;
      function done(i) { if (fired) return; fired = true; INPUT = null; btns.forEach(function (b) { b.style.pointerEvents = 'none'; }); res({ index: i, buttons: btns }); }
      INPUT = { onKey: function (e) { var n = Number(e.key); if (n >= 1 && n <= choices.length) done(n - 1); } };
    });
  }
  function askBring(digit) {
    EXP = { kind: 'bring' };
    return new Promise(function (res) {
      var C = $('#controls'); C.innerHTML = '';
      var b = hov(el('button', 'bringBtn', '⬇ BRING DOWN THE ' + digit + '<small>press B or Enter</small>'));
      b.addEventListener('click', go); C.appendChild(b);
      var fired = false;
      function go() { if (fired) return; fired = true; INPUT = null; C.innerHTML = ''; res(); }
      INPUT = { onKey: function (e) { if (e.key === 'b' || e.key === 'B' || e.key === 'Enter' || e.key === 'ArrowDown' || e.key === ' ') { e.preventDefault(); go(); } } };
    });
  }
  function setPrompt(tag, tagCls, html) { $('#prompt').innerHTML = (tag ? '<span class="tag ' + tagCls + '">' + tag + '</span>' : '') + html; }
  function clearPanel(msg) { setPrompt('', '', msg || ''); setHint(''); $('#work').innerHTML = ''; $('#controls').innerHTML = ''; setLoop(false); }
  function setHint(h) { $('#hint').innerHTML = h || ''; }
  function setLoop(step) {
    var lb = $('#loopBar'); if (step === false) { lb.classList.add('off'); return; }
    lb.classList.remove('off');
    Array.prototype.forEach.call(lb.querySelectorAll('.lp'), function (n) { n.classList.toggle('on', n.getAttribute('data-s') === step); });
  }

  // =====================================================================
  // LONG DIVISION BOARD
  // =====================================================================
  function boardHTML(P, done, o) {
    o = o || {};
    var fs = o.fs || 42, cw = Math.round(fs * 0.68), rh = Math.round(fs * 1.18);
    var n = P.digits.length, dl = String(P.divisor).length, nc = P.cycles.length;
    var X0 = Math.round((dl + 1.0) * cw + 10);
    var allDone = done >= P.steps.length;
    var Wd = X0 + (n + (P.remainder ? 4.6 : 0.6)) * cw + 10;
    var Hd = (2 + 2 * nc) * rh + 12;
    var h = [];
    function cell(col, row, txt, cls) { h.push('<div class="c ' + (cls || '') + '" style="left:' + (X0 + col * cw) + 'px;top:' + (row * rh) + 'px;width:' + cw + 'px;height:' + rh + 'px;line-height:' + rh + 'px;font-size:' + fs + 'px">' + txt + '</div>'); }
    function num(str, endCol, row, cls) { str = String(str); for (var i = 0; i < str.length; i++) cell(endCol - str.length + 1 + i, row, str[i], cls); }
    function box(cls, col0, col1, row, extra) { h.push('<div class="' + cls + '" style="left:' + (X0 + col0 * cw - 4) + 'px;top:' + (row * rh + 2) + 'px;width:' + ((col1 - col0 + 1) * cw + 8) + 'px;height:' + (rh - 4) + 'px;' + (extra || '') + '"></div>'); }
    var active = o.active !== false && !allDone ? P.steps[done] : null;
    // highlight partial on divide step
    if (active && active.t === 'div') {
      var c0 = P.cycles[active.k], ps = String(c0.partial);
      if (active.k === 0) box('hl', 0, P.idx, 1);
      else box('hl', c0.p - ps.length + 1, c0.p, 3 + 2 * (active.k - 1));
    }
    // divisor, bracket, dividend
    num(String(P.divisor), -1.35, 1, '');
    h.push('<div class="bracket" style="left:' + (X0 - cw * 0.3) + 'px;top:' + (rh - 2) + 'px;width:' + (n * cw + cw * 0.5) + 'px;height:' + (rh * 0.95) + 'px"></div>');
    var broughtUpTo = P.idx; // dividend columns used
    for (var i = 0; i < done && i < P.steps.length; i++) if (P.steps[i].t === 'bring') broughtUpTo = P.cycles[P.steps[i].k].p + 1;
    for (var dcol = 0; dcol < n; dcol++) cell(dcol, 1, P.digits[dcol], dcol <= broughtUpTo && done > 0 ? 'used' : '');
    // steps
    for (i = 0; i < P.steps.length; i++) {
      var s = P.steps[i], c = P.cycles[s.k];
      var isDone = i < done, isAct = active && i === done;
      if (!isDone && !isAct) break;
      var fresh = o.fresh === i ? ' land' : '';
      var fixc = o.fix === i ? ' fixc' : '';
      var val = isDone ? String(s.ans) : (o.typed || '');
      var row, endCol, cls;
      if (s.t === 'div') { row = 0; endCol = c.p; cls = 'q' + (s.ans === 0 && isDone ? ' zero' : ''); }
      else if (s.t === 'mul') { row = 2 + 2 * s.k; endCol = c.p; cls = 'mul';
        var wmax = Math.max(String(c.partial).length, isDone ? String(c.prod).length : Math.max(1, val.length));
        if (isDone || isAct) cell(c.p - wmax + 0.15, row, '−', 'minus');
      }
      else if (s.t === 'sub') { row = 3 + 2 * s.k; endCol = c.p; cls = 'sub';
        var pw = String(c.partial).length;
        h.push('<div class="line" style="left:' + (X0 + (c.p - pw + 1) * cw - 4) + 'px;top:' + (row * rh - 2) + 'px;width:' + (pw * cw + 8) + 'px"></div>');
        var nextBrought = i + 1 < done && P.steps[i + 1] && P.steps[i + 1].t === 'bring';
        if (isDone && s.ans === 0 && nextBrought) cls += ' dim';
      }
      else if (s.t === 'bring') {
        row = 3 + 2 * s.k;
        if (isDone) cell(c.p + 1, row, s.ans, 'br' + fresh);
        else {
          box('hl', c.p + 1, c.p + 1, row, 'border-color:#96f05a;background:rgba(150,240,90,.12)');
          h.push('<div class="arrow" style="left:' + (X0 + (c.p + 1) * cw) + 'px;top:' + ((row - 0.9) * rh) + 'px;width:' + cw + 'px;text-align:center;font-size:' + fs + 'px">⬇</div>');
          box('hl', c.p + 1, c.p + 1, 1, 'border-color:#96f05a;background:rgba(150,240,90,.18)');
        }
        continue;
      }
      if (isAct) {
        var L = Math.max(1, val.length);
        h.push('<div class="active ' + s.t + '" style="left:' + (X0 + (endCol - L + 1) * cw - 6) + 'px;top:' + (row * rh + 1) + 'px;width:' + (L * cw + 14) + 'px;height:' + (rh - 2) + 'px;color:' + (s.t === 'div' ? '#ffd57a' : s.t === 'mul' ? '#38e3c0' : '#ff6eaa') + '"><span class="caret"></span></div>');
        if (val) num(val, endCol, row, cls + (o.shake ? ' shake' : ''));
      } else {
        num(val, endCol, row, cls + fresh + fixc);
      }
    }
    if (allDone && P.remainder) h.push('<div class="c rem" style="left:' + (X0 + n * cw + 6) + 'px;top:0;height:' + rh + 'px;line-height:' + rh + 'px;font-size:' + Math.round(fs * 0.8) + 'px;white-space:nowrap;width:auto">R ' + P.remainder + '</div>');
    return { html: h.join(''), w: Wd, h: Hd };
  }
  function mountBoard(container, P, done, o) {
    var b = boardHTML(P, done, o);
    container.innerHTML = '<div class="board" style="width:' + b.w + 'px;height:' + b.h + 'px">' + b.html + '</div>';
    var bd = container.firstChild;
    var aw = container.clientWidth || 500, ah = container.clientHeight || 360;
    var sc = Math.min(1.25, (aw - 10) / b.w, (ah - 6) / b.h);
    bd.style.transform = 'scale(' + sc + ')';
    return bd;
  }

  // =====================================================================
  // RULE CARDS + ANIMATED WORKED EXAMPLES
  // =====================================================================
  function round10(d) { return Math.round(d / 10) * 10; }
  function estLines(p, d) {
    var r = round10(d), e = Math.min(9, Math.floor(p / r)), q = Math.floor(p / d), cur = e;
    var L = [d + ' ≈ ' + r + ' → ' + p + ' ÷ ' + r + ' ≈ <span class="a">' + e + '</span>'];
    while (cur * d > p) { L.push(cur + ' × ' + d + ' = ' + cur * d + ' <span class="x">&gt; ' + p + '</span> → down to ' + (cur - 1)); cur--; }
    while (p - cur * d >= d) { L.push(cur + ' × ' + d + ' = ' + cur * d + ', left ' + (p - cur * d) + ' <span class="x">≥ ' + d + '</span> → up to ' + (cur + 1)); cur++; }
    L.push(q + ' × ' + d + ' = ' + q * d + ' <span class="g">≤ ' + p + ' ✓</span> · ' + p + ' − ' + q * d + ' = ' + (p - q * d) + ' <span class="g">&lt; ' + d + ' ✓</span>');
    return L.join('<br>');
  }
  function divCaption(P, i) {
    var s = P.steps[i], c = P.cycles[s.k], d = P.divisor;
    if (s.t === 'div') {
      if (c.q === 0) return '<b>DIVIDE:</b> How many ' + d + 's fit in ' + c.partial + '? <b style="color:#c6b2ff">NONE!</b> Write <b>0</b> in the quotient. Never skip it.';
      var r = round10(d), est = Math.min(9, Math.floor(c.partial / r));
      var txt = '<b>DIVIDE:</b> How many ' + d + 's in ' + c.partial + '? ' + d + ' ≈ ' + r + ', so about ' + est + '.';
      if (est > c.q) txt += ' ' + est + ' × ' + d + ' = ' + est * d + ', too big, so <b>' + c.q + '</b>.';
      else if (est < c.q) txt += ' Leftover is still ≥ ' + d + ', so go up: <b>' + c.q + '</b>.';
      else txt += ' Write <b>' + c.q + '</b>.';
      return txt;
    }
    if (s.t === 'mul') return '<b>MULTIPLY:</b> ' + c.q + ' × ' + d + ' = <b>' + c.prod + '</b>. Write it under ' + c.partial + '.';
    if (s.t === 'sub') return '<b>SUBTRACT:</b> ' + c.partial + ' − ' + c.prod + ' = <b>' + c.rem + '</b>. ' + c.rem + ' is less than ' + d + ', so the digit was right.';
    var nx = P.cycles[s.k + 1];
    return '<b>BRING DOWN</b> the ' + s.ans + '. Now we have ' + nx.partial + '. Loop again!';
  }
  function boardFrames(dividend, divisor, intro) {
    var P = MD.longDiv(dividend, divisor), fr = [];
    fr.push({ board: P, done: 0, cap: intro });
    for (var i = 0; i < P.steps.length; i++) fr.push({ board: P, done: i + 1, fresh: i, cap: divCaption(P, i) });
    fr.push({ board: P, done: P.steps.length, cap: 'Nothing left to bring down. <b>' + fmt(dividend) + ' ÷ ' + divisor + ' = ' + ansStr(P.quotient, P.remainder) + '</b>' });
    return fr;
  }
  function lineFrames(lines) { return lines.map(function (l, i) { return { lines: lines.slice(0, i + 1).map(function (x) { return x[0]; }), cap: l[1] }; }); }
  var EXAMPLES = {
    dmsb: function () { return boardFrames(864, 24, '864 ÷ 24. 24 does not fit in 8, so start with <b>86</b>.'); },
    est: function () { return lineFrames([
      ['<span class="a">How many 47s fit in 312?</span>', 'Big numbers. Do not guess wildly: estimate.'],
      ['47 ≈ <span class="a">50</span> → 312 ÷ 50 ≈ <span class="a">6</span>', 'Round the divisor to the nearest ten.'],
      ['6 × 47 = 282 <span class="g">≤ 312 ✓</span>', 'Multiply to test it. Not too big.'],
      ['312 − 282 = 30 <span class="g">&lt; 47 ✓</span>', 'Leftover is smaller than 47. So 6 is exactly right.'],
      ['<span class="x">Trap:</span> 47 → 40 gives 7; 7 × 47 = 329 <span class="x">&gt; 312</span>', 'Rounding DOWN can overshoot. Too big? Go down 1.']]); },
    check: function () { return lineFrames([
      ['1,850 ÷ 24 = <span class="a">77 R 2</span>', 'You got an answer. Is it really right?'],
      ['<span class="t">77 × 24</span> = 1,848', 'Sonar step 1: quotient × divisor.'],
      ['1,848 <span class="t">+ 2</span> = 1,850', 'Step 2: add the remainder.'],
      ['1,850 = 1,850 <span class="g">✓ MATCH</span>', 'It matches the dividend. Confirmed!'],
      ['Someone wrote 76 R 2: 76 × 24 + 2 = 1,826 <span class="x">✗</span>', '1,826 is not 1,850, so 76 R 2 is wrong. Sonar catches it.']]); },
    zero: function () { return boardFrames(6240, 30, '6,240 ÷ 30. Sam got 28. Watch for the cave pocket he skipped.'); },
    start: function () { return lineFrames([
      ['4,512 ÷ 32: where do we start?', 'Look at the front digits, one at a time.'],
      ['Does 32 fit in <span class="x">4</span>? No.', 'Too small. Take one more digit.'],
      ['Does 32 fit in <span class="a">45</span>? Yes!', 'Stop at the FEWEST digits that work.'],
      ['First chunk: <span class="g">45</span> → first quotient digit sits above the 5', 'Then run Divide, Multiply, Subtract, Bring down.'],
      ['2,958 ÷ 37: 2? no. 29? no. <span class="g">295</span>', 'Sometimes you need three digits.']]); },
    crate: function () { return lineFrames([
      ['236 students, 28 per bus → 236 ÷ 28 = <span class="a">8 R 12</span>', 'The math is the same. The QUESTION decides the answer.'],
      ['How many buses needed? → <span class="g">ROUND UP → 9</span>', '12 kids still need a ride, so add one more bus.'],
      ['How many FULL buses? → <span class="g">DROP → 8</span>', 'Only complete groups count.'],
      ['How many kids in the last bus? → <span class="g">REMAINDER → 12</span>', 'The leftover IS the answer.']]); },
    decimal: function () { return lineFrames([
      ['0.3 × 0.2 = ?', 'Ignore the points for a second.'],
      ['3 × 2 = <span class="a">6</span>', 'Multiply like whole numbers.'],
      ['1 place + 1 place = <span class="a">2 places</span>', 'Count decimal places in BOTH factors.'],
      ['<span class="g">0.06</span>', 'Give the answer 2 places. Add a zero to hold the spot.']]); },
    convert: function () { return lineFrames([
      ['1,440 minutes = ? hours', 'Small unit to big unit.'],
      ['60 minutes = 1 hour', 'How many small fit in one big?'],
      ['1,440 ÷ 60 = <span class="g">24 hours</span>', 'Divide. Fewer big units than small units.']]); }
  };
  function ruleBox(key) {
    var R = RULES[key] || REVIEW_RULES[key];
    return '<div class="rulebox ' + R.cls + '"><span class="rl">RULE</span>' + R.text + '</div>';
  }
  function playExample(host, frames) {
    var i = 0, timer = null, alive = true;
    host.innerHTML = '<div class="exStage"></div><div class="cap"></div>';
    var st = host.querySelector('.exStage'), cap = host.querySelector('.cap');
    function show() {
      if (!alive || !host.isConnected) return;
      var f = frames[i];
      if (f.board) mountBoard(st, f.board, f.done, { fs: 34, fresh: f.fresh, active: false });
      else st.innerHTML = '<div class="exLines">' + f.lines.map(function (l, k) { return '<div class="' + (k === f.lines.length - 1 ? 'ln' : '') + '">' + l + '</div>'; }).join('') + '</div>';
      cap.innerHTML = f.cap;
      if (i > 0) AU.play('key', i % 10);
      i++;
      if (i < frames.length) timer = setTimeout(show, f.board ? 1150 : 1500);
    }
    host.addEventListener('click', function () { if (i < frames.length) { clearTimeout(timer); show(); } });
    host.title = 'Click to skip ahead';
    show();
    return { replay: function () { clearTimeout(timer); i = 0; show(); }, stop: function () { alive = false; clearTimeout(timer); } };
  }
  function showRuleCard(key, isNew, heading) {
    var R = RULES[key] || REVIEW_RULES[key];
    var ex;
    AU.play('fanfare');
    return modal('<h2><span class="sm">' + (heading || (isNew ? 'NEW RULE CARD UNLOCKED' : 'RULE CARD')) + '</span>' + R.name + '</h2>' + ruleBox(key) + '<div class="example"></div>',
      [{ id: 'replay', label: '↺ Replay example', alt: true, keep: true }, { id: 'ok', label: 'Got it! ⏎' }],
      { onOpen: function (m, close) {
        ex = playExample(m.querySelector('.example'), EXAMPLES[key]());
        var btns = m.querySelectorAll('.mbtn');
        var rb = btns[0].cloneNode(true); btns[0].parentNode.replaceChild(rb, btns[0]);
        rb.addEventListener('click', function () { ex.replay(); });
      }, onClose: function () { ex && ex.stop(); } });
  }
  async function unlockRule(key, heading) {
    if (S.unlocked.indexOf(key) >= 0) return;
    S.unlocked.push(key); hud();
    await showRuleCard(key, true, heading);
    var rs = rigScreen();
    burst(rs.x, rs.y - 80, 24, { cols: ['#ffd57a', '#fff', '#ffb43d'], world: false, g: 300 });
  }
  function openRuleBook() {
    var cards = RULE_ORDER.map(function (k) {
      var R = RULES[k], st = S.rules[k], lock = S.unlocked.indexOf(k) < 0;
      var tot = st.r + st.w, acc = tot ? st.r / tot : 0, stars = ruleStars(k);
      var starH = '<span class="stars">' + [0, 1, 2].map(function (i) { return i < stars ? '★' : '<span class="off">★</span>'; }).join('') + '</span>';
      if (lock) return '<div class="rbcard locked"><h3>🔒 ??? </h3><p>Drill deeper to find this rule card.</p></div>';
      return '<div class="rbcard"><h3>' + R.name + ' ' + starH + '</h3><p>' + R.text + '</p><div class="bar"><div style="width:' + Math.round(Math.min(1, st.r / 4) * Math.min(1, (tot ? acc : 0) / 0.85) * 100) + '%"></div></div><p style="opacity:.75">' + st.r + ' right, ' + st.w + ' slips' + (tot ? ' · ' + Math.round(acc * 100) + '%' : '') + (isMastered(k) ? ' · <b style="color:#6cf08a">MASTERED</b>' : ' · mastery = 4 right at 85%+') + '</p></div>';
    }).join('');
    ['decimal', 'convert'].forEach(function (k) { if (S.unlocked.indexOf(k) >= 0) { var R = REVIEW_RULES[k]; cards += '<div class="rbcard"><h3>' + R.name + '</h3><p>' + R.text + '</p></div>'; } });
    return modal('<h2><span class="sm">YOUR COLLECTION</span>📖 Rule Book</h2><div class="rb">' + cards + '</div>', [{ id: 'x', label: 'Back to drilling ⏎' }], { esc: 'x' });
  }
  // Mastery bar: at least 4 right AND at least 85% accuracy on that rule.
  function ruleStars(k) { var st = S.rules[k]; var s = 0; if (st.r >= 2) s++; if (st.r >= 4 && st.r / (st.r + st.w) >= 0.7) s++; if (isMastered(k)) s++; return s; }
  function isMastered(k) { var st = S.rules[k]; return st.r >= 4 && st.r / (st.r + st.w) >= 0.85; }

  // =====================================================================
  // SCORING, LOOT, PRAISE, FX
  // =====================================================================
  function mark(rule, ok) { if (!S.rules[rule]) return; S.rules[rule][ok ? 'r' : 'w']++; }
  var itemDepth = 0;
  function rightStep(rule, ctx) {
    window.PQ && window.PQ.correct(); mark(rule, true); S.correct++; S.answered++; S.streak++; S.best = Math.max(S.best, S.streak);
    var dm = has('bit') ? 15 : 10; S.depth += dm; itemDepth += dm;
    var n = has('dark') ? 2 : 1;
    var rs = rigScreen();
    addGems(n, 'common', rs.x, rs.y - 60);
    floatText(rs.x + 70, rs.y - 120, '+' + dm + ' m', '#ffd57a', 26);
    AU.play('good');
    var every = has('turbo') ? 4 : 5;
    if (S.streak > 0 && S.streak % every === 0) {
      var bonus = has('turbo') ? 40 : 30; S.depth += bonus; itemDepth += bonus;
      sceneToast('🔥 ' + S.streak + ' CLEAN STEPS IN A ROW! TURBO +' + bonus + ' m', 'epic'); AU.play('whoosh'); SC.spinV = 6;
      burst(rs.x, rs.y, 30, { cols: ['#ff9b5c', '#ffd23d', '#ff5a2a'], world: false, g: 200, type: 'spark', smin: 3, smax: 6 });
    }
    if (Math.random() < 0.06) geode();
    praise(rule, ctx);
    hud(); pop('#statDepth');
  }
  function slip(rule) { mark(rule, false); S.answered++; S.streak = 0; AU.play('wrong'); SC.shake = 8; S.tutor += 12; hud(); pop('#statRival'); leadCheck(); if (S.boss) { SC.worm.laugh = 1.2; } }
  function geode() {
    var rs = rigScreen();
    toast('💥 SURPRISE GEODE! +10 gems', 'rare', rs.x, rs.y - 170);
    burst(rs.x, rs.y, 30, { cols: ['#6fb6ff', '#38e3c0', '#ffffff'], world: false, g: 400, type: 'gem', smin: 4, smax: 9 });
    addGems(10, 'rare', rs.x, rs.y - 40);
  }
  var PRAISE = {
    est: ['You rounded the divisor to a friendly ten before guessing. That is exactly how pros pick the digit.', 'Estimate, then test: that is what beats the too-big trap.', 'Right digit on the first try. Your estimate was sharp.'],
    dmsb: ['You kept the loop going: Divide, Multiply, Subtract, Bring down. No stalling on step two!', 'Clean work. Every layer lines up under the right digit.', 'That subtraction left less than the divisor, which proves your digit was right.'],
    zero: ['You placed the 0 instead of skipping it. That is the trap that catches most kids.', 'Cave pocket sealed! The 0 kept every other digit in its place.'],
    check: ['You checked your answer. That is what real engineers do before they trust a number.', 'Sonar confirmed it. Checking turns "I think" into "I know".'],
    crate: ['You read what the question asked, not just the numbers.', 'Right crate! The remainder meant something different here, and you saw it.']
  };
  function praise(rule, ctx) {
    S.praiseCool--;
    if (S.praiseCool > 0 || Math.random() > 0.3 || !PRAISE[rule]) return;
    S.praiseCool = 4;
    toast(pick(PRAISE[rule]), 'praise', sceneW() / 2, SC.H - 150);
  }
  function rollRarity() {
    var luck = has('dark') ? 1.4 : 1;
    function one() { var r = Math.random() * 100; if (r < 2.5 * luck) return 'legendary'; if (r < 12 * luck) return 'epic'; if (r < 38 * luck) return 'rare'; return 'common'; }
    var a = one(); if (has('magnet')) { var b = one(); var ord = ['common', 'rare', 'epic', 'legendary']; if (ord.indexOf(b) > ord.indexOf(a)) a = b; }
    return a;
  }
  var LOOTN = { common: ['Copper Nugget', 3, '🟠'], rare: ['Sapphire Chunk', 8, '🔷'], epic: ['Amethyst Geode', 20, '🔮'], legendary: ['Star Diamond', 50, '🌟'] };
  function dropLoot(times, forced) {
    var rs = rigScreen();
    for (var i = 0; i < times; i++) {
      (function (i) {
        setTimeout(function () {
          var r = forced || rollRarity(); S.loot[r]++; S.bag.push(r); bagHud();
          var L = LOOTN[r];
          toast((r === 'legendary' ? '🌟 LEGENDARY! ' : r === 'epic' ? '✨ EPIC! ' : r === 'rare' ? 'RARE: ' : '') + L[0] + ' +' + L[1], r, rs.x, rs.y - 190 - i * 44);
          burst(rs.x, rs.y + SC.camY * 0, 18, { cols: [{ common: '#ffb46a', rare: '#6fb6ff', epic: '#b98bff', legendary: '#fff07a' }[r], '#fff'], world: false, g: 500, type: 'gem', smin: 3, smax: 8 });
          addGems(L[1], r, rs.x, rs.y - 40);
          if (r === 'legendary') { SC.flash = 0.6; SC.flashCol = '#fff6b0'; SC.shake = 10; hitStop = 0.15; }
        }, i * 420);
      })(i);
    }
  }
  function drillLayer(big) {
    SC.rigLayer++; ensureLayers(SC.rigLayer + 40);
    var L = SC.layers[SC.rigLayer] || SC.layers[SC.rigLayer - 1];
    var x = rigX(), y = SC.rigLayer * LH;
    SC.spinV = big ? 7 : 4; SC.squash = 1; SC.shake = Math.max(SC.shake, big ? 9 : 5); hitStop = 0.05;
    burst(x - 30, y, 12, { cols: [L.col, PAL[L.pal].speck, '#2a1a10'], ang: -Math.PI * 0.75, spread: 0.7, min: 150, max: 380, smin: 4, smax: 10 });
    burst(x + 30, y, 12, { cols: [L.col, PAL[L.pal].speck, '#2a1a10'], ang: -Math.PI * 0.25, spread: 0.7, min: 150, max: 380, smin: 4, smax: 10 });
    burst(x, y + 10, 8, { col: 'rgba(220,200,170,.6)', type: 'dust', g: -30, min: 20, max: 80, smin: 6, smax: 12, life: 1.2 });
    // Mine any ore block the drill bites into
    var c0 = Math.max(0, Math.floor((x - 64) / LH)), c1 = Math.min(NCOL - 1, Math.floor((x + 64) / LH)), hit = null;
    for (var ci = c0; ci <= c1; ci++) if (L.cells[ci].ore) { hit = L.cells[ci].ore; L.cells[ci].ore = null; }
    if (hit && !S.boss) {
      var sy = y - SC.camY;
      burst(x, sy, 16, { cols: [hit, '#ffffff'], type: 'gem', g: 700, min: 200, max: 420, smin: 4, smax: 8, world: false });
      floatText(x - 90, sy - 40, '⛏ ORE!', hit, 26); AU.play('chip');
      addGems(1, 'common', x, sy);
    }
    AU.play('drill'); setTimeout(function () { AU.play('clunk'); }, 120);
  }
  function bossZap(big) {
    var W = SC.worm; SC.zap = big ? 0.5 : 0.3; W.hit = 1; hitStop = 0.08; SC.shake = big ? 12 : 6;
    burst(W.hx, W.hy, big ? 40 : 18, { cols: ['#c8f8ff', '#7ee8ff', '#ffffff'], world: false, g: 200, type: 'spark', smin: 3, smax: 7 });
    AU.play('zap');
    S.bossHP = Math.max(4, S.bossHP - S.bossDmg * (big ? 3 : 1));
    $('#bossFill').style.width = S.bossHP + '%';
    floatText(W.hx, W.hy - 100, big ? 'FROZEN!' : 'ZAP!', '#bff6ff', big ? 40 : 30);
  }
  function stepFx(big) { if (S.boss) bossZap(big); else drillLayer(big); }
  // Rival race: Mr. M paces you. Clean items keep you ahead, slips let him pass, catching his mistakes costs him for good.
  function tutorAdvance(steps, slips) {
    var lead, sprint = false;
    if (slips > 0) lead = 25 + slips * 20 + rand(0, 25);
    else if (Math.random() < 0.22) { lead = rand(8, 30); sprint = true; }
    else lead = -(25 + rand(0, 45));
    var target = S.depth + lead - S.tutorPenalty;
    var gain = clamp(Math.round(target - S.tutor), steps * 4, steps * 45);
    S.tutor += gain;
    hud(); pop('#statRival');
    if (sprint) floatText(ghostX(), SC.H * 0.5 - 90, 'SHORTCUT!', '#9ec0ff', 26);
    leadCheck();
  }
  // Photo finish: the final verdict reflects the whole run (accuracy + busts), not just the last rock.
  function finalSprint() {
    var acc = S.answered ? S.correct / S.answered : 0;
    var lead = acc >= 0.85 ? -(15 + Math.round(rand(0, 35))) : 10 + Math.round(rand(0, 30));
    S.tutor = Math.max(0, S.depth + lead - S.tutorPenalty);
    hud(); leadCheck();
  }
  function leadCheck() {
    var now = S.depth > S.tutor ? 1 : S.depth < S.tutor ? -1 : S.leader;
    if (now !== S.leader && S.leader !== 0) {
      if (now === 1) { sceneToast('⚡ YOU PASSED MR. MUDABBIR! +' + (S.depth - S.tutor) + ' m ahead', 'legendary'); AU.play('whoosh'); }
      else { sceneToast('😬 Mr. Mudabbir took the lead by ' + (S.tutor - S.depth) + ' m! Drill clean to pass him.', 'rare'); AU.play('roar'); }
    }
    S.leader = now;
    $('#statRival').classList.toggle('lead', S.tutor > S.depth);
  }
  var RIVAL_LINES = ['Mr. M: "I\'m catching up! Bet you skip the check."', 'Mr. M: "Long division is my favorite. I never stall."', 'Mr. M: "Careful, there\'s a cave pocket down there..."', 'Mr. M: "I estimated that one in my head!"'];

  // =====================================================================
  // WHY CARDS (wrong answers)
  // =====================================================================
  function whyCard(o) {
    var html = '<h2><span class="sm">DRILL JAMMED. HERE IS THE FIX</span>' + (o.title || 'Let\'s fix it') + '</h2>' +
      (o.yours != null ? '<div class="fixline">You typed <span class="bad">' + o.yours + '</span> · Correct: <span class="good">' + o.correct + '</span></div>' : '') +
      (o.mistake ? '<div class="mistake">' + o.mistake + '</div>' : '') + ruleBox(o.rule) + (o.work ? '<div class="work">' + o.work + '</div>' : '') +
      (o.board ? '<div class="fixboard" style="height:240px;display:flex;align-items:center;justify-content:center;margin-top:10px"></div>' : '');
    return modal(html, [{ id: 'ok', label: 'Got it, keep drilling ⏎' }], { onOpen: function (m) { if (o.board) mountBoard(m.querySelector('.fixboard'), o.board.P, o.board.done, { fs: 30, active: false, fresh: o.board.done - 1 }); } });
  }
  function colSubMistake(a, b) {
    var sa = String(a), sb = String(b); while (sb.length < sa.length) sb = '0' + sb; var out = '';
    for (var i = 0; i < sa.length; i++) out += Math.abs(Number(sa[i]) - Number(sb[i]));
    return Number(out);
  }

  // =====================================================================
  // ITEM RUNNERS
  // =====================================================================
  var retryQ = null;
  function wantRetry(pool) { if (retryQ) retryQ(pool); }

  async function runDiv(item, o) {
    o = o || {};
    var P = MD.longDiv(item.dividend, item.divisor), d = P.divisor;
    var slips = 0, slipRules = {};
    var work = $('#work');
    var done = 0;
    function redraw(typed, shake, fresh) { mountBoard(work, P, done, { typed: typed, shake: shake, fresh: fresh }); }
    var fade = !!o.fade;
    var zeroCount = 0;
    if (fade) {
      // Plan it yourself: where does the division start?
      setLoop('none');
      setPrompt('PLAN IT', 'div', 'No step-by-step help on this rock. First: which chunk of <span class="num">' + fmt(P.dividend) + '</span> do you divide first?');
      setHint('');
      mountBoard(work, P, 0, { active: false });
      var dstr = String(P.dividend), chunkCh = [dstr.slice(0, 1), dstr.slice(0, 2), dstr.slice(0, 3)];
      var cr = await askChoice(chunkCh, { expect: chunkCh.indexOf(String(P.cycles[0].partial)) });
      var cAns = String(P.cycles[0].partial), cPick = chunkCh[cr.index];
      cr.buttons.forEach(function (b, i) { if (chunkCh[i] === cAns) b.classList.add('right'); else if (i === cr.index) b.classList.add('wrongc'); });
      if (cPick === cAns) { rightStep('start'); await wait(350); }
      else { slip('start'); slips++; slipRules.start = 1; await wait(400); await chunkWhy(cPick, cAns, d); wantRetry('chunk'); }
    }
    while (done < P.steps.length) {
      var s = P.steps[done], c = P.cycles[s.k];
      setLoop(fade ? 'none' : s.t);
      if (s.t === 'div') {
        var r10 = round10(d);
        if (fade) setPrompt('DIVIDE', 'div', 'Next quotient digit? (The glowing box is your chunk.)');
        else setPrompt('DIVIDE', 'div', 'How many <span class="num">' + d + '</span>s fit in <span class="num">' + c.partial + '</span>?');
        var showHint = has('lantern') || (o.scaffold && s.k === 0);
        setHint(done === 0 && P.idx > 0 && o.scaffold ? d + ' does not fit in ' + P.digits.slice(0, P.idx).join('') + ', so we start with ' + P.cycles[0].partial + '.' + (showHint ? ' Think: ' + d + ' ≈ ' + r10 + '.' : '') : (showHint ? '🏮 ' + d + ' ≈ ' + r10 + ', so think ' + c.partial + ' ÷ ' + r10 + '.' : ''));
        var res = await askNumber({ max: 1, expect: c.q, render: function (t, sh) { redraw(t, sh); } });
        var v = Number(res.value);
        var rule = c.q === 0 ? 'zero' : 'est';
        if (v === c.q) {
          done++; redraw('', false, done - 1);
          rightStep(rule, {});
          if (c.q === 0) {
            zeroCount++;
            var rs = rigScreen();
            toast('🕳️ CAVE POCKET SEALED!', 'epic', rs.x, rs.y - 150);
            if (has('rolf')) { AU.play('meow'); setTimeout(function () { dropLoot(1, 'rare'); }, 300); }
          }
          stepFx(false);
        } else {
          slip(rule); slips++; slipRules[rule] = 1;
          redraw(res.value, true); await wait(450);
          if (c.q === 0) {
            await whyCard({ rule: 'zero', title: 'Cave pocket!', yours: v, correct: '0', mistake: v + ' × ' + d + ' = ' + v * d + ', which is more than ' + c.partial + '. ' + d + ' does not fit in ' + c.partial + ' at all, so the digit is <b>0</b>.', work: c.partial + ' ÷ ' + d + ' → <span class="g">0</span> · then multiply 0 × ' + d + ' = 0 and bring down.' });
            wantRetry('zspot');
          } else if (v * d > c.partial) {
            var trunc = Math.floor(c.partial / (Math.floor(d / 10) * 10));
            await whyCard({ rule: 'est', title: 'Too big!', yours: v, correct: c.q, mistake: (v === trunc && Math.floor(d / 10) * 10 !== r10 ? 'Looks like you rounded ' + d + ' down to ' + Math.floor(d / 10) * 10 + '. That makes the guess too big. ' : '') + v + ' × ' + d + ' = ' + v * d + ', which is more than ' + c.partial + '. Go down.', work: estLines(c.partial, d) });
            wantRetry('est');
          } else {
            await whyCard({ rule: 'est', title: 'Too small!', yours: v, correct: c.q, mistake: v + ' × ' + d + ' = ' + v * d + '. Then ' + c.partial + ' − ' + v * d + ' = ' + (c.partial - v * d) + ' would be left, and that is still ≥ ' + d + '. Another ' + d + ' fits, so go up.', work: estLines(c.partial, d) });
            wantRetry('est');
          }
          done++; redraw('', false, done - 1); stepFx(false);
        }
        // zero cycle: auto multiply + subtract
        if (c.q === 0) {
          setLoop('mul'); setPrompt('ZERO', 'zero', '0 × ' + d + ' = 0, and ' + c.partial + ' − 0 = ' + c.partial + '. Auto-filled.'); setHint('');
          await wait(500); done++; redraw('', false, done - 1); AU.play('key', 3);
          await wait(500); done++; redraw('', false, done - 1); AU.play('key', 6);
          await wait(400);
        }
        continue;
      }
      if (s.t === 'mul') {
        if (fade) setPrompt('MULTIPLY', 'mul', 'Multiply back: what goes under the chunk?');
        else setPrompt('MULTIPLY', 'mul', '<span class="num">' + c.q + ' × ' + d + '</span> = ?');
        setHint('');
        var rm = await askNumber({ max: 4, expect: c.prod, render: function (t, sh) { redraw(t, sh); } });
        var vm = Number(rm.value);
        if (vm === c.prod) { done++; redraw('', false, done - 1); rightStep('dmsb'); stepFx(false); }
        else {
          slip('dmsb'); slips++; slipRules.dmsb = 1; redraw(rm.value, true); await wait(450);
          var tens = Math.floor(d / 10) * 10, ones = d % 10;
          await whyCard({ rule: 'dmsb', title: 'Multiply slip', yours: vm, correct: c.prod, mistake: 'Split the divisor into tens and ones so it is easy in your head.', work: c.q + ' × ' + tens + ' = ' + c.q * tens + '<br>' + c.q + ' × ' + ones + ' = ' + c.q * ones + '<br>' + c.q * tens + ' + ' + c.q * ones + ' = <span class="g">' + c.prod + '</span>' });
          done++; redraw('', false, done - 1); stepFx(false);
        }
        continue;
      }
      if (s.t === 'sub') {
        if (fade) setPrompt('SUBTRACT', 'sub', 'Subtract: what is left?');
        else setPrompt('SUBTRACT', 'sub', '<span class="num">' + c.partial + ' − ' + c.prod + '</span> = ?');
        setHint('');
        var rsb = await askNumber({ max: 4, expect: c.rem, render: function (t, sh) { redraw(t, sh); } });
        var vs = Number(rsb.value);
        if (vs === c.rem) { done++; redraw('', false, done - 1); rightStep('dmsb'); stepFx(false); }
        else {
          slip('dmsb'); slips++; slipRules.dmsb = 1; redraw(rsb.value, true); await wait(450);
          var cm = colSubMistake(c.partial, c.prod);
          var mis = (vs === cm && cm !== c.rem) ? 'You subtracted the smaller digit from the bigger one in each column. When the top digit is smaller, you have to regroup (borrow) instead.' : 'Check it by adding back: ' + c.rem + ' + ' + c.prod + ' should give ' + c.partial + '.';
          await whyCard({ rule: 'dmsb', title: 'Subtract slip', yours: vs, correct: c.rem, mistake: mis, work: c.partial + ' − ' + c.prod + ' = <span class="g">' + c.rem + '</span><br>check: ' + c.rem + ' + ' + c.prod + ' = ' + c.partial + ' ✓' });
          done++; redraw('', false, done - 1); stepFx(false);
        }
        continue;
      }
      if (s.t === 'bring' && fade) {
        var nxt = P.cycles[s.k + 1].partial;
        setPrompt('NEXT MOVE', 'bring', 'What is your next chunk? Type the number you will divide next.');
        redraw('');
        var rbr = await askNumber({ max: 4, expect: nxt, goLabel: 'BRING ⏎', render: function (t, sh) { setHint('<span class="bigtyped' + (sh ? ' shake' : '') + '">Next chunk: <b>' + (t || '_') + '</b></span>'); } });
        setHint('');
        if (Number(rbr.value) === nxt) { done++; redraw('', false, done - 1); AU.play('whoosh'); rightStep('dmsb'); stepFx(false); }
        else {
          slip('dmsb'); slips++; slipRules.dmsb = 1;
          await whyCard({ rule: 'dmsb', title: 'Bring down, then loop', yours: rbr.value, correct: nxt, mistake: 'After you subtract, <b>bring down the next digit</b> (' + s.ans + ') and put it beside what was left (' + c.rem + '). That makes your next chunk.', work: c.rem + ' and ' + s.ans + ' → <span class="g">' + nxt + '</span>, then Divide again.' });
          done++; redraw('', false, done - 1); stepFx(false);
        }
        continue;
      }
      if (s.t === 'bring') {
        setPrompt('BRING DOWN', 'bring', 'Bring down the next digit: <span class="num">' + s.ans + '</span>'); setHint('Every time you subtract, bring down the next digit and loop back to Divide.');
        redraw('');
        await askBring(s.ans);
        done++; redraw('', false, done - 1); AU.play('whoosh');
        if (S.boss) bossZap(false); else drillLayer(false);
        continue;
      }
    }
    setLoop(false); setHint('');
    var ans = ansStr(P.quotient, P.remainder);
    setPrompt('DONE', 'bring', fmt(item.dividend) + ' ÷ ' + d + ' = <span class="num">' + ans + '</span>');
    // Sonar
    var sonared = false;
    if (S.unlocked.indexOf('check') >= 0 || o.forceSonar) {
      sonared = await runSonar(P, o.forceSonar);
    }
    return { slips: slips, slipRules: slipRules, sonar: sonared };
  }

  async function runSonar(P, forced) {
    var d = P.divisor, q = P.quotient, r = P.remainder, work = $('#work');
    var mult = has('sonar') ? 3 : 2;
    if (!forced) {
      setPrompt('SONAR', 'sonar', 'Run a sonar check? quotient × divisor + remainder should equal the dividend.');
      setHint('📡 A correct sonar scan pays <b>x' + mult + ' depth</b> for this rock, plus a bonus loot drop.');
      var ch = await askChoice(['📡 SCAN IT (x' + mult + ' depth + bonus loot)', 'Skip'], { verdict: true, expect: 0 });
      if (ch.index === 1) { setHint(''); return false; }
      setPrompt('SONAR', 'sonar', 'Sonar scan: does quotient × divisor + remainder give <span class="num">' + fmt(P.dividend) + '</span>?');
    } else {
      setPrompt('SONAR', 'sonar', 'Rockjaw only freezes if you <b>prove</b> it: sonar check!');
    }
    var eqEl;
    function show(lines, typed, sh) {
      work.innerHTML = '<div class="workcol"><div class="eq">' + lines + '</div><div class="typed' + (sh ? ' shake' : '') + '">' + (typed || '') + '<span class="caret"></span></div></div>';
    }
    setHint('Use scratch paper if you need it. Real miners do.');
    // step 1: q x d
    var ok = true;
    var r1 = await askNumber({ max: 6, expect: q * d, goLabel: 'SCAN ⏎', render: function (t, sh) { show('<span class="hlx">' + q + ' × ' + d + '</span> = ?', t, sh); } });
    if (Number(r1.value) !== q * d) {
      ok = false; slip('check'); AU.play('wrong');
      var tens = Math.floor(d / 10) * 10, ones = d % 10;
      await whyCard({ rule: 'check', title: 'Sonar glitch', yours: r1.value, correct: fmt(q * d), mistake: 'Break the big multiply into two easy ones.', work: q + ' × ' + tens + ' = ' + fmt(q * tens) + '<br>' + q + ' × ' + ones + ' = ' + fmt(q * ones) + '<br>' + fmt(q * tens) + ' + ' + fmt(q * ones) + ' = <span class="g">' + fmt(q * d) + '</span>' });
      wantRetry('claim');
    } else { rightStep('check'); }
    if (r) {
      var r2 = await askNumber({ max: 6, expect: q * d + r, goLabel: 'SCAN ⏎', render: function (t, sh) { show(fmt(q * d) + ' <span class="hlx">+ ' + r + '</span> = ?', t, sh); } });
      if (Number(r2.value) !== q * d + r) {
        ok = false; slip('check');
        await whyCard({ rule: 'check', title: 'Add the remainder', yours: r2.value, correct: fmt(q * d + r), work: fmt(q * d) + ' + ' + r + ' = <span class="g">' + fmt(q * d + r) + '</span>' });
      } else { rightStep('check'); }
    }
    work.innerHTML = '<div class="workcol"><div class="eq">' + q + ' × ' + d + (r ? ' + ' + r : '') + ' = <span class="hlx">' + fmt(P.dividend) + '</span></div><div class="eq" style="color:#6cf08a">✓ MATCHES ' + fmt(P.dividend) + '</div></div>';
    AU.play('sonar'); SC.sonarRing = 1;
    var rs = rigScreen();
    burst(rs.x, rs.y, 26, { cols: ['#7ee8ff', '#ffffff'], world: false, g: 0, type: 'spark', min: 200, max: 500 });
    S.sonarUses++;
    setHint('');
    await wait(900);
    return ok ? mult : 1;
  }

  function chunkWhy(pick, ans, d) {
    var tooSmall = Number(pick) < d;
    return whyCard({ rule: 'start', title: tooSmall ? 'Chunk too small' : 'Chunk too big', yours: pick, correct: ans,
      mistake: tooSmall ? d + ' does not fit in ' + pick + ', so that chunk gives a 0 you never write at the front. Take one more digit.' : d + ' already fits in ' + ans + '. Taking extra digits makes the first quotient digit bigger than 9.',
      work: 'Fewest front digits that ' + d + ' fits into → <span class="g">' + ans + '</span>. The first quotient digit sits above its last digit.' });
  }
  async function runChunk(item) {
    setLoop('none');
    setPrompt('PLAN IT', 'div', item.prompt);
    setHint('');
    $('#work').innerHTML = '<div class="workcol"><div class="eq" style="font-size:52px">' + fmt(item.dividend) + ' ÷ ' + item.divisor + '</div><div class="sub2">Where does the drill bite first?</div></div>';
    var r = await askChoice(item.choices, { expect: item.choices.indexOf(item.answer) });
    var pick = item.choices[r.index];
    r.buttons.forEach(function (b, i) { if (item.choices[i] === item.answer) b.classList.add('right'); else if (i === r.index) b.classList.add('wrongc'); });
    setLoop(false);
    if (pick === item.answer) { rightStep('start'); stepFx(false); await wait(500); return { slips: 0 }; }
    slip('start'); await wait(400);
    await chunkWhy(pick, item.answer, item.divisor);
    wantRetry('chunk'); stepFx(false);
    return { slips: 1 };
  }
  async function runSolo(item, o) {
    o = o || {};
    var P = MD.longDiv(item.dividend, item.divisor), d = P.divisor, work = $('#work');
    setLoop('none');
    setPrompt('SOLO DRILL', 'div', 'No hand-holding. Solve <span class="num">' + fmt(P.dividend) + ' ÷ ' + d + '</span> your way.');
    setHint('Plan the loop yourself. Scratch paper is allowed (real miners use it). Watch for cave pockets.');
    var label = 'Quotient';
    function show(t, sh) { work.innerHTML = '<div class="workcol"><div class="eq" style="font-size:54px">' + fmt(P.dividend) + ' ÷ ' + d + '</div><div class="sub2">' + label + '</div><div class="typed' + (sh ? ' shake' : '') + '">' + t + '<span class="caret"></span></div></div>'; }
    var r1 = await askNumber({ max: 4, expect: P.quotient, render: show, goLabel: 'NEXT ⏎' });
    var qv = Number(r1.value);
    label = 'Remainder (type 0 if nothing is left)';
    var r2 = await askNumber({ max: 3, expect: P.remainder, render: show, goLabel: o.boss ? 'ZAP ⏎' : 'DRILL ⏎' });
    var rv = Number(r2.value);
    var hasZero = P.cycles.some(function (c) { return c.q === 0; });
    if (qv === P.quotient && rv === P.remainder) {
      if (hasZero) mark('zero', true); // a solved cave pocket counts toward the zero rule too
      rightStep('dmsb');
      var bonus = has('bit') ? 75 : 50; S.depth += bonus; itemDepth += bonus; hud(); pop('#statDepth');
      sceneToast('⚡ SOLO DRILL! +' + bonus + ' m', 'epic');
      if (o.boss) bossZap(true); else { drillLayer(true); setTimeout(function () { drillLayer(true); }, 200); setTimeout(function () { drillLayer(true); }, 400); }
      await wait(700);
      var sonared = false;
      if (S.unlocked.indexOf('check') >= 0 && !o.boss) sonared = await runSonar(P, false);
      return { slips: 0, sonar: sonared };
    }
    slip(hasZero ? 'zero' : 'dmsb'); show(r1.value + ' R ' + r2.value, true); await wait(450);
    var qs = String(P.quotient), mis;
    if (hasZero && String(qv) === qs.replace(/0/g, '')) mis = 'You skipped a cave pocket. Somewhere ' + d + ' did not fit, and that spot needed a <b>0</b> in the quotient.';
    else if (qv === P.quotient) mis = 'Quotient is right! The remainder slipped: it is what is left after the last subtract.';
    else if (qv * d + rv === P.dividend && rv >= d) mis = 'Your remainder ' + rv + ' is bigger than ' + d + ', so another ' + d + ' still fits. The quotient should be bigger.';
    else mis = 'Sonar check: ' + qv + ' × ' + d + ' + ' + rv + ' = ' + fmt(qv * d + rv) + ', not ' + fmt(P.dividend) + '. Here is the full drill:';
    await whyCard({ rule: hasZero ? 'zero' : 'dmsb', title: 'Solo drill jammed', yours: qv + (rv ? ' R ' + rv : ''), correct: ansStr(P.quotient, P.remainder), mistake: mis, board: { P: P, done: P.steps.length } });
    wantRetry(hasZero ? 'zspot' : 'est');
    stepFx(o.boss);
    return { slips: 1 };
  }
  async function runEst(item) {
    setLoop('div');
    setPrompt('ESTIMATE', 'div', 'How many <span class="num">' + item.divisor + '</span>s fit in <span class="num">' + item.partial + '</span>?');
    setHint(has('lantern') ? '🏮 ' + item.divisor + ' ≈ ' + round10(item.divisor) : 'Quick pick: round the divisor first.');
    $('#work').innerHTML = '<div class="workcol"><div class="eq" style="font-size:52px">' + item.partial + ' ÷ ' + item.divisor + '</div><div class="sub2">Pick the quotient digit</div></div>';
    var r = await askChoice(item.choices, { expect: item.choices.indexOf(item.answer) });
    var v = Number(item.choices[r.index]), q = Number(item.answer), d = item.divisor, p = item.partial;
    r.buttons.forEach(function (b, i) { if (item.choices[i] === item.answer) b.classList.add('right'); else if (i === r.index) b.classList.add('wrongc'); });
    setLoop(false);
    if (v === q) { rightStep('est'); stepFx(false); await wait(500); return { slips: 0 }; }
    slip('est'); await wait(400);
    var trunc = item.trunc, r10 = round10(d);
    await whyCard({ rule: 'est', title: v > q ? 'Too big!' : 'Too small!', yours: v, correct: q,
      mistake: v > q ? ((v === trunc && Math.floor(d / 10) * 10 !== r10) ? 'You probably used ' + Math.floor(d / 10) * 10 + ' instead of rounding ' + d + ' to ' + r10 + '. ' : '') + v + ' × ' + d + ' = ' + v * d + ', more than ' + p + '.' : v + ' × ' + d + ' = ' + v * d + ', leaving ' + (p - v * d) + ', which is still ≥ ' + d + '. One more fits.',
      work: estLines(p, d) });
    stepFx(false);
    return { slips: 1, slipRules: { est: 1 } };
  }

  async function runTyped(item, o) {
    o = o || {};
    var work = $('#work');
    setLoop(false);
    var tag = item.type === 'zspot' ? 'CAVE POCKET' : item.skill === 'decimal' ? 'CRYSTAL LOCK' : 'CONVERT';
    setPrompt(tag, item.type === 'zspot' ? 'zero' : 'sonar', item.prompt);
    setHint(item.type === 'zspot' ? 'Hint: check Sam\'s answer with sonar. Is ' + item.wrong + ' × ' + item.divisor + ' anywhere near ' + fmt(item.dividend) + '?' : item.skill === 'decimal' ? 'Count the decimal places in both numbers.' : '');
    var vis = item.type === 'zspot' ? '<div class="eq">' + fmt(item.dividend) + ' ÷ ' + item.divisor + ' = <s style="color:#ff8a5c">' + item.wrong + '</s></div>' : item.skill === 'decimal' ? '<div class="eq" style="font-size:50px">' + item.x + ' × ' + item.y + '</div>' : '';
    function show(t, sh) { work.innerHTML = '<div class="workcol">' + vis + '<div class="typed' + (sh ? ' shake' : '') + '">' + t + '<span class="caret"></span></div></div>'; }
    var r = await askNumber({ max: 6, expect: item.answer, dot: !!item.decimal, render: show, goLabel: o.boss ? 'ZAP ⏎' : 'DRILL ⏎' });
    var ok = Math.abs(Number(r.value) - Number(item.answer)) < 1e-9 && r.value !== '.';
    if (ok) {
      work.querySelector('.typed').classList.add('ok');
      rightStep(item.skill); stepFx(o.boss); await wait(600); return { slips: 0 };
    }
    slip(item.skill); show(r.value, true); await wait(450);
    if (item.type === 'zspot') {
      var P = MD.longDiv(item.dividend, item.divisor);
      await whyCard({ rule: 'zero', title: 'Sam skipped a cave pocket', yours: r.value, correct: item.answer, mistake: 'Sonar check on Sam: ' + item.wrong + ' × ' + item.divisor + ' = ' + fmt(item.wrong * item.divisor) + ', nowhere near ' + fmt(item.dividend) + '. Somewhere the divisor did not fit, and a 0 was needed.', board: { P: P, done: P.steps.length } });
      wantRetry('zspot');
    } else if (item.skill === 'decimal') {
      var px = (item.x.split('.')[1] || '').length, py = (item.y.split('.')[1] || '').length;
      if (S.unlocked.indexOf('decimal') < 0) S.unlocked.push('decimal');
      await whyCard({ rule: 'decimal', title: 'Decimal point slipped', yours: r.value, correct: item.answer, mistake: 'You need ' + px + ' + ' + py + ' = ' + (px + py) + ' decimal places in the answer.', work: item.x.replace('.', '').replace(/^0+/, '') + ' × ' + item.y.replace('.', '').replace(/^0+/, '') + ' = ' + Number(item.x.replace('.', '')) * Number(item.y.replace('.', '')) + ' → move ' + (px + py) + ' places → <span class="g">' + item.answer + '</span>' });
    } else {
      if (S.unlocked.indexOf('convert') < 0) S.unlocked.push('convert');
      await whyCard({ rule: 'convert', title: 'Convert by dividing', yours: r.value, correct: item.answer, work: fmt(item.a) + ' ÷ ' + item.b + ' = <span class="g">' + item.answer + '</span>' });
    }
    stepFx(o.boss);
    return { slips: 1 };
  }

  async function runClaim(item) {
    var work = $('#work'), d = item.divisor;
    setLoop(false);
    setPrompt('RIVAL', 'rival', 'Mr. Mudabbir says <span class="num">' + fmt(item.dividend) + ' ÷ ' + d + ' = ' + ansStr(item.cq, item.cr) + '</span>. Sonar-check him!');
    setHint('quotient × divisor + remainder should equal the dividend.');
    var slips = 0;
    function show(lines, t, sh) { work.innerHTML = '<div class="workcol"><div class="sub2">🧑‍🏫 Mr. M\'s claim: ' + fmt(item.dividend) + ' ÷ ' + d + ' = ' + ansStr(item.cq, item.cr) + '</div><div class="eq">' + lines + '</div>' + (t != null ? '<div class="typed' + (sh ? ' shake' : '') + '">' + t + '<span class="caret"></span></div>' : '') + '</div>'; }
    var r1 = await askNumber({ max: 6, expect: item.cq * d, goLabel: 'SCAN ⏎', render: function (t, sh) { show('<span class="hlx">' + item.cq + ' × ' + d + '</span> = ?', t, sh); } });
    if (Number(r1.value) === item.cq * d) rightStep('check');
    else {
      slip('check'); slips++;
      var tens = Math.floor(d / 10) * 10, ones = d % 10;
      await whyCard({ rule: 'check', title: 'Sonar glitch', yours: r1.value, correct: fmt(item.cq * d), mistake: 'Split it into two easy multiplies.', work: item.cq + ' × ' + tens + ' = ' + fmt(item.cq * tens) + '<br>' + item.cq + ' × ' + ones + ' = ' + fmt(item.cq * ones) + '<br>total = <span class="g">' + fmt(item.cq * d) + '</span>' });
    }
    if (item.cr) {
      var r2 = await askNumber({ max: 6, expect: item.sonar, goLabel: 'SCAN ⏎', render: function (t, sh) { show(fmt(item.cq * d) + ' <span class="hlx">+ ' + item.cr + '</span> = ?', t, sh); } });
      if (Number(r2.value) === item.sonar) rightStep('check');
      else { slip('check'); slips++; await whyCard({ rule: 'check', title: 'Add the remainder', yours: r2.value, correct: fmt(item.sonar), work: fmt(item.cq * d) + ' + ' + item.cr + ' = <span class="g">' + fmt(item.sonar) + '</span>' }); }
    }
    AU.play('sonar'); SC.sonarRing = 1;
    var match = item.sonar === item.dividend;
    show('Sonar: <span class="hlx">' + fmt(item.sonar) + '</span> &nbsp;vs&nbsp; dividend ' + fmt(item.dividend));
    setPrompt('RIVAL', 'rival', 'Sonar says <span class="num">' + fmt(item.sonar) + '</span>. The dividend is <span class="num">' + fmt(item.dividend) + '</span>. So is Mr. Mudabbir right?');
    setHint('');
    var v = await askChoice(['✅ He\'s RIGHT', '🚨 BUSTED!'], { verdict: true, expect: item.verdict === 'right' ? 0 : 1 });
    var said = v.index === 0 ? 'right' : 'wrong';
    v.buttons[item.verdict === 'right' ? 0 : 1].classList.add('right');
    if (said === item.verdict) {
      rightStep('check'); stepFx(false);
      if (item.verdict === 'wrong') {
        S.busted++; S.tutorPenalty += 40; S.tutor = Math.max(0, S.tutor - 40); hud(); leadCheck();
        var rs = rigScreen();
        toast('🚨 YOU CAUGHT MR. MUDABBIR! He loses 40 m', 'legendary', rs.x, rs.y - 160);
        AU.play('fanfare'); addGems(20, 'epic', rs.x, rs.y - 60);
      } else sceneToast('Confirmed. His answer checks out.', '');
      await wait(900);
    } else {
      slip('check'); slips++;
      await whyCard({ rule: 'check', title: match ? 'It matched!' : 'It did not match!', mistake: match ? 'The sonar gave exactly ' + fmt(item.dividend) + ', the dividend. When it matches, the answer is right.' : 'The sonar gave ' + fmt(item.sonar) + ', but the dividend is ' + fmt(item.dividend) + '. They don\'t match, so his answer is wrong.' + (item.cq < 100 && item.dividend >= 1000 ? ' (He skipped a zero!)' : ''), work: fmt(item.cq) + ' × ' + d + ' + ' + item.cr + ' = ' + fmt(item.sonar) + (match ? ' <span class="g">= ' : ' <span style="color:#ff8a5c">≠ ') + fmt(item.dividend) + '</span>' });
      wantRetry('claim'); stepFx(false);
    }
    return { slips: slips };
  }

  async function runCrate(item, o) {
    o = o || {};
    setLoop(false);
    setPrompt('CRATE', 'crate', item.prompt);
    setHint('First: ' + fmt(item.a) + ' ÷ ' + item.b + ' = ' + item.q + ' R ' + item.r + '. Now pick the crate that answers the question.');
    $('#work').innerHTML = '<div class="workcol"><div class="eq">' + fmt(item.a) + ' ÷ ' + item.b + ' = <span class="hlx">' + item.q + ' R ' + item.r + '</span></div><div class="sub2">📦 Which crate answers the question?</div></div>';
    var r = await askChoice(item.choices, { cls: 'crate', expect: item.choices.indexOf(item.answer) });
    var picked = item.choices[r.index];
    var lab = {}; lab[String(item.q)] = 'DROP IT'; lab[String(item.q + 1)] = 'ROUND UP'; lab[String(item.r)] = 'REMAINDER'; lab[item.q + ' R ' + item.r] = 'NOT A COUNT';
    r.buttons.forEach(function (b, i) { b.insertAdjacentHTML('beforeend', '<span class="lab">' + lab[item.choices[i]] + '</span>'); if (item.choices[i] === item.answer) b.classList.add('right'); else if (i === r.index) b.classList.add('wrongc'); });
    if (picked === item.answer) {
      rightStep('crate'); stepFx(o.boss); AU.play('break'); await wait(1100); return { slips: 0 };
    }
    slip('crate'); await wait(700);
    var why = { up: 'Everyone (or everything) needs a spot. The ' + item.r + ' left over still need one more group, so ROUND UP to ' + (item.q + 1) + '.',
      drop: 'Only complete groups count here. The ' + item.r + ' left over can\'t make a full one, so DROP the remainder: ' + item.q + '.',
      rem: 'The question asks what is LEFT OVER. That is the remainder: ' + item.r + '.' }[item.kind];
    var mk = picked.indexOf('R') >= 0 ? 'A real-world answer is a count, not "' + picked + '". Decide what the remainder means.' : (picked === String(item.q) ? 'You dropped the remainder, but ' : picked === String(item.q + 1) ? 'You rounded up, but ' : 'You used the remainder, but ') + 'look at what the question asks.';
    await whyCard({ rule: 'crate', title: 'Wrong crate', yours: picked, correct: item.answer, mistake: mk, work: fmt(item.a) + ' ÷ ' + item.b + ' = ' + item.q + ' R ' + item.r + '<br><span class="g">' + why + '</span>' });
    wantRetry('crate'); stepFx(o.boss);
    return { slips: 1 };
  }

  async function runItem(item, o) {
    itemDepth = 0;
    if (item.type === 'div') return runDiv(item, o);
    if (item.type === 'solo') return runSolo(item, o);
    if (item.type === 'chunk') return runChunk(item, o);
    if (item.type === 'est') return runEst(item, o);
    if (item.type === 'claim') return runClaim(item, o);
    if (item.type === 'crate') return runCrate(item, o);
    return runTyped(item, o);
  }

  // =====================================================================
  // FLOW
  // =====================================================================
  // HARDEST FIRST: the toughest rock is at the top of the mountain and it gets lighter as you go. The boss keeps a hard finish.
  // runAt = plan positions where a platformer run comes first (you reach each drill site by playing).
  var STAGES = [
    { name: 'HARD ROCK', pal: 'topsoil', sub: 'The hardest rock is on top. Cave pockets everywhere!', plan: ['div3', 'zspot', 'solo', 'div3', 'claim'], runAt: [0, 3], hazard: 1 },
    { name: 'STONE HALLS', pal: 'stone', sub: 'Big 4-digit rocks. Is Mr. M\'s math right?', plan: ['solo', 'claim', 'div2', 'crate', 'div2'], runAt: [0, 3], hazard: 1 },
    { name: 'CAVE POCKETS', pal: 'granite', sub: 'What does the remainder mean? Something twinkles here...', plan: ['crate', 'div2', 'reviewDec', 'crate', 'claim'], runAt: [0, 3], secret: true, hazard: 0 },
    { name: 'CRYSTAL CAVES', pal: 'crystal', sub: 'Lighter rock. Estimate fast and fly through!', plan: ['est', 'chunk', 'div1', 'est', 'chunk'], runAt: [0, 3], hazard: 0 }
  ];
  var BOSS_PLAN = ['boss', 'reviewDec', 'solo', 'crate', 'boss', 'reviewConv'];
  // Each rule card unlocks right before the first item that needs it (one card at a time).
  var POOL_RULES = { est: ['est'], chunk: ['start'], div1: ['start', 'dmsb'], div2: ['start', 'dmsb'], claim: ['check'], div3: ['start', 'dmsb', 'est', 'zero'], zspot: ['zero'], crate: ['crate'], solo: ['start', 'dmsb', 'est'], boss: ['zero'] };
  // ---------- Movement layer: platformer runs between encounters (run.js) ----------
  var MR_LINES = ['My cart never stalls!', 'I\'ll reach the drill site first!', 'Bet you skip the sonar check!', 'Careful, Glumps love sneakers!', 'Zeros can\'t stop me!', 'I estimated that in my head!', 'Hurry up, slowpoke!'];
  var RUN = window.MDRun({
    SC: SC, AU: AU, rand: rand, pick: pick, clamp: clamp, shuffle: shuffle, blockTex: blockTex, mrLines: MR_LINES,
    paused: function () { return !!MODAL; },
    sceneToast: function (t, c) { sceneToast(t, c); },
    addGems: function (n) { addGems(n); },
    onWall: function (beat) {
      if (beat) { S.depth += 20; S.tutorPenalty += 5; hud(); pop('#statDepth'); sceneToast('🏁 You beat Mr. M\'s cart to the drill site! +20 m', 'legendary'); }
      else { S.tutor += 15; hud(); pop('#statRival'); sceneToast('🛒 Mr. M\'s cart got there first. Out-drill him now!', 'rare'); }
      leadCheck();
    },
    onSecret: function () { S.secretFound = true; S.secretPending = true; sceneToast('💎 A HIDDEN DIAMOND TUNNEL! Finish the next rock to explore it.', 'legendary'); }
  });
  function tipsFor(plan) {
    var map = { div3: 'zero', zspot: 'zero', solo: 'check', claim: 'check', div2: 'dmsb', div1: 'dmsb', crate: 'crate', est: 'est', chunk: 'start', reviewDec: 'dmsb' };
    var out = [];
    plan.forEach(function (p) { var k = map[p]; if (k && RULES[k] && out.indexOf(k) < 0) out.push(k); });
    return out.map(function (k) { return 'Pebble says: ' + RULES[k].short; });
  }
  async function enterRun(gen, o) {
    closeAllModals();
    $('#panel').classList.add('hidden'); $('#bossBar').classList.add('hidden'); SC.panelOn = false;
    SC.mode = 'run'; AU.mode = o.boss ? 'boss' : 'mine';
    if (o.banner) banner(o.banner[0], o.banner[1], o.banner[2]);
    var res = await RUN.start(o);
    guard(gen);
    SC.mode = 'mine'; SC.flash = 0.6; SC.flashCol = '#ffe2b0'; AU.mode = 'mine';
    $('#panel').classList.remove('hidden'); SC.panelOn = true;
    if (!o.boss) { for (var k = 0; k < 2; k++) { drillLayer(true); await wait(220); } guard(gen); }
    if (res && res.gems) sceneToast('⛏ Run haul: +' + res.gems + ' gems' + (res.stomps ? ' · ' + res.stomps + ' sent home' : ''), 'epic');
    return res;
  }
  async function rulesFor(item, pool, gen) {
    var list = POOL_RULES[pool] || [];
    for (var i = 0; i < list.length; i++) if (S.unlocked.indexOf(list[i]) < 0) { await unlockRule(list[i]); guard(gen); }
    if (REVIEW_RULES[item.skill] && S.unlocked.indexOf(item.skill) < 0) { S.unlocked.push(item.skill); await showRuleCard(item.skill, false); guard(gen); }
  }
  var GEN = 0;
  function Abort() { }
  function guard(gen) { if (gen !== GEN) throw new Abort(); }

  function showGame() {
    $('#title').classList.add('hidden'); $('#hud').classList.remove('hidden'); $('#panel').classList.remove('hidden');
    SC.panelOn = true; hud();
  }

  async function intro(gen) {
    SC.mode = 'mine';
    await modal('<h2><span class="sm">MISSION BRIEFING</span>⛏ The Heart of the Mountain</h2>' +
      '<p>Deep under the mountain, <b>Rockjaw the Core Worm</b> is hogging the glowing Heart of the Mountain.</p>' +
      '<p>You are <b>Drillbit</b>, and Rolf the cat is coming too. <b>Run and jump</b> through the caves (← → or A D, SPACE to jump), stomp Glumps to send them home, and reach each <b>DRILL SITE</b>.</p>' +
      '<p>At every drill site your rig blasts the rock with a long division. Every right step digs deeper. Warning: the <b>hardest rock is on top</b>, and it gets lighter as you go down.</p>' +
      '<p>🧑‍🏫 <b>Mr. Mudabbir</b> is drilling the shaft next to you (the blue ghost rig). He says he will reach the core first. Watch the <b>Mr. M</b> meter.</p>',
      [{ id: 'go', label: 'Let\'s drill! ⏎' }]);
    guard(gen);
  }

  async function runStage(idx, gen) {
    var st = STAGES[idx]; S.stage = idx;
    clearPanel('⛏ Drilling into ' + st.name.toLowerCase() + '...');
    setPalette(st.pal);
    $('#stageChip').textContent = 'LAYER ' + (idx + 1) + ' · ' + st.name;
    if (st.secret && !SC.secret) {
      var sx = Math.min(sceneW() - 40, rigX() + 150);
      SC.secret = { layer: SC.rigLayer + 2, x: sx, clicks: 0, open: false };
    }
    var queue = st.plan.slice(), retries = 0, divSeen = 0, orig = 0;
    retryQ = function (pool) { if (retries >= 2) return; retries++; queue.splice(Math.min(queue.length, 2), 0, { retry: pool }); };
    var n = 0, total = queue.length;
    while (queue.length) {
      var entry = queue.shift(); n++;
      var pool = typeof entry === 'string' ? entry : entry.retry;
      var isRetry = typeof entry !== 'string';
      if (!isRetry) {
        var seg = st.runAt.indexOf(orig);
        if (seg >= 0) {
          await enterRun(gen, { pal: st.pal, hazard: st.hazard + seg, tutorial: idx === 0 && seg === 0 && !S.tutDone, secret: st.secret && seg === 0 && !S.secretFound, blast: seg > 0,
            banner: seg === 0 ? ['LAYER ' + (idx + 1), st.name, st.sub] : null, tips: tipsFor(st.plan.slice(orig)) });
          if (idx === 0) S.tutDone = true;
        }
        orig++;
      }
      var item = draw(pool);
      total = n + queue.length;
      $('#itemCount').textContent = (isRetry ? '🔁 Second chance · ' : '') + n + ' / ' + total;
      if (isRetry) sceneToast('🔁 Same rule, new rock. Second chance!', '');
      var bet = 0;
      await rulesFor(item, pool, gen);
      if (item.type === 'div' || item.type === 'solo') { divSeen++; if (divSeen === 2 && S.gems >= 20) { clearPanel('🎲 Big rock ahead...'); bet = await offerBet(); guard(gen); } }
      if (item.type === 'div' && n === 3 && idx === 0) sceneToast(pick(RIVAL_LINES), 'rare');
      var res = await runItem(item, { scaffold: idx === 0 && divSeen === 1, fade: idx > 0 });
      guard(gen);
      if (pool === 'zspot' && S.unlocked.indexOf('zero') < 0) { await unlockRule('zero', 'YOU DISCOVERED A RULE'); guard(gen); }
      if (st.secret && n === 2 && !S.secretFound) sceneToast('✨ Did the rock next to your rig just twinkle?', 'rare');
      await afterItem(item, res, bet);
      guard(gen);
      if (S.secretPending && !S.secretDone) { await runSecret(gen); guard(gen); }
      if (Math.random() < 0.25) sceneToast(pick(RIVAL_LINES), 'rare');
    }
    retryQ = null;
  }

  async function afterItem(item, res, bet) {
    var mult = (res && res.sonar) ? res.sonar : 1;
    if (mult > 1) {
      var extra = itemDepth * (mult - 1); S.depth += extra; hud(); pop('#statDepth');
      sceneToast('📡 SONAR BONUS x' + mult + '! +' + extra + ' m', 'epic');
    }
    var raceSteps = item.type === 'div' ? MD.longDiv(item.dividend, item.divisor).steps.length : item.type === 'solo' ? 8 : item.type === 'claim' ? 2 : 1;
    tutorAdvance(raceSteps, (res && res.slips) || 0);
    var drops = ((item.type === 'div' || item.type === 'solo') ? 1 : (Math.random() < 0.4 ? 1 : 0)) + (mult > 1 ? 1 : 0);
    if (drops) dropLoot(drops);
    if (bet) {
      var rs = rigScreen();
      if (res.slips === 0) { toast('🎲 BET WON! +' + bet * 2 + ' gems', 'legendary', rs.x, rs.y - 240); addGems(bet * 2, 'epic', rs.x, rs.y - 60); AU.play('fanfare'); }
      else { toast('🎲 Bet lost this time. Next one!', '', rs.x, rs.y - 240); }
    }
    await wait(drops ? 600 + drops * 300 : 300);
  }

  function offerBet(boss) {
    var all = S.gems, quarter = Math.max(5, Math.round(all / 4 / 5) * 5), half = Math.max(10, Math.round(all / 2 / 5) * 5);
    if (half >= all) half = Math.max(5, all - 5);
    if (quarter >= half) quarter = Math.max(5, Math.floor(half / 2));
    var opts = [{ id: 0, label: '<span class="kn">1</span>No bet', alt: true }, { id: quarter, label: '<span class="kn">2</span>Bet ' + quarter }, { id: half, label: '<span class="kn">3</span>Bet half: ' + half }, { id: all, label: '<span class="kn">4</span>🔥 ALL IN: ' + all }];
    var who = boss ? 'Rockjaw roars that you will slip on his first attack.' : 'Mr. Mudabbir bets you will slip on this one.';
    return modal('<h2><span class="sm">HIGH STAKES</span>🎲 Place a bet?</h2><p>' + who + ' Bet gems that you drill it with <b>zero slips</b>. Win and you get <b>double</b> back. Slip once and the bet is gone.</p><p style="opacity:.85">You have 💎 <b>' + S.gems + '</b></p>',
      opts, { onKey: function (e) { var n = Number(e.key); if (n >= 1 && n <= 4) { MODAL.close(opts[n - 1].id); return true; } return false; } }).then(function (b) { if (b) { S.gems -= b; gemShown = S.gems; $('#gemVal').textContent = S.gems; pop('#statGems'); sceneToast((b === all ? '🔥 ALL IN! ' : '🎲 Bet placed: ') + b + ' gems on zero slips', b === all ? 'legendary' : 'rare'); } return b; });
  }

  // Stage chest: a real opening beat. Three items, at least one rare or better.
  async function openChest(idx) {
    AU.play('whoosh');
    await modal('<h2 style="text-align:center"><span class="sm">LAYER ' + (idx + 1) + ' CLEAR</span>A loot chest!</h2><div class="chestwrap"><div class="chest shaking"><div class="lid"></div><div class="box"></div><div class="latch"></div></div></div><p style="text-align:center;opacity:.85">Something is rattling inside...</p>',
      [{ id: 'open', label: '⛏ Crack it open ⏎' }]);
    var ord = ['common', 'rare', 'epic', 'legendary'];
    var got = [rollRarity(), rollRarity(), rollRarity()];
    if (got.every(function (r) { return r === 'common'; })) got[2] = 'rare';
    got.sort(function (a, b) { return ord.indexOf(a) - ord.indexOf(b); });
    var best = got[2];
    AU.play('break'); SC.shake = 10; SC.flash = 0.5; SC.flashCol = best === 'legendary' ? '#fff6b0' : '#e0c8ff';
    var html = '<h2 style="text-align:center"><span class="sm">CHEST OPENED</span>Your loot</h2><div class="chestwrap"><div class="chest open ' + best + '"><div class="lid"></div><div class="box"></div><div class="latch"></div><div class="beam"></div></div></div><div class="chestItems">' +
      got.map(function (r, i) { var L = LOOTN[r]; return '<div class="citem ' + r + '" style="animation-delay:' + (0.25 + i * 0.45) + 's"><i>' + L[2] + '</i><b>' + L[0] + '</b><small>' + r.toUpperCase() + ' · +' + L[1] + ' gems</small></div>'; }).join('') + '</div>';
    got.forEach(function (r, i) { setTimeout(function () { AU.play('coin', r); }, 250 + i * 450); });
    await modal(html, [{ id: 'ok', label: 'Into the bag ⏎' }]);
    var rs = rigScreen();
    got.forEach(function (r) { S.loot[r]++; S.bag.push(r); addGems(LOOTN[r][1], r, rs.x, rs.y - 60); });
    bagHud();
    if (best === 'legendary') { SC.flash = 0.6; SC.flashCol = '#fff6b0'; }
  }

  function pickUpgrade() {
    var avail = UPGRADES.filter(function (u) { return !has(u.id); });
    var opts = shuffle(avail).slice(0, 3);
    if (!has('dark') && opts.indexOf(UPGRADES[0]) < 0 && S.upgrades.length === 0) opts[0] = UPGRADES[0];
    var html = '<h2><span class="sm">STAGE CLEAR · YOUR CHOICE</span>Pick ONE drill upgrade</h2><div class="cards3">' + opts.map(function (u, i) {
      return '<div class="ucard' + (u.dark ? ' dark' : '') + '" data-i="' + i + '"><div class="ui">' + u.icon + '</div><div class="un">' + u.name + '</div><div class="ud">' + u.desc + '</div><div class="uk">press ' + (i + 1) + '</div></div>';
    }).join('') + '</div>';
    AU.play('fanfare');
    return modal(html, [], {
      width: 'min(980px, 94vw)',
      onOpen: function (m, close) { Array.prototype.forEach.call(m.querySelectorAll('.ucard'), function (c) { c.addEventListener('mouseenter', function () { AU.play('hover'); }); c.addEventListener('click', function () { close(Number(c.getAttribute('data-i'))); }); }); },
      onKey: function (e) { var n = Number(e.key); if (n >= 1 && n <= 3) { MODAL.close(n - 1); return true; } return true; }
    }).then(function (i) {
      var u = opts[i]; S.upgrades.push(u.id);
      var rs = rigScreen();
      toast(u.icon + ' ' + u.name + ' equipped!', 'epic', rs.x, rs.y - 200);
      burst(rs.x, rs.y - 70, 40, { cols: u.dark ? ['#a46bff', '#e0c8ff', '#5a2aa8'] : ['#ffd57a', '#fff', '#38e3c0'], world: false, g: 100, type: 'spark', min: 100, max: 400 });
      SC.flash = 0.4; SC.flashCol = u.dark ? '#a46bff' : '#fff';
      if (u.id === 'rolf') AU.play('meow'); else AU.play('coin', 'epic');
    });
  }

  async function runSecret(gen) {
    S.secretDone = true;
    await modal('<div class="legend"><div class="big">💎</div></div><h2 style="text-align:center"><span class="sm">SECRET FOUND</span>The Diamond Tunnel</h2><p style="text-align:center">A glittering side tunnel! One special rock blocks the way. Drill it and the treasure inside is yours.</p>', [{ id: 'go', label: 'Enter the tunnel ⏎' }]);
    guard(gen);
    var P = $('#panel'); P.classList.add('secret');
    var chip = $('#stageChip').textContent; $('#stageChip').textContent = '💎 DIAMOND TUNNEL';
    var item = POOLS.secret[0];
    await runDiv(item, { secret: true, fade: true });
    guard(gen);
    P.classList.remove('secret'); $('#stageChip').textContent = chip;
    S.trophies.push('Heart Diamond'); S.loot.legendary++;
    SC.flash = 0.9; SC.flashCol = '#c8f8ff'; AU.play('coin', 'legendary');
    var rs = rigScreen(); addGems(60, 'legendary', rs.x, rs.y - 40);
    await modal('<div class="legend"><div class="big">💎</div></div><h2 style="text-align:center"><span class="sm">LEGENDARY ITEM</span>Heart Diamond</h2><p style="text-align:center">+60 gems. Only miners who poke at strange sparkles ever find this. Mr. Mudabbir walked right past it.</p>', [{ id: 'ok', label: 'Awesome ⏎' }]);
    guard(gen);
  }

  async function runBoss(gen) {
    S.boss = true; S.stage = 4; AU.mode = 'boss';
    clearPanel('🌋 Breaking into the core...');
    SC.flash = 1; SC.flashCol = '#ff8a3a'; SC.shake = 16; AU.play('break');
    await wait(250); guard(gen);
    SC.mode = 'boss'; SC.worm.rise = 0;
    $('#stageChip').textContent = 'THE CORE · BOSS';
    $('#panel').classList.add('boss');
    banner('THE CORE', 'ROCKJAW', 'The worm that guards the Heart of the Mountain');
    await tween(1600, function (f) { SC.worm.rise = f; });
    AU.play('roar'); SC.shake = 14;
    guard(gen);
    await modal('<h2><span class="sm">BOSS FIGHT</span>🪱 Rockjaw the Core Worm</h2><p>Rockjaw\'s attacks are the hardest divisions in the mine: 4-digit numbers with <b>hidden zeros</b>.</p><p>Every correct step zaps it with a freeze beam. A sonar check freezes it solid. Freeze it, and it falls asleep and goes home.</p>' + ruleBox('zero'),
      [{ id: 'go', label: 'Bring it on ⏎' }]);
    guard(gen);
    $('#bossBar').classList.remove('hidden'); S.bossHP = 100; $('#bossFill').style.width = '100%';
    var bossItems = BOSS_PLAN.map(draw), est = 0;
    bossItems.forEach(function (it) {
      if (it.type === 'div') { var BP = MD.longDiv(it.dividend, it.divisor); est += BP.steps.length - 2 * BP.cycles.filter(function (c) { return c.q === 0; }).length + 3; }
      else est += 3;
    });
    S.bossDmg = 96 / est;
    retryQ = null;
    var n = 0;
    while (n < bossItems.length) {
      var item = bossItems[n]; n++;
      $('#itemCount').textContent = 'Attack ' + n + ' / ' + BOSS_PLAN.length;
      await rulesFor(item, BOSS_PLAN[n - 1], gen);
      var bossBet = 0;
      if (n === 1 && S.gems >= 20) { bossBet = await offerBet(true); guard(gen); }
      SC.worm.laugh = 1; AU.play('roar'); SC.shake = 8;
      toast('🪱 ROCKJAW: "' + (item.type === 'div' ? 'DIVIDE THIS, TINY DRILL: ' + fmt(item.dividend) + ' ÷ ' + item.divisor + '!' : item.type === 'crate' ? 'SOLVE MY CRATE RIDDLE!' : item.type === 'solo' ? 'NO HINTS THIS TIME: ' + fmt(item.dividend) + ' ÷ ' + item.divisor + '!' : item.skill === 'convert' ? 'CONVERT THIS, IF YOU CAN!' : 'CRACK MY CRYSTAL LOCK!') + '"', 'legendary wrap', sceneW() * 0.55, SC.H - 190);
      await wait(700); guard(gen);
      var res = await runItem(item, { boss: true, forceSonar: item.type === 'div', fade: true });
      guard(gen);
      if (res && res.sonar) { bossZap(true); SC.worm.frozen = 0.6; setTimeout(function () { SC.worm.frozen = 0; }, 900); }
      await afterItem(item, res, bossBet); guard(gen);
    }
    // defeat
    finalSprint();
    $('#bossFill').style.width = '0%';
    var W = SC.worm;
    SC.zap = 0.8; AU.play('zap'); AU.play('sonar'); SC.flash = 0.8; SC.flashCol = '#c8f8ff'; SC.shake = 18; hitStop = 0.3;
    W.frozen = 1; await wait(1200); guard(gen);
    W.sleep = 1; floatText(W.hx + 40, W.hy - 110, 'Zzz...', '#e6f6ff', 44);
    await wait(1200); guard(gen);
    await tween(2000, function (f) { W.sink = f; });
    AU.play('fanfare');
    banner('VICTORY', 'ROCKJAW SENT HOME', 'It curled up in the magma for a long nap');
    S.trophies.push('Heart of the Mountain');
    var rs = rigScreen(); burst(rs.x, rs.y, 60, { cols: ['#ffd57a', '#fff', '#ff8a3a', '#7ee8ff'], world: false, g: 300, type: 'gem', min: 200, max: 600 });
    dropLoot(3);
    await wait(2600); guard(gen);
    $('#bossBar').classList.add('hidden');
  }

  function bagHud() { var b = $('#bagCount'); if (b) { b.textContent = S.bag.length; pop('#bagBtn'); } }
  function bagIcons() {
    var ord = ['legendary', 'epic', 'rare', 'common'];
    return ord.filter(function (r) { return S.loot[r]; }).map(function (r) { return '<span class="bagit ' + r + '"><i>' + LOOTN[r][2] + '</i><b>×' + S.loot[r] + '</b><small>' + LOOTN[r][0] + '</small></span>'; }).join('') || '<span style="opacity:.7">Empty so far. Drill to find loot!</span>';
  }
  function openBag() {
    var tro = S.trophies.length ? '<p style="text-align:center">🏆 Trophies: <b>' + S.trophies.join(', ') + '</b></p>' : '';
    var upg = S.upgrades.length ? '<p style="text-align:center">Rig upgrades: ' + S.upgrades.map(function (u) { var U = UPGRADES.filter(function (x) { return x.id === u; })[0]; return U.icon + ' ' + U.name; }).join(' · ') + '</p>' : '';
    return modal('<h2><span class="sm">YOUR HAUL</span>🎒 Loot Bag</h2><div class="bagrow big">' + bagIcons() + '</div>' + tro + upg + '<p style="text-align:center;opacity:.8">💎 ' + S.gems + ' gems to bet with</p>', [{ id: 'x', label: 'Back to drilling ⏎' }], { esc: 'x' });
  }
  function rulesMastered() { return RULE_ORDER.filter(isMastered).length; }

  async function results(gen) {
    S.finished = true;
    var mastered = rulesMastered();
    var stars = mastered >= RULES_TOTAL ? 3 : mastered >= RULES_TOTAL - 2 ? 2 : 1;
    var score = S.depth + S.gems;
    var beat = S.depth > S.tutor;
    var acc = S.answered ? Math.round(S.correct / S.answered * 100) : 0;
    var mins = Math.max(1, Math.round((Date.now() - S.startT) / 60000));
    try {
      localStorage.setItem('pq10:' + GAME_ID, JSON.stringify({ done: true, stars: stars, score: score, rulesMastered: mastered, rulesTotal: RULES_TOTAL, secret: !!S.secretFound, ts: Date.now() }));
    } catch (e) { /* storage blocked */ }
    try { if (window.parent) window.parent.postMessage({ pq10: 'done', game: GAME_ID }, '*'); } catch (e) { /* ignore */ }
    var ruleRows = RULE_ORDER.map(function (k) {
      var s = ruleStars(k);
      return '<div class="rrow"><span>' + RULES[k].name + '</span><span class="stars">' + [0, 1, 2].map(function (i) { return i < s ? '★' : '<span class="off">★</span>'; }).join('') + (isMastered(k) ? ' ✅' : '') + '</span></div>';
    }).join('');
    var html = '<div class="results"><h2><span class="sm">MINE CONQUERED · ' + mins + ' MIN</span>You reached the core!</h2>' +
      '<div class="bigstars">' + [0, 1, 2].map(function (i) { return i < stars ? '★' : '<span class="off">★</span>'; }).join('') + '</div>' +
      '<div class="resgrid">' +
      '<div class="rescard"><h3>RULES MASTERED</h3><div class="bigv">' + mastered + ' / ' + RULES_TOTAL + '</div><p style="font-size:16px;opacity:.75;margin:0 0 6px">Mastered = 4+ right at 85%+ accuracy</p>' + ruleRows + '</div>' +
      '<div class="rescard"><h3>BEAT THE TUTOR?</h3><div class="bigv" style="color:' + (beat ? '#6cf08a' : '#9ec0ff') + '">' + (beat ? 'YOU WON! 🏆' : 'Mr. M won this time') + '</div>' +
      '<div class="rrow"><span>You</span><b>' + S.depth + ' m</b></div><div class="rrow"><span>Mr. Mudabbir</span><b>' + S.tutor + ' m</b></div><div class="rrow"><span>' + (beat ? 'You won by' : 'He won by') + '</span><b>' + Math.abs(S.depth - S.tutor) + ' m</b></div>' +
      (S.busted ? '<div class="rrow"><span>Times you caught his mistakes</span><b>🚨 ' + S.busted + '</b></div>' : '') +
      '<div class="rrow"><span>Accuracy</span><b>' + acc + '%</b></div><div class="rrow"><span>Best clean-step streak</span><b>🔥 ' + S.best + '</b></div></div>' +
      '<div class="rescard"><h3>LOOT</h3><div class="bigv">💎 ' + S.gems + '</div>' +
      '<div class="bagrow mini">' + bagIcons() + '</div>' + '<div class="rrow"><span>Trophies</span><b>' + (S.trophies.join(', ') || '-') + '</b></div>' +
      (S.upgrades.length ? '<div class="rrow"><span>Upgrades</span><b>' : '<div class="rrow" style="display:none"><b>') + S.upgrades.map(function (u) { var U = UPGRADES.filter(function (x) { return x.id === u; })[0]; return '<span class="upg" title="' + U.name + '">' + U.icon + ' ' + U.name + '</span>'; }).join('') + '</b></div></div>' +
      '<div class="rescard"><h3>SECRET</h3><div class="bigv">' + (S.secretFound ? '💎 FOUND!' : '??? not found') + '</div><p style="font-size:18px;opacity:.85">' + (S.secretFound ? 'You found the Diamond Tunnel. True miner instincts.' : 'Something in the Cave Pockets layer was twinkling. Next time, poke the rock!') + '</p>' +
      '<div class="rrow"><span>Sonar checks used</span><b>📡 ' + S.sonarUses + '</b></div></div>' +
      '</div></div>';
    AU.play('fanfare');
    var b = await modal(html, [{ id: 'again', label: '↺ Play again', alt: true }, { id: 'map', label: 'Back to Quest Map ⏎' }], { width: 'min(980px, 95vw)', cls: 'resm' });
    if (b === 'map') location.href = '../index.html'; else location.reload();
  }

  async function mainFlow(skipIntro) {
    var gen = GEN;
    try {
      showGame();
      SC.mode = 'mine';
      if (!skipIntro) await intro(gen);
      for (var i = 0; i < STAGES.length; i++) {
        await runStage(i, gen);
        guard(gen);
        clearPanel('✅ Layer clear!'); await openChest(i); guard(gen);
        if (i < STAGES.length - 1) { await pickUpgrade(); guard(gen); }
      }
      await enterRun(gen, { pal: 'core', hazard: 2, lava: true, boss: true, mTime: 26, blast: true, banner: ['THE CORE', 'LAVA RUN', 'Dodge the lava drips. Rockjaw is waiting!'], tips: ['Pebble says: Rockjaw HATES zeros. Write every one!', 'Pebble says: check it! quotient × divisor + remainder = dividend.'] });
      await runBoss(gen);
      await results(gen);
    } catch (e) { if (!(e instanceof Abort)) { throw e; } }
  }

  async function bossFlow() {
    var gen = GEN;
    try { await runBoss(gen); await results(gen); } catch (e) { if (!(e instanceof Abort)) throw e; }
  }

  function debugSkip() {
    GEN++; closeAllModals(); INPUT = null; retryQ = null;
    RUN.abort();
    showGame();
    RULE_ORDER.forEach(function (r) { if (S.unlocked.indexOf(r) < 0) S.unlocked.push(r); });
    hud();
    $('#controls').innerHTML = ''; $('#work').innerHTML = '';
    bossFlow();
    return 'boss';
  }

  // Buttons
  $('#startBtn').addEventListener('click', function () { AU.init(); AU.play('break'); mainFlow(false); });
  $('#skipBtn').addEventListener('click', function () { AU.init(); mainFlow(true); });
  [$('#startBtn'), $('#skipBtn')].forEach(hov);
  if (lsGet('pq10:' + GAME_ID)) { $('#skipBtn').textContent = 'Skip intro (you have played before) ›'; }
  $('#ruleBookBtn').addEventListener('click', function () { if (!MODAL) openRuleBook(); });
  $('#bagBtn').addEventListener('click', function () { if (!MODAL) openBag(); });
  $('#muteBtn').addEventListener('click', function () { AU.init(); AU.setMute(!AU.muted); $('#muteBtn').innerHTML = AU.muted ? '🔇' : '🔊'; });
  $('#muteBtn').innerHTML = AU.muted ? '🔇' : '🔊';
  ['#ruleBookBtn', '#bagBtn', '#muteBtn', '#backBtn'].forEach(function (s) { hov($(s)); });
  window.addEventListener('pointerdown', function () { AU.init(); }, { once: true });
  document.addEventListener('mousedown', function (e) { if (e.target.closest && e.target.closest('button')) e.preventDefault(); });

  window.__pq10 = {
    gameId: GAME_ID,
    items: MD.items.map(function (i) { var o = { skill: i.skill, prompt: i.prompt, answer: i.answer }; if (i.choices) o.choices = i.choices.slice(); if (i.verdict) o.verdict = i.verdict; return o; }),
    debugSkip: debugSkip,
    state: function () { return S; },
    expect: function () { return MODAL ? { kind: 'modal', text: MODAL.el.textContent.slice(0, 80) } : EXP; },
    run: { state: function () { return RUN.state(); }, warp: function (x) { return RUN.warp(x); } },
    secretPos: function () { var s = SC.secret; return s ? { x: s.x, y: s.layer * LH + LH / 2 - SC.camY } : null; }
  };
})();
