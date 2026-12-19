// CAPITAL COSMOS: game flow, UI, teaching, rewards.
(function () {
  const GAME_ID = 'g09-capital-cosmos';
  const D = window.CC_DATA;
  const RULE = {}; D.RULES.forEach(r => RULE[r.id] = r);
  const CORE = D.RULES.filter(r => !r.review).map(r => r.id);
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const SFX = (n, a) => window.Sound && Sound.play(n, a);
  const hex = c => parseInt(c.slice(1), 16);

  const SHORT = {
    proper: 'Names of specific people, places, and things get capitals. In titles, small words stay lowercase.',
    days: 'Days, months, and holidays: capital. Seasons: lowercase.',
    family: 'Mom or Dad used as a name: capital. After my, your, his, our: lowercase.',
    dir: 'Pointing the way: lowercase. Naming a region (the South): capital.',
    apos: 'Owners get apostrophes; plain plurals do not. it\'s = it is, its = belongs to it.',
    comma: 'Commas: between list items, after intro words, in dates and city + state.',
    quote: 'Quote the exact words, start with a capital, punctuation goes INSIDE.',
    usage: 'The verb matches the real subject. Test a pronoun by itself.',
  };
  const MISS = {
    proper: 'Only NAMES of specific things get capitals. In titles, small words like of, the, and stay lowercase.',
    days: 'Seasons feel important, but they are not names. Only days, months, and holidays get capitals.',
    family: 'Use the swap test: if a real name fits, capitalize. If "my" or "our" comes first, lowercase.',
    dir: 'Ask: does it point the way (lowercase) or name a region, like "the South" (capital)?',
    apos: 'Ask two questions: does something belong to someone? Are letters missing? If neither, no apostrophe.',
    comma: 'Commas here do three jobs: separate list items, follow intro words, split dates and places.',
    quote: 'Quotation marks hug the exact spoken words, and the punctuation goes inside them.',
    usage: 'Find the real subject first. Cover up the extra words and test it.',
  };
  const PRAISE = {
    proper: ['You spotted the name hiding in lowercase. Sharp eyes.', 'Specific name, capital letter. Exactly right.', 'You checked the title word by word. That is how editors do it.'],
    days: ['You left the season alone and fixed the real error. That is the trap most people fall into.', 'Days and months get capitals. Locked in.', 'Holiday names are real names. You knew it.'],
    family: ['Swap test passed. Mom-as-a-name gets the capital.', 'You noticed the "my". That is the whole trick.', 'Family word used as a name. You read it perfectly.'],
    dir: ['Direction or region? You read the clue word "the".', 'Pointing the way stays lowercase. Nailed it.'],
    apos: ['You checked for an owner before adding the apostrophe. Perfect habit.', 'You did the "it is" test. Textbook.', 'Plural owner, apostrophe after the s. That one stumps grown-ups.'],
    comma: ['That comma has a job now, and you gave it one.', 'Intro word, comma, go. Clean.', 'Date and year split right. Pro move.'],
    quote: ['Punctuation inside the quotes. Editors would hire you.', 'You found exactly where the spoken words start.'],
    usage: ['You found the real subject. Shield cracked!', 'Pronoun test passed. Generator down!'],
  };
  const TAUNTS_AHEAD = ['Mr. Mudabbir: I bet you capitalize "summer".', 'Mr. Mudabbir: My apostrophes are flawless. Mostly.', 'Mr. Mudabbir: Pulling ahead, Captain!', 'Mr. Mudabbir: Commas are my thing. Catch me if you can.', 'Mr. Mudabbir: My mustache is aerodynamic. Fact.', 'Mr. Mudabbir: Ha! I once spelled "Wednesday" right on the first try.'];
  const ROLF_YAY = ['Mrrp! Purr-fect zap!', 'That is my Captain!', 'Rolf approves. *slow blink*', 'Meow-velous!', 'Clean fix. Treats for everyone!'];
  const ROLF_OOPS = ['Mrrp. Read the rule card, Captain.', 'Shake it off. A similar one is coming!', 'Even cats miss mice sometimes.'];
  const TAUNTS_BEHIND = ['Mr. Mudabbir: Hmm. You are faster than I expected.', 'Mr. Mudabbir: Wait, how are you this good at quotes?', 'Mr. Mudabbir: Okay, okay. Slow down a little!', 'Mr. Mudabbir: My rocket needs a tune-up...'];

  const UPGRADES = [
    { id: 'aura', name: 'Dark Energy Aura', icon: '🌌', desc: 'Your ship glows with dark energy. +5 bonus gems on every correct zap.' },
    { id: 'radar', name: 'Rule Radar', icon: '📡', desc: '3 radar pings. Each one circles 3 rocks, and one of them is the error.' },
    { id: 'battery', name: 'Shield Battery', icon: '🔋', desc: '+2 max shield, and your shield is fully recharged.' },
    { id: 'core', name: 'Combo Core', icon: '🔥', desc: 'Your combo multiplier climbs faster and can reach x5.' },
    { id: 'rolf', name: 'Rolf Copilot', icon: '🐱', desc: 'Once per sector, Rolf catches your first miss: no shield or combo lost.' },
    { id: 'lucky', name: 'Lucky Loot', icon: '🍀', desc: 'Loot crates drop more often and roll higher rarities.' },
    { id: 'magnet', name: 'Gem Magnet', icon: '🧲', desc: 'Every correct answer pulls in 50% more gems.' },
  ];
  const LOOT = {
    common: { color: '#9fb4ff', gems: [10, 20], items: ['Space Pebble', 'Star Sticker', 'Moon Dust', 'Comet Crumb', 'Rocket Bolt'] },
    rare: { color: '#38f2ff', gems: [35, 50], items: ['Neon Trail', 'Ion Antenna', 'Nebula Paint', 'Orbit Badge'] },
    epic: { color: '#c77dff', gems: [80, 110], items: ['Plasma Wings', 'Rolf Space Helmet', 'Galaxy Decal', 'Pulsar Engine'] },
    legendary: { color: '#ffd23f', gems: [200, 260], items: ['Supernova Core', 'Golden Comma of Truth', 'Black Hole Cape'] },
  };

  // ---------------- state ----------------
  const G = {
    score: 0, rival: 0, rivalCombo: 0, gems: 40, combo: 0, best: 0, shield: 3, maxShield: 3,
    up: new Set(), radar: 0, loot: [], m: {}, unlocked: new Set(), secret: false, secretTried: false,
    stage: -1, flights: 0, inBoss: false, answered: 0, firstTry: 0, bet: 0, rolfUsed: false, used: new Set(), lastTaunt: 0, betsWon: 0,
  };
  CORE.concat(['usage']).forEach(s => G.m[s] = { att: 0, first: 0 });

  // ---------------- skip plumbing ----------------
  const SKIP = { skip: true };
  let pending = null, skipReq = false, solveBoss = null;
  const pendAll = new Set();
  function waitUser(setup) {
    return new Promise((res, rej) => {
      let fin = false;
      const p = { rej: e => { if (fin) return; fin = true; pendAll.delete(p); if (pending === p) pending = null; rej(e); },
        res: v => { if (fin) return; fin = true; pendAll.delete(p); if (pending === p) pending = null; res(v); } };
      pending = p; pendAll.add(p); setup(p.res);
    });
  }
  function guard() { if (skipReq && !G.inBoss) throw SKIP; }

  // ---------------- HUD ----------------
  function mult() {
    const t = G.up.has('core') ? [2, 4, 6, 9] : [3, 6, 10, 99];
    let m = 1; t.forEach(x => { if (G.combo >= x) m++; });
    return Math.min(m, G.up.has('core') ? 5 : 4);
  }
  function hud() {
    $('#gemVal').textContent = G.gems;
    $('#scoreVal').textContent = G.score;
    $('#rivalVal').textContent = G.rival;
    const max = Math.max(G.score, G.rival, 1500);
    $('#youBar').style.width = (100 * G.score / max) + '%';
    $('#mrBar').style.width = (100 * G.rival / max) + '%';
    const c = $('#comboVal'); c.textContent = 'x' + mult(); c.parentElement.classList.toggle('hot', mult() >= 3);
    $('#comboN').textContent = G.combo + ' streak';
    const sh = $('#shield'); sh.innerHTML = '';
    for (let i = 0; i < G.maxShield; i++) sh.appendChild(el('i', i < G.shield ? 'on' : ''));
    // mastery rail
    const rail = $('#mastery'); rail.innerHTML = '';
    CORE.forEach(id => {
      const r = RULE[id], st = stars(id), open = G.unlocked.has(id);
      const b = el('button', 'mrule' + (open ? '' : ' locked'), `<span class="mi">${open ? r.icon : '?'}</span><span class="ms">${'★'.repeat(st)}<em>${'★'.repeat(3 - st)}</em></span>`);
      b.title = open ? r.name : 'Locked rule';
      b.onclick = () => openBook(id);
      rail.appendChild(b);
    });
  }
  function stars(id) { const m = G.m[id]; if (!m) return 0; return Math.min(3, m.first >= 5 ? 3 : m.first >= 3 ? 2 : m.first >= 1 ? 1 : 0); }
  function mastered(id) { const m = G.m[id]; return m.first >= 3 && m.first / Math.max(1, m.att) >= 0.6; }

  function toast(html, cls, ms) {
    const t = el('div', 'toast ' + (cls || ''), /^\s*<div/.test(html) ? html : `<div class="tc">${html}</div>`); $('#toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), ms || 2200); setTimeout(() => t.remove(), (ms || 2200) + 500);
  }
  function floatText(x, y, text, color) {
    const f = el('div', 'floater', text); f.style.left = x + 'px'; f.style.top = y + 'px'; if (color) f.style.color = color;
    document.body.appendChild(f); setTimeout(() => f.remove(), 1300);
  }
  function center(e) { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function taunt(force) {
    const now = Date.now(); if (!force && now - G.lastTaunt < 25000) return; G.lastTaunt = now;
    const ahead = G.rival > G.score;
    Space.say('rival', (ahead ? rnd(TAUNTS_AHEAD) : rnd(TAUNTS_BEHIND)).replace('Mr. Mudabbir: ', ''), 3800);
    Space.rivalFace(ahead ? 'smug' : 'shock', 3800);
  }

  // ---------------- modal layer ----------------
  function modal(html, cls) {
    const o = $('#overlay'); o.className = 'show ' + (cls || ''); o.innerHTML = `<div class="card">${html}</div>`;
    return o.querySelector('.card');
  }
  function closeModal() { const o = $('#overlay'); o.className = ''; o.innerHTML = ''; }

  // animated worked example: tokens with .fix (error) and .decoy
  function exampleAnim(host, tokens, caps) {
    host.innerHTML = '<div class="exrow"></div><ol class="excap"></ol><button class="btn ghost small replay">↻ Replay</button>';
    const row = host.querySelector('.exrow'), cap = host.querySelector('.excap');
    caps.forEach(c => cap.appendChild(el('li', '', c)));
    let timers = [];
    const T = (ms, f) => timers.push(setTimeout(f, ms));
    function run() {
      timers.forEach(clearTimeout); timers = []; row.innerHTML = '';
      [...cap.children].forEach(li => li.className = '');
      const els = tokens.map(k => { const s = el('span', 'exw', esc(k.text)); row.appendChild(s); return s; });
      T(150, () => cap.children[0].className = 'on');
      els.forEach((e, i) => T(300 + i * 90, () => { e.classList.add('scan'); setTimeout(() => e.classList.remove('scan'), 260); }));
      const t1 = 500 + els.length * 90;
      T(t1, () => { if (cap.children[1]) cap.children[1].className = 'on'; tokens.forEach((k, i) => { if (k.fix) els[i].classList.add('target'); if (k.decoy) els[i].classList.add('okw'); }); SFX('lock'); });
      T(t1 + 1900, () => {
        if (cap.children[2]) cap.children[2].className = 'on';
        tokens.forEach((k, i) => { if (k.fix) { els[i].classList.add('flip'); setTimeout(() => { els[i].textContent = k.fix; els[i].classList.remove('target'); els[i].classList.add('fixed'); }, 260); } });
        SFX('correct', 2);
      });
    }
    host.querySelector('.replay').onclick = () => { SFX('click'); run(); };
    run();
  }
  function ruleBox(id) { const r = RULE[id]; return `<div class="rulebox" style="--rc:${r.color}"><div class="rbh">${r.icon} RULE: ${esc(r.name)}</div><div class="rbt">${r.rule}</div></div>`; }

  // ---------------- title + story ----------------
  async function title() {
    const c = modal(`
      <div class="title">
        <div class="kicker">PARKER'S QUEST · WORLD 9</div>
        <h1 class="logo"><span>CAPITAL</span><span>COSMOS</span></h1>
        <p class="tag">Zap the glitches. Save the sentences. Beat Mr. Mudabbir.</p>
        <div class="row center"><button class="btn big" data-k="Enter" id="launch">🚀 LAUNCH</button><button class="btn ghost" id="skipIntro">Skip intro ⏭</button></div>
        <p class="hint"><b>Fly:</b> WASD or arrows · <b>Space</b> zap · <b>Shift</b> barrel roll<br><b>Fix sentences:</b> click the broken word (or ← → and Space), 1-2-3 to pick · B Rule Book · M sound</p>
      </div>`, 'titleCard');
    const v = await waitUser(done => { c.querySelector('#launch').onclick = () => done('go'); c.querySelector('#skipIntro').onclick = () => done('skip'); });
    Sound.init(); Sound.music('cruise'); SFX('warp'); Space.warp(true); setTimeout(() => Space.warp(false), 1500);
    if (v === 'go') {
      const c2 = modal(`<div class="story">
        <div class="storyLine">📡 <b>INCOMING ALERT</b>, Captain Parker.</div>
        <div class="storyLine">The <b class="mag">Glitch Fleet</b> scrambled every sentence in the galaxy: missing capitals, lost apostrophes, runaway commas.</div>
        <div class="storyLine">Fly through the asteroid fields with <b>WASD</b> or the <b>arrows</b>. Each <b class="cy">Glitch Beacon</b> releases broken sentences: zap the ONE broken word, then fix it.</div>
        <div class="storyLine">Your copilot <b class="gold">Rolf</b> 🐱 rides along in his bubble pod. He has opinions.</div>
        <div class="storyLine">Your rival <b class="gold">Mr. Mudabbir</b> is flying the same route and thinks he can out-zap you. 😏</div>
        <button class="btn big" data-k="Enter" id="go">Let's fly ▶</button></div>`, 'storyCard');
      [...c2.querySelectorAll('.storyLine')].forEach((l, i) => { l.style.animationDelay = (i * 0.9) + 's'; });
      await waitUser(done => c2.querySelector('#go').onclick = done);
    }
    closeModal();
    $('#hud').classList.remove('hidden'); $('#mastery').classList.remove('hidden');
    Space.showRival(true); hud();
  }

  // ---------------- rule intro ----------------
  async function ruleIntro(id) {
    const r = RULE[id];
    const c = modal(`<div class="newrule">NEW RULE CARD</div>${ruleBox(id)}<div class="exlabel">Watch it work:</div><div class="ex"></div>
      <div class="row center"><button class="btn big" data-k="Enter" id="ok">Got it, add to my Rule Book 📘</button></div>`, 'ruleCard');
    exampleAnim(c.querySelector('.ex'), D.parse(r.ex), r.steps);
    SFX('loot', 'rare');
    await waitUser(done => c.querySelector('#ok').onclick = done);
    G.unlocked.add(id);
    // fly card to the book
    const card = c; card.classList.add('flyaway'); await sleep(450);
    closeModal(); const b = $('#ruleBtn'); b.classList.add('pulse'); setTimeout(() => b.classList.remove('pulse'), 900);
    hud(); guard();
  }

  // ---------------- item selection ----------------
  const POOL = { zap: D.zap, pick: D.pick };
  function takeItem(skill, kind, lv) {
    let pool = (kind === 'pick' ? D.pick.concat(D.usage) : D.zap).filter(i => i.skill === skill);
    let fresh = pool.filter(i => !G.used.has(i.id));
    if (!fresh.length) fresh = pool; // spaced reuse if a rule runs dry
    if (!fresh.length) return null;
    fresh.sort((a, b) => Math.abs(a.lv - lv) - Math.abs(b.lv - lv) || Math.random() - 0.5);
    const best = fresh.filter(i => Math.abs(i.lv - lv) === Math.abs(fresh[0].lv - lv));
    const it = rnd(best); G.used.add(it.id); return it;
  }

  // ---------------- sentence train ----------------
  function clearTrain() { $('#train').innerHTML = ''; $('#dock').innerHTML = ''; $('#prompt').innerHTML = ''; }
  function renderTrain(tokens, opts) {
    const tr = $('#train'); tr.innerHTML = ''; tr.className = opts && opts.paragraph ? 'para' : '';
    const wrap = el('div', 'rocks');
    const chips = tokens.map((k, i) => {
      const b = el('button', 'rock', esc(k.text));
      b.style.setProperty('--d', (i * 0.045) + 's');
      b.style.setProperty('--r', ((i * 37) % 7 - 3) + 'deg');
      b.dataset.i = i;
      b.onmouseenter = () => SFX('hover');
      wrap.appendChild(b); return b;
    });
    tr.appendChild(wrap);
    SFX('whoosh'); Space.warp(2.5); setTimeout(() => Space.warp(false), 700);
    requestAnimationFrame(() => aimShip(center(wrap).y));
    return chips;
  }

  function aimShip(y) {
    const rail = $('#mastery'); const top = rail.classList.contains('hidden') ? window.innerHeight : rail.getBoundingClientRect().top;
    Space.shipTo(Math.max(150, Math.min(y, top - 55)));
  }
  // keyboard aim over chips
  let aim = -1;
  function setAim(i) {
    const chips = [...document.querySelectorAll('#train .rock:not(.done)')]; if (!chips.length) return;
    aim = (i + chips.length) % chips.length;
    document.querySelectorAll('#train .rock.kbd').forEach(c => c.classList.remove('kbd'));
    chips[aim].classList.add('kbd'); chips[aim].focus({ preventScroll: true });
  }

  // ---------------- answering ----------------
  function diagnose(ch, fix, rule) {
    if (ch == null) return null;
    const L = s => s.replace(/[^A-Za-z]/g, '');
    if (L(ch).length > 1 && L(ch) === L(ch).toUpperCase() && L(fix) !== L(ch)) return 'ALL CAPS is not the fix. A capital goes on the FIRST letter of a name only.';
    if (ch.includes('\'') && !fix.includes('\'')) return 'You added an apostrophe, but nothing belongs to anyone here and no letters are missing.';
    if (!ch.includes('\'') && fix.includes('\'')) return 'This one needs an apostrophe: something belongs to someone, or letters are squeezed out (it is → it\'s).';
    if (L(ch).toLowerCase() === L(fix).toLowerCase()) {
      if (ch.replace(/[A-Za-z]/g, '') !== fix.replace(/[A-Za-z]/g, '')) {
        if (rule === 'quote') return 'Check where the marks sit: the quote opens right where the spoken words start, and commas and end marks go INSIDE the closing quotation mark.';
        if (/[;.]/.test(ch) && fix.includes(',')) return 'A period ends a whole sentence, and a semicolon joins two whole sentences. This spot only needs a comma.';
        if (ch.endsWith('\'') !== fix.endsWith('\'')) return 'Watch where the apostrophe goes: one owner gets \'s, a plural owner ending in s gets just \'.';
        return 'Close! The letters are right, but the punctuation is not.';
      }
      if (L(ch) !== L(fix)) return 'Close! Check which letters need capitals: only the first letter of a name or an important title word.';
    }
    return null;
  }
  const norm = s => s.replace(/[‘’]/g, '\'').replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

  function sentenceOf(tokens, idx) {
    let s = idx, e = idx;
    const end = t => /[.!?]["']?$/.test(t.text);
    while (s > 0 && !end(tokens[s - 1])) s--;
    while (e < tokens.length - 1 && !end(tokens[e])) e++;
    return tokens.slice(s, e + 1);
  }

  // Teach panel: rule + worked fix for THIS item + named mistake
  async function teach(o) {
    const r = RULE[o.skill];
    let ex = '';
    if (o.tokens) ex = `<div class="exlabel">Worked fix for this exact sentence:</div><div class="ex"></div>`;
    else ex = `<div class="picks">${o.choices.map(c => `<div class="pk ${c === o.answer ? 'good' : c === o.chosen ? 'bad' : ''}">${c === o.answer ? '✅' : c === o.chosen ? '❌' : '·'} ${esc(c)}</div>`).join('')}</div>`;
    const c = modal(`<div class="teachHead">🛰️ Glitch analysis</div>
      ${o.mistake ? `<div class="mistake"><b>What happened:</b> ${esc(o.mistake)}</div>` : ''}
      ${ruleBox(o.skill)}${ex}
      ${o.tokens ? '' : `<div class="why">💡 ${esc(o.why || '')}</div>`}
      <div class="row center"><button class="btn big" data-k="Enter" id="ok">Got it ▶ ${o.retry ? '<small>(a similar one is coming)</small>' : ''}</button></div>`, 'teachCard');
    if (o.tokens) {
      const ei = o.tokens.findIndex(k => k.fix);
      exampleAnim(c.querySelector('.ex'), o.tokens, [
        'Scan every word for one that breaks a rule.',
        `Found it: "${esc(o.tokens[ei].text)}" breaks the rule above.`,
        `Fixed: "${esc(o.tokens[ei].fix)}". ${esc(o.why || '')}`]);
    }
    if (!G.unlocked.has(o.skill)) G.unlocked.add(o.skill);
    await waitUser(done => c.querySelector('#ok').onclick = done);
    closeModal(); hud();
  }

  function rivalStep() {
    if (window.PQ && PQ.decoyActive()) { G.rivalCombo = 0; return; } // decoy: Mr. M is distracted
    const ok = Math.random() < 0.8;
    if (ok) { G.rivalCombo++; const t = [3, 6, 10]; let m = 1; t.forEach(x => { if (G.rivalCombo >= x) m++; }); G.rival += 100 * m; }
    else G.rivalCombo = 0;
    if (Math.random() < 0.18) taunt();
  }

  function rollLoot() {
    const lucky = G.up.has('lucky');
    if (Math.random() > (lucky ? 0.36 : 0.22)) return null;
    const x = Math.random() * 100;
    const tier = x < (lucky ? 4 : 2.5) ? 'legendary' : x < (lucky ? 18 : 11) ? 'epic' : x < (lucky ? 50 : 38) ? 'rare' : 'common';
    return tier;
  }
  function giveLoot(tier, forced) {
    const L = LOOT[tier]; const name = forced || rnd(L.items); const gems = L.gems[0] + Math.floor(Math.random() * (L.gems[1] - L.gems[0]));
    G.loot.push({ tier, name }); G.gems += gems;
    toast(`<div class="crate" style="--lc:${L.color}">📦</div><div><div class="lt" style="color:${L.color}">${tier.toUpperCase()} DROP!</div><div class="ln">${esc(name)} <b>+${gems} 💎</b></div></div>`, 'loot ' + tier, tier === 'legendary' ? 3600 : 2600);
    SFX('loot', tier);
    if (tier === 'legendary' || tier === 'epic') { Space.flash(255, 210, 63); Space.burst(window.innerWidth / 2, window.innerHeight / 2, tier === 'epic' ? 0xc77dff : 0xffd23f, 90); }
    hud();
  }

  function onCorrect(item, x, y, first) {
    G.answered++;
    const m = G.m[item.skill]; m.att++;
    if (first) { m.first++; G.firstTry++; G.combo++; G.best = Math.max(G.best, G.combo); }
    const pts = first ? 100 * mult() : 40;
    let gems = first ? 10 : 4; if (G.up.has('magnet')) gems = Math.round(gems * 1.5); if (G.up.has('aura') && first) gems += 5;
    G.score += pts; G.gems += gems;
    window.PQ && window.PQ.correct();
    if (G.bet) { if (first) { G.gems += G.bet * 2; G.betsWon++; toast(`🎲 Bet won! <b>+${G.bet * 2} 💎</b>`, 'good'); } else toast(`🎲 Bet lost: −${G.bet} 💎`, 'bad'); G.bet = 0; }
    floatText(x, y - 30, '+' + pts, '#ffd23f');
    SFX('correct', G.combo); Space.burst(x, y, hex(RULE[item.skill].color), 60);
    if (first && [3, 6, 10, 15, 20].includes(G.combo)) { SFX('combo', G.combo); toast(`🔥 ${G.combo} STREAK! Multiplier x${mult()}`, 'combo'); Space.flash(255, 62, 165); }
    else if (first && Math.random() < 0.42) toast('✨ ' + rnd(PRAISE[item.skill]), 'praise', 2600);
    if (first) { const t = rollLoot(); if (t) setTimeout(() => giveLoot(t), 500); }
    Space.heroFace('happy', 1400); Space.heroJump();
    if (first && Math.random() < 0.3) Space.say('rolf', rnd(ROLF_YAY), 2000);
    rivalStep(); hud();
  }
  function onWrong(item) {
    G.answered++; G.m[item.skill].att++;
    if (G.bet) { toast(`🎲 Bet lost: −${G.bet} 💎`, 'bad'); G.bet = 0; }
    SFX('wrong'); Space.shake(260, 0.012); Space.heroFace('ouch', 1500);
    if (Math.random() < 0.5) Space.say('rolf', rnd(ROLF_OOPS), 2400); document.body.classList.add('hitflash'); setTimeout(() => document.body.classList.remove('hitflash'), 300);
    if (G.up.has('rolf') && !G.rolfUsed) { G.rolfUsed = true; toast('🐱 Rolf caught that one! No shield lost, streak saved.', 'good', 3000); }
    else {
      G.combo = 0; G.shield--;
      if (G.shield <= 0) { G.shield = G.maxShield; setTimeout(() => toast('🔋 Shield down! Rolf rebooted it. You are fine, keep flying.', 'info', 3000), 400); SFX('shield'); }
    }
    rivalStep(); hud();
  }

  async function playItem(item) {
    guard(); if (window.__pq10) window.__pq10.current = item;
    if (item.kind === 'pick') return playPick(item);
    const chips = renderTrain(item.tokens);
    const ei = item.tokens.findIndex(k => k.fix);
    $('#prompt').innerHTML = `<span class="pIco">🎯</span> Zap the ONE word with an error${item.kind === 'type' ? ', then <b>TYPE</b> the fix' : ''}. <span class="lv">${'◆'.repeat(item.lv)}${'◇'.repeat(5 - item.lv)}</span>`;
    const dock = $('#dock'); dock.innerHTML = '';
    if (G.radar > 0) {
      const rb = el('button', 'btn ghost radar', `📡 Radar ping (${G.radar})`);
      rb.onclick = () => {
        if (G.radar <= 0) return; G.radar--; rb.remove(); SFX('lock');
        const others = shuffle(chips.map((c, i) => i).filter(i => i !== ei)).slice(0, 2);
        [ei, ...others].forEach(i => chips[i].classList.add('radar'));
      };
      dock.appendChild(rb);
    }
    dock.appendChild(el('div', 'dockHint', 'Click the broken rock (or use ← → and Space).'));
    aim = -1;
    const idx = await waitUser(done => chips.forEach((c, i) => c.onclick = () => { if (!c.classList.contains('done')) done(i); }));
    guard();
    const target = chips[idx], p = center(target);
    Space.laser(p.x, p.y, idx === ei ? 0x38f2ff : 0xff5d73); SFX('laser');
    chips.forEach(c => c.onclick = null);
    if (idx !== ei) {
      target.classList.add('hit');
      const k = item.tokens[idx];
      const msg = k.decoy ? `"${k.text}": ${D.DECOY_MSG[k.decoy]}` : `"${k.text}" was already correct.`;
      onWrong(item);
      await sleep(500);
      chips[ei].classList.add('reveal');
      await teach({ skill: item.skill, tokens: item.tokens, why: item.why, mistake: msg + ` The real error was "${item.wrong}".`, retry: true });
      return finishTrain(chips, ei, item, false);
    }
    target.classList.add('locked'); SFX('lock');
    let ans;
    if (item.kind === 'zap') {
      dock.innerHTML = `<div class="dockLabel">Fix <b>${esc(item.wrong)}</b> to:</div>`;
      const row = el('div', 'choices');
      shuffle(item.choices).forEach((ch, i) => {
        const b = el('button', 'choice', `<kbd>${i + 1}</kbd><span>${esc(ch)}</span>`); b.dataset.k = String(i + 1); b.dataset.v = ch;
        b.onmouseenter = () => SFX('hover'); row.appendChild(b);
      });
      dock.appendChild(row);
      ans = await waitUser(done => row.querySelectorAll('.choice').forEach(b => b.onclick = () => done(b.dataset.v)));
    } else {
      dock.innerHTML = `<div class="dockLabel">Type the fixed version of <b>${esc(item.wrong)}</b> exactly (capitals and marks count):</div>
        <form class="typeRow" autocomplete="off"><input id="typeIn" spellcheck="false" autocomplete="off" placeholder="type the fix here"><button class="btn" type="submit">⚡ Fire</button></form>`;
      const f = dock.querySelector('form'), inp = dock.querySelector('#typeIn');
      setTimeout(() => inp.focus(), 50);
      inp.oninput = () => SFX('type');
      ans = await waitUser(done => f.onsubmit = e => { e.preventDefault(); const v = norm(inp.value); if (!v) { inp.classList.add('shakeIt'); setTimeout(() => inp.classList.remove('shakeIt'), 400); return; } done(v); });
    }
    guard();
    const ok = norm(ans) === norm(item.answer);
    if (ok) {
      target.classList.add('flip'); setTimeout(() => { target.textContent = item.answer; target.classList.remove('locked'); target.classList.add('fixed'); }, 200);
      await sleep(80); // hit-stop
      onCorrect(item, p.x, p.y, true);
      return finishTrain(chips, ei, item, true);
    }
    onWrong(item);
    let mistake = diagnose(ans, item.answer, item.skill);
    if (item.kind === 'type') {
      if (ans === norm(item.wrong)) mistake = 'You typed it the same way. Something has to change: look at capitals and marks.';
      else if (ans.toLowerCase() === item.answer.toLowerCase()) mistake = 'Right letters, wrong capitals. Check which words are names or important title words.';
      else mistake = mistake || `You typed "${ans}".`;
    }
    await teach({ skill: item.skill, tokens: item.tokens, why: item.why, mistake: mistake || MISS[item.skill], retry: true });
    return finishTrain(chips, ei, item, false);
  }
  async function finishTrain(chips, ei, item, ok) {
    const t = chips[ei]; t.textContent = item.answer; t.classList.add('fixed');
    $('#dock').innerHTML = '';
    await sleep(ok ? 550 : 200);
    chips.forEach((c, i) => setTimeout(() => { c.classList.add('boom'); if (i % 3 === 0) { const p = center(c); Space.burst(p.x, p.y, 0xb18cff, 12); } }, i * 35));
    if (ok) SFX('boom');
    await sleep(500 + chips.length * 35);
    clearTrain(); guard();
    return ok;
  }

  async function playPick(item, opts) {
    if (window.__pq10) window.__pq10.current = item;
    const tr = $('#train'); tr.innerHTML = ''; tr.className = 'picks';
    $('#prompt').innerHTML = `<span class="pIco">📡</span> ${esc(opts && opts.title || 'Three transmissions incoming. Only ONE is 100% correct. Zap it!')} <span class="lv">${'◆'.repeat(item.lv)}${'◇'.repeat(5 - item.lv)}</span>`;
    const list = el('div', 'txList');
    const ch = shuffle(item.choices);
    ch.forEach((c, i) => { const b = el('button', 'tx', `<kbd>${i + 1}</kbd><span>${esc(c)}</span>`); b.dataset.k = String(i + 1); b.dataset.v = c; b.style.setProperty('--d', (i * 0.12) + 's'); b.onmouseenter = () => SFX('hover'); list.appendChild(b); });
    tr.appendChild(list); SFX('whoosh');
    requestAnimationFrame(() => aimShip(center(list).y));
    $('#dock').innerHTML = '<div class="dockHint">Read all three carefully, then click the perfect one (or press 1, 2, 3).</div>';
    const v = await waitUser(done => list.querySelectorAll('.tx').forEach(b => b.onclick = () => done(b.dataset.v)));
    guard();
    if (v === 'SOLVE') { clearTrain(); return true; }
    const btn = [...list.children].find(b => b.dataset.v === v), p = center(btn);
    const ok = v === item.answer;
    Space.laser(p.x, p.y, ok ? 0x38f2ff : 0xff5d73);
    SFX('laser');
    if (ok) { btn.classList.add('good'); onCorrect(item, p.x, p.y, true); await sleep(900); }
    else {
      btn.classList.add('bad'); onWrong(item); await sleep(500);
      await teach({ skill: item.skill, choices: item.choices, answer: item.answer, chosen: v, why: item.why, mistake: MISS[item.skill], retry: !(opts && opts.noRetry) });
    }
    clearTrain(); guard();
    return ok;
  }

  // ---------------- between-item choices ----------------
  async function betPrompt() {
    const opts = [0, 25, 50, 100];
    const c = modal(`<div class="betHead">🎲 HIGH-STAKES ROCK</div>
      <p class="big">Mr. Mudabbir bets you <b>can't</b> nail the next one on the first try.<br>Bet gems? Win = <b>double back</b>.</p>
      <div class="row center bets">${opts.map((o, i) => `<button class="btn ${o ? '' : 'ghost'}" data-k="${i + 1}" data-v="${o}" ${o > G.gems ? 'disabled' : ''}><kbd>${i + 1}</kbd> ${o ? 'Bet ' + o + ' 💎' : 'No bet'}</button>`).join('')}</div>
      <p class="sub">You have ${G.gems} 💎</p>`, 'betCard');
    const v = await waitUser(done => c.querySelectorAll('button[data-v]').forEach(b => b.onclick = () => { if (!b.disabled) done(+b.dataset.v); }));
    closeModal();
    if (v) { G.gems -= v; G.bet = v; SFX('lock'); toast(`🎲 ${v} 💎 on the line!`, 'info'); hud(); }
    guard();
  }
  async function upgradePick() {
    const left = UPGRADES.filter(u => !G.up.has(u.id) || u.id === 'radar');
    const three = shuffle(left).slice(0, 3);
    const c = modal(`<div class="upHead">⚙️ UPGRADE BAY</div><p class="big">Sector cleared! <b>You</b> pick one upgrade for your ship:</p>
      <div class="ups">${three.map((u, i) => `<button class="up" data-k="${i + 1}" data-v="${u.id}"><kbd>${i + 1}</kbd><div class="ui">${u.icon}</div><div class="un">${u.name}</div><div class="ud">${u.desc}</div></button>`).join('')}</div>`, 'upCard');
    const v = await waitUser(done => c.querySelectorAll('.up').forEach(b => { b.onmouseenter = () => SFX('hover'); b.onclick = () => done(b.dataset.v); }));
    install(v); closeModal(); guard();
    const rest = three.filter(u => u.id !== v), PRICE = 150;
    if (G.gems >= PRICE && rest.length) {
      const c2 = modal(`<div class="upHead">💎 GEM SHOP</div><p class="big">You have <b>${G.gems} 💎</b>. Buy a second upgrade for <b>${PRICE} 💎</b>?</p>
        <div class="ups">${rest.map((u, i) => `<button class="up" data-k="${i + 1}" data-v="${u.id}"><kbd>${i + 1}</kbd><div class="ui">${u.icon}</div><div class="un">${u.name}</div><div class="ud">${u.desc}</div></button>`).join('')}</div>
        <div class="row center"><button class="btn ghost" data-k="Enter" data-v="">Save my gems</button></div>`, 'upCard');
      const v2 = await waitUser(done => c2.querySelectorAll('[data-v]').forEach(b => { b.onmouseenter = () => SFX('hover'); b.onclick = () => done(b.dataset.v); }));
      closeModal();
      if (v2) { G.gems -= PRICE; install(v2); }
      guard();
    }
  }
  function install(v) {
    G.up.add(v); SFX('loot', 'epic');
    if (v === 'radar') G.radar += 3;
    if (v === 'battery') { G.maxShield += 2; G.shield = G.maxShield; }
    if (v === 'aura') Space.setAura(0x8a2be2);
    const u = UPGRADES.find(x => x.id === v);
    toast(`${u.icon} <b>${u.name}</b> installed!`, 'good');
    hud(); renderUpgrades();
  }
  function renderUpgrades() {
    $('#ups').innerHTML = [...G.up].map(id => { const u = UPGRADES.find(x => x.id === id); return `<span title="${u.name}: ${u.desc}">${u.icon}</span>`; }).join('');
  }

  // ---------------- stages ----------------
  // HARDEST FIRST: the run opens with difficulty 4-5 stretch items and gets lighter toward the end (boss stays hard).
  const STAGES = [
    { name: 'SECTOR 1 · NAME NEBULA', intro: ['proper', 'days'], gates: 1,
      plan: [['proper', 5], ['days', 4], ['proper', 4], ['days', 4], ['pick:proper', 4], ['proper', 4], ['days', 4], ['proper', 4], ['days', 4], ['proper', 4], ['days', 4], ['pick:days', 3], ['proper', 4]] },
    { name: 'SECTOR 2 · FAMILY RINGS', intro: ['family', 'dir'], gates: 1,
      plan: [['family', 5], ['dir', 5], ['family', 4], ['dir', 4], ['pick:family', 4], ['family', 4], ['dir', 4], ['pick:dir', 4], ['family', 4], ['dir', 4], ['proper', 4], ['family', 3], ['dir', 3]] },
    { name: 'SECTOR 3 · APOSTROPHE & USAGE BELT', intro: ['apos', 'usage'], gates: 2,
      plan: [['apos', 5], ['usage', 5], ['apos', 5], ['usage', 5], ['pick:apos', 5], ['apos', 4], ['usage', 4], ['pick:usage', 4], ['apos', 4], ['usage', 4], ['apos', 3], ['usage', 3], ['apos', 3], ['usage', 3]] },
    { name: 'SECTOR 4 · COMMA COMETS', intro: ['comma', 'quote'], gates: 2,
      plan: [['quote', 5], ['comma', 5], ['quote', 4], ['comma', 4], ['pick:quote', 4], ['quote', 4], ['comma', 4], ['pick:comma', 4], ['quote', 3], ['comma', 3], ['quote', 3], ['comma', 3], ['comma', 2], ['comma', 2]] },
  ];
  const FAST = /[?&]fast/.test(location.search); // QA: short flight segments
  async function banner(text, sub) {
    const b = el('div', 'banner', `<div class="bt">${text}</div>${sub ? `<div class="bs">${sub}</div>` : ''}`);
    document.body.appendChild(b); Space.warp(true); SFX('warp');
    await sleep(2200); Space.warp(false); b.remove();
  }

  // ---------------- flight segments (real-time movement between encounters) ----------------
  function takeLight() {
    const pool = D.light.filter(l => G.unlocked.has(l.skill) && !G.used.has(l.id));
    if (!pool.length) return null;
    const st = STAGES[G.stage], cur = st ? pool.filter(l => st.intro.includes(l.skill)) : [];
    const it = rnd(cur.length && Math.random() < 0.65 ? cur : pool); G.used.add(it.id); return it;
  }
  async function gateAnswer(g, choice) {
    const it = g.item, ok = choice === it.answer, p = Space.shipPos();
    if (window.__pq10) window.__pq10.current = it;
    if (ok) { onCorrect(it, p.x + 60, p.y, true); return true; }
    onWrong(it);
    await teach({ skill: it.skill, choices: [it.full, it.fullWrong], answer: it.full, chosen: it.fullWrong, why: it.why, mistake: `You flew through "${choice}". The right word was "${it.answer}".` });
    return false;
  }
  const FLY_PROMPT = '<span class="pIco">🛸</span> Fly to the <b class="mag">Glitch Beacon</b>! Dodge rocks, grab 💎.';
  async function fly(opts) {
    clearTrain(); G.flights++;
    const gates = [];
    for (let i = 0; i < (opts.gates || 0); i++) { const it = takeLight(); if (it) gates.push({ item: it, a: it.answer, b: it.wrong }); }
    $('#prompt').innerHTML = opts.boss ? '<span class="pIco">⚠️</span> <b class="mag">BARRAGE!</b> Dodge Glitchmaw\'s fire until its shield opens!' : FLY_PROMPT;
    if (opts.wormhole && Math.random() < 0.5) setTimeout(() => Space.flying() && Space.say('rolf', 'Mrrp... my whiskers feel something swirly, way down deep.', 3200), 6000);
    try {
      await waitUser(done => Space.flight({ dur: FAST ? 5 : opts.dur, tutorial: opts.tutorial, boss: opts.boss, wormhole: opts.wormhole, gates,
        onDone: done, onGate: gateAnswer,
        onGateShow: g => { $('#prompt').innerHTML = `<span class="pIco">🚪</span> Fly through the right word: <span class="gq">${esc(g.item.prompt)}</span>`; },
        onGateHide: () => { $('#prompt').innerHTML = FLY_PROMPT; },
        onWormhole: enterWormhole,
        onHit: () => { if (G.gems > 0) { G.gems = Math.max(0, G.gems - 2); hud(); } },
        onPickup: t => { if (t === 'gem') G.gems += 5; else if (t === 'cell') G.shield = Math.min(G.maxShield, G.shield + 1); else if (t === 'zap') G.score += 50; else if (t === 'rock') G.score += 10; hud(); } }));
    } finally { Space.endFlight(); $('#prompt').innerHTML = ''; }
    guard(); await sleep(350);
  }

  async function runStage(si) {
    const st = STAGES[si]; G.stage = si; G.rolfUsed = false;
    $('#stageName').innerHTML = st.name.replace(/(.*) · (.*)/, '<small>$1</small>$2');
    clearTrain();
    await banner(st.name, si === 0 ? 'The hardest glitches come first. Rules incoming!' : 'New rules ahead'); guard();
    for (const id of st.intro) await ruleIntro(id);
    const plan = st.plan.slice(); let retries = 0;
    for (let n = 0; n < plan.length; n++) {
      setProg((n) / plan.length);
      if (n % 5 === 0) {
        const first = G.flights === 0;
        await fly({ dur: first ? 24 : 20, tutorial: first, gates: st.gates, wormhole: si >= 1 && !G.secret && G.flights % 2 === 1 });
        $('#prompt').innerHTML = ''; toast('📡 Glitch Beacon cracked open: broken sentences incoming!', 'info', 2000);
      }
      if (si >= 1 && n % 4 === 3 && G.gems >= 25) await betPrompt();
      let [skill, lv] = plan[n]; let kind = 'zap';
      if (skill.startsWith('pick:')) { kind = 'pick'; skill = skill.slice(5); }
      const item = takeItem(skill, kind, lv) || takeItem(skill, 'zap', lv);
      if (!item) continue;
      const ok = await playItem(item);
      if (!ok && retries < 4) { retries++; plan.splice(Math.min(n + 2, plan.length), 0, [item.skill, Math.max(2, item.lv - 1)]); }
      await sleep(150); guard();
    }
    setProg(1);
    if (si < 3) await upgradePick();
  }
  function setProg(f) { $('#stageProg i').style.width = (f * 100) + '%'; }

  // ---------------- wormhole secret (hidden deep at the bottom of some flight segments) ----------------
  async function enterWormhole() {
    if (G.secret) return;
    G.secret = true; SFX('warp'); Space.warp(true); Space.flash(199, 125, 255);
    const layer = $('#secretLayer'); layer.className = 'show';
    const it = D.secret;
    layer.innerHTML = `<div class="card secretCard"><div class="sHead">🌀 YOU FOUND THE HIDDEN WORMHOLE 🌀</div>
      <p class="big">Almost nobody notices it. Inside is the <b class="gold">Wormhole Archive</b>. Solve its riddle for a <b class="gold">LEGENDARY</b> drop.</p>
      <p class="big">${esc(it.prompt)}</p>
      <div class="txList">${shuffle(it.choices).map((c, i) => `<button class="tx" data-k="${i + 1}" data-v="${esc(c)}"><kbd>${i + 1}</kbd><span>${esc(c)}</span></button>`).join('')}</div><div class="sOut"></div></div>`;
    const v = await waitUser(res => layer.querySelectorAll('.tx').forEach(b => b.onclick = () => res(b.dataset.v.replace(/&amp;/g, '&'))));
    const ok = v === it.answer;
    layer.querySelectorAll('.tx').forEach(b => { b.disabled = true; if (b.dataset.v === it.answer) b.classList.add('good'); else if (b.dataset.v === v) b.classList.add('bad'); });
    layer.querySelector('.sOut').innerHTML = `<div class="why">💡 ${esc(it.why)}</div><p class="big">${ok ? 'PERFECT. The Archive opens...' : 'Tricky one! The Archive still rewards explorers...'}</p><div class="row center"><button class="btn big" data-k="Enter" id="sOk">Claim loot ✨</button></div>`;
    await waitUser(res => layer.querySelector('#sOk').onclick = res);
    layer.className = ''; layer.innerHTML = ''; Space.warp(false);
    giveLoot(ok ? 'legendary' : 'epic', ok ? 'Quasar Crown of Rolf' : 'Wormhole Dust');
    if (ok) { G.up.add('aura'); Space.setAura(0x6a00ff); renderUpgrades(); toast('🌌 Bonus: the Archive charged your ship with DARK ENERGY.', 'good', 3200); }
  }

  // ---------------- boss ----------------
  async function runBoss() {
    G.inBoss = true; skipReq = false;
    closeModal(); clearTrain();
    $('#stageName').innerHTML = '<small>BOSS</small>GLITCHMAW'; setProg(0);
    Sound.music('boss'); SFX('boss'); document.body.classList.add('bossMode');
    await banner('⚠ MOTHERSHIP GLITCHMAW ⚠', 'It is carrying a paragraph with 8 hidden errors');
    Space.mothership(true); await sleep(900);
    Space.say('rival', 'I will, uh, hide behind YOU, Captain.', 2800); Space.rivalFace('shock', 2800);
    // phase 0: real-time barrage (movement), then the hard questions
    if (!solveBoss) { toast('⚠ GLITCHMAW opens fire! Dodge with WASD / arrows. Shift = barrel roll.', 'bad', 3200); await fly({ boss: true, dur: 16 }); }
    $('#bossBar').classList.remove('hidden');
    const bossHP = (n, tot) => { $('#bossFill').style.width = (100 * n / tot) + '%'; $('#bossTxt').textContent = n > 0 ? `${n}/${tot}` : 'DOWN!'; };

    // phase 1: usage shield generators (interleaved review from gap 10)
    let shieldN = 2; bossHP(2, 2); $('#bossLbl').textContent = 'USAGE SHIELD GENERATORS';
    toast('🛡️ Its shield runs on <b>Usage Generators</b> (subject-verb, pronouns). Knock out 2!', 'info', 3600);
    let tries = 0;
    while (shieldN > 0 && tries < 5) {
      if (solveBoss) break;
      tries++;
      const it = takeItem('usage', 'pick', 4 + (tries > 1 ? 1 : 0));
      const ok = await playPick(it, { title: 'SHIELD GENERATOR: only ONE sentence uses words correctly. Zap it!', from: 'boss', noRetry: false });
      if (ok) { shieldN--; bossHP(shieldN, 2); const m = Space.motherPos(); Space.laser(m.x, m.y); Space.motherHit(); SFX('boom'); }
    }
    bossHP(0, 2);
    toast('💥 Shield DOWN! Now find all 8 errors in its paragraph.', 'combo', 3000);
    $('#bossLbl').textContent = 'MOTHERSHIP HULL';

    // phase 2: paragraph hunt
    const B = rnd(D.boss);
    const toks = B.tokens; const errIdx = toks.map((k, i) => k.fix ? i : -1).filter(i => i >= 0);
    let found = 0, misses = 0, attackDone = false;
    bossHP(8, 8);
    const chips = renderTrain(toks, { paragraph: true });
    $('#train').insertAdjacentHTML('afterbegin', `<div class="paraHead">📜 ${esc(B.name)}: <span id="foundN">0</span>/8 errors found</div>`);
    const setPrompt = () => $('#prompt').innerHTML = `<span class="pIco">👾</span> Find the 8 broken words. Careful: some words only <i>look</i> wrong!`;
    setPrompt();
    $('#dock').innerHTML = '<div class="dockHint">Every error you fix blasts the Mothership. Read sentence by sentence.</div>';
    G.bossChips = chips; G.bossTok = toks;
    while (found < 8) {
      const idx = solveBoss ? 'SOLVE' : await waitUser(done => chips.forEach((c, i) => c.onclick = () => { if (!c.classList.contains('fixed')) done(i); }));
      if (idx === 'SOLVE') { errIdx.forEach(i => { chips[i].textContent = toks[i].fix; chips[i].classList.add('fixed'); }); found = 8; break; }
      const c = chips[idx], p = center(c), k = toks[idx];
      chips.forEach(x => x.onclick = null);
      if (!k.fix) {
        Space.motherFire(p.x, p.y); SFX('wrong'); c.classList.add('hit'); setTimeout(() => c.classList.remove('hit'), 900);
        misses++; G.combo = 0; G.shield = Math.max(1, G.shield - 1); hud(); Space.shake(200, 0.01); Space.heroFace('ouch', 1500);
        await sleep(350); await bossMiss(toks, idx, chips); setPrompt();
        if (misses % 3 === 0) { // radar ping: highlight the sentence holding a remaining error
          const left = errIdx.filter(i => !chips[i].classList.contains('fixed'));
          const t = rnd(left); const sent = sentenceOf(toks, t);
          const start = toks.indexOf(sent[0]);
          sent.forEach((_, j) => chips[start + j].classList.add('radar'));
          setTimeout(() => sent.forEach((_, j) => chips[start + j].classList.remove('radar')), 4000);
          toast('📡 Radar ping: there is an error in the glowing sentence.', 'info', 3000);
        }
        continue;
      }
      Space.laser(p.x, p.y); SFX('lock'); c.classList.add('locked');
      $('#dock').innerHTML = `<div class="dockLabel">Fix <b>${esc(k.text)}</b> to:</div>`;
      const row = el('div', 'choices');
      shuffle([k.fix, ...k.d]).forEach((ch, i) => { const b = el('button', 'choice', `<kbd>${i + 1}</kbd><span>${esc(ch)}</span>`); b.dataset.k = String(i + 1); b.dataset.v = ch; row.appendChild(b); });
      $('#dock').appendChild(row);
      const v = await waitUser(done => row.querySelectorAll('.choice').forEach(b => b.onclick = () => done(b.dataset.v)));
      if (v === 'SOLVE') { errIdx.forEach(i => { chips[i].textContent = toks[i].fix; chips[i].classList.add('fixed'); }); found = 8; break; }
      const item = { skill: k.r, why: SHORT[k.r] };
      c.classList.remove('locked'); c.textContent = k.fix; c.classList.add('fixed');
      if (v === k.fix) {
        onCorrect(item, p.x, p.y, true);
      } else {
        onWrong(item);
        const sent = sentenceOf(toks, idx).map(t => t === k ? t : (t.fix ? { text: chips[toks.indexOf(t)].classList.contains('fixed') ? t.fix : t.text } : t));
        await teach({ skill: k.r, tokens: sent, why: '', mistake: diagnose(v, k.fix, k.r) || MISS[k.r] });
      }
      found++; $('#foundN').textContent = found; bossHP(8 - found, 8);
      const m = Space.motherPos(); setTimeout(() => { Space.laser(m.x, m.y + 20, 0xffd23f); Space.motherHit(); SFX('boom'); Space.shake(180, 0.006); }, 250);
      $('#dock').innerHTML = `<div class="dockHint">${8 - found} error${8 - found === 1 ? '' : 's'} left. Keep reading.</div>`;
      setPrompt();
      if (found === 4 && !attackDone) {
        attackDone = true; await sleep(600);
        // Mothership attack = a hard question
        const savedNodes = [...$('#train').childNodes]; const cls = $('#train').className;
        toast('⚠ MOTHERSHIP ATTACK! Block it with a perfect answer!', 'bad', 2600); SFX('boss');
        const atk = takeItem(rnd(['apos', 'comma', 'quote', 'proper']), 'pick', 5);
        $('#train').innerHTML = '';
        const ok = solveBoss ? true : await playPick(atk, { title: 'ATTACK INCOMING! Only ONE transmission is perfect. Zap it to block!', noRetry: true });
        toast(ok ? '🛡️ BLOCKED! Counter-attack bonus!' : '💢 It got through, but your shield held. Back to the paragraph!', ok ? 'good' : 'info', 2600);
        if (ok) { G.score += 300; hud(); }
        const tr = $('#train'); tr.innerHTML = ''; tr.className = cls; savedNodes.forEach(n => tr.appendChild(n));
        $('#foundN').textContent = found; setPrompt();
        $('#dock').innerHTML = `<div class="dockHint">${8 - found} errors left. Keep reading.</div>`;
        requestAnimationFrame(() => aimShip(center($('#train')).y));
      }
    }
    // victory
    $('#dock').innerHTML = '';
    Space.motherLeave(); SFX('fanfare');
    toast('🏆 GLITCHMAW is fixed and SENT HOME! The galaxy\'s sentences are safe.', 'combo', 4000);
    G.score += 500; hud();
    await sleep(2800);
    $('#bossBar').classList.add('hidden'); document.body.classList.remove('bossMode');
    Sound.music('cruise');
  }

  // boss wrong click: rule card + worked check for that exact sentence (without giving away the hidden errors)
  async function bossMiss(toks, idx, chips) {
    const k = toks[idx], sent = sentenceOf(toks, idx), start = toks.indexOf(sent[0]);
    const shown = sent.map((t, j) => ({ text: chips[start + j].textContent, decoy: t === k ? 'ok' : undefined }));
    const left = sent.filter((t, j) => t.fix && !chips[start + j].classList.contains('fixed'));
    const anyLeft = toks.filter((t, i) => t.fix && !chips[i].classList.contains('fixed'));
    const rid = k.decoy && D.DECOY_RULE[k.decoy] ? D.DECOY_RULE[k.decoy] : (left[0] || anyLeft[0] || { r: 'proper' }).r;
    const why = k.decoy ? D.DECOY_MSG[k.decoy] : 'Nothing about it breaks a rule, so it stays exactly as it is.';
    const c = modal(`<div class="teachHead">🛰️ Glitch analysis</div>
      <div class="mistake"><b>What happened:</b> You zapped "${esc(k.text)}", but it was already correct. Glitchmaw fired back!</div>
      ${ruleBox(rid)}<div class="exlabel">Worked check for this exact sentence:</div><div class="ex"></div>
      <div class="row center"><button class="btn big" data-k="Enter" id="ok">Back to the hunt ▶</button></div>`, 'teachCard');
    exampleAnim(c.querySelector('.ex'), shown, ['Read the whole sentence, one word at a time.', `"${esc(k.text)}": ${esc(why)}`,
      left.length ? `This sentence still hides ${left.length === 1 ? 'an error' : left.length + ' errors'}. Test every word against the rules.` : 'This sentence is clean now. Hunt in a different sentence.']);
    await waitUser(done => c.querySelector('#ok').onclick = done);
    closeModal();
  }

  // ---------------- results ----------------
  async function results() {
    clearTrain();
    const rulesM = CORE.filter(mastered).length;
    const acc = G.firstTry / Math.max(1, G.answered);
    const stars3 = acc >= 0.85 && rulesM >= 5 ? 3 : acc >= 0.65 && rulesM >= 3 ? 2 : 1;
    const beat = G.score > G.rival;
    const save = { done: true, stars: stars3, score: G.score, rulesMastered: rulesM, rulesTotal: CORE.length, secret: G.secret, ts: Date.now() };
    try { localStorage.setItem('pq10:' + GAME_ID, JSON.stringify(save)); } catch (e) {}
    try { window.parent && window.parent.postMessage({ pq10: 'done', game: GAME_ID }, '*'); } catch (e) {}
    const tierOrder = { legendary: 0, epic: 1, rare: 2, common: 3 };
    const agg = {}; G.loot.forEach(l => { const k = l.tier + '|' + l.name; agg[k] = agg[k] || { tier: l.tier, name: l.name, n: 0 }; agg[k].n++; });
    const loot = Object.values(agg).sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier] || b.n - a.n);
    const c = modal(`<div class="resHead">MISSION COMPLETE</div>
      <div class="stars">${'<b>★</b>'.repeat(stars3)}${'<i>★</i>'.repeat(3 - stars3)}</div>
      <div class="resGrid">
        <div class="resBox"><h3>⚔️ vs Mr. Mudabbir</h3>
          <div class="vs"><div><span>PARKER</span><b>${G.score}</b></div><div><span>MR. M</span><b>${G.rival}</b></div></div>
          <p class="verdict ${beat ? 'win' : ''}">${beat ? '🏆 You BEAT Mr. Mudabbir! He owes you a rematch.' : '😤 Mr. Mudabbir edged you out this time. Fly again and take him down.'}</p>
          <p class="sub">First-try accuracy: <b>${Math.round(acc * 100)}%</b> · Best streak: <b>${G.best}</b> · Gems: <b>${G.gems} 💎</b></p>
        </div>
        <div class="resBox"><h3>📘 Rules mastered: ${rulesM}/${CORE.length}</h3>
          ${CORE.map(id => { const m = G.m[id], s = stars(id); return `<div class="rrow ${mastered(id) ? 'm' : ''}"><span>${RULE[id].icon} ${esc(RULE[id].name)}</span><span class="rs">${'★'.repeat(s)}<em>${'★'.repeat(3 - s)}</em> ${m.first}/${m.att}</span></div>`; }).join('')}
        </div>
        <div class="resBox"><h3>🎁 Loot (${G.loot.length})</h3><div class="lootGrid">${loot.length ? loot.map(l => `<span class="lchip" style="--lc:${LOOT[l.tier].color}">${esc(l.name)}${l.n > 1 ? ' ×' + l.n : ''}</span>`).join('') : '<span class="sub">No crates this run.</span>'}</div>
          <p class="secretLine">${G.secret ? '🌀 Secret wormhole: <b class="gold">FOUND!</b>' : '🌀 Secret: something swirls in the dark between sentences... did you notice it?'}</p></div>
      </div>
      <div class="row center"><a class="btn big" href="../index.html" data-k="Enter">🗺️ Back to Quest Map</a><button class="btn ghost" id="again">🔁 Fly again</button></div>`, 'resCard');
    SFX('fanfare');
    for (let i = 0; i < 6; i++) setTimeout(() => Space.burst(Math.random() * window.innerWidth, Math.random() * window.innerHeight * 0.6, [0xffd23f, 0x38f2ff, 0xff3ea5][i % 3], 70), i * 250);
    c.querySelector('#again').onclick = () => location.reload();
  }

  // ---------------- rule book ----------------
  function openBook(focus) {
    const bk = $('#book'); bk.className = 'show';
    const sel = focus && G.unlocked.has(focus) ? focus : [...G.unlocked][0];
    bk.innerHTML = `<div class="card bookCard"><div class="bookHead">📘 RULE BOOK <button class="btn ghost small" id="bkClose" data-k="Escape">✕ Close</button></div>
      <div class="bookGrid">${CORE.map(id => { const r = RULE[id], open = G.unlocked.has(id), s = stars(id);
        return `<button class="bcard ${open ? '' : 'locked'} ${id === sel ? 'sel' : ''}" data-id="${id}" style="--rc:${r.color}"><span class="bi">${open ? r.icon : '🔒'}</span><span class="bn">${open ? esc(r.name) : 'Locked'}</span><span class="bs">${'★'.repeat(s)}<em>${'★'.repeat(3 - s)}</em></span><span class="bar"><i style="width:${Math.min(100, G.m[id].first * 20)}%"></i></span></button>`; }).join('')}</div>
      <div class="bookDetail"></div>
      <p class="bookFoot">Stars = first-try correct zaps (1, 3, 5). Explorer's note: <i>the deepest part of space hides something swirly.</i></p></div>`;
    const det = bk.querySelector('.bookDetail');
    const show = id => { if (!id || !G.unlocked.has(id)) { det.innerHTML = '<p class="sub">Clear sectors to unlock rule cards.</p>'; return; } det.innerHTML = ruleBox(id) + '<div class="ex"></div>'; exampleAnim(det.querySelector('.ex'), D.parse(RULE[id].ex), RULE[id].steps); };
    show(sel);
    bk.querySelectorAll('.bcard').forEach(b => b.onclick = () => { if (b.classList.contains('locked')) return; SFX('click'); bk.querySelectorAll('.bcard').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); show(b.dataset.id); });
    bk.querySelector('#bkClose').onclick = closeBook;
    SFX('click');
  }
  function closeBook() { const bk = $('#book'); bk.className = ''; bk.innerHTML = ''; }

  // ---------------- input ----------------
  document.addEventListener('keydown', e => {
    const k = e.key;
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    const layers = ['#secretLayer', '#book', '#overlay'].map(s => $(s)).filter(l => l.classList.contains('show'));
    const top = layers[0] || document.body;
    if (k === 'Escape' && $('#book').classList.contains('show')) { closeBook(); return; }
    if ((k === 'b' || k === 'B') && !layers.length && G.unlocked.size) { openBook(); return; }
    if (k === 'm' || k === 'M') { toggleMute(); return; }
    let key = k === ' ' && !layers.length ? null : k;
    if (key && /^[1-4]$|^Enter$/.test(key)) {
      const scope = layers.length ? top : $('#ui');
      const b = scope.querySelector(`[data-k="${key}"]`);
      if (b && !b.disabled) { e.preventDefault(); b.click(); return; }
    }
    if (!layers.length && document.querySelector('#train .rock')) {
      if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); setAim(aim + 1); }
      else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); setAim(aim - 1); }
      else if ((k === ' ' || k === 'Enter') && aim >= 0) { e.preventDefault(); const c = document.querySelector('#train .rock.kbd'); if (c) c.click(); }
    }
  });
  function toggleMute() { const m = Sound.toggleMute(); $('#muteBtn').textContent = m ? '🔇' : '🔊'; }

  // ---------------- boot ----------------
  async function main() {
    $('#muteBtn').textContent = Sound.muted ? '🔇' : '🔊';
    $('#muteBtn').onclick = () => { Sound.init(); toggleMute(); };
    $('#ruleBtn').onclick = () => { if (G.unlocked.size) openBook(); else toast('📘 Your Rule Book fills up as you unlock rule cards.', 'info'); };
    $('#fsBtn').onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (e) {} };
    document.addEventListener('pointerdown', () => Sound.init(), { once: true });
    try {
      await title();
      for (let s = 0; s < STAGES.length; s++) await runStage(s);
    } catch (e) { if (e !== SKIP) { console.warn(e); } }
    skipReq = false; closeModal(); closeBook(); Space.endFlight(true); $('#secretLayer').className = ''; $('#secretLayer').innerHTML = ''; $('#hud').classList.remove('hidden'); $('#mastery').classList.remove('hidden'); Space.showRival(true);
    CORE.forEach(id => G.unlocked.add(id)); hud();
    await runBoss();
    await results();
  }

  window.__pq10 = {
    gameId: GAME_ID,
    items: D.all.map(i => ({ skill: i.skill, prompt: i.prompt, answer: i.answer, choices: i.choices, kind: i.kind })),
    debugSkip() {
      if (G.inBoss) { // second call: auto-solve the boss so QA can reach results
        solveBoss = true; if (pending) pending.res('SOLVE');
        return 'solving boss';
      }
      skipReq = true; [...pendAll].forEach(p => p.rej(SKIP));
      return 'skipping to boss';
    },
    state: G,
  };

  function boot() { Space.onReady = null; main(); }
  Space.start('space');
  const wait = setInterval(() => { if (Space.ready) { clearInterval(wait); boot(); } }, 30);
})();

window.addEventListener('pq:decoy', e => {
  const ms = e.detail.ms;
  if (window.Space && Space.decoy(ms)) return;
  // no flight threats on screen: distract rival instead (his score gain pauses via PQ.decoyActive)
  try { Space.say('rival', 'Ooh, what is THAT?', 2400); Space.rivalFace('shock', ms); } catch (_) {}
});
