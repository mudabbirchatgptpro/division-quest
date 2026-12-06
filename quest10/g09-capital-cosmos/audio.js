// CAPITAL COSMOS synth audio: WebAudio only, no files.
(function () {
  let ctx = null, master = null, musicGain = null, sfxGain = null, delay = null;
  let muted = false;
  try { muted = localStorage.getItem('pq10:g09:muted') === '1'; } catch (e) {}
  let musicOn = false, mode = 'cruise', step = 0, nextT = 0, timer = null;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.55; sfxGain.connect(master);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.22; musicGain.connect(master);
    delay = ctx.createDelay(); delay.delayTime.value = 0.27;
    const fb = ctx.createGain(); fb.gain.value = 0.38; const dl = ctx.createGain(); dl.gain.value = 0.35;
    delay.connect(fb); fb.connect(delay); delay.connect(dl); dl.connect(musicGain);
  }
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  function tone(freq, t, dur, type, vol, dest, glideTo) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxGain); o.start(t); o.stop(t + dur + 0.05);
    return g;
  }
  function noise(t, dur, vol, fFrom, fTo, q) {
    const len = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q || 1;
    f.frequency.setValueAtTime(fFrom, t); f.frequency.exponentialRampToValueAtTime(fTo, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t);
  }

  const SFX = {
    hover() { const t = ctx.currentTime; tone(1800, t, 0.04, 'sine', 0.05); },
    click() { const t = ctx.currentTime; tone(900, t, 0.06, 'square', 0.06, null, 1400); },
    laser() { const t = ctx.currentTime; tone(1600, t, 0.22, 'sawtooth', 0.12, null, 180); tone(2400, t, 0.12, 'square', 0.05, null, 400); },
    lock() { const t = ctx.currentTime; tone(660, t, 0.08, 'square', 0.08); tone(990, t + 0.07, 0.12, 'square', 0.08); },
    boom() { const t = ctx.currentTime; noise(t, 0.5, 0.6, 1800, 60, 0.7); tone(120, t, 0.4, 'sine', 0.35, null, 40); },
    correct(c) { const t = ctx.currentTime; const base = 74 + Math.min(c || 0, 8); [0, 4, 7, 12].forEach((s, i) => tone(hz(base + s), t + i * 0.06, 0.25, 'triangle', 0.16)); },
    wrong() { const t = ctx.currentTime; tone(180, t, 0.35, 'sawtooth', 0.14, null, 90); tone(186, t, 0.35, 'sawtooth', 0.1, null, 95); },
    whoosh() { const t = ctx.currentTime; noise(t, 0.6, 0.25, 300, 3000, 2); },
    loot(r) { const t = ctx.currentTime; const n = { common: 3, rare: 4, epic: 6, legendary: 9 }[r] || 3;
      for (let i = 0; i < n; i++) tone(hz(84 + [0, 3, 7, 10, 12, 15, 19, 22, 24][i]), t + i * 0.07, 0.3, 'sine', 0.12); },
    combo(c) { const t = ctx.currentTime; tone(hz(72 + c), t, 0.15, 'square', 0.07, null, hz(84 + c)); },
    shield() { const t = ctx.currentTime; tone(300, t, 0.5, 'sine', 0.2, null, 900); },
    warp() { const t = ctx.currentTime; tone(80, t, 1.6, 'sawtooth', 0.15, null, 1800); noise(t, 1.6, 0.3, 200, 6000, 3); },
    boss() { const t = ctx.currentTime; [0, 0.35, 0.7].forEach(d => tone(hz(38), t + d, 0.3, 'sawtooth', 0.25, null, hz(36))); },
    fanfare() { const t = ctx.currentTime; [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => tone(hz(m), t + i * 0.1, 0.5, 'triangle', 0.15)); },
    type() { const t = ctx.currentTime; tone(1200 + Math.random() * 300, t, 0.03, 'square', 0.03); },
  };

  // Music: D dorian "space cruise" arp + bass; boss mode is faster and darker.
  const PAT = {
    cruise: { bpm: 104, bass: [38, 38, 41, 41, 43, 43, 36, 40], arp: [62, 69, 74, 72, 65, 69, 72, 76, 67, 71, 74, 79, 64, 67, 72, 71] },
    boss: { bpm: 138, bass: [38, 38, 39, 39, 36, 36, 37, 37], arp: [62, 65, 69, 68, 63, 66, 70, 68, 60, 63, 67, 66, 61, 64, 68, 70] },
  };
  function schedule() {
    const p = PAT[mode], sp = 60 / p.bpm / 2; // eighth notes
    while (nextT < ctx.currentTime + 0.15) {
      const i = step % 16;
      const a = tone(hz(p.arp[i]), nextT, sp * 0.9, 'triangle', 0.09, musicGain); a.connect(delay);
      if (i % 2 === 0) tone(hz(p.bass[(step >> 2) % 8]), nextT, sp * 1.8, 'sawtooth', 0.07, musicGain);
      if (mode === 'boss' && i % 4 === 0) noise(nextT, 0.12, 0.12, 120, 60, 0.5);
      if (i % 4 === 2) { // hat
        const len = Math.floor(ctx.sampleRate * 0.04), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / len);
        const s = ctx.createBufferSource(); s.buffer = buf; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
        const g = ctx.createGain(); g.gain.value = 0.05; s.connect(f); f.connect(g); g.connect(musicGain); s.start(nextT);
      }
      nextT += sp; step++;
    }
  }

  window.Sound = {
    init,
    play(name, arg) { try { init(); if (!ctx || muted) return; SFX[name] && SFX[name](arg); } catch (e) {} },
    music(m) { try { init(); if (!ctx) return; mode = m || 'cruise'; if (!musicOn) { musicOn = true; nextT = ctx.currentTime + 0.1; timer = setInterval(schedule, 40); } } catch (e) {} },
    stopMusic() { musicOn = false; clearInterval(timer); },
    toggleMute() { muted = !muted; try { localStorage.setItem('pq10:g09:muted', muted ? '1' : '0'); } catch (e) {} if (master) master.gain.value = muted ? 0 : 0.8; return muted; },
    get muted() { return muted; },
  };
})();
