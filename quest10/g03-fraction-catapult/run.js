/* FRACTION SIEGE: run-and-collect platformer layer (Bix + Rolf), voxel character art. */
(function () {
  'use strict';
  const FONT = '"Avenir Next","Arial Rounded MT Bold","Trebuchet MS",sans-serif';
  const OUT = 0x1a0d29;
  const T = 48, ROWS = 17;
  const G = 2300, JUMPV = 900, RUN = 340, SPRING = 1380;

  // ---------- voxel drawing ----------
  function shade(c, f) {
    const r = Math.min(255, ((c >> 16) & 255) * f) | 0, g = Math.min(255, ((c >> 8) & 255) * f) | 0, b = Math.min(255, (c & 255) * f) | 0;
    return (r << 16) | (g << 8) | b;
  }
  // a chunky voxel box: outline, face, lit top, shaded side
  function vbox(g, x, y, w, h, c, noOut) {
    if (!noOut) g.fillStyle(OUT).fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle(c).fillRect(x, y, w, h);
    const tp = Math.max(2, Math.round(h * 0.18)), sd = Math.max(2, Math.round(w * 0.2));
    g.fillStyle(shade(c, 1.22)).fillRect(x, y, w, tp);
    g.fillStyle(shade(c, 0.76)).fillRect(x + w - sd, y + tp, sd, h - tp);
  }
  const px = (g, c, x, y, w, h) => g.fillStyle(c).fillRect(x, y, w, h);

  function drawEyes(g, ex, ey, kind) {
    // ex: x of left eye, eyes 10px apart
    [0, 11].forEach(dx => {
      const x = ex + dx;
      if (kind === 'blink') px(g, OUT, x, ey + 4, 6, 2);
      else if (kind === 'happy') { px(g, OUT, x, ey + 3, 2, 2); px(g, OUT, x + 2, ey + 1, 2, 2); px(g, OUT, x + 4, ey + 3, 2, 2); }
      else if (kind === 'ouch') { px(g, OUT, x, ey, 2, 2); px(g, OUT, x + 2, ey + 2, 2, 2); px(g, OUT, x + 4, ey + 4, 2, 2); px(g, OUT, x + 4, ey, 2, 2); px(g, OUT, x, ey + 4, 2, 2); }
      else if (kind === 'wow') { px(g, 0xffffff, x - 1, ey - 1, 8, 9); px(g, OUT, x + 1, ey + 1, 4, 5); }
      else { px(g, 0xffffff, x - 1, ey - 1, 7, 8); px(g, OUT, x + 1, ey, 4, 6); px(g, 0xffffff, x + 1, ey, 2, 2); }
    });
  }
  function drawMouth(g, mx, my, kind) {
    if (kind === 'grin') { px(g, OUT, mx, my, 12, 6); px(g, 0xff7a9c, mx + 3, my + 3, 6, 3); }
    else if (kind === 'o') { px(g, OUT, mx + 3, my - 1, 6, 7); }
    else if (kind === 'flat') { px(g, OUT, mx + 2, my + 1, 8, 2); }
    else if (kind === 'wobble') { px(g, OUT, mx, my + 2, 3, 2); px(g, OUT, mx + 3, my, 3, 2); px(g, OUT, mx + 6, my + 2, 3, 2); px(g, OUT, mx + 9, my, 3, 2); }
    else { px(g, OUT, mx + 1, my + 2, 10, 2); px(g, OUT, mx, my, 2, 2); px(g, OUT, mx + 10, my, 2, 2); }
  }

  // Bix, the blocky squire. 72x88 texture, feet at y=86.
  function drawHero(g, p) {
    const b = p.bob || 0;
    const TUN = 0x6c4cf0, SKIN = 0xf2c79b, HELM = 0x2ec4b6, PANTS = 0x2b3a67, BOOT = 0x6b3b1d, GOLD = 0xffcf4a;
    // back arm
    if (p.arms === 'up') vbox(g, 14, 20 + b, 9, 20, shade(TUN, 0.8));
    else if (p.arms === 'out') vbox(g, 2, 42 + b, 20, 9, shade(TUN, 0.8));
    else vbox(g, 16 - (p.swing || 0), 40 + b, 9, 20, shade(TUN, 0.8));
    // legs
    vbox(g, 25 + (p.lx || 0), 62 + (p.ly || 0), 10, 18, PANTS); px(g, BOOT, 25 + (p.lx || 0), 74 + (p.ly || 0), 10, 6);
    vbox(g, 37 + (p.rx || 0), 62 + (p.ry || 0), 10, 18, PANTS); px(g, BOOT, 37 + (p.rx || 0), 74 + (p.ry || 0), 10, 6);
    // body + cape tail
    vbox(g, 14, 42 + b, 8, 16, 0xd6334a);
    vbox(g, 23, 38 + b, 26, 25, TUN);
    px(g, GOLD, 23, 55 + b, 26, 4); px(g, 0xfff3b0, 34, 55 + b, 5, 4);
    px(g, shade(TUN, 1.35), 27, 42 + b, 6, 6);
    // head + helmet
    vbox(g, 19, 8 + b, 34, 30, SKIN);
    vbox(g, 17, 2 + b, 38, 11, HELM);
    px(g, shade(HELM, 0.7), 17, 11 + b, 6, 9);
    vbox(g, 32, -6 + b + 6, 8, 6, GOLD);
    px(g, 0xff9fb8, 22, 28 + b, 5, 3); px(g, 0xff9fb8, 45, 28 + b, 5, 3);
    drawEyes(g, 29, 17 + b, p.eyes);
    drawMouth(g, 31, 29 + b, p.mouth);
    // front arm
    if (p.arms === 'up') { vbox(g, 49, 20 + b, 9, 20, TUN); px(g, SKIN, 49, 18 + b, 9, 6); }
    else if (p.arms === 'out') { vbox(g, 50, 42 + b, 20, 9, TUN); px(g, SKIN, 64, 42 + b, 6, 9); }
    else { vbox(g, 48 + (p.swing || 0), 40 + b, 9, 20, TUN); px(g, SKIN, 48 + (p.swing || 0), 56 + b, 9, 5); }
  }
  const HERO_POSES = {
    idle0: { eyes: 'n', mouth: 'smile' }, idle1: { eyes: 'blink', mouth: 'smile', bob: 1 },
    run0: { lx: -5, ly: -3, rx: 5, swing: 4, eyes: 'n', mouth: 'grin', bob: -1 }, run1: { eyes: 'n', mouth: 'grin', bob: -3 },
    run2: { lx: 5, rx: -5, ry: -3, swing: -4, eyes: 'n', mouth: 'grin', bob: -1 }, run3: { eyes: 'n', mouth: 'grin', bob: -3 },
    jump: { ly: -6, ry: -2, arms: 'up', eyes: 'wow', mouth: 'grin' }, fall: { ly: -2, ry: -4, arms: 'out', eyes: 'wow', mouth: 'o' },
    ouch: { lx: -3, rx: 3, arms: 'up', eyes: 'ouch', mouth: 'wobble' }, happy: { arms: 'up', eyes: 'happy', mouth: 'grin', bob: -2 },
    think: { eyes: 'n', mouth: 'flat' }
  };

  // Rolf, grey voxel cat with captain's hat. 68x56, feet at y=54.
  function drawRolf(g, f) {
    const C = 0x9aa3b5, ST = 0x5a6378;
    vbox(g, 6, 14 - (f === 'sit' ? 4 : 0), 6, 18, C); // tail
    const legs = f === 'run0' ? [[14, -2], [22, 2], [36, -2], [44, 2]] : f === 'run1' ? [[14, 2], [22, -2], [36, 2], [44, -2]] : [[14, 0], [22, 0], [36, 0], [44, 0]];
    legs.forEach(([x, d]) => vbox(g, x + d, 44, 6, 9, shade(C, 0.85)));
    vbox(g, 10, f === 'sit' ? 30 : 28, 40, 17, C);
    px(g, ST, 20, f === 'sit' ? 31 : 29, 4, 10); px(g, ST, 30, f === 'sit' ? 31 : 29, 4, 10);
    // head
    vbox(g, 38, 10, 26, 22, C);
    px(g, OUT, 38, 6, 7, 6); px(g, C, 40, 7, 4, 5); px(g, OUT, 57, 6, 7, 6); px(g, C, 58, 7, 4, 5);
    px(g, 0xc8323a, 40, 2, 22, 6); px(g, 0x8a1a22, 38, 7, 26, 3); px(g, 0xffcf4a, 49, 3, 4, 3);
    if (f === 'happy') { px(g, OUT, 44, 18, 2, 2); px(g, OUT, 46, 16, 2, 2); px(g, OUT, 48, 18, 2, 2); px(g, OUT, 53, 18, 2, 2); px(g, OUT, 55, 16, 2, 2); px(g, OUT, 57, 18, 2, 2); }
    else { px(g, 0x7ee081, 44, 15, 5, 6); px(g, OUT, 46, 16, 2, 4); px(g, 0x7ee081, 53, 15, 5, 6); px(g, OUT, 55, 16, 2, 4); }
    px(g, 0xff6f91, 50, 22, 3, 2); px(g, OUT, 48, 25, 3, 2); px(g, OUT, 52, 25, 3, 2);
    px(g, OUT, 60, 22, 8, 1); px(g, OUT, 60, 25, 8, 1);
  }

  // Mr. Mudabbir, the rival: voxel teacher with glasses, mustache and a clipboard. Drawn at (ox, oy), scale s.
  function drawMud(g, ox, oy, s, face) {
    const B = (x, y, w, h, c) => vbox(g, ox + x * s, oy + y * s, w * s, h * s, c);
    const P = (c, x, y, w, h) => px(g, c, ox + x * s, oy + y * s, w * s, h * s);
    B(6, 50, 50, 34, 0x2a7fb0); // sweater
    P(0xffffff, 24, 50, 14, 8); P(0xff3e7a, 25, 52, 5, 5); P(0xff3e7a, 32, 52, 5, 5); P(0xa8124a, 29, 53, 4, 3);
    B(0, 54, 8, 24, 0x2a7fb0);
    B(48, 46, 16, 22, 0xf4f1e8); P(0x8d5428, 52, 44, 8, 4); P(0x9aa3b5, 51, 52, 10, 2); P(0x9aa3b5, 51, 57, 8, 2); P(0x7ee081, 51, 62, 6, 2);
    B(12, 12, 38, 36, 0xc68642); // head
    B(10, 4, 42, 12, 0x2b1a10); P(0x2b1a10, 10, 14, 6, 10); P(0x2b1a10, 46, 14, 6, 8);
    // glasses
    P(OUT, 15, 22, 14, 11); P(0xffffff, 17, 24, 10, 7); P(OUT, 33, 22, 14, 11); P(0xffffff, 35, 24, 10, 7); P(OUT, 29, 25, 4, 2);
    if (face === 'shock') { P(OUT, 20, 25, 4, 4); P(OUT, 38, 25, 4, 4); P(OUT, 16, 17, 10, 2); P(OUT, 36, 16, 10, 2); }
    else { P(OUT, 21, 26, 4, 4); P(OUT, 39, 26, 4, 4); P(OUT, 16, 19, 10, 2); P(OUT, 36, face === 'smug' ? 16 : 19, 10, 2); }
    P(0x2b1a10, 18, 36, 26, 6); P(0x2b1a10, 15, 39, 5, 4); P(0x2b1a10, 42, 39, 5, 4); // mustache
    if (face === 'shock') P(OUT, 27, 42, 8, 5); else P(OUT, face === 'smug' ? 30 : 26, 43, 10, 2);
  }

  // Blorp: a jelly cube slime with a sprout. 56x52, base at y=50.
  function drawBlorp(g, col, dark, face) {
    vbox(g, 4, 14, 48, 36, col);
    px(g, shade(col, 1.35), 8, 18, 10, 8); px(g, dark, 6, 44, 44, 6);
    px(g, 0x3f9a2a, 27, 4, 3, 10); vbox(g, 22, 2, 7, 5, 0x7ee081, true); vbox(g, 29, 0, 7, 5, 0x7ee081, true);
    if (face === 'ouch') { drawEyes(g, 18, 24, 'ouch'); drawMouth(g, 22, 36, 'o'); }
    else {
      px(g, 0xffffff, 14, 22, 11, 12); px(g, 0xffffff, 31, 22, 11, 12); px(g, OUT, 18, 25, 5, 7); px(g, OUT, 35, 25, 5, 7); px(g, 0xffffff, 18, 25, 2, 2); px(g, 0xffffff, 35, 25, 2, 2);
      px(g, OUT, 23, 38, 10, 2); px(g, 0xff7a9c, 26, 40, 4, 3);
    }
  }

  function makeCharTextures(scene) {
    const tx = scene.textures;
    if (tx.exists('hero_idle0')) return;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    const gen = (key, w, h, fn) => { g.clear(); fn(g); g.generateTexture(key, w, h); };
    Object.entries(HERO_POSES).forEach(([k, p]) => gen('hero_' + k, 72, 88, gg => drawHero(gg, p)));
    ['sit', 'run0', 'run1', 'happy'].forEach(f => gen('rolfv_' + f, 68, 56, gg => drawRolf(gg, f)));
    ['n', 'smug', 'shock'].forEach(f => gen('mud_' + f, 132, 150, gg => {
      gg.fillStyle(0xffffff, 0.95); [[22, 128, 20], [50, 120, 26], [82, 122, 26], [110, 128, 18], [66, 134, 20]].forEach(([x, y, r]) => gg.fillCircle(x, y, r));
      drawMud(gg, 30, 18, 1.1, f);
    }));
    g.destroy();
  }

  // ---------- the run scene ----------
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const CELL_SETS = [[[1, 2], [1, 4], [1, 4]], [[1, 3], [1, 3], [1, 3]], [[1, 2], [1, 3], [1, 6]], [[2, 5], [1, 5], [2, 5]], [[3, 8], [1, 4], [3, 8]], [[1, 6], [1, 2], [1, 3]]];
  const LINES = {
    start: ['Let\'s go, Rolf!', 'Crates first, then the catapult!', 'Ready, set, BOUNCE!'],
    crate: ['Ammo!', 'Crate-tastic!', 'More cat ammo!', 'Yoink!'],
    stomp: ['Boing! Go home, Blorp!', 'Bounced!', 'Back to Slime Land!'],
    hurt: ['Ouch! Sticky!', 'Eww, jelly!', 'Hey, no fair!'],
    blorp: ['Blorp!', 'Blip?', 'You shall not... blorp.', '*jiggle jiggle*', 'Bloop bloop!'],
    rolf: ['Mrrp! A crate up there!', 'Jump ON the slimes!', 'I smell power cells...', 'Faster, Bix!'],
    mud: ['Running? I take the elevator.', 'My cat could do this blindfolded.', 'Bet you miss the crate up high!', 'I already did my run. Twice.', 'Hurry, my tea is getting cold!'],
    mudStomp: ['Lucky stomp!', 'Hmph. Beginner\'s luck.'],
    mudHurt: ['Ha! Sticky, isn\'t it?', 'Tsk tsk. Look before you leap!'],
    mudFall: ['Mind the gap!', 'Gravity: 1, Bix: 0.']
  };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  class Run extends Phaser.Scene {
    constructor() { super({ key: 'run', active: false }); }
    create() {
      window.RUNNER = this;
      makeCharTextures(this);
      this.keys = {};
      const map = { ArrowLeft: 'L', a: 'L', A: 'L', ArrowRight: 'R', d: 'R', D: 'R', ArrowUp: 'J', w: 'J', W: 'J', ' ': 'J', ArrowDown: 'D', s: 'D', S: 'D' };
      window.addEventListener('keydown', (e) => {
        if (!this.live) return; const k = map[e.key]; if (!k) return;
        e.preventDefault(); if (k === 'J' && !this.keys.J) this.jumpBuf = 0.13; this.keys[k] = true;
      });
      window.addEventListener('keyup', (e) => { const k = map[e.key]; if (k) this.keys[k] = false; if (k === 'J' && this.p && this.p.vy < -380) this.p.vy = -380; });
      window.addEventListener('blur', () => { this.keys = {}; });
      this.sky = this.textures.exists('runsky') ? this.textures.get('runsky') : this.textures.createCanvas('runsky', 1280, 800);
      this.events.on('sleep', () => { this.live = false; this.keys = {}; });
      window.__runReady && window.__runReady();
    }
    tileTex(i, th) {
      if (this.textures.exists('tg' + i)) return;
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      const dirt = th.dirt, grass = th.grass, stone = th.block[1];
      const noise = (gg, base, n, seed) => { const r = rng(seed); for (let k = 0; k < n; k++) { const x = (r() * 11 | 0) * 4 + 2, y = (r() * 11 | 0) * 4 + 2; gg.fillStyle(shade(base, r() < 0.5 ? 0.82 : 1.15)).fillRect(x, y, 6, 6); } };
      g.fillStyle(dirt).fillRect(0, 0, T, T); noise(g, dirt, 14, 3 + i);
      g.fillStyle(grass).fillRect(0, 0, T, 14); g.fillStyle(shade(grass, 1.25)).fillRect(0, 0, T, 4);
      for (let x = 0; x < T; x += 8) g.fillStyle(grass).fillRect(x, 14, 4, 4 + (x % 3) * 2);
      g.fillStyle(0x000000, 0.25).fillRect(0, T - 2, T, 2).fillRect(T - 2, 0, 2, T);
      g.generateTexture('tg' + i, T, T); g.clear();
      g.fillStyle(shade(dirt, 0.85)).fillRect(0, 0, T, T); noise(g, shade(dirt, 0.85), 14, 9 + i);
      g.fillStyle(0x000000, 0.25).fillRect(0, T - 2, T, 2).fillRect(T - 2, 0, 2, T);
      g.generateTexture('td' + i, T, T); g.clear();
      g.fillStyle(stone).fillRect(0, 0, T, T); g.fillStyle(th.block[0]).fillRect(3, 3, T - 6, T - 10); g.fillStyle(shade(th.block[0], 1.25)).fillRect(3, 3, T - 6, 5);
      g.fillStyle(0x000000, 0.3).fillRect(0, T - 3, T, 3); g.lineStyle(2, stone, 0.6).lineBetween(T / 2, 8, T / 2, T - 8);
      g.generateTexture('tp' + i, T, T);
      g.destroy();
    }
    propTex() {
      if (this.textures.exists('crate')) return;
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      const gen = (key, w, h, fn) => { g.clear(); fn(g); g.generateTexture(key, w, h); };
      const crate = (gg, c, star) => { vbox(gg, 3, 3, 38, 38, c); px(gg, shade(c, 0.65), 3, 19, 38, 5); px(gg, shade(c, 0.65), 19, 3, 5, 38); px(gg, star, 16, 16, 11, 11); px(gg, 0xffffff, 18, 18, 3, 3); };
      gen('crate', 44, 44, gg => crate(gg, 0xb8732e, 0xffcf4a));
      gen('crateGold', 44, 44, gg => crate(gg, 0xffcf4a, 0xff5ec8));
      gen('cell', 36, 52, gg => { vbox(gg, 11, 1, 14, 7, 0x9aa3b5); vbox(gg, 3, 8, 30, 42, 0x2a1670); px(gg, 0x59ffb0, 7, 14, 22, 32); px(gg, 0xd4fff0, 9, 16, 6, 20); });
      gen('spring', 56, 30, gg => { vbox(gg, 22, 16, 12, 12, 0xf4f1e8); vbox(gg, 2, 2, 52, 16, 0xe6394a); px(gg, 0xffffff, 10, 5, 8, 6); px(gg, 0xffffff, 34, 6, 8, 6); });
      gen('totem', 48, 96, gg => {
        vbox(gg, 6, 54, 36, 40, 0x8d5428); vbox(gg, 4, 14, 40, 40, 0xb8732e);
        drawEyes(gg, 13, 26, 'n'); drawMouth(gg, 15, 40, 'grin'); px(gg, 0xff5ec8, 10, 4, 28, 10); px(gg, 0xffcf4a, 18, 0, 12, 6);
        px(gg, 0xffcf4a, 12, 66, 24, 6); px(gg, 0x5a3216, 12, 78, 24, 4);
      });
      gen('flag', 48, 116, gg => { vbox(gg, 2, 4, 6, 110, 0xd9d9e6); vbox(gg, 8, 6, 36, 26, 0xffffff); px(gg, 0xffffff, 44, 12, 4, 14); });
      gen('gate', 150, 200, gg => {
        vbox(gg, 6, 30, 30, 168, 0x7a7fb0); vbox(gg, 114, 30, 30, 168, 0x7a7fb0); vbox(gg, 0, 12, 150, 30, 0x5a3a9e);
        px(gg, 0xffcf4a, 60, 18, 30, 18); px(gg, 0x6b3b1d, 64, 22, 22, 4); px(gg, 0x6b3b1d, 72, 22, 6, 12);
        for (let r = 0; r < 6; r++) px(gg, [0xb14cff, 0x8a5cff, 0x6fd3ff, 0x9fe8ff, 0xd4b3ff, 0xffffff][r], 38 + r * 6, 44 + r * 8, 74 - r * 12, 154 - r * 16);
      });
      gen('hillblk', 8, 8, gg => { gg.fillStyle(0xffffff).fillRect(0, 0, 8, 8); });
      g.destroy();
    }
    paintSky(th) {
      const c = this.sky.getContext(), gr = c.createLinearGradient(0, 0, 0, 800);
      gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.55, th.sky[1]); gr.addColorStop(1, th.sky[2]);
      c.fillStyle = gr; c.fillRect(0, 0, 1280, 800);
      if (th.sun) { const sg = c.createRadialGradient(1080, 150, 10, 1080, 150, 200); sg.addColorStop(0, th.sun); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(0, 0, 1280, 800); }
      if (th.aurora) { [['#59ffb0', 170, 0.2], ['#7be0ff', 250, 0.14]].forEach(([col, y0, a]) => { c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = 44; c.beginPath(); for (let x = -20; x <= 1300; x += 20) c.lineTo(x, y0 + 40 * Math.sin(x / 170 + y0)); c.stroke(); }); c.globalAlpha = 1; }
      this.sky.refresh();
    }
    clear() { if (this.world) this.world.forEach(o => o.destroy()); this.world = []; this.tweens.killAll(); this.time.removeAllEvents(); }
    add2(o) { this.world.push(o); return o; }

    // ---------- level ----------
    build(o) {
      const r = rng(o.seed), th = o.theme, ti = o.themeIdx;
      this.tileTex(ti, th); this.propTex();
      const cols = o.cols; this.cols = cols;
      const h = new Array(cols).fill(3), plat = [], crates = [], cells = [], slimes = [], springs = [];
      let c = 8, cur = 3; const flats = [];
      const cpCol = Math.floor(cols / 2); let cpPlaced = false, checkpoint = null;
      while (c < cols - 10) {
        const roll = r();
        if (!cpPlaced && c >= cpCol - 3) { for (let k = 0; k < 5; k++) h[c + k] = cur; checkpoint = { col: c + 2 }; cpPlaced = true; c += 5; continue; }
        if (roll < 0.22 && o.pits) { const w = 2 + (r() < o.pits * 0.4 ? 1 : 0); for (let k = 0; k < w; k++) h[c + k] = 0; if (r() < 0.6) cells.push({ x: (c + w / 2) * T, y: (ROWS - cur - 2.4) * T }); c += w; for (let k = 0; k < 3; k++) h[c + k] = cur; c += 3; }
        else if (roll < 0.45) { cur = Math.max(2, Math.min(6, cur + (r() < 0.5 ? 1 : -1))); const w = 4 + (r() * 3 | 0); for (let k = 0; k < w; k++) h[c + k] = cur; flats.push([c, w, cur]); c += w; }
        else if (roll < 0.72) {
          const w = 7; for (let k = 0; k < w; k++) h[c + k] = cur;
          const pr = ROWS - cur - 3, pc = c + 2; for (let k = 0; k < 3; k++) plat.push([pc + k, pr]);
          (r() < 0.55 ? crates : cells).push({ x: (pc + 1.5) * T, y: (pr - 0.5) * T });
          crates.push({ x: (c + 0.5) * T, y: (ROWS - cur - 0.5) * T });
          c += w;
        } else if (roll < 0.84) {
          const w = 6; for (let k = 0; k < w; k++) h[c + k] = cur;
          springs.push({ x: (c + 1.5) * T, y: (ROWS - cur) * T });
          const pr = ROWS - cur - 7; for (let k = 0; k < 3; k++) plat.push([c + 2 + k, pr]);
          crates.push({ x: (c + 3.5) * T, y: (pr - 0.5) * T, gold: true });
          c += w;
        } else { const w = 6; for (let k = 0; k < w; k++) h[c + k] = cur; flats.push([c, w, cur]); crates.push({ x: (c + 3) * T, y: (ROWS - cur - 2.2) * T }); c += w; }
      }
      for (; c < cols; c++) h[c] = cur;
      this.endCur = cur;
      // grid
      const grid = new Uint8Array(cols * ROWS);
      for (let x = 0; x < cols; x++) for (let y = ROWS - h[x]; y < ROWS; y++) grid[x * ROWS + y] = 1;
      plat.forEach(([x, y]) => { if (x < cols && y >= 0) grid[x * ROWS + y] = 2; });
      this.grid = grid; this.h = h;
      // draw tiles (one blitter = one draw call)
      const bls = {}; ['tg', 'td', 'tp'].forEach(k => { bls[k] = this.add2(this.add.blitter(0, 0, k + ti).setDepth(2)); });
      for (let x = 0; x < cols; x++) for (let y = 0; y < ROWS; y++) {
        const v = grid[x * ROWS + y]; if (!v) continue;
        const key = v === 2 ? 'tp' : (y === 0 || !grid[x * ROWS + y - 1]) ? 'tg' : 'td';
        bls[key].create(x * T, y * T);
      }
      // slimes on flat runs (keep them away from the spawn and checkpoint)
      const nSl = o.slimes; const fl = flats.filter(f => f[1] >= 4 && Math.abs(f[0] - (checkpoint ? checkpoint.col : -99)) > 3);
      for (let i = 0; i < nSl && fl.length; i++) { const f = fl.splice((r() * fl.length) | 0, 1)[0]; slimes.push({ x0: (f[0] + 0.6) * T, x1: (f[0] + f[1] - 0.6) * T, y: (ROWS - f[2]) * T }); }
      // fill up to 3 cells
      while (cells.length < 3) { const x = 12 + ((r() * (cols - 24)) | 0); cells.push({ x: (x + 0.5) * T, y: (ROWS - h[x] - 2.3) * T }); }
      cells.length = 3;
      let guard = 0;
      while (crates.length < 5 && guard++ < 50) { const x = 10 + ((r() * (cols - 20)) | 0); if (!h[x] || crates.some(c => Math.abs(c.x - (x + 0.5) * T) < 2 * T)) continue; crates.push({ x: (x + 0.5) * T, y: (ROWS - h[x] - (r() < 0.5 ? 0.5 : 2.2)) * T }); }
      return { crates, cells, slimes, springs, checkpoint, cols };
    }
    bg(o, W) {
      const th = o.theme;
      this.add2(this.add.image(640, 400, 'runsky').setScrollFactor(0).setDepth(-20));
      if (th.stars) for (let i = 0; i < 40; i++) this.add2(this.add.image(Math.random() * 1280, Math.random() * 380, 'dot').setScale(0.2 + Math.random() * 0.4).setScrollFactor(0).setDepth(-19).setAlpha(0.8));
      for (let i = 0; i < 4; i++) this.add2(this.add.image(Math.random() * W * 0.15, 90 + Math.random() * 200, 'cloud').setScrollFactor(0.15).setDepth(-18).setAlpha(th.stars ? 0.35 : 0.8));
      [[0.25, th.hills[0], 300, 13], [0.5, th.hills[1], 200, 7]].forEach(([sf, col, amp, seed]) => {
        const g = this.add2(this.add.graphics().setScrollFactor(sf).setDepth(-17 + sf));
        const r = rng(seed + o.seed), w = W * sf + 1400; let y = 800 - amp * 0.5;
        g.fillStyle(col);
        for (let x = -40; x < w; x += 48) { y = Math.max(800 - amp - 120, Math.min(780 - amp * 0.3, y + (r() - 0.5) * 96)); g.fillRect(x, y, 48, 800 - y); }
        g.fillStyle(0xffffff, 0.06); for (let x = -40; x < w; x += 96) g.fillRect(x, 0, 48, 800);
      });
    }
    // ---------- play ----------
    begin(o) {
      return new Promise(res => {
        this.clear();
        this.o = o; this.res = res;
        this.paintSky(o.theme);
        const L = this.build(o), W = L.cols * T; this.W = W;
        this.bg(o, W);
        this.cameras.main.setBounds(0, 0, W, 800).setScroll(0, 0);
        this.cameras.main.fadeIn(300, 26, 13, 41);
        this.stats = { crates: 0, crateTotal: L.crates.length, cells: 0, cellTotal: 3, stomps: 0, falls: 0, hurts: 0, t: 0, gold: 0 };
        // props
        this.crates = L.crates.map(c => { const s = this.add2(this.add.image(c.x, c.y + 2, c.gold ? 'crateGold' : 'crate').setDepth(4)); s.gold = !!c.gold; this.tweens.add({ targets: s, y: s.y - 6, duration: 900 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); return s; });
        const set = o.cells || CELL_SETS[o.seed % CELL_SETS.length];
        this.cellFr = set; this.cellSum = 0;
        this.cells = L.cells.map((c, i) => {
          const s = this.add2(this.add.image(c.x, c.y, 'cell').setDepth(4));
          const lab = this.add2(this.add.text(c.x, c.y - 42, set[i][0] + '/' + set[i][1], { fontFamily: FONT, fontSize: '22px', fontStyle: '900', color: '#59ffb0', stroke: '#1a0d29', strokeThickness: 6 }).setOrigin(0.5).setDepth(5));
          s.lab = lab; s.fr = set[i];
          const gl = this.add2(this.add.image(c.x, c.y, 'glow').setScale(1.6).setTint(0x59ffb0).setBlendMode('ADD').setDepth(3).setAlpha(0.6)); s.gl = gl;
          this.tweens.add({ targets: [s, lab, gl], y: '-=8', duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
          return s;
        });
        this.springs = L.springs.map(sp => this.add2(this.add.image(sp.x, sp.y - 14, 'spring').setDepth(4)));
        this.springs.forEach(s => s.top = s.y - 12);
        const cp = L.checkpoint; this.cp = null;
        if (cp) {
          const x = cp.col * T, y = (ROWS - this.h[cp.col]) * T;
          const tot = this.add2(this.add.image(x, y, 'totem').setOrigin(0.5, 1).setDepth(3));
          const fl = this.add2(this.add.image(x + 26, y, 'flag').setOrigin(0, 1).setTint(0x9aa3b5).setDepth(3));
          this.cp = { x, y, tot, fl, on: false };
        }
        const gx = (L.cols - 4) * T, gy = (ROWS - this.h[L.cols - 4]) * T;
        this.gate = this.add2(this.add.image(gx, gy, 'gate').setOrigin(0.5, 1).setDepth(3));
        this.gateTxt = this.add2(this.add.text(gx, gy - 222, 'SIEGE CAMP', { fontFamily: FONT, fontSize: '26px', fontStyle: '900', color: '#ffcf4a', stroke: '#1a0d29', strokeThickness: 7 }).setOrigin(0.5).setDepth(5));
        this.tweens.add({ targets: this.gateTxt, scale: 1.1, duration: 600, yoyo: true, repeat: -1 });
        this.gateX = gx;
        // slimes
        this.slimes = L.slimes.map((s, i) => {
          const key = 'blorp' + o.themeIdx;
          if (!this.textures.exists(key)) { const g = this.make.graphics({ x: 0, y: 0, add: false }); drawBlorp(g, o.theme.slime[0], o.theme.slime[1]); g.generateTexture(key, 56, 52); g.clear(); drawBlorp(g, o.theme.slime[0], o.theme.slime[1], 'ouch'); g.generateTexture(key + 'o', 56, 52); g.destroy(); }
          const sp = this.add2(this.add.image(s.x0, s.y, key).setOrigin(0.5, 50 / 52).setDepth(6));
          sp.d = { x0: s.x0, x1: s.x1, y: s.y, dir: i % 2 ? 1 : -1, sp: 55 + Math.random() * 35 + o.slimeSpeed, ph: Math.random() * 6, alive: true, key };
          sp.x = s.x0 + (s.x1 - s.x0) * Math.random();
          return sp;
        });
        // hero + Rolf
        const sx = 2.5 * T, sy = (ROWS - this.h[2]) * T;
        this.p = { x: sx - 15, y: sy - 60, w: 30, h: 60, vx: 0, vy: 0, ground: true, coyote: 0, face: 1, inv: 0, ouch: 0, frame: 0, dist: 0, idleT: 0, happy: 0 };
        this.spawn = { x: this.p.x, y: this.p.y };
        this.hero = this.add2(this.add.image(sx, sy, 'hero_idle0').setOrigin(0.5, 86 / 88).setDepth(8));
        this.rolf = this.add2(this.add.image(sx - 60, sy, 'rolfv_sit').setOrigin(0.5, 54 / 56).setDepth(7));
        this.trail = [];
        this.dust = this.add2(this.add.particles(0, 0, 'dot', { speed: { min: 20, max: 90 }, angle: { min: 200, max: 340 }, lifespan: 380, scale: { start: 0.7, end: 0 }, tint: o.theme.dirt, gravityY: 300, emitting: false }).setDepth(7));
        this.spark = this.add2(this.add.particles(0, 0, 'star', { speed: { min: 120, max: 320 }, lifespan: 650, scale: { start: 0.7, end: 0 }, rotate: { min: 0, max: 360 }, gravityY: 250, emitting: false }).setDepth(20));
        this.cameras.main.startFollow(this.hero, true, 0.12, 0.1, -120, 60);
        // rival on his cloud (screen space)
        this.mud = this.add2(this.add.image(1150, 222, 'mud_smug').setScrollFactor(0).setDepth(30).setScale(0.8));
        this.tweens.add({ targets: this.mud, y: 236, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.mudName = this.add2(this.add.text(1150, 296, 'Mr. Mudabbir', { fontFamily: FONT, fontSize: '18px', fontStyle: '900', color: '#9fd8ff', stroke: '#1a0d29', strokeThickness: 5 }).setOrigin(0.5).setScrollFactor(0).setDepth(30));
        // run HUD (screen space)
        this.hudG = this.add2(this.add.graphics().setScrollFactor(0).setDepth(40));
        this.hudT = this.add2(this.add.text(24, 84, '', { fontFamily: FONT, fontSize: '22px', fontStyle: '900', color: '#ffffff', stroke: '#1a0d29', strokeThickness: 6 }).setScrollFactor(0).setDepth(41));
        this.titleT = this.add2(this.add.text(452, 84, o.title || 'RUN!', { fontFamily: FONT, fontSize: '22px', fontStyle: '900', color: '#ffcf4a', stroke: '#1a0d29', strokeThickness: 6 }).setOrigin(0, 0).setScrollFactor(0).setDepth(41));
        this.drawHud();
        if (o.tutorial) {
          const box = this.add2(this.add.container(560, 236).setScrollFactor(0).setDepth(45));
          const g = this.add.graphics(); g.fillStyle(0x1a0d29, 0.88).fillRoundedRect(-450, -58, 900, 116, 20); g.lineStyle(4, 0xffcf4a).strokeRoundedRect(-450, -58, 900, 116, 20);
          const t = this.add.text(0, 0, '⬅ ➡  or  A D : run      SPACE / W / ⬆ : jump (hold = higher)\nJump ON a Blorp to bounce it home. Grab crates + power cells, then reach the SIEGE CAMP.', { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: '#ffffff', align: 'center', lineSpacing: 8 }).setOrigin(0.5);
          box.add([g, t]); this.tut = box;
          this.tweens.add({ targets: box, scale: { from: 0.7, to: 1 }, duration: 300, ease: 'Back.easeOut' });
        } else this.tut = null;
        this.bubbles = [];
        this.time.delayedCall(500, () => this.say(this.hero, pick(LINES.start), 1800));
        this.time.delayedCall(2600, () => this.say(this.mud, o.mudLine || pick(LINES.mud), 2600));
        this.time.addEvent({ delay: 9000, loop: true, callback: () => { if (this.live) this.say(Math.random() < 0.5 ? this.mud : this.rolf, Math.random() < 0.5 ? pick(LINES.mud) : pick(LINES.rolf), 2400); } });
        this.time.addEvent({ delay: 4300, loop: true, callback: () => { const s = this.slimes.filter(s => s.d.alive && Math.abs(s.x - this.hero.x) < 500); if (this.live && s.length) this.say(pick(s), pick(LINES.blorp), 1400); } });
        this.shortcut = null;
        this.live = true; this.done = false; this.keys = {}; this.jumpBuf = 0;
      });
    }
    drawHud() {
      const g = this.hudG, s = this.stats; g.clear();
      g.fillStyle(0x1a0d29, 0.8).fillRoundedRect(14, 76, 420, 78, 14);
      this.hudT.setText(`📦 Crates ${s.crates}/${s.crateTotal}    ⚡ Cells ${s.cells}/3`);
      // power-cell meter, filled by the fractions collected
      const sum = this.cellSum, x = 26, y = 118, w = 396;
      g.fillStyle(0xffffff, 0.15).fillRoundedRect(x, y, w, 24, 8);
      if (sum > 0) g.fillStyle(sum >= 1 ? 0xffcf4a : 0x59ffb0).fillRoundedRect(x, y, Math.max(12, w * Math.min(1, sum)), 24, 8);
      for (let i = 1; i < 12; i++) g.fillStyle(0x1a0d29, 0.35).fillRect(x + w * i / 12, y, 2, 24);
      // progress to the gate
      const pr = this.p ? Math.min(1, this.p.x / this.gateX) : 0;
      g.fillStyle(0x1a0d29, 0.8).fillRoundedRect(452, 120, 420, 18, 9); g.fillStyle(0xffcf4a).fillRoundedRect(456, 124, Math.max(8, 412 * pr), 10, 5);
    }
    say(target, text, ms) {
      if (!target || !target.active) return;
      if (target._bub) { target._bub.destroy(); }
      const sf = target.scrollFactorX === 0;
      const t = this.add.text(0, 0, text, { fontFamily: FONT, fontSize: '20px', fontStyle: '800', color: '#1a0d29', align: 'center', wordWrap: { width: 280 } }).setOrigin(0.5);
      const w = t.width + 26, h = t.height + 16;
      const g = this.add.graphics();
      g.fillStyle(OUT).fillRoundedRect(-w / 2 - 3, -h - 3, w + 6, h + 6, 14).fillTriangle(-11, -2, 11, -2, 0, 14);
      g.fillStyle(0xfff8e7).fillRoundedRect(-w / 2, -h, w, h, 12).fillTriangle(-8, -2, 8, -2, 0, 10);
      t.setPosition(0, -h / 2);
      const c = this.add.container(0, 0, [g, t]).setDepth(60).setScale(0.5);
      if (sf) c.setScrollFactor(0);
      c.tgt = target; c.hw = w / 2; target._bub = c; this.world.push(c);
      this.tweens.add({ targets: c, scale: 1, duration: 220, ease: 'Back.easeOut' });
      this.time.delayedCall(ms || 2000, () => { if (c.active) this.tweens.add({ targets: c, alpha: 0, duration: 200, onComplete: () => { c.destroy(); if (target._bub === c) target._bub = null; } }); });
      this.placeBubble(c);
    }
    placeBubble(c) {
      const t = c.tgt; if (!t || !t.active) { c.destroy(); return; }
      const top = t.y - t.displayHeight * t.originY - 8;
      let x = t.x;
      if (c.scrollFactorX !== 0) { const cam = this.cameras.main; x = Math.max(cam.scrollX + c.hw + 8, Math.min(cam.scrollX + 1280 - c.hw - 8, x)); }
      else if (t === this.mud) { c.setPosition(t.x - 60, top + 20); return; }
      c.setPosition(x, Math.max(top, 170));
    }
    floatTxt(x, y, s, col) {
      const t = this.add2(this.add.text(x, y, s, { fontFamily: FONT, fontSize: '28px', fontStyle: '900', color: col || '#ffd65c', stroke: '#1a0d29', strokeThickness: 7 }).setOrigin(0.5).setDepth(50));
      this.tweens.add({ targets: t, y: y - 70, alpha: { from: 1, to: 0 }, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
    }
    solid(px, py) {
      const c = Math.floor(px / T), r = Math.floor(py / T);
      if (c < 0 || c >= this.cols) return true;
      if (r < 0 || r >= ROWS) return false;
      return this.grid[c * ROWS + r] > 0;
    }
    update(time, dtMs) {
      if (!this.live || !this.p) return;
      const dt = Math.min(dtMs / 1000, 1 / 30), p = this.p, k = this.keys, S = this.stats;
      S.t += dt;
      if (this.decoyT > 0) { this.decoyT -= dt; if (this.decoyObj) { this.decoyObj.y = this.decoyY + Math.sin(S.t * 6) * 6; } if (this.decoyT <= 0) this.endDecoy(); }
      (this.decoyQs || []).forEach(q => { if (q.s && q.s.active && q.s.d.alive) { q.x = q.s.x; q.y = q.s.y - 70; } else q.setVisible(false); });
      // --- input
      const dir = (k.R ? 1 : 0) - (k.L ? 1 : 0);
      if (dir) p.face = dir;
      const target = dir * RUN, acc = p.ground ? (dir ? 2600 : 3200) : 1800;
      if (p.vx < target) p.vx = Math.min(target, p.vx + acc * dt); else if (p.vx > target) p.vx = Math.max(target, p.vx - acc * dt);
      if (p.ouch > 0) p.ouch -= dt;
      this.jumpBuf -= dt; p.coyote -= dt;
      if (this.jumpBuf > 0 && (p.ground || p.coyote > 0)) {
        p.vy = -JUMPV; p.ground = false; p.coyote = 0; this.jumpBuf = 0;
        window.FS_AUDIO && window.FS_AUDIO.sfx.hover();
        this.hero.setScale(0.82, 1.18); this.tweens.add({ targets: this.hero, scaleX: 1, scaleY: 1, duration: 220 });
        this.dust.explode(6, p.x + 15, p.y + 60);
      }
      p.vy = Math.min(1150, p.vy + G * dt);
      // --- move x
      p.x += p.vx * dt;
      if (p.vx > 0) { const ex = p.x + p.w; if (this.solid(ex, p.y + 2) || this.solid(ex, p.y + p.h / 2) || this.solid(ex, p.y + p.h - 2)) { p.x = Math.floor(ex / T) * T - p.w - 0.01; p.vx = 0; } }
      else if (p.vx < 0) { const ex = p.x; if (this.solid(ex, p.y + 2) || this.solid(ex, p.y + p.h / 2) || this.solid(ex, p.y + p.h - 2)) { p.x = (Math.floor(ex / T) + 1) * T + 0.01; p.vx = 0; } }
      // --- move y
      const wasGround = p.ground; p.ground = false;
      const oldBottom = p.y + p.h;
      p.y += p.vy * dt;
      if (p.vy >= 0) {
        const by = p.y + p.h;
        if (this.solid(p.x + 3, by) || this.solid(p.x + p.w - 3, by)) { p.y = Math.floor(by / T) * T - p.h; if (!wasGround && p.vy > 500) { this.hero.setScale(1.2, 0.8); this.tweens.add({ targets: this.hero, scaleX: 1, scaleY: 1, duration: 200 }); this.dust.explode(8, p.x + 15, p.y + p.h); } p.vy = 0; p.ground = true; p.coyote = 0.1; }
      } else if (this.solid(p.x + 3, p.y) || this.solid(p.x + p.w - 3, p.y)) { p.y = (Math.floor(p.y / T) + 1) * T; p.vy = 40; }
      if (!p.ground && wasGround && p.vy >= 0) p.coyote = 0.1;
      // springs
      for (const s of this.springs) {
        if (p.vy > 0 && Math.abs(p.x + 15 - s.x) < 34 && oldBottom <= s.top + 6 && p.y + p.h >= s.top) {
          p.vy = -SPRING; p.y = s.top - p.h; this.tweens.add({ targets: s, scaleY: 0.5, duration: 80, yoyo: true });
          window.FS_AUDIO && window.FS_AUDIO.sfx.boing(); this.say(this.hero, 'BOING!', 900);
        }
      }
      // fell in a pit: forgiving respawn at the checkpoint
      if (p.y > 880) {
        S.falls++; p.x = this.spawn.x; p.y = this.spawn.y - 10; p.vx = 0; p.vy = 0; p.inv = 1.2;
        this.cameras.main.flash(200, 255, 255, 255);
        this.say(this.rolf, 'Gotcha! Back to the flag.', 1600); this.say(this.mud, pick(LINES.mudFall), 1800);
      }
      // --- visuals
      const hx = p.x + p.w / 2, hy = p.y + p.h;
      this.hero.setPosition(hx, hy).setFlipX(p.face < 0);
      if (p.inv > 0) { p.inv -= dt; this.hero.setAlpha(Math.floor(p.inv * 12) % 2 ? 0.45 : 1); } else this.hero.setAlpha(1);
      let fr;
      if (p.ouch > 0) fr = 'ouch';
      else if (p.happy > 0) { p.happy -= dt; fr = 'happy'; }
      else if (!p.ground) fr = p.vy < 0 ? 'jump' : 'fall';
      else if (Math.abs(p.vx) > 30) { p.dist += Math.abs(p.vx) * dt; fr = 'run' + (Math.floor(p.dist / 34) % 4); if (Math.floor(p.dist / 68) !== this.lastStep) { this.lastStep = Math.floor(p.dist / 68); if (this.lastStep % 2 === 0) this.dust.explode(1, hx - p.face * 10, hy); } }
      else { p.idleT += dt; fr = (p.idleT % 3.2) > 3.0 ? 'idle1' : 'idle0'; }
      if (fr !== this.hFr) { this.hFr = fr; this.hero.setTexture('hero_' + fr); }
      // Rolf follows a few steps behind
      this.trail.push(hx, hy); if (this.trail.length > 36) this.trail.splice(0, 2);
      const tx = this.trail[0] - p.face * 46, ty = this.trail[1];
      const rdx = tx - this.rolf.x;
      this.rolf.x += rdx * Math.min(1, dt * 8); this.rolf.y += (ty - this.rolf.y) * Math.min(1, dt * 10);
      const rMove = Math.abs(rdx) > 6;
      const rf = p.happy > 0 ? 'happy' : rMove ? (Math.floor(time / 110) % 2 ? 'run0' : 'run1') : 'sit';
      if (rf !== this.rFr) { this.rFr = rf; this.rolf.setTexture('rolfv_' + rf); }
      if (rMove) this.rolf.setFlipX(rdx < 0);
      // --- slimes
      for (const s of this.slimes) {
        const d = s.d; if (!d.alive) continue;
        if (this.decoyT > 0 && this.decoyObj) { const dx = this.decoyObj.x - s.x; d.dir = dx < 0 ? -1 : 1; s.x += (Math.abs(dx) > 8 ? d.dir : 0) * d.sp * 0.5 * dt; if (s.x < d.x0) s.x = d.x0; if (s.x > d.x1) s.x = d.x1; }
        else s.x += d.dir * d.sp * dt; if (s.x < d.x0) { s.x = d.x0; d.dir = 1; } if (s.x > d.x1) { s.x = d.x1; d.dir = -1; }
        d.ph += dt * 4.2; const hop = Math.abs(Math.sin(d.ph)) * 34;
        s.y = d.y - hop; s.setFlipX(d.dir < 0);
        s.setScale(1 + (hop < 6 ? 0.12 : 0), 1 - (hop < 6 ? 0.1 : 0) + (hop > 28 ? 0.06 : 0));
        // contact
        const sx0 = s.x - 22, sx1 = s.x + 22, sy0 = s.y - 40, sy1 = s.y;
        if (p.x + p.w > sx0 && p.x < sx1 && p.y + p.h > sy0 && p.y < sy1) {
          if (p.vy > 60 && oldBottom <= sy0 + 18) this.stomp(s);
          else if (p.inv <= 0 && !(this.decoyT > 0)) this.hurt(s);
        }
      }
      // --- collectibles
      const box = (x, y, r) => Math.abs(hx - x) < r && Math.abs((p.y + p.h / 2) - y) < r + 14;
      for (const c of this.crates) if (c.active && box(c.x, c.y, 34)) this.getCrate(c);
      for (const c of this.cells) if (c.active && box(c.x, c.y, 32)) this.getCell(c);
      if (this.cp && !this.cp.on && hx > this.cp.x - 10) {
        this.cp.on = true; this.spawn = { x: this.cp.x - 15, y: this.cp.y - 60 }; this.cp.fl.setTint(0x7ee081);
        this.tweens.add({ targets: this.cp.tot, scaleY: 1.12, duration: 120, yoyo: true, repeat: 1 });
        window.FS_AUDIO && window.FS_AUDIO.sfx.coin(); this.say(this.cp.tot, 'TOOT TOOT! Checkpoint saved!', 1800);
      }
      if (this.shortcut && this.shortcut.active && Math.abs(hx - this.shortcut.x) < 40 && Math.abs(hy - this.shortcut.y) < 90) this.finish('gate');
      if (hx > this.gateX - 20) this.finish('gate');
      // segments stay short: after ~50 s Rolf opens a shortcut portal
      if (S.t > (this.o.maxT || 50) && !this.shortcut && !this.done) {
        const sx = Math.min(this.gateX - 200, hx + 150); let col = Math.floor(sx / T); while (col < this.cols - 1 && !this.h[col]) col++;
        this.shortcut = this.add2(this.add.image(col * T + 24, (ROWS - this.h[col]) * T, 'gate').setOrigin(0.5, 1).setScale(0.6).setDepth(3));
        this.say(this.rolf, 'Shortcut portal! Hop in!', 2600);
      }
      if (this.tut && (S.t > 9 || p.x > 900)) { const tb = this.tut; this.tut = null; this.tweens.add({ targets: tb, alpha: 0, y: 200, duration: 400, onComplete: () => tb.destroy() }); }
      for (const b of this.world) if (b.tgt) this.placeBubble(b);
      this.world = this.world.filter(o => o.active !== false || !o.tgt);
      this.drawHud();
    }
    startDecoy(ms) {
      if (!this.live || !this.p || this.done) return;
      this.endDecoy(); this.decoyT = ms / 1000;
      const near = this.slimes.filter(s => s.d.alive).sort((a, b) => Math.abs(a.x - this.p.x) - Math.abs(b.x - this.p.x))[0];
      const dx = near ? (near.d.x0 + near.d.x1) / 2 : this.p.x + 260; this.decoyY = near ? near.d.y - 130 : this.p.y - 60;
      this.decoyObj = this.add2(this.add.text(dx, this.decoyY, '🛸', { fontSize: '54px' }).setOrigin(0.5).setDepth(9).setShadow(0, 0, '#5de0ff', 18, true, true));
      this.decoyQs = this.slimes.filter(s => s.d.alive).map(s => this.add2(this.add.text(s.x, s.y - 70, '?', { fontFamily: FONT, fontSize: '34px', fontStyle: '900', color: '#5de0ff', stroke: '#1a0d29', strokeThickness: 6 }).setOrigin(0.5).setDepth(20)));
      this.decoyQs.forEach((q, i) => { q.s = this.slimes.filter(s => s.d.alive)[i]; });
      window.FS_AUDIO && window.FS_AUDIO.sfx.sparkle && window.FS_AUDIO.sfx.sparkle();
    }
    endDecoy() {
      this.decoyT = 0;
      if (this.decoyObj) { this.decoyObj.destroy(); this.decoyObj = null; }
      (this.decoyQs || []).forEach(q => q.destroy()); this.decoyQs = [];
    }
    stomp(s) {
      const p = this.p; s.d.alive = false; this.stats.stomps++;
      p.vy = -JUMPV * 0.75; p.happy = 0.5;
      window.FS_AUDIO && window.FS_AUDIO.sfx.boing();
      s.setTexture(s.d.key + 'o');
      this.spark.explode(10, s.x, s.y - 20);
      this.tweens.add({ targets: s, y: s.y - 260, angle: 360, alpha: 0, scale: 0.4, duration: 900, ease: 'Cubic.easeOut', onComplete: () => s.destroy() });
      this.floatTxt(s.x, s.y - 60, 'Sent home! +3 💎', '#9fffb0');
      this.o.onGems && this.o.onGems(3);
      this.say(this.hero, pick(LINES.stomp), 1200);
      if (Math.random() < 0.5) this.say(this.mud, pick(LINES.mudStomp), 1600);
      this.mud.setTexture('mud_shock'); this.time.delayedCall(900, () => this.mud.active && this.mud.setTexture('mud_smug'));
    }
    hurt(s) {
      const p = this.p; this.stats.hurts++;
      p.inv = 1.3; p.ouch = 0.45; p.vx = (p.x + 15 < s.x ? -1 : 1) * 420; p.vy = -520;
      this.cameras.main.shake(160, 0.006);
      window.FS_AUDIO && window.FS_AUDIO.sfx.wrong && window.FS_AUDIO.sfx.wrong();
      this.say(this.hero, pick(LINES.hurt), 1200);
      if (Math.random() < 0.6) this.say(this.mud, pick(LINES.mudHurt), 1600);
      this.o.onGems && this.o.onGems(-2);
      this.floatTxt(p.x + 15, p.y - 10, '-2 💎', '#ff9fb8');
    }
    getCrate(c) {
      const n = c.gold ? 15 : 4; this.stats.crates++; if (c.gold) this.stats.gold++;
      c.active = false; this.tweens.killTweensOf(c);
      this.tweens.add({ targets: c, scale: 1.6, alpha: 0, angle: 30, duration: 260, onComplete: () => c.destroy() });
      this.spark.explode(c.gold ? 18 : 8, c.x, c.y);
      window.FS_AUDIO && window.FS_AUDIO.sfx.coin();
      this.floatTxt(c.x, c.y - 30, (c.gold ? 'GOLD CRATE! +' : '+') + n + ' 💎', c.gold ? '#ffcf4a' : '#ffd65c');
      this.o.onGems && this.o.onGems(n);
      if (c.gold || Math.random() < 0.35) this.say(this.hero, c.gold ? 'GOLDEN crate! WOW!' : pick(LINES.crate), 1000);
      this.p.happy = 0.35;
    }
    getCell(c) {
      c.active = false; this.stats.cells++;
      const [n, d] = c.fr; this.cellSum += n / d;
      [c, c.lab, c.gl].forEach(o => { this.tweens.killTweensOf(o); this.tweens.add({ targets: o, y: o.y - 40, alpha: 0, duration: 300, onComplete: () => o.destroy() }); });
      window.FS_AUDIO && window.FS_AUDIO.sfx.zap && window.FS_AUDIO.sfx.zap();
      this.spark.explode(10, c.x, c.y);
      const got = this.cellFr.filter((f, i) => !this.cells[i].active);
      const sumTxt = got.map(f => f[0] + '/' + f[1]).join(' + ');
      if (this.stats.cells === 3) {
        this.floatTxt(c.x, c.y - 40, 'FULL POWER! ' + sumTxt + ' = 1', '#ffcf4a');
        this.say(this.hero, sumTxt + ' = 1 whole. FULL POWER!', 2600);
        this.cameras.main.flash(250, 255, 230, 120);
      } else { this.floatTxt(c.x, c.y - 40, '+' + n + '/' + d + ' power', '#59ffb0'); this.say(this.hero, 'Power cell! ' + sumTxt, 1500); }
    }
    finish(why) {
      if (this.done) return; this.done = true; this.live = false;
      const p = this.p; p.happy = 2; this.hero.setTexture('hero_happy'); this.rolf.setTexture('rolfv_happy');
      if (why !== 'skip') { window.FS_AUDIO && window.FS_AUDIO.sfx.fanfare && window.FS_AUDIO.sfx.fanfare(); this.say(this.hero, 'Siege camp! Load the catapult!', 1400); this.spark.explode(24, this.hero.x, this.hero.y - 60); }
      const out = Object.assign({ why, full: this.stats.cells === 3 }, this.stats);
      this.time.delayedCall(why === 'skip' ? 0 : 1100, () => { this.cameras.main.fadeOut(why === 'skip' ? 1 : 260, 26, 13, 41); this.time.delayedCall(why === 'skip' ? 10 : 280, () => { const r = this.res; this.res = null; r && r(out); }); });
    }
    warp() { if (this.p && this.live) { this.p.x = this.gateX - 160; this.p.y = (ROWS - this.h[Math.floor((this.gateX - 160) / T)]) * T - 70; this.p.vy = 0; } }
  }

  window.addEventListener('pq:decoy', e => { const R = window.RUNNER; if (R && R.live && R.startDecoy) R.startDecoy((e.detail && e.detail.ms) || 8000); });

  window.FS_RUN = { Run, makeCharTextures, drawMud, drawHero, HERO_POSES };
})();
