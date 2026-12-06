// VAULT HEIST audio: synthesized spy-heist music loop + SFX (WebAudio only, no files).
let ctx = null, master = null, musicBus = null, sfxBus = null, muted = false;
let musicTimer = null, step = 0, nextT = 0, mode = 'heist';
try { muted = localStorage.getItem('pq10:g01:muted') === '1'; } catch (e) {}

function init() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(comp);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.75; sfxBus.connect(comp);
  return true;
}
export function unlock() { if (!init()) return; if (ctx.state === 'suspended') ctx.resume(); }
export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted; try { localStorage.setItem('pq10:g01:muted', muted ? '1' : '0'); } catch (e) {}
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.05);
  return muted;
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

function tone(f, t, dur, type = 'sine', vol = 0.3, bus = sfxBus, glideTo = null, attack = 0.005) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(t, dur, vol = 0.2, hp = 6000, bus = sfxBus, lp = null) {
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = s.connect(f); if (lp) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; node = f.connect(l); }
  node.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

// ---------- music: sneaky D-minor spy loop (heist) / driving loop (boss) ----------
// Bass motif: D . D F | G . Ab G  (the "safecracker walk")
const BASS_H = [38, null, 38, 41, 43, null, 44, 43, 38, null, 38, 41, 36, null, 37, 38];
const BASS_B = [38, 38, 50, 38, 41, 41, 53, 41, 36, 36, 48, 36, 37, 37, 49, 37];
const VIBE = { 0: 74, 3: 77, 6: 81, 7: 80, 32: 74, 35: 77, 38: 83, 39: 81 };
function schedule() {
  const spb = 60 / (mode === 'boss' ? 128 : 100) / 2; // eighth notes
  while (nextT < ctx.currentTime + 0.15) {
    const i = step % 16, bar64 = step % 64;
    const bass = (mode === 'boss' ? BASS_B : BASS_H)[i];
    if (bass) tone(hz(bass), nextT, spb * 0.9, mode === 'boss' ? 'sawtooth' : 'triangle', mode === 'boss' ? 0.16 : 0.32, musicBus);
    noise(nextT, i % 2 ? 0.03 : 0.05, i % 4 === 2 ? 0.09 : 0.04, 7000, musicBus);
    if (mode === 'boss' && i % 4 === 0) tone(110, nextT, 0.18, 'sine', 0.5, musicBus, 40);
    if (mode !== 'boss' && i % 8 === 4) noise(nextT, 0.12, 0.08, 1500, musicBus, 4000);
    if (mode === 'boss' && i % 8 === 4) noise(nextT, 0.15, 0.12, 1200, musicBus, 5000);
    const v = VIBE[bar64]; if (v) { tone(hz(v), nextT, 0.6, 'sine', 0.09, musicBus); tone(hz(v + 12), nextT, 0.3, 'sine', 0.025, musicBus); }
    nextT += spb; step++;
  }
}
export function music(m) {
  if (!init()) return; mode = m || 'heist';
  if (musicTimer) return;
  nextT = ctx.currentTime + 0.05; step = 0; musicTimer = setInterval(schedule, 30);
}
export function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }

// ---------- SFX ----------
export const sfx = {
  click() { if (!ctx) return; const t = ctx.currentTime; tone(1400, t, 0.05, 'square', 0.06); },
  hover() { if (!ctx) return; tone(2200, ctx.currentTime, 0.03, 'sine', 0.025); },
  lever() { if (!ctx) return; const t = ctx.currentTime; tone(160, t, 0.18, 'square', 0.18, sfxBus, 60); noise(t, 0.12, 0.2, 800); tone(900, t + 0.12, 0.05, 'square', 0.08); },
  tick() { if (!ctx) return; const t = ctx.currentTime; noise(t, 0.03, 0.25, 3000); tone(2600, t, 0.03, 'square', 0.05); },
  key() { if (!ctx) return; tone(900 + Math.random() * 200, ctx.currentTime, 0.04, 'triangle', 0.08); },
  good() { if (!ctx) return; const t = ctx.currentTime; [72, 76, 79, 84].forEach((n, i) => tone(hz(n), t + i * 0.06, 0.25, 'triangle', 0.18)); },
  great() { if (!ctx) return; const t = ctx.currentTime; [72, 76, 79, 84, 88, 91].forEach((n, i) => tone(hz(n), t + i * 0.05, 0.35, 'square', 0.08)); noise(t + 0.3, 0.4, 0.06, 8000); },
  wrong() { if (!ctx) return; const t = ctx.currentTime; tone(220, t, 0.35, 'sawtooth', 0.18, sfxBus, 90); tone(233, t, 0.35, 'sawtooth', 0.12, sfxBus, 95); },
  alarm() { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 4; i++) tone(660, t + i * 0.32, 0.3, 'square', 0.1, sfxBus, 990); },
  vault() { if (!ctx) return; const t = ctx.currentTime; tone(60, t, 1.2, 'sawtooth', 0.25, sfxBus, 30); noise(t, 0.9, 0.18, 200, sfxBus, 900);
    [60, 67, 72, 76, 79, 84].forEach((n, i) => tone(hz(n), t + 0.45 + i * 0.07, 0.6, 'sine', 0.14)); },
  coin() { if (!ctx) return; const t = ctx.currentTime; tone(hz(88), t, 0.08, 'square', 0.07); tone(hz(95), t + 0.07, 0.25, 'square', 0.07); },
  loot(r) { if (!ctx) return; const t = ctx.currentTime; const n = { common: 3, rare: 5, epic: 7, legendary: 10 }[r] || 3;
    for (let i = 0; i < n; i++) tone(hz(76 + i * 3), t + i * 0.07, 0.3, 'sine', 0.12); if (r === 'legendary' || r === 'epic') noise(t, 1.0, 0.08, 9000); },
  whoosh() { if (!ctx) return; const t = ctx.currentTime; noise(t, 0.45, 0.25, 400, sfxBus, 3000); },
  zap() { if (!ctx) return; const t = ctx.currentTime; tone(1800, t, 0.25, 'sawtooth', 0.12, sfxBus, 120); noise(t, 0.2, 0.15, 2000); },
  boss() { if (!ctx) return; const t = ctx.currentTime; tone(55, t, 2.2, 'sawtooth', 0.3, sfxBus, 41); tone(82, t + 0.4, 1.8, 'square', 0.12, sfxBus, 61); noise(t, 1.5, 0.15, 100, sfxBus, 600); },
  secret() { if (!ctx) return; const t = ctx.currentTime; [74, 77, 81, 86, 89, 93].forEach((n, i) => tone(hz(n), t + i * 0.11, 0.8, 'sine', 0.13)); },
  bet() { if (!ctx) return; const t = ctx.currentTime; [67, 71, 74].forEach((n, i) => tone(hz(n), t + i * 0.05, 0.2, 'square', 0.07)); },
  jump() { if (!ctx) return; const t = ctx.currentTime; tone(320, t, 0.16, 'square', 0.07, sfxBus, 760); },
  land() { if (!ctx) return; noise(ctx.currentTime, 0.08, 0.18, 500); },
  step() { if (!ctx) return; noise(ctx.currentTime, 0.03, 0.05, 1400); },
  spotted() { if (!ctx) return; const t = ctx.currentTime; tone(1320, t, 0.12, 'square', 0.1); tone(990, t + 0.13, 0.22, 'square', 0.1); },
  checkpoint() { if (!ctx) return; const t = ctx.currentTime; [79, 83, 86].forEach((n, i) => tone(hz(n), t + i * 0.06, 0.2, 'triangle', 0.12)); },
  poof() { if (!ctx) return; noise(ctx.currentTime, 0.3, 0.2, 900, sfxBus, 200); },
  meow() { if (!ctx) return; const t = ctx.currentTime; tone(700, t, 0.45, 'triangle', 0.15, sfxBus, 450); tone(1100, t, 0.35, 'sine', 0.05, sfxBus, 800); },
};
