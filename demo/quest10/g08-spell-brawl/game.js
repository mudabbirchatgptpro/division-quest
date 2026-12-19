/* SPELL BRAWL: a spelling-rule monster battler for Parker. Plain DOM + SVG + Canvas + WebAudio. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const RULES = window.SB_RULES, ITEMS = window.SB_ITEMS;
const GAME_ID = 'g08-spell-brawl';
// HARDEST FIRST: the toughest spell cards (doubling + stress, ie/ei + plurals) open the game; the lighter ones close it.
const RULE_ORDER = ['double', 'stress', 'ieEi', 'plural', 'dropE', 'yToI'];
const SHORT = { double: '1-1-1', dropE: 'drop e', yToI: 'y → i', plural: 'plurals', ieEi: 'ie / ei', stress: 'stress' };
const rand = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = s => String(s || '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, '');
if (window.SB_BANK_PROBLEMS && window.SB_BANK_PROBLEMS.length) console.warn('bank problems', window.SB_BANK_PROBLEMS);

/* =========================== AUDIO =========================== */
const AU = { ctx: null, master: null, music: null, sfx: null, muted: false, timer: null, step: 0, nextT: 0, song: 'main', nb: null };
try { AU.muted = localStorage.getItem('sb:muted') === '1'; } catch (e) { /* ignore */ }
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function auInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try { AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const c = AU.ctx;
  AU.master = c.createGain(); AU.master.gain.value = AU.muted ? 0 : 0.9; AU.master.connect(c.destination);
  AU.music = c.createGain(); AU.music.gain.value = 0.3; AU.music.connect(AU.master);
  AU.sfx = c.createGain(); AU.sfx.gain.value = 0.75; AU.sfx.connect(AU.master);
  AU.nb = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = AU.nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  AU.nextT = c.currentTime + 0.1;
  AU.timer = setInterval(sched, 40);
}
function tone(f, dur, type, vol, at, f2, dest) {
  if (!AU.ctx) return;
  const c = AU.ctx, t = at != null ? at : c.currentTime;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || AU.sfx); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, at, freq, ftype, dest) {
  if (!AU.ctx) return;
  const c = AU.ctx, t = at != null ? at : c.currentTime;
  const s = c.createBufferSource(); s.buffer = AU.nb;
  const f = c.createBiquadFilter(); f.type = ftype || 'bandpass'; f.frequency.value = freq || 2000;
  const g = c.createGain(); g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest || AU.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
const SONGS = {
  main: { bpm: 118, bass: [38, 38, 50, 38, 41, 41, 53, 41, 43, 43, 55, 43, 36, 36, 48, 45],
          lead: [74, 77, 81, 77, 72, 76, 79, 76, 74, 77, 81, 84, 83, 79, 76, 79] },
  boss: { bpm: 142, bass: [40, 40, 41, 40, 40, 43, 41, 40, 38, 38, 39, 38, 38, 41, 39, 38],
          lead: [76, 79, 83, 84, 83, 79, 76, 75, 76, 79, 83, 88, 87, 83, 79, 78] },
  calm: { bpm: 96, bass: [38, 0, 45, 0, 41, 0, 48, 0, 43, 0, 50, 0, 45, 0, 52, 0],
          lead: [74, 0, 81, 0, 77, 0, 84, 0, 79, 0, 86, 0, 81, 0, 88, 0] }
};
function sched() {
  if (!AU.ctx) return;
  const c = AU.ctx, s = SONGS[AU.song], dt = 60 / s.bpm / 2;
  if (AU.nextT < c.currentTime - 0.2) AU.nextT = c.currentTime + 0.05;
  while (AU.nextT < c.currentTime + 0.16) {
    const i = AU.step % 16, t = AU.nextT, bar2 = (AU.step % 64) >= 32;
    if (s.bass[i]) tone(midi(s.bass[i]), dt * 0.95, 'triangle', 0.26, t, null, AU.music);
    if (s.lead[i]) tone(midi(s.lead[i] + (bar2 && i % 4 === 3 ? 12 : 0)), dt * 0.6, bar2 ? 'square' : 'sawtooth', 0.035, t, null, AU.music);
    if (i % 4 === 0) tone(150, 0.14, 'sine', 0.35, t, 45, AU.music);
    if (i % 2 === 1) noise(0.035, 0.035, t, 8000, 'highpass', AU.music);
    if (i % 8 === 4) noise(0.12, 0.09, t, 1800, 'bandpass', AU.music);
    AU.nextT += dt; AU.step++;
  }
}
function setSong(n) { AU.song = n; }
function setMute(m) {
  AU.muted = m; $('muteBtn').textContent = m ? '🔇' : '🔊';
  if (AU.master) AU.master.gain.value = m ? 0 : 0.9;
  try { localStorage.setItem('sb:muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
}
const SFX = {
  click() { tone(660, 0.05, 'square', 0.06); },
  tick() { tone(1200 + Math.random() * 400, 0.025, 'square', 0.025); },
  cast() { noise(0.35, 0.18, null, 1200, 'bandpass'); tone(300, 0.3, 'square', 0.08, null, 1100); },
  hit() { tone(240, 0.18, 'square', 0.18, null, 70); noise(0.15, 0.25, null, 900, 'lowpass'); },
  crit() {
    const t = AU.ctx ? AU.ctx.currentTime : 0;
    tone(120, 0.5, 'sine', 0.45, null, 40); noise(0.4, 0.3, null, 600, 'lowpass');
    [880, 1109, 1319, 1760].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, t + 0.06 * i));
  },
  wrong() { tone(220, 0.22, 'sawtooth', 0.07, null, 150); const t = AU.ctx ? AU.ctx.currentTime : 0; tone(185, 0.3, 'sawtooth', 0.07, t + 0.18, 120); },
  zap() { tone(1500, 0.25, 'square', 0.08, null, 300); noise(0.25, 0.12, null, 5000, 'highpass'); },
  coin() { const t = AU.ctx ? AU.ctx.currentTime : 0; tone(988, 0.08, 'square', 0.1, t); tone(1319, 0.25, 'square', 0.1, t + 0.08); },
  fanfare() { const t = AU.ctx ? AU.ctx.currentTime : 0; [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 0.6 : 0.14, 'square', 0.1, t + i * 0.11)); },
  legendary() { const t = AU.ctx ? AU.ctx.currentTime : 0; [523, 659, 784, 988, 1175, 1568, 2093].forEach((f, i) => { tone(f, 0.7, 'triangle', 0.1, t + i * 0.09); tone(f * 1.5, 0.5, 'sine', 0.04, t + i * 0.09); }); },
  roar() { tone(110, 1.1, 'sawtooth', 0.22, null, 45); noise(1.0, 0.25, null, 300, 'lowpass'); },
  thump() { tone(90, 0.2, 'sine', 0.4, null, 40); noise(0.1, 0.15, null, 500, 'lowpass'); },
  crack() { noise(0.08, 0.3, null, 3000, 'highpass'); tone(400, 0.08, 'square', 0.06, null, 200); },
  whoosh() { noise(0.4, 0.15, null, 700, 'bandpass'); }
};

/* =========================== FX CANVAS =========================== */
const FX = { cv: $('fx'), ctx: null, parts: [], projs: [], shake: 0, stopUntil: 0, last: performance.now() };
FX.ctx = FX.cv.getContext('2d');
function fxResize() {
  const d = Math.min(2, window.devicePixelRatio || 1);
  FX.cv.width = innerWidth * d; FX.cv.height = innerHeight * d;
  FX.cv.style.width = innerWidth + 'px'; FX.cv.style.height = innerHeight + 'px';
  FX.ctx.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', fxResize); fxResize();
function part(o) { FX.parts.push(Object.assign({ vx: 0, vy: 0, g: 0, drag: 0.96, size: 5, life: 40, type: 'dot', rot: 0, vr: 0 }, o, { max: o.life || 40 })); }
function burst(x, y, colors, n, spd, size, extra) {
  colors = [].concat(colors);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = rand(spd * 0.3, spd);
    part(Object.assign({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color: pick(colors), size: rand(size * 0.5, size), life: ri(28, 55), g: 0.12 }, extra || {}));
  }
}
function ring(x, y, color, r) { part({ x, y, type: 'ring', color, size: r || 80, life: 26 }); }
function confetti(n) {
  const cols = ['#ff4fd8', '#b6ff3b', '#ffd23f', '#4fe3ff', '#ff6a3d', '#8b5cff'];
  for (let i = 0; i < n; i++) part({ x: rand(0, innerWidth), y: rand(-80, -10), vx: rand(-2, 2), vy: rand(2, 6), g: 0.06, drag: 0.995, type: 'conf', color: pick(cols), size: rand(6, 12), life: ri(120, 200), rot: rand(0, 6), vr: rand(-0.2, 0.2) });
}
function shake(n) { FX.shake = Math.max(FX.shake, n); }
function hitStop(ms) { FX.stopUntil = performance.now() + ms; }
function proj(from, to, o) {
  return new Promise(res => {
    FX.projs.push(Object.assign({ x0: from.x, y0: from.y, x1: to.x, y1: to.y, t: 0, dur: 34, arc: 70, color: '#ff4fd8', size: 14, wob: 0, phase: Math.random() * 6, kind: 'orb', res }, o));
  });
}
function fxLoop(now) {
  const dtRaw = Math.min(50, now - FX.last); FX.last = now;
  const k = dtRaw / 16.67;
  const stopped = now < FX.stopUntil;
  const c = FX.ctx; c.clearRect(0, 0, innerWidth, innerHeight);
  c.globalCompositeOperation = 'lighter';
  for (let i = FX.projs.length - 1; i >= 0; i--) {
    const p = FX.projs[i];
    if (!stopped) p.t += k / p.dur;
    const t = Math.min(1, p.t);
    let x = p.x0 + (p.x1 - p.x0) * t, y = p.y0 + (p.y1 - p.y0) * t - Math.sin(Math.PI * t) * p.arc;
    if (p.wob) { x += Math.cos(t * 18 + p.phase) * p.wob; y += Math.sin(t * 18 + p.phase) * p.wob; }
    if (!stopped && Math.random() < 0.9) part({ x, y, vx: rand(-1, 1), vy: rand(-1, 1), color: p.trail || p.color, size: p.size * 0.6, life: 18, drag: 0.9 });
    if (p.kind === 'page') {
      c.save(); c.globalCompositeOperation = 'source-over'; c.translate(x, y); c.rotate(t * 10);
      c.fillStyle = '#fff8e6'; c.fillRect(-18, -24, 36, 48); c.fillStyle = '#7a4a1a';
      for (let l = 0; l < 5; l++) c.fillRect(-12, -16 + l * 8, 24, 2); c.restore();
    } else if (p.kind === 'shard') {
      c.save(); c.translate(x, y); c.rotate(t * 16); c.fillStyle = p.color;
      c.beginPath(); c.moveTo(0, -p.size * 1.6); c.lineTo(p.size * 0.8, 0); c.lineTo(0, p.size * 1.6); c.lineTo(-p.size * 0.8, 0); c.fill(); c.restore();
    } else {
      const g = c.createRadialGradient(x, y, 0, x, y, p.size * 2.2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, p.color); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, p.size * 2.2, 0, Math.PI * 2); c.fill();
    }
    if (p.t >= 1) { FX.projs.splice(i, 1); p.res({ x, y }); }
  }
  for (let i = FX.parts.length - 1; i >= 0; i--) {
    const p = FX.parts[i];
    if (!stopped) {
      p.x += p.vx * k; p.y += p.vy * k; p.vy += p.g * k; p.vx *= Math.pow(p.drag, k); p.vy *= Math.pow(p.drag, k); p.rot += p.vr * k; p.life -= k;
    }
    if (p.life <= 0) { FX.parts.splice(i, 1); continue; }
    const a = Math.max(0, p.life / p.max);
    c.globalAlpha = p.type === 'conf' ? Math.min(1, a * 2) : a;
    if (p.type === 'ring') {
      c.strokeStyle = p.color; c.lineWidth = 6 * a; c.beginPath(); c.arc(p.x, p.y, p.size * (1 - a) + 10, 0, Math.PI * 2); c.stroke();
    } else if (p.type === 'conf') {
      c.save(); c.globalCompositeOperation = 'source-over'; c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); c.restore();
    } else {
      c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, Math.max(0.5, p.size * (0.4 + a * 0.6)), 0, Math.PI * 2); c.fill();
    }
  }
  c.globalAlpha = 1;
  const ar = $('arena');
  if (FX.shake > 0.3) { ar.style.transform = `translate(${rand(-FX.shake, FX.shake)}px,${rand(-FX.shake, FX.shake)}px)`; FX.shake *= Math.pow(0.86, k); }
  else if (ar.style.transform) { ar.style.transform = ''; FX.shake = 0; }
  requestAnimationFrame(fxLoop);
}
requestAnimationFrame(fxLoop);
function center(el, fy) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * (fy == null ? 0.55 : fy) }; }
function dmgText(x, y, txt, color, crit) {
  const d = document.createElement('div'); d.className = 'dmg' + (crit ? ' crit' : '');
  d.textContent = txt; d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.color = color;
  document.body.appendChild(d); setTimeout(() => d.remove(), 1100);
}
function banner(txt, color) {
  const b = $('banner'); b.textContent = txt; b.style.color = color || '#ffd23f';
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}
let praiseT = 0;
function praise(txt, color) {
  const p = $('praise'); p.textContent = txt; p.style.borderColor = p.style.color = color || '#b6ff3b';
  p.classList.add('show'); clearTimeout(praiseT); praiseT = setTimeout(() => p.classList.remove('show'), 3200);
}
function anim(el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms || 500); }

/* =========================== ART (SVG) =========================== */
let gid = 0;
function monsterSVG(o) {
  const id = 'm' + (++gid), st = o.stage || 1;
  const rx = 56 + st * 5, ry = 50 + st * 4, cx = 100, cy = 132, top = cy - ry;
  const ol = o.outline || 'rgba(20,0,40,.55)';
  let s = `<svg viewBox="-30 -40 260 260" xmlns="http://www.w3.org/2000/svg"><defs>
<radialGradient id="${id}b" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="${o.c3}"/><stop offset=".45" stop-color="${o.c1}"/><stop offset="1" stop-color="${o.c2}"/></radialGradient>
<linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.hc || '#fff6d8'}"/><stop offset="1" stop-color="${o.hc2 || '#e0b25a'}"/></linearGradient>
<radialGradient id="${id}w" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="${o.c1}" stop-opacity=".95"/><stop offset="1" stop-color="${o.c2}"/></radialGradient></defs>`;
  s += `<ellipse cx="${cx}" cy="${cy + ry + 4}" rx="${rx * 0.85}" ry="10" fill="rgba(0,0,0,.35)"/>`;
  if (o.wings) {
    s += `<path d="M ${cx - 30} ${cy - 20} C ${cx - 110} ${cy - 110}, ${cx - 140} ${cy - 30}, ${cx - 120} ${cy + 10} C ${cx - 100} ${cy - 10}, ${cx - 80} ${cy + 10}, ${cx - 60} ${cy + 4} Z" fill="url(#${id}w)" stroke="${ol}" stroke-width="4"/>`;
    s += `<path d="M ${cx + 30} ${cy - 20} C ${cx + 110} ${cy - 110}, ${cx + 140} ${cy - 30}, ${cx + 120} ${cy + 10} C ${cx + 100} ${cy - 10}, ${cx + 80} ${cy + 10}, ${cx + 60} ${cy + 4} Z" fill="url(#${id}w)" stroke="${ol}" stroke-width="4" opacity=".85"/>`;
  }
  if (o.tail) s += `<path d="M ${cx - rx + 14} ${cy + 26} Q ${cx - rx - 46} ${cy + 40} ${cx - rx - 34} ${cy - 6}" stroke="${o.c2}" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M ${cx - rx - 34} ${cy - 24} l 14 18 l -24 4 z" fill="${o.c1}"/>`;
  if (o.spikes) for (let i = -2; i <= 2; i++) { const x = cx + i * 22, y = top + 8 + Math.abs(i) * 7; s += `<path d="M ${x - 11} ${y + 8} L ${x} ${y - 18 - (2 - Math.abs(i)) * 4} L ${x + 11} ${y + 8} Z" fill="${o.c2}" stroke="${ol}" stroke-width="3"/>`; }
  if (o.ears) s += `<path d="M ${cx - 46} ${top + 22} L ${cx - 60} ${top - 22} L ${cx - 18} ${top + 6} Z" fill="${o.c1}" stroke="${ol}" stroke-width="4"/><path d="M ${cx + 46} ${top + 22} L ${cx + 64} ${top - 22} L ${cx + 22} ${top + 6} Z" fill="${o.c1}" stroke="${ol}" stroke-width="4"/>`;
  if (o.antenna) s += `<path d="M ${cx - 16} ${top + 6} Q ${cx - 30} ${top - 34} ${cx - 44} ${top - 40}" stroke="${o.c2}" stroke-width="5" fill="none"/><circle cx="${cx - 46}" cy="${top - 42}" r="9" fill="${o.c3}"/><path d="M ${cx + 22} ${top + 6} Q ${cx + 36} ${top - 34} ${cx + 52} ${top - 40}" stroke="${o.c2}" stroke-width="5" fill="none"/><circle cx="${cx + 54}" cy="${top - 42}" r="9" fill="${o.c3}"/>`;
  if (o.horns) {
    const hh = 26 + st * 8;
    s += `<path d="M ${cx - 32} ${top + 16} Q ${cx - 50} ${top - hh} ${cx - 22} ${top - hh - 10} Q ${cx - 30} ${top - 6} ${cx - 12} ${top + 8} Z" fill="url(#${id}h)" stroke="${ol}" stroke-width="3"/>`;
    s += `<path d="M ${cx + 36} ${top + 16} Q ${cx + 56} ${top - hh} ${cx + 28} ${top - hh - 10} Q ${cx + 36} ${top - 6} ${cx + 16} ${top + 8} Z" fill="url(#${id}h)" stroke="${ol}" stroke-width="3"/>`;
  }
  s += `<ellipse cx="${cx - 30}" cy="${cy + ry - 6}" rx="20" ry="13" fill="${o.c2}"/><ellipse cx="${cx + 34}" cy="${cy + ry - 6}" rx="20" ry="13" fill="${o.c2}"/>`;
  s += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id}b)" stroke="${ol}" stroke-width="5"/>`;
  s += `<ellipse cx="${cx + 8}" cy="${cy + 18}" rx="${rx * 0.55}" ry="${ry * 0.55}" fill="${o.belly}" opacity=".8"/>`;
  s += `<ellipse cx="${cx - rx + 4}" cy="${cy + 10}" rx="12" ry="20" fill="${o.c1}" stroke="${ol}" stroke-width="3" transform="rotate(25 ${cx - rx + 4} ${cy + 10})"/>`;
  s += `<ellipse cx="${cx + rx - 2}" cy="${cy + 8}" rx="12" ry="20" fill="${o.c1}" stroke="${ol}" stroke-width="3" transform="rotate(-30 ${cx + rx - 2} ${cy + 8})"/>`;
  s += `<ellipse cx="${cx - 34}" cy="${cy - 22}" rx="${rx * 0.28}" ry="${ry * 0.18}" fill="#fff" opacity=".18"/>`;
  // eyes
  const ey = cy - 16;
  s += `<g class="eyes">`;
  if (o.eyes === 1) {
    s += `<ellipse cx="${cx + 10}" cy="${ey}" rx="27" ry="29" fill="#fff" stroke="${ol}" stroke-width="4"/><circle cx="${cx + 18}" cy="${ey + 2}" r="14" fill="#1b0636"/><circle cx="${cx + 23}" cy="${ey - 4}" r="5" fill="#fff"/>`;
  } else {
    [[cx - 14, 16], [cx + 30, 15]].forEach(([x, r]) => {
      s += `<ellipse cx="${x}" cy="${ey}" rx="${r}" ry="${r + 2}" fill="#fff" stroke="${ol}" stroke-width="3.5"/><circle cx="${x + 5}" cy="${ey + 2}" r="${r * 0.55}" fill="#1b0636"/><circle cx="${x + 8}" cy="${ey - 3}" r="${r * 0.2}" fill="#fff"/>`;
    });
  }
  s += `</g>`;
  if (o.brow) s += o.eyes === 1 ? `<path d="M ${cx - 16} ${ey - 30} L ${cx + 38} ${ey - 22}" stroke="${ol}" stroke-width="7" stroke-linecap="round"/>`
    : `<path d="M ${cx - 30} ${ey - 24} L ${cx - 2} ${ey - 16}" stroke="${ol}" stroke-width="6" stroke-linecap="round"/><path d="M ${cx + 46} ${ey - 24} L ${cx + 18} ${ey - 16}" stroke="${ol}" stroke-width="6" stroke-linecap="round"/>`;
  if (o.glasses) s += `<g fill="none" stroke="#1b0636" stroke-width="5"><circle cx="${cx - 14}" cy="${ey}" r="21"/><circle cx="${cx + 30}" cy="${ey}" r="20"/><path d="M ${cx + 7} ${ey - 2} L ${cx + 10} ${ey - 2}"/></g>`;
  if (o.acc && o.acc.shades) s += `<path d="M ${cx - 36} ${ey - 10} L ${cx + 52} ${ey - 10} L ${cx + 46} ${ey + 10} Q ${cx + 30} ${ey + 16} ${cx + 14} ${ey + 6} L ${cx + 2} ${ey + 6} Q ${cx - 14} ${ey + 16} ${cx - 30} ${ey + 8} Z" fill="#14092b"/><path d="M ${cx - 26} ${ey - 6} l 12 0" stroke="#7af" stroke-width="3"/>`;
  // mouth
  const my = cy + 16;
  s += `<path d="M ${cx - 10} ${my} Q ${cx + 12} ${my + 22} ${cx + 36} ${my - 2} Z" fill="#4a0a33" stroke="${ol}" stroke-width="4" stroke-linejoin="round"/>`;
  s += `<path d="M ${cx - 2} ${my + 3} l 6 10 l 5 -8 z" fill="#fff"/>`;
  if (st >= 2) s += `<path d="M ${cx + 22} ${my + 5} l 5 10 l 5 -11 z" fill="#fff"/>`;
  s += `<ellipse cx="${cx - 32}" cy="${my + 2}" rx="9" ry="5" fill="#ff7ab8" opacity=".5"/><ellipse cx="${cx + 52}" cy="${my - 2}" rx="8" ry="5" fill="#ff7ab8" opacity=".5"/>`;
  // accessories
  const a = o.acc || {};
  if (a.scarf) s += `<path d="M ${cx - rx + 14} ${cy + 34} Q ${cx} ${cy + 52} ${cx + rx - 12} ${cy + 32} L ${cx + rx - 10} ${cy + 44} Q ${cx} ${cy + 64} ${cx - rx + 12} ${cy + 46} Z" fill="#ff3b6b" stroke="${ol}" stroke-width="3"/><path d="M ${cx - 20} ${cy + 50} l -10 30 l 16 -4 z" fill="#ff3b6b" stroke="${ol}" stroke-width="3"/><circle cx="${cx + 10}" cy="${cy + 47}" r="3" fill="#ffd23f"/><circle cx="${cx + 34}" cy="${cy + 43}" r="3" fill="#ffd23f"/>`;
  if (a.crown) s += `<path d="M ${cx - 30} ${top + 4} L ${cx - 34} ${top - 34} L ${cx - 16} ${top - 16} L ${cx + 2} ${top - 42} L ${cx + 18} ${top - 16} L ${cx + 36} ${top - 34} L ${cx + 32} ${top + 4} Z" fill="#ffd23f" stroke="#a06b00" stroke-width="4" stroke-linejoin="round"/><circle cx="${cx + 2}" cy="${top - 10}" r="6" fill="#ff3b6b"/>`;
  else if (a.hat) s += `<path d="M ${cx - 36} ${top + 8} Q ${cx} ${top + 20} ${cx + 40} ${top + 6} L ${cx + 14} ${top - 70} Q ${cx + 30} ${top - 84} ${cx + 44} ${top - 72} Q ${cx + 22} ${top - 70} ${cx + 8} ${top - 64} Z" fill="#5b2bd6" stroke="${ol}" stroke-width="4" stroke-linejoin="round"/><path d="M ${cx - 4} ${top - 24} l 4 -9 l 4 9 l -9 -5 l 10 0 z" fill="#ffd23f"/><path d="M ${cx + 12} ${top - 46} l 3 -6 l 3 6 l -6 -3 l 7 0 z" fill="#ffd23f"/>`;
  return s + '</svg>';
}
function dragonSVG() {
  return `<svg viewBox="-60 -70 340 330" xmlns="http://www.w3.org/2000/svg"><defs>
<radialGradient id="drb" cx="40%" cy="35%" r="80%"><stop offset="0" stop-color="#ff8a6a"/><stop offset=".5" stop-color="#d6223f"/><stop offset="1" stop-color="#5a0618"/></radialGradient>
<linearGradient id="drh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c0"/><stop offset="1" stop-color="#d4a017"/></linearGradient></defs>
<ellipse cx="110" cy="232" rx="120" ry="14" fill="rgba(0,0,0,.4)"/>
<g stroke="#5a2a0a" stroke-width="5" stroke-linejoin="round">
<path d="M 70 90 L -40 -10 L -50 120 L 60 150 Z" fill="#fff4dc"/><path d="M 70 90 L 10 -40 L -40 -10" fill="#f3e2b8"/>
<path d="M 150 90 L 250 -20 L 270 110 L 160 150 Z" fill="#fff4dc" opacity=".92"/></g>
<g stroke="#b89a6a" stroke-width="3">${[0, 1, 2, 3, 4, 5].map(i => `<line x1="${-30 + i * 2}" y1="${20 + i * 18}" x2="${50 - i * 2}" y2="${60 + i * 14}"/>`).join('')}${[0, 1, 2, 3, 4].map(i => `<line x1="${170 + i * 3}" y1="${70 + i * 14}" x2="${248 - i * 2}" y2="${20 + i * 18}"/>`).join('')}</g>
<path d="M 40 190 Q -50 210 -40 140 Q -20 180 40 168 Z" fill="#a3122e" stroke="#3a0410" stroke-width="5"/>
<ellipse cx="110" cy="165" rx="92" ry="66" fill="url(#drb)" stroke="#3a0410" stroke-width="6"/>
<ellipse cx="122" cy="182" rx="54" ry="40" fill="#ffd08a" opacity=".85"/>
${[0, 1, 2, 3].map(i => `<path d="M ${92 + i * 16} ${160 + i * 2} q 10 8 20 0" stroke="#d48a3a" stroke-width="4" fill="none"/>`).join('')}
<path d="M 150 120 Q 190 60 176 26" stroke="#d6223f" stroke-width="46" fill="none" stroke-linecap="round"/>
<path d="M 150 120 Q 190 60 176 26" stroke="#3a0410" stroke-width="52" fill="none" stroke-linecap="round" opacity=".25"/>
<path d="M 150 26 L 128 -40 L 168 4 Z" fill="url(#drh)" stroke="#5a2a0a" stroke-width="4"/><path d="M 196 18 L 222 -44 L 214 14 Z" fill="url(#drh)" stroke="#5a2a0a" stroke-width="4"/>
<ellipse cx="184" cy="34" rx="50" ry="40" fill="url(#drb)" stroke="#3a0410" stroke-width="6"/>
<path d="M 200 40 Q 250 38 256 58 Q 236 76 196 66 Z" fill="#c71c38" stroke="#3a0410" stroke-width="5"/>
<circle cx="246" cy="52" r="4" fill="#3a0410"/>
<path d="M 206 66 l 6 10 l 6 -9 z M 222 68 l 5 9 l 6 -9 z" fill="#fff"/>
<g class="eyes"><ellipse cx="196" cy="24" rx="16" ry="17" fill="#fff6a0" stroke="#3a0410" stroke-width="4"/><ellipse cx="200" cy="26" rx="5" ry="11" fill="#1b0636"/></g>
<path d="M 176 6 L 214 16" stroke="#3a0410" stroke-width="7" stroke-linecap="round"/>
<g fill="none" stroke="#ffd23f" stroke-width="4"><circle cx="198" cy="25" r="22"/><path d="M 176 22 L 150 14"/></g>
<ellipse cx="70" cy="222" rx="26" ry="14" fill="#7a0a20"/><ellipse cx="150" cy="222" rx="26" ry="14" fill="#7a0a20"/>
<g transform="rotate(-12 92 148)"><rect x="64" y="128" width="56" height="40" rx="5" fill="#4a1a8a" stroke="#ffd23f" stroke-width="4"/><path d="M92 132 L92 164 M70 140 L86 140 M70 150 L86 150 M98 140 L114 140 M98 150 L114 150" stroke="#ffd23f" stroke-width="3"/></g>
</svg>`;
}
function catSVG() {
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
<ellipse cx="50" cy="94" rx="30" ry="5" fill="rgba(0,0,0,.35)"/>
<path d="M 74 86 Q 98 80 90 56 Q 86 70 72 76 Z" fill="#7d7f8a" stroke="#2b2d36" stroke-width="3"/>
<ellipse cx="50" cy="72" rx="26" ry="22" fill="#9a9caa" stroke="#2b2d36" stroke-width="3"/>
<path d="M 30 70 q 6 -4 10 0 M 58 64 q 6 -4 10 0" stroke="#6b6d78" stroke-width="3" fill="none"/>
<path d="M 28 36 L 30 12 L 44 28 Z M 72 36 L 70 12 L 56 28 Z" fill="#9a9caa" stroke="#2b2d36" stroke-width="3" stroke-linejoin="round"/>
<path d="M 32 30 L 32 19 L 39 27 Z M 68 30 L 68 19 L 61 27 Z" fill="#ffb3c8"/>
<circle cx="50" cy="42" r="22" fill="#a8aab6" stroke="#2b2d36" stroke-width="3"/>
<ellipse cx="41" cy="40" rx="5" ry="6" fill="#8fe36a"/><ellipse cx="59" cy="40" rx="5" ry="6" fill="#8fe36a"/>
<ellipse cx="41" cy="41" rx="1.8" ry="4.5" fill="#111"/><ellipse cx="59" cy="41" rx="1.8" ry="4.5" fill="#111"/>
<path d="M 47 49 L 53 49 L 50 52 Z" fill="#ff8aa5"/><path d="M 50 52 q -4 5 -8 2 M 50 52 q 4 5 8 2" stroke="#2b2d36" stroke-width="2" fill="none"/>
<path d="M 30 48 L 16 46 M 30 52 L 16 55 M 70 48 L 84 46 M 70 52 L 84 55" stroke="#fff" stroke-width="1.5"/>
</svg>`;
}
function chestSVG(open) {
  return `<svg viewBox="0 0 160 130" width="190" height="155" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="cw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8742a"/><stop offset="1" stop-color="#7a3a12"/></linearGradient></defs>
${open ? '<path d="M20 52 L30 4 L130 4 L140 52 Z" fill="url(#cw)" stroke="#3a1a06" stroke-width="5"/><ellipse cx="80" cy="58" rx="58" ry="14" fill="#ffe27a"/>' : '<path d="M14 58 Q14 14 80 14 Q146 14 146 58 Z" fill="url(#cw)" stroke="#3a1a06" stroke-width="5"/><rect x="70" y="14" width="20" height="44" fill="#ffd23f" stroke="#7a4f00" stroke-width="3"/>'}
<rect x="14" y="56" width="132" height="66" rx="6" fill="url(#cw)" stroke="#3a1a06" stroke-width="5"/>
<rect x="14" y="56" width="132" height="10" fill="#ffd23f" stroke="#7a4f00" stroke-width="3"/><rect x="70" y="56" width="20" height="66" fill="#ffd23f" stroke="#7a4f00" stroke-width="3"/>
<rect x="72" y="70" width="16" height="20" rx="3" fill="#7a4f00"/><circle cx="80" cy="78" r="4" fill="#ffd23f"/></svg>`;
}
function mrSVG() {
  return `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"><circle cx="30" cy="30" r="28" fill="#ff9440" stroke="#fff" stroke-width="3"/>
<circle cx="30" cy="34" r="17" fill="#d9a27a"/><path d="M 13 30 Q 14 12 30 12 Q 46 12 47 30 Q 40 20 30 21 Q 20 20 13 30 Z" fill="#2b1a10"/>
<g fill="none" stroke="#14092b" stroke-width="2.4"><circle cx="23" cy="33" r="5.5"/><circle cx="37" cy="33" r="5.5"/><path d="M 28.5 33 L 31.5 33"/></g>
<circle cx="23" cy="33" r="1.8" fill="#14092b"/><circle cx="37" cy="33" r="1.8" fill="#14092b"/><path d="M 23 43 Q 30 48 37 43" stroke="#6a2a10" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`;
}
function eggSVG(cracks) {
  let c = '';
  if (cracks >= 1) c += `<path d="M 10 30 l 6 -5 l 4 5 l 5 -6" stroke="#5a3a10" stroke-width="2" fill="none"/>`;
  if (cracks >= 2) c += `<path d="M 26 20 l 4 6 l 5 -4" stroke="#5a3a10" stroke-width="2" fill="none"/>`;
  return `<svg viewBox="0 0 40 50" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="egg${cracks}" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#fffdf0"/><stop offset="1" stop-color="#d8c79a"/></radialGradient></defs>
<path d="M 20 2 C 34 2 38 26 38 33 C 38 44 30 48 20 48 C 10 48 2 44 2 33 C 2 26 6 2 20 2 Z" fill="url(#egg${cracks})" stroke="#7a6a3a" stroke-width="2"/>
<circle cx="14" cy="16" r="3" fill="#6ab7ff"/><circle cx="26" cy="26" r="4" fill="#c77dff"/><circle cx="12" cy="36" r="2.5" fill="#2ee6a6"/><circle cx="28" cy="40" r="2.5" fill="#ff6ad5"/><circle cx="24" cy="12" r="2" fill="#ffd23f"/>${c}</svg>`;
}

/* =========================== DATA =========================== */
const STARTERS = {
  gloomp: { names: ['Gloomp', 'Gloomdrake', 'Umbraxis'], type: 'DARK ENERGY', c1: '#8a4dff', c2: '#2a0f6c', c3: '#e2d0ff', belly: '#c9a8ff', pc: '#b07cff', desc: 'Shadowy and sneaky. Hums with purple dark energy.' },
  zaplet: { names: ['Zaplet', 'Voltusk', 'Thundermaw'], type: 'STORM', c1: '#ffd23f', c2: '#c85a06', c3: '#fffbe0', belly: '#fff3b0', pc: '#ffd23f', desc: 'Fast and crackly. Sparks fly when it is happy.' },
  sprigg: { names: ['Sprigg', 'Thornbloom', 'Verdragon'], type: 'WILD', c1: '#3ddc84', c2: '#0b6b40', c3: '#e0ffe9', belly: '#c8ffd9', pc: '#3ddc84', desc: 'Leafy and loyal. Grows huge when it learns.' }
};
const ENEMIES = {
  snorklet: { name: 'Snorklet', c1: '#45c4ff', c2: '#0b4a8a', c3: '#e0f6ff', belly: '#bfe9ff', eyes: 1, ears: true, brow: true, stage: 1, zap: '#9ff' },
  fizzmoth: { name: 'Fizzmoth', c1: '#ff6ad5', c2: '#8a1f7a', c3: '#ffe6f8', belly: '#ffc4ee', eyes: 2, antenna: true, wings: true, brow: true, stage: 2, zap: '#ff9be8' },
  grumble: { name: 'Grumblesnout', c1: '#ff9440', c2: '#8a3406', c3: '#ffe6cc', belly: '#ffd2a8', eyes: 2, horns: true, glasses: true, brow: true, tail: true, stage: 2, zap: '#ffb070' },
  dragon: { name: 'DICTIONARY DRAGON', custom: true, zap: '#fff' }
};
const BATTLES = [
  { arena: 'PEBBLE PIT', theme: 'pit', enemy: 'snorklet', hp: 150, rules: ['double', 'stress'], review: [],
    targets: [4, 5, 4, 5, 5], mix: [4, 5], critP: 0.6, critFrom: 1,
    intro: 'Snorklet guards the first gate, and it opens with the TOUGHEST spells: doubling and the loud-syllable test. Hard first, then it gets lighter!' },
  { arena: 'CRYSTAL CAVES', theme: 'caves', enemy: 'fizzmoth', hp: 165, rules: ['ieEi', 'plural'], review: ['double', 'stress'],
    targets: [4, 5, 4, 4, 5], mix: [4, 5], critP: 0.5, critFrom: 1,
    intro: 'Fizzmoth flutters in the glowing caves with weird ie/ei words and wild plurals. Crystals hide all sorts of things...' },
  { arena: 'STORM SPIRE', theme: 'storm', enemy: 'grumble', hp: 170, rules: ['dropE', 'yToI'], review: ['double', 'stress', 'ieEi', 'plural'],
    targets: [3, 3, 4, 3, 4], mix: [3, 4], critP: 0.35, critFrom: 3,
    intro: 'Mr. Mudabbir sends in HIS monster, Grumblesnout. Lighter spells here, but beat it and you beat him!' },
  { arena: "DRAGON'S LIBRARY", theme: 'library', enemy: 'dragon', hp: 400, rules: [], review: RULE_ORDER, boss: true,
    intro: 'The Dictionary Dragon only throws its HARDEST words, and you must TYPE every one. Rule breakers are CRITICAL HITS. Halfway down, it starts a PAGE STORM.' }
];
const UPGRADES = [
  { id: 'dark', ic: '🟣', nm: 'Dark Energy Aura', ds: 'Critical hits hit even harder (x2.6). Purple flames!', rr: 'EPIC', uc: '#b07cff' },
  { id: 'frost', ic: '❄️', nm: 'Frost Shield Aura', ds: 'Rival zaps only do half damage.', rr: 'RARE', uc: '#4fe3ff' },
  { id: 'storm', ic: '🌩️', nm: 'Storm Aura', ds: '+3 damage on every spell you cast.', rr: 'RARE', uc: '#ffd23f' },
  { id: 'gem', ic: '🧲', nm: 'Gem Magnet', ds: 'Earn 50% more gems from every spell.', rr: 'COMMON', uc: '#2ee6a6' },
  { id: 'combo', ic: '🔥', nm: 'Combo Fang', ds: 'Combos power up twice as fast.', rr: 'EPIC', uc: '#ff6a3d' },
  { id: 'whisker', ic: '🐱', nm: "Rolf's Lucky Whisker", ds: 'Your first miss each battle does not break your combo.', rr: 'RARE', uc: '#cfd8e3' },
  { id: 'clover', ic: '🍀', nm: 'Lucky Clover', ds: 'Loot chests roll rarer treasure.', rr: 'COMMON', uc: '#3ddc84' },
  { id: 'echo', ic: '🔁', nm: 'Echo Spell', ds: '1 in 4 spells hits a second time for free.', rr: 'EPIC', uc: '#ff4fd8' }
];
const LOOT = {
  common: [{ id: 'g30', nm: 'Pile of Gems', ic: '💎', gems: 30 }, { id: 'g40', nm: 'Shiny Pebble Stash', ic: '🪨', gems: 40 }],
  rare: [{ id: 'hat', nm: 'Wizard Hat', ic: '🎩', cos: 'hat' }, { id: 'scarf', nm: 'Comet Scarf', ic: '🧣', cos: 'scarf' }, { id: 'g80', nm: 'Gem Geode', ic: '💠', gems: 80 }],
  epic: [{ id: 'shades', nm: 'Cool Shades', ic: '🕶️', cos: 'shades' }, { id: 'rolf', nm: 'Rolf Joins the Team!', ic: '🐈', cos: 'rolf' }],
  legendary: [{ id: 'crown', nm: 'Golden Spell Crown', ic: '👑', cos: 'crown' }, { id: 'g250', nm: 'Dragon Hoard', ic: '🏆', gems: 250 }]
};
const PRAISE = {
  dbl: ['You checked 1-1-1 before doubling. That is exactly how you beat the doubling trap.', 'Double consonant, perfect cast!'],
  vv: ['You saw the two vowels and did NOT double. Most people fall for that one.'],
  cc: ['Two consonants at the end, no double. Sharp eyes.'],
  cs: ['Consonant suffix, so no change. You read the suffix first!'],
  x: ['x never doubles. You knew the rule breaker!'], w: ['w never doubles. Rule breaker spotted!'],
  drop: ['Silent e out, vowel suffix in. Clean spell.', 'You kicked out the silent e at just the right time.'],
  soft: ['Soft g/c keeps its e. That is a pro-level spell.'], ee: ['ee is not a silent e. Great catch!'],
  flip: ['Consonant + y flips to i. Textbook!'], vy: ['Vowel + y stays. You did not over-flip.'],
  ing: ['No double i! You protected the y before -ing.'], irr: ['That word breaks the rules and you still nailed it.'], tx: ['truly and argument fool almost everyone. Not you!'],
  belief: ['beliefs, not believes. Sharp!'], woman: ['women: the inside changes. Nice.'], ox: ['oxen! An old, old plural.'],
  cactus: ['cacti! Latin plural, pro level.'], crisis: ['crises! Greek plural, pro level.'],
  ES: ['s, x, z, ch, sh club gets -es. Yes!'], IES: ['y → ies, like a pro.'], S: ['Vowel + y just adds -s. Nice restraint.'],
  VES: ['f → v + es. Smooth.'], OES: ['Heroes eat potatoes! You remembered.'],
  ie: ['i before e, nailed it.'], c: ['After c, e comes first. You remembered the c rule!'], ay: ['It says "ay", so e first. Big brain.'],
  XW: ['Rule breaker word, spelled perfectly. The dragon hates that.'],
  sdbl: ['You found the loud syllable at the end, so you doubled. That is the hardest rule here!'],
  snone: ['Stress on the first syllable, so no double. You actually listened to the word!'],
  hom: ['You tested it with "it is / they are". That is how you beat the sound-alikes.']
};
const MR_LINES = {
  start: ['Good luck. You will need it!', 'My monster has never lost a spelling duel.', 'I bet you double the wrong letter.'],
  passed: ['WHAT?! You passed my score!', 'Hmph. Lucky spell.', 'Okay... that was actually good.'],
  ahead: ['Still ahead of you!', 'Ha! Back in front.'],
  bet: ['I bet you miss this one.', 'This spell is TOO tricky for you.', 'Rule breaker coming. Bet you fall for it.'],
  win: ['No way... you beat Grumblesnout!', 'Fine. You are better at this than I thought.'],
  boss: ['Even I am scared of that dragon.']
};

/* =========================== STATE =========================== */
let S, B = null;
function newState() {
  const m = {}; RULE_ORDER.concat(['review']).forEach(r => { m[r] = { c: 0, w: 0, mp: 0, mastered: false }; });
  return { starter: null, stage: 1, hp: 100, maxHp: 100, gems: 25, score: 0, ghost: 0, combo: 0, bestCombo: 0,
    ups: [], loot: [], cos: {}, egg: { found: false, charge: 0, hatched: false }, used: new Set(), m, learned: [],
    retryQ: [], tg: 0, answered: 0, correct: 0, crits: 0, t0: Date.now(), betsWon: 0, betsLost: 0, lastBet: 0,
    battle: 0, lead: null, finished: false, locked: true, cur: null, mode: null, bet: 0, runs: 0, charge: 0, runDodges: 0, runOrbs: 0 };
}
S = newState();
const has = id => S.ups.includes(id);
// mastered = bar nearly full AND at least 70% of this rule's spells right
const isMastered = m => m.mp >= 4 && m.c >= 3 && m.c / (m.c + m.w) >= 0.7;

/* =========================== HUD =========================== */
function hudGems(bump) { $('gems').textContent = '💎 ' + S.gems; if (bump) anim($('gems'), 'pop', 400); }
function hudRace() {
  const mx = Math.max(S.score, S.ghost, 800) * 1.08;
  $('raceYou').querySelector('.race-fill').style.width = (S.score / mx * 100) + '%';
  $('raceMr').querySelector('.race-fill').style.width = (S.ghost / mx * 100) + '%';
  $('raceYou').querySelector('.race-n').textContent = S.score;
  $('raceMr').querySelector('.race-n').textContent = S.ghost;
  const lead = S.score > S.ghost ? 'you' : S.score < S.ghost ? 'mr' : S.lead;
  if (S.lead && lead !== S.lead && S.answered > 1) mrSay(pick(lead === 'you' ? MR_LINES.passed : MR_LINES.ahead));
  S.lead = lead;
}
let mrT = 0;
function mrSay(t, ms) {
  const b = $('mrBubble'); b.textContent = 'Mr. M: ' + t; b.classList.add('show');
  clearTimeout(mrT); mrT = setTimeout(() => b.classList.remove('show'), ms || 2800);
}
function hudMastery() {
  $('mastery').innerHTML = RULE_ORDER.map(r => {
    const R = RULES[r], m = S.m[r], learned = S.learned.includes(r);
    const pips = [0, 1, 2, 3, 4].map(i => `<div class="pip ${m.mp > i ? 'on' : ''}"></div>`).join('');
    return `<div class="mchip ${learned ? '' : 'locked'} ${m.mastered ? 'mastered' : ''}" style="--c:${R.color}" title="${esc(R.name)}">
      <span>${learned ? R.icon : '🔒'}</span><span>${learned ? SHORT[r] : '???'}</span><div class="pips">${pips}</div></div>`;
  }).join('');
}
function hudEgg() {
  const e = $('eggSlot');
  if (!S.egg.found) { e.className = ''; e.innerHTML = ''; e.title = 'A secret slot...'; return; }
  e.className = 'has';
  if (S.egg.hatched) { e.innerHTML = `<div style="width:44px;height:44px">${monsterSVG(lexiLook())}</div>`; e.title = 'Lexiwyrm, legendary!'; return; }
  e.innerHTML = `<div style="width:30px;height:38px">${eggSVG(S.egg.charge)}</div><span class="chg">${S.egg.charge}/3</span>`;
  e.title = 'Mystery egg: it hatches from 3 CRITICAL spells (rule breakers).';
}
function hudCombo() {
  const c = $('combo');
  if (S.combo >= 2) { c.textContent = 'x' + S.combo + ' COMBO 🔥'; c.classList.add('on'); anim(c, 'bump', 300); }
  else c.classList.remove('on');
}
function playerLook() {
  const s = STARTERS[S.starter || 'gloomp'];
  return { c1: s.c1, c2: s.c2, c3: s.c3, belly: s.belly, stage: S.stage, eyes: 2, ears: S.stage === 1, horns: S.stage >= 2, spikes: S.stage >= 2, wings: S.stage >= 3, tail: S.stage >= 2, acc: S.cos };
}
function lexiLook() { return { c1: '#38e8c8', c2: '#a23cff', c3: '#fff6a8', belly: '#ffd6f4', stage: 3, eyes: 2, horns: true, wings: true, tail: true, hc: '#fff', hc2: '#ffd23f', acc: { crown: true } }; }
function pName() { return STARTERS[S.starter || 'gloomp'].names[S.stage - 1]; }
const AURA_COL = { dark: '#9b4dff', frost: '#4fe3ff', storm: '#ffd23f' };
function auraColor() { return has('dark') ? AURA_COL.dark : has('storm') ? AURA_COL.storm : has('frost') ? AURA_COL.frost : null; }
function renderPlayer() {
  $('pBody').innerHTML = monsterSVG(playerLook());
  $('pName').textContent = pName();
  const ac = auraColor(), au = $('pAura');
  if (ac) { au.classList.add('on'); au.style.background = `radial-gradient(circle, ${ac}55 0%, ${ac}22 45%, transparent 70%)`; }
  else au.classList.remove('on');
  const rp = $('rolfPet');
  if (S.cos.rolf) { rp.style.display = 'block'; rp.innerHTML = catSVG(); } else rp.style.display = 'none';
  const bd = $('buddy');
  if (S.egg.hatched) { bd.style.display = 'block'; bd.innerHTML = monsterSVG(lexiLook()); } else bd.style.display = 'none';
  hudHp();
}
function hudHp() {
  const p = Math.max(0, S.hp / S.maxHp * 100);
  $('pHp').style.width = p + '%'; $('pLag').style.width = p + '%';
  if (B) { const e = Math.max(0, B.ehp / B.emax * 100); $('eHp').style.width = e + '%'; $('eLag').style.width = e + '%'; }
}
function renderEnemy(key) {
  const E = ENEMIES[key];
  const eb = $('eBody');
  eb.innerHTML = E.custom ? dragonSVG() : monsterSVG(E);
  eb.classList.add('flip');
  eb.style.transform = '';
  $('eSlot').style.width = $('eSlot').style.height = E.custom ? '330px' : '';
  $('eName').textContent = E.name;
}
function arenaDecor(theme) {
  const bg = $('arenaBg'), d = $('arenaDecor');
  const crowd = (col) => { let s = ''; for (let i = 0; i < 46; i++) { const x = i * 22 + (i % 2) * 8, y = 236 + (i % 3) * 8; s += `<circle cx="${x}" cy="${y}" r="11" fill="${col}"/><rect x="${x - 10}" y="${y + 6}" width="20" height="30" rx="8" fill="${col}"/>`; if (i % 4 === 0) s += `<circle class="crowdLight" style="animation-delay:${-i * 0.13}s" cx="${x}" cy="${y - 20}" r="3" fill="${pick(['#ff4fd8', '#b6ff3b', '#ffd23f', '#4fe3ff'])}"/>`; } return s; };
  let svg = '';
  if (theme === 'pit') {
    bg.style.background = 'linear-gradient(180deg,#ff9a5a 0%,#d2457a 28%,#5a1f86 58%,#1a0a3a 100%)';
    svg = `<circle cx="760" cy="120" r="70" fill="#ffd27a" opacity=".85"/><path d="M0 230 L120 140 L220 210 L360 110 L480 220 L620 150 L760 230 L880 150 L1000 220 L1000 400 L0 400Z" fill="#3a1466" opacity=".8"/>${crowd('#25104f')}`;
  } else if (theme === 'caves') {
    bg.style.background = 'radial-gradient(80% 70% at 50% 40%,#0f5a7e 0%,#082a4e 45%,#040a22 100%)';
    const cr = (x, y, h, c) => `<path d="M${x} ${y} L${x + h * 0.25} ${y - h} L${x + h * 0.5} ${y}Z" fill="${c}" opacity=".85"/><path d="M${x + h * 0.25} ${y - h} L${x + h * 0.5} ${y} L${x + h * 0.32} ${y}Z" fill="#fff" opacity=".25"/>`;
    svg = `${[60, 180, 330, 520, 700, 860].map((x, i) => `<path d="M${x} 0 L${x + 30} ${70 + (i % 3) * 30} L${x + 60} 0Z" fill="#0b3b66"/>`).join('')}
      ${cr(150, 300, 120, '#4fe3ff')}${cr(230, 310, 70, '#ff6ad5')}${cr(780, 300, 140, '#c77dff')}${cr(880, 310, 80, '#4fe3ff')}${cr(470, 260, 60, '#2ee6a6')}`;
  } else if (theme === 'storm') {
    bg.style.background = 'linear-gradient(180deg,#1a1036 0%,#3c2c6e 45%,#24164a 75%,#0e0624 100%)';
    svg = `<path d="M430 400 L470 60 L500 30 L530 60 L570 400Z" fill="#1a0e38"/><circle cx="500" cy="40" r="18" fill="#ffd23f" opacity=".8"/>
      ${[100, 300, 650, 850].map((x, i) => `<ellipse cx="${x}" cy="${60 + (i % 2) * 30}" rx="140" ry="40" fill="#4a3a80" opacity=".7"/>`).join('')}${crowd('#160a33')}`;
  } else {
    bg.style.background = 'radial-gradient(80% 80% at 50% 30%,#6a1030 0%,#3a0718 50%,#14020a 100%)';
    let shelves = ''; for (let i = 0; i < 10; i++) { const x = i * 100; shelves += `<rect x="${x + 6}" y="40" width="88" height="200" fill="#2a0410"/>`; for (let r = 0; r < 4; r++) for (let b = 0; b < 7; b++) shelves += `<rect x="${x + 10 + b * 12}" y="${52 + r * 48}" width="9" height="${30 + (b * 7 + r * 3) % 12}" fill="${['#7a1a2a', '#a33a1a', '#3a1a6a', '#1a4a3a', '#8a6a1a'][(b + r + i) % 5]}"/>`; }
    svg = shelves;
  }
  d.innerHTML = `<svg viewBox="0 0 1000 400" preserveAspectRatio="xMidYMax slice" style="position:absolute;inset:0;width:100%;height:100%">${svg}</svg>`;
  if (theme === 'storm') d.innerHTML += `<div class="storm-flash" style="position:absolute;inset:0;background:#e8e0ff"></div>`;
  if (theme === 'library') ['📕', '📗', '📘', '📙', '📖'].forEach((b, i) => { d.innerHTML += `<div class="flyBook" style="left:${8 + i * 19}%;top:${20 + (i % 2) * 14}%;animation-delay:${-i * 1.1}s">${b}</div>`; });
  if (theme === 'caves' && !S.egg.found) {
    d.innerHTML += `<div id="hiddenEgg" title="">${eggSVG(0)}</div>
      <svg style="position:absolute;left:0.3%;bottom:2.5%;width:58px;height:96px;z-index:4;pointer-events:none" viewBox="0 0 58 96"><path d="M0 96 L16 6 L38 96Z" fill="#2f86b0"/><path d="M16 6 L38 96 L26 96Z" fill="#bff3ff" opacity=".35"/><path d="M30 96 L44 50 L56 96Z" fill="#1f5f86"/></svg>`;
    $('hiddenEgg').addEventListener('click', findEgg);
  }
}

/* =========================== SCREENS =========================== */
const scr = $('scr');
let screenResolve = null;
function showScreen(html, cls) {
  scr.className = 'screen show' + (cls ? ' ' + cls : '');
  scr.id = 'scr';
  scr.innerHTML = html;
  return scr;
}
function hideScreen() { scr.className = 'screen'; scr.innerHTML = ''; }
function waitClick(sel) {
  return new Promise(res => {
    const els = scr.querySelectorAll(sel);
    els.forEach(el => el.addEventListener('click', () => { auInit(); SFX.click(); res(el); }, { once: true }));
  });
}
function ruleBoxHTML(r) {
  const R = RULES[r];
  return `<div class="rulebox" style="--rc:${R.color}"><div class="rt">${R.icon} Spell card · ${esc(R.tag)}</div><div class="rn">${esc(R.name)}</div>
    <div class="rl">${R.lines.map(esc).join('<br>')}</div><div class="rs">${esc(R.small)}</div></div>`;
}

/* ---------- worked example animation ---------- */
function tilesFor(str, cls) { return [...str].map(ch => `<div class="tile ${cls || ''}">${esc(ch)}</div>`).join(''); }
let workedRun = 0;
async function playWorked(host, ex, rule) {
  const run = ++workedRun;
  const alive = () => run === workedRun && document.body.contains(host);
  host.innerHTML = `<div class="wstress"></div><div class="tiles"></div><div class="wcap"></div>`;
  const T = host.querySelector('.tiles'), cap = host.querySelector('.wcap'), stz = host.querySelector('.wstress');
  if (ex.sentence) {
    const [a, b] = ex.sentence.split('___');
    T.innerHTML = `<div style="font-size:30px">${esc(a)}<span class="gapv" style="color:#ffd23f;border-bottom:4px solid #ffd23f;padding:0 10px">&nbsp;?&nbsp;</span>${esc(b)}</div>`;
    cap.textContent = 'Test it: does "it is" / "they are" fit?';
    await sleep(1100); if (!alive()) return;
    T.querySelector('.gapv').textContent = ex.answer; SFX.coin();
    cap.textContent = ex.note; return;
  }
  if (ex.word) {
    const w = ex.word, a = w.indexOf('ie'), b = w.indexOf('ei');
    const pos = a < 0 ? b : b < 0 ? a : Math.min(a, b);
    T.innerHTML = [...w].map((ch, i) => `<div class="tile" style="animation-delay:${i * 60}ms">${i === pos || i === pos + 1 ? '?' : esc(ch)}</div>`).join('');
    cap.textContent = 'Which comes first, i or e?';
    await sleep(1100); if (!alive()) return;
    const tl = T.querySelectorAll('.tile');
    [pos, pos + 1].forEach((p, k) => setTimeout(() => { if (!alive()) return; tl[p].textContent = w[p]; tl[p].className = 'tile gold'; SFX.tick(); }, k * 300));
    await sleep(700); if (!alive()) return;
    cap.textContent = ex.note;
    tl.forEach(t => anim(t, 'done', 500)); return;
  }
  const base = ex.base, ans = ex.answer, sfx = ex.suffix || '';
  let p = 0; while (p < base.length && p < ans.length && base[p] === ans[p]) p++;
  const removed = base.slice(p), added = ans.slice(p);
  let gold = added, cyan = '';
  if (sfx && added.endsWith(sfx)) { gold = added.slice(0, added.length - sfx.length); cyan = sfx; }
  if (ex.stress) stz.textContent = 'Say it: ' + ex.stress;
  T.innerHTML = [...base].map((ch, i) => `<div class="tile" style="animation-delay:${i * 70}ms">${esc(ch)}</div>`).join('') +
    (sfx ? `<div class="tile sep">+</div>` + [...sfx].map((ch, i) => `<div class="tile sfx" style="animation-delay:${300 + i * 70}ms">${esc(ch)}</div>`).join('') : '');
  cap.textContent = ex.check || 'Check the rule before you add the ending...';
  await sleep(1300); if (!alive()) return;
  // remove suffix preview, apply change
  T.querySelectorAll('.sep, .sfx').forEach(t => t.remove());
  const baseTiles = [...T.querySelectorAll('.tile')];
  for (let i = p; i < baseTiles.length; i++) baseTiles[i].classList.add('gone');
  if (removed) { cap.textContent = `"${removed}" ${removed.length > 1 ? 'go' : 'goes'} away`; SFX.whoosh(); await sleep(700); if (!alive()) return; }
  baseTiles.slice(p).forEach(t => t.remove());
  if (gold) {
    T.insertAdjacentHTML('beforeend', tilesFor(gold, 'gold')); SFX.coin();
    cap.textContent = sfx === '' && !removed && !gold ? 'No change at all!' : `Add "${gold}"`;
    await sleep(800); if (!alive()) return;
  }
  if (cyan) { T.insertAdjacentHTML('beforeend', tilesFor(cyan, 'sfx')); SFX.tick(); await sleep(600); if (!alive()) return; }
  if (!removed && !gold && !cyan) { cap.textContent = 'No change at all!'; await sleep(400); }
  T.querySelectorAll('.tile').forEach((t, i) => setTimeout(() => t.classList.add('done'), i * 50));
  cap.innerHTML = `<b style="color:#b6ff3b;font-size:28px">${esc(ans)}</b> &nbsp; ${esc(ex.note || '')}`;
}
function exampleFromItem(it) {
  if (it.skill === 'review') return { sentence: it.prompt, answer: it.answer, note: it.w };
  if (it.skill === 'ieEi') return { word: it.answer, note: it.w };
  return { base: it.base, suffix: it.suffix, answer: it.answer, note: it.w, stress: it.stress, check: 'Run the rule check on "' + it.base + '"...' };
}
async function playExamples(host, r) {
  const exs = RULES[r].examples; const run = workedRun + 1;
  for (const ex of exs) {
    await playWorked(host, ex, r);
    if (workedRun !== run || !document.body.contains(host)) return;
    await sleep(2300);
    if (workedRun !== run || !document.body.contains(host)) return;
  }
}

/* ---------- title ---------- */
function titleScreen() {
  setSong('calm');
  let stars = ''; for (let i = 0; i < 60; i++) stars += `<div class="star" style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${-Math.random() * 2}s;opacity:${rand(.3, 1)}"></div>`;
  let replay = false; try { replay = !!localStorage.getItem('pq10:' + GAME_ID); } catch (e) { /* ignore */ }
  showScreen(`<div id="titleStars">${stars}</div><div style="position:relative;text-align:center">
    <div class="logo"><div>${[...'SPELL'].map((c, i) => `<span style="animation-delay:${-i * 0.15}s">${c}</span>`).join('')}</div>
    <div class="w2">${[...'BRAWL'].map((c, i) => `<span style="animation-delay:${-i * 0.15 - .6}s">${c}</span>`).join('')}</div></div>
    <div class="tsub">Raise a monster. Spell it right to cast it. Zap the Dictionary Dragon.</div>
    <div id="titleMons"><div>${monsterSVG(Object.assign({}, STARTERS.gloomp, { stage: 2, eyes: 2, horns: true, spikes: true, tail: true }))}</div>
    <div>${monsterSVG(Object.assign({}, STARTERS.zaplet, { stage: 3, eyes: 2, horns: true, wings: true, tail: true }))}</div>
    <div>${monsterSVG(Object.assign({}, STARTERS.sprigg, { stage: 1, eyes: 2, ears: true }))}</div></div>
    <div class="row mt"><button class="big-btn" id="goBtn" data-primary>START THE BRAWL ⚡</button>
    <button class="big-btn ghost" id="skipBtn">${replay ? 'Replay: skip intro ⏩' : 'Skip intro ⏩'}</button></div>
    <p style="margin-top:16px;font-size:18px;color:#9a86d8">About 15 minutes · sound on 🔊 · keyboard: type + Enter</p></div>`, '');
  scr.id = 'scr'; scr.style.background = '';
  scr.classList.add('show');
  scr.style.background = 'radial-gradient(90% 70% at 50% 40%,#3b157f 0%,#12052e 60%,#07021a 100%)';
  waitClick('#goBtn, #skipBtn').then(el => { scr.style.background = ''; auInit(); setSong('main'); pickStarter(el.id === 'skipBtn'); });
}
async function pickStarter(skip) {
  showScreen(`<div class="box center" style="max-width:1000px"><h1>Choose your monster</h1>
    <p>It grows and evolves every time you master a spelling rule.</p>
    <div class="row mt">${Object.keys(STARTERS).map(k => { const s = STARTERS[k]; return `<button class="pick" data-k="${k}" style="--pc:${s.pc}">
      <div class="art">${monsterSVG({ c1: s.c1, c2: s.c2, c3: s.c3, belly: s.belly, stage: 1, eyes: 2, ears: true })}</div>
      <div class="nm">${s.names[0]}</div><div class="ty">${s.type}</div><div class="ds">${s.desc}</div><span class="rar">evolves into ${s.names[2]}</span></button>`; }).join('')}</div></div>`);
  const el = await waitClick('.pick');
  S.starter = el.dataset.k; SFX.fanfare();
  renderPlayer();
  if (!skip) {
    showScreen(`<div class="box center" style="max-width:860px"><h1 style="color:#ff4fd8">THE SPELLBOOK IS GONE!</h1>
      <div class="art" style="height:200px;width:260px;margin:0 auto;transform:scaleX(-1)">${dragonSVG()}</div>
      <p>The <b style="color:#ff6a3d">Dictionary Dragon</b> stole the arena's Spellbook. Now spells only fire if you <b style="color:#b6ff3b">SPELL them right</b>.</p>
      <p class="mt">Win 3 arena battles, collect 6 spell cards, then take down the dragon. Between spells you RUN the arena: dodge, jump, and reach the Spell Gate. <br><b style="color:#ff9440">Mr. Mudabbir</b> entered too. He says he will out-score you.</p>
      <div class="row mt"><button class="big-btn" data-primary id="hookGo">LET'S BRAWL</button></div></div>`);
    await waitClick('#hookGo');
  }
  startBattle(0);
}

/* ---------- rule intro ---------- */
async function ruleIntro(r, opts) {
  const R = RULES[r];
  showScreen(`<div class="box" style="max-width:980px;border-color:${R.color}">
    <h2 style="color:${R.color}">${opts && opts.boss ? 'THE DRAGON KNOWS A HEX!' : opts && opts.bonus ? '✨ BONUS SPELL CARD! The dragon uses this one too.' : '✨ NEW SPELL CARD!'}</h2>
    ${ruleBoxHTML(r)}
    <div class="worked" id="worked"><button class="replay" id="replayBtn">↻ replay</button></div>
    <div class="row mt"><button class="big-btn lime" data-primary id="learnBtn">${opts && opts.boss ? 'READY ⚔' : 'LEARN THIS SPELL ⚡'}</button></div></div>`);
  const host = document.createElement('div'); host.style.width = '100%';
  $('worked').appendChild(host);
  if (R.examples.length) playExamples(host, r);
  else playWorked(host, { sentence: '___ going to win the brawl!', answer: "They're", note: '"They are going to win" fits, so they\'re.' }, r);
  $('replayBtn').addEventListener('click', () => { SFX.click(); R.examples.length ? playExamples(host, r) : null; });
  await waitClick('#learnBtn');
  workedRun++;
  if (!S.learned.includes(r)) S.learned.push(r);
  hudMastery(); hideScreen(); SFX.coin();
  banner('+ SPELL CARD: ' + R.name, R.color);
}

/* =========================== BATTLE =========================== */
function startBattle(i) {
  const cfg = BATTLES[i];
  S.battle = i;
  B = { cfg, i, ehp: cfg.hp, emax: cfg.hp, phase: cfg.boss ? 'boss' : 'A', pc: 0, boss: !!cfg.boss, bossN: 0, bossStage: 1, done: false, whiskerUsed: false, turnsInBattle: 0, sinceRun: 0 };
  setSong(cfg.boss ? 'boss' : 'main');
  arenaDecor(cfg.theme);
  renderEnemy(cfg.enemy); renderPlayer(); hudMastery(); hudGems(); hudRace(); hudEgg(); hudCombo();
  $('arenaName').textContent = cfg.arena;
  $('eSlot').style.opacity = 1; $('eBody').classList.remove('sentHome');
  battleIntro(B);
}
async function battleIntro(myB) {
  const cfg = myB.cfg, E = ENEMIES[cfg.enemy];
  const art = E.custom ? dragonSVG() : monsterSVG(E);
  showScreen(`<div class="box center" style="max-width:820px"><div style="font-size:20px;color:#cbb8ff;letter-spacing:3px">${cfg.boss ? 'FINAL BATTLE' : 'ARENA ' + (myB.i + 1) + ' OF 3'}</div>
    <h1>${cfg.arena}</h1><div class="art" style="height:210px;width:${E.custom ? 260 : 220}px;margin:0 auto;transform:scaleX(-1)">${art}</div>
    <h2 style="color:#ff6a3d">vs ${E.name}</h2><p>${cfg.intro}</p>
    <div class="row mt"><button class="big-btn" data-primary id="fightBtn">${cfg.boss ? 'FACE THE DRAGON 🐉' : 'FIGHT! ⚔'}</button></div></div>`);
  if (cfg.boss) { SFX.roar(); shake(14); }
  await waitClick('#fightBtn');
  if (B !== myB) return;
  hideScreen();
  if (ENEMY_LINES[cfg.enemy]) setTimeout(() => { if (B === myB) sayAt('eSlot', pick(ENEMY_LINES[cfg.enemy].start), 2600); }, 300);
  if (cfg.boss) {
    mrSay(pick(MR_LINES.boss));
    if (!S.learned.includes('review')) { await ruleIntro('review', { boss: true }); if (B !== myB) return; }
  } else {
    if (myB.i === 2) mrSay(pick(MR_LINES.start));
    await ruleIntro(cfg.rules[0]);
    if (B !== myB) return;
  }
  if (!(await gateRun(myB))) return;
  nextTurn(myB);
}

/* ---------- real-time GATE RUN between encounters (run.js) ---------- */
const RUN_EVERY = { normal: 7, boss: 9 };
const ENEMY_LINES = {
  snorklet: { start: ['Blub! You cannot spell past ME!', 'Snork snork! Hard words first!'], hit: ['Blub?!', 'My snorkel!', 'Not fair, that was spelled right!'], home: 'Blub blub... bye!' },
  fizzmoth: { start: ['Fizz! My words are WEIRD!', 'Bzzz, i before e... or is it?'], hit: ['Fzzt!', 'My wings!', 'Okay, that was correct...'], home: 'Fizzzz... going home!' },
  grumble: { start: ['Hmph. Mr. M trained me.', 'Grumble grumble. Spell THIS.'], hit: ['Grrr!', 'Grumble!', 'My glasses!'], home: 'Grumble... fine, you win.' },
  dragon: { start: ['ROAR! I ate the Spellbook!', 'Only the HARDEST words, little monster!'], hit: ['RAWR! A perfect spell?!', 'My pages!', 'Impossible!'], home: 'I will... return the book...' }
};
const HERO_LINES = { hit: ['Take that!', 'Spelled it!', 'Boom!', 'Easy peasy!', 'Rule power!'], ouch: ['Oops...', 'Hmm, the rule!', 'Got it next time!'] };
function sayAt(slotId, txt, ms) {
  const slot = $(slotId); if (!slot || !txt) return;
  let b = slot.querySelector('.sayB');
  if (!b) { b = document.createElement('div'); b.className = 'sayB'; slot.appendChild(b); }
  b.textContent = txt; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), ms || 1900);
}
async function gateRun(myB) {
  if (!window.SBRun) return true;
  S.locked = true; S.mode = null;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  const inp = $('spellIn'); inp.blur(); inp.disabled = true; $('castBtn').disabled = true;
  $('choices').innerHTML = '';
  S.runs++;
  const rc = (RULES[myB.cfg.rules[myB.phase === 'B' ? 1 : 0]] || RULES[RULE_ORDER[S.runs % 6]]).color;
  const res = await window.SBRun.start({
    theme: myB.cfg.theme, boss: myB.boss, seed: S.runs * 7919 + myB.i * 131 + Math.floor(Math.random() * 1000), first: S.runs === 1,
    hero: Object.assign(playerLook(), { name: pName() }), ruleColor: rc, sfx: SFX, tone: (f, d, ty, v, at, f2) => tone(f, d, ty, v, at, f2)
  });
  if (B !== myB || res.aborted) return false;
  myB.sinceRun = 0;
  S.runDodges += res.dodges; S.runOrbs += res.orbs;
  if (res.orbs) { S.gems += res.orbs; hudGems(true); }
  S.score += res.dodges * 15 + res.orbs * 10; hudRace();
  if (res.charged) { S.charge = 3; banner('⚡ SPELL CHARGE x1.5', '#4fe3ff'); SFX.legendary(); }
  else banner('SPELL GATE!', rc);
  if (res.hits === 0 && res.falls === 0 && res.dodges >= 3) setTimeout(() => praise('Flawless Gate Run: ' + res.dodges + ' dodges and not one hit!', '#4fe3ff'), 500);
  else if (res.dodges >= 4) setTimeout(() => praise(res.dodges + ' dodges! Mr. Mudabbir is running out of paper planes.', '#4fe3ff'), 500);
  await sleep(700);
  return B === myB;
}

/* ---------- item selection ---------- */
const CONTRAST = { double: ['N'], dropE: ['K'], yToI: ['Y', 'X'], stress: ['N'], plural: ['S', 'VES', 'IES', 'OES'], ieEi: ['c', 'ay'] };
function pickFrom(rule, target, allowCrit, preferOps) {
  let cands = ITEMS.filter(it => it.skill === rule && !S.used.has(it.id));
  if (!cands.length) { ITEMS.filter(it => it.skill === rule).forEach(it => S.used.delete(it.id)); cands = ITEMS.filter(it => it.skill === rule && it.id !== (S.cur && S.cur.id)); }
  let best = null, bs = 1e9;
  cands.forEach(it => {
    let sc = Math.abs(it.diff - target) + Math.random() * 0.9;
    if (it.crit && !allowCrit) sc += 6;
    if (preferOps && !preferOps.includes(it.op)) sc += 1.6;
    if (sc < bs) { bs = sc; best = it; }
  });
  return best;
}
function similarItem(it) {
  const pool = ITEMS.filter(x => x.skill === it.skill && x.id !== it.id && !S.used.has(x.id));
  const tiers = [pool.filter(x => x.why === it.why), pool.filter(x => x.op === it.op), pool];
  for (const t of tiers) if (t.length) { t.sort((a, b) => Math.abs(a.diff - it.diff) - Math.abs(b.diff - it.diff) + (Math.random() - 0.5)); return t[0]; }
  return null;
}
function chooseItem(b) {
  const di = S.retryQ.findIndex(r => r.due <= S.tg);
  if (di >= 0) {
    const r = S.retryQ.splice(di, 1)[0];
    const it = similarItem(r.item);
    if (it) return { it, retry: true };
  }
  const cfg = b.cfg;
  if (b.boss) {
    b.bossN++;
    if ((b.bossN === 3 || (b.bossStage === 2 && b.bossN % 3 === 0))) {
      const rv = ITEMS.filter(x => x.skill === 'review' && !S.used.has(x.id));
      if (rv.length) return { it: pick(rv) };
    }
    b.rc = b.rc || {};
    const order = shuffle(RULE_ORDER);
    order.sort((a, c) => ((b.rc[a] || 0) - (b.rc[c] || 0)) * 2 - (S.m[a].w - S.m[c].w) * 0.4 + (Math.random() - 0.5));
    for (const r of order) {
      const cs = ITEMS.filter(x => x.skill === r && !S.used.has(x.id) && (x.crit || x.diff >= 4));
      if (cs.length) { cs.sort((a, c) => (c.crit - a.crit) + (Math.random() - 0.5) * 1.2); b.rc[r] = (b.rc[r] || 0) + 1; return { it: cs[0] }; }
    }
    return { it: pickFrom(pick(RULE_ORDER), 5, true) };
  }
  if (b.phase === 'A' || b.phase === 'B') {
    const rule = cfg.rules[b.phase === 'A' ? 0 : 1];
    const k = b.pc, target = cfg.targets[Math.min(4, k)];
    return { it: pickFrom(rule, target, k >= cfg.critFrom, (k === 2 || k === 4) ? CONTRAST[rule] : null) };
  }
  // mixed
  const roll = Math.random();
  let rule;
  b.rc = b.rc || {};
  const least = list => shuffle(list).sort((x, y) => (b.rc[x] || 0) - (b.rc[y] || 0))[0];
  if (S.learned.includes('review') && b.i === 2 && roll < 0.2) rule = 'review';
  else if (cfg.review.length && roll < 0.45) rule = least(cfg.review);
  else rule = least(cfg.rules);
  b.rc[rule] = (b.rc[rule] || 0) + 1;
  return { it: pickFrom(rule, ri(cfg.mix[0], cfg.mix[1]), Math.random() < cfg.critP) };
}
function chooseMode(it, retry) {
  if (it.kind === 'choice') return 'choice';
  if (it.kind === 'build') return 'type';
  if (retry || (B && B.boss)) return 'type';
  return Math.random() < (it.kind === 'gap' ? 0.3 : 0.25) ? 'choice' : 'type';
}

/* ---------- turn ---------- */
async function nextTurn(myB) {
  if (B !== myB || myB.done) return;
  if (myB.sinceRun >= (myB.boss ? RUN_EVERY.boss : RUN_EVERY.normal)) { if (!(await gateRun(myB))) return; }
  myB.sinceRun++;
  if (!myB.boss) {
    if (myB.phase === 'A' && myB.pc >= 5) { myB.phase = 'B'; myB.pc = 0; await sleep(500); await ruleIntro(myB.cfg.rules[1]); if (B !== myB) return; }
    else if (myB.phase === 'B' && myB.pc >= 5) {
      myB.phase = 'mix';
      if (myB.i === 2 && !S.learned.includes('review')) { await sleep(500); await ruleIntro('review', { bonus: true }); if (B !== myB) return; }
      banner('MIXED SPELLS!', '#4fe3ff'); await sleep(900); if (B !== myB) return;
    }
  }
  S.tg++; myB.turnsInBattle++;
  const { it, retry } = chooseItem(myB);
  S.used.add(it.id);
  S.cur = it; S.curRetry = !!retry; S.mode = chooseMode(it, retry); S.bet = 0;
  // bet offer
  if (!retry && S.gems >= 20 && S.tg - S.lastBet >= ri(5, 7) && myB.turnsInBattle > 2) {
    S.lastBet = S.tg;
    await betOffer(it);
    if (B !== myB) return;
  }
  if (myB.boss) {
    // dragon hurls the page that carries the word
    const from = center($('eSlot'), 0.3), to = center($('card'), 0.5);
    SFX.whoosh();
    await proj(from, to, { kind: 'page', dur: 26, arc: 60, color: '#fff', trail: '#ffb070', size: 10 });
    if (B !== myB) return;
  }
  present(it);
}
function present(it) {
  const R = RULES[it.skill];
  const card = $('card');
  card.style.setProperty('--rc', R.color);
  $('cardIcon').textContent = R.icon; $('cardName').textContent = R.name; $('cardTag').textContent = '· ' + R.tag;
  $('cardDiff').textContent = '★'.repeat(it.diff) + '☆'.repeat(5 - it.diff);
  const badge = $('cardBadge');
  badge.className = ''; badge.textContent = '';
  if (S.bet) { badge.className = 'bet'; badge.textContent = '💰 BET ' + S.bet; }
  else if (S.curRetry) { badge.className = 'retry'; badge.textContent = '↻ RETRY: same rule, new word'; }
  else if (S.charge > 0) { badge.className = 'charge'; badge.textContent = '⚡ CHARGED x1.5 (' + S.charge + ' left)'; }
  else if (B && B.boss) { badge.className = 'boss'; badge.textContent = it.crit ? '🐉 RULE BREAKER ATTACK · CRIT x2' : '🐉 DRAGON ATTACK'; }
  card.classList.toggle('hasBadge', !!badge.className);
  const P = $('cardPrompt'); P.style.fontSize = ''; P.style.whiteSpace = ''; P.style.lineHeight = '';
  let hint = '';
  if (it.kind === 'build') {
    P.innerHTML = `${esc(it.base)} <span class="plus">+</span> ${esc(it.suffix)}`;
    hint = it.stress ? `Say it: <b style="color:#ffd23f">${esc(it.stress)}</b> · cast the new word` : 'Cast the new word. Check the rule first!';
  } else if (it.kind === 'plural') {
    P.innerHTML = `one ${esc(it.base)} → two <span class="gap">___</span>`;
    hint = 'Cast the plural (more than one).';
  } else if (it.kind === 'gap') {
    const w = it.answer, pos = it.gapPos;
    P.innerHTML = `${esc(w.slice(0, pos))}<span class="slot"></span><span class="slot"></span>${esc(w.slice(pos + 2))}`;
    hint = `Clue: ${esc(it.clue)}`;
  } else {
    P.innerHTML = esc(it.prompt).replace('___', '<span class="gap">___</span>');
    P.style.fontSize = '32px'; P.style.whiteSpace = 'normal'; P.style.lineHeight = '1.15';
    hint = 'Pick the right sound-alike.';
  }
  if (B && B.boss && it.kind !== 'choice') hint = `<b style="color:#ff9440">${it.crit ? 'A RULE BREAKER flies at you! Type it right to block.' : 'The dragon hurls a hard word! Type it to block.'}</b>${it.stress ? ` Say it: <b style="color:#ffd23f">${esc(it.stress)}</b>` : it.kind === 'gap' ? ` Clue: ${esc(it.clue)}` : ''}`;
  $('cardHint').innerHTML = hint;
  anim(card, 'flipIn', 500);
  const inp = $('spellIn'), tr = $('typeRow'), ch = $('choices');
  if (S.mode === 'type') {
    tr.style.display = 'flex'; ch.style.display = 'none'; ch.innerHTML = '';
    inp.value = ''; inp.disabled = false; $('castBtn').disabled = false;
    $('actHint').innerHTML = it.kind === 'gap' ? 'Type the whole word (or just the 2 missing letters), then <span class="kbd">Enter</span>.' : 'Type the whole word, then press <span class="kbd">Enter</span> to cast.';
    setTimeout(() => inp.focus(), 30);
  } else {
    tr.style.display = 'none'; ch.style.display = 'flex';
    const opts = shuffle([it.answer].concat(it.traps.slice(0, 2)));
    ch.innerHTML = opts.map((o, i) => `<button class="choice" data-v="${esc(o)}"><span class="k">${i + 1}</span>${esc(o)}</button>`).join('');
    ch.querySelectorAll('.choice').forEach(b => b.addEventListener('click', () => submit(b.dataset.v)));
    $('actHint').innerHTML = 'Quick spell! Click the right spelling or press <span class="kbd">1</span> <span class="kbd">2</span> <span class="kbd">3</span>.';
  }
  S.locked = false;
}
function checkAnswer(it, v) {
  const a = norm(v);
  if (!a) return false;
  if (a === norm(it.answer)) return true;
  if (it.alt && it.alt.some(x => norm(x) === a)) return true;
  if (it.kind === 'gap' && a === it.pair) return true;
  return false;
}
async function submit(v) {
  if (S.locked || !B || B.done || !S.cur) return;
  const it = S.cur;
  if (S.mode === 'type' && !norm(v)) { anim($('spellIn'), 'shake', 400); return; }
  S.locked = true; $('spellIn').disabled = true; $('castBtn').disabled = true;
  const myB = B, ok = checkAnswer(it, v);
  S.answered++;
  const m = S.m[it.skill];
  if (ok) { m.c++; m.mp = Math.min(5, m.mp + (it.crit ? 1.5 : 1)); }
  else { m.w++; m.mp = Math.max(0, m.mp - 1); }
  m.mastered = isMastered(m);
  if (!myB.boss && (myB.phase === 'A' || myB.phase === 'B')) myB.pc++;
  if (ok) await onCorrect(it, myB); else await onWrong(it, v, myB);
}

// Mr. Mudabbir races close: he gains a steady amount plus part of any gap, so an accurate player
// leads by about one spell and every miss lets him catch up or pass. A sloppy run loses.
let decoyUntil = 0; const decoyOn = () => performance.now() < decoyUntil;
window.addEventListener('pq:decoy', (e) => {
  const ms = (e.detail && e.detail.ms) || 8000;
  decoyUntil = performance.now() + ms;
  try { SFX.coin(); } catch (_) {}
  [['eSlot', 'dq', '?', 'top:30px;right:60px;font:900 54px sans-serif;color:#ffd23f;text-shadow:0 0 14px #ffd23f,0 3px 0 #14092b'],
   ['pSlot', 'dl', '', 'bottom:10px;right:-60px;width:44px;height:58px;border-radius:12px;background:radial-gradient(circle,#fff 10%,#ffd25e 45%,rgba(255,210,94,0) 75%);box-shadow:0 0 36px 14px rgba(255,210,94,.7)']].forEach(([slot, id, txt, css]) => {
    const s = $(slot); if (!s) return; const old = $(id); if (old) old.remove();
    const d = document.createElement('div'); d.id = id; d.textContent = txt; d.style.cssText = 'position:absolute;z-index:30;pointer-events:none;animation:bossPulse 0.5s ease-in-out infinite alternate;' + css;
    s.appendChild(d); setTimeout(() => d.remove(), ms);
  });
  sayAt('eSlot', 'Ooh, what is THAT?', 2000);
});
function ghostTick() {
  if (decoyOn()) { hudRace(); return; } // decoy: Mr. Mudabbir is distracted, scores nothing
  const gap = S.score - S.ghost;
  let g = ri(70, 110) + Math.max(-60, Math.min(260, gap * 0.45));
  if (Math.random() < 0.12) g = ri(25, 60); // he fumbles a spell sometimes
  S.ghost += Math.max(20, Math.round(g));
  hudRace();
}
async function onCorrect(it, myB) {
  window.PQ && window.PQ.correct();
  S.correct++; S.combo++; S.bestCombo = Math.max(S.bestCombo, S.combo);
  const crit = !!it.crit;
  const elapsed = (Date.now() - S.t0) / 60000;
  let dmg = 8 + (has('storm') ? 3 : 0) + Math.min(S.combo, 6) * (has('combo') ? 1 : 0.5);
  if (crit) dmg *= has('dark') ? 2.6 : 2;
  if (!myB.boss && elapsed > 12) dmg *= 2;
  if (myB.boss && elapsed > 15) dmg *= 1.6;
  const charged = S.charge > 0;
  if (charged) { dmg *= 1.5; S.charge--; }
  dmg = Math.round(dmg);
  const R = RULES[it.skill];
  const pS = $('pSlot'), eS = $('eSlot');
  SFX.cast();
  anim($('pBody'), 'lunge', 460);
  const from = center(pS, 0.5), to = center(eS, 0.55);
  const col = R.color, ac = auraColor();
  const k = it.skill;
  const launches = [];
  if (k === 'double') { launches.push(proj(from, to, { color: col, arc: 60 })); await sleep(90); launches.push(proj(from, to, { color: col, arc: 110 })); }
  else if (k === 'dropE') launches.push(proj(from, to, { color: col, size: 20, wob: 14, dur: 40 }));
  else if (k === 'yToI') launches.push(proj(from, to, { color: col, kind: 'shard', size: 14, arc: 90 }));
  else if (k === 'plural') { [40, 90, 140].forEach(a => launches.push(proj(from, to, { color: col, arc: a, size: 10 }))); }
  else if (k === 'ieEi') { launches.push(proj(from, to, { color: col, wob: 18, phase: 0 })); launches.push(proj(from, to, { color: '#fff', wob: 18, phase: Math.PI, size: 9 })); }
  else if (k === 'stress') launches.push(proj(from, to, { color: col, size: 24, arc: 150, dur: 40, trail: '#ffd23f' }));
  else launches.push(proj(from, to, { color: col, arc: 80 }));
  if (ac) launches.push(proj(from, to, { color: ac, size: 8, arc: 30, trail: ac }));
  await launches[0];
  if (B !== myB) return;
  // impact
  anim($('eBody'), 'hit', 420);
  burst(to.x, to.y, [col, '#fff', ac || col], crit ? 70 : 34, crit ? 13 : 8, crit ? 9 : 6);
  ring(to.x, to.y, col, crit ? 160 : 90);
  if (crit) {
    hitStop(150); shake(20); SFX.crit(); S.crits++;
    banner('CRITICAL! ' + (has('dark') ? 'DARK x2.6' : 'x2'), has('dark') ? '#c77dff' : '#ffd23f');
    if (has('dark')) burst(to.x, to.y, ['#9b4dff', '#2a0f6c', '#e2d0ff'], 50, 10, 10, { g: -0.1 });
  } else { shake(7); SFX.hit(); }
  dmgText(to.x + rand(-30, 30), to.y - 90, '-' + dmg + (charged ? ' ⚡' : ''), crit ? '#ffd23f' : charged ? '#4fe3ff' : '#fff', crit);
  if (charged) ring(to.x, to.y, '#4fe3ff', 200);
  const EL = ENEMY_LINES[myB.cfg.enemy];
  if (EL && (crit || Math.random() < 0.3)) sayAt('eSlot', pick(EL.hit));
  else if (Math.random() < 0.25) sayAt('pSlot', pick(HERO_LINES.hit));
  let total = dmg;
  if (has('echo') && Math.random() < 0.25) {
    await sleep(220); if (B !== myB) return;
    const e2 = Math.round(dmg * 0.6); total += e2;
    proj(from, to, { color: '#ff4fd8', size: 9, arc: 40, dur: 20 }).then(() => { burst(to.x, to.y, '#ff4fd8', 20, 6, 5); dmgText(to.x + 40, to.y - 60, 'ECHO -' + e2, '#ff4fd8'); SFX.hit(); });
  }
  if (S.egg.hatched) {
    const bf = center($('buddy'), 0.5), e3 = 4; total += e3;
    proj(bf, to, { color: '#7fffd4', size: 8, arc: 70, dur: 26, trail: '#ff6ad5' }).then(() => { burst(to.x, to.y, ['#7fffd4', '#ff6ad5', '#ffd23f'], 18, 6, 5); dmgText(to.x - 40, to.y - 50, '-' + e3, '#7fffd4'); });
  }
  // keep both new rules taught before an early knockout
  const floor = (!myB.boss && myB.phase !== 'mix') ? Math.ceil(myB.emax * 0.22) : 0;
  myB.ehp = Math.max(floor, myB.ehp - total);
  hudHp();
  // score + gems
  let pts = 100 + S.combo * 15 + (crit ? 100 : 0);
  let g = 5 + Math.min(S.combo, 5) + (crit ? 10 : 0);
  if (has('gem')) g = Math.round(g * 1.5);
  if (S.bet) { g += S.bet * 2; pts += S.bet * 4; S.betsWon++; dmgText(center($('gems'), .5).x, 90, '+' + S.bet * 2 + ' 💎 BET WON', '#ffd23f'); }
  S.score += pts; S.gems += g; SFX.coin(); hudGems(true); hudCombo();
  // golden surprise
  if (Math.random() < 0.08) {
    setTimeout(() => { S.gems += 40; hudGems(true); banner('✨ GOLDEN SPELL! +40 💎', '#ffd23f'); confetti(60); SFX.fanfare(); }, 500);
  }
  // praise (unpredictable, always for retries and crits)
  if (S.curRetry) praise('You fixed it! That fresh spell used the same rule you missed.', '#4fe3ff');
  else if (crit || Math.random() < 0.33) praise(pick(PRAISE[it.why] || PRAISE[it.op] || ['Perfect spell!']), R.color);
  // egg
  if (crit && S.egg.found && !S.egg.hatched) {
    S.egg.charge++; SFX.crack(); hudEgg();
    if (S.egg.charge >= 3) { await sleep(700); if (B !== myB) return; await hatchEgg(); if (B !== myB) return; }
  }
  // mastery
  const m = S.m[it.skill];
  if (isMastered(m) && !m.bannered) {
    m.bannered = true;
    setTimeout(() => { banner('RULE MASTERED: ' + R.name, R.color); SFX.legendary(); confetti(40); }, crit ? 900 : 300);
  }
  hudMastery();
  ghostTick();
  if (myB.boss && myB.bossStage === 1 && myB.ehp <= myB.emax / 2) {
    myB.bossStage = 2; await sleep(600); if (B !== myB) return;
    SFX.roar(); shake(24); banner('PAGE STORM!', '#ff3b6b');
    $('arenaBg').style.background = 'radial-gradient(80% 80% at 50% 30%,#a3122e 0%,#5a0618 50%,#1a0208 100%)';
    mrSay('Watch out, it is throwing sound-alikes now!');
  }
  await sleep(crit ? 1100 : 800);
  if (B !== myB) return;
  if (myB.ehp <= 0) victory(myB); else nextTurn(myB);
}
function mistakeName(it, v) {
  const t = norm(v), b = it.base, s = it.suffix, last = b ? b[b.length - 1] : '';
  if (it.skill === 'review') {
    if (/'/.test(t) && !/'/.test(norm(it.answer))) return 'You used an apostrophe, but nothing is being shortened here.';
    if (!/'/.test(t) && /'/.test(norm(it.answer))) return 'This one IS a short form ("it is" / "they are"), so it needs the apostrophe.';
    return 'Sound-alike trap: these words sound the same but mean different things.';
  }
  if (it.skill === 'double' || it.skill === 'stress') {
    if (it.op === 'D' && t === b + s) return `You forgot to double the ${last}.`;
    if (it.op === 'N' && t === b + last + s) return it.skill === 'stress' ? `You doubled the ${last}, but the loud part is not at the end here (or the suffix starts with a consonant).` : `You doubled the ${last}, but this word does not pass the doubling test.`;
  }
  if (it.skill === 'dropE') {
    if (it.why === 'tx' && t === b + s) return 'That is what the rule predicts, but this word is a rule breaker.';
    if (it.op === 'E' && t === b + s) return 'You kept the silent e. A vowel suffix kicks it out.';
    if (it.op === 'K' && t === b.slice(0, -1) + s) return 'You dropped the e, but this word needs to keep it.';
  }
  if (it.skill === 'yToI') {
    if (it.op === 'I' && t === b + s) return 'You kept the y, but consonant + y flips to i.';
    if (it.op === 'Y' && t === b.slice(0, -1) + 'i' + s) return 'You flipped y to i, but this one keeps its y.';
    if (it.op === 'X' && t === b + s) return 'That is what the rule predicts, but this word is a rule breaker.';
  }
  if (it.skill === 'plural') {
    if (t === b + 's' && it.op !== 'S') return 'You just added -s, but this word needs a different ending.';
    if (t === b + 'es' && it.op !== 'ES') return 'You added -es, but this word works differently.';
    if (it.traps.map(norm).includes(t)) return 'Classic trap spelling! Lots of people make this exact mistake.';
  }
  if (it.skill === 'ieEi') {
    if (t === norm(it.traps[0]) || (t.length === 2 && t === it.pair[1] + it.pair[0])) return 'You flipped the i and e.';
  }
  const a = norm(it.answer);
  let i = 0; while (i < t.length && i < a.length && t[i] === a[i]) i++;
  if (!t) return 'No spell was cast.';
  return i > 0 ? `Close! It goes wrong after "${a.slice(0, i)}".` : 'Check the very first letters.';
}
async function onWrong(it, v, myB) {
  const keepCombo = has('whisker') && !myB.whiskerUsed;
  if (keepCombo) myB.whiskerUsed = true; else S.combo = 0;
  hudCombo();
  if (S.bet) { S.gems = Math.max(0, S.gems - S.bet); S.betsLost++; hudGems(true); mrSay('Ha! I win the bet!'); }
  SFX.wrong();
  if (S.mode === 'type') anim($('spellIn'), 'shake', 400);
  const E = ENEMIES[myB.cfg.enemy];
  anim($('eBody'), 'lungeL', 460);
  await sleep(200); if (B !== myB) return;
  SFX.zap();
  const from = center($('eSlot'), 0.45), to = center($('pSlot'), 0.55);
  await proj(from, to, myB.boss ? { kind: 'page', color: '#fff', trail: '#ff6a3d', dur: 26, arc: 50, size: 10 } : { color: E.zap, kind: 'shard', size: 12, arc: 40, dur: 24, trail: '#ffffff' });
  if (B !== myB) return;
  const zd = decoyOn() ? 0 : has('frost') ? 9 : 18;
  S.hp = Math.max(0, S.hp - zd);
  if (zd) { $('pBody').classList.add('frozen'); anim($('pBody'), 'hitL', 420); }
  if (Math.random() < 0.5) sayAt('pSlot', pick(HERO_LINES.ouch));
  burst(to.x, to.y, ['#bff', '#fff', E.zap], 26, 7, 5);
  shake(zd ? 9 : 2); dmgText(to.x, to.y - 90, zd ? '-' + zd + ' ❄' : 'DECOY! 0', '#9ff');
  hudHp();
  setTimeout(() => $('pBody').classList.remove('frozen'), 700);
  if (keepCombo) praise("Rolf's Lucky Whisker saved your combo!", '#cfd8e3');
  S.retryQ.push({ item: it, due: S.tg + 2 });
  const wasLead = S.lead;
  ghostTick();
  if (S.ghost > S.score && wasLead === 'mr') mrSay(pick(['You missed, I scored!', 'Another point for me!', 'Keep missing, I keep winning!']));
  await sleep(650); if (B !== myB) return;
  await fixScreen(it, v);
  if (B !== myB) return;
  if (S.hp <= 0) {
    showScreen(`<div class="box center" style="max-width:700px"><div class="art" style="width:140px;height:140px;margin:0 auto">${catSVG()}</div>
      <h2>${pName()} needs a breather!</h2><p>Rolf the cat brings a fish snack 🐟. Full health! Your spell cards are still yours.</p>
      <div class="row mt"><button class="big-btn lime" data-primary id="restBtn">BACK IN! 💪</button></div></div>`);
    await waitClick('#restBtn'); if (B !== myB) return;
    hideScreen(); S.hp = S.maxHp; hudHp(); burst(center($('pSlot')).x, center($('pSlot')).y, ['#b6ff3b', '#fff'], 40, 8, 6);
  }
  nextTurn(myB);
}
async function fixScreen(it, v) {
  const R = RULES[it.skill];
  const typed = S.mode === 'type' ? v.trim() : v;
  showScreen(`<div class="box" style="max-width:1000px;border-color:${R.color}">
    <h2 style="color:#ff6b8f">SPELL FIZZLED! Let's fix it.</h2>
    <div class="cmp"><div class="bad">${esc(typed || '(nothing)')}</div><div style="font-size:30px;align-self:center">→</div><div class="good">${esc(it.answer)}</div></div>
    <div class="mistake">${esc(mistakeName(it, v))}</div>
    ${ruleBoxHTML(it.skill)}
    <div class="worked" id="worked"><button class="replay" id="replayBtn">↻ replay</button></div>
    <div class="row mt"><button class="big-btn lime" data-primary id="gotBtn">GOT IT ➜</button></div>
    <p class="center" style="font-size:18px;color:#9a86d8;margin-top:8px">A fresh spell with this same rule is coming soon. Get it and the rule sticks.</p></div>`);
  const host = document.createElement('div'); host.style.width = '100%'; $('worked').appendChild(host);
  const ex = exampleFromItem(it);
  playWorked(host, ex, it.skill);
  $('replayBtn').addEventListener('click', () => { SFX.click(); playWorked(host, ex, it.skill); });
  await waitClick('#gotBtn');
  workedRun++;
  hideScreen();
}
async function betOffer(it) {
  const R = RULES[it.skill];
  const half = Math.max(20, Math.floor(S.gems / 2 / 5) * 5);
  mrSay(pick(MR_LINES.bet));
  showScreen(`<div class="box center" style="max-width:820px;border-color:#ffd23f">
    <h2 style="color:#ffd23f">💰 HIGH-STAKES SPELL</h2>
    <p>Mr. Mudabbir bets you will MISS the next spell:</p>
    <p style="font-size:30px;margin:10px 0;color:${R.color}">${R.icon} ${esc(R.name)} &nbsp; <span style="color:#ffd23f">${'★'.repeat(it.diff)}${'☆'.repeat(5 - it.diff)}</span></p>
    <p>Bet gems. Get it right and you win DOUBLE back. You have 💎 ${S.gems}.</p>
    <div class="row mt"><button class="betBtn" data-b="0">No bet</button><button class="betBtn" data-b="20">Bet 💎 20</button>${half > 20 && half <= S.gems ? `<button class="betBtn" data-b="${half}">Bet 💎 ${half}</button>` : ''}</div></div>`);
  const el = await waitClick('.betBtn');
  S.bet = +el.dataset.b;
  if (S.bet) { SFX.coin(); mrSay('Oh, you are ON.'); }
  hideScreen();
}

/* ---------- egg ---------- */
function findEgg(ev) {
  if (ev) ev.stopPropagation();
  if (S.egg.found) return;
  auInit();
  S.egg.found = true;
  const el = $('hiddenEgg'); const c = center(el, .5);
  burst(c.x, c.y, ['#fff', '#ffd23f', '#c77dff', '#4fe3ff'], 60, 9, 7); ring(c.x, c.y, '#ffd23f', 120);
  el.remove(); SFX.legendary(); hudEgg();
  banner('🥚 SECRET FOUND!', '#ffd23f');
  praise('A mystery egg! It is warm... Rule-breaker CRITICAL spells will hatch it (0/3).', '#ffd23f');
  if (S.mode === 'type' && !S.locked) setTimeout(() => $('spellIn').focus(), 50);
}
async function hatchEgg() {
  S.egg.hatched = true;
  showScreen(`<div class="box center" style="max-width:760px;border-color:#ffd23f"><div class="rarity r-legendary">★ LEGENDARY ★</div>
    <div id="hatchArt" class="art" style="width:240px;height:240px;margin:0 auto">${eggSVG(2)}</div>
    <h1 id="hatchTxt">The egg is hatching...</h1><p id="hatchP">&nbsp;</p>
    <div class="row mt"><button class="big-btn gold" data-primary id="hatchBtn" style="visibility:hidden">WELCOME, LEXIWYRM! 🌈</button></div></div>`);
  for (let i = 0; i < 3; i++) { await sleep(450); SFX.crack(); anim($('hatchArt'), 'wob', 400); $('hatchArt').classList.add('wob'); }
  await sleep(400);
  $('hatchArt').innerHTML = monsterSVG(lexiLook()); $('hatchArt').classList.add('evolving');
  SFX.legendary(); confetti(120); const c = center($('hatchArt'), .5); burst(c.x, c.y, ['#7fffd4', '#ff6ad5', '#ffd23f', '#fff'], 90, 12, 8);
  $('hatchTxt').textContent = 'LEXIWYRM hatched!';
  $('hatchP').textContent = 'A legendary rainbow wyrm made of every spelling rule. It joins your team and zaps after every spell you cast.';
  $('hatchBtn').style.visibility = 'visible';
  await waitClick('#hatchBtn');
  hideScreen(); renderPlayer(); hudEgg();
}

/* ---------- victory / rewards ---------- */
async function victory(myB) {
  myB.done = true; S.locked = true;
  const E = ENEMIES[myB.cfg.enemy];
  $('eBody').classList.add('sentHome');
  if (ENEMY_LINES[myB.cfg.enemy]) sayAt('eSlot', ENEMY_LINES[myB.cfg.enemy].home, 2000);
  SFX.fanfare(); confetti(myB.boss ? 200 : 90);
  banner(myB.boss ? 'THE DRAGON FLIES HOME!' : E.name + ' SENT HOME!', '#b6ff3b');
  S.score += 300; S.ghost += 260; hudRace();
  dmgText(center($('gems'), .5).x + 200, 90, '+300 ARENA BONUS', '#b6ff3b');
  if (myB.i === 2) mrSay(pick(MR_LINES.win), 3500);
  await sleep(1900);
  if (B !== myB) return;
  if (myB.boss) { finale(); return; }
  await lootChest();
  if (B !== myB) return;
  await upgradePick();
  if (B !== myB) return;
  if (myB.i === 0 || myB.i === 2) { await evolve(); if (B !== myB) return; }
  S.hp = S.maxHp;
  startBattle(myB.i + 1);
}
async function lootChest() {
  showScreen(`<div class="box center" style="max-width:760px;border-color:#ffd23f"><h1>LOOT CHEST!</h1><p>Click it to crack it open.</p>
    <div class="mt"><span id="chest">${chestSVG(false)}</span></div><div id="lootOut" style="min-height:150px"></div>
    <div class="row mt"><button class="big-btn gold" data-primary id="lootBtn" style="visibility:hidden">COLLECT ➜</button></div></div>`);
  const ch = $('chest');
  await new Promise(res => {
    let n = 0;
    ch.addEventListener('click', () => { if (n >= 3) return; n++; SFX.thump(); ch.classList.remove('wob'); void ch.offsetWidth; ch.classList.add('wob'); if (n === 3) res(); });
  });
  const roll = Math.random() + (has('clover') ? 0.15 : 0);
  const rar = roll > 0.93 ? 'legendary' : roll > 0.72 ? 'epic' : roll > 0.4 ? 'rare' : 'common';
  let opts = LOOT[rar].filter(l => !l.cos || !S.cos[l.cos]);
  if (!opts.length) opts = LOOT.common;
  const l = pick(opts);
  S.loot.push({ nm: l.nm, ic: l.ic, rar });
  if (l.gems) { S.gems += l.gems; hudGems(true); }
  if (l.cos) { S.cos[l.cos] = true; renderPlayer(); }
  ch.innerHTML = chestSVG(true); ch.dataset.open = '1';
  const c = center(ch, .5); burst(c.x, c.y, rar === 'legendary' ? ['#ffd23f', '#fff'] : rar === 'epic' ? ['#c77dff', '#fff'] : ['#4fc3ff', '#fff'], 80, 11, 7);
  rar === 'legendary' || rar === 'epic' ? SFX.legendary() : SFX.fanfare();
  $('lootOut').innerHTML = `<div class="rarity r-${rar}">${rar.toUpperCase()}</div><div class="lootReveal">${l.ic} ${esc(l.nm)}</div>${l.gems ? `<p>+${l.gems} 💎</p>` : `<p>Your monster is wearing it now!</p>`}`;
  $('lootBtn').style.visibility = 'visible';
  await waitClick('#lootBtn');
  hideScreen();
}
async function upgradePick() {
  const opts = shuffle(UPGRADES.filter(u => !S.ups.includes(u.id))).slice(0, 3);
  if (S.ups.length === 0 && !opts.find(u => u.id === 'dark')) opts[0] = UPGRADES[0];
  showScreen(`<div class="box center" style="max-width:1020px"><h1>CHOOSE YOUR POWER</h1><p>Pick 1 of 3. Your monster keeps it for the rest of the brawl.</p>
    <div class="row mt">${opts.map(u => `<button class="upg" data-u="${u.id}" style="--uc:${u.uc}"><div class="rr">${u.rr}</div><div class="ic">${u.ic}</div><div class="nm">${esc(u.nm)}</div><div class="ds">${esc(u.ds)}</div></button>`).join('')}</div></div>`);
  const el = await waitClick('.upg');
  S.ups.push(el.dataset.u);
  const u = UPGRADES.find(x => x.id === el.dataset.u);
  hideScreen(); renderPlayer(); SFX.fanfare();
  const c = center($('pSlot'), .5); burst(c.x, c.y, [u.uc, '#fff'], 60, 9, 7); ring(c.x, c.y, u.uc, 160);
  banner(u.nm.toUpperCase() + '!', u.uc);
  await sleep(1200);
}
async function evolve() {
  const old = pName();
  S.stage = Math.min(3, S.stage + 1); S.maxHp += 20; S.hp = S.maxHp;
  showScreen(`<div class="box center" style="max-width:760px"><h1>What? ${esc(old)} is evolving!</h1>
    <div id="evoArt" style="width:300px;height:300px;margin:0 auto" class="evolving art">${monsterSVG(Object.assign(playerLook(), { stage: S.stage - 1, wings: S.stage - 1 >= 3, horns: S.stage - 1 >= 2, spikes: S.stage - 1 >= 2, ears: S.stage - 1 === 1 }))}</div>
    <h2 id="evoTxt">&nbsp;</h2><div class="row mt"><button class="big-btn lime" data-primary id="evoBtn" style="visibility:hidden">AWESOME ➜</button></div></div>`);
  SFX.whoosh();
  await sleep(1650);
  $('evoArt').innerHTML = monsterSVG(playerLook());
  SFX.legendary(); confetti(80);
  const c = center($('evoArt'), .5); burst(c.x, c.y, [STARTERS[S.starter].c1, '#fff', '#ffd23f'], 90, 12, 8); ring(c.x, c.y, '#fff', 220);
  $('evoTxt').innerHTML = `${esc(old)} evolved into <span style="color:${STARTERS[S.starter].pc}">${esc(pName().toUpperCase())}</span>!<br><span style="font-size:20px;color:#cbb8ff">+20 max health${S.stage === 3 ? ' · WINGS!' : ' · horns and spikes!'}</span>`;
  $('evoBtn').style.visibility = 'visible';
  await waitClick('#evoBtn');
  hideScreen(); renderPlayer();
}

/* ---------- finale ---------- */
function finale() {
  S.finished = true; setSong('calm');
  const mastered = RULE_ORDER.filter(r => S.m[r].mastered).length;
  const acc = S.answered ? Math.round(S.correct / S.answered * 100) : 0;
  const stars = (mastered >= 5 && acc >= 80) ? 3 : (mastered >= 3 || acc >= 70) ? 2 : 1;
  const beat = S.score > S.ghost;
  const mins = Math.max(1, Math.round((Date.now() - S.t0) / 60000));
  const minTxt = mins === 1 ? '1 minute' : mins + ' minutes';
  try {
    localStorage.setItem('pq10:' + GAME_ID, JSON.stringify({ done: true, stars, score: S.score, rulesMastered: mastered, rulesTotal: RULE_ORDER.length, secret: S.egg.found, ts: Date.now() }));
  } catch (e) { /* ignore */ }
  try { if (window.parent && window.parent !== window) window.parent.postMessage({ pq10: 'done', game: GAME_ID }, '*'); } catch (e) { /* ignore */ }
  const rows = RULE_ORDER.map(r => { const R = RULES[r], m = S.m[r];
    return `<div style="display:flex;align-items:center;gap:10px;font-size:20px;padding:2px 0;white-space:nowrap"><span style="width:34px">${R.icon}</span><span style="color:${R.color};width:190px">${R.name}</span>
      <span style="color:#cbb8ff;width:130px">${m.c}/${m.c + m.w} right</span><span>${m.mastered ? '<b style="color:#ffd23f">★ MASTERED</b>' : '<span style="color:#9a86d8">keep practicing</span>'}</span></div>`; }).join('');
  showScreen(`<div class="box" style="max-width:1080px"><div class="center"><div style="letter-spacing:4px;color:#cbb8ff">SPELLBOOK RECOVERED</div>
    <h1 style="font-size:44px;color:#b6ff3b;margin:0">CHAMPION OF SPELL BRAWL!</h1>
    <div class="bigstars">${[0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">⭐</span>`).join('')}</div></div>
    <div class="row mt">
      <div class="stat"><div class="v">${mastered}/6</div><div class="l">rules mastered</div></div>
      <div class="stat"><div class="v">${S.score}</div><div class="l">score</div></div>
      <div class="stat"><div class="v">${acc}%</div><div class="l">spells right (${S.correct}/${S.answered})</div></div>
      <div class="stat"><div class="v">x${S.bestCombo}</div><div class="l">best combo</div></div>
      <div class="stat"><div class="v">${S.crits}</div><div class="l">critical hits</div></div></div>
    <div class="row mt" style="align-items:flex-start;gap:26px">
      <div style="flex:1.3;min-width:420px">${rows}</div>
      <div style="flex:1;min-width:300px">
        <p><b style="color:#ff9440">vs Mr. Mudabbir:</b> ${beat ? `YOU WIN by ${S.score - S.ghost} points! 🏆` : `He wins by ${S.ghost - S.score}. Rematch?`}</p>
        <p class="mt"><b style="color:#ffd23f">Secret:</b> ${S.egg.hatched ? 'Found the egg AND hatched legendary Lexiwyrm! 🌈' : S.egg.found ? 'Found the mystery egg 🥚 (hatch it next time with 3 crits)' : 'Still hidden somewhere in the Crystal Caves... 🤫'}</p>
        <p class="mt"><b style="color:#4fe3ff">Loot:</b> ${S.loot.map(l => `<span class="r-${l.rar}">${l.ic} ${esc(l.nm)}</span>`).join(', ') || 'none'}</p>
        <p class="mt"><b style="color:#c77dff">Powers:</b> ${S.ups.map(u => UPGRADES.find(x => x.id === u)).map(u => u.ic + ' ' + esc(u.nm)).join(', ') || 'none'}</p>
        <p class="mt"><b style="color:#b6ff3b">Gate Runs:</b> ${S.runs} runs · ${S.runDodges} dodges · ${S.runOrbs} 💎 grabbed</p>
        <p class="mt" style="color:#9a86d8;font-size:18px">${minTxt} · ${pName()} reached stage ${S.stage}</p></div></div>
    <div class="row mt"><a class="big-btn lime" href="../index.html" style="text-decoration:none;color:#173000" data-primary>BACK TO QUEST MAP 🗺</a><button class="big-btn ghost" id="againBtn">Play again</button></div></div>`);
  confetti(150); SFX.legendary();
  scr.querySelector('#againBtn').addEventListener('click', () => { S = newState(); B = null; titleScreen(); });
}

/* ---------- rule book ---------- */
function openBook() {
  auInit(); SFX.click();
  let bk = $('book');
  if (!bk) { bk = document.createElement('div'); bk.id = 'book'; bk.className = 'screen'; document.body.appendChild(bk); }
  const list = RULE_ORDER.concat(S.learned.includes('review') ? ['review'] : []);
  bk.innerHTML = `<div class="box" style="max-width:1080px"><button class="closeX" id="bookClose">✕</button><h1>📖 Rule Book</h1>
    <p>Spell cards you have collected. Bars fill as you cast each rule correctly.</p>
    <div class="rbgrid">${list.map(r => { const R = RULES[r], m = S.m[r], l = S.learned.includes(r);
      if (!l) return `<div class="rbcard locked"><div class="rn">🔒 ??? </div><div class="rl">Win battles to unlock this spell card.</div></div>`;
      return `<div class="rbcard" style="--rc:${R.color}"><div class="rn">${R.icon} ${esc(R.name)}</div><div class="rl">${R.lines.map(esc).join('<br>')}</div><div class="rl" style="color:#ffe9a8;font-size:17px">${esc(R.small)}</div>
        <div class="ms" style="--c:${R.color}"><div class="pips">${[0, 1, 2, 3, 4].map(i => `<div class="pip ${m.mp > i ? 'on' : ''}"></div>`).join('')}</div>${m.mastered ? '<b style="color:#ffd23f">★ MASTERED</b>' : `${m.c} right · ${m.w} missed`}</div></div>`; }).join('')}</div>
    <div class="scribble">a scribble on the last page: "something speckled sleeps where the crystals grow... look low, look left"</div></div>`;
  bk.classList.add('show');
  $('bookClose').addEventListener('click', closeBook);
}
function closeBook() { const bk = $('book'); if (bk) bk.classList.remove('show'); SFX.click(); if (S.mode === 'type' && !S.locked) $('spellIn').focus(); }

/* =========================== INPUT =========================== */
$('castBtn').addEventListener('click', () => submit($('spellIn').value));
$('spellIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit($('spellIn').value); } else if (e.key.length === 1) { auInit(); SFX.tick(); } });
$('bookBtn').addEventListener('click', openBook);
$('muteBtn').addEventListener('click', () => { auInit(); setMute(!AU.muted); });
setMute(AU.muted);
document.addEventListener('keydown', e => {
  const bk = $('book');
  if (bk && bk.classList.contains('show')) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); closeBook(); } return; }
  if (scr.classList.contains('show')) {
    if (e.key === 'Enter') { const p = scr.querySelector('[data-primary]'); if (p && p.style.visibility !== 'hidden') { e.preventDefault(); p.click(); } }
    return;
  }
  if (S.mode === 'choice' && !S.locked && /^[1-3]$/.test(e.key)) { const b = $('choices').querySelectorAll('.choice')[+e.key - 1]; if (b) b.click(); }
});
$('mrFace').innerHTML += mrSVG();

/* =========================== QA HOOK =========================== */
window.__pq10 = {
  gameId: GAME_ID,
  items: ITEMS.map(it => {
    const o = { skill: it.skill, prompt: it.kind === 'gap' ? `${it.prompt} (${it.clue})` : it.prompt, answer: it.answer };
    if (it.traps) o.choices = [it.answer].concat(it.traps);
    if (it.alt && it.alt.length) o.alsoAccepted = it.alt;
    return o;
  }),
  debugSkip() {
    workedRun++;
    if (window.SBRun && window.SBRun.active()) { B = null; window.SBRun.abort(); }
    if (!S.starter) S.starter = 'gloomp';
    S.learned = RULE_ORDER.slice(); S.stage = 3; S.maxHp = 140; S.hp = 140;
    const bk = $('book'); if (bk) bk.classList.remove('show');
    hideScreen(); auInit();
    S.cur = null; S.locked = true; S.mode = null;
    $('choices').innerHTML = ''; $('choices').style.display = 'none';
    $('spellIn').value = ''; $('spellIn').disabled = true; $('castBtn').disabled = true;
    startBattle(3);
  },
  run() { return window.SBRun ? window.SBRun.state() : null; },
  current() { return S.cur ? { skill: S.cur.skill, prompt: S.cur.prompt, answer: S.cur.answer, mode: S.mode, locked: S.locked } : null; },
  state() { return { battle: S.battle, enemyHp: B && B.ehp, score: S.score, ghost: S.ghost, answered: S.answered, correct: S.correct, egg: Object.assign({}, S.egg), finished: S.finished, mastery: JSON.parse(JSON.stringify(S.m)) }; },
  bankProblems: window.SB_BANK_PROBLEMS
};

hudGems(); hudMastery(); hudRace(); renderPlayer();
$('arenaName').textContent = '';
arenaDecor('pit'); renderEnemy('snorklet');
titleScreen();
})();
