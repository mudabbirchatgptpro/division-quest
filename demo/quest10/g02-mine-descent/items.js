/* Deep Mine Descent: item bank. Every math answer is computed here, never typed by hand. */
(function (root) {
  'use strict';

  function longDiv(dividend, divisor) {
    var ds = String(dividend).split('').map(Number);
    var idx = 0, partial = ds[0];
    while (partial < divisor && idx < ds.length - 1) { idx++; partial = partial * 10 + ds[idx]; }
    var cycles = [];
    for (var p = idx; p < ds.length; p++) {
      if (p > idx) partial = cycles[cycles.length - 1].rem * 10 + ds[p];
      var q = Math.floor(partial / divisor), prod = q * divisor, rem = partial - prod;
      cycles.push({ p: p, partial: partial, q: q, prod: prod, rem: rem });
    }
    var quotient = Math.floor(dividend / divisor), remainder = dividend % divisor;
    var qs = Number(cycles.map(function (c) { return c.q; }).join(''));
    if (qs !== quotient || cycles[cycles.length - 1].rem !== remainder) throw new Error('longDiv mismatch ' + dividend + '/' + divisor);
    var steps = [];
    cycles.forEach(function (c, k) {
      steps.push({ t: 'div', k: k, ans: c.q });
      steps.push({ t: 'mul', k: k, ans: c.prod });
      steps.push({ t: 'sub', k: k, ans: c.rem });
      if (k < cycles.length - 1) steps.push({ t: 'bring', k: k, ans: ds[c.p + 1] });
    });
    return { dividend: dividend, divisor: divisor, digits: ds, idx: idx, cycles: cycles, steps: steps, quotient: quotient, remainder: remainder };
  }

  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function ansStr(q, r) { return r ? q + ' R ' + r : String(q); }

  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var R = rng(20261121);
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  var items = [];
  var nextId = 1;
  function add(o) { o.id = 'i' + (nextId++); items.push(o); return o; }

  // ---------- Full step-by-step long division (drill layers) ----------
  function divItem(dividend, divisor, pool, tier) {
    var P = longDiv(dividend, divisor);
    var hasZero = P.cycles.some(function (c) { return c.q === 0; });
    return add({
      type: 'div', pool: pool, tier: tier,
      skill: hasZero ? 'zero' : 'dmsb',
      prompt: 'Drill it step by step: ' + fmt(dividend) + ' ÷ ' + divisor,
      answer: ansStr(P.quotient, P.remainder),
      dividend: dividend, divisor: divisor, hasZero: hasZero
    });
  }
  // Stage 1: 3-digit by 2-digit, two quotient digits (difficulty 3)
  [[736, 32], [925, 37], [782, 23], [945, 35], [896, 32], [879, 24], [917, 37], [958, 43], [673, 21], [988, 38], [851, 23], [744, 31]]
    .forEach(function (p) { divItem(p[0], p[1], 'div1', 3); });
  // Stage 2: 4-digit by 2-digit, no zeros in the quotient (difficulty 4)
  [[4512, 32], [3725, 25], [5873, 41], [2958, 17], [7346, 53], [6427, 29], [8394, 62], [4675, 36], [9213, 27], [5986, 44]]
    .forEach(function (p) { divItem(p[0], p[1], 'div2', 4); });
  // Stage 3/4: quotient-zero traps, cave pockets (difficulty 4-5)
  [[8120, 40], [4520, 15], [8463, 42], [7245, 35], [9156, 45], [6542, 32], [5280, 26], [7854, 39], [4830, 23], [6150, 41], [9020, 44], [3672, 18]]
    .forEach(function (p) { divItem(p[0], p[1], 'div3', 5); });
  // Boss: 4-digit with zeros, some with two zeros (difficulty 5)
  [[8432, 42], [9180, 45], [7560, 36], [8216, 41], [9963, 33], [6124, 61]]
    .forEach(function (p) { divItem(p[0], p[1], 'boss', 5); });
  // Secret: diamond tunnel
  divItem(9045, 45, 'secret', 5);

  // ---------- Estimate the quotient digit (multiple choice) ----------
  [[312, 47], [185, 23], [247, 38], [156, 29], [403, 58], [275, 46], [189, 27], [344, 49], [512, 68], [233, 39], [167, 19], [421, 73], [298, 34], [376, 62], [455, 57], [263, 88]]
    .forEach(function (p) {
      var partial = p[0], d = p[1], q = Math.floor(partial / d);
      var trunc = Math.floor(partial / (Math.floor(d / 10) * 10));
      var set = [q];
      [trunc, q + 1, q - 1, q + 2].forEach(function (v) { if (v >= 1 && v <= 9 && set.indexOf(v) < 0 && set.length < 4) set.push(v); });
      add({
        type: 'est', pool: 'est', tier: 3, skill: 'est',
        prompt: 'How many ' + d + 's fit in ' + partial + '?',
        answer: String(q), choices: shuffle(set.map(String)),
        partial: partial, divisor: d, trunc: trunc
      });
    });

  // ---------- Sonar-check Mr. Mudabbir's claims ----------
  [[3204, 36, 89, 0], [6180, 30, 26, 0], [2537, 43, 59, 0], [7346, 53, 138, 22], [5873, 41, 143, 10], [9156, 45, 23, 21],
   [1872, 24, 78, 0], [4675, 36, 129, 21], [8394, 62, 135, 24], [7245, 35, 27, 0], [2958, 17, 174, 0], [6427, 29, 221, 9]]
    .forEach(function (c) {
      var dividend = c[0], d = c[1], cq = c[2], cr = c[3];
      var truth = Math.floor(dividend / d) === cq && dividend % d === cr;
      var sonar = cq * d + cr;
      add({
        type: 'claim', pool: 'claim', tier: 4, skill: 'check',
        prompt: 'Mr. Mudabbir says ' + fmt(dividend) + ' ÷ ' + d + ' = ' + ansStr(cq, cr) + '. Sonar check: ' + cq + ' × ' + d + ' + ' + cr + ' = ?',
        answer: String(sonar), verdict: truth ? 'right' : 'wrong',
        dividend: dividend, divisor: d, cq: cq, cr: cr, sonar: sonar
      });
    });

  // ---------- Skipped-zero repair (typed) ----------
  [[6180, 30, 26], [7245, 35, 27], [3672, 18, 24], [4830, 23, 21], [9180, 45, 24], [7560, 36, 21], [8160, 40, 24], [6324, 31, 24]]
    .forEach(function (z) {
      var q = z[0] / z[1];
      if (q !== Math.floor(q)) throw new Error('zspot not exact ' + z);
      add({
        type: 'zspot', pool: 'zspot', tier: 4, skill: 'zero',
        prompt: 'Sam drilled ' + fmt(z[0]) + ' ÷ ' + z[1] + ' and got ' + z[2] + '. He fell into a cave pocket! Type the correct quotient.',
        answer: String(q), dividend: z[0], divisor: z[1], wrong: z[2]
      });
    });

  // ---------- Remainder crates (word problems) ----------
  var crateT = [
    ['A school trip has {a} students. Each bus holds {b}. How many buses are needed?', 236, 28, 'up'],
    ['Rolf\'s treat factory makes {a} cat treats and packs {b} in each bag. How many FULL bags can it sell?', 340, 24, 'drop'],
    ['A miner splits {a} gems into pouches of {b}. How many gems are left over?', 500, 32, 'rem'],
    ['{a} ore chunks must ride in carts that hold {b} each. How many carts move ALL the ore?', 462, 25, 'up'],
    ['A rope {a} cm long is cut into pieces {b} cm long. How many full pieces can you cut?', 315, 18, 'drop'],
    ['{a} crayons are shared equally by {b} kids. How many crayons are left for the teacher?', 278, 26, 'rem'],
    ['A camp has {a} kids, and each tent sleeps {b}. How many tents are needed so everyone has a bed?', 175, 12, 'up'],
    ['Parker has ${a}. Power cells cost ${b} each. How many power cells can he buy?', 395, 45, 'drop'],
    ['{a} track pieces get packed {b} to a box. How many boxes to pack every piece?', 1000, 64, 'up'],
    ['{a} marbles go into bags of {b}. How many marbles do NOT make a full bag?', 730, 32, 'rem'],
    ['An elevator carries {b} miners. {a} miners are waiting. How many trips until all are down?', 200, 14, 'up'],
    ['A farm has {a} eggs and {b} fit in a crate. How many crates can be filled?', 600, 36, 'drop'],
    ['Each lantern needs {b} batteries. With {a} batteries, how many lanterns light up fully?', 260, 15, 'drop'],
    ['A comic series has {a} pages. Parker reads {b} pages a day. How many days to finish it?', 1250, 45, 'up'],
    ['{a} stickers are shared equally by {b} miners. How many stickers are left over?', 845, 31, 'rem']
  ];
  crateT.forEach(function (c) {
    var a = c[1], b = c[2], kind = c[3], q = Math.floor(a / b), r = a % b;
    var ans = kind === 'drop' ? q : kind === 'up' ? q + 1 : r;
    var ch = [String(q), String(q + 1), String(r), q + ' R ' + r];
    if (r === 0 || r === q || r === q + 1) throw new Error('crate not distinct ' + c[0]);
    add({
      type: 'crate', pool: 'crate', tier: 4, skill: 'crate',
      prompt: c[0].replace('{a}', fmt(a)).replace('{b}', b).replace('{a}', fmt(a)).replace('{b}', b),
      answer: String(ans), choices: shuffle(ch), kind: kind, a: a, b: b, q: q, r: r
    });
  });

  // ---------- Interleaved review from Gap 1 (decimals) and Gap 5 (conversions) ----------
  function decMul(x, y) {
    var px = (x.split('.')[1] || '').length, py = (y.split('.')[1] || '').length;
    var n = Number(x.replace('.', '')) * Number(y.replace('.', ''));
    var places = px + py, s = String(n);
    while (s.length <= places) s = '0' + s;
    var out = places ? s.slice(0, s.length - places) + '.' + s.slice(s.length - places) : s;
    if (out.indexOf('.') >= 0) out = out.replace(/0+$/, '').replace(/\.$/, '');
    return { ans: out, places: places };
  }
  [['0.3', '0.2'], ['0.4', '0.6'], ['1.2', '0.3'], ['0.06', '0.5'], ['2.5', '0.4'], ['0.7', '0.08']].forEach(function (p) {
    var r = decMul(p[0], p[1]);
    add({ type: 'review', pool: 'reviewDec', tier: 4, skill: 'decimal', decimal: true,
      prompt: 'Crystal lock: ' + p[0] + ' × ' + p[1] + ' = ?', answer: r.ans, x: p[0], y: p[1], places: r.places });
  });
  [['The worm napped for 1,440 minutes. How many HOURS is that? (60 minutes = 1 hour)', 1440, 60],
   ['The worm is 252 inches long. How many FEET is that? (12 inches = 1 foot)', 252, 12],
   ['A tunnel is 3,600 cm long. How many METERS is that? (100 cm = 1 m)', 3600, 100],
   ['The core is 5,280 feet down. How many YARDS? (3 feet = 1 yard)', 5280, 3]].forEach(function (c) {
    add({ type: 'review', pool: 'reviewConv', tier: 4, skill: 'convert',
      prompt: c[0], answer: String(c[1] / c[2]), a: c[1], b: c[2] });
  });

  // ---------- Solo drill: no scaffolding, solve it your way (difficulty 5) ----------
  [[7392, 32], [5418, 43], [8217, 39], [6435, 45], [9306, 47], [4087, 61], [7623, 28], [5040, 24], [8855, 35], [3965, 52], [6912, 34], [8540, 42]]
    .forEach(function (p) {
      var P = longDiv(p[0], p[1]);
      add({
        type: 'solo', pool: 'solo', tier: 5,
        skill: P.cycles.some(function (c) { return c.q === 0; }) ? 'zero' : 'dmsb',
        prompt: 'Solo drill, no hints: ' + fmt(p[0]) + ' ÷ ' + p[1] + ' = ? (type quotient, then remainder)',
        answer: ansStr(P.quotient, P.remainder), dividend: p[0], divisor: p[1], q: P.quotient, r: P.remainder
      });
    });

  // ---------- Pick the first chunk (where does the division start?) ----------
  [[4512, 32], [2958, 37], [1872, 24], [6427, 29], [1350, 45], [8394, 62], [3725, 41], [5873, 67], [2516, 34], [9213, 27], [1404, 52], [7346, 53]]
    .forEach(function (p) {
      var P = longDiv(p[0], p[1]), s = String(p[0]);
      var ch = [s.slice(0, 1), s.slice(0, 2), s.slice(0, 3)];
      var ans = String(P.cycles[0].partial);
      if (ch.indexOf(ans) < 0) throw new Error('chunk answer missing ' + p);
      add({
        type: 'chunk', pool: 'chunk', tier: 3, skill: 'start',
        prompt: 'Starting chunk: for ' + fmt(p[0]) + ' ÷ ' + p[1] + ', which number do you divide FIRST?',
        answer: ans, choices: ch, dividend: p[0], divisor: p[1]
      });
    });

  root.MD = { items: items, longDiv: longDiv, fmt: fmt, ansStr: ansStr };
})(typeof window !== 'undefined' ? window : globalThis);
