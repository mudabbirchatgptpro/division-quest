/* Shared mastery stream. One question stream and one mastery record for every game on this site.
   Whichever game is open, the next question comes from here, and every answer updates the same record
   (localStorage, shared by all pages on this origin). Classic script: load before pq-beat.js.
   Skills today: 7 lands (Social Studies Unit 1 Lesson 3) + decimal division 6-1..6-4 + whole-number division.
   Math answers are computed with integer arithmetic, never typed by hand. */
(function (root) {
  'use strict';
  var KEY = 'pqs:v1', NEED = 3;

  // ---------- helpers ----------
  function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(a) { return a[ri(0, a.length - 1)]; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = ri(0, i), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // integer n with p decimal places -> "12.05" (trailing zeros trimmed)
  function dec(n, p) { var s = String(n); while (s.length <= p) s = '0' + s; var w = p ? s.slice(0, s.length - p) : s, f = p ? s.slice(s.length - p).replace(/0+$/, '') : ''; return w + (f ? '.' + f : ''); }
  function comma(s) { var x = String(s).split('.'); return x[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (x[1] !== undefined ? '.' + x[1] : ''); }
  // long division of a decimal string by a whole number: quotient string + the steps a student writes
  function longDiv(dividend, divisor) {
    var parts = String(dividend).split('.'), ip = parts[0], fp = parts[1] || '';
    var digs = (ip + fp).split('').map(Number), pointAt = ip.length;
    var rem = 0, q = '', i = 0, started = false, extra = 0, steps = [];
    while (i < digs.length || (rem !== 0 && extra < 5)) {
      var ann = i >= digs.length, d = ann ? 0 : digs[i]; if (ann) extra++;
      if (i === pointAt) q += '.';
      var cur = rem * 10 + d, qd = Math.floor(cur / divisor), nr = cur - qd * divisor;
      q += qd;
      if (qd > 0) steps.push((ann ? 'Add a 0: ' : '') + cur + ' ÷ ' + divisor + ' = <b>' + qd + '</b> (' + qd * divisor + ')' + (nr ? ', left ' + nr : ''));
      else if (started || i >= pointAt - 1) steps.push((ann ? 'Add a 0: ' : '') + cur + ' ÷ ' + divisor + ' = <b>0</b>, so write 0');
      if (qd > 0) started = true;
      rem = nr; i++;
    }
    q = q.replace(/^0+(?=\d)/, '');
    return { q: q, exact: rem === 0, why: steps.join('<br>') + (q.indexOf('.') >= 0 ? '<br>Decimal point goes straight up: <b>' + q + '</b>' : '<br>Answer: <b>' + comma(q) + '</b>') };
  }
  function parseNum(txt) {
    var s = String(txt || '').trim().toLowerCase().replace(/[$,\s]/g, '');
    return /^(\d+\.?\d*|\.\d+)$/.test(s) ? s : null;
  }
  function numEq(a, b) { return Math.abs(Number(a) - Number(b)) < 1e-9; }
  function digitsOf(s) { s = String(s); if (s.indexOf('.') >= 0) s = s.replace(/0+$/, ''); return s.replace('.', '').replace(/^0+/, ''); }
  function range(a) {
    if (a < 1) return 'The answer is less than 1.';
    if (a < 10) return 'The answer is between ' + Math.floor(a) + ' and ' + (Math.floor(a) + 1) + '.';
    var p = Math.pow(10, Math.floor(Math.log10(a))), lo = Math.floor(a / p) * p; return 'The answer is between ' + lo + ' and ' + (lo + p) + '.';
  }
  // shown after a first wrong typed answer; never contains the answer
  function hint(item, v) {
    var a = Number(item.a);
    if (!numEq(v, item.a) && digitsOf(v) === digitsOf(item.a)) return 'Your digits are right, but the decimal point is in the wrong place. ' + range(a);
    if (item.skill === 's1') return 'Count the zeros in the divisor. Move the decimal point that many places LEFT.';
    return 'Not yet. ' + range(a) + ' Check each subtract step on paper.';
  }

  // ---------- social studies content ----------
  var LAND = {
    nw: { n: 'Northwest Coast', clue: 'It rains most days. The trees are giant and the rivers are full of salmon.', near: ['se', 'ew', 'pl'] },
    pl: { n: 'Plateau', clue: 'High land between mountain ranges, far from the ocean. Winters are freezing and people dig wild roots.', near: ['ci', 'gp', 'nw'] },
    ci: { n: 'California-Intermountain', clue: 'A long ocean coast with giant redwood trees, plus dry basin land with grasses.', near: ['pl', 'sw', 'nw'] },
    sw: { n: 'Southwest', clue: 'Hot, dry desert with few trees. People farm cotton and build with sun-dried clay.', near: ['ci', 'gp', 'se'] },
    gp: { n: 'Great Plains', clue: 'Almost no trees. Just grass to the horizon and thundering herds.', near: ['sw', 'ew', 'pl'] },
    ew: { n: 'Eastern Woodlands', clue: 'Thick forests, many lakes and snowy winters. Deer live in the woods.', near: ['se', 'gp', 'nw'] },
    se: { n: 'Southeast', clue: 'Hot, sticky and swampy, with palm and cypress trees.', near: ['ew', 'nw', 'sw'] }
  };
  var CAT = { h: 'home', c: 'piece of clothing', t: 'tool' };
  var ART = {
    nw: { h: ['wood house with cedar totem poles', 'CEDAR trees grow huge on the rainy Northwest Coast.'], c: ['waterproof cedar-bark cape', 'CEDAR again, and waterproof for all that rain: Northwest Coast.'], t: ['cedar-bark fish trap', 'CEDAR bark and rivers full of salmon: Northwest Coast.'] },
    pl: { h: ['underground winter house', 'Plateau winters are freezing. A house dug into the earth stays warm.'], c: ['woven-grass basket hat', 'The clamshell needs an ocean (California), so the grass hat is the Plateau.'], t: ['wood-handled tool for digging roots', 'Plateau people dug wild ROOTS for food.'] },
    ci: { h: ['cone-shaped redwood house', 'REDWOOD trees grow in California.'], c: ['clamshell necklace', 'Clams live in the OCEAN. California has a coast, the Plateau does not.'], t: ['grass basket with shells, beads, and feathers', 'SHELLS come from the ocean, so this basket is from California-Intermountain.'] },
    sw: { h: ['adobe pueblo apartments', 'ADOBE is sun-dried clay brick. The desert Southwest has clay and sun, but few trees.'], c: ['woven cotton dress', 'Farmers in the desert Southwest grew COTTON and wove it.'], t: ['clay pot', 'CLAY is the building block of the Southwest: adobe homes, clay pots.'] },
    gp: { h: ['buffalo-skin teepee', 'BUFFALO lived on the Great Plains. A teepee packs up fast to follow the herds.'], c: ['buffalo-hide blanket', 'BUFFALO means Great Plains, every time.'], t: ['buffalo-hide shield', 'BUFFALO hide means Great Plains.'] },
    ew: { h: ['birch-bark wigwam', 'BIRCH trees fill the forests of the Eastern Woodlands.'], c: ['deerskin leggings', 'DEER live in forests. Deerskin means Eastern Woodlands.'], t: ['birch-bark canoe', 'BIRCH bark means Eastern Woodlands, a land of lakes and rivers.'] },
    se: { h: ['palm-leaf chickee built on a platform', 'PALM trees grow in the hot Southeast. The platform keeps the floor above swampy ground.'], c: ['turkey-feather ceremonial cape', 'On the study guide, the turkey-feather cape is the one from the Southeast.'], t: ['cypress dugout canoe', 'CYPRESS trees grow in Southeast swamps.'] }
  };
  // Map of the seven lands (same outlines as Museum Scramble). The asked land is gold, the rest one plain colour,
  // so he has to know WHERE it is, not what colour it is.
  var MAP = {
    nw: ['95,60 150,60 152,120 155,205 150,238 108,245 98,215 88,160 88,110', ['pl', 'ci', 'sw'], 'North + West + Coast: the thin strip along the ocean at the top left. Seattle is there today.'],
    pl: ['150,60 290,60 285,140 265,205 155,205 152,120', ['nw', 'ci', 'gp'], 'Top left, but inland: between the Northwest Coast and the Great Plains.'],
    ci: ['108,245 150,238 155,205 265,205 300,250 310,330 245,345 225,412 252,520 236,526 190,425 150,350 120,290', ['nw', 'pl', 'sw'], 'The California coast and the dry basin beside it, below the Northwest Coast and the Plateau.'],
    sw: ['245,345 310,330 400,335 405,430 300,430 225,412', ['ci', 'se', 'gp'], 'South + West: the desert at the bottom, where Arizona and New Mexico are today.'],
    gp: ['290,60 560,60 575,150 590,260 585,330 600,400 560,452 522,522 482,462 432,472 405,430 400,335 310,330 300,250 265,205 285,140', ['pl', 'sw', 'ew'], 'The big middle of the map, from the top to the bottom.'],
    ew: ['560,60 600,92 655,78 700,118 745,150 790,122 900,58 925,95 898,150 860,200 842,258 852,300 838,325 700,335 585,330 590,260 575,150', ['se', 'gp', 'nw'], 'The top right: the East, with the Great Lakes. Boston is there today.'],
    se: ['585,330 700,335 838,325 800,372 790,412 832,500 815,542 778,482 760,424 700,428 640,442 560,452 600,400', ['ew', 'sw', 'gp'], 'South + East: the bottom right corner, with Florida.']
  };
  function mapSvg(r) {
    var h = '<svg viewBox="70 45 870 510" xmlns="http://www.w3.org/2000/svg" style="display:block;width:330px;max-width:100%;height:auto;margin:0 auto 10px">';
    for (var x in MAP) if (x !== r) h += '<polygon points="' + MAP[x][0] + '" fill="#5a5388" stroke="#14102e" stroke-width="5" stroke-linejoin="round"/>';
    return h + '<polygon points="' + MAP[r][0] + '" fill="#ffd25e" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></svg>';
  }
  var TIP_SS = 'Find the MATERIAL word, then ask: where does it grow or live?';
  function genLand(r, lv) {
    var others = LAND[r].near, c = pick(['h', 'c', 't']);
    if (lv === 3) return { kind: 'pick', tip: 'Where is it? North or south, west or east, coast or inland.', q: 'Which land is gold on the map?', svg: mapSvg(r), a: LAND[r].n, choices: shuffle([r].concat(MAP[r][1]).map(function (x) { return LAND[x].n; })), why: MAP[r][2] };
    if (lv === 2 && Math.random() < 0.5) lv = 1;
    if (lv === 0) return { kind: 'pick', tip: TIP_SS, q: 'Which land made the ' + ART[r][c][0] + '?', a: LAND[r].n, choices: shuffle([r].concat(others).map(function (x) { return LAND[x].n; })), why: ART[r][c][1] };
    if (lv === 1) return { kind: 'pick', tip: TIP_SS, q: 'Which ' + CAT[c] + ' came from the ' + LAND[r].n + '?', a: ART[r][c][0], choices: shuffle([r].concat(others).map(function (x) { return ART[x][c][0]; })), why: ART[r][c][1] };
    return { kind: 'pick', tip: 'No artifact this time. Match the clue to the land.', q: LAND[r].clue + ' Which land is it?', a: LAND[r].n, choices: shuffle([r].concat(others).map(function (x) { return LAND[x].n; })), why: 'That describes the ' + LAND[r].n + '.' };
  }

  // ---------- math generators (lv 0..2 = rising difficulty) ----------
  var TIP = {
    s1: 'Dividing by 10, 100 or 1,000: count the zeros, move the decimal point that many places LEFT.',
    s2: 'Estimate with easy numbers first. The estimate tells you where the decimal point belongs.',
    s3: 'Divide like whole numbers. Decimal point goes STRAIGHT UP. Nothing to share yet? Write 0.',
    s4: 'Estimate, divide, bring down. Something left at the end? Add a ZERO and keep going.',
    wn: 'Divide, multiply, subtract, bring down. If the divisor does not fit, write a 0 in the answer.'
  };
  function genS1(lv) {
    var p = ri(0, 2), n; do { n = ri(12, 989); } while (p > 0 && n % 10 === 0);
    var z = lv === 0 ? ri(1, 2) : ri(2, 3), num = dec(n, p), ans = dec(n, p + z), pw = Math.pow(10, z);
    var show = lv >= 1 && Math.random() < 0.6 ? (z === 2 ? '10²' : '10³') : comma(pw);
    return { kind: 'num', tip: TIP.s1, q: num + ' ÷ ' + show, a: ans, why: (/[²³]/.test(show) ? show + ' = ' + comma(pw) + '. ' : '') + comma(pw) + ' has ' + z + ' zero' + (z > 1 ? 's' : '') + '. Move the decimal point ' + z + ' place' + (z > 1 ? 's' : '') + ' LEFT: ' + num + ' → <b>' + ans + '</b>' };
  }
  function genS2(lv) {
    var d = pick([18, 19, 21, 22, 29, 31, 32, 38, 41, 42, 48]), rd = Math.round(d / 10) * 10;
    if (lv === 0) {
      var r = ri(2, 9), span = Math.floor(d * 0.6), t; do { t = r * d * 10 + ri(-span, span); } while (t % 10 === 0);
      var opts = ['about ' + r, 'about ' + r * 10, 'about ' + dec(r, 1), 'about ' + r * 100];
      return { kind: 'pick', tip: TIP.s2, q: 'Best estimate for ' + dec(t, 1) + ' ÷ ' + d + '?', a: opts[0], choices: shuffle(opts), why: 'Easy numbers: ' + rd * r + ' ÷ ' + rd + ' = ' + r + '.' };
    }
    var Q; do { Q = ri(105, 989); } while (Q % 10 === 0);
    var dvd = dec(Q * d, 2), ans = dec(Q, 2), o2 = [ans, dec(Q, 1), dec(Q, 3), String(Q)];
    return { kind: 'pick', tip: TIP.s2, q: comma(dvd) + ' ÷ ' + d + ' has the digits ' + String(Q).split('').join(' ') + '. Use an estimate to place the decimal point.', a: ans, choices: shuffle(o2), why: comma(dvd) + ' ÷ ' + d + ' is roughly ' + Math.max(1, Math.round(Q / 100)) + ', so the answer is ' + ans + ', not ' + dec(Q, 1) + '.' };
  }
  function genDiv(skill, lv) {
    for (var k = 0; k < 400; k++) {
      var d = skill === 's3' ? ri(3, 9) : pick([12, 15, 16, 18, 21, 24, 25, 32, 35, 36, 45]);
      var Q = lv === 0 ? ri(105, 899) : (Math.random() < 0.5 ? ri(15, 95) : ri(105, 899));
      if (Q % 10 === 0 || Q * d >= 40000) continue;
      var tricky = Q < 100 || (Q * d) % 10 === 0; // zero before the point, or a zero to add at the end
      if ((lv === 0) === tricky) continue;
      var dvd = dec(Q * d, 2), r = longDiv(dvd, d);
      if (!r.exact || r.q !== dec(Q, 2)) continue;
      return { kind: 'num', paper: 1, tip: Number(dvd) < d ? 'On paper: ' + d + ' ) ' + dvd + '. The first number goes INSIDE the bracket. Nothing to share yet? Write 0.' : TIP[skill], q: comma(dvd) + ' ÷ ' + d, a: r.q, why: r.why };
    }
    throw new Error('genDiv');
  }
  function genWN(lv) {
    if (lv < 2) {
      var d = lv === 0 ? ri(4, 9) : pick([12, 15, 16, 24, 25, 32]);
      var Q = (lv === 0 ? ri(1, 9) : ri(1, 3)) * 100 + ri(1, 9), dvd = String(Q * d), r = longDiv(dvd, d);
      return { kind: 'num', paper: 1, tip: TIP.wn, q: comma(dvd) + ' ÷ ' + d, a: r.q, why: r.why };
    }
    for (var k = 0; k < 200; k++) {
      var per = pick([24, 25, 30, 32, 36, 45]), q = ri(12, 38), rem = ri(2, per - 2), N = per * q + rem, t = ri(0, 2), o, why, qq;
      var base = comma(N) + ' ÷ ' + per + ' = ' + q + ' with ' + rem + ' left over. ';
      if (t === 0) { qq = comma(N) + ' students are going on a trip. Each bus holds ' + per + '. How many buses are needed?'; o = [q + 1, q, rem, q + 2].map(function (x) { return x + ' buses'; }); why = base + 'Those ' + rem + ' students still need a bus: ' + (q + 1) + '.'; }
      else if (t === 1) { qq = 'There are ' + comma(N) + ' stickers. Each pack holds ' + per + '. How many FULL packs can be made?'; o = [q, q + 1, rem, q - 1].map(function (x) { return x + ' packs'; }); why = base + 'Only full packs count: ' + q + '.'; }
      else { qq = comma(N) + ' cards are dealt into piles of ' + per + '. How many cards are LEFT OVER?'; o = [rem, q, q + 1, per - rem].map(function (x) { return x + ' cards'; }); why = base + 'The leftover is the answer: ' + rem + '.'; }
      if (o.filter(function (x, i) { return o.indexOf(x) === i; }).length === 4) break;
    }
    return { kind: 'pick', tip: 'Divide, then ask: what does the leftover mean in this story?', q: qq, a: o[0], choices: shuffle(o), why: why };
  }

  // Skills in order of IMPORTANCE. The stream works from the top: the first three unmastered skills rotate until mastered,
  // then the next ones move up. If time runs out, the most important work is already done.
  //  1. Seven lands first (social studies test is Tuesday). Hardest and most confusable lands first, the easy buffalo land last.
  //  2. Then division, hardest lesson first: 6-4 uses everything in 6-3; whole-number zeros were the weak spot on the last test.
  // plan = question level for the 1st, 2nd and 3rd right answer in a row (test-level first); after a miss the skill drops to level 0 once.
  var SKILLS = [];
  ['ci', 'nw', 'pl', 'se', 'sw', 'ew', 'gp'].forEach(function (r) { SKILLS.push({ id: r, name: LAND[r].n, subj: 'ss', plan: [3, 0, 2], gen: function (lv) { return genLand(r, lv); } }); });
  SKILLS.push({ id: 's4', name: '6-4 Two-digit divisor', subj: 'math', plan: [1, 1, 1], gen: function (lv) { return genDiv('s4', lv); } });
  SKILLS.push({ id: 's3', name: '6-3 One-digit divisor', subj: 'math', plan: [1, 1, 1], gen: function (lv) { return genDiv('s3', lv); } });
  SKILLS.push({ id: 'wn', name: 'Whole-number division', subj: 'math', plan: [1, 2, 1], gen: genWN });
  SKILLS.push({ id: 's2', name: '6-2 Estimate', subj: 'math', plan: [1, 0, 1], gen: genS2 });
  SKILLS.push({ id: 's1', name: '6-1 Powers of 10', subj: 'math', plan: [2, 1, 2], gen: genS1 });
  var BY = {}; SKILLS.forEach(function (s) { BY[s.id] = s; });

  // ---------- state (shared by every page on this origin) ----------
  var mem = null;
  function blank() { var st = { v: 1, seq: 0, due: [], recent: [], pending: null, played: 0, sk: {} }; return st; }
  function load() {
    var st = null;
    try { st = JSON.parse(root.localStorage.getItem(KEY) || 'null'); } catch (e) { st = mem; }
    if (!st || st.v !== 1) st = mem || blank();
    SKILLS.forEach(function (s) { if (!st.sk[s.id]) st.sk[s.id] = { streak: 0, n: 0, ok: 0, last: 0, t: 0 }; });
    // spacing: a skill mastered more than 18 hours ago needs one fresh right answer to stay mastered
    var now = Date.now();
    SKILLS.forEach(function (s) { var k = st.sk[s.id]; if (k.streak >= NEED && k.t && now - k.t > 18 * 3600 * 1000) k.streak = NEED - 1; });
    return st;
  }
  function save(st) { mem = st; try { root.localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function mastered(st, id) { return st.sk[id].streak >= NEED; }

  function choose(st) {
    for (var i = 0; i < st.due.length; i++) if (st.due[i].at <= st.seq) { var id = st.due[i].skill; st.due.splice(i, 1); return id; }
    var recent = st.recent || [], fresh = function (x) { return recent.indexOf(x.id) < 0; };
    var open = SKILLS.filter(function (x) { return !mastered(st, x.id); });   // already in order of importance
    var cand = open.filter(fresh);
    if (cand.length) return cand[0].id;
    // nothing important is ready (few skills left, all just asked): review a mastered skill, the one seen longest ago
    var done = SKILLS.filter(function (x) { return mastered(st, x.id) && fresh(x); });
    if (done.length) { done.sort(function (a, b) { return st.sk[a.id].last - st.sk[b.id].last; }); return done[0].id; }
    return (open[0] || SKILLS[0]).id;
  }
  // The next question in the stream. An unanswered question stays pending, so it follows him into the next game.
  function next() {
    var st = load();
    if (st.pending && BY[st.pending.skill]) return st.pending;
    st.seq++;
    var id = choose(st), k = st.sk[id], plan = BY[id].plan, lv = mastered(st, id) ? pick(plan) : k.down && BY[id].subj !== 'ss' ? 0 : plan[Math.min(2, k.streak)];
    var item = BY[id].gen(lv);
    item.skill = id; item.name = BY[id].name; item.subj = BY[id].subj; item.lv = lv;
    st.pending = item; st.recent = (st.recent || []).concat(id).slice(-2); k.last = st.seq;
    save(st); return item;
  }
  // Record a first-try result for a skill. Used by the stream overlay and by Museum Scramble.
  function record(id, ok, fromStream) {
    if (!BY[id]) return null;
    var st = load(), k = st.sk[id], was = mastered(st, id);
    if (!fromStream) { st.seq++; k.last = st.seq; }
    k.n++; k.t = Date.now();
    k.down = !ok;
    if (ok) { k.ok++; k.streak = Math.min(NEED, k.streak + 1); st.due = st.due.filter(function (d) { return d.skill !== id; }); }
    else { k.streak = 0; if (!st.due.some(function (d) { return d.skill === id; })) st.due.push({ skill: id, at: st.seq + 3 }); }
    if (fromStream) st.pending = null;
    save(st);
    var now = mastered(st, id), sum = summary();
    try { root.dispatchEvent(new CustomEvent('pqs:update', { detail: sum })); } catch (e) {}
    return { mastered: now, newly: now && !was, streak: k.streak, all: sum.mastered === sum.total, sum: sum };
  }
  function summary() {
    var st = load(), list = SKILLS.map(function (s) { var k = st.sk[s.id]; return { id: s.id, name: s.name, subj: s.subj, streak: k.streak, n: k.n, ok: k.ok, mastered: k.streak >= NEED }; });
    return { total: list.length, mastered: list.filter(function (x) { return x.mastered; }).length, list: list, need: NEED };
  }
  // Seconds of play between questions: sooner after a miss, slower once everything is mastered.
  function interval() {
    var st = load(), sum = summary();
    if (st.pending || st.due.length) return 25000;
    return sum.mastered === sum.total ? 120000 : 40000;
  }
  function played(add) { var st = load(); if (add === 0) st.played = 0; else if (add) st.played = (st.played || 0) + add; if (add !== undefined) save(st); return st.played || 0; }
  function reset() { mem = null; try { root.localStorage.removeItem(KEY); } catch (e) {} }

  root.PQS = { skills: SKILLS.map(function (s) { return { id: s.id, name: s.name, subj: s.subj }; }), next: next, record: record, summary: summary, interval: interval, played: played, reset: reset,
    parseNum: parseNum, numEq: numEq, hint: hint, _gen: function (id, lv) { var it = BY[id].gen(lv); it.skill = id; return it; }, _state: load };
  if (/[?&]stream=reset\b/.test((root.location && root.location.search) || '')) reset();
})(typeof window !== 'undefined' ? window : globalThis);
