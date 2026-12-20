/* Shared mastery stream. One question stream and one mastery record for every game on this site.
   Whichever game is open, the next question comes from here, and every answer updates the same record
   (localStorage, shared by all pages on this origin). Classic script: load before pq-beat.js.
   Since 2026-12-19: 22 boss skills covering lessons 1-1 to 6-5, hardest question first, stepping back only after a miss.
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
    for (var i = 0; i < (item.traps || []).length; i++) if (numEq(v, item.traps[i][0]) && !numEq(v, item.a)) return item.traps[i][1];
    if (!numEq(v, item.a) && digitsOf(v) === digitsOf(item.a)) return 'Your digits are right, but the decimal point is in the wrong place. ' + range(a);
    if (item.skill === 's1') return 'Count the zeros in the divisor. Move the decimal point that many places LEFT.';
    return 'Not yet. Estimate: about how big should it be? Then check each step on paper.';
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


  // ---------- BOSS BANK: Topics 1 to 6 of his class book, hardest question first ----------
  // lv 2 = boss (a little above the class test, no rule shown), lv 1 = one step back, lv 0 = the single move underneath.
  // traps = [wrong answer, what went wrong]. They never state the answer. All answers come from integer arithmetic.
  var P10 = [1, 10, 100, 1000, 10000], LOST0 = 'You lost a zero. Every digit you bring down gets a digit on top, even 0.', PT = 'Your digits are right. Now check the size of the answer: did both points move the same number of places?';
  function until(f) { for (var i = 0; i < 5000; i++) { var r = f(); if (r) return r; } throw new Error('no question found'); }
  function money(c) { var s = String(c); while (s.length < 3) s = '0' + s; return '$' + comma(s.slice(0, -2)) + '.' + s.slice(-2); }
  function two(a, b) { do { var n = ri(a, b); } while (n % 10 === 0); return n; }
  function zeroMid() { return ri(1, 8) * 100 + ri(1, 9); }
  function noZero(Q) { return String(Q).replace(/0/g, ''); }
  function N(q, a, why, tip, traps, paper) { return { kind: 'num', q: q, a: String(a), why: why, tip: tip, traps: traps || [], paper: paper === false ? 0 : 1 }; }
  function PK(q, a, wrong, why, tip) { return { kind: 'pick', q: q, a: a, choices: shuffle([a].concat(wrong)), why: why, tip: tip }; }
  function steps(dvd, d) { return longDiv(dvd, d).why; }
  var R = {
    shift: 'Move BOTH points the same number of places, until the outside number is whole.',
    zero: 'Every digit you bring down gets a digit on top, even if it is 0.',
    more: 'Out of digits? Add a point and zeros, and keep dividing.',
    size: 'Inside number smaller: answer smaller. Outside number smaller: answer BIGGER.',
    back: 'Multiply back: answer × outside number must give the inside number.',
    story: 'Write the steps in words first. At the end, read the question again.',
    one: 'Price of ONE = money ÷ amount. The money goes inside.'
  };
  var BOSS = {
    d65: function (lv) { var Q = zeroMid(), d, n;
      if (lv === 2) { do { d = two(12, 48); } while (Q * d % 10 === 0); n = dec(Q * d, 2); return N(n + ' ÷ ' + dec(d, 2), Q, 'Move both points 2 places: ' + comma(Q * d) + ' ÷ ' + d + '.<br>' + steps(Q * d, d), R.shift + ' ' + R.zero, [[noZero(Q), LOST0], [dec(Q, 1), PT], [dec(Q, 2), PT]]); }
      if (lv === 1) { do { d = ri(3, 9); } while (Q * d % 10 === 0); n = dec(Q * d, 2); return N(n + ' ÷ ' + dec(d, 2), Q, 'Move both points 2 places: ' + comma(Q * d) + ' ÷ ' + d + '.<br>' + steps(Q * d, d), R.shift + ' ' + R.zero, [[noZero(Q), LOST0], [dec(Q, 1), PT], [dec(Q, 2), PT]]); }
      d = two(12, 48); var m = ri(11, 99) * d; while (m % 10 === 0) m = ri(11, 99) * d;
      return N('Do not divide. ' + dec(m, 2) + ' ÷ ' + dec(d, 2) + ' is the same as ___ ÷ ' + d + '. What goes in the blank?', m, dec(d, 2) + ' → ' + d + ' is 2 places, so ' + dec(m, 2) + ' → <b>' + comma(m) + '</b>.', R.shift, [[dec(m, 1), 'Count again: how many places did the outside point move?'], [dec(m, 2), 'The inside point has to move too.']], false); },
    z56: function (lv) { var Q = zeroMid(), d = lv === 2 ? two(34, 89) : lv === 1 ? two(12, 25) : ri(4, 9);
      return N(comma(Q * d) + ' ÷ ' + d, Q, steps(Q * d, d), R.zero, [[noZero(Q), LOST0], [Q * 10, 'One zero too many. Estimate: about how big should it be?']]); },
    d65b: function (lv) { return until(function () {
      var d = pick([16, 24, 32, 36, 45, 48, 64, 72, 75]), n = ri(2, 24);
      if (lv === 0) return N('Do not divide. ' + n + ' ÷ ' + dec(d, 2) + ' is the same as ___ ÷ ' + d + '. What goes in the blank?', n * 100, 'Write ' + n + ' as ' + n + '.00. Both points move 2 places: <b>' + n * 100 + '</b>.', R.more + ' ' + R.shift, [[n, 'Write ' + n + ' as ' + n + '.00 first. Now move its point too.'], [n * 10, 'That is 1 place. How many places did the outside point move?']], false);
      if (lv === 1) { n = ri(3, 30) * 10; if (n % d === 0 || n * 100 % d || n < d) return 0; return N(n + ' ÷ ' + d, dec(n * 100 / d, 2), steps(n, d), R.more, [[Math.floor(n / d), 'You stopped at the remainder. Add a point and a zero, and keep going.']]); }
      if (n * 100 % d === 0 || n * 10000 % d) return 0; var q = n * 10000 / d;
      return N(n + ' ÷ ' + dec(d, 2), dec(q, 2), 'Write ' + n + '.00 and move both points 2 places: ' + comma(n * 100) + ' ÷ ' + d + '.<br>' + steps(n * 100, d), R.more, [[Math.floor(q / 100), 'You stopped at the remainder. Add a point and a zero, and keep going.'], [dec(q, 4), PT], [dec(q, 3), PT]]); }); },
    s62: function (lv) { var d = two(12, 68), Q = two(12, 98), n = Q * d, i, j;
      while (n % 10 === 0) { Q = two(12, 98); n = Q * d; }
      if (lv === 2) { var v = pick([[1, 2], [2, 1], [0, 2], [0, 1], [3, 1], [3, 2]]); i = v[0]; j = v[1]; } else if (lv === 1) { i = 0; j = 1; } else { i = ri(1, 2); j = 0; }
      var e = j - i, ans = e >= 0 ? Q * P10[e] : dec(Q, -e), opp = e >= 0 ? dec(Q, e) : Q * P10[-e];
      return N('You know ' + comma(n) + ' ÷ ' + d + ' = ' + Q + '. No long division: what is ' + comma(dec(n, i)) + ' ÷ ' + dec(d, j) + '?', ans, (i ? 'The inside number is ' + comma(P10[i]) + ' times smaller, so the answer gets ' + comma(P10[i]) + ' times smaller. ' : '') + (j ? 'The outside number is ' + P10[j] + ' times smaller, so the answer gets ' + P10[j] + ' times BIGGER. ' : '') + '<b>' + comma(ans) + '</b>', R.size, e ? [[opp, 'Wrong direction. Cut something into smaller pieces: do you get more pieces or fewer?']] : [], false); },
    c65: function (lv) { var d = two(12, 48), Q = two(12, 88), n = Q * d; while (n % 10 === 0) { Q = two(12, 88); n = Q * d; }
      if (lv === 2) return PK('Only ONE of these is right. Find it without long division.', dec(n, 2) + ' ÷ ' + dec(d, 2) + ' = ' + Q, [dec(n, 2) + ' ÷ ' + dec(d, 1) + ' = ' + Q, dec(n, 3) + ' ÷ ' + dec(d, 2) + ' = ' + Q, dec(n, 1) + ' ÷ ' + dec(d, 2) + ' = ' + Q], 'Multiply back: ' + Q + ' × ' + dec(d, 2) + ' = ' + dec(n, 2) + '. The others do not multiply back.', R.back);
      if (lv === 1) return N('Sam says ' + dec(n, 2) + ' ÷ ' + dec(d, 2) + ' = ' + dec(Q, 1) + '. Test him: what is ' + dec(Q, 1) + ' × ' + dec(d, 2) + '?', dec(n, 3), dec(Q, 1) + ' × ' + dec(d, 2) + ' = <b>' + dec(n, 3) + '</b>, not ' + dec(n, 2) + '. Sam is wrong. The right answer is ' + Q + '.', R.back, [[dec(n, 2), 'Count the decimal places in BOTH numbers. Is Sam really right?']]);
      var x = dec(two(12, 96), 2), y = '0.0' + ri(2, 8); return PK('Before you work it out: how will ' + x + ' ÷ ' + y + ' compare with ' + x + '?', 'It will be bigger than ' + x, ['It will be smaller than ' + x, 'It will be equal to ' + x, 'It will be 0'], 'Dividing by a number less than 1 asks how many small pieces fit, so the answer is bigger.', R.size); },
    m46: function (lv) { var a, b, p, A, B;
      if (lv === 2) { a = ri(2, 9) * 100 + ri(2, 9); b = two(23, 98); p = 3; A = dec(a, 2); B = dec(b, 1); }
      else if (lv === 1) { a = two(23, 98); b = two(23, 98); p = 2; A = dec(a, 1); B = dec(b, 1); }
      else { a = ri(3, 9); b = ri(3, 9); p = 3; A = dec(a, 1); B = dec(b, 2); }
      var t = []; if (lv === 1) t.push([dec(Math.floor(a / 10) * Math.floor(b / 10) * 100 + (a % 10) * (b % 10), 2), 'You multiplied only two of the four parts. Multiply every part by every part.']);
      return N(A + ' × ' + B, dec(a * b, p), 'Without points: ' + a + ' × ' + b + ' = ' + comma(a * b) + '. Places in both numbers together: ' + p + '. So <b>' + dec(a * b, p) + '</b>.' + (lv ? '<br>Check: about ' + Math.round(a / P10[A.split('.')[1].length]) + ' × ' + Math.round(b / 10) + ' = ' + Math.round(a / P10[A.split('.')[1].length]) * Math.round(b / 10) + '.' : ''), 'Estimate first. Multiply without points, then count the decimal places in both numbers.', t); },
    d64: function (lv) { return until(function () { var d, Q, n;
      if (lv === 2) { d = pick([12, 15, 16, 24, 25, 32, 35, 36, 45, 48]); Q = ri(15, 95) * 5; n = Q * d; if (n % 10 || Q % 10 === 0 || n >= d * 1000) return 0; n = dec(n, 3); return N(n + ' ÷ ' + d, dec(Q, 3), d + ' does not fit in ' + n.split('.')[0] + ', so start with 0.<br>' + steps(n, d), 'The first number goes INSIDE. ' + R.zero + ' ' + R.more, [[dec(Q, 2), 'Right digits, wrong size. The inside number is smaller than the outside one, so is the answer more or less than 1?']]); }
      if (lv === 1) { d = pick([4, 5, 6, 8]); Q = two(12, 98); n = Q * d; if (n % 10 || n >= d * 100) return 0; n = dec(n, 2); return N(n + ' ÷ ' + d, dec(Q, 2), steps(n, d), 'The first number goes INSIDE. ' + R.more, []); }
      d = ri(3, 9); Q = ri(11, 99); if (Q * d % 10 === 0) return 0; n = dec(Q * d, 1); return N(n + ' ÷ ' + d, dec(Q, 1), steps(n, d), 'The point goes straight up.', []); }); },
    u65: function (lv) { var k, p, a;
      if (lv === 2) return until(function () { var a = pick([25, 35, 45, 55, 65, 75, 85]), b = pick([12, 15, 16, 18, 24, 25]), pa = ri(30, 90) * 10, pb = pa + pick([-40, -30, -20, -10, 10, 20, 30, 40]); if (a * pa % 100 || b * pb % 10) return 0; var ca = a * pa / 100, cb = b * pb / 10, df = Math.abs(pa - pb);
        return N('Bag A: ' + dec(a, 2) + ' kg for ' + money(ca) + '. Bag B: ' + dec(b, 1) + ' kg for ' + money(cb) + '. For 1 kg, how much cheaper is the better buy?', dec(df, 2), 'A: ' + money(ca) + ' ÷ ' + dec(a, 2) + ' = ' + money(pa) + ' for 1 kg. B: ' + money(cb) + ' ÷ ' + dec(b, 1) + ' = ' + money(pb) + ' for 1 kg. Difference: <b>' + money(df) + '</b>.', R.one, [[dec(pa, 2), 'That is the price of 1 kg of A. Read the question again.'], [dec(pb, 2), 'That is the price of 1 kg of B. Read the question again.'], [dec(cb - ca, 2), 'You compared the price tags. Find the price of ONE kg for each bag.']]); });
      if (lv === 1) { a = pick([2, 4, 5, 6, 8]); p = ri(21, 89) * 10; return N('0.' + a + ' kg of nuts costs ' + money(a * p / 10) + '. How many dollars does 1 kg cost?', dec(p, 2), money(a * p / 10) + ' ÷ 0.' + a + ' = <b>' + money(p) + '</b>. 1 kg is more than 0.' + a + ' kg, so it costs more.', R.one, [[dec(a * a * p / 10, 3), 'You multiplied. 1 kg is more than 0.' + a + ' kg, so it must cost more.']]); }
      k = ri(3, 6); p = two(121, 589); return N(k + ' kg of nuts costs ' + money(k * p) + '. How many dollars does 1 kg cost?', dec(p, 2), money(k * p) + ' ÷ ' + k + ' = <b>' + money(p) + '</b>', R.one, []); },
    b54: function (lv) { var d = two(23, 78), q = lv === 0 ? two(12, 39) : zeroMid(), r = ri(5, d - 1);
      if (lv === 2) return N('A secret number is divided by ' + d + '. The answer is ' + q + ' remainder ' + r + '. What is the secret number?', q * d + r, q + ' × ' + d + ' = ' + comma(q * d) + '. Then add the remainder ' + r + ': <b>' + comma(q * d + r) + '</b>.', 'Go backwards: multiply, then add the remainder.', [[q * d, 'Close. Where did the remainder go?'], [q * d - r, 'The remainder was left OVER. Add it or take it away?']]);
      return N('___ ÷ ' + d + ' = ' + q + '. What goes in the blank?', q * d, 'Go backwards: ' + q + ' × ' + d + ' = <b>' + comma(q * d) + '</b>.', 'Division undone is multiplication.', []); },
    t65: function (lv) { return until(function () { var L = two(32, 86), W = two(22, 58), A = L * W, c = pick([12, 14, 15, 16, 18, 21, 24, 26, 27, 28, 32, 34, 35, 36, 42, 45]), T = A / c, b = pick([12, 15, 16, 18, 24]);
      if (A % c || T < 40 || T > 250 || T % b === 0) return 0; var B = Math.ceil(T / b), s = 'A floor is ' + dec(L, 1) + ' m long and ' + dec(W, 1) + ' m wide. ', aa = dec(A, 2), w1 = 'Area: ' + dec(L, 1) + ' × ' + dec(W, 1) + ' = ' + aa;
      if (lv === 0) return N(s + 'What is its area in square meters?', aa, w1 + '.', 'Area = length × width. Estimate first.', []);
      if (lv === 1) return N(s + 'One tile covers ' + dec(c, 2) + ' square meter. How many tiles cover the floor?', T, w1 + '. Tiles: ' + aa + ' ÷ ' + dec(c, 2) + ' = <b>' + T + '</b>.', R.story, [[aa, 'That is the area. Now how many tiles fit in it?']]);
      return N(s + 'One tile covers ' + dec(c, 2) + ' square meter. Tiles come in boxes of ' + b + '. How many boxes must you buy?', B, w1 + '. Tiles: ' + aa + ' ÷ ' + dec(c, 2) + ' = ' + T + '. Boxes: ' + T + ' ÷ ' + b + ' = ' + (B - 1) + ' remainder ' + T % b + ', so <b>' + B + '</b> boxes.', R.story, [[T, 'That is the number of tiles. Read the question again.'], [B - 1, 'Is that enough tiles for the whole floor?'], [aa, 'That is the area. Two more steps.']]); }); },
    p53: function (lv) { var w = lv ? two(23, 58) : ri(4, 9), l = two(62, 98), A = w * l, s = 'A rectangle has an area of ' + comma(A) + ' square feet and a width of ' + w + ' feet. ';
      if (lv === 2) return N(s + 'What is its PERIMETER in feet?', 2 * (w + l), 'Length: ' + comma(A) + ' ÷ ' + w + ' = ' + l + '. Perimeter: ' + l + ' + ' + w + ' + ' + l + ' + ' + w + ' = <b>' + 2 * (w + l) + '</b>.', R.story, [[l, 'That is the length. Read the question again.'], [l + w, 'That is only two sides.']]);
      return N(s + 'What is its length in feet?', l, steps(A, w), 'Area ÷ width = length.', []); },
    s58: function (lv) { return until(function () { var d = pick([24, 32, 36, 44, 48, 52]), s = ri(310, 890), t = ri(14, 46), n = s + t, b = Math.ceil(n / d), c = ri(21, 48) * 10 + 5; if (n % d === 0 || n % d > d - 3) return 0; var w = comma(n) + ' ÷ ' + d + ' = ' + (b - 1) + ' remainder ' + n % d;
      if (lv === 0) return N('What is the REMAINDER of ' + n + ' ÷ ' + d + '?', n % d, w + '.', 'Divide, multiply, subtract, bring down.', [[b - 1, 'That is the quotient. What is left over?']]);
      if (lv === 1) return N(n + ' people go on a trip. Each bus holds ' + d + '. How many buses are needed?', b, w + '. Those ' + n % d + ' people need a bus too: <b>' + b + '</b>.', 'Divide, then ask what the leftover means in the story.', [[b - 1, 'Does everybody have a seat?']]);
      return N(s + ' students and ' + t + ' teachers go on a trip. Each bus holds ' + d + ' people and costs $' + c + '. What do the buses cost altogether?', b * c, 'People: ' + n + '. ' + w + ', so ' + b + ' buses. ' + b + ' × $' + c + ' = <b>$' + comma(b * c) + '</b>.', R.story, [[(b - 1) * c, 'Does everybody have a seat?'], [b, 'That is the number of buses. Read the question again.'], [Math.ceil(s / d) * c, 'Check who is on the buses.']]); }); },
    p54: function (lv) { var d = two(21, 46), a = ri(1, 2), b = ri(2, 6), c = ri(3, 19), Q = a * 100 + b * 10 + c, n = Q * d;
      if (lv === 2) return N('Maya finds ' + comma(n) + ' ÷ ' + d + ' with partial quotients. She takes away ' + a * 100 + ' groups of ' + d + ', then ' + b * 10 + ' groups of ' + d + '. How many MORE groups can she take away?', c, comma(n) + ' − ' + comma(a * 100 * d) + ' − ' + comma(b * 10 * d) + ' = ' + c * d + '. ' + c * d + ' ÷ ' + d + ' = <b>' + c + '</b>.', 'Partial quotients: take away big easy groups, then see what is left.', [[Q, 'That is the whole quotient. She already took some groups.'], [c * d, 'That is the amount left. How many groups of ' + d + ' is it?']]);
      if (lv === 1) return N('Maya finds ' + comma(n) + ' ÷ ' + d + '. She takes away ' + a * 100 + ' groups of ' + d + '. How much is LEFT to divide?', n - a * 100 * d, a * 100 + ' × ' + d + ' = ' + comma(a * 100 * d) + '. ' + comma(n) + ' − ' + comma(a * 100 * d) + ' = <b>' + comma(n - a * 100 * d) + '</b>.', 'Take away (number of groups × size of a group).', [[n - a * 100, 'Each group has ' + d + ' in it.']]);
      return N('How much is ' + b * 10 + ' groups of ' + d + '?', b * 10 * d, b + ' × ' + d + ' = ' + b * d + ', then ten times that: <b>' + b * 10 * d + '</b>.', 'Multiply, then put the zero back.', [], false); },
    e52: function (lv) { var a = ri(3, 9), b = ri(3, 9), z, t;
      if (lv === 2 && Math.random() < 0.5) { var d = two(21, 78), q = pick([ri(21, 96), ri(110, 920)]), n = q * d + ri(1, d - 1); return N('Do not divide. How many DIGITS are in the whole-number part of ' + comma(n) + ' ÷ ' + d + '?', String(q).length, '100 groups of ' + d + ' is ' + comma(100 * d) + '. ' + (q >= 100 ? comma(n) + ' is more than that, so the quotient is at least 100: <b>3</b> digits.' : comma(n) + ' is less than that, so the quotient is under 100: <b>2</b> digits.'), 'Compare with 100 groups of the divisor.', [], false); }
      if (lv === 2) { z = ri(1, 2); t = a * b * 10 * P10[z]; return N(comma(t) + ' ÷ n = ' + comma(b * P10[z]) + '. What is n?', a * 10, a * 10 + ' × ' + comma(b * P10[z]) + ' = ' + comma(t) + ', so n = <b>' + a * 10 + '</b>.', 'Use the basic fact, then count zeros.', [[a, 'Good fact. Now count the zeros.'], [a * 100, 'Good fact. Now count the zeros.']], false); }
      z = lv; t = a * b * 100 * P10[z]; return N(comma(t) + ' ÷ ' + a * 10, b * 10 * P10[z], 'Basic fact ' + a * b + ' ÷ ' + a + ' = ' + b + '. Take one zero off both numbers: ' + comma(t / 10) + ' ÷ ' + a + ' = <b>' + comma(b * 10 * P10[z]) + '</b>.', 'Use the basic fact, then count zeros.', [], false); },
    n48: function (lv) { var a = two(23, 89), b = two(23, 89), p = a * b, i, j; while (p % 10 === 0) { b = two(23, 89); p = a * b; }
      if (lv === 0) return BOSS.m46(0); var f = 'You know ' + a + ' × ' + b + ' = ' + comma(p) + '. ';
      i = ri(1, 2); j = i === 2 ? 1 : ri(1, 2);
      if (lv === 1) return N(f + 'What is ' + dec(a, i) + ' × ' + dec(b, j) + '?', dec(p, i + j), i + ' place' + (i > 1 ? 's' : '') + ' + ' + j + ' place' + (j > 1 ? 's' : '') + ' = ' + (i + j) + ' places: <b>' + dec(p, i + j) + '</b>.', 'Count the decimal places in both numbers.', [], false);
      return N(f + dec(a, i) + ' × n = ' + dec(p, i + j) + '. What is n?', dec(b, j), dec(p, i + j) + ' has ' + (i + j) + ' places. ' + dec(a, i) + ' already has ' + i + ', so n has ' + j + ': <b>' + dec(b, j) + '</b>.', 'Places on the left add up to places on the right.', [[b, 'Count the decimal places on both sides.']], false); },
    c48: function (lv) { return until(function () { var k = two(13, 48), p = ri(41, 99) * 5, c = k * p / 10; if (k * p % 10 || c > 1950) return 0; var w = dec(k, 1) + ' × ' + money(p) + ' = ' + money(c), s = 'Cheese costs ' + money(p) + ' for 1 kg. ';
      if (lv === 2) return N(s + 'Dad buys ' + dec(k, 1) + ' kg and pays with $20. How many dollars of change does he get?', dec(2000 - c, 2), w + '. $20.00 − ' + money(c) + ' = <b>' + money(2000 - c) + '</b>.', R.story, [[dec(c, 2), 'That is the cost. Read the question again.']]);
      if (lv === 1) return N(s + 'How many dollars do ' + dec(k, 1) + ' kg cost?', dec(c, 2), w + '.', 'Estimate first, then multiply.', []);
      k = ri(3, 8); return N(s + 'How many dollars do ' + k + ' kg cost?', dec(k * p, 2), k + ' × ' + money(p) + ' = <b>' + money(k * p) + '</b>.', 'Multiply, then place the point.', []); }); },
    p41: function (lv) { var n = two(13, 98), z, v, ans;
      if (lv === 2) { if (Math.random() < 0.5) { z = 2; return N('n × 10² = ' + dec(n, 1) + '. What is n?', dec(n, 3), 'Undo × 100 by dividing by 100: move the point 2 places LEFT. <b>' + dec(n, 3) + '</b>', 'n is the number BEFORE it was multiplied.', [[n * 10, 'Wrong way. n was multiplied by 100 to reach ' + dec(n, 1) + ', so is n bigger or smaller?']], false); }
        return N('n ÷ 10³ = ' + dec(n, 2) + '. What is n?', n * 10, 'Undo ÷ 1,000 by multiplying by 1,000: move the point 3 places RIGHT. <b>' + n * 10 + '</b>', 'n is the number BEFORE it was divided.', [[dec(n, 5), 'Wrong way. n was divided by 1,000 to reach ' + dec(n, 2) + ', so is n bigger or smaller?']], false); }
      z = lv === 1 ? 3 : 2; v = dec(n, 2); ans = n * P10[z - 2]; return N(v + ' × ' + (lv === 1 ? '10³' : '100'), ans, (lv === 1 ? '10³ = 1,000. ' : '') + 'Move the point ' + z + ' places RIGHT: <b>' + ans + '</b>.', 'Count the zeros. × moves the point right, ÷ moves it left.', [], false); },
    x36: function (lv) { var a = lv === 2 ? ri(2, 8) * 1000 + two(12, 98) : ri(2, 9) * 100 + ri(2, 9), b = lv === 0 ? ri(4, 9) : two(34, 98), o = b % 10, t = b - o;
      return N(comma(a) + ' × ' + b, a * b, (t ? comma(a) + ' × ' + o + ' = ' + comma(a * o) + '. ' + comma(a) + ' × ' + t + ' = ' + comma(a * t) + '. Together: ' : 'Multiply each place and remember the 0: ') + '<b>' + comma(a * b) + '</b>.', 'A zero inside a number still holds its place.', t ? [[a * o + a * t / 10, 'The second row is multiplying by ' + t + ', not by ' + t / 10 + '. It needs a 0 at the end.']] : []); },
    x37: function (lv) { var a = two(23, 78), h = ri(2, 4) * 100, b = h + two(12, 48), up = Math.random() < 0.5 ? 1 : -1;
      if (lv === 2) return N('You know ' + a + ' × ' + b + ' = ' + comma(a * b) + '. Use it: what is ' + (a + up) + ' × ' + b + '?', (a + up) * b, 'That is one ' + (up > 0 ? 'more' : 'fewer') + ' group of ' + b + ': ' + comma(a * b) + (up > 0 ? ' + ' : ' − ') + b + ' = <b>' + comma((a + up) * b) + '</b>.', 'One more group, or one fewer group. How big is a group?', [[a * b + up * a, 'One ' + (up > 0 ? 'more' : 'fewer') + ' group of WHAT? Look at which number changed.'], [a * b + up, 'One ' + (up > 0 ? 'more' : 'fewer') + ' GROUP, not one more.']], false);
      if (lv === 1) return N(a + ' × ' + h + ' = ' + comma(a * h) + ' and ' + a + ' × ' + (b - h) + ' = ' + comma(a * (b - h)) + '. So what is ' + a + ' × ' + b + '?', a * b, b + ' = ' + h + ' + ' + (b - h) + ', so add the two products: <b>' + comma(a * b) + '</b>.', 'Break a number into parts, multiply, add.', [], false);
      return N(a + ' × ' + h, a * h, a + ' × ' + h / 100 + ' = ' + a * h / 100 + ', then two zeros: <b>' + comma(a * h) + '</b>.', 'Basic fact, then zeros.', [], false); },
    a25: function (lv) { var x = two(112, 289), y = two(312, 989), T = pick([40, 50, 60]) * 100;
      if (lv === 2) return N('n + ' + dec(x, 1) + ' + ' + dec(y, 2) + ' = ' + T / 100 + '. What is n?', dec(T - x * 10 - y, 2), dec(x, 1) + ' + ' + dec(y, 2) + ' = ' + dec(x * 10 + y, 2) + '. ' + T / 100 + '.00 − ' + dec(x * 10 + y, 2) + ' = <b>' + dec(T - x * 10 - y, 2) + '</b>.', 'Line up the points. Fill empty places with 0.', [[dec(x * 10 + y, 2), 'That is the sum of two parts. What is missing to reach ' + T / 100 + '?'], [dec(T - x - y, 2), 'Line up the points: ' + dec(x, 1) + ' is ' + dec(x, 1) + '0.']]);
      if (lv === 1) return N(T / 100 + ' − ' + dec(y, 2), dec(T - y, 2), 'Write ' + T / 100 + '.00 first. <b>' + dec(T - y, 2) + '</b>', 'Line up the points. Fill empty places with 0.', []);
      var q = Math.floor(y / 10) + ri(12, 60); if (q % 10 === 0) q++; return N(dec(q, 1) + ' − ' + dec(y, 2), dec(q * 10 - y, 2), 'Write ' + dec(q, 1) + '0 first. <b>' + dec(q * 10 - y, 2) + '</b>', 'Line up the points. Fill empty places with 0.', []); },
    v14: function (lv) { var d = ri(2, 9), NM = ['thousandths', 'hundredths', 'tenths', 'ones', 'tens', 'hundreds'];
      function mk(pos, hi) { var s = ''; for (var i = hi; i >= 0; i--) { var c; do { c = ri(1, 9); } while (c === d); s += i === pos ? d : c; if (i === 3) s += '.'; } return s; }
      if (lv === 0) { var q = ri(0, 2); return N('What is the VALUE of the ' + d + ' in ' + mk(q, 3) + '?', dec(d, 3 - q), 'It is in the ' + NM[q] + ' place: <b>' + dec(d, 3 - q) + '</b>.', 'Name the place: tenths, hundredths, thousandths.', [[d, 'That is the digit. What is it worth in its place?']], false); }
      var lo = ri(0, 1), g = lv === 2 ? ri(3, 4) : ri(1, 2), A = mk(lo + g, 5), B = mk(lo, 3);
      return N('Look at the ' + d + ' in ' + A + ' and the ' + d + ' in ' + B + '. The first ' + d + ' is how many TIMES as great as the second?', P10[g], NM[lo + g] + ' to ' + NM[lo] + ' is ' + g + ' place' + (g > 1 ? 's' : '') + '. Each place is 10 times: <b>' + comma(P10[g]) + '</b>.', 'Each place to the left is 10 times as great.', [[g, 'You counted the places. Each place is 10 TIMES.'], [g * 10, 'Not 10 + 10. It is 10 × 10.'], [P10[g] * 10, 'Count the jumps between the places, not the places.'], [P10[g - 1], 'Count the jumps again.']], false); },
    r16: function (lv) { var t = two(21, 98);
      if (lv === 2) { var lowQ = Math.random() < 0.5, a = lowQ ? t * 100 - 50 : t * 100 + 49; return N('A number has exactly 3 decimal places. Rounded to the nearest tenth, it is ' + dec(t, 1) + '. What is the ' + (lowQ ? 'SMALLEST' : 'GREATEST') + ' it can be?', dec(a, 3), (lowQ ? 'Half a tenth below ' + dec(t, 1) + ' still rounds up: ' : 'Just under half a tenth above ' + dec(t, 1) + ' still rounds down: ') + '<b>' + (a / 1000).toFixed(3) + '</b>.', 'Look at the hundredths: 5 or more rounds up, 4 or less rounds down.', (lowQ ? [[dec(t * 100 - 49, 3), 'Close. Can it be one thousandth smaller?'], [dec(t * 100 - 40, 3), 'Close. Can it be smaller and still round up?'], [dec(t * 100 - 51, 3), 'That one rounds DOWN to the tenth before.']] : [[dec(t * 100 + 50, 3), 'That one rounds UP to the next tenth.'], [dec(t * 100 + 40, 3), 'Close. Can the thousandths digit be bigger?'], [dec(t * 100 + 44, 3), 'Close. Can the thousandths digit be bigger?']]).concat([[dec(t, 1), 'It can go further than that and still round to ' + dec(t, 1) + '.']]), false); }
      if (lv === 1) { var m = t * 100 + pick([45, 46, 47, 48, 49]); return N('Round ' + dec(m, 3) + ' to the nearest tenth.', dec(t, 1), 'Look only at the hundredths digit, 4. It rounds down: <b>' + dec(t, 1) + '</b>.', 'Look at ONE digit: the place right after the one you are rounding to.', [[dec(t + 1, 1), 'Look only at the hundredths digit. Do not round twice.']], false); }
      var u = ri(3, 8), big = '0.' + u, o = ['0.0' + ri(80, 99), '0.' + (u - 1) + ri(80, 98), '0.' + (u - 1) + '9']; return PK('Which number is the GREATEST?', big, o, 'Compare tenths first: ' + big + ' has the most tenths. More digits does not mean greater.', 'Compare place by place from the left.'); }
  };
  // ---------- THE 12 NEW TYPES (2026-12-20). First meeting, step back and rematch use the written items below
  // (they match the tutor sheet); after that the numbers are generated. ----------
  var NEW12 = [
{n:'Catch the slip',k:{q:'Sam starts 7,332 ÷ 26. He says 26 goes into 73 two times, then writes 73 − 52 = 31. But 31 is bigger than 26! Fix his mistake. What is 7,332 ÷ 26?',a:'282',w:'73 − 52 = <b>21</b>, not 31. Then 213 ÷ 26 = 8 (208), left 5. Then 52 ÷ 26 = 2. Answer <b>282</b>.',h:'Redo only the subtraction: 73 − 52. The leftover must be smaller than 26.',m:[]},
 s:{q:'43 − 28 = ?  Careful: you need to borrow.',a:'15',w:'13 − 8 = 5 and 3 − 2 = 1, so <b>15</b>. Check: 15 + 28 = 43.',h:'You cannot do 3 − 8. Borrow a ten.',m:[['25','You borrowed, but the 4 is now a 3.']]},
 t:{q:'Ana starts 8,568 ÷ 36. She writes 85 − 72 = 23 and gets stuck. Fix it. What is 8,568 ÷ 36?',a:'238',w:'85 − 72 = <b>13</b>. Then 136 ÷ 36 = 3 (108), left 28. Then 288 ÷ 36 = 8. Answer <b>238</b>.',h:'Check 85 − 72 first.',m:[]}},
{n:'Rope left over',k:{q:'A rope is 7.3 m long. You cut as many 0.45 m pieces as you can. How many METERS of rope are left over?',a:'0.1',w:'730 ÷ 45 = 16 full pieces. 16 × 0.45 = 7.2 m used. 7.3 − 7.2 = <b>0.1</b> m left.',h:'Two steps: how many full pieces? Then how much rope did they use?',m:[['16','That is the number of pieces. How much rope is left?'],['10','10 is the leftover after you moved the points. What is it in real meters?']]},
 s:{q:'A rope is 7.5 m long. You cut 6 pieces of 1.2 m each. How many meters are left?',a:'0.3',w:'6 × 1.2 = 7.2. Then 7.5 − 7.2 = <b>0.3</b>.',h:'First find how much rope the 6 pieces use.',m:[['7.2','That is the rope used. How much is left?']]},
 t:{q:'A ribbon is 9.2 m long. You cut as many 0.35 m pieces as you can. How many METERS are left over?',a:'0.1',w:'920 ÷ 35 = 26 full pieces. 26 × 0.35 = 9.1 m used. 9.2 − 9.1 = <b>0.1</b> m left.',h:'How many full pieces? How much ribbon do they use?',m:[['26','That is the number of pieces. How much is left?'],['10','That is the leftover after moving the points. What is it in real meters?']]}},
{n:'Mystery divisor',k:{q:'8.4 ÷ n = 0.35. What is n?',a:'24',w:'If 8.4 ÷ n = 0.35, then n = 8.4 ÷ 0.35. Move both points 2 places: 840 ÷ 35 = <b>24</b>.',h:'Try it with easy numbers: 12 ÷ n = 3. How do you find n?',m:[['2.94','You multiplied. With 12 ÷ n = 3, do you find n by 12 × 3?'],['2.4','Right digits. Did both points move 2 places?'],['240','Right digits. Did both points move 2 places?']]},
 s:{q:'48 ÷ n = 6. What is n?',a:'8',w:'n = 48 ÷ 6 = <b>8</b>. To find the number you divided by, divide again.',h:'48 shared into how many groups gives 6?',m:[]},
 t:{q:'7.8 ÷ n = 0.65. What is n?',a:'12',w:'n = 7.8 ÷ 0.65. Move both points 2 places: 780 ÷ 65 = <b>12</b>.',h:'Same as 12 ÷ n = 3. Divide to find n.',m:[['5.07','You multiplied. Divide to find n.'],['1.2','Right digits. Did both points move 2 places?']]}},
{n:'Biggest remainder',k:{q:'A number ÷ 36 = 14 with a remainder. What is the BIGGEST the number could be?',a:'539',w:'The remainder must be smaller than 36, so the biggest is 35. 14 × 36 = 504. 504 + 35 = <b>539</b>.',h:'What is the biggest remainder you can have when you divide by 36?',m:[['504','That has no remainder at all. Can you go bigger?'],['540','540 ÷ 36 is exactly 15. One too many.']]},
 s:{q:'You divide by 8. What is the biggest remainder you can get?',a:'7',w:'With 8 left you could make one more group. So the biggest is <b>7</b>.',h:'If 8 were left over, could you make one more group?',m:[['8','With 8 left, could you make one more group?'],['9','With 9 left, could you make one more group?']]},
 t:{q:'A number ÷ 45 = 12 with a remainder. What is the BIGGEST the number could be?',a:'584',w:'Biggest remainder: 44. 12 × 45 = 540. 540 + 44 = <b>584</b>.',h:'What is the biggest remainder when you divide by 45?',m:[['540','That has no remainder. Can you go bigger?'],['585','585 ÷ 45 is exactly 13. One too many.']]}},
{n:'Robot speed',k:{q:'A robot rolls 0.36 m in 0.8 seconds. At the same speed, how many meters does it roll in 5 seconds?',a:'2.25',w:'In 1 second: 0.36 ÷ 0.8 = 3.6 ÷ 8 = 0.45 m. In 5 seconds: 0.45 × 5 = <b>2.25</b> m.',h:'First find how far it goes in ONE second.',m:[['0.45','That is 1 second. The question asks about 5.'],['1.8','You skipped a step. 0.36 m took 0.8 of a second, not 1 second.']]},
 s:{q:'A robot rolls 2.4 m in 0.6 seconds. How many meters does it roll in 1 second?',a:'4',w:'2.4 ÷ 0.6 = 24 ÷ 6 = <b>4</b> m.',h:'1 second is longer than 0.6, so it goes farther than 2.4 m.',m:[['1.44','You multiplied. In 1 second it must go farther than 2.4 m.']]},
 t:{q:'A drone flies 0.54 km in 0.9 minutes. At the same speed, how many km does it fly in 7 minutes?',a:'4.2',w:'In 1 minute: 0.54 ÷ 0.9 = 5.4 ÷ 9 = 0.6 km. In 7 minutes: 0.6 × 7 = <b>4.2</b> km.',h:'First find ONE minute.',m:[['0.6','That is 1 minute. The question asks about 7.'],['3.78','0.54 km took 0.9 of a minute, not 1 minute.']]}},
{n:'Strange divisor',k:{q:'15.6 ÷ n gives an answer 100 TIMES BIGGER than 15.6. What is n?',a:'0.01',w:'100 times bigger is 1,560. 15.6 ÷ <b>0.01</b> = 1,560, because one hundred pieces of 0.01 fit in every 1.',h:'Dividing by a number smaller than 1 makes the answer bigger. How small must n be?',m:[['100','15.6 ÷ 100 = 0.156. That got smaller.'],['0.1','That makes it 10 times bigger. Not enough yet.'],['1560','That is the answer to the division. What is n?']]},
 s:{q:'How many pieces of 0.1 fit into 3?',a:'30',w:'Ten pieces of 0.1 fit in 1, so 30 fit in 3. 3 ÷ 0.1 = <b>30</b>.',h:'How many 0.1s fit into 1?',m:[['0.3','Is there more than one small piece inside 3?']]},
 t:{q:'4.2 ÷ n gives an answer 1,000 TIMES BIGGER than 4.2. What is n?',a:'0.001',w:'4.2 ÷ <b>0.001</b> = 4,200. One thousand pieces of 0.001 fit in every 1.',h:'How many times does n fit into 1?',m:[['1000','That makes it 1,000 times smaller.'],['0.01','That makes it only 100 times bigger.']]}},
{n:'Pizza bill',k:{q:'6 friends share a $52.50 pizza bill equally. Then each one adds a $1.75 tip. How many dollars does EACH friend pay?',a:'10.50',w:'$52.50 ÷ 6 = $8.75. Then $8.75 + $1.75 = <b>$10.50</b>.',h:'Share first. Then add the tip.',m:[['8.75','That is the share. What about the tip?'],['9.04','Each friend adds the whole $1.75. Do not share the tip.']]},
 s:{q:'$25.80 is shared equally by 6 friends. How many dollars does each pay?',a:'4.30',w:'25 ÷ 6 = 4, left 1. Then 18 ÷ 6 = 3, then 0. <b>$4.30</b>.',h:'The point goes straight up.',m:[]},
 t:{q:'8 friends share a $70.80 bill equally. Then each one adds a $2.15 tip. How many dollars does EACH friend pay?',a:'11',w:'$70.80 ÷ 8 = $8.85. Then $8.85 + $2.15 = <b>$11.00</b>.',h:'Share first. Then add the tip.',m:[['8.85','That is the share. What about the tip?']]}},
{n:'Broken digit',k:{q:'One digit is smudged: 3.▢ × 0.6 = 2.22. What is the missing digit?',a:'7',w:'2.22 ÷ 0.6 = 22.2 ÷ 6 = 3.7. The missing digit is <b>7</b>.',h:'Undo the multiplication. What is 2.22 ÷ 0.6?',m:[['3.7','Yes, that is the whole number. Which digit was smudged?']]},
 s:{q:'n × 4 = 9.2. What is n?',a:'2.3',w:'9.2 ÷ 4 = <b>2.3</b>. Division undoes multiplication.',h:'Undo × 4.',m:[['36.8','You multiplied. Undo × 4 by dividing.']]},
 t:{q:'One digit is smudged: 4.▢ × 0.7 = 3.22. What is the missing digit?',a:'6',w:'3.22 ÷ 0.7 = 32.2 ÷ 7 = 4.6. The missing digit is <b>6</b>.',h:'What is 3.22 ÷ 0.7?',m:[['4.6','Yes, that is the whole number. Which digit was smudged?']]}},
{n:'Two gardens',k:{q:'Garden A is 6.5 m by 4.2 m. Garden B is 5.4 m by 5.1 m. How many square meters BIGGER is the bigger garden?',a:'0.24',w:'A: 6.5 × 4.2 = 27.30. B: 5.4 × 5.1 = 27.54. 27.54 − 27.30 = <b>0.24</b>.',h:'Find both areas. Then subtract.',m:[['27.54','That is garden B. How much bigger is it?'],['27.3','That is garden A. How much bigger is the other one?'],['24','Check the point. Both areas are about 27.']]},
 s:{q:'A garden is 3.5 m by 2.4 m. What is its area in square meters?',a:'8.4',w:'35 × 24 = 840. Two decimal places: 8.40 = <b>8.4</b>.',h:'About 4 × 2 = 8. Multiply 35 × 24, then place the point.',m:[['84','Is it really that big? About 4 × 2.'],['6.2','Multiply every part by every part, not just 3 × 2 and 5 × 4.']]},
 t:{q:'Rug A is 7.5 m by 3.2 m. Rug B is 4.9 m by 4.8 m. How many square meters BIGGER is the bigger rug?',a:'0.48',w:'A: 7.5 × 3.2 = 24.00. B: 4.9 × 4.8 = 23.52. 24.00 − 23.52 = <b>0.48</b>.',h:'Find both areas. Then subtract.',m:[['24','That is rug A. How much bigger is it?'],['23.52','That is rug B. How much bigger is the other one?']]}},
{n:'Race finish',k:{q:'Leo finishes a race in 12.07 seconds. Mia is 0.385 seconds FASTER. What is her time in seconds?',a:'11.685',w:'Faster means less time. 12.070 − 0.385 = <b>11.685</b>.',h:'Faster means LESS time. Write 12.07 as 12.070 first.',m:[['12.455','You added. Does a faster runner take more time?'],['11.785','One borrow went wrong. Check by adding 0.385 back.'],['11.695','Write 12.070. The last column is 0 − 5, so you must borrow.']]},
 s:{q:'5.2 − 0.75 = ?',a:'4.45',w:'5.20 − 0.75 = <b>4.45</b>.',h:'Write 5.2 as 5.20 and line up the points.',m:[['4.55','Write 5.20. The last column is 0 − 5, so borrow.']]},
 t:{q:'Zoe swims a lap in 30.04 seconds. Max is 0.268 seconds FASTER. What is his time in seconds?',a:'29.772',w:'30.040 − 0.268 = <b>29.772</b>.',h:'Write 30.04 as 30.040.',m:[['30.308','You added. Does a faster swimmer take more time?']]}},
{n:'Power mix',k:{q:'0.52 × 10³ + 340 ÷ 10² = ?',a:'523.4',w:'0.52 × 1,000 = 520. 340 ÷ 100 = 3.4. 520 + 3.4 = <b>523.4</b>.',h:'Do the × part and the ÷ part first. Add last.',m:[['55.4','10³ is 1,000. Move 3 places.'],['554','Check 340 ÷ 100.'],['8.6','You added before you divided.']]},
 s:{q:'0.47 × 10³ = ?',a:'470',w:'10³ = 1,000. Move the point 3 places right: <b>470</b>.',h:'10³ is 10 × 10 × 10.',m:[['47','That is × 100.'],['14.1','10³ does not mean 10 × 3.']]},
 t:{q:'0.68 × 10³ + 250 ÷ 10² = ?',a:'682.5',w:'0.68 × 1,000 = 680. 250 ÷ 100 = 2.5. 680 + 2.5 = <b>682.5</b>.',h:'× and ÷ first. Add last.',m:[['70.5','10³ is 1,000. Move 3 places.']]}},
{n:'Stack of coins',k:{q:'A stack of coins is 4.2 cm tall. Each coin is 0.15 cm thick and worth $0.25. How many dollars is the stack worth?',a:'7',w:'Coins: 4.2 ÷ 0.15 = 420 ÷ 15 = 28. Money: 28 × $0.25 = <b>$7</b>.',h:'First: how many coins are in the stack?',m:[['28','That is the number of coins. What are they worth?'],['0.70','Check the number of coins: both points move 2 places.']]},
 s:{q:'A stack of books is 3.6 cm tall. Each book is 0.4 cm thick. How many books are there?',a:'9',w:'3.6 ÷ 0.4 = 36 ÷ 4 = <b>9</b>.',h:'How many 0.4s fit into 3.6?',m:[['0.9','Can there be less than 1 book in the stack?']]},
 t:{q:'A stack of tokens is 5.4 cm tall. Each token is 0.12 cm thick and worth $0.20. How many dollars is the stack worth?',a:'9',w:'Tokens: 5.4 ÷ 0.12 = 540 ÷ 12 = 45. Money: 45 × $0.20 = <b>$9</b>.',h:'First: how many tokens?',m:[['45','That is the number of tokens. What are they worth?']]}}
];
  var LEAD = function (s) { return s[0].toUpperCase() + s.slice(1); };
  var GENNEW = [
    function (lv) { return until(function () { var d = two(23, 48);
      if (lv < 2) { var a = two(41, 94), b = two(15, a - 11); if (a % 10 >= b % 10) return 0; return N(a + ' − ' + b + ' = ?  Careful: you need to borrow.', a - b, a + ' − ' + b + ' = <b>' + (a - b) + '</b>. Check: ' + (a - b) + ' + ' + b + ' = ' + a + '.', 'Borrow a ten.', [[a - b + 10, 'You borrowed, but the tens digit must go down by 1.']]); }
      var Q = ri(112, 389), n = Q * d, f = Math.floor(Q / 100), l = Math.floor(n / 100), r = l - f * d; if (n > 9999 || n < 1000 || r + 10 <= d || r < 1 || Q % 10 === 0) return 0;
      return N('Sam starts ' + comma(n) + ' ÷ ' + d + '. He says ' + d + ' goes into ' + l + ' ' + ['', 'one time', 'two times', 'three times'][f] + ', then writes ' + l + ' − ' + f * d + ' = ' + (r + 10) + '. But ' + (r + 10) + ' is bigger than ' + d + '! Fix his mistake. What is ' + comma(n) + ' ÷ ' + d + '?', Q, l + ' − ' + f * d + ' = <b>' + r + '</b>. Now keep going.<br>' + steps(n, d), 'Redo only the subtraction. The leftover must be smaller than ' + d + '.', []); }); },
    function (lv) { return until(function () { var w = pick(['rope', 'ribbon', 'wire', 'string']);
      if (lv < 2) { var e = two(11, 19), k = ri(3, 8), r1 = ri(1, 9), L1 = e * k + r1; return N('A ' + w + ' is ' + dec(L1, 1) + ' m long. You cut ' + k + ' pieces of ' + dec(e, 1) + ' m each. How many meters are left?', dec(r1, 1), k + ' × ' + dec(e, 1) + ' = ' + dec(e * k, 1) + '. Then ' + dec(L1, 1) + ' − ' + dec(e * k, 1) + ' = <b>' + dec(r1, 1) + '</b>.', 'First find how much the pieces use.', [[dec(e * k, 1), 'That is how much you used. How much is left?']]); }
      var d = two(25, 85), Q = ri(8, 28), r = ri(2, d - 1), L = Q * d + r; if (L % 10 || r === Q) return 0;
      return N('A ' + w + ' is ' + dec(L, 2) + ' m long. You cut as many ' + dec(d, 2) + ' m pieces as you can. How many METERS are left over?', dec(r, 2), L + ' ÷ ' + d + ' = ' + Q + ' full pieces. ' + Q + ' × ' + dec(d, 2) + ' = ' + dec(Q * d, 2) + ' m used. ' + dec(L, 2) + ' − ' + dec(Q * d, 2) + ' = <b>' + dec(r, 2) + '</b> m left.', 'How many full pieces? Then how much do they use?', [[Q, 'That is the number of pieces. How much is left?'], [r, 'That is the leftover after you moved the points. What is it in real meters?']]); }); },
    function (lv) { if (lv < 2) { var b = ri(4, 9), m = ri(6, 12); return N(b * m + ' ÷ n = ' + b + '. What is n?', m, 'n = ' + b * m + ' ÷ ' + b + ' = <b>' + m + '</b>. To find the number you divided by, divide again.', 'How do you find the number you divided by?', []); }
      var q = two(12, 96), n = two(12, 48), a = q * n; return N(dec(a, 2) + ' ÷ n = ' + dec(q, 2) + '. What is n?', n, 'n = ' + dec(a, 2) + ' ÷ ' + dec(q, 2) + '. Move both points 2 places: ' + comma(a) + ' ÷ ' + q + ' = <b>' + n + '</b>.', 'Try it with easy numbers: 12 ÷ n = 3. How do you find n?', [[dec(a * q, 4), 'You multiplied. Divide to find n.'], [dec(n, 1), 'Right digits. Did both points move 2 places?'], [n * 10, 'Right digits. Did both points move 2 places?']]); },
    function (lv) { var d = lv < 2 ? ri(6, 40) : two(23, 68), Q = ri(11, 29);
      if (lv < 2) return N('You divide by ' + d + '. What is the biggest remainder you can get?', d - 1, 'With ' + d + ' left you could make one more group. So the biggest is <b>' + (d - 1) + '</b>.', 'If ' + d + ' were left over, could you make one more group?', [[d, 'With ' + d + ' left, could you make one more group?']]);
      return N('A number ÷ ' + d + ' = ' + Q + ' with a remainder. What is the BIGGEST the number could be?', d * Q + d - 1, 'Biggest remainder: ' + (d - 1) + '. ' + Q + ' × ' + d + ' = ' + comma(Q * d) + '. Add ' + (d - 1) + ': <b>' + comma(d * Q + d - 1) + '</b>.', 'What is the biggest remainder when you divide by ' + d + '?', [[d * Q, 'That has no remainder. Can you go bigger?'], [d * Q + d, 'That divides exactly. One too many.']]); },
    function (lv) { var w = pick([['robot rolls', 'second'], ['drone flies', 'second'], ['turtle walks', 'minute'], ['toy train goes', 'second']]), t = ri(3, 9), v, T;
      if (lv < 2) { v = two(12, 89); return N('A ' + w[0] + ' ' + dec(v * t, 2) + ' m in 0.' + t + ' ' + w[1] + 's. How many meters in 1 ' + w[1] + '?', dec(v, 1), dec(v * t, 2) + ' ÷ 0.' + t + ' = ' + dec(v * t, 1) + ' ÷ ' + t + ' = <b>' + dec(v, 1) + '</b> m.', '1 ' + w[1] + ' is longer than 0.' + t + ', so the distance is longer too.', [[dec(v * t * t, 3), 'You multiplied. In 1 ' + w[1] + ' it must go farther.']]); }
      v = two(15, 95); T = ri(4, 9); return N('A ' + w[0] + ' ' + dec(v * t, 3) + ' m in 0.' + t + ' ' + w[1] + 's. At the same speed, how many meters in ' + T + ' ' + w[1] + 's?', dec(v * T, 2), 'In 1 ' + w[1] + ': ' + dec(v * t, 3) + ' ÷ 0.' + t + ' = ' + dec(v, 2) + ' m. Then ' + dec(v, 2) + ' × ' + T + ' = <b>' + dec(v * T, 2) + '</b> m.', 'First find how far in ONE ' + w[1] + '.', [[dec(v, 2), 'That is 1 ' + w[1] + '. The question asks about ' + T + '.'], [dec(v * t * T, 3), 'It took 0.' + t + ' of a ' + w[1] + ', not 1 whole ' + w[1] + '.']]); },
    function (lv) { var z = ri(1, 3), x = dec(two(13, 98), 1), k = ri(2, 12), one = dec(1, z), sm = Math.random() < 0.4;
      if (lv < 2) { z = ri(1, 2); return N('How many pieces of ' + dec(1, z) + ' fit into ' + k + '?', k * P10[z], P10[z] + ' pieces fit in every 1, so <b>' + k * P10[z] + '</b> fit in ' + k + '.', 'How many fit into 1?', [[dec(k, z), 'Is there more than one small piece inside ' + k + '?']], false); }
      return N(x + ' ÷ n gives an answer ' + comma(P10[z]) + ' TIMES ' + (sm ? 'SMALLER' : 'BIGGER') + ' than ' + x + '. What is n?', sm ? P10[z] : one, sm ? 'Dividing by a big number makes the answer smaller. n = <b>' + comma(P10[z]) + '</b>.' : comma(P10[z]) + ' pieces of ' + one + ' fit in every 1, so n = <b>' + one + '</b>.', 'Does n have to be bigger than 1 or smaller than 1?', [[sm ? one : P10[z], 'That changes the answer the wrong way.']], false); },
    function (lv) { var k = ri(4, 9), c = two(312, 989), t = two(105, 295); if (lv < 2) return N(money(k * c) + ' is shared equally by ' + k + ' friends. How many dollars does each pay?', dec(c, 2), money(k * c) + ' ÷ ' + k + ' = <b>' + money(c) + '</b>.', 'The point goes straight up.', []);
      return N(k + ' friends share a ' + money(k * c) + ' bill equally. Then each one adds a ' + money(t) + ' tip. How many dollars does EACH friend pay?', dec(c + t, 2), money(k * c) + ' ÷ ' + k + ' = ' + money(c) + '. Then add ' + money(t) + ': <b>' + money(c + t) + '</b>.', 'Share first. Then add the tip.', [[dec(c, 2), 'That is the share. What about the tip?']]); },
    function (lv) { var u = ri(2, 9), g = ri(1, 9), m = ri(3, 9), n = 10 * u + g; if (lv < 2) return N('n × ' + m + ' = ' + dec(n * m, 1) + '. What is n?', dec(n, 1), dec(n * m, 1) + ' ÷ ' + m + ' = <b>' + dec(n, 1) + '</b>. Division undoes multiplication.', 'Undo × ' + m + '.', [[dec(n * m * m, 1), 'You multiplied. Undo it by dividing.']]);
      return N('One digit is smudged: ' + u + '.▢ × 0.' + m + ' = ' + dec(n * m, 2) + '. What is the missing digit?', g, dec(n * m, 2) + ' ÷ 0.' + m + ' = ' + dec(n, 1) + '. The missing digit is <b>' + g + '</b>.', 'Undo the multiplication.', [[dec(n, 1), 'Yes, that is the whole number. Which digit was smudged?']]); },
    function (lv) { return until(function () { var a = two(31, 79), b = two(23, 58), c = two(31, 79), d = two(23, 58), w = pick(['Garden', 'Rug', 'Field', 'Poster']), A = a * b, B = c * d, D = Math.abs(A - B);
      if (lv < 2) return N('A ' + w.toLowerCase() + ' is ' + dec(a, 1) + ' m by ' + dec(b, 1) + ' m. What is its area in square meters?', dec(A, 2), a + ' × ' + b + ' = ' + comma(A) + '. Two decimal places: <b>' + dec(A, 2) + '</b>.', 'Multiply without points, then place the point. Estimate to check.', [[dec(A, 1), 'Check the size with an estimate.']]);
      if (D < 5 || D > 90 || a === d) return 0; return N(w + ' A is ' + dec(a, 1) + ' m by ' + dec(b, 1) + ' m. ' + w + ' B is ' + dec(c, 1) + ' m by ' + dec(d, 1) + ' m. How many square meters BIGGER is the bigger one?', dec(D, 2), 'A: ' + dec(A, 2) + '. B: ' + dec(B, 2) + '. Subtract: <b>' + dec(D, 2) + '</b>.', 'Find both areas. Then subtract.', [[dec(A, 2), 'That is the area of A. How much bigger is the bigger one?'], [dec(B, 2), 'That is the area of B. How much bigger is the bigger one?']]); }); },
    function (lv) { return until(function () { var a = ri(11, 58) * 100 + ri(1, 9), b = two(123, 689), w = pick(['race', 'lap', 'sprint', 'bike run']), x = ri(31, 92), y = two(12, 98);
      if (lv < 2) return x * 10 % 100 >= y || x % 10 === 0 ? 0 : N(dec(x, 1) + ' − ' + dec(y, 2) + ' = ?', dec(x * 10 - y, 2), 'Write ' + dec(x, 1) + '0 − ' + dec(y, 2) + ' = <b>' + dec(x * 10 - y, 2) + '</b>.', 'Give both numbers two decimal places and line up the points.', [[dec(x * 10 - y + 10, 2), 'One borrow went wrong. Check by adding back.']]);
      return N('Ben finishes a ' + w + ' in ' + dec(a, 2) + ' seconds. Ivy is ' + dec(b, 3) + ' seconds FASTER. What is her time in seconds?', dec(a * 10 - b, 3), 'Faster means less time. ' + dec(a, 2) + '0 − ' + dec(b, 3) + ' = <b>' + dec(a * 10 - b, 3) + '</b>.', 'Faster means LESS time. Give both numbers three decimal places.', [[dec(a * 10 + b, 3), 'You added. Does a faster runner take more time?'], [dec(a * 10 - b + 100, 3), 'One borrow went wrong. Check by adding back.']]); }); },
    function (lv) { var a = two(13, 98), c = two(13, 98); if (lv < 2) return N(dec(a, 2) + ' × 10³ = ?', a * 10, '10³ = 1,000. Move the point 3 places right: <b>' + a * 10 + '</b>.', '10³ is 10 × 10 × 10.', [[a, 'That is × 100.']], false);
      return N(dec(a, 2) + ' × 10³ + ' + c * 10 + ' ÷ 10² = ?', dec(a * 100 + c, 1), dec(a, 2) + ' × 1,000 = ' + a * 10 + '. ' + c * 10 + ' ÷ 100 = ' + dec(c, 1) + '. Together: <b>' + dec(a * 100 + c, 1) + '</b>.', 'Do × and ÷ first. Add last.', [[dec(a * 10 + c, 1), '10³ is 1,000. Move 3 places.'], [a * 10 + c, 'Check the ÷ 10² part.']], false); },
    function (lv) { var th = two(12, 38), n = two(12, 48), c = pick([5, 10, 25, 50]), w = pick(['coins', 'tokens', 'badges']), o = w.slice(0, -1); if (lv < 2) { th = ri(3, 9); n = ri(6, 14); return N('A stack of books is ' + dec(th * n, 1) + ' cm tall. Each book is 0.' + th + ' cm thick. How many books are there?', n, dec(th * n, 1) + ' ÷ 0.' + th + ' = ' + th * n + ' ÷ ' + th + ' = <b>' + n + '</b>.', 'How many 0.' + th + 's fit?', [[dec(n, 1), 'Did both points move the same number of places?']]); }
      return N('A stack of ' + w + ' is ' + dec(th * n, 2) + ' cm tall. Each ' + o + ' is ' + dec(th, 2) + ' cm thick and worth ' + money(c) + '. How many dollars is the stack worth?', dec(n * c, 2), LEAD(w) + ': ' + dec(th * n, 2) + ' ÷ ' + dec(th, 2) + ' = ' + n + '. Money: ' + n + ' × ' + money(c) + ' = <b>' + money(n * c) + '</b>.', 'First: how many ' + w + ' are there?', [[n, 'That is how many there are. What are they worth?']]); }
  ];
  function genNew(i) { return function (lv, seen) {
    var w = NEW12[i], c = lv < 2 ? [w.s] : [w.k, w.t];
    for (var j = 0; j < c.length; j++) if (seen && seen.indexOf(c[j].q) < 0) return N(c[j].q, c[j].a, c[j].w, c[j].h, c[j].m);
    return GENNEW[i](lv); }; }
  var LES = ['5-5', '6-5', '6-5', '5-4', '6-5', '6-5', '6-3', '4-8', '4-6', '2-4', '6-1', '6-5'], NEWIDS = NEW12.map(function (x, i) { return 'n' + (i + 1); });

  // Order = importance: his own past misses first, newest topic first. les = lessons in his class book.
  var CORE = [['d65', '6-5 Divide by a decimal', 'shift and hidden zero'], ['z56', '5-6 Zero in the answer', ''], ['d65b', '6-5 Run out of digits', ''], ['s62', '6-2 Size of the answer', '6-1, 6-2'], ['m46', '4-6 Decimal × decimal', '4-5, 4-6'], ['c65', '6-5 Catch the mistake', ''], ['t65', '6-5 Three-step story', '4-6, 5-7, 6-5'], ['d64', '6-4 Small ÷ big', '6-3, 6-4'], ['b54', '5-4 Go backwards', ''], ['u65', '6-5 Better buy', ''], ['s58', '5-7 Bus story', '5-5, 5-7'], ['p53', '5-3 Area and perimeter', '5-3, 5-5'], ['p54', '5-4 Partial quotients', ''], ['e52', '5-2 Quick division', '5-1, 5-2'], ['n48', '4-8 Find the missing number', '4-7, 4-8'], ['c48', '4-4 Money and change', '4-2, 4-3, 4-4, 2-5'], ['p41', '4-1 Powers of 10', '1-1, 3-1, 4-1, 6-1'], ['x36', '3-6 Big multiplication', '3-3 to 3-7'], ['x37', '3-7 One more group', '3-2, 3-8'], ['a25', '2-5 Missing part', '2-1 to 2-5'], ['v14', '1-4 Place value', '1-2, 1-3, 1-4'], ['r16', '1-6 Rounding limits', '1-5, 1-6']];
  NEWIDS.forEach(function (id, i) { BOSS[id] = genNew(i); });
  CORE = NEWIDS.map(function (id, i) { return [id, LES[i] + ' ' + NEW12[i].n, '']; }).concat(CORE);

  // Older skills (seven lands, easier 6-1 to 6-4). Museum Scramble still records them; the stream no longer asks them.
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
  var OLD = SKILLS;
  SKILLS = CORE.map(function (c) { return { id: c[0], name: c[1], subj: 'math', core: 1, gen: BOSS[c[0]] }; });
  var BY = {}; SKILLS.concat(OLD).forEach(function (s) { BY[s.id] = s; });

  // ---------- state (shared by every page on this origin) ----------
  var mem = null;
  function blank() { var st = { v: 1, seq: 0, due: [], recent: [], pending: null, played: 0, sk: {} }; return st; }
  function load() {
    var st = null;
    try { st = JSON.parse(root.localStorage.getItem(KEY) || 'null'); } catch (e) { st = mem; }
    if (!st || st.v !== 1) st = mem || blank();
    SKILLS.concat(OLD).forEach(function (s) { if (!st.sk[s.id]) st.sk[s.id] = { streak: 0, n: 0, ok: 0, last: 0, t: 0 }; });
    if (st.pending && !(BY[st.pending.skill] || {}).core) st.pending = null;   // a question left over from the old set
    st.due = st.due.filter(function (d) { return (BY[d.skill] || {}).core; });
    if (!st.m1220) {   // once: drop the half-done old question, and bring in what he already answered in Five Gates or Ember Pit
      st.m1220 = 1; st.pending = null; st.chain = null; st.links = 0;
      st.seenq = (st.log || []).map(function (e) { return e.q; });
      try { var e = JSON.parse(root.localStorage.getItem('emberpit.math.1220') || 'null');
        for (var x in (e && e.r) || {}) { var v = e.r[x].k, id = 'n' + (+x + 1); if (v === undefined || !st.sk[id]) continue; st.sk[id] = { streak: v === 1 ? NEED : 0, n: 1, ok: v === 1 ? 1 : 0, last: 0, t: Date.now(), first: v === 1 ? 1 : 0, rung: v === 1 ? 2 : 1 }; st.seenq.push(NEW12[+x].k.q); }
      } catch (err) {}
      save(st);
    }
    return st;
  }
  function save(st) { mem = st; try { root.localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function mastered(st, id) { return st.sk[id].streak >= NEED; }

  // ROUND 1 order: one hardest question per type, turning through the topics (6, 5, 4, 3, 2, 1, then again),
  // so stopping early still leaves every topic tested. ROUND 2: only the misses, in CORE order, stepping back.
  var ROUND1 = NEWIDS.concat(['d65', 'z56', 'm46', 'x36', 'a25', 'v14', 'd65b', 'b54', 'n48', 'x37', 'r16', 's62', 's58', 'c48', 'c65', 'p53', 'p41', 't65', 'p54', 'd64', 'e52', 'u65']);
  function unmet(st) { return ROUND1.filter(function (id) { return st.sk[id].first === undefined; }).sort(function (a, b) { return (st.sk[a].later || 0) - (st.sk[b].later || 0); }); }   // skipped ones wait at the back
  function choose(st) {
    if (st.chain) return st.chain;   // in the middle of a step-back: stay on this skill
    var un = unmet(st); if (un.length) return un[0];   // Round 1: every type once before anything repeats
    st.turn = !st.turn;   // Round 2: every second turn opens a miss he has not worked on yet, so one hard type cannot block the rest
    var waiting = SKILLS.filter(function (x) { return st.sk[x.id].first === 0 && st.sk[x.id].n === 1 && (st.recent || []).indexOf(x.id) < 0; });
    if (st.turn && waiting.length) return waiting[0].id;
    for (var i = 0; i < st.due.length; i++) if (st.due[i].at <= st.seq) { var id = st.due[i].skill; st.due.splice(i, 1); return id; }
    var recent = st.recent || [], fresh = function (x) { return recent.indexOf(x.id) < 0; };
    var open = SKILLS.filter(function (x) { return !mastered(st, x.id); });   // already in order of importance
    var cand = open.filter(fresh);
    if (cand.length) return cand[0].id;
    if (open.length) return (open.filter(function (x) { return x.id !== recent[recent.length - 1]; })[0] || open[0]).id;   // beaten types come back only when nothing is open
    // nothing important is ready (few skills left, all just asked): review a mastered skill, the one seen longest ago
    var done = SKILLS.filter(function (x) { return mastered(st, x.id) && fresh(x); });
    if (done.length) { done.sort(function (a, b) { return st.sk[a.id].last - st.sk[b.id].last; }); return done[0].id; }
    return (open[0] || SKILLS[0]).id;
  }
  function idOf(it) { return it.kind === 'pick' ? it.q + '|' + it.a : it.q; }
  // The next question in the stream. An unanswered question stays pending, so it follows him into the next game.
  function next() {
    var st = load();
    if (st.pending && BY[st.pending.skill]) return st.pending;
    st.seq++;
    var id = choose(st), k = st.sk[id], lv = k.rung === undefined ? 2 : k.rung;   // always starts at the boss
    var seen = st.seenq || (st.seenq = []), item;
    for (var tr = 0; tr < 60; tr++) { item = BY[id].gen(lv, seen); if (seen.indexOf(idOf(item)) < 0) break; }   // the same question never comes twice
    st.seenq = seen.concat(idOf(item)).slice(-1500);
    item.skill = id; item.name = BY[id].name; item.subj = BY[id].subj; item.lv = lv; item.round = k.first === undefined ? 1 : 2; item.no = ROUND1.length - unmet(st).length + 1; item.total = ROUND1.length; item.les = (CORE.filter(function (c) { return c[0] === id; })[0] || [])[2];
    st.pending = item; st.recent = (st.recent || []).concat(id).slice(-2); k.last = st.seq;
    save(st); return item;
  }
  // Record a first-try result for a skill. Used by the stream overlay and by Museum Scramble.
  // Boss skills: right on the first meeting = done. A miss steps back one level at once, then climbs to the boss again
  // with new numbers; after a miss the boss must fall twice, the second time later.
  // First wrong try is saved at once, so leaving for another game does not give a fresh first try.
  function miss(v) { var st = load(); if (st.pending) { st.pending.missed = String(v); save(st); } }
  function recordCore(id, ok, typed) {
    var st = load(), k = st.sk[id], was = mastered(st, id), it = st.pending || {}, lv = it.lv === undefined ? 2 : it.lv, cold = k.first === undefined;
    k.n++; k.t = Date.now(); if (ok) k.ok++; if (cold) k.first = ok ? 1 : 0;
    st.log = (st.log || []).concat({ t: Date.now(), id: id, lv: lv, q: it.q, a: it.a, ok: ok ? 1 : 0, typed: typed === undefined ? '' : String(typed) }).slice(-300);
    st.links = cold ? 0 : (st.links || 0) + 1;
    if (cold) { k.rung = ok ? 2 : 1; k.streak = ok ? NEED : 0; st.chain = null; }   // Round 1: note it and move on
    else if (!ok) { k.streak = 0; k.rung = Math.max(0, lv - 1); st.chain = id; }
    else if (lv < 2) { k.rung = lv + 1; st.chain = id; }
    else { k.rung = 2; k.streak = cold || was ? NEED : Math.min(NEED, Math.max(2, k.streak + 1)); st.chain = null; }
    st.due = st.due.filter(function (d) { return d.skill !== id; });
    var again = !!st.chain && st.links < 5;   // five in a row at most, then he plays and it comes back
    if (st.chain && !again) { st.due.push({ skill: id, at: st.seq + 2 }); st.chain = null; }
    if (!st.chain) { st.links = 0; if (k.streak === 2) st.due.push({ skill: id, at: st.seq + 4 }); }
    var left = unmet(st).length;
    if (cold) again = left > 0 && left % 2 === 1;   // Round 1 comes in pairs, then play
    st.pending = null; save(st);
    var sum = summary();
    try { root.dispatchEvent(new CustomEvent('pqs:update', { detail: sum })); } catch (e) {}
    return { mastered: mastered(st, id), newly: mastered(st, id) && !was, cold: cold && ok, r1done: cold && !left, firsts: sum.list.filter(function (x) { return x.first; }).length, streak: k.streak, again: again, all: sum.mastered === sum.total, sum: sum };
  }
  function record(id, ok, fromStream, typed) {
    if (!BY[id]) return null;
    if (BY[id].core) return recordCore(id, ok, typed);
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
    var st = load(), list = SKILLS.map(function (s) { var k = st.sk[s.id]; return { id: s.id, name: s.name, subj: s.subj, streak: k.streak, n: k.n, ok: k.ok, first: k.first, mastered: k.streak >= NEED }; });
    return { total: list.length, mastered: list.filter(function (x) { return x.mastered; }).length, list: list, need: NEED };
  }
  // Seconds of play between questions: sooner after a miss, slower once everything is mastered.
  function interval() {
    var st = load(), sum = summary();
    if (sum.mastered === sum.total) return 180000;
    if (st.pending && !st.passed) return 10000;
    return sum.list.some(function (x) { return x.first === undefined; }) ? 45000 : 75000;   // bosses he has not met come fast, while he is fresh
  }
  // First visit in 3 hours with work left: the hardest question comes first, before any play.
  function fresh() { var st = load(), now = Date.now(), old = !st.seen || now - st.seen > 3 * 3600 * 1000; st.seen = now; save(st); var s = summary(); return (!!st.pending && !st.passed) || (old && !st.passed && s.mastered < s.total); }   // an unfinished question is waiting in the next game too
  function played(add) { var st = load(); if (add === 0) st.played = 0; else if (add) st.played = (st.played || 0) + add; if (add !== undefined) save(st); return st.played || 0; }
  // Pass: the question stays open, he plays a full stretch, and the SAME question is there at the next stop, in any game.
  function pass(on) { var st = load(); st.passed = on === false ? 0 : 1; save(st); return !!st.pending; }
  // The Postpone button: no score, the type goes to the back of the line and returns with new numbers. A wrong first try still counts as a miss.
  function later() { var st = load(), p = st.pending; if (!p) return false; if (p.missed !== undefined) { recordCore(p.skill, false, p.missed); return true; }
    var k = st.sk[p.skill]; st.laters = (st.laters || 0) + 1; k.later = st.laters;
    st.due = st.due.filter(function (d) { return d.skill !== p.skill; }); if (k.first !== undefined) st.due.push({ skill: p.skill, at: st.seq + 6 });
    st.chain = null; st.links = 0; st.pending = null; save(st); return true; }
  // Tutor only, Ctrl+Shift+S: he already did this one elsewhere. Set the type aside, no score, and open the next question.
  function skip() { var st = load(), p = st.pending; if (!p) return false; var k = st.sk[p.skill]; k.first = 1; k.streak = NEED; k.rung = 2; k.skipped = 1;
    st.due = st.due.filter(function (d) { return d.skill !== p.skill; }); st.chain = null; st.links = 0; st.pending = null; save(st); return true; }
  if (root.addEventListener) root.addEventListener('keydown', function (e) { if (e.ctrlKey && e.shiftKey && e.code === 'KeyS') { e.preventDefault(); e.stopImmediatePropagation(); if (root.PQS.onSkip) root.PQS.onSkip(); } }, true);
  function reset() { mem = null; try { root.localStorage.removeItem(KEY); } catch (e) {} }

  root.PQS = { skills: SKILLS.map(function (s) { return { id: s.id, name: s.name, subj: s.subj }; }), next: next, record: record, summary: summary, interval: interval, miss: miss, skip: skip, later: later, pass: pass, fresh: fresh, log: function () { return load().log || []; }, played: played, reset: reset,
    parseNum: parseNum, numEq: numEq, hint: hint, _gen: function (id, lv, seen) { var it = BY[id].gen(lv, seen); it.skill = id; return it; }, _state: load };
  if (/[?&]stream=reset\b/.test((root.location && root.location.search) || '')) reset();
})(typeof window !== 'undefined' ? window : globalThis);
