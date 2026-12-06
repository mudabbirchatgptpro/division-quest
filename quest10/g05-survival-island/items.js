/* Castaway Craft: item bank. Every answer is computed in code. */
(function (root) {
'use strict';
const r3 = n => Math.round(n * 1000) / 1000;
const fmt = n => r3(n).toLocaleString('en-US', { maximumFractionDigits: 3 });

/* ---------------- RULES (boxed rule cards + animated worked examples) ---------------- */
const RULES = {
  plan: {
    name: 'The 4-Step Survival Plan', icon: '🗺️', color: '#ff7a59',
    rule: ['1 ASK: read the LAST sentence. What is the question, in what unit?',
           '2 EXTRA: cross out numbers you do not need.',
           '3 PLAN the steps, then do them.',
           '4 CHECK: work backward.'],
    example: {
      story: 'A rope is 4 m long. Parker cuts off 75 cm. Rolf eats 3 fish. How many cm of rope are left?',
      steps: ['ASK: rope left, in **cm**',
              'EXTRA: ~~3 fish~~ has nothing to do with rope',
              'PLAN: change 4 m to cm, then subtract 75',
              '4 × 100 = 400 cm,  400 − 75 = **325 cm**',
              'CHECK: 325 + 75 = 400 cm = 4 m ✔']
    }
  },
  mlen: {
    name: 'Metric Length', icon: '📏', color: '#3fd0c9',
    rule: ['1 km = 1,000 m    1 m = 100 cm    1 cm = 10 mm',
           'BIG unit → small unit: MULTIPLY.',
           'small unit → BIG unit: DIVIDE.'],
    example: {
      story: 'Change 3.5 m to centimeters.',
      steps: ['m → cm is BIG → small, so **multiply**',
              '1 m = 100 cm, so × 100',
              '3.5 × 100 = **350 cm** (point jumps 2 places right)',
              'CHECK: 350 ÷ 100 = 3.5 m ✔']
    }
  },
  mmass: {
    name: 'Mass and Liquid (Metric)', icon: '⚖️', color: '#8be36b',
    rule: ['1 kg = 1,000 g        1 L = 1,000 mL',
           '"kilo" and "milli" both mean 1,000 steps.',
           'BIG → small: × 1,000.   small → BIG: ÷ 1,000.'],
    example: {
      story: 'A crate of coconuts is 2.4 kg. How many grams?',
      steps: ['kg → g is BIG → small: **multiply**',
              '1 kg = 1,000 g, so × 1,000',
              '2.4 × 1,000 = **2,400 g**',
              'CHECK: 2,400 ÷ 1,000 = 2.4 kg ✔']
    }
  },
  time: {
    name: 'Time Is Not Base 10', icon: '⏳', color: '#ffd166',
    rule: ['1 h = 60 min    1 min = 60 s    1 day = 24 h',
           'Trade in groups of 60, not 100.',
           '135 min = 2 h 15 min, NOT 1 h 35 min or 2.15 h.'],
    example: {
      story: 'Change 135 minutes to hours and minutes.',
      steps: ['How many 60s fit in 135?  60 × 2 = 120',
              'Leftover: 135 − 120 = 15',
              '135 min = **2 h 15 min**',
              'CHECK: 2 × 60 + 15 = 135 ✔']
    }
  },
  clen: {
    name: 'Customary Length', icon: '🦶', color: '#c08bff',
    rule: ['1 ft = 12 in     1 yd = 3 ft = 36 in',
           '1 mile = 5,280 ft',
           'Leftovers stay: 50 in = 4 ft 2 in  (50 ÷ 12 = 4 R2)'],
    example: {
      story: 'Change 50 inches to feet and inches.',
      steps: ['in → ft is small → BIG: **divide by 12**',
              '12 × 4 = 48, leftover 50 − 48 = 2',
              '50 in = **4 ft 2 in**',
              'CHECK: 4 × 12 + 2 = 50 ✔']
    }
  },
  cwt: {
    name: 'Weight and Liquid (Customary)', icon: '🥥', color: '#ff9ec7',
    rule: ['1 lb = 16 oz',
           '1 qt = 4 cups     1 gal = 4 qt = 16 cups',
           'BIG → small: multiply.  small → BIG: divide.'],
    example: {
      story: 'How many cups are in 3 gallons?',
      steps: ['gal → qt: 3 × 4 = 12 qt',
              'qt → cups: 12 × 4 = **48 cups**',
              'Shortcut: 1 gal = 16 cups, 3 × 16 = 48',
              'CHECK: 48 ÷ 16 = 3 gal ✔']
    }
  }
};
RULES.div = {
  name: 'Division Detective', icon: '➗', color: '#7cc0ff',
  rule: ['ESTIMATE first: round the divisor (48 → 50).',
         'Divisor too big for that part? Write a 0 in the quotient.',
         'CHECK: quotient × divisor + remainder = dividend. Then decide: drop it, round up, or the remainder IS the answer.'],
  example: {
    story: '6,180 g of fish shared by 30 castaways. How many g each?',
    steps: ['Estimate: 6,000 ÷ 30 = 200, so about 200',
            '61 ÷ 30 = 2, 1 left → bring down 8',
            '18 ÷ 30 = 0 → write **0** in the quotient!',
            '180 ÷ 30 = 6 → **206 g**',
            'CHECK: 206 × 30 = 6,180 ✔ (near 200 ✔)']
  }
};
const RULE_ORDER = ['plan', 'mlen', 'mmass', 'time', 'div', 'clen', 'cwt'];

/* "Try one with me": one guided item right after each rule card */
const TRY = {
  plan: { q: 'A raft is 3 m long. Parker adds 40 cm. Rolf naps 2 hours. How long is the raft now, in cm?', hint: 'ASK: cm. EXTRA: the nap. PLAN: 3 m → cm, then add 40.',
    answer: '340 cm', wrong: [['43 cm', 'You added 3 + 40 before matching units. 3 m = 300 cm first.'], ['342 cm', 'The 2 hours is the EXTRA number. Cross it out.'], ['3,040 cm', '1 m = 100 cm, not 1,000.']] },
  mlen: { q: '4.2 m = ? cm', hint: 'm → cm is BIG → small: multiply by 100.',
    answer: '420 cm', wrong: [['42 cm', 'That is × 10. 1 m = 100 cm, so × 100.'], ['4,200 cm', 'That is × 1,000 (km → m). 1 m = 100 cm.'], ['0.042 cm', 'You divided. BIG → small means MULTIPLY.']] },
  mmass: { q: '750 g = ? kg', hint: 'g → kg is small → BIG: divide by 1,000.',
    answer: '0.75 kg', wrong: [['7.5 kg', 'That is ÷ 100. kilo means 1,000.'], ['750,000 kg', 'You multiplied. small → BIG means DIVIDE.'], ['0.075 kg', 'That is ÷ 10,000. Only ÷ 1,000.']] },
  time: { q: '150 minutes = ?', hint: 'How many 60s fit in 150? Then find the leftover.',
    answer: '2 h 30 min', wrong: [['1 h 50 min', 'Base-10 trap: an hour is 60 minutes, not 100.'], ['2.30 h', '2 h 30 min is NOT 2.30 h. Keep hours and minutes.'], ['3 h 0 min', '3 h = 180 min. Too much.']] },
  div: { q: '4,120 ÷ 20 = ?', hint: 'Estimate: 4,000 ÷ 20 = 200. Watch the tens: 12 ÷ 20 = 0.',
    answer: '206', wrong: [['26', 'You skipped the 0. 26 is nowhere near the estimate of 200.'], ['260', 'The 0 is in the wrong place: 260 × 20 = 5,200.'], ['2,060', '2,060 × 20 = 41,200. Way too big. Estimate first!']] },
  clen: { q: '40 inches = ?', hint: 'in → ft: divide by 12 and keep the leftover inches.',
    answer: '3 ft 4 in', wrong: [['4 ft 0 in', 'That divides by 10. 1 ft = 12 in.'], ['3 ft 3 in', '3 × 12 = 36. Leftover: 40 − 36 = 4, not 3.'], ['480 ft', 'You multiplied. small → BIG means DIVIDE.']] },
  cwt: { q: '2 gallons = ? cups', hint: '1 gal = 4 qt and 1 qt = 4 cups, so 1 gal = 16 cups.',
    answer: '32 cups', wrong: [['8 cups', '8 is QUARTS. Keep going: × 4 again.'], ['20 cups', 'That is 2 × 10. Customary units are not base 10.'], ['4 cups', '4 cups is only one quart.']] },
};

/* ---------------- builders ---------------- */
function T(o) { o.kind = 'type'; return o; }
function M(o) { o.kind = 'mc'; o.choices = [o.answer].concat(o.wrong.map(w => w.v)); return o; }

/* Mr. Mudabbir check items: p = {v,u1,u2,f,sf,af,af2,why} */
function tutor(skill, diff, p) {
  const right = r3(p.v * p.f), shown = r3(p.v * p.sf), alt = r3(p.v * p.af), alt2 = r3(p.v * p.af2);
  const R = "He's RIGHT ✔";
  const wr = x => `He's WRONG: it's ${fmt(x)} ${p.u2}`;
  const isRight = shown === right;
  const o = {
    skill, diff, tutor: true,
    story: `Mr. Mudabbir yells from his raft: "${fmt(p.v)} ${p.u1} = ${fmt(shown)} ${p.u2}! Easy!"`,
    q: 'CHECK his work. Is he right?',
    fix: [p.why, `${fmt(p.v)} ${p.u1} = **${fmt(right)} ${p.u2}**`, isRight ? 'He was right this time. Checking still pays!' : 'Caught him!'],
  };
  if (isRight) {
    o.answer = R;
    o.wrong = [{ v: wr(alt), msg: 'He actually got this one. Check it: ' + p.why },
               { v: wr(alt2), msg: 'He actually got this one. Check it: ' + p.why }];
  } else {
    o.answer = wr(right);
    o.wrong = [{ v: R, msg: `Never trust, always CHECK. ${p.why}` },
               { v: wr(alt === shown ? alt2 : alt), msg: `Close, but redo it. ${p.why}` }];
  }
  return M(o);
}

/* ---------------- templates ---------------- */
const TPL = {};
function def(key, skill, diff, params, make) { TPL[key] = { key, skill, diff, params, make }; }

/* ===== Rule: 4-step plan ===== */
def('P_ask', 'plan', 2, [
  { s: 'Parker collects #3# logs every hour for #4# hours. Each log is #2# m long. How many meters of log does he collect in all?',
    a: 'The total length of ALL the logs, in meters',
    w: [['The total NUMBER of logs', 'That is only the middle step. The last sentence ends with "meters".'],
        ['The length of ONE log', 'That is already given (2 m). The question wants all of them.'],
        ['How many hours he works', 'That is already given (4 hours).']] },
  { s: 'A bucket holds #5# L. Parker fills it #3# times and pours it all into a barrel. How many mL of water are in the barrel?',
    a: 'All the water in the barrel, in mL',
    w: [['All the water in the barrel, in liters', 'Read to the very end: it says mL. Liters is a stop on the way.'],
        ['How many times he fills the bucket', 'That is given (3 times).'],
        ['How much one bucket holds', 'That is given (5 L).']] },
  { s: 'Rolf naps #2# h #15# min in the morning and #50# min after lunch. How many minutes does Rolf nap in all?',
    a: 'Total nap time, in minutes',
    w: [['Total nap time, in hours', 'The last sentence says MINUTES.'],
        ['Only the morning nap', 'The question says "in all", so both naps.'],
        ['How much longer the morning nap is', 'No "how much longer" here. It says "in all".']] },
  { s: 'A #3# ft plank is cut into #4# equal pieces. How many inches long is each piece?',
    a: 'The length of ONE piece, in inches',
    w: [['The length of all the pieces together', '"Each piece" means one piece.'],
        ['The length of one piece, in feet', 'The question asks for INCHES.'],
        ['The number of pieces', 'That is given (4 pieces).']] },
], p => M({ story: p.s, q: 'What must your answer tell?', answer: p.a,
  wrong: p.w.map(x => ({ v: x[0], msg: x[1] })),
  fix: ['Read the LAST sentence first. That is the question.', 'Find the unit word in it.', 'So you are finding: **' + p.a + '**'] }));

def('P_cross', 'plan', 2, [[4, 3, 6], [2.5, 1.75, 5], [6, 2, 7], [1.2, 3.4, 4]], ([a, b, c]) => {
  const ans = r3((a + b) * 100);
  return T({ story: `Parker gathers #${fmt(a)}# m of vine in the morning and #${fmt(b)}# m in the afternoon. The sun sets in {${c}} hours.`,
    q: 'How many CENTIMETERS of vine does he have in all?', answer: ans, unit: 'cm',
    traps: [{ v: r3(a + b), msg: 'You stopped before converting. The question asks for CENTIMETERS: m → cm is × 100.' },
            { v: r3((a + b) * 1000), msg: '1 m = 100 cm, not 1,000 (1,000 is km → m).' },
            { v: r3((a + b + c) * 100), msg: 'You used the extra number! Sunset hours have nothing to do with vine.' }],
    fix: [`EXTRA: cross out ~~${c} hours~~`, 'PLAN: add the meters, then × 100', `${fmt(a)} + ${fmt(b)} = ${fmt(a + b)} m`, `${fmt(a + b)} × 100 = **${fmt(ans)} cm**`],
    check: `${fmt(ans)} ÷ 100 = ${fmt(a + b)} m ✔` });
});

def('P_plan', 'plan', 3, [[4, 75], [3, 45], [6, 130], [2, 85], [5, 260]], ([a, b]) => M({
  story: `Parker's rope is #${a}# m long. He cuts off #${b}# cm for a fishing line.`,
  q: 'PLAN: Which plan finds how many cm are left?',
  answer: `Change ${a} m to ${a * 100} cm, then subtract ${b}`,
  wrong: [{ v: `Subtract ${b} from ${a}`, msg: `${a} is meters and ${b} is centimeters. Units must match before you subtract.` },
          { v: `Change ${b} cm to ${fmt(b * 100)} m, then subtract`, msg: 'cm → m is small → BIG, so you would divide, and the question wants cm anyway.' },
          { v: `Add ${a} and ${b}, then multiply by 100`, msg: 'The rope got SHORTER, so this needs subtraction.' }],
  fix: [`Units first: ${a} m = ${a * 100} cm`, `Then subtract: ${a * 100} − ${b} = **${a * 100 - b} cm**`] }));

def('P_check', 'plan', 3, [[2, 4, false], [3, 5, true], [1.2, 4, false], [4, 5, false], [2.5, 5, true]], ([k, n, ok]) => {
  const right = r3(k * 1000 / n), shown = ok ? right : r3(k * 100 / n);
  const o = { story: `Mr. Mudabbir splits a #${fmt(k)}# kg bag of rice into #${n}# equal bags. He says each bag is ${fmt(shown)} g.`,
    q: 'CHECK by working backward. Which is true?',
    fix: [`Work backward: ${n} × ${fmt(shown)} g = ${fmt(n * shown)} g`, `${fmt(k)} kg = ${fmt(k * 1000)} g`, `So each bag is **${fmt(right)} g**`] };
  const yes = `He's RIGHT: ${n} × ${fmt(shown)} g = ${fmt(k * 1000)} g`;
  if (ok) { o.answer = yes;
    o.wrong = [{ v: `He's WRONG: it's ${fmt(right / 10)} g`, msg: `That uses 1 kg = 100 g. Multiply back: ${n} × ${fmt(shown)} g = ${fmt(k * 1000)} g. He is right.` },
               { v: `He's WRONG: it's ${fmt(k / n)} g`, msg: `${fmt(k)} ÷ ${n} = ${fmt(k / n)} is in KILOGRAMS, not grams. Change kg to g first. He is right.` }];
  } else { o.answer = `He's WRONG: ${n} × ${fmt(shown)} g is only ${fmt(n * shown)} g`;
    o.wrong = [{ v: `He's RIGHT: it checks out`, msg: `${n} × ${fmt(shown)} g = ${fmt(n * shown)} g, but the bag is ${fmt(k * 1000)} g. He used 100 instead of 1,000.` },
               { v: `He's WRONG: it's ${fmt(k / n)} g`, msg: `${fmt(k)} ÷ ${n} = ${fmt(k / n)} is in KILOGRAMS. Change to grams first: ${fmt(k)} kg = ${fmt(k * 1000)} g.` }];
  }
  return M(o);
});

/* ===== Rule: metric length ===== */
def('L_km', 'mlen', 2, [3, 7, 2.5, 4.2, 0.6], k => T({ src: { n: k, f: 1000, a: 'km', b: 'm' }, q: `Convert: ${fmt(k)} km = ? m`, answer: r3(k * 1000), unit: 'm',
  traps: [{ v: r3(k * 100), msg: '1 km = 1,000 m, not 100.' }, { v: r3(k / 1000), msg: 'km → m is BIG → small: MULTIPLY, don\'t divide.' }],
  fix: ['km → m: BIG → small, so **multiply**', '1 km = 1,000 m', `${fmt(k)} × 1,000 = **${fmt(k * 1000)} m**`], check: `${fmt(k * 1000)} ÷ 1,000 = ${fmt(k)} km ✔` }));

def('L_m', 'mlen', 2, [6, 4.5, 12, 0.8, 3.05], m => T({ src: { n: m, f: 100, a: 'm', b: 'cm' }, q: `Convert: ${fmt(m)} m = ? cm`, answer: r3(m * 100), unit: 'cm',
  traps: [{ v: r3(m * 1000), msg: '1 m = 100 cm. You used 1,000 (that is for km).' }, { v: r3(m * 10), msg: '1 m = 100 cm, so × 100, not × 10.' }, { v: r3(m / 100), msg: 'm → cm is BIG → small: MULTIPLY.' }],
  fix: ['m → cm: BIG → small, **multiply**', '1 m = 100 cm', `${fmt(m)} × 100 = **${fmt(m * 100)} cm**`], check: `${fmt(m * 100)} ÷ 100 = ${fmt(m)} ✔` }));

def('L_cm_mc', 'mlen', 2, [250, 75, 1200, 40, 305], c => M({ q: `${fmt(c)} cm = ? m`, answer: `${fmt(c / 100)} m`,
  wrong: [{ v: `${fmt(c * 100)} m`, msg: 'cm → m is small → BIG: DIVIDE. Fewer big units!' },
          { v: `${fmt(c / 10)} m`, msg: '1 m = 100 cm, so divide by 100, not 10.' },
          { v: `${fmt(c / 1000)} m`, msg: 'Divide by 100, not 1,000. 1,000 is for km.' }],
  fix: ['cm → m: small → BIG, **divide**', '100 cm = 1 m', `${fmt(c)} ÷ 100 = **${fmt(c / 100)} m**`] }));

def('L_mm', 'mlen', 3, [90, 350, 1250, 7], mm => T({ src: { n: mm, f: 10, div: true, a: 'mm', b: 'cm' }, q: `Convert: ${fmt(mm)} mm = ? cm`, answer: r3(mm / 10), unit: 'cm',
  traps: [{ v: r3(mm * 10), msg: 'mm → cm is small → BIG: DIVIDE.' }, { v: r3(mm / 100), msg: '1 cm = 10 mm, so divide by 10.' }],
  fix: ['mm → cm: small → BIG, **divide**', '10 mm = 1 cm', `${fmt(mm)} ÷ 10 = **${fmt(mm / 10)} cm**`] }));

def('L_cmp', 'mlen', 3, [[2.5, 2400], [0.8, 900], [3, 3000], [1.2, 1150], [0.45, 500]], ([k, m]) => {
  const km = r3(k * 1000), A = `${fmt(k)} km`, B = `${fmt(m)} m`, E = 'They are equal';
  const ans = km > m ? A : km < m ? B : E;
  const why = `Change to the same unit: ${fmt(k)} km = ${fmt(km)} m.`;
  return M({ q: `Which is LONGER: ${fmt(k)} km or ${fmt(m)} m?`, answer: ans,
    wrong: [A, B, E].filter(x => x !== ans).map(x => ({ v: x, msg: why + ` Compare ${fmt(km)} m with ${fmt(m)} m.` })),
    fix: [why, `${fmt(km)} m vs ${fmt(m)} m`, `Answer: **${ans}**`] });
});

def('L_tutor', 'mlen', 3, [
  { v: 350, u1: 'cm', u2: 'm', f: 0.01, sf: 100, af: 0.1, af2: 0.001, why: 'cm → m is small → BIG: divide by 100.' },
  { v: 4.2, u1: 'km', u2: 'm', f: 1000, sf: 1000, af: 100, af2: 10, why: 'km → m: × 1,000.' },
  { v: 6, u1: 'm', u2: 'mm', f: 1000, sf: 100, af: 10, af2: 10000, why: '1 m = 100 cm and 1 cm = 10 mm, so 1 m = 1,000 mm.' },
  { v: 85, u1: 'mm', u2: 'cm', f: 0.1, sf: 0.1, af: 0.01, af2: 10, why: 'mm → cm: divide by 10.' },
], p => tutor('mlen', 3, p));

def('L_rope', 'mlen', 3, [[5, 85, 3], [3, 120, 6], [8, 245, 4], [2, 65, 9]], ([a, b, x]) => {
  const ans = a * 100 - b;
  return T({ story: `Parker's rope is #${a}# m long. He cuts off #${b}# cm to tie a fishing hook. He has {${x}} hooks in his pocket.`,
    q: 'How many cm of rope are left?', answer: ans, unit: 'cm',
    traps: [{ v: a * 1000 - b, msg: '1 m = 100 cm, not 1,000.' }, { v: a * 100 + b, msg: 'He CUT OFF rope, so subtract.' }, { v: a * 100 - b - x, msg: 'You used the extra number (the hooks)!' }],
    fix: [`EXTRA: ~~${x} hooks~~`, `${a} m = ${a * 100} cm`, `${a * 100} − ${b} = **${ans} cm**`], check: `${ans} + ${b} = ${a * 100} cm = ${a} m ✔` });
});

def('L_logs', 'mlen', 4, [[2, 35, 4], [1, 80, 5], [3, 15, 3], [2, 60, 6]], ([a, b, n]) => {
  const one = a * 100 + b, ans = one * n;
  return T({ story: `Each raft log is #${a}# m #${b}# cm long. Parker lays #${n}# logs end to end.`,
    q: 'How long is the row, in cm?', answer: ans, unit: 'cm',
    traps: [{ v: (a + b) * n, msg: `${a} m ${b} cm is not ${a + b} cm. Change the meters first: ${a} m = ${a * 100} cm.` },
            { v: one, msg: 'That is only ONE log. Now multiply by the number of logs.' },
            { v: (a * 1000 + b) * n, msg: '1 m = 100 cm, not 1,000.' }],
    fix: [`One log: ${a} m ${b} cm = ${a * 100} + ${b} = ${one} cm`, `${n} logs: ${one} × ${n} = **${ans} cm**`], check: `${ans} ÷ ${n} = ${one} ✔` });
});

def('L_trail', 'mlen', 4, [[2.4, 950], [3, 1250], [1.5, 680], [4.1, 2300]], ([k, m]) => {
  const ans = r3(k * 1000 - m);
  return T({ story: `The trail to the fresh-water spring is #${fmt(k)}# km long. Parker has walked #${fmt(m)}# m.`,
    q: 'How many more METERS must he walk?', answer: ans, unit: 'm',
    traps: [{ v: r3(k * 100 - m), msg: '1 km = 1,000 m, not 100.' }, { v: r3(k * 1000 + m), msg: '"How many more" means subtract what he already walked.' }],
    fix: [`${fmt(k)} km = ${fmt(k * 1000)} m`, `${fmt(k * 1000)} − ${fmt(m)} = **${fmt(ans)} m**`], check: `${fmt(ans)} + ${fmt(m)} = ${fmt(k * 1000)} ✔` });
});

/* ===== Rule: metric mass + liquid ===== */
def('M_kg', 'mmass', 2, [4, 2.5, 0.75, 9, 1.08], k => T({ src: { n: k, f: 1000, a: 'kg', b: 'g' }, q: `Convert: ${fmt(k)} kg = ? g`, answer: r3(k * 1000), unit: 'g',
  traps: [{ v: r3(k * 100), msg: '1 kg = 1,000 g, not 100.' }, { v: r3(k / 1000), msg: 'kg → g is BIG → small: MULTIPLY.' }],
  fix: ['kg → g: **multiply** by 1,000', `${fmt(k)} × 1,000 = **${fmt(k * 1000)} g**`], check: `${fmt(k * 1000)} ÷ 1,000 = ${fmt(k)} ✔` }));

def('M_g_mc', 'mmass', 2, [3500, 800, 12000, 450, 2050], g => M({ q: `${fmt(g)} g = ? kg`, answer: `${fmt(g / 1000)} kg`,
  wrong: [{ v: `${fmt(g * 1000)} kg`, msg: 'g → kg is small → BIG: DIVIDE.' },
          { v: `${fmt(g / 100)} kg`, msg: '1 kg = 1,000 g: divide by 1,000, not 100.' },
          { v: `${fmt(g / 10)} kg`, msg: '1 kg = 1,000 g: divide by 1,000.' }],
  fix: ['g → kg: small → BIG, **divide** by 1,000', `${fmt(g)} ÷ 1,000 = **${fmt(g / 1000)} kg**`] }));

def('M_L', 'mmass', 2, [3, 1.5, 0.25, 6.4], L => T({ src: { n: L, f: 1000, a: 'L', b: 'mL' }, q: `Convert: ${fmt(L)} L = ? mL`, answer: r3(L * 1000), unit: 'mL',
  traps: [{ v: r3(L * 100), msg: '1 L = 1,000 mL.' }, { v: r3(L / 1000), msg: 'L → mL is BIG → small: MULTIPLY.' }],
  fix: ['L → mL: **multiply** by 1,000', `${fmt(L)} × 1,000 = **${fmt(L * 1000)} mL**`] }));

def('M_mL', 'mmass', 3, [2500, 750, 4000, 1250], mL => T({ src: { n: mL, f: 1000, div: true, a: 'mL', b: 'L' }, q: `Convert: ${fmt(mL)} mL = ? L`, answer: r3(mL / 1000), unit: 'L',
  traps: [{ v: r3(mL * 1000), msg: 'mL → L is small → BIG: DIVIDE.' }, { v: r3(mL / 100), msg: 'Divide by 1,000, not 100.' }],
  fix: ['mL → L: **divide** by 1,000', `${fmt(mL)} ÷ 1,000 = **${fmt(mL / 1000)} L**`] }));

def('M_jug', 'mmass', 3, [[2, 3, 250, 5], [3, 4, 400, 7], [1.5, 2, 300, 6], [4, 5, 350, 8]], ([L, n, c, x]) => {
  const ans = r3(L * 1000 - n * c);
  return T({ story: `A water jug holds #${fmt(L)}# L. Parker pours out #${n}# cups of #${c}# mL each. He spots {${x}} crabs on the rocks.`,
    q: 'How many mL are left in the jug?', answer: ans, unit: 'mL',
    traps: [{ v: r3(L * 1000 - c), msg: `He poured ${n} cups, not 1. Multiply first: ${n} × ${c}.` },
            { v: r3(L * 100 - n * c), msg: '1 L = 1,000 mL.' }, { v: r3(L * 1000 - n * c - x), msg: 'The crabs are EXTRA. Cross them out!' }],
    fix: [`EXTRA: ~~${x} crabs~~`, `${fmt(L)} L = ${fmt(L * 1000)} mL`, `Poured: ${n} × ${c} = ${n * c} mL`, `${fmt(L * 1000)} − ${n * c} = **${fmt(ans)} mL**`],
    check: `${fmt(ans)} + ${n * c} = ${fmt(L * 1000)} ✔` });
});

def('M_fish', 'mmass', 4, [[6, 250], [8, 375], [5, 420], [12, 150]], ([n, g]) => {
  const ans = r3(n * g / 1000);
  return T({ story: `Parker catches #${n}# fish. Each fish weighs #${g}# g.`, q: 'What is their total mass in KILOGRAMS?', answer: ans, unit: 'kg',
    traps: [{ v: n * g, msg: `${n * g} is grams. The question asks for kg: ÷ 1,000.` }, { v: r3(n * g / 100), msg: '1 kg = 1,000 g, divide by 1,000.' }],
    fix: [`Total: ${n} × ${g} = ${n * g} g`, `g → kg: ${n * g} ÷ 1,000 = **${fmt(ans)} kg**`], check: `${fmt(ans)} × 1,000 = ${n * g} g ✔` });
});

def('M_bags', 'mmass', 4, [[2, 1350], [1.2, 875], [3.5, 2900], [5, 4625]], ([k, g]) => {
  const ans = r3(k * 1000 - g);
  return T({ story: `Bag A holds #${fmt(k)}# kg of nuts. Bag B holds #${fmt(g)}# g of nuts.`, q: 'How many GRAMS heavier is bag A?', answer: ans, unit: 'g',
    traps: [{ v: r3(g - k), msg: 'Units must match first! Change kg to g.' }, { v: r3(k * 100 - g), msg: '1 kg = 1,000 g.' }],
    fix: [`${fmt(k)} kg = ${fmt(k * 1000)} g`, `${fmt(k * 1000)} − ${fmt(g)} = **${fmt(ans)} g**`] });
});

def('M_tutor', 'mmass', 3, [
  { v: 2.5, u1: 'kg', u2: 'g', f: 1000, sf: 100, af: 10, af2: 10000, why: 'kg → g: × 1,000.' },
  { v: 750, u1: 'mL', u2: 'L', f: 0.001, sf: 0.001, af: 0.01, af2: 1000, why: 'mL → L: ÷ 1,000.' },
  { v: 3200, u1: 'g', u2: 'kg', f: 0.001, sf: 0.01, af: 1000, af2: 0.1, why: 'g → kg: ÷ 1,000, not ÷ 100.' },
  { v: 0.4, u1: 'L', u2: 'mL', f: 1000, sf: 40, af: 4, af2: 4000, why: 'L → mL: × 1,000. 0.4 × 1,000 = 400.' },
], p => tutor('mmass', 3, p));

/* ===== Rule: time ===== */
def('T_hmin', 'time', 2, [[2, 15], [3, 40], [1, 55], [4, 5]], ([h, m]) => T({ src: { n: h, f: 60, add: m, a: 'h', b: 'min' }, q: `Convert: ${h} h ${m} min = ? min`, answer: h * 60 + m, unit: 'min',
  traps: [{ v: h * 100 + m, msg: `An hour is 60 minutes, not 100. ${h} × 60 = ${h * 60}.` }, { v: h * 60, msg: `Don't forget the extra ${m} minutes.` }],
  fix: [`${h} h = ${h} × 60 = ${h * 60} min`, `${h * 60} + ${m} = **${h * 60 + m} min**`] }));

const hm = mn => `${Math.floor(mn / 60)} h ${mn % 60} min`;
function hmWrong(mn) {
  const q = Math.floor(mn / 60), r = mn % 60;
  return [{ v: `${Math.floor(mn / 100)} h ${mn % 100} min`, msg: 'An hour is 60 minutes, not 100. Trade in groups of 60.' },
          { v: `${q}.${String(r).padStart(2, '0')} h`, msg: `${q} h ${r} min is NOT ${q}.${String(r).padStart(2, '0')} h. Time is not base 10, so keep hours AND minutes.` },
          { v: `${Math.round(mn / 60)} h 0 min`, msg: 'Don\'t round away the leftover minutes.' }];
}
def('T_minhm', 'time', 3, [135, 200, 95, 250, 170], mn => M({ q: `${mn} minutes = ?`, answer: hm(mn), wrong: hmWrong(mn),
  fix: [`60 × ${Math.floor(mn / 60)} = ${Math.floor(mn / 60) * 60}`, `Leftover: ${mn} − ${Math.floor(mn / 60) * 60} = ${mn % 60}`, `**${hm(mn)}**`] }));

def('T_days', 'time', 3, [[3, 5], [7, 0], [2, 9], [4, 6], [1, 18]], ([d, x]) => T({ src: { n: d, f: 24, add: x, a: 'days', b: 'h' },
  q: x ? `Convert: ${d} day${d > 1 ? 's' : ''} ${x} h = ? hours` : `Convert: ${d} days = ? hours`, answer: d * 24 + x, unit: 'h',
  traps: [{ v: d * 12 + x, msg: 'A whole day is 24 hours (day AND night), not 12.' }, { v: d * 60 + x, msg: '60 is minutes in an hour. 1 day = 24 h.' }].concat(x ? [{ v: d * 24, msg: `You changed the days but forgot the extra ${x} h. Add them on.` }] : []),
  fix: ['1 day = 24 h (not 10, not 100: time is not base 10)', `${d} × 24 = ${d * 24} h`].concat(x ? [`${d * 24} + ${x} = **${d * 24 + x} h**`] : [`So ${d} days = **${d * 24} h**`]), check: `${d * 24 + x} ÷ 24 = ${d}${x ? ` R${x}` : ''} ✔` }));

def('T_sec', 'time', 3, [180, 420, 90, 300], s => T({ src: { n: s, f: 60, div: true, a: 's', b: 'min' }, q: `Convert: ${s} seconds = ? minutes`, answer: r3(s / 60), unit: 'min',
  traps: [{ v: r3(s / 100), msg: '1 minute = 60 seconds, divide by 60.' }, { v: s * 60, msg: 'seconds → minutes is small → BIG: DIVIDE.' }],
  fix: ['s → min: **divide** by 60', `${s} ÷ 60 = **${fmt(s / 60)} min**`] }));

def('T_fire', 'time', 3, [[3, 20, 8], [2, 15, 12], [5, 25, 9], [4, 30, 6]], ([h, m, x]) => {
  const ans = h * 60 / m;
  return T({ story: `The signal fire must burn for #${h}# hours. One log burns for #${m}# minutes. Parker has {${x}} matches.`,
    q: 'How many logs does the fire need?', answer: ans, unit: 'logs',
    traps: [{ v: r3(h * 100 / m), msg: '1 hour = 60 minutes, not 100.' }, { v: r3(h / m), msg: 'Change hours to minutes first, so the units match.' }, { v: x, msg: 'The matches are the EXTRA number!' }],
    fix: [`EXTRA: ~~${x} matches~~`, `${h} h = ${h * 60} min`, `${h * 60} ÷ ${m} = **${ans} logs**`], check: `${ans} × ${m} = ${h * 60} min ✔` });
});

def('T_total', 'time', 4, [[45, 30, 50], [70, 25, 40], [55, 35, 48], [40, 65, 35]], ([a, b, c]) => {
  const t = a + b + c;
  return M({ story: `Parker fishes for #${a}# min, naps for #${b}# min, then builds for #${c}# min.`, q: 'How much time is that in all?', answer: hm(t), wrong: hmWrong(t),
    fix: [`${a} + ${b} + ${c} = ${t} min`, `${t} = 60 × ${Math.floor(t / 60)} + ${t % 60}`, `**${hm(t)}**`] });
});

def('T_tutor', 'time', 3, [
  { v: 3, u1: 'h', u2: 'min', f: 60, sf: 300, af: 30, af2: 600, why: '1 h = 60 min. 3 × 60 = 180.' },
  { v: 2, u1: 'days', u2: 'h', f: 24, sf: 24 * 1, af: 12, af2: 60, why: '1 day = 24 h.' },
  { v: 240, u1: 's', u2: 'min', f: 1 / 60, sf: 0.01 * 1, af: 0.1, af2: 60, why: 'seconds → minutes: ÷ 60. 240 ÷ 60 = 4.' },
], p => tutor('time', 3, p));

/* ===== Rule: customary length ===== */
def('C_ft', 'clen', 3, [[5, 4], [8, 7], [3, 11], [6, 9], [12, 0]], ([f, i]) => T({ src: { n: f, f: 12, add: i, a: 'ft', b: 'in' },
  q: i ? `Convert: ${f} ft ${i} in = ? in` : `Convert: ${f} ft = ? in`, answer: f * 12 + i, unit: 'in',
  traps: [{ v: f * 10 + i, msg: '1 ft = 12 in, not 10. Customary units are not base 10!' }, { v: f * 3 + i, msg: '3 is feet in a YARD. 1 ft = 12 in.' }].concat(i ? [{ v: f * 12, msg: `You changed the feet but forgot the extra ${i} in.` }, { v: f + i, msg: `${f} ft is not ${f} in. Change feet to inches first.` }] : []),
  fix: ['ft → in: BIG → small, **multiply** by 12', `${f} × 12 = ${f * 12} in`].concat(i ? [`${f * 12} + ${i} = **${f * 12 + i} in**`] : [`So ${f} ft = **${f * 12} in**`]), check: `${f * 12 + i} ÷ 12 = ${f}${i ? ` R${i}` : ''} ✔` }));

def('C_yd', 'clen', 2, [4, 9, 15, 7], y => T({ src: { n: y, f: 3, a: 'yd', b: 'ft' }, q: `Convert: ${y} yd = ? ft`, answer: y * 3, unit: 'ft',
  traps: [{ v: y * 12, msg: '12 is inches in a foot. 1 yd = 3 ft.' }, { v: y * 36, msg: '36 is inches in a yard. The question wants FEET.' }],
  fix: ['1 yd = 3 ft', `${y} × 3 = **${y * 3} ft**`] }));

def('C_ydin', 'clen', 3, [2, 5, 3, 4], y => T({ src: { n: y, f: 36, a: 'yd', b: 'in' }, q: `Convert: ${y} yd = ? in`, answer: y * 36, unit: 'in',
  traps: [{ v: y * 12, msg: '1 yd = 3 ft = 36 in. You only did one foot per yard.' }, { v: y * 3, msg: 'That is feet. Keep going: feet → inches, × 12.' }],
  fix: [`${y} yd = ${y * 3} ft`, `${y * 3} × 12 = **${y * 36} in**`, 'Shortcut: 1 yd = 36 in'] }));

def('C_in_mc', 'clen', 3, [50, 75, 100, 41], i => {
  const q = Math.floor(i / 12), r = i % 12;
  return M({ q: `${i} inches = ?`, answer: `${q} ft ${r} in`,
    wrong: [{ v: `${Math.floor(i / 10)} ft ${i % 10} in`, msg: '1 ft = 12 in, not 10.' },
            { v: `${q + 1} ft ${r} in`, msg: `Check: ${q + 1} ft ${r} in = ${(q + 1) * 12 + r} in. Too big.` },
            { v: `${fmt(i * 12)} ft`, msg: 'in → ft is small → BIG: DIVIDE by 12.' }],
    fix: [`12 × ${q} = ${q * 12}`, `Leftover: ${i} − ${q * 12} = ${r}`, `**${q} ft ${r} in**`] });
});

def('C_cmp', 'clen', 3, [[2, 70], [3, 110], [4, 144], [5, 175]], ([y, i]) => {
  const yi = y * 36, A = `${y} yd`, B = `${i} in`, E = 'They are equal';
  const ans = yi > i ? A : yi < i ? B : E;
  return M({ q: `Which is LONGER: ${y} yd or ${i} in?`, answer: ans,
    wrong: [A, B, E].filter(x => x !== ans).map(x => ({ v: x, msg: `Same unit first: ${y} yd = ${yi} in. Compare ${yi} with ${i}.` })),
    fix: [`${y} yd = ${y} × 36 = ${yi} in`, `${yi} in vs ${i} in`, `**${ans}**`] });
});

def('C_fence', 'clen', 3, [[10, 22, 3], [8, 15, 4], [12, 29, 2], [9, 20, 5]], ([y, f, x]) => {
  const ans = y * 3 - f;
  return T({ story: `The garden fence needs #${y}# yd of vine. Parker has #${f}# ft of vine. Rolf caught {${x}} lizards today.`,
    q: 'How many more FEET of vine does he need?', answer: ans, unit: 'ft',
    traps: [{ v: y - f, msg: 'Units must match first: change yards to feet.' }, { v: y * 12 - f, msg: '1 yd = 3 ft, not 12.' }, { v: y * 3 - f - x, msg: 'The lizards are EXTRA. Cross them out!' }],
    fix: [`EXTRA: ~~${x} lizards~~`, `${y} yd = ${y * 3} ft`, `${y * 3} − ${f} = **${ans} ft**`], check: `${ans} + ${f} = ${y * 3} ft = ${y} yd ✔` });
});

def('C_planks', 'clen', 4, [[2, 6, 4], [3, 4, 5], [1, 9, 6], [2, 8, 3]], ([f, i, n]) => {
  const one = f * 12 + i, ans = one * n;
  return T({ story: `Each plank is #${f}# ft #${i}# in long. Parker lays #${n}# planks end to end for the dock.`,
    q: 'How long is the dock, in INCHES?', answer: ans, unit: 'in',
    traps: [{ v: (f * 10 + i) * n, msg: '1 ft = 12 in, not 10.' }, { v: one, msg: 'That is one plank. Multiply by the number of planks.' }, { v: (f + i) * n, msg: `Change feet to inches first: ${f} ft = ${f * 12} in.` }],
    fix: [`One plank: ${f} × 12 + ${i} = ${one} in`, `${one} × ${n} = **${ans} in**`], check: `${ans} ÷ ${n} = ${one} ✔` });
});

def('C_mile', 'clen', 5, [[1, 2500], [2, 6000], [1, 3725], [3, 9900]], ([mi, ft]) => {
  const ans = mi * 5280 - ft;
  return T({ story: `The beach is #${mi}# mile${mi > 1 ? 's' : ''} long. Parker has jogged #${fmt(ft)}# ft.`,
    q: 'How many more FEET to the end of the beach?', answer: ans, unit: 'ft',
    traps: [{ v: mi * 5000 - ft, msg: '1 mile = 5,280 ft (not 5,000).' }, { v: mi * 1000 - ft, msg: 'Miles are not km! 1 mile = 5,280 ft.' }],
    fix: [`${mi} mi = ${mi} × 5,280 = ${fmt(mi * 5280)} ft`, `${fmt(mi * 5280)} − ${fmt(ft)} = **${fmt(ans)} ft**`] });
});

def('C_tutor', 'clen', 3, [
  { v: 6, u1: 'ft', u2: 'in', f: 12, sf: 60, af: 3, af2: 36, why: '1 ft = 12 in. 6 × 12 = 72.' },
  { v: 4, u1: 'yd', u2: 'ft', f: 3, sf: 3, af: 12, af2: 36, why: '1 yd = 3 ft.' },
  { v: 48, u1: 'in', u2: 'ft', f: 1 / 12, sf: 0.1, af: 12, af2: 1 / 3, why: 'in → ft: ÷ 12. 48 ÷ 12 = 4.' },
], p => tutor('clen', 3, p));

/* ===== Rule: customary weight + liquid ===== */
def('W_lb', 'cwt', 3, [[3, 5], [2, 11], [2.5, 0], [4, 7], [5, 3]], ([lb, o]) => T({ src: { n: lb, f: 16, add: o, a: 'lb', b: 'oz' },
  q: o ? `Convert: ${fmt(lb)} lb ${o} oz = ? oz` : `Convert: ${fmt(lb)} lb = ? oz`, answer: r3(lb * 16 + o), unit: 'oz',
  traps: [{ v: r3(lb * 12 + o), msg: '12 is for feet. 1 lb = 16 oz.' }, { v: r3(lb * 10 + o), msg: '1 lb = 16 oz, not 10.' }].concat(o ? [{ v: r3(lb * 16), msg: `You changed the pounds but forgot the extra ${o} oz.` }] : []),
  fix: ['lb → oz: **multiply** by 16', `${fmt(lb)} × 16 = ${fmt(lb * 16)} oz`].concat(o ? [`${fmt(lb * 16)} + ${o} = **${fmt(lb * 16 + o)} oz**`] : [`So ${fmt(lb)} lb = **${fmt(lb * 16)} oz**`]) }));

def('W_gal', 'cwt', 2, [3, 5, 8, 6], g => T({ src: { n: g, f: 4, a: 'gal', b: 'qt' }, q: `Convert: ${g} gal = ? qt`, answer: g * 4, unit: 'qt',
  traps: [{ v: g * 16, msg: '16 is CUPS in a gallon. The question wants quarts: 1 gal = 4 qt.' }, { v: g * 2, msg: '1 gal = 4 qt.' }],
  fix: ['1 gal = 4 qt', `${g} × 4 = **${g * 4} qt**`] }));

def('W_qt', 'cwt', 2, [3, 6, 2.5, 9], q => T({ src: { n: q, f: 4, a: 'qt', b: 'cups' }, q: `Convert: ${fmt(q)} qt = ? cups`, answer: r3(q * 4), unit: 'cups',
  traps: [{ v: r3(q * 2), msg: '1 qt = 4 cups (2 cups is a pint).' }, { v: r3(q / 4), msg: 'qt → cups is BIG → small: MULTIPLY.' }],
  fix: ['1 qt = 4 cups', `${fmt(q)} × 4 = **${fmt(q * 4)} cups**`] }));

def('W_oz_mc', 'cwt', 3, [40, 50, 35, 70], oz => {
  const q = Math.floor(oz / 16), r = oz % 16;
  return M({ q: `${oz} oz = ?`, answer: `${q} lb ${r} oz`,
    wrong: [{ v: `${Math.floor(oz / 10)} lb ${oz % 10} oz`, msg: '1 lb = 16 oz, not 10.' },
            { v: `${Math.floor(oz / 12)} lb ${oz % 12} oz`, msg: '12 is inches in a foot. 1 lb = 16 oz.' },
            { v: `${fmt(oz * 16)} lb`, msg: 'oz → lb is small → BIG: DIVIDE by 16.' }],
    fix: [`16 × ${q} = ${16 * q}`, `Leftover: ${oz} − ${16 * q} = ${r}`, `**${q} lb ${r} oz**`] });
});

def('W_galc', 'cwt', 3, [2, 3, 5, 1.5], g => T({ src: { n: g, f: 16, a: 'gal', b: 'cups' }, q: `Convert: ${fmt(g)} gal = ? cups`, answer: r3(g * 16), unit: 'cups',
  traps: [{ v: r3(g * 4), msg: 'That is quarts. Keep going: qt → cups, × 4.' }, { v: r3(g * 8), msg: '1 gal = 4 qt = 16 cups.' }],
  fix: [`${fmt(g)} gal = ${fmt(g * 4)} qt`, `${fmt(g * 4)} × 4 = **${fmt(g * 16)} cups**`] }));

def('W_soup', 'cwt', 3, [[2, 2, 9], [3, 4, 6], [5, 4, 7], [4, 8, 3]], ([g, c, x]) => {
  const ans = g * 16 / c;
  return T({ story: `The soup pot holds #${g}# gallons. Each bowl holds #${c}# cups. There are {${x}} palm trees by the fire.`,
    q: 'How many bowls can Parker fill?', answer: ans, unit: 'bowls',
    traps: [{ v: r3(g * 4 / c), msg: 'You changed to quarts, but bowls are in CUPS. 1 gal = 16 cups.' }, { v: g * 16, msg: 'That is the cups. Now share them into bowls: ÷ cups per bowl.' }, { v: r3(g * 16 / x), msg: 'The palm trees are EXTRA!' }],
    fix: [`EXTRA: ~~${x} palm trees~~`, `${g} gal = ${g} × 16 = ${g * 16} cups`, `${g * 16} ÷ ${c} = **${ans} bowls**`], check: `${ans} × ${c} = ${g * 16} cups ✔` });
});

def('W_pack', 'cwt', 4, [[4, 3, 12], [6, 2, 10], [3, 5, 8], [5, 4, 14]], ([lb, n, oz]) => {
  const ans = lb * 16 + n * oz;
  return T({ story: `Parker's pack weighs #${lb}# lb. He adds #${n}# cans that weigh #${oz}# oz each.`,
    q: 'What does the pack weigh now, in OUNCES?', answer: ans, unit: 'oz',
    traps: [{ v: lb + n * oz, msg: `Change pounds to ounces first: ${lb} lb = ${lb * 16} oz.` }, { v: lb * 16 + oz, msg: `There are ${n} cans: ${n} × ${oz}.` }, { v: lb * 12 + n * oz, msg: '1 lb = 16 oz.' }],
    fix: [`${lb} lb = ${lb * 16} oz`, `Cans: ${n} × ${oz} = ${n * oz} oz`, `${lb * 16} + ${n * oz} = **${ans} oz**`] });
});

def('W_barrel', 'cwt', 4, [[5, 7], [3, 5], [6, 9], [4, 11]], ([g, n]) => {
  const ans = g * 4 - n;
  return T({ story: `A #${g}#-gallon rain barrel is full. Parker fills #${n}# one-quart bottles from it.`,
    q: 'How many QUARTS are left in the barrel?', answer: ans, unit: 'qt',
    traps: [{ v: g - n, msg: 'Units must match: change gallons to quarts first.' }, { v: g * 16 - n, msg: '16 is cups. 1 gal = 4 qt.' }],
    fix: [`${g} gal = ${g * 4} qt`, `${g * 4} − ${n} = **${ans} qt**`], check: `${ans} + ${n} = ${g * 4} qt ✔` });
});

def('W_tutor', 'cwt', 3, [
  { v: 3, u1: 'lb', u2: 'oz', f: 16, sf: 36, af: 30, af2: 12, why: '1 lb = 16 oz. 3 × 16 = 48.' },
  { v: 2, u1: 'gal', u2: 'cups', f: 16, sf: 16, af: 8, af2: 4, why: '1 gal = 16 cups. 2 × 16 = 32.' },
  { v: 5, u1: 'qt', u2: 'cups', f: 4, sf: 4, af: 2, af2: 8, why: '1 qt = 4 cups. 5 × 4 = 20.' },
], p => tutor('cwt', 3, p));

/* ===== Rule: division detective (2-digit divisors, quotient zeros, check, remainders) ===== */
function longDiv(D, d) {
  const s = String(D), lines = []; let cur = 0, q = '', started = false;
  for (let i = 0; i < s.length; i++) {
    cur = cur * 10 + +s[i];
    if (!started && cur < d) continue;
    started = true; const k = Math.floor(cur / d);
    lines.push(k === 0 ? `${fmt(cur)} ÷ ${d} = 0 → write **0** in the quotient!` : `${fmt(cur)} ÷ ${d} = ${k}, ${cur - k * d} left`);
    q += k; cur -= k * d;
  }
  return { lines, q: +q, r: cur };
}
const noZeros = n => +String(n).replace(/0/g, '') || n;
def('D_zero', 'div', 4, [[6.18, 30, 'dried fish', 'castaways'], [8.16, 40, 'rice', 'crew members'], [7.28, 35, 'coconut flakes', 'jars'], [4.18, 20, 'sea salt', 'pouches'], [9.36, 45, 'berries', 'baskets'], [5.25, 25, 'clay', 'bricks']], ([k, n, what, who]) => {
  const D = Math.round(k * 1000), ans = D / n, ld = longDiv(D, n), est = Math.round(D / 1000) * 1000;
  return T({ story: `Parker has #${fmt(k)}# kg of ${what}. He shares it equally among #${n}# ${who}.`,
    q: `How many GRAMS go to each? (Estimate first!)`, answer: ans, unit: 'g',
    traps: [{ v: noZeros(ans), msg: `You skipped the 0 in the quotient. The estimate says about ${fmt(est / n)}, so ${noZeros(ans)} is way too small.` },
            { v: ans * 10, msg: `Check it: ${fmt(ans * 10)} × ${n} = ${fmt(ans * 10 * n)}. Way more than ${fmt(D)} g. A 0 slipped in.` },
            { v: r3(k * 100 / n), msg: '1 kg = 1,000 g, not 100. Change to grams first.' },
            { v: r3(k / n), msg: `That is kilograms. The question wants GRAMS: ${fmt(k)} kg = ${fmt(D)} g first.` }],
    fix: [`${fmt(k)} kg = ${fmt(D)} g`, `Estimate: ${fmt(est)} ÷ ${n} ≈ ${fmt(Math.round(est / n))}`].concat(ld.lines, [`**${fmt(ans)} g** each`]),
    check: `${fmt(ans)} × ${n} = ${fmt(D)} ✔` });
});

def('D_rem', 'div', 4, [
  { mode: 'drop', s: 'Parker has #5# m of rope. Each knot-tie needs #35# cm.', q: 'How many FULL ties can he make?', D: 500, d: 35, u: 'ties', conv: '5 m = 500 cm' },
  { mode: 'up', s: 'Parker must carry #2# kg of sand. His bucket holds #150# g per trip.', q: 'How many trips to carry ALL the sand?', D: 2000, d: 150, u: 'trips', conv: '2 kg = 2,000 g' },
  { mode: 'rem', s: 'Parker cuts #4# m of vine into pieces #45# cm long.', q: 'How many cm of vine are LEFT OVER?', D: 400, d: 45, u: 'cm', conv: '4 m = 400 cm' },
  { mode: 'drop', s: 'A jug holds #3# L of juice. Each cup holds #275# mL.', q: 'How many cups can be filled all the way?', D: 3000, d: 275, u: 'cups', conv: '3 L = 3,000 mL' },
  { mode: 'up', s: 'Parker needs to store #5# gallons of water in jugs that hold #12# cups each.', q: 'How many jugs does he need to hold ALL of it?', D: 80, d: 12, u: 'jugs', conv: '5 gal = 5 × 16 = 80 cups' },
  { mode: 'rem', s: 'Parker packs #2# lb of nuts into bags of #12# oz.', q: 'How many ounces are left over?', D: 32, d: 12, u: 'oz', conv: '2 lb = 32 oz' },
], p => {
  const Q = Math.floor(p.D / p.d), R = p.D % p.d;
  const ans = p.mode === 'drop' ? Q : p.mode === 'up' ? Q + 1 : R;
  const say = { drop: `Only FULL ones count: drop the remainder → **${Q} ${p.u}**`, up: `${Q} is not enough: ${R} still needs a place. Round UP → **${Q + 1} ${p.u}**`, rem: `The question asks for the leftover: the remainder IS the answer → **${R} ${p.u}**` }[p.mode];
  const traps = [];
  if (p.mode !== 'drop') traps.push({ v: Q, msg: p.mode === 'up' ? `${Q} trips leaves ${R} behind! Round UP to carry it all.` : `${Q} is how many PIECES. The question asks what is LEFT OVER: the remainder.` });
  if (p.mode !== 'up') traps.push({ v: Q + 1, msg: `There is not enough for one more: only ${R} is left, and you need ${p.d}. Drop the remainder.` });
  if (p.mode !== 'rem') traps.push({ v: R, msg: `${R} is the remainder (what is left over), not the number of ${p.u}.` });
  return T({ story: p.s, q: p.q, answer: ans, unit: p.u, remMode: p.mode, traps,
    fix: [p.conv, `${fmt(p.D)} ÷ ${p.d} = ${Q} R${R}`, `CHECK: ${Q} × ${p.d} + ${R} = ${fmt(p.D)} ✔`, say] });
});

def('D_est', 'div', 3, [[4890, 48, 'g of rice', 'days'], [2780, 41, 'mL of water', 'cups'], [3550, 62, 'cm of rope', 'knots'], [6320, 79, 'g of flour', 'loaves'], [1810, 29, 'm of trail', 'flags']], ([D, d, what, per]) => {
  const dr = Math.round(d / 10) * 10, est = Math.round(D / dr / 10) * 10, Dr = est * dr, Q = Math.floor(D / d), R = D % d;
  const opt = x => `about ${fmt(x)}`;
  return M({ story: `Parker has #${fmt(D)}# ${what} for #${d}# ${per}.`, q: `ESTIMATE FIRST: about how much for each one?`, answer: opt(est),
    wrong: [{ v: opt(est * 10), msg: `Too many zeros. Check: ${dr} × ${fmt(est * 10)} = ${fmt(dr * est * 10)}, way more than ${fmt(D)}.` },
            { v: opt(est / 10), msg: `Too small. Check: ${dr} × ${fmt(est / 10)} = ${fmt(dr * est / 10)}, far less than ${fmt(D)}.` },
            { v: opt(est * 2), msg: `Check with multiplication: ${dr} × ${fmt(est * 2)} = ${fmt(dr * est * 2)}. That is about double ${fmt(D)}.` }],
    fix: [`Round the divisor: ${d} → ${dr}`, `Pick a friendly dividend: ${fmt(D)} → ${fmt(Dr)} (${dr} × ${est})`, `${fmt(Dr)} ÷ ${dr} = **${fmt(est)}**`, `Exact: ${fmt(D)} ÷ ${d} = ${Q} R${R}, close to ${est} ✔`] });
});

def('D_check', 'div', 4, [[1000, 24, 41, 16, 'flour', 'bags'], [2000, 36, 54, 56, 'rice', 'bags'], [1500, 32, 47, 4, 'sugar', 'jars'], [2500, 18, 13, 16, 'salt', 'pouches'], [3000, 45, 66, 30, 'seeds', 'rows']], ([D, d, q, r, what, unit]) => {
  const Q = Math.floor(D / d), R = D % d, ok = q === Q && r === R, back = q * d + r;
  const o = { tutor: true, story: `Mr. Mudabbir splits #${fmt(D)}# g of ${what} into ${unit} of #${d}# g. He shouts: "${q} ${unit}, ${r} g left over!"`,
    q: 'CHECK: quotient × divisor + remainder. Is he right?',
    fix: [`Multiply back: ${q} × ${d} = ${fmt(q * d)}`, `Add the remainder: ${fmt(q * d)} + ${r} = ${fmt(back)}${back === D ? ' ✔ matches' : ` ✘ not ${fmt(D)}`}`, `Remainder ${r} ${r < d ? '<' : '≥'} ${d}${r < d ? ' ✔' : ' ✘ too big: another one fits!'}`, `Real answer: **${Q} R${R}**`] };
  const plus = { v: `He's WRONG: it's ${Q + 1} R0`, msg: `Check: ${Q + 1} × ${d} = ${fmt((Q + 1) * d)}, more than ${fmt(D)}.` };
  if (ok) { o.answer = `He's RIGHT: ${q} × ${d} + ${r} = ${fmt(D)}`;
    o.wrong = [{ v: `He's WRONG: it's ${Q - 1} R${R + d}`, msg: `A remainder of ${R + d} is bigger than ${d}, so one more fits. He was right.` }, plus];
  } else {
    const why = back !== D ? `${q} × ${d} + ${r} = ${fmt(back)}, not ${fmt(D)}.` : `The total checks, but the remainder ${r} is bigger than ${d}: another one still fits.`;
    o.answer = `He's WRONG: it's ${Q} R${R}`;
    o.wrong = [{ v: `He's RIGHT: it checks out`, msg: `Never trust, always CHECK. ${why}` }, plus];
  }
  return M(o);
});

/* ===== Day 5: mixed multi-step (plan + conversions) ===== */
def('X_rocks', 'plan', 5, [[3, 250, 5, 4], [4, 500, 3, 6], [2.4, 200, 4, 9]], ([k, g, n, x]) => {
  const ans = r3(k * 1000 / g - n);
  return T({ story: `The clay oven needs #${fmt(k)}# kg of stone. Each rock weighs #${g}# g. Parker already has #${n}# rocks. Rolf is {${x}} years old.`,
    q: 'How many MORE rocks does he need?', answer: ans, unit: 'rocks',
    traps: [{ v: r3(k * 1000 / g), msg: `That is ALL the rocks. He already has ${n}, so subtract.` }, { v: r3(k * 100 / g - n), msg: '1 kg = 1,000 g.' }],
    fix: [`EXTRA: ~~Rolf is ${x}~~`, `${fmt(k)} kg = ${fmt(k * 1000)} g`, `${fmt(k * 1000)} ÷ ${g} = ${fmt(k * 1000 / g)} rocks in all`, `${fmt(k * 1000 / g)} − ${n} = **${fmt(ans)} rocks**`] });
});

def('X_batches', 'plan', 5, [[1, 1, 4, 3], [2, 1, 6, 8], [1, 2, 3, 5]], ([g, q, c, x]) => {
  const cups = g * 16 + q * 4, ans = cups / c;
  return T({ story: `Coconut bread uses #${c}# cups of water per batch. Parker has #${g}# gallon${g > 1 ? 's' : ''} and #${q}# quart${q > 1 ? 's' : ''} of water. The oven is {${x}} steps from the hut.`,
    q: 'How many batches can he make?', answer: ans, unit: 'batches',
    traps: [{ v: r3((g * 4 + q) / c), msg: 'Those are quarts. Batches use CUPS: × 4 again.' }, { v: g * 16 / c, msg: `Don't forget the ${q} extra quart${q > 1 ? 's' : ''} of water!` }],
    fix: [`EXTRA: ~~${x} steps~~`, `${g} gal = ${g * 16} cups,  ${q} qt = ${q * 4} cups`, `Total: ${cups} cups`, `${cups} ÷ ${c} = **${ans} batches**`] });
});

def('X_hike', 'plan', 5, [[1.5, 60], [2.4, 120], [1.2, 40]], ([k, m]) => {
  const ans = r3(2 * k * 1000 / m);
  return T({ story: `Parker hikes #${fmt(k)}# km up to the lookout and the same way back. He walks #${m}# m each minute.`,
    q: 'How many minutes does the whole hike take?', answer: ans, unit: 'min',
    traps: [{ v: r3(k * 1000 / m), msg: 'That is only ONE way. He also walks back: double it.' }, { v: r3(2 * k * 100 / m), msg: '1 km = 1,000 m.' }],
    fix: [`There and back: 2 × ${fmt(k)} = ${fmt(2 * k)} km`, `${fmt(2 * k)} km = ${fmt(2 * k * 1000)} m`, `${fmt(2 * k * 1000)} ÷ ${m} = **${fmt(ans)} min**`] });
});

def('X_strips', 'plan', 5, [[2, 8, 6], [3, 12, 4], [4, 9, 7]], ([y, i, x]) => {
  const ans = y * 36 / i;
  return T({ story: `The raft sail is #${y}# yd wide. Each cloth strip is #${i}# in wide. Parker has {${x}} buttons.`,
    q: 'How many strips fit side by side across the sail?', answer: ans, unit: 'strips',
    traps: [{ v: r3(y * 3 / i), msg: 'That used feet. Strips are in INCHES: 1 yd = 36 in.' }, { v: r3(y * 12 / i), msg: '1 yd = 36 in, not 12.' }],
    fix: [`EXTRA: ~~${x} buttons~~`, `${y} yd = ${y} × 36 = ${y * 36} in`, `${y * 36} ÷ ${i} = **${ans} strips**`] });
});

def('X_tide', 'plan', 5, [[2, 30, 40], [3, 10, 45], [1, 50, 25]], ([h, m, t]) => {
  const tot = h * 60 + m, ans = Math.floor(tot / t);
  return T({ story: `The tide comes back in #${h}# h #${m}# min. Each trip out to the shipwreck takes #${t}# min.`,
    q: 'How many FULL trips can Parker finish before the tide?', answer: ans, unit: 'trips',
    traps: [{ v: ans + 1, msg: 'The last trip would not finish in time. Drop the remainder here.' }, { v: Math.floor((h * 100 + m) / t), msg: '1 h = 60 min, not 100.' }],
    fix: [`${h} h ${m} min = ${tot} min`, `${tot} ÷ ${t} = ${ans} R${tot % t}`, `Only FULL trips count: **${ans} trips**`] });
});

/* ---------------- Boss: the Storm ---------------- */
function buildBoss() {
  const A1 = 3 * 100, A2 = A1 - 45, A3 = A2 / 5;
  const B1 = 2 * 4, B2 = B1 - 3, B3 = B2 * 4, B4 = B3 / 2;
  const C1 = 60 + 30, C2 = (12 - 4) * 6, C3 = C1 - C2;
  const div1 = Math.ceil(200 / 14), dec = r3(1.2 * 0.8), div2 = 6180 / 30;
  return [
    { kind: 'chain', title: 'Gust 1: Mast braces', skill: 'plan',
      story: 'The raft needs braces. Parker has a #3# m pole. He cuts off #45# cm for a paddle handle. A seagull steals {2} fish. He cuts what is left into #5# equal braces.',
      q: 'How many cm long is each brace?',
      steps: [
        { q: 'Step 1: Change 3 m to cm.', answer: A1, unit: 'cm', skill: 'mlen', src: { n: 3, f: 100, a: 'm', b: 'cm' }, fix: ['m → cm: × 100', `3 × 100 = **${A1} cm**`], traps: [{ v: 3000, msg: '1 m = 100 cm, not 1,000.' }] },
        { q: 'Step 2: Take away the 45 cm handle.', answer: A2, unit: 'cm', skill: 'plan', fix: [`${A1} − 45 = **${A2} cm**`], traps: [{ v: A1 + 45, msg: 'He CUT it off, so subtract.' }] },
        { q: 'Step 3: Split what is left into 5 equal braces.', answer: A3, unit: 'cm', skill: 'plan', fix: [`${A2} ÷ 5 = **${A3} cm**`, `CHECK: ${A3} × 5 = ${A2} ✔`], traps: [{ v: A1 / 5, msg: 'Use what is LEFT (255 cm), not the whole pole.' }] } ] },
    { kind: 'review', skill: 'div', item: M({ skill: 'div', diff: 4, rule: 'Every crate must go, so a leftover needs one more trip: round UP.', story: 'There are #200# supply crates. The raft carries #14# crates per trip.', q: 'How many trips to move ALL the crates?', answer: `${div1} trips`,
      wrong: [{ v: '14 trips', msg: '14 trips × 14 = 196 crates. 4 crates would be left behind! Round UP.' }, { v: '14 R4 trips', msg: 'You cannot make "R4" of a trip. Decide what the remainder means.' }, { v: '4 trips', msg: '4 is the remainder (crates left over), not the trips.' }],
      fix: ['200 ÷ 14 = 14 R4', '14 full trips leave 4 crates behind', 'One more trip for them: **15 trips**', 'CHECK: 14 × 14 + 4 = 200 ✔'] }) },
    { kind: 'chain', title: 'Gust 2: Fresh water', skill: 'cwt',
      story: 'The trip needs #2# gallons of fresh water. Parker already has #3# quarts. Each coconut shell holds #2# cups. Rolf naps for {8} hours.',
      q: 'How many coconut shells does he need to fill the rest?',
      steps: [
        { q: 'Step 1: Change 2 gallons to quarts.', answer: B1, unit: 'qt', skill: 'cwt', src: { n: 2, f: 4, a: 'gal', b: 'qt' }, fix: ['1 gal = 4 qt', `2 × 4 = **${B1} qt**`], traps: [{ v: 32, msg: '16 is cups per gallon, and this step wants quarts.' }] },
        { q: 'Step 2: How many quarts are still needed?', answer: B2, unit: 'qt', skill: 'plan', fix: [`${B1} − 3 = **${B2} qt**`], traps: [{ v: 11, msg: 'He already HAS 3 quarts, so subtract.' }] },
        { q: 'Step 3: Change those quarts to cups.', answer: B3, unit: 'cups', skill: 'cwt', src: { n: B2, f: 4, a: 'qt', b: 'cups' }, fix: ['1 qt = 4 cups', `${B2} × 4 = **${B3} cups**`], traps: [{ v: 10, msg: '1 qt = 4 cups (2 cups is a pint).' }] },
        { q: 'Step 4: Each shell holds 2 cups. How many shells?', answer: B4, unit: 'shells', skill: 'plan', fix: [`${B3} ÷ 2 = **${B4} shells**`, `CHECK: ${B4} × 2 = ${B3} cups ✔`], traps: [{ v: 40, msg: 'Sharing cups into shells means DIVIDE.' }] } ] },
    { kind: 'review', skill: 'rdec', item: M({ skill: 'rdec', diff: 4, rule: 'Estimate first, then count decimal places in BOTH factors (1 + 1 = 2).', story: 'The sail is #1.2# m wide and #0.8# m tall.', q: 'What is the area of the sail? (Estimate first: about 1 × 1.)', answer: `${fmt(dec)} m²`,
      wrong: [{ v: '9.6 m²', msg: 'Count decimal places: 1.2 has 1, 0.8 has 1, so the answer needs 2. Estimate says about 1.' }, { v: '0.096 m²', msg: 'Only 2 decimal places in all (1 + 1), not 3.' }, { v: '96 m²', msg: 'Estimate first: 1.2 × 0.8 is about 1, not 96.' }],
      fix: ['Estimate: about 1 × 1 = 1', '12 × 8 = 96', 'Decimal places: 1 + 1 = 2', '**0.96 m²** (close to 1 ✔)'] }) },
    { kind: 'review', skill: 'div', item: T({ skill: 'div', diff: 4, rule: 'Divisor too big for the part you brought down? Write 0 in the quotient.', story: 'Parker has #6,180# g of dried fish to share equally among #30# castaways.', q: 'How many grams does each castaway get?', answer: div2, unit: 'g',
      traps: [{ v: 26, msg: '30 does not go into 18 (the tens), so write a 0 in the quotient: 206.' }, { v: 260, msg: 'Check it: 260 × 30 = 7,800. Too big. The 0 goes in the tens place.' }],
      fix: ['61 ÷ 30 = 2 R1 → bring down 8', '18 ÷ 30 = 0 → write **0**!', '180 ÷ 30 = 6', '**206 g**   CHECK: 206 × 30 = 6,180 ✔'] }) },
    { kind: 'chain', title: 'Final Gust: Beat the storm', skill: 'time',
      story: 'The storm hits in #1# h #30# min. Lashing one log takes #6# minutes. The raft has #12# logs and #4# are already lashed. The raft is {2.5} m long.',
      q: 'After every log is lashed, how many minutes are left before the storm?',
      steps: [
        { q: 'Step 1: Change 1 h 30 min to minutes.', answer: C1, unit: 'min', skill: 'time', src: { n: 1, f: 60, add: 30, a: 'h', b: 'min' }, fix: ['1 h = 60 min', `60 + 30 = **${C1} min**`], traps: [{ v: 130, msg: '1 h = 60 min, not 100.' }, { v: 1.3, msg: 'Time is not base 10. 1 h 30 min = 60 + 30 minutes.' }] },
        { q: 'Step 2: Minutes to lash the logs that are NOT done yet.', answer: C2, unit: 'min', skill: 'plan', fix: ['Logs left: 12 − 4 = 8', `8 × 6 = **${C2} min**`], traps: [{ v: 72, msg: '4 logs are already lashed. Only 8 are left.' }, { v: 24, msg: 'That is the 4 done logs. We need the 8 left.' }] },
        { q: 'Step 3: How many minutes are left before the storm?', answer: C3, unit: 'min', skill: 'plan', fix: [`${C1} − ${C2} = **${C3} min**`, `CHECK: ${C2} + ${C3} = ${C1} ✔`], traps: [{ v: C1 + C2, msg: 'Time gets USED UP: subtract.' }] } ] },
  ];
}


/* One rule line per template: shown on a wrong answer instead of the skill's generic card. */
const ITEM_RULE = {
  P_ask: 'ASK: the LAST sentence is the question. Its unit word tells you what to find.',
  P_cross: 'Cross out the number the question does not need. Then: add the meters, × 100 for cm.',
  P_plan: 'Units must MATCH before you add or subtract: 1 m = 100 cm.',
  P_check: 'CHECK backward: pieces × size must equal the whole. 1 kg = 1,000 g.',
  L_km: '1 km = 1,000 m. km → m is BIG → small: multiply by 1,000.',
  L_m: '1 m = 100 cm. m → cm is BIG → small: multiply by 100.',
  L_cm_mc: '100 cm = 1 m. cm → m is small → BIG: divide by 100.',
  L_mm: '10 mm = 1 cm. mm → cm is small → BIG: divide by 10.',
  L_cmp: 'To compare, change to the SAME unit first: 1 km = 1,000 m.',
  L_tutor: '1 km = 1,000 m · 1 m = 100 cm · 1 cm = 10 mm. Check his factor.',
  L_rope: 'Match units first (1 m = 100 cm), then subtract what was cut off.',
  L_logs: 'Turn m + cm into cm (× 100, then add), THEN multiply by the number of logs.',
  L_trail: '"How many more" = whole − part. 1 km = 1,000 m first.',
  M_kg: '1 kg = 1,000 g. kg → g is BIG → small: multiply by 1,000.',
  M_g_mc: '1,000 g = 1 kg. g → kg is small → BIG: divide by 1,000.',
  M_L: '1 L = 1,000 mL. L → mL is BIG → small: multiply by 1,000.',
  M_mL: '1,000 mL = 1 L. mL → L is small → BIG: divide by 1,000.',
  M_jug: 'L → mL (× 1,000), cups poured = cups × size, then subtract.',
  M_fish: 'Total grams = fish × grams each. Then g → kg: divide by 1,000.',
  M_bags: 'Match units (kg → g, × 1,000), then subtract.',
  M_tutor: 'kilo and milli both mean 1,000. Check his factor.',
  T_hmin: '1 h = 60 min (not 100). Hours × 60, then add the extra minutes.',
  T_minhm: 'Minutes → h + min: take out groups of 60. The leftover stays minutes.',
  T_days: '1 day = 24 h (not 10, not 100). Days × 24, then add the extra hours.',
  T_sec: '60 s = 1 min. s → min is small → BIG: divide by 60.',
  T_fire: 'Match units (h × 60 = min), then divide by minutes per log.',
  T_total: 'Add all the minutes, then take out groups of 60 for hours.',
  T_tutor: 'Time trades in 60s (and 24 h in a day). Check his factor.',
  D_zero: 'Divisor too big for the part you brought down? Write 0 in the quotient. Estimate to catch a missing 0.',
  D_rem: 'After dividing, decide: drop the remainder (only full ones), round UP (carry it all), or the remainder IS the answer.',
  D_est: 'Estimate: round the divisor to tens, then pick a dividend that divides easily.',
  D_check: 'CHECK: quotient × divisor + remainder = dividend, and the remainder must be smaller than the divisor.',
  C_ft: '1 ft = 12 in (not 10). Feet × 12, then add the extra inches.',
  C_yd: '1 yd = 3 ft. yd → ft: multiply by 3.',
  C_ydin: '1 yd = 36 in (3 ft × 12 in).',
  C_in_mc: 'in → ft + in: take out groups of 12. The leftover stays inches.',
  C_cmp: 'To compare, change to the SAME unit first: 1 yd = 36 in.',
  C_fence: 'Match units (1 yd = 3 ft), then "how many more" = whole − part.',
  C_planks: 'Turn ft + in into inches (× 12, then add), THEN multiply by the planks.',
  C_mile: '1 mile = 5,280 ft. Change miles to feet, then subtract.',
  C_tutor: '1 ft = 12 in · 1 yd = 3 ft. Check his factor.',
  W_lb: '1 lb = 16 oz. Pounds × 16, then add the extra ounces.',
  W_gal: '1 gal = 4 qt. gal → qt: multiply by 4.',
  W_qt: '1 qt = 4 cups. qt → cups: multiply by 4.',
  W_oz_mc: 'oz → lb + oz: take out groups of 16. The leftover stays ounces.',
  W_galc: '1 gal = 4 qt = 16 cups.',
  W_soup: 'Gallons → cups (× 16), then share into bowls (÷).',
  W_pack: 'Pounds → ounces (× 16), add cans × ounces each.',
  W_barrel: 'Gallons → quarts (× 4), then subtract the bottles.',
  W_tutor: '1 lb = 16 oz · 1 gal = 16 cups · 1 qt = 4 cups. Check his factor.',
  X_rocks: 'kg → g, divide by grams per rock, then subtract the rocks he has.',
  X_batches: 'Turn gallons AND quarts into cups, add, then divide by cups per batch.',
  X_hike: 'There AND back = 2 trips. km → m, then divide by meters per minute.',
  X_strips: 'Yards → inches (× 36), then divide by the strip width.',
  X_tide: 'h + min → minutes, divide, then keep only FULL trips (drop the remainder).',
};
const TEMPLATE_KEYS = Object.keys(TPL);
function instance(key, i) {
  const t = TPL[key], p = t.params[i % t.params.length];
  const it = t.make(p);
  it.skill = it.skill || t.skill; it.diff = it.diff || t.diff; it.tpl = key; it.rule = it.rule || ITEM_RULE[key]; it.id = key + '#' + (i % t.params.length);
  return it;
}
function stripMarks(s) { return (s || '').replace(/[#{}]/g, ''); }
function exportItem(it) {
  const prompt = [stripMarks(it.story), it.q].filter(Boolean).join(' ');
  const o = { skill: it.skill, prompt, answer: it.answer };
  if (it.choices) o.choices = it.choices.slice();
  const ex = (it.story || '').match(/\{([^}]+)\}/); if (ex) o.extra = ex[1];
  if (it.unit) o.unit = it.unit;
  return o;
}
function allItems() {
  const out = [];
  TEMPLATE_KEYS.forEach(k => TPL[k].params.forEach((_, i) => out.push(exportItem(instance(k, i)))));
  buildBoss().forEach(b => {
    if (b.kind === 'chain') b.steps.forEach(s => out.push({ skill: s.skill, prompt: stripMarks(b.story) + ' ' + s.q, answer: s.answer, unit: s.unit }));
    else out.push(exportItem(b.item));
  });
  return out;
}

root.PQBank = { RULES, RULE_ORDER, TRY, TPL, instance, buildBoss, allItems, fmt, r3 };
})(typeof window !== 'undefined' ? window : globalThis);
