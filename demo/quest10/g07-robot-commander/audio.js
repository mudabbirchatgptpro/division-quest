/* Robot Commander synth: WebAudio sfx + a chiptune factory loop. No files. */
(function () {
  let ctx = null, master = null, musicGain = null, sfxGain = null, timer = null;
  let muted = false;
  try { muted = localStorage.getItem('pq10:g07:muted') === '1'; } catch (e) {}
  const A = {};

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.22; musicGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.55; sfxGain.connect(master);
    return true;
  }
  A.unlock = function () { if (!ensure()) return; if (ctx.state === 'suspended') ctx.resume(); };
  A.isMuted = () => muted;
  A.toggleMute = function () {
    muted = !muted;
    try { localStorage.setItem('pq10:g07:muted', muted ? '1' : '0'); } catch (e) {}
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.03);
    return muted;
  };

  function tone(freq, dur, type, vol, when, dest, slideTo) {
    if (!ctx) return;
    const t = (when || ctx.currentTime);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxGain);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, when, hp) {
    if (!ctx) return;
    const t = when || ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800;
    const g = ctx.createGain(); g.gain.value = vol || 0.2;
    src.connect(f); f.connect(g); g.connect(sfxGain); src.start(t);
  }
  const N = (n) => 440 * Math.pow(2, (n - 69) / 12);

  A.sfx = function (name, arg) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    switch (name) {
      case 'click': tone(1200, 0.05, 'square', 0.12); break;
      case 'hover': tone(1800, 0.025, 'sine', 0.05); break;
      case 'type': tone(2400 + Math.random() * 600, 0.02, 'square', 0.04); break;
      case 'correct': [72, 76, 79, 84].forEach((n, i) => tone(N(n), 0.16, 'square', 0.18, t + i * 0.06)); tone(N(96), 0.3, 'sine', 0.12, t + 0.24); break;
      case 'wrong': tone(180, 0.28, 'sawtooth', 0.22, t, null, 90); tone(120, 0.3, 'square', 0.12, t + 0.05); break;
      case 'glitch': for (let i = 0; i < 6; i++) tone(200 + Math.random() * 1600, 0.04, 'square', 0.08, t + i * 0.045); break;
      case 'laser': tone(2400, 0.35, 'sawtooth', 0.16, t, null, 180); noise(0.25, 0.12, t + 0.05, 2000); break;
      case 'zap': tone(900, 0.2, 'sawtooth', 0.2, t, null, 60); noise(0.3, 0.25, t, 400); break;
      case 'bossHit': noise(0.35, 0.35, t, 200); tone(80, 0.4, 'sine', 0.5, t, null, 40); tone(N(84), 0.1, 'square', 0.12, t + 0.05); break;
      case 'loot': {
        const tiers = { common: [76, 79], rare: [76, 79, 83], epic: [74, 78, 81, 86], legendary: [72, 76, 79, 84, 88, 91] };
        (tiers[arg] || tiers.common).forEach((n, i) => tone(N(n), 0.22, 'triangle', 0.2, t + i * 0.07));
        if (arg === 'legendary') tone(N(96), 0.8, 'sine', 0.15, t + 0.45);
        break;
      }
      case 'card': [67, 71, 74, 79].forEach((n, i) => tone(N(n), 0.2, 'triangle', 0.16, t + i * 0.08)); break;
      case 'powerup': for (let i = 0; i < 8; i++) tone(N(60 + i * 3), 0.1, 'square', 0.12, t + i * 0.04); break;
      case 'stomp': tone(70, 0.35, 'sine', 0.5, t, null, 35); noise(0.2, 0.2, t, 100); break;
      case 'boot': for (let i = 0; i < 5; i++) tone(N(55 + i * 7), 0.14, 'square', 0.14, t + i * 0.09); break;
      case 'coin': tone(N(88), 0.06, 'square', 0.12, t); tone(N(95), 0.14, 'square', 0.12, t + 0.06); break;
      case 'win': [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => tone(N(n), 0.22, 'square', 0.16, t + i * 0.11)); break;
      case 'jump': tone(N(67), 0.14, 'square', 0.1, t, null, N(79)); break;
      case 'land': tone(110, 0.08, 'sine', 0.22, t, null, 60); break;
      case 'push': noise(0.12, 0.12, t, 300); tone(90, 0.1, 'square', 0.08, t); break;
      case 'disco': [84, 88, 91, 96, 91, 88].forEach((n, i) => tone(N(n), 0.12, 'triangle', 0.16, t + i * 0.08)); break;
    }
  };

  // ---- music: 4-bar loop, robot arpeggio in D minor-ish, 116 bpm ----
  let step = 0, nextT = 0, mode = 'calm';
  const BPM = 116, S16 = 60 / BPM / 4;
  const bassCalm = [38, 0, 38, 0, 41, 0, 38, 0, 36, 0, 36, 0, 43, 0, 41, 0];
  const bassBoss = [38, 38, 0, 38, 41, 41, 0, 41, 36, 36, 0, 36, 44, 43, 41, 40];
  const arp = [[62, 65, 69, 74], [62, 65, 69, 72], [60, 64, 67, 72], [67, 70, 74, 79]];
  function schedule() {
    while (nextT < ctx.currentTime + 0.12) {
      const bar = Math.floor(step / 16) % 4, s = step % 16;
      const bass = mode === 'boss' ? bassBoss : bassCalm;
      const b = bass[s];
      if (b) tone(N(b), S16 * 1.6, 'square', mode === 'boss' ? 0.32 : 0.24, nextT, musicGain);
      if (s % 2 === 0) { const ch = arp[bar]; tone(N(ch[(s / 2) % 4] + 12), S16 * 1.2, 'triangle', 0.14, nextT, musicGain); }
      if (s % 4 === 0) { // kick-ish
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.setValueAtTime(140, nextT); o.frequency.exponentialRampToValueAtTime(40, nextT + 0.12);
        g.gain.setValueAtTime(0.5, nextT); g.gain.exponentialRampToValueAtTime(0.001, nextT + 0.14);
        o.connect(g); g.connect(musicGain); o.start(nextT); o.stop(nextT + 0.16);
      }
      if (s % 4 === 2) { // hat
        const len = Math.floor(ctx.sampleRate * 0.03), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource(); src.buffer = buf; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
        const g = ctx.createGain(); g.gain.value = 0.18; src.connect(f); f.connect(g); g.connect(musicGain); src.start(nextT);
      }
      // signature motif: "beep-boop-BEEP" every 2 bars
      if (step % 32 === 28) { tone(N(81), 0.08, 'square', 0.1, nextT, musicGain); tone(N(74), 0.08, 'square', 0.1, nextT + S16, musicGain); tone(N(86), 0.16, 'square', 0.1, nextT + S16 * 2, musicGain); }
      nextT += S16; step++;
    }
  }
  A.music = function (m) {
    if (!ensure()) return;
    mode = m || 'calm';
    if (timer) return;
    nextT = ctx.currentTime + 0.05;
    timer = setInterval(schedule, 40);
  };
  A.stopMusic = function () { if (timer) { clearInterval(timer); timer = null; } };
  window.RC_AUDIO = A;
})();
