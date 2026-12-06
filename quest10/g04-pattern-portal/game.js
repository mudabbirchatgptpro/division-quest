import { buildBank, genSimilar, applyOps, ruleStr, ruleNice, RULES, fmt } from './items.js';
import * as S from './scene.js';
import { initAudio, sfx, startMusic, setWorld, setMuted, isMuted } from './audio.js';
import * as A from './arena.js';
import * as Fly from './flight.js';

const GAME_ID = 'g04-pattern-portal';
const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const rand = Math.random;
const pickOne = (a) => a[Math.floor(rand() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

RULES.CHAOS = { name: 'Chaos Rule', icon: '🌀', text: 'Two rules can TAKE TURNS: rule 1, rule 2, rule 1… Find whose turn is next before you calculate.', ex: { terms: ['2', '6', '12', '16', '32'], arrows: ['+4', '×2', '+4', '×2'], end: 'Turns: +4, ×2, +4, ×2 → next is +4 → 36' } };

const BANK = buildBank();
const CORE = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'];
const SKILL_LABEL = { R1: 'Step Rule', R2: 'Times Rule', R3: 'Two-Step Rule', R4: 'Jump-Count Rule', R5: 'Machine Rule', R6: 'Pair Rule', 'REV-DEC': 'Decimal Review', 'REV-DIV': 'Division Review', FIB: 'Golden Rule' };
const GENERIC_MISTAKE = {
  R1: 'Check the jump between EVERY pair of neighbors, not just the first two.',
  R2: 'The jumps were changing, so a + rule can\'t work. Divide neighbors to find the multiplier.',
  R3: 'Two-step rules need BOTH steps, in the right order.',
  R4: 'Use first term + (n − 1) jumps. The 1st term has no jump before it.',
  R5: 'The rule goes ACROSS each row: In → rule → Out.',
  R6: 'Pair term 1 with term 1, term 2 with term 2. A goes first, B second.',
  'REV-DEC': 'Count the decimal places in BOTH factors.', 'REV-DIV': 'Hold empty places with a zero, then check by multiplying.', FIB: 'Add the two terms before.',
};
const PRAISE = {
  R1: ['You checked the jump on every pair. That\'s how rule crackers work.', 'Clean jump-spotting. The portal didn\'t stand a chance.'],
  R2: ['You saw the jumps growing and switched to ×. Big brain.', 'Multiplier found. That trap catches most players.'],
  R3: ['Both steps, right order. That\'s the part most people miss.', 'Two-step rule cracked. Mr. Mudabbir looks nervous.'],
  R4: ['n − 1 jumps. You dodged the off-by-one trap!', 'You didn\'t list 50 terms. You used the shortcut. Pro move.'],
  R5: ['You read ACROSS the row, not down. That\'s the machine secret.', 'Ran the machine backward like a pro.'],
  R6: ['A across, B up. Coordinate pilot certified.', 'You matched term to term. Those points will make a straight line!'],
  'REV-DEC': ['Decimal places from BOTH factors. The decimal trap is dead.'], 'REV-DIV': ['You kept the zero in the quotient. That\'s the exact trap you beat.'], FIB: ['You found the Golden Rule!'],
};
const TAUNTS_AHEAD = ['"Lucky streak, Parker?"', '"Hmm. I may need my reading glasses."', '"Wait, you\'re AHEAD of me?"', '"I\'m just warming up…"'];
const TAUNTS_BEHIND = ['"I cracked that one in 3 seconds."', '"Patterns are my thing, kid."', '"Ha! Catch me if you can."', '"Too slow, Rule Rookie!"'];
const ABILITIES = [
  { id: 'aura', icon: '🌌', name: 'Dark Energy Aura', desc: 'Purple aura. On a 3+ streak every answer scores DOUBLE.' },
  { id: 'lens', icon: '🔍', name: 'Rule Lens', desc: 'Twice per world: reveal the first step of the fix as a hint.' },
  { id: 'magnet', icon: '🧲', name: 'Gem Magnet', desc: '+50% gems from every answer and loot drop.' },
  { id: 'shield', icon: '🛡️', name: 'Echo Shield', desc: 'First miss each world keeps your streak. In the boss, misses don\'t heal the Core.' },
  { id: 'comet', icon: '☄️', name: 'Crit Comet', desc: '25% chance: CRIT! Double points, and double damage to the boss.' },
  { id: 'luck', icon: '🍀', name: 'Loot Luck', desc: 'Loot drops more often, and rarer.' },
  { id: 'rolf', icon: '🐱', name: 'Rolf\'s Super Sniffer', desc: 'Rolf points his paw at hidden things and yells "!" when he smells a secret. Cats know…' },
];
const LOOT = [
  ['Neon Shard', 'Photon Pebble', 'Comet Crumb', 'Pixel Prism', 'Glow Bolt'],
  ['Quasar Crystal', 'Nebula Marble', 'Plasma Feather', 'Warp Coil'],
  ['Rolf\'s Space Helmet', 'Dark Matter Cube', 'Hyper Visor', 'Gravity Boots'],
  ['Supernova Core', 'Time Crystal'],
];
const TIER = ['COMMON', 'RARE', 'EPIC', 'LEGENDARY']; const TIERC = ['#dfe6f3', '#3d9bff', '#b46bff', '#ffd700']; const TIERG = [5, 15, 40, 100];

// HARDEST FIRST: world 1 opens with the toughest rules (difficulty 4-5), each world gets lighter,
// and the Chaos Core boss keeps a hard finish. Each block = rule card(s) -> flight burst -> answer gates -> lock portal questions.
const STAGES = [
  { pal: 2, name: 'HYPERSPACE HIGHWAY', tag: 'Hardest world FIRST. Jump straight to the 50th term and crack two-step rules.', blocks: () => [takeD('R4', 6, 'hard'), takeD('R3', 6, 'hard')] },
  { pal: 3, name: 'COORDINATE COSMOS', lattice: true, tag: 'Two patterns side by side. Pair them up, plot them, run machines backward.', blocks: () => [takeD('R6', 6, 'hard'), [...takeD('R5', 3, 'hard'), ...takeD('R6', 2, 'hard')]] },
  { pal: 1, name: 'CRYSTAL CANYON', tag: 'Getting lighter. Crystal machines and two-step rules, round two.', blocks: () => [takeD('R5', 5, 'mid'), [...takeD('R3', 3, 'mid'), ...takeD('R4', 2, 'mid')]] },
  { pal: 0, name: 'NEON NEBULA', tag: 'Cool-down world: step rules and times rules. Stay sharp, the Core is next!', blocks: () => [takeD('R2', 6, 'easy'), takeD('R1', 6, 'easy')] },
];
const FLY_LINES = ['Warp lane open! Grab those rings!', 'Mrrp! (Rolf says: rings = gems.)', 'Boost into a Blobling to send it home!', 'Grumble Rocks ahead. They HATE being dodged.'];
const RIVAL_FLY = ['Beep beep! Teacher coming through!', 'My cruiser has cup holders. Does yours?', 'I was flying rings before you were born, Parker.', 'Watch and learn… wait, where did that rock come from?!', 'Rolf, your pilot steers like a shopping cart!', 'Gold rings are worth 10. Not that I\'m counting. (I am.)'];

// ---------- state ----------
const G = {
  stage: -1, queue: [], score: 0, ghost: 0, gems: 50, streak: 0, best: 0, answered: 0, correct: 0, rules: new Set(), mastery: {}, loot: [], abil: new Set(),
  firstFly: false, lens: 0, shieldUsed: false, used: new Set(), boss: false, hp: 10, hpMax: 10, bossQs: 0, secret: false, inSecret: false, busy: false, skipIntro: false, retrySeed: 777, stageCorrect: 0, stageAns: 0, cur: null, bet: 0, qCount: 0, done: false,
};
const pools = {};
for (const it of BANK) if (!it.boss && it.skill !== 'FIB') (pools[it.skill] = pools[it.skill] || []).push(it);
for (const k in pools) pools[k].sort((a, b) => a.diff - b.diff);
function take(skill, n) {
  const avail = pools[skill].filter((i) => !G.used.has(i.id)); const out = [];
  if (!avail.length) return [];
  const stride = Math.max(1, avail.length / n);
  for (let k = 0; k < n && k * stride < avail.length; k++) { const it = avail[Math.floor(k * stride)]; if (!G.used.has(it.id)) { G.used.add(it.id); out.push({ q: it }); } }
  return out;
}
// hardest unused item of a skill (stretch items: growing jumps, far terms, which-pair)
function takeHard(skill, n) {
  const avail = pools[skill].filter((i) => !G.used.has(i.id)); const out = [];
  for (let k = avail.length - 1; k >= 0 && out.length < n; k--) { G.used.add(avail[k].id); out.push({ q: avail[k] }); }
  return out;
}
// difficulty band picker: hard = highest diff unused, easy = lowest, mid = diff 3-4. Returned hardest first.
function takeD(skill, n, band) {
  let avail = pools[skill].filter((i) => !G.used.has(i.id));
  if (band === 'hard') avail = avail.slice().reverse();
  else if (band === 'mid') avail = [...avail.filter((i) => i.diff >= 3 && i.diff <= 4).reverse(), ...avail.filter((i) => i.diff < 3 || i.diff > 4)];
  const out = avail.slice(0, n); out.forEach((i) => G.used.add(i.id));
  return out.sort((a, b) => b.diff - a.diff);
}
const introKey = (it) => (it.chaos ? 'CHAOS' : it.skill);
// can this item be answered by flying into a gate? (multiple choice, or a number with real-misconception distractors)
function laneOptions(it) {
  if (it.kind === 'mc') return it.choices && it.choices.length >= 2 && it.choices.every((c) => String(c).length <= 22) ? it.choices.slice() : null;
  if (it.kind === 'num') {
    const ds = Object.keys(it.why || {}).filter((v) => /^-?\d+(\.\d+)?$/.test(v) && v !== it.answer && !(Number(it.answer) >= 0 && Number(v) < 0)).slice(0, 3);
    return ds.length >= 2 ? shuffle([it.answer, ...ds]) : null;
  }
  return null;
}
// blocks of items -> queue: [rule cards] -> fly burst -> up to 2 answer gates -> lock-portal questions
function weave(blocks, opts = {}) {
  const steps = []; const seen = new Set(G.rules);
  blocks.forEach((items, bi) => {
    const lanes = [], panel = [];
    items.forEach((it) => { if (lanes.length < (opts.lanes || 2) && laneOptions(it)) lanes.push(it); else panel.push(it); });
    [...lanes, ...panel].forEach((it) => { const k = introKey(it); if (!seen.has(k) && RULES[k]) { seen.add(k); steps.push({ intro: k }); } });
    steps.push({ fly: opts.secs ? opts.secs(bi) : (G.firstFly ? 16 : 22) }); G.firstFly = true;
    lanes.forEach((q) => steps.push({ lane: q })); panel.forEach((q) => steps.push({ q }));
  });
  return steps;
}
function retryFor(skill) {
  if (skill === 'GROW') return genSimilar('GROW', G.retrySeed++);
  const spare = (pools[skill] || []).find((i) => !G.used.has(i.id));
  if (spare) { G.used.add(spare.id); return spare; }
  return genSimilar(skill, G.retrySeed++);
}
const mast = (s) => (G.mastery[s] = G.mastery[s] || { c: 0, a: 0 });
const isMastered = (s) => { const m = mast(s); return m.c >= 3 && m.c / m.a >= 0.7; };
const starsFor = (s) => { const m = mast(s); return (m.c >= 1 ? 1 : 0) + (m.c >= 3 ? 1 : 0) + (isMastered(s) ? 1 : 0); };

// ---------- HUD ----------
function setTheme(p) { const P = S.PALETTES[p]; document.documentElement.style.setProperty('--a', P.a); document.documentElement.style.setProperty('--b', P.b); $('#worldChip').textContent = P.name; }
function bump(id) { const e = $(id); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
function hud() {
  $('#youScore').textContent = G.score; $('#ghostScore').textContent = G.ghost; $('#gems').textContent = G.gems; $('#streak').textContent = G.streak; $('#ruleCount').textContent = G.rules.size;
  const mx = Math.max(G.score, G.ghost, 1); $('#raceYou').style.width = (G.score / mx * 100) + '%'; $('#raceGhost').style.width = (G.ghost / mx * 100) + '%';
  $('#abil').innerHTML = [...G.abil].map((id) => { const a = ABILITIES.find((x) => x.id === id); return `<div class="ab" title="${a.name}: ${a.desc}">${a.icon}</div>`; }).join('');
  $('#panel').classList.toggle('aura', G.abil.has('aura'));
  A.rolfSniff(G.abil.has('rolf'));
}
function toast(html, color = '#fff', ms = 2200) {
  const t = el('div', 'toast', html); t.style.borderColor = color; t.style.color = color; $('#toasts').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, ms);
}
function floater(text, color) { const f = el('div', 'floater', text); f.style.left = '50%'; f.style.top = '30%'; if (color) { f.style.color = color; f.style.textShadow = `0 0 14px ${color}, 0 3px 0 #000`; } $('#app').appendChild(f); setTimeout(() => f.remove(), 1200); }
function praise(text) { const p = el('div', 'praise', text); $('#app').appendChild(p); setTimeout(() => p.remove(), 2000); }
let tauntT = 0;
function taunt(text) {
  if (!$('#overlay').classList.contains('hidden')) return;
  if (Fly.isActive()) { Fly.say('mud', text.includes('AHEAD') || text.includes('glasses') || text.includes('Lucky') ? 'wow' : 'smug', text.replace(/"/g, ''), 2400); return; } const t = $('#taunt'); t.innerHTML = `🧑‍🏫 <b>Mr. Mudabbir:</b> ${text}`; t.classList.remove('hidden'); clearTimeout(tauntT); tauntT = setTimeout(() => t.classList.add('hidden'), 2600); }
function flash(op = 0.8) { const f = $('#flash'); f.style.transition = 'none'; f.style.opacity = op; requestAnimationFrame(() => { f.style.transition = 'opacity .7s'; f.style.opacity = 0; }); }
function shakePanel() { const p = $('#panel'); p.classList.remove('shake'); void p.offsetWidth; p.classList.add('shake'); }
function overlay(html, cls = '', keepPanel = false) { const o = $('#overlay'); o.className = cls; o.innerHTML = html; document.querySelectorAll('.praise').forEach((p) => p.remove()); if (!keepPanel) $('#panel').classList.add('hidden'); return o; }
function closeOverlay() { const o = $('#overlay'); o.className = 'hidden'; o.innerHTML = ''; delete o.dataset.book; }
function hoverSfx(root) { root.querySelectorAll('button, .pt, a').forEach((b) => b.addEventListener('mouseenter', () => sfx.hover())); }

// ---------- displays ----------
function renderDisplay(d) {
  const box = el('div', 'disp');
  if (d.type === 'seq') {
    d.terms.forEach((t, i) => {
      if (i) box.appendChild(el('span', 'arrow', '›'));
      const o = el('div', 'orb' + (t === '?' ? ' q' : '') + (t === '…' ? ' dots' : ''), t); o.style.animationDelay = (i * 0.07) + 's'; box.appendChild(o);
    });
  } else if (d.type === 'table') {
    const ins = d.rows.map((r) => r[0]), outs = d.rows.map((r) => r[1]);
    box.innerHTML = `<table class="tbl"><tr><th>IN</th>${ins.map((v) => `<td class="${v === '?' ? 'q' : ''}">${v}</td>`).join('')}</tr><tr><th>OUT</th>${outs.map((v) => `<td class="${v === '?' ? 'q' : ''}">${v}</td>`).join('')}</tr></table>`;
  } else if (d.type === 'two') {
    const cells = (arr) => arr.map((v) => `<div class="cell ${v === '?' ? 'q' : ''}">${v}</div>`).join('');
    let h = `<div class="two"><div class="lab">Pattern A<small>${d.ra}</small></div><div class="row">${cells(d.A)}</div><div class="lab">Pattern B<small>${d.rb}</small></div><div class="row">${cells(d.B)}</div>`;
    if (d.pairs) h += `<div class="lab">Pairs</div><div class="row pairs">${d.A.map((a, i) => `<div class="cell">(${a}, ${d.B[i]})</div>`).join('')}</div>`;
    box.innerHTML = h + '</div>';
  } else if (d.type === 'shape') {
    const figs = el('div', 'figs');
    d.figs.forEach((n, i) => { const f = el('div', 'fig'); const tl = el('div', 'tiles'); for (let k = 0; k < n; k++) { const t = el('div', 'tile' + (d.unit === 'stars' ? ' star' : ''), d.unit === 'stars' ? '★' : ''); t.style.animationDelay = (i * 0.2 + k * 0.03) + 's'; tl.appendChild(t); } f.appendChild(tl); f.appendChild(el('div', '', `Figure ${i + 1}: <b>${n}</b>`)); figs.appendChild(f); });
    figs.appendChild(el('div', 'fig', '<div class="bigtext">…</div>')); box.appendChild(figs);
  } else if (d.type === 'machine') {
    box.innerHTML = `<div class="machine"><div class="orb">${d.input}</div><span class="arrow">➜</span><div class="mbox">⚙️ ${d.rule}</div><span class="arrow">➜</span><div class="orb q">?</div></div>`;
  } else if (d.type === 'jumps') {
    ['T1', 'T2', 'T3', '…', 'T' + d.n].forEach((t, i) => { if (i) box.appendChild(el('span', 'arrow', i < 3 ? '⤼ jump' : '⤼')); box.appendChild(el('div', 'orb' + (t === '…' ? ' dots' : ''), t)); });
  } else if (d.type === 'text') { box.appendChild(el('div', 'bigtext', d.text)); }
  return box;
}

// ---------- input widgets ----------
function buildInput(it, onSubmit) {
  const wrap = el('div', 'ans');
  let getter = () => null;
  if (it.kind === 'num') {
    const inp = el('input', 'num'); inp.inputMode = 'decimal'; inp.autocomplete = 'off'; inp.placeholder = '?'; inp.addEventListener('input', () => sfx.type());
    const go = el('button', 'btn primary', 'Fire ⚡'); wrap.append(inp, go); getter = () => inp.value.trim();
    go.onclick = () => onSubmit(getter()); setTimeout(() => inp.focus(), 60);
  } else if (it.kind === 'mc') {
    const g = el('div', 'choices'); wrap.appendChild(g); g.style.width = '100%';
    it.choices.forEach((c, i) => { const b = el('button', 'choice', `<span class="k">${i + 1}</span><span>${c}</span>`); b.dataset.v = c; b.onclick = () => onSubmit(c, b); g.appendChild(b); });
  } else if (it.kind === 'pair') {
    const a = el('input', 'num sm'), b = el('input', 'num sm'); [a, b].forEach((x) => { x.inputMode = 'numeric'; x.placeholder = '?'; x.addEventListener('input', () => sfx.type()); });
    const go = el('button', 'btn primary', 'Fire ⚡');
    wrap.append(el('span', 'paren', '('), a, el('span', 'paren', ','), b, el('span', 'paren', ')'), go);
    getter = () => (a.value.trim() === '' || b.value.trim() === '') ? '' : `(${Number(a.value)}, ${Number(b.value)})`;
    go.onclick = () => onSubmit(getter()); setTimeout(() => a.focus(), 60);
    a.addEventListener('keydown', (e) => { if (e.key === ',' || e.key === 'Tab') { e.preventDefault(); b.focus(); } });
  } else if (it.kind === 'plot') {
    const pw = el('div', 'plotwrap'); const N = 10, P = 23, O = 30, W = O + N * P + 14, XW = W + 34;
    let svg = `<svg class="plot" width="${XW}" height="${W + 24}" viewBox="0 -24 ${XW} ${W + 24}">`;
    for (let i = 0; i <= N; i++) { svg += `<line x1="${O + i * P}" y1="${W - O}" x2="${O + i * P}" y2="${W - O - N * P}" stroke="rgba(255,255,255,${i % 5 ? .08 : .2})"/><line x1="${O}" y1="${W - O - i * P}" x2="${O + N * P}" y2="${W - O - i * P}" stroke="rgba(255,255,255,${i % 5 ? .08 : .2})"/>`; svg += `<text x="${O + i * P}" y="${W - O + 18}" text-anchor="middle">${i}</text><text x="${O - 10}" y="${W - O - i * P + 4}" text-anchor="end">${i}</text>`; }
    svg += `<text x="${O + N * P + 10}" y="${W - O + 5}" style="fill:var(--a);font-weight:800;font-size:16px">A →</text><text x="${O - 6}" y="-8" style="fill:var(--a);font-weight:800;font-size:16px">B ↑</text>`;
    for (let x = 0; x <= N; x++) for (let y = 0; y <= N; y++) svg += `<circle class="pt" data-x="${x}" data-y="${y}" cx="${O + x * P}" cy="${W - O - y * P}" r="6"/>`;
    pw.innerHTML = svg + '</svg>';
    const side = el('div', ''); const lab = el('div', 'plotsel', '( ?, ? )'); const go = el('button', 'btn primary', 'Plot it ⚡'); go.disabled = true; side.append(el('div', 'hint', 'Click a star point:'), lab, el('br'), go); pw.appendChild(side); wrap.appendChild(pw);
    let sel = '';
    pw.querySelectorAll('.pt').forEach((c) => c.addEventListener('click', () => { pw.querySelectorAll('.pt').forEach((q) => q.classList.remove('sel')); c.classList.add('sel'); sel = `(${c.dataset.x}, ${c.dataset.y})`; lab.textContent = sel; go.disabled = false; sfx.click(); }));
    getter = () => sel; go.onclick = () => onSubmit(getter());
  } else if (it.kind === 'rule') {
    const rb = el('div', 'rb'); const steps = [{ o: null, n: '' }, null];
    const chip = el('div', 'rulechip', 'Rule: ?');
    const mkRow = (idx) => {
      const r = el('div', 'rbrow'); r.appendChild(el('span', 'rbl', idx ? 'then' : 'Step 1'));
      [['+', '+'], ['-', '−'], ['x', '×'], ['/', '÷']].forEach(([o, lbl]) => { const b = el('button', 'opb', lbl); b.dataset.o = o; b.onclick = () => { steps[idx].o = o; r.querySelectorAll('.opb').forEach((q) => q.classList.toggle('on', q.dataset.o === o)); sfx.click(); upd(); r.querySelector('input').focus(); }; r.appendChild(b); });
      const inp = el('input', 'num sm'); inp.inputMode = 'decimal'; inp.placeholder = 'n'; inp.addEventListener('input', () => { steps[idx].n = inp.value.trim(); sfx.type(); upd(); });
      inp.addEventListener('keydown', (e) => { const m = { '+': '+', '-': '-', '*': 'x', 'x': 'x', '/': '/' }[e.key]; if (m && inp.value === '') { e.preventDefault(); r.querySelector(`.opb[data-o="${m}"]`).click(); } });
      r.appendChild(inp);
      if (idx) { const rm = el('button', 'btn small ghost', '✕'); rm.onclick = () => { steps[1] = null; r.remove(); add.classList.remove('hidden'); upd(); }; r.appendChild(rm); }
      return r;
    };
    const row1 = mkRow(0); const add = el('button', 'btn small ghost', '+ Add step 2');
    add.onclick = () => { steps[1] = { o: null, n: '' }; const r2 = mkRow(1); rb.insertBefore(r2, add); add.classList.add('hidden'); upd(); sfx.click(); };
    const go = el('button', 'btn primary', 'Power the portal ⚡');
    const upd = () => { const ok = steps.filter(Boolean); chip.textContent = 'Rule: ' + ok.map((s) => (s.o ? { '+': '+', '-': '−', 'x': '×', '/': '÷' }[s.o] : '?') + (s.n || '?')).join(' then '); };
    const bottom = el('div', 'rbrow'); bottom.append(chip, go);
    rb.append(row1, add, bottom); wrap.appendChild(rb);
    getter = () => { const ok = steps.filter(Boolean); if (ok.some((s) => !s.o || s.n === '' || isNaN(Number(s.n)))) return ''; return ok.map((s) => [s.o, Number(s.n)]); };
    go.onclick = () => onSubmit(getter());
    setTimeout(() => row1.querySelector('.opb').focus(), 60);
  }
  wrap._get = getter;
  return wrap;
}

function judge(it, given) {
  if (it.kind === 'rule') {
    if (!Array.isArray(given)) return { ok: false, norm: '', empty: true };
    const ok = it.pairs.every(([i, o]) => Math.abs(applyOps(i, given) - o) < 1e-6);
    return { ok, norm: ruleStr(given), ops: given };
  }
  if (given === '' || given == null) return { ok: false, empty: true };
  if (it.kind === 'num') { const v = Number(String(given).replace(/[,\s]/g, '')); if (isNaN(v)) return { ok: false, empty: true }; return { ok: Math.abs(v - Number(it.answer)) < 1e-6, norm: fmt(v) }; }
  return { ok: String(given) === it.answer, norm: String(given) };
}

// ---------- question flow ----------
const curPal = () => (G.inSecret ? 5 : G.boss ? 4 : STAGES[Math.max(0, G.stage)].pal);
let stepping = false;
async function next() {
  if (G.done || stepping) return;
  const step = G.queue.shift();
  if (!step) { if (Fly.isActive()) await dockOut(); return G.inSecret ? endSecret() : G.boss ? bossFallback() : stageClear(); }
  if (step.intro) return ruleIntro(step.intro, next);
  if (G.boss && G.bossAns >= 26) { G.queue = []; G.bossQs = 99; if (Fly.isActive()) await dockOut(); return bossFallback(); }
  if (step.fly) {
    stepping = true; launch(); await Fly.burst(step.fly, { boss: G.boss, lines: FLY_LINES }); stepping = false;
    return next();
  }
  if (step.lane) { launch(); return askLane(step.lane, step.retry); }
  if (Fly.isActive()) { stepping = true; await dockOut(); stepping = false; }
  askQuestion(step.q, step.retry);
}
// arena -> cockpit
function launch() {
  $('#panel').classList.add('hidden'); if (Fly.isActive()) return;
  A.showArena(false); A.coreMode(false); $('#secret').classList.add('hidden'); S.flightMode(true);
  const P = S.PALETTES[curPal()]; Fly.enter({ a: P.a, b: P.b, boss: G.boss }); sfx.warp(); S.warp(); flash(0.5);
}
// fly into the lock portal -> back to the arena for typed / built questions
async function dockOut() {
  $('#panel').classList.add('hidden'); $('#laneQ').classList.add('hidden');
  await Fly.dock(); flash(0.8); Fly.exit(); S.flightMode(false);
  A.showArena(true); A.coreMode(G.boss); if (!G.boss && !G.inSecret) A.showFoe(true);
  $('#secret').classList.toggle('hidden', G.secret || G.boss || G.stage === 0);
}
// answer gate: the question shows on top, the answers are portals to fly into
async function askLane(it, isRetry) {
  G.cur = it; G.bet = 0; G.qCount++; G.awaiting = false;
  const opts = laneOptions(it) || [it.answer];
  const cols = ['#ff2bd6', '#19f0ff', '#ffd23f', '#3dff8a'];
  const b = $('#laneQ'); b.innerHTML = ''; b.className = '';
  b.appendChild(el('div', 'qhead', `<span class="tag">${RULES[it.skill]?.icon || '✨'} ${it.chaos ? 'Chaos Rule' : SKILL_LABEL[it.skill]}</span><span class="diff">${'◆'.repeat(it.diff)}<span style="opacity:.25">${'◆'.repeat(5 - it.diff)}</span></span>${isRetry ? '<span class="tag" style="border-color:var(--gold)">↻ Fresh try</span>' : ''}<span class="qn">${G.boss ? 'ZAP GATE' : 'RULE GATE'}</span>`));
  b.appendChild(el('div', 'prompt', it.prompt)); b.appendChild(renderDisplay(it.display));
  b.appendChild(el('div', 'lanehint', `Steer into your answer gate, then <b>SPACE</b> to dive · or press ${opts.map((o, i) => `<span class="lk" style="--lc:${cols[i]}">${i + 1}</span>`).join('')} for autopilot`));
  const pick = await Fly.laneGate(opts, cols);
  b.classList.add('hidden');
  const r = judge(it, pick); if (r.empty) return next();
  resolve(it, r, null, isRetry);
}

function askQuestion(it, isRetry) {
  G.cur = it; G.bet = 0; G.qCount++; G.awaiting = true;
  const p = $('#panel'); p.classList.remove('hidden'); p.innerHTML = '';
  const head = el('div', 'qhead');
  head.innerHTML = `<span class="tag">${RULES[it.skill]?.icon || '✨'} ${it.chaos ? 'Chaos Rule' : SKILL_LABEL[it.skill]}</span><span class="diff">${'◆'.repeat(it.diff)}<span style="opacity:.25">${'◆'.repeat(5 - it.diff)}</span></span>${isRetry ? '<span class="tag" style="border-color:var(--gold)">↻ Fresh try</span>' : ''}<span class="qn">${G.boss ? 'ZAP ' + (G.hpMax - G.hp + 1) : G.inSecret ? 'GOLDEN LOCK' : 'Portal lock ' + G.qCount}</span>`;
  p.appendChild(head);
  p.appendChild(el('div', 'prompt', it.prompt));
  const body = el('div', '');
  if (it.kind === 'plot') { const sp = el('div', 'split'); sp.append(renderDisplay(it.display), body); p.appendChild(sp); }
  else { p.appendChild(renderDisplay(it.display)); p.appendChild(body); }
  const doAsk = () => {
    body.innerHTML = '';
    let locked = false;
    const input = buildInput(it, (given, btn) => { if (locked) return; const r = judge(it, given); if (r.empty) { shakePanel(); sfx.wrong(); return; } locked = true; resolve(it, r, btn, isRetry); });
    body.appendChild(input);
    const foot = el('div', 'qfoot');
    const hint = el('div', 'hint', it.kind === 'mc' ? 'Keys 1-4 pick an answer' : it.kind === 'rule' ? (it.skill === 'R3' || it.skill === 'R5' ? 'Tip: every two-step portal can be built as × first, then + or −.' : 'Pick ×/÷/+/− then type the number. Two-step rules need step 2.') : it.kind === 'plot' ? 'A goes across, B goes up' : 'Type it, press Enter');
    foot.appendChild(hint);
    if (G.abil.has('lens') && G.lens > 0 && it.fix.length) {
      const lb = el('button', 'btn small', `🔍 Rule Lens (${G.lens})`);
      lb.onclick = () => { G.lens--; lb.remove(); const lbx = el('div', 'lensBox', '🔍 ' + it.fix[0]); body.appendChild(lbx); sfx.power(); };
      foot.appendChild(lb);
    }
    body.appendChild(foot);
    hoverSfx(p);
  };
  // bets: every 4th question in worlds (and in boss), when he has gems
  if (!G.inSecret && G.qCount % 4 === 0 && G.gems >= 20) {
    const bet = el('div', 'bet', '🎲 Feeling sure? Bet gems you crack it:');
    [20, 50].filter((v) => v <= G.gems).forEach((v) => { const b = el('button', 'btn small', `Bet ${v} 💎`); b.onclick = () => { G.bet = v; sfx.coin(); bet.innerHTML = `<span class="betlock">🎲 ${v} gems on the line. Win = +${v * 2}!</span>`; doAsk(); }; bet.appendChild(b); });
    const nb = el('button', 'btn small ghost', 'No bet'); nb.onclick = () => { bet.remove(); sfx.click(); doAsk(); }; bet.appendChild(nb);
    body.appendChild(bet); hoverSfx(bet);
  } else doAsk();
}

function addPoints(it) {
  let pts = 100 + it.diff * 20 + Math.min(G.streak, 5) * 10; let tags = [];
  if (G.abil.has('aura') && G.streak >= 3) { pts *= 2; tags.push('AURA x2'); }
  let crit = false; if (G.abil.has('comet') && rand() < 0.25) { pts *= 2; crit = true; tags.push('CRIT!'); }
  G.score += pts; return { pts, crit, tags };
}
function ghostTurn(it) {
  if (G.inSecret) return;
  const before = G.ghost > G.score;
  // fair race: he warms up slowly in world 1, eases off when far ahead, pushes when Parker pulls away
  if (G.answered > 1) {
    let p = G.stage === 0 ? 0.62 : 0.76;
    if (G.ghost > G.score + 250) p -= 0.25; else if (G.score > G.ghost + 400) p += 0.12;
    if (rand() < p && !(window.PQ && window.PQ.decoyActive())) G.ghost += 100 + it.diff * 20 + (G.boss ? 20 : 0);
  }
  const ahead = G.score > G.ghost;
  if (rand() < 0.22 || (before && ahead)) taunt(pickOne(ahead ? TAUNTS_AHEAD : TAUNTS_BEHIND));
}
function rollLoot() {
  const luck = G.abil.has('luck'); if (rand() > (luck ? 0.55 : 0.35)) return;
  const w = luck ? [40, 35, 20, 5] : [60, 28, 10, 2]; let r = rand() * 100, t = 0; while (r > w[t]) { r -= w[t]; t++; }
  const name = pickOne(LOOT[t]); G.loot.push({ name, tier: t }); let g = TIERG[t]; if (G.abil.has('magnet')) g = Math.round(g * 1.5); G.gems += g;
  setTimeout(() => { sfx.loot(t); toast(`${TIER[t]} LOOT!<small>${name} · +${g} 💎</small>`, TIERC[t], 2600); if (t >= 2) { S.burst(TIERC[t], 50); flash(0.25); } hud(); }, 350);
}

function resolve(it, r, btn, isRetry) {
  G.awaiting = false; if (G.boss) G.bossAns = (G.bossAns || 0) + 1;
  G.answered++; G.stageAns++; const m = mast(it.skill); m.a++;
  if (r.ok) {
    G.correct++; G.stageCorrect++; m.c++; G.streak++; G.best = Math.max(G.best, G.streak);
    window.PQ && window.PQ.correct();
    const { pts, crit, tags } = addPoints(it);
    let gems = 8 + Math.floor(rand() * 10); if (G.bet) gems += G.bet * 2; if (G.abil.has('magnet')) gems = Math.round(gems * 1.5); G.gems += gems;
    sfx.correct(); floater(`+${pts}${tags.length ? ' ' + tags.join(' ') : ''}`, crit ? '#ffd700' : null); bump('#youScore'); bump('#gems');
    if (G.bet) toast(`BET WON! +${G.bet * 2} 💎`, '#ffd700');
    if (btn) btn.classList.add('right');
    if (G.boss) { const dmg = crit ? 2 : 1; G.hp = Math.max(0, G.hp - dmg); sfx.zap(); if (Fly.isActive()) { Fly.zapFx(true); Fly.msg(crit ? '⚡ CRIT ZAP −2' : '⚡ ZAP −1', '#b6ff00', 1200); } else { S.beam(); A.heroZap('core', crit ? 'CRIT −2' : '−1'); } setTimeout(() => { S.coreHit(G.hp / G.hpMax); S.doShake(0.6); S.doHitStop(110); sfx.boom(); bossHud(); retrig('#bossbar', 'hurt'); }, 120); }
    else if (!G.inSecret) { if (Fly.isActive()) { Fly.zapFx(true); { const f = Fly.state(); S.burst(S.PALETTES[curPal()].b, 30, { x: f.x, y: f.y + 0.5, z: -1 }); } } else A.heroZap('foe'); setTimeout(() => A.foeHealth(1 - G.stageCorrect / G.stageTarget), 200); }
    else if (it.skill === 'R6' && it.display.type === 'two') { lightPairs(it.display); S.burst(S.PALETTES[curPal()].b, 24); }
    else { S.burst(S.PALETTES[curPal()].b, 36); S.doShake(0.15); }
    if (!G.boss && !G.inSecret) S.setCharge(G.stageCorrect / G.stageTarget);
    if (Fly.isActive()) Fly.say(rand() < 0.3 ? 'rolf' : 'parker', 'happy', G.streak >= 5 ? `${G.streak} in a row! The engines are ON FIRE!` : pickOne(PRAISE[it.skill] || ['Nice!']), 2200);
    else if (rand() < 0.4 || G.streak === 5 || G.streak === 10) praise(G.streak === 5 ? '🔥 5 in a row! The portal is overloading!' : G.streak === 10 ? '🔥🔥 10 STREAK. Mr. Mudabbir can\'t keep up.' : pickOne(PRAISE[it.skill] || ['Nice!']));
    rollLoot(); ghostTurn(it); hud();
    if (G.boss && G.hp <= 0) { setTimeout(async () => { if (Fly.isActive()) { Fly.exit(); S.flightMode(false); A.showArena(true); A.coreMode(true); } bossDefeated(); }, 900); return; }
    setTimeout(next, it.kind === 'rule' ? 1300 : 1050);
  } else {
    const keep = G.abil.has('shield') && !G.shieldUsed; if (keep) { G.shieldUsed = true; toast('🛡️ Echo Shield saved your streak!', '#7df9ff'); } else G.streak = 0;
    if (G.bet) { G.gems = Math.max(0, G.gems - G.bet); toast(`Bet lost: −${G.bet} 💎`, '#ff5a7a'); }
    sfx.wrong(); shakePanel(); S.doShake(0.25); if (Fly.isActive()) { Fly.zapFx(false); Fly.say('parker', 'wow', 'Wrong gate! Let me see the fix…', 1800); } else if (!G.inSecret) A.foeAttack(G.boss ? 'core' : 'foe');
    if (btn) { btn.classList.add('wrongc'); const rb = [...document.querySelectorAll('.choice')].find((b) => b.dataset.v === it.answer); if (rb) rb.classList.add('right'); }
    if (G.boss) { if (!keep && G.hp < G.hpMax) { G.hp++; S.coreHeal(); toast('CHAOS SHIFT! The Core healed 1', '#ff0040'); } bossHud(); }
    ghostTurn(it); hud();
    // spaced retry: fresh similar item 2 steps later
    const re = retryFor(it.chaos ? 'CHAOS' : it.grow ? 'GROW' : it.skill); if (re) G.queue.splice(Math.min(2, G.queue.length), 0, { q: re, retry: true });
    setTimeout(() => showFix(it, r), btn ? 500 : 150);
  }
}

function showFix(it, r) {
  const p = $('#panel'); p.innerHTML = ''; p.classList.remove('hidden');
  const fb = el('div', 'fb');
  const why = it.why[r.norm] || (it.chaos ? 'Find whose TURN it is first: the two rules alternate, then calculate.' : GENERIC_MISTAKE[it.skill]) || 'Let\'s see the trick.';
  const rule = it.chaos ? RULES.CHAOS : RULES[it.skill];
  fb.innerHTML = `<div class="fbh">⚡ Portal glitch! Here's the fix.</div><div class="mist">🧠 ${why}</div>`;
  if (rule) fb.innerHTML += `<div class="rulecard"><div class="rt">${rule.icon} ${rule.name}</div><div class="rx">${rule.text}</div></div>`;
  if (r.ops) fb.innerHTML += `<div class="yourtest">Your rule ${ruleNice(r.ops)} tested: ${it.pairs.slice(0, 3).map(([i, o]) => { const v = applyOps(i, r.ops); return `${fmt(i)} → ${fmt(v)} ${Math.abs(v - o) < 1e-6 ? '✓' : '✗ (needs ' + fmt(o) + ')'}`; }).join(' · ')}</div>`;
  const ul = el('ul', 'fixsteps');
  it.fix.forEach((f, i) => { const li = el('li', i === it.fix.length - 1 ? 'ans' : '', f); li.style.animationDelay = (0.25 + i * 0.45) + 's'; ul.appendChild(li); });
  if (it.kind !== 'rule' && !it.fix[it.fix.length - 1].includes(it.answer)) { const li = el('li', 'ans', 'Answer: ' + it.answer); li.style.animationDelay = (0.25 + it.fix.length * 0.45) + 's'; ul.appendChild(li); }
  fb.appendChild(ul);
  const row = el('div', 'qfoot'); row.appendChild(el('div', 'hint', 'A fresh one like this is coming soon. You\'ve got it.'));
  const go = el('button', 'btn primary', 'Got it ➜'); go.onclick = () => { sfx.click(); next(); }; row.appendChild(go); fb.appendChild(row);
  p.appendChild(fb); hoverSfx(p); setTimeout(() => go.focus(), 50);
}

function lightPairs(d) {
  S.clearPlot(); const col = getComputedStyle(document.documentElement).getPropertyValue('--b').trim();
  const A = d.A.map(Number), B = d.B.map(Number); const a = A[1] - A[0], b = B[1] - B[0];
  for (let k = 0; k < 12; k++) { const x = A[0] + k * a, y = B[0] + k * b; if (x > 10 || y > 10 || isNaN(x) || isNaN(y)) break; setTimeout(() => S.plotPoint(x, y, col), 120 * k); }
}

// ---------- rule intro (animated worked example) ----------
function ruleIntro(key, done) {
  const R = RULES[key]; const fresh = !G.rules.has(key);
  const o = overlay(`<div class="card"><div class="h3">${fresh ? 'NEW RULE CARD' : 'RULE CARD'}</div><div class="h2">${R.icon} ${R.name}</div>
    <div class="rulecard"><div class="big-rule">${R.text}</div></div>
    <div class="h3" style="margin:14px 0 0">Watch it work:</div>
    <div class="ex" id="ex"></div><div class="exend" id="exend">${R.ex.end}</div>
    <div class="row"><button class="btn primary big" id="collect">${fresh ? 'Collect rule card ⚡' : 'Got it ⚡'}</button></div></div>`);
  const ex = o.querySelector('#ex'); const nodes = [];
  R.ex.terms.forEach((t, i) => { if (i && R.ex.arrows[i - 1] !== undefined) { const a = el('span', 'arrow', R.ex.arrows[i - 1] || '›'); ex.appendChild(a); nodes.push(a); } const orb = el('div', 'orb', t); ex.appendChild(orb); nodes.push(orb); });
  const fast = G.skipIntro;
  nodes.forEach((n, i) => setTimeout(() => { n.classList.add('show'); if (!fast) sfx.type(); }, fast ? 0 : 300 + i * 330));
  const exend = o.querySelector('#exend'); setTimeout(() => exend.classList.add('show'), fast ? 0 : 400 + nodes.length * 330);
  hoverSfx(o);
  o.querySelector('#collect').onclick = () => {
    sfx.pick(); if (fresh) { G.rules.add(key); toast(`📖 Rule card collected!<small>${R.name}</small>`, '#ffd700'); }
    closeOverlay(); hud(); done();
  };
}

// ---------- stages ----------
function startStage(i) {
  G.stage = i; G.stageCorrect = 0; G.stageAns = 0; G.lens = 2; G.shieldUsed = false; G.qCount = 0;
  const st = STAGES[i]; G.queue = weave(st.blocks()); G.stageTarget = G.queue.filter((s) => s.q || s.lane).length;
  setTheme(st.pal); S.setPalette(st.pal); setWorld(st.pal); S.setCharge(0);
  A.showArena(true); A.setFoe(st.pal); A.showFoe(true); A.foeHealth(1);
  S.showLattice(!!st.lattice);
  $('#secret').classList.toggle('hidden', G.secret || i === 0); A.secretVisible(!G.secret && i > 0);
  $('#secret').classList.toggle('sniffed', G.abil.has('rolf'));
  if (G.abil.has('rolf') && i >= 1 && !G.secret) setTimeout(() => toast('🐱 Rolf is pointing at something spinning in the stars…', '#dcb8ff', 3500), 2500);
  const go = () => { closeOverlay(); next(); };
  if (G.skipIntro && i === 0) return go();
  const o = overlay(`<div class="card"><div class="h3">WORLD ${i + 1} OF 4 · ${['HARDEST', 'HARD', 'MEDIUM', 'COOL-DOWN'][i]}</div><div class="h2" style="font-size:64px">${st.name}</div><div class="h3">${st.tag}</div><div class="row"><button class="btn primary big" id="enter">Enter world ⚡</button></div></div>`, 'clear');
  hoverSfx(o); o.querySelector('#enter').onclick = () => { sfx.click(); go(); };
}

function stageClear() {
  $('#panel').classList.add('hidden'); A.foeHealth(0); A.foeDefeat(); toast(`${['Glitchy', 'Shardo', 'Vroom-Bot', 'Gridlock'][curPal()]} got sent home!`, S.PALETTES[curPal()].a); S.setCharge(1); sfx.power(); S.burst(S.PALETTES[curPal()].a, 80); S.burst('#ffffff', 40);
  const acc = Math.round(G.stageCorrect / Math.max(1, G.stageAns) * 100);
  const o = overlay(`<div class="card"><div class="h2">PORTAL POWERED!</div><div class="h3">${STAGES[G.stage].name} cracked</div>
    <div><span class="stat"><b>${G.stageCorrect}/${G.stageAns}</b>locks cracked</span><span class="stat"><b>${acc}%</b>accuracy</span><span class="stat"><b>${G.score > G.ghost ? 'AHEAD' : 'BEHIND'}</b>vs Mr. Mudabbir</span></div>
    <div class="row"><button class="btn primary big" id="warp">WARP ➜</button></div></div>`);
  hoverSfx(o);
  o.querySelector('#warp').onclick = async () => {
    closeOverlay(); sfx.warp(); S.warp(); await sleep(700); flash(1);
    if (G.stage < 3) { setTheme(STAGES[G.stage + 1].pal); S.setPalette(STAGES[G.stage + 1].pal); }
    await sleep(500); pickAbility(() => (G.stage < 3 ? startStage(G.stage + 1) : startBoss()));
  };
}

function pickAbility(done) {
  const opts = shuffle(ABILITIES.filter((a) => !G.abil.has(a.id))).slice(0, 3);
  const o = overlay(`<div class="card"><div class="h2">CHOOSE A WARP ABILITY</div><div class="h3">Your pick. It stays with you to the end.</div><div class="picks">${opts.map((a) => `<button class="pcard" data-id="${a.id}"><div class="pi">${a.icon}</div><div class="pn">${a.name}</div><div class="pd">${a.desc}</div></button>`).join('')}</div></div>`);
  hoverSfx(o);
  o.querySelectorAll('.pcard').forEach((b) => b.onclick = () => { G.abil.add(b.dataset.id); sfx.pick(); S.burst('#ffffff', 50); toast(`Ability unlocked: ${ABILITIES.find((a) => a.id === b.dataset.id).name}`, '#7df9ff'); if (b.dataset.id === 'rolf') setTimeout(() => toast('🐱 Rolf: "mrrp!"', '#dcb8ff'), 900); closeOverlay(); hud(); done(); });
}

// ---------- boss ----------
function bossHud() { $('#hp').style.width = (G.hp / G.hpMax * 100) + '%'; }
function retrig(sel, cls) { const e = $(sel); e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }
function startBoss() {
  G.boss = true; G.stage = 4; G.qCount = 0; G.shieldUsed = false; G.lens = 2; G.hpMax = 14; document.body.classList.add('boss');
  A.showArena(true); A.showFoe(false); A.coreMode(true); A.secretVisible(false);
  setTheme(4); S.setPalette(4); setWorld(4); S.showLattice(false); S.showCore(true); $('#secret').classList.add('hidden');
  $('#bossbar').classList.remove('hidden'); G.hp = G.hpMax; bossHud();
  const B = BANK.filter((i) => i.boss); const by = (pred) => B.filter(pred);
  const chaos = by((i) => i.chaos), rev = by((i) => i.skill.startsWith('REV')), other = by((i) => !i.chaos && !i.skill.startsWith('REV'));
  const order = [chaos[0], other[0], rev[0], chaos[1], other[1], other[4], rev[2], other[2], chaos[2], other[5], rev[1], other[3], chaos[3], other[6], rev[3]].filter(Boolean);
  // boss in 3 rounds: dodge the Core's chaos rocks, dive through zap gates, then zap it at the lock portal
  G.queue = weave([order.slice(0, 5), order.slice(5, 10), order.slice(10)], { secs: () => 12 });
  $('#panel').classList.add('hidden');
  sfx.boom(); S.doShake(0.8);
  const o = overlay(`<div class="card" style="border-color:#ff0040"><div class="h3">FINAL PORTAL</div><div class="h2" style="font-size:68px;color:#ff3d6b">THE CHAOS CORE</div>
    <div class="h3">It SWITCHES rules mid-pattern and throws your hardest locks at you.<br>Dodge its chaos rocks, dive through ZAP gates, then zap it at the portal.<br>Every right answer = ⚡ ZAP. A miss lets it heal. 14 zaps sends it home!</div>
    <div class="row"><button class="btn primary big" id="fight">Charge the zapper ⚡</button></div></div>`);
  hoverSfx(o); o.querySelector('#fight').onclick = () => { sfx.click(); closeOverlay(); next(); };
}
function bossFallback() {
  G.bossQs++;
  if (G.bossQs > 6) { G.hp = 0; bossHud(); S.beam('#ffffff'); toast('OVERLOAD! Every rule you learned fires at once!', '#ffd700'); return setTimeout(bossDefeated, 700); }
  G.queue.push({ q: genSimilar(pickOne(['R3', 'R4', 'R5', 'R6']), G.retrySeed++) }); next();
}
async function bossDefeated() {
  $('#panel').classList.add('hidden'); S.coreExplode(); A.coreDefeat(); sfx.boom(); S.doShake(1.4); S.doHitStop(250); flash(0.9);
  await sleep(600); sfx.fanfare(); $('#bossbar').classList.add('hidden');
  const o = overlay(`<div class="card"><div class="h2" style="font-size:64px">CORE SENT HOME!</div><div class="h3">The Chaos Core shrank into a tiny harmless pebble and zipped back to its own galaxy.</div><div class="row"><button class="btn primary big" id="res">See results ➜</button></div></div>`);
  hoverSfx(o); o.querySelector('#res').onclick = () => { sfx.click(); results(); };
}

// ---------- secret: hidden Fibonacci portal ----------
let saved = null;
function enterSecret() {
  if (G.secret || G.inSecret || G.boss || !$('#overlay').classList.contains('hidden')) return;
  if (!G.awaiting) { toast('🌀 Finish this lock first… then look again.', '#ffd700'); return; }
  G.inSecret = true; $('#secret').classList.add('hidden'); sfx.secret(); flash(0.7); S.warp();
  saved = { queue: G.queue, cur: G.cur, qCount: G.qCount };
  G.queue = [{ intro: 'FIB' }, ...BANK.filter((i) => i.skill === 'FIB').map((q) => ({ q }))];
  setTheme(5); S.setPalette(5); setWorld(5); S.showLattice(false); A.showFoe(false); A.secretVisible(false);
  $('#panel').classList.add('hidden');
  const o = overlay(`<div class="card" style="border-color:#ffd700"><div class="h3">YOU FOUND SOMETHING HIDDEN…</div><div class="h2" style="color:#ffd700;font-size:60px">🌀 THE GOLDEN PORTAL</div><div class="h3">Ancient pattern. Three golden locks. A LEGENDARY prize.</div><div class="row"><button class="btn primary big" id="gin">Step inside ⚡</button></div></div>`);
  hoverSfx(o); o.querySelector('#gin').onclick = () => { sfx.click(); closeOverlay(); next(); };
}
function endSecret() {
  G.inSecret = false; G.secret = true; G.loot.push({ name: 'Golden Spiral Crown', tier: 3 }); G.gems += 150; sfx.fanfare(); S.burst('#ffd700', 120, 'portal', 1.6); flash(0.6);
  $('#panel').classList.add('hidden');
  const o = overlay(`<div class="card" style="border-color:#ffd700"><div class="h3">LEGENDARY LOOT</div><div class="h2" style="color:#ffd700">👑 Golden Spiral Crown</div><div class="h3">+150 💎 · Secret Rule card: the Golden (Fibonacci) Rule.<br>Mr. Mudabbir never found this portal.</div><div class="row"><button class="btn primary big" id="gout">Back to the mission ➜</button></div></div>`);
  hoverSfx(o); o.querySelector('#gout').onclick = () => {
    sfx.click(); closeOverlay(); A.showFoe(true); setTheme(STAGES[G.stage].pal); S.setPalette(STAGES[G.stage].pal); setWorld(STAGES[G.stage].pal); S.showLattice(!!STAGES[G.stage].lattice); hud();
    G.queue = saved.queue; G.qCount = saved.qCount; if (saved.cur) G.queue.unshift({ q: saved.cur }); next();
  };
}

// ---------- results + progress API ----------
function results() {
  if (G.done) return; G.done = true;
  A.showArena(false); A.coreMode(false); document.body.classList.remove('boss'); S.showCore(false); S.showLattice(false); setTheme(0); S.setPalette(0); setWorld(0); $('#panel').classList.add('hidden'); $('#secret').classList.add('hidden');
  const mastered = CORE.filter(isMastered).length; const acc = G.correct / Math.max(1, G.answered);
  const stars = Math.max(1, (acc >= 0.6 ? 2 : 1) + (acc >= 0.8 && mastered >= 4 ? 1 : 0));
  const beat = G.score > G.ghost;
  try { localStorage.setItem('pq10:' + GAME_ID, JSON.stringify({ done: true, stars, score: G.score, rulesMastered: mastered, rulesTotal: CORE.length, secret: G.secret, ts: Date.now() })); } catch (e) { /* storage blocked */ }
  try { window.parent && window.parent.postMessage({ pq10: 'done', game: GAME_ID }, '*'); } catch (e) { /* no parent */ }
  const lootHtml = lootSummary('No loot this run');
  const o = overlay(`<div class="card resc"><div class="h2" style="font-size:50px">MISSION COMPLETE</div>
    <div class="bigstars">${[0, 1, 2].map((i) => `<span class="${i < stars ? '' : 'off'}" style="animation-delay:${0.2 + i * 0.25}s">⭐</span>`).join('')}</div>
    <div class="verdict" style="color:${beat ? '#3dffa0' : '#ffb86b'}">${beat ? `🏆 You BEAT Mr. Mudabbir! ${G.score} to ${G.ghost}` : G.score === G.ghost ? `Dead heat with Mr. Mudabbir, ${G.score} each. Rematch?` : `Mr. Mudabbir wins this time, ${G.ghost} to ${G.score}. Rematch?`}</div>
    <div><span class="stat"><b>${mastered}/${CORE.length}</b>rules mastered</span><span class="stat"><b>${G.correct}/${G.answered}</b>locks cracked</span><span class="stat"><b>${G.best}</b>best streak</span><span class="stat"><b>${G.secret ? 'FOUND' : '???'}</b>secret portal</span></div>
    <div class="book res">${CORE.map((s) => `<div class="bcard"><div class="bn2">${RULES[s].icon} ${RULES[s].name}</div><div class="stars">${stars3(starsFor(s))}${isMastered(s) ? ' <b style="font-size:20px">MASTERED</b>' : ''}</div></div>`).join('')}</div>
    <div class="h3" style="margin-top:16px">Loot vault</div><div class="loot">${lootHtml}</div>
    ${G.secret ? '' : '<div class="hint" style="margin-top:12px">Psst… one portal in this game is hidden among the stars.</div>'}
    <div class="row"><a class="btn primary big" href="../index.html">Back to Quest Map</a><button class="btn big" id="again">Play again</button></div></div>`);
  hoverSfx(o); o.querySelector('#again').onclick = () => location.reload();
}
function lootSummary(empty) {
  if (!G.loot.length) return `<span class="hint">${empty}</span>`;
  const m = new Map(); G.loot.forEach((l) => { const k = l.name; if (!m.has(k)) m.set(k, { ...l, n: 0 }); m.get(k).n++; });
  return [...m.values()].sort((a, b) => b.tier - a.tier).map((l) => `<span class="li t${l.tier}">${l.name}${l.n > 1 ? ' ×' + l.n : ''}</span>`).join('');
}
const stars3 = (n) => [0, 1, 2].map((i) => i < n ? '★' : '<span class="off">★</span>').join('');

// ---------- rule book ----------
function openBook() {
  if (!$('#overlay').classList.contains('hidden')) return;
  const keys = [...CORE, 'CHAOS', 'REV-DEC', 'REV-DIV', 'FIB'];
  const cards = keys.map((k) => {
    const R = RULES[k]; const has = G.rules.has(k);
    if (!has) return `<div class="bcard locked"><div class="bn2">🔒 ${k === 'FIB' ? '???' : R.name}</div><div class="bt">${k === 'FIB' ? 'Some portals hide among the stars…' : 'Not collected yet'}</div></div>`;
    return `<div class="bcard"><div class="bn2">${R.icon} ${R.name}</div><div class="bt">${R.text}</div><div class="bt" style="color:var(--dim)">${R.ex.end}</div>${CORE.includes(k) ? `<div class="stars">${stars3(starsFor(k))} ${isMastered(k) ? '<b style="font-size:18px">MASTERED</b>' : ''}</div>` : ''}</div>`;
  }).join('');
  const lootHtml = lootSummary('Crack locks to find loot.');
  const o = overlay(`<div class="card" style="max-width:1100px"><div class="h2">📖 RULE BOOK</div><div class="book">${cards}</div><div class="h3" style="margin-top:16px">Loot vault</div><div class="loot">${lootHtml}</div><div class="row"><button class="btn primary" id="closeBook">Close (Esc)</button></div></div>`, 'book', true);
  hoverSfx(o); sfx.click(); o.querySelector('#closeBook').onclick = () => { sfx.click(); closeOverlay(); };
  o.dataset.book = '1';
}

// ---------- title ----------
function title() {
  let seen = false; try { seen = !!localStorage.getItem('pq10:g04:seen'); } catch (e) { /* ignore */ }
  const o = overlay(`<div class="card"><div class="h3" style="letter-spacing:6px">PARKER QUEST · GAME 4</div><h1 class="title">PATTERN<br>PORTAL</h1>
    <div class="teaser">${['1', '4', '13', '40', '?'].map((t, i) => `<div class="orb ${t === '?' ? 'q' : ''}" style="animation-delay:${0.3 + i * 0.15}s, ${i * 0.4}s">${t}</div>`).join('')}</div>
    <div class="sub">Alien portals are locked by secret <b style="color:var(--b)">RULES</b>.<br>Crack the rule, power the portal, warp to a new world.<br>Mr. Mudabbir thinks he's faster. Prove him wrong.</div>
    <div class="row"><button class="btn primary big" id="start">ENTER THE PORTAL ⚡</button>${seen ? '<button class="btn big" id="skip">Skip intro ⏩</button>' : ''}</div></div>`, 'clear');
  hoverSfx(o);
  const begin = (skip) => { initAudio(); startMusic(0); sfx.warp(); S.warp(); flash(0.8); G.skipIntro = skip; try { localStorage.setItem('pq10:g04:seen', '1'); } catch (e) { /* ignore */ } closeOverlay(); $('#hud').classList.remove('hidden'); hud(); setTimeout(() => startStage(0), 600); };
  o.querySelector('#start').onclick = () => begin(false);
  const sk = o.querySelector('#skip'); if (sk) sk.onclick = () => begin(true);
}

// ---------- global input ----------
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#overlay').dataset.book) { delete $('#overlay').dataset.book; closeOverlay(); return; }
  if (e.key === 'Enter') {
    const ov = $('#overlay'); if (!ov.classList.contains('hidden')) { const b = ov.querySelector('.btn.primary'); if (b && b.tagName === 'BUTTON') { e.preventDefault(); b.click(); } return; }
    const p = $('#panel'); if (p.classList.contains('hidden')) return;
    const b = [...p.querySelectorAll('.btn.primary')].pop(); if (b && !b.disabled) { e.preventDefault(); b.click(); }
    return;
  }
  if (/^[1-4]$/.test(e.key) && document.activeElement?.tagName !== 'INPUT' && $('#overlay').classList.contains('hidden')) { const c = document.querySelectorAll('#panel .choice')[+e.key - 1]; if (c) c.click(); }
});
$('#bookBtn').onclick = () => openBook();
$('#muteBtn').onclick = () => { initAudio(); setMuted(!isMuted()); $('#muteBtn').textContent = isMuted() ? '🔇' : '🔊'; };
$('#secret').onclick = () => enterSecret();
$('#secret').addEventListener('mouseenter', () => sfx.hover());
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.rolfA')) { sfx.hover(); toast(G.secret || G.stage < 1 ? '🐱 Rolf: "mrrrp!" (purring at full power)' : '🐱 Rolf: "mrrrp." He keeps looking at the stars on the right…', '#dcb8ff'); } });
$('#overlay').addEventListener('click', (e) => { if (e.target.id === 'overlay' && $('#overlay').dataset.book) { delete $('#overlay').dataset.book; closeOverlay(); } });

// ---------- QA hooks ----------
window.__pq10 = {
  gameId: GAME_ID,
  items: BANK.map((i) => ({ skill: i.skill, prompt: i.prompt, answer: i.answer, choices: i.choices, kind: i.kind, display: i.display, diff: i.diff })),
  debugSkip: () => { closeOverlay(); stepping = false; if (Fly.isActive()) { Fly.exit(); S.flightMode(false); } $('#laneQ').classList.add('hidden'); Fly.noTutorial(); $('#hud').classList.remove('hidden'); CORE.forEach((k) => G.rules.add(k)); if (!G.abil.size) G.abil.add('aura'); hud(); startBoss(); },
  debugStage: (i) => { closeOverlay(); initAudio(); $('#hud').classList.remove('hidden'); hud(); startStage(i); },
  state: G,
  fly: () => Fly.state(),
  results,
};

S.initScene($('#bg'));
A.initArena(S.coreScreen);
Fly.initFlight({
  paused: () => !$('#overlay').classList.contains('hidden') || !$('#panel').classList.contains('hidden'),
  gem: (n) => { let g = n; if (G.abil.has('magnet')) g = Math.round(g * 1.5); G.gems += g; hud(); bump('#gems'); },
  flash: (o) => flash(o),
  rivalLine: () => Fly.say('mud', 'smug', pickOne(RIVAL_FLY), 2600),
});
title();
