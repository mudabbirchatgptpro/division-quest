/* Castaway Craft: WebAudio synth. Steel-drum island motif, storm variant, SFX. */
(function (root) {
'use strict';
let ctx = null, master, music, sfx, noiseBuf, timer = null, nextT = 0, step = 0, mode = 'island', muted = false;
try { muted = localStorage.getItem('pq10:g05:muted') === '1'; } catch (e) {}

function init() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.85; master.connect(ctx.destination);
  music = ctx.createGain(); music.gain.value = 0.2; music.connect(master);
  sfx = ctx.createGain(); sfx.gain.value = 0.55; sfx.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  startMusic();
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function pan(f, t, dur, vol, dest) { // steel drum-ish: fundamental + bright partials
  [[1, 1], [2, 0.45], [3.01, 0.18]].forEach(([r, a]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f * r;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * a, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * (r === 1 ? 1 : 0.5));
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  });
}
function tone(f, t, dur, type, vol, dest, f2) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || sfx); o.start(t); o.stop(t + dur + 0.05);
}
function noise(t, dur, vol, freq, q, dest, type) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest || sfx); s.start(t); s.stop(t + dur + 0.05);
}

/* Music: 16-step bars, 4 bars. Island = C major pentatonic calypso; storm = A minor, low and tense. */
const ISL = {
  bpm: 108,
  mel: [76, null, 79, 81, null, 79, 76, null, 74, null, 76, 79, null, 76, 72, null,
        72, null, 74, 76, null, 79, 81, null, 84, null, 81, 79, null, 76, 79, null,
        76, null, 79, 81, null, 79, 76, null, 74, null, 72, 74, null, 76, 74, null,
        72, null, 76, 79, null, 81, 79, 76, 74, null, 72, null, 67, null, 72, null],
  bass: [48, 45, 41, 43]
};
const STORM = {
  bpm: 132,
  mel: [69, null, null, 72, null, 71, null, 69, 64, null, null, 67, null, 69, null, null,
        69, null, null, 72, null, 74, null, 76, 77, null, 76, null, 74, null, 72, null,
        69, null, null, 72, null, 71, null, 69, 64, null, null, 67, null, 64, null, null,
        65, null, 67, null, 69, null, 71, null, 72, null, 71, null, 68, null, 64, null],
  bass: [45, 41, 43, 40]
};
function startMusic() {
  if (timer) return;
  nextT = ctx.currentTime + 0.1;
  timer = setInterval(sched, 25);
}
function sched() {
  if (!ctx) return;
  const P = mode === 'storm' ? STORM : ISL, dt = 60 / P.bpm / 4;
  while (nextT < ctx.currentTime + 0.15) {
    const s = step % 64, bar = Math.floor(s / 16);
    const night = mode === 'night';
    const m = P.mel[s];
    if (m && !(night && s % 4 === 2)) pan(mtof(m), nextT, mode === 'storm' ? 0.35 : 0.5, night ? 0.13 : 0.2, music);
    if (s % 4 === 0) tone(mtof(P.bass[bar] - 12 + (s % 8 === 4 ? 7 : 0)), nextT, 0.32, 'triangle', 0.35, music);
    if (!night && s % 2 === 1) noise(nextT, 0.05, 0.07, 7000, 0.8, music, 'highpass');
    if (mode === 'storm' && s % 16 === 0) noise(nextT, 1.6, 0.2, 120, 0.7, music, 'lowpass');
    nextT += dt; step++;
  }
}

const SFX = {
  click() { tone(900, ctx.currentTime, 0.06, 'triangle', 0.25); },
  hover() { tone(1400, ctx.currentTime, 0.03, 'sine', 0.06); },
  correct() { const t = ctx.currentTime; [72, 76, 79, 84].forEach((m, i) => pan(mtof(m), t + i * 0.07, 0.4, 0.35, sfx)); },
  wrong() { const t = ctx.currentTime; tone(330, t, 0.18, 'triangle', 0.25); tone(262, t + 0.14, 0.3, 'triangle', 0.22); },
  cross() { const t = ctx.currentTime; noise(t, 0.18, 0.4, 2500, 2); noise(t + 0.1, 0.16, 0.35, 3200, 2); },
  coin() { const t = ctx.currentTime; tone(1318, t, 0.08, 'square', 0.08); tone(1760, t + 0.07, 0.18, 'square', 0.08); },
  loot(r) { const t = ctx.currentTime, n = [3, 4, 6, 9][r] || 3;
    for (let i = 0; i < n; i++) pan(mtof(84 + [0, 4, 7, 12, 16, 19, 24, 28, 31][i]), t + i * 0.06, 0.5, 0.22, sfx); },
  build() { const t = ctx.currentTime; tone(110, t, 0.35, 'sine', 0.6, sfx, 50); noise(t, 0.3, 0.4, 400, 0.8);
    [60, 64, 67, 72, 76].forEach((m, i) => pan(mtof(m + 12), t + 0.15 + i * 0.06, 0.6, 0.25, sfx)); },
  zap() { const t = ctx.currentTime; tone(300, t, 0.35, 'sawtooth', 0.15, sfx, 2400); pan(mtof(88), t + 0.2, 0.5, 0.3, sfx); },
  thunder() { const t = ctx.currentTime; noise(t, 1.8, 0.9, 90, 0.5, sfx, 'lowpass'); noise(t, 0.25, 0.5, 1200, 0.5); },
  meow() { const t = ctx.currentTime; const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(820, t + 0.12); o.frequency.linearRampToValueAtTime(480, t + 0.45);
    f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(f); f.connect(g); g.connect(sfx); o.start(t); o.stop(t + 0.55); },
  whoosh() { noise(ctx.currentTime, 0.5, 0.35, 900, 0.6); },
  fanfare() { const t = ctx.currentTime; [[72, 0], [76, 0.12], [79, 0.24], [84, 0.36], [79, 0.6], [84, 0.72]].forEach(([m, d]) => pan(mtof(m), t + d, 0.7, 0.35, sfx)); },
  step() { noise(ctx.currentTime, 0.04, 0.12, 1800, 1.5); },
  jump() { tone(380, ctx.currentTime, 0.18, 'square', 0.07, sfx, 760); },
  chop() { const t = ctx.currentTime; noise(t, 0.08, 0.5, 700, 1.2); tone(160, t, 0.08, 'triangle', 0.3); },
  pop() { const t = ctx.currentTime; tone(660, t, 0.07, 'square', 0.08, sfx, 990); pan(mtof(91), t + 0.05, 0.3, 0.2, sfx); },
  pinch() { const t = ctx.currentTime; tone(1200, t, 0.06, 'square', 0.1); tone(900, t + 0.07, 0.12, 'square', 0.1); noise(t, 0.12, 0.3, 3000, 2); },
  splash() { const t = ctx.currentTime; noise(t, 0.7, 0.55, 1200, 0.5); noise(t + 0.1, 0.5, 0.3, 500, 0.7); },
  bet() { const t = ctx.currentTime; [0, 0.08, 0.16].forEach((d, i) => tone(600 + i * 200, t + d, 0.1, 'square', 0.07)); }
};

root.Sound = {
  init,
  play(name, a) { if (!ctx || muted) return; try { SFX[name] && SFX[name](a); } catch (e) {} },
  setMode(m) { mode = m; },
  toggleMute() { muted = !muted; try { localStorage.setItem('pq10:g05:muted', muted ? '1' : '0'); } catch (e) {}
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.05); return muted; },
  get muted() { return muted; }
};
})(window);
