// SPELL BRAWL item bank. Every answer is hand-authored AND re-derived from its op in checkBank() (see bottom).
// Ops: D double last consonant, N just add, E drop silent e, K keep e, I y->i, Y keep y, X irregular,
//      ES add -es, IES y->ies, S add -s, VES f/fe->ves, OES o->oes, IRR irregular plural,
//      ie / c (ei after c) / ay (ei says "ay") / XW (rule-breaker word)
(function () {
  const RULES = {
    double: {
      id: 'double', name: 'DOUBLE TROUBLE', tag: '1-1-1 Doubling', color: '#ff4fd8', icon: '⚡⚡',
      lines: ['1 syllable + 1 vowel + 1 last consonant, and the suffix starts with a VOWEL?',
              'DOUBLE the last consonant:  hop → hopping,  big → biggest.'],
      small: 'No double: 2 vowels (rain → raining), 2 consonants (jump → jumped), a consonant suffix (sad → sadness), or x / w (box → boxing).',
      examples: [{ base: 'hop', suffix: 'ing', answer: 'hopping', note: 'h-O-p: 1 syllable, 1 vowel, 1 consonant. Double the p!' },
                 { base: 'rain', suffix: 'ing', answer: 'raining', note: 'r-AI-n has 2 vowels. Not 1-1-1, so no double.' }]
    },
    dropE: {
      id: 'dropE', name: 'E-VANISH', tag: 'Drop the silent e', color: '#8b5cff', icon: '👻',
      lines: ['Word ends in a silent e + a suffix that starts with a VOWEL?',
              'DROP the e:  make → making,  hope → hoping.'],
      small: 'Consonant suffix? KEEP the e: hope → hopeful. Soft c / g keep e before -able / -ous: manage → manageable. Rule breakers: true → truly, argue → argument.',
      examples: [{ base: 'make', suffix: 'ing', answer: 'making', note: '-ing starts with a vowel, so the silent e vanishes.' },
                 { base: 'hope', suffix: 'ful', answer: 'hopeful', note: '-ful starts with a consonant, so the e stays.' }]
    },
    yToI: {
      id: 'yToI', name: 'Y-FLIP', tag: 'Change y to i', color: '#ffb020', icon: '🔄',
      lines: ['Consonant + y at the end? FLIP y to i before a suffix:  happy → happiness,  cry → cried.',
              'Vowel + y? KEEP the y:  play → played.'],
      small: 'Never flip before -ing (no "ii"): cry → crying.  Rule breakers (just remember them): say → said, lay → laid, pay → paid, day → daily.',
      examples: [{ base: 'cry', suffix: 'ed', answer: 'cried', note: 'r is a consonant before y, so y flips to i.' },
                 { base: 'play', suffix: 'ed', answer: 'played', note: 'a is a vowel before y, so y stays.' }]
    },
    plural: {
      id: 'plural', name: 'MULTIPLY', tag: 'Plurals', color: '#2ee6a6', icon: '✨',
      lines: ['Most words add -s. Ends in s, x, z, ch, sh? Add -es (foxes).',
              'Consonant + y → -ies (babies). Most f / fe → -ves (leaves).'],
      small: 'Some change inside or not at all: mouse → mice, child → children, sheep → sheep.',
      examples: [{ base: 'fox', suffix: 'es', answer: 'foxes', note: 'fox ends in x. Add -es.' },
                 { base: 'baby', suffix: 'es', answer: 'babies', note: 'Consonant + y: y becomes i, then -es.' },
                 { base: 'leaf', suffix: 'es', answer: 'leaves', note: 'f turns into v, then -es.' }]
    },
    ieEi: {
      id: 'ieEi', name: 'I-E SWAP', tag: 'i before e', color: '#4fc3ff', icon: '🌀',
      lines: ['i before e (chief), except after c (receive),',
              'or when it says "ay" like neighbor and weigh.'],
      small: 'Rule breakers: weird, their, seize, either, height, foreign, leisure, protein, and after c: science, ancient, species, sufficient.',
      examples: [{ word: 'chief', note: 'Normal: i before e.' },
                 { word: 'receive', note: 'Right after c: e before i.' },
                 { word: 'neighbor', note: 'Says "ay": e before i.' }]
    },
    stress: {
      id: 'stress', name: 'STRESS BLAST', tag: '2-syllable doubling', color: '#ff6a3d', icon: '💥',
      lines: ['2 syllables? Say it out loud. Stress on the LAST syllable + it ends 1 vowel, 1 consonant?',
              'DOUBLE:  be·GIN → beginning.   Stress on the FIRST?  Don\'t:  O·pen → opening.'],
      small: 'Consonant suffix (-ment, -ful) never doubles: commit → commitment. Watch out: -ence moves the stress to the front, so no double: re·FER → REF·er·ence.',
      examples: [{ base: 'begin', suffix: 'ing', answer: 'beginning', note: 'be·GIN: loud at the end. Double the n.', stress: 'be·GIN' },
                 { base: 'open', suffix: 'ing', answer: 'opening', note: 'O·pen: loud at the start. No double.', stress: 'O·pen' }]
    },
    review: {
      id: 'review', name: 'HOMOPHONE HEX', tag: 'Review: sound-alikes', color: '#ff3b6b', icon: '👯',
      lines: ['their = belongs to them.  there = a place.  they\'re = they are.',
              'its = belongs to it.  it\'s = it is.   your = belongs to you.  you\'re = you are.',
              'to = toward.  too = also / too much.  two = 2.'],
      small: 'Test it: read "it is", "they are" or "you are" in the blank. If it fits, use the apostrophe.',
      examples: []
    }
  };

  const items = [];
  let n = 0;
  function add(o) { o.id = 'i' + (++n); items.push(o); }

  // ---------- RULE 1: 1-1-1 doubling ----------
  const VOW = 'aeiou';
  [
    ['hop', 'ing', 'hopping', 'D', 1], ['run', 'er', 'runner', 'D', 1], ['sit', 'ing', 'sitting', 'D', 1],
    ['stop', 'ed', 'stopped', 'D', 2], ['big', 'est', 'biggest', 'D', 2], ['swim', 'er', 'swimmer', 'D', 2],
    ['clap', 'ed', 'clapped', 'D', 2], ['shop', 'er', 'shopper', 'D', 2], ['drip', 'ing', 'dripping', 'D', 2],
    ['plan', 'ed', 'planned', 'D', 2], ['thin', 'er', 'thinner', 'D', 2], ['grab', 'ing', 'grabbing', 'D', 2],
    ['mud', 'y', 'muddy', 'D', 3], ['sun', 'y', 'sunny', 'D', 3], ['flat', 'en', 'flatten', 'D', 3],
    ['rain', 'ing', 'raining', 'N', 3, 'vv'], ['meet', 'ing', 'meeting', 'N', 3, 'vv'],
    ['jump', 'ed', 'jumped', 'N', 3, 'cc'], ['sad', 'ness', 'sadness', 'N', 3, 'cs'],
    ['glad', 'ly', 'gladly', 'N', 3, 'cs'], ['fit', 'ness', 'fitness', 'N', 4, 'cs'],
    ['box', 'ing', 'boxing', 'N', 4, 'x', true], ['snow', 'ing', 'snowing', 'N', 4, 'w', true],
    ['fix', 'ed', 'fixed', 'N', 4, 'x', true],
    ['wrap', 'er', 'wrapper', 'D', 3], ['scrub', 'ing', 'scrubbing', 'D', 3], ['skim', 'ed', 'skimmed', 'D', 3],
    ['star', 'y', 'starry', 'D', 4], ['wet', 'est', 'wettest', 'D', 3], ['sled', 'ing', 'sledding', 'D', 4],
    ['groan', 'ed', 'groaned', 'N', 4, 'vv'], ['ship', 'ment', 'shipment', 'N', 4, 'cs'], ['spot', 'less', 'spotless', 'N', 4, 'cs'],
    ['tax', 'ed', 'taxed', 'N', 5, 'x', true], ['bow', 'ing', 'bowing', 'N', 5, 'w', true]
  ].forEach(([base, suffix, answer, op, diff, why, crit]) => {
    const last = base[base.length - 1];
    const vow = [...base].filter(c => VOW.includes(c)).join('');
    const sfxV = suffix === 'y' ? '-y acts like a vowel here' : '-' + suffix + ' starts with a vowel';
    let w;
    if (op === 'D') w = `${base}: 1 syllable, 1 vowel (${vow}), 1 last consonant (${last}). ${sfxV}, so double the ${last}: ${base} + ${last} + ${suffix} = ${answer}.`;
    else if (why === 'vv') w = `${base} has TWO vowels (${vow}) before the last consonant, so it fails 1-1-1. No double: ${answer}.`;
    else if (why === 'cc') w = `${base} ends in TWO consonants (${base.slice(-2)}), so it fails 1-1-1. Just add -${suffix}: ${answer}.`;
    else if (why === 'cs') w = `-${suffix} starts with a CONSONANT, so no doubling. Just add it: ${base} + ${suffix} = ${answer}.`;
    else if (why === 'x') w = `Rule breaker: x NEVER doubles (it already sounds like "ks"). Just add -${suffix}: ${answer}.`;
    else if (why === 'w') w = `Rule breaker: w NEVER doubles (it teams up with the vowel: "ow"). Just add -${suffix}: ${answer}.`;
    add({ skill: 'double', kind: 'build', base, suffix, answer, op, diff, why: why || 'dbl', crit: !!crit, w,
          prompt: `${base} + ${suffix}` });
  });

  // ---------- RULE 2: drop silent e ----------
  [
    ['make', 'ing', 'making', 'E', 1], ['hope', 'ing', 'hoping', 'E', 1], ['bake', 'er', 'baker', 'E', 1],
    ['ride', 'ing', 'riding', 'E', 1], ['write', 'ing', 'writing', 'E', 2], ['nice', 'est', 'nicest', 'E', 2],
    ['use', 'ing', 'using', 'E', 2], ['close', 'est', 'closest', 'E', 2], ['smile', 'ing', 'smiling', 'E', 2],
    ['love', 'able', 'lovable', 'E', 3, null, false, null, ['loveable']], ['create', 'ive', 'creative', 'E', 3], ['shine', 'y', 'shiny', 'E', 3],
    ['hope', 'ful', 'hopeful', 'K', 3, 'cs'], ['care', 'less', 'careless', 'K', 3, 'cs'],
    ['excite', 'ment', 'excitement', 'K', 3, 'cs'], ['use', 'ful', 'useful', 'K', 3, 'cs'],
    ['safe', 'ty', 'safety', 'K', 3, 'cs'],
    ['manage', 'able', 'manageable', 'K', 4, 'soft', true], ['notice', 'able', 'noticeable', 'K', 4, 'soft', true],
    ['courage', 'ous', 'courageous', 'K', 5, 'soft', true], ['see', 'ing', 'seeing', 'K', 4, 'ee', true],
    ['value', 'able', 'valuable', 'E', 4], ['adore', 'able', 'adorable', 'E', 4], ['imagine', 'ation', 'imagination', 'E', 4],
    ['arrange', 'ment', 'arrangement', 'K', 4, 'cs'], ['replace', 'able', 'replaceable', 'K', 5, 'soft', true],
    ['outrage', 'ous', 'outrageous', 'K', 5, 'soft', true],
    ['true', 'ly', 'truly', 'E', 5, 'tx', true, 'Rule breaker! -ly starts with a consonant, so the e should stay, but truly drops it. Just remember: t-r-u-l-y.'],
    ['argue', 'ment', 'argument', 'E', 5, 'tx', true, 'Rule breaker! -ment starts with a consonant, so the e should stay, but argument drops it. Trick: "I lost my e in an argument."']
  ].forEach(([base, suffix, answer, op, diff, why, crit, wx, alt]) => {
    const sfxV = suffix === 'y' ? '-y acts like a vowel here' : '-' + suffix + ' starts with a vowel';
    let w;
    if (wx) w = wx;
    else if (op === 'E') w = `${base} ends in a silent e and ${sfxV}, so the e vanishes: ${base.slice(0, -1)} + ${suffix} = ${answer}.`;
    else if (why === 'cs') w = `-${suffix} starts with a CONSONANT, so the e stays: ${base} + ${suffix} = ${answer}.`;
    else if (why === 'soft') {
      const cg = base[base.length - 2];
      const snd = cg === 'g' ? 'j' : 's';
      w = `Rule breaker! The e keeps the ${cg} soft (the "${snd}" sound). Drop it and ${cg} + ${suffix[0]} would sound hard. Keep the e: ${answer}.`;
    } else if (why === 'ee') w = `${base} ends in "ee", not a silent e. Both e's make the sound, so keep them: ${answer}.`;
    add({ skill: 'dropE', kind: 'build', base, suffix, answer, op, diff, why: why || 'drop', crit: !!crit, w, alt: alt || [],
          prompt: `${base} + ${suffix}` });
  });

  // ---------- RULE 3: y to i ----------
  [
    ['happy', 'ness', 'happiness', 'I', 1], ['cry', 'ed', 'cried', 'I', 1], ['try', 'ed', 'tried', 'I', 1],
    ['carry', 'ed', 'carried', 'I', 2], ['funny', 'er', 'funnier', 'I', 2], ['lazy', 'ness', 'laziness', 'I', 2],
    ['easy', 'ly', 'easily', 'I', 2], ['angry', 'ly', 'angrily', 'I', 3], ['copy', 'er', 'copier', 'I', 3],
    ['busy', 'ly', 'busily', 'I', 3], ['beauty', 'ful', 'beautiful', 'I', 3], ['deny', 'al', 'denial', 'I', 4],
    ['play', 'ed', 'played', 'Y', 3, 'vy'], ['enjoy', 'ment', 'enjoyment', 'Y', 3, 'vy'],
    ['pay', 'ment', 'payment', 'Y', 3, 'vy'], ['obey', 'ed', 'obeyed', 'Y', 4, 'vy'],
    ['cry', 'ing', 'crying', 'Y', 4, 'ing', true], ['study', 'ing', 'studying', 'Y', 4, 'ing', true],
    ['spy', 'ing', 'spying', 'Y', 4, 'ing', true],
    ['say', 'ed', 'said', 'X', 5, 'irr', true], ['day', 'ly', 'daily', 'X', 5, 'irr', true],
    ['lay', 'ed', 'laid', 'X', 5, 'irr', true], ['pay', 'ed', 'paid', 'X', 5, 'irr', true],
    ['mystery', 'ous', 'mysterious', 'I', 4], ['vary', 'ous', 'various', 'I', 4], ['defy', 'ant', 'defiant', 'I', 4],
    ['pity', 'ful', 'pitiful', 'I', 3], ['necessary', 'ly', 'necessarily', 'I', 5], ['ordinary', 'ly', 'ordinarily', 'I', 5],
    ['employ', 'er', 'employer', 'Y', 4, 'vy'], ['destroy', 'ed', 'destroyed', 'Y', 4, 'vy'],
    ['apply', 'ing', 'applying', 'Y', 4, 'ing', true]
  ].forEach(([base, suffix, answer, op, diff, why, crit]) => {
    const before = base[base.length - 2];
    let w;
    if (op === 'I') w = `${base}: consonant (${before}) + y, so FLIP y to i: ${base.slice(0, -1)}i + ${suffix} = ${answer}.`;
    else if (why === 'vy') w = `${base}: VOWEL (${before}) + y, so the y stays: ${base} + ${suffix} = ${answer}.`;
    else if (why === 'ing') w = `Never flip before -ing, or you'd get "ii" (${base.slice(0, -1)}iing). Keep the y: ${answer}.`;
    else w = `Rule breaker (it is on the Y-FLIP card)! ${base} should keep its y (vowel + y), but this word is irregular: ${base} + ${suffix} = ${answer}. Same family: said, laid, paid, daily.`;
    add({ skill: 'yToI', kind: 'build', base, suffix, answer, op, diff, why: why || 'flip', crit: !!crit, w,
          prompt: `${base} + ${suffix}` });
  });

  // ---------- RULE 5: plurals ----------
  [
    ['box', 'boxes', 'ES', 1, ['boxs', 'boxxes']], ['fox', 'foxes', 'ES', 1, ['foxs', 'foxxes']],
    ['bush', 'bushes', 'ES', 1, ['bushs', 'bushies']], ['lunch', 'lunches', 'ES', 2, ['lunchs', 'lunchies']],
    ['glass', 'glasses', 'ES', 2, ['glasss', 'glases']],
    ['baby', 'babies', 'IES', 2, ['babys', 'babyes']], ['party', 'parties', 'IES', 2, ['partys', 'partyes']],
    ['city', 'cities', 'IES', 2, ['citys', 'cityes']], ['story', 'stories', 'IES', 2, ['storys', 'storyes']],
    ['monkey', 'monkeys', 'S', 3, ['monkies', 'monkeyes']], ['key', 'keys', 'S', 3, ['kies', 'keyes']],
    ['toy', 'toys', 'S', 3, ['toies', 'toyes']],
    ['leaf', 'leaves', 'VES', 3, ['leafs', 'leafes']], ['knife', 'knives', 'VES', 3, ['knifes', 'knifves']],
    ['wolf', 'wolves', 'VES', 3, ['wolfs', 'wolfes']], ['half', 'halves', 'VES', 3, ['halfs', 'halfes']],
    ['shelf', 'shelves', 'VES', 3, ['shelfs', 'shelfes']],
    ['hero', 'heroes', 'OES', 4, ['heros', 'heroe']], ['potato', 'potatoes', 'OES', 4, ['potatos', 'potatoe']],
    ['tomato', 'tomatoes', 'OES', 4, ['tomatos', 'tomatoe']], ['echo', 'echoes', 'OES', 4, ['echos', 'echoe']],
    ['loaf', 'loaves', 'VES', 3, ['loafs', 'loafes']], ['thief', 'thieves', 'VES', 4, ['thiefs', 'theives']],
    ['chimney', 'chimneys', 'S', 4, ['chimnies', 'chimneyes']],
    ['belief', 'beliefs', 'S', 5, ['believes', 'beliefes'], 'belief', true],
    ['woman', 'women', 'IRR', 4, ['womans', 'womens'], 'woman', true], ['ox', 'oxen', 'IRR', 5, ['oxes', 'oxs'], 'ox', true],
    ['cactus', 'cacti', 'IRR', 5, ['cactuss', 'cactis'], 'cactus', true, ['cactuses']],
    ['crisis', 'crises', 'IRR', 5, ['crisises', 'crisiss'], 'crisis', true],
    ['roof', 'roofs', 'S', 5, ['rooves', 'roofes'], 'roof', true], ['chief', 'chiefs', 'S', 5, ['chieves', 'chiefes'], 'chief', true],
    ['piano', 'pianos', 'S', 5, ['pianoes', 'pianose'], 'piano', true],
    ['quiz', 'quizzes', 'X', 5, ['quizes', 'quizs'], 'quiz', true],
    ['mouse', 'mice', 'IRR', 4, ['mouses', 'mices'], 'mouse', true], ['child', 'children', 'IRR', 4, ['childs', 'childrens'], 'child', true],
    ['tooth', 'teeth', 'IRR', 4, ['tooths', 'teeths'], 'tooth', true], ['goose', 'geese', 'IRR', 4, ['gooses', 'geeses'], 'goose', true],
    ['sheep', 'sheep', 'IRR', 5, ['sheeps', 'sheepes'], 'sheep', true]
  ].forEach(([base, answer, op, diff, traps, special, crit, alt]) => {
    const SP = {
      roof: 'Rule breaker! roof just adds -s: roofs (not rooves).',
      chief: 'Rule breaker! chief just adds -s: chiefs (not chieves).',
      piano: 'Music words from Italian (piano, solo, cello) just add -s: pianos.',
      quiz: 'quiz is a 1-1-1 word! Double the z, then -es: quiz + z + es = quizzes.',
      mouse: 'Irregular: the inside changes. One mouse, two mice.',
      child: 'Irregular: one child, two children (add -ren, never -s).',
      tooth: 'Irregular: oo changes to ee. One tooth, two teeth.',
      goose: 'Irregular: oo changes to ee. One goose, two geese.',
      sheep: 'Irregular: sheep does not change at all. One sheep, two sheep.',
      belief: 'Rule breaker! belief just adds -s: beliefs. (believes is a verb: "she believes".)',
      woman: 'Irregular: a changes to e. One woman, two women.',
      ox: 'Irregular: an old plural that adds -en, like children. One ox, two oxen.',
      cactus: 'Latin plural: -us becomes -i. One cactus, two cacti (cactuses also counts).',
      crisis: 'Greek plural: -is becomes -es. One crisis, two crises (like one oasis, two oases).'
    };
    let w;
    if (special) w = SP[special];
    else if (op === 'ES') { const end = base.endsWith('ch') || base.endsWith('sh') ? base.slice(-2) : base.slice(-1);
      w = `${base} ends in ${end} (s, x, z, ch, sh club), so add -es: ${answer}.`; }
    else if (op === 'IES') w = `${base}: consonant (${base[base.length - 2]}) + y, so y → i and add -es: ${answer}.`;
    else if (op === 'S') w = `${base}: VOWEL (${base[base.length - 2]}) + y, so just add -s: ${answer}.`;
    else if (op === 'VES') w = `${base} ends in ${base.endsWith('fe') ? 'fe' : 'f'}: switch to v and add -es: ${answer}.`;
    else if (op === 'OES') w = `Some o-words add -es: ${answer}. Memory trick: "heroes eat potatoes and tomatoes".`;
    add({ skill: 'plural', kind: 'plural', base, suffix: op === 'S' ? 's' : (op === 'IRR' ? '' : 'es'), answer, op, diff,
          why: special || op, crit: !!crit, w, traps, alt: alt || [], prompt: `one ${base}, two ___` });
  });

  // ---------- RULE 4: i before e ----------
  [
    ['chief', 'the leader, the boss', 'ie', 1], ['believe', 'to think something is true', 'ie', 1],
    ['field', 'a big grassy area', 'ie', 1], ['piece', 'a ___ of pizza', 'ie', 1],
    ['friend', 'your buddy', 'ie', 2], ['shriek', 'a high, loud scream', 'ie', 3],
    ['receive', 'to get something', 'c', 2], ['ceiling', 'the top of a room', 'c', 2],
    ['receipt', 'the paper you get when you pay', 'c', 3], ['deceive', 'to trick someone', 'c', 3],
    ['neighbor', 'the person who lives next door', 'ay', 3], ['weigh', 'to check how heavy', 'ay', 3],
    ['eight', 'the number after seven', 'ay', 3],
    ['weird', 'very strange', 'XW', 4, 'WEIRD is weird: it breaks the rule. Trick: "WE are weIRD" → w-e-i-r-d.'],
    ['their', 'belongs to them', 'XW', 4, 'Rule breaker. Trick: "their" hides "heir" (a person who owns things) → t-h-e-i-r.'],
    ['seize', 'to grab suddenly', 'XW', 5, 'Rule breaker. Trick: "SEize the E first" → s-e-i-z-e.'],
    ['either', 'one or the other', 'XW', 4, 'Rule breaker: either (and neither) start with ei.'],
    ['height', 'how tall something is', 'XW', 5, 'Rule breaker: height says "eye" but is spelled ei, like eight + h.'],
    ['science', 'the subject with experiments', 'XW', 5, 'Rule breaker: after c but still ie, because sci·ence has two sounds: "eye" + "uh".'],
    ['ancient', 'very, very old', 'XW', 5, 'Rule breaker: after c but still ie (an·cient). Just remember it.'],
    ['protein', 'found in meat, eggs and beans', 'XW', 5, 'Rule breaker: no c and no "ay" sound, but it is ei: pro·tein.'],
    ['achieve', 'to reach a goal', 'ie', 3], ['mischief', 'playful trouble', 'ie', 4], ['fierce', 'wild and strong', 'ie', 3],
    ['perceive', 'to notice or sense', 'c', 4], ['conceit', 'being too proud of yourself', 'c', 5],
    ['sleigh', 'Santa rides one', 'ay', 4], ['reign', 'the time a king or queen rules', 'ay', 5], ['freight', 'cargo on a train', 'ay', 5],
    ['foreign', 'from another country', 'XW', 5, 'Rule breaker: no c and no "ay", but foreign is ei. Trick: a foreign king has a reign (both are ei + g + n).'],
    ['leisure', 'free time to relax', 'XW', 5, 'Rule breaker: no c and no "ay", but leisure is ei: lei·sure.'],
    ['species', 'a kind of animal', 'XW', 5, 'Rule breaker: right after c but still ie: spe·cies.'],
    ['sufficient', 'enough', 'XW', 5, 'Rule breaker: after c but still ie, because "ci" says "sh": suf·fi·cient.']
  ].forEach(([word, clue, op, diff, wx]) => {
    const a = word.indexOf('ie'), b = word.indexOf('ei');
    const pos = a < 0 ? b : b < 0 ? a : Math.min(a, b);
    const pair = word.substr(pos, 2);
    const swapped = word.slice(0, pos) + pair[1] + pair[0] + word.slice(pos + 2);
    const single = word.slice(0, pos) + 'i' + word.slice(pos + 2);
    let w;
    if (op === 'ie') w = `Normal case: i before e → ${word.slice(0, pos)}-IE-${word.slice(pos + 2)} = ${word}.`;
    else if (op === 'c') w = `Right after c, it flips to e then i → ${word.slice(0, pos)}-EI-${word.slice(pos + 2)} = ${word}.`;
    else if (op === 'ay') w = `It says "ay" (like neighbor and weigh), so e comes first → ${word}.`;
    else w = wx;
    add({ skill: 'ieEi', kind: 'gap', base: word, suffix: '', answer: word, op, diff, why: op, crit: op === 'XW', w, clue,
          gapPos: pos, pair, traps: [swapped, single], prompt: word.slice(0, pos) + '_ _' + word.slice(pos + 2) });
  });

  // ---------- RULE 6: 2-syllable stress ----------
  [
    ['begin', 'ing', 'beginning', 'D', 3, 'be·GIN'], ['forget', 'ing', 'forgetting', 'D', 3, 'for·GET'],
    ['admit', 'ed', 'admitted', 'D', 3, 'ad·MIT'], ['prefer', 'ed', 'preferred', 'D', 4, 'pre·FER'],
    ['occur', 'ed', 'occurred', 'D', 4, 'oc·CUR'], ['control', 'ed', 'controlled', 'D', 4, 'con·TROL'],
    ['regret', 'ed', 'regretted', 'D', 4, 're·GRET'], ['forbid', 'en', 'forbidden', 'D', 4, 'for·BID'],
    ['upset', 'ing', 'upsetting', 'D', 4, 'up·SET'], ['permit', 'ed', 'permitted', 'D', 4, 'per·MIT'],
    ['open', 'ing', 'opening', 'N', 3, 'O·pen'], ['visit', 'ed', 'visited', 'N', 3, 'VIS·it'],
    ['happen', 'ed', 'happened', 'N', 3, 'HAP·pen'], ['enter', 'ing', 'entering', 'N', 3, 'EN·ter'],
    ['limit', 'ed', 'limited', 'N', 4, 'LIM·it'], ['garden', 'er', 'gardener', 'N', 4, 'GAR·den'],
    ['offer', 'ed', 'offered', 'N', 4, 'OF·fer'], ['target', 'ed', 'targeted', 'N', 4, 'TAR·get'],
    ['travel', 'ed', 'traveled', 'N', 4, 'TRAV·el', 'TRAV·el: stress on the FIRST syllable, so no double: traveled. (British spelling "travelled" also counts.)', false, ['travelled']],
    ['commit', 'ment', 'commitment', 'N', 5, 'com·MIT', '-ment starts with a CONSONANT, so never double, even though com·MIT is loud at the end: commitment.', true],
    ['compel', 'ing', 'compelling', 'D', 4, 'com·PEL'], ['omit', 'ed', 'omitted', 'D', 4, 'o·MIT'],
    ['excel', 'ed', 'excelled', 'D', 4, 'ex·CEL'], ['propel', 'er', 'propeller', 'D', 5, 'pro·PEL'], ['refer', 'al', 'referral', 'D', 5, 're·FER'],
    ['budget', 'ed', 'budgeted', 'N', 4, 'BUD·get'], ['orbit', 'ing', 'orbiting', 'N', 4, 'OR·bit'],
    ['cancel', 'ed', 'canceled', 'N', 5, 'CAN·cel', 'CAN·cel: stress on the FIRST syllable, so no double: canceled. (British spelling "cancelled" also counts.)', false, ['cancelled']],
    ['refer', 'ence', 'reference', 'N', 5, 're·FER', 'Rule breaker! -ence pulls the stress to the front: REF·er·ence. Loud at the START now, so no double: reference.', true],
    ['prefer', 'ence', 'preference', 'N', 5, 'pre·FER', 'Rule breaker! -ence pulls the stress to the front: PREF·er·ence. No double: preference.', true],
    ['equip', 'ment', 'equipment', 'N', 5, 'e·QUIP', '-ment starts with a CONSONANT, so never double: equipment.', true],
    ['equip', 'ed', 'equipped', 'D', 5, 'e·QUIP', 'e·QUIP is loud at the end. "qu" works as one consonant, so it ends 1 vowel (i) + 1 consonant (p). Double: equipped.', true]
  ].forEach(([base, suffix, answer, op, diff, stress, wx, crit, alt]) => {
    const last = base[base.length - 1];
    let w = wx;
    if (!w) w = op === 'D'
      ? `${stress}: loud on the LAST syllable, ending 1 vowel + 1 consonant. Double the ${last}: ${answer}.`
      : `${stress}: loud on the FIRST syllable, so no double. Just add -${suffix}: ${answer}.`;
    add({ skill: 'stress', kind: 'build', base, suffix, answer, op, diff, why: op === 'D' ? 'sdbl' : 'snone', crit: !!crit, w, stress,
          alt: alt || [], prompt: `${base} + ${suffix}` });
  });

  // ---------- REVIEW (gap 10 homophones + gap 9 its/it's), boss interleaving ----------
  [
    ['___ backpacks are on the bus.', 'Their', ['There', "They're"], 'Belongs to them → Their.'],
    ['Put the speckled egg over ___.', 'there', ['their', "they're"], 'A place → there (it has "here" inside it).'],
    ['___ going to win the brawl!', "They're", ['Their', 'There'], '"They are going to win" fits → They\'re.'],
    ['The dragon flapped ___ wings.', 'its', ["it's", "its'"], 'Belongs to it → its (no apostrophe, like his and hers).'],
    ['___ time to cast the final spell!', "It's", ['Its', "Its'"], '"It is time" fits → It\'s.'],
    ['The monsters waved ___ tails at the crowd.', 'their', ['there', "they're"], 'The tails belong to them → their.'],
    ['___ are three eggs hidden in the caves.', 'There', ['Their', "They're"], 'Points to a place / tells that something exists → There.'],
    ['The dragon dropped ___ monocle!', 'its', ["it's", "its'"], 'The monocle belongs to it → its. "The dragon dropped it is monocle" makes no sense.'],
    ['___ glowing because it found a gem.', "It's", ['Its', "Its'"], '"It is glowing" fits → It\'s.'],
    ['Is ___ monster faster than mine?', 'your', ["you're", 'youre'], 'The monster belongs to you → your. "Is you are monster" makes no sense.'],
    ['___ going to love this spell!', "You're", ['Your', 'Youre'], '"You are going to love it" fits → You\'re.'],
    ['I have ___ many gems to count!', 'too', ['to', 'two'], 'too = too much / also. Extra o, extra much!'],
    ['Mr. Mudabbir owns ___ grumpy monsters.', 'two', ['to', 'too'], 'two = the number 2 (think "twin").'],
    ['We marched ___ the dragon\'s library.', 'to', ['too', 'two'], 'to = toward a place.']
  ].forEach(([prompt, answer, traps, w]) => {
    add({ skill: 'review', kind: 'choice', base: '', suffix: '', answer, op: 'HOM', diff: 4, why: 'hom', crit: false, w, traps, prompt });
  });

  // ---------- self-check: re-derive every answer from its op ----------
  function derive(it) {
    const b = it.base, s = it.suffix;
    switch (it.skill) {
      case 'double': case 'stress':
        return it.op === 'D' ? b + b[b.length - 1] + s : b + s;
      case 'dropE':
        return it.op === 'E' ? b.slice(0, -1) + s : b + s;
      case 'yToI':
        return it.op === 'I' ? b.slice(0, -1) + 'i' + s : it.op === 'Y' ? b + s : null;
      case 'plural':
        if (it.op === 'ES' || it.op === 'OES') return b + 'es';
        if (it.op === 'IES') return b.slice(0, -1) + 'ies';
        if (it.op === 'S') return b + 's';
        if (it.op === 'VES') return (b.endsWith('fe') ? b.slice(0, -2) : b.slice(0, -1)) + 'ves';
        return null;
      case 'ieEi': return b;
      default: return null;
    }
  }
  const problems = [];
  const seen = new Set();
  items.forEach(it => {
    const d = derive(it);
    if (d !== null && d !== it.answer) problems.push(it.id + ' ' + it.prompt + ': ' + d + ' != ' + it.answer);
    (it.traps || []).forEach(t => { if (t.toLowerCase() === it.answer.toLowerCase()) problems.push(it.id + ' trap equals answer'); });
    const key = it.skill + ':' + it.prompt;
    if (seen.has(key)) problems.push('duplicate ' + key);
    seen.add(key);
    if (!it.w) problems.push(it.id + ' missing why');
  });

  window.SB_RULES = RULES;
  window.SB_ITEMS = items;
  window.SB_BANK_PROBLEMS = problems;
})();
