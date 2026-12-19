/* Castaway Craft: game flow. */
(function () {
'use strict';
const GAME_ID = 'g05-survival-island';
const B = PQBank, RULES = B.RULES, fmt = B.fmt;
const $ = id => document.getElementById(id);
const rnd = n => Math.floor(Math.random() * n);
const pickOne = a => a[rnd(a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const commas = s => String(s).replace(/(?<![\d.,])(\d{4,})(?![\d,]|\.\d)/g, m => Number(m).toLocaleString('en-US'));
const md = s => commas(s).replace(/~~(.+?)~~/g, '<s class="st">$1</s>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const ruleLine = l => esc(l).replace(/ {2,}/g, ' · ');

/* ---------------- content tables ---------------- */
const STRUCT = {
  shelter: { name: 'Leaf Shelter', icon: '🛖', res: 'wood', blurb: 'Sleep dry. Rolf approves.' },
  campfire: { name: 'Campfire', icon: '🔥', res: 'wood', blurb: 'Glows all night long.' },
  hut: { name: 'Fishing Hut', icon: '🎣', res: 'food', blurb: 'Fresh fish every morning.' },
  tower: { name: 'Watchtower', icon: '🗼', res: 'wood', blurb: 'Spy on Mr. Mudabbir.' },
  garden: { name: 'Veggie Garden', icon: '🥕', res: 'food', blurb: 'Tomatoes and corn.' },
  rain: { name: 'Rain Catcher', icon: '💧', res: 'stone', blurb: 'Free fresh water.' },
  workshop: { name: 'Workshop', icon: '🔨', res: 'stone', blurb: 'Better tools for the raft.' },
  cattower: { name: "Rolf's Cat Tower", icon: '🐈', res: 'rope', blurb: 'A throne for Rolf.' },
  lighthouse: { name: 'Lighthouse', icon: '🚨', res: 'stone', blurb: 'Shines across the sea.' },
};
/* HARDEST FIRST: days 1-2 open with difficulty 4-5 stretch items, days 3-4 ease to 3s, day 5 is a light warm-down,
   then the storm boss is a hard finish. Every X_ item comes after the rule cards it needs (its conversion rule appears earlier). */
const DAYS = [
  { name: 'Shipwreck Beach', builds: [['M_fish', 'L_logs', 'D_zero', 'X_rocks', 'L_trail', 'D_check'], ['M_bags', 'D_rem', 'X_hike', 'L_tutor', 'D_zero', 'M_tutor']] },
  { name: 'Jungle Spring', builds: [['T_total', 'C_planks', 'C_mile', 'X_tide', 'T_fire', 'C_ydin'], ['W_pack', 'W_barrel', 'X_strips', 'X_batches', 'T_days', 'C_cmp']] },
  { name: 'Cliff Quarry', builds: [['W_soup', 'D_rem', 'C_fence', 'M_jug', 'T_minhm', 'D_est'], ['W_galc', 'C_in_mc', 'D_check', 'L_rope', 'W_oz_mc', 'T_tutor']] },
  { name: 'Lagoon Kitchen', builds: [['L_cmp', 'W_tutor', 'M_mL', 'C_tutor', 'T_sec', 'P_check'], ['L_mm', 'W_lb', 'D_est', 'P_plan', 'C_ft', 'M_L']] },
  { name: 'Storm Day', builds: [['P_ask', 'L_km', 'P_cross', 'W_gal', 'T_hmin']] },
];
const MAIN_TOTAL = DAYS.reduce((s, d) => s + d.builds.reduce((a, b) => a + b.length, 0), 0);
const UPG = [
  { id: 'dark', icon: '🌌', name: 'Dark Energy Aura', desc: 'A purple aura swirls around you. +3 💎 every correct answer.' },
  { id: 'collar', icon: '📿', name: "Rolf's Golden Collar", desc: 'Rolf sniffs out treasure. Epic and Legendary drops twice as likely.' },
  { id: 'compass', icon: '🧭', name: 'Lucky Compass', desc: 'Winning bets pay TRIPLE.' },
  { id: 'lantern', icon: '💡', name: 'Hint Lantern', desc: 'One free hint per build: lights up the extra number or the first step.' },
  { id: 'staff', icon: '☀️', name: 'Sunbeam Staff', desc: 'Your storm zaps score DOUBLE points.' },
  { id: 'fireflies', icon: '✨', name: 'Firefly Jar', desc: 'Fireflies light your nights. +25 score every night.' },
  { id: 'hammer', icon: '🔨', name: 'Golden Hammer', desc: 'Every building gives double resources and +30 score.' },
];
const LOOT = [
  { tier: 'common', gems: 2, items: [['🐚', 'Spiral Seashell'], ['🪨', 'Smooth Pebble'], ['🦀', 'Crab Claw'], ['🪵', 'Driftwood Charm']] },
  { tier: 'rare', gems: 6, items: [['⚪', 'Pearl'], ['🔮', 'Glass Float'], ['⭐', 'Sea Star'], ['🪶', 'Parrot Feather']] },
  { tier: 'epic', gems: 15, items: [['💠', 'Glow Crystal'], ['🪙', 'Ancient Coin'], ['🐋', 'Whale-Song Conch']] },
  { tier: 'legendary', gems: 40, items: [['🌞', 'Sunstone'], ['🔔', "Rolf's Lost Bell"], ['🧜', 'Mermaid Comb']] },
];
const PRAISE = {
  cross: ['You crossed out the extra number FIRST. That is how pros read word problems.', 'Extra number spotted instantly. Mr. Mudabbir did not see that coming.', 'Cross-out king. You only kept what the question needed.'],
  multi: ['Units matched BEFORE you did the math. That is the whole trick.', 'Two steps, zero slips. Your plan worked.', 'You read to the last sentence and answered in the right unit.'],
  conv: ['Big unit to small unit, you multiplied. Rule locked in.', 'You moved the decimal the right number of places.', 'You knew the exact trade rate. No guessing.'],
  time: ['You did not fall for base 10. Time is sneaky and you caught it.', 'Groups of 60, not 100. Nailed it.'],
  tutor: ['You checked his work instead of trusting it. That is a real mathematician move.', 'Mr. Mudabbir got caught by a 10-year-old. Again.'],
  div: ['You estimated first, so a missing 0 could not sneak past you.', 'You decided what the remainder MEANS. That is the hard part.', 'Quotient × divisor + remainder. You checked it like a detective.'],
  comeback: ['Comeback! Same trap, and this time you walked right past it.', 'You fixed it. That is how rules stick.'],
};
const MR_LINES = { taunt: ['Bet you can\'t do yards, Parker!', 'My raft is almost done!', 'Ha! Got mine right!', 'Units? I don\'t need units!', 'Rolf likes MY island better.'],
  sad: ['WHAT? How did you catch that?!', 'Hmph. Lucky guess.', 'My raft just sprang a leak...', 'Okay... that was good.'],
  passed: ['WHAT? You passed me?!', 'Hey! Slow down, Parker!', 'No no no, I was winning!'], ahead: ['Ha! I\'m back in front!', 'Catch me if you can!', 'Back in the lead, Parker!'] };
const CRAFT = [
  { id: 'shield', icon: '🛡️', name: 'Storm Shield', cost: { wood: 5, stone: 2 }, desc: '+1 raft shield for the storm boss (max 2).', max: 2 },
  { id: 'treat', icon: '🐟', name: 'Fish Treat for Rolf', cost: { food: 3 }, desc: 'Rolf digs up a RARE or better treasure.' },
  { id: 'patch', icon: '⛵', name: 'Sail Patch', cost: { stone: 4, rope: 1 }, desc: '+40 score. Mr. Mudabbir gets jealous.' },
];
const RES_ICON = { wood: '🪵', stone: '🪨', rope: '🧵', food: '🐟' };

/* ---------------- state ---------------- */
const S = {
  phase: 'title', day: 0, buildIdx: 0, build: null, queue: [], qi: 0, item: null, ip: null,
  score: 0, mr: 0, gems: 30, streak: 0, mainDone: 0,
  res: { wood: 0, stone: 0, rope: 0, food: 0 }, loot: [], upgrades: [], builtKeys: [],
  m: {}, seenRules: {}, inst: {}, hintUsed: false, bet: 0, betOffered: 0,
  secret: false, mapFound: false, shields: 3, maxShields: 3, bossIdx: 0, bossHP: 0, bossMax: 0, boss: null, finished: false, itemsSeen: 0,
  learned: {}, knockbacks: 0, extraShields: 0, crafted: {}, lead: null, leadT: 0, rolfHinted: false
};
B.RULE_ORDER.forEach(r => { S.m[r] = { att: 0, ok: 0 }; });
Object.keys(B.TPL).forEach(k => { S.inst[k] = rnd(B.TPL[k].params.length); });
const has = id => S.upgrades.includes(id);

/* ---------------- HUD ---------------- */
function hud() {
  $('youScore').textContent = S.score; $('mrScore').textContent = Math.max(0, S.mr); $('gemN').textContent = S.gems;
  $('rWood').textContent = S.res.wood; $('rStone').textContent = S.res.stone; $('rRope').textContent = S.res.rope; $('rFood').textContent = S.res.food; $('rLoot').textContent = S.loot.length;
  const raft = raftProgress(); $('raftFill').style.width = Math.round(raft * 100) + '%'; $('raftPct').textContent = Math.round(raft * 100) + '%'; World.setRaft(raft);
  $('dayLabel').textContent = S.finished ? 'ESCAPED!' : S.phase === 'boss' ? 'THE STORM' : `DAY ${S.day + 1} / 5`;
  $('dayName').textContent = S.finished ? 'Raft launched' : S.phase === 'boss' ? 'Finish the raft!' : (DAYS[S.day] || DAYS[4]).name;
  $('dayIcon').textContent = S.finished ? '🏝️' : S.phase === 'boss' ? '⛈️' : S.phase === 'night' ? '🌙' : S.phase === 'explore' ? '🏃' : '☀️';
  World.set('mrRaft', Math.min(0.95, Math.max(0, S.mr) / 1100));
  const lead = S.score > S.mr ? 'you' : S.score < S.mr ? 'mr' : S.lead;
  $('rival').classList.toggle('youLead', lead === 'you'); $('rival').classList.toggle('mrLead', lead === 'mr');
  if (S.phase !== 'title' && !S.finished && S.lead && lead !== S.lead && Date.now() - S.leadT > 12000) {
    S.leadT = Date.now();
    if (lead === 'you') { setTimeout(() => mrSay(pickOne(MR_LINES.passed)), 300); toast('🏁', 'YOU TOOK THE LEAD', 'You passed Mr. Mudabbir! Keep it.', 'rare'); }
    else setTimeout(() => mrSay(pickOne(MR_LINES.ahead)), 300);
    const r = $('rival'); r.classList.remove('flip'); void r.offsetWidth; r.classList.add('flip');
  }
  S.lead = lead;
}
function raftProgress() { if (S.finished) return 1; if (S.phase === 'boss') return 0.88 + 0.12 * (1 - S.bossHP / Math.max(1, S.bossMax)); return Math.min(0.88, S.mainDone / MAIN_TOTAL * 0.88); }
function bumpSlot(i) { const el = document.querySelectorAll('.slot')[i]; if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

function toast(icon, small, text, cls, ms) {
  const t = document.createElement('div'); t.className = 'toast ' + (cls || '');
  t.innerHTML = `<span class="ti">${icon}</span><div>${small ? `<small>${small}</small>` : ''}${text}</div>`;
  $('toasts').appendChild(t);
  while ($('toasts').children.length > 2) $('toasts').firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, ms || 3200);
}
function banner(big, small, ms) { const b = $('banner'); b.innerHTML = `<div>${big}${small ? `<small>${small}</small>` : ''}</div>`; clearTimeout(banner._t); banner._t = setTimeout(() => (b.innerHTML = ''), ms || 2300); }
let bubbleT = 0;
function mrSay(line) {
  if (window.Explore && Explore.active) return;
  const b = $('bubble'), p = World.screenOf('mrm'); b.textContent = '🧔 ' + line;
  b.style.left = Math.min(window.innerWidth - 160, Math.max(160, p[0])) + 'px'; b.style.top = Math.max(150, p[1]) + 'px'; b.classList.remove('off');
  clearTimeout(bubbleT); bubbleT = setTimeout(() => b.classList.add('off'), 2600);
}

/* ---------------- modal ---------------- */
function modal(html, cls) { const m = $('modal'); $('modalBox').innerHTML = html; $('modalBox').className = 'modal-box ' + (cls || ''); m.classList.remove('hidden'); return $('modalBox'); }
function closeModal() { $('modal').classList.add('hidden'); $('modalBox').innerHTML = ''; }
const modalOpen = () => !$('modal').classList.contains('hidden');
/* game-flow modals wait for any open modal (e.g. the secret map) instead of overwriting it */
function whenFree(fn) { if (modalOpen()) return setTimeout(() => whenFree(fn), 300); fn(); }

/* ---------------- title + hook ---------------- */
function showTitle() {
  World.setLayout('title'); World.setTime(0.32);
  $('startBtn').onclick = () => { Sound.init(); Sound.play('click'); hook(); };
  $('skipBtn').onclick = () => { Sound.init(); Sound.play('click'); startGame(); };
}
function hook() {
  $('title').classList.add('hidden');
  const panels = [
    ['⛵💥', 'Your ship hit a reef! You and your cat <b>Rolf</b> washed up on a tiny island.'],
    ['🛶🔨', 'To escape you must build a <b>RAFT</b> in 5 days. Every recipe here is a word problem with real units.'],
    ['🧔🏝️', '<b>Mr. Mudabbir</b> is stuck on the next island building his own raft. He says he\'ll escape first. Prove him wrong.'],
    ['⛈️👀', 'And on Day 5... a <b>storm</b> is coming.'],
  ];
  let i = 0, timer;
  const show = () => {
    clearTimeout(timer);
    if (i >= panels.length) { closeModal(); startGame(); return; }
    const [art, txt] = panels[i];
    const box = modal(`<span id="hook">${art}</span><p style="font-size:28px">${txt}</p><div class="row" style="justify-content:center;margin-top:16px"><button class="btn" id="hookNext">${i === panels.length - 1 ? 'Let\'s go! ▶' : 'Next ▶'}</button><button class="btn ghost" id="hookSkip">Skip ⏭</button></div>`);
    Sound.play(i === 3 ? 'thunder' : 'whoosh'); if (i === 3) World.flash();
    box.querySelector('#hookNext').onclick = () => { Sound.play('click'); i++; show(); };
    box.querySelector('#hookSkip').onclick = () => { Sound.play('click'); i = panels.length; show(); };
    timer = setTimeout(() => { i++; show(); }, 5200);
  };
  show();
}
function startGame() {
  $('title').classList.add('hidden'); $('titleBack').classList.add('hidden');
  $('hud').classList.remove('hidden'); $('hotbar').classList.remove('hidden');
  World.setLayout('play');
  S.phase = 'day'; startDay(0);
}

/* ---------------- days + builds ---------------- */
function startDay(d) {
  S.day = d; S.buildIdx = 0; S.phase = 'day';
  World.setNight(0); World.setTime(0.05); Sound.setMode('island');
  if (d >= 1) World.set('glint', !S.mapFound);
  hud();
  banner(`☀️ DAY ${d + 1}`, DAYS[d].name);
  if (d === 0) setTimeout(() => mrSay('Good luck, Parker! You\'ll need it!'), 2600);
  if (d === 2 && !S.mapFound && !S.rolfHinted) { S.rolfHinted = true; setTimeout(() => { World.purr(); Sound.play('meow'); const p = World.screenOf('rolf'); World.burst(p[0], p[1] - 10, { n: 10, colors: ['#ff6f91', '#ffb3c6'], speed: 3 }); toast('🐈', 'ROLF IS CURIOUS', 'Rolf keeps pawing toward something that sparkles on the east beach...', 'rare', 4500); }, 3200); }
  setTimeout(() => whenFree(goExplore), 1500);
}
/* movement burst: walk the island, gather, dodge crabs + tide, reach the bench / trader / dock to trigger the recipes */
function goExplore() {
  if (S.phase === 'boss' || S.finished) return;
  const goal = S.day === 4 ? 'dock' : S.buildIdx === 0 ? 'bench' : 'trader';
  S.phase = 'explore'; $('card').classList.add('hidden'); World.pause(true); hud();
  const kinds = ['wood', 'stone', 'rope', 'food'];
  Explore.start({
    day: S.day, goal, visit: S.buildIdx, aura: has('dark'), hat: S.secret, collar: has('collar'),
    isPaused: modalOpen,
    onCollect(r) { S.res[r]++; S.score += 2; bumpSlot(kinds.indexOf(r)); hud(); },
    onGem() { S.gems++; hud(); },
    onChest() { S.score += 20; rollLoot(1); hud(); },
    onMrSteal() { S.mr += 10; hud(); },
    onHit() { const r = kinds.filter(k => S.res[k] > 0).sort((a, b) => S.res[b] - S.res[a])[0]; if (!r) return null; S.res[r]--; bumpSlot(kinds.indexOf(r)); hud(); return RES_ICON[r]; },
    onDone() { World.pause(false); S.phase = 'day'; hud(); if (goal === 'dock') startRaftDay(); else whenFree(() => pickBuild(goal)); }
  });
  if (S.day === 0 && S.buildIdx === 0) banner('🏃 EXPLORE!', 'Gather, dodge crabs, reach the bench', 2400);
}
function pickBuild(goal) {
  const left = Object.keys(STRUCT).filter(k => !S.builtKeys.includes(k));
  const offer = shuffle(left).slice(0, 3);
  const head = goal === 'trader' ? `<h2>🐢 Tiko the Trader</h2><p>"Solve my <b>6 recipes</b> and I trade you the parts!" Pick what to build:</p>` : `<h2>🔨 What will you build?</h2><p>Pick one. Each build takes <b>6 recipes</b> (word problems).</p>`;
  const box = modal(`${head}
    <div class="picks">${offer.map(k => `<button class="pick" data-k="${k}"><span class="pi">${STRUCT[k].icon}</span><b>${STRUCT[k].name}</b><span>${STRUCT[k].blurb}</span></button>`).join('')}</div>`);
  box.querySelectorAll('.pick').forEach(b => { b.onmouseenter = () => Sound.play('hover'); b.onclick = () => { Sound.play('click'); closeModal(); beginBuild(b.dataset.k); }; });
}
function beginBuild(key) {
  const keys = DAYS[S.day].builds[S.buildIdx];
  S.build = { key, total: keys.length, done: 0 };
  S.queue = keys.map(k => nextInstance(k)); S.qi = 0; S.hintUsed = false;
  const st = STRUCT[key] || { name: 'Raft Deck', icon: '🛶' };
  $('buildIcon').textContent = st.icon; $('buildName').textContent = st.name; $('buildSub').textContent = key === 'raft' ? 'FINAL DAY · RAFT DECK' : 'CRAFTING';
  pips();
  $('card').classList.remove('hidden');
  nextItem();
}
function startRaftDay() {
  banner('🛶 FINAL DAY', 'Finish the raft deck before the storm!');
  setTimeout(() => mrSay('I see clouds... hurry, Parker!'), 1200);
  beginBuild('raft');
}
function nextInstance(k) { const it = B.instance(k, S.inst[k]); S.inst[k]++; return it; }
function pips() { const n = S.build.total; $('pips').innerHTML = Array.from({ length: n }, (_, i) => `<span class="pip ${i < S.build.done ? 'on' : ''}"></span>`).join(''); }

function nextItem() {
  if (S.build.done >= S.build.total && !(S.queue[S.qi] && S.queue[S.qi].retry)) return completeBuild();
  if (S.qi >= S.queue.length) return completeBuild();
  const it = S.queue[S.qi];
  World.setTime(0.08 + 0.84 * (S.buildIdx * 6 + S.build.done) / (DAYS[S.day].builds.length * 6));
  const rule = it.skill;
  if (RULES[rule] && !S.seenRules[rule]) { whenFree(() => showRule(rule, () => renderItem(it))); return; }
  renderItem(it);
}
function completeBuild() {
  const key = S.build.key;
  if (key !== 'raft') {
    S.builtKeys.push(key);
    const p = World.addBuilding(key);
    const st = STRUCT[key], mult = has('hammer') ? 2 : 1;
    S.res[st.res] += 3 * mult; S.res.wood += 1 * mult; S.score += 25 + (has('hammer') ? 30 : 0);
    setTimeout(() => { World.burst(p[0], p[1], { n: 30, star: true, colors: ['#ffd23f', '#fff', '#ff7a59'] }); World.text(p[0], p[1] - 30, st.name + '!', '#ffd23f', 34); }, 760);
    toast(st.icon, 'BUILT', `<b>${st.name}</b> complete! +25`, 'praise'); S.mr += 25;
    Sound.play('fanfare');
  }
  hud();
  $('card').classList.add('hidden'); $('cardBody').innerHTML = '';
  S.buildIdx++;
  if (S.buildIdx < DAYS[S.day].builds.length) setTimeout(() => whenFree(goExplore), 1700);
  else setTimeout(() => whenFree(endDay), 1800);
}
function endDay() {
  if (S.day === 4) return startBoss();
  S.phase = 'night'; World.setNight(1); World.setTime(1); Sound.setMode('night'); hud();
  if (has('fireflies')) { S.score += 25; World.set('fireflies', true); }
  // Mr. M progress taunt
  const mrPct = Math.min(95, 20 + S.day * 18 + rnd(8));
  const avail = UPG.filter(u => !has(u.id)), offer = shuffle(avail).slice(0, 3);
  setTimeout(() => whenFree(() => {
    const box = modal(`<h2>🌙 Night ${S.day + 1}</h2>
      <p>Rolf curls up next to you. Your raft is <b style="color:var(--sun)">${Math.round(raftProgress() * 100)}%</b> done. Mr. Mudabbir claims his is ${mrPct}%.</p>
      <p style="color:var(--sun)"><b>Pick ONE upgrade. It's your call.</b></p>
      <div class="picks">${offer.map(u => `<button class="pick" data-u="${u.id}"><span class="pi">${u.icon}</span><b>${u.name}</b><span>${u.desc}</span></button>`).join('')}</div>`);
    box.querySelectorAll('.pick').forEach(b => { b.onmouseenter = () => Sound.play('hover'); b.onclick = () => {
      const u = UPG.find(x => x.id === b.dataset.u); S.upgrades.push(u.id); Sound.play('loot', 2);
      if (u.id === 'dark') World.set('aura', true); if (u.id === 'collar') World.set('collar', true); if (u.id === 'fireflies') World.set('fireflies', true);
      closeModal(); toast(u.icon, 'UPGRADE', `<b>${u.name}</b> equipped!`, 'epic');
      setTimeout(() => whenFree(() => craftShop(() => startDay(S.day + 1))), 700);
    }; });
  }), 1600);
}

function craftShop(done) {
  const afford = c => Object.keys(c.cost).every(k => S.res[k] >= c.cost[k]);
  const tonight = {};
  const maxed = c => (c.max && (S.crafted[c.id] || 0) >= c.max) || (tonight[c.id] || 0) >= 2;
  const costStr = c => Object.keys(c.cost).map(k => `<i class="${S.res[k] >= c.cost[k] ? 'ok' : 'no'}">${c.cost[k]} ${RES_ICON[k]}</i>`).join(' ');
  const render = () => {
    const box = modal(`<h2>🔨 Night Workshop</h2><p>Spend what you gathered today (up to 2 of each per night), or save up.</p>
      <div class="picks">${CRAFT.map(c => `<button class="pick" data-c="${c.id}" ${afford(c) && !maxed(c) ? '' : 'disabled'}><span class="pi">${c.icon}</span><b>${c.name}</b><span>${c.desc}</span><span class="cost">${maxed(c) ? (c.max && (S.crafted[c.id] || 0) >= c.max ? 'MAXED' : 'Done for tonight') : costStr(c)}</span>${S.crafted[c.id] ? `<span class="owned">crafted ×${S.crafted[c.id]}</span>` : ''}</button>`).join('')}</div>
      <div class="row" style="justify-content:center;margin-top:16px"><button class="btn" id="shopDone">Sleep 💤</button></div>`);
    box.querySelectorAll('.pick').forEach(b => { b.onmouseenter = () => Sound.play('hover'); b.onclick = () => {
      const c = CRAFT.find(x => x.id === b.dataset.c); if (!afford(c) || maxed(c)) return;
      Object.keys(c.cost).forEach(k => (S.res[k] -= c.cost[k])); S.crafted[c.id] = (S.crafted[c.id] || 0) + 1; tonight[c.id] = (tonight[c.id] || 0) + 1; Sound.play('build');
      if (c.id === 'shield') { S.extraShields++; toast('🛡️', 'CRAFTED', `Storm Shield ready: you will face the storm with ${3 + S.extraShields} shields.`, 'rare'); }
      if (c.id === 'treat') { const p = World.screenOf('rolf'); World.purr(); Sound.play('meow'); World.burst(p[0], p[1], { n: 20, colors: ['#ff6f91', '#fff'] }); rollLoot(1); }
      if (c.id === 'patch') { S.score += 40; toast('⛵', 'CRAFTED', 'Sail Patch +40. Your raft looks sharp.', 'praise'); setTimeout(() => mrSay('Where did you get that sail?!'), 500); }
      hud(); render();
    }; });
    box.querySelector('#shopDone').onclick = () => { Sound.play('click'); closeModal(); done(); };
  };
  render();
}

/* ---------------- rule cards ---------------- */
function ruleCardHTML(r) { const R = RULES[r]; return `<div class="ruleCard" style="border-color:${R.color}"><div class="rt">RULE CARD · ${R.icon}</div>${R.rule.map(l => `<div class="rl">${ruleLine(l)}</div>`).join('')}</div>`; }
function showRule(r, then, replay) {
  const R = RULES[r];
  const box = modal(`<div class="ruleHead"><span class="ri">${R.icon}</span><div><small>${replay ? 'RULE CARD' : 'NEW RULE · 1 RULE → 2 WATCH → 3 TRY'}</small><h2>${R.name}</h2></div></div>
    <div class="ruleGrid">${ruleCardHTML(r)}
    <div class="ex"><div class="exStory">📜 Watch: ${esc(R.example.story)}</div><ol>${R.example.steps.map((s, i) => `<li data-n="${i + 1}">${md(esc(s).replace(/&lt;/g, '<'))}</li>`).join('')}</ol></div></div>
    <div class="row" style="justify-content:center;margin-top:14px"><button class="btn leaf" id="ruleGo">${replay ? 'Close' : 'Try one with me ▶'}</button></div>`, 'ruleModal');
  Sound.play('whoosh');
  const lis = box.querySelectorAll('.ex li'); let k = 0;
  const tick = () => { if (k < lis.length && modalOpen() && box.isConnected) { lis[k].classList.add('show', 'glow'); Sound.play('click'); k++; setTimeout(tick, 550); } };
  setTimeout(tick, 350);
  box.querySelector('#ruleGo').onclick = () => {
    Sound.play('click');
    if (replay) { closeModal(); return; }
    tryOne(r, then);
  };
}
function tryOne(r, then) {
  const T = B.TRY[r]; if (!T) return collectRule(r, then);
  const ch = shuffle([T.answer].concat(T.wrong.map(w => w[0])));
  const box = modal(`<div class="ruleHead"><span class="ri">🤝</span><div><small>STEP 3 · TRY ONE WITH ME (no points lost)</small><h2>${RULES[r].name}</h2></div></div>
    <p class="tq">${commas(esc(T.q))}</p><div class="instr tryHint">💡 ${commas(esc(T.hint))}</div>
    <div class="choices tryCh">${ch.map((c, i) => `<button class="choice" data-v="${esc(c)}"><span class="k">${i + 1}</span><span>${commas(esc(c))}</span></button>`).join('')}</div>
    <div id="tryFb"></div>`, 'ruleModal');
  const pick = b => {
    if (b.disabled) return;
    if (b.dataset.v === T.answer) {
      b.classList.add('right'); box.querySelectorAll('.choice').forEach(x => (x.disabled = true)); Sound.play('correct');
      const r2 = b.getBoundingClientRect(); World.burst(r2.left + r2.width / 2, r2.top + r2.height / 2, { n: 24, star: true });
      $('tryFb').innerHTML = `<div class="fb good" style="margin-top:12px;text-align:left"><h4>✅ That's the rule in action!</h4><div class="row"><button class="btn leaf" id="tryGo">Add to Rule Book & play ▶</button></div></div>`;
      $('tryGo').onclick = () => { Sound.play('click'); collectRule(r, then); }; $('tryGo').focus();
    } else {
      b.classList.add('wrongPick'); b.disabled = true; Sound.play('wrong');
      const w = T.wrong.find(x => x[0] === b.dataset.v);
      $('tryFb').innerHTML = `<div class="fb bad" style="margin-top:12px;text-align:left"><b>${commas(esc(w ? w[1] : ''))}</b> Try again: use the hint.</div>`;
    }
  };
  box.querySelectorAll('.choice').forEach(b => { b.onmouseenter = () => Sound.play('hover'); b.onclick = () => pick(b); });
  box.onkeydown = e => { if (/^[1-4]$/.test(e.key)) { const b = box.querySelectorAll('.choice')[+e.key - 1]; if (b) pick(b); } };
  box.tabIndex = -1; box.focus();
}
function collectRule(r, then) {
  const R = RULES[r];
  closeModal();
  S.seenRules[r] = true; S.learned[r] = true; Sound.play('loot', 1);
  toast(R.icon, 'RULE CARD COLLECTED', `<b>${R.name}</b> is in your Rule Book`, 'rare');
  const bb = $('bookBtn'); bb.classList.remove('pulse'); void bb.offsetWidth; bb.classList.add('pulse');
  then && then();
}
function openBook() {
  if (S.phase === 'title') return;
  Sound.play('click');
  const cards = B.RULE_ORDER.map(r => {
    const R = RULES[r];
    if (!S.seenRules[r]) return `<div class="bcard locked">❔<br><small>Not found yet</small></div>`;
    const st = ruleStars(r);
    return `<div class="bcard" style="border-color:${R.color}"><h3>${R.icon} ${R.name}</h3>${R.rule.map(l => `<div>${ruleLine(l)}</div>`).join('')}<div class="stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div><button class="btn ghost" style="color:var(--ink);background:#eadfc4" data-r="${r}">▶ Replay example</button></div>`;
  }).join('');
  const secret = S.secret ? `<div class="bcard" style="border-color:#ffd23f;grid-column:1/-1;text-align:center">🗺️ <b>Treasure Map</b>: you found Captain Rolf's Golden Compass!</div>` : `<div class="bcard locked" style="grid-column:1/-1;padding:12px">🗺️ A torn page... something about sparkly sand?</div>`;
  const box = modal(`<h2>📖 Rule Book</h2><p>Your rule cards. Stars show mastery.</p><div class="book">${cards}${secret}</div><div class="row" style="justify-content:center;margin-top:16px"><button class="btn" id="bookClose">Close</button></div>`);
  box.querySelector('#bookClose').onclick = () => { Sound.play('click'); closeModal(); };
  box.querySelectorAll('[data-r]').forEach(b => b.onclick = () => showRule(b.dataset.r, null, true));
}
function ruleStars(r) { const m = S.m[r]; if (!m || !m.ok) return 0; const acc = m.ok / m.att; if (m.ok >= 3 && acc >= 0.7) return acc >= 0.9 ? 3 : 2; return 1; }
const mastered = r => !!S.learned[r] && ruleStars(r) >= 2;
function track(skill, ok) { if (!S.m[skill]) return; S.m[skill].att++; if (ok) S.m[skill].ok++; }

/* ---------------- item rendering ---------------- */
function storyHTML(story) {
  return md(esc(story)).replace(/#([^#]+)#/g, '<span class="num">$1</span>').replace(/\{([^}]+)\}/g, '<span class="num" data-x="1">$1</span>');
}
function ruleTag(skill) { const R = RULES[skill]; if (!R) return '<div id="ruleTag" style="background:#7cc0ff">✖️ Review: Decimals</div>'; return `<div id="ruleTag" style="background:${R.color}">${R.icon} ${R.name}</div>`; }

function renderItem(it) {
  S.item = it; S.itemsSeen++;
  const hasExtra = /\{[^}]+\}/.test(it.story || '');
  const ip = S.ip = { first: true, phase: hasExtra ? 'extra' : 'solve', crossFirst: true, bet: 0 };
  const body = $('cardBody'); body.classList.remove('fixMode'); body.scrollTop = 0;
  const word = !!it.story;
  body.innerHTML = `
    ${S.phase === 'boss' ? bossBarHTML() : ''}
    ${word ? `<div id="tracker">${['ASK', 'EXTRA', 'PLAN', 'SOLVE', 'CHECK'].map(s => `<div class="tk" data-s="${s}">${s}</div>`).join('')}</div>` : ''}
    ${ruleTag(it.skill)}${it.retry ? '<div class="instr">🔁 Comeback round: same trap, new numbers</div>' : ''}
    ${word ? `<div id="story" class="${it.tutor ? 'tutorSay' : ''} ${hasExtra ? 'crossing' : ''}">${storyHTML(it.story)}</div>` : ''}
    <div class="qline ${word ? 'ask' : ''}"><span>${esc(it.q)}</span></div>
    <div id="betSlot"></div>
    <div id="instr" class="instr"></div>
    <div id="answer"></div>
    ${has('lantern') && !S.hintUsed && S.phase !== 'boss' ? '<button class="btn ghost" id="hintBtn">💡 Use Hint Lantern</button>' : ''}
    <div id="feedback"></div>`;
  $('card').classList.remove('pop'); void $('card').offsetWidth; $('card').classList.add('pop');
  if (word) setTrack(hasExtra ? 'EXTRA' : 'PLAN', ['ASK'].concat(hasExtra ? [] : ['EXTRA']));
  if ($('hintBtn')) $('hintBtn').onclick = useHint;
  // bets: every few items, never on a retry or in the boss
  if (S.phase !== 'boss' && !it.retry && S.itemsSeen > 3 && S.itemsSeen - S.betOffered >= 5 && S.gems >= 10 && Math.random() < 0.7) { S.betOffered = S.itemsSeen; offerBet(); }
  if (hasExtra) startCross(it); else renderAnswer(it);
}
function setTrack(now, done) {
  document.querySelectorAll('.tk').forEach(t => { t.classList.toggle('now', t.dataset.s === now); t.classList.toggle('done', done.includes(t.dataset.s)); });
}
function startCross(it) {
  $('instr').innerHTML = '✂️ STEP 2 · EXTRA: Tap the number you DON\'T need.';
  $('answer').innerHTML = '';
  document.querySelectorAll('#story .num').forEach(n => {
    n.onmouseenter = () => Sound.play('hover');
    n.onclick = () => {
      if (S.ip.phase !== 'extra') return;
      if (n.dataset.x) {
        n.classList.add('struck'); Sound.play('cross'); track('plan', S.ip.crossFirst);
        const r = n.getBoundingClientRect(); World.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 12, colors: ['#ff4d4d', '#fff'], speed: 4 });
        if (S.ip.crossFirst && Math.random() < 0.3) toast('✂️', 'NICE', pickOne(PRAISE.cross), 'praise');
        S.ip.phase = 'solve'; $('story').classList.remove('crossing'); setTrack('PLAN', ['ASK', 'EXTRA']);
        renderAnswer(it);
      } else {
        S.ip.crossFirst = false; n.classList.remove('nope'); void n.offsetWidth; n.classList.add('nope'); Sound.play('wrong');
        $('instr').innerHTML = `🤔 You NEED <b>${esc(n.textContent)}</b>: it's part of the plan. Which number has nothing to do with the question?`;
      }
    };
  });
}
function renderAnswer(it) {
  const stage = it.tpl === 'P_ask' ? 'ASK' : it.tpl === 'P_plan' ? 'PLAN' : (it.tutor || it.tpl === 'P_check') ? 'CHECK' : 'SOLVE';
  const order = ['ASK', 'EXTRA', 'PLAN', 'SOLVE', 'CHECK'];
  $('instr').innerHTML = stage === 'ASK' ? '🔎 STEP 1 · ASK: read the LAST sentence, then pick:' : stage === 'PLAN' ? '🧠 STEP 3 · PLAN: which steps work?' : stage === 'CHECK' ? '🕵️ STEP 4 · CHECK: work backward, then pick:' : it.story ? (it.kind === 'type' ? '🧠 PLAN the steps, then SOLVE. Type the answer:' : '🧠 PLAN, then pick:') : '';
  if (it.story) setTrack(stage, order.slice(0, order.indexOf(stage)));
  const a = $('answer');
  if (it.kind === 'type') {
    a.innerHTML = `<div class="answerRow"><input id="ans" inputmode="decimal" autocomplete="off" placeholder="?"><span class="unit">${esc(it.unit || '')}</span><button class="btn leaf" id="go">Craft ▶</button></div>`;
    const inp = $('ans'); setTimeout(() => inp.focus(), 50);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); submitTyped(); } });
    $('go').onclick = submitTyped;
  } else {
    const ch = shuffle(it.choices);
    a.innerHTML = `<div class="choices">${ch.map((c, i) => `<button class="choice" data-v="${esc(c)}"><span class="k">${i + 1}</span><span>${commas(esc(c))}</span></button>`).join('')}</div>`;
    a.querySelectorAll('.choice').forEach(b => { b.onmouseenter = () => Sound.play('hover'); b.onclick = () => submitChoice(b); });
  }
}
function parseNum(s) { s = String(s).replace(/[,\s]/g, '').replace(/[a-z]+$/i, ''); if (!/^-?\d*\.?\d+$/.test(s)) return NaN; return parseFloat(s); }
function submitTyped() {
  const it = S.item, inp = $('ans'); if (!inp || inp.disabled) return;
  const v = parseNum(inp.value);
  if (isNaN(v)) { inp.classList.remove('nudge'); void inp.offsetWidth; inp.classList.add('nudge'); inp.focus(); return; }
  if (S.phase === 'boss' && S.boss && S.boss.kind === 'chain') return bossStepSubmit(v);
  inp.disabled = true; $('go').disabled = true;
  if (Math.abs(v - it.answer) < 1e-6) onRight(it);
  else { const trap = (it.traps || []).find(t => Math.abs(t.v - v) < 1e-6); onWrong(it, trap ? trap.msg : genericMsg(it, v)); }
}
/* Name the likely misconception behind a typed wrong answer. */
const FACTOR_NAME = { 2: 'cups in a pint', 3: 'feet in a yard', 4: 'quarts in a gallon', 10: 'mm in a cm', 12: 'inches in a foot', 16: 'ounces in a pound', 24: 'hours in a day', 36: 'inches in a yard', 60: 'minutes in an hour', 100: 'cm in a meter', 1000: 'the kilo/milli jump', 5280: 'feet in a mile' };
const TIME_RATE = { days: '1 day = 24 h', h: '1 h = 60 min', s: '1 min = 60 s' };
const near = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));
const numsIn = t => (String(t || '').replace(/\*\*/g, '').match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => parseFloat(x.replace(/,/g, '')));
function genericMsg(it, v) {
  const a = it.answer, s = it.src;
  if (s) {
    const add = s.add || 0, f = s.f, conv = g => (s.div ? s.n / g : s.n * g + add);
    if (add && near(v, s.n * f)) return `You changed the ${s.a} but forgot the extra ${add} ${s.b}. Add them on: ${fmt(s.n * f)} + ${add}.`;
    if (add && near(v, s.n + add)) return `${s.n} ${s.a} is not ${s.n} ${s.b}. Change the ${s.a} first: × ${fmt(f)}.`;
    if (near(v, s.div ? s.n * f : s.n / f)) return `You ${s.div ? 'multiplied' : 'divided'}, but ${s.a} → ${s.b} is ${s.div ? 'small → BIG: DIVIDE' : 'BIG → small: MULTIPLY'} by ${fmt(f)}.`;
    for (const g of Object.keys(FACTOR_NAME).map(Number)) {
      if (g === f) continue;
      if (near(v, conv(g)) || (add && near(v, s.n * g))) {
        if (it.skill === 'time' && (g === 100 || g === 10)) return `You used ${g}, as if time were base 10. Time trades in groups of ${f}: ${TIME_RATE[s.a] || '1 h = 60 min'}.`;
        return `You used ${fmt(g)} (that is ${FACTOR_NAME[g]}). For ${s.a} → ${s.b} the trade rate is ${fmt(f)}.${add && near(v, s.n * g) ? ` And add the extra ${add}.` : ''}`;
      }
    }
  }
  if (near(v * 10, a) || near(v / 10, a)) return 'Your digits are right but the decimal point (or a zero) is one place off. Check the trade rate and count the zeros.';
  if (near(v * 100, a) || near(v / 100, a) || near(v * 1000, a) || near(v / 1000, a)) return 'Multiply or divide? BIG unit → small unit: multiply. small → BIG: divide. Your answer went the wrong way.';
  const given = numsIn((it.story || '') + ' ' + (it.q || ''));
  if (given.some(n => near(n, v))) return `${fmt(v)} is already in the problem. The plan has to DO something with it (convert, combine, or share).`;
  const mids = [].concat(...(it.fix || []).map(numsIn)).filter(n => !near(n, a));
  if (mids.some(n => near(n, v))) return `You stopped partway: ${fmt(v)} is a middle step of the plan. Keep going until you reach the unit the question asks for.`;
  if (a && Math.abs(v - a) / Math.abs(a) < 0.12) return 'Close! The plan is right but the arithmetic slipped. Redo the last step slowly, then multiply back to check.';
  return ({ plan: 'Check the plan: did the units MATCH before you combined numbers, and did you leave out the extra number?',
    mlen: 'Check the trade rate AND the direction: BIG → small multiply, small → BIG divide.', mmass: 'Check the trade rate AND the direction: kilo and milli both mean 1,000.',
    time: 'Time is not base 10: trade in groups of 60 (24 for days).', div: 'Estimate first, then CHECK: quotient × divisor + remainder should rebuild the dividend.',
    clen: 'Customary units are not base 10: 1 ft = 12 in, 1 yd = 3 ft, 1 mile = 5,280 ft.', cwt: 'Customary units are not base 10: 1 lb = 16 oz, 1 gal = 4 qt = 16 cups.' })[it.skill] || 'Walk the plan below one step at a time.';
}
function submitChoice(btn) {
  const it = S.item, v = btn.dataset.v; const all = document.querySelectorAll('.choice');
  all.forEach(b => (b.disabled = true));
  if (v === it.answer) { btn.classList.add('right'); btn.parentNode.classList.add('answered'); onRight(it); }
  else { btn.classList.add('wrongPick'); btn.parentNode.classList.add('answered'); all.forEach(b => { if (b.dataset.v === it.answer) b.classList.add('right'); });
    const w = (it.wrong || []).find(x => x.v === v); onWrong(it, w ? w.msg : 'Look at the rule and the fix below.'); }
}

/* ---------------- right / wrong ---------------- */
function onRight(it) {
  const comeback = !!it.retry;
  window.PQ && window.PQ.correct();
  if (S.phase !== 'boss') track(it.skill, true);
  S.streak++;
  const pts = 10 + Math.min(S.streak, 5) * 2 + (comeback ? 10 : 0);
  S.score += pts;
  if (has('dark')) S.gems += 3;
  Sound.play('correct'); World.jump(); World.hitstop(70);
  const p = World.screenOf('parker'); World.burst(p[0], p[1], { n: 26, star: true }); World.text(p[0], p[1] - 40, '+' + pts, '#ffd23f');
  if (S.streak >= 3 && S.streak % 3 === 0) World.text(p[0], p[1] - 90, `🔥 ${S.streak} STREAK`, '#ff7a59', 30);
  // resources
  const st = STRUCT[S.build && S.build.key] || { res: 'wood' }, kinds = ['wood', 'stone', 'rope', 'food'];
  const r1 = st.res; S.res[r1] += 1 + rnd(2); bumpSlot(kinds.indexOf(r1)); if (Math.random() < 0.6) { const r2 = pickOne(kinds); S.res[r2]++; bumpSlot(kinds.indexOf(r2)); }
  // bet
  if (S.ip.bet) { const win = S.ip.bet * (has('compass') ? 3 : 2); S.gems += win; Sound.play('coin'); toast('🎲', 'BET WON', `+${win} 💎 You called it!`, 'rare'); }
  // tutor catch
  if (it.tutor && !/RIGHT/.test(it.answer)) { S.mr -= 15; S.score += 15; setTimeout(() => mrSay(pickOne(MR_LINES.sad)), 400); toast('🕵️', 'CAUGHT HIM', 'You caught Mr. Mudabbir\'s mistake! +15 stolen from his score', 'epic'); }
  else mrTurn();
  // praise (unpredictable)
  if (comeback) toast('💪', 'COMEBACK +10', pickOne(PRAISE.comeback), 'praise');
  else if (Math.random() < 0.3) { const k = it.tutor ? 'tutor' : it.skill === 'time' ? 'time' : it.skill === 'div' ? 'div' : it.story ? 'multi' : 'conv'; toast('🌟', 'NICE', pickOne(PRAISE[k]), 'praise'); }
  rollLoot();
  hud();
  const chk = it.check || (it.fix && it.fix[it.fix.length - 1]);
  if (it.story) setTrack('', ['ASK', 'EXTRA', 'PLAN', 'SOLVE', 'CHECK']);
  $('feedback').innerHTML = `<div class="fb good"><h4>✅ ${pickOne(['Crafted!', 'Nailed it!', 'Perfect!', 'Yes!', 'Built!'])}</h4>${chk ? `CHECK: ${md(esc(chk))}` : ''}<div class="row" style="margin-top:10px"><button class="btn leaf" id="nextBtn">Next ▶</button></div></div>`;
  $('feedback').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  advanceAfter(it, 2600);
}
function onWrong(it, msg) {
  if (S.phase !== 'boss') track(it.skill, false);
  S.streak = 0;
  Sound.play('wrong'); const c = $('card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
  if (S.ip.bet) { S.gems = Math.max(0, S.gems - S.ip.bet); toast('🎲', 'BET LOST', `-${S.ip.bet} 💎`, 'common'); }
  mrTurn(true);
  hud();
  const R = RULES[it.skill];
  const rule = it.rule ? `<div class="miniRule">📌 ${commas(esc(it.rule))}</div>` : R ? `<div class="miniRule">${R.rule.map(l => `<div>${ruleLine(l)}</div>`).join('')}</div>` : '';
  $('cardBody').classList.add('fixMode');
  $('feedback').innerHTML = `<div class="fb bad"><div class="fbHead"><h4>🧭 Not quite. Here's the trap:</h4><button class="btn" id="nextBtn">Got it ▶</button></div><div class="trap">${md(esc(msg))}</div>
    ${rule}
    <b>Worked fix:</b><ol class="fix">${(it.fix || []).map((l, i) => `<li data-n="${i + 1}" style="animation-delay:${0.15 + i * 0.35}s">${md(esc(l))}</li>`).join('')}</ol>
    ${it.tpl && S.phase !== 'boss' && !it.retry ? '<div class="soon">🔁 A fresh one like this is coming up soon.</div>' : ''}</div>`;
  // spaced retry: fresh numbers, same template, two items later
  if (S.phase !== 'boss' && it.tpl && !it.retry) { const sib = nextInstance(it.tpl); sib.retry = true; S.queue.splice(Math.min(S.queue.length, S.qi + 3), 0, sib); }
  $('cardBody').scrollTop = 0;
  advanceAfter(it, 0);
}
let advTimer = 0;
function advanceAfter(it, auto) {
  let fired = false;
  const go = () => { if (fired) return; fired = true; clearTimeout(advTimer); document.removeEventListener('keydown', key, true); const nb = $('nextBtn'); if (nb) nb.remove(); if (S.phase === 'boss') return bossNext(); finishItem(it); };
  const key = e => { if (e.key === 'Enter' && !modalOpen()) { e.preventDefault(); go(); } };
  setTimeout(() => document.addEventListener('keydown', key, true), 250);
  $('nextBtn').onclick = () => { Sound.play('click'); go(); };
  $('nextBtn').focus({ preventScroll: true });
  if (auto) advTimer = setTimeout(go, auto);
}
function finishItem(it) {
  if (!it.retry) { S.build.done++; S.mainDone++; }
  S.qi++; pips(); hud();
  nextItem();
}
function mrTurn(parkerMissed) {
  if (Math.random() < 0.85) S.mr += 15;
  if (parkerMissed && Math.random() < 0.5) setTimeout(() => mrSay(pickOne(MR_LINES.taunt)), 500);
}
function rollLoot(minTier) {
  if (minTier == null && Math.random() > 0.42) return;
  const luck = has('collar') ? 2 : 1, r = Math.random();
  const tier = Math.max(minTier || 0, r < 0.025 * luck ? 3 : r < 0.025 * luck + 0.1 * luck ? 2 : r < 0.45 ? 1 : 0);
  const T = LOOT[tier], [icon, name] = pickOne(T.items);
  S.loot.push({ tier: T.tier, icon, name }); S.gems += T.gems;
  setTimeout(() => { Sound.play('loot', tier); toast(icon, T.tier.toUpperCase() + ' LOOT', `<b>${name}</b> +${T.gems} 💎`, T.tier, 3000 + tier * 600);
    if (tier >= 2) { const p = World.screenOf('rolf'); World.burst(p[0], p[1], { n: 40, star: true, colors: tier === 3 ? ['#ffd23f', '#fff6a0', '#fff'] : ['#c77dff', '#fff', '#9ff3ff'], speed: 8 }); World.purr(); World.shake(6); }
    bumpSlot(4); hud(); }, 450);
}
function offerBet() {
  $('betSlot').innerHTML = `<div id="betBox"><b>🎲 Feeling sure? Bet gems on this one!</b> <span style="opacity:.8">(win ${has('compass') ? '3×' : '2×'})</span>
    <div class="row" style="margin-top:8px"><button class="btn coral" data-b="10">Bet 10 💎</button>${S.gems >= 25 ? '<button class="btn coral" data-b="25">Bet 25 💎</button>' : ''}<button class="btn ghost" data-b="0">No bet</button></div></div>`;
  Sound.play('bet');
  $('betSlot').querySelectorAll('button').forEach(b => b.onclick = () => {
    const n = +b.dataset.b; S.ip.bet = n; Sound.play(n ? 'coin' : 'click');
    $('betSlot').innerHTML = n ? `<div class="instr">🎲 ${n} 💎 on the line!</div>` : '';
    if ($('ans')) $('ans').focus();
  });
}
function useHint() {
  S.hintUsed = true; $('hintBtn').remove(); Sound.play('loot', 1);
  if (S.ip.phase === 'extra') { const x = document.querySelector('#story .num[data-x]'); x && x.classList.add('hint'); $('instr').innerHTML = '💡 The lantern glows on the extra number.'; }
  else { $('instr').innerHTML = '💡 First step: ' + md(esc((S.item.fix || [''])[S.item.fix[0].startsWith('EXTRA') ? 1 : 0] || '')); }
}

/* ---------------- boss ---------------- */
const shieldStr = () => '🛡️'.repeat(S.shields) + '▫️'.repeat(Math.max(0, S.maxShields - S.shields));
function bossBarHTML() { const hp = S.bossHP / S.bossMax; return `<div id="bossBar"><span style="font-size:28px">⛈️</span><div class="hp"><i style="width:${hp * 100}%"></i><em>${S.bossHP} / ${S.bossMax}</em></div><span class="sh">${shieldStr()}</span></div>`; }
function startBoss() {
  S.phase = 'boss'; closeModal(); $('card').classList.add('hidden');
  S.bossSeq = B.buildBoss(); S.bossIdx = 0; S.maxShields = S.shields = 3 + S.extraShields; S.knockbacks = 0;
  S.bossMax = S.bossSeq.reduce((s, b) => s + (b.kind === 'chain' ? b.steps.length : 1), 0); S.bossHP = S.bossMax;
  World.setNight(0.3); World.setStorm(1); World.setStormHP(1); Sound.setMode('storm'); Sound.play('thunder'); World.flash(); World.shake(18);
  B.RULE_ORDER.forEach(r => (S.seenRules[r] = true));
  hud();
  setTimeout(() => whenFree(() => {
    const box = modal(`<span class="big">⛈️</span><h2>CAPTAIN GALE, THE STORM</h2><p>He wants to blow your raft apart. His gusts are the <b>hardest problems</b> on the island: 3-step chains.</p>
      <p>Every right step fires a <b style="color:var(--sun)">sunbeam</b> that shrinks him. Every slip lets lightning hit a raft shield 🛡️ (you have <b>${S.maxShields}</b>).</p>
      <p style="color:#ff9b9b"><b>Lose ALL your shields and the storm knocks your raft back: he heals +2 and you lose 30 points.</b> He only leaves when his storm bar is EMPTY.</p>
      <p style="color:var(--sun)">Plan each step. Write it down if you need to.</p>
      <div class="row" style="justify-content:center;margin-top:14px"><button class="btn coral" id="fight">☀️ Face the storm!</button></div>`);
    box.querySelector('#fight').onclick = () => { Sound.play('click'); closeModal(); $('buildIcon').textContent = '⛈️'; $('buildName').textContent = 'Captain Gale'; $('buildSub').textContent = 'BOSS'; $('pips').innerHTML = ''; $('card').classList.remove('hidden'); bossRender(); };
  }), 1400);
}
function bossRender() {
  let b = S.boss = S.bossSeq[S.bossIdx];
  if (!b && S.bossHP > 0) {
    const k = pickOne(['X_rocks', 'X_hike', 'D_zero', 'X_tide', 'D_rem', 'X_strips', 'X_batches']);
    b = { kind: 'review', extra: true, item: nextInstance(k) }; S.bossSeq.push(b); S.boss = b;
    banner('🌪️ EXTRA GUST!', `Captain Gale still has ${S.bossHP} HP left`, 1800); World.cloudAttack(); Sound.play('thunder');
  }
  if (!b) return victory();
  World.cloudCharge();
  if (b.kind === 'review') { S.item = b.item; renderItem(b.item); $('cardBody').querySelector('#ruleTag').insertAdjacentHTML('afterend', `<div class="instr">${b.extra ? '🌪️ Extra gust: knock his last HP out!' : '🌀 Storm trick: a hard mixed question!'}</div>`); return; }
  b.stepI = 0; S.ip = { phase: 'extra', crossFirst: true, first: true };
  S.item = { story: b.story, q: b.q, skill: b.skill };
  $('cardBody').classList.remove('fixMode'); $('cardBody').scrollTop = 0;
  $('cardBody').innerHTML = `${bossBarHTML()}
    <div id="tracker">${['ASK', 'EXTRA', 'PLAN', 'SOLVE', 'CHECK'].map(s => `<div class="tk" data-s="${s}">${s}</div>`).join('')}</div>
    <div id="ruleTag" style="background:#9aa4b8">🌪️ ${esc(b.title)}</div>
    <div id="story" class="crossing">${storyHTML(b.story)}</div>
    <div class="qline ask"><span>${esc(b.q)}</span></div>
    <div id="instr" class="instr"></div><div id="answer"></div><div id="feedback"></div>`;
  $('card').classList.remove('pop'); void $('card').offsetWidth; $('card').classList.add('pop');
  setTrack('EXTRA', ['ASK']);
  // reuse the cross-out mechanic, then lay out the plan as steps
  startCross({ story: b.story });
  renderAnswerHook = () => bossSteps();
}
let renderAnswerHook = null;
const _renderAnswer = renderAnswer;
renderAnswer = function (it) { if (renderAnswerHook) { const h = renderAnswerHook; renderAnswerHook = null; return h(); } return _renderAnswer(it); }; // eslint-disable-line no-func-assign
function bossSteps() {
  const b = S.boss; setTrack('SOLVE', ['ASK', 'EXTRA', 'PLAN']);
  $('instr').innerHTML = '🧠 PLAN: here are the steps. Solve them one at a time.';
  $('answer').innerHTML = `<div class="steps">${b.steps.map((s, i) => `<div class="stepRow ${i < b.stepI ? 'done' : i > b.stepI ? 'locked' : ''}" id="st${i}">${esc(s.q)}${i < b.stepI ? ` <span class="val">= ${fmt(s.answer)} ${esc(s.unit)}</span>` : ''}${i === b.stepI ? `<div class="answerRow"><input id="ans" inputmode="decimal" autocomplete="off" placeholder="?"><span class="unit">${esc(s.unit)}</span><button class="btn leaf" id="go">Zap ☀️</button></div>` : ''}</div>`).join('')}</div>`;
  const inp = $('ans'); setTimeout(() => inp.focus(), 50);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); submitTyped(); } });
  $('go').onclick = submitTyped;
}
function bossStepSubmit(v) {
  const b = S.boss, s = b.steps[b.stepI];
  if (Math.abs(v - s.answer) < 1e-6) {
    track(s.skill, S.ip.first); S.ip.first = true; $('cardBody').classList.remove('fixMode');
    window.PQ && window.PQ.correct();
    bossHit();
    b.stepI++; $('feedback').innerHTML = '';
    if (b.stepI >= b.steps.length) {
      setTrack('', ['ASK', 'EXTRA', 'PLAN', 'SOLVE', 'CHECK']);
      $('answer').querySelectorAll('.stepRow').forEach((r, i) => { r.className = 'stepRow done'; r.innerHTML = `${esc(b.steps[i].q)} <span class="val">= ${fmt(b.steps[i].answer)} ${esc(b.steps[i].unit)}</span>`; });
      const last = b.steps[b.steps.length - 1];
      $('feedback').innerHTML = `<div class="fb good"><h4>🌪️ Gust broken!</h4>Answer: <b>${fmt(last.answer)} ${esc(last.unit)}</b>. ${md(esc(last.fix[last.fix.length - 1]))}<div class="row" style="margin-top:10px"><button class="btn leaf" id="nextBtn">Next gust ▶</button></div></div>`;
      S.bossIdx++; advanceAfter(null, 3200);
    } else bossSteps();
  } else {
    if (S.ip.first) track(s.skill, false); S.ip.first = false;
    bossMiss();
    const trap = (s.traps || []).find(t => Math.abs(t.v - v) < 1e-6);
    const row = $('st' + b.stepI), oldFb = row.querySelector('.fb'); if (oldFb) oldFb.remove();
    $('cardBody').classList.add('fixMode');
    row.insertAdjacentHTML('beforeend', `<div class="fb bad" style="margin-top:8px"><h4>⚡ The storm struck! Here's the fix:</h4><div class="trap">${md(esc(trap ? trap.msg : genericMsg(s, v)))}</div><div class="miniRule">📌 ${esc(stepRule(s))}</div><ol class="fix">${s.fix.map((l, i) => `<li data-n="${i + 1}" style="animation-delay:${0.2 + i * 0.5}s">${md(esc(l))}</li>`).join('')}</ol><div class="instr">Type the fixed answer to zap him back!</div></div>`);
    row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const inp = $('ans'); inp.value = ''; inp.focus({ preventScroll: true });
  }
}
function stepRule(s) {
  if (s.src) return `1 ${s.src.a === 'gal' ? 'gal' : s.src.a} = ${fmt(s.src.f)} ${s.src.b}. ${s.src.div ? 'small → BIG: divide' : 'BIG → small: multiply'}${s.src.add ? `, then add the extra ${s.src.add}` : ''}.`;
  return 'Match the words to the operation: "cut off" or "already has" → subtract, "split into equal" → divide, "each" × how many → multiply.';
}
function bossHit() {
  S.bossHP = Math.max(0, S.bossHP - 1); World.setStormHP(S.bossHP / S.bossMax);
  World.zap(); World.cloudHurt(); Sound.play('zap'); World.hitstop(90); World.shake(10);
  const c = World.screenOf('cloud'), pts = has('staff') ? 40 : 20; S.score += pts; if (Math.random() < 0.8) S.mr += 20;
  setTimeout(() => { World.burst(c[0], c[1], { n: 40, star: true, colors: ['#ffd23f', '#fff6a0', '#ffffff'], speed: 9 }); World.text(c[0], c[1] + 60, '+' + pts + ' ZAP!', '#ffd23f', 38); }, 120);
  const bar = document.querySelector('#bossBar .hp i'); if (bar) bar.style.width = (S.bossHP / S.bossMax * 100) + '%';
  const em = document.querySelector('#bossBar .hp em'); if (em) em.textContent = `${S.bossHP} / ${S.bossMax}`;
  hud();
}
function bossMiss() {
  S.shields = Math.max(0, S.shields - 1); World.cloudAttack(); setTimeout(() => World.bolt('raft'), 260); Sound.play('thunder'); World.shake(22);
  const c = $('card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
  const p = World.screenOf('raft'); setTimeout(() => { World.burst(p[0], p[1], { n: 26, colors: ['#9ff3ff', '#ffffff', '#5b6b8c'], speed: 7 }); World.text(p[0], p[1] - 30, '-1 🛡️', '#ff9b9b', 32); }, 300);
  if (S.shields === 0) setTimeout(knockback, 650);
  const sh = document.querySelector('#bossBar .sh'); if (sh) sh.textContent = shieldStr();
}
function knockback() {
  S.knockbacks++; S.score = Math.max(0, S.score - 30);
  const heal = 2; S.bossHP += heal; S.bossMax = Math.max(S.bossMax, S.bossHP); S.shields = S.maxShields;
  World.setStormHP(S.bossHP / S.bossMax); World.cloudHeal(); World.flash(); World.shake(30); Sound.play('thunder');
  banner('⚡ SHIELDS DOWN!', `The storm knocked your raft back! Gale heals +${heal}, −30 points. Shields rebuilt.`, 3200);
  setTimeout(() => mrSay('Ha! The storm got you, Parker!'), 900);
  const bar = document.querySelector('#bossBar .hp i'); if (bar) bar.style.width = (S.bossHP / S.bossMax * 100) + '%';
  const em = document.querySelector('#bossBar .hp em'); if (em) em.textContent = `${S.bossHP} / ${S.bossMax}`;
  const sh = document.querySelector('#bossBar .sh'); if (sh) sh.textContent = shieldStr();
  hud();
}
function bossNext() {
  const b = S.boss;
  if (b && b.kind === 'review') S.bossIdx++;
  bossRender();
}
// review questions inside the boss reuse onRight/onWrong: hook them to zap / bolt
const _onRight = onRight, _onWrong = onWrong;
onRight = function (it) { if (S.phase === 'boss') { bossHit(); } return _onRight(it); }; // eslint-disable-line no-func-assign
onWrong = function (it, msg) { if (S.phase === 'boss') { bossMiss(); } return _onWrong(it, msg); }; // eslint-disable-line no-func-assign

function victory() {
  S.finished = true; $('card').classList.add('hidden'); hud();
  World.sendHome(); Sound.play('fanfare'); World.flash(); World.setNight(0); World.setTime(0.5);
  banner('☀️ STORM SENT HOME!', 'The raft is finished!', 3000);
  setTimeout(() => { Sound.setMode('island'); World.setStorm(0); World.sail(); mrSay('NOOO! You beat me off the island!'); }, 1800);
  for (let i = 0; i < 6; i++) setTimeout(() => { const x = 100 + Math.random() * (window.innerWidth - 200), y = 120 + Math.random() * 300; World.burst(x, y, { n: 40, star: true, speed: 9 }); Sound.play('loot', 1); }, 600 + i * 400);
  setTimeout(() => whenFree(results), 5200);
}
function results() {
  const rules = B.RULE_ORDER, nm = rules.filter(mastered).length;
  const stars = nm >= 5 && S.knockbacks === 0 ? 3 : nm >= 3 ? 2 : 1;
  const beat = S.score > S.mr;
  try { localStorage.setItem('pq10:' + GAME_ID, JSON.stringify({ done: true, stars, score: S.score, rulesMastered: nm, rulesTotal: rules.length, secret: S.secret, ts: Date.now() })); } catch (e) {}
  try { window.parent && window.parent.postMessage({ pq10: 'done', game: GAME_ID }, '*'); } catch (e) {}
  const lootCount = t => S.loot.filter(l => l.tier === t).length;
  const box = modal(`<h2>🏝️ You escaped the island!</h2><span class="big" style="font-size:60px">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>
    <p><b>Rules mastered: ${nm}/${rules.length}</b></p>
    <div class="resultsGrid">
      <div class="rbox"><h4>📖 Rule mastery</h4>${rules.map(r => { const m = S.m[r], pc = m.att ? Math.round(m.ok / m.att * 100) : 0; return `<div class="mbar">${RULES[r].icon}<span style="width:190px">${RULES[r].name.split(' (')[0].replace('The 4-Step Survival Plan', '4-Step Plan')}</span><div class="bar"><i style="width:${pc}%;background:${mastered(r) ? 'var(--leaf)' : 'var(--sun)'}"></i></div><b>${'★'.repeat(ruleStars(r))}${'☆'.repeat(3 - ruleStars(r))}</b></div>`; }).join('')}</div>
      <div class="rbox"><h4>🆚 Beat the tutor</h4><p style="margin:0 0 6px">You <b style="color:var(--sun)">${S.score}</b> vs Mr. Mudabbir <b style="color:#7cc0ff">${Math.max(0, S.mr)}</b></p><p style="margin:0 0 10px">${beat ? '🏆 <b>You beat Mr. Mudabbir!</b> He is still paddling.' : '😤 He edged you this time. Rematch?'}</p>
        <h4>🎁 Loot</h4><p style="margin:0">${S.loot.length} treasure${S.loot.length === 1 ? '' : 's'}: ${lootCount('legendary')} legendary, ${lootCount('epic')} epic, ${lootCount('rare')} rare, ${lootCount('common')} common. 💎 ${S.gems}</p>
        <h4 style="margin-top:10px">🗺️ Secret</h4><p style="margin:0">${S.secret ? 'Found! Captain Rolf\'s Golden Compass is yours.' : 'Not found... something sparkles on the east beach. Look again next time.'}</p>
        <p style="margin:6px 0 0">🛡️ Shields left: ${S.shields}/${S.maxShields} · ⚡ Knockbacks: ${S.knockbacks} · 🏠 Built: ${S.builtKeys.length}</p></div>
    </div>
    <div class="row" style="justify-content:center"><a class="btn coral" href="../index.html" style="text-decoration:none">← Back to Quest Map</a><button class="btn ghost" id="again">↻ Play again</button></div>`);
  box.querySelector('#again').onclick = () => location.reload();
  Sound.play('fanfare');
}

/* ---------------- secret: treasure map ---------------- */
World.on('glint', () => {
  if (modalOpen() || S.mapFound) return;
  Sound.play('loot', 2); const g = World.screenOf('glint'); World.burst(g[0], g[1], { n: 20, star: true, colors: ['#ffd23f', '#fff'] });
  const box = modal(`<span class="big">🗺️</span><h2>A torn treasure map!</h2><p>It was buried in the sparkly sand. The ink says:</p>
    <div class="ruleCard"><div class="rl">"From this spot, walk 4 yd 2 ft along the shore. Dig at how many FEET?"</div></div>
    <div class="secretIn"><input id="mapIn" inputmode="decimal" placeholder="? ft"><button class="btn leaf" id="mapGo">Dig ⛏️</button></div><div id="mapMsg" class="instr" style="margin-top:10px"></div>
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn ghost" id="mapLater">Later</button></div>`);
  const go = () => { const v = parseNum($('mapIn').value);
    if (v === 14) { S.mapFound = true; World.set('xmark', true); Sound.play('fanfare'); closeModal(); toast('❌', 'X MARKS THE SPOT', 'A red X appeared on the beach. Tap it to dig!', 'legendary', 5000); }
    else { Sound.play('wrong'); $('mapMsg').innerHTML = 'Hmm, the sand is empty there. Hint: 1 yd = 3 ft, so 4 yd = ? ft. Then add the 2 ft.'; } };
  box.querySelector('#mapGo').onclick = go; $('mapIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(); } }); setTimeout(() => { const m = $('mapIn'); if (m) m.focus(); }, 50);
  box.querySelector('#mapLater').onclick = () => closeModal();
});
World.on('x', () => {
  if (S.secret || modalOpen()) return; S.secret = true; World.set('dug', true); World.set('hat', true);
  const g = World.screenOf('glint'); World.burst(g[0], g[1], { n: 70, star: true, colors: ['#ffd23f', '#fff6a0', '#ffffff', '#ff7a59'], speed: 11 }); World.shake(14); World.flash();
  Sound.play('loot', 3); S.gems += 50; S.score += 50; S.loot.push({ tier: 'legendary', icon: '🧭', name: "Captain Rolf's Golden Compass" }); hud();
  modal(`<span class="big">🧭🎩</span><h2>LEGENDARY!</h2><p>You dug up <b style="color:var(--sun)">Captain Rolf's Golden Compass</b> and a real captain's hat!</p><p>+50 💎 +50 score. Rolf is very impressed.</p><div class="row" style="justify-content:center;margin-top:12px"><button class="btn" id="yay">Awesome!</button></div>`).querySelector('#yay').onclick = () => closeModal();
});
World.on('rolf', () => { Sound.init(); Sound.play('meow'); World.purr(); const p = World.screenOf('rolf'); World.burst(p[0], p[1] - 10, { n: 8, colors: ['#ff6f91', '#ffb3c6'], speed: 3, up: 3, grav: 0.05 });
  if (S.day >= 1 && !S.mapFound) toast('🐈', 'ROLF', 'Rolf stares at the sparkly sand on the east beach... and twitches his tail.', 'common'); });
World.on('parker', () => { Sound.play('click'); World.jump(); });

/* ---------------- buttons + keys ---------------- */
$('bookBtn').onclick = openBook;
$('muteBtn').onclick = () => { Sound.init(); const m = Sound.toggleMute(); $('muteBtn').textContent = m ? '🔇' : '🔊'; };
$('muteBtn').textContent = Sound.muted ? '🔇' : '🔊';
$('fsBtn').onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (e) {} };
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modalOpen() && $('bookClose')) { closeModal(); return; }
  if (modalOpen() || e.target.tagName === 'INPUT') return;
  if (Explore.active) { if (e.key === 'r' || e.key === 'R') openBook(); return; }
  if (/^[1-4]$/.test(e.key)) { const b = document.querySelectorAll('.choice')[+e.key - 1]; if (b && !b.disabled) b.click(); }
  if (e.key === 'r' || e.key === 'R') openBook();
});
document.querySelectorAll('.btn, .iconBtn').forEach(b => b.addEventListener('mouseenter', () => Sound.play('hover')));
document.addEventListener('pointerdown', () => Sound.init(), { once: true });

/* ---------------- QA hook ---------------- */
window.__pq10 = {
  gameId: GAME_ID,
  items: B.allItems(),
  debugSkip() {
    if (Explore.active) Explore.stop(); World.pause(false);
    Sound.init(); closeModal(); $('title').classList.add('hidden'); $('hud').classList.remove('hidden'); $('hotbar').classList.remove('hidden');
    World.setLayout('play'); S.day = 4; S.mainDone = MAIN_TOTAL;
    if (!S.builtKeys.length) { S.builtKeys = ['shelter', 'campfire', 'tower', 'garden']; World.setBuilt(S.builtKeys); }
    startBoss();
  },
  state: S,
  diagnose: genericMsg
};

World.init();
document.documentElement.style.setProperty('--cardW', World.cardW + 'px');
window.addEventListener('resize', () => document.documentElement.style.setProperty('--cardW', World.cardW + 'px'));
showTitle();
})();
