// CAPITAL COSMOS: Phaser layer. Starfield, original voxel characters (Captain Parker, Rolf, Mr. Mudabbir,
// Glitchlings, Rock Grumps), steerable flight segments (WASD/arrows, Space zap, Shift roll), lasers, mothership.
(function () {
  const S = {};
  let sc = null, heroC, shipImg, head, dome, rolfC, rolfCat, rivalC, rivalFace, flame, aura, mother, motherHalo, nebula, laserG, fhud, ftip;
  const stars = [], bgRocks = [], emitters = {}, bubbles = {};
  let warp = 1, warpTarget = 1, shipTargetY = 360, faceT = 0, faceBase = 'idle', rivalT = 0, F = null, parkTween = null;
  const keys = new Set();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);

  const PAL = {
    k: '#0b1440', B: '#1b6cff', b: '#38c8ff', w: '#e8fdff', W: '#ffffff', y: '#ffd23f', Y: '#b8860b', o: '#ff9f43', d: '#c46a12',
    p: '#ff3ea5', P: '#a3176a', h: '#6b3e1f', s: '#f5c49c', e: '#1a1030', m: '#c2303f', v: '#38f2ff', g: '#7dff8a', G: '#2e9e4a',
    n: '#ff8fb0', K: '#231a2e', c: '#9be7ff', a: '#c3b8ff', A: '#7f70d6', z: '#3d3190', r: '#ff5d73',
  };
  const ART = {
    ship: [
      '....kkkkkkkkkkkkk.........',
      '...kBBBBBBBBBBBBBkkk......',
      'kk.kBbbbbbbbbbbbbbbBkk....',
      'ykkBbbwwbbbbbbbbbbbbbBkk..',
      'yykBbbbbbbbbbbbbbbbbbbbbBk',
      'yykBbbbbbbbbbbbbbbpbbbbbBk',
      'ykkBBBBBBBBBBBBBBBBBBBBk..',
      'kk.kkpppkkkkkkkpppkkk.....',
      '....kpppk.....kpppk.......',
      '.....kkk.......kkk........'],
    head_idle: ['.hhhhhhhh.', 'hhhhhhhhhh', 'hhsssssshh', 'vssssssssv', 'vsWessWesv', 'vssssssssv', 'vnssssssnv', '.sssmmsss.', '..ssssss..', '...vvvv...'],
    head_blink: ['.hhhhhhhh.', 'hhhhhhhhhh', 'hhsssssshh', 'vssssssssv', 'vsKKssKKsv', 'vssssssssv', 'vnssssssnv', '.sssmmsss.', '..ssssss..', '...vvvv...'],
    head_happy: ['.hhhhhhhh.', 'hhhhhhhhhh', 'hhsssssshh', 'vsKssssKsv', 'vKsKssKsKv', 'vssssssssv', 'vnssssssnv', '.smmmmmms.', '..smWWms..', '...vvvv...'],
    head_ouch: ['.hhhhhhhh.', 'hhhhhhhhhc', 'hhsssssshc', 'vsWWssWWsv', 'vsWessWesv', 'vssssssssv', 'vnssssssnv', '.sssmmsss.', '..smmmms..', '...vvvv...'],
    cat: ['o........o', 'oo......oo', 'oooddddooo', 'oooooooooo', 'ogKoooogKo', 'oooonnoooo', 'WWooooooWW', '.oWWWWWWo.', '..oooooo..'],
    cat_blink: ['o........o', 'oo......oo', 'oooddddooo', 'oooooooooo', 'oKKooooKKo', 'oooonnoooo', 'WWooooooWW', '.oWWWWWWo.', '..oooooo..'],
    mr_smug: ['...YYYYYY...', '..YyyyyyyY..', '.YyyyyyyyyY.', '.hhhhhhhhhh.', '.hssssssssh.', '.skcckkccks.', '.sssssdssss.', '.sKKKKKKKKs.', '.sKsmmmmsKs.', '..ssssssss..', '...ssssss...', '....yyyy....'],
    mr_shock: ['...YYYYYY...', '..YyyyyyyY..', '.YyyyyyyyyY.', '.hhhhhhhhhh.', '.hssssssssh.', '.skWWkkWWks.', '.sssssdssss.', '.sKKKKKKKKs.', '.sKssmmssKs.', '..sssmmsss..', '...ssssss...', '....yyyy....'],
    glitch: ['....yy....', '.....p....', '.pppppppp.', 'pPPPPPPPPp', 'pPPWWWWPPp', 'pPPWeeWPPp', 'pPPWWWWPPp', 'pPPPPPPPPp', 'pPWPWPWPPp', '.pp....pp.'],
    grump: ['...zzzzz....', '.zzAAAAAzz..', 'zAAaaAAAAAz.', 'zAaaAAAAAAAz', 'zAAAAWkAWkAz', 'zAAAAAAAAAAz', 'zAAAAzzzAAAz', '.zAAAAAAAAz.', '..zAAAAAAz..', '...zzzzzz...'],
    rockp: ['...zzzzz....', '.zzAAAAAzz..', 'zAAaaAAAAAz.', 'zAaaAAAAAAAz', 'zAAAAAAAzAAz', 'zAAzAAAAAAAz', 'zAAAAAAAAAAz', '.zAAAAzAAAz.', '..zAAAAAAz..', '...zzzzzz...'],
    gem: ['..ccc..', '.cbbbc.', 'cbWbbbc', 'cbbbbbc', '.cbbbc.', '..cbc..', '...c...'],
    cell: ['.GGGGG.', 'GgggggG', 'GgWgggG', 'GgggggG', 'GgggggG', '.GgggG.', '..GgG..', '...G...'],
  };

  function pix(key, rows, s) {
    const w = Math.max(...rows.map(r => r.length)), h = rows.length;
    const t = sc.textures.createCanvas(key, w * s, h * s), c = t.getContext();
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      const col = PAL[ch]; if (!col) return;
      c.fillStyle = col; c.fillRect(x * s, y * s, s, s);
      // voxel edges: light on exposed tops, shade on exposed bottoms (no scanline stripes)
      const empty = (yy, xx) => !rows[yy] || !PAL[rows[yy][xx]];
      if (empty(y - 1, x)) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x * s, y * s, s, Math.max(1, s >> 2)); }
      if (empty(y + 1, x)) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x * s, y * s + s - Math.max(1, s >> 2), s, Math.max(1, s >> 2)); }
    }));
    t.refresh(); if (!/rock|grump/.test(key)) t.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }

  class Space extends Phaser.Scene {
    constructor() { super('space'); }
    create() {
      sc = this;
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      for (let r = 16; r > 0; r -= 2) { g.fillStyle(0xffffff, (1 - r / 16) * 0.35); g.fillCircle(16, 16, r); }
      g.generateTexture('spark', 32, 32); g.clear();
      g.fillStyle(0xffffff, 1); g.fillCircle(3, 3, 3); g.generateTexture('star', 6, 6); g.clear();
      g.fillStyle(0xffffff, 1); g.fillRoundedRect(0, 0, 26, 8, 4); g.generateTexture('bolt', 26, 8); g.clear();
      // cockpit dome (glass over the hero's head)
      g.fillStyle(0x9be7ff, 0.18); g.fillCircle(24, 24, 22); g.lineStyle(3, 0xe8fdff, 0.85); g.strokeCircle(24, 24, 22);
      g.fillStyle(0xffffff, 0.7); g.fillEllipse(14, 12, 10, 6); g.generateTexture('dome', 48, 48); g.clear();
      g.fillStyle(0xffd27a, 0.25); g.fillCircle(19, 19, 17); g.lineStyle(3, 0xffd27a, 0.9); g.strokeCircle(19, 19, 17); g.generateTexture('pod', 38, 38); g.clear();
      // rival ship (Mr. Mudabbir): chunky gold
      g.fillStyle(0x7a3a00, 1); g.fillRoundedRect(4, 14, 70, 28, 12);
      g.fillStyle(0xffb020, 1); g.fillRoundedRect(8, 16, 62, 22, 10);
      g.fillStyle(0xff6a00, 1); g.fillTriangle(10, 14, 30, 2, 36, 16); g.fillTriangle(10, 42, 30, 54, 36, 40);
      g.generateTexture('rival', 80, 56); g.clear();
      // mothership Glitchmaw, with an angry face
      g.fillStyle(0x2a0f52, 1); g.fillEllipse(200, 110, 390, 110);
      g.fillStyle(0x4b1d8f, 1); g.fillEllipse(200, 100, 360, 80);
      g.fillStyle(0xff3ea5, 0.9); g.fillEllipse(200, 70, 170, 90);
      g.fillStyle(0xffffff, 1); g.fillCircle(172, 66, 15); g.fillCircle(228, 66, 15);
      g.fillStyle(0x1a1030, 1); g.fillCircle(167, 70, 7); g.fillCircle(223, 70, 7);
      g.fillStyle(0x2a0f52, 1); g.fillTriangle(150, 44, 194, 54, 150, 54); g.fillTriangle(250, 44, 206, 54, 250, 54);
      g.lineStyle(4, 0x38f2ff, 1); g.strokeEllipse(200, 110, 390, 110);
      for (let i = 0; i < 9; i++) { g.fillStyle(i % 2 ? 0xffd23f : 0x38f2ff, 1); g.fillCircle(50 + i * 37.5, 126, 7); }
      g.fillStyle(0x7dff8a, 1); g.fillTriangle(180, 150, 220, 150, 200, 190);
      g.generateTexture('mother', 400, 200); g.clear();
      // gate ring, beacon, wormhole
      g.lineStyle(10, 0xffffff, 1); g.strokeEllipse(40, 66, 60, 116); g.lineStyle(3, 0xffffff, 0.5); g.strokeEllipse(40, 66, 74, 128);
      g.generateTexture('ring', 80, 132); g.clear();
      for (let i = 0; i < 5; i++) { g.lineStyle(6, [0x38f2ff, 0xff3ea5, 0xffd23f, 0x7dff8a, 0xb18cff][i], 0.9); g.beginPath(); g.arc(70, 70, 64 - i * 11, i, i + 4.2); g.strokePath(); }
      g.generateTexture('beacon', 140, 140); g.clear();
      for (let i = 0; i < 6; i++) { g.lineStyle(5, i % 2 ? 0xc77dff : 0x6a00ff, 0.9); g.beginPath(); g.arc(50, 50, 46 - i * 7, i * 1.1, i * 1.1 + 3.6); g.strokePath(); }
      g.generateTexture('worm', 100, 100); g.destroy();
      for (const k in ART) pix(k, ART[k], k === 'ship' ? 5 : k.startsWith('mr') ? 3 : 4);

      // nebula background
      const W0 = 1600, H0 = 1000, tex = this.textures.createCanvas('neb', W0, H0), c = tex.getContext();
      c.fillStyle = '#060a24'; c.fillRect(0, 0, W0, H0);
      [[300, 250, 520, 'rgba(255,62,165,0.30)'], [1250, 300, 600, 'rgba(56,242,255,0.18)'], [900, 850, 650, 'rgba(120,70,255,0.30)'], [150, 900, 420, 'rgba(255,210,63,0.10)']].forEach(([x, y, r, col]) => {
        const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, W0, H0);
      });
      tex.refresh();
      nebula = this.add.image(0, 0, 'neb').setOrigin(0, 0).setScrollFactor(0.12);
      for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 60; i++) {
        const s = this.add.image(Math.random() * 2000, Math.random() * 1700, 'star').setScrollFactor(0.15 + layer * 0.2);
        s.layer = layer; s.setScale(0.25 + layer * 0.3); s.setAlpha(0.35 + layer * 0.25);
        if (Math.random() < 0.15) s.setTint([0x38f2ff, 0xff3ea5, 0xffd23f][i % 3]);
        stars.push(s);
      }
      for (let i = 0; i < 4; i++) { const r = this.add.image(Math.random() * 2000, Math.random() * 1400, 'rockp').setAlpha(0.12).setTint(0x4060a0).setScale(0.4 + Math.random() * 0.4).setScrollFactor(0.35); r.spin = (Math.random() - 0.5) * 0.02; r.v = 0.3 + Math.random() * 0.6; bgRocks.push(r); }

      aura = this.add.image(0, 0, 'spark').setScale(5).setAlpha(0).setBlendMode('ADD');
      flame = this.add.particles(0, 0, 'spark', { speedX: { min: -260, max: -140 }, speedY: { min: -20, max: 20 }, lifespan: 380, scale: { start: 0.9, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: [0xffd23f, 0xff7a00, 0xff3ea5], blendMode: 'ADD', frequency: 22 });
      // Rolf the cat in his bubble pod (sidekick)
      rolfCat = this.add.image(0, 2, 'cat');
      rolfC = this.add.container(40, 420, [this.add.image(0, 0, 'pod').setScale(1.35), rolfCat]).setDepth(5);
      // Captain Parker: voxel ship + pilot head under a glass dome
      shipImg = this.add.image(0, 0, 'ship');
      head = this.add.image(-10, -36, 'head_idle');
      dome = this.add.image(-10, -36, 'dome').setScale(1.15);
      heroC = this.add.container(110, 360, [head, dome, shipImg]).setDepth(6);
      // Mr. Mudabbir: gold ship + mustache face (screen-fixed, races along the top)
      rivalFace = this.add.image(22, -14, 'mr_smug');
      rivalC = this.add.container(70, 120, [this.add.image(0, 0, 'rival'), rivalFace]).setScale(0.85).setAlpha(0).setScrollFactor(0).setDepth(7);
      this.rivalFlame = this.add.particles(0, 0, 'spark', { speedX: { min: -160, max: -90 }, lifespan: 260, scale: { start: 0.5, end: 0 }, alpha: { start: 0.7, end: 0 }, tint: 0xffb020, blendMode: 'ADD', frequency: 40 }).setScrollFactor(0);
      this.rivalFlame.stop();
      motherHalo = this.add.image(0, 0, 'spark').setScale(16).setTint(0xff3ea5).setAlpha(0).setBlendMode('ADD').setScrollFactor(0);
      mother = this.add.image(0, 0, 'mother').setAlpha(0).setScrollFactor(0).setDepth(4);
      laserG = this.add.graphics().setBlendMode('ADD').setScrollFactor(0).setDepth(9);
      this.scale.on('resize', () => layout());
      layout();
      // flight HUD + tutorial tip (DOM, shown only while flying)
      fhud = document.createElement('div'); fhud.id = 'fhud';
      fhud.innerHTML = '<div class="hull"></div><div class="fprog"><i></i><b class="cp" title="Checkpoint">🚩</b><span class="fb">🛸</span></div>';
      document.body.appendChild(fhud);
      ftip = document.createElement('div'); ftip.id = 'ftip'; document.body.appendChild(ftip);
      this.time.addEvent({ delay: 2600, loop: true, callback: () => { if (faceBase === 'idle' && performance.now() > faceT) { head.setTexture('head_blink'); this.time.delayedCall(140, () => { if (performance.now() > faceT) head.setTexture('head_' + faceBase); }); } rolfCat.setTexture('cat_blink'); this.time.delayedCall(160, () => rolfCat.setTexture('cat')); } });
      S.ready = true; if (S.onReady) S.onReady();
    }
    update(t, dt) {
      dt = Math.min(dt, 50);
      const W = this.scale.width, H = this.scale.height, cam = this.cameras.main;
      warp += (warpTarget - warp) * 0.05;
      const flyBoost = F && !F.paused ? 1.8 : 1;
      for (const s of stars) {
        s.x -= (0.4 + s.layer * 0.9) * warp * flyBoost * dt * 0.06;
        s.scaleX = (0.25 + s.layer * 0.3) * (1 + (warp - 1) * 2.2);
        if (s.x < -20) { s.x = W + 20 + Math.random() * 100; s.y = Math.random() * H * 1.7; }
      }
      for (const r of bgRocks) { r.x -= r.v * warp * dt * 0.06; r.rotation += r.spin; if (r.x < -80) { r.x = W + 80; r.y = Math.random() * H * 1.4; } }
      if (F) flightUpdate(t, dt, W, H);
      else {
        const px = Math.max(70, W * 0.06);
        heroC.x += (px - heroC.x) * 0.08;
        heroC.y += (shipTargetY + Math.sin(t / 380) * 6 - heroC.y) * 0.08;
        heroC.rotation = (shipTargetY - heroC.y) * -0.004;
      }
      head.y = -36 + Math.sin(t / 300) * 1.5;
      flame.setPosition(heroC.x - 70, heroC.y + 4);
      aura.setPosition(heroC.x, heroC.y); aura.rotation += 0.01;
      // Rolf trails the hero (below and behind; never off-screen left)
      const rx = Math.max(40, heroC.x - 80), ry = heroC.y + 70;
      rolfC.x += (rx - rolfC.x) * 0.07; rolfC.y += (ry + Math.sin(t / 260) * 5 - rolfC.y) * 0.07;
      rolfC.rotation = Math.sin(t / 500) * 0.12;
      // Mr. Mudabbir bobs along the top (and races forward while flying)
      const rxT = F && !F.boss ? W * 0.2 + Math.sin(t / 1300) * W * 0.1 : Math.max(60, W * 0.05);
      rivalC.x += (rxT - rivalC.x) * 0.03;
      rivalC.y = 112 + Math.sin(t / 500) * 8; this.rivalFlame.setPosition(rivalC.x - 26, rivalC.y);
      if (performance.now() > rivalT) rivalFace.setTexture('mr_smug');
      if (mother.alpha > 0) { mother.y = mother.baseY + Math.sin(t / 700) * 10; motherHalo.setPosition(mother.x, mother.y); }
      // speech bubbles follow their speaker
      for (const who in bubbles) {
        const b = bubbles[who]; if (!b.on) continue;
        const o = who === 'rival' ? rivalC : who === 'rolf' ? rolfC : who === 'hero' ? heroC : b.obj;
        if (!o || !o.active) { b.el.classList.remove('show'); b.on = false; continue; }
        const sf = o.scrollFactorY === 0 ? 0 : 1;
        b.el.style.left = (o.x - cam.scrollX * sf + (b.dx || 30)) + 'px';
        b.el.style.top = (o.y - cam.scrollY * sf + (who === 'rival' ? 36 : -40)) + 'px';
      }
    }
  }

  function layout() {
    if (!sc) return; const W = sc.scale.width, H = sc.scale.height;
    nebula.setDisplaySize(Math.max(W, 1600 * H / 1000) * 1.1, Math.max(H, 1000 * W / 1600) * 1.25);
    if (mother) { mother.x = W - 230; mother.baseY = 210; mother.y = mother.baseY; }
  }
  function emitter(color) {
    if (!emitters[color]) emitters[color] = sc.add.particles(0, 0, 'spark', { speed: { min: 120, max: 520 }, angle: { min: 0, max: 360 }, lifespan: { min: 350, max: 800 }, scale: { start: 1.1, end: 0 }, alpha: { start: 1, end: 0 }, gravityY: 120, tint: color, blendMode: 'ADD', emitting: false }).setScrollFactor(0).setDepth(8);
    return emitters[color];
  }
  const scrY = () => sc ? sc.cameras.main.scrollY : 0;
  const wburst = (x, y, color, n) => emitter(color).explode(n, x, y - scrY());

  // ---------------- speech bubbles ----------------
  S.say = function (who, text, ms, obj) {
    if (!sc) return;
    let b = bubbles[who];
    if (!b) { const e = document.createElement('div'); e.className = 'sbub ' + who; document.body.appendChild(e); b = bubbles[who] = { el: e }; }
    b.el.innerHTML = text; b.on = true; b.obj = obj; b.dx = who === 'rival' ? 46 : who === 'rolf' ? 26 : 40;
    b.el.classList.remove('show'); void b.el.offsetWidth; b.el.classList.add('show');
    clearTimeout(b.tm); b.tm = setTimeout(() => { b.el.classList.remove('show'); b.on = false; }, ms || 2800);
  };
  S.heroFace = function (name, ms) {
    if (!sc) return; head.setTexture('head_' + name); faceT = performance.now() + (ms || 1300);
    sc.time.delayedCall(ms || 1300, () => { if (performance.now() >= faceT - 5) head.setTexture('head_idle'); });
  };
  S.heroJump = function () {
    if (!sc) return;
    sc.tweens.add({ targets: head, y: -56, duration: 150, yoyo: true, ease: 'Quad.out' });
    sc.tweens.add({ targets: heroC, scaleY: 0.8, scaleX: 1.15, duration: 90, yoyo: true, ease: 'Quad.out' });
  };
  S.rivalFace = function (name, ms) { if (!sc) return; rivalFace.setTexture('mr_' + name); rivalT = performance.now() + (ms || 1800); };

  // ---------------- flight segments ----------------
  const KEYMAP = { ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd', ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ' ': 'fire', Shift: 'roll' };
  window.addEventListener('keydown', e => {
    if (!F || F.paused) return;
    const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return;
    if (document.querySelector('#overlay.show, #book.show, #secretLayer.show')) return;
    const k = KEYMAP[e.key]; if (!k) return;
    e.preventDefault(); keys.add(k);
    if ('udlr'.includes(k)) F.moved = true;
    if (k === 'fire' && !e.repeat) fire();
    if (k === 'roll' && !e.repeat) roll();
  });
  window.addEventListener('keyup', e => { const k = KEYMAP[e.key]; if (k) keys.delete(k); });
  window.addEventListener('blur', () => keys.clear());

  function add(type, spr, o) { const ob = Object.assign({ type, spr, vx: 0, vy: 0, r: 24 }, o); F.objs.push(ob); return ob; }
  function kill(ob) { ob.dead = true; if (ob.spr) ob.spr.destroy(); if (ob.label) ob.label.destroy(); if (ob.q) ob.q.destroy(); }
  function heroBox() { return { x: heroC.x + 6, y: heroC.y - 4 }; }

  function fire() {
    if (!F || F.paused || F.t - F.lastShot < 0.2) return;
    F.lastShot = F.t;
    const b = sc.add.image(heroC.x + 70, heroC.y + 4, 'bolt').setTint(0x38f2ff).setBlendMode('ADD').setDepth(6);
    add('shot', b, { vx: 900, r: 14 });
    if (window.Sound) Sound.play('laser');
    sc.tweens.add({ targets: shipImg, x: -5, duration: 50, yoyo: true });
  }
  function roll() {
    if (!F || F.paused || F.t < F.rollReady) return;
    F.rollReady = F.t + 1.1; F.inv = Math.max(F.inv, F.t + 0.55);
    sc.tweens.add({ targets: heroC, scaleY: { from: 1, to: -1 }, duration: 220, yoyo: true, ease: 'Sine.inOut' });
    if (window.Sound) Sound.play('whoosh');
  }
  function hurt() {
    if (F.t < F.inv || F.t < (F.decoyT || 0)) return; // decoy: threats distracted
    F.hull--; F.inv = F.t + 1.5;
    S.heroFace('ouch', 1200); S.shake(220, 0.01); S.flash(255, 60, 90);
    sc.tweens.add({ targets: heroC, alpha: 0.3, duration: 110, yoyo: true, repeat: 5, onComplete: () => heroC.setAlpha(1) });
    if (window.Sound) Sound.play('wrong');
    F.cb.onHit && F.cb.onHit();
    if (F.hull <= 0) {
      F.hull = 3; F.prog = F.checkpoint; F.inv = F.t + 2.6;
      F.objs.forEach(o => { if (['rock', 'grump', 'glitch', 'ebolt'].includes(o.type)) { wburst(o.spr.x, o.spr.y, 0xb18cff, 8); kill(o); } });
      S.say('rolf', F.checkpoint > 0 ? 'Mrrp! Back to the checkpoint. Shake it off!' : 'Mrrp! Hull rebooted. Try again!', 2600);
    } else if (Math.random() < 0.5) S.say('rolf', ['Mrrp! Dodge up or down!', 'Ow! Shift does a barrel roll!', 'Watch the pink zaps!'][Math.floor(Math.random() * 3)], 2000);
    drawHud();
  }
  function drawHud() {
    if (!F) return;
    fhud.querySelector('.hull').innerHTML = '<span>HULL</span>' + [0, 1, 2].map(i => `<i class="${i < F.hull ? 'on' : ''}"></i>`).join('');
    fhud.querySelector('.fprog i').style.width = (F.prog * 100) + '%';
    fhud.querySelector('.fb').style.left = (F.prog * 100) + '%';
    fhud.querySelector('.cp').classList.toggle('got', F.checkpoint > 0);
  }

  function spawnGate(gd) {
    const W = sc.scale.width;
    const cam = sc.cameras.main, H = sc.scale.height;
    const cy = clamp(heroC.y, cam.scrollY + 350, Math.max(cam.scrollY + 350, cam.scrollY + H - 276));
    const ys = [cy - 120, cy + 120];
    const ord = Math.random() < 0.5 ? [gd.a, gd.b] : [gd.b, gd.a];
    F.gate = { gd, parts: [] };
    ord.forEach((label, i) => {
      const ring = sc.add.image(W + 80, ys[i], 'ring').setTint(i ? 0xffd23f : 0x38f2ff).setDepth(5);
      const txt = sc.add.text(W + 80, ys[i], label, { fontFamily: '"Avenir Next","Nunito","Segoe UI",sans-serif', fontSize: '30px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b1440', strokeThickness: 8 }).setOrigin(1, 0.5).setDepth(6);
      const o = add('gate', ring, { label: txt, vx: -210, choice: label, r: 0 });
      F.gate.parts.push(o);
    });
    F.cb.onGateShow && F.cb.onGateShow(gd);
    S.say('rolf', 'Gate ahead! Fly through the RIGHT word.', 2400);
  }
  function takeGate(o) {
    const gt = F.gate; if (!gt || F.paused) return;
    F.paused = true; keys.clear(); F.vx = F.vy = 0;
    gt.parts.forEach(p => { if (p !== o) p.spr.setAlpha(0.3); });
    sc.tweens.add({ targets: o.spr, scale: 1.4, alpha: 0, duration: 380 });
    const cur = F;
    Promise.resolve(F.cb.onGate ? F.cb.onGate(gt.gd, o.choice) : true).then(ok => {
      if (F !== cur) return;
      wburst(o.spr.x, o.spr.y, ok ? 0x7dff8a : 0xff5d73, 50);
      if (ok) S.say('rolf', ['Purr-fect!', 'Mrrrp! Nailed it!', 'That is my Captain!'][Math.floor(Math.random() * 3)], 1600);
    }).catch(() => {}).finally(() => {
      if (F !== cur) return;
      gt.parts.forEach(kill); F.gate = null; F.paused = false; F.cb.onGateHide && F.cb.onGateHide();
    });
  }

  function flightUpdate(t, dt, W, H) {
    const s = dt / 1000;
    if (F.paused) return;
    F.t += s;
    const cam = sc.cameras.main;
    // --- steering: smooth acceleration ---
    const ax = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), ay = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0);
    const SP = 560, k = Math.min(1, s * 9);
    F.vx += (ax * SP - F.vx) * k; F.vy += (ay * SP - F.vy) * k;
    heroC.x = clamp(heroC.x + F.vx * s, 70, W * 0.78);
    heroC.y = clamp(heroC.y + F.vy * s, 70, F.WH - 60);
    heroC.rotation = F.vy * 0.0005 + Math.sin(t / 380) * 0.02;
    shipImg.scaleX = 1 + Math.abs(F.vx) / SP * 0.08;
    flame.frequency = F.vx > 50 ? 10 : 22;
    if (keys.has('fire')) fire();
    const decoyOn = F.t < (F.decoyT || 0);
    if (F.decoy && !decoyOn) { F.decoy.forEach(d => d.destroy()); F.decoy = null; F.objs.forEach(o => { if (o.q) { o.q.destroy(); o.q = null; } if (o.spr && o.spr.clearTint && ['rock', 'grump'].includes(o.type)) o.spr.clearTint(); }); }
    // --- tutorial ---
    if (F.tut) {
      if (F.moved && F.t > 3.5 && !F.tutDone) { F.tutDone = true; ftip.classList.remove('show'); S.say('rolf', 'Mrrp! You fly like a pro!', 2000); }
      if (!F.tutDone && F.t > 9) { F.tutDone = true; ftip.classList.remove('show'); }
    }
    // --- progress + checkpoint ---
    const hazardsOn = !F.tut || F.t > 3;
    if (!F.gate || F.boss) F.prog = Math.min(1, F.prog + s / F.dur);
    if (F.prog >= 0.5 && F.checkpoint === 0 && !F.boss) {
      F.checkpoint = 0.5; S.say('rolf', '🚩 Checkpoint saved!', 1800); if (window.Sound) Sound.play('lock');
    }
    // --- spawning ---
    const top = 70, bot = F.WH - 60;
    if (hazardsOn && F.t > F.nRock) {
      F.nRock = F.t + rnd(0.55, 1.05) * (F.boss ? 1.8 : 1);
      const face = Math.random() < 0.3, sz = rnd(0.7, 1.25);
      const spr = sc.add.image(W + 60, rnd(top, bot), face ? 'grump' : 'rockp').setScale(sz).setDepth(4);
      const o = add(face ? 'grump' : 'rock', spr, { vx: -rnd(200, 330) * F.speed, vy: rnd(-30, 30), r: 20 * sz, spin: rnd(-2, 2) });
      if (face && Math.random() < 0.35) setTimeout(() => F && !o.dead && S.say('grump', ['Grumble. Out of my orbit!', 'I am a ROCK. Respect.', 'Hmph. Nice dodging.'][Math.floor(Math.random() * 3)], 1800, spr), 400);
    }
    if (hazardsOn && !F.boss && F.t > F.nGlitch && F.objs.filter(o => o.type === 'glitch').length < 2) {
      F.nGlitch = F.t + rnd(3.2, 5);
      const shout = Math.random() < 0.4;
      const spr = sc.add.image(W + 50, rnd(top + 40, bot - 40), 'glitch').setDepth(5);
      if (shout) spr.setTint(0xffb36b);
      const o = add('glitch', spr, { vx: -120, r: 22, shout, baseY: spr.y, ph: Math.random() * 6, nShot: F.t + 1.2 });
      if (Math.random() < 0.5) setTimeout(() => F && !o.dead && S.say('glitch', shout ? ['I SHOUT IN ALL CAPS!!', 'HEY CAPTAIN!!!', 'CAPS LOCK FOREVER!!'][Math.floor(Math.random() * 3)] : ['i eat capital letters', 'whos ready for typos', 'commas are scary'][Math.floor(Math.random() * 3)], 2000, spr), 300);
    }
    if (hazardsOn && F.t > F.nPow) {
      F.nPow = F.t + rnd(2.2, 3.4);
      const type = Math.random() < 0.78 ? 'gem' : 'cell';
      const spr = sc.add.image(W + 40, rnd(top + 20, bot - 20), type).setDepth(5);
      sc.tweens.add({ targets: spr, scale: 1.25, duration: 400, yoyo: true, repeat: -1 });
      add(type, spr, { vx: -230, r: 30 });
    }
    if (F.boss && F.t > F.nBarrage && mother.alpha > 0.5) {
      F.nBarrage = F.t + rnd(0.45, 0.8);
      const mx = mother.x - 60, my = mother.y + 50 + cam.scrollY;
      const ang = Math.atan2(heroC.y - my, heroC.x - mx), spread = F.t % 4 < 2 ? [0] : [-0.28, 0, 0.28];
      spread.forEach(d => { const spr = sc.add.image(mx, my, 'spark').setTint(0xff3ea5).setScale(1.1).setBlendMode('ADD').setDepth(6); add('ebolt', spr, { vx: Math.cos(ang + d) * 300, vy: Math.sin(ang + d) * 300, r: 11 }); });
    }
    for (const gd of F.gateQ) if (!F.gate && !gd.spawned && F.prog >= gd.at) { gd.spawned = true; spawnGate(gd); break; }
    if (F.worm && !F.wormSpawned && F.prog >= 0.3) {
      F.wormSpawned = true;
      const spr = sc.add.image(W + 60, F.WH - 75, 'worm').setDepth(3).setScale(0.9);
      add('worm', spr, { vx: -60, r: 46 });
    }
    if (!F.boss && F.prog >= 1 && !F.gate && F.gateQ.every(g => g.spawned) && !F.beacon) {
      const spr = sc.add.image(W + 90, clamp(heroC.y, 140, F.WH - 140), 'beacon').setDepth(5);
      const glow = sc.add.image(spr.x, spr.y, 'spark').setScale(7).setTint(0xff3ea5).setBlendMode('ADD').setAlpha(0.6).setDepth(4);
      F.beacon = add('beacon', spr, { vx: -260, r: 66, glow });
      S.say('rolf', 'Glitch Beacon! Fly into it, Captain!', 2600);
      F.cb.onBeacon && F.cb.onBeacon();
    }
    if (F.boss && F.prog >= 1 && !F.doneFired) { F.doneFired = true; F.cb.onDone && F.cb.onDone(); return; }
    // --- move + collide ---
    const hb = heroBox();
    for (const o of F.objs) {
      if (o.dead) continue;
      const sp = o.spr;
      if (decoyOn && F.decoy && ['rock', 'grump', 'glitch', 'ebolt'].includes(o.type)) { // chase the glowing decoy, ignore Parker
        if (o.type === 'glitch') o.baseY += (F.decoy[0].y - o.baseY) * Math.min(1, s * 2);
        else sp.y += (F.decoy[0].y - sp.y) * Math.min(1, s * 2);
        if (!o.q) o.q = sc.add.text(0, 0, '?', { fontSize: '28px', fontStyle: 'bold', color: '#ffe066', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setDepth(8);
        o.q.setPosition(sp.x, sp.y - 34);
      }
      if (o.type === 'glitch') {
        sp.x += o.vx * s; o.ph += s * (o.shout ? 5 : 2.5);
        sp.y = clamp(o.baseY + Math.sin(o.ph) * (o.shout ? 90 : 40), top, bot);
        if (sp.x < W * 0.72) o.vx = -60;
        sp.rotation = Math.sin(o.ph * 2) * 0.12;
        if (!decoyOn && F.t > o.nShot && sp.x < W - 40) {
          o.nShot = F.t + rnd(1.6, 2.4);
          const ang = Math.atan2(heroC.y - sp.y, heroC.x - sp.x);
          const b = sc.add.image(sp.x - 20, sp.y, 'spark').setTint(0xff3ea5).setScale(0.9).setBlendMode('ADD').setDepth(6);
          add('ebolt', b, { vx: Math.cos(ang) * 260, vy: Math.sin(ang) * 260, r: 10 });
        }
      } else if (o.type === 'beacon') {
        sp.x = Math.max(W * 0.7, sp.x + o.vx * s); sp.rotation += s * 3; o.glow.setPosition(sp.x, sp.y); o.glow.rotation -= s;
        sp.y += (clamp(heroC.y, 140, F.WH - 140) - sp.y) * 0.01;
        o.glow.setY(sp.y);
      } else {
        sp.x += o.vx * s; sp.y += o.vy * s;
        if (o.spin) sp.rotation += o.spin * s;
        if (o.type === 'worm') sp.rotation -= s * 2;
        if (o.label) o.label.setPosition(sp.x - 46, sp.y);
      }
      if (o.type === 'shot') {
        for (const e of F.objs) {
          if (e.dead || !['glitch', 'rock', 'grump'].includes(e.type)) continue;
          if (Math.hypot(e.spr.x - sp.x, e.spr.y - sp.y) < e.r + 14) {
            kill(o);
            if (e.type === 'glitch') {
              e.type = 'frozen'; e.spr.setTint(0x9be7ff); e.vx = 260; e.vy = -140;
              sc.tweens.add({ targets: e.spr, angle: 360, scale: 0.4, alpha: 0, duration: 900, onComplete: () => kill(e) });
              S.floatW(e.spr.x, e.spr.y, 'SENT HOME! +50'); F.cb.onPickup && F.cb.onPickup('zap');
              if (window.Sound) Sound.play('correct', 1);
            } else { wburst(e.spr.x, e.spr.y, 0xb18cff, 16); kill(e); F.cb.onPickup && F.cb.onPickup('rock'); if (window.Sound) Sound.play('boom'); }
            wburst(sp.x, sp.y, 0x38f2ff, 10);
            break;
          }
        }
        if (o.dead) continue;
      }
      if (sp.x < -140 || sp.x > W + 200 || sp.y < -100 || sp.y > F.WH + 100) {
        if (o.type === 'gate' && F.gate && !F.paused) { // missed both rings: loop the gate back
          const gd = F.gate.gd; F.gate.parts.forEach(kill); F.gate = null; F.cb.onGateHide && F.cb.onGateHide();
          S.say('rolf', 'Missed the gate! It is looping back around.', 2200); gd.spawned = false; gd.at = F.prog;
        } else if (o.type === 'worm') F.wormSpawned = false; // it comes back around later
        kill(o); continue;
      }
      const dx = sp.x - hb.x, dy = sp.y - hb.y;
      if (o.type === 'gate') { if (Math.abs(dx) < 34 && Math.abs(dy) < 60) { takeGate(o); break; } continue; }
      const d = Math.hypot(dx, dy);
      if (['rock', 'grump', 'glitch', 'ebolt'].includes(o.type) && d < o.r + 24) { if (o.type === 'ebolt') kill(o); hurt(); continue; }
      if ((o.type === 'gem' || o.type === 'cell') && d < o.r + 30) {
        wburst(sp.x, sp.y, o.type === 'gem' ? 0x38f2ff : 0x7dff8a, 24); S.floatW(sp.x, sp.y, o.type === 'gem' ? '+5 💎' : '+1 🛡️');
        kill(o); F.cb.onPickup && F.cb.onPickup(o.type); if (window.Sound) Sound.play('lock'); continue;
      }
      if (o.type === 'worm' && d < o.r + 30) {
        kill(o); F.worm = false; F.paused = true; keys.clear(); F.vx = F.vy = 0;
        const cur = F;
        Promise.resolve(F.cb.onWormhole && F.cb.onWormhole()).catch(() => {}).finally(() => { if (F === cur) F.paused = false; });
        break;
      }
      if (o.type === 'beacon' && d < o.r + 20 && !F.doneFired) {
        F.doneFired = true; F.paused = true; keys.clear();
        wburst(sp.x, sp.y, 0xff3ea5, 80); S.flash(255, 62, 165); if (window.Sound) Sound.play('warp');
        F.cb.onDone && F.cb.onDone();
        return;
      }
    }
    if (F.objs.length > 60 || (F.t | 0) !== F.lastClean) { F.lastClean = F.t | 0; F.objs = F.objs.filter(o => !o.dead); }
    drawHud();
  }

  S.flight = function (opts) {
    if (!sc) return;
    if (F) S.endFlight(true);
    const W = sc.scale.width, H = sc.scale.height, cam = sc.cameras.main;
    if (parkTween) { parkTween.stop(); parkTween = null; }
    F = { t: 0, prog: 0, dur: opts.dur || 20, WH: Math.round(H * 1.5), objs: [], vx: 0, vy: 0, hull: 3, inv: 0, checkpoint: 0, lastShot: -1, rollReady: 0,
      nRock: 0.8, nGlitch: 2.5, nPow: 1.2, nBarrage: 1, speed: opts.speed || 1, gate: null, boss: !!opts.boss, tut: !!opts.tutorial, worm: !!opts.wormhole, moved: false, lastClean: 0,
      gateQ: (opts.gates || []).map((g, i, a) => Object.assign({}, g, { at: (i + 1) / (a.length + 1) * 0.9, spawned: false })), cb: opts };
    keys.clear();
    cam.setBounds(0, 0, W, F.WH); cam.startFollow(heroC, false, 0, 0.1); cam.setDeadzone(W, H * 0.55);
    heroC.setAlpha(1).setScale(1);
    fhud.className = 'show' + (F.boss ? ' boss' : ''); drawHud();
    if (F.tut) {
      ftip.innerHTML = '<div class="kk"><kbd>W</kbd><div><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div></div><div class="kk"><kbd>↑</kbd><div><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></div></div><div class="tt"><b>Fly!</b> Dodge rocks and pink zaps. Grab 💎. <kbd class="wide">Space</kbd> zaps Glitchlings home. <kbd class="wide">Shift</kbd> = barrel roll.</div>';
      ftip.className = 'show';
    }
    document.body.classList.add('flying');
  };
  S.decoy = function (ms) {
    if (!sc || !F) return false;
    F.decoyT = F.t + ms / 1000;
    if (F.decoy) F.decoy.forEach(d => d.destroy());
    const W = sc.scale.width, y = clamp(heroC.y + (heroC.y < F.WH / 2 ? 120 : -120), 70, F.WH - 60);
    const glow = sc.add.image(W * 0.6, y, 'spark').setScale(6).setTint(0xffe066).setBlendMode('ADD').setAlpha(0.7).setDepth(4);
    const core = sc.add.text(W * 0.6, y, '🛸', { fontSize: '46px' }).setOrigin(0.5).setDepth(5);
    sc.tweens.add({ targets: [glow, core], scale: '*=1.25', duration: 350, yoyo: true, repeat: -1 });
    F.decoy = [glow, core]; F.decoy.forEach(d => { d.y = y; });
    F.objs.forEach(o => { if (['rock', 'grump'].includes(o.type) && o.spr) o.spr.setTint(0xffe066); });
    S.floatW(W * 0.6, y - 50, 'DECOY!'); if (window.Sound) Sound.play('lock');
    return true;
  };
  S.flightPause = on => { if (F) { F.paused = !!on; keys.clear(); } };
  S.endFlight = function (quick) {
    if (!sc || !F) return;
    F.objs.forEach(o => { if (!o.dead) { kill(o); if (o.glow) o.glow.destroy(); } });
    if (F.decoy) F.decoy.forEach(d => d.destroy());
    F = null; keys.clear();
    const cam = sc.cameras.main; cam.stopFollow(); cam.setDeadzone();
    fhud.className = ''; ftip.className = ''; document.body.classList.remove('flying');
    heroC.setAlpha(1).setScale(1); heroC.rotation = 0; shipImg.scaleX = 1;
    if (quick) { cam.setScroll(0, 0); cam.removeBounds(); return; }
    const y0 = cam.scrollY; heroC.y -= 0; // keep world pos; camera pans back
    sc.tweens.addCounter({ from: y0, to: 0, duration: 450, ease: 'Sine.inOut', onUpdate: tw => cam.setScroll(0, tw.getValue()), onComplete: () => cam.removeBounds() });
  };
  S.flying = () => !!F;
  S._F = () => F; // QA hooks: current flight state, camera scroll
  S._cam = () => scrY();
  S.floatW = function (x, y, text) {
    const f = document.createElement('div'); f.className = 'floater small'; f.textContent = text;
    f.style.left = x + 'px'; f.style.top = (y - scrY() - 30) + 'px'; document.body.appendChild(f); setTimeout(() => f.remove(), 1200);
  };

  // ---------------- encounter API (screen coordinates) ----------------
  S.start = function (parent) {
    return new Phaser.Game({ type: Phaser.AUTO, parent, transparent: false, backgroundColor: '#060a24', scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
      scene: [Space], banner: false, audio: { noAudio: true }, fps: { target: 60 }, input: { keyboard: false } });
  };
  S.shipTo = y => { shipTargetY = y; };
  S.shipPos = () => heroC ? { x: heroC.x, y: heroC.y - scrY() } : { x: 100, y: 300 };
  S.laser = function (x, y, color, fromX, fromY) {
    if (!sc) return; const g = laserG; const hp = S.shipPos();
    const sx = fromX != null ? fromX : hp.x + 70, sy = fromY != null ? fromY : hp.y;
    let a = 1; const col = color || 0x38f2ff;
    const draw = () => { g.clear(); g.lineStyle(16, col, 0.25 * a); g.lineBetween(sx, sy, x, y); g.lineStyle(6, col, 0.8 * a); g.lineBetween(sx, sy, x, y); g.lineStyle(2, 0xffffff, a); g.lineBetween(sx, sy, x, y); };
    draw(); sc.tweens.addCounter({ from: 1, to: 0, duration: 260, onUpdate: tw => { a = tw.getValue(); draw(); }, onComplete: () => g.clear() });
    emitter(col).explode(10, x, y);
    if (fromX == null) sc.tweens.add({ targets: shipImg, scaleX: 0.85, scaleY: 1.15, duration: 60, yoyo: true });
  };
  S.burst = (x, y, color, n) => { if (sc) emitter(color || 0xffd23f).explode(n || 40, x, y); };
  S.shake = (ms, k) => { if (sc) sc.cameras.main.shake(ms || 200, k || 0.008); };
  S.flash = (r, g, b) => {
    if (!sc) return; const W = sc.scale.width, H = sc.scale.height;
    const rect = sc.add.rectangle(W / 2, H / 2, W, H, (r << 16) | (g << 8) | b, 0.18).setBlendMode('ADD').setScrollFactor(0).setDepth(20);
    sc.tweens.add({ targets: rect, alpha: 0, duration: 380, onComplete: () => rect.destroy() });
  };
  S.warp = on => { warpTarget = on === true ? 6 : on === false ? 1 : on; };
  S.setAura = color => { if (!sc) return; if (color == null) { aura.setAlpha(0); return; } aura.setTint(color).setAlpha(0.75); sc.tweens.add({ targets: aura, scale: { from: 4, to: 5.5 }, duration: 900, yoyo: true, repeat: -1 }); };
  S.showRival = on => { if (!sc) return; sc.tweens.add({ targets: rivalC, alpha: on ? 1 : 0, duration: 500 }); on ? sc.rivalFlame.start() : sc.rivalFlame.stop(); };
  S.rivalPos = () => rivalC ? { x: rivalC.x, y: rivalC.y } : { x: 0, y: 0 };
  S.mothership = on => {
    if (!sc) return; layout(); mother.setVisible(true);
    if (on) { mother.setAlpha(0).setScale(0.2); sc.tweens.add({ targets: mother, alpha: 1, scale: 1, duration: 1200, ease: 'Back.out' }); sc.tweens.add({ targets: motherHalo, alpha: 0.35, duration: 1200 }); }
    else { sc.tweens.add({ targets: [mother, motherHalo], alpha: 0, duration: 400 }); }
  };
  S.motherPos = () => mother ? { x: mother.x, y: mother.y } : { x: 0, y: 0 };
  S.motherHit = () => { if (!sc) return; mother.setTintFill(0xffffff); sc.time.delayedCall(90, () => mother.clearTint()); sc.tweens.add({ targets: mother, x: mother.x + 14, duration: 50, yoyo: true, repeat: 2 }); S.burst(mother.x + (Math.random() - 0.5) * 200, mother.y + 20, 0xff3ea5, 50); };
  S.motherFire = (x, y) => { if (!sc) return; S.laser(x, y, 0xff3ea5, mother.x - 40, mother.y + 60); };
  S.motherLeave = () => {
    if (!sc) return; S.warp(true);
    for (let i = 0; i < 8; i++) sc.time.delayedCall(i * 140, () => S.burst(mother.x + (Math.random() - 0.5) * 300, mother.y + (Math.random() - 0.5) * 80, [0xff3ea5, 0x38f2ff, 0xffd23f][i % 3], 50));
    sc.tweens.add({ targets: mother, x: sc.scale.width + 500, scaleX: 0.3, scaleY: 1.4, alpha: 0, duration: 1400, delay: 900, ease: 'Back.in' });
    sc.tweens.add({ targets: motherHalo, alpha: 0, duration: 1600, delay: 900 });
    sc.time.delayedCall(2600, () => S.warp(false));
  };
  window.Space = S;
})();
