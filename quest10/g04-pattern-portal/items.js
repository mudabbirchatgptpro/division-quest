// Pattern Portal item bank. Every answer is computed in code from its rule.
// Item shape: {id, skill, kind:'num'|'mc'|'rule'|'pair'|'plot', diff, prompt, display, answer, choices?, why, fix, pairs?}

export const fmt = (n) => {
  const r = Math.round(n * 1e6) / 1e6;
  return String(r);
};
const sym = { '+': '+', '-': '−', 'x': '×', '/': '÷' };
export const opStr = ([o, n]) => sym[o] + fmt(n);
// spaced form for equations: "25 + 6 = 31"
export const opSp = ([o, n]) => sym[o] + ' ' + fmt(n);
const chain = (x, ops) => { let v = x; return ops.map((op, i) => { const w = applyOps(v, [op]); const t = (i ? '' : fmt(v) + ' ') + opSp(op) + ' = ' + fmt(w); v = w; return t; }).join(', then '); };
export const ruleStr = (ops) => ops.map(([o, n]) => (o === '/' ? '/' : o) + fmt(n)).join(' then ');
export const ruleNice = (ops) => ops.map(opStr).join(' then ');
export const applyOps = (x, ops) => {
  for (const [o, n] of ops) {
    if (o === '+') x += n; else if (o === '-') x -= n; else if (o === 'x') x *= n; else if (o === '/') x /= n;
  }
  return Math.round(x * 1e9) / 1e9;
};
const inv = { '+': '-', '-': '+', 'x': '/', '/': 'x' };
export const undoOps = (y, ops) => applyOps(y, ops.slice().reverse().map(([o, n]) => [inv[o], n]));
export const seqFrom = (start, ops, len) => { const s = [start]; while (s.length < len) s.push(applyOps(s[s.length - 1], ops)); return s; };

// seeded RNG
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let R = rng(4404);
const ri = (a, b, r = R) => a + Math.floor(r() * (b - a + 1));
const pick = (arr, r = R) => arr[Math.floor(r() * arr.length)];
const shuffle = (arr, r = R) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

let uid = 0;
// a numeric distractor must look like a real kid answer: at most 2 decimals, and no negatives when the answer is not negative
const numRe = /^-?\d+(\.\d+)?$/;
function okDistractor(v, ans) {
  if (!numRe.test(ans) || !numRe.test(v)) return true;
  if ((v.split('.')[1] || '').length > Math.max(2, (ans.split('.')[1] || '').length + 1)) return false;
  if (Number(ans) >= 0 && Number(v) < 0) return false;
  return true;
}
function make(o) {
  const it = Object.assign({ id: 'i' + (++uid), why: {}, fix: [] }, o);
  if (it.kind === 'mc') {
    // distractors: keep distinct from answer and each other, max 3
    const ds = []; for (const d of (o.distract || [])) { const v = String(d.v); if (!okDistractor(v, it.answer)) continue; if (v !== it.answer && !ds.includes(v)) { ds.push(v); if (d.why) it.why[v] = d.why; } if (ds.length === 3) break; }
    it.choices = shuffle([it.answer, ...ds]);
  } else if (o.distract) {
    for (const d of o.distract) if (String(d.v) !== it.answer && d.why) it.why[String(d.v)] = d.why;
  }
  delete it.distract;
  return it;
}

// ---------- R1: step rule (+n / -n) ----------
function r1Next(start, step, kind, diff, len = 4) {
  const s = seqFrom(start, [['+', step]], len); const last = s[len - 1]; const ans = fmt(last + step);
  const j = step > 0 ? '+' + fmt(step) : '−' + fmt(-step);
  return make({ skill: 'R1', kind, diff, prompt: 'The portal flashes this pattern. What comes NEXT?',
    display: { type: 'seq', terms: s.map(fmt).concat(['?']) }, answer: ans,
    distract: [
      { v: fmt(last - step), why: 'You went the wrong way. Check if the numbers grow or shrink.' },
      { v: fmt(last + 2 * step), why: 'You jumped twice. The ? is just ONE jump after ' + fmt(last) + '.' },
      { v: fmt(last + step + (step > 0 ? 10 : -10)), why: 'Close, but the jump is exactly ' + j + ' every time. Count it on each pair.' },
      { v: fmt(last * 2), why: 'You guessed ×2 without checking every pair.' }],
    fix: [`Jumps: ${s.slice(1).map((v, i) => fmt(s[i]) + '→' + fmt(v) + ' is ' + j).join(', ')}.`, `Same jump every time, so the rule is ${j}.`, `${fmt(last)} ${step > 0 ? '+' : '−'} ${fmt(Math.abs(step))} = ${ans}`] });
}
function r1Missing(terms, blank, step, diff) {
  const full = terms.slice(); const ans = fmt(full[blank]);
  const shown = full.map((v, i) => i === blank ? '?' : fmt(v));
  const j = step > 0 ? '+' + fmt(step) : '−' + fmt(-step);
  const fixes = blank === 0
    ? [`The jump is ${j} (look at ${fmt(full[1])}→${fmt(full[2])}).`, `Go BACKWARD: undo ${j}. ${fmt(full[1])} ${step > 0 ? '−' : '+'} ${fmt(Math.abs(step))} = ${ans}`]
    : [`Find the jump from two neighbors you can see: ${j}.`, `${fmt(full[blank - 1])} ${opSp([step > 0 ? '+' : '-', Math.abs(step)])} = ${ans}. Check: ${ans} ${opSp([step > 0 ? '+' : '-', Math.abs(step)])} = ${fmt(full[blank + 1])} ✓`];
  return make({ skill: 'R1', kind: 'num', diff, prompt: 'A number fell out of the portal. Which number is missing?',
    display: { type: 'seq', terms: shown }, answer: ans,
    distract: [{ v: fmt(full[blank] + 2 * step), why: 'You jumped twice. Only one jump fits between neighbors.' },
      { v: fmt(blank === 0 ? full[1] + step : full[blank - 1] - step), why: 'You jumped the wrong direction.' }],
    fix: fixes });
}
function r1Rule(start, step, diff) {
  const s = seqFrom(start, [['+', step]], 4); const ops = [[step > 0 ? '+' : '-', Math.abs(step)]];
  return make({ skill: 'R1', kind: 'rule', diff, prompt: 'Build the RULE that powers this portal.', display: { type: 'seq', terms: s.map(fmt) },
    answer: ruleStr(ops), pairs: s.slice(1).map((v, i) => [s[i], v]),
    fix: [`Subtract neighbors: ${fmt(s[1])} − ${fmt(s[0])} = ${fmt(step)}.`, `Check every pair: the jump is always ${ruleNice(ops)}.`, `Rule: ${ruleNice(ops)}`] });
}

// ---------- R2: times rule (xn / ÷n) ----------
function r2Next(start, k, div, kind, diff) {
  const ops = [[div ? '/' : 'x', k]]; const s = seqFrom(start, ops, 4); const last = s[3]; const ans = fmt(applyOps(last, ops));
  const lastDiff = last - s[2]; const r = ruleNice(ops);
  return make({ skill: 'R2', kind, diff, prompt: 'This portal grows (or shrinks) FAST. What comes next?',
    display: { type: 'seq', terms: s.map(fmt).concat(['?']) }, answer: ans,
    distract: [
      { v: fmt(last + lastDiff), why: `You added the last jump (${fmt(lastDiff)}). But the jumps keep changing, so it is not a + rule. Try ${div ? 'dividing' : 'multiplying'}.` },
      ...(div ? [
        { v: fmt(last * k), why: `You multiplied. The numbers SHRINK, so the rule is ${r}.` },
        { v: fmt(last / k / k), why: `You divided twice. The ? is just one step: ${fmt(last)} ÷ ${k}.` },
        ...(Number.isInteger(last / k) ? [] : [{ v: fmt(Math.floor(last / k)), why: `${fmt(last)} ÷ ${k} is not ${fmt(Math.floor(last / k))}. It's a decimal: ${fmt(last)} ÷ ${k} = ${fmt(last / k)}. Dividing never gets stuck at 0.` }]),
        { v: fmt(last - k), why: `You used −${k} instead of ${r}.` }]
      : [
        { v: fmt(last * (k + 1)), why: `Wrong multiplier. Check: ${fmt(s[1])} ÷ ${fmt(s[0])} = ${fmt(s[1] / s[0])}.` },
        { v: fmt(last + k), why: `You used +${k} instead of ${r}.` },
        { v: fmt(last * 2), why: 'You guessed ×2. Check the multiplier on every pair.' }])],
    fix: [`Jumps: ${s.slice(1).map((v, i) => (v - s[i] >= 0 ? '+' : '') + fmt(v - s[i])).join(', ')}. Not the same, so it's not a + rule.`,
      `Divide neighbors: ${div ? `${fmt(s[0])} ÷ ${fmt(s[1])} = ${fmt(s[0] / s[1])}, ${fmt(s[1])} ÷ ${fmt(s[2])} = ${fmt(s[1] / s[2])}. Each term is ${k} times SMALLER` : `${fmt(s[1])} ÷ ${fmt(s[0])} = ${fmt(s[1] / s[0])}, ${fmt(s[2])} ÷ ${fmt(s[1])} = ${fmt(s[2] / s[1])}`}. Rule: ${r}.`, `${fmt(last)} ${opSp(ops[0])} = ${ans}`] });
}
function r2Rule(start, k, div, diff) {
  const ops = [[div ? '/' : 'x', k]]; const s = seqFrom(start, ops, 4);
  return make({ skill: 'R2', kind: 'rule', diff, prompt: 'Build the RULE. (Hint: are the jumps the same?)', display: { type: 'seq', terms: s.map(fmt) },
    answer: ruleStr(ops), pairs: s.slice(1).map((v, i) => [s[i], v]),
    fix: [`Jumps: ${s.slice(1).map((v, i) => fmt(v - s[i])).join(', ')}. They change, so try × or ÷.`, `${fmt(s[1])} ÷ ${fmt(s[0])} = ${fmt(s[1] / s[0])} and it works for every pair.`, `Rule: ${ruleNice(ops)}`] });
}

// ---------- R3: two-step rule ----------
function walk(s, ops) { return s.slice(0, 3).map((v) => chain(v, ops)); }
// every linear two-step rule can also be built as "× first, then + or −"
function altForm(ops) {
  const m = applyOps(1, ops) - applyOps(0, ops), c = applyOps(0, ops); if (m === 1 || c === 0) return null;
  const alt = [['x', m], [c >= 0 ? '+' : '-', Math.abs(c)]]; return ruleStr(alt) === ruleStr(ops) ? null : alt;
}
function r3Rule(start, ops, diff) {
  const s = seqFrom(start, ops, 4);
  return make({ skill: 'R3', kind: 'rule', diff, prompt: 'Two-step portal! Build BOTH steps of the rule.', display: { type: 'seq', terms: s.map(fmt) },
    answer: ruleStr(ops), pairs: s.slice(1).map((v, i) => [s[i], v]),
    fix: (() => { const g = s.slice(1).map((v, i) => v - s[i]); const k = g[1] / g[0]; const alt = altForm(ops);
      return [`Jumps (${g.map((x) => (x >= 0 ? '+' : '') + fmt(x)).join(', ')}) change, and no single × works for every pair. So it's TWO steps.`,
        ...(Number.isInteger(k) && k > 1 && g[2] / g[1] === k ? [`Clue: the jumps grow ×${k} each time. That means a ×${k} step is hiding inside the rule.`] : []),
        ...walk(s, ops), ...(alt ? [`Same machine, built another way: ${ruleNice(alt)} (also works).`] : []), `Rule: ${ruleNice(ops)}`]; })() });
}
function r3Next(start, ops, kind, diff, showRule) {
  const s = seqFrom(start, ops, 4); const last = s[3]; const ans = fmt(applyOps(last, ops));
  return make({ skill: 'R3', kind, diff, prompt: showRule ? `The portal rule is ${ruleNice(ops)}. What comes next?` : 'Hidden two-step rule. What comes next?',
    display: { type: 'seq', terms: s.map(fmt).concat(['?']) }, answer: ans,
    distract: [
      { v: fmt(applyOps(last, [ops[0]])), why: `You did only step 1 (${opStr(ops[0])}). A two-step rule needs BOTH steps.` },
      { v: fmt(applyOps(last, ops.slice().reverse())), why: `You did the steps in the wrong order. Order matters: ${opStr(ops[0])} FIRST, then ${opStr(ops[1])}.` },
      { v: fmt(last + (last - s[2])), why: `You repeated the last jump (+${fmt(last - s[2])}), but the jumps keep changing.` },
      { v: fmt(ans * 1 + 1), why: 'Close! Redo step 2 carefully.' }],
    fix: [...(showRule ? [] : walk(s, ops).slice(0, 2)), `Rule: ${ruleNice(ops)}.`, chain(last, ops)] });
}
function r3Order(input, ops, diff) {
  const ans = fmt(applyOps(input, ops)); const rev = fmt(applyOps(input, ops.slice().reverse()));
  return make({ skill: 'R3', kind: 'mc', diff, prompt: `Rule card: ${ruleNice(ops)}. Feed in ${input}. What comes out?`,
    display: { type: 'machine', input: fmt(input), rule: ruleNice(ops) }, answer: ans,
    distract: [{ v: rev, why: `You did the steps backward. Do ${opStr(ops[0])} FIRST, then ${opStr(ops[1])}.` },
      { v: fmt(applyOps(input, [ops[0]])), why: 'You stopped after step 1.' },
      { v: fmt(applyOps(input, [ops[1]])), why: 'You did only step 2.' }],
    fix: [`Step 1: ${input} ${opSp(ops[0])} = ${fmt(applyOps(input, [ops[0]]))}`, `Step 2: ${fmt(applyOps(input, [ops[0]]))} ${opSp(ops[1])} = ${ans}`] });
}

// ---------- R4: far terms ----------
function r4Nth(first, step, n, kind, diff, shape) {
  const s = seqFrom(first, [['+', step]], 4); const ans = fmt(first + (n - 1) * step);
  const disp = shape ? { type: 'shape', figs: s.slice(0, 3), unit: shape } : { type: 'seq', terms: s.map(fmt).concat(['…']) };
  return make({ skill: 'R4', kind, diff, prompt: shape ? `Figure 1, 2, 3 are shown. Each figure adds ${step} ${shape === 'tiles' ? 'tiles' : 'stars'}. How many in Figure ${n}?` : `What is the ${n}th term?`,
    display: disp, answer: ans,
    distract: [
      { v: fmt(first + n * step), why: `You used ${n} jumps. From the 1st term to the ${n}th term there are only ${n - 1} jumps.` },
      { v: fmt(n * step), why: `You forgot the starting number. Start at ${fmt(first)}, then add the jumps.` },
      { v: fmt(first * n), why: `You multiplied the first term by ${n}. Use: first + (${n} − 1) × jump.` },
      { v: fmt(first + (n - 2) * step), why: `One jump short. Term ${n} is ${n - 1} jumps after term 1.` }],
    fix: [`Jump = ${step > 0 ? '+' : '−'}${fmt(Math.abs(step))}. To reach term ${n} you make ${n} − 1 = ${n - 1} jumps.`, `${fmt(first)} ${step > 0 ? '+' : '−'} ${n - 1} × ${fmt(Math.abs(step))} = ${fmt(first)} ${step > 0 ? '+' : '−'} ${fmt(Math.abs((n - 1) * step))} = ${ans}`] });
}
function r4Which(first, step, value, diff) {
  const n = (value - first) / step + 1; const ans = fmt(n); const s = seqFrom(first, [['+', step]], 4);
  return make({ skill: 'R4', kind: 'num', diff, prompt: `Which term number is ${fmt(value)}? (Is it the 10th? 15th? ...)`, display: { type: 'seq', terms: s.map(fmt).concat(['…', fmt(value)]) }, answer: ans,
    distract: [{ v: fmt(n - 1), why: 'You counted the jumps but forgot the 1st term. Term number = jumps + 1.' }, { v: fmt(value / step), why: `You divided ${fmt(value)} by the jump, but the pattern doesn't start at 0.` }],
    fix: [`Distance from the first term: ${fmt(value)} − ${fmt(first)} = ${fmt(value - first)}.`, `Jumps: ${fmt(value - first)} ÷ ${fmt(step)} = ${fmt(n - 1)}.`, `Term number = jumps + 1 = ${ans}`] });
}
function r4Jumps(n, diff) {
  return make({ skill: 'R4', kind: 'mc', diff, prompt: `How many jumps take you from the 1st term to the ${n}th term?`, display: { type: 'jumps', n }, answer: fmt(n - 1),
    distract: [{ v: fmt(n), why: `Count the gaps, not the terms: term 1 to term 2 is ONE jump, so term 1 to term ${n} is ${n - 1}.` }, { v: fmt(n + 1), why: 'Too many. Gaps between terms are one fewer than the terms.' }, { v: fmt(n / 2), why: 'Not half. Each step to the next term is one jump.' }],
    fix: ['1st→2nd = 1 jump. 1st→3rd = 2 jumps.', `So 1st→${n}th = ${n} − 1 = ${n - 1} jumps.`] });
}

// ---------- R5: in/out tables ----------
const tbl = (ins, ops) => ins.map((x) => [fmt(x), fmt(applyOps(x, ops))]);
function r5Out(ins, ops, ask, diff) {
  const rows = tbl(ins, ops); const ans = fmt(applyOps(ask, ops)); const outs = ins.map((x) => applyOps(x, ops));
  return make({ skill: 'R5', kind: 'num', diff, prompt: `Portal machine: find the rule across each row. What comes OUT for ${fmt(ask)}?`,
    display: { type: 'table', rows: rows.concat([[fmt(ask), '?']]) }, answer: ans,
    distract: [{ v: fmt(outs[outs.length - 1] + (outs[outs.length - 1] - outs[outs.length - 2])), why: 'You continued the Out column downward. The rule goes ACROSS each row: In → rule → Out.' },
      { v: fmt(applyOps(ask, [ops[0]])), why: ops.length > 1 ? 'You did only the first step of the rule.' : '' },
      { v: fmt(applyOps(ask, ops.slice().reverse())), why: ops.length > 1 ? 'You did the two steps in the wrong order.' : '' }],
    fix: [`Test a row: ${chain(ins[0], ops)} ✓`, `Test another: ${chain(ins[1], ops)} ✓`, `Rule: ${ruleNice(ops)}.`, `${chain(ask, ops)}`] });
}
function r5In(ins, ops, outAsk, diff) {
  const rows = tbl(ins, ops); const ans = fmt(undoOps(outAsk, ops)); const undo = ops.slice().reverse().map(([o, n]) => [inv[o], n]);
  return make({ skill: 'R5', kind: 'num', diff, prompt: `Run the machine BACKWARD. What went IN to get ${fmt(outAsk)} out?`,
    display: { type: 'table', rows: rows.concat([['?', fmt(outAsk)]]) }, answer: ans,
    distract: [{ v: fmt(applyOps(outAsk, ops)), why: 'You ran the machine forward. To find the input, UNDO the rule.' },
      { v: fmt(applyOps(outAsk, ops.length > 1 ? [[inv[ops[0][0]], ops[0][1]], [inv[ops[1][0]], ops[1][1]]] : [ops[0]])), why: ops.length > 1 ? 'You undid the steps in the wrong order. Undo the LAST step first.' : '' }],
    fix: [`Rule: ${ruleNice(ops)}. Undo it backward: ${ruleNice(undo)}.`, chain(outAsk, undo), `Check: ${chain(Number(ans), ops)} ✓`] });
}
function r5Rule(ins, ops, diff) {
  const rows = tbl(ins, ops);
  return make({ skill: 'R5', kind: 'rule', diff, prompt: 'Build the machine rule: In → rule → Out.', display: { type: 'table', rows },
    answer: ruleStr(ops), pairs: ins.map((x) => [x, applyOps(x, ops)]),
    fix: ['Look ACROSS each row, not down the column.', ...ins.slice(0, 2).map((x) => `${chain(x, ops)} ✓`), ...(altForm(ops) ? [`Same machine, built another way: ${ruleNice(altForm(ops))} (also works).`] : []), `Rule: ${ruleNice(ops)}`] });
}

// ---------- R6: ordered pairs from two patterns ----------
const pat = (s, a, n) => Array.from({ length: n }, (_, i) => s + i * a);
function r6Pair(a, b, k, diff, a0 = 0, b0 = 0) {
  const A = pat(a0, a, 4), B = pat(b0, b, 4); const x = a0 + (k - 1) * a, y = b0 + (k - 1) * b; const ans = `(${x}, ${y})`;
  return make({ skill: 'R6', kind: 'pair', diff, prompt: `Pair term with term: (A, B). What is ordered pair #${k}?`,
    display: { type: 'two', A: A.map(fmt), B: B.map(fmt), ra: `start ${a0}, +${a}`, rb: `start ${b0}, +${b}` }, answer: ans,
    distract: [{ v: `(${y}, ${x})`, why: 'Swapped! Pattern A goes first (across), pattern B second (up).' }, { v: `(${x + a}, ${y + b})`, why: `Pair #1 is the starting terms (${a0}, ${b0}). You went one term too far.` }, { v: `(${k}, ${y})`, why: 'Use the A TERM, not the term number.' }],
    fix: [`Pair #1 = (${a0}, ${b0}). Each pair adds (${a}, ${b}).`, `Pair #${k}: A = ${a0} + ${k - 1}×${a} = ${x}, B = ${b0} + ${k - 1}×${b} = ${y}.`, `Answer: ${ans}`] });
}
function r6Rel(a, b, diff) {
  const A = pat(0, a, 4), B = pat(0, b, 4); const ratio = b / a; const ans = ratio >= 1 ? `${fmt(ratio)} times A` : `1/${fmt(a / b)} of A`;
  const ch = ratio >= 1 ? [{ v: `${fmt(ratio + 1)} times A`, why: 'Divide B by A on a pair: ' + `${B[1]} ÷ ${A[1]} = ${fmt(ratio)}.` }, { v: `${fmt(b - a)} more than A`, why: `That's only true for one pair. Check (${A[2]}, ${B[2]}): ${B[2]} − ${A[2]} = ${B[2] - A[2]}, not ${b - a}. It's a TIMES relationship.` }, { v: `${fmt(ratio * 2)} times A`, why: `Check: ${A[1]} × ${fmt(ratio * 2)} = ${A[1] * ratio * 2}, not ${B[1]}.` }]
    : [{ v: `${fmt(a / b)} times A`, why: 'Upside down! B is SMALLER than A, so B is a fraction of A.' }, { v: `${fmt(a - b)} less than A`, why: `Check (${A[2]}, ${B[2]}): ${A[2]} − ${B[2]} = ${A[2] - B[2]}, not ${a - b}. It's a times relationship.` }, { v: `1/2 of A`, why: `Check: half of ${A[1]} is ${A[1] / 2}, not ${B[1]}.` }];
  return make({ skill: 'R6', kind: 'mc', diff, prompt: 'Compare the pairs. Each B term is…', display: { type: 'two', A: A.map(fmt), B: B.map(fmt), ra: `start 0, +${a}`, rb: `start 0, +${b}`, pairs: true }, answer: ans, distract: ch,
    fix: [`Pairs: ${A.slice(1).map((x, i) => `(${x}, ${B[i + 1]})`).join(', ')}.`, `${B[1]} ÷ ${A[1]} = ${fmt(ratio)} and ${B[3]} ÷ ${A[3]} = ${fmt(ratio)}. Same every time.`, `B is ${ans}.`] });
}
function r6Plot(a, b, k, diff) {
  const A = pat(0, a, 3), B = pat(0, b, 3); const x = (k - 1) * a, y = (k - 1) * b; const ans = `(${x}, ${y})`;
  return make({ skill: 'R6', kind: 'plot', diff, prompt: `Only pairs #1 to #3 are shown. PLOT ordered pair #${k} (A across, B up).`, display: { type: 'two', A: A.map(fmt), B: B.map(fmt), ra: `start 0, +${a}`, rb: `start 0, +${b}` }, answer: ans,
    distract: [{ v: `(${y}, ${x})`, why: 'You plotted it swapped. Go ACROSS for A first, then UP for B.' }, { v: `(${x + a}, ${y + b})`, why: `One too far. Pair #1 is (0, 0).` }],
    fix: [`Keep both patterns going to term ${k}: A = ${k - 1} × ${a} = ${x}, B = ${k - 1} × ${b} = ${y}.`, `Start at (0, 0). Go across ${x}, then up ${y}.`, `Point: ${ans}`] });
}
function r6Find(a, b, k, diff) {
  const x = (k - 1) * a, y = (k - 1) * b; const ans = `(${x}, ${y})`;
  return make({ skill: 'R6', kind: 'mc', diff, prompt: `Pattern A: start 0, +${a}. Pattern B: start 0, +${b}. Which ordered pair belongs to these patterns?`, display: { type: 'text', text: `A: 0, ${a}, ${2 * a}, …   B: 0, ${b}, ${2 * b}, …` }, answer: ans,
    distract: [{ v: `(${y}, ${x})`, why: 'Swapped: A comes first.' }, { v: `(${x}, ${y + 2})`, why: `B must be ${fmt(b / a)} times A, and ${y + 2} isn't.` }, { v: `(${x - a}, ${y})`, why: `These don't match the same term: ${x - a} is term ${k - 1} of A, but ${y} is term ${k} of B.` }],
    fix: [`Term ${k}: A = ${k - 1}×${a} = ${x}, B = ${k - 1}×${b} = ${y}.`, `B is ${fmt(b / a)} times A, so the pair is ${ans}.`] });
}
function r6Missing(a, b, diff) {
  const A = pat(0, a, 5), B = pat(0, b, 5); const ans = fmt(A[4]);
  return make({ skill: 'R6', kind: 'num', diff, prompt: `The 5th pair is ( ? , ${B[4]}). What is the missing A term?`, display: { type: 'two', A: A.slice(0, 4).map(fmt).concat(['?']), B: B.map(fmt), ra: `start 0, +${a}`, rb: `start 0, +${b}` }, answer: ans,
    distract: [{ v: fmt(B[4] / a), why: `Divide by the relationship, not by A's jump: B is ${fmt(b / a)} times A.` }, { v: fmt(A[3]), why: 'That is the 4th A term. You need the 5th.' }],
    fix: [`A adds ${a}: ${A.slice(0, 4).join(', ')}, then ${A[3]} + ${a} = ${ans}.`, `Check: ${ans} × ${fmt(b / a)} = ${B[4]} ✓`] });
}

// ---------- stretch: growing jumps, two-step far terms, which pair ----------
function rGrow(start, g0, dg, diff) {
  const s = [start]; let g = g0; while (s.length < 5) { s.push(s[s.length - 1] + g); g += dg; }
  const gaps = s.slice(1).map((v, i) => v - s[i]); const nextGap = gaps[gaps.length - 1] + dg; const last = s[4]; const ans = fmt(last + nextGap);
  return make({ skill: 'R1', kind: 'num', diff, grow: true, prompt: 'Tricky portal: the JUMPS change too. What comes next?', display: { type: 'seq', terms: s.map(fmt).concat(['?']) }, answer: ans,
    distract: [{ v: fmt(last + gaps[3]), why: `You repeated the last jump (+${gaps[3]}). Look at the jumps themselves: they grow by ${dg} each time.` },
      { v: fmt(last + nextGap + dg), why: `The jump grows by ${dg} ONCE per step. Next jump is +${nextGap}.` }],
    fix: [`Jumps: ${gaps.map((x) => '+' + x).join(', ')}. Not the same, but they grow by ${dg} every time.`, `So the next jump is ${gaps[3]} + ${dg} = +${nextGap}.`, `${fmt(last)} + ${nextGap} = ${ans}`] });
}
function r3Far(start, ops, n, diff) {
  const s = seqFrom(start, ops, n + 1); const ans = fmt(s[n - 1]);
  return make({ skill: 'R3', kind: 'num', diff, far: true, prompt: `Rule: ${ruleNice(ops)}. Term 1 is ${fmt(start)}. What is term ${n}?`, display: { type: 'seq', terms: [fmt(s[0]), fmt(s[1]), '…', '?'] }, answer: ans,
    distract: [{ v: fmt(s[n - 2]), why: `That's term ${n - 1}. You need ${n - 1} runs of the rule after term 1, so keep going one more.` },
      { v: fmt(s[n]), why: `That's term ${n + 1}. Term 1 is already given, so only ${n - 1} runs of the rule.` }],
    fix: [`Run the rule ${n - 1} times (term 1 is free).`, ...s.slice(0, n - 1).map((v, i) => `Term ${i + 2}: ${chain(v, ops)}`), `Term ${n} = ${ans}`] });
}
function r6WhichPair(a, b, k, diff) {
  const x = (k - 1) * a, y = (k - 1) * b; const A = pat(0, a, 3), B = pat(0, b, 3);
  return make({ skill: 'R6', kind: 'num', diff, prompt: `(${x}, ${y}) is in this pair pattern. Which pair NUMBER is it?`, display: { type: 'two', A: A.map(fmt).concat(['…']), B: B.map(fmt).concat(['…']), ra: `start 0, +${a}`, rb: `start 0, +${b}` }, answer: fmt(k),
    distract: [{ v: fmt(k - 1), why: `${x} ÷ ${a} = ${k - 1} jumps, but pair #1 is (0, 0), so add 1.` }, { v: fmt(x), why: 'That is the A value, not the pair number.' }],
    fix: [`A goes up by ${a}. To reach ${x}: ${x} ÷ ${a} = ${k - 1} jumps.`, `Pair #1 is (0, 0) with no jumps, so pair number = jumps + 1.`, `${k - 1} + 1 = ${k}. Check B: ${k - 1} × ${b} = ${y} ✓`] });
}

// ---------- Boss: chaos (alternating) + review ----------
function chaosNext(start, opA, opB, len, diff) {
  const s = [start]; while (s.length < len) s.push(applyOps(s[s.length - 1], [s.length % 2 === 1 ? opA : opB]));
  const nextOp = len % 2 === 1 ? opA : opB; const other = nextOp === opA ? opB : opA; const last = s[len - 1]; const ans = fmt(applyOps(last, [nextOp]));
  return make({ skill: 'R3', kind: 'num', diff, chaos: true, prompt: 'CHAOS CORE: two rules take turns! What comes next?', display: { type: 'seq', terms: s.map(fmt).concat(['?']), alt: true }, answer: ans,
    distract: [{ v: fmt(applyOps(last, [other])), why: `Wrong turn! The rules alternate ${opStr(opA)}, ${opStr(opB)}, ${opStr(opA)}… The last move was ${opStr(other)}, so next is ${opStr(nextOp)}.` }],
    fix: [`Moves: ${s.slice(1).map((v, i) => opStr(i % 2 === 0 ? opA : opB)).join(', ')}.`, `They take turns, so the next move is ${opStr(nextOp)}.`, `${fmt(last)} ${opSp(nextOp)} = ${ans}`] });
}
function revDec(a, b, diff) {
  const ans = fmt(a * b); const pa = (String(a).split('.')[1] || '').length, pb = (String(b).split('.')[1] || '').length; const whole = Math.round(a * 10 ** pa) * Math.round(b * 10 ** pb);
  return make({ skill: 'REV-DEC', kind: 'mc', diff, prompt: `Review blast (decimals): ${fmt(a)} × ${fmt(b)} = ?`, display: { type: 'text', text: `${fmt(a)} × ${fmt(b)}` }, answer: ans,
    distract: [{ v: fmt(whole / 10 ** Math.max(pa, pb)), why: 'You counted decimal places in only ONE factor. Count both.' }, { v: fmt(whole), why: 'You forgot the decimal point.' }, { v: fmt(whole / 10 ** (pa + pb + 1)), why: 'One decimal place too many.' }],
    fix: [a < 1 && b < 1 ? `Estimate first: both factors are less than 1, so the answer is SMALLER than both.` : `Estimate first: about ${fmt(Math.round(a))} × ${fmt(b)} = ${fmt(Math.round(a) * b)}, so the answer is near that.`, `Ignore the points: ${Math.round(a * 10 ** pa)} × ${Math.round(b * 10 ** pb)} = ${whole}.`, `Decimal places: ${pa} + ${pb} = ${pa + pb}.`, `Move the point ${pa + pb} places: ${ans}`] });
}
function revDiv(dividend, divisor, diff) {
  const q = dividend / divisor; const ans = fmt(q); const noZero = fmt(Number(String(q).replace(/0/g, '')));
  return make({ skill: 'REV-DIV', kind: 'mc', diff, prompt: `Review blast (division): ${dividend.toLocaleString('en-US')} ÷ ${divisor} = ?`, display: { type: 'text', text: `${dividend.toLocaleString('en-US')} ÷ ${divisor}` }, answer: ans,
    distract: [{ v: noZero, why: 'You lost a zero in the quotient. When a step is too small, write 0 to hold the place.' }, { v: fmt(q * 10), why: 'One place too many. Check: quotient × divisor should equal the dividend.' }, { v: fmt(q + 1), why: 'Check: quotient × divisor + remainder = dividend.' }],
    fix: [`Estimate: about ${fmt(Math.round(dividend / divisor / 10) * 10)}.`, `${dividend} ÷ ${divisor} = ${ans} (zero holds a place).`, `Check: ${ans} × ${divisor} = ${q * divisor} ✓`] });
}

// ---------- Fibonacci secret ----------
function fibItems() {
  return [
    make({ skill: 'FIB', kind: 'num', diff: 4, prompt: 'The Golden Portal hums… what comes next?', display: { type: 'seq', terms: ['1', '1', '2', '3', '5', '8', '?'] }, answer: '13',
      distract: [{ v: '11', why: 'Not +3. Each term is the sum of the TWO before it.' }, { v: '16', why: 'Not ×2. Add the two before: 5 + 8.' }], fix: ['Each term = the two before it added: 3 + 5 = 8.', '5 + 8 = 13'] }),
    make({ skill: 'FIB', kind: 'mc', diff: 4, prompt: 'What is the Golden Rule of this portal?', display: { type: 'seq', terms: ['4', '7', '11', '18', '29', '47'] }, answer: 'add the two terms before',
      distract: [{ v: 'x2 then -1', why: 'Test it: 4 × 2 − 1 = 7 ✓ but 7 × 2 − 1 = 13, not 11.' }, { v: '+3', why: 'The jumps are 3, 4, 7, 11, 18. Not +3 each time.' }, { v: 'x1.5', why: 'Test it: 4 × 1.5 = 6, not 7.' }], fix: ['4 + 7 = 11, 7 + 11 = 18, 11 + 18 = 29, 18 + 29 = 47.', 'Rule: add the two terms before.'] }),
    make({ skill: 'FIB', kind: 'num', diff: 5, prompt: 'Final lock: what comes next?', display: { type: 'seq', terms: ['13', '21', '34', '55', '?'] }, answer: '89',
      distract: [{ v: '76', why: 'Not +21. Add the two before: 34 + 55.' }], fix: ['34 + 55 = 89'] }),
  ];
}

// ---------- the bank ----------
export function buildBank() {
  uid = 0; R = rng(4404);
  const b = [];
  // R1 (14)
  b.push(r1Next(7, 6, 'mc', 2), r1Next(95, -8, 'num', 2), r1Next(14, 12, 'mc', 2), r1Next(203, -15, 'num', 3), r1Next(48, 19, 'num', 3), r1Next(1.5, 0.75, 'mc', 4), r1Next(250, -25, 'mc', 2));
  b.push(r1Rule(11, 9, 2), r1Rule(120, -13, 3), r1Rule(17, 24, 3), r1Rule(3.2, 1.4, 4));
  b.push(r1Missing([4, 11, 18, 25], 1, 7, 3), r1Missing([62, 55, 48, 41], 2, -7, 3), r1Missing([21, 36, 51, 66], 0, 15, 4));
  b.push(rGrow(4, 2, 2, 5), rGrow(2, 3, 2, 5), rGrow(5, 4, 3, 5));
  // R2 (12)
  b.push(r2Next(3, 2, false, 'mc', 2), r2Next(2, 3, false, 'mc', 3), r2Next(1, 4, false, 'num', 3), r2Next(800, 2, true, 'mc', 2), r2Next(0.5, 2, false, 'num', 3), r2Next(729, 3, true, 'num', 4), r2Next(1000, 10, true, 'mc', 4));
  b.push(r2Rule(7, 2, false, 2), r2Rule(4, 3, false, 3), r2Rule(5000, 10, true, 3), r2Rule(3, 5, false, 4), r2Rule(96, 2, true, 3));
  // R3 (14)
  b.push(r3Rule(1, [['x', 2], ['+', 1]], 3), r3Rule(2, [['x', 3], ['-', 1]], 4), r3Rule(1, [['+', 1], ['x', 2]], 4), r3Rule(2, [['x', 2], ['+', 3]], 4), r3Rule(5, [['x', 2], ['-', 3]], 4), r3Rule(10, [['x', 2], ['-', 2]], 5), r3Rule(1, [['x', 3], ['+', 2]], 5));
  b.push(r3Next(3, [['x', 2], ['+', 4]], 'mc', 3, true), r3Next(4, [['x', 2], ['+', 1]], 'mc', 4, false), r3Next(0, [['+', 1], ['x', 2]], 'mc', 4, false), r3Next(4, [['x', 2], ['-', 1]], 'num', 4, false));
  b.push(r3Far(3, [['x', 2], ['+', 1]], 6, 5), r3Far(1, [['x', 2], ['+', 3]], 6, 5));
  b.push(r3Order(5, [['+', 3], ['x', 2]], 3), r3Order(6, [['x', 4], ['-', 2]], 3), r3Order(9, [['-', 4], ['x', 3]], 3));
  // R4 (14)
  b.push(r4Jumps(50, 2), r4Nth(5, 3, 20, 'mc', 3), r4Nth(4, 6, 50, 'mc', 4), r4Nth(7, 2, 100, 'num', 4), r4Nth(4, 3, 20, 'mc', 3, 'tiles'), r4Nth(3, 2, 50, 'num', 4, 'stars'));
  b.push(r4Nth(2, 4, 20, 'num', 3), r4Nth(100, -4, 20, 'mc', 4), r4Which(6, 5, 96, 5), r4Which(3, 4, 79, 5), r4Nth(9, 9, 50, 'num', 3), r4Nth(12, 11, 20, 'num', 4), r4Nth(1.5, 0.5, 20, 'mc', 5), r4Nth(6, 4, 20, 'num', 4, 'tiles'));
  // R5 (14)
  b.push(r5Out([1, 2, 3, 4], [['x', 5]], 7, 2), r5Out([2, 4, 6, 8], [['+', 5]], 15, 2), r5Out([1, 2, 3, 4], [['x', 2], ['+', 1]], 10, 3), r5Out([3, 5, 8, 10], [['x', 3], ['-', 1]], 20, 4), r5Out([1, 3, 6, 10], [['x', 4]], 12, 4), r5Out([10, 20, 30, 40], [['/', 10]], 75, 4), r5Out([5, 6, 7, 8], [['x', 4], ['+', 3]], 15, 5));
  b.push(r5In([1, 2, 3, 5], [['x', 4]], 36, 3), r5In([1, 2, 4, 5], [['x', 2], ['+', 3]], 43, 4));
  b.push(r5Rule([1, 2, 3, 5], [['+', 5]], 2), r5Rule([2, 3, 5, 8], [['x', 6]], 3), r5Rule([1, 2, 4, 6], [['x', 3], ['-', 2]], 4), r5Rule([3, 4, 7, 10], [['x', 2], ['+', 1]], 4), r5Rule([4, 6, 9, 12], [['/', 2]], 4));
  // R6 (14)
  b.push(r6Pair(2, 6, 7, 3), r6Rel(2, 6, 3), r6Pair(3, 12, 8, 4), r6Rel(3, 12, 3), r6Plot(1, 2, 6, 3), r6Plot(2, 1, 5, 3), r6Plot(1, 3, 4, 3), r6Rel(8, 2, 4), r6Missing(5, 15, 4));
  b.push(r6Pair(1, 2, 10, 5, 1, 3), r6Pair(4, 8, 10, 5), r6Plot(2, 3, 4, 4), r6Find(2, 6, 5, 3), r6Plot(3, 1, 4, 4), r6Pair(5, 10, 12, 5), r6WhichPair(2, 6, 10, 5), r6WhichPair(3, 4, 12, 5));
  // boss (7) + review (4)
  b.push(Object.assign(chaosNext(3, ['+', 5], ['x', 2], 6, 5), { boss: true }), Object.assign(chaosNext(1, ['x', 3], ['-', 1], 6, 5), { boss: true }), Object.assign(chaosNext(1, ['+', 4], ['x', 3], 6, 5), { boss: true }), Object.assign(chaosNext(4, ['x', 2], ['+', 5], 6, 5), { boss: true }));
  b.push(Object.assign(r3Rule(2, [['x', 3], ['+', 1]], 5), { boss: true }), Object.assign(r4Nth(13, 7, 50, 'num', 5), { boss: true }), Object.assign(r6Pair(7, 21, 6, 5), { boss: true }), Object.assign(r5In([1, 2, 3, 4], [['x', 5], ['-', 1]], 99, 5), { boss: true }));
  b.push(Object.assign(r3Far(2, [['x', 3], ['-', 2]], 5, 5), { boss: true }), Object.assign(rGrow(3, 1, 3, 5), { boss: true }), Object.assign(r6WhichPair(4, 7, 9, 5), { boss: true }));
  b.push(Object.assign(revDec(0.3, 0.2, 4), { boss: true }), Object.assign(revDec(1.5, 0.4, 4), { boss: true }), Object.assign(revDiv(6180, 30, 4), { boss: true }), Object.assign(revDiv(4320, 40, 4), { boss: true }));
  b.push(...fibItems());
  return b;
}

// fresh similar item for spaced retry
export function genSimilar(skill, seed) {
  R = rng(seed);
  switch (skill) {
    case 'GROW': return rGrow(ri(1, 9), ri(1, 4), ri(2, 3), 5);
    case 'R1': { const st = ri(5, 60), j = pick([4, 6, 7, 8, 9, 11, 12, -6, -9]); const s0 = j < 0 ? st + 80 : st; return R() < 0.5 ? r1Next(s0, j, 'num', 3) : r1Rule(s0, j, 3); }
    case 'R2': { const k = pick([2, 3, 4]); return R() < 0.5 ? r2Next(ri(1, 6), k, false, 'num', 3) : r2Rule(ri(2, 5), k, false, 3); }
    case 'R3': { const ops = pick([[['x', 2], ['+', 1]], [['x', 2], ['-', 1]], [['x', 3], ['-', 2]], [['+', 2], ['x', 2]], [['x', 3], ['+', 1]]]); const st = ri(2, 4); return R() < 0.5 ? r3Next(st, ops, 'num', 4, true) : r3Order(ri(4, 9), ops, 3); }
    case 'R4': { const f = ri(3, 15), j = ri(3, 9), n = pick([20, 30, 50]); return r4Nth(f, j, n, 'num', 4); }
    case 'R5': { const ops = pick([[['x', 3]], [['+', 7]], [['x', 2], ['+', 3]], [['x', 4], ['-', 1]]]); const ins = [1, 2, 3, 5]; return R() < 0.6 ? r5Out(ins, ops, ri(8, 12), 3) : r5In(ins, ops, applyOps(ri(8, 12), ops), 4); }
    case 'R6': { const a = pick([1, 2, 3]), m = pick([2, 3]); if (R() < 0.5) return r6Pair(a, a * m, ri(6, 12), 4); const pa = pick([1, 2, 3]); return r6Plot(pa, pick([1, 2, 3].filter((v) => v !== pa)), 4, 4); }
    case 'CHAOS': { const A = pick([['+', 3], ['+', 4], ['+', 6], ['-', 1]]); const B = pick([['x', 2], ['x', 3]]); return chaosNext(ri(2, 5), A, B, 6, 5); }
    case 'REV-DEC': return revDec(pick([0.4, 0.6, 0.7]), pick([0.2, 0.3, 0.5]), 4);
    case 'REV-DIV': { const d = pick([30, 40, 60]); return revDiv(d * pick([103, 105, 207]), d, 4); }
    default: return null;
  }
}

export const RULES = {
  R1: { name: 'Step Rule', icon: '🪜', text: 'Find the jump between NEIGHBORS. Same jump every time? The rule is +n or −n. If the jumps themselves grow (+2, +4, +6), find the pattern in the jumps.', ex: { terms: ['4', '9', '14', '19', '24'], arrows: ['+5', '+5', '+5', '+5'], end: 'Same jump +5 every time → next is 24' } },
  R2: { name: 'Times Rule', icon: '📈', text: 'Jumps keep growing (or shrinking)? Divide neighbors. Same answer every time = rule ×n (or ÷n).', ex: { terms: ['5', '10', '20', '40', '80'], arrows: ['×2', '×2', '×2', '×2'], end: 'Trap: +20 gives 60. Test EVERY pair → ×2 → 80' } },
  R3: { name: 'Two-Step Rule', icon: '⚙️', text: 'Some portals do 2 moves: step 1, THEN step 2. Order matters!', ex: { terms: ['2', '5', '11', '23', '47'], arrows: ['×2 +1', '×2 +1', '×2 +1', '×2 +1'], end: '11 ×2 = 22, then +1 = 23 ✓' } },
  R4: { name: 'Jump-Count Rule', icon: '🚀', text: 'Nth term = first term + (n − 1) × jump. Term 1 has no jump before it!', ex: { terms: ['2', '7', '12', '…', '97'], arrows: ['+5', '+5', '…', '19 jumps'], end: '20th = 2 + 19 × 5 = 97 (not 20 jumps!)' } },
  R5: { name: 'Machine Rule', icon: '🔁', text: 'In/Out tables: the rule works ACROSS each row (In → rule → Out). To go backward, undo the steps in reverse.', ex: { terms: ['In 3', 'Out 7', 'Out 21', 'In 10'], arrows: ['×2 +1', 'backward?', '−1 ÷2'], end: 'Forward: 3 ×2 +1 = 7.  Backward: undo the LAST step first: 21 −1 = 20, ÷2 = 10' } },
  R6: { name: 'Pair Rule', icon: '📍', text: 'Line up term 1 with term 1, term 2 with term 2… (A, B) is an ordered pair: A across first, B up second.', ex: { terms: ['(0,0)', '(1,4)', '(2,8)', '(3,12)'], arrows: ['', '', ''], end: 'A: 0,1,2,3  B: 0,4,8,12 → B is 4 times A' } },
  'REV-DEC': { name: 'Decimal Rule (review)', icon: '🔹', text: 'Multiply like whole numbers. Count decimal places in BOTH factors; the answer gets that many.', ex: { terms: ['0.3', '×', '0.2', '=', '0.06'], arrows: ['', '', '', ''], end: '3 × 2 = 6, 1 + 1 = 2 places → 0.06' } },
  'REV-DIV': { name: 'Division Check (review)', icon: '➗', text: 'A zero holds the place when a step is too small. Check: quotient × divisor + remainder = dividend.', ex: { terms: ['6,180', '÷', '30', '=', '206'], arrows: ['', '', '', ''], end: '18 ÷ 30 is 0 → write 0. Check 206 × 30 = 6,180' } },
  FIB: { name: 'Golden Rule (SECRET)', icon: '🌀', text: 'Each term = the two terms before it added together.', ex: { terms: ['1', '1', '2', '3', '5', '8'], arrows: ['', '1+1', '1+2', '2+3', '3+5'], end: 'The Fibonacci spiral is hidden all over nature' } },
};
