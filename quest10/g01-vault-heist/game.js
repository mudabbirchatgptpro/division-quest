// VAULT HEIST: The Decimal Job. Game flow, UI, scoring, loot, boss, secret.
import { buildBank, RULES, RULE_STAGE, workedSteps, fmtRaw, fmt, same, parseDec, scale } from './items.js';
import { createScene } from './scene.js';
import { createSneak } from './sneak.js';
import * as A from './audio.js';

const GAME_ID = 'g01-vault-heist';
const BANK = buildBank();
const RULE_KEYS = ['EST', 'WXD', 'POW', 'ALL', 'ZERO', 'DIV'];
const $ = s => document.querySelector(s);
const rnd = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const mrRng = mulberry(20261121);

// ---------------- state ----------------
const S = {
  gold: 0, gems: [], score: 0, mr: 0, alarm: 0, stage: 0, start: 0, secret: false, secretFound: false, secretTried: false,
  m: Object.fromEntries(RULE_KEYS.map(k => [k, { a: 0, c: 0 }])), rules: [], gadgets: {}, used: new Set(),
  layersTried: 0, layersFirst: 0, vaults: 0, flawless: 0, bet: 0, freezeArmed: false, rolfStage: -1, inBoss: false, cur: null, replay: false, legendaries: 0,
};
try { S.replay = !!localStorage.getItem('pq10:' + GAME_ID); } catch (e) {}

// ---------------- checkpoint (resume after refresh) ----------------
const CK_KEY = 'pq10ck:' + GAME_ID;
let CK = null; try { CK = JSON.parse(localStorage.getItem(CK_KEY) || 'null'); } catch (e) { CK = null; }
const CK_FIELDS = ['gold', 'gems', 'score', 'mr', 'alarm', 'secret', 'secretFound', 'secretTried', 'm', 'rules', 'gadgets', 'layersTried', 'layersFirst', 'vaults', 'flawless', 'legendaries', 'bet', 'freezeArmed', 'rolfStage'];
function saveCk(stage, i, queue, retries) {
  const snap = {}; CK_FIELDS.forEach(k => { snap[k] = S[k]; });
  snap.used = [...S.used]; snap.elapsed = S.start ? Date.now() - S.start : 0;
  const rec = { v: 1, stage, i, retries: retries || 0, roomNo, queue: queue ? queue.map(q => Object.assign({}, q)) : null, S: snap, ts: Date.now() };
  try { localStorage.setItem(CK_KEY, JSON.stringify(rec)); } catch (e) {}
}
function restoreCk(ck) {
  CK_FIELDS.forEach(k => { if (ck.S[k] !== undefined) S[k] = ck.S[k]; });
  S.used = new Set(ck.S.used || []); S.start = Date.now() - (ck.S.elapsed || 0); roomNo = ck.roomNo || 0;
}

// ---------------- scene ----------------
const scene = createScene($('#gl'), {
  onPaintingClick(n) {
    A.sfx.tick(); scene.shake(0.05);
    if (n === 2) A.sfx.meow();
    if (n >= 3 && !S.secretFound) { A.sfx.secret(); S.secretFound = true; flash('rgba(125,255,107,.35)');
      toast(S.rules.includes('ZERO') ? '🐈‍⬛ Rolf\'s painting swung open... a hidden keypad! Finish this vault to enter the SECRET VAULT.'
        : '🐈‍⬛ Rolf\'s painting swung open... a hidden keypad! Its lock needs a rule you have not collected yet. Grab the ZERO rule in the Deep Vault and it will open.', 'praise'); }
  },
});

const sneak = createSneak($('#sneak'), { sfx: A.sfx, isPaused: () => bookOpen || !$('#modal').classList.contains('hidden'),
  onSpotted: () => sneakSpotted(), onCoin: () => addGold(5), onGem: () => sneakGem() });
window.addEventListener('pq:decoy', e => sneak.decoy(e.detail.ms));

// ---------------- flow control (debugSkip support) ----------------
class Skip extends Error {}
let pending = null, onKey = null, bookOpen = false;
function ui(setup) { return new Promise((res, rej) => { const tok = { rej }; pending = tok; setup(v => { if (pending === tok) pending = null; res(v); }); }); }
const wait = ms => ui(done => setTimeout(done, ms));
const elapsedMin = () => S.start ? (Date.now() - S.start) / 60000 : 0;

// ---------------- HUD helpers ----------------
function setNeon(hex) { document.documentElement.style.setProperty('--neon', hex); scene.setColor(hex); }
function hud() {
  $('#goldVal').textContent = S.gold; $('#gemVal').textContent = gemCount();
  $('#youScore').textContent = S.score; $('#mrScore').textContent = S.mr;
  const mx = Math.max(S.score, S.mr, 1); $('#youBar').style.width = (S.score / mx * 100) + '%'; $('#mrBar').style.width = (S.mr / mx * 100) + '%';
  $('#alarmFill').style.width = Math.round(S.alarm * 100) + '%'; $('#alarm').classList.toggle('hot', S.alarm >= 0.7);
  scene.setAlarm(S.alarm >= 0.5 ? S.alarm : 0);
  renderGadgets();
}
const gemCount = () => S.gems.filter(g => g.rar !== 'common').length;
function bump(sel) { const el = $(sel).parentElement; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
function toast(html, cls = '') { const t = document.createElement('div'); t.className = 'toast ' + cls; t.innerHTML = html; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 3700); }
function floatText(txt, color = '#ffd23f', x = 50, y = 36) { const f = document.createElement('div'); f.className = 'floatTxt'; f.textContent = txt; f.style.color = color; f.style.left = x + '%'; f.style.top = y + '%'; $('#app').appendChild(f); setTimeout(() => f.remove(), 1150); }
function flash(color, ms = 260) { const f = $('#flash'); f.style.transition = 'none'; f.style.background = color; f.style.opacity = 1; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = `opacity ${ms}ms`; f.style.opacity = 0; })); }
function addGold(n) { S.gold = Math.max(0, S.gold + n); hud(); bump('#goldVal'); if (n > 0) A.sfx.coin(); }
function showHUD(on) { ['#hud', '#alarm', '#gadgets'].forEach(s => $(s).classList.toggle('hidden', !on)); }

// ---------------- modal ----------------
function modal(html, cls = '') { const m = $('#modal'), c = $('#modalCard'); c.className = 'card ' + cls; c.innerHTML = html; m.classList.remove('hidden'); $('#app').classList.add('modalOpen'); c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; return c; }
function closeModal() { $('#modal').classList.add('hidden'); $('#app').classList.remove('modalOpen'); }
function modalChoice(html, cls = '', keys = {}) { // resolves with data-v of the clicked [data-v] button
  return ui(done => {
    const c = modal(html, cls);
    const fin = v => { onKey = null; A.sfx.click(); closeModal(); done(v); };
    c.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => { if (!b.disabled) fin(b.dataset.v); }));
    onKey = e => { const v = keys[e.key]; if (v !== undefined) { const b = c.querySelector(`[data-v="${v}"]`); if (b && !b.disabled) fin(v); } };
  });
}

// ---------------- rule cards & worked examples ----------------
function ruleCardHTML(k) { const R = RULES[k]; return `<div class="ruleCard" style="--rc:${R.color}"><div class="rt">${R.icon} RULE: ${R.name.toUpperCase()}</div><div class="rb">${R.rule}</div></div>`; }
function stepsHTML(steps, rc, hi = -1) {
  return `<div class="steps" style="--rc:${rc}">` + steps.map((s, i) => `<div class="step"${i === hi ? ' style="background:rgba(255,210,63,.1);border-radius:10px;padding:4px 6px"' : ''}><span class="sn">${s.t}</span><span>${s.h}</span></div>`).join('') + '</div>';
}
function revealSteps(root, gap = 700, first = 200) { root.querySelectorAll('.step').forEach((s, i) => setTimeout(() => { s.classList.add('show'); A.sfx.tick(); }, first + i * gap)); return first + root.querySelectorAll('.step').length * gap; }
function dialChars(D, h) { // array of {ch, ph(placeholder), pt}
  const raw = h === 0 ? D + '.' : fmtRaw(Number(D), h); const lead = Math.max(0, raw.replace('.', '').length - D.length);
  let seen = 0; return [...raw].map(ch => { if (ch === '.') return { ch, pt: true }; const ph = seen < lead; seen++; return { ch, ph }; });
}
function dialHTML(D, h) { return dialChars(D, h).map(c => c.pt ? `<span class="pt">.</span>` : `<span class="d${c.ph ? ' ph' : ''}">${c.ch}</span>`).join(''); }
function animMiniDial(el, D, P, delay) {
  if (!el) return; let h = 0; el.innerHTML = dialHTML(D, 0);
  setTimeout(() => { const iv = setInterval(() => { if (h >= P) { clearInterval(iv); return; } h++; el.innerHTML = dialHTML(D, h); A.sfx.tick(); }, 520); }, delay);
}
const DIV_STEPS = [
  { t: 'Example', h: '7,068 ÷ 31' }, { t: 'Step 1', h: '70 ÷ 31: round 31 to 30, 70 ÷ 30 ≈ 2. 2 × 31 = 62, 8 left' },
  { t: 'Step 2 ★', h: 'Bring down 6: <b>86</b>. Round again: 86 ÷ 30 ≈ 2. 2 × 31 = 62, 24 left. (This is where people stall: just repeat step 1!)' },
  { t: 'Step 3', h: 'Bring down 8: 248 ÷ 31. 250 ÷ 30 ≈ 8. 8 × 31 = 248, 0 left. Quotient <b>228</b>' },
  { t: 'Zero trap', h: 'If a step does not fit (like 18 ÷ 30), write <b>0</b> in the quotient and bring down the next digit' },
  { t: 'Check', h: '228 × 31 + 0 = <b>7,068</b> ✓' }];

async function ruleIntro(k, fast) {
  const R = RULES[k]; if (!S.rules.includes(k)) S.rules.push(k);
  const ex = R.ex; let w = null, steps;
  if (ex) { w = workedSteps(ex.a, ex.b); steps = w.steps; } else steps = DIV_STEPS;
  const html = `<div class="center"><span class="tag">📕 NEW RULE CARD COLLECTED</span></div>${ruleCardHTML(k)}
    ${ex ? `<p class="center" style="margin:10px 0 0;color:var(--dim);font-weight:700">Watch a pro crack one: <b style="color:var(--ink);font-family:var(--mono);font-size:28px">${ex.a} × ${ex.b}</b></p><div class="miniDial" id="md"></div>` : ''}
    ${stepsHTML(steps, R.color, k === 'EST' ? 0 : -1)}
    <div class="actions"><button class="btn primary" data-v="go" id="goBtn">Got it! Let's crack ▶</button></div>`;
  const p = modalChoice(html, '', { Enter: 'go', ' ': 'go' });
  const c = $('#modalCard'); A.sfx.loot('rare');
  const T = revealSteps(c, fast ? 120 : 850, fast ? 50 : 500);
  if (w) animMiniDial(c.querySelector('#md'), w.D, w.P, fast ? 100 : 500 + 3 * 850);
  void T; return p;
}

// ---------------- gadgets ----------------
const GADGETS = {
  xray:   { name: 'X-Ray Glasses', icon: '🥽', desc: 'Shows which ESTIMATE or SIZE lever is right.', charges: 3, rar: 'rare' },
  drone:  { name: 'Place-Counter Drone', icon: '🛸', desc: 'Counts the decimal places for you on a DIAL or HOP COUNT.', charges: 3, rar: 'rare' },
  freeze: { name: 'Time-Freeze Watch', icon: '⏱️', desc: 'Freeze the lasers: your next mistake gets a free retry.', charges: 2, rar: 'epic' },
  magnet: { name: 'Gold Magnet', icon: '🧲', desc: '+50% gold from every vault you crack.', passive: true, rar: 'rare' },
  aura:   { name: 'Dark Energy Aura', icon: '🌌', desc: 'A purple aura of dark energy. DOUBLES your legendary drop chance.', passive: true, rar: 'legendary' },
  rolf:   { name: 'Rolf the Cat', icon: '🐈‍⬛', desc: 'Once per stage Rolf distracts the guards: one mistake raises no alarm.', passive: true, rar: 'epic' },
  jammer: { name: 'Tutor Jammer', icon: '📡', desc: 'Scramble Mr. Mudabbir\'s signal right now: he loses 150 points.', instant: true, rar: 'epic' },
};
function renderGadgets() {
  const g = $('#gadgets'); const layer = S.cur && S.cur.layer;
  g.innerHTML = Object.entries(S.gadgets).filter(([, v]) => v > 0).map(([k, v]) => {
    const G = GADGETS[k]; const usable = (k === 'xray' && (layer === 'EST' || layer === 'SIZE')) || (k === 'drone' && (layer === 'DIAL' || layer === 'PLACES')) || (k === 'freeze' && layer && !S.freezeArmed);
    return `<div class="gadget${G.passive ? ' passive' : ''}${usable ? ' usable' : ''}" data-g="${k}" title="${G.name}: ${G.desc}"><span class="gi">${G.icon}</span>${G.passive ? '' : `<span class="ch">×${v}</span>`}<span class="gn">${usable ? 'Use ' : ''}${G.name}</span></div>`;
  }).join('') + (S.freezeArmed ? '<div class="gadget usable"><span class="gi">❄️</span><span class="gn">Lasers frozen</span></div>' : '');
  g.querySelectorAll('.gadget.usable[data-g]').forEach(el => el.addEventListener('click', () => useGadget(el.dataset.g)));
}
function useGadget(k) {
  if (!S.cur || !S.gadgets[k]) return;
  if (k === 'xray' && (S.cur.layer === 'EST' || S.cur.layer === 'SIZE')) { const b = [...document.querySelectorAll('.lever')].find(x => x.dataset.v === S.cur.item.est.answer); if (b) b.classList.add('xray'); }
  else if (k === 'drone' && (S.cur.layer === 'DIAL' || S.cur.layer === 'PLACES')) { const it = S.cur.item; const d = $('#droneHint'); if (d) d.innerHTML = it.pa && it.pb ? `🛸 ${it.a} has ${it.pa} place${it.pa > 1 ? 's' : ''}, ${it.b} has ${it.pb}: hop ${it.places} times` : `🛸 ${it.pa ? it.a : it.b} has ${it.places} decimal place${it.places > 1 ? 's' : ''}: hop ${it.places} time${it.places > 1 ? 's' : ''}`; }
  else if (k === 'freeze') { S.freezeArmed = true; scene.setLasers(0); setTimeout(() => S.cur && scene.setLasers(S.cur.layers.length - S.cur.li), 900); }
  else return;
  S.gadgets[k]--; A.sfx.bet(); scene.sparkle(0x7dff6b, 40); renderGadgets();
}
async function gadgetPick(title, pool) {
  const opts = shuffle(pool.filter(k => !(GADGETS[k].passive && S.gadgets[k]) && !(k === 'jammer' && S.mr < 150))).slice(0, 3);
  const html = `<div class="center"><span class="tag">CHOOSE 1 OF 3</span><h2 style="margin-top:8px">${title}</h2></div>
    <div class="picks">${opts.map((k, i) => { const G = GADGETS[k]; return `<button class="btn pick" data-v="${k}"><span class="rar r-${G.rar}">${G.rar.toUpperCase()}</span><span class="pe">${G.icon}</span>${G.name}<small>${G.desc}</small><small style="color:var(--gold)">key ${i + 1}</small></button>`; }).join('')}</div>`;
  const k = await modalChoice(html, '', Object.fromEntries(opts.map((k, i) => [String(i + 1), k])));
  const G = GADGETS[k];
  if (G.instant) { S.mr = Math.max(0, S.mr - 150); toast('📡 Jammed! Mr. Mudabbir\'s score glitched down 150.', 'praise'); }
  else S.gadgets[k] = (S.gadgets[k] || 0) + (G.charges || 1);
  if (k === 'aura') document.documentElement.style.setProperty('--line', 'rgba(177,140,255,.55)');
  A.sfx.loot(G.rar); scene.sparkle(0xb18cff, 60); hud();
}

// ---------------- loot ----------------
const LOOT = {
  common: [['🪙', 'Silver Coin'], ['💵', 'Cash Stack'], ['🔑', 'Brass Key']],
  rare: [['🔷', 'Sapphire'], ['🟢', 'Emerald'], ['💍', 'Ruby Ring']],
  epic: [['🔮', 'Amethyst Orb'], ['👑', 'Mini Crown'], ['🏺', 'Ancient Vase']],
  legendary: [['💎', 'Neon Diamond'], ['🌌', 'Dark Energy Core'], ['🐈‍⬛', 'Golden Rolf Statue']],
};
const RAR_COL = { common: '#cfd8ee', rare: '#5cc8ff', epic: '#b18cff', legendary: '#ffd23f' };
function rollRar(minRare) {
  const r = Math.random(), leg = (S.gadgets.aura ? 0.09 : 0.045) * (minRare ? 2.5 : 1);
  if (r < leg) return 'legendary'; if (r < leg + (minRare ? 0.3 : 0.13)) return 'epic'; if (minRare || r < leg + 0.41) return 'rare'; return 'common';
}
async function lootDrop(forceRar, minRare) {
  const rar = forceRar || rollRar(minRare);
  const [e, n] = rnd(LOOT[rar]); S.gems.push({ e, n, rar }); if (rar === 'legendary') S.legendaries++;
  const bonus = { common: 3, rare: 10, epic: 25, legendary: 60 }[rar];
  A.sfx.loot(rar); hud(); bump('#gemVal');
  if (rar === 'epic' || rar === 'legendary') { // big pop, no button to tap: keeps the pace up
    scene.sparkle(rar === 'legendary' ? 0xffd23f : 0xb18cff, 120); flash(rar === 'legendary' ? 'rgba(255,210,63,.45)' : 'rgba(177,140,255,.4)', 500);
    const el = document.createElement('div'); el.className = 'lootPop'; el.style.setProperty('--lc', RAR_COL[rar]);
    el.innerHTML = `<span class="tag">SURPRISE DROP</span><div class="le">${e}</div><div class="ln">${n}</div><span class="rar r-${rar}" style="font-size:20px">${rar.toUpperCase()}</span><p>+${bonus} gold</p>`;
    $('#app').appendChild(el); setTimeout(() => el.remove(), 1900);
    await wait(rar === 'legendary' ? 1500 : 1100);
  } else toast(`${e} <span style="color:${RAR_COL[rar]}">${rar.toUpperCase()}</span> ${n} (+${bonus} 🪙)`);
  addGold(bonus);
}

// ---------------- item selection ----------------
function take(spec) {
  const ok = it => !S.used.has(it.id) && !it.secret && it.stage === spec.stage && (!spec.skill || spec.skill.includes(it.skill)) && (!spec.kind || it.kind === spec.kind) && (!spec.conv || /^CONVERT|1,000 g|100 cm/.test(it.prompt));
  let pool = BANK.filter(it => ok(it) && (!spec.d || (it.diff >= spec.d[0] && it.diff <= spec.d[1])));
  if (!pool.length) pool = BANK.filter(ok);
  if (!pool.length) return null;
  const it = Object.assign({}, rnd(pool)); S.used.add(it.id); if (spec.as) it.as = spec.as; return it;
}
function takeSimilar(it) {
  const kind = it.kind;
  let pool = BANK.filter(x => !S.used.has(x.id) && !x.secret && !x.boss && x.skill === it.skill && x.kind === kind && x.stage === it.stage);
  if (!pool.length) pool = BANK.filter(x => !S.used.has(x.id) && !x.secret && !x.boss && x.skill === it.skill && (x.kind === kind || (kind !== 'mc' && x.kind !== 'mc')));
  if (!pool.length) return null;
  const x = Object.assign({}, rnd(pool)); S.used.add(x.id); if (it.as) x.as = it.as; x.retry = true; return x;
}

const STAGES = [ // HARDEST FIRST: the toughest locks open the heist, it gets lighter toward the end, the boss is a hard finish
  { n: 1, name: 'DEEP VAULT', color: '#5b8cff', rules: ['EST', 'ALL', 'ZERO'], betAt: 4,
    blurb: 'The toughest locks come FIRST. Decimal × decimal: size it up, count the places in BOTH numbers, and watch for zero placeholders.',
    taunt: '0.3 × 0.2 = 0.6. I would bet my whole salary on it.',
    plan: [{ stage: 3, kind: 'lock', skill: ['ZERO'], d: [5, 5] }, { stage: 3, kind: 'lock', skill: ['ALL'], d: [4, 4] }, { stage: 3, kind: 'lock', skill: ['ZERO'], d: [4, 4] }, { stage: 3, kind: 'mc' },
      { stage: 3, kind: 'lock', skill: ['ZERO'], d: [5, 5] }, { stage: 3, kind: 'lock', skill: ['ALL'], d: [4, 4] }, { stage: 3, kind: 'mc' }, { stage: 3, kind: 'lock', skill: ['ALL'], d: [3, 3] }] },
  { n: 2, name: 'WORD VAULTS', color: '#7dff6b', rules: [], betAt: 4,
    blurb: 'Story locks, unit conversions and two-step heists. Find the numbers hiding in the story, estimate, then type the exact answer.',
    taunt: 'Word problems are where kids give up. Let\'s see.',
    plan: [{ stage: 4, d: [5, 5] }, { stage: 4, d: [5, 5] }, { stage: 4, d: [5, 5] }, { stage: 4, d: [4, 4], conv: true }, { stage: 4, d: [4, 4] }, { stage: 4, d: [4, 4], conv: true }, { stage: 4, d: [4, 4] }] },
  { n: 3, name: 'POWER CORRIDOR', color: '#ff4fd8', rules: ['POW'], betAt: 4,
    blurb: 'Power doors: ×0.1 and ×0.01. Hop the point LEFT, fast. At the end, a glitch door tests long division.',
    taunt: '46 × 0.1 = 460. Obviously. Multiplying makes things bigger, right?',
    plan: [{ stage: 2, kind: 'dial', d: [5, 5] }, { stage: 2, kind: 'dial', d: [4, 4], as: 'type' }, { stage: 2, kind: 'mc' }, { stage: 2, kind: 'dial', d: [4, 4] },
      { stage: 2, kind: 'dial', d: [3, 3], as: 'type' }, { stage: 2, kind: 'mc' }, { stage: 2, kind: 'dial', d: [3, 3] }, { stage: 9, kind: 'divs' }] },
  { n: 4, name: 'THE LOBBY', color: '#2ef2d0', rules: ['WXD'], betAt: 4,
    blurb: 'Victory lap before the boss: whole number × decimal. Lighter locks, but the point still has to land in the right place.',
    taunt: 'Lobby vaults are easy... unless you put the point in the wrong place. Everyone does.',
    plan: [{ stage: 1, kind: 'lock', skill: ['WXD'], d: [4, 4] }, { stage: 1, kind: 'mc', skill: ['EST'] }, { stage: 1, kind: 'lock', skill: ['WXD'], d: [3, 3] }, { stage: 1, kind: 'lock', d: [3, 3] },
      { stage: 1, kind: 'mc', skill: ['EST'] }, { stage: 1, kind: 'lock', skill: ['WXD'], d: [2, 2], as: 'lock3' }, { stage: 1, kind: 'lock', skill: ['WXD'], d: [2, 2], as: 'lock3' }] },
];
// Rule card always comes right before the first item that needs it.
async function ensureRules(it, fast) {
  const L = layersFor(it), need = [];
  if (L.includes('EST') || L.includes('SIZE') || it.skill === 'EST') need.push('EST');
  if (L.includes('PLACES')) need.push('ALL');
  if (RULES[it.skill]) need.push(it.skill);
  for (const k of need) if (!S.rules.includes(k)) {
    $('#panel').classList.add('hidden');
    if (k === 'DIV') toast('🌀 GLITCH DOOR: this lock runs on an old skill, long division!');
    await ruleIntro(k, fast);
  }
}

// ---------------- sneak rooms (real-time movement between vaults) ----------------
const ROOM = 4; // vaults per sneak room
const MR_ROOM = ['My drones never blink. Well... they DO blink.', 'Bet you trip a laser in 5 seconds.', 'Rolf works for ME now. (He does not.)', 'I hid the hardest vaults at the START. Sneaky, right?', 'That vault door? Triple-locked. With DECIMALS.'];
let roomNo = 0;
function sneakRoom(def, k, boss) {
  closeModal(); $('#panel').classList.add('hidden');
  const variant = roomNo++;
  const heat = boss ? 1 : variant === 0 ? 0.35 : [0.75, 0.6, 0.45, 0.3][def.n - 1];
  scene.setPaused(true);
  return ui(done => sneak.start({ variant, boss, heat, color: boss ? '#ff3355' : def.color, tutorial: variant === 0,
    label: boss ? 'GUARDIAN HALL · sneak to the boss vault' : `STAGE ${def.n} · ${def.name} · ROOM ${k + 1}`,
    mrLine: boss ? 'The Guardian will crush you. Mathematically.' : k === 0 ? def.taunt : rnd(MR_ROOM) }, () => { sneak.stop(); scene.setPaused(false); flash('rgba(255,210,63,.35)', 500); A.sfx.vault(); floatText(boss ? 'GUARDIAN VAULT!' : 'VAULT REACHED!', '#ffd23f', 50, 40); done(); }));
}
function sneakSpotted() {
  S.alarm = Math.min(1, S.alarm + 0.15); hud();
  if (S.alarm >= 1) { A.sfx.alarm(); S.alarm = 0.35; addGold(-Math.min(25, S.gold)); toast('🚨 FULL ALARM! You ditched 25 gold to escape the guards. Alarm reset.'); hud(); }
}
function sneakGem() {
  const rar = Math.random() < (S.gadgets.aura ? 0.12 : 0.06) ? 'legendary' : Math.random() < 0.3 ? 'epic' : 'rare';
  const [e, n] = rnd(LOOT[rar]); S.gems.push({ e, n, rar }); if (rar === 'legendary') S.legendaries++;
  A.sfx.loot(rar); toast(`${e} <span style="color:${RAR_COL[rar]}">${rar.toUpperCase()}</span> ${n} found on the floor! (+15 🪙)`); addGold(15); bump('#gemVal');
}

function layersFor(it) {
  const kind = it.as || it.kind, F = it.est && it.est.kind === 'size' ? 'SIZE' : 'EST';
  if (kind === 'lock3') return [F, 'CODE', 'DIAL'];
  if (kind === 'lock') return it.stage >= 3 ? [F, 'PLACES', 'EXACT'] : [F, 'EXACT'];
  if (kind === 'word') return [F, 'EXACT'];
  if (kind === 'divs') return ['DSTEP', 'EXACT'];
  if (kind === 'dial') return ['DIAL'];
  if (kind === 'type' || kind === 'rev') return ['EXACT'];
  return ['PICK'];
}

// ---------------- panel rendering ----------------
const LAYER_NAMES = { EST: 'ESTIMATE', SIZE: 'SIZE CHECK', CODE: 'CRACK CODE', DIAL: 'DIAL POINT', PLACES: 'HOP COUNT', EXACT: 'EXACT ANSWER', PICK: 'LASER PICK', DSTEP: 'STEP 2' };
function storyHTML(t) { return t.replace(/(\$?\d[\d,]*\.?\d*)/g, '<b>$1</b>'); }
function header(it) {
  const c = S.cur; const L = c.layers.map((l, i) => `<span class="${i < c.li ? (c.res[i] ? 'ok' : 'bad') : i === c.li ? 'on' : ''}">${i + 1} ${LAYER_NAMES[l]}</span>`).join('');
  const label = S.inBoss ? `🔴 GUARDIAN LOCK ${c.idx + 1}/${c.total}` : `VAULT ${c.idx + 1}/${c.total}${it.retry ? ' · 🔁 REMATCH' : ''}`;
  return `<div class="phaseRow"><div class="vaultNo">${label}</div><div class="layers">${L}</div></div>` +
    (it.story ? `<div class="story">${storyHTML(it.prompt)}</div>` : (it.skill === 'DIV' || it.kind === 'cmp') ? `<div class="story" style="font-size:30px">${it.prompt}</div>` : (it.kind === 'mc' && it.skill === 'EST') ? '' : `<div class="expr">${it.expr}</div>`);
}
function showPanel(html) { const p = $('#panel'); p.innerHTML = html; p.classList.remove('hidden', 'enter'); void p.offsetWidth; p.classList.add('enter'); return p; }
function panelShake() { const p = $('#panel'); p.classList.remove('shake'); void p.offsetWidth; p.classList.add('shake'); }
function typeWidget(unit) {
  const u = unit === '$' ? 'dollars' : unit || '';
  return `<div class="typeRow"><input class="typeBox" id="tbox" inputmode="decimal" autocomplete="off" spellcheck="false" maxlength="10" placeholder="?">${u ? `<span class="unit">${u}</span>` : ''}</div>
  <div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '.', '⌫'].map(k => `<button class="btn" data-k="${k}">${k}</button>`).join('')}<button class="btn primary go" data-k="go">ENTER ⏎</button></div>`;
}
function wireType(p, submit) {
  const box = p.querySelector('#tbox'); setTimeout(() => box.focus(), 50);
  box.addEventListener('input', () => { box.value = box.value.replace(/[^0-9.,]/g, ''); A.sfx.key(); });
  const go = () => { const v = box.value.trim(); if (!v || !parseDec(v)) { box.focus(); panelShake(); return; } submit(v); };
  p.querySelectorAll('.pad [data-k]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.k; if (k === 'go') return go(); if (k === '⌫') box.value = box.value.slice(0, -1); else if (box.value.length < 10) box.value += k; A.sfx.key(); box.focus();
  }));
  onKey = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } else if (document.activeElement !== box && /^[0-9.]$/.test(e.key)) { box.value += e.key; box.focus(); } };
}

// Each ask* resolves {ok, why, shown}
function askEST(it) {
  return ui(done => {
    const E = it.est, opts = E.options, size = E.kind === 'size';
    const ask = size ? `SIZE CHECK: where will the answer land?<small>Don't solve it yet. Is each number more or less than 1?</small>`
      : `ESTIMATE FIRST: pull the lever CLOSEST to the real answer<small>Round each number to an easy one. Two levers are close: pick the closest.</small>`;
    const p = showPanel(header(it) + `<div class="ask">${ask}</div>
      <div class="row">${opts.map((o, i) => `<button class="btn lever${size ? ' wide' : ''}" data-v="${o}"><span class="lv">🕹️</span>${size ? o : '≈ ' + o}<small>KEY ${i + 1}</small></button>`).join('')}</div>`);
    const fin = v => { onKey = null; A.sfx.lever(); const ok = v === E.answer;
      p.querySelectorAll('.lever').forEach(b => { if (b.dataset.v === E.answer) b.classList.add('right'); else if (b.dataset.v === v) b.classList.add('wrongpick'); b.disabled = true; });
      const how = E.text.replace(/<\/?b>/g, '');
      let why = '';
      if (!ok && size) why = (v.startsWith('bigger') && E.idx !== 2 ? 'Multiplying by a number LESS than 1 makes it SMALLER, not bigger. ' : '') + how;
      else if (!ok) {
        const lead = same(v, scale(E.answer, 1)) ? 'Your ballpark was 10 times too BIG. ' : same(v, scale(E.answer, -1)) ? 'Your ballpark was 10 times too SMALL. ' : 'Close, but not the closest. ';
        why = lead + (it.step2 ? 'Round the numbers in the story, then do both steps: ' : 'Round first: ') + how + '.';
      }
      done({ ok, shown: size ? E.answer : '≈ ' + E.answer, why }); };
    p.querySelectorAll('.lever').forEach(b => b.addEventListener('click', () => fin(b.dataset.v)));
    onKey = e => { const i = Number(e.key) - 1; if (opts[i]) fin(opts[i]); };
  });
}
function askPLACES(it) {
  return ui(done => {
    const max = Math.max(5, it.places + 1);
    const p = showPanel(header(it) + `<div class="ask">HOP COUNT: plan it. How many places will you hop the point LEFT?<small>Count the digits after the point in BOTH numbers.</small></div>
      <div id="droneHint" class="drone"></div>
      <div class="row">${Array.from({ length: max }, (_, i) => `<button class="btn choice" data-n="${i + 1}"><span class="k">${i + 1}</span>${i + 1} hop${i ? 's' : ''}</button>`).join('')}</div>`);
    const fin = n => { onKey = null; A.sfx.zap(); const ok = n === it.places;
      p.querySelectorAll('.choice').forEach(b => { const m = Number(b.dataset.n); if (m === it.places) b.classList.add('right'); else if (m === n) b.classList.add('wrongpick'); b.disabled = true; });
      const why = ok ? '' : (it.pa && it.pb && (n === it.pa || n === it.pb)) ? `You counted only ONE number. ${it.a} has ${it.pa}, ${it.b} has ${it.pb}: ${it.pa} + ${it.pb} = ${it.places} hops.`
        : `Count every digit after the point, in both numbers: ${it.pa} + ${it.pb} = ${it.places} hops.`;
      done({ ok, why, shown: `${it.places} hops` }); };
    p.querySelectorAll('.choice').forEach(b => b.addEventListener('click', () => fin(Number(b.dataset.n))));
    onKey = e => { const n = Number(e.key); if (n >= 1 && n <= max) fin(n); };
  });
}
function askDSTEP(it) {
  return ui(done => {
    const p = showPanel(header(it) + `<div class="ask" style="font-size:24px">STEP 2 (the one people stall on):<small style="font-size:22px;color:var(--ink)">${it.dstep.ask}</small></div>` + typeWidget());
    wireType(p, v => { onKey = null; const ok = same(v, it.dstep.answer); done({ ok, why: ok ? '' : it.dstep.answer === '0' ? 'It does not fit, so the quotient digit is 0. A zero holds the place.' : 'Round the divisor to the nearest ten to guess, then test it by multiplying.', shown: it.dstep.answer }); });
  });
}
function askCODE(it) {
  return ui(done => {
    const da = String(parseDec(it.a).n), db = String(parseDec(it.b).n);
    const p = showPanel(header(it) + `<div class="ask">CRACK THE CODE: ignore the points and multiply<small>${it.a} × ${it.b} &nbsp;→&nbsp; <b style="color:var(--gold);font-family:var(--mono);font-size:26px">${da} × ${db} = ?</b></small></div>` + typeWidget());
    wireType(p, v => { onKey = null; const ok = same(v, it.digits);
      let why = ''; if (!ok) { why = same(v, it.answer) ? 'That is the final answer! This layer wants the code with NO points first.' : (Number(v) === Number(da) + Number(db) ? `You ADDED ${da} + ${db}. The code is ${da} × ${db}.` : `Close, but ${da} × ${db} = ${it.digits}. Multiply carefully (split it up: tens, then ones).`); }
      done({ ok, why, shown: `${da} × ${db} = ${it.digits}` }); });
  });
}
function diagnoseDial(it, h) {
  const P = it.places, D = it.digits;
  if (h === P) return '';
  if (h === 0) return 'You left the point at the end. Hop it LEFT once for every decimal place.';
  if (it.pa && it.pb && (h === it.pa || h === it.pb)) return `You counted decimal places in only ONE factor. ${it.a} has ${it.pa} and ${it.b} has ${it.pb}: hop ${P} times.`;
  if (D.length < P && h === D.length) return `You stopped hopping when you ran out of digits. Keep going and fill the empty places with zeros.`;
  return h < P ? `Not enough hops. Count places in both numbers: hop ${P} times.` : `Too many hops. The numbers only have ${P} decimal place${P > 1 ? 's' : ''} in total.`;
}
function askDIAL(it) {
  return ui(done => {
    const D = it.digits; let h = 0;
    const p = showPanel(header(it) + `<div class="ask">DIAL THE POINT: hop the golden point LEFT<small>One hop for every decimal place in the problem. Empty spots fill with zeros.</small></div>
      <div id="droneHint" class="drone"></div>
      <div class="dialWrap"><button class="btn hopBtn" id="hl" title="Hop left (←)">◀</button><div class="dial" id="dial"></div><button class="btn hopBtn" id="hr" title="Hop right (→)">▶</button>
      <button class="btn primary" id="lock" style="font-size:24px;padding:18px 26px">LOCK IN 🔒</button></div><div class="hops">hops: <b id="hc">0</b> &nbsp;·&nbsp; ← → keys, Enter to lock</div>`);
    const draw = () => { p.querySelector('#dial').innerHTML = dialHTML(D, h); p.querySelector('#hc').textContent = h; };
    const maxH = Math.max(it.places + 2, D.length + 1);
    const hop = d => { const nh = Math.max(0, Math.min(maxH, h + d)); if (nh !== h) { h = nh; draw(); A.sfx.tick(); scene.spinWheel(d * 6); } };
    const fin = () => { onKey = null; A.sfx.lever(); const ok = h === it.places; done({ ok, why: diagnoseDial(it, h), shown: fmtRaw(Number(D), it.places) + (fmt(Number(D), it.places) !== fmtRaw(Number(D), it.places) ? ` = ${fmt(Number(D), it.places)}` : '') }); };
    p.querySelector('#hl').addEventListener('click', () => hop(1)); p.querySelector('#hr').addEventListener('click', () => hop(-1)); p.querySelector('#lock').addEventListener('click', fin);
    onKey = e => { if (e.key === 'ArrowLeft') hop(1); else if (e.key === 'ArrowRight') hop(-1); else if (e.key === 'Enter') fin(); };
    draw();
  });
}
function diagnoseExact(it, v) {
  if (it.skill === 'DIV') return (it.trap && it.trap[v.replace(/,/g, '')]) || 'Divide one step at a time. Every digit you bring down gets a quotient digit. Then check: quotient × divisor = dividend.';
  if (it.kind === 'rev') { const k = parseDec(it.b).p; return same(v, scale(it.product, -k)) ? `You hopped LEFT again. To UNDO × ${it.b}, hop the point ${k} place${k > 1 ? 's' : ''} RIGHT.` : `Undo × ${it.b}: hop the point of ${it.product} ${k} place${k > 1 ? 's' : ''} RIGHT. Then check by multiplying.`; }
  const d = parseDec(v), D = Number(it.digits), P = it.places;
  if (it.step2) { const m = workedSteps(it.a, it.b).ans; if (same(v, m)) return `You did step 1 only (${it.a} × ${it.b} = ${m}). This vault has TWO steps.`; }
  const strip = s => String(s).replace(/0+$/, '');
  if (strip(d.n) === strip(D)) {
    if (it.skill === 'POW' && Number(v) > Number(it.answer)) return 'You hopped the point RIGHT. ×0.1 and ×0.01 make a number SMALLER.';
    if (it.pa && it.pb && [it.pa, it.pb].some(k => same(v, fmt(D, k)))) return 'You counted decimal places in only ONE factor. Count both and add them.';
    if (String(D).length < P && same(v, fmt(D, String(D).length))) return 'You ran out of digits and stopped. Fill the empty places with zeros: that is the zero placeholder trap.';
    return `Right digits, wrong point! Count places: ${P} in total.`;
  }
  const sum = parseDec(it.a), sb = parseDec(it.b), Pm = Math.max(sum.p, sb.p);
  if (same(v, fmt(sum.n * 10 ** (Pm - sum.p) + sb.n * 10 ** (Pm - sb.p), Pm))) return 'You ADDED the numbers. This vault needs MULTIPLYING.';
  return `Ignore the points first: ${String(parseDec(it.a).n)} × ${String(parseDec(it.b).n)} = ${it.digits}. Then place the point.`;
}
function askEXACT(it) {
  return ui(done => {
    const ask = it.skill === 'DIV' ? 'Now finish it: type the whole quotient<small>Keep going step by step. Then check: quotient × divisor.</small>' : it.kind === 'rev' ? 'Type the missing number<small>Work BACKWARDS: undo the hop.</small>' : it.story ? 'Type the EXACT answer<small>Which two numbers multiply? Your estimate says where the point goes.</small>' : 'Type the EXACT answer<small>Hop the point in your head, then type it.</small>';
    const p = showPanel(header(it) + `<div class="ask">${ask}</div>` + typeWidget(it.unit));
    wireType(p, v => { onKey = null; const ok = same(v, it.answer); done({ ok, why: ok ? '' : diagnoseExact(it, v), shown: it.answer + (it.unit && it.unit !== '$' ? ' ' + it.unit : '') }); });
  });
}
function askPICK(it) {
  return ui(done => {
    const ch = shuffle(it.choices); const wide = ch.some(c => String(c.v).length > 8);
    const ask = it.kind === 'cmp' ? `<div class="ask">No solving allowed: use the size rule<small>Is the second number more or less than 1?</small></div>` : it.skill === 'EST' ? `<div class="expr" style="font-size:44px">${it.expr} ≈ ?</div><div class="ask">Pick the best BALLPARK<small>Round each number first. Two answers are close: pick the CLOSEST.</small></div>`
      : `<div class="ask">${it.skill === 'DIV' ? 'Pick the right answer' : 'Shoot the laser at the right answer'}<small>Careful: the wrong ones are the classic traps.</small></div>`;
    const p = showPanel(header(it) + ask + `<div class="row">${ch.map((c, i) => `<button class="btn choice${wide ? ' wide' : ''}" data-i="${i}"><span class="k">${i + 1}</span>${c.v}</button>`).join('')}</div>`);
    const fin = i => { onKey = null; A.sfx.zap(); const c = ch[i];
      p.querySelectorAll('.choice').forEach((b, j) => { if (ch[j].ok) b.classList.add('right'); else if (j === i) b.classList.add('wrongpick'); b.disabled = true; });
      done({ ok: !!c.ok, why: c.why || '', shown: ch.find(x => x.ok).v }); };
    p.querySelectorAll('.choice').forEach(b => b.addEventListener('click', () => fin(Number(b.dataset.i))));
    onKey = e => { const i = Number(e.key) - 1; if (ch[i]) fin(i); };
  });
}
const ASK = { EST: askEST, SIZE: askEST, CODE: askCODE, DIAL: askDIAL, PLACES: askPLACES, DSTEP: askDSTEP, EXACT: askEXACT, PICK: askPICK };

// ---------------- fix card (wrong answer) ----------------
async function fixCard(it, layer, r) {
  const sk = (layer === 'EST' || layer === 'SIZE') ? 'EST' : it.skill; const R = RULES[sk];
  let body;
  if (it.skill === 'DIV' && layer === 'DSTEP') body = `<p style="font-size:23px">${it.dstep.fix}</p>`;
  else if (it.fixSteps) body = stepsHTML(it.fixSteps, R.color, it.skill === 'DIV' ? 1 : -1);
  else if (it.fix) body = `<p style="font-size:23px">${it.fix}</p>`;
  else {
    const w = workedSteps(it.a, it.b); let steps = w.steps.slice();
    if (it.step2) steps.splice(4, 1, { t: 'Step 2', h: it.step2.replace(/: ([\d.]+)$/, ': <b>$1</b>') });
    // only show the steps up to the layer he missed: never give away the layers still to come
    if (layer === 'EST' || layer === 'SIZE') steps = [steps[0]];
    else if (layer === 'CODE') steps = steps.slice(0, 2);
    else if (layer === 'PLACES') steps = [steps[0], steps[2]];
    const hi = { EST: 0, SIZE: 0, CODE: 1, PLACES: 1, DIAL: 3, EXACT: 3, PICK: 3 }[layer];
    body = `${it.story ? `<p style="font-size:20px;color:var(--dim);margin:4px 0">The math inside the story: <b style="color:var(--ink);font-family:var(--mono)">${it.a} × ${it.b}</b></p>` : ''}` + stepsHTML(steps, R.color, hi);
  }
  const html = `<div class="center"><span class="tag" style="color:#ffb341">⚠ LASER TRIPPED · HERE'S THE TRICK</span></div>
    <div class="mistake">${r.why || 'Not quite.'}</div>${ruleCardHTML(sk)}${body}
    <p class="center" style="font-size:24px;margin-top:12px">Right answer: <b style="color:var(--green);font-family:var(--mono);font-size:30px">${r.shown}</b></p>
    <div class="actions"><button class="btn primary" data-v="ok" id="fixGo" disabled>Got it, keep going ▶</button></div>`;
  const p = modalChoice(html, '', { Enter: 'ok' });
  const c = $('#modalCard'); c.querySelectorAll('.step').forEach(x => x.classList.add('show'));
  c.querySelectorAll('.step').forEach((x, i) => { x.style.animation = `stepIn .3s ${0.05 + i * 0.12}s both`; });
  const T = 250 + c.querySelectorAll('.step').length * 120;
  setTimeout(() => { const b = c.querySelector('#fixGo'); if (b) b.disabled = false; }, Math.max(700, T));
  return p;
}

// ---------------- vault play ----------------
const PRAISE = {
  EST: ['You estimated first. That is exactly what kills the decimal trap.', 'Ballpark locked. Pros always estimate before they crack.'],
  ZERO: ['Zero placeholder! That is the exact trap from the class test, beaten.', 'You filled the empty places with zeros. Most kids miss that one.'],
  ALL: ['You counted the places in BOTH numbers. That is the whole secret.', 'Places counted in both factors. Clean.'],
  POW: ['Point hopped LEFT. Smaller answer, just like it should be.', 'Power move! ×0.01 means two hops left.'],
  WXD: ['Whole × decimal: multiplied, then placed the point. Textbook.', 'No paper, no problem. Clean multiplication.'],
  CODE: ['Mental multiplication on point.', 'Code cracked without writing a thing.'],
  WORD: ['You pulled the math out of the story. That is the hard part.', 'Two numbers found inside the story. Pro move.'],
  DIV: ['Quotient zero held its place. Old skill, still sharp.', 'You checked the remainder like a pro.'],
};
const MR_WRONG = ['Ha! The lasers love that mistake.', 'Told you decimals are sneaky.', 'My ghost is pulling ahead...', 'Classic trap. I set it myself.'];
const MR_SURGE = ['Turbo mode! +80. I am NOT losing to a 10-year-old.', 'Speed bonus for me. Catch up, Parker? No: I catch up.', 'I just found a shortcut. +80!'];
const MR_BEHIND = ['Hmph. Lucky guess.', 'Okay... that was actually good.', 'Wait, you are BEATING me?'];

function record(sk, ok) { S.m[sk].a++; if (ok) S.m[sk].c++; S.layersTried++; if (ok) S.layersFirst++; }
async function playItem(it, idx, total) {
  const layers = layersFor(it);
  S.cur = { item: it, layers, li: 0, res: [], idx, total, layer: null };
  scene.setLasers(layers.length); if (S.inBoss) scene.guardianRings(layers.length === 3 ? 3 : 1);
  let flawless = true;
  for (let li = 0; li < layers.length; li++) {
    const layer = layers[li]; S.cur.li = li; S.cur.layer = layer; renderGadgets();
    const sk = (layer === 'EST' || layer === 'SIZE') ? 'EST' : it.skill;
    let first = true, ok = false;
    while (true) {
      const r = await ASK[layer](it);
      if (first) record(sk, r.ok);
      if (r.ok) { window.PQ && window.PQ.correct(); ok = first; layerWin(it, layer, first, li, layers.length); break; }
      flawless = false; layerFail();
      if (S.freezeArmed && first) { S.freezeArmed = false; first = false; toast('⏱️ Lasers frozen! Free retry on this layer.', 'praise'); renderGadgets(); await wait(700); continue; }
      S.freezeArmed = false;
      await wait(650); await fixCard(it, layer, r); break;
    }
    S.cur.res[li] = ok;
    if (S.inBoss) { S.bossDone++; $('#bossFill').style.width = Math.max(0, 100 - S.bossDone / S.bossTotal * 100) + '%'; $('#bossHP').textContent = `${S.bossTotal - S.bossDone} shields left`;
      scene.guardianRings(layers.length - li - 1); scene.guardianHit(); A.sfx.zap(); floatText(ok ? '⚡ ZAP! SHIELD DOWN' : '⚡ SHIELD CRACKED', ok ? '#ff4fd8' : '#ff8aa0', 50, 22); }
    scene.setLasers(layers.length - li - 1);
    await wait(ok ? 450 : 150);
  }
  S.cur.layer = null; renderGadgets();
  await crack(it, layers.length, flawless);
  return { flawless };
}
function layerWin(it, layer, first, li, n) {
  A.sfx.good(); scene.sparkle(0x3ff8ff, 40); scene.hitstop(0.06); scene.shake(0.08);
  if (first) { S.score += 100; S.alarm = Math.max(0, S.alarm - 0.08); floatText('+100', 'var(--neon)', 50, 30); }
  hud();
  if (first && Math.random() < 0.4) {
    const key = (layer === 'EST' || layer === 'SIZE') ? 'EST' : layer === 'CODE' ? 'CODE' : it.story ? 'WORD' : it.skill;
    if ((layer !== 'EST' && layer !== 'SIZE') || li === n - 1 || Math.random() < 0.5) toast(rnd(PRAISE[key] || PRAISE.WXD), 'praise');
  }
}
function layerFail() {
  A.sfx.wrong(); scene.shake(0.35); scene.laserFlash(); panelShake(); flash('rgba(255,51,85,.35)');
  if (S.inBoss) { scene.guardianAttack(); floatText('GUARDIAN BLAST!', '#ff3355', 50, 22); }
  if (S.gadgets.rolf && S.rolfStage !== S.stage) { S.rolfStage = S.stage; A.sfx.meow(); toast('🐈‍⬛ Rolf knocked over a vase! The guards looked away: no alarm this time.', 'praise'); }
  else S.alarm = Math.min(1, S.alarm + 0.25);
  if (Math.random() < 0.35) toast(rnd(MR_WRONG), 'mr');
  hud();
  if (S.alarm >= 1) { A.sfx.alarm(); flash('rgba(255,0,40,.55)', 900); S.alarm = 0.35; addGold(-Math.min(25, S.gold)); toast('🚨 FULL ALARM! You ditched 25 gold to escape the guards. Alarm reset.'); hud(); }
}
async function crack(it, nLayers, flawless) {
  S.vaults++; if (flawless) S.flawless++;
  const before = S.score > S.mr;
  // Mr. Mudabbir's ghost plays the same vault
  const lead = S.score - S.mr, pHit = lead > 250 ? 0.97 : lead > 0 ? 0.88 : lead < -300 ? 0.7 : 0.82;
  let mrAll = true; for (let i = 0; i < nLayers; i++) { if (mrRng() < pHit) S.mr += 100; else mrAll = false; } if (mrAll) S.mr += 50;
  if (lead > 250 && mrRng() < 0.5) { S.mr += 80; toast(rnd(MR_SURGE), 'mr'); }
  if (flawless) { S.score += 50; }
  scene.openDoor(); A.sfx.vault(); scene.shake(0.2);
  floatText(flawless ? 'FLAWLESS CRACK!' : 'CRACKED!', flawless ? '#ffd23f' : '#3ff8ff', 50, 34);
  let g = 4 + it.diff * 2 + (flawless ? 6 : 0); if (S.gadgets.magnet) g = Math.round(g * 1.5);
  addGold(g);
  if (S.bet) { if (flawless) { addGold(S.bet * 2); toast(`🎲 BET WON! +${S.bet * 2} gold. Mr. Mudabbir pays up.`, 'praise'); A.sfx.great(); } else toast(`🎲 Bet lost: ${S.bet} gold gone. Next time!`, 'mr'); S.bet = 0; }
  hud();
  if (!before && S.score > S.mr && S.vaults > 2) toast(rnd(MR_BEHIND), 'mr');
  await wait(900);
  if (!(S.inBoss && it.skill === 'DIV') && Math.random() < (S.inBoss ? 0.6 : 0.75)) await lootDrop();
  await wait(400);
  A.sfx.whoosh(); flash('#05060f', 450); scene.closeDoor();
  await wait(250);
}

async function offerBet() {
  const tiers = [50, 100, 200].filter(t => t <= S.gold).slice(-2);
  if (!tiers.length) return;
  $('#panel').classList.add('hidden'); A.sfx.bet();
  const v = await modalChoice(`<div class="center"><span class="tag" style="color:var(--pink)">🎲 HIGH-STAKES BET</span><h2 style="margin-top:10px;color:var(--pink)">Mr. Mudabbir bets you can't crack the next vault with ZERO mistakes.</h2>
    <p>Win: you get DOUBLE back. Lose: the gold is gone. You have <b style="color:var(--gold)">${S.gold} 🪙</b>.</p></div>
    <div class="actions">${tiers.map((t, i) => `<button class="btn goldbtn" data-v="${t}">Bet ${t} 🪙 <small style="font-size:15px">(${i + 1})</small></button>`).join('')}<button class="btn" data-v="0">No bet (${tiers.length + 1})</button></div>`,
    '', Object.fromEntries([...tiers.map((t, i) => [String(i + 1), String(t)]), [String(tiers.length + 1), '0']]));
  const n = Number(v); if (n > 0) { S.bet = n; addGold(-n); toast(`🎲 ${n} gold on the table. No mistakes now...`); }
}

// ---------------- black market (gold sink with real choices) ----------------
async function blackMarket(headHTML) {
  const crate = 250, charge = 150, jam = 400;
  const charged = Object.keys(S.gadgets).filter(k => !GADGETS[k].passive && !GADGETS[k].instant);
  const v = await modalChoice(`${headHTML}<div class="center"><span class="tag" style="color:var(--gold)">🕶️ BLACK MARKET</span><p style="margin-top:6px">Spend your gold, or keep it for bets. You have <b style="color:var(--gold)">${S.gold} 🪙</b>.</p></div>
    <div class="picks">
      <button class="btn pick" data-v="crate" ${S.gold < crate ? 'disabled' : ''}><span class="rar r-epic">RARE OR BETTER</span><span class="pe">🎁</span>Mystery Crate<small>Guaranteed rare, epic or LEGENDARY.</small><small style="color:var(--gold)">${crate} 🪙 · key 1</small></button>
      <button class="btn pick" data-v="charge" ${S.gold < charge || !charged.length ? 'disabled' : ''}><span class="rar r-rare">RECHARGE</span><span class="pe">🔋</span>Gadget Recharge<small>${charged.length ? '+1 charge on every gadget you own.' : 'You have no chargeable gadgets.'}</small><small style="color:var(--gold)">${charge} 🪙 · key 2</small></button>
      <button class="btn pick" data-v="jam" ${S.gold < jam || S.mr < 200 ? 'disabled' : ''}><span class="rar r-legendary">SABOTAGE</span><span class="pe">📡</span>Bribe the Signal<small>Mr. M's score drops 200.</small><small style="color:var(--gold)">${jam} 🪙 · key 3</small></button>
      <button class="btn pick" data-v="keep"><span class="rar r-common">SAVE</span><span class="pe">💰</span>Keep my gold<small>Save it for a big bet.</small><small style="color:var(--gold)">key 4</small></button>
    </div>`, 'wideCard', { 1: 'crate', 2: 'charge', 3: 'jam', 4: 'keep' });
  if (v === 'crate') { addGold(-crate); await lootDrop(null, true); }
  else if (v === 'jam') { addGold(-jam); S.mr = Math.max(0, S.mr - 200); hud(); A.sfx.zap(); toast('📡 Signal bribed! Mr. Mudabbir\'s score glitched down 200.', 'praise'); toast('WHAT? My score! That is cheating... I think. Is it?', 'mr'); }
  else if (v === 'charge') { addGold(-charge); charged.forEach(k => S.gadgets[k] = (S.gadgets[k] || 0) + 1); toast('🔋 Gadgets recharged: +1 each.', 'praise'); hud(); }
}

// ---------------- secret vault ----------------
async function secretVault() {
  const it = BANK.find(x => x.secret); S.secretTried = true;
  $('#panel').classList.add('hidden');
  A.sfx.secret(); setNeon('#7dff6b');
  let tries = 0, solved = false, why = '';
  const w = workedSteps(it.a, it.b);
  while (!solved) {
    const v = await ui(done => {
      const c = modal(`<div class="center"><span class="tag" style="color:var(--green)">🐈‍⬛ SECRET VAULT</span><h1 style="color:var(--green)">Behind Rolf's Portrait</h1>
        <p>A tiny keypad glows behind the painting. Its code is the nastiest decimal lock in the bank. Hint: watch the zeros at BOTH ends.</p>
        <div class="expr" style="color:var(--green)">${it.expr} = ?</div>${why ? `<div class="mistake">${why}</div>${ruleCardHTML('ZERO')}${stepsHTML(tries >= 2 ? w.steps.slice(1, 4) : w.steps.slice(1, 3), '#7dff6b')}` : ''}</div>` + typeWidget());
      c.querySelectorAll('.step').forEach(x => x.classList.add('show'));
      wireType(c, val => { onKey = null; done(val); });
    });
    tries++;
    if (same(v, it.answer)) solved = true;
    else { A.sfx.wrong(); why = diagnoseExact(it, v) + (tries >= 2 ? ' Full steps below. Then drop the zeros at the END: they do not change the value.' : ''); }
  }
  closeModal(); S.secret = true; S.m.ZERO.a++; S.m.ZERO.c += tries === 1 ? 1 : 0;
  S.gems.push({ e: '👑', n: "Rolf's Midnight Crown", rar: 'legendary' }); S.legendaries++; hud();
  scene.sparkle(0x7dff6b, 160); flash('rgba(125,255,107,.5)', 700); A.sfx.great(); A.sfx.loot('legendary');
  await modalChoice(`<div class="lootBig" style="--lc:#7dff6b"><span class="tag">LEGENDARY · SECRET FOUND</span><div class="le">👑🐈‍⬛</div><div class="ln">Rolf's Midnight Crown</div>
    <p>Only real safecrackers look behind the art. +300 gold.</p></div><div class="actions"><button class="btn goldbtn" data-v="ok">Back to the heist ▶</button></div>`, '', { Enter: 'ok' });
  addGold(300); setNeon(STAGES[Math.max(0, Math.min(3, S.stage - 1))].color);
}

// ---------------- rule book ----------------
function stars(k) { const m = S.m[k]; if (!m.a) return 0; const acc = m.c / m.a; if (m.c >= 3 && acc >= 0.75) return 3; if (m.c >= 2 && acc >= 0.5) return 2; return m.c > 0 ? 1 : 0; }
const starHTML = n => `<span class="stars">${'★'.repeat(n)}<span class="off">${'★'.repeat(3 - n)}</span></span>`;
function openBook() {
  if (bookOpen) return closeBook(); bookOpen = true; A.sfx.click();
  const el = document.createElement('div'); el.id = 'book'; el.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;z-index:30;background:rgba(2,3,10,.7)';
  const keys = RULE_KEYS;
  el.innerHTML = `<div class="card"><h2>📕 RULE BOOK</h2><p style="color:var(--dim);font-size:20px;margin-top:0">Every rule you collect lives here. Stars = how well you know it.</p>
    ${keys.map(k => S.rules.includes(k) ? `<div style="display:flex;align-items:center;gap:10px"><div style="flex:1">${ruleCardHTML(k)}</div><div style="text-align:center;min-width:110px">${starHTML(stars(k))}<div style="font-size:18px;color:var(--dim)">${S.m[k].c}/${S.m[k].a} first try</div></div></div>`
      : `<div class="ruleCard" style="--rc:#3a4366;opacity:.6"><div class="rt">🔒 ??? LOCKED RULE</div><div class="rb" style="font-size:20px">Unlocks in Stage ${RULE_STAGE[k]}. Crack deeper vaults to collect it.</div></div>`).join('')}
    <p style="color:#5f6b93;font-size:20px;font-style:italic;text-align:center">"Rolf never sits still for a portrait... unless he is hiding something."</p>
    <div class="actions"><button class="btn primary" id="bookClose">Close (R)</button></div></div>`;
  $('#app').appendChild(el); el.querySelector('#bookClose').addEventListener('click', closeBook);
}
function closeBook() { const b = $('#book'); if (b) b.remove(); bookOpen = false; const t = $('#tbox'); if (t) t.focus(); }

// ---------------- screens ----------------
async function title() {
  setNeon('#2ef2d0'); scene.setLasers(3);
  const v = await modalChoice(`<div class="sublogo">NEON BANK · NIGHT SHIFT</div><div class="logo">VAULT HEIST</div><div class="sublogo" style="color:var(--gold);text-shadow:0 0 14px var(--gold)">THE DECIMAL JOB</div>
    <p class="hook">Mr. Mudabbir bet that <b>no 10-year-old</b> can crack the Neon Bank. Sneak past <b>lasers</b> and <b>Peeper drones</b> with Rolf the cat. Every vault door is a <b>decimal lock</b>, and the <b>hardest ones come first</b>.</p>
    <p style="color:var(--dim);font-size:20px">🕹️ sneak · 🎯 estimate · 🔢 crack · 💎 loot · 🤖 boss · 🐈‍⬛ ???</p>
    <div class="actions">${CK ? `<button class="btn primary" data-v="resume" style="font-size:30px;padding:16px 40px">▶ CONTINUE: ${CK.stage >= 5 ? 'THE BOSS' : 'STAGE ' + CK.stage}</button><button class="btn" data-v="start">↻ Start over</button>` : `<button class="btn primary" data-v="start" style="font-size:30px;padding:16px 40px">▶ START THE HEIST</button>${S.replay ? '<button class="btn" data-v="skip">⏩ Skip intro</button>' : ''}`}</div>
    <p style="color:#7f8bb3;font-size:20px;margin-bottom:0">Sneak with WASD or arrows, SPACE jumps. Number keys + Enter answer. R = Rule Book, M = mute.</p>`, 'titleCard', { Enter: CK ? 'resume' : 'start' });
  A.unlock(); A.music('heist'); A.sfx.vault(); scene.openDoor(); setTimeout(() => scene.closeDoor(), 700);
  return v;
}
async function stageIntro(def, fast) {
  setNeon(def.color); A.sfx.whoosh(); flash('#05060f', 500);
  scene.enablePainting(def.n <= 3);
  $('#stageName').textContent = `STAGE ${def.n} · ${def.name}`;
  await modalChoice(`<div class="center"><span class="tag">STAGE ${def.n} OF 4</span><h1 style="color:var(--neon);text-shadow:0 0 20px var(--neon)">${def.name}</h1><p>${def.blurb}</p>
    <div class="toast mr" style="animation:none;max-width:none;margin:14px auto 0;display:inline-block">"${def.taunt}"</div></div>
    <div class="actions"><button class="btn primary" data-v="go">Sneak in ▶</button></div>`, '', { Enter: 'go', ' ': 'go' });
}
function renderPips(q, i) { $('#pips').innerHTML = q.map((x, j) => `<i class="${j < i ? (x.done ? 'done' : 'miss') : j === i ? 'now' : ''}"></i>`).join(''); }

async function playStage(def, fast, ck) {
  S.stage = def.n;
  await stageIntro(def, fast);
  if (def.n === 1 && !ck) await gadgetPick('Pick your starting gadget', ['xray', 'drone', 'freeze']);
  const short = elapsedMin() > 11 && def.n === 4;
  const queue = ck && ck.queue ? ck.queue : def.plan.slice(0, short ? 5 : 99).map(take).filter(Boolean);
  let retries = ck ? ck.retries : 0;
  hud();
  for (let i = ck ? ck.i : 0; i < queue.length; i++) {
    renderPips(queue, i);
    if (i % ROOM === 0) saveCk(def.n, i, queue, retries);
    if (i % ROOM === 0) await sneakRoom(def, i / ROOM);
    if (i === def.betAt) await offerBet();
    await ensureRules(queue[i], fast);
    const res = await playItem(queue[i], i, queue.length); queue[i].done = res.flawless;
    if (!res.flawless && retries < 2 && elapsedMin() < 11.5) { const sim = takeSimilar(queue[i]); if (sim) { queue.splice(Math.min(i + 3, queue.length), 0, sim); retries++; toast('🔁 A similar vault was added further down, so you can nail it.'); } }
    if (S.secretFound && !S.secret && !S.secretTried && S.rules.includes('ZERO')) await secretVault();
    if (elapsedMin() > 12.5) break;
  }
  renderPips(queue, queue.length);
  $('#panel').classList.add('hidden');
  const cracked = queue.filter(q => q.done).length;
  A.sfx.great(); scene.openDoor(); flash('rgba(255,210,63,.4)', 600);
  addGold(50);
  await blackMarket(`<div class="center"><span class="tag">STAGE CLEAR 🔓</span><h1 style="color:var(--gold)">${def.name} LOOTED!</h1>
    <p>${cracked} of ${queue.length} vaults cracked flawlessly · 🧰 chest <b style="color:var(--gold)">+50 🪙</b><br>Score <b style="color:var(--neon)">${S.score}</b> vs Mr. M <b style="color:var(--pink)">${S.mr}</b> ${S.score > S.mr ? '· <b style="color:var(--gold)">you lead!</b>' : '· <b style="color:var(--pink)">he leads!</b>'}</p></div>`);
  scene.closeDoor();
  await gadgetPick(def.n < 4 ? 'Upgrade time' : 'Final gadget before the boss', ['xray', 'drone', 'freeze', 'magnet', 'aura', 'rolf', 'jammer']);
}

async function bossStage() {
  saveCk(5, 0, null, 0);
  S.inBoss = true; S.stage = 5; closeModal(); $('#panel').classList.add('hidden'); closeBook();
  showHUD(true); setNeon('#ff3355'); scene.enablePainting(false); $('#app').classList.add('boss');
  $('#stageName').textContent = 'FINAL VAULT';
  if (!Object.values(S.gadgets).some(v => v > 0)) S.gadgets.freeze = 1;
  hud();
  await sneakRoom(null, 0, true);
  A.music('boss'); A.sfx.boss(); scene.guardian('show'); scene.shake(0.5); flash('rgba(255,51,85,.5)', 900);
  await wait(1600);
  await modalChoice(`<div class="center"><span class="tag" style="color:var(--red)">⚠ BOSS ARENA</span><h1 style="color:var(--red);text-shadow:0 0 24px var(--red)">THE LASER GUARDIAN AI</h1>
    <p>"I guard the GOLDEN VAULT. My shields are my hardest locks: 3-digit decimals, missing numbers, size traps and long-division glitches. Every right answer ZAPS a shield. Break them all and I go to <b>sleep mode</b>."</p>
    <p style="color:var(--dim)">Wrong answers trigger a Guardian Blast. No pressure.</p></div>
    <div class="actions"><button class="btn primary" data-v="go" style="--neon:#ff3355">Enter the arena ▶</button></div>`, 'bossCard', { Enter: 'go' });
  const pick = f => { const pool = BANK.filter(x => !S.used.has(x.id) && f(x)); if (!pool.length) return null; const x = Object.assign({}, rnd(pool)); S.used.add(x.id); return x; };
  const lockB = () => pick(x => x.boss && x.kind === 'lock'), grindB = () => pick(x => x.boss && x.kind === 'lock' && x.digits.length >= 4 && parseDec(x.a).p + parseDec(x.b).p >= 4 && String(parseDec(x.a).n).length >= 3);
  const divT = () => pick(x => x.kind === 'divs'), divM = () => pick(x => x.skill === 'DIV' && x.kind === 'mc');
  const late = elapsedMin() > 13;
  const queue = (late ? [lockB(), pick(x => x.kind === 'cmp'), divT(), grindB(), pick(x => x.kind === 'rev')]
    : [lockB(), pick(x => x.kind === 'cmp'), grindB(), divT(), pick(x => x.kind === 'rev'), lockB(), divM(), grindB()]).filter(Boolean);
  S.bossTotal = queue.reduce((n, q) => n + layersFor(q).length, 0); S.bossDone = 0;
  $('#bossbar').classList.remove('hidden'); $('#bossFill').style.width = '100%'; $('#bossHP').textContent = `${S.bossTotal} shields left`;
  for (let i = 0; i < queue.length; i++) {
    renderPips(queue, i);
    if (i === 0) await offerBet();
    await ensureRules(queue[i], true);
    scene.guardianTaunt();
    const res = await playItem(queue[i], i, queue.length); queue[i].done = res.flawless;
  }
  renderPips(queue, queue.length); $('#panel').classList.add('hidden');
  scene.guardian('sleep'); scene.guardianBurst(); A.sfx.great(); A.sfx.vault(); scene.shake(0.6); flash('rgba(255,255,255,.6)', 900);
  $('#bossFill').style.width = '0%'; $('#bossHP').textContent = 'SLEEP MODE 💤';
  await wait(1500); scene.openDoor();
  await modalChoice(`<div class="center"><span class="tag">BOSS DEFEATED</span><h1 style="color:var(--gold)">💤 GUARDIAN IN SLEEP MODE</h1>
    <p>The Golden Vault swings open. Mountains of gold. Rolf is already napping on top of it.</p><p style="font-size:30px"><b style="color:var(--gold)">+200 🪙</b> and a guaranteed EPIC drop</p></div>
    <div class="actions"><button class="btn goldbtn" data-v="ok">Grab the loot ▶</button></div>`, '', { Enter: 'ok' });
  addGold(200); await lootDrop('epic'); $('#app').classList.remove('boss');
}

function saveProgress(stars3, rm) {
  const rec = { done: true, stars: stars3, score: S.score, rulesMastered: rm, rulesTotal: RULE_KEYS.length, secret: S.secret, ts: Date.now() };
  try { localStorage.setItem('pq10:' + GAME_ID, JSON.stringify(rec)); localStorage.removeItem(CK_KEY); } catch (e) {}
  try { window.parent && window.parent.postMessage({ pq10: 'done', game: GAME_ID }, '*'); } catch (e) {}
  return rec;
}
async function results() {
  $('#bossbar').classList.add('hidden'); A.music('heist');
  const acc = S.layersTried ? S.layersFirst / S.layersTried : 0;
  const rm = RULE_KEYS.filter(k => stars(k) === 3).length;
  const st3 = acc >= 0.85 && rm >= 4 ? 3 : acc >= 0.65 ? 2 : 1;
  saveProgress(st3, rm);
  const won = S.score > S.mr, diff = Math.abs(S.score - S.mr);
  const mins = Math.max(1, Math.round(elapsedMin()));
  const order = { legendary: 0, epic: 1, rare: 2, common: 3 };
  const gemsHTML = S.gems.filter(g => g.rar !== 'common').sort((a, b) => order[a.rar] - order[b.rar]).slice(0, 12).map(g => `<span title="${g.n}" style="font-size:28px">${g.e}</span>`).join(' ') || '<span style="color:var(--dim)">coins only this time</span>';
  const v = await modalChoice(`<div class="center"><span class="tag">HEIST REPORT · ${mins} MIN</span><h1 style="color:var(--gold)">THE NEON BANK IS YOURS</h1>
    <div class="bigStars">${[0, 1, 2].map(i => `<span style="animation-delay:${0.2 + i * 0.25}s;${i < st3 ? '' : 'color:rgba(255,255,255,.22);text-shadow:none'}">★</span>`).join('')}</div>
    <p style="margin-top:0">First-try accuracy <b>${Math.round(acc * 100)}%</b> · ${S.vaults} vaults · ${S.flawless} flawless</p></div>
    <div class="resGrid">
      <div class="resBox"><h3>RULES MASTERED: ${rm}/${RULE_KEYS.length}</h3>${RULE_KEYS.map(k => `<div class="mRow"><span>${RULES[k].icon} ${RULES[k].name}</span>${S.m[k].a ? starHTML(stars(k)) : '<span style="color:var(--dim);font-size:18px">not tried</span>'}</div>`).join('')}</div>
      <div class="resBox"><h3>BEAT THE TUTOR</h3><p style="font-size:24px;margin:4px 0"><b style="color:var(--neon)">YOU ${S.score}</b> vs <b style="color:var(--pink)">MR. M ${S.mr}</b></p>
        <p style="font-size:22px;font-weight:800;color:${won ? 'var(--gold)' : 'var(--pink)'}">${won ? `🏆 YOU BEAT MR. MUDABBIR by ${diff}! Tell him.` : `Mr. Mudabbir wins by ${diff}. Rematch?`}</p>
        <h3 style="margin-top:12px">LOOT</h3><p style="margin:2px 0">🪙 <b style="color:var(--gold)">${S.gold}</b> gold · 💎 ${gemCount()} gems</p><div>${gemsHTML}</div>
        <h3 style="margin-top:12px">SECRET</h3><p style="margin:2px 0;font-size:20px">${S.secret ? '👑🐈‍⬛ FOUND: Rolf\'s Midnight Crown' : '❓ Not found. Something in the lobby looked a little crooked...'}</p></div>
    </div>
    <div class="actions"><button class="btn primary" data-v="again">↻ Play again</button><button class="btn" data-v="map">◀ Back to Quest Map</button></div>`, '', {});
  if (v === 'again') { location.reload(); } else location.href = '../index.html';
}

// ---------------- main ----------------
async function run() {
  showHUD(false);
  try {
    const v = await title();
    const resume = v === 'resume' && CK, skip = v === 'skip' || !!resume;
    S.start = Date.now();
    if (resume) restoreCk(CK);
    showHUD(true); hud();
    for (const def of STAGES) {
      if (resume && def.n < CK.stage) continue;
      if (elapsedMin() > 12.5) break;
      await playStage(def, skip, resume && def.n === CK.stage ? CK : null);
    }
  } catch (e) { if (!(e instanceof Skip)) throw e; sneak.stop(); scene.setPaused(false); }
  if (!S.start) { S.start = Date.now(); A.unlock(); }
  pending = null; onKey = null;
  await bossStage();
  await results();
}

// ---------------- input ----------------
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && bookOpen) return closeBook();
  if ((e.key === 'r' || e.key === 'R') && document.activeElement?.id !== 'tbox' && !$('#hud').classList.contains('hidden')) { openBook(); return; }
  if ((e.key === 'm' || e.key === 'M') && document.activeElement?.id !== 'tbox') { $('#muteBtn').click(); return; }
  if (bookOpen) return;
  if (onKey) onKey(e);
});
let lastHover = 0;
document.addEventListener('pointerover', e => { const b = e.target.closest && e.target.closest('.btn,.gadget.usable'); if (b && !b.contains(e.relatedTarget) && performance.now() - lastHover > 60) { lastHover = performance.now(); A.sfx.hover(); } });
$('#ruleBtn').addEventListener('click', openBook);
$('#muteBtn').textContent = A.isMuted() ? '🔇' : '🔊';
$('#muteBtn').addEventListener('click', () => { A.unlock(); $('#muteBtn').textContent = A.toggleMute() ? '🔇' : '🔊'; });
$('#fsBtn').addEventListener('click', () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (e) {} });

window.__pq10 = {
  gameId: GAME_ID,
  items: BANK.map(it => ({ skill: it.skill, prompt: (it.story || it.skill === 'DIV' || it.kind === 'rev' || it.kind === 'cmp' || (it.kind === 'mc' && it.skill === 'EST')) ? it.prompt : it.expr + ' = ?', answer: it.answer,
    ...(it.choices ? { choices: it.choices.map(c => c.v) } : {}), ...(it.est ? { estimate: { question: it.est.kind === 'size' ? 'Where does it land?' : 'Closest ballpark?', options: it.est.options, answer: it.est.answer } } : {}),
    ...(it.dstep ? { step2: { prompt: it.dstep.ask.replace(/<\/?b>/g, ''), answer: it.dstep.answer } } : {}), stage: it.stage, kind: it.kind, ...(it.secret ? { secret: true } : {}) })),
  sneak: { state: () => sneak.state(), active: () => sneak.active(), warpToDoor: () => sneak.warpToDoor() },
  debugSkip() { if (S.inBoss) return; if (pending) pending.rej(new Skip()); },
  state() { return { stage: S.stage, layer: S.cur && S.cur.layer, item: S.cur && S.cur.item && S.cur.item.prompt, score: S.score, mr: S.mr, gold: S.gold, inBoss: S.inBoss }; },
  expected() { const c = S.cur; if (!c || !c.layer) return null; const it = c.item; return { EST: it.est && it.est.answer, SIZE: it.est && it.est.answer, CODE: it.digits, DIAL: it.places, PLACES: it.places, DSTEP: it.dstep && it.dstep.answer, EXACT: it.answer, PICK: it.choices && (it.choices.find(x => x.ok) || {}).v }[c.layer]; },
};
run();
