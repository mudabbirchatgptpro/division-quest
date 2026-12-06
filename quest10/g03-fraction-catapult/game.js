/* FRACTION SIEGE: Phaser world + game flow. */
(function () {
  'use strict';
  const GAME_ID = 'g03-fraction-catapult';
  const BANK = window.FS_BANK, FR = BANK.FR, RULES = BANK.RULES, AU = window.FS_AUDIO, SFX = AU.sfx;
  const FONT = '"Avenir Next","Arial Rounded MT Bold","Trebuchet MS",sans-serif';
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------- fraction html ----------
  const frHTML = (n, d) => `<span class="fr"><span class="n">${n}</span><span class="d">${d}</span></span>`;
  const fracify = (s) => String(s).replace(/\{([\d?]+)\/([\d?]+)\}/g, (m, n, d) => frHTML(n, d)).replace(/\{(\d+)\}/g, '$1');
  const fracifyLoose = (s) => String(s).replace(/(\d+) (\d+)\/(\d+)/g, (m, w, n, d) => w + frHTML(n, d)).replace(/(\d+)\/(\d+)/g, (m, n, d) => frHTML(n, d));
  const BAR_COLORS = ['#ffb347', '#6fd3ff', '#7ee081', '#ff8fb1', '#b48cff'];
  function barHTML(n, d, color, delay) {
    const rows = [];
    let left = n, k = 0;
    do {
      const fill = Math.min(d, left); left -= fill;
      const cells = [];
      const D = Math.min(d, 40);
      const fN = Math.round(fill * D / d);
      for (let i = 0; i < D; i++) cells.push(`<i class="${i < fN ? 'f' : ''}" style="${i < fN ? `background:${color};animation-delay:${delay + i * 0.06 + k * 0.4}s` : ''}"></i>`);
      rows.push(`<div class="fbar"><div class="cells">${cells.join('')}</div><span class="lab">${k === 0 ? frHTML(n, d) : ''}</span></div>`);
      k++;
    } while (left > 0 && k < 3);
    return rows.join('');
  }

  // ---------- data ----------
  const AMMO = {
    comet: { em: '☄️', name: 'Comet Cat', ds: '+3 bonus gems on every hit. Leaves a blazing sparkle trail.', rar: 'COMMON', col: 0xff9f43, stripe: 0xd9661a, trail: [0xffd65c, 0xff7b1c] },
    dark: { em: '🔮', name: 'Dark Energy Cat', ds: '+6 gems on every hit. Wrapped in a purple dark-energy aura!', rar: 'EPIC', col: 0x5b3fd6, stripe: 0x2a1670, trail: [0xb14cff, 0x6a00ff] },
    bubble: { em: '🫧', name: 'Bubble Cat', ds: 'Bubble Shield: your first miss each tower keeps your streak AND your bet.', rar: 'RARE', col: 0x7fe3ff, stripe: 0x2fa8d6, trail: [0xbff4ff, 0xffffff] },
    thunder: { em: '⚡', name: 'Thunder Cat', ds: 'Every 3-hit streak zaps a BONUS slime home.', rar: 'RARE', col: 0xffe04a, stripe: 0xc99a00, trail: [0xfff59d, 0xffffff] },
    frost: { em: '❄️', name: 'Frost Cat', ds: '+10 bonus gems on hard shots (4 stars and up).', rar: 'RARE', col: 0xcfe9ff, stripe: 0x7fb2e6, trail: [0xe0f7ff, 0x9fd8ff] },
    lucky: { em: '🍀', name: 'Lucky Cat', ds: 'Loot chests drop twice as often.', rar: 'COMMON', col: 0x7ee081, stripe: 0x2f9a45, trail: [0xb6ffb0, 0x7ee081] },
    golden: { em: '🌟', name: 'Golden Moon Cat', ds: 'LEGENDARY: +12 gems on every hit.', rar: 'LEGENDARY', col: 0xffcf4a, stripe: 0xd4920a, trail: [0xfff3b0, 0xffcf4a] }
  };
  const CAT_IMG = {};
  let TUTOR_IMG = null;
  const catIcon = (k, size) => CAT_IMG[k] ? `<img src="${CAT_IMG[k]}" alt="${AMMO[k].name}" style="width:${size}px;height:${size}px"><span class="badge">${AMMO[k].em}</span>` : AMMO[k].em;
  const RAR_COL = { COMMON: '#cfd8dc', RARE: '#4fc3ff', EPIC: '#c77dff', LEGENDARY: '#ffcf4a' };
  const LOOT = {
    common: { w: 60, gems: 5, items: ['Fish Snack 🐟', 'Yarn Ball 🧶', 'Catnip Sprig 🌿', 'Shiny Pebble 🪨'] },
    rare: { w: 28, gems: 15, items: ['Silver Bell 🔔', 'Comet Feather 🪶', 'Moon Map 🗺️', 'Jelly Jar 🫙'] },
    epic: { w: 10, gems: 30, items: ['Royal Cape 🧣', 'Thunder Collar ⚡', 'Crystal Paw 💠'] },
    legendary: { w: 2, gems: 60, items: ['Dark Matter Yarn 🌌', 'Crown of the First Cat 👑'] }
  };
  const PRAISE = {
    equiv: ['Same multiplier up AND down. Rename master!', 'You scaled the top and the bottom together. Perfect rename.'],
    compare: ['You matched the bottoms first. That is exactly what beats the 5/8 trap.', 'Bigger bottom means smaller pieces, and you did not fall for it!', 'Common bottom, then compare the tops. Textbook siege math.'],
    add: ['Renamed both, added only the tops. Exactly right.', 'You kept the bottom the same. Slimes HATE that.', 'Common bottom first. That is how real engineers build power.'],
    sub: ['Common bottom, then subtract the tops. Clean shot!', 'You renamed before subtracting. That is the whole trick.'],
    of: ['Divide by the bottom, times the top. Ammo counted perfectly.', 'Your answer is less than the total, just like it should be. Smart gunner.'],
    decimal: ['You counted places in BOTH factors. That kills the decimal trap.', 'Decimal point landed exactly right. Mr. Mudabbir is sweating.'],
    simp: ['Divided all the way down. That is a truly simplest fraction.', 'Biggest common divisor, first try. Clean!'],
    mixed: ['Wholes with wholes, pieces with pieces. Perfect mixed-number shot.', 'You traded (or borrowed) a whole exactly right. That is the hard part!'],
    mixconv: ['Pieces turned into wholes like a pro.', 'Wholes × bottom + top. Exactly the trick.'],
    mult: ['Top × top, bottom × bottom, then simplified. Textbook!', 'You knew "of" means times. That is real fraction power.'],
    scale: ['No calculator needed: you reasoned about MORE or LESS than 1. Big-brain move.', 'Size sense! That is how mathematicians check their answers.'],
    div: ['You counted how many pieces fit. Dividing by a fraction made it BIGGER, and you were not fooled.', 'Sharing a piece made it smaller. You multiplied the bottom. Perfect split.'],
    word: ['Two steps, no skipping. You wrote down step 1 and used it. That is exactly how to beat word problems.', 'Multi-step siege cleared! You did not stop after step 1.']
  };
  // HARDEST FIRST: the run opens with stretch skills (divide, multiply, 2-step word problems) and gets lighter
  // toward the end. The boss still finishes hard. Each rule card still appears right before its first use.
  const STAGES = [
    { name: 'Meadow Walls', sub: 'Tower 1 of 4 · the TOUGHEST shots first', theme: 0, slots: ['div', 'mult', 'word', 'mixed', 'div', 'word', 'mult', 'mixed', 'decimal', 'div', 'word'] },
    { name: 'Sunset Ramparts', sub: 'Tower 2 of 4', theme: 1, slots: ['of', 'mult', 'scale', 'sub', 'add', 'mixed', 'of', 'word', 'div', 'decimal', 'add', 'mixconv'] },
    { name: 'Moonlit Keep', sub: 'Tower 3 of 4', theme: 2, slots: ['add', 'sub', 'of', 'mixconv', 'compare', 'mixed', 'add', 'sub', 'of', 'compare', 'decimal', 'simp'] },
    { name: 'Aurora Peak', sub: 'Tower 4 of 4', theme: 4, slots: ['compare', 'equiv', 'compare', 'simp', 'equiv', 'compare', 'add', 'equiv', 'compare', 'simp', 'equiv'] }
  ];
  const TOTAL_SLOTS = STAGES.reduce((a, st) => a + st.slots.length, 0);
  const RULE_ORDER = ['R1', 'R2', 'R3', 'R4', 'RM', 'R5', 'RX', 'RV', 'RD'];

  // ---------- state ----------
  const S = {
    gems: 0, rival: 0, streak: 0, best: 0, answered: 0, correct: 0, owned: [], ammo: 'comet',
    rules: {}, unlocked: new Set(), loot: [], secret: false, used: new Set(), towerStars: [], skip: false,
    bubbleUsed: false, started: false, finished: false, current: null, stage: 0, boss: null, rolfPokes: 0, whisker: false,
    slotN: 0, charge: 0, running: false, runs: []
  };
  RULE_ORDER.forEach(r => S.rules[r] = { c: 0, a: 0 });
  let pending = null; // resolver for the active interaction (used by debugSkip)
  let rivalSeed = 7;
  const rrand = () => { rivalSeed = (rivalSeed * 16807) % 2147483647; return rivalSeed / 2147483647; };
  const has = (k) => S.owned.includes(k);

  // ---------- Phaser scene ----------
  const THEMES = [
    { sky: ['#3fa8ec', '#8fd8ff', '#e2fbff'], hills: [0x3f9a55, 0x68c25a], grass: 0x6cc04a, dirt: 0x7a4a2a, block: [0xffb36b, 0xb8662a], slime: [0x8bf06a, 0x3f9a2a], stars: false, moon: 0.55, sun: '#fff7c2' },
    { sky: ['#2c1454', '#c2456b', '#ffb36b'], hills: [0x4a2456, 0x7a3a66], grass: 0x5c9f45, dirt: 0x6a3c24, block: [0xff8fb1, 0xa83a62], slime: [0x6fd3ff, 0x2a7fb0], stars: false, moon: 0.75, sun: '#ffd3a0' },
    { sky: ['#050a22', '#16245e', '#34478f'], hills: [0x16233f, 0x22355c], grass: 0x2f6e3f, dirt: 0x3a2618, block: [0x6fd3ff, 0x2a6f9e], slime: [0xff8fd8, 0xb03a8a], stars: true, moon: 1, sun: null },
    { sky: ['#12041c', '#3e1052', '#9a2f6a'], hills: [0x220b33, 0x3a1450], grass: 0x3b5e2f, dirt: 0x2a1810, block: [0xb48cff, 0x5a3a9e], slime: [0xc77dff, 0x6a2fb0], stars: true, moon: 1, sun: null },
    { sky: ['#06142a', '#0f3a4f', '#2b7a78'], hills: [0x0d2a36, 0x16424a], grass: 0x2f7a55, dirt: 0x2a2018, block: [0x7be0c3, 0x2a8a72], slime: [0xffd65c, 0xc99a00], stars: true, moon: 0.9, sun: null, aurora: true }
  ];
  const GROUND = 520, PIV = { x: 250, y: 455 }, ARM_REST = 2.7, ARM_FIRE = 5.0, MOON = { x: 560, y: 205 };

  class Siege extends Phaser.Scene {
    constructor() { super('siege'); }
    create() {
      window.SCN = this;
      this.blocks = []; this.slimes = []; this.guards = []; this.king = null; this.aiming = false; this.theme = 0;
      this.makeTextures();
      const sky = this.textures.createCanvas('sky', 1280, 800); this.skyTex = sky;
      this.add.image(640, 400, 'sky').setDepth(-10);
      this.starsGrp = [];
      for (let i = 0; i < 70; i++) {
        const s = this.add.image(rand(0, 1280), rand(0, 420), 'dot').setScale(rand(0.2, 0.6)).setDepth(-9).setAlpha(0);
        this.starsGrp.push(s);
        this.tweens.add({ targets: s, alpha: { from: 0.2, to: 1 }, duration: rand(600, 1800), yoyo: true, repeat: -1, delay: rand(0, 1500), paused: true });
      }
      this.moon = this.add.image(MOON.x, MOON.y, 'moon').setDepth(-8).setInteractive({ useHandCursor: true });
      this.moonGlow = this.add.image(MOON.x, MOON.y, 'glow').setDepth(-8.5).setScale(2.2).setAlpha(0.35).setBlendMode('ADD');
      this.tweens.add({ targets: this.moonGlow, scale: 2.6, alpha: 0.5, duration: 2200, yoyo: true, repeat: -1 });
      this.moon.on('pointerover', () => this.moon.setScale(1.06));
      this.moon.on('pointerout', () => this.moon.setScale(1));
      this.moon.on('pointerdown', () => { if (!this.aiming) onMoonPoke(); });
      // moon "wink" every so often: curiosity bait
      this.time.addEvent({ delay: 9000, loop: true, callback: () => { this.tweens.add({ targets: this.moon, angle: { from: -8, to: 8 }, duration: 160, yoyo: true, repeat: 2 }); } });
      this.clouds = [];
      for (let i = 0; i < 5; i++) { const c = this.add.image(rand(0, 1280), rand(90, 300), 'cloud').setScale(rand(0.6, 1.2)).setAlpha(0.85).setDepth(-7); c.sp = rand(6, 18); this.clouds.push(c); }
      this.hills = this.add.graphics().setDepth(-6);
      this.groundG = this.add.graphics().setDepth(5);
      this.matter.add.rectangle(640, GROUND + 40, 2400, 80, { isStatic: true, friction: 1, label: 'ground' });
      this.matter.world.setGravity(0, 1.1);
      // catapult
      this.cataBase = this.add.graphics().setDepth(3);
      this.drawCatapultBase();
      this.arm = this.add.container(PIV.x, PIV.y).setDepth(2);
      const ag = this.add.graphics();
      ag.fillStyle(0x6b3b1d).fillRoundedRect(-14, -7, 118, 14, 6);
      ag.fillStyle(0x8d5428).fillRoundedRect(-14, -7, 118, 6, 4);
      ag.fillStyle(0x4a2a12).fillCircle(0, 0, 9);
      ag.fillStyle(0x5a3216).slice(100, 6, 22, 0, Math.PI, false).fillPath();
      ag.lineStyle(4, 0x3a1e0a).beginPath().arc(100, 6, 22, 0, Math.PI, false).strokePath();
      this.arm.add(ag); this.arm.rotation = ARM_REST;
      this.loadCat();
      // Rolf the commander
      this.rolf = this.add.image(78, GROUND - 46, 'rolf').setDepth(6).setInteractive({ useHandCursor: true });
      this.rolfIdle = this.tweens.add({ targets: this.rolf, scaleY: 0.96, scaleX: 1.03, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.rolf.on('pointerdown', () => { if (!this.aiming) onRolfPoke(); });
      // Bix the squire works the catapult
      this.hero = this.add.image(345, GROUND + 2, 'hero_idle0').setOrigin(0.5, 86 / 88).setDepth(6);
      this.heroBob = this.tweens.add({ targets: this.hero, scaleY: 0.97, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.time.addEvent({ delay: 2600, loop: true, callback: () => { if (this.heroFace) return; this.hero.setTexture('hero_idle1'); this.time.delayedCall(140, () => { if (!this.heroFace) this.hero.setTexture('hero_idle0'); }); } });
      // the rival tutor, floating on his cloud
      this.tutor = this.add.image(410, 165, 'tutor').setDepth(-5); this.tutor.baseY = 165;
      this.tutorTag = this.add.text(410, 236, 'Mr. Mudabbir', { fontFamily: FONT, fontSize: '20px', fontStyle: '900', color: '#9fd8ff', stroke: '#1a0d29', strokeThickness: 5 }).setOrigin(0.5).setDepth(-5);
      this.tweens.add({ targets: [this.tutor, this.tutorTag], y: '-=10', duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      // aiming crosshair
      this.cross = this.add.image(0, 0, 'cross').setDepth(30).setVisible(false);
      this.input.on('pointermove', (p) => { if (this.aiming) this.cross.setPosition(p.x, p.y); });
      this.input.on('pointerdown', (p) => { if (this.aiming) this.aimShot(p.x, p.y); });
      // burst emitter
      this.burst = this.add.particles(0, 0, 'dot', { speed: { min: 120, max: 420 }, lifespan: 700, scale: { start: 1, end: 0 }, gravityY: 500, emitting: false }).setDepth(25);
      this.starBurst = this.add.particles(0, 0, 'star', { speed: { min: 150, max: 380 }, lifespan: 900, scale: { start: 0.8, end: 0 }, rotate: { min: 0, max: 360 }, gravityY: 300, emitting: false }).setDepth(26);
      this.hearts = this.add.particles(0, 0, 'heart', { speed: { min: 40, max: 160 }, angle: { min: 220, max: 320 }, lifespan: 1000, scale: { start: 0.9, end: 0.2 }, alpha: { start: 1, end: 0 }, gravityY: -60, emitting: false }).setDepth(26);
      this.setTheme(0);
      this.buildTowers(0, 7);
      // slime hops
      this.time.addEvent({ delay: 700, loop: true, callback: () => {
        const live = this.slimes.filter(s => s.active && s.body && Math.abs(s.body.velocity.y) < 0.05);
        if (live.length) { const s = pick(live); s.setVelocityY(-2.4); }
      } });
      window.__sceneReady && window.__sceneReady();
    }
    update(t, dt) {
      this.clouds.forEach(c => { c.x += c.sp * dt / 1000; if (c.x > 1400) c.x = -150; });
      if (this.loaded) { const p = this.bucketPos(); this.loaded.setPosition(p.x, p.y); this.loaded.rotation = this.arm.rotation - ARM_REST; }
      for (const b of this.blocks) if (b.active && (b.y > 950 || b.x > 1500 || b.x < -200)) b.destroy();
      this.blocks = this.blocks.filter(b => b.active);
    }
    // ---------- textures ----------
    makeTextures() {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      const gen = (key, w, h, fn) => { g.clear(); fn(g); g.generateTexture(key, w, h); };
      window.FS_RUN.makeCharTextures(this);
      gen('dot', 12, 12, g => { g.fillStyle(0xffffff).fillCircle(6, 6, 6); });
      gen('glow', 64, 64, g => { for (let r = 32; r > 0; r -= 2) { g.fillStyle(0xfff3c4, 0.05).fillCircle(32, 32, r); } });
      gen('star', 30, 30, g => { g.fillStyle(0xffe066); const pts = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 14, a = -Math.PI / 2 + i * Math.PI / 5; pts.push({ x: 15 + r * Math.cos(a), y: 15 + r * Math.sin(a) }); } g.fillPoints(pts, true); });
      gen('heart', 24, 22, g => { g.fillStyle(0xff6fae).fillCircle(7, 7, 6).fillCircle(17, 7, 6).fillTriangle(1, 9, 23, 9, 12, 21); });
      gen('cloud', 180, 80, g => { g.fillStyle(0xffffff, 0.9); [[40, 50, 28], [75, 36, 34], [115, 44, 30], [145, 54, 22], [90, 58, 26]].forEach(([x, y, r]) => g.fillCircle(x, y, r)); });
      gen('cross', 60, 60, g => { g.lineStyle(4, 0xffffff).strokeCircle(30, 30, 22); g.lineStyle(4, 0xff5ec8).strokeCircle(30, 30, 12); g.lineStyle(3, 0xffffff).lineBetween(30, 0, 30, 18).lineBetween(30, 42, 30, 60).lineBetween(0, 30, 18, 30).lineBetween(42, 30, 60, 30); });
      gen('moon', 110, 110, g => {
        g.fillStyle(0xfff4cf).fillCircle(55, 55, 50);
        g.fillStyle(0xf0dca0).fillCircle(38, 40, 10).fillCircle(70, 66, 13).fillCircle(64, 30, 6).fillCircle(36, 74, 7);
        g.fillStyle(0xffffff, 0.5).fillCircle(42, 36, 4);
        // sleepy face
        g.lineStyle(3, 0xc9a85a).beginPath().arc(44, 56, 5, 0.2, Math.PI - 0.2).strokePath().beginPath().arc(66, 52, 5, 0.2, Math.PI - 0.2).strokePath();
        g.beginPath().arc(56, 70, 6, 0.3, Math.PI - 0.3).strokePath();
      });
      gen('balloon', 50, 90, g => { g.lineStyle(2, 0xffffff, 0.8).lineBetween(25, 52, 25, 90); g.fillStyle(0xff5ec8).fillEllipse(25, 28, 44, 52); g.fillStyle(0xffffff, 0.5).fillEllipse(17, 18, 10, 16); g.fillStyle(0xff5ec8).fillTriangle(20, 56, 30, 56, 25, 50); });
      Object.entries(AMMO).forEach(([k, a]) => gen('cat_' + k, 60, 60, g => this.drawCat(g, 30, 32, 1, a.col, a.stripe, k === 'golden' || k === 'dark')));
      gen('rolf', 100, 100, g => {
        this.drawCat(g, 50, 58, 1.55, 0x9aa3b5, 0x5a6378, false);
        // captain's hat
        g.fillStyle(0xc8323a).fillTriangle(16, 30, 84, 30, 50, 4);
        g.fillStyle(0x8a1a22).fillRect(16, 26, 68, 8);
        g.fillStyle(0xffcf4a).fillCircle(50, 18, 5);
      });
      THEMES.forEach((t, i) => gen('slime' + i, 64, 56, g => this.drawSlime(g, 32, 30, 1, t.slime[0], t.slime[1])));
      gen('king', 190, 180, g => {
        this.drawSlime(g, 95, 108, 2.6, 0xc77dff, 0x6a2fb0);
        g.fillStyle(0xffcf4a).fillPoints([{ x: 52, y: 52 }, { x: 62, y: 14 }, { x: 80, y: 40 }, { x: 95, y: 6 }, { x: 110, y: 40 }, { x: 128, y: 14 }, { x: 138, y: 52 }], true);
        g.fillStyle(0xff3e7a).fillCircle(95, 30, 6); g.fillStyle(0x4fc3ff).fillCircle(70, 42, 5).fillCircle(120, 42, 5);
        g.lineStyle(3, 0xa86c00).strokePoints([{ x: 52, y: 52 }, { x: 62, y: 14 }, { x: 80, y: 40 }, { x: 95, y: 6 }, { x: 110, y: 40 }, { x: 128, y: 14 }, { x: 138, y: 52 }], true);
      });
      gen('tutor', 120, 124, g => {
        g.fillStyle(0xffffff, 0.95); [[24, 108, 16], [46, 104, 20], [74, 104, 20], [96, 110, 14], [60, 114, 16]].forEach(([x, y, r]) => g.fillCircle(x, y, r));
        window.FS_RUN.drawMud(g, 22, 2, 1.15, 'smug');
      });
      g.destroy();
      ['tutor'].concat(Object.keys(AMMO).map(k => 'cat_' + k)).forEach(key => {
        try { const u = this.textures.getBase64(key); if (key === 'tutor') TUTOR_IMG = u; else CAT_IMG[key.slice(4)] = u; } catch (e) { /* emoji fallback */ }
      });
    }
    drawCat(g, cx, cy, s, col, stripe, glow) {
      if (glow) { for (let r = 30 * s; r > 18 * s; r -= 2) g.fillStyle(col, 0.06).fillCircle(cx, cy, r); }
      g.fillStyle(col).fillTriangle(cx - 19 * s, cy - 6 * s, cx - 14 * s, cy - 26 * s, cx - 3 * s, cy - 16 * s);
      g.fillTriangle(cx + 19 * s, cy - 6 * s, cx + 14 * s, cy - 26 * s, cx + 3 * s, cy - 16 * s);
      g.fillStyle(0xffa6c9).fillTriangle(cx - 15 * s, cy - 9 * s, cx - 13 * s, cy - 20 * s, cx - 7 * s, cy - 14 * s).fillTriangle(cx + 15 * s, cy - 9 * s, cx + 13 * s, cy - 20 * s, cx + 7 * s, cy - 14 * s);
      g.fillStyle(col).fillCircle(cx, cy, 20 * s);
      g.fillStyle(stripe).fillRect(cx - 2 * s, cy - 20 * s, 4 * s, 8 * s).fillRect(cx - 9 * s, cy - 18 * s, 3 * s, 6 * s).fillRect(cx + 6 * s, cy - 18 * s, 3 * s, 6 * s);
      g.fillStyle(0xffffff).fillCircle(cx - 7 * s, cy - 2 * s, 5.5 * s).fillCircle(cx + 7 * s, cy - 2 * s, 5.5 * s);
      g.fillStyle(0x1a0d29).fillCircle(cx - 6 * s, cy - 1 * s, 3 * s).fillCircle(cx + 8 * s, cy - 1 * s, 3 * s);
      g.fillStyle(0xffffff).fillCircle(cx - 5 * s, cy - 3 * s, 1.2 * s).fillCircle(cx + 9 * s, cy - 3 * s, 1.2 * s);
      g.fillStyle(0xff6f91).fillTriangle(cx - 3 * s, cy + 5 * s, cx + 3 * s, cy + 5 * s, cx, cy + 8 * s);
      g.fillStyle(0xff9fb8, 0.6).fillCircle(cx - 12 * s, cy + 7 * s, 3.5 * s).fillCircle(cx + 12 * s, cy + 7 * s, 3.5 * s);
      g.lineStyle(1.5 * s, 0x1a0d29, 0.7).lineBetween(cx - 8 * s, cy + 9 * s, cx - 22 * s, cy + 6 * s).lineBetween(cx - 8 * s, cy + 11 * s, cx - 22 * s, cy + 13 * s)
        .lineBetween(cx + 8 * s, cy + 9 * s, cx + 22 * s, cy + 6 * s).lineBetween(cx + 8 * s, cy + 11 * s, cx + 22 * s, cy + 13 * s);
      g.lineStyle(2 * s, 0x1a0d29, 0.9).beginPath().arc(cx - 2.5 * s, cy + 9 * s, 2.5 * s, 0, Math.PI).strokePath().beginPath().arc(cx + 2.5 * s, cy + 9 * s, 2.5 * s, 0, Math.PI).strokePath();
    }
    drawSlime(g, cx, cy, s, col, dark) {
      g.fillStyle(0x000000, 0.18).fillEllipse(cx, cy + 22 * s, 52 * s, 10 * s);
      g.fillStyle(dark).fillEllipse(cx, cy + 6 * s, 58 * s, 40 * s);
      g.fillStyle(col).fillEllipse(cx, cy + 4 * s, 54 * s, 38 * s).fillCircle(cx, cy - 6 * s, 16 * s);
      g.fillStyle(0xffffff, 0.45).fillEllipse(cx - 12 * s, cy - 6 * s, 10 * s, 14 * s);
      g.fillStyle(0xffffff).fillCircle(cx - 8 * s, cy + 2 * s, 6 * s).fillCircle(cx + 9 * s, cy + 2 * s, 6 * s);
      g.fillStyle(0x1a0d29).fillCircle(cx - 7 * s, cy + 3 * s, 3.2 * s).fillCircle(cx + 10 * s, cy + 3 * s, 3.2 * s);
      g.fillStyle(0xffffff).fillCircle(cx - 6 * s, cy + 1.5 * s, 1.2 * s).fillCircle(cx + 11 * s, cy + 1.5 * s, 1.2 * s);
      g.lineStyle(2.4 * s, 0x1a0d29, 0.85).beginPath().arc(cx + 1 * s, cy + 9 * s, 5 * s, 0.25, Math.PI - 0.25).strokePath();
    }
    blockTex(w, h, fill, edge) {
      const key = `b_${w}_${h}_${fill}`;
      if (this.textures.exists(key)) return key;
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(edge).fillRoundedRect(0, 0, w, h, 6);
      g.fillStyle(fill).fillRoundedRect(2, 2, w - 4, h - 5, 5);
      g.fillStyle(0xffffff, 0.35).fillRoundedRect(4, 3, w - 8, Math.min(6, h / 4), 3);
      g.lineStyle(2, edge, 0.5);
      if (w > h) { for (let x = 30; x < w - 10; x += 34) g.lineBetween(x, 4, x, h - 4); } else { for (let y = 26; y < h - 10; y += 28) g.lineBetween(4, y, w - 4, y); }
      g.generateTexture(key, w, h); g.destroy();
      return key;
    }
    drawCatapultBase() {
      const g = this.cataBase; g.clear();
      g.fillStyle(0x5a3216).fillPoints([{ x: 200, y: 505 }, { x: 300, y: 505 }, { x: 262, y: 452 }, { x: 238, y: 452 }], true);
      g.fillStyle(0x7a4520).fillRect(190, 496, 120, 14);
      g.fillStyle(0x3a1e0a).fillCircle(208, 510, 16).fillCircle(292, 510, 16);
      g.fillStyle(0x8d5428).fillCircle(208, 510, 10).fillCircle(292, 510, 10);
      g.fillStyle(0xffcf4a).fillCircle(208, 510, 3).fillCircle(292, 510, 3);
      g.fillStyle(0xffcf4a).fillTriangle(244, 470, 256, 470, 250, 480);
    }
    bucketPos() {
      const r = this.arm.rotation, lx = 100, ly = 10;
      return { x: PIV.x + lx * Math.cos(r) - ly * Math.sin(r), y: PIV.y + lx * Math.sin(r) + ly * Math.cos(r) };
    }
    loadCat() {
      if (this.loaded) this.loaded.destroy();
      this.loaded = this.add.image(0, 0, 'cat_' + S.ammo).setDepth(4).setScale(0.85);
      if (this.aura) { this.aura.destroy(); this.aura = null; }
      if (S.ammo === 'dark' || S.ammo === 'golden') {
        this.aura = this.add.particles(0, 0, 'dot', { follow: this.loaded, frequency: 60, lifespan: 700, speed: { min: 10, max: 40 }, scale: { start: 0.7, end: 0 }, alpha: { start: 0.8, end: 0 }, tint: S.ammo === 'dark' ? [0xb14cff, 0x6a00ff] : [0xffcf4a, 0xfff3b0], blendMode: 'ADD' }).setDepth(3);
      }
    }
    // ---------- theme ----------
    setTheme(i) {
      this.theme = i; const T = THEMES[i];
      const c = this.skyTex.getContext();
      const gr = c.createLinearGradient(0, 0, 0, 560);
      gr.addColorStop(0, T.sky[0]); gr.addColorStop(0.6, T.sky[1]); gr.addColorStop(1, T.sky[2]);
      c.fillStyle = gr; c.fillRect(0, 0, 1280, 800);
      if (T.aurora) {
        [['#59ffb0', 150, 0.22], ['#7be0ff', 230, 0.16], ['#c77dff', 300, 0.12]].forEach(([col, y0, a]) => {
          c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = 46; c.beginPath();
          for (let x = -20; x <= 1300; x += 20) c.lineTo(x, y0 + 40 * Math.sin(x / 170 + y0) + 18 * Math.sin(x / 61));
          c.stroke();
        });
        c.globalAlpha = 1;
      }
      if (T.sun) { const sg = c.createRadialGradient(1120, 120, 10, 1120, 120, 220); sg.addColorStop(0, T.sun); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(0, 0, 1280, 800); }
      this.skyTex.refresh();
      this.starsGrp.forEach(s => { const tw = this.tweens.getTweensOf(s)[0]; if (T.stars) { s.setVisible(true); tw && tw.resume(); } else { s.setVisible(false); tw && tw.pause(); } });
      this.moon.setAlpha(T.moon); this.moonGlow.setVisible(T.moon >= 0.75);
      this.clouds.forEach(cl => cl.setTint(i === 1 ? 0xffc2b0 : i >= 2 ? 0x7a7fb0 : 0xffffff).setAlpha(i >= 2 ? 0.45 : 0.85));
      const h = this.hills; h.clear();
      h.fillStyle(T.hills[0]);
      h.beginPath(); h.moveTo(0, GROUND);
      for (let x = 0; x <= 1280; x += 40) h.lineTo(x, GROUND - 120 - 60 * Math.sin(x / 210 + 1) - 30 * Math.sin(x / 90));
      h.lineTo(1280, GROUND); h.closePath(); h.fillPath();
      h.fillStyle(T.hills[1]);
      h.beginPath(); h.moveTo(0, GROUND);
      for (let x = 0; x <= 1280; x += 40) h.lineTo(x, GROUND - 50 - 35 * Math.sin(x / 150 + 3) - 15 * Math.sin(x / 60));
      h.lineTo(1280, GROUND); h.closePath(); h.fillPath();
      const g = this.groundG; g.clear();
      g.fillStyle(T.dirt).fillRect(0, GROUND + 12, 1280, 300);
      g.fillStyle(0x000000, 0.10).fillRect(0, GROUND + 70, 1280, 60);
      g.fillStyle(0x000000, 0.18).fillRect(0, GROUND + 130, 1280, 160);
      for (let x = 14; x < 1280; x += 46) {
        const y = GROUND + 34 + ((x * 37) % 220), r = 4 + ((x * 13) % 9);
        g.fillStyle(0x000000, 0.22).fillEllipse(x, y + 2, r * 2.4, r * 1.6);
        g.fillStyle(0xffffff, 0.10).fillEllipse(x, y, r * 2.2, r * 1.4);
      }
      g.lineStyle(3, 0x000000, 0.15);
      for (let x = 60; x < 1280; x += 180) { g.beginPath(); g.moveTo(x, GROUND + 14); g.lineTo(x + 12, GROUND + 40); g.lineTo(x + 4, GROUND + 66); g.strokePath(); }
      g.fillStyle(T.grass).fillRect(0, GROUND, 1280, 18);
      g.fillStyle(0xffffff, 0.15).fillRect(0, GROUND, 1280, 4);
      g.fillStyle(T.grass); for (let x = 0; x < 1280; x += 16) g.fillTriangle(x, GROUND + 1, x + 8, GROUND - 9 - (x % 5), x + 16, GROUND + 1);
    }
    clearWorld() {
      this.blocks.forEach(b => b.destroy()); this.blocks = [];
      this.slimes.forEach(s => s.destroy()); this.slimes = [];
      this.guards.forEach(s => s.destroy()); this.guards = [];
      if (this.king) { this.king.destroy(); this.king = null; }
    }
    addBlock(x, y, w, h) {
      const T = THEMES[this.theme];
      const b = this.matter.add.image(x, y, this.blockTex(w, h, T.block[0], T.block[1]), null, { friction: 0.9, frictionStatic: 1, restitution: 0.05, density: 0.0015, chamfer: { radius: 3 } }).setDepth(7);
      this.blocks.push(b); return b;
    }
    addSlime(x, surfaceY, key) {
      const s = this.matter.add.image(x, surfaceY - 24, key || ('slime' + this.theme), null, { friction: 1, restitution: 0.1, density: 0.001, chamfer: { radius: 10 } }).setDepth(8);
      s.setRectangle(46, 40, { chamfer: { radius: 10 }, friction: 1, density: 0.001 });
      s.setFixedRotation();
      s.setAlpha(0); this.tweens.add({ targets: s, alpha: 1, duration: 400, delay: rand(0, 400) });
      this.slimes.push(s); return s;
    }
    tower(x, levels) {
      const PH = [84, 70, 58], perches = [{ x, y: GROUND }];
      let base = GROUND;
      levels.forEach((w, i) => {
        const ph = PH[i] || 56, half = w / 2 - 13;
        this.addBlock(x - half, base - ph / 2, 22, ph);
        this.addBlock(x + half, base - ph / 2, 22, ph);
        this.addBlock(x, base - ph - 10, w, 20);
        base = base - ph - 20;
        perches.push({ x, y: base });
      });
      return perches;
    }
    buildTowers(si, n) {
      const EXTRA = [[700, 990, 1240, 640], [965, 1235, 660], [660, 1060], [700, 930, 1240]][si];
      this.clearWorld();
      const L = [
        [[860, [190, 150]], [1120, [150]]],
        [[830, [170, 140, 110]], [1100, [190, 150]]],
        [[790, [160, 130]], [990, [150, 120, 90]], [1180, [140]]],
        [[820, [170, 130]], [1080, [160, 130, 100]]]
      ][si];
      let perches = [];
      L.forEach(([x, lv]) => { perches = perches.concat(this.tower(x, lv)); });
      let k = 0; while (perches.length < n && k < EXTRA.length) perches.push({ x: EXTRA[k++], y: GROUND });
      perches.slice(0, n).forEach(p => this.addSlime(p.x, p.y));
    }
    slimesLeft() { return this.slimes.filter(s => s.active).length; }
    spawnWave(n) {
      const xs = shuffle([700, 820, 950, 1080, 1200, 1240]).slice(0, n);
      xs.forEach((x, i) => this.time.delayedCall(i * 180, () => { const s = this.addSlime(x, -20); s.setAlpha(1); SFX.boing(); }));
      return sleep(n * 180 + 900);
    }
    // ---------- Rolf + the rival ----------
    heroFeel(f, ms) {
      this.heroFace = f; this.hero.setTexture('hero_' + f);
      if (f === 'happy') this.tweens.add({ targets: this.hero, y: GROUND - 30, duration: 180, yoyo: true, ease: 'Quad.easeOut', onComplete: () => this.hero.setY(GROUND + 2) });
      else this.tweens.add({ targets: this.hero, x: { from: 341, to: 349 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => this.hero.setX(345) });
      clearTimeout(this.heroT); this.heroT = setTimeout(() => { this.heroFace = null; this.hero.setTexture('hero_idle0'); }, ms || 900);
    }
    rolfCheer() {
      this.heroFeel('happy');
      if (this.rolfBusy) return; this.rolfBusy = true; this.rolfIdle.pause();
      this.tweens.add({ targets: this.rolf, y: GROUND - 96, angle: 0, duration: 200, yoyo: true, ease: 'Quad.easeOut', onComplete: () => { this.rolf.y = GROUND - 46; this.rolfIdle.resume(); this.rolfBusy = false; } });
      this.hearts.explode(4, this.rolf.x, this.rolf.y - 40);
    }
    rolfSad() {
      this.heroFeel('ouch', 1100);
      if (this.rolfBusy) return; this.rolfBusy = true; this.rolfIdle.pause();
      this.rolf.setTint(0xb8b8d0);
      this.tweens.add({ targets: this.rolf, angle: { from: -10, to: 10 }, duration: 120, yoyo: true, repeat: 2, onComplete: () => { this.rolf.setAngle(0); this.rolf.clearTint(); this.rolfIdle.resume(); this.rolfBusy = false; } });
    }
    rolfFlip() {
      this.rolfBusy = true; this.rolfIdle.pause();
      this.tweens.add({ targets: this.rolf, y: GROUND - 170, duration: 380, yoyo: true, ease: 'Quad.easeOut', onComplete: () => { this.rolf.y = GROUND - 46; this.rolfIdle.resume(); this.rolfBusy = false; } });
      this.tweens.add({ targets: this.rolf, angle: 360, duration: 760, onComplete: () => this.rolf.setAngle(0) });
    }
    rivalShot(hit, pts) {
      const t = this.tutor; if (!t) return;
      this.tweens.add({ targets: t, scale: 1.15, duration: 140, yoyo: true });
      t.setTexture(hit ? 'mud_smug' : 'mud_shock').setScale(0.82); clearTimeout(this.tutT); this.tutT = setTimeout(() => t.active && t.setTexture('tutor').setScale(1), 1400);
      if (!hit) {
        this.tweens.add({ targets: t, angle: { from: -12, to: 12 }, duration: 110, yoyo: true, repeat: 2, onComplete: () => t.setAngle(0) });
        floatText(this, t.x, t.y - 70, 'Mr. M missed!', '#ffb0b8', 22);
        return;
      }
      const ghost = this.add.image(t.x + 30, t.y, 'dot').setScale(1.6).setTint(0x9fd8ff).setDepth(18).setBlendMode('ADD');
      const trail = this.add.particles(0, 0, 'dot', { follow: ghost, frequency: 20, lifespan: 380, scale: { start: 0.8, end: 0 }, tint: [0x6fd3ff, 0xffffff], blendMode: 'ADD' }).setDepth(17);
      const tx = rand(820, 1180), ty = rand(260, 420), x0 = ghost.x, y0 = ghost.y, o = { t: 0 };
      this.tweens.add({ targets: o, t: 1, duration: 650, onUpdate: () => { ghost.x = x0 + (tx - x0) * o.t; ghost.y = y0 + (ty - y0) * o.t - Math.sin(o.t * Math.PI) * 120; }, onComplete: () => {
        this.burst.setParticleTint(0x6fd3ff); this.burst.explode(12, tx, ty); ghost.destroy(); trail.stop(); this.time.delayedCall(500, () => trail.destroy());
      } });
      floatText(this, t.x, t.y - 70, '+' + pts, '#9fd8ff', 26);
    }
    buildBoss() {
      this.clearWorld();
      const p1 = this.tower(860, [120, 100, 80]), p2 = this.tower(1200, [120, 100]);
      [p1[3], p2[2]].forEach(p => { const s = this.addSlime(p.x, p.y, 'slime3'); this.guards.push(s); });
      this.slimes = [];
      this.king = this.add.image(1030, GROUND - 88, 'king').setDepth(8).setScale(0);
      this.tweens.add({ targets: this.king, scale: 1, duration: 800, ease: 'Back.easeOut' });
      this.time.delayedCall(820, () => this.kingIdle = this.tweens.add({ targets: this.king, scaleY: 0.94, scaleX: 1.05, y: GROUND - 84, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    }
    kingAttack() {
      if (!this.king) return;
      SFX.rumble(); this.cameras.main.shake(500, 0.012);
      this.tweens.add({ targets: this.king, y: GROUND - 160, duration: 260, yoyo: true, ease: 'Quad.easeOut', onYoyo: () => {} });
      this.time.delayedCall(520, () => { this.burst.setParticleTint(0xc77dff); this.burst.explode(30, this.king.x, GROUND); });
    }
    // ---------- shooting ----------
    swingArm() {
      return new Promise(res => {
        SFX.creak();
        this.tweens.add({ targets: this.arm, rotation: ARM_REST + 0.15, duration: 140, ease: 'Quad.easeOut', onComplete: () => {
          SFX.launch();
          this.tweens.add({ targets: this.arm, rotation: ARM_FIRE, duration: 200, ease: 'Cubic.easeIn', onComplete: () => {
            res();
            this.tweens.add({ targets: this.arm, rotation: ARM_REST, duration: 650, ease: 'Back.easeOut', delay: 150, onComplete: () => this.loadCat() });
          } });
        } });
      });
    }
    flight(cat, x0, y0, x1, y1, dur) {
      const apex = Math.min(y0, y1) - Math.max(140, Math.abs(x1 - x0) * 0.38);
      const A = AMMO[S.ammo];
      const trail = this.add.particles(0, 0, 'dot', { follow: cat, frequency: 18, lifespan: 450, scale: { start: 0.9, end: 0 }, speed: 25, tint: A.trail, blendMode: 'ADD' }).setDepth(9);
      return new Promise(res => {
        const o = { t: 0 };
        this.tweens.add({ targets: o, t: 1, duration: dur, ease: 'Linear', onUpdate: () => {
          const t = o.t, x = x0 + (x1 - x0) * t;
          const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (2 * apex - (y0 + y1) / 2) + t * t * y1;
          cat.setPosition(x, y); cat.rotation += 0.25;
        }, onComplete: () => { trail.stop(); this.time.delayedCall(600, () => trail.destroy()); res(); } });
      });
    }
    async fire(opt) {
      // opt: {hit, ratio (miss distance 0..1), over}
      await this.swingArm();
      const p = this.bucketPos();
      if (this.loaded) { this.loaded.destroy(); this.loaded = null; }
      const cat = this.add.image(p.x, p.y, 'cat_' + S.ammo).setDepth(20).setScale(0.85);
      let tx, ty, target = null;
      if (opt.hit) {
        if (opt.king && this.king) { tx = this.king.x - 30; ty = this.king.y - 20; }
        else { const live = this.slimes.filter(s => s.active); target = live.length ? live.sort((a, b) => a.y - b.y)[0] : null; tx = target ? target.x : 1000; ty = target ? target.y : GROUND - 20; }
      } else if (opt.over) { tx = 1420; ty = 120; }
      else { tx = 330 + (Math.max(0.15, Math.min(0.85, opt.ratio || 0.5))) * 450; ty = GROUND - 14; }
      const dist = Math.abs(tx - p.x);
      await this.flight(cat, p.x, p.y, tx, ty, 520 + dist * 0.55);
      if (opt.hit) {
        this.impact(tx, ty, cat);
        if (opt.king) this.kingHit(); else if (target) this.sendHome(target);
      } else if (opt.over) {
        cat.destroy(); floatText(this, 1180, 180, 'TOO STRONG!', '#ff9fb8');
      } else {
        SFX.thud(); this.cameras.main.shake(120, 0.004);
        this.burst.setParticleTint(0x9a7a5a); this.burst.explode(14, tx, GROUND);
        this.tweens.add({ targets: cat, y: ty - 30, duration: 220, yoyo: true, ease: 'Quad.easeOut' });
        const dz = [];
        for (let i = 0; i < 3; i++) { const st = this.add.image(tx, ty - 36, 'star').setScale(0.5).setDepth(21); dz.push(st); }
        const o = { a: 0 };
        this.tweens.add({ targets: o, a: Math.PI * 4, duration: 1400, onUpdate: () => dz.forEach((st, i) => st.setPosition(tx + Math.cos(o.a + i * 2.1) * 26, ty - 36 + Math.sin(o.a + i * 2.1) * 8)), onComplete: () => dz.forEach(st => st.destroy()) });
        this.tweens.add({ targets: cat, alpha: 0, duration: 400, delay: 1100, onComplete: () => cat.destroy() });
        floatText(this, tx, ty - 80, 'Too weak!', '#ffd0d0');
      }
      await sleep(opt.hit ? 450 : 700);
    }
    impact(x, y, cat) {
      SFX.crash();
      this.cameras.main.shake(220, 0.014);
      this.matter.world.pause(); setTimeout(() => { try { this.matter.world.resume(); } catch (e) { /* scene gone */ } }, 80);
      const A = AMMO[S.ammo];
      this.burst.setParticleTint(A.trail[0]); this.burst.explode(26, x, y);
      this.starBurst.explode(10, x, y);
      if (S.ammo === 'thunder' || S.ammo === 'dark') { const fl = $('flash'); fl.style.transition = 'none'; fl.style.opacity = S.ammo === 'dark' ? 0.25 : 0.4; fl.style.background = S.ammo === 'dark' ? '#6a00ff' : '#fff'; requestAnimationFrame(() => { fl.style.transition = 'opacity .35s'; fl.style.opacity = 0; }); }
      this.blocks.forEach(b => {
        if (!b.active) return;
        const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy);
        if (d < 105) { const f = (105 - d) / 105; b.setVelocity((dx >= 0 ? 1 : -0.4) * (1.2 + 3 * f), -f * 3); b.setAngularVelocity(rand(-0.06, 0.06) * f); }
      });
      // cat tumbles away with real physics
      const c = this.matter.add.image(x, y, cat.texture.key, null, { restitution: 0.5, friction: 0.3 }).setScale(0.85).setDepth(19);
      c.setCircle(20); c.setVelocity(rand(-3, -1), -6); c.setAngularVelocity(-0.3); c.setDensity(0.0004);
      cat.destroy();
      this.tweens.add({ targets: c, alpha: 0, duration: 400, delay: 1300, onComplete: () => c.destroy() });
    }
    sendHome(s) {
      if (!s || !s.active) return;
      const x = s.x, y = s.y, key = s.texture.key;
      s.destroy(); this.slimes = this.slimes.filter(q => q !== s);
      const img = this.add.image(x, y, key).setDepth(22);
      SFX.home();
      this.hearts.explode(8, x, y);
      floatText(this, x, y - 50, 'Sent home! 🏠', '#ffffff');
      this.tweens.add({ targets: img, scaleY: 0.6, scaleX: 1.4, duration: 90, yoyo: true, onComplete: () => {
        const o = { t: 0 }, x0 = img.x, y0 = img.y;
        this.tweens.add({ targets: o, t: 1, duration: 1100, ease: 'Sine.easeIn', onUpdate: () => {
          img.x = x0 + o.t * (1450 - x0); img.y = y0 - Math.sin(o.t * Math.PI) * 260 - o.t * 60; img.rotation += 0.15; img.setScale(1 - o.t * 0.5);
        }, onComplete: () => img.destroy() });
      } });
      $('slimeCount').textContent = `🟢 × ${this.slimesLeft()}`;
    }
    fleeAll() { this.slimes.slice().forEach((s, i) => this.time.delayedCall(i * 160, () => this.sendHome(s))); }
    kingHit() {
      const k = this.king; if (!k) return;
      SFX.boing();
      k.setTint(0xffffff); this.time.delayedCall(90, () => k.clearTint());
      this.tweens.add({ targets: k, angle: { from: -10, to: 10 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => k.setAngle(0) });
      this.burst.setParticleTint(0xc77dff); this.burst.explode(20, k.x, k.y);
      const g = this.guards.find(q => q.active);
      if (g && Math.random() < 0.5) { this.guards = this.guards.filter(q => q !== g); this.sendHome(g); }
    }
    kingHome() {
      const k = this.king; if (!k) return Promise.resolve();
      if (this.kingIdle) this.kingIdle.stop();
      this.guards.forEach(g => this.sendHome(g)); this.guards = [];
      return new Promise(res => {
        SFX.home();
        this.tweens.add({ targets: k, scaleY: 0.5, scaleX: 1.4, duration: 250, yoyo: true, onComplete: () => {
          this.hearts.explode(30, k.x, k.y);
          this.tweens.add({ targets: k, y: -300, x: 1400, angle: 720, scale: 0.4, duration: 1600, ease: 'Cubic.easeIn', onComplete: () => { k.destroy(); this.king = null; res(); } });
        } });
      });
    }
    fireworks(n) {
      for (let i = 0; i < n; i++) this.time.delayedCall(i * 260, () => {
        const x = rand(350, 1150), y = rand(120, 320);
        this.burst.setParticleTint(pick([0xffcf4a, 0xff5ec8, 0x6fd3ff, 0x7ee081, 0xc77dff])); this.burst.explode(40, x, y); this.starBurst.explode(8, x, y); SFX.coin();
      });
    }
    // ---------- bonus shot (the moon secret lives here) ----------
    bonusShot() {
      return new Promise(res => {
        this.bonusRes = res;
        this.balloons = [];
        const spots = [[760, 150], [940, 250], [1130, 140], [700, 330], [1050, 330]];
        shuffle(spots).slice(0, 3).forEach(([x, y]) => {
          const b = this.add.image(x, y, 'balloon').setDepth(12);
          b.setTint(pick([0xffffff, 0xffe066, 0x9fd8ff, 0xb6ffb0]));
          this.tweens.add({ targets: b, y: y - 14, duration: rand(900, 1400), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
          this.balloons.push(b);
        });
        this.aiming = true; this.cross.setVisible(true);
        this.input.setDefaultCursor('crosshair');
      });
    }
    endBonus(result) {
      this.aiming = false; this.cross.setVisible(false); this.input.setDefaultCursor('default');
      (this.balloons || []).forEach(b => { this.tweens.killTweensOf(b); this.tweens.add({ targets: b, alpha: 0, y: b.y - 120, duration: 600, onComplete: () => b.destroy() }); });
      this.balloons = [];
      const r = this.bonusRes; this.bonusRes = null; r && r(result);
    }
    async aimShot(x, y) {
      if (!this.aiming) return;
      this.aiming = false; this.cross.setVisible(false); this.input.setDefaultCursor('default');
      await this.swingArm();
      const p = this.bucketPos();
      if (this.loaded) { this.loaded.destroy(); this.loaded = null; }
      const onMoon = Math.hypot(x - MOON.x, y - MOON.y) < 62;
      const bal = (this.balloons || []).find(b => Math.hypot(x - b.x, y - (b.y - 16)) < 44);
      const cat = this.add.image(p.x, p.y, 'cat_' + S.ammo).setDepth(onMoon ? -7.5 : 20).setScale(0.85);
      const tx = onMoon ? MOON.x : bal ? bal.x : x, ty = onMoon ? MOON.y : bal ? bal.y - 16 : y;
      await this.flight(cat, p.x, p.y, tx, ty, 700 + Math.abs(tx - p.x) * 0.5);
      if (onMoon) {
        this.tweens.add({ targets: cat, scale: 0.1, alpha: 0, duration: 300, onComplete: () => cat.destroy() });
        SFX.sparkle();
        this.moon.setTint(0xffd700);
        this.tweens.add({ targets: this.moon, scale: 1.4, duration: 250, yoyo: true, repeat: 1, onComplete: () => this.moon.clearTint() });
        this.starBurst.explode(30, MOON.x, MOON.y); this.burst.setParticleTint(0xffcf4a); this.burst.explode(40, MOON.x, MOON.y);
        // golden cat drops from the moon
        const gc = this.add.image(MOON.x, MOON.y, 'cat_golden').setDepth(21).setScale(0.3);
        this.tweens.add({ targets: gc, scale: 1.6, y: 330, duration: 900, ease: 'Back.easeOut', onComplete: () => this.tweens.add({ targets: gc, alpha: 0, scale: 2.4, duration: 700, delay: 900, onComplete: () => gc.destroy() }) });
        this.endBonus('moon');
      } else if (bal) {
        cat.destroy(); SFX.coin(); this.burst.setParticleTint(0xff5ec8); this.burst.explode(30, bal.x, bal.y); this.starBurst.explode(6, bal.x, bal.y);
        this.balloons = this.balloons.filter(b => b !== bal); this.tweens.killTweensOf(bal); bal.destroy();
        this.endBonus('balloon');
      } else {
        this.tweens.add({ targets: cat, y: GROUND - 14, duration: 500, ease: 'Quad.easeIn', onComplete: () => { SFX.thud(); this.tweens.add({ targets: cat, alpha: 0, duration: 400, delay: 400, onComplete: () => cat.destroy() }); } });
        this.endBonus('miss');
      }
    }
  }
  function floatText(scene, x, y, txt, color, size) {
    const t = scene.add.text(x, y, txt, { fontFamily: FONT, fontSize: (size || 30) + 'px', fontStyle: '900', color: color || '#ffd65c', stroke: '#1a0d29', strokeThickness: 7 }).setOrigin(0.5).setDepth(40);
    scene.tweens.add({ targets: t, y: y - 60, alpha: { from: 1, to: 0 }, duration: 1300, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  // ---------- DOM helpers ----------
  let sayTimer = null;
  function say(html, ms) {
    const el = $('say'); el.innerHTML = '<b>Rolf:</b> ' + html; el.classList.remove('rival'); el.classList.add('show');
    clearTimeout(sayTimer); sayTimer = setTimeout(() => el.classList.remove('show'), ms || 3200);
  }
  function sayRival(html, ms) {
    const el = $('say'); el.innerHTML = '<b style="color:#2a7fb0">Mr. Mudabbir:</b> ' + html; el.classList.add('rival', 'show');
    clearTimeout(sayTimer); sayTimer = setTimeout(() => el.classList.remove('show'), ms || 3200);
  }
  function banner(big, small) {
    const b = $('banner'); b.innerHTML = big + (small ? `<small>${small}</small>` : ''); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
    return sleep(1700);
  }
  function toast(html, cls, ms) {
    const t = document.createElement('div'); t.className = 'toast ' + (cls || ''); t.innerHTML = html; $('toasts').appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .4s'; t.style.opacity = 0; setTimeout(() => t.remove(), 450); }, ms || 2600);
  }
  function updateHUD() {
    $('gems').textContent = S.gems; $('rival').textContent = S.rival;
    const tot = Math.max(1, S.gems + S.rival); $('tug').firstElementChild.style.width = (100 * S.gems / tot) + '%';
    const st = $('streak'); if (S.streak >= 2) { st.textContent = `🔥 Streak ×${S.streak}`; st.style.opacity = 1; } else st.style.opacity = 0;
    $('slimeCount').textContent = S.running ? '🏃 RUN' : window.SCN ? `🟢 × ${window.SCN.slimesLeft()}` : '';
  }
  function renderAmmo() {
    const bar = $('ammoBar'); bar.innerHTML = '';
    S.owned.forEach(k => {
      const b = document.createElement('button'); b.className = 'ammo' + (k === S.ammo ? ' on' : ''); b.innerHTML = catIcon(k, 52); b.title = AMMO[k].name + ': ' + AMMO[k].ds;
      b.onmouseenter = () => SFX.hover();
      b.onclick = () => { S.ammo = k; SFX.click(); renderAmmo(); window.SCN && window.SCN.loadCat(); say(`${AMMO[k].name} loaded! ${AMMO[k].em}`, 1800); };
      bar.appendChild(b);
    });
  }
  function addGems(n, x, y) {
    S.gems = Math.max(0, S.gems + n); updateHUD();
    if (n && window.SCN) floatText(window.SCN, x || 300, y || 380, (n > 0 ? '+' : '') + n + ' 💎', n > 0 ? '#ffd65c' : '#ff9fb8');
  }
  function showPower(item, given, correct) {
    const p = $('power'), segs = p.querySelector('.segs');
    let f = null;
    if (['frac', 'simp', 'mixedOnly'].includes(item.kind)) f = FR.parse(given);
    else if (item.skill === 'compare' && !item.boss) f = given === 'They are equal' ? null : FR.parse(given);
    else if (item.skill === 'equiv' && /^\d+$/.test(given)) f = item.meta.N ? (+given ? { n: item.meta.n, d: +given } : null) : { n: +given, d: item.meta.D };
    else if (item.kind === 'choice' && /^\d+\/\d+$/.test(given)) f = FR.parse(given);
    const raw = /^(\d+)\/(\d+)$/.exec(String(given).trim());
    if (f && raw && +raw[2]) f = { n: +raw[1], d: +raw[2] };
    if (!f || f.d <= 1) { p.style.opacity = 0; return; }
    const d = Math.min(f.d, 24), n = Math.min(Math.round(f.n * d / f.d), d * 2);
    segs.innerHTML = '';
    for (let i = 0; i < d; i++) segs.insertAdjacentHTML('beforeend', '<b></b>');
    p.querySelector('.lbl').innerHTML = 'POWER ' + frHTML(f.n, f.d);
    p.style.opacity = 1;
    const cells = segs.children;
    for (let i = 0; i < Math.min(n, d); i++) setTimeout(() => cells[i] && cells[i].classList.add('f'), 30 * i);
    setTimeout(() => { p.style.opacity = 0; }, 2200);
    return f;
  }

  // ---------- modals ----------
  function modal(html) { const m = $('modal'); m.innerHTML = html; m.classList.remove('hidden'); return m; }
  function closeModal() { $('modal').classList.add('hidden'); $('modal').innerHTML = ''; }
  function stepsHTML(steps, barsList) {
    return steps.map((s, i) => {
      const bars = (barsList && barsList[i]) || [];
      return `<div class="step"><span class="num">${i + 1}</span><span>${fracify(s)}</span>${bars.length ? `<div class="bars">${bars.map((b, j) => barHTML(b[0], b[1], b[2] || BAR_COLORS[j % BAR_COLORS.length], 0.3)).join('')}</div>` : ''}</div>`;
    }).join('');
  }
  // Steps appear one by one. Pressing the button (or Enter) early shows them all at once; the next press continues.
  function animateSteps(root, gap) {
    const steps = [...root.querySelectorAll('.step')], timers = [];
    const ctl = { shown: 0, onDone: null, done: () => ctl.shown >= steps.length };
    const finishAll = () => { if (ctl.onDone) { const f = ctl.onDone; ctl.onDone = null; f(); } };
    steps.forEach((s, i) => timers.push(setTimeout(() => { s.classList.add('in'); SFX.type(); ctl.shown++; if (ctl.done()) finishAll(); }, 250 + i * gap)));
    ctl.revealAll = () => { timers.forEach(clearTimeout); steps.forEach(s => s.classList.add('in')); ctl.shown = steps.length; finishAll(); };
    return ctl;
  }
  function waitButton(id, ctl) {
    return new Promise(res => {
      const b = $(id);
      if (ctl && typeof ctl === 'object' && !ctl.done()) {
        const label = b.innerHTML; b.innerHTML = '⏩ Show all steps'; b.classList.add('alt');
        ctl.onDone = () => { b.innerHTML = label; b.classList.remove('alt'); };
      }
      const done = (v) => { pending = null; res(v); };
      b.onclick = () => { if (b.disabled) return; SFX.click(); if (ctl && typeof ctl === 'object' && !ctl.done()) { ctl.revealAll(); return; } done('ok'); };
      b.onmouseenter = () => SFX.hover();
      pending = done;
    });
  }
  async function ruleIntro(rid) {
    const R = RULES[rid];
    S.unlocked.add(rid);
    SFX.card();
    const m = modal(`<div class="card"><h2>${R.icon} NEW RULE CARD: ${R.name}</h2>
      <div class="rulebox">${R.rule}</div>
      <h3 style="margin-top:14px;color:#9fd8ff">Watch it work:</h3>
      <div class="steps">${stepsHTML(R.example.map(e => e.t), R.example.map(e => e.bars))}</div>
      <div class="btnrow"><button class="big" id="mGo">Got it! Load the catapult ➜</button></div></div>`);
    let seen = [];
    try { seen = JSON.parse(localStorage.getItem('pq10:' + GAME_ID + ':seen') || '[]'); } catch (e) { seen = []; }
    const ctl = animateSteps(m, seen.includes(rid) ? 380 : 1000);
    const r = await waitButton('mGo', ctl);
    try { if (!seen.includes(rid)) { seen.push(rid); localStorage.setItem('pq10:' + GAME_ID + ':seen', JSON.stringify(seen)); } } catch (e) { /* storage blocked */ }
    closeModal();
    toast(`📜 Rule card added to your Rule Book!<small>${R.name}</small>`, 'r-rare');
    return r;
  }
  async function showFix(item, given, promptText) {
    const R = RULES[item.rule];
    const shown = item.kind === 'choice' ? given : given || '(blank)';
    const m = modal(`<div class="card"><h2>💥 Missed! Here's the fix</h2>
      <div style="font-size:24px;font-weight:800;margin-bottom:6px">${fracify(promptText || item.prompt)}</div>
      <div style="font-size:23px">Your shot: <b style="color:#ffb0b8">${fracifyLoose(shown)}</b> &nbsp; Correct: <b style="color:#b6ffb0">${fracifyLoose(item.answer)}</b></div>
      <div class="mistake"><b>What happened:</b> ${fracify(item.diagnose(given))}</div>
      <div class="rulebox" style="font-size:22px">${R.icon} <b>${R.name}:</b> ${R.rule}</div>
      <div class="steps">${stepsHTML(item.fix, item.fix.map((_, i) => i === item.fix.length - 1 ? (item.bars || []).slice(0, 3) : []))}</div>
      <div id="mExBox"></div>
      <div class="btnrow" style="align-items:center"><button class="link" id="mEx" style="margin-right:auto">📖 Peek at the Rule Book example</button><button class="big" id="mGo">Got it. Fresh shot ➜</button></div></div>`);
    const ctl = animateSteps(m, 700);
    $('mEx').onmouseenter = () => SFX.hover();
    $('mEx').onclick = () => {
      SFX.card(); $('mEx').remove();
      const box = $('mExBox'); box.innerHTML = `<h3 style="color:#9fd8ff;margin-top:12px">${R.icon} Rule Book: ${R.name}</h3><div class="steps">${stepsHTML(R.example.map(e => e.t), R.example.map(e => e.bars))}</div>`;
      animateSteps(box, 250);
    };
    await waitButton('mGo', ctl);
    closeModal();
  }
  function pickModal(title, sub, options) {
    return new Promise(res => {
      const m = modal(`<div class="card" style="width:980px"><h2>${title}</h2><div style="font-size:22px;margin-bottom:6px">${sub}</div>
        <div class="pick3">${options.map((k, i) => { const a = AMMO[k]; return `<button class="pcard" data-k="${k}"><span class="em">${catIcon(k, 96)}</span><div class="nm">${a.name}</div><div class="ds">${a.ds}</div><div class="rar" style="color:${RAR_COL[a.rar]}">${a.rar}</div><div class="kbd">press ${i + 1}</div></button>`; }).join('')}</div></div>`);
      const done = (k) => { pending = null; closeModal(); res(k); };
      pending = (v) => done(v && v.skip ? options[0] : v);
      m.querySelectorAll('.pcard').forEach(b => { b.onmouseenter = () => SFX.hover(); b.onclick = () => { SFX.loot('rare'); done(b.dataset.k); }; });
      keyHandler = (e) => { const n = +e.key; if (n >= 1 && n <= options.length) { SFX.loot('rare'); done(options[n - 1]); } };
    });
  }
  async function pickUpgrade(title, sub) {
    const pool = Object.keys(AMMO).filter(k => k !== 'golden' && !S.owned.includes(k));
    if (!pool.length) return;
    const opts = shuffle(pool).slice(0, 3);
    const k = await pickModal(title, sub, opts);
    keyHandler = null;
    if (!k || !AMMO[k]) return;
    S.owned.push(k); S.ammo = k; renderAmmo(); window.SCN.loadCat();
    toast(`${AMMO[k].em} ${AMMO[k].name} joined your crew!`, 'r-' + AMMO[k].rar.toLowerCase());
  }
  function betModal(item) {
    return new Promise(res => {
      // fixed, capped stakes: bets add thrill without snowballing the score race
      const half = Math.min(25, S.gems), all = Math.min(60, S.gems);
      const m = modal(`<div class="card" style="width:760px;text-align:center"><h2 style="justify-content:center">🎲 HIGH-STAKES SHOT!</h2>
        <div style="font-size:24px">This one is <b style="color:#ffd65c">${'★'.repeat(item.diff)}${'☆'.repeat(5 - item.diff)}</b> hard (${RULES[item.rule].icon} ${RULES[item.rule].name}).<br>Bet your gems? Hit it and you WIN the bet. Miss and you lose it.</div>
        <div class="bets"><button class="big alt" data-b="0">No bet</button><button class="big" data-b="${half}">Bet ${half} 💎</button><button class="big" data-b="${all}" style="background:linear-gradient(#ff8fd8,#c2185b);color:#fff">BIG BET: ${all} 💎</button></div>
        <div class="kbd">press 1, 2 or 3</div></div>`);
      const done = (v) => { pending = null; keyHandler = null; closeModal(); res(v); };
      pending = () => done(0);
      const btns = [...m.querySelectorAll('[data-b]')];
      btns.forEach(b => { b.onmouseenter = () => SFX.hover(); b.onclick = () => { SFX.coin(); done(+b.dataset.b); }; });
      keyHandler = (e) => { const n = +e.key; if (n >= 1 && n <= 3) { SFX.coin(); done(+btns[n - 1].dataset.b); } };
    });
  }
  function openRuleBook() {
    if (!S.started || S.running || !$('modal').classList.contains('hidden')) return;
    const cards = RULE_ORDER.map(rid => {
      const R = RULES[rid], st = S.rules[rid], on = S.unlocked.has(rid), stars = starsFor(rid);
      return `<div class="rcard ${on ? '' : 'locked'}"><div class="t">${on ? R.icon : '🔒'} ${on ? R.name : '???'}</div>
        <div class="r">${on ? R.rule : 'Keep sieging to unlock this rule card.'}</div>
        <div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} <span style="font-size:18px;color:#fff">${st.c}/${st.a} hits</span></div>
        <div class="mbar"><i style="width:${Math.min(100, stars / 3 * 100)}%"></i></div>
        ${on ? `<button class="link" data-r="${rid}">▶ replay the example</button>` : ''}</div>`;
    }).join('');
    const m = modal(`<div class="card" style="width:980px"><h2>📖 Rolf's Rule Book</h2><div class="rgrid">${cards}</div>
      <div class="btnrow"><button class="big" id="mClose">Back to the siege ➜</button></div></div>`);
    const prevPending = pending, prevKey = keyHandler;
    keyHandler = null;
    const close = () => { closeModal(); pending = prevPending; keyHandler = prevKey; if (curAsk && curAsk.focus) curAsk.focus(); };
    $('mClose').onclick = () => { SFX.click(); close(); };
    m.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
      const R = RULES[b.dataset.r];
      const mm = modal(`<div class="card"><h2>${R.icon} ${R.name}</h2><div class="rulebox">${R.rule}</div><div class="steps">${stepsHTML(R.example.map(e => e.t), R.example.map(e => e.bars))}</div><div class="btnrow"><button class="big" id="mClose2">Close ➜</button></div></div>`);
      animateSteps(mm, 700);
      $('mClose2').onclick = () => { SFX.click(); close(); };
    });
    SFX.card();
  }
  function starsFor(rid) {
    const st = S.rules[rid]; if (!st.c) return 0;
    const acc = st.c / st.a;
    // 1 star: first hit. 2 stars (mastered): 3+ hits at 75%+. 3 stars: 4+ hits at 90%+.
    return 1 + (st.c >= 3 && acc >= 0.75 ? 1 : 0) + (st.c >= 4 && acc >= 0.9 ? 1 : 0);
  }

  // ---------- asking ----------
  let keyHandler = null, curAsk = null;
  const toBraces = (s) => String(s).replace(/(\d+)\/(\d+)/g, '{$1/$2}');
  function ask(item, bet, opts) {
    opts = opts || {};
    return new Promise(res => {
      S.current = item;
      const panel = $('panel'), ans = $('answers');
      const R = RULES[item.rule];
      $('tagRule').textContent = `${R.icon} ${R.name}`;
      $('tagDiff').textContent = '★'.repeat(item.diff) + '☆'.repeat(5 - item.diff);
      $('tagBet').classList.toggle('hidden', !bet); $('tagBet').textContent = `🎲 Bet: ${bet} 💎`;
      $('tagRetry').classList.toggle('hidden', !opts.retry);
      const promptText = opts.prompt || item.prompt;
      $('prompt').innerHTML = fracify(promptText);
      $('prompt').classList.toggle('long', BANK.plain(promptText).length > 92);
      ans.innerHTML = '';
      let locked = false;
      const finish = (given) => {
        if (locked) return; locked = true; keyHandler = null; curAsk = null; pending = null;
        // drop focus from the answer box so Enter/Space can close the next modal
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        const ok = BANK.checkAnswer(item, given);
        if (item.kind === 'choice') ans.querySelectorAll('.choice').forEach(b => { if (b.dataset.v === item.answer) b.classList.add('good'); else if (b.dataset.v === given) b.classList.add('bad'); });
        if (ok) SFX.correct(); else SFX.wrong();
        setTimeout(() => { panel.classList.remove('up'); res({ correct: ok, given }); }, ok ? 380 : 650);
      };
      pending = (v) => { if (v && v.skip) { locked = true; keyHandler = null; curAsk = null; pending = null; panel.classList.remove('up'); res({ skip: true }); } };
      if (item.kind === 'choice') {
        const opts = shuffle(item.choices);
        opts.forEach((c, i) => {
          const b = document.createElement('button'); b.className = 'choice'; b.dataset.v = c;
          b.innerHTML = `<span class="k">${i + 1}</span>${fracifyLoose(c)}`;
          b.onmouseenter = () => SFX.hover();
          b.onclick = () => finish(c);
          ans.appendChild(b);
        });
        keyHandler = (e) => { const n = +e.key; if (n >= 1 && n <= opts.length) finish(opts[n - 1]); };
      } else {
        const fracKind = ['frac', 'simp', 'mixedOnly'].includes(item.kind);
        const keys = fracKind ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '/', '␣', '⌫'] : item.kind === 'dec' ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '.', '⌫'] : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫'];
        ans.innerHTML = `<div id="typeRow"><input id="ans" autocomplete="off" inputmode="text" placeholder="${fracKind ? '?/?' : '?'}"><div id="pad">${keys.map(k => `<button class="key ${k === '␣' || k === '⌫' ? 'wide' : ''}" data-k="${k}" title="${k === '␣' ? 'space (for mixed numbers like 1 1/2)' : k === '⌫' ? 'delete' : k}">${k}</button>`).join('')}</div><button id="fire">FIRE! 🐈</button></div>`;
        const inp = $('ans');
        const allowed = fracKind ? /[^0-9/ ]/g : item.kind === 'dec' ? /[^0-9.]/g : /[^0-9]/g;
        inp.addEventListener('input', () => { inp.value = inp.value.replace(allowed, '').slice(0, 9); if (item.kind === 'int') inp.value = inp.value.replace(/^0+(?=\d)/, ''); SFX.type(); });
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } e.stopPropagation(); });
        const submit = () => {
          const v = inp.value.trim();
          if (!v) { inp.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 200 }); return; }
          if (fracKind && !FR.parse(v)) { say('Type it like <b>7/12</b> or <b>1 1/2</b>.', 2400); inp.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 200 }); return; }
          finish(v);
        };
        ans.querySelectorAll('.key').forEach(b => {
          b.onmouseenter = () => SFX.hover();
          b.onclick = () => { const k = b.dataset.k; if (k === '⌫') inp.value = inp.value.slice(0, -1); else if (k === '␣') inp.value += ' '; else inp.value = (inp.value + k).slice(0, 9); if (item.kind === 'int') inp.value = inp.value.replace(/^0+(?=\d)/, ''); SFX.type(); inp.focus(); };
        });
        $('fire').onclick = submit; $('fire').onmouseenter = () => SFX.hover();
        curAsk = inp;
        setTimeout(() => inp.focus(), 360);
      }
      panel.classList.add('up');
    });
  }

  // ---------- reward plumbing ----------
  // Mr. Mudabbir answers the same question. He is good (70-86%) and his perks grow each tower,
  // so the race is decided by accuracy all game long, not by one big boss multiplier.
  window.addEventListener('pq:decoy', () => { const t = window.SCN && !S.running && window.SCN.tutor; if (t && t.active) floatText(window.SCN, t.x, t.y - 70, '🛸 ? Mr. M is distracted!', '#5de0ff', 22); });
  function rivalTick(item) {
    const hit = rrand() < 0.86 - 0.04 * (item.diff - 1) && !(window.PQ && window.PQ.decoyActive());
    const pts = 10 + 2 * (item.diff - 1) + 13 + 7 * S.stage; // his own perks grow each tower, like your cat crew
    setTimeout(() => {
      if (hit) S.rival += pts;
      updateHUD();
      window.SCN && window.SCN.rivalShot(hit, pts);
    }, 900);
  }
  function gemReward(item) {
    let g = 10 + 2 * (item.diff - 1);
    if (S.streak >= 3) g += 5;
    if (has('comet')) g += 3;
    if (has('dark')) g += 6;
    if (has('frost') && item.diff >= 4) g += 10;
    if (has('golden')) g += 12;
    if (S.charge > 0) { S.charge--; g += 5; }
    return g;
  }
  function rollLoot() {
    const chance = has('lucky') ? 0.6 : 0.33;
    if (Math.random() > chance) return;
    let r = Math.random() * 100, tier = 'common';
    for (const [k, v] of Object.entries(LOOT)) { if (r < v.w) { tier = k; break; } r -= v.w; }
    const name = pick(LOOT[tier].items);
    S.loot.push({ name, tier });
    SFX.loot(tier);
    toast(`🎁 ${tier.toUpperCase()} LOOT!<br>${name} <small>+${LOOT[tier].gems} 💎</small>`, 'r-' + tier, tier === 'legendary' ? 4000 : 2800);
    S.gems += LOOT[tier].gems; updateHUD();
    if (tier === 'legendary' || tier === 'epic') window.SCN.fireworks(tier === 'legendary' ? 6 : 2);
  }
  function praise(item) {
    if (S.streak > 0 && S.streak % 5 === 0) { say(`<b>${S.streak} in a row!</b> ${pick(PRAISE[item.skill])}`, 3200); return; }
    if (Math.random() < 0.4) say(pick(PRAISE[item.skill]), 3000);
  }
  // Pick the unused item closest to the current target difficulty (hardest early, lighter late).
  function drawItem(skill, o) {
    o = o || {};
    const pool = BANK.items.filter(i => i.skill === skill && !i.boss);
    let fresh = pool.filter(i => !S.used.has(i.id));
    // word problems mix rules: prefer ones whose rule card he already has
    const taught = fresh.filter(i => S.unlocked.has(i.rule)); if (taught.length && skill === 'word') fresh = taught;
    if (o.minDiff) { const hard = fresh.filter(i => i.diff >= o.minDiff); if (hard.length) fresh = hard; }
    // hardest first: the target difficulty slides from 5 (first shots) to 2 (last tower); retries match the miss
    const want = o.near || (o.minDiff ? 5 : 5 - 3 * Math.min(1, S.slotN / TOTAL_SLOTS));
    fresh = fresh.slice().sort((a, b) => (Math.abs(a.diff - want) - Math.abs(b.diff - want)) || (b.diff - a.diff));
    const it = fresh.length ? fresh[0] : pick(pool);
    S.used.add(it.id); return it;
  }
  function missOpts(item, given) {
    let g = null, a = item.power;
    if (['frac', 'simp', 'mixedOnly'].includes(item.kind)) { const f = FR.parse(given); if (f) g = FR.val(f); a = FR.val(FR.parse(item.answer)); }
    else if (item.skill === 'compare' && !item.boss && given !== 'They are equal' && FR.parse(given)) { g = FR.val(FR.parse(given)); a = item.answer === 'They are equal' ? g * 1.2 : FR.val(FR.parse(item.answer)); }
    else if (item.skill === 'equiv') { g = item.meta.N ? (+given ? item.meta.n / +given : 0) : +given / item.meta.D; }
    else if ((item.kind === 'int' || item.kind === 'dec') && isFinite(+given)) { g = +given; a = +item.answer; }
    else if (item.kind === 'choice') { const f = FR.parse(given), A = FR.parse(item.answer); if (f && A) { g = FR.val(f); a = FR.val(A); } else if (given !== '' && isFinite(+given) && isFinite(+item.answer)) { g = +given; a = +item.answer; } }
    if (g != null && a && g > a * 1.04) return { hit: false, over: true };
    if (g != null && a) return { hit: false, ratio: Math.max(0.15, Math.min(0.85, (g / a) * 0.8)) };
    return { hit: false, ratio: rand(0.35, 0.65) };
  }

  // one full question turn, used by towers and the boss
  async function turn(item, opts) {
    opts = opts || {};
    if (!S.unlocked.has(item.rule)) { await ruleIntro(item.rule); if (S.skip && !opts.boss) return { skip: true }; }
    let bet = 0;
    if (!opts.noBet && item.diff >= 3 && S.gems >= 30 && S.answered > 2 && Math.random() < 0.3) bet = await betModal(item);
    if (S.skip && !opts.boss) return { skip: true };
    if (opts.retry) say('🔁 <b>Spaced retry!</b> A fresh one like the shot you missed. Use the fix!', 3000);
    const r = await ask(item, bet, opts);
    if (r.skip) return r;
    S.answered++; S.rules[item.rule].a++;
    rivalTick(item);
    showPower(item, r.given, r.correct);
    if (r.correct) {
      S.correct++; S.rules[item.rule].c++; S.streak++; S.best = Math.max(S.best, S.streak);
      window.PQ && window.PQ.correct();
      window.SCN.rolfCheer();
      await window.SCN.fire({ hit: true, king: opts.boss });
      addGems(gemReward(item), opts.boss ? 1000 : 900, 300);
      let nudged = false;
      if (['frac', 'simp', 'mixedOnly'].includes(item.kind)) {
        if (!FR.simplest(r.given)) { nudged = true; say(`Correct! Pro move: <b>${fracifyLoose(r.given)}</b> can be written simpler as <b>${fracifyLoose(item.answer)}</b>. Divide top and bottom by the same number, and trade extra pieces for wholes.`, 5200); toast(`✔ Right! Simplest form is ${item.answer}<small>Simplest answers earn a +3 💎 bonus</small>`, 'r-common', 3200); }
        else if (item.meta && item.meta.simp) { addGems(3, 700, 330); toast('✨ Simplest-form bonus +3 💎', 'r-rare', 2200); }
      }
      if (bet) { addGems(bet, 640, 260); toast(`🎲 BET WON! +${bet} 💎`, 'r-epic'); }
      if (has('thunder') && S.streak % 3 === 0 && !opts.boss && window.SCN.slimesLeft() > 0) {
        SFX.zap(); const live = window.SCN.slimes.filter(s => s.active); if (live.length) { window.SCN.sendHome(live[live.length - 1]); toast('⚡ Thunder chain! Bonus slime zapped home.', 'r-rare'); }
      }
      rollLoot(); if (!nudged) praise(item);
    } else {
      window.SCN.rolfSad();
      const shield = has('bubble') && !S.bubbleUsed;
      if (shield) { S.bubbleUsed = true; toast('🫧 Bubble Shield popped! Streak and bet saved.', 'r-rare'); }
      else { S.streak = 0; if (bet) { addGems(-bet, 640, 260); } }
      updateHUD();
      await window.SCN.fire(missOpts(item, r.given));
      if (S.skip && !opts.boss) return r;
      await showFix(item, r.given, opts.prompt);
    }
    updateHUD();
    return r;
  }

  // ---------- movement layer: run-and-collect between question encounters ----------
  const RUN_TITLES = [['Lawn Dash', 'Back to Camp'], ['Sunset Sprint', 'Rampart Run'], ['Moonlight Hop', 'Night Patrol'], ['Aurora Leap', 'Crystal Climb']];
  async function runSegment(si, seg, boss) {
    const g = window.__game, st = boss ? null : STAGES[si];
    S.running = true; keyHandler = null;
    $('panel').classList.remove('up'); $('ammoBar').classList.add('hidden'); $('say').classList.remove('show');
    const prevName = $('stageName').textContent;
    $('stageName').textContent = boss ? 'Race to the Fortress!' : RUN_TITLES[si][seg] + '!';
    $('slimeCount').textContent = '🏃 RUN';
    if (!window.RUNNER) await new Promise(r => { window.__runReady = r; g.scene.start('run'); });
    else g.scene.wake('run');
    g.scene.sleep('siege');
    const themeIdx = boss ? 3 : st.theme;
    const first = S.runs.length === 0;
    const o = {
      theme: THEMES[themeIdx], themeIdx, seed: ((Math.random() * 1e6) | 0) + si * 97 + seg * 13,
      cols: boss ? 72 : first ? 54 : 60 + ((Math.random() * 8) | 0), slimes: boss ? 5 : first ? 2 : 3, slimeSpeed: boss ? 30 : 0, pits: first ? 0 : 1,
      tutorial: first, maxT: first ? 60 : 45, title: boss ? '👑 Race to the Slime King! ➜' : '🏃 Crates + power cells, then SIEGE CAMP ➜',
      mudLine: first ? 'A run? Ha! I will be waiting at the catapult.' : boss ? 'The King is MY catch. Out of my way!' : null,
      onGems: (n) => { S.gems = Math.max(0, S.gems + n); updateHUD(); }
    };
    pending = () => window.RUNNER.finish('skip');
    const res = await window.RUNNER.begin(o);
    pending = null;
    g.scene.sleep('run'); g.scene.wake('siege');
    S.running = false; S.runs.push(res);
    $('ammoBar').classList.remove('hidden'); $('stageName').textContent = boss ? prevName : st.name; updateHUD();
    if (res.why === 'skip') return res;
    // the rival does his own run: he grabs about 70% of the loot on the course
    const rv = Math.round((res.crateTotal * 4 + 9) * 0.7); S.rival += rv; updateHUD();
    if (res.full) { S.charge += 3; toast(`⚡ FULL POWER CELLS! ${res.cells}/3<small>Your next 3 hits earn +5 💎 each</small>`, 'r-epic', 3200); SFX.loot('epic'); }
    toast(`🏃 Run done: ${res.crates}/${res.crateTotal} crates, ${res.stomps} slimes bounced<small>Mr. Mudabbir's run: +${rv}</small>`, 'r-rare', 3200);
    await banner(boss ? 'FORTRESS REACHED!' : 'ENCOUNTER!', boss ? 'The King awaits...' : 'Answer right to launch the catapult');
    return res;
  }

  // ---------- flow ----------
  async function runStage(si) {
    const st = STAGES[si], scn = window.SCN;
    S.bubbleUsed = false; S.stage = si;
    scn.setTheme(st.theme); scn.buildTowers(si, st.slots.length);
    $('stageName').textContent = st.name; updateHUD();
    AU.music(si === 2 ? 'calm' : 'field');
    await banner(st.name, st.sub + ' · bounce every slime home');
    const lines = [
      'We start with the TOUGHEST shots: <b>dividing</b>, <b>multiplying</b> and <b>2-step word problems</b>. Every right answer launches a cat!',
      'Sunset towers! <b>Fraction of a number</b>, <b>adding</b> and <b>subtracting</b>. Still tough, but you are warmed up.',
      'Moonlit Keep! Common bottoms and <b>comparing</b>. Hmm... that moon looks close tonight.',
      'Aurora Peak, the last tower! Quick <b>rename</b> and <b>compare</b> shots. Then the KING, and he hits HARD.'
    ];
    const queue = st.slots.slice();
    const half = Math.ceil(st.slots.length / 2);
    let retries = 0, wrong = 0, taken = 0, segs = 0, stageAns = 0;
    while (queue.length && !S.skip) {
      // movement bursts: run to the siege camp before the first shot and again halfway through the tower
      if ((taken === 0 && segs === 0) || (taken === half && segs === 1)) {
        await runSegment(si, segs++);
        if (S.skip) break;
        if (segs === 1) say(lines[si], 4600);
      }
      if (scn.slimesLeft() === 0) { say('Reinforcements! More slimes bounce in!', 2200); await scn.spawnWave(Math.min(queue.length, 5)); updateHUD(); }
      const slot = queue.shift();
      const skill = slot.skill || slot;
      if (!slot.retry) { taken++; S.slotN++; }
      const item = drawItem(skill, slot.retry ? { near: slot.diff } : null);
      const r = await turn(item, { retry: !!slot.retry });
      if (r.skip || S.skip) break;
      // spaced retry: a fresh item of the same skill comes back after one other shot
      if (!r.correct) { wrong++; if (retries < 4) { queue.splice(Math.min(1, queue.length), 0, { skill, retry: true, diff: item.diff }); retries++; } }
      stageAns++;
      if (si === 0 && stageAns === 2) sayRival('Dividing by a fraction makes it BIGGER? Ha! Nobody believes that.', 3200);
      if (si === 2 && stageAns === 6) sayRival('Ha! Bet you think 5/8 beats 3/4. Everyone falls for it.', 3200);
      if (si === 3 && stageAns % 5 === 0) sayRival(S.gems > S.rival ? 'Hmm, you are ahead of me. Not for long!' : 'I am still ahead. Renaming is my specialty!', 3000);
    }
    if (S.skip) return;
    if (scn.slimesLeft() > 0) { say('The last slimes got scared and hopped home on their own!', 2600); scn.fleeAll(); await sleep(1400); }
    const stars = wrong <= 1 ? 3 : wrong <= 3 ? 2 : 1;
    S.towerStars.push(stars);
    SFX.fanfare(); scn.fireworks(4);
    await banner('TOWER CLEARED!', '★'.repeat(stars) + '☆'.repeat(3 - stars));
    addGems(10 * stars, 640, 300); toast(`🏰 Tower bonus: +${10 * stars} 💎<small>Mr. Mudabbir clears his tower too: +30</small>`, 'r-rare', 3000);
    S.rival += 30; updateHUD();
    if (S.skip) return;
    // free bonus shot (the moon secret)
    say(si >= 2 ? 'FREE SHOT! Click ANYWHERE in the sky to aim. <b>Anywhere</b>... even somewhere silly.' : 'FREE SHOT! Click anywhere in the sky to aim. Pop a balloon for gems!', 6000);
    const res = await bonusWithSkip();
    if (res === 'moon') await secretFound();
    else if (res === 'balloon') { addGems(25, 900, 220); toast('🎈 Balloon popped! +25 💎', 'r-rare'); }
    else if (res === 'skip') say(S.secret ? 'Saving your energy. Smart.' : 'Skipped! Free shots can hit <b>anything</b> in the sky, you know...', 2600);
    else say(S.secret ? 'Whoops, a miss. Free shots are free!' : 'A miss! Hmm, the moon wobbled when I poked it earlier...', 2600);
    await sleep(700);
    if (S.skip) return;
    await pickUpgrade('⚔️ Pick your next cat!', `Tower ${si + 1} cleared. Choose ONE new cat for your crew (all your perks stack):`);
  }
  function bonusWithSkip() {
    return new Promise(res => {
      const btn = document.createElement('button'); btn.className = 'hbtn'; btn.textContent = 'Skip free shot ➜';
      btn.style.cssText = 'position:absolute;right:16px;bottom:24px;z-index:30;font-size:22px';
      $('stage').appendChild(btn);
      const done = (v) => { pending = null; btn.remove(); res(v); };
      btn.onclick = () => { SFX.click(); window.SCN.endBonus('skip'); };
      pending = () => window.SCN.endBonus('skip');
      window.SCN.bonusShot().then(done);
    });
  }
  async function secretFound() {
    if (S.secret) { addGems(40, 560, 260); toast('🌕 The moon gives you +40 💎 again!', 'r-legendary'); return; }
    S.secret = true;
    S.loot.push({ name: 'Golden Moon Cat 🌟', tier: 'legendary' });
    SFX.loot('legendary'); window.SCN.fireworks(8);
    modal(`<div class="card" style="text-align:center;width:780px"><h2 style="justify-content:center">🌕 SECRET FOUND! 🌕</h2>
      <div style="display:flex;justify-content:center;align-items:center;gap:10px;font-size:70px">🌟<span class="em" style="position:relative;display:inline-block">${catIcon('golden', 130)}</span>🌟</div>
      <div style="font-size:26px;font-weight:800;line-height:1.4">You shot the MOON! A <b style="color:#ffcf4a">Golden Moon Cat</b> was hiding up there.<br>LEGENDARY ammo: <b>+12 gems on every hit</b> for the rest of the siege. Mr. Mudabbir doesn't have one!</div>
      <div class="btnrow" style="justify-content:center"><button class="big" id="mGo">Welcome aboard, Golden Cat! ➜</button></div></div>`);
    await waitButton('mGo');
    closeModal();
    if (!S.owned.includes('golden')) S.owned.push('golden');
    S.ammo = 'golden'; renderAmmo(); window.SCN.loadCat();
  }
  function onMoonPoke() {
    SFX.boing();
    const scn = window.SCN;
    scn.tweens.add({ targets: scn.moon, angle: { from: -15, to: 15 }, duration: 90, yoyo: true, repeat: 3, onComplete: () => scn.moon.setAngle(0) });
    if (S.started) say('Boing! The moon wobbled... too far for a normal shot. Maybe a <b>FREE shot</b> could reach it?', 3200);
  }
  // small extra secret: poke Rolf 5 times
  function onRolfPoke() {
    if (!S.started || S.finished) return;
    const scn = window.SCN;
    S.rolfPokes++;
    SFX.boing();
    if (S.rolfPokes === 5 && !S.whisker) {
      S.whisker = true; scn.rolfFlip(); SFX.loot('epic'); scn.fireworks(3);
      S.loot.push({ name: "Rolf's Lucky Whisker 🐾", tier: 'epic' }); S.gems += 30; updateHUD();
      toast("🐾 EPIC: Rolf's Lucky Whisker!<small>You found Rolf's tickle spot. +30 💎</small>", 'r-epic', 4000);
      say('Hehehe! OK OK, you found my tickle spot. Take my lucky whisker!', 3600);
      return;
    }
    scn.rolfCheer();
    if (!S.whisker) say(['Mrrp?', 'Hey! I\'m commanding here.', 'Hehe, that tickles...', 'Stop it... hehe... one more and I\'ll...'][Math.min(3, S.rolfPokes - 1)], 1800);
  }

  async function runBoss() {
    S.skip = false; S.stage = 4;
    const scn = window.SCN;
    scn.setTheme(3); scn.buildBoss();
    $('stageName').textContent = "Slime King's Fortress"; $('slimeCount').textContent = '👑 BOSS';
    $('bossBar').classList.remove('hidden');
    AU.music('boss');
    await banner('THE SLIME KING', 'His attacks are 3-step fraction sieges');
    say('The King himself! Each attack is a <b>3-step chain</b>: you must CARRY your Step 1 answer into Steps 2 and 3. Land 17 hits to send him home!', 5200);
    const TARGET = 17; let hits = 0, bossRetries = 0;
    const setHP = () => { $('bossBar').querySelector('i').style.width = (100 * Math.max(0, TARGET - hits) / TARGET) + '%'; $('bossBar').querySelector('.nm').textContent = `👑 THE SLIME KING · ${Math.max(0, TARGET - hits)} hits to go`; };
    setHP();
    const hit = () => { hits++; setHP(); };
    const decs = BANK.items.filter(i => i.skill === 'decimal').sort((a, b) => b.diff - a.diff);
    let di = 0, ci = 0, xi = 0;
    const doDecimal = async () => {
      const item = decs.find(i => !S.used.has(i.id)) || decs[di % decs.length]; di++;
      S.used.add(item.id);
      if (di === 1) sayRival('My turn! A TRICK SHOT from the decimal chapter. Bet you forget the decimal places!', 3400);
      await sleep(di === 1 ? 1200 : 200);
      const r = await turn(item, { boss: true });
      if (r.correct) hit();
      else if (bossRetries < 3) { bossRetries++; const again = decs.find(i => !S.used.has(i.id)); if (again) { S.used.add(again.id); const r2 = await turn(again, { boss: true, retry: true }); if (r2.correct) hit(); } }
    };
    const doHard = async () => {
      const skill = ['mult', 'div', 'mixed', 'word'][xi++ % 4];
      scn.kingAttack();
      await banner('ROYAL SLAM!', 'A hard one: ' + RULES[{ mult: 'RX', div: 'RV', mixed: 'RM', word: 'R5' }[skill]].name);
      const r = await turn(drawItem(skill, { minDiff: 4 }), { boss: true });
      if (r.correct) hit();
    };
    const doChain = async (chain) => {
      scn.kingAttack();
      await banner('KING ATTACKS!', '3-STEP SIEGE');
      let s1ok = true, s1given = '', missed = null;
      for (const item of chain) {
        const prompt = item.step === 1 ? null : s1ok ? item.promptHidden.replace('{GIVEN}', toBraces(s1given)) : item.promptFixed;
        const r = await turn(item, { boss: true, noBet: item.step !== 3, prompt });
        if (item.step === 1) { s1ok = !!r.correct; s1given = r.given; if (!s1ok) say('Use the FIXED shield power for Steps 2 and 3. You can still land those hits!', 3600); }
        if (r.correct) hit(); else if (!missed) missed = item;
      }
      // spaced retry inside the boss: a fresh item for the step you missed
      if (missed && bossRetries < 3 && hits < TARGET) {
        bossRetries++;
        say('Counter-attack! A fresh one like the step you missed.', 2600);
        const r = await turn(drawItem(missed.skill === 'compare' ? 'compare' : missed.skill, { near: 5 }), { boss: true, retry: true });
        if (r.correct) hit();
      }
    };
    const plan = ['c', 'd', 'c', 'x', 'c', 'd', 'c', 'x', 'c'];
    for (const o of plan) {
      if (hits >= TARGET) break;
      if (o === 'c') await doChain(BANK.CHAINS[ci++]); else if (o === 'd') await doDecimal(); else await doHard();
    }
    // second wind: the King is not down yet
    const extra = ['c', 'd', 'x', 'c', 'x'];
    if (hits < TARGET) { say('The King wobbles... he is not done yet! Finish him off!', 3000); }
    for (const o of extra) {
      if (hits >= TARGET) break;
      if (o === 'c') { if (ci < BANK.CHAINS.length) await doChain(BANK.CHAINS[ci++]); else await doHard(); }
      else if (o === 'd') await doDecimal(); else await doHard();
    }
    await sleep(300);
    if (hits >= TARGET) {
      S.boss = 'won';
      await banner('KING DEFEATED!', 'He bounces home to Slime Land');
      await scn.kingHome();
      addGems(50, 640, 300); toast('👑 King defeated! +50 💎', 'r-legendary', 3200);
      SFX.fanfare(); scn.fireworks(10);
    } else {
      S.boss = 'escaped';
      sayRival('The King slipped past you, so I caught him myself. +60 for me!', 4200);
      S.rival += 60; updateHUD();
      await banner('THE KING ESCAPED!', `${hits}/${TARGET} hits. He bounced off laughing... rematch?`);
      await scn.kingHome();
    }
    await sleep(1600);
  }

  function results() {
    S.finished = true;
    $('bossBar').classList.add('hidden');
    AU.music('calm');
    const acc = S.answered ? S.correct / S.answered : 0;
    let stars = acc >= 0.85 ? 3 : acc >= 0.65 ? 2 : 1;
    if (S.boss !== 'won') stars = Math.min(stars, 2);
    const mastered = RULE_ORDER.filter(r => starsFor(r) >= 2).length;
    const beat = S.gems > S.rival;
    const score = S.gems;
    try { localStorage.setItem('pq10:' + GAME_ID, JSON.stringify({ done: true, stars, score, rulesMastered: mastered, rulesTotal: RULE_ORDER.length, secret: S.secret, ts: Date.now() })); } catch (e) { /* storage blocked */ }
    try { window.parent && window.parent.postMessage({ pq10: 'done', game: GAME_ID }, '*'); } catch (e) { /* ignore */ }
    const rulesRows = RULE_ORDER.map(rid => { const R = RULES[rid], s = starsFor(rid), st = S.rules[rid]; return `<div style="display:flex;justify-content:space-between;gap:8px;font-size:19px;font-weight:700;margin:0;line-height:1.45"><span style="flex:1">${R.icon} ${R.name}</span><span class="stars" style="font-size:19px">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</span><span style="opacity:.8;min-width:48px;text-align:right">${st.c}/${st.a}</span></div>`; }).join('');
    const order = ['legendary', 'epic', 'rare', 'common'], grouped = {};
    S.loot.forEach(l => { const k = l.tier + '|' + l.name; grouped[k] = (grouped[k] || 0) + 1; });
    const lootH = S.loot.length ? Object.keys(grouped).sort((a, b) => order.indexOf(a.split('|')[0]) - order.indexOf(b.split('|')[0])).slice(0, 8).map(k => { const [tier, name] = k.split('|'); return `<span style="border-color:${RAR_COL[tier.toUpperCase()]}">${name}${grouped[k] > 1 ? ' ×' + grouped[k] : ''}</span>`; }).join('') : '<i>No loot drops this time.</i>';
    modal(`<div class="card" style="width:1060px;padding:16px 26px"><h2 style="margin-bottom:2px">🏆 Siege Complete! <span class="stars" style="font-size:40px">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span></h2>
      <div class="verdict" style="color:${beat ? '#7ee081' : '#ffb0b8'}">${beat ? `You BEAT Mr. Mudabbir! ${S.gems} 💎 vs ${S.rival}` : `Mr. Mudabbir wins this time: ${S.rival} vs your ${S.gems} 💎. Rematch?`}</div>
      <div style="text-align:center;font-size:20px;opacity:.85;margin-top:-4px">${beat ? 'He hits about 3 out of 4 of the same questions, and his perks grow each tower. You out-aimed him!' : 'He hits about 3 out of 4 of the same questions. Aim for 80%+ hits (and use your bets) to beat him.'}</div>
      <div class="res-grid">
        <div class="panelbox"><h3>Rules mastered: ${mastered}/${RULE_ORDER.length}</h3>${rulesRows}</div>
        <div class="panelbox"><h3>Siege stats</h3>
          <div style="font-size:21px;line-height:1.6">🎯 Hits: <b>${S.correct}/${S.answered}</b> (${Math.round(acc * 100)}%)<br>🔥 Best streak: <b>${S.best}</b><br>🏰 Towers: ${S.towerStars.map(s => '★'.repeat(s) + '☆'.repeat(3 - s)).join(' · ') || '-'}<br>👑 Slime King: <b>${S.boss === 'won' ? 'DEFEATED' : 'escaped (rematch!)'}</b><br>🐈 Crew: <span class="crew">${S.owned.map(k => catIcon(k, 34)).join('')}</span><br>🌕 Secret: <b>${S.secret ? 'FOUND! Golden Moon Cat' : 'not found... something up in the sky is still hiding'}</b></div>
        </div>
        <div class="panelbox" style="grid-column:1/3"><h3>Loot</h3><div class="lootlist">${lootH}</div></div>
      </div>
      <div class="btnrow"><button class="big alt" id="again">↻ Play again</button><a class="big" href="../index.html" style="text-decoration:none">⬅ Back to Quest Map</a></div></div>`);
    $('again').onclick = () => location.reload();
    say(beat ? 'We did it! The lawn is slime-free and Mr. Mudabbir owes us fish snacks.' : 'Good siege! Next time we beat Mr. Mudabbir for sure.', 6000);
  }

  async function startGame(skipIntro) {
    if (S.started) return; S.started = true;
    AU.init(); AU.music('field');
    const title = $('title');
    if (!skipIntro && !S.skip) {
      $('titleMain').classList.add('hidden'); const hook = $('hook'); hook.classList.remove('hidden');
      const lines = ['🌙 Last night, the <b style="color:#c77dff">Slime King</b> snuck onto Rolf\'s lawn...', '🏰 ...and his slimes built wobbly jelly towers EVERYWHERE.', '🐈 Rolf the commander has a catapult and a crew of brave cats.', '🎯 Right answers = <b style="color:#ffcf4a">perfect fraction power</b>. Bounce them all home!'];
      hook.innerHTML = lines.map(l => `<p>${l}</p>`).join('') + '<div class="kbd">click to skip</div>';
      let skipHook = false; const sk = () => { skipHook = true; }; title.addEventListener('click', sk);
      const ps = hook.querySelectorAll('p');
      for (let i = 0; i < ps.length && !skipHook && !S.skip; i++) { ps[i].classList.add('in'); SFX.type(); await sleep(1800); }
      if (!skipHook && !S.skip) await sleep(700);
      title.removeEventListener('click', sk);
    }
    title.classList.add('hidden'); $('backBtnTitle').classList.add('hidden');
    $('hud').classList.remove('hidden'); $('ammoBar').classList.remove('hidden');
    updateHUD();
    if (!S.skip) {
      const first = await pickModal('🐈 Choose your first cat!', 'Every cat has a power. Pick ONE to start your crew:', shuffle(['comet', 'dark', 'bubble', 'thunder', 'frost', 'lucky']).slice(0, 3));
      keyHandler = null;
      S.owned.push(first && AMMO[first] ? first : 'comet'); S.ammo = S.owned[0];
    } else { S.owned.push('comet'); S.ammo = 'comet'; }
    renderAmmo(); window.SCN.loadCat();
    for (let i = 0; i < STAGES.length && !S.skip; i++) await runStage(i);
    if (S.skip) { closeModal(); $('panel').classList.remove('up'); keyHandler = null; }
    else await runSegment(4, 0, true);
    if (S.skip) { closeModal(); $('panel').classList.remove('up'); keyHandler = null; }
    await runBoss();
    results();
  }

  // ---------- boot ----------
  function fit() {
    const s = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
    $('stage').style.transform = `scale(${s})`;
    if (window.__game && window.__game.isBooted && window.__game.canvas) window.__game.scale.refresh();
  }
  window.addEventListener('resize', fit);
  document.addEventListener('keydown', (e) => {
    if (e.target && e.target.id === 'ans' && $('modal').classList.contains('hidden')) return;
    if (!S.started && !$('title').classList.contains('hidden') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); SFX.click(); startGame(false); return; }
    if (e.key === 'm' || e.key === 'M') { $('muteBtn').click(); return; }
    if ((e.key === 'b' || e.key === 'B') && S.started && !S.finished) { openRuleBook(); return; }
    if (keyHandler) { keyHandler(e); return; }
    if ((e.key === 'Enter' || e.key === ' ') && !$('modal').classList.contains('hidden')) {
      const b = $('modal').querySelector('#mGo, #mClose, #mClose2'); if (b && !b.disabled) { e.preventDefault(); b.click(); }
    }
  });
  $('playBtn').onclick = () => { SFX.click(); startGame(false); };
  $('skipBtn').onclick = () => { SFX.click(); startGame(true); };
  [$('playBtn'), $('skipBtn')].forEach(b => b.onmouseenter = () => { AU.init(); SFX.hover(); });
  $('bookBtn').onclick = () => { SFX.click(); openRuleBook(); };
  $('muteBtn').onclick = () => { AU.init(); const m = AU.toggleMute(); $('muteBtn').textContent = m ? '🔇' : '🔊'; };
  $('muteBtn').textContent = AU.isMuted() ? '🔇' : '🔊';

  window.__pq10 = {
    gameId: GAME_ID,
    items: BANK.items.map(i => ({ skill: i.skill, prompt: BANK.plain(i.prompt), answer: i.answer, choices: i.choices ? i.choices.slice() : undefined, kind: i.kind, rule: i.rule, difficulty: i.diff, boss: !!i.boss })),
    debugSkip() {
      S.skip = true;
      if (!S.started) { startGame(true); return 'starting at boss'; }
      if (pending) pending({ skip: true });
      return 'skipping to boss';
    },
    warpToGate() { if (window.RUNNER && S.running) { window.RUNNER.warp(); return 'warped'; } return 'not running'; },
    get running() { return S.running; },
    get current() { return S.current ? { prompt: BANK.plain(S.current.prompt), answer: S.current.answer, kind: S.current.kind, skill: S.current.skill } : null; },
    state: S
  };

  const ready = new Promise(r => { window.__sceneReady = r; });
  window.__game = new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', width: 1280, height: 800, backgroundColor: '#1a0d29',
    physics: { default: 'matter', matter: { gravity: { y: 1.1 }, debug: false, positionIterations: 10, velocityIterations: 8 } },
    scale: { mode: Phaser.Scale.NONE }, scene: [Siege, window.FS_RUN.Run], banner: false, fps: { target: 60 }
  });
  fit();
  ready.then(() => { fit(); if (TUTOR_IMG) $('tutIcon').innerHTML = `<img src="${TUTOR_IMG}" alt="" style="width:30px;height:30px;vertical-align:middle">`; });
})();
