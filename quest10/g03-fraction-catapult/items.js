/* FRACTION SIEGE item bank. Every answer is computed in code, never typed by hand. */
(function () {
  'use strict';

  // ---------- exact fraction math ----------
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = b; b = a % b; a = t; } return a || 1; }
  function lcm(a, b) { return Math.abs(a * b) / gcd(a, b); }
  function F(n, d) { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; }
  function add(a, b) { return F(a.n * b.d + b.n * a.d, a.d * b.d); }
  function sub(a, b) { return F(a.n * b.d - b.n * a.d, a.d * b.d); }
  function mul(a, b) { return F(a.n * b.n, a.d * b.d); }
  function div(a, b) { return F(a.n * b.d, a.d * b.n); }
  function cmp(a, b) { return Math.sign(a.n * b.d - b.n * a.d); }
  function eq(a, b) { return a.n * b.d === b.n * a.d; }
  function str(f) { return f.d === 1 ? String(f.n) : f.n + '/' + f.d; }
  function mixed(f) {
    if (f.d === 1) return String(f.n);
    if (f.n > f.d) { const w = Math.floor(f.n / f.d); return w + ' ' + (f.n - w * f.d) + '/' + f.d; }
    return f.n + '/' + f.d;
  }
  function val(f) { return f.n / f.d; }
  // Parse "3/4", "1 1/2", "7", "3 / 4". Returns null if not a fraction.
  function parse(s) {
    s = String(s).trim().replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ');
    let m = s.match(/^(\d+) (\d+)\/(\d+)$/);
    if (m) { const w = +m[1], n = +m[2], d = +m[3]; if (!d) return null; return F(w * d + n, d); }
    m = s.match(/^(\d+)\/(\d+)$/);
    if (m) { if (!+m[2]) return null; return F(+m[1], +m[2]); }
    m = s.match(/^\d+$/);
    if (m) return F(+s, 1);
    return null;
  }
  // Is the typed text in simplest form? (lowest terms, and a mixed number if it is more than 1)
  function simplest(s) {
    s = String(s).trim().replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ');
    if (/^\d+$/.test(s)) return !/^0\d/.test(s);
    let m = s.match(/^(\d+) (\d+)\/(\d+)$/);
    if (m) return +m[2] > 0 && +m[2] < +m[3] && gcd(+m[2], +m[3]) === 1 && +m[1] > 0;
    m = s.match(/^(\d+)\/(\d+)$/);
    if (m) return +m[1] < +m[2] && gcd(+m[1], +m[2]) === 1;
    return false;
  }
  // exact decimal multiply using strings -> integers
  function places(s) { const i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; }
  function decMul(a, b) {
    const pa = places(a), pb = places(b);
    const ia = parseInt(a.replace('.', ''), 10), ib = parseInt(b.replace('.', ''), 10);
    return fmtDec(ia * ib, pa + pb);
  }
  function fmtDec(int, p) {
    let s = String(int);
    if (p === 0) return s;
    while (s.length <= p) s = '0' + s;
    let out = s.slice(0, s.length - p) + '.' + s.slice(s.length - p);
    out = out.replace(/0+$/, '').replace(/\.$/, '');
    return out;
  }
  function decEq(a, b) {
    const norm = (x) => { x = String(x).trim(); if (x.startsWith('.')) x = '0' + x; if (!/^\d+(\.\d+)?$/.test(x)) return null; x = x.replace(/^0+(?=\d)/, ''); return x.includes('.') ? x.replace(/0+$/, '').replace(/\.$/, '') : x; };
    const A = norm(a), B = norm(b); return A !== null && A === B;
  }
  // nearest half, for "estimate first" hints
  function bench(v) { const h = Math.round(v * 2) / 2; return mixed(F(Math.round(h * 2), 2)); }
  function sizeWord(g, a) { return g > a ? 'too BIG' : 'too SMALL'; }

  const FR = { gcd, lcm, F, add, sub, mul, div, cmp, eq, str, mixed, val, parse, simplest, decMul, decEq, fmtDec, bench };

  // ---------- rules ----------
  const RULES = {
    R1: {
      id: 'R1', name: 'Rename It', icon: '🔁', color: '#ffb347',
      rule: 'Multiply (or divide) the TOP and the BOTTOM by the same number. Same size, new pieces. Divide all the way down to SIMPLIFY.',
      example: [
        { t: 'Rename {3/4} as eighths.', bars: [[3, 4, '#ffb347']] },
        { t: 'The bottom went 4 → 8. That is × 2. So the top goes × 2 too: 3 × 2 = 6.', bars: [] },
        { t: '{3/4} = {6/8}. Same length bar, smaller pieces!', bars: [[3, 4, '#ffb347'], [6, 8, '#7ee081']] },
        { t: 'Backwards = SIMPLIFY: {10/15}, divide both by 5 → {2/3}. No number divides 2 and 3 now, so it is simplest.', bars: [] }
      ]
    },
    R2: {
      id: 'R2', name: 'Match the Bottoms', icon: '⚖️', color: '#6fd3ff',
      rule: 'To compare fractions, rename them so the BOTTOMS match. Then the bigger TOP is the stronger shot.',
      example: [
        { t: 'Which is stronger: {5/8} or {3/4}?', bars: [[5, 8, '#ff8fb1'], [3, 4, '#6fd3ff']] },
        { t: 'Trap! 8 is bigger than 4, but EIGHTHS are smaller pieces.', bars: [] },
        { t: 'Match bottoms: {3/4} = {6/8}.', bars: [[6, 8, '#6fd3ff']] },
        { t: 'Now compare tops: 6 > 5, so {3/4} > {5/8}.', bars: [[5, 8, '#ff8fb1'], [6, 8, '#6fd3ff']] }
      ]
    },
    R3: {
      id: 'R3', name: 'Common Bottom, Then Add', icon: '➕', color: '#7ee081',
      rule: 'To add, rename both fractions to a common bottom. Add the TOPS. The bottom stays the same.',
      example: [
        { t: '{1/3} + {1/4} = ?', bars: [[1, 3, '#7ee081'], [1, 4, '#ffd65c']] },
        { t: 'Common bottom: 12 (3 × 4 = 12, and 4 × 3 = 12).', bars: [] },
        { t: '{1/3} = {4/12} and {1/4} = {3/12}.', bars: [[4, 12, '#7ee081'], [3, 12, '#ffd65c']] },
        { t: 'Add the tops: 4 + 3 = 7. Answer {7/12}. (NOT 2/7!)', bars: [[7, 12, '#b48cff']] }
      ]
    },
    R4: {
      id: 'R4', name: 'Common Bottom, Then Subtract', icon: '➖', color: '#ff8fb1',
      rule: 'To subtract, rename to a common bottom. Subtract the TOPS. The bottom stays the same.',
      example: [
        { t: '{5/6} − {1/4} = ?', bars: [[5, 6, '#ff8fb1']] },
        { t: 'Common bottom: 12.', bars: [] },
        { t: '{5/6} = {10/12} and {1/4} = {3/12}.', bars: [[10, 12, '#ff8fb1'], [3, 12, '#ffd65c']] },
        { t: 'Subtract the tops: 10 − 3 = 7. Answer {7/12}.', bars: [[7, 12, '#b48cff']] }
      ]
    },
    RM: {
      id: 'RM', name: 'Mixed Numbers', icon: '🧩', color: '#ffa6c9',
      rule: 'Wholes with wholes, fractions with fractions (common bottom). Fraction part 1 or more? Trade it for a whole. Too small to subtract? Borrow 1 whole = d/d.',
      example: [
        { t: 'Trade: {11/4} = 2 wholes ({8/4}) and {3/4} left = 2 {3/4}.', bars: [[11, 4, '#ffa6c9']] },
        { t: 'Add: 2 {1/2} + 1 {3/4}. Wholes: 2 + 1 = 3. Fractions: {2/4} + {3/4} = {5/4}.', bars: [] },
        { t: '{5/4} is more than 1! Trade {4/4} for a whole: 3 + 1 {1/4} = 4 {1/4}.', bars: [[5, 4, '#7ee081']] },
        { t: 'Borrow: 3 {1/5} − 1 {3/5}. 1/5 is too small, so 3 {1/5} = 2 {6/5}. Then 2 {6/5} − 1 {3/5} = 1 {3/5}.', bars: [] }
      ]
    },
    R5: {
      id: 'R5', name: 'Fraction of a Number', icon: '🎯', color: '#ffd65c',
      rule: 'To find a fraction OF a number: divide by the BOTTOM, then multiply by the TOP.',
      example: [
        { t: 'What is {3/4} of 24 cats?', bars: [] },
        { t: 'Divide by the bottom: 24 ÷ 4 = 6. Each fourth holds 6 cats.', bars: [] },
        { t: 'Multiply by the top: 6 × 3 = 18.', bars: [[3, 4, '#ffd65c']] },
        { t: '{3/4} of 24 = 18 cats. Check: 18 is less than 24. ✔', bars: [] }
      ]
    },
    RX: {
      id: 'RX', name: 'Multiply Fractions', icon: '✖️', color: '#9fe7ff',
      rule: 'Fraction × fraction: multiply the TOPS, multiply the BOTTOMS, then simplify. "×" means "of". Times a number less than 1 makes it SMALLER.',
      example: [
        { t: '{2/3} × {4/5} means {2/3} OF {4/5}.', bars: [[4, 5, '#9fe7ff']] },
        { t: 'Tops: 2 × 4 = 8. Bottoms: 3 × 5 = 15.', bars: [] },
        { t: 'Answer {8/15}. It is less than {4/5}, because we took only part of it. ✔', bars: [[8, 15, '#b48cff']] },
        { t: 'Whole number? Write it over 1: {3/4} × 6 = {3/4} × {6/1} = {18/4} = 4 {1/2}.', bars: [] }
      ]
    },
    RV: {
      id: 'RV', name: 'Divide by Unit Fractions', icon: '➗', color: '#c3f584',
      rule: 'Whole ÷ {1/d}: how many {1/d} pieces fit? Multiply by d. {1/d} ÷ whole: split the piece into that many parts, so the bottom gets multiplied.',
      example: [
        { t: '3 ÷ {1/4}: how many quarters fit in 3 wholes?', bars: [[4, 4, '#c3f584']] },
        { t: 'Each whole holds 4 quarters. 3 × 4 = 12 quarters. Answer 12 (bigger than 3!).', bars: [] },
        { t: '{1/3} ÷ 2: share one third between 2 cats.', bars: [[1, 3, '#ffd65c']] },
        { t: 'Each third splits in 2, so the bottom goes 3 × 2 = 6. Answer {1/6} (smaller!).', bars: [[1, 6, '#b48cff']] }
      ]
    },
    RD: {
      id: 'RD', name: 'Decimal Places (Review)', icon: '🔸', color: '#c9a7ff',
      rule: 'Multiply like whole numbers. Then count the decimal places in BOTH factors. The answer gets that many.',
      example: [
        { t: '0.3 × 0.2 = ?', bars: [] },
        { t: 'Whole numbers first: 3 × 2 = 6.', bars: [] },
        { t: 'Decimal places: 0.3 has 1, 0.2 has 1. Total = 2.', bars: [] },
        { t: 'Move 2 places: 6 → 0.06. Estimate: less than 0.3. ✔', bars: [] }
      ]
    }
  };

  // ---------- item builders ----------
  const items = [];
  let uid = 0;
  function push(it) { it.id = 'i' + (++uid); items.push(it); return it; }
  function frac(a, b) { return '{' + a + '/' + b + '}'; }
  function fs(f) { return f.d === 1 ? String(f.n) : '{' + f.n + '/' + f.d + '}'; }
  // display a fraction as a mixed number with stacked fraction part
  function fm(f) {
    f = F(f.n, f.d);
    if (f.d === 1) return String(f.n);
    if (f.n > f.d) { const w = Math.floor(f.n / f.d); return w + ' {' + (f.n - w * f.d) + '/' + f.d + '}'; }
    return '{' + f.n + '/' + f.d + '}';
  }
  function fracHint(g, A, extra) {
    const f = parse(g);
    if (!f) return `Type a fraction like 7/12, or a mixed number like 1 1/4.`;
    const v = val(A), est = v < 0.25 ? 'less than 1/4' : v < 0.5 && Math.round(v * 2) === 0 ? 'a bit less than 1/2' : 'about ' + bench(v);
    return `Your ${g} is ${sizeWord(val(f), v)}. Estimate first: the answer should be ${est}. ${extra}`;
  }

  // R1: equivalent fractions (type the missing number)
  const equivFwd = [[3, 4, 12, 2], [3, 5, 20, 2], [5, 6, 18, 3], [4, 7, 21, 3], [7, 8, 32, 3], [5, 9, 45, 4], [7, 12, 60, 4], [9, 10, 70, 4]];
  equivFwd.forEach(([n, d, D, diff]) => {
    const k = D / d, ans = n * k;
    push({
      skill: 'equiv', rule: 'R1', diff, kind: 'int',
      prompt: `Rename the power: ${frac(n, d)} = {?/${D}}. Type the missing top.`,
      answer: String(ans), power: n / d,
      meta: { n, d, D, k },
      fix: [
        `The bottom went ${d} → ${D}. That is × ${k}.`,
        `Do the same to the top: ${n} × ${k} = ${ans}.`,
        `${frac(n, d)} = ${frac(ans, D)}.`
      ],
      bars: [[n, d], [ans, D]],
      diagnose: (g) => {
        const x = +g;
        if (x === n + (D - d)) return `You ADDED ${D - d} to the top because the bottom went up by ${D - d}. Renaming means MULTIPLYING both by the same number.`;
        if (x === k) return `You found the multiplier (× ${k}) but didn't use it on the top. Top = ${n} × ${k}.`;
        if (x >= D) return `${x}/${D} would be 1 whole or more, but ${n}/${d} is LESS than 1 whole. The top must be smaller than ${D}.`;
        return `${x}/${D} is ${sizeWord(x, ans)} to equal ${n}/${d}. The bottom went × ${k}, so the top must go × ${k} too.`;
      }
    });
  });
  const equivRev = [[14, 16, 7, 2], [10, 12, 5, 3], [12, 16, 3, 4], [15, 25, 3, 4]];
  equivRev.forEach(([N, D, n, diff]) => {
    const k = N / n, d = D / k;
    push({
      skill: 'equiv', rule: 'R1', diff, kind: 'int',
      prompt: `Shrink the pieces back: ${frac(N, D)} = {${n}/?}. Type the missing bottom.`,
      answer: String(d), power: N / D,
      meta: { N, D, n, k },
      fix: [
        `The top went ${N} → ${n}. That is ÷ ${k}.`,
        `Do the same to the bottom: ${D} ÷ ${k} = ${d}.`,
        `${frac(N, D)} = ${frac(n, d)}.`
      ],
      bars: [[N, D], [n, d]],
      diagnose: (g) => {
        const x = +g;
        if (x === D - (N - n)) return `You SUBTRACTED ${N - n} from the bottom. Renaming means DIVIDING both by the same number (÷ ${k}).`;
        if (x <= n) return `${n}/${x} would be 1 whole or more, but ${N}/${D} is less than 1. The bottom must be bigger than ${n}.`;
        return `The top was divided by ${k} (${N} ÷ ${k} = ${n}). Do exactly that to the bottom: ${D} ÷ ${k}.`;
      }
    });
  });
  // R1: simplify all the way (must be lowest terms)
  [[18, 24, 3], [20, 32, 4], [24, 36, 4], [28, 42, 5]].forEach(([N, D, diff]) => {
    const S = F(N, D), g = gcd(N, D);
    push({
      skill: 'simp', rule: 'R1', diff, kind: 'simp',
      prompt: `Simplify the power ALL the way: ${frac(N, D)} = ? (type like 5/7)`,
      answer: str(S), power: val(S),
      meta: { N, D, g },
      fix: [
        `Find the biggest number that divides ${N} AND ${D}: it is ${g}.`,
        `${N} ÷ ${g} = ${S.n} and ${D} ÷ ${g} = ${S.d}.`,
        `${frac(N, D)} = ${fs(S)}. Nothing divides ${S.n} and ${S.d} now: simplest!`
      ],
      bars: [[N, D], [S.n, S.d]],
      diagnose: (gv) => {
        const f = parse(gv);
        if (!f) return `Type it like 3/4.`;
        if (eq(f, S)) return `${gv} is equal, but NOT simplest yet. Keep dividing the top and bottom by the same number until nothing divides both.`;
        return `${gv} is a different size. Divide the top AND bottom by the SAME number (try ${g}).`;
      }
    });
  });

  // R2: compare (pick the stronger shot). Many are whole-number-thinking traps.
  const cmpPairs = [
    [[3, 7], [3, 5], 2], [[4, 5], [7, 10], 2], [[3, 5], [4, 7], 3], [[2, 3], [4, 7], 3],
    [[4, 9], [1, 2], 3], [[3, 4], [7, 10], 3], [[1, 3], [3, 10], 3], [[5, 6], [7, 9], 4],
    [[3, 5], [7, 12], 4], [[5, 8], [2, 3], 4], [[10, 16], [15, 24], 4], [[7, 10], [2, 3], 4],
    [[6, 7], [7, 8], 5], [[5, 12], [3, 8], 5], [[8, 9], [9, 10], 5], [[11, 12], [9, 10], 5]
  ];
  cmpPairs.forEach(([a, b, diff]) => {
    const A = F(a[0], a[1]), B = F(b[0], b[1]);
    const rawA = a[0] + '/' + a[1], rawB = b[0] + '/' + b[1];
    const c = (a[0] * b[1]) - (b[0] * a[1]);
    const ans = c > 0 ? rawA : c < 0 ? rawB : 'They are equal';
    const L = lcm(a[1], b[1]);
    const na = a[0] * (L / a[1]), nb = b[0] * (L / b[1]);
    push({
      skill: 'compare', rule: 'R2', diff, kind: 'choice',
      prompt: `Which shot is STRONGER: ${frac(a[0], a[1])} or ${frac(b[0], b[1])}?`,
      answer: ans, choices: [rawA, rawB, 'They are equal'],
      power: Math.max(val(A), val(B)),
      meta: { a, b },
      fix: [
        `Match the bottoms. Common bottom: ${L}.`,
        `${frac(a[0], a[1])} = ${frac(na, L)} and ${frac(b[0], b[1])} = ${frac(nb, L)}.`,
        c === 0 ? `Tops are the same (${na} = ${nb}), so they are EQUAL.` :
          `Compare tops: ${Math.max(na, nb)} > ${Math.min(na, nb)}, so ${frac(...(c > 0 ? a : b))} is stronger.`
      ],
      bars: [[na, L], [nb, L]],
      diagnose: (g) => {
        if (g === 'They are equal') return `They look close, but after matching bottoms the tops are ${na} and ${nb}: not equal.`;
        const picked = g === rawA ? a : b;
        const other = g === rawA ? b : a;
        if (ans === 'They are equal') return `Rename them: ${frac(na, L)} and ${frac(nb, L)} are the same. Equal power!`;
        if (picked[1] > other[1] && picked[0] >= other[0]) return `Whole-number trap: ${picked[1]} is bigger than ${other[1]}, but ${picked[1]}ths are SMALLER pieces. Match the bottoms before you compare.`;
        if (picked[1] > other[1]) return `Bigger bottom means SMALLER pieces. Match the bottoms before you compare.`;
        if (picked[0] > other[0]) return `A bigger top only wins when the pieces are the same size. Match the bottoms first.`;
        return `Both are close. Rename to ${L}ths: ${na} vs ${nb}. The bigger top wins.`;
      }
    });
  });
  // pick the strongest of three
  const tri = [[[2, 3], [5, 8], [7, 12], 4], [[3, 10], [1, 4], [2, 5], 5]];
  tri.forEach(([a, b, c3, diff]) => {
    const fr = [a, b, c3];
    const L = fr.reduce((m, f) => lcm(m, f[1]), 1);
    const tops = fr.map(f => f[0] * (L / f[1]));
    const best = tops.indexOf(Math.max(...tops));
    const raws = fr.map(f => f[0] + '/' + f[1]);
    push({
      skill: 'compare', rule: 'R2', diff, kind: 'choice',
      prompt: `Three shots loaded! Which is the STRONGEST: ${fr.map(f => frac(f[0], f[1])).join(', ')}?`,
      answer: raws[best], choices: raws.slice(),
      power: fr[best][0] / fr[best][1],
      meta: { fr },
      fix: [
        `Match all the bottoms. Common bottom: ${L}.`,
        fr.map((f, i) => `${frac(f[0], f[1])} = ${frac(tops[i], L)}`).join(',  '),
        `Biggest top is ${tops[best]}, so ${frac(...fr[best])} is the strongest.`
      ],
      bars: fr.map((f, i) => [tops[i], L]),
      diagnose: (g) => {
        const i = raws.indexOf(g);
        if (i >= 0 && fr[i][1] === Math.max(...fr.map(f => f[1]))) return `Whole-number trap: ${fr[i][1]} is the biggest bottom, which means the SMALLEST pieces.`;
        return `Rename all three to ${L}ths (${tops.join(', ')}), then the biggest top wins.`;
      }
    });
  });

  // R3/R4/RM: add & subtract (proper fractions or mixed numbers, given as fractions)
  function addSubItem(A, B, diff, mode, op, rule) {
    const R = op === '+' ? add(A, B) : sub(A, B);
    const isMixed = rule === 'RM';
    const L = lcm(A.d, B.d);
    const sym = op === '+' ? '+' : '−';
    const skill = isMixed ? 'mixed' : (op === '+' ? 'add' : 'sub');
    const na = A.n * (L / A.d), nb = B.n * (L / B.d);
    const rn = op === '+' ? na + nb : na - nb;
    let fix, wrongs = [];
    if (!isMixed) {
      fix = [
        `Common bottom: ${L}.`,
        `${fs(A)} = ${frac(na, L)} and ${fs(B)} = ${frac(nb, L)}.`,
        `${op === '+' ? 'Add' : 'Subtract'} the tops: ${na} ${sym} ${nb} = ${rn}. Bottom stays ${L}: ${frac(rn, L)}.`
          + (F(rn, L).d !== L ? ` Simplify: ${fs(R)}.` : '') + (R.n > R.d ? ` That is ${fm(R)}.` : '')
      ];
      const wTB = op === '+' ? F(A.n + B.n, A.d + B.d) : (A.d - B.d > 0 && A.n - B.n >= 0 ? F(A.n - B.n, A.d - B.d) : null);
      const wNoRename = op === '+' ? F(A.n + B.n, L) : (A.n - B.n > 0 ? F(A.n - B.n, L) : null);
      const wBig = op === '+' ? F(A.n + B.n, A.d * B.d) : null;
      wrongs = [[wTB, `You ${op === '+' ? 'added' : 'subtracted'} the tops AND the bottoms. The bottom is the piece size: it never gets ${op === '+' ? 'added' : 'subtracted'}.`],
        [wNoRename, `You found the common bottom ${L} but didn't rename the tops. Multiply each top too!`],
        [wBig, `You multiplied the bottoms but kept the old tops. Rename each top to match.`]];
    } else {
      const wa = Math.floor(A.n / A.d), wb = Math.floor(B.n / B.d);
      const fa = F(A.n - wa * A.d, A.d), fb = F(B.n - wb * B.d, B.d);
      const ta = fa.n * (L / fa.d), tb = fb.n * (L / fb.d);
      if (op === '+') {
        const ft = ta + tb, carry = ft >= L;
        fix = [
          `Wholes: ${wa} + ${wb} = ${wa + wb}. Fractions on a common bottom ${L}: ${frac(ta, L)} + ${frac(tb, L)} = ${frac(ft, L)}.`,
          carry ? `${frac(ft, L)} is 1 whole or more! Trade ${frac(L, L)} for 1 whole: ${frac(ft, L)} = 1 ${frac(ft - L, L)}.` : `${frac(ft, L)} is less than 1 whole, so no trade needed.`,
          `Total: ${fm(R)}.`
        ];
        if (carry) wrongs.push([F((wa + wb) * L + (ft - L), L), `Your fraction part (${ft}/${L}) was more than 1 whole. You dropped the extra whole: trade ${L}/${L} for 1 and CARRY it.`]);
        wrongs.push([F((wa + wb) * (fa.d + fb.d) + fa.n + fb.n, fa.d + fb.d), `You added the bottoms. Rename to a common bottom (${L}) and add only the tops.`]);
      } else {
        const borrow = ta < tb;
        fix = borrow ? [
          `Fractions: ${frac(ta, L)} − ${frac(tb, L)}? ${ta} is smaller than ${tb}, so BORROW 1 whole.`,
          `${fm(A)} = ${wa - 1} ${frac(ta + L, L)}. Now ${frac(ta + L, L)} − ${frac(tb, L)} = ${frac(ta + L - tb, L)}.`,
          `Wholes: ${wa - 1} − ${wb} = ${wa - 1 - wb}. Total: ${fm(R)}.`
        ] : [
          `Fractions on common bottom ${L}: ${frac(ta, L)} − ${frac(tb, L)} = ${frac(ta - tb, L)}.`,
          `Wholes: ${wa} − ${wb} = ${wa - wb}.`,
          `Total: ${fm(R)}.`
        ];
        if (borrow) {
          wrongs.push([F((wa - wb) * L + (tb - ta), L), `You flipped it and did ${tb}/${L} − ${ta}/${L}. You can't do that! BORROW 1 whole: ${fm(A)} = ${wa - 1} ${ta + L}/${L}.`]);
          wrongs.push([F((wa - wb) * L + 0, L), `The fraction part needs a BORROW: trade 1 whole for ${L}/${L}.`]);
        }
      }
    }
    const it = {
      skill, rule, diff, kind: mode === 'type' ? 'frac' : 'choice',
      prompt: `${isMixed ? 'Mixed-number power!' : 'Build the exact launch power:'} ${fm(A)} ${sym} ${fm(B)} = ?` + (mode === 'type' ? ` (type like ${isMixed ? '3 1/4' : '7/12'})` : ''),
      answer: (isMixed || mode === 'type') ? mixed(R) : str(R), power: Math.min(1.25, val(R)),
      meta: { A, B, op, L, na, nb, rn, simp: F(rn, L).d !== L || R.n > R.d },
      fix,
      bars: isMixed ? [] : [[na, L], [nb, L], [rn, L]],
      diagnose: (g) => {
        const f = parse(g);
        if (!f) return `Type a fraction like 7/12, or a mixed number like 1 1/4.`;
        for (const [w, msg] of wrongs) if (w && w.n > 0 && eq(f, w)) return msg;
        return fracHint(g, R, isMixed ? `Do the wholes and the fractions separately, then ${op === '+' ? 'trade extra pieces for a whole' : 'borrow if the fraction is too small'}.` : `Rename both to ${L}ths first, then ${op === '+' ? 'add' : 'subtract'} only the tops.`);
      }
    };
    if (mode === 'choice') {
      const show = (f) => isMixed ? mixed(f) : str(f);
      const opts = [show(R)];
      [...wrongs.map(w => w[0]), F(rn + 1, L), F(Math.max(1, rn - 1), L), F(R.n + R.d, R.d)].forEach(w => {
        if (w && w.n > 0 && !opts.some(o => eq(parse(o), w)) && opts.length < 4) opts.push(show(w));
      });
      it.choices = opts;
    }
    return push(it);
  }
  const P = (n, d) => F(n, d);
  const M = (w, n, d) => F(w * d + n, d);
  const addPairs = [
    [[1, 3], [1, 6], 2, 'type'], [[1, 2], [1, 3], 2, 'choice'], [[2, 5], [1, 10], 2, 'type'], [[1, 4], [1, 5], 3, 'choice'],
    [[3, 8], [1, 4], 3, 'type'], [[2, 3], [1, 4], 3, 'choice'], [[1, 6], [3, 4], 3, 'type'], [[5, 12], [1, 3], 4, 'type'],
    [[3, 10], [2, 5], 4, 'choice'], [[2, 3], [3, 4], 5, 'type'], [[3, 5], [1, 2], 4, 'choice'], [[5, 6], [3, 8], 5, 'type'],
    [[1, 2], [2, 7], 4, 'type'], [[4, 9], [5, 6], 5, 'type']
  ];
  addPairs.forEach(([a, b, diff, mode]) => addSubItem(P(...a), P(...b), diff, mode, '+', 'R3'));
  const subPairs = [
    [[5, 6], [1, 3], 2, 'type'], [[7, 8], [1, 4], 2, 'choice'], [[1, 2], [1, 5], 2, 'type'],
    [[2, 3], [1, 4], 3, 'choice'], [[5, 6], [3, 4], 3, 'type'], [[9, 10], [2, 5], 3, 'choice'], [[3, 4], [1, 3], 3, 'type'],
    [[7, 12], [1, 4], 4, 'type'], [[4, 5], [1, 2], 4, 'choice'], [[5, 8], [1, 6], 5, 'type'], [[11, 12], [2, 3], 4, 'type'],
    [[7, 9], [1, 6], 4, 'type']
  ];
  subPairs.forEach(([a, b, diff, mode]) => addSubItem(P(...a), P(...b), diff, mode, '-', 'R4'));
  // mixed numbers (5.NF.1 with regrouping)
  const mixPairs = [
    [M(4, 5, 6), M(2, 1, 3), '-', 3, 'type'], [M(1, 1, 2), M(2, 2, 3), '+', 3, 'type'], [M(2, 3, 4), M(1, 1, 2), '+', 3, 'choice'],
    [M(3, 1, 6), M(1, 2, 3), '-', 4, 'choice'], [M(4, 1, 4), M(1, 1, 2), '-', 4, 'type'], [M(3, 1, 3), M(1, 3, 4), '+', 4, 'type'],
    [M(2, 2, 5), M(3, 7, 10), '+', 4, 'type'], [F(5, 1), M(2, 3, 8), '-', 4, 'type'], [M(1, 5, 6), M(2, 3, 4), '+', 5, 'type'],
    [M(6, 1, 3), M(2, 3, 4), '-', 5, 'type']
  ];
  mixPairs.forEach(([A, B, op, diff, mode]) => addSubItem(A, B, diff, mode, op, 'RM'));
  // mixed <-> improper conversions
  [[23, 6, 2], [29, 8, 3]].forEach(([n, d, diff]) => {
    const R = F(n, d), w = Math.floor(n / d), r = n - w * d;
    push({
      skill: 'mixconv', rule: 'RM', diff, kind: 'mixedOnly',
      prompt: `Trade pieces for wholes: write ${frac(n, d)} as a MIXED number. (type like 2 3/4)`,
      answer: mixed(R), power: Math.min(1.25, val(R)), meta: { n, d },
      fix: [`How many ${d}s fit in ${n}? ${w} × ${d} = ${w * d}. That is ${w} wholes.`, `Pieces left: ${n} − ${w * d} = ${r}.`, `${frac(n, d)} = ${w} ${frac(r, d)}.`],
      bars: [[n, d]],
      diagnose: (g) => {
        const f = parse(g);
        if (f && eq(f, R)) return `Same amount, but write it as wholes + a fraction smaller than 1, like ${w} ${r}/${d}.`;
        const m = String(g).match(/^(\d+) (\d+)\/(\d+)$/);
        if (m && +m[2] === w && +m[1] === r) return `You swapped them: ${w} is the number of WHOLES, ${r} is the leftover pieces.`;
        return `Count how many ${d}/${d} wholes fit in ${n}/${d} (${n} ÷ ${d} = ${w} R ${r}). The remainder is the new top.`;
      }
    });
  });
  [[2, 3, 5, 3], [4, 2, 7, 3]].forEach(([w, n, d, diff]) => {
    const top = w * d + n;
    push({
      skill: 'mixconv', rule: 'RM', diff, kind: 'int',
      prompt: `Break the wholes into pieces: ${w} ${frac(n, d)} = {?/${d}}. Type the missing top.`,
      answer: String(top), power: Math.min(1.25, top / d), meta: { w, n, d },
      fix: [`Each whole is ${frac(d, d)}. ${w} wholes = ${w} × ${d} = ${w * d} pieces.`, `Add the extra ${n} pieces: ${w * d} + ${n} = ${top}.`, `${w} ${frac(n, d)} = ${frac(top, d)}.`],
      bars: [[top, d]],
      diagnose: (g) => {
        const x = +g;
        if (x === w * d) return `You turned the wholes into ${w * d} pieces but forgot the extra ${n}.`;
        if (x === w + n) return `You added ${w} + ${n}. Each WHOLE is ${d} pieces, so the wholes give ${w} × ${d}.`;
        if (x === w * n + d) return `Multiply the WHOLE by the BOTTOM (${w} × ${d}), then add the top (${n}).`;
        return `Wholes × bottom, then plus top: ${w} × ${d} + ${n}.`;
      }
    });
  });

  // R5: fraction of a number (ammo counts)
  const ofItems = [
    [[2, 3], 18, 'yarn balls', 2, 'choice'], [[3, 4], 28, 'comet cats', 2, 'type'], [[3, 5], 35, 'fish snacks', 2, 'type'],
    [[5, 8], 40, 'bubble cats', 3, 'type'], [[7, 10], 50, 'thunder pellets', 3, 'choice'], [[5, 6], 42, 'catnip pods', 3, 'type'],
    [[4, 9], 36, 'slime blocks', 4, 'type'], [[3, 8], 56, 'pillow bricks', 4, 'choice'], [[2, 5], 45, 'gems', 3, 'type'],
    [[7, 12], 48, 'feathers', 4, 'type'], [[5, 7], 63, 'moon pebbles', 4, 'choice'], [[9, 10], 80, 'stars', 4, 'type'],
    [[5, 8], 120, 'jelly cubes', 4, 'type'], [[7, 12], 156, 'sticky bricks', 5, 'type'], [[11, 16], 96, 'goo drops', 5, 'type']
  ];
  ofItems.forEach(([f, N, thing, diff, mode]) => {
    const [n, d] = f, each = N / d, ans = each * n;
    const it = push({
      skill: 'of', rule: 'R5', diff, kind: mode === 'type' ? 'int' : 'choice',
      prompt: `Ammo check! Rolf has ${N} ${thing}. ${frac(n, d)} of them are loaded. How many is that?`,
      answer: String(ans), power: n / d,
      meta: { n, d, N },
      fix: [
        `Divide by the bottom: ${N} ÷ ${d} = ${each} in each ${d === 2 ? 'half' : 'piece'}.`,
        `Multiply by the top: ${each} × ${n} = ${ans}.`,
        `${frac(n, d)} of ${N} = ${ans}. Check: less than ${N}. ✔`
      ],
      bars: [[n, d]],
      diagnose: (g) => {
        const x = +g;
        if (x === each) return `You divided by the bottom (${N} ÷ ${d} = ${each}) but forgot to multiply by the top (× ${n}).`;
        if (N % n === 0 && x === N / n) return `You divided by the TOP. Divide by the BOTTOM: it tells how many equal groups.`;
        if (x === N * n) return `You multiplied by the top but never divided by the bottom. The answer must be LESS than ${N}.`;
        if (x === N - each) return `You took away one piece. ${frac(n, d)} means ${n} pieces of ${each}.`;
        if (x >= N) return `${x} is not less than ${N}, but ${n}/${d} of something is LESS than all of it. Divide ${N} by ${d}, then × ${n}.`;
        return `Your ${x} is ${sizeWord(x, ans)}. Estimate: ${n}/${d} is ${n / d < 0.25 ? 'less than 1/4' : 'about ' + bench(n / d)}, so the answer is about ${Math.round(N * Math.round(n / d * 2) / 2)}. Divide by ${d}, then × ${n}.`;
      }
    });
    if (mode === 'choice') {
      const opts = [String(ans), String(each)];
      [N % n === 0 ? N / n : null, N - each, ans + each].forEach(w => { if (w && !opts.includes(String(w)) && opts.length < 4) opts.push(String(w)); });
      it.choices = opts;
    }
  });

  // RX: fraction x fraction (5.NF.4) and fraction x whole
  const mulPairs = [
    [[3, 4], [2, 5], 3, 'type'], [[2, 3], [3, 4], 3, 'choice'], [[5, 6], [3, 10], 4, 'type'], [[2, 3], [9, 10], 4, 'choice'],
    [[4, 5], [5, 8], 4, 'type'], [[7, 10], [5, 7], 4, 'choice'], [[3, 8], [4, 9], 5, 'type']
  ];
  function mulItem(A, B, diff, mode, prompt, extra) {
    const R = mul(A, B), tn = A.n * B.n, td = A.d * B.d;
    const wAdd = F(A.n + B.n, A.d + B.d), wCross = F(A.n * B.d, A.d * B.n), wTopOnly = F(A.n * B.n, Math.max(A.d, B.d));
    const it = push({
      skill: 'mult', rule: 'RX', diff, kind: mode === 'type' ? 'frac' : 'choice',
      prompt: prompt || `Power boost! ${fm(A)} × ${fm(B)} = ? ${mode === 'type' ? '(type like 5/9)' : ''}`,
      answer: mixed(R), power: Math.min(1.25, val(R)),
      meta: { A, B, simp: F(tn, td).d !== td || R.n > R.d },
      fix: [
        (extra || '') + `Multiply the tops: ${A.n} × ${B.n} = ${tn}. Multiply the bottoms: ${A.d} × ${B.d} = ${td}.`,
        `That gives ${frac(tn, td)}.` + (F(tn, td).d !== td ? ` Simplify (÷ ${gcd(tn, td)}): ${fs(R)}.` : '') + (R.n > R.d ? ` As a mixed number: ${fm(R)}.` : ''),
        `Check: ${val(B) < 1 || val(A) < 1 ? 'times a fraction less than 1 makes it smaller. ✔' : '✔'}`
      ],
      bars: [[R.n, R.d]],
      diagnose: (g) => {
        const f = parse(g);
        if (!f) return `Type a fraction like 3/10, or a mixed number like 7 1/2.`;
        if (eq(f, wAdd)) return `You ADDED the tops and bottoms. For ×, MULTIPLY the tops and MULTIPLY the bottoms.`;
        if (eq(f, wCross) && !eq(wCross, R)) return `You cross-multiplied (that's for comparing or dividing). For ×, go straight across: top × top, bottom × bottom.`;
        if (eq(f, wTopOnly) && !eq(wTopOnly, R)) return `You multiplied the tops but not the bottoms. Bottoms get multiplied too.`;
        return fracHint(g, R, `Top × top, bottom × bottom, then simplify.`);
      }
    });
    if (mode === 'choice') {
      const opts = [mixed(R)];
      [wAdd, wCross, wTopOnly, F(tn + 1, td)].forEach(w => { if (w && w.n > 0 && !opts.some(o => eq(parse(o), w)) && opts.length < 4) opts.push(mixed(w)); });
      it.choices = opts;
    }
    return it;
  }
  mulPairs.forEach(([a, b, diff, mode]) => mulItem(P(...a), P(...b), diff, mode));
  mulItem(P(3, 4), F(10, 1), 4, 'type', `10 cat crews each eat ${frac(3, 4)} of a fish. How many fish is that in all? (${frac(3, 4)} × 10, type like 2 1/4)`, `Write 10 as ${frac(10, 1)}. `);
  mulItem(P(2, 3), F(5, 1), 4, 'type', `Power boost! ${frac(2, 3)} × 5 = ? (type a mixed number like 2 1/4)`, `Write 5 as ${frac(5, 1)}. `);
  mulItem(P(5, 6), F(4, 1), 4, 'choice', `Power boost! ${frac(5, 6)} × 4 = ?`, `Write 4 as ${frac(4, 1)}. `);
  mulItem(P(2, 3), P(3, 5), 4, 'type', `Rolf's yard is ${frac(3, 5)} of an acre. Slimes cover ${frac(2, 3)} of the yard. What fraction of an ACRE do the slimes cover?`, `"${frac(2, 3)} of ${frac(3, 5)}" means ${frac(2, 3)} × ${frac(3, 5)}. `);
  mulItem(P(2, 5), P(5, 6), 5, 'type', `A plank is ${frac(5, 6)} m long. ${frac(2, 5)} of it is painted gold. How many meters are gold?`, `"${frac(2, 5)} of ${frac(5, 6)}" means ${frac(2, 5)} × ${frac(5, 6)}. `);
  // scaling sense (5.NF.5): no calculating, just reasoning
  [
    { p: `No calculating! ${frac(7, 8)} × 24 is...`, ans: 'less than 24', ch: ['less than 24', 'more than 24', 'equal to 24'], diff: 3, why: `${frac(7, 8)} is less than 1, so you get only PART of 24.` },
    { p: `No calculating! ${frac(5, 4)} × 36 is...`, ans: 'more than 36', ch: ['less than 36', 'more than 36', 'equal to 36'], diff: 4, why: `${frac(5, 4)} is MORE than 1 (it is 1 ${frac(1, 4)}), so you get all of 36 plus a bit more.` },
    { p: `No calculating! Which is bigger: ${frac(3, 5)} × ${frac(2, 3)} or just ${frac(2, 3)}?`, ans: '2/3', ch: ['3/5 × 2/3', '2/3', 'They are equal'], diff: 4, why: `${frac(3, 5)} × ${frac(2, 3)} is ${frac(3, 5)} OF ${frac(2, 3)}: only part of it, so it is smaller.` }
  ].forEach(q => push({
    skill: 'scale', rule: 'RX', diff: q.diff, kind: 'choice', prompt: q.p, answer: q.ans, choices: q.ch, power: 0.8, meta: {},
    fix: [q.why, `Rule: × a number less than 1 → smaller. × a number more than 1 → bigger. × 1 → same.`, `Answer: ${fracifyPlain(q.ans)}.`],
    bars: [],
    diagnose: (g) => `Ask: is the fraction you multiply by MORE or LESS than 1? ${q.why}`
  }));
  function fracifyPlain(s) { return String(s).replace(/(\d+)\/(\d+)/g, '{$1/$2}'); }

  // RV: divide with unit fractions (5.NF.7)
  function divItem(kind, a, b, diff, mode, prompt) {
    // kind 'w/u': whole a ÷ 1/b ; 'u/w': 1/a ÷ whole b
    const R = kind === 'w/u' ? F(a * b, 1) : F(1, a * b);
    const wrongs = kind === 'w/u'
      ? [[F(a, b), `You divided the whole by ${b}. But ÷ ${'{1/' + b + '}'} asks "how many ${'{1/' + b + '}'} pieces fit?" Each whole holds ${b}, so multiply: ${a} × ${b}.`], [F(a + b, 1), `You added. Each whole holds ${b} pieces, so ${a} wholes hold ${a} × ${b}.`], [F(1, a * b), `That's the size of a tiny piece. The question is HOW MANY pieces fit: ${a} × ${b}.`]]
      : [[F(b, a), `You flipped the wrong thing. Sharing ${'{1/' + a + '}'} among ${b} makes each piece SMALLER: bottom × ${b}.`], [F(1, a + b), `You added ${a} + ${b} to the bottom. Splitting each ${'{1/' + a + '}'} into ${b} parts MULTIPLIES the bottom: ${a} × ${b}.`], [F(b, a * 1), ''], [F(a * b, 1), `That's way too big. Sharing a piece makes it SMALLER than ${'{1/' + a + '}'}.`]];
    const it = push({
      skill: 'div', rule: 'RV', diff, kind: mode === 'type' ? (kind === 'w/u' ? 'int' : 'frac') : 'choice',
      prompt: prompt || (kind === 'w/u' ? `Split shot! ${a} ÷ ${frac(1, b)} = ?` : `Split shot! ${frac(1, a)} ÷ ${b} = ? ${mode === 'type' ? '(type like 1/8)' : ''}`),
      answer: str(R), power: kind === 'w/u' ? 1.1 : 0.4, meta: { kind, a, b },
      fix: kind === 'w/u'
        ? [`How many ${frac(1, b)} pieces fit in ${a}? Each whole holds ${b} of them.`, `${a} × ${b} = ${a * b}.`, `So ${a} ÷ ${frac(1, b)} = ${a * b}. Check: ${a * b} × ${frac(1, b)} = ${a}. ✔`]
        : [`Share ${frac(1, a)} into ${b} equal parts.`, `Each ${frac(1, a)} splits into ${b}, so the bottom becomes ${a} × ${b} = ${a * b}.`, `${frac(1, a)} ÷ ${b} = ${frac(1, a * b)}. Check: ${frac(1, a * b)} × ${b} = ${fs(F(b, a * b))}. ✔`],
      bars: kind === 'w/u' ? [[b, b]] : [[1, a], [1, a * b]],
      diagnose: (g) => {
        const f = parse(g);
        if (!f) return `Type a number or a fraction like 1/8.`;
        for (const [w, msg] of wrongs) if (msg && eq(f, w)) return msg;
        return kind === 'w/u' ? `Dividing by a piece smaller than 1 gives MORE than ${a}. Count how many ${'{1/' + b + '}'} fit: ${a} × ${b}.`
          : `Sharing makes each part SMALLER than ${'{1/' + a + '}'}. Multiply the bottom by ${b}.`;
      }
    });
    if (mode === 'choice') {
      const opts = [str(R)];
      wrongs.forEach(([w]) => { if (w && w.n > 0 && !opts.some(o => eq(parse(o), w)) && opts.length < 4) opts.push(str(w)); });
      it.choices = opts;
    }
    return it;
  }
  divItem('w/u', 4, 3, 3, 'choice');
  divItem('w/u', 6, 4, 3, 'type');
  divItem('u/w', 2, 3, 3, 'type');
  divItem('u/w', 5, 2, 3, 'choice');
  divItem('w/u', 5, 6, 4, 'type');
  divItem('u/w', 3, 4, 4, 'type');
  divItem('w/u', 5, 3, 4, 'type', `Rolf has 5 cups of catnip. Each cat gets ${frac(1, 3)} cup. How many cats get catnip?`);
  divItem('w/u', 2, 5, 4, 'type', `A 2 m ribbon is cut into pieces ${frac(1, 5)} m long. How many pieces?`);
  divItem('u/w', 2, 4, 4, 'choice', `Half a pizza (${frac(1, 2)}) is shared equally by 4 slimes. What fraction of the WHOLE pizza does each slime get?`);
  divItem('u/w', 4, 3, 5, 'type', `${frac(1, 4)} of a giant fish is shared equally by 3 cats. What fraction of the WHOLE fish does each cat get?`);
  divItem('u/w', 6, 3, 5, 'type');

  // Two-step word problems (the multi-step gap). All numbers computed.
  function word(rule, diff, kind, prompt, ansF, fix, traps) {
    push({
      skill: 'word', rule, diff, kind, prompt, answer: kind === 'int' ? String(ansF.n) : mixed(ansF), power: 0.9, meta: { simp: kind !== 'int' },
      fix, bars: [],
      diagnose: (g) => {
        const f = parse(g);
        if (!f) return `Type a whole number, a fraction like 1/2, or a mixed number like 1 1/12.`;
        for (const [w, msg] of traps) if (eq(f, w)) return msg;
        return `Two steps! Do step 1, write the result down, THEN do step 2. Your ${g} is ${sizeWord(val(f), val(ansF))}.`;
      }
    });
  }
  {
    const r = add(sub(P(3, 4), P(1, 6)), P(1, 2));
    word('R3', 5, 'frac', `Rolf had ${frac(3, 4)} bag of fish snacks. He ate ${frac(1, 6)} bag, then found ${frac(1, 2)} bag more. How much does he have now? (type like 2 1/3)`, r,
      [`Step 1: ${frac(3, 4)} − ${frac(1, 6)} = ${frac(9, 12)} − ${frac(2, 12)} = ${frac(7, 12)}.`, `Step 2: ${frac(7, 12)} + ${frac(1, 2)} = ${frac(7, 12)} + ${frac(6, 12)} = ${frac(13, 12)}.`, `${frac(13, 12)} = ${fm(r)} bags.`],
      [[sub(P(3, 4), P(1, 6)), `That's only Step 1 (after he ate). Now ADD the ${'{1/2}'} bag he found.`], [add(add(P(3, 4), P(1, 6)), P(1, 2)), `He ATE ${'{1/6}'}, so subtract it, don't add it.`]]);
  }
  word('R5', 4, 'int', `There are 36 slimes. ${frac(2, 3)} of them are green. ${frac(1, 4)} of the GREEN slimes are asleep. How many green slimes are asleep?`, F(6, 1),
    [`Step 1: ${frac(2, 3)} of 36: 36 ÷ 3 = 12, × 2 = 24 green slimes.`, `Step 2: ${frac(1, 4)} of 24: 24 ÷ 4 = 6.`, `6 green slimes are asleep.`],
    [[F(24, 1), `24 is the number of GREEN slimes (Step 1). Now find ${'{1/4}'} of those 24.`], [F(9, 1), `You found ${'{1/4}'} of ALL 36. The question says ${'{1/4}'} of the GREEN ones (24).`], [F(18, 1), `Check step 2: ${'{1/4}'} of 24 means 24 ÷ 4.`]]);
  word('R5', 5, 'int', `A jelly tower has 48 blocks. The first shot knocks down ${frac(3, 8)} of them. The second shot knocks down ${frac(1, 2)} of what is LEFT. How many blocks are still standing?`, F(15, 1),
    [`Step 1: ${frac(3, 8)} of 48 = 48 ÷ 8 × 3 = 18 knocked down. 48 − 18 = 30 left.`, `Step 2: ${frac(1, 2)} of 30 = 15 knocked down. 30 − 15 = 15.`, `15 blocks still standing.`],
    [[F(30, 1), `30 is what's left after shot 1. Shot 2 knocks down half of those 30.`], [F(18, 1), `18 is how many shot 1 knocked DOWN. The question asks what is still STANDING.`], [F(6, 1), `Shot 2 takes half of what is LEFT (30), not half of 48.`]]);
  {
    const r = sub(add(M(1, 1, 2), M(2, 3, 4)), F(4, 1));
    word('RM', 5, 'frac', `Rolf ran 1 ${frac(1, 2)} km, then 2 ${frac(3, 4)} km. Mr. Mudabbir ran 4 km. How much FARTHER did Rolf run? (type like 2/3)`, r,
      [`Step 1: 1 ${frac(2, 4)} + 2 ${frac(3, 4)} = 3 ${frac(5, 4)} = 4 ${frac(1, 4)} km.`, `Step 2: 4 ${frac(1, 4)} − 4 = ${frac(1, 4)} km.`, `Rolf ran ${frac(1, 4)} km farther.`],
      [[add(M(1, 1, 2), M(2, 3, 4)), `That's Rolf's TOTAL (Step 1). Now subtract Mr. Mudabbir's 4 km.`]]);
  }
  {
    const r = sub(mul(P(2, 3), F(3, 1)), M(1, 1, 2));
    word('RX', 5, 'frac', `One batch of cat cookies needs ${frac(2, 3)} cup of milk. Rolf makes 3 batches but has only 1 ${frac(1, 2)} cups. How much MORE milk does he need? (type like 3/4)`, r,
      [`Step 1: 3 × ${frac(2, 3)} = ${frac(6, 3)} = 2 cups needed.`, `Step 2: 2 − 1 ${frac(1, 2)} = ${frac(1, 2)} cup.`, `He needs ${frac(1, 2)} cup more.`],
      [[F(2, 1), `2 cups is what he NEEDS in total. Subtract what he already has (1 ${'{1/2}'}).`], [sub(P(2, 3), P(1, 2)), `Make all 3 batches first: 3 × ${'{2/3}'} = 2 cups.`]]);
  }
  word('R5', 4, 'int', `Rolf has 60 gems. He spends ${frac(1, 4)} of them on yarn and ${frac(1, 3)} of them on fish. How many gems are LEFT?`, F(25, 1),
    [`Step 1: ${frac(1, 4)} of 60 = 15 and ${frac(1, 3)} of 60 = 20.`, `Step 2: spent 15 + 20 = 35. Left: 60 − 35 = 25.`, `25 gems left.`],
    [[F(35, 1), `35 is what he SPENT. The question asks what is LEFT: 60 − 35.`], [F(45, 1), `Don't forget the fish too: he spent 15 AND 20.`], [F(40, 1), `Don't forget the yarn too: he spent 15 AND 20.`]]);
  word('R5', 5, 'int', `Rolf's crew has 40 cats. ${frac(3, 5)} are orange. ${frac(1, 3)} of the ORANGE cats wear hats. How many orange cats have NO hat?`, F(16, 1),
    [`Step 1: ${frac(3, 5)} of 40 = 40 ÷ 5 × 3 = 24 orange cats.`, `Step 2: ${frac(1, 3)} of 24 = 8 wear hats. 24 − 8 = 16.`, `16 orange cats have no hat.`],
    [[F(8, 1), `8 orange cats wear hats. The question asks how many have NO hat: 24 − 8.`], [F(24, 1), `24 is all the orange cats. Take away the 8 with hats.`]]);

  // Review (gap #1): decimal x decimal
  const decs = [['0.3', '0.4', 3, 'choice'], ['0.4', '0.5', 3, 'type'], ['1.2', '0.3', 3, 'choice'], ['45', '0.1', 2, 'type'],
    ['3.6', '0.01', 4, 'choice'], ['2.5', '0.4', 4, 'type'], ['0.6', '0.6', 3, 'type'], ['0.05', '0.8', 5, 'choice'],
    ['0.25', '0.4', 4, 'type'], ['1.5', '0.06', 5, 'type'], ['0.7', '0.08', 5, 'choice']];
  decs.forEach(([a, b, diff, mode]) => {
    const ans = decMul(a, b);
    const pa = places(a), pb = places(b);
    const ia = parseInt(a.replace('.', ''), 10), ib = parseInt(b.replace('.', ''), 10);
    const prod = ia * ib;
    const wrong1 = fmtDec(prod, Math.max(pa, pb));
    const wrong2 = fmtDec(prod, pa + pb + 1);
    const it = push({
      skill: 'decimal', rule: 'RD', diff, kind: mode === 'type' ? 'dec' : 'choice',
      prompt: `Mr. Mudabbir's Trick Shot: ${a} × ${b} = ?`,
      answer: ans, power: 0.8,
      meta: { a, b },
      fix: [
        `Whole numbers first: ${ia} × ${ib} = ${prod}.`,
        `Decimal places: ${a} has ${pa}, ${b} has ${pb}. Total = ${pa + pb}.`,
        `Move ${pa + pb} place${pa + pb === 1 ? '' : 's'}: ${ans}.` + (/0$/.test(String(prod)) && ans.length < (String(prod).length + 1) ? ` (Zeros at the END after the point can drop.)` : '')
      ],
      bars: [],
      diagnose: (g) => {
        if (decEq(g, wrong1) && wrong1 !== ans) return `You counted decimal places in only ONE factor. Count them in BOTH: ${pa} + ${pb} = ${pa + pb}.`;
        if (decEq(g, wrong2)) return `One place too many. Count again: ${pa} + ${pb} = ${pa + pb} places.`;
        const x = +g, A = +ans;
        if (+a < 1 && +b < 1 && x >= Math.min(+a, +b)) return `Estimate first: both factors are LESS than 1, so the answer must be smaller than both (smaller than ${Math.min(+a, +b)}). Your ${g} is too big.`;
        if (isFinite(x) && x > 0) return `Your ${g} is ${sizeWord(x, A)}. Multiply ${ia} × ${ib} = ${prod}, then count places in BOTH factors (${pa + pb}).`;
        return `Multiply like whole numbers, then count places in BOTH factors.`;
      }
    });
    if (mode === 'choice') {
      const opts = [ans];
      [wrong1, wrong2, fmtDec(prod, Math.max(0, pa + pb - 2))].forEach(w => { if (!opts.includes(w) && opts.length < 4) opts.push(w); });
      it.choices = opts;
    }
  });

  // Boss chains: 3 linked steps. Step 2 and 3 do NOT print Step 1's answer: you carry it.
  const chains = [
    { a: P(1, 2), b: P(1, 3), op: '+', vs: [7, 9], N: 36, thing: 'slime bricks' },
    { a: P(3, 4), b: P(1, 6), op: '-', vs: [1, 2], N: 48, thing: 'jelly blocks' },
    { a: P(2, 5), b: P(1, 4), op: '+', vs: [5, 8], N: 80, thing: 'goo walls' },
    { a: M(1, 1, 8), b: P(1, 3), op: '-', vs: [3, 4], N: 72, thing: 'royal guards' },
    { a: P(1, 4), b: P(3, 8), op: '+', vs: [2, 3], N: 64, thing: 'crown jewels' },
    { a: P(5, 6), b: P(2, 9), op: '-', vs: [2, 3], N: 54, thing: 'slime puddles' },
    { a: P(7, 10), b: P(1, 5), op: '-', vs: [3, 5], N: 90, thing: 'jelly towers' }
  ];
  const CHAINS = [];
  chains.forEach((c, ci) => {
    const s1 = addSubItem(c.a, c.b, 4, 'type', c.op, c.a.n > c.a.d ? 'RM' : (c.op === '+' ? 'R3' : 'R4'));
    s1.chain = ci; s1.step = 1; s1.boss = true;
    s1.prompt = `STEP 1 of 3. The King's shield is ${fm(c.a)} ${c.op === '+' ? '+' : '−'} ${fm(c.b)}. What is its power? (remember it!)`;
    const R = c.op === '+' ? add(c.a, c.b) : sub(c.a, c.b);
    const vs = c.vs[0] + '/' + c.vs[1];
    const cc = cmp(R, F(...c.vs));
    const L = lcm(R.d, c.vs[1]);
    const t1 = R.n * (L / R.d), t2 = c.vs[0] * (L / c.vs[1]);
    const YES = 'Yes, my shield is stronger', NO = 'No, his armor is stronger';
    const s2 = push({
      skill: 'compare', rule: 'R2', diff: 5, kind: 'choice', chain: ci, step: 2, boss: true,
      promptHidden: `STEP 2 of 3. Use YOUR Step 1 power (you typed {GIVEN}). Is it STRONGER than the King's armor ${frac(c.vs[0], c.vs[1])}?`,
      promptFixed: `STEP 2 of 3. Use the FIXED Step 1 power ${fs(R)}. Is it STRONGER than the King's armor ${frac(c.vs[0], c.vs[1])}?`,
      prompt: `STEP 2 of 3. Your Step 1 shield power was ${fs(R)}. Is it STRONGER than the King's armor ${frac(c.vs[0], c.vs[1])}?`,
      answer: cc > 0 ? YES : cc < 0 ? NO : 'They are equal',
      choices: [YES, NO, 'They are equal'],
      power: 0.9, meta: { R, vs: c.vs },
      fix: [`Match the bottoms: ${L}.`, `Shield ${fs(R)} = ${frac(t1, L)} and armor ${frac(c.vs[0], c.vs[1])} = ${frac(t2, L)}.`, `${t1} ${t1 > t2 ? '>' : t1 < t2 ? '<' : '='} ${t2}, so ${cc > 0 ? 'the shield wins' : cc < 0 ? 'the armor wins' : 'they are equal'}.`],
      bars: [[t1, L], [t2, L]],
      diagnose: () => `Don't trust the size of the numbers. Rename both to ${L}ths: shield ${t1} vs armor ${t2}.`
    });
    const each = c.N / R.d, ans = each * R.n;
    const s3 = push({
      skill: 'of', rule: 'R5', diff: 5, kind: 'int', chain: ci, step: 3, boss: true,
      promptHidden: `STEP 3 of 3. Your shot breaks (your Step 1 power) of his ${c.N} ${c.thing}. How many break?`,
      promptFixed: `STEP 3 of 3. Your shot breaks ${fs(R)} (fixed Step 1 power) of his ${c.N} ${c.thing}. How many break?`,
      prompt: `STEP 3 of 3. Your shot breaks ${fs(R)} (your Step 1 power) of his ${c.N} ${c.thing}. How many break?`,
      answer: String(ans), power: 1, meta: { n: R.n, d: R.d, N: c.N },
      fix: [`Step 1 power was ${fs(R)}. Divide by the bottom: ${c.N} ÷ ${R.d} = ${each}.`, `Multiply by the top: ${each} × ${R.n} = ${ans}.`, `${fs(R)} of ${c.N} = ${ans}.`],
      bars: [[R.n, R.d]],
      diagnose: (g) => +g === each ? `You divided by the bottom but forgot × ${R.n}.` : +g >= c.N ? `${fs(R)} of ${c.N} must be LESS than ${c.N}. Divide by ${R.d}, then × ${R.n}.` : `Your Step 1 power was ${fs(R)}. Divide ${c.N} by ${R.d}, then multiply by ${R.n}.`
    });
    if (c.N % R.d !== 0) throw new Error('chain N not divisible ' + ci);
    CHAINS.push([s1, s2, s3]);
  });

  // ---------- self-check every item ----------
  function checkAnswer(it, given) {
    given = String(given == null ? '' : given);
    if (it.kind === 'choice') return given === it.answer;
    if (it.kind === 'int') return /^\s*\d+\s*$/.test(given) && +given === +it.answer;
    if (it.kind === 'dec') return decEq(given, it.answer);
    if (it.kind === 'frac') { const g = parse(given), a = parse(it.answer); return !!(g && a && eq(g, a)); }
    if (it.kind === 'simp') { const g = parse(given), a = parse(it.answer); return !!(g && a && eq(g, a) && simplest(given)); }
    if (it.kind === 'mixedOnly') { const g = parse(given), a = parse(it.answer); return !!(g && a && eq(g, a) && simplest(given) && /^\d+ \d+\/\d+$/.test(given.trim().replace(/\s+/g, ' '))); }
    return false;
  }
  items.forEach(it => {
    if (!checkAnswer(it, it.answer)) throw new Error('Item answer fails own check: ' + it.prompt);
    // a "type like X" format hint must never be the answer itself
    const hint = /type (?:a mixed number )?like ([\d\/ ]+)\)/.exec(it.prompt);
    if (hint && parse(hint[1].trim()) && parse(it.answer) && eq(parse(hint[1].trim()), parse(it.answer))) throw new Error('Format hint gives away the answer: ' + it.prompt);
    if (it.choices) {
      if (!it.choices.includes(it.answer)) throw new Error('Answer missing from choices: ' + it.prompt);
      if (new Set(it.choices).size !== it.choices.length) throw new Error('Duplicate choices: ' + it.prompt);
      if (it.choices.length < 3) throw new Error('Too few choices: ' + it.prompt);
      // no distractor may be equal in value to the answer
      const a = parse(it.answer);
      if (a) it.choices.forEach(c => { const g = parse(c); if (c !== it.answer && g && eq(g, a)) throw new Error('Distractor equals answer: ' + it.prompt); });
    }
  });
  // independent float re-check of math answers
  items.forEach(it => {
    const m = it.meta || {};
    let v = null;
    if ((it.skill === 'add' || it.skill === 'sub' || it.skill === 'mixed') && m.A) v = m.op === '+' ? val(m.A) + val(m.B) : val(m.A) - val(m.B);
    if (it.skill === 'mult' && m.A) v = val(m.A) * val(m.B);
    if (it.skill === 'div') v = m.kind === 'w/u' ? m.a * m.b : 1 / (m.a * m.b);
    if (v !== null && Math.abs(val(parse(it.answer)) - v) > 1e-9) throw new Error('float mismatch ' + it.prompt);
    if (it.skill === 'of' && Math.abs(+it.answer - m.N * m.n / m.d) > 1e-9) throw new Error('of mismatch ' + it.prompt);
    if (it.skill === 'decimal' && Math.abs(+it.answer - (+m.a) * (+m.b)) > 1e-9) throw new Error('dec mismatch ' + it.prompt);
  });

  window.FS_BANK = { FR, RULES, items, CHAINS, checkAnswer, plain: (s) => s.replace(/\{([^}]+)\}/g, '$1') };
})();
