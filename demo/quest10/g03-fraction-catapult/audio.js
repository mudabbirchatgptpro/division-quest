/* FRACTION SIEGE: synthesized sound effects + jig music loop (WebAudio, no files). */
(function () {
  'use strict';
  let ctx = null, master = null, musicGain = null, sfxGain = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('pq10:g03:mute') === '1'; } catch (e) { /* ignore */ }
  let musicTimer = null, musicMode = 'field', step = 0, nextTime = 0;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.22; musicGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.7; sfxGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function tone(freq, t, dur, type, vol, dest, slideTo) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(t, dur, f0, f1, vol, q) {
    if (!ctx) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q || 1.2;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol || 0.4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t); s.stop(t + dur + 0.05);
  }
  const now = () => (ctx ? ctx.currentTime : 0);

  const SFX = {
    click() { const t = now(); tone(880, t, 0.06, 'triangle', 0.15); },
    hover() { const t = now(); tone(1320, t, 0.035, 'sine', 0.05); },
    type() { const t = now(); tone(1200 + Math.random() * 200, t, 0.03, 'square', 0.04); },
    creak() { const t = now(); tone(140, t, 0.25, 'sawtooth', 0.06, null, 90); },
    launch() { const t = now(); noise(t, 0.45, 300, 2400, 0.35, 0.8); tone(220, t, 0.3, 'triangle', 0.12, null, 660); },
    thud() { const t = now(); tone(120, t, 0.35, 'sine', 0.6, null, 40); noise(t, 0.2, 800, 200, 0.4, 0.7); },
    crash() { const t = now(); noise(t, 0.5, 1600, 300, 0.5, 0.5); tone(90, t, 0.4, 'sine', 0.5, null, 35); },
    home() { const t = now(); tone(400, t, 0.5, 'sine', 0.2, null, 1400); tone(600, t + 0.05, 0.45, 'triangle', 0.08, null, 1800); },
    boing() { const t = now(); tone(300, t, 0.35, 'sine', 0.35, null, 600); tone(600, t + 0.12, 0.25, 'sine', 0.15, null, 300); },
    correct() { const t = now(); [72, 76, 79, 84].forEach((m, i) => tone(mtof(m), t + i * 0.07, 0.25, 'triangle', 0.22)); },
    wrong() { const t = now(); tone(311, t, 0.22, 'square', 0.12, null, 260); tone(233, t + 0.18, 0.35, 'square', 0.12, null, 180); },
    coin() { const t = now(); tone(1318, t, 0.08, 'square', 0.08); tone(1976, t + 0.07, 0.18, 'square', 0.08); },
    loot(r) {
      const t = now(); const seqs = { common: [76, 79], rare: [76, 79, 83], epic: [72, 76, 79, 84, 88], legendary: [72, 76, 79, 84, 88, 91, 96] };
      (seqs[r] || seqs.common).forEach((m, i) => { tone(mtof(m), t + i * 0.08, 0.3, 'triangle', 0.2); tone(mtof(m + 12), t + i * 0.08, 0.2, 'sine', 0.06); });
    },
    card() { const t = now(); [67, 71, 74, 79].forEach((m, i) => tone(mtof(m), t + i * 0.05, 0.4, 'sine', 0.15)); },
    fanfare() {
      const t = now(); const mel = [[67, 0], [72, 0.15], [76, 0.3], [79, 0.45], [76, 0.65], [79, 0.8], [84, 0.95]];
      mel.forEach(([m, o]) => { tone(mtof(m), t + o, 0.4, 'square', 0.1); tone(mtof(m - 12), t + o, 0.4, 'triangle', 0.15); });
    },
    rumble() { const t = now(); noise(t, 1.2, 200, 60, 0.5, 0.6); tone(55, t, 1.2, 'sawtooth', 0.12, null, 40); },
    zap() { const t = now(); noise(t, 0.25, 4000, 800, 0.3, 3); tone(1500, t, 0.2, 'sawtooth', 0.08, null, 200); },
    sparkle() { const t = now(); for (let i = 0; i < 8; i++) tone(mtof(84 + Math.floor(Math.random() * 12)), t + i * 0.05, 0.2, 'sine', 0.08); }
  };

  // ---- music: a bouncy jig (6/8 feel) in D major; boss mode = D minor, faster ----
  const PATTERNS = {
    field: {
      bpm: 132,
      chords: [[50, 62, 66, 69], [47, 59, 62, 66], [43, 55, 59, 62], [45, 57, 61, 64]],
      mel: [74, null, 76, 78, null, 76, 74, null, 71, 69, null, 71, 74, null, null, 78, null, 79, 81, null, 79, 78, null, 76, 74, null, 76, 78, null, null, null, null]
    },
    boss: {
      bpm: 150,
      chords: [[50, 62, 65, 69], [46, 58, 62, 65], [48, 60, 64, 67], [45, 57, 61, 64]],
      mel: [74, 74, null, 77, null, 74, 81, null, 79, 77, null, 76, 74, null, 73, null, 74, 74, null, 77, null, 79, 81, null, 82, 81, null, 79, 77, null, 76, null]
    },
    calm: {
      bpm: 96,
      chords: [[50, 62, 66, 69], [55, 59, 62, 67], [47, 59, 62, 66], [45, 57, 61, 64]],
      mel: [78, null, null, 76, null, null, 74, null, null, 76, null, null, 78, null, null, null, 81, null, null, 79, null, null, 78, null, null, 76, null, null, 74, null, null, null]
    }
  };
  function schedule() {
    if (!ctx) return;
    const P = PATTERNS[musicMode];
    const stepDur = 60 / P.bpm / 2; // eighth notes
    while (nextTime < ctx.currentTime + 0.2) {
      const s = step % 32, bar = Math.floor(step / 8) % 4;
      const ch = P.chords[bar];
      if (s % 8 === 0) tone(mtof(ch[0] - 12), nextTime, stepDur * 3.5, 'triangle', 0.5, musicGain);
      if (s % 8 === 4) tone(mtof(ch[0]), nextTime, stepDur * 1.5, 'triangle', 0.3, musicGain);
      if (s % 2 === 1) { const n = ch[1 + ((step >> 1) % 3)]; tone(mtof(n), nextTime, stepDur * 0.9, 'sine', 0.12, musicGain); }
      const m = P.mel[s];
      if (m) { tone(mtof(m), nextTime, stepDur * 1.6, 'square', 0.07, musicGain); tone(mtof(m), nextTime, stepDur * 1.8, 'triangle', 0.14, musicGain); }
      if (s % 4 === 2) { const sb = ctx.createBufferSource(); sb.buffer = noiseBuf; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; const g = ctx.createGain(); g.gain.setValueAtTime(0.08, nextTime); g.gain.exponentialRampToValueAtTime(0.0001, nextTime + 0.05); sb.connect(hp); hp.connect(g); g.connect(musicGain); sb.start(nextTime); sb.stop(nextTime + 0.06); }
      nextTime += stepDur; step++;
    }
  }
  const Audio = {
    init,
    sfx: new Proxy(SFX, { get: (o, k) => (...a) => { try { if (ctx && !muted) o[k](...a); } catch (e) { /* ignore */ } } }),
    music(mode) {
      init(); if (!ctx) return;
      if (mode) musicMode = mode;
      if (!musicTimer) { nextTime = ctx.currentTime + 0.1; musicTimer = setInterval(schedule, 50); }
    },
    stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } },
    toggleMute() {
      muted = !muted;
      try { localStorage.setItem('pq10:g03:mute', muted ? '1' : '0'); } catch (e) { /* ignore */ }
      if (master) master.gain.value = muted ? 0 : 0.8;
      return muted;
    },
    isMuted: () => muted
  };
  window.FS_AUDIO = Audio;
})();
