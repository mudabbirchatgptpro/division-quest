/* Robot Commander: Phaser factory floor (robots, gears, conveyor, Mega-Bot, secret crate, all FX).
   The quiz UI is DOM on top; this scene exposes window.FX for juice. */
(function () {
  const C = {
    mint: 0x3df5c4, orange: 0xff8a1f, pink: 0xff5fa2, sky: 0x4cc3ff, purple: 0x9b5cff,
    yellow: 0xffd23f, red: 0xff4d6d, navy: 0x0a1428, steel: 0x2a3d5c, dark: 0x0b1a2e, white: 0xffffff,
  };
  const FX = (window.FX = { ready: false });

  class Factory extends Phaser.Scene {
    constructor() { super('factory'); }

    makeTextures() {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xffffff, 1); g.fillCircle(8, 8, 8); g.generateTexture('spark', 16, 16); g.clear();
      g.fillStyle(0xffffff, 1); g.fillRect(0, 0, 10, 6); g.generateTexture('chip', 10, 6); g.clear();
      // star
      const star = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 14, a = -Math.PI / 2 + i * Math.PI / 5; star.push(new Phaser.Geom.Point(16 + Math.cos(a) * r, 16 + Math.sin(a) * r)); }
      g.fillStyle(0xffffff, 1); g.fillPoints(star, true); g.generateTexture('star', 32, 32); g.clear();
      // gear
      const gear = (key, R, teeth, col) => {
        const pts = []; const n = teeth * 4;
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const r = (i % 4 < 2) ? R : R * 0.82; pts.push(new Phaser.Geom.Point(R + Math.cos(a) * r, R + Math.sin(a) * r)); }
        g.fillStyle(col, 1); g.fillPoints(pts, true);
        g.fillStyle(0x0a1428, 1); g.fillCircle(R, R, R * 0.28);
        g.lineStyle(R * 0.08, 0x000000, 0.18); g.strokeCircle(R, R, R * 0.6);
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.fillStyle(0x000000, 0.2); g.fillCircle(R + Math.cos(a) * R * 0.5, R + Math.sin(a) * R * 0.5, R * 0.09); }
        g.generateTexture(key, R * 2, R * 2); g.clear();
      };
      gear('gearBig', 110, 12, 0x1d3354); gear('gearMid', 64, 9, 0x24406a); gear('gearOrange', 34, 8, 0xc8641a);
      // conveyor stripe
      g.fillStyle(0x1a2a44, 1); g.fillRect(0, 0, 48, 34);
      g.fillStyle(0xffc23d, 1); g.fillTriangle(0, 4, 18, 4, 0, 22); g.fillStyle(0x111c30, 1); g.fillTriangle(18, 4, 36, 4, 0, 30);
      g.fillStyle(0xffc23d, 1); g.fillTriangle(24, 4, 42, 4, 24, 22);
      g.fillStyle(0x0d1626, 1); g.fillRect(0, 26, 48, 8); g.generateTexture('belt', 48, 34); g.clear();
      // crate
      g.fillStyle(0x9a5b2a, 1); g.fillRoundedRect(0, 0, 70, 62, 6);
      g.fillStyle(0xb8723a, 1); g.fillRect(6, 6, 58, 50);
      g.lineStyle(6, 0x7a4320, 1); g.lineBetween(8, 8, 62, 54); g.strokeRect(6, 6, 58, 50);
      g.fillStyle(0x4a2a12, 1); [[4, 4], [66, 4], [4, 58], [66, 58]].forEach(([x, y]) => g.fillCircle(x, y, 3));
      g.generateTexture('crate', 70, 62); g.clear();
      // box on belt
      g.fillStyle(0x3d6ea8, 1); g.fillRoundedRect(0, 0, 34, 26, 4); g.fillStyle(0x6fa3e0, 1); g.fillRect(0, 9, 34, 6);
      g.generateTexture('box', 34, 26); g.clear();
      g.destroy();
    }

    robot(color, opts = {}) {
      const r = this.add.container(0, 0);
      const g = this.add.graphics();
      // treads
      g.fillStyle(0x0d1626, 1); g.fillRoundedRect(-30, -16, 60, 16, 8);
      g.fillStyle(0x334a6e, 1); for (let i = -22; i <= 22; i += 11) g.fillCircle(i, -8, 4);
      // body
      g.fillStyle(color, 1); g.fillRoundedRect(-26, -64, 52, 50, 12);
      g.fillStyle(0xffffff, 0.22); g.fillRoundedRect(-22, -60, 20, 42, 8);
      g.fillStyle(0x0b1a2e, 0.9); g.fillRoundedRect(-12, -46, 24, 16, 4);
      // arms
      g.fillStyle(Phaser.Display.Color.ValueToColor(color).darken(25).color, 1);
      g.fillRoundedRect(-36, -56, 12, 28, 6); g.fillRoundedRect(24, -56, 12, 28, 6);
      // neck + head
      g.fillStyle(0x334a6e, 1); g.fillRect(-6, -70, 12, 8);
      g.fillStyle(color, 1); g.fillRoundedRect(-28, -106, 56, 40, 12);
      g.fillStyle(0x0b1a2e, 1); g.fillRoundedRect(-22, -100, 44, 28, 8);
      g.lineStyle(3, 0x334a6e, 1); g.lineBetween(0, -106, 0, -120);
      if (opts.cat) { g.fillStyle(color, 1); g.fillTriangle(-26, -100, -16, -118, -8, -104); g.fillTriangle(26, -100, 16, -118, 8, -104); }
      const chest = this.add.graphics(); chest.fillStyle(C.mint, 1); chest.fillCircle(0, -38, 4);
      const eyes = this.add.graphics();
      const tip = this.add.circle(0, -122, 5, C.yellow);
      const qmark = this.add.text(0, -150, '?', { fontFamily: 'Menlo, monospace', fontSize: '30px', fontStyle: 'bold', color: '#ff4d6d', stroke: '#0a1428', strokeThickness: 5 }).setOrigin(0.5).setVisible(false);
      r.add([g, chest, eyes, tip, qmark]);
      r.eyes = eyes; r.tip = tip; r.qmark = qmark; r.chest = chest; r.baseColor = color;
      r.setEyes = (mode) => {
        eyes.clear();
        if (mode === 'glitch') { eyes.fillStyle(C.red, 1); eyes.fillRect(-15, -90, 10, 4); eyes.fillRect(5, -90, 10, 4); }
        else if (mode === 'happy') { eyes.lineStyle(4, C.mint, 1); eyes.beginPath(); eyes.arc(-9, -84, 6, Math.PI * 1.1, Math.PI * 1.9); eyes.strokePath(); eyes.beginPath(); eyes.arc(9, -84, 6, Math.PI * 1.1, Math.PI * 1.9); eyes.strokePath(); }
        else { eyes.fillStyle(C.mint, 1); eyes.fillCircle(-9, -86, 6); eyes.fillCircle(9, -86, 6); eyes.fillStyle(0xffffff, 1); eyes.fillCircle(-7, -88, 2); eyes.fillCircle(11, -88, 2); }
        r.eyeMode = mode;
      };
      r.setEyes('normal');
      this.tweens.add({ targets: tip, alpha: 0.35, duration: 500 + Math.random() * 400, yoyo: true, repeat: -1 });
      return r;
    }

    megaBot() {
      const m = this.add.container(0, 0);
      const g = this.add.graphics();
      g.fillStyle(0x0d1626, 1); g.fillRoundedRect(-90, -30, 180, 30, 14);
      g.fillStyle(0x5a1a2e, 1); g.fillRoundedRect(-80, -190, 160, 165, 24);
      g.fillStyle(0x8a2440, 1); g.fillRoundedRect(-72, -182, 70, 150, 18);
      g.fillStyle(0x2a0d18, 1); g.fillRoundedRect(-40, -120, 80, 60, 10);
      for (let i = 0; i < 4; i++) { g.fillStyle(C.orange, 0.85); g.fillRect(-32, -112 + i * 14, 64, 6); }
      g.fillStyle(0x6a1f36, 1); g.fillRoundedRect(-118, -180, 40, 110, 16); g.fillRoundedRect(78, -180, 40, 110, 16);
      g.fillStyle(0xffc23d, 1); g.fillCircle(-98, -66, 16); g.fillCircle(98, -66, 16);
      // head
      g.fillStyle(0x7a2038, 1); g.fillRoundedRect(-70, -280, 140, 96, 20);
      g.fillStyle(0x5a1a2e, 1); g.fillTriangle(-70, -262, -96, -320, -40, -280); g.fillTriangle(70, -262, 96, -320, 40, -280);
      g.fillStyle(0x12060c, 1); g.fillRoundedRect(-58, -264, 116, 52, 12);
      g.fillStyle(0x2a0d18, 1); g.fillRoundedRect(-36, -206, 72, 14, 4);
      for (let i = -30; i <= 26; i += 10) { g.fillStyle(0x8a8a9a, 1); g.fillRect(i, -204, 6, 10); }
      const eyes = this.add.graphics();
      m.add([g, eyes]);
      m.setEyes = (mode) => {
        eyes.clear();
        if (mode === 'friendly') { eyes.fillStyle(C.mint, 1); eyes.fillCircle(-26, -238, 12); eyes.fillCircle(26, -238, 12); }
        else { eyes.fillStyle(C.red, 1); eyes.fillTriangle(-46, -252, -8, -240, -46, -226); eyes.fillTriangle(46, -252, 8, -240, 46, -226); }
      };
      m.setEyes('angry');
      return m;
    }

    makeArm(dir) {
      const base = this.add.container(0, 0);
      const g0 = this.add.graphics(); g0.fillStyle(0x24406a, 1); g0.fillRoundedRect(-34, -22, 68, 22, 8); g0.fillStyle(0xffc23d, 1); g0.fillRect(-34, -8, 68, 4);
      const up = this.add.container(0, -22);
      const g1 = this.add.graphics(); g1.fillStyle(0x3a5a8a, 1); g1.fillRoundedRect(-9, -110, 18, 110, 8); g1.fillStyle(0x1a2a44, 1); g1.fillCircle(0, 0, 13); g1.fillStyle(0xff8a1f, 1); g1.fillCircle(0, 0, 6);
      const fore = this.add.container(0, -110);
      const g2 = this.add.graphics(); g2.fillStyle(0x4a6fa5, 1); g2.fillRoundedRect(-7, -90, 14, 90, 7); g2.fillStyle(0x1a2a44, 1); g2.fillCircle(0, 0, 11); g2.fillStyle(0x3df5c4, 1); g2.fillCircle(0, 0, 5);
      g2.lineStyle(6, 0x8a96a8, 1); g2.lineBetween(0, -90, -14, -108); g2.lineBetween(0, -90, 14, -108);
      fore.add(g2); up.add([g1, fore]); base.add([g0, up]);
      base.up = up; base.fore = fore; base.dir = dir;
      up.rotation = 0.35 * dir; fore.rotation = -0.9 * dir;
      this.tweens.add({ targets: up, rotation: -0.25 * dir, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: dir > 0 ? 0 : 800 });
      this.tweens.add({ targets: fore, rotation: -0.3 * dir, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: dir > 0 ? 200 : 1000 });
      return base;
    }

    create() {
      this.makeTextures();
      const W = this.scale.width, H = this.scale.height;
      this.gears = [
        this.add.image(0, 0, 'gearBig').setAlpha(0.55),
        this.add.image(0, 0, 'gearMid').setAlpha(0.6),
        this.add.image(0, 0, 'gearBig').setAlpha(0.45).setScale(0.8),
        this.add.image(0, 0, 'gearOrange').setAlpha(0.85),
        this.add.image(0, 0, 'gearMid').setAlpha(0.5).setScale(0.7),
      ];
      this.lamps = [0, 1, 2, 3].map(() => this.add.circle(0, 0, 7, C.orange).setAlpha(0.8));
      this.lamps.forEach((l, i) => this.tweens.add({ targets: l, alpha: 0.15, duration: 600, delay: i * 300, yoyo: true, repeat: -1 }));
      this.pipes = this.add.graphics();
      this.arms = [this.makeArm(1), this.makeArm(-1)];
      this.steam = this.add.particles(0, 0, 'spark', { speedY: { min: -90, max: -40 }, speedX: { min: -15, max: 15 }, lifespan: 1400, scale: { start: 0.6, end: 2.2 }, alpha: { start: 0.25, end: 0 }, tint: 0xcfe8ff, frequency: 140, emitting: true });
      this.time.addEvent({ delay: 5000, loop: true, callback: () => { this.steam.frequency = 30; this.time.delayedCall(700, () => { this.steam.frequency = 140; }); } });
      this.belt = this.add.tileSprite(0, 0, W, 34, 'belt').setOrigin(0, 1);
      this.boxes = [0, 1, 2, 3].map(() => this.add.image(0, 0, 'box').setOrigin(0.5, 1));
      // crates + secret disco robot behind one
      this.disco = this.robot(0xff5fa2).setScale(0.75).setDepth(4).setVisible(false);
      this.discoBall = this.add.circle(0, 0, 12, 0xdde6ff).setVisible(false).setDepth(6);
      this.crates = [this.add.image(0, 0, 'crate').setOrigin(0.5, 1), this.add.image(0, 0, 'crate').setOrigin(0.5, 1), this.add.image(0, 0, 'crate').setOrigin(0.5, 1)];
      this.crates.forEach((c) => c.setDepth(5));
      this.secret = this.crates[1];
      this.secretHits = 0; this.secretFound = false;
      this.secret.setInteractive({ hitArea: new Phaser.Geom.Rectangle(-30, -40, 130, 110), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
      [this.crates[0], this.crates[2]].forEach((c) => { c.setInteractive({ useHandCursor: true }); c.on('pointerdown', () => this.wrongCrate(c)); });
      this.secret.on('pointerover', () => { if (!this.secretFound) this.tweens.add({ targets: this.secret, angle: { from: -4, to: 4 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => this.secret.setAngle(0) }); });
      this.secret.on('pointerdown', () => this.pokeCrate());
      this.time.addEvent({ delay: 11000, loop: true, callback: () => this.crateHint() });
      this.time.delayedCall(4000, () => this.crateHint());

      // squad
      this.squad = [this.robot(C.mint), this.robot(C.orange), this.robot(C.sky)];
      this.squad.forEach((r, i) => { r.setDepth(10); r.jump = 0; r.phase = i * 1.7; });
      this.blinkTimer = this.time.addEvent({ delay: 2600, loop: true, callback: () => { const r = Phaser.Utils.Array.GetRandom(this.squad); if (r.eyeMode === 'normal') { r.eyes.setVisible(false); this.time.delayedCall(110, () => r.eyes.setVisible(true)); } } });
      this.mega = this.megaBot().setVisible(false).setDepth(8);
      this.auraOn = false; this.bootsOn = false;
      this.zapG = this.add.graphics().setDepth(30);
      this.laserG = this.add.graphics().setDepth(40);
      this.layout(W, H);
      this.scale.on('resize', (s) => this.layout(s.width, s.height));
      FX.ready = true;
      if (FX.onReady) FX.onReady();
    }

    layout(W, H) {
      this.W = W; this.H = H;
      const panelW = Math.min(860, W * 0.86);
      const gut = Math.max(120, (W - panelW) / 2);
      this.gut = gut;
      const floor = H - 30;
      this.floor = floor;
      this.gears[0].setPosition(40, 150); this.gears[1].setPosition(170, 250);
      this.gears[2].setPosition(W - 50, 120); this.gears[3].setPosition(W - 150, 220); this.gears[4].setPosition(W * 0.5, H + 20);
      this.lamps.forEach((l, i) => l.setPosition(i < 2 ? 22 + i * 26 : W - 22 - (i - 2) * 26, 70));
      this.belt.setPosition(0, H).setSize(W, 34);
      const as = Phaser.Math.Clamp(H / 900, 0.7, 1.1);
      this.arms[0].setPosition(W * 0.36, floor).setScale(as); this.arms[1].setPosition(W * 0.64, floor).setScale(as);
      const pg = this.pipes; pg.clear();
      const pipe = (x1, y1, x2, y2) => { pg.lineStyle(18, 0x1d3354, 1); pg.lineBetween(x1, y1, x2, y2); pg.lineStyle(6, 0x3df5c4, 0.18); pg.lineBetween(x1, y1, x2, y2); };
      pipe(0, H * 0.42, gut - 30, H * 0.42); pipe(gut - 30, H * 0.42, gut - 30, 90);
      pipe(W, H * 0.36, W - gut + 30, H * 0.36); pipe(W - gut + 30, H * 0.36, W - gut + 30, floor - 10);
      pg.fillStyle(0x2a4a7a, 1); [[gut - 30, H * 0.42], [W - gut + 30, H * 0.36]].forEach(([x, y]) => pg.fillCircle(x, y, 14));
      pg.fillStyle(0xff8a1f, 1); pg.fillRect(W - gut + 18, floor - 40, 24, 10);
      this.steam.setPosition(W - gut + 30, H * 0.36 - 12);
      this.boxes.forEach((b, i) => { b.y = H - 30; if (!b.x) b.x = (W / 4) * i + 60; });
      const s = Phaser.Math.Clamp(gut / 240, 0.7, 1.15);
      this.squadScale = s;
      const pos = [[gut * 0.3, floor], [gut * 0.72, floor], [gut * 0.5, floor - 150 * s]];
      this.squad.forEach((r, i) => { const p = pos[i] || [gut * 0.5, floor - 260 * s]; r.homeX = p[0]; r.homeY = p[1]; r.setPosition(p[0], p[1]).setScale(s); });
      if (this.rolf) { this.rolf.homeX = gut * 0.5; this.rolf.homeY = floor; this.rolf.setPosition(gut * 0.5, floor).setScale(s * 0.6); }
      if (!this.platform) { this.platform = this.add.graphics().setDepth(9); }
      this.platform.clear(); this.platform.fillStyle(0x24406a, 1); this.platform.fillRoundedRect(gut * 0.5 - 50 * s, floor - 150 * s, 100 * s, 14, 5);
      this.platform.fillStyle(0x1a2a44, 1); this.platform.fillRect(gut * 0.5 - 6, floor - 150 * s + 14, 12, 150 * s - 14);
      const cx = W - gut / 2, cs = Phaser.Math.Clamp(gut / 240, 0.7, 1.2);
      this.crates[0].setPosition(cx - 40 * cs, floor).setScale(cs); this.crates[1].setPosition(cx + 34 * cs, floor).setScale(cs);
      this.crates[2].setPosition(cx - 4 * cs, floor - 62 * cs).setScale(cs);
      if (!this.secretFound) this.disco.setPosition(cx + 34 * cs, floor);
      else this.disco.setPosition(cx + 34 * cs, floor);
      this.discoBall.setPosition(cx + 34 * cs, floor - 150 * cs);
      const ms = Phaser.Math.Clamp(gut / 300, 0.55, 1.0);
      this.mega.setScale(ms); this.mega.homeX = W - gut / 2; this.mega.homeY = H * 0.62;
      if (this.mega.visible && !this.mega.leaving) this.mega.setPosition(this.mega.homeX, this.mega.homeY);
    }

    update(t, dt) {
      const k = dt / 16.67;
      this.gears[0].rotation += 0.004 * k; this.gears[1].rotation -= 0.0069 * k; this.gears[2].rotation -= 0.003 * k; this.gears[3].rotation += 0.012 * k; this.gears[4].rotation += 0.005 * k;
      this.belt.tilePositionX -= 1.2 * k;
      this.boxes.forEach((b) => { b.x += 1.2 * k; if (b.x > this.W + 40) b.x = -40 - Math.random() * 200; });
      this.squad.concat(this.rolf ? [this.rolf] : []).forEach((r) => { r.y = r.homeY + Math.sin(t / 380 + (r.phase || 0)) * 4 - (r.jump || 0) * this.squadScale; if (r.eyeMode === 'glitch') { r.x = r.homeX + (Math.random() - 0.5) * 5; } });
      if (this.secretFound) this.disco.x = this.disco.homeX + Math.sin(t / 180) * 10;
      if (this.auraEm) this.auraEm.setPosition(this.gut * 0.5, this.floor - 70);
    }

    // ---------- secret ----------
    crateHint() {
      if (this.secretFound) return;
      this.tweens.add({ targets: this.secret, angle: { from: -3, to: 3 }, duration: 90, yoyo: true, repeat: 3, onComplete: () => this.secret.setAngle(0) });
      ['♪', '♫'].forEach((ch, i) => {
        const n = this.add.text(this.secret.x + 10 + i * 18, this.secret.y - 60, ch, { fontSize: '38px', color: i ? '#ffd23f' : '#ff5fa2', fontFamily: 'Arial', stroke: '#0a1428', strokeThickness: 4 }).setDepth(7);
        this.tweens.add({ targets: n, y: n.y - 90, x: n.x + 24, alpha: 0, duration: 1800, delay: i * 250, onComplete: () => n.destroy() });
      });
    }
    wrongCrate(c) {
      if (window.RC_AUDIO) RC_AUDIO.sfx('click');
      this.tweens.add({ targets: c, y: c.y - 6, duration: 70, yoyo: true });
      const t = this.add.text(c.x, c.y - 80 * c.scaleY, 'clunk... the humming is next door ♪', { fontSize: '20px', color: '#ffd23f', fontFamily: 'Arial', stroke: '#0a1428', strokeThickness: 4 }).setOrigin(0.5).setDepth(70);
      this.tweens.add({ targets: t, y: t.y - 40, alpha: 0, duration: 1800, onComplete: () => t.destroy() });
    }
    pokeCrate() {
      if (this.secretFound) return;
      this.secretHits++;
      if (window.RC_AUDIO) RC_AUDIO.sfx('stomp');
      this.cameras.main.shake(80, 0.003);
      this.tweens.add({ targets: this.secret, x: this.secret.x + 8, duration: 60, yoyo: true });
      this.burst(this.secret.x, this.secret.y - 30, [0xb8723a, 0xffd23f], 8);
      if (this.secretHits < 3) {
        const t = this.add.text(this.secret.x, this.secret.y - 90, ['?!', 'something is in there...'][this.secretHits - 1], { fontSize: '24px', color: '#ff5fa2', fontFamily: 'Arial', fontStyle: 'bold', stroke: '#0a1428', strokeThickness: 5 }).setOrigin(0.5).setDepth(70);
        this.tweens.add({ targets: t, y: t.y - 40, alpha: 0, duration: 1400, onComplete: () => t.destroy() });
      }
      if (this.secretHits >= 3) {
        this.secretFound = true;
        this.secret.disableInteractive();
        this.tweens.add({ targets: this.secret, x: this.secret.x + 70, angle: 20, alpha: 0.35, duration: 500, ease: 'Back.out' });
        this.disco.homeX = this.disco.x; this.disco.setDepth(12).setVisible(true); this.disco.setScale(0.1); this.tweens.add({ targets: this.disco, scale: 0.75 * (this.secret.scaleX || 1), duration: 500, ease: 'Back.out' });
        this.tweens.add({ targets: this.disco, y: this.disco.y - 20, angle: { from: -12, to: 12 }, duration: 260, yoyo: true, repeat: -1 });
        this.disco.setEyes('happy');
        this.discoBall.setVisible(true);
        this.tweens.add({ targets: this.discoBall, scale: { from: 0.8, to: 1.2 }, duration: 260, yoyo: true, repeat: -1 });
        const cols = [C.pink, C.mint, C.yellow, C.sky, C.purple];
        this.time.addEvent({ delay: 260, loop: true, callback: () => { this.discoBall.setFillStyle(Phaser.Utils.Array.GetRandom(cols)); this.burst(this.discoBall.x, this.discoBall.y, [Phaser.Utils.Array.GetRandom(cols)], 3, 120); } });
        if (window.RC_AUDIO) RC_AUDIO.sfx('disco');
        this.confetti();
        if (FX.onSecret) FX.onSecret();
      }
    }

    // ---------- juice ----------
    burst(x, y, colors, n, speed) {
      const em = this.add.particles(x, y, 'spark', {
        speed: { min: (speed || 260) * 0.3, max: speed || 260 }, angle: { min: 0, max: 360 }, lifespan: { min: 400, max: 900 },
        scale: { start: 0.7, end: 0 }, tint: colors, gravityY: 300, emitting: false, blendMode: 'ADD',
      }).setDepth(50);
      em.explode(n || 20);
      this.time.delayedCall(1200, () => em.destroy());
    }
    confetti() {
      const em = this.add.particles(0, -10, 'chip', {
        x: { min: 0, max: this.W }, speedY: { min: 150, max: 380 }, speedX: { min: -80, max: 80 }, rotate: { min: 0, max: 360 },
        lifespan: 3200, tint: [C.mint, C.orange, C.pink, C.yellow, C.sky, C.purple], scale: { min: 0.8, max: 1.6 }, quantity: 6, frequency: 30, gravityY: 120,
      }).setDepth(60);
      this.time.delayedCall(900, () => em.stop());
      this.time.delayedCall(4500, () => em.destroy());
    }
    hitStop(ms) { this.tweens.timeScale = 0.08; setTimeout(() => { this.tweens.timeScale = 1; }, ms || 80); }
    squash(r, delay) {
      const sx = r.scaleX;
      this.tweens.add({ targets: r, scaleY: sx * 0.78, duration: 90, delay: delay || 0, yoyo: true, ease: 'Quad.out',
        onComplete: () => this.tweens.add({ targets: r, jump: 46, scaleY: sx * 1.12, duration: 200, yoyo: true, ease: 'Quad.out', onComplete: () => { r.jump = 0; r.setScale(sx); } }) });
    }
  }

  // ---------- public FX API ----------
  const sc = () => window.__rcGame && window.__rcGame.scene.getScene('factory');
  function safe(fn) { return function () { const s = sc(); if (!s || !s.squad) return; try { return fn.apply(null, [s, ...arguments]); } catch (e) { /* FX must never break the quiz */ } }; }

  FX.correct = safe((s, x, y) => {
    s.hitStop(70);
    s.squad.forEach((r, i) => { r.setEyes('happy'); r.qmark.setVisible(false); r.x = r.homeX; s.squash(r, i * 60); });
    if (s.rolf) s.squash(s.rolf, 200);
    s.burst(x || s.W / 2, y || s.H / 2, [0x3df5c4, 0xffd23f, 0xffffff], 26, 340);
    s.squad.forEach((r) => s.burst(r.x, r.y - 120 * s.squadScale, [0x3df5c4], 6, 160));
    s.time.delayedCall(900, () => s.squad.forEach((r) => r.eyeMode === 'happy' && r.setEyes('normal')));
  });
  FX.wrong = safe((s) => {
    s.cameras.main.shake(220, 0.008);
    s.squad.forEach((r) => { r.setEyes('glitch'); });
    s.time.delayedCall(700, () => s.squad.forEach((r) => { if (!r.glitchHold) { r.setEyes('normal'); r.x = r.homeX; } }));
  });
  FX.glitch = safe((s, on) => {
    s.squad.forEach((r, i) => {
      r.glitchHold = on; r.setEyes(on ? 'glitch' : 'normal'); r.qmark.setVisible(on); if (!on) r.x = r.homeX;
      s.tweens.killTweensOf(r.qmark); r.qmark.y = -150;
      if (on) s.tweens.add({ targets: r.qmark, y: -160, duration: 400, yoyo: true, repeat: -1, delay: i * 120 });
    });
  });
  FX.obey = safe((s) => {
    s.squad.forEach((r, i) => s.tweens.add({ targets: r, x: r.homeX + 26 * s.squadScale, duration: 160, delay: i * 70, yoyo: true, repeat: 1, ease: 'Quad.inOut', onComplete: () => { r.x = r.homeX; } }));
  });
  FX.laser = safe((s, x, yTop, yBot, rainbow) => {
    const g = s.laserG; g.clear();
    const col = rainbow ? 0xff5fa2 : 0xff4d6d;
    let p = { y: yTop };
    s.tweens.add({ targets: p, y: yBot, duration: 220, ease: 'Quad.in', onUpdate: () => {
      g.clear(); g.lineStyle(16, col, 0.25); g.lineBetween(x, yTop - 30, x, p.y); g.lineStyle(5, 0xffffff, 1); g.lineBetween(x, yTop - 30, x, p.y);
      if (rainbow) { g.lineStyle(3, 0x3df5c4, 0.9); g.lineBetween(x - 4, yTop - 30, x - 4, p.y); g.lineStyle(3, 0xffd23f, 0.9); g.lineBetween(x + 4, yTop - 30, x + 4, p.y); }
    }, onComplete: () => {
      s.burst(x, yBot, [col, 0xffd23f, 0xffffff], 30, 300); s.cameras.main.shake(120, 0.004);
      s.tweens.add({ targets: g, alpha: 0, duration: 300, onComplete: () => { g.clear(); g.alpha = 1; } });
    } });
  });
  FX.burst = safe((s, x, y, colors, n) => s.burst(x, y, colors || [0xffd23f], n || 20));
  FX.confetti = safe((s) => s.confetti());
  FX.shake = safe((s, d, i) => s.cameras.main.shake(d || 200, i || 0.006));
  FX.loot = safe((s, rarity, x, y) => {
    const col = { common: [0xb8c4d6], rare: [0x3da5ff, 0xffffff], epic: [0xb45cff, 0xff5fa2], legendary: [0xffc23d, 0xffffff, 0xff8a1f] }[rarity];
    s.burst(x, y, col, rarity === 'legendary' ? 60 : rarity === 'epic' ? 36 : 18, rarity === 'legendary' ? 480 : 300);
    if (rarity === 'legendary') { s.confetti(); s.cameras.main.flash(250, 255, 210, 80); }
  });
  FX.equip = safe((s, id) => {
    if (id === 'shield') FX.shield(true);
    if (id === 'magnet' && !s.magRing) {
      s.magRing = s.add.ellipse(s.gut * 0.5, s.floor - 6, s.gut * 0.9, 30, 0xff4d6d, 0).setStrokeStyle(4, 0xff4d6d, 0.8).setDepth(8);
      s.tweens.add({ targets: s.magRing, scaleX: 1.08, alpha: 0.4, duration: 600, yoyo: true, repeat: -1 });
    }
    if (id === 'overclock') s.squad.forEach((r) => { r.chest.clear(); r.chest.fillStyle(0x4cc3ff, 1); r.chest.fillCircle(0, -38, 6); s.tweens.add({ targets: r.chest, alpha: 0.3, duration: 180, yoyo: true, repeat: -1 }); });
    if (id === 'visor') s.squad.forEach((r) => { const v = s.add.rectangle(0, -86, 48, 12, 0x9b5cff, 0.8).setStrokeStyle(2, 0xffffff, 0.6); r.add(v); });
    if (id === 'aura' && !s.auraEm) {
      s.auraEm = s.add.particles(s.gut * 0.5, s.floor - 70, 'spark', { speed: { min: 10, max: 40 }, lifespan: 1400, scale: { start: 0.9, end: 0 }, alpha: { start: 0.6, end: 0 }, tint: [0x9b5cff, 0x5a1aff, 0xd08bff], quantity: 2, frequency: 60, blendMode: 'ADD',
        emitZone: { type: 'edge', source: new Phaser.Geom.Ellipse(0, 0, s.gut * 0.9, 220 * s.squadScale), quantity: 48 } }).setDepth(9);
    }
    if (id === 'boots' && !s.bootsOn) {
      s.bootsOn = true;
      s.squad.forEach((r) => { const em = s.add.particles(0, 0, 'spark', { speedY: { min: 60, max: 140 }, speedX: { min: -20, max: 20 }, lifespan: 300, scale: { start: 0.5, end: 0 }, tint: [0xff8a1f, 0xffd23f], frequency: 40, blendMode: 'ADD' }); em.startFollow(r, 0, 0); em.setDepth(9); });
    }
    if (id === 'rolf' && !s.rolf) {
      s.rolf = s.robot(0x8a96a8, { cat: true }).setDepth(11); s.rolf.jump = 0; s.rolf.phase = 3;
      s.rolf.homeX = s.gut * 0.5; s.rolf.homeY = s.floor; s.rolf.setPosition(-60, s.floor).setScale(s.squadScale * 0.6);
      s.tweens.add({ targets: s.rolf, x: s.rolf.homeX, duration: 900, ease: 'Back.out' });
      s.tweens.add({ targets: s.rolf, angle: { from: -6, to: 6 }, duration: 400, yoyo: true, repeat: -1 });
    }
    s.squad.forEach((r) => s.burst(r.x, r.y - 60, [0x9b5cff, 0x3df5c4, 0xffd23f], 12, 200));
  });
  FX.bossEnter = safe((s) => {
    const m = s.mega; m.setVisible(true).setAlpha(1); m.leaving = false; m.setEyes('angry'); m.setAngle(0);
    m.setPosition(m.homeX, -200);
    s.tweens.add({ targets: m, y: m.homeY, duration: 700, ease: 'Bounce.out', onComplete: () => { s.cameras.main.shake(400, 0.014); s.burst(m.x, m.homeY, [0xff8a1f, 0x8a96a8], 40, 360); } });
    m.idle = s.tweens.add({ targets: m, y: '+=8', duration: 900, yoyo: true, repeat: -1, delay: 800, ease: 'Sine.inOut' });
  });
  FX.bossHit = safe((s, big) => {
    const m = s.mega; s.hitStop(110);
    s.cameras.main.shake(big ? 380 : 200, big ? 0.016 : 0.009);
    s.tweens.add({ targets: m, x: m.homeX + 26, angle: 6, duration: 80, yoyo: true, repeat: 1, onComplete: () => { m.x = m.homeX; m.angle = 0; } });
    s.tweens.add({ targets: m, alpha: 0.35, duration: 60, yoyo: true, repeat: 2, onComplete: () => m.setAlpha(1) });
    s.burst(m.x, m.y - 200 * m.scaleX, [0xffd23f, 0xff8a1f, 0xffffff], big ? 50 : 28, 380);
    // zap from squad to boss
    const g = s.zapG; g.clear(); g.lineStyle(6, 0x3df5c4, 1);
    const sx = s.gut * 0.5, sy = s.floor - 120 * s.squadScale, ex = m.x, ey = m.y - 200 * m.scaleX;
    g.beginPath(); g.moveTo(sx, sy); for (let i = 1; i < 8; i++) g.lineTo(sx + (ex - sx) * i / 8, sy + (ey - sy) * i / 8 + (Math.random() - 0.5) * 50); g.lineTo(ex, ey); g.strokePath();
    s.time.delayedCall(160, () => g.clear());
  });
  FX.bossAttack = safe((s) => {
    const m = s.mega;
    s.tweens.add({ targets: m, x: m.homeX - 30, duration: 120, yoyo: true, ease: 'Quad.out' });
    const g = s.zapG; g.clear(); g.lineStyle(7, 0xff4d6d, 1);
    const sx = m.x - 40 * m.scaleX, sy = m.y - 238 * m.scaleX, ex = s.gut * 0.5, ey = s.floor - 90 * s.squadScale;
    g.beginPath(); g.moveTo(sx, sy); for (let i = 1; i < 8; i++) g.lineTo(sx + (ex - sx) * i / 8, sy + (ey - sy) * i / 8 + (Math.random() - 0.5) * 60); g.lineTo(ex, ey); g.strokePath();
    s.time.delayedCall(180, () => g.clear());
    s.burst(ex, ey, [0xff4d6d, 0xffffff], 20, 260);
  });
  FX.bossDefeat = safe((s) => {
    const m = s.mega; m.leaving = true; if (m.idle) m.idle.stop(); if (s.rageGlow) s.rageGlow.setVisible(false);
    s.cameras.main.shake(700, 0.02); s.cameras.main.flash(300, 255, 255, 255);
    let n = 0; s.time.addEvent({ delay: 120, repeat: 8, callback: () => { n++; s.burst(m.x + (Math.random() - 0.5) * 160 * m.scaleX, m.y - Math.random() * 300 * m.scaleX, [0xffd23f, 0xff8a1f, 0xffffff, 0x3df5c4], 24, 340); } });
    s.time.delayedCall(1100, () => { m.setEyes('friendly'); s.tweens.add({ targets: m, angle: 360, scale: m.scaleX * 0.5, y: -300, duration: 1600, ease: 'Back.in', onComplete: () => m.setVisible(false) }); });
    s.confetti();
  });
  FX.bossWindup = safe((s) => {
    const m = s.mega; if (!m.visible || m.leaving) return;
    s.tweens.add({ targets: m, x: m.homeX + 18, angle: -4, duration: 180, yoyo: true, ease: 'Quad.out', onComplete: () => { m.x = m.homeX; m.angle = 0; } });
    const ex = m.x, ey = m.y - 238 * m.scaleX;
    const em = s.add.particles(ex, ey, 'spark', { speed: { min: 40, max: 120 }, lifespan: 420, scale: { start: 0.2, end: 0.9 }, alpha: { start: 0, end: 0.9 }, tint: [0xff4d6d, 0xff8a1f], quantity: 3, frequency: 25, blendMode: 'ADD',
      emitZone: { type: 'edge', source: new Phaser.Geom.Circle(0, 0, 60 * m.scaleX), quantity: 24 } }).setDepth(20);
    s.time.delayedCall(500, () => em.stop()); s.time.delayedCall(1100, () => em.destroy());
  });
  FX.bossRage = safe((s) => {
    const m = s.mega;
    if (!s.rageGlow) { s.rageGlow = s.add.ellipse(0, 0, 320, 380, 0xff4d6d, 0.18).setDepth(7); s.tweens.add({ targets: s.rageGlow, alpha: 0.4, scale: 1.08, duration: 420, yoyo: true, repeat: -1 }); }
    s.rageGlow.setPosition(m.homeX, m.homeY - 150 * m.scaleX).setScale(m.scaleX).setVisible(true);
    s.cameras.main.shake(500, 0.015); s.cameras.main.flash(200, 255, 60, 90);
    s.tweens.add({ targets: m, scale: m.scaleX * 1.12, duration: 300, ease: 'Back.out' });
    s.burst(m.x, m.y - 150 * m.scaleX, [0xff4d6d, 0xff8a1f, 0xffd23f], 50, 420);
  });
  FX.bossHeal = safe((s) => {
    const m = s.mega;
    s.burst(m.x, m.y - 120 * m.scaleX, [0x3df5c4, 0xff4d6d], 30, 220);
    s.tweens.add({ targets: m, scale: m.scaleX * 1.06, duration: 160, yoyo: true, repeat: 1 });
    const t = s.add.text(m.x, m.y - 330 * m.scaleX, '+2 HP', { fontSize: '34px', fontStyle: 'bold', color: '#ff4d6d', fontFamily: 'Arial', stroke: '#0a1428', strokeThickness: 6 }).setOrigin(0.5).setDepth(70);
    s.tweens.add({ targets: t, y: t.y - 50, alpha: 0, duration: 1500, onComplete: () => t.destroy() });
  });
  FX.shield = safe((s, on, hit) => {
    if (!s.bubble) {
      s.bubble = s.add.graphics().setDepth(13).setVisible(false);
      s.tweens.add({ targets: s.bubble, alpha: 0.55, duration: 700, yoyo: true, repeat: -1 });
    }
    const b = s.bubble; b.x = s.gut * 0.5; b.y = s.floor - 120 * s.squadScale;
    const w = s.gut * 0.95, h = 270 * s.squadScale;
    b.clear(); b.fillStyle(0x4cc3ff, 0.12); b.fillEllipse(0, 0, w, h); b.lineStyle(4, 0x4cc3ff, 0.9); b.strokeEllipse(0, 0, w, h); b.lineStyle(2, 0xffffff, 0.5); b.strokeEllipse(-w * 0.18, -h * 0.25, w * 0.25, h * 0.12);
    if (hit) { s.cameras.main.flash(120, 76, 195, 255); s.burst(b.x, b.y, [0x4cc3ff, 0xffffff], 30, 300); }
    b.setVisible(!!on);
  });
  FX.auraPulse = safe((s) => {
    s.burst(s.gut * 0.5, s.floor - 90 * s.squadScale, [0x9b5cff, 0xd08bff, 0x5a1aff], 30, 260);
  });
  FX.squadPos = function () { const s = sc(); if (!s || !s.squad) return { x: 120, y: 600 }; return { x: s.gut * 0.5, y: s.floor - 120 * s.squadScale }; };
  FX.megaPos = function () { const s = sc(); if (!s || !s.mega) return { x: 1100, y: 300 }; return { x: s.mega.homeX, y: s.mega.homeY - 200 * s.mega.scaleX }; };

  window.addEventListener('DOMContentLoaded', () => {
    window.__rcGame = new Phaser.Game({
      type: Phaser.AUTO, parent: 'stage', transparent: true,
      scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
      render: { antialias: true }, scene: Factory, banner: false,
    });
  });
})();
