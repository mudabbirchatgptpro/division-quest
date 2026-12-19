// VAULT HEIST item bank. Every math answer is COMPUTED with exact integer arithmetic.
// A decimal is {n, p}: integer digits n and p decimal places (3.25 -> {n:325, p:2}).

export function parseDec(s) {
  s = String(s).trim().replace(/[,$\s]/g, '');
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(s)) return null;
  const neg = s.startsWith('-'); if (neg) s = s.slice(1);
  const [w, f = ''] = s.split('.');
  const n = parseInt((w || '0') + f, 10);
  return { n: neg ? -n : n, p: f.length };
}
export function fmt(n, p) { // canonical: no trailing zeros
  let s = String(Math.abs(n)).padStart(p + 1, '0');
  let w = p ? s.slice(0, s.length - p) : s, f = p ? s.slice(s.length - p) : '';
  f = f.replace(/0+$/, '');
  return (n < 0 ? '-' : '') + w + (f ? '.' + f : '');
}
export function fmtRaw(n, p) { // keeps every placeholder (dial display)
  let s = String(n).padStart(p + 1, '0');
  return p ? s.slice(0, s.length - p) + '.' + s.slice(s.length - p) : s;
}
export function mul(a, b) { const x = parseDec(a), y = parseDec(b); return { n: x.n * y.n, p: x.p + y.p }; }
export function mulS(a, b) { const m = mul(a, b); return fmt(m.n, m.p); }
export function addS(a, b) { const x = parseDec(a), y = parseDec(b), P = Math.max(x.p, y.p); return fmt(x.n * 10 ** (P - x.p) + y.n * 10 ** (P - y.p), P); }
export function canon(s) { const d = parseDec(s); return d ? fmt(d.n, d.p) : null; }
export function same(a, b) { const x = canon(a), y = canon(b); return x !== null && x === y; }
function places(s) { return parseDec(s).p; }
function digitsOf(s) { return String(parseDec(s).n); }
// Round to 1 significant figure with grade-5 HALF-UP rules, on the decimal STRING (no floating point).
export function sf1(s) {
  const d = parseDec(s); if (!d || d.n === 0) return '0';
  const ds = String(Math.abs(d.n));
  let lead = Number(ds[0]) + (ds.length > 1 && Number(ds[1]) >= 5 ? 1 : 0), exp = ds.length - 1 - d.p;
  if (lead === 10) { lead = 1; exp++; }
  return exp >= 0 ? String(lead) + '0'.repeat(exp) : fmt(lead, -exp);
}
export function scale(s, k) { const d = parseDec(s); return k >= 0 ? fmt(d.n * 10 ** k, d.p) : fmt(d.n, d.p - k); }
const num = s => Number(canon(s));

export const RULES = {
  EST:  { name: 'Estimate First', icon: '🎯', color: '#ffd23f',
          rule: 'Round each number to an easy one and multiply: the real answer lands NEAR that. Nothing to round? Size it up: × a number less than 1 makes it SMALLER.',
          ex: { a: '21', b: '0.48' } },
  WXD:  { name: 'Whole × Decimal', icon: '🔢', color: '#3ff8ff',
          rule: 'Multiply like whole numbers. Then give the answer as many decimal places as the decimal had.',
          ex: { a: '4', b: '0.7' } },
  POW:  { name: 'Power Moves ×0.1 ×0.01', icon: '⚡', color: '#ff4fd8',
          rule: '×0.1 hops the point 1 place LEFT. ×0.01 hops it 2 places LEFT. The answer gets SMALLER.',
          ex: { a: '46', b: '0.1' } },
  ALL:  { name: 'Count ALL the Places', icon: '🧮', color: '#7dff6b',
          rule: 'Count decimal places in BOTH numbers and add them. The answer gets that many places.',
          ex: { a: '1.2', b: '0.4' } },
  ZERO: { name: 'Zero Placeholders', icon: '0️⃣', color: '#b18cff',
          rule: 'Not enough digits to hop over? Fill the empty places with zeros in front.',
          ex: { a: '0.3', b: '0.2' } },
  DIV:  { name: 'Division Check', icon: '➗', color: '#ff8a3d',
          rule: 'Round the divisor to estimate each step. If it does not fit, write 0 in the quotient. Check: quotient × divisor + remainder = dividend.',
          ex: null },
};
export const RULE_STAGE = { EST: 1, ALL: 1, ZERO: 1, WXD: 2, POW: 2, DIV: 3 };

// Estimates where plain 1-digit rounding gives a sloppy ballpark: keep the already-easy factor.
const EST_OVR = { '2.5|1.6': ['2.5', '2'], '1.2|2.5': ['1', '2.5'] };

// ---------- the FIRST layer of every multiplication: a ballpark (if something rounds) or a size check ----------
function sizeCheck(a, b) {
  const A = num(a), B = num(b);
  if (A < 1 && B < 1) {
    const lo = A <= B ? canon(a) : canon(b), hi = A <= B ? canon(b) : canon(a);
    return { kind: 'size', idx: 0, options: [`smaller than ${lo}`, `between ${lo} and ${hi}`, `bigger than ${hi}`],
      text: `Nothing to round. Both numbers are LESS than 1, and multiplying by a number less than 1 shrinks it. So the answer is smaller than both: <b>smaller than ${lo}</b>.` };
  }
  if (A >= 1 && B >= 1) {
    const lo = A <= B ? canon(a) : canon(b), hi = A <= B ? canon(b) : canon(a);
    return { kind: 'size', idx: 2, options: [`smaller than ${lo}`, `between ${lo} and ${hi}`, `bigger than ${hi}`],
      text: `Both numbers are MORE than 1, so the answer is <b>bigger than ${hi}</b>.` };
  }
  const big = A >= 1 ? canon(a) : canon(b), small = A >= 1 ? canon(b) : canon(a);
  return { kind: 'size', idx: 1, options: [`smaller than ${small}`, `between ${small} and ${big}`, `bigger than ${big}`],
    text: `Nothing to round, so size it up. ${small} is LESS than 1, so ${big} × ${small} is smaller than ${big}. ${big} is more than 1, so it is bigger than ${small}. It lands <b>between ${small} and ${big}</b>.` };
}
function ballpark(E, T, ea, eb, text) {
  // levers: E and E ×10 / ÷10, plus one NEAR competitor so he must judge closeness, not only size
  const opts = [scale(E, -1), E, scale(E, 1)], t = num(T), e = num(E);
  const cands = [sf1(addS(ea, eb)), mulS(E, '2'), mulS(E, '0.5'), mulS(E, '3')];
  const near = cands.find(c => !opts.some(o => same(o, c)) && num(c) > e / 10 && num(c) < e * 10 && Math.abs(t - e) < 0.6 * Math.abs(t - num(c)));
  if (near) opts.push(near);
  opts.sort((x, y) => num(x) - num(y));
  return { kind: 'ball', answer: E, options: opts, near: near || null, text };
}

// Worked steps for any a × b (used by rule intros and wrong-answer fixes).
export function workedSteps(a, b) {
  const pa = places(a), pb = places(b), P = pa + pb;
  const D = String(parseDec(a).n * parseDec(b).n);
  const [ea, eb] = EST_OVR[canon(a) + '|' + canon(b)] || [sf1(a), sf1(b)];
  const rounded = (!same(ea, a) || !same(eb, b)) && !same(mulS(ea, eb), fmt(Number(D), P));
  const raw = fmtRaw(Number(D), P), ans = fmt(Number(D), P);
  let est;
  if (rounded) {
    const E = mulS(ea, eb), parts = [];
    if (!same(a, ea)) parts.push(`${a} ≈ ${ea}`); if (!same(b, eb)) parts.push(`${b} ≈ ${eb}`);
    est = ballpark(E, ans, ea, eb, `${parts.join(' and ')}, so ${ea} × ${eb} ≈ <b>${E}</b>`);
  } else est = sizeCheck(a, b);
  const steps = [
    { t: rounded ? 'Estimate' : 'Size check', h: est.text },
    { t: 'Ignore the points', h: `${digitsOf(a)} × ${digitsOf(b)} = <b>${D}</b>` },
    { t: 'Count places', h: pa && pb ? `${a} has ${pa}, ${b} has ${pb}: ${pa} + ${pb} = <b>${P}</b>` : `${pa ? a : b} has <b>${P}</b> decimal place${P > 1 ? 's' : ''}` },
    { t: 'Hop the point', h: `Hop ${P} place${P > 1 ? 's' : ''} left from the end of ${D}` + (D.length <= P ? `. Not enough digits, so fill zeros: <b>${raw}</b>` : `: <b>${raw}</b>`) + (raw !== ans ? ` = <b>${ans}</b>` : '') },
    { t: 'Check', h: rounded ? `<b>${ans}</b> is near ${est.answer}. Cracked!` : `<b>${ans}</b> is ${est.options[est.idx]}, just like the size check said. Cracked!` },
  ];
  if (est.kind === 'size') est.answer = est.options[est.idx];
  return { steps, D, P, pa, pb, raw, ans, est, E: est.answer };
}
const plain = h => h.replace(/<\/?b>/g, '');

let uid = 0;
function decItem(a, b, skill, stage, diff, kind) {
  const w = workedSteps(a, b);
  const it = { id: 'v' + (++uid), skill, stage, diff, kind, a, b, expr: `${a} × ${b}`, prompt: `${a} × ${b}`,
    answer: w.ans, digits: w.D, places: w.P, pa: w.pa, pb: w.pb, raw: w.raw, est: w.est };
  if (kind === 'mc') it.choices = decDistractors(it);
  return it;
}

// Misconception distractors, each tagged with the mistake it represents.
function decDistractors(it) {
  const D = Number(it.digits), P = it.places, out = [{ v: it.answer, ok: true }];
  const add = (v, why) => { if (!out.some(o => same(o.v, v))) out.push({ v, why }); };
  if (it.pa && it.pb) add(fmt(D, Math.max(it.pa, it.pb)), 'You counted decimal places in only ONE factor. Count both and add them.');
  if (String(D).length < P) add(fmt(D, String(D).length), 'You stopped hopping when you ran out of digits. Fill the empty places with zeros.');
  if (it.skill === 'POW') add(scale(it.a, it.pb), 'You hopped the point RIGHT. Multiplying by 0.1 or 0.01 makes a number SMALLER.');
  add(fmt(D, P + 1), 'You hopped one place too many. Count the places again.');
  add(fmt(D, Math.max(0, P - 1)), 'You hopped one place too few. Count places in both numbers.');
  add(fmt(D, Math.max(0, P - 2)), 'Your point is 100 times too far right. Estimate first!');
  return out.slice(0, 4);
}

function estItem(a, b, stage) {
  const w = workedSteps(a, b), E = w.est.answer, how = plain(w.est.text);
  const choices = [{ v: E, ok: true },
    { v: scale(E, 1), why: `10 times too big. ${how}.` },
    { v: scale(E, -1), why: `10 times too small. ${how}.` }];
  if (w.est.near) choices.push({ v: w.est.near, why: `Close, but not the closest. ${how}, and ${w.ans} is nearer to ${E} than to ${w.est.near}.` });
  else choices.push({ v: scale(E, 2), why: `100 times too big. ${how}.` });
  return { id: 'v' + (++uid), skill: 'EST', stage, diff: 3, kind: 'mc', a, b, expr: `${a} × ${b}`,
    prompt: `Best ballpark for ${a} × ${b}?`, answer: E, digits: w.D, places: w.P, pa: w.pa, pb: w.pb, raw: w.raw, est: w.est, choices, exact: w.ans };
}

// ---------------- STAGE 1: Lobby (whole x decimal, estimate first) ----------------
const S1_LOCK = [['3','0.6',2],['7','0.8',2],['12','0.5',2],['6','1.4',3],['9','2.3',3],['25','0.4',3],['8','0.25',3],['15','0.3',2],
  ['4','3.25',4],['11','0.7',2],['5','0.06',4],['14','0.2',3],['6','0.15',4],['23','0.3',3],['3','4.12',4],['16','0.5',3]];
const S1_EST = [['19','0.52'],['31','0.48'],['8','2.9'],['41','0.9'],['62','0.11'],['7','0.82'],['48','0.21'],['9','3.1']];
// ---------------- STAGE 2: Power corridor (x0.1, x0.01) ----------------
const S2 = [['46','0.1',2],['3.5','0.1',3],['520','0.01',3],['7.2','0.01',4],['0.8','0.1',4],['63','0.01',3],['125','0.1',2],
  ['4.9','0.01',4],['0.6','0.01',5],['2000','0.01',3],['38','0.1',2],['9.1','0.1',3],['705','0.01',4],['0.25','0.1',5]];
const S2_MC = [['84','0.1'],['6.3','0.01'],['0.5','0.1'],['310','0.01'],['2.7','0.1'],['90','0.01']];
// ---------------- STAGE 3: Deep vault (decimal x decimal, zero placeholders) ----------------
const S3_ALL = [['1.2','0.4',3],['2.5','1.6',3],['3.4','0.7',3],['1.5','2.3',4],['0.6','4.5',3],['2.25','0.3',4],['1.8','1.2',4],['4.6','0.5',3],['3.05','0.2',4],['0.75','1.2',4]];
const S3_ZERO = [['0.3','0.2',3],['0.4','0.2',3],['0.05','0.7',4],['0.12','0.3',4],['0.04','0.6',4],['0.2','0.03',4],['0.9','0.08',4],['0.07','0.11',5],['0.15','0.4',5],['0.5','0.08',5]];
const S3_MC = [['0.2','0.4'],['0.6','0.3'],['1.1','0.07'],['2.4','0.3'],['0.08','0.5'],['0.9','0.9']];
// ---------------- BOSS: Laser Guardian (hardest locks, incl. 3-digit × 2-digit grind) ----------------
const BOSS = [['0.06','0.7'],['2.05','0.04'],['0.25','0.08'],['1.75','0.6'],['0.012','0.5'],['3.6','0.25'],['0.08','0.09'],['4.04','0.3'],
  ['2.35','0.46'],['1.25','0.64'],['0.375','0.24'],['4.08','0.75']];
// Boss "reverse" locks: ? × b = product. Answer computed.
const REV = [['7.2','0.01'],['3.6','0.1'],['0.5','0.1'],['8.4','0.01'],['0.9','0.01'],['46','0.01']];
// Boss "size sense" locks: which product is LESS (or GREATER) than x, without solving.
const CMP = [{ x: '3.6', want: 'less', ok: '0.9', bad: ['1.2', '2.05', '1.01'] }, { x: '0.48', want: 'less', ok: '0.99', bad: ['1.1', '3', '1.5'] },
  { x: '25', want: 'less', ok: '0.25', bad: ['1.25', '2.5', '12.5'] }, { x: '0.7', want: 'greater', ok: '1.3', bad: ['0.95', '0.07', '0.5'] }];

function skillFor(a, b) {
  const pa = places(a), pb = places(b); const D = String(parseDec(a).n * parseDec(b).n);
  if (['0.1', '0.01', '0.001'].includes(b)) return 'POW';
  if (D.length < pa + pb) return 'ZERO';
  if (pa && pb) return 'ALL';
  return 'WXD';
}

// ---------------- STAGE 4: Word vaults (incl. measurement conversions + 2-step) ----------------
// q: story, a/b: the two factors (answer computed), unit, extra: optional second step {add|times, text}
const WORD = [
  { q: 'Laser fence costs $0.45 per meter. The vault needs 3.2 meters of it. How many dollars?', a: '3.2', b: '0.45', unit: '$' },
  { q: 'One gold coin weighs 0.35 ounces. How many ounces do 12 coins weigh?', a: '12', b: '0.35', unit: 'oz' },
  { q: 'The secret tunnel is 2.5 km long. Rolf the cat walks 0.6 of it, then naps. How many km did Rolf walk?', a: '2.5', b: '0.6', unit: 'km' },
  { q: 'A laser grid square is 0.3 m wide and 0.3 m tall. What is its area in square meters?', a: '0.3', b: '0.3', unit: 'm²' },
  { q: 'The getaway scooter uses 0.06 liters of fuel per km. How many liters for 4.5 km?', a: '4.5', b: '0.06', unit: 'L' },
  { q: 'Ruby dust costs $2.75 per gram. You scoop 0.4 grams. How many dollars is it worth?', a: '2.75', b: '0.4', unit: '$' },
  { q: 'The vault door is 1.2 m wide and 2.5 m tall. What is its area in square meters?', a: '1.2', b: '2.5', unit: 'm²' },
  { q: 'A fuse wire is 0.7 m long. You use 0.3 of it. How many meters did you use?', a: '0.7', b: '0.3', unit: 'm' },
  { q: 'One can of neon paint covers 1.5 m². You use 0.8 of a can. How many m² did you paint?', a: '1.5', b: '0.8', unit: 'm²' },
  { q: 'A pane of laser-proof glass is 0.04 m thick. You stack 6 panes. How thick is the stack in meters?', a: '6', b: '0.04', unit: 'm' },
  { q: 'CONVERT: Rolf\'s tunnel is 450 cm long. 1 cm = 0.01 m. How many meters long is it?', a: '450', b: '0.01', unit: 'm' },
  { q: 'CONVERT: A stolen ruby weighs 75 g. 1 g = 0.001 kg. How many kg is that?', a: '75', b: '0.001', unit: 'kg' },
  { q: 'CONVERT: The laser wire is 3.75 m long. 1 m = 100 cm. How many cm is it?', a: '3.75', b: '100', unit: 'cm' },
  { q: 'A gold bar weighs 1.25 kg. You carry 4 bars in a backpack that weighs 0.5 kg. Total kg on your back?', a: '4', b: '1.25', unit: 'kg', extra: { add: '0.5', text: 'then add the 0.5 kg backpack' } },
  { q: 'A laser grid is 2.5 m by 1.6 m. You switch off 0.5 of it. How many m² are still ON?', a: '2.5', b: '1.6', unit: 'm²', extra: { times: '0.5', text: 'then take 0.5 of that area' } },
  { q: 'Each gold bar is 1.25 kg. You grab 6 bars. How many GRAMS is that? (1 kg = 1,000 g)', a: '6', b: '1.25', unit: 'g', extra: { times: '1000', text: 'then change kg to grams: × 1,000' } },
  { q: 'Laser wire costs $0.08 per cm. You need 1.5 m of it. How many dollars? (1 m = 100 cm)', a: '1.5', b: '100', unit: '$', extra: { times: '0.08', text: 'that is the cm, then × $0.08 per cm' } },
];

// ---------------- REVIEW (gap #2: long division with 2-digit divisors) ----------------
export function longDiv(N, d) {
  const ds = String(N), steps = []; let cur = 0, started = false;
  for (let i = 0; i < ds.length; i++) {
    cur = cur * 10 + Number(ds[i]);
    if (!started && cur < d && i < ds.length - 1) continue;
    started = true; const q = Math.floor(cur / d); steps.push({ part: cur, q, sub: q * d, rem: cur - q * d, i }); cur = cur - q * d;
  }
  return { steps, q: Math.floor(N / d), r: N % d };
}
const thou = n => n.toLocaleString('en-US');
const DIV_TYPED = [[6180, 30], [7250, 25], [4824, 12], [7068, 31], [8448, 32], [6324, 62], [9516, 39], [5915, 35], [8505, 45]];
function divItem(N, d) {
  const L = longDiv(N, d), s1 = L.steps[0], s2 = L.steps[1], q = String(L.q), r10 = Math.round(d / 10) * 10;
  const lines = L.steps.map((s, k) => `${k ? 'Bring down: ' : ''}${s.part} ÷ ${d} → <b>${s.q}</b>${s.q === 0 ? ' (does not fit: write the ZERO!)' : ` (${s.q} × ${d} = ${s.sub}, ${s.rem} left)`}`);
  const fix2 = s2.q === 0 ? `${s2.part} is smaller than ${d}, so ${d} fits 0 times. Write <b>0</b> in the quotient to hold the place.`
    : `Round ${d} to ${r10}: ${s2.part} ÷ ${r10} is about ${Math.max(1, Math.floor(s2.part / r10))}. Test: ${d} × ${s2.q} = ${s2.sub} fits, ${d} × ${s2.q + 1} = ${d * (s2.q + 1)} is too big. So <b>${s2.q}</b>.`;
  const noZero = q.replace(/0/g, '');
  return { id: 'v' + (++uid), skill: 'DIV', stage: 9, diff: 4, kind: 'divs', prompt: `${thou(N)} ÷ ${d} = ?`, answer: q,
    dstep: { ask: `${d} goes into ${s1.part} <b>${s1.q}</b> time${s1.q === 1 ? '' : 's'}, ${s1.rem} left. Bring down the next digit: <b>${s2.part}</b>. How many ${d}s fit in ${s2.part}?`, answer: String(s2.q), fix: fix2 },
    trap: noZero !== q ? { [noZero]: 'You skipped the zero in the quotient. When the divisor does not fit, write 0 to hold the place.' } : {},
    fixSteps: [...lines.map((h, k) => ({ t: k === 1 ? 'Step 2 ★' : `Step ${k + 1}`, h })), { t: 'Check', h: `${q} × ${d} = <b>${thou(N)}</b> ✓` }] };
}
const DIV_MC = [
  { prompt: 'Rolf says 852 ÷ 24 = 35 R12. Which check proves it?', N: 852, d: 24, answer: '35 × 24 + 12 = 852',
    choices: [{ v: '35 × 24 + 12 = 852', ok: true }, { v: '35 × 12 + 24 = 852', why: 'Multiply the quotient by the DIVISOR (24), then add the remainder (12).' },
      { v: '852 × 24 = 35', why: 'Checks go backwards: quotient × divisor + remainder = dividend.' }, { v: '35 + 24 + 12 = 852', why: 'Multiply quotient × divisor, do not add them.' }],
    fix: 'quotient × divisor + remainder = dividend: 35 × 24 = 840, 840 + 12 = 852 ✓' },
  { prompt: 'Mr. M says 1,872 ÷ 36 = 52. Which check proves it?', N: 1872, d: 36, answer: '52 × 36 = 1,872',
    choices: [{ v: '52 × 36 = 1,872', ok: true }, { v: '52 + 36 = 1,872', why: 'Multiply the quotient by the divisor, do not add.' },
      { v: '1,872 × 36 = 52', why: 'Checks go backwards: quotient × divisor = dividend.' }, { v: '1,872 ÷ 52 = 36 only', why: 'That is another division, not a check. Multiply back: 52 × 36.' }],
    fix: '52 × 36 = 1,560 + 312 = 1,872 ✓ (no remainder)' },
  { prompt: '185 guards need a ride. Each van holds 24. How many vans are needed?', N: 185, d: 24, answer: '8', interp: 'up',
    choices: [{ v: '8', ok: true }, { v: '7', why: '7 vans leave 17 guards standing. The leftovers need one more van: round UP.' },
      { v: '7 R17', why: 'You cannot order 7 R17 vans. The question asks for vans, so round up.' }, { v: '17', why: '17 is the remainder, not the number of vans.' }],
    fix: '185 ÷ 24 = 7 R17. 17 guards still need a seat, so round UP: 8 vans.' },
  { prompt: 'A 500 cm laser wire is cut into 45 cm pieces. How many FULL pieces?', N: 500, d: 45, answer: '11', interp: 'drop',
    choices: [{ v: '11', ok: true }, { v: '12', why: 'The 5 cm leftover is too short for a full piece. Drop the remainder.' },
      { v: '5', why: '5 cm is the leftover, not the number of pieces.' }, { v: '11 R5', why: 'The question asks for FULL pieces only: 11.' }],
    fix: '500 ÷ 45 = 11 R5. Only full pieces count, so drop the remainder: 11.' },
  { prompt: '350 gems are packed 16 per pouch. How many gems are LEFT OVER?', N: 350, d: 16, answer: '14', interp: 'rem',
    choices: [{ v: '14', ok: true }, { v: '21', why: '21 is the number of full pouches. The question asks for the LEFTOVER gems.' },
      { v: '22', why: 'Rounding up is for "how many pouches do you need". Here the leftover IS the answer.' }, { v: '21 R14', why: 'Only the leftover is asked: 14.' }],
    fix: '350 ÷ 16 = 21 R14 (21 × 16 = 336, 350 − 336 = 14). The leftover is the answer: 14.' },
  { prompt: '93 thieves sit 12 per table. How many tables do they need?', N: 93, d: 12, answer: '8', interp: 'up',
    choices: [{ v: '8', ok: true }, { v: '7', why: '7 tables seat 84. The other 9 thieves need a table too: round UP.' },
      { v: '9', why: '9 is the remainder (thieves left standing), not tables.' }, { v: '7 R9', why: 'Tables come whole. Round up to 8.' }],
    fix: '93 ÷ 12 = 7 R9. 9 thieves still need a seat, so round UP: 8 tables.' },
];

export function buildBank() {
  uid = 0;
  const bank = [];
  S1_LOCK.forEach(([a, b, d]) => bank.push(decItem(a, b, skillFor(a, b), 1, d, 'lock')));
  S1_EST.forEach(([a, b]) => bank.push(estItem(a, b, 1)));
  S2.forEach(([a, b, d]) => bank.push(decItem(a, b, 'POW', 2, d, 'dial')));
  S2_MC.forEach(([a, b]) => bank.push(decItem(a, b, 'POW', 2, 3, 'mc')));
  S3_ALL.forEach(([a, b, d]) => bank.push(decItem(a, b, skillFor(a, b), 3, d, 'lock')));
  S3_ZERO.forEach(([a, b, d]) => bank.push(decItem(a, b, skillFor(a, b), 3, d, 'lock')));
  S3_MC.forEach(([a, b]) => bank.push(decItem(a, b, skillFor(a, b), 3, 4, 'mc')));
  WORD.forEach(w => {
    const it = decItem(w.a, w.b, skillFor(w.a, w.b), 4, w.extra ? 5 : 4, 'word');
    it.prompt = w.q; it.unit = w.unit; it.story = true;
    if (w.extra) {
      const first = mulS(w.a, w.b);
      it.answer = w.extra.add ? addS(first, w.extra.add) : mulS(first, w.extra.times);
      it.step2 = `${w.a} × ${w.b} = ${first}, ${w.extra.text}: ${it.answer}`;
      // two-step ballpark: round, do step 1, then step 2 on the rounded result
      const [ea2, eb2] = EST_OVR[canon(w.a) + '|' + canon(w.b)] || [sf1(w.a), sf1(w.b)], e1b = mulS(ea2, eb2);
      const x = w.extra.add ? sf1(w.extra.add) : w.extra.times;
      const E = w.extra.add ? addS(e1b, x) : mulS(e1b, x);
      const r = [`${w.a} ≈ ${ea2}`, `${w.b} ≈ ${eb2}`].filter((s, k) => !same(k ? w.b : w.a, k ? eb2 : ea2));
      it.est = ballpark(E, it.answer, ea2, eb2, `${r.length ? r.join(' and ') + ', so ' : ''}${ea2} × ${eb2} = ${e1b}, ${w.extra.add ? `plus ${x}` : `× ${x}`} ≈ <b>${E}</b>`);
      if (same(E, it.answer)) it.est = sizeCheck(w.a, w.b);
    }
    bank.push(it);
  });
  BOSS.forEach(([a, b]) => bank.push(Object.assign(decItem(a, b, skillFor(a, b), 5, 5, 'lock'), { boss: true })));
  REV.forEach(([x, b]) => {
    const prod = mulS(x, b), k = places(b);
    bank.push({ id: 'v' + (++uid), skill: 'POW', stage: 5, diff: 5, kind: 'rev', boss: true, a: x, b, product: prod,
      prompt: `Missing number: ? × ${b} = ${prod}`, expr: `? × ${b} = ${prod}`, answer: canon(x),
      fixSteps: [{ t: 'Think', h: `× ${b} hopped the point ${k} place${k > 1 ? 's' : ''} LEFT to make ${prod}.` },
        { t: 'Undo it', h: `Hop ${k} place${k > 1 ? 's' : ''} RIGHT: ${prod} → <b>${canon(x)}</b>` },
        { t: 'Check', h: `${canon(x)} × ${b} = <b>${prod}</b> ✓` }] });
  });
  CMP.forEach(c => {
    const choices = [{ v: `${c.x} × ${c.ok}`, ok: true }, ...c.bad.map(f => ({ v: `${c.x} × ${f}`,
      why: num(f) > 1 ? `${f} is MORE than 1, so ${c.x} × ${f} is BIGGER than ${c.x}.` : num(f) < 1 ? `${f} is LESS than 1, so ${c.x} × ${f} is SMALLER than ${c.x}.` : `× 1 keeps it the same.` }))];
    bank.push({ id: 'v' + (++uid), skill: 'EST', stage: 5, diff: 5, kind: 'cmp', boss: true, x: c.x, want: c.want,
      prompt: `Without solving: which product is ${c.want.toUpperCase()} than ${c.x}?`, answer: `${c.x} × ${c.ok}`, choices,
      fix: `Size rule: × a number LESS than 1 makes it smaller, × a number MORE than 1 makes it bigger. Only ${c.ok} is ${c.want === 'less' ? 'less' : 'more'} than 1, so <b>${c.x} × ${c.ok}</b> is ${c.want} than ${c.x}.` });
  });
  DIV_TYPED.forEach(([N, d]) => bank.push(divItem(N, d)));
  DIV_MC.forEach(q => bank.push(Object.assign({ id: 'v' + (++uid), skill: 'DIV', stage: 9, diff: 4, kind: 'mc' }, q)));
  bank.push(Object.assign(decItem('0.125', '0.08', 'ZERO', 0, 5, 'type'), { secret: true }));
  return bank;
}
