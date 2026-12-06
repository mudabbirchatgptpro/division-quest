// Arena actors: Parker (blocky hero), Rolf the cat, one guardian per world, and the Chaos Core's face.
// Pure DOM/SVG layered over the 3D scene. Game logic calls these hooks; nothing here changes scores.
const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
let getCore = () => null;

const HERO = `<svg viewBox="0 -14 96 184" shape-rendering="crispEdges">
  <g class="h-body">
    <rect x="28" y="92" width="20" height="56" fill="#2a2440"/><rect x="48" y="92" width="20" height="56" fill="#221d36"/><rect x="28" y="120" width="40" height="4" fill="#ffd23f"/>
    <rect x="28" y="146" width="20" height="10" fill="#19f0ff"/><rect x="48" y="146" width="20" height="10" fill="#19f0ff"/>
    <rect x="28" y="44" width="40" height="50" fill="#7b3cff"/><rect x="34" y="44" width="28" height="8" fill="#5b2bd6"/><rect x="28" y="44" width="40" height="50" fill="rgba(0,0,0,.18)"/>
    <path d="M50 52 L40 70 L48 70 L44 86 L58 64 L50 64 L54 52 Z" fill="#ffd700"/>
    <g class="h-armL"><rect x="14" y="44" width="14" height="44" fill="#7b3cff"/><rect x="14" y="44" width="14" height="44" fill="rgba(0,0,0,.3)"/><rect x="14" y="86" width="14" height="10" fill="#e0ac7e"/></g>
    <g class="h-armR"><rect x="68" y="44" width="14" height="44" fill="#7b3cff"/><rect x="68" y="44" width="14" height="44" fill="rgba(0,0,0,.1)"/><rect x="68" y="86" width="14" height="10" fill="#e0ac7e"/>
      <rect x="70" y="94" width="10" height="16" fill="#3a3a55"/><circle class="h-orb" cx="75" cy="114" r="7" fill="var(--a)"/></g>
    <g class="h-head"><rect x="26" y="2" width="44" height="42" fill="#e0ac7e"/><rect x="24" y="-4" width="48" height="16" fill="#ff8a2b"/><rect x="30" y="-10" width="8" height="8" fill="#ff8a2b"/><rect x="44" y="-12" width="8" height="10" fill="#ff8a2b"/><rect x="58" y="-9" width="8" height="8" fill="#e06a10"/><rect x="24" y="10" width="48" height="6" fill="#0a6a80"/><rect x="32" y="9" width="12" height="8" fill="#19f0ff"/><rect x="52" y="9" width="12" height="8" fill="#19f0ff"/><rect x="18" y="16" width="8" height="18" fill="#ffd23f"/><rect x="70" y="16" width="8" height="18" fill="#ffd23f"/>
      <g class="h-eyes"><rect x="34" y="22" width="9" height="7" fill="#fff"/><rect x="38" y="22" width="5" height="7" fill="#2d6cdf"/><rect x="53" y="22" width="9" height="7" fill="#fff"/><rect x="57" y="22" width="5" height="7" fill="#2d6cdf"/></g>
      <rect class="h-mouth" x="40" y="34" width="16" height="4" fill="#7a3d2a"/></g>
  </g>
  <ellipse class="h-shield" cx="48" cy="84" rx="50" ry="84" fill="none" stroke="#7df9ff" stroke-width="4"/>
</svg>`;

const ROLF = `<svg viewBox="0 0 90 80">
  <path class="r-tail" d="M62 66 C 84 64, 88 44, 78 34" fill="none" stroke="#7d828c" stroke-width="7" stroke-linecap="round"/>
  <ellipse cx="46" cy="60" rx="22" ry="17" fill="#8a8f99"/>
  <path d="M34 50 l4 18 M46 46 l0 22 M58 50 l-4 18" stroke="#5c6069" stroke-width="3"/>
  <ellipse cx="36" cy="76" rx="7" ry="4" fill="#9aa0aa"/><ellipse cx="56" cy="76" rx="7" ry="4" fill="#9aa0aa"/>
  <g class="r-head">
    <path d="M24 26 L28 6 L40 20 Z M68 26 L64 6 L52 20 Z" fill="#8a8f99"/><path d="M28 22 L30 12 L36 19 Z M64 22 L62 12 L56 19 Z" fill="#f2a6b5"/>
    <circle cx="46" cy="32" r="20" fill="#8a8f99"/><path d="M38 16 l2 8 M46 14 l0 9 M54 16 l-2 8" stroke="#5c6069" stroke-width="3"/>
    <g class="r-eyes"><ellipse cx="38" cy="32" rx="5" ry="6" fill="#b6ff6a"/><ellipse cx="54" cy="32" rx="5" ry="6" fill="#b6ff6a"/>
      <ellipse class="r-pup" cx="38" cy="32" rx="2" ry="5" fill="#111"/><ellipse class="r-pup" cx="54" cy="32" rx="2" ry="5" fill="#111"/></g>
    <path d="M44 40 L48 40 L46 43 Z" fill="#f2a6b5"/><path d="M46 43 q-4 4 -8 1 M46 43 q4 4 8 1" fill="none" stroke="#333" stroke-width="1.5"/>
    <path d="M30 40 l-14 -2 M30 43 l-14 3 M62 40 l14 -2 M62 43 l14 3" stroke="#ddd" stroke-width="1"/>
    <circle cx="46" cy="32" r="27" fill="rgba(180,220,255,.12)" stroke="rgba(190,230,255,.7)" stroke-width="2"/>
    <path d="M30 18 a 22 22 0 0 1 14 -10" stroke="rgba(255,255,255,.8)" stroke-width="3" fill="none" stroke-linecap="round"/>
  </g>
</svg>`;

// four guardians: same face rig, different bodies
const FOES = [
  { name: 'Glitchy the Nebula Jelly', c1: '#ff2bd6', c2: '#7a0f6b', body: `<path d="M22 92 C 22 30, 138 30, 138 92 Z" fill="url(#fg)"/><g class="f-tent">${[34, 56, 80, 104, 126].map((x, i) => `<path d="M${x} 90 q ${i % 2 ? 10 : -10} 18 0 34 q ${i % 2 ? -10 : 10} 14 0 26" fill="none" stroke="#ff7be6" stroke-width="8" stroke-linecap="round"/>`).join('')}</g><circle cx="52" cy="48" r="6" fill="rgba(255,255,255,.5)"/>`, face: 66 },
  { name: 'Shardo the Crystal Golem', c1: '#00ffc6', c2: '#00594a', body: `<polygon points="80,6 108,40 98,52 62,52 52,40" fill="#7fffe3"/><polygon points="30,52 130,52 142,120 116,150 44,150 18,120" fill="url(#fg)"/><polygon points="18,70 4,104 22,118" fill="#00c2a8"/><polygon points="142,70 156,104 138,118" fill="#00c2a8"/><polygon points="44,150 62,150 58,160 40,160" fill="#00806e"/><polygon points="98,150 116,150 120,160 102,160" fill="#00806e"/>`, face: 92 },
  { name: 'Vroom-Bot 3000', c1: '#ff7a18', c2: '#6b2000', body: `<line x1="80" y1="22" x2="80" y2="4" stroke="#ffd23f" stroke-width="4"/><circle class="f-blink" cx="80" cy="4" r="5" fill="#ff1e56"/><rect x="26" y="22" width="108" height="100" rx="22" fill="url(#fg)"/><rect x="40" y="122" width="22" height="16" fill="#555"/><rect x="98" y="122" width="22" height="16" fill="#555"/><path class="f-flame" d="M44 138 l7 20 l7 -20 Z M102 138 l7 20 l7 -20 Z" fill="#ffd23f"/><rect x="10" y="58" width="16" height="36" rx="8" fill="#c45200"/><rect x="134" y="58" width="16" height="36" rx="8" fill="#c45200"/>`, face: 64 },
  { name: 'Gridlock the Cube Owl', c1: '#b388ff', c2: '#2b1a6b', body: `<polygon points="30,30 46,6 58,30" fill="#7df9ff"/><polygon points="130,30 114,6 102,30" fill="#7df9ff"/><rect x="26" y="26" width="108" height="112" rx="8" fill="url(#fg)"/><path d="M26 60 H134 M26 96 H134 M62 26 V138 M98 26 V138" stroke="rgba(125,249,255,.35)" stroke-width="2"/><polygon points="72,84 88,84 80,96" fill="#ffd23f"/><rect x="50" y="138" width="16" height="12" fill="#ffd23f"/><rect x="94" y="138" width="16" height="12" fill="#ffd23f"/>`, face: 62 },
];
const FACE = (y) => `<g class="f-face" transform="translate(0 ${y - 66})">
  <g class="f-eyes"><ellipse cx="58" cy="62" rx="15" ry="17" fill="#fff"/><ellipse cx="102" cy="62" rx="15" ry="17" fill="#fff"/>
    <circle class="f-pup" cx="62" cy="65" r="7" fill="#14002b"/><circle class="f-pup" cx="98" cy="65" r="7" fill="#14002b"/></g>
  <g class="f-x"><path d="M48 52 l20 20 M68 52 l-20 20 M92 52 l20 20 M112 52 l-20 20" stroke="#14002b" stroke-width="6" stroke-linecap="round"/></g>
  <path class="f-brow" d="M42 42 L70 50 M118 42 L90 50" stroke="#14002b" stroke-width="6" stroke-linecap="round"/>
  <path class="f-smirk" d="M60 86 Q 82 100 104 84" fill="none" stroke="#14002b" stroke-width="6" stroke-linecap="round"/>
  <ellipse class="f-ouch" cx="80" cy="90" rx="9" ry="11" fill="#14002b"/>
</g>`;

const CORE_FACE = `<svg viewBox="0 0 160 110">
  <g class="f-eyes"><path d="M22 34 L68 46 L62 66 L28 60 Z" fill="#fff"/><path d="M138 34 L92 46 L98 66 L132 60 Z" fill="#fff"/>
    <circle class="f-pup" cx="50" cy="54" r="7" fill="#14000a"/><circle class="f-pup" cx="110" cy="54" r="7" fill="#14000a"/></g>
  <g class="f-x"><path d="M30 38 l30 26 M60 38 l-30 26 M100 38 l30 26 M130 38 l-30 26" stroke="#fff" stroke-width="7" stroke-linecap="round"/></g>
  <path class="f-smirk" d="M40 84 L56 96 L72 84 L88 96 L104 84 L120 96" fill="none" stroke="#b6ff00" stroke-width="6" stroke-linejoin="round"/>
  <ellipse class="f-ouch" cx="80" cy="90" rx="12" ry="14" fill="#14000a" stroke="#b6ff00" stroke-width="3"/>
</svg>`;

let hero, rolf, foe, foeHp, foeName, core, layer, foeIdx = -1;

export function initArena(coreScreen) {
  getCore = coreScreen;
  layer = el('div', 'arena hidden'); layer.id = 'arena';
  hero = el('div', 'actor hero', HERO + '<div class="ntag">PARKER</div>');
  rolf = el('div', 'actor rolfA', ROLF + '<div class="ntag">Rolf</div><div class="rbub hidden">!</div>');
  foe = el('div', 'actor foe', '');
  core = el('div', 'coreFace hidden', CORE_FACE);
  layer.append(hero, rolf, foe);
  $('#app').prepend(layer); $('#app').prepend(core);
  rolf.addEventListener('click', () => rolfMeow());
  requestAnimationFrame(trackCore);
  setInterval(rolfGlance, 9000);
}
export function showArena(v) { layer.classList.toggle('hidden', !v); }

export function setFoe(i) {
  foeIdx = i; const F = FOES[i];
  foe.className = 'actor foe enter';
  foe.innerHTML = `<div class="fname">${F.name}</div><div class="fhp"><div></div></div><svg viewBox="0 0 160 160"><defs><radialGradient id="fg" cx=".4" cy=".3" r=".9"><stop offset="0" stop-color="${F.c1}"/><stop offset="1" stop-color="${F.c2}"/></radialGradient></defs>${F.body}${FACE(F.face)}</svg>`;
  foeHp = foe.querySelector('.fhp div'); foeName = foe.querySelector('.fname');
  foe.style.setProperty('--fc', F.c1);
  setTimeout(() => foe.classList.remove('enter'), 700);
}
export function showFoe(v) { foe.classList.toggle('hidden', !v); }
export function foeHealth(frac) { if (foeHp) foeHp.style.width = Math.max(0, frac * 100) + '%'; }

function center(e) { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
function retrigger(e, cls, ms) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); if (ms) setTimeout(() => e.classList.remove(cls), ms); }

// a beam of light from Parker's orb to a target point
function beamTo(to, color) {
  const orb = hero.querySelector('.h-orb'); const a = center(orb);
  const dx = to.x - a.x, dy = to.y - a.y; const len = Math.hypot(dx, dy);
  const b = el('div', 'zap'); b.style.left = a.x + 'px'; b.style.top = a.y + 'px'; b.style.width = len + 'px'; b.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
  if (color) b.style.setProperty('--zc', color);
  document.body.appendChild(b); setTimeout(() => b.remove(), 520);
  const spark = el('div', 'spark'); spark.style.left = to.x + 'px'; spark.style.top = to.y + 'px'; document.body.appendChild(spark); setTimeout(() => spark.remove(), 600);
}
function coreTarget() { const c = getCore(); return c && c.visible ? { x: c.x, y: c.y } : { x: innerWidth / 2, y: innerHeight * 0.36 }; }

// right answer: Parker zaps the guardian (or the Core)
export function heroZap(target = 'foe', dmgText) {
  retrigger(hero, 'cast', 500); retrigger(rolf, 'cheer', 700);
  const to = target === 'core' ? coreTarget() : center(foe.querySelector('svg') || foe);
  setTimeout(() => {
    beamTo(to, target === 'core' ? '#b6ff00' : null);
    if (target === 'core') { retrigger(core, 'ouch', 650); }
    else { retrigger(foe, 'hit', 650); }
    if (dmgText) { const d = el('div', 'dmg', dmgText); d.style.left = to.x + 'px'; d.style.top = (to.y - 40) + 'px'; document.body.appendChild(d); setTimeout(() => d.remove(), 1000); }
  }, 140);
}
// wrong answer: the guardian (or Core) throws a harmless glitch cube that bonks Parker's shield
export function foeAttack(target = 'foe') {
  const src = target === 'core' ? coreTarget() : center(foe.querySelector('svg') || foe);
  if (target === 'core') retrigger(core, 'grin', 1300); else retrigger(foe, 'attack', 900);
  retrigger(rolf, 'scared', 1000);
  const to = center(hero);
  const cube = el('div', 'glitch' + (target === 'core' ? ' chaos' : '')); cube.style.left = src.x + 'px'; cube.style.top = src.y + 'px';
  if (target !== 'core') cube.style.setProperty('--gc', FOES[foeIdx]?.c1 || '#ff0040');
  document.body.appendChild(cube);
  requestAnimationFrame(() => requestAnimationFrame(() => { cube.style.transform = `translate(${to.x - src.x}px, ${to.y - src.y}px) rotate(540deg) scale(.7)`; }));
  setTimeout(() => { cube.remove(); retrigger(hero, 'bonk', 600); }, 430);
}
export function foeDefeat() { foe.classList.add('defeat'); retrigger(rolf, 'cheer', 1400); }
export function coreMode(v) { core.classList.toggle('hidden', !v); }
export function coreDefeat() { core.classList.add('gone'); }

// Rolf: glances toward the hidden swirl now and then; with the Sniffer ability he points and shows "!"
let sniff = false, secretOn = false;
export function rolfSniff(v) { sniff = v; }
export function secretVisible(v) { secretOn = v; }
function rolfGlance() {
  if (!secretOn || layer.classList.contains('hidden')) return;
  retrigger(rolf, 'look', sniff ? 3200 : 1800);
  if (sniff) { const b = rolf.querySelector('.rbub'); b.classList.remove('hidden'); setTimeout(() => b.classList.add('hidden'), 3000); }
}
export function rolfMeow() { retrigger(rolf, 'cheer', 700); }

function trackCore() {
  const c = getCore();
  if (c && c.visible && !core.classList.contains('hidden')) { core.style.left = c.x + 'px'; core.style.top = (c.y + c.r * 0.08) + 'px'; core.style.width = (c.r * 1.25) + 'px'; }
  requestAnimationFrame(trackCore);
}
