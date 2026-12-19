// WebAudio synth: sfx + a synthwave loop whose arpeggio itself follows a rule (+2 scale steps).
let ctx = null, master = null, musicGain = null, sfxGain = null, muted = false;
let timer = null, step = 0, nextT = 0, world = 0;
const WORLD_KEYS = [
  { root: 45, bpm: 104, scale: [0, 2, 3, 5, 7, 8, 10] },   // A minor, nebula
  { root: 50, bpm: 100, scale: [0, 2, 4, 7, 9, 11, 12] },  // D major-ish, canyon
  { root: 43, bpm: 116, scale: [0, 2, 3, 5, 7, 9, 10] },   // G dorian, highway
  { root: 48, bpm: 96, scale: [0, 2, 4, 6, 7, 9, 11] },    // C lydian, cosmos
  { root: 40, bpm: 132, scale: [0, 1, 3, 5, 7, 8, 10] },   // E phrygian, chaos core
  { root: 52, bpm: 90, scale: [0, 2, 4, 7, 9, 12, 14] },   // golden
];
const PROG = [0, 5, 3, 4];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.gain.value = 0.32; musicGain.connect(master);
  sfxGain = ctx.createGain(); sfxGain.gain.value = 0.6; sfxGain.connect(master);
}
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.05); }
export function isMuted() { return muted; }

function tone(freq, t, dur, type = 'sine', vol = 0.3, dest = sfxGain, glideTo = null, cutoff = null) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 6; o.connect(f); node = f; }
  node.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function noise(t, dur, vol = 0.2, dest = sfxGain, hp = 4000, sweepTo = null) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur); const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = buf; const f = ctx.createBiquadFilter(); f.type = sweepTo ? 'bandpass' : 'highpass'; f.frequency.setValueAtTime(hp, t);
  if (sweepTo) { f.Q.value = 2; f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur); }
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur);
}

export const sfx = {
  click() { if (!ctx) return; tone(880, ctx.currentTime, 0.06, 'square', 0.08); },
  hover() { if (!ctx) return; tone(1320, ctx.currentTime, 0.03, 'sine', 0.03); },
  type() { if (!ctx) return; tone(600 + Math.random() * 200, ctx.currentTime, 0.04, 'triangle', 0.06); },
  correct() { if (!ctx) return; const t = ctx.currentTime; [0, 4, 7, 12].forEach((s, i) => tone(mtof(72 + s), t + i * 0.06, 0.25, 'square', 0.12, sfxGain, null, 3000)); tone(mtof(84), t + 0.24, 0.5, 'sine', 0.15); },
  wrong() { if (!ctx) return; const t = ctx.currentTime; tone(330, t, 0.18, 'triangle', 0.18, sfxGain, 260); tone(247, t + 0.15, 0.3, 'triangle', 0.16, sfxGain, 200); },
  loot(tier) { if (!ctx) return; const t = ctx.currentTime; const n = [3, 5, 7, 11][tier]; for (let i = 0; i < n; i++) tone(mtof(79 + [0, 4, 7, 12, 16, 19, 24, 28, 31, 36, 40][i]), t + i * 0.05, 0.3, 'sine', 0.1); if (tier >= 2) noise(t, 0.6, 0.08, sfxGain, 6000); },
  coin() { if (!ctx) return; const t = ctx.currentTime; tone(988, t, 0.08, 'square', 0.07); tone(1319, t + 0.07, 0.2, 'square', 0.07); },
  warp() { if (!ctx) return; const t = ctx.currentTime; noise(t, 1.6, 0.35, sfxGain, 200, 6000); tone(80, t, 1.6, 'sawtooth', 0.15, sfxGain, 1200, 2000); },
  zap() { if (!ctx) return; const t = ctx.currentTime; tone(1800, t, 0.25, 'sawtooth', 0.12, sfxGain, 120, 4000); noise(t, 0.2, 0.1, sfxGain, 3000); },
  boom() { if (!ctx) return; const t = ctx.currentTime; tone(110, t, 0.5, 'sine', 0.5, sfxGain, 30); noise(t, 0.5, 0.25, sfxGain, 300, 80); },
  power() { if (!ctx) return; const t = ctx.currentTime; tone(220, t, 0.8, 'sawtooth', 0.12, sfxGain, 880, 2500); },
  pick() { if (!ctx) return; const t = ctx.currentTime; [0, 7, 12, 19].forEach((s, i) => tone(mtof(67 + s), t + i * 0.08, 0.4, 'triangle', 0.14)); },
  secret() { if (!ctx) return; const t = ctx.currentTime; [0, 1, 2, 3, 5, 8, 13].forEach((s, i) => tone(mtof(72 + s), t + i * 0.09, 0.5, 'sine', 0.12)); },
  fanfare() { if (!ctx) return; const t = ctx.currentTime; [[0, 0], [4, 0.15], [7, 0.3], [12, 0.45], [7, 0.75], [12, 0.9]].forEach(([s, d]) => tone(mtof(64 + s), t + d, 0.5, 'square', 0.1, sfxGain, null, 2600)); tone(mtof(76), t + 0.9, 1.4, 'sine', 0.15); },
};

function schedule() {
  const K = WORLD_KEYS[world]; const spb = 60 / K.bpm / 4; // 16th note
  while (nextT < ctx.currentTime + 0.15) {
    const bar = Math.floor(step / 16) % 4, s = step % 16, chord = PROG[bar];
    const deg = (d) => { const o = Math.floor(d / 7); return K.root + K.scale[((d % 7) + 7) % 7] + 12 * o; };
    if (s % 2 === 0) tone(mtof(deg(chord) - 12), nextT, spb * 1.8, 'sawtooth', 0.16, musicGain, null, 500 + (s % 4 === 0 ? 400 : 0));
    // arpeggio climbs by a rule: +2 scale steps each 16th (a pattern inside the music)
    const a = deg(chord + ((s * 2) % 8)) + 12;
    tone(mtof(a), nextT, spb * 0.9, world === 4 ? 'sawtooth' : 'square', 0.035, musicGain, null, 2200);
    if (s % 4 === 0) tone(world === 4 ? 70 : 60, nextT, 0.18, 'sine', 0.35, musicGain, 35);
    if (s % 4 === 2) noise(nextT, 0.05, 0.05, musicGain, 7000);
    if (s === 0) tone(mtof(deg(chord + 2) + 12), nextT, spb * 15, 'triangle', 0.03, musicGain);
    nextT += spb; step++;
  }
}
export function startMusic(w = 0) {
  if (!ctx) return; world = w;
  if (timer) return;
  nextT = ctx.currentTime + 0.1; step = 0; timer = setInterval(schedule, 40);
}
export function setWorld(w) { world = w; }
export function stopMusic() { if (timer) clearInterval(timer); timer = null; }
