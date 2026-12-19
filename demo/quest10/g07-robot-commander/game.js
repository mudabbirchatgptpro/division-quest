/* Robot Commander: game flow, teaching loop, rewards, boss, results. */
(function () {
  const GAME_ID = 'g07-robot-commander';
  const I = window.RC_ITEMS, AU = window.RC_AUDIO, FX = window.FX;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const rand = (a) => a[Math.floor(Math.random() * a.length)];

  // ================= ITEMS (unified) =================
  const ALL = {};
  const SKILL_LABEL = { purpose: 'SENTENCE TYPE', you: 'HIDDEN (You)', parts: 'LASER CUT', frag: 'FRAGMENTS', review: 'JOINING' };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const TYPE_MARK = { declarative: '.', interrogative: '?', imperative: '. or !', exclamatory: '!' };
  I.purpose.forEach((p) => {
    ALL[p.id] = { id: p.id, skill: 'purpose', kind: 'choice', d: p.d, sentence: p.t + p.m, q: 'What kind of transmission is this? (Check what it DOES, not just the mark.)', choices: I.TYPES.map((t) => ({ t: cap(t), tag: t, pm: TYPE_MARK[t] })), ans: p.a, why: p.why, mark: p.m };
  });
  I.you.forEach((y) => {
    const typed = y.type === 'type';
    ALL[y.id] = { id: y.id, skill: 'you', kind: typed ? 'type' : 'choice', d: y.d, sentence: y.s, q: typed ? 'Type the <em>SUBJECT</em> of this sentence. (Hidden? Type it anyway!)' : 'Who is the <em>SUBJECT</em>? (Who does the action?)',
      choices: typed ? null : y.c.map(([t, tag]) => ({ t, tag })), ans: typed ? y.a : (y.c.find((c) => c[0] === y.a) || [])[1], ansText: y.a, acc: y.acc, why: y.why, hidden: y.a.indexOf('(You)') === 0 || y.a === 'you' };
  });
  I.parts.forEach((s) => {
    ALL[s.id] = { id: s.id, skill: 'parts', kind: 'split', d: s.d, words: s.w, k: s.k, why: s.why, q: 'Click the laser gap between the <em>complete subject</em> and the <em>complete predicate</em>.' };
  });
  I.fragId.forEach((f) => {
    ALL[f.id] = { id: f.id, skill: 'frag', kind: 'choice', d: f.d, sentence: f.s, q: 'Can the robots run this, or is it broken?', choices: I.FC.map(([t, tag]) => ({ t, tag })), ans: f.a, why: f.why };
  });
  I.fragFix.forEach((r) => {
    const need = { subj: 'It has no <em>subject</em>. Type the full sentence with a WHO added in front.', pred: 'It has no <em>predicate</em>. Type the full sentence with what they DID added.', dep: 'It is an <em>unfinished thought</em>. Type the full sentence with the rest of the idea added.' }[r.need];
    ALL[r.id] = { id: r.id, skill: 'frag', kind: 'fix', d: r.d, sentence: r.s, need: r.need, q: 'REPAIR BAY: ' + need, ex: r.ex, raw: r };
  });
  I.review.forEach((v) => {
    ALL[v.id] = { id: v.id, skill: 'review', kind: 'choice', d: v.d, sentence: v.s || null, q: v.q, choices: v.c.map(([t, tag]) => ({ t, tag })), ans: 'ok', why: v.why, long: true };
  });
  I.kinds.forEach((v) => {
    ALL[v.id] = { id: v.id, skill: 'review', kind: 'choice', d: v.d, sentence: v.s, q: 'What kind of sentence is this?', choices: I.KC.map(([t, tag]) => ({ t, tag })), ans: v.a, why: v.why, long: true };
  });
  I.commas.forEach((c) => {
    ALL[c.id] = { id: c.id, skill: 'review', kind: 'comma', d: c.d, words: c.w, k: c.k, why: c.why, q: 'COMMA CANNON: click where the comma goes, or pick <em>NO COMMA</em>.' };
  });
  I.joins.forEach((j) => {
    ALL[j.id] = { id: j.id, skill: 'review', kind: 'join', d: j.d, sentence: j.a + '. ' + cap(j.b) + '.', q: 'WELD these two sentences into ONE with a <em>comma + FANBOYS</em> word (for, and, nor, but, or, yet, so). Type the whole new sentence.', ex: j.a + ', ' + j.f[0] + ' ' + j.b + '.', raw: j };
  });

  const STAGES = [
    { key: 's1', name: 'Sorting Bay', short: 'Sort', rule: 'purpose', line: 'Sort each transmission by what it DOES.', ids: ['p25', 'p29', 'p26', 'p10', 'p15', 'p12', 'p17', 'p18', 'p21', 'p23'] },
    { key: 's2', name: 'Decoder Lab', short: 'Decode', rule: 'you', line: 'The robots are GLITCHING: find who each command is for.', ids: ['y9', 'yt4', 'y5', 'p19', 'y6', 'p16', 'yt1', 'y10', 'y12', 'y3', 'yt3', 'y8'] },
    { key: 's3', name: 'Laser Line', short: 'Laser', rule: 'parts', line: 'Split every sentence into WHO and DID WHAT.', ids: ['s12', 's10', 's5', 's6', 's13', 's3', 's8', 's11', 's4', 's9'] },
    { key: 's4', name: 'Repair Bay', short: 'Repair', rule: 'frag', line: 'Spot the fragments, then weld them back together.', ids: ['f14', 'f15', 'p22', 'f16', 'f8', 'r3', 'f1', 'f2', 'f3', 'r1', 'r2', 'f6', 'f4'] },
    { key: 's5', name: 'Splice Shop', short: 'Join', rule: 'review', line: 'Join sentences the right way, or the circuits short out.', ids: ['k7', 'j1', 'c2', 'k5', 'c4', 'k4', 'j3', 'k6', 'k1', 'c1', 'k2', 'c3', 'k8'] },
    { key: 'boss', name: 'MEGA-BOT', short: 'BOSS', rule: null, ids: ['pb1', 'yb2', 'sb1', 'cb1', 'pb2', 'v1', 'yb1', 'kb1', 'sb2', 'rb1', 'yb3', 'jb1', 'pb3'] },
  ];
  const BOSS_I = STAGES.length - 1;
  const STAGE_IDS = new Set(STAGES.flatMap((s) => s.ids));

  // ================= RULES =================
  const RULES = {
    purpose: { title: 'RULE 1 · FOUR KINDS OF SENTENCES', body: () => `<div class="rgrid">
        <b>Declarative</b><span>TELLS a fact</span><span class="m">.</span>
        <b>Interrogative</b><span>ASKS for an answer</span><span class="m">?</span>
        <b>Imperative</b><span>COMMANDS or requests</span><span class="m">. !</span>
        <b>Exclamatory</b><span>SHOUTS a strong feeling</span><span class="m">!</span></div>
        <div class="rtrap">Trap: a question word (how, what, why, whether) does NOT make a question. And ! can end a strong COMMAND: if it orders someone, it is imperative.</div>` },
    you: { title: 'RULE 2 · THE HIDDEN SUBJECT (You)', body: () => `Every command has a hidden subject: <b>(You)</b>.<br>A name + comma (<b>Parker,</b> ...) is who you are talking TO. It is never the subject.<br>In a <b>statement</b>, the subject is WRITTEN: it is who DOES the verb (<b>The robots</b> bring...).<div class="rtrap">Trap: "Please", "Always", "After lunch" are not subjects either.</div>` },
    parts: { title: 'RULE 3 · COMPLETE SUBJECT | COMPLETE PREDICATE', body: () => `<b>Complete subject</b> = who or what it is about + ALL its describing words.<br><b>Complete predicate</b> = the action verb + everything after it.<div class="rtrap">Command? Subject is (You), so the whole sentence is the predicate.</div>` },
    frag: { title: 'RULE 4 · FRAGMENTS', body: () => `A sentence needs a <b>subject</b> + a <b>predicate</b> + a <b>complete thought</b>. Missing one = fragment.<div class="rtrap">Starts with because / when / if / since / although / unless / while? It is unfinished until you add the rest (and a comma after that part).</div>` },
    review: { title: 'RULE 5 · JOINING SENTENCES', body: () => `<b>Simple</b> = one subject + verb set. <b>Compound</b> = two full sentences joined by <b>, + FANBOYS</b> (for and nor but or yet so). <b>Complex</b> = a full sentence + a <b>because / when / if / since / although / unless / while</b> part.<br>Because-part FIRST: comma after it. Because-part LAST: no comma.<div class="rtrap">Trap: comma alone = comma splice. Nothing at all = run-on. "and" + a verb with no new subject = no comma.</div>` },
  };
  const RULE_ORDER = ['purpose', 'you', 'parts', 'frag', 'review'];
  const SHORT_RULE = { purpose: 'Sentence types', you: 'Hidden (You)', parts: 'Subject | Predicate', frag: 'Fragments', review: 'Joining sentences' };
  const MINI = {
    purpose: '<b>Declarative</b> TELLS (.) · <b>Interrogative</b> ASKS (?) · <b>Imperative</b> ORDERS (. or !) · <b>Exclamatory</b> SHOUTS a feeling (!). Judge what it DOES.',
    you: 'Command = hidden <b>(You)</b>. Name + comma = who is talked TO. Statement = the WRITTEN word that does the verb.',
    parts: '<b>Subject</b> = who/what + ALL its describing words. <b>Predicate</b> = the verb + everything after. Command = all predicate.',
    frag: 'Sentence = <b>subject + predicate + complete thought</b>. A because / when / if part alone = fragment.',
    review: 'Two full sentences: <b>, + FANBOYS</b>. Because-part FIRST: comma after it; LAST: no comma. Comma alone = splice; nothing = run-on.',
  };
  function ruleCard(id, mini) { const r = RULES[id]; return `<div class="rulecard ${mini ? 'mini' : ''}"><div class="rt">📘 ${r.title}</div><div class="rb">${mini ? MINI[id] : r.body()}</div></div>`; }

  // ================= STATE =================
  const S = {
    stage: -1, queue: [], idx: 0, n: 0, score: 0, tutor: 0, tutStreak: 0, bolts: 40, streak: 0, best: 0,
    stats: {}, earned: new Set(), loot: [], ups: new Set(), secret: false, bet: 0, used: new Set(),
    retries: 0, firstTotal: 0, firstRight: 0, hp: 0, hpMax: 0, bat: 5, shieldLeft: 0, scans: 0, busy: false, finished: false,
    rolfCount: 0, praiseCool: 0, started: false, danger: false, heals: 0, raged: false,
  };
  ['purpose', 'you', 'parts', 'frag', 'review'].forEach((k) => (S.stats[k] = { first: 0, right: 0 }));
  let timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

  // ================= HUD =================
  function hud() {
    $('score').textContent = S.score.toLocaleString();
    $('boltN').textContent = S.bolts;
    const mx = Math.max(S.score, S.tutor, 1);
    $('youBar').style.width = (S.score / mx) * 100 + '%';
    $('tutBar').style.width = (S.tutor / mx) * 100 + '%';
    $('bookN').textContent = S.earned.size;
    const d = S.score - S.tutor; $('raceN').textContent = (d >= 0 ? '+' : '') + d.toLocaleString(); $('raceN').style.color = d >= 0 ? 'var(--mint)' : '#c9a6ff';
    const mx2 = S.ups.has('overclock') ? 4 : 3, m = Math.min(mx2, S.streak >= 9 ? 4 : S.streak >= 6 ? 3 : S.streak >= 3 ? 2 : 1);
    $('streakStat').innerHTML = `🔥${S.streak}${m > 1 ? ` <small>x${m}</small>` : ''}`; $('streakStat').classList.toggle('hot', m > 1);
    $('loadout').innerHTML = [...S.ups].map((k) => `<div class="ld" title="${UPGRADES[k][1]}: ${UPGRADES[k][2]}">${UPGRADES[k][0]}</div>`).join('');
    $('track').innerHTML = STAGES.map((st, i) => `<div class="tnode ${i < S.stage ? 'done' : ''} ${i === S.stage ? 'now' : ''} ${st.key === 'boss' ? 'boss' : ''}" title="${st.name}">${i === S.stage || st.key === 'boss' ? st.short : i < S.stage ? '✔' : i + 1}</div>`).join('<div class="tlink"></div>');
  }
  function toast(icon, title, sub, cls) {
    const d = document.createElement('div');
    d.className = 'toast ' + (cls || '');
    d.innerHTML = `<span class="ti">${icon}</span><div>${esc(title)}<small>${esc(sub || '')}</small></div>`;
    $('toasts').appendChild(d);
    setTimeout(() => d.remove(), 3700);
    while ($('toasts').children.length > 1) $('toasts').firstChild.remove();
  }
  function floatPts(txt, x, y, color) {
    const d = document.createElement('div'); d.className = 'floatpts'; d.textContent = txt;
    d.style.left = x - 40 + 'px'; d.style.top = y - 20 + 'px'; if (color) d.style.color = color;
    document.body.appendChild(d); setTimeout(() => d.remove(), 1000);
  }
  function panelCenter() { const r = $('panel').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 260) }; }
  function panel(html) { const p = $('panel'); p.classList.remove('hidden'); p.innerHTML = html; p.scrollTop = 0; return p; }
  function flash(cls) { const p = $('panel'); p.classList.remove('shake', 'good'); void p.offsetWidth; p.classList.add(cls); }
  function hoverSfx(root) { root.querySelectorAll('button').forEach((b) => b.addEventListener('mouseenter', () => AU.sfx('hover'))); }

  // ================= LOOT / UPGRADES =================
  const LOOT = {
    common: [['🔩', 'Rusty Bolt Hat'], ['🌀', 'Squeaky Spring'], ['💡', 'Blinky Bulb'], ['🧲', 'Mini Magnet'], ['🪛', 'Pocket Screwdriver']],
    rare: [['🌪️', 'Turbo Fan'], ['🧐', 'Laser Monocle'], ['🎀', 'Chrome Bow Tie'], ['📡', 'Neon Antenna']],
    epic: [['🦸', 'Plasma Cape'], ['🛼', 'Hover Skates'], ['🌌', 'Galaxy Visor']],
    legendary: [['👑', 'Golden Gear Crown'], ['🟣', 'Dark Energy Core'], ['🐱', "Rolf's Golden Collar"]],
  };
  function rollLoot(force) {
    let chance = 0.3 + (S.ups.has('magnet') ? 0.15 : 0);
    if (!force && Math.random() > chance) return;
    const r = Math.random() * 100 + (S.streak >= 5 ? 6 : 0);
    const tier = force || (r > 96 ? 'legendary' : r > 84 ? 'epic' : r > 56 ? 'rare' : 'common');
    giveLoot(tier, rand(LOOT[tier]));
  }
  function giveLoot(tier, [ic, name]) {
    S.loot.push({ tier, ic, name });
    toast(ic, name, tier.toUpperCase() + ' LOOT', tier);
    AU.sfx('loot', tier);
    const c = panelCenter(); FX.loot(tier, c.x, c.y - 120);
  }
  const UPGRADES = {
    aura: ['🟣', 'Dark Energy Aura', 'Your console glows purple. Streaks pay 1.5x bolts and pulse dark energy.'],
    visor: ['🥽', 'Hint Visor', '2 scans per stage: zap away one wrong choice.'],
    shield: ['🛡️', 'Shield Core', 'A force bubble blocks the first 2 Mega-Bot zaps.'],
    boots: ['🚀', 'Rocket Boots', 'Your squad hovers on flames. +20 points every correct answer.'],
    magnet: ['🧲', 'Loot Magnet', 'A magnet ring pulls in way more loot drops.'],
    rolf: ['🐱', 'Rolf-Bot', 'A robo-cat joins your squad and brings loot every 4 correct.'],
    overclock: ['⚡', 'Overclock Chip', 'Lightning streak meter. Multiplier goes up to x4.'],
    laser: ['🌈', 'Rainbow Laser', 'Rainbow laser + comma cannon. Those score double.'],
  };

  // ================= INTRO / WORKED EXAMPLES =================
  const WORKED = {
    purpose: { screen: 'How fast that robot zooms<span class="mark">!</span><span id="wEnd"></span>', steps: [
      ['1. Does it ASK for an answer? <span class="n">No.</span> "How" is a trick here: nobody has to reply.'],
      ['2. Does it ORDER someone to do something? <span class="n">No.</span> (If it did, the ! would make it a strong command: imperative.)'],
      ['3. Does it shout a big feeling? <span class="y">YES!</span> It is amazed at the speed.'],
      ['4. Strong feeling, no order = <b>EXCLAMATORY</b>.', () => { $('wEnd').innerHTML = '<span class="stamp">EXCLAMATORY</span>'; }],
    ] },
    you: { screen: '<span id="wA">Parker,</span> <span id="wY"></span><span id="wV">open</span> the door.', steps: [
      ['1. Find the action verb: <span class="hl">open</span>.', () => $('wV').classList.add('hl')],
      ['2. Who must open? Not "Parker," — that is who we are talking TO.', () => $('wA').classList.add('dim')],
      ['3. The doer is hidden. Slide it in: <b>(You)</b>.', () => { $('wY').innerHTML = '<span class="ghostyou">(You)</span> '; AU.sfx('powerup'); }],
      ['4. Subject = <b>(You)</b>. Every command has one!', () => { $('wV').insertAdjacentHTML('afterend', ''); document.querySelector('.worked .screen').insertAdjacentHTML('beforeend', '<span class="stamp">SUBJECT: (You)</span>'); }],
    ] },
    parts: { screen: '<span id="wS">The robots in the blue room</span><span id="wC"> </span><span id="wP"><span id="wV">charge</span> at night.</span>', steps: [
      ['1. Find the action verb: <span class="hl">charge</span>.', () => $('wV').classList.add('hl')],
      ['2. Ask WHO charges? <span class="hls">The robots in the blue room</span>', () => $('wS').classList.add('hls')],
      ['3. Laser cut right before the verb!', () => { $('wC').innerHTML = '<span class="cutline"></span>'; $('wP').classList.add('hlp'); const r = $('wC').getBoundingClientRect(); FX.laser(r.left + r.width / 2, r.top - 40, r.bottom); AU.sfx('laser'); }],
      ['4. Trap: don\'t cut after "robots". <b>in the blue room</b> tells WHICH robots, so it stays with the subject.'],
    ] },
    frag: { screen: '<span id="wB">Because</span> the <span id="wSu">battery</span> <span id="wV">was</span> dead<span id="wE">.</span>', steps: [
      ['1. Subject? <span class="hls">battery</span> ✓ &nbsp; Verb? <span class="hl">was</span> ✓', () => { $('wSu').classList.add('hls'); $('wV').classList.add('hl'); }],
      ['2. Complete thought? "Because the battery was dead"... then WHAT? <span class="n">✗ FRAGMENT</span>', () => $('wB').classList.add('dim')],
      ['3. Fix it: add a comma and what happened.', () => { $('wB').classList.remove('dim'); $('wE').innerHTML = '<span class="ghostyou" style="color:var(--mint);border-color:var(--mint)">, the robot stopped</span>.'; AU.sfx('powerup'); }],
      ['4. Subject + predicate + complete thought = <b>SENTENCE</b> ✓', () => document.querySelector('.worked .screen').insertAdjacentHTML('beforeend', '<span class="stamp">FIXED</span>')],
    ] },
  };

  WORKED.review = { screen: '<span id="wA">The alarm rang</span><span id="wJ"></span> <span id="wB">the robots ran outside</span>.', steps: [
      ['1. Find the subject + verb SETS: <span class="hls">alarm rang</span> and <span class="hls">robots ran</span>. Two full sentences!', () => { $('wA').classList.add('hls'); $('wB').classList.add('hls'); }],
      ['2. Glued with NOTHING = <span class="n">RUN-ON</span>. With only a comma = <span class="n">COMMA SPLICE</span>.', () => { $('wJ').innerHTML = '<span class="dim">,</span>'; }],
      ['3. Weld them: comma + a FANBOYS word that fits the meaning (<b>so</b>).', () => { $('wJ').innerHTML = '<span class="ghostyou" style="color:var(--yellow);border-color:var(--yellow)">, so</span>'; AU.sfx('powerup'); }],
      ['4. Two sentences + <b>, so</b> = <b>COMPOUND</b> ✓', () => document.querySelector('.worked .screen').insertAdjacentHTML('beforeend', '<span class="stamp">COMPOUND</span>')],
    ] };
  function stageIntro(st, done) {
    const skip = $('skipIntro').checked;
    const w = WORKED[st.rule];
    panel(`<div class="stickyhead"><div class="stagetitle">STAGE ${S.stage + 1} · ${st.name.toUpperCase()}</div>
      <div class="big">${esc(st.line)}</div></div>
      ${ruleCard(st.rule)}
      <div class="worked"><div class="thead" style="margin:14px 0 8px">▶ WORKED EXAMPLE</div><div class="screen">${w.screen}</div><div id="wsteps">${w.steps.map((s) => `<div class="wstep">${s[0]}</div>`).join('')}</div></div>
      <div class="introbtns"><button class="ghostbtn" id="skipW">Skip ▶▶</button><button class="go danger" id="dangerSt" style="display:none" title="+2 extra-hard items, double points">☢ DANGER ROUTE</button><button class="go" id="startSt" style="display:none">SAFE ROUTE ▶</button></div>
      <div class="hintline" id="routeLine" style="display:none;text-align:right">Pick your route. ☢ Danger: 2 extra-hard transmissions, <b style="color:var(--yellow)">double points</b> all stage.</div>`);
    AU.sfx('card');
    const els = [...document.querySelectorAll('.wstep')];
    let i = 0;
    const finish = () => { $('skipW').style.display = 'none'; $('startSt').style.display = ''; $('dangerSt').style.display = ''; $('routeLine').style.display = ''; $('startSt').focus({ preventScroll: true }); later(() => $('routeLine').scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60); };
    const showStep = () => {
      if (i >= els.length) { finish(); return; }
      els[i].classList.add('show'); const fn = w.steps[i][1]; if (fn) try { fn(); } catch (e) {}
      els[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      AU.sfx('click'); i++; later(showStep, 1200);
    };
    const skipAll = () => { clearTimers(); while (i < els.length) { els[i].classList.add('show'); const fn = w.steps[i][1]; if (fn) try { fn(); } catch (e) {} i++; } finish(); };
    $('skipW').onclick = skipAll;
    $('startSt').onclick = () => { clearTimers(); earnRule(st.rule, done); };
    $('dangerSt').onclick = () => { clearTimers(); goDanger(st); AU.sfx('zap'); FX.shake(260, 0.01); earnRule(st.rule, done); };
    hoverSfx($('panel'));
    if (skip) skipAll(); else later(showStep, 700);
  }
  function earnRule(rid, done) {
    if (S.earned.has(rid)) { done(); return; }
    S.earned.add(rid);
    const card = document.querySelector('.rulecard');
    if (card) {
      const r = card.getBoundingClientRect(), b = $('bookBtn').getBoundingClientRect();
      const fly = card.cloneNode(true); fly.classList.add('flycard');
      Object.assign(fly.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', margin: 0 });
      document.body.appendChild(fly);
      requestAnimationFrame(() => requestAnimationFrame(() => Object.assign(fly.style, { left: b.left + 'px', top: b.top + 'px', transform: 'scale(0.12)', opacity: 0.3, transformOrigin: 'top left' })));
      setTimeout(() => { fly.remove(); $('bookBtn').classList.remove('pulse'); void $('bookBtn').offsetWidth; $('bookBtn').classList.add('pulse'); AU.sfx('coin'); hud(); }, 820);
    }
    AU.sfx('card');
    toast('📘', 'Rule card collected!', RULES[rid].title, 'rare');
    setTimeout(done, card ? 600 : 0);
  }

  // ================= FLOW =================
  function runStage(i) {
    clearTimers();
    S.stage = i; S.idx = 0; S.retries = 0; S.seg = 0; S.segAt = [0]; S.scans = S.ups.has('visor') ? 2 : 0; S.danger = false;
    const st = STAGES[i];
    // HARDEST FIRST: each stage opens on its toughest items and gets lighter (ties shuffled). Boss: all d5, shuffled.
    const ids = st.key === 'boss' ? shuffle(st.ids.slice()) : shuffle(st.ids.slice()).sort((a, b) => ALL[b].d - ALL[a].d);
    if (ALL[ids[0]].kind === 'type' || ALL[ids[0]].kind === 'fix' || ALL[ids[0]].kind === 'join') { const j = ids.findIndex((id) => ALL[id].kind === 'choice' || ALL[id].kind === 'split'); if (j > 0) [ids[0], ids[j]] = [ids[j], ids[0]]; }
    S.queue = ids.map((id) => ALL[id]);
    st.ids.forEach((id) => S.used.add(id));
    hud();
    FX.glitch(false);
    if (st.key === 'boss') bossIntro();
    else { if (window.WORLD && WORLD.loadStage) WORLD.loadStage(i); stageIntro(st, () => { S.segAt = [0, Math.ceil(S.queue.length / 2)]; nextItem(); }); }
  }
  function nextItem() {
    clearTimers();
    if (S.finished) return;
    const st = STAGES[S.stage];
    if (st.key !== 'boss' && window.WORLD && WORLD.go) {
      const last = S.idx >= S.queue.length;
      if (S.seg < 2 && !last && S.idx >= S.segAt[S.seg]) { walk(S.seg++, nextItem); return; }
      if (last && S.seg <= 2) { S.seg = 3; walk(2, stageClear); return; }
    }
    if (S.idx >= S.queue.length) { if (st.key === 'boss') bossWin(); else stageClear(); return; }
    const q = S.queue[S.idx];
    const betTime = st.key !== 'boss' && S.n >= 3 && S.n % 5 === 3 && S.bolts >= 20 && !q._retry && !q._betted;
    if (betTime) betPrompt(q); else render(q);
  }

  // ---------- movement layer hand-off ----------
  function walk(seg, then) {
    clearTimers();
    const p = $('panel'); p.innerHTML = ''; p.classList.add('hidden');
    WORLD.go(seg, () => {
      if (seg < 2) {
        const e = $('encounter'); $('encText').textContent = ['TERMINAL HACK!', 'CODE BREACH!', 'COMMAND LINK!'][Math.floor(Math.random() * 3)];
        e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); AU.sfx('laser');
        later(() => { e.classList.remove('on'); then(); const pp = $('panel'); pp.classList.remove('enter'); void pp.offsetWidth; pp.classList.add('enter'); }, 650);
      } else then();
    });
  }
  function goDanger(st) {
    S.danger = true; document.body.classList.add('danger');
    const pool = Object.values(ALL).filter((x) => !S.used.has(x.id) && !STAGE_IDS.has(x.id) && x.skill === st.rule).sort((a, b) => b.d - a.d);
    pool.slice(0, 2).forEach((x) => { S.used.add(x.id); S.queue.push(x); });
    toast('☢', 'DANGER ROUTE: double points!', '+' + Math.min(2, pool.length) + ' EXTRA-HARD TRANSMISSIONS', 'epic');
  }
  function betPrompt(q) {
    S.bet = 0; q._betted = true;
    const opts = [20, 50, 100].filter((v) => v < S.bolts);
    if (S.bolts <= 150) opts.push(S.bolts);
    panel(`<div class="thead"><span class="rec"></span> HIGH-STAKES TRANSMISSION</div>
      <div class="big" style="font-size:36px">Mr. Mudabbir bets this next one will trick you. 😏</div>
      <div class="bet"><div class="bt">Bet bolts on yourself? Win = double. Miss = lose the bet.<br><span style="color:var(--muted)">Skill: ${SKILL_LABEL[q.skill]}</span></div>
      <button class="betb no" data-b="0">No bet</button>${opts.map((v) => `<button class="betb" data-b="${v}">${v === S.bolts ? '🔥 ALL IN ' : ''}⚙ ${v}</button>`).join('')}</div>
      <div class="hintline">You have ⚙${S.bolts}. Bolts buy a second upgrade (⚙60) after each stage.</div>`);
    hoverSfx($('panel'));
    document.querySelectorAll('.betb').forEach((b) => (b.onclick = () => { S.bet = +b.dataset.b; AU.sfx(S.bet ? 'coin' : 'click'); render(q); }));
  }

  // ---------- render one item ----------
  function header(q) {
    const st = STAGES[S.stage];
    return `<div class="thead"><span class="rec"></span> ${st.key === 'boss' ? `<span class="atk">${ATTACK[q.kind === 'comma' || q.kind === 'join' ? 'review' : q.skill]}</span>` : 'TRANSMISSION #' + String(S.n + 1).padStart(2, '0')}
      <span class="chip ${q.skill}">${SKILL_LABEL[q.skill]}</span>${S.bet ? `<span class="chip" style="background:rgba(255,210,63,.2);color:var(--yellow)">BET ⚙${S.bet}</span>` : ''}
      <div class="pips">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= q.d ? 'on' : ''}"></i>`).join('')}</div></div>`;
  }
  const ATTACK = { purpose: '⚡ FAKE QUESTION BEAM', you: '🎭 NAME DISGUISE', parts: '🌀 SENTENCE SCRAMBLER', frag: '💣 FRAGMENT BOMB', review: '✂ SPLICE SPLITTER' };
  function render(q) {
    clearTimers();
    S.cur = q; S.busy = false; S.fixTries = 0; S.usedBank = false;
    let body = '';
    if (STAGES[S.stage].key === 'boss') FX.bossWindup();
    if (q.kind === 'comma') {
      body = `<div class="screen"><div class="splitrow cm" id="split"></div></div><div class="q">${q.q}</div><div class="hintline">Keys: ← → then Enter.</div>`;
    } else if (q.kind === 'split') {
      body = `<div class="screen"><div class="splitrow" id="split"></div></div><div class="q">${q.q}</div>
        <div class="legend"><span class="s">■ complete subject (WHO / WHAT)</span><span class="p">■ complete predicate (DID WHAT)</span></div><div class="hintline">A command? Its subject is hidden: use the pink (You) slot. Keys: ← → Enter.</div>`;
    } else {
      const mega = STAGES[S.stage].key === 'boss' ? 'style="border-color:#5a1a2e;color:#ffd6de;text-shadow:0 0 12px rgba(255,77,109,.4)"' : '';
      body = (q.sentence ? `<div class="screen" ${mega}><span id="tw"></span><span class="cursor" id="cur"></span></div>` : '') + `<div class="q">${q.q}</div>`;
      if (q.kind === 'choice') {
        body += `<div class="choices">${q.choices.map((c, i) => `<button class="choice ${q.long ? 'long' : ''}" data-i="${i}"><span class="key">${i + 1}</span><span>${esc(c.t)}</span>${c.pm ? `<span class="pm">${c.pm}</span>` : ''}</button>`).join('')}</div>`;
        if (S.scans > 0) body += `<div class="hintline"><button class="ghostbtn" id="scanBtn" style="height:46px">🥽 Scan (${S.scans} left)</button></div>`;
      } else {
        body += `<div class="typebox"><input id="tin" autocomplete="off" spellcheck="false" placeholder="${q.kind === 'fix' ? 'Type the whole repaired sentence...' : q.kind === 'join' ? 'Type the joined sentence...' : 'Type the subject...'}"><button class="go" id="send">SEND ▶</button></div><div class="msg" id="msg"></div><div class="bank" id="bank"></div>`;
      }
    }
    const glitchy = q.skill === 'you' || (STAGES[S.stage].key === 'boss' && q.skill === 'purpose' && q.ans === 'imperative');
    if (glitchy) body = `<div class="glitchbar" id="gbar">⚠ SQUAD GLITCHING · ${q.skill === 'you' ? 'decode WHO does the action to reboot them' : 'robots only obey real commands'}</div>` + body;
    panel(header(q) + body + '<div id="fbslot"></div>');
    hoverSfx($('panel'));
    if (q.sentence) typewrite(q.sentence);
    const gl = q.skill === 'you' || (STAGES[S.stage].key === 'boss' && q.skill === 'purpose' && q.ans === 'imperative');
    FX.glitch(gl); if (gl) AU.sfx('glitch');
    if (q.kind === 'choice') {
      document.querySelectorAll('.choice').forEach((b) => (b.onclick = () => pickChoice(q, +b.dataset.i, b)));
      if ($('scanBtn')) $('scanBtn').onclick = () => scan(q);
    } else if (q.kind === 'split' || q.kind === 'comma') buildSplit(q);
    else {
      const inp = $('tin'); setTimeout(() => inp.focus(), 50);
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); submitType(q); } else if (e.key.length === 1) AU.sfx('type'); });
      $('send').onclick = () => submitType(q);
    }
  }
  function typewrite(text) {
    const el = $('tw'); if (!el) return;
    let i = 0;
    const tick = () => { if (!document.body.contains(el) || el.dataset.done) return; i = Math.min(text.length, i + 2); el.textContent = text.slice(0, i); if (i % 6 === 0) AU.sfx('type'); if (i < text.length) later(tick, 16); else { el.dataset.done = '1'; const c = $('cur'); if (c) c.remove(); } };
    tick();
  }
  function finishType(q) { const el = $('tw'); if (el && q.sentence) { el.dataset.done = '1'; el.textContent = q.sentence; const c = $('cur'); if (c) c.remove(); } }

  function scan(q) {
    const wrong = [...document.querySelectorAll('.choice')].filter((b) => q.choices[+b.dataset.i].tag !== q.ans && !b.classList.contains('gone'));
    if (!wrong.length || S.scans <= 0) return;
    const b = rand(wrong); b.classList.add('gone'); b.disabled = true; S.scans--;
    AU.sfx('laser'); const r = b.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, [0x9b5cff, 0xffffff], 18);
    $('scanBtn').textContent = `🥽 Scan (${S.scans} left)`; if (!S.scans) $('scanBtn').disabled = true;
  }

  // ---------- split builder ----------
  function buildSplit(q) {
    const row = $('split');
    let h = `<button class="gap first" data-k="0">${q.kind === 'comma' ? 'NO COMMA' : '(You)'}</button>`;
    q.words.forEach((w, i) => { if (i > 0) h += `<button class="gap" data-k="${i}" aria-label="cut before ${esc(w)}"></button>`; h += `<span class="word" data-w="${i}">${esc(w)}</span>`; });
    row.innerHTML = h;
    S.kbGap = -1;
    row.querySelectorAll('.gap').forEach((g) => { g.onclick = () => cut(q, +g.dataset.k, g); g.addEventListener('mouseenter', () => AU.sfx('hover')); });
  }
  function cut(q, k, gapEl) {
    if (S.busy) return; S.busy = true;
    const r = gapEl.getBoundingClientRect();
    if (q.kind === 'comma') { FX.burst(r.left + r.width / 2, r.top + r.height / 2, S.ups.has('laser') ? [0xff5fa2, 0x3df5c4, 0xffd23f] : [0xffd23f, 0xffffff], 26); AU.sfx('coin'); }
    else { FX.laser(r.left + r.width / 2, r.top - 60, r.top + r.height / 2, S.ups.has('laser')); AU.sfx('laser'); }
    later(() => {
      const ok = k === q.k;
      paintSplit(q, k, ok);
      if (ok) onCorrect(q, { x: r.left, y: r.top });
      else onWrong(q, k);
    }, 260);
  }
  function splitHTML(q, k, showYou, bad) {
    if (q.kind === 'comma') {
      if (k === 0) return `<span class="nocomma ${bad ? 'bad' : ''}">NO COMMA</span>` + q.words.map((w) => `<span class="word">${esc(w)}</span>`).join(' ');
      return q.words.map((w, i) => `<span class="word">${esc(w)}${i === k - 1 ? `<span class="commadrop ${bad ? 'bad' : ''}">,</span>` : ''}</span>`).join(' ');
    }
    let h = '';
    if (k === 0) h += `<span class="ghostyou">(You)</span><span class="cutline ${bad ? 'bad' : ''}"></span>`;
    q.words.forEach((w, i) => { if (i === k && k > 0) h += `<span class="cutline ${bad ? 'bad' : ''}"></span>`; h += `<span class="word ${i < k ? 'subj' : 'pred'}">${esc(w)}</span> `; });
    return h;
  }
  function paintSplit(q, k, ok) { $('split').innerHTML = splitHTML(q, k, true, !ok); }

  // ---------- answer checks ----------
  function pickChoice(q, i, btn) {
    if (S.busy) return; S.busy = true;
    finishType(q);
    const c = q.choices[i];
    document.querySelectorAll('.choice').forEach((b) => (b.disabled = true));
    if (c.tag === q.ans) { btn.classList.add('right'); onCorrect(q, btn.getBoundingClientRect()); }
    else {
      btn.classList.add('wrongpick');
      const right = [...document.querySelectorAll('.choice')].find((b) => q.choices[+b.dataset.i].tag === q.ans);
      later(() => right && right.classList.add('right'), 500);
      onWrong(q, c);
    }
  }
  const clean = (s) => s.toLowerCase().replace(/[().,!?'"]/g, ' ').replace(/\s+/g, ' ').trim();
  function submitType(q) {
    if (S.busy) return;
    const raw = $('tin').value;
    if (!raw.trim()) { $('msg').textContent = 'Type your answer first.'; return; }
    finishType(q);
    if (q.kind === 'type') {
      S.busy = true; $('tin').disabled = true;
      const ok = q.acc.some((a) => clean(a) === clean(raw));
      if (ok) onCorrect(q, $('tin').getBoundingClientRect()); else onWrong(q, { typed: raw });
      return;
    }
    // fix / join: one free re-try with a coaching message; dictionary misses are free
    const res = q.kind === 'join' ? I.checkJoin(q.raw, raw) : I.checkFix(q.raw, raw);
    if (res.ok) {
      S.busy = true; $('tin').disabled = true;
      const shown = raw.trim().replace(/\s+/g, ' ').replace(/^[a-z]/, (c) => c.toUpperCase()) + (/[.!?]$/.test(raw.trim()) ? '' : '.');
      onCorrect(q, $('tin').getBoundingClientRect(), { typed: shown, tip: res.tip || res.msg, second: S.fixTries > 0 || S.usedBank });
    } else if (res.free) {
      AU.sfx('glitch'); flash('shake'); $('msg').textContent = '🤖 ' + res.msg; showBank(q); $('tin').focus();
    } else {
      S.fixTries++;
      if (S.fixTries === 1) { markFirst(q, false); AU.sfx('wrong'); flash('shake'); FX.wrong(); $('msg').textContent = '⚠ ' + res.msg + ' Try again!'; $('tin').focus(); }
      else { S.busy = true; $('tin').disabled = true; onWrong(q, { typed: raw, msg: res.msg }); }
    }
  }
  function showBank(q) {
    if (!q.raw || !q.raw.bank || $('bank').children.length) return;
    const r = q.raw, frag = r.s.replace(/[.!?]$/, '');
    const build = (b) => r.need === 'subj' ? b + ' ' + frag.charAt(0).toLowerCase() + frag.slice(1) + '.' : frag + (b.charAt(0) === ',' ? '' : ' ') + b + '.';
    $('bank').innerHTML = '<span>Word chips:</span>' + r.bank.map((b, i) => `<button class="chipb" data-i="${i}">${esc(b)}</button>`).join('');
    $('bank').querySelectorAll('.chipb').forEach((b) => { b.onclick = () => { S.usedBank = true; $('tin').value = build(r.bank[+b.dataset.i]); $('tin').focus(); AU.sfx('click'); }; b.addEventListener('mouseenter', () => AU.sfx('hover')); });
  }

  // ---------- scoring ----------
  function markFirst(q, ok) {
    if (q._counted) return; q._counted = true;
    S.n++; S.firstTotal++; S.stats[q.skill].first++;
    if (ok) { S.firstRight++; S.stats[q.skill].right++; }
    // the tutor-bot answers the same item
    const boss = STAGES[S.stage].key === 'boss';
    const tutHit = Math.random() < (boss ? 0.82 : 0.88) - (q.d >= 5 ? 0.08 : 0);
    S.lastTut = tutHit;
    if (tutHit) { S.tutStreak++; S.tutor += (boss ? 120 : 100) * (S.danger ? 2 : 1) * (S.tutStreak >= 9 ? 4 : S.tutStreak >= 6 ? 3 : S.tutStreak >= 3 ? 2 : 1); } else S.tutStreak = 0;
    if (S.tutor > S.score + 400 && Math.random() < 0.25) toast('🤖', 'Mr. Mudabbir: "Too slow, Commander!"', 'TUTOR-BOT IS AHEAD', 'tutor');
    else if (S.score > S.tutor && !S.passedTutor) { S.passedTutor = true; toast('🏁', 'You passed Mr. Mudabbir!', 'KEEP THE LEAD', 'legendary'); }
  }
  const PRAISE = {
    declarative: ['It tells a fact, so it gets a period. Clean sort.'],
    decQ: ['You checked what the sentence DOES: it tells. The trap did not fool you.'],
    interrogative: ['It really asks for an answer, and you saw it. Question mark earned.'],
    imperative: ['It gives an order, so the robots obey. You spotted the command.'],
    impQ: ['The tricky words in there did not fool you: it is still an order.'],
    exclamatory: ['Strong feeling, no real question: exclamatory. Nailed it.'],
    excQ: ['"What a" / "How" shouting, not asking. Sharp eye.'],
    youAddress: ['Name + comma = who is being TALKED TO. You saw right through it.'],
    youHidden: ['Hidden (You) located. The robots salute you!', 'Who must do it? (You). Decoded.'],
    youStated: ['The subject was WRITTEN this time and you noticed. Pro-level catch.'],
    partsYou: ['You trusted the hidden (You): the whole command is the predicate.'],
    parts: ['You kept every describing word with the subject. Clean cut!', 'Verb first, then cut. Textbook laser work.'],
    complete: ['Subject + predicate + complete thought: you checked all three.'],
    frag: ['You found exactly what was missing. Inspector-level work.'],
    fix: ['That repair would pass any inspector.', 'Subject + predicate + complete thought. Welded!'],
    review: ['Comma + FANBOYS, or a comma after the because-part: exactly right.', 'You counted the subject + verb sets first. That is how pros sort sentences.', 'Splice spotted, circuit saved.'],
    comma: ['Comma placed exactly where the two parts meet.', 'You checked: is the because-part first or last? Perfect call.'],
    join: ['Comma BEFORE the FANBOYS word, and the meaning fits. Welded!'],
  };
  function praiseKey(q) {
    if (q.skill === 'purpose') { const trick = /\b(when|whether|what|why|how|where|you)\b|^Parker,/i.test(q.sentence); return trick && q.ans !== 'interrogative' ? { imperative: 'impQ', exclamatory: 'excQ', declarative: 'decQ' }[q.ans] : q.ans; }
    if (q.skill === 'you') return !q.hidden ? 'youStated' : (q.choices ? q.choices.some((c) => c.tag === 'address') : /^(Please, )?[A-Z][\w.]*( [A-Z]\w*)?,/.test(q.sentence)) ? 'youAddress' : 'youHidden';
    if (q.skill === 'parts') return q.k === 0 ? 'partsYou' : 'parts';
    if (q.kind === 'fix') return 'fix';
    if (q.kind === 'comma' || q.kind === 'join') return q.kind;
    if (q.skill === 'frag') return q.ans === 'complete' ? 'complete' : 'frag';
    return 'review';
  }

  function onCorrect(q, rect, extra) {
    extra = extra || {};
    const first = !q._counted && !extra.second;
    markFirst(q, first);
    const boss = STAGES[S.stage].key === 'boss';
    S.streak = first ? S.streak + 1 : 0; S.best = Math.max(S.best, S.streak);
    const cap = S.ups.has('overclock') ? 4 : 3;
    const mult = Math.min(cap, S.streak >= 9 ? 4 : S.streak >= 6 ? 3 : S.streak >= 3 ? 2 : 1);
    let pts = first ? (boss ? 120 : 100) * mult : 40;
    if (first && (q.kind === 'split' || q.kind === 'comma') && S.ups.has('laser')) pts *= 2;
    if (first && S.danger) pts *= 2;
    if (S.ups.has('boots')) pts += 20;
    S.score += pts;
    let bolt = (S.danger ? 20 : 10) * (S.ups.has('aura') && S.streak >= 3 ? 1.5 : 1);
    let betMsg = '';
    if (S.bet) { if (first) { bolt += S.bet; betMsg = `Bet won: +⚙${S.bet * 2}!`; } else { S.bolts -= S.bet; betMsg = `Bet lost: -⚙${S.bet}`; } S.bet = 0; }
    S.bolts = Math.max(0, Math.round(S.bolts + bolt));
    window.PQ && window.PQ.correct();
    AU.sfx('correct'); flash('good');
    const cx = rect.left + (rect.width || 0) / 2, cy = rect.top || rect.y;
    FX.correct(cx, cy);
    floatPts('+' + pts + (mult > 1 ? ' x' + mult : ''), cx, cy, S.ups.has('aura') ? '#d08bff' : null);
    if (S.ups.has('aura') && S.streak >= 3) FX.auraPulse();
    if (q.skill === 'purpose' && $('tw')) $('tw').insertAdjacentHTML('afterend', `<span class="stamp">${q.ans.toUpperCase()}</span>`);
    if (q.skill === 'you' || (q.ans === 'imperative')) { FX.glitch(false); }
    if ($('gbar')) { $('gbar').classList.add('fixed'); $('gbar').textContent = '✔ SQUAD REBOOTED · subject decoded'; }
    if (q.ans === 'imperative' || (q.skill === 'you' && q.hidden)) later(() => FX.obey(), 350);
    if (boss) bossHit(S.streak >= 3);
    // feedback
    const showPraise = first && Math.random() < 0.45;
    const praise = showPraise ? `<p class="praise">★ ${esc(rand(PRAISE[praiseKey(q)]))}</p>` : '';
    const head = first ? (S.streak >= 3 ? `${S.streak} IN A ROW! 🔥` : rand(['CORRECT!', 'COMMAND ACCEPTED!', 'NAILED IT!', 'SYSTEMS GREEN!'])) : 'REPAIRED!';
    let detail = '';
    if (q.kind === 'fix' || q.kind === 'join') detail = `<p>Your sentence: <b>${esc(extra.typed)}</b></p>${extra.tip ? `<p style="color:var(--sky)">${esc(extra.tip)}</p>` : ''}`;
    else if (q.why) detail = `<p>${esc(q.why)}</p>`;
    else if (q.kind === 'split') detail = `<p>${esc(q.why)}</p>`;
    if ($('msg')) $('msg').textContent = '';
    $('fbslot').innerHTML = `<div class="fb good"><h3>✔ ${head} <span style="color:var(--yellow)">+${pts}</span></h3>${detail}${praise}${betMsg ? `<p class="praise">${betMsg}</p>` : ''}
      <div class="row">${tutLine(q)}<button class="go" id="nextBtn">NEXT ▶</button></div></div>`;
    if (q.kind === 'split' && q.why) { /* why already shown */ }
    $('nextBtn').onclick = advance; later(() => $('nextBtn') && $('nextBtn').focus({ preventScroll: true }), 120);
    later(() => $('nextBtn') && $('nextBtn').scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
    hud();
    // loot
    if (first) {
      S.rolfCount++;
      if (S.ups.has('rolf') && S.rolfCount % 4 === 0) later(() => { toast('🐱', 'Rolf-Bot found loot!', 'PURRRR', 'rare'); rollLoot(Math.random() < 0.2 ? 'epic' : 'rare'); }, 500);
      else later(() => rollLoot(), 350);
    }
    if (!boss) later(advance, 4200);
  }
  function tutLine(q) { return `<span class="tutline ${S.lastTut ? '' : 'miss'}">🤖 Mr. M ${q._counted && S.lastTut !== undefined ? (S.lastTut ? 'got it too' : 'MISSED this one!') : ''}</span>`; }
  function advance() { if (S.finished) return; clearTimers(); if (STAGES[S.stage].key === 'boss' && S.hp <= 0) { bossWin(); return; } S.idx++; nextItem(); }

  function trapText(q, picked) {
    if (q.skill === 'purpose') {
      const k = picked.tag + '>' + q.ans;
      const T = {
        'interrogative>declarative': 'It has a question-y word, but it TELLS something. Nobody has to answer, so no question mark.',
        'interrogative>exclamatory': '"How..." or "What a..." can start a SHOUT, not a question. Is anyone being asked to answer? No.',
        'interrogative>imperative': 'There is a question word inside, but the sentence ORDERS someone to do something (ask, tell...). Command!',
        'declarative>imperative': 'It starts with an action verb and tells someone to DO it. That is a command, even with a period.',
        'declarative>exclamatory': '"Wow / What a / How + describing word / Oh no" = a burst of feeling. That is exclamatory.',
        'declarative>interrogative': 'The verb jumps in front of the subject (Is the..., Can you..., Do you...) or a question word really asks. Question!',
        'imperative>declarative': 'Nobody is being ordered. It just TELLS. (A written "You" or a name with a comma does not make it a command.)',
        'imperative>interrogative': 'It is shaped like a question (Will you...? How does...?) so it is interrogative and ends with ?.',
        'imperative>exclamatory': 'It shouts a feeling but does not tell anyone to DO anything.',
        'exclamatory>imperative': 'Strong commands can end with !, but if it orders someone to DO something, it is imperative.',
        'exclamatory>declarative': 'Calm fact, no big-feeling words. Declarative.',
        'exclamatory>interrogative': 'It really asks for an answer: interrogative.',
      };
      return `You picked <b>${cap(picked.tag)}</b>. ${T[k] || ''}`;
    }
    if (q.skill === 'you') {
      if (picked.typed !== undefined) {
        const t = clean(picked.typed);
        const addr = q.sentence.match(/^(?:please,\s*)?([A-Z][\w.]*(?:\s[A-Z]\w*)?),/i);
        if (addr && clean(addr[1]) === t) return `You typed <b>${esc(picked.typed)}</b>. That is who is being TALKED TO (name + comma). Never the subject.`;
        if (q.hidden && clean(q.sentence).split(' ').includes(t.split(' ')[0])) return `You typed <b>${esc(picked.typed)}</b>. That word is in the sentence, but it does not DO the action. The doer is hidden.`;
        return `You typed <b>${esc(picked.typed)}</b>. Ask: who does the action?`;
      }
      const T = {
        address: `<b>${esc(picked.t)}</b> is who is being TALKED TO (name + comma). That is never the subject. The subject is hidden: (You).`,
        please: `<b>${esc(picked.t)}</b> is just a helper word. It does not do the action.`,
        when: `<b>${esc(picked.t)}</b> is part of a WHEN phrase. It does not do the action.`,
        object: `<b>${esc(picked.t)}</b> RECEIVES the action. The subject is who DOES it.`,
        verb: `<b>${esc(picked.t)}</b> is the action word (verb). The subject is who does that action.`,
        none: 'Every sentence has a subject! In a command it is hidden: (You).',
        you: 'This one is not a command. It TELLS what someone does, and that someone is written right in the sentence.',
        stated: 'That word is the one being spoken to or written in, but here the command still hides its subject.',
      };
      return T[picked.tag] || '';
    }
    if (q.skill === 'parts') {
      const k = picked; const w = q.words;
      if (q.k === 0) return k === 0 ? '' : `You cut after <b>${esc(w.slice(0, k).join(' '))}</b>. But this is a command: it starts with an action (or a name being spoken to). The subject is hidden (You), so the whole sentence is the predicate.`;
      if (k === 0) return 'The (You) slot is only for commands. This sentence names its own subject.';
      if (k < q.k) return `You cut too early. <b>${esc(w.slice(k, q.k).join(' '))}</b> still describes the subject. Keep ALL the describing words with it.`;
      return `You cut after the verb. <b>${esc(w[q.k])}</b> is the action, and the action starts the predicate.`;
    }
    if (q.kind === 'comma') {
      const w = q.words, k = picked;
      if (q.k === 0) return `You put a comma before <b>${esc(w[k])}</b>. ${k > 0 && /^(and|but|so|or|yet)$/i.test(w[k]) ? 'Is there a NEW subject after it? No, so it is not two sentences.' : 'The because/when part comes LAST here.'} No comma needed.`;
      if (k === 0) return `This one NEEDS a comma. ${/^(and|but|so|or|yet|for|nor)$/i.test(w[q.k]) ? 'Two full sentences are joined by a FANBOYS word.' : `The "${esc(w[0])}" part comes FIRST, so a comma goes where it ends.`}`;
      return `The comma goes after <b>${esc(w[q.k - 1])}</b>, not after <b>${esc(w[k - 1])}</b>. ${/^(and|but|so|or|yet|for|nor)$/i.test(w[q.k]) ? 'It goes right BEFORE the FANBOYS word.' : 'It goes right where the because-part ENDS.'}`;
    }
    if (q.kind === 'join') return `Your sentence: <b>${esc(picked.typed)}</b>. ${esc(picked.msg || '')}`;
    if (q.skill === 'review' && q.choices && q.choices[0].tag === 'simple') {
      const T = { simple: 'Count the subject + verb SETS. One subject doing two things is still simple.', compound: 'Look for two full sentences joined by comma + FANBOYS.', complex: 'Look for a because / when / if / although / unless part that cannot stand alone.', broken: 'Two full sentences with only a comma (splice) or nothing at all (run-on) are broken.' };
      return `You picked <b>${esc(picked.t)}</b>. ${T[q.ans]}`;
    }
    if (q.skill === 'frag') {
      if (picked.typed !== undefined) return `Your sentence: <b>${esc(picked.typed)}</b>. ${esc(picked.msg || '')}`;
      const fw = q.sentence.split(' ')[0];
      if (q.ans === 'complete') return 'It has a subject and a predicate and a complete thought. (A command\'s subject is the hidden (You), so even one word can be complete!)';
      if (picked.tag === 'complete') return { subj: 'Ask WHO did it? The sentence never says. No subject = fragment.', pred: 'It names WHO, but they never DO anything. No predicate = fragment.', dep: `"${esc(fw)}..." starts a thought and never finishes it.` }[q.ans];
      return { subj: 'It starts with a verb. Nobody is doing the action: missing subject.', pred: 'There is a WHO but no action verb: missing predicate.', dep: `It has a subject and verb, but "${esc(fw)}" makes you wait for the rest: unfinished thought.` }[q.ans];
    }
    return 'Look for two full sentences. Joining them needs a comma + FANBOYS; a because-part first needs a comma after it.';
  }
  function fixHTML(q) {
    if (q.skill === 'purpose') return `<div class="fix"><b>Fix:</b> <span style="font-family:var(--mono)">${esc(q.sentence)}</span> → <b>${cap(q.ans)}</b><br>${esc(q.why)}</div>`;
    if (q.kind === 'comma') return `<div class="fix"><b>Fix:</b><div class="splitrow" style="padding:4px 0">${splitHTML(q, q.k, true, false)}</div>${esc(q.why)}</div>`;
    if (q.kind === 'join') return `<div class="fix"><b>One good weld:</b> <span style="font-family:var(--mono)">${esc(q.ex)}</span><br>Sentence 1 <b>,</b> FANBOYS word sentence 2. The comma goes BEFORE the FANBOYS word, and the word must fit the meaning.</div>`;
    if (q.kind === 'split') return `<div class="fix"><b>Fix:</b><div class="splitrow" style="padding:4px 0">${splitHTML(q, q.k, true, false)}</div>${esc(q.why)}</div>`;
    if (q.kind === 'fix') return `<div class="fix"><b>One good repair:</b> <span style="font-family:var(--mono)">${esc(q.ex)}</span><br>${{ subj: 'Add WHO did it in front.', pred: 'Add what the subject DID after it.', dep: 'Keep the because/when part, add a comma, then a full sentence (who + did what).' }[q.need]}</div>`;
    if (q.skill === 'you') return `<div class="fix"><b>Fix:</b> Subject = <b>${esc(q.ansText === 'you' ? '(You)' : q.ansText)}</b>. ${esc(q.why)}</div>`;
    return `<div class="fix"><b>Fix:</b> ${esc(q.why)}</div>`;
  }
  function onWrong(q, picked) {
    markFirst(q, false);
    S.streak = 0;
    const boss = STAGES[S.stage].key === 'boss';
    let betMsg = '';
    if (S.bet) { S.bolts = Math.max(0, S.bolts - S.bet); betMsg = `<p style="color:var(--muted)">Bet lost: -⚙${S.bet}. Mr. Mudabbir smirks.</p>`; S.bet = 0; }
    AU.sfx('wrong'); flash('shake'); FX.wrong();
    if (boss) bossZap();
    const rk = q.skill;
    if ($('msg')) $('msg').textContent = '';
    const ch = document.querySelector('.choices'); if (ch) ch.classList.add('answered');
    $('panel').querySelectorAll('.legend, .hintline').forEach((e) => e.remove());
    $('fbslot').innerHTML = `<div class="fb bad"><h3>⚠ GLITCH! Let's debug it.</h3><p class="trap">${trapText(q, picked)}</p>${fixHTML(q)}${ruleCard(rk, true)}${betMsg}
      <div class="row"><span style="color:var(--muted)">A fresh one like this is coming soon.</span>${tutLine(q)}<button class="go orange" id="nextBtn">GOT IT ▶</button></div></div>`;
    $('nextBtn').onclick = advance;
    later(() => { $('nextBtn').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); $('nextBtn').focus({ preventScroll: true }); }, 50);
    scheduleRetry(q);
    hud();
  }
  function scheduleRetry(q) {
    const boss = STAGES[S.stage].key === 'boss';
    if (!boss && S.retries >= 5) return;
    const sameAns = (x) => (q.kind === 'choice' && (q.skill === 'purpose' || q.skill === 'frag' || q.skill === 'review')) ? x.ans === q.ans : q.skill === 'you' ? x.hidden === q.hidden : (q.kind === 'split' || q.kind === 'comma') ? (x.k === 0) === (q.k === 0) : q.kind === 'fix' ? x.need === q.need : true;
    const pool = Object.values(ALL).filter((x) => !S.used.has(x.id) && !STAGE_IDS.has(x.id) && x.skill === q.skill && x.kind === q.kind);
    let pick = pool.filter(sameAns); if (!pick.length) pick = pool;
    pick.sort((a, b) => Math.abs(a.d - q.d) - Math.abs(b.d - q.d));
    let r = pick[0];
    if (!r) { if (!boss) return; r = q; } // the Mega-Bot fires the same attack again
    S.used.add(r.id); S.retries++;
    r._retry = true; if (r === q) { r._counted = true; }
    S.queue.splice(Math.min(S.idx + 3, S.queue.length), 0, r);
  }

  // ================= STAGE CLEAR + UPGRADES =================
  function stageClear() {
    const st = STAGES[S.stage];
    const s = S.stats[st.rule];
    FX.confetti(); AU.sfx('win'); FX.glitch(false);
    const avail = Object.keys(UPGRADES).filter((k) => !S.ups.has(k));
    const offer = []; while (offer.length < 3 && avail.length) offer.push(avail.splice(Math.floor(Math.random() * avail.length), 1)[0]);
    document.body.classList.remove('danger');
    const PRICE = 60; let picked = false;
    panel(`<div class="stagetitle">STAGE ${S.stage + 1} CLEARED${S.danger ? ' · ☢ DANGER ROUTE SURVIVED' : ''}</div><div class="big">${esc(st.name)} is running smooth! 🤖✨</div>
      <div class="mrow box"><span>${RULES[st.rule].title}</span><span class="stars">${stars(s)}</span></div>
      <div class="q" style="margin-top:16px" id="upQ">Pick ONE free upgrade for your squad:</div>
      <div class="ups">${offer.map((k) => `<button class="up" data-k="${k}"><span class="ic">${UPGRADES[k][0]}</span><span class="nm">${UPGRADES[k][1]}</span><span class="ds">${UPGRADES[k][2]}</span><span class="price">⚙ ${PRICE}</span></button>`).join('')}</div>
      <div class="introbtns"><button class="go" id="contBtn" style="display:none">NEXT STAGE ▶</button></div>`);
    hoverSfx($('panel'));
    const install = (k) => {
      S.ups.add(k); AU.sfx('powerup');
      if (k === 'shield') S.shieldLeft = 2;
      document.body.classList.add('up-' + k);
      FX.equip(k);
      toast(UPGRADES[k][0], UPGRADES[k][1] + ' installed!', 'UPGRADE', 'epic');
      hud();
    };
    $('contBtn').onclick = () => runStage(S.stage + 1);
    document.querySelectorAll('.up').forEach((b) => (b.onclick = () => {
      const k = b.dataset.k;
      if (!picked) {
        picked = true; install(k); b.classList.add('taken'); b.disabled = true;
        if (S.bolts >= PRICE) {
          $('upQ').innerHTML = `Installed! Want a SECOND one? Spend <b style="color:var(--yellow)">⚙${PRICE}</b> of your ⚙${S.bolts} bolts, or move on.`;
          document.querySelector('.ups').classList.add('shop'); $('contBtn').style.display = ''; $('contBtn').focus({ preventScroll: true });
        } else runStage(S.stage + 1);
      } else { S.bolts -= PRICE; AU.sfx('coin'); install(k); runStage(S.stage + 1); }
    }));
    if (S.stage === 1 && !S.secret) later(() => toast('🎵', 'Hmm... a crate is humming a tune.', 'CURIOUS COMMANDERS POKE AROUND', 'rare'), 1800);
  }
  function ratio(s) { return s.first ? s.right / s.first : 0; }
  function starN(s) { const r = ratio(s); const n = !s.first ? 0 : r >= 0.9 ? 3 : r >= 0.7 ? 2 : r >= 0.4 ? 1 : 0; return s.first < 3 ? Math.min(n, 1) : n; }
  function stars(s) { const n = starN(s); return [0, 1, 2].map((i) => `<span class="${i < n ? '' : 'off'}">★</span>`).join(''); }
  const mastered = (k) => S.stats[k].first >= 3 && ratio(S.stats[k]) >= 0.75;

  // ================= BOSS =================
  function bossIntro() {
    S.hpMax = S.hp = STAGES[BOSS_I].ids.length; S.bat = 3;
    AU.music('boss'); FX.bossEnter(); AU.sfx('stomp');
    $('bossbar').classList.add('on'); bossBar();
    if (S.shieldLeft) FX.shield(true);
    panel(`<div class="stagetitle" style="color:var(--red)">FINAL STAGE · BOSS</div><div class="big">The MEGA-BOT has hacked the factory!</div>
      <div class="megaquote">"I AM MEGA-BOT. I HIDE SUBJECTS BEHIND NAMES. I FAKE QUESTIONS. I SPLICE SENTENCES. YOUR ROBOTS WILL NEVER DECODE ME."</div>
      <div class="atklist"><span>⚡ Fake Question Beam</span><span>🎭 Name Disguise</span><span>🌀 Sentence Scrambler</span><span>💣 Fragment Bomb</span><span>✂ Splice Splitter</span></div>
      <p style="font-size:21px;margin:8px 0">Every right answer zaps the Mega-Bot. Every miss drains a 🔋 battery. <b style="color:var(--red)">Lose all 3 and the Mega-Bot steals ⚙30 bolts and HEALS +2.</b> At half health it goes into OVERDRIVE.</p>
      <div class="introbtns"><button class="go red" id="fight">⚡ SEND IT HOME ▶</button></div>`);
    hoverSfx($('panel'));
    $('fight').onclick = () => nextItem(); $('fight').focus();
    hud();
  }
  function bossBar() {
    $('bossHp').style.width = Math.max(0, (S.hp / S.hpMax) * 100) + '%';
    $('bat').innerHTML = '<span class="bats">' + [0, 1, 2].map((i) => `<i class="${i < S.bat ? 'on' : ''}"></i>`).join('') + '</span>' + (S.shieldLeft ? ' 🛡️x' + S.shieldLeft : '') + `<div class="hpn">${Math.max(0, S.hp)} / ${S.hpMax} HP${S.raged ? ' · <b style="color:var(--orange)">OVERDRIVE</b>' : ''}</div>`;
  }
  function bossHit(big) {
    S.hp--; FX.bossHit(big); AU.sfx('bossHit'); bossBar();
    const m = FX.megaPos(); floatPts(big ? 'CRIT!' : 'ZAP!', m.x, m.y, big ? '#ff8a1f' : '#3df5c4');
    if (!S.raged && S.hp > 0 && S.hp <= S.hpMax / 2) { S.raged = true; later(() => { FX.bossRage(); AU.sfx('stomp'); toast('🔥', 'MEGA-BOT OVERDRIVE!', 'HALF HEALTH · IT IS ANGRY NOW', 'tutor'); bossBar(); }, 700); }
    if (S.hp <= 0) later(() => bossWin(), 1300); else later(advance, 2600);
  }
  function bossZap() {
    later(() => { FX.bossAttack(); AU.sfx('zap'); }, 200);
    if (S.shieldLeft > 0) { S.shieldLeft--; FX.shield(S.shieldLeft > 0, true); toast('🛡️', 'Shield blocked the zap!', 'SHIELD CORE', 'rare'); }
    else {
      S.bat--;
      if (S.bat <= 0) {
        S.bat = 3; S.heals++;
        const lost = Math.min(30, S.bolts); S.bolts -= lost;
        S.hp = Math.min(S.hpMax, S.hp + 2);
        const extra = Object.values(ALL).filter((x) => !S.used.has(x.id) && !STAGE_IDS.has(x.id) && x.d >= 4).sort((a, b) => b.d - a.d).slice(0, 2);
        extra.forEach((x) => { S.used.add(x.id); x._retry = true; S.queue.push(x); });
        later(() => { FX.bossHeal(); toast('🔋', 'MEGA-BOT stole power! +2 HP', '-⚙' + lost + ' · BACKUP BATTERIES ONLINE', 'tutor'); }, 500);
      }
    }
    bossBar();
  }
  function bossWin() {
    if (S.finished) return; S.finished = true; clearTimers();
    S.hp = 0; bossBar();
    FX.bossDefeat(); FX.shield(false); AU.sfx('win'); AU.music('calm');
    panel(`<div class="stagetitle" style="color:var(--mint)">BOSS DEFEATED</div><div class="big">MEGA-BOT SENT HOME! 🏠</div>
      <div class="megaquote" style="border-color:var(--mint);color:#bff8ea;background:#06201a">"...(You) WIN, COMMANDER. REBOOTING INTO FRIENDLY MODE. BEEP."</div>`);
    setTimeout(() => { $('bossbar').classList.remove('on'); results(); }, 3200);
  }

  // ================= RESULTS + PROGRESS =================
  function results() {
    const acc = S.firstTotal ? S.firstRight / S.firstTotal : 0;
    const beat = S.score > S.tutor;
    const rm = RULE_ORDER.filter(mastered).length;
    const starsN = rm >= 4 && beat ? 3 : rm >= 3 ? 2 : 1; // stars follow rules mastered, so the two never disagree
    const save = { done: true, stars: starsN, score: S.score, rulesMastered: rm, rulesTotal: RULE_ORDER.length, secret: S.secret, ts: Date.now() };
    try { localStorage.setItem('pq10:' + GAME_ID, JSON.stringify(save)); } catch (e) {}
    try { window.parent && window.parent.postMessage({ pq10: 'done', game: GAME_ID }, '*'); } catch (e) {}
    FX.confetti(); AU.sfx('win');
    const byTier = ['legendary', 'epic', 'rare', 'common'].map((t) => [t, S.loot.filter((l) => l.tier === t)]).filter(([, l]) => l.length);
    panel(`<div class="results"><h1>FACTORY SAVED!</h1>
      <div class="bigstars">${[0, 1, 2].map((i) => `<span style="animation-delay:${0.3 + i * 0.35}s;${i < starsN ? '' : 'opacity:.18'}">★</span>`).join('')}</div>
      <div class="box" style="text-align:center"><div class="verdict" style="color:${beat ? 'var(--mint)' : '#c9a6ff'}">${beat ? `🏆 You beat Mr. Mudabbir by ${(S.score - S.tutor).toLocaleString()} points!` : `Mr. Mudabbir wins by ${(S.tutor - S.score).toLocaleString()}. Rematch?`}</div>
        <div style="color:var(--muted);margin-top:6px">You ${S.score.toLocaleString()} · Tutor-Bot ${S.tutor.toLocaleString()} · First-try ${S.firstRight}/${S.firstTotal} (${Math.round(acc * 100)}%) · Best streak ${S.best}</div>
        <div style="color:var(--muted);font-size:20px">${starsN === 3 ? '3 stars: 4+ rules mastered AND Mr. M beaten.' : starsN === 2 ? 'Master 4 rules and beat Mr. M for 3 stars.' : 'Master 3 rules for 2 stars.'}</div></div>
      <div class="introbtns" style="margin:12px 0 0;justify-content:center"><button class="ghostbtn" id="again">↻ Play again</button><a class="go" href="../index.html" style="display:inline-flex;align-items:center;text-decoration:none;height:56px">◀ Back to Quest Map</a></div>
      <div class="rgrid2">
        <div class="box"><h4>RULES MASTERED: ${rm}/${RULE_ORDER.length}</h4>${RULE_ORDER.map((k) => `<div class="mrow" style="font-size:20px;margin:2px 0"><span>${mastered(k) ? '✅' : '🔧'} ${SHORT_RULE[k]}</span><span class="stars">${stars(S.stats[k])}</span></div>`).join('')}</div>
        <div class="box"><h4>LOOT: ${S.loot.length} ITEMS</h4><div class="lootshelf">${byTier.flatMap(([t, l]) => l.map((x) => ({ t, x }))).slice(0, 4).map(({ t, x }) => `<span class="lootitem ${t}">${x.ic} ${esc(x.name)}</span>`).join('') || '<span style="color:var(--muted)">No loot this time</span>'}${S.loot.length > 4 ? `<span class="lootitem">+${S.loot.length - 4} more</span>` : ''}</div></div>
        <div class="box"><h4>SECRET</h4>${S.secret ? '🕺 You found the dancing robot behind the crate! <b style="color:var(--legendary)">Disco Core</b> (legendary)' : '🎵 One crate in this factory hums a tune... Something is hiding back there.'}</div>
        <div class="box"><h4>UPGRADES · ⚙ ${S.bolts} BOLTS</h4>${[...S.ups].map((k) => UPGRADES[k][0] + ' ' + UPGRADES[k][1]).join(' · ') || 'None'}</div>
      </div>
      </div>`);
    hoverSfx($('panel'));
    $('again').onclick = () => location.reload();
    S.stage = STAGES.length; hud();
  }

  // ================= RULE BOOK =================
  function openBook() {
    AU.sfx('card');
    const all = RULE_ORDER;
    $('modal').innerHTML = `<div class="mrow"><h2>📘 Rule Book</h2><button class="ghostbtn" id="closeBook">Close ✕</button></div>
      ${all.map((k) => S.earned.has(k) ? `<div>${ruleCard(k)}<div class="mrow" style="margin:6px 4px 14px;font-size:20px;color:var(--muted)"><span>First-try: ${S.stats[k].right}/${S.stats[k].first}${mastered(k) ? ' · <b style="color:var(--mint)">MASTERED</b>' : ''}</span><span class="stars">${stars(S.stats[k])}</span></div></div>` : `<div class="rulecard locked" style="margin-bottom:14px"><div class="rt">🔒 LOCKED CARD</div><div class="rb">Reach the next stage to unlock this rule.</div></div>`).join('')}
      <h2 style="font-size:26px;margin-top:10px">🎒 Loot (${S.loot.length})</h2><div class="lootshelf">${S.loot.map((x) => `<span class="lootitem ${x.tier}">${x.ic} ${esc(x.name)}</span>`).join('') || '<span style="color:var(--muted)">Answer right to earn drops.</span>'}</div>
      <h2 style="font-size:26px;margin-top:16px">🔍 Secret</h2><div style="font-size:20px">${S.secret ? '🕺 Disco Core found!' : '??? (curious commanders poke around the factory)'}</div>`;
    $('modalWrap').classList.remove('hidden');
    $('closeBook').onclick = closeBook; hoverSfx($('modal'));
  }
  function closeBook() { $('modalWrap').classList.add('hidden'); }
  $('modalWrap').addEventListener('click', (e) => { if (e.target === $('modalWrap')) closeBook(); });
  $('bookBtn').onclick = openBook;
  $('muteBtn').onclick = () => { AU.unlock(); const m = AU.toggleMute(); $('muteBtn').textContent = m ? '🔇' : '🔊'; };
  $('muteBtn').textContent = AU.isMuted() ? '🔇' : '🔊';
  hoverSfx($('hud'));

  // ================= SECRET =================
  FX.onSecret = () => {
    if (S.secret) return; S.secret = true;
    giveLoot('legendary', ['🕺', 'SECRET! Disco Core']);
    S.score += 500; floatPts('+500 SECRET', window.innerWidth - 200, window.innerHeight - 260, '#ffc23d'); hud();
  };

  // ================= TITLE =================
  const errs = ['ERROR: WHO IS "YOU"?', 'GLITCH: SUBJECT NOT FOUND', 'COMMAND? QUESTION? ?!?!', 'SYSTEM NEEDS A COMMANDER...'];
  let ei = 0; const errT = setInterval(() => { const e = $('errLine'); if (!e || S.started) return clearInterval(errT); e.textContent = errs[ei++ % errs.length]; }, 1300);
  $('errLine').textContent = errs[0];
  function start(toBoss) {
    if (S.started) return; S.started = true;
    AU.unlock(); AU.music('calm'); AU.sfx('boot');
    $('titleScreen').classList.add('hidden');
    FX.correct && FX.correct(window.innerWidth / 2, 300);
    if (toBoss) { RULE_ORDER.forEach((r) => S.earned.add(r)); runStage(BOSS_I); }
    else runStage(0);
  }
  $('startBtn').onclick = () => start(false);
  $('startBtn').addEventListener('mouseenter', () => { AU.unlock(); AU.sfx('hover'); });
  try { if (localStorage.getItem('pq10:' + GAME_ID)) $('skipIntro').checked = true; } catch (e) {}
  setTimeout(() => FX.glitch && FX.glitch(true), 600);

  // ================= KEYBOARD =================
  document.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') return;
    const k = e.key;
    if (!$('modalWrap').classList.contains('hidden')) { if (k === 'Escape' || k === 'b' || k === 'B') closeBook(); return; }
    if (!$('titleScreen').classList.contains('hidden')) { if (k === 'Enter') { e.preventDefault(); start(false); } return; }
    if (k === 'b' || k === 'B') { openBook(); return; }
    if (k === 'm' || k === 'M') { $('muteBtn').click(); return; }
    if (window.WORLD && WORLD.active) return; // movement keys belong to the world
    if (/^[1-4]$/.test(k)) { const b = document.querySelector(`.choice[data-i="${+k - 1}"]`); if (b && !b.disabled) b.click(); return; }
    const gaps = [...document.querySelectorAll('#split .gap')];
    if (gaps.length && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      e.preventDefault(); S.kbGap = Math.max(0, Math.min(gaps.length - 1, S.kbGap + (k === 'ArrowRight' ? 1 : -1)));
      gaps.forEach((g, i) => g.classList.toggle('kb', i === S.kbGap)); AU.sfx('hover'); return;
    }
    if (k === 'Enter') {
      if (gaps.length && S.kbGap >= 0) { e.preventDefault(); gaps[S.kbGap].click(); return; }
      const nb = $('nextBtn') || $('startSt') || $('fight');
      if (nb && nb.offsetParent) { e.preventDefault(); nb.click(); }
    }
  });

  // ================= WORLD HOOKS =================
  if (window.WORLD && WORLD.init) WORLD.init({
    isPaused: () => !$('modalWrap').classList.contains('hidden'),
    onReward: (b, pts) => { S.bolts += b; S.score += pts; hud(); },
    onSecret: () => FX.onSecret && FX.onSecret(),
    onRace: (won) => {
      if (won) { S.bolts += 15; S.score += 100; toast('🏁', 'You beat Mr. M to it! +100', '+⚙15 SPRINT BONUS', 'epic'); AU.sfx('coin'); }
      else { S.tutor += 100; toast('🛴', 'Mr. M got there first (+100 to him)', 'GRAB CORES FASTER NEXT TIME', 'tutor'); }
      hud();
    },
    onShow: () => { try { window.__rcGame && window.__rcGame.loop.sleep(); } catch (e) {} },
    onHide: () => { try { window.__rcGame && window.__rcGame.loop.wake(); } catch (e) {} },
  });

  // ================= QA HOOK =================
  window.__pq10 = {
    gameId: GAME_ID,
    items: Object.values(ALL).map((q) => {
      if (q.kind === 'split') return { id: q.id, skill: q.skill, prompt: 'Split into complete subject | complete predicate: ' + q.words.join(' '), answer: q.k === 0 ? '(You) | ' + q.words.join(' ') : q.words.slice(0, q.k).join(' ') + ' | ' + q.words.slice(q.k).join(' ') };
      if (q.kind === 'fix') return { id: q.id, skill: q.skill, prompt: 'Repair the fragment into a complete sentence: ' + q.sentence, answer: q.ex };
      if (q.kind === 'join') return { id: q.id, skill: q.skill, prompt: 'Join into one sentence with a comma + FANBOYS word: ' + q.sentence, answer: q.ex };
      if (q.kind === 'comma') return { id: q.id, skill: q.skill, prompt: 'Where does the comma go (or no comma)? ' + q.words.join(' '), answer: q.k === 0 ? 'No comma' : q.words.slice(0, q.k).join(' ') + ', ' + q.words.slice(q.k).join(' ') };
      if (q.kind === 'type') return { id: q.id, skill: q.skill, prompt: 'Type the subject: ' + q.sentence, answer: q.ansText };
      const plainQ = q.q.replace(/<[^>]+>/g, '');
      const ansC = q.choices.find((c) => c.tag === q.ans);
      return { id: q.id, skill: q.skill, prompt: (q.sentence ? q.sentence + ' | ' : '') + plainQ, answer: ansC.t, choices: q.choices.map((c) => c.t) };
    }),
    debugSkip: () => { closeBook(); if (window.WORLD && WORLD.active) WORLD.hide(); if (!S.started) start(true); else { S.finished = false; runStage(BOSS_I); } },
    debugWarp: () => window.WORLD && WORLD.debugWarp(),
    state: S,
  };
})();
