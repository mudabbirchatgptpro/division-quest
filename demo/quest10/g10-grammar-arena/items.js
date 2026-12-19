// Grammar Arena item bank. Usage items (gap 10) are hand-authored and double-checked.
// Boss review items from gaps 1-9: math items are COMPUTED below, never typed by hand.

export const RULES = {
  SVA: {
    short: 'Agreement', icon: '🧱', champ: 'Agreement Golem',
    title: 'Skip the Interrupter',
    text: 'Cross out the phrase stuck between the subject and the verb (<i>of crayons</i>, <i>in the yard</i>, <i>along with...</i>). Match the verb to the REAL subject: one → <b>is / has / runs</b>, many → <b>are / have / run</b>. <i>Each, one, every one, everybody, neither</i> = ONE.',
    steps: [
      ['The box <span>of crayons</span> <span class="blank">is / are</span> on the desk.', 'Is it "is" or "are"? Solve it like a champion.'],
      ['The box <span class="x">of crayons</span> <span class="blank">is / are</span> on the desk.', 'Step 1: Cross out the interrupter "of crayons".'],
      ['The <span class="hl">box</span> <span class="x">of crayons</span> <span class="blank">is / are</span> on the desk.', 'Step 2: Find the REAL subject: box. That is ONE box.'],
      ['The <span class="hl">box</span> <span class="x">of crayons</span> <span class="ok">is</span> on the desk.', 'Step 3: One thing → is. ✔ The box of crayons IS on the desk.']
    ]
  },
  PRON: {
    short: 'I vs Me', icon: '👻', champ: 'Pronoun Phantom',
    title: 'Pronoun Power: I or Me?',
    text: 'Doing the action → <b>I, he, she, we, they</b>. Receiving it, or after <i>between / with / to / for / by</i> → <b>me, him, her, us, them</b>. Trick: <b>cover up the other person</b> and listen.',
    steps: [
      ['Mom took Rolf and <span class="blank">I / me</span> to the park.', 'I or me? Use the cover-up trick.'],
      ['Mom took <span class="cover">Rolf and</span> <span class="blank">I / me</span> to the park.', 'Step 1: Cover up "Rolf and".'],
      ['Mom took <span class="bad">I</span> to the park?', 'Step 2: Try "I". "Mom took I"... sounds wrong!'],
      ['Mom took Rolf and <span class="ok">me</span> to the park.', 'Step 3: "Mom took me" ✔ So it is Rolf and ME.'],
      ['Between you and <span class="ok">me</span>, Rolf is the real boss.', 'Bonus: after between / with / to / for → me. Never "between you and I".']
    ]
  },
  IRR: {
    short: 'Irregular Past', icon: '⏳', champ: 'Chrono Knight',
    title: 'Irregular Past: No -ed!',
    text: 'Some verbs CHANGE instead of adding -ed: <b>bring → brought</b>, <b>swim → swam</b>, <b>catch → caught</b>, <b>lie (rest) → lay</b>. After <i>has / have / had</i> use the 3rd form: <b>has swum, had lain, have gone, have seen</b>.',
    steps: [
      ['Yesterday I <span class="blank">(bring)</span> my lunch.', 'What is the past of "bring"?'],
      ['Yesterday I <span class="bad">bringed</span> my lunch.', 'Trap 1: adding -ed. Irregular verbs never do that.'],
      ['Yesterday I <span class="bad">brang</span> my lunch.', 'Trap 2: "brang" rhymes with "sang", but it is not a word.'],
      ['Yesterday I <span class="ok">brought</span> my lunch.', '✔ bring → brought → (have) brought'],
      ['I have <span class="ok">swum</span> here before.', 'With has / have / had use the 3rd form: swim → swam → have SWUM.']
    ]
  },
  TENSE: {
    short: 'Tense Lock', icon: '🕰️', champ: 'Chrono Knight',
    title: 'Stay in Your Time Zone',
    text: 'Keep every verb in the SAME time: all past or all present. Find the time clue (<i>yesterday, every day, last week</i>). Switch only when the time really changes (<i>yesterday... tomorrow</i>).',
    steps: [
      ['<span class="hl">Yesterday</span> Rolf jumped on the table and knocks over the milk.', 'Step 1: Find the time clue. Yesterday = PAST.'],
      ['Yesterday Rolf <span class="ok">jumped</span> on the table and <span class="bad">knocks</span> over the milk.', 'Step 2: Check every verb. jumped ✔ past. knocks ✗ present.'],
      ['Yesterday Rolf jumped on the table and <span class="ok">knocked</span> over the milk.', 'Step 3: Match the time → knocked. Locked in the past!'],
      ['Today I <span class="hl">forgot</span> my key, so tomorrow I <span class="ok">will bring</span> it.', 'Switch ONLY when the time really changes (today → tomorrow).']
    ]
  },
  NEG: {
    short: 'One No', icon: '🚫', champ: 'Echo Twins',
    title: 'One "No" Is Enough',
    text: 'Use only ONE no-word per idea: <b>not (n\'t), no, never, nothing, nobody, none, nowhere, hardly, barely</b>. Two no-words cancel out. Swap the second one: no → <b>any</b>, never → <b>ever</b>, nothing → <b>anything</b>.',
    steps: [
      ['I <span class="hl">don\'t</span> want <span class="hl">no</span> broccoli.', 'Count the no-words: don\'t (1) + no (2). Two cancel out!'],
      ['I don\'t want <span class="bad">no</span> broccoli.', 'Keep ONE. Swap the second for an "any" word.'],
      ['I don\'t want <span class="ok">any</span> broccoli.', '✔ One no-word. (Or: I want no broccoli.)'],
      ['no → any · never → ever · nothing → anything · nobody → anybody', 'Your swap list. Hardly and barely count as no-words too!']
    ]
  },
  HOMO: {
    short: 'Sound-Alikes', icon: '🔊', champ: 'Echo Twins',
    title: 'Sound-Alike Showdown',
    text: '<b>their</b> = belongs to them · <b>there</b> = a place · <b>they\'re</b> = they are. <b>its</b> = belongs to it · <b>it\'s</b> = it is. Same for <b>your / you\'re</b>, <b>whose / who\'s</b>. Test: if "they are / it is / you are" fits, use the apostrophe.',
    steps: [
      ['<span class="blank">Their / There / They\'re</span> cat lost <span class="blank">its / it\'s</span> toy.', 'Two sound-alikes. Test each one.'],
      ['<span class="bad">They are</span> cat? <span class="bad">Over there</span> cat?', 'Step 1: "They are cat"? No. A place? No.'],
      ['<span class="ok">Their</span> cat lost <span class="blank">its / it\'s</span> toy.', 'The cat belongs to them → Their.'],
      ['Their cat lost <span class="ok">its</span> toy.', '"It is toy"? No. Belongs to it → its (no apostrophe!).']
    ]
  },
  // Boss files: review rules from the other nine gaps (shown when the boss uses them)
  DEC: { short: 'Decimals', icon: '🔢', boss: true, title: 'Decimal × Decimal', text: 'Estimate first. Multiply like whole numbers, then COUNT decimal places in BOTH factors and give the answer that many places. 0.3 × 0.2 = 0.06.' },
  DIV: { short: 'Division', icon: '➗', boss: true, title: '2-Digit Division', text: 'If the divisor does not fit after you bring a digit down, write a 0 in the quotient. Check: quotient × divisor + remainder = dividend. Read the question to decide what the remainder means.' },
  FRAC: { short: 'Fractions', icon: '🍕', boss: true, title: 'Fractions', text: 'Bigger numbers do not mean a bigger fraction: compare with a common denominator. To add or subtract, rename to a common denominator first. "Of" means multiply.' },
  PAT: { short: 'Patterns', icon: '🌀', boss: true, title: 'Patterns', text: 'Nth term = first term + (n − 1) × the jump. For tables, find ONE rule that works for every row, then use it.' },
  WORD: { short: 'Word Problems', icon: '📏', boss: true, title: 'Multi-Step + Units', text: 'Convert to the same unit first (1 m = 100 cm, 1 kg = 1000 g, 1 gal = 16 cups). Then do the steps one at a time and label each answer.' },
  SENT: { short: 'Sentence Build', icon: '🔗', boss: true, title: 'Sentence Structure', text: 'Compound = two sentences + comma + FANBOYS. Complex = a "because / although / when" part. Starting with that part? Put a comma after it. Two sentences with only a comma = comma splice.' },
  YOU: { short: 'Hidden You', icon: '🫵', boss: true, title: 'Commands Hide "You"', text: 'A command (imperative) has a hidden subject: (You). "Sit down." = (You) sit down. A fragment is not a complete thought.' },
  SPELL: { short: 'Spelling Rules', icon: '✏️', boss: true, title: 'Spelling Rules', text: '1-1-1 words double (hop → hopping). Drop silent e before a vowel suffix (hope → hoping). Consonant + y → i (happy → happiness). Stressed last syllable doubles (begin → beginning).' },
  CAPS: { short: 'Caps + Commas', icon: '🔠', boss: true, title: 'Capitals + Punctuation', text: 'Names and titles get capitals; seasons and plain directions do not. "Mom" as a name, "my mom" lowercase. Commas go inside quotation marks and around the year in a date.' }
};

export const CORE_RULES = ['SVA', 'PRON', 'IRR', 'TENSE', 'NEG', 'HOMO'];

const C = (id, skill, d, prompt, choices, answer, trap) => ({ id, skill, d, type: 'choice', prompt, choices, answer, trap });
const T = (id, skill, d, prompt, answer, trap, alt) => ({ id, skill, d, type: 'type', prompt, answer, trap, alt: alt || [] });
const S = (id, skill, d, prompt, answer, fixWord, trap) => ({ id, skill, d, type: 'spot', prompt, answer, fixWord, trap });

export const USAGE = [
  // ---------- Subject-verb agreement with interrupters ----------
  C('sva1', 'SVA', 2, 'The bag of apples ___ on the counter.', ['is', 'are'], 'is', '"Apples" is inside the interrupter "of apples". The real subject is "bag": ONE bag → is.'),
  C('sva2', 'SVA', 2, 'The dogs in the yard ___ barking at Rolf.', ['is', 'are'], 'are', '"Yard" is inside the interrupter "in the yard". The real subject is "dogs": MANY → are.'),
  C('sva3', 'SVA', 3, 'One of my friends ___ a pet lizard.', ['has', 'have'], 'has', 'The subject is "One", not "friends". "Of my friends" is the interrupter. One → has.'),
  C('sva4', 'SVA', 3, "The students in Mr. Mudabbir's class ___ ready for the quiz.", ['is', 'are'], 'are', '"Class" is inside the interrupter. The subject is "students": MANY → are.'),
  C('sva5', 'SVA', 3, 'The leader of the wolves ___ howling at the moon.', ['was', 'were'], 'was', '"Wolves" is inside "of the wolves". The subject is ONE leader → was.'),
  T('sva6', 'SVA', 3, 'The list of chores (sit) ___ on the fridge.', 'sits', 'Cross out "of chores". ONE list → add -s: sits.'),
  C('sva7', 'SVA', 4, 'Each of the players ___ a water bottle.', ['carries', 'carry'], 'carries', '"Each" means each ONE. "Of the players" is the interrupter → carries.'),
  C('sva8', 'SVA', 4, 'The cookies on the plate next to the oven ___ still warm.', ['is', 'are'], 'are', 'Two interrupters in a row: "on the plate" and "next to the oven". The subject is "cookies": MANY → are.'),
  C('sva9', 'SVA', 4, 'The cat, along with her three kittens, ___ asleep on the couch.', ['is', 'are'], 'is', '"Along with her three kittens" is an interrupter. It does NOT add to the subject. ONE cat → is.'),
  T('sva10', 'SVA', 4, 'The keys to the old shed (hang) ___ by the door.', 'hang', 'Cross out "to the old shed". MANY keys → no -s: hang.'),
  T('sva11', 'SVA', 4, 'Every one of the cupcakes (look) ___ delicious.', 'looks', '"Every one" is ONE. Cross out "of the cupcakes": every one looks.'),
  S('sva12', 'SVA', 4, 'The pile of video games are under my bed.', 'are', 'is', 'The subject is "pile" (ONE pile). "Of video games" is the interrupter → is.'),
  C('sva13', 'SVA', 5, 'Neither of the answers ___ correct.', ['is', 'are'], 'is', '"Neither" means not either ONE. Cross out "of the answers": neither is.'),
  S('sva14', 'SVA', 5, 'The members of the soccer team was proud of their trophy.', 'was', 'were', '"Team" is inside the interrupter. The subject is "members": MANY → were.'),
  S('sva15', 'SVA', 5, 'A bowl of noodles with extra peppers taste amazing.', 'taste', 'tastes', 'Two interrupters: "of noodles" and "with extra peppers". ONE bowl → tastes.'),
  C('sva16', 'SVA', 5, 'Everybody in the stands ___ cheering for the champion.', ['is', 'are'], 'is', '"Everybody" counts as ONE (every-BODY). "In the stands" is the interrupter → is.'),

  // ---------- Pronoun case ----------
  C('pr1', 'PRON', 2, 'Rolf and ___ played in the snow.', ['I', 'me'], 'I', 'Cover "Rolf and": "me played"? No. The pronoun is DOING the action → I.'),
  C('pr2', 'PRON', 2, 'Mom gave cookies to Ava and ___.', ['I', 'me'], 'me', 'Cover "Ava and": "gave cookies to I"? No. After "to" → me.'),
  C('pr3', 'PRON', 3, 'Between you and ___, this level is easy.', ['I', 'me'], 'me', '"Between" takes me / him / her / us / them. "Between you and I" is a famous mistake.'),
  C('pr4', 'PRON', 3, '___ and his brother built a snow fort.', ['Him', 'He'], 'He', 'Cover "and his brother": "Him built a snow fort"? No. The doer → He.'),
  C('pr5', 'PRON', 3, 'The coach picked Maya and ___ for the team.', ['she', 'her'], 'her', 'Cover "Maya and": "The coach picked she"? No. Being picked → her.'),
  T('pr6', 'PRON', 3, 'Type I or me: Dad drove Rolf and ___ to the vet.', 'me', 'Cover "Rolf and": "Dad drove me". Being driven → me.'),
  C('pr7', 'PRON', 4, 'Mr. Mudabbir sat between Parker and ___.', ['I', 'me'], 'me', 'After "between" always use the object form: between Parker and me.'),
  C('pr8', 'PRON', 4, '___ gamers never give up.', ['We', 'Us'], 'We', 'Cover "gamers": "Us never give up"? No. "We never give up." The doers → We.'),
  C('pr9', 'PRON', 4, 'The prize was shared by ___ and the twins.', ['they', 'them'], 'them', 'After "by" use the object form. Cover "and the twins": shared by them.'),
  C('pr10', 'PRON', 4, 'Grandma made pancakes for my sister and ___.', ['I', 'me', 'myself'], 'me', 'After "for" → me. "Myself" only works when "I" is already in the sentence (I did it myself).'),
  T('pr11', 'PRON', 4, 'Type he or him: Ms. Lee and ___ graded the tests.', 'he', 'Cover "Ms. Lee and": "he graded the tests". The doer → he.'),
  { ...S('pr12', 'PRON', 4, 'Me and Rolf watched the storm from the window.', 'Me', 'I', '"Me watched the storm"? No. Doers need I, and you put yourself last: Rolf and I.'), fix: '<b>Rolf and I</b> watched the storm from the window.' },
  S('pr13', 'PRON', 5, 'The secret stays between you and I.', 'I', 'me', '"Between" takes the object form: between you and me.'),
  S('pr14', 'PRON', 5, 'Coach told Jordan and he to grab the cones.', 'he', 'him', 'Cover "Jordan and": "Coach told he"? No. Being told → him.'),
  C('pr15', 'PRON', 5, 'Will you come to the arena with Rolf and ___?', ['I', 'me'], 'me', 'After "with" → me. Cover "Rolf and": "come with me".'),

  // ---------- Irregular past ----------
  T('ir1', 'IRR', 2, 'Yesterday Parker (bring) ___ his lunch.', 'brought', 'bring → brought. "Bringed" and "brang" are not words.'),
  T('ir2', 'IRR', 2, 'Last summer we (swim) ___ in the lake.', 'swam', 'swim → swam (past) → swum (after has / have / had).'),
  T('ir3', 'IRR', 3, 'Rolf (catch) ___ a moth last night.', 'caught', 'catch → caught. No -ed on this one.'),
  T('ir4', 'IRR', 3, 'The pond (freeze) ___ overnight.', 'froze', 'freeze → froze → frozen. Past with no helper → froze.'),
  T('ir5', 'IRR', 3, 'Ms. Ortiz (teach) ___ us long division.', 'taught', 'teach → taught (like catch → caught).'),
  C('ir6', 'IRR', 3, 'He ___ the ball over the fence.', ['throwed', 'threw', 'thrown'], 'threw', '"Thrown" needs a helper (has thrown). Alone, the past is threw.'),
  C('ir7', 'IRR', 3, 'Last night I ___ about the boss battle.', ['thinked', 'thought', 'thunk'], 'thought', 'think → thought. "Thinked" and "thunk" are traps.'),
  T('ir8', 'IRR', 4, 'I have (see) ___ that movie three times.', 'seen', 'After have / has / had use the 3rd form: see → saw → seen. "Have saw" is the trap.'),
  C('ir9', 'IRR', 4, 'We have ___ to that arena before.', ['went', 'gone', 'goed'], 'gone', 'After "have" use the 3rd form: go → went → gone.'),
  T('ir10', 'IRR', 4, 'She has (write) ___ two stories this week.', 'written', 'write → wrote → written. After "has" → written.'),
  S('ir11', 'IRR', 4, 'I brang my skateboard to school yesterday.', 'brang', 'brought', 'bring → brought. "Brang" is not a word.'),
  T('ir12', 'IRR', 5, 'The dog had (lie) ___ in the sun all afternoon.', 'lain', 'lie (to rest) → lay → lain. After "had" → lain. ("Laid" belongs to LAY, to put something down.)'),
  C('ir13', 'IRR', 5, 'Rolf ___ down on my homework and fell asleep.', ['laid', 'lay', 'lied'], 'lay', 'lie (rest) → LAY. "Laid" is the past of LAY (to put something down). "Lied" means told a fib.'),
  C('ir14', 'IRR', 5, 'By noon, the team had ___ all the water.', ['drank', 'drunk', 'drinked'], 'drunk', 'drink → drank → drunk. After "had" → drunk.'),
  S('ir15', 'IRR', 5, 'Parker has swam across the pool twice.', 'swam', 'swum', 'After "has" use the 3rd form: swim → swam → swum.'),

  // ---------- Tense consistency ----------
  C('te1', 'TENSE', 2, 'Parker opened the chest and ___ a gold gem.', ['finds', 'found'], 'found', '"Opened" is past, so stay in the past: found.'),
  C('te2', 'TENSE', 3, 'Rolf jumps onto the table and ___ the milk.', ['spilled', 'spills'], 'spills', '"Jumps" is present. Stay in the present: spills.'),
  C('te3', 'TENSE', 3, 'We ran to the bus, but it ___ already left.', ['has', 'had'], 'had', '"Ran" is past. Something that happened even earlier gets "had": it had already left.'),
  S('te4', 'TENSE', 3, 'Yesterday she grabbed her bag and runs out the door.', 'runs', 'ran', '"Yesterday" and "grabbed" are past, so "runs" must be ran.'),
  C('te5', 'TENSE', 4, 'The crowd cheered when the champion ___ into the arena.', ['walks', 'walked'], 'walked', '"Cheered" is past. Match it: walked.'),
  C('te6', 'TENSE', 4, 'Every morning, Dad makes coffee and ___ the news.', ['checks', 'checked'], 'checks', '"Every morning" + "makes" = a present habit. Stay present: checks.'),
  T('te7', 'TENSE', 4, 'When the bell rang, everyone (rush) ___ outside.', 'rushed', '"Rang" is past. Match it: rushed.'),
  T('te8', 'TENSE', 4, 'Every Saturday, Mom (wake) ___ up early and jogs.', 'wakes', '"Every Saturday" and "jogs" are present. Match it: wakes.'),
  S('te9', 'TENSE', 4, 'Last night the wizard waved his staff, and the dragon disappears.', 'disappears', 'disappeared', '"Last night" + "waved" = past. "Disappears" must be disappeared.'),
  C('te10', 'TENSE', 5, 'Yesterday I lost my key, so tomorrow I ___ a new one.', ['bought', 'will buy'], 'will buy', 'This is the one time to switch: the time really changes to "tomorrow" → will buy.'),
  S('te11', 'TENSE', 5, 'Last week Rolf climbs the curtains and knocked over a plant.', 'climbs', 'climbed', '"Last week" + "knocked" = past. "Climbs" must be climbed.'),
  C('te12', 'TENSE', 5, 'Parker was reading when the lights suddenly ___ out.', ['go', 'went', 'goes'], 'went', '"Was reading" is past. Match it: went.'),

  // ---------- Double negatives ----------
  C('ng1', 'NEG', 2, "I don't have ___ homework tonight.", ['no', 'any'], 'any', '"Don\'t" is already a no-word. A second "no" cancels it out → any.'),
  C('ng2', 'NEG', 3, "There isn't ___ left in the cookie jar.", ['nothing', 'anything'], 'anything', '"Isn\'t" is the no-word. Swap nothing → anything.'),
  C('ng3', 'NEG', 3, 'Nobody ___ seen my lost sword.', ['has never', 'has ever'], 'has ever', '"Nobody" is the no-word. Swap never → ever.'),
  S('ng4', 'NEG', 3, "I don't want no broccoli.", 'no', 'any', '"Don\'t" + "no" = two no-words. Swap no → any.'),
  C('ng5', 'NEG', 4, 'I ___ hear you over the crowd.', ["can't hardly", 'can hardly'], 'can hardly', '"Hardly" is already a no-word. "Can\'t hardly" doubles it.'),
  C('ng6', 'NEG', 4, "We couldn't find the key ___.", ['nowhere', 'anywhere'], 'anywhere', '"Couldn\'t" is the no-word. Swap nowhere → anywhere.'),
  S('ng7', 'NEG', 4, 'Nobody never tells me anything.', 'never', 'ever', '"Nobody" + "never" = two no-words. Swap never → ever.'),
  T('ng8', 'NEG', 4, "Type ONE word so there is only one no-word: She doesn't have ___ time.", 'any', '"Doesn\'t" is the no-word, so the blank needs an "any" word: any.'),
  S('ng9', 'NEG', 5, "The champion wasn't scared of nothing.", 'nothing', 'anything', '"Wasn\'t" + "nothing" = two no-words. Swap nothing → anything.'),
  S('ng10', 'NEG', 5, "Parker couldn't barely lift the giant trophy.", "couldn't", 'could', '"Barely" is a no-word too! "Couldn\'t barely" doubles it → could barely.'),
  C('ng11', 'NEG', 5, 'Which sentence is correct?', ["We don't need nothing.", 'We need nothing.', "We don't never need anything."], 'We need nothing.', 'Only one no-word allowed. "We need nothing." has just one.'),
  C('ng12', 'NEG', 4, 'Which sentence is correct?', ["I haven't got none.", "I haven't got any.", "I ain't got none."], "I haven't got any.", '"Haven\'t" is the no-word, so the second one must be "any".'),

  // ---------- Homophones ----------
  C('ho1', 'HOMO', 2, '___ going to the arena tonight.', ['Their', 'There', "They're"], "They're", 'Test it: "They are going" works → they\'re.'),
  C('ho2', 'HOMO', 2, 'The players grabbed ___ helmets.', ['their', 'there', "they're"], 'their', 'The helmets belong to them → their.'),
  C('ho3', 'HOMO', 3, 'Put the trophy over ___.', ['their', 'there', "they're"], 'there', '"Over there" is a place → there (it has "here" inside it).'),
  C('ho4', 'HOMO', 3, 'The cat licked ___ paw.', ['its', "it's"], 'its', '"Licked it is paw"? No. Belongs to it → its (no apostrophe).'),
  C('ho5', 'HOMO', 3, '___ raining in the arena!', ['Its', "It's"], "It's", '"It is raining" works → it\'s.'),
  C('ho6', 'HOMO', 3, '___ the best gamer I know.', ['Your', "You're"], "You're", '"You are the best gamer" works → you\'re.'),
  C('ho7', 'HOMO', 4, 'This boss is ___ hard for me.', ['to', 'too', 'two'], 'too', 'too = also or MORE than enough (too hard). to = toward. two = 2.'),
  C('ho8', 'HOMO', 4, 'We walked ___ the snack stand.', ['to', 'too', 'two'], 'to', '"To" points toward a place. "Too" means also / too much.'),
  S('ho9', 'HOMO', 4, 'The team lost there map in the forest.', 'there', 'their', 'The map belongs to them → their.'),
  S('ho10', 'HOMO', 4, 'Its time for the final round.', 'Its', "It's", '"It is time" works → It\'s.'),
  C('ho11', 'HOMO', 4, '___ backpack is this?', ["Who's", 'Whose'], 'Whose', '"Who is backpack"? No. Belongs to someone → whose.'),
  T('ho12', 'HOMO', 4, "Type their, there, or they're: ___ is a hidden room somewhere.", 'There', '"There is" points to something existing (a place word) → There.'),
  S('ho13', 'HOMO', 5, 'Your going to love this level.', 'Your', "You're", '"You are going" works → You\'re.'),
  S('ho14', 'HOMO', 5, "The dragon flapped it's wings.", "it's", 'its', '"Flapped it is wings"? No. Belongs to it → its.'),
  T('ho15', 'HOMO', 5, "Type its or it's: The arena lost ___ power for a second.", 'its', '"Lost it is power"? No. Belongs to it → its.'),
  C('ho16', 'HOMO', 5, 'Rolf thinks ___ in charge of the house.', ["he's", 'his'], "he's", '"Rolf thinks he is in charge" works → he\'s.')
];

// ---------------- Boss review items from gaps 1-9 (math computed) ----------------
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a, b) => (a * b) / gcd(a, b);

export function decMul(a, b) {
  const da = (a.split('.')[1] || '').length, db = (b.split('.')[1] || '').length;
  const ia = parseInt(a.replace('.', ''), 10), ib = parseInt(b.replace('.', ''), 10);
  const p = ia * ib, places = da + db;
  let s = String(p).padStart(places + 1, '0');
  let out = places ? s.slice(0, s.length - places) + '.' + s.slice(-places) : s;
  if (out.includes('.')) out = out.replace(/0+$/, '').replace(/\.$/, '');
  return { ans: out, da, db, ia, ib, p, places };
}

function fracStr(n, d) { const g = gcd(n, d); return `${n / g}/${d / g}`; }

export function buildBossBank() {
  const B = [];
  // Gap 1: decimal x decimal
  [['0.3', '0.2'], ['0.04', '0.6'], ['1.5', '0.08'], ['0.25', '0.4'], ['36', '0.01']].forEach(([a, b], i) => {
    const r = decMul(a, b);
    B.push({ id: 'dec' + (i + 1), skill: 'DEC', d: 5, type: 'type', num: true, prompt: `${a} × ${b} = ?`, answer: r.ans,
      trap: `Count decimal places in BOTH factors: ${a} has ${r.da}, ${b} has ${r.db}, so the answer has ${r.places}. ${r.ia} × ${r.ib} = ${r.p} → ${r.ans}.`,
      fix: `${a} × ${b} = <b>${r.ans}</b>` });
  });
  // Gap 2: long division with 2-digit divisors (quotient zeros) + remainder meaning
  [[6180, 30], [7245, 35], [8160, 40]].forEach(([n, d], i) => {
    const q = n / d; if (q !== Math.floor(q)) throw new Error('bad division item');
    B.push({ id: 'div' + (i + 1), skill: 'DIV', d: 5, type: 'type', num: true, prompt: `${n.toLocaleString('en-US')} ÷ ${d} = ?`, answer: String(q),
      trap: `Watch the zero: when ${d} does not fit after you bring a digit down, write 0 in the quotient. Check: ${q} × ${d} = ${(q * d).toLocaleString('en-US')} ✔`,
      fix: `${n.toLocaleString('en-US')} ÷ ${d} = <b>${q}</b>` });
  });
  {
    const n = 130, d = 24, full = Math.floor(n / d), rem = n % d, up = Math.ceil(n / d);
    B.push({ id: 'div4', skill: 'DIV', d: 5, type: 'type', num: true, prompt: `${n} fans ride buses that hold ${d} fans each. How many buses so EVERY fan gets a ride?`, answer: String(up),
      trap: `${n} ÷ ${d} = ${full} R${rem}. Those ${rem} leftover fans still need a bus, so round UP: ${up}.`, fix: `<b>${up}</b> buses` });
    B.push({ id: 'div5', skill: 'DIV', d: 5, type: 'type', num: true, prompt: `${n} cookies go into boxes of ${d}. How many boxes are completely FULL?`, answer: String(full),
      trap: `${n} ÷ ${d} = ${full} R${rem}. Only ${full} boxes are full; the ${rem} extra cookies do not fill a box, so drop the remainder.`, fix: `<b>${full}</b> full boxes` });
  }
  // Gap 3: fractions
  [[5, 8, 3, 4], [7, 10, 2, 3]].forEach(([a, b, c, d], i) => {
    const L = lcm(b, d), A = a * L / b, Cc = c * L / d;
    const ans = A > Cc ? `${a}/${b}` : A < Cc ? `${c}/${d}` : 'They are equal';
    B.push({ id: 'frc' + (i + 1), skill: 'FRAC', d: 5, type: 'choice', prompt: `Which fraction is GREATER: ${a}/${b} or ${c}/${d}?`, choices: [`${a}/${b}`, `${c}/${d}`, 'They are equal'], answer: ans,
      trap: `Bigger numbers do not mean a bigger fraction. Common denominator ${L}: ${a}/${b} = ${A}/${L} and ${c}/${d} = ${Cc}/${L}.`, fix: `<b>${ans}</b> is greater` });
  });
  [[1, 3, 1, 4, '+'], [2, 3, 1, 4, '−']].forEach(([a, b, c, d, op], i) => {
    const L = lcm(b, d), A = a * L / b, Cc = c * L / d, N = op === '+' ? A + Cc : A - Cc;
    const ans = fracStr(N, L);
    B.push({ id: 'frc' + (i + 3), skill: 'FRAC', d: 5, type: 'type', frac: true, prompt: `${a}/${b} ${op} ${c}/${d} = ?  (type it like 7/12)`, answer: ans,
      trap: `Never ${op === '+' ? 'add' : 'subtract'} the bottoms. Rename to ${L}ths first: ${A}/${L} ${op} ${Cc}/${L} = ${N}/${L}.`, fix: `${a}/${b} ${op} ${c}/${d} = <b>${ans}</b>` });
  });
  [[3, 5, 40], [5, 8, 64]].forEach(([a, b, n], i) => {
    const ans = n / b * a;
    B.push({ id: 'frc' + (i + 5), skill: 'FRAC', d: 5, type: 'type', num: true, prompt: `What is ${a}/${b} of ${n}?`, answer: String(ans),
      trap: `"Of" means multiply: ${n} ÷ ${b} = ${n / b}, then × ${a} = ${ans}.`, fix: `${a}/${b} of ${n} = <b>${ans}</b>` });
  });
  // Gap 4: patterns
  [[4, 6, 50], [7, 5, 100]].forEach(([s, k, n], i) => {
    const ans = s + (n - 1) * k;
    B.push({ id: 'pat' + (i + 1), skill: 'PAT', d: 5, type: 'type', num: true, prompt: `A pattern starts at ${s} and adds ${k} each time. What is the ${n}th term?`, answer: String(ans),
      trap: `The 1st term has 0 jumps, so the ${n}th has ${n - 1} jumps: ${s} + ${n - 1} × ${k} = ${ans}. (Not ${n} × ${k}!)`, fix: `${n}th term = <b>${ans}</b>` });
  });
  {
    const f = x => 3 * x + 1; const rows = [2, 3, 4].map(x => `${x} → ${f(x)}`).join(', ');
    B.push({ id: 'pat3', skill: 'PAT', d: 5, type: 'type', num: true, prompt: `In → Out: ${rows}. What comes out when 10 goes in?`, answer: String(f(10)),
      trap: `"Add 3" only works going down the Out column. The rule for EVERY row is × 3 + 1: 10 × 3 + 1 = ${f(10)}.`, fix: `10 → <b>${f(10)}</b>` });
    const A = [0, 1, 2, 3].map(i => i * 3), Bp = [0, 1, 2, 3].map(i => i * 9);
    const ratio = Bp[1] / A[1];
    B.push({ id: 'pat4', skill: 'PAT', d: 5, type: 'choice', prompt: `Pattern A: ${A.join(', ')}...  Pattern B: ${Bp.join(', ')}...  How does each B term compare to its A term?`,
      choices: [`B is always ${ratio} times A`, `B is always 6 more than A`, `B is always 9 times A`], answer: `B is always ${ratio} times A`,
      trap: `Check every pair: ${A.slice(1).map((a, i) => `${a} → ${Bp[i + 1]}`).join(', ')}. The gap grows, so it is not "+6". Each B = A × ${ratio}.`, fix: `<b>B = ${ratio} × A</b>` });
  }
  // Gap 5: multi-step + conversions
  { const m = 3, piece = 25, ans = m * 100 / piece;
    B.push({ id: 'wrd1', skill: 'WORD', d: 5, type: 'type', num: true, prompt: `A ribbon is ${m} meters long. How many ${piece} cm pieces can you cut?`, answer: String(ans),
      trap: `Convert first: ${m} m = ${m * 100} cm. Then ${m * 100} ÷ ${piece} = ${ans}.`, fix: `<b>${ans}</b> pieces` }); }
  { const g = 2, ans = g * 16;
    B.push({ id: 'wrd2', skill: 'WORD', d: 5, type: 'type', num: true, prompt: `Rolf's water tank holds ${g} gallons. How many cups is that?`, answer: String(ans),
      trap: `1 gallon = 4 quarts = 8 pints = 16 cups. ${g} × 16 = ${ans}.`, fix: `<b>${ans}</b> cups` }); }
  { const kg = 4.5, ans = Math.round(kg * 1000);
    B.push({ id: 'wrd3', skill: 'WORD', d: 5, type: 'type', num: true, prompt: `A trophy weighs ${kg} kg. How many grams is that?`, answer: String(ans),
      trap: `1 kg = 1,000 g. ${kg} × 1,000 = ${ans} (move the point 3 places right).`, fix: `<b>${ans}</b> g` }); }
  { const packs = 3, per = 24, give = 18, piles = 6, ans = (packs * per - give) / piles;
    B.push({ id: 'wrd4', skill: 'WORD', d: 5, type: 'type', num: true, prompt: `Parker has ${packs} packs of ${per} cards. He gives ${give} away, then splits the rest into ${piles} equal piles. How many cards per pile?`, answer: String(ans),
      trap: `Step 1: ${packs} × ${per} = ${packs * per}. Step 2: ${packs * per} − ${give} = ${packs * per - give}. Step 3: ${packs * per - give} ÷ ${piles} = ${ans}.`, fix: `<b>${ans}</b> cards per pile` }); }
  // Gap 6: sentence structure
  B.push(C('sen1', 'SENT', 5, 'Which one is a COMPOUND sentence?', ['Rolf napped because he was tired.', 'Rolf napped, and Parker played Minecraft.', 'Rolf napped on the warm laptop.'], 'Rolf napped, and Parker played Minecraft.', 'Compound = two complete sentences + comma + FANBOYS (for, and, nor, but, or, yet, so). "Because" makes a COMPLEX sentence.'));
  B.push(C('sen2', 'SENT', 5, 'Which one is a COMMA SPLICE (a mistake)?', ['The bell rang, we ran outside.', 'The bell rang, so we ran outside.', 'When the bell rang, we ran outside.'], 'The bell rang, we ran outside.', 'Two complete sentences glued with ONLY a comma = comma splice. Add a FANBOYS word or use a period.'));
  B.push(C('sen3', 'SENT', 5, 'Where does the comma go?  "Although it rained we played outside."', ['after "Although"', 'after "rained"', 'after "played"', 'no comma needed'], 'after "rained"', 'The sentence STARTS with an "although" part, so the comma goes at the end of that part: Although it rained, we played outside.'));
  // Gap 7: sentence purpose + hidden You
  B.push(C('you1', 'YOU', 5, 'What is the subject of: "Grab your helmet before the round."', ['helmet', 'round', '(You)', 'There is no subject'], '(You)', 'Commands hide their subject: (You) grab your helmet.'));
  B.push(C('you2', 'YOU', 5, 'Which sentence is IMPERATIVE (a command)?', ['Did you feed Rolf?', 'Feed Rolf before school.', 'Rolf is so hungry!', 'Rolf eats tuna.'], 'Feed Rolf before school.', 'A command tells someone to do something. Its hidden subject is (You): (You) feed Rolf.'));
  B.push(C('you3', 'YOU', 5, 'Which one is a FRAGMENT?', ['Because the arena was loud.', 'The arena was loud.', 'Listen to the crowd.'], 'Because the arena was loud.', '"Because the arena was loud"... then what? Not a complete thought. "Listen to the crowd" IS complete: its subject is (You).'));
  // Gap 8: spelling rules
  B.push(T('spl1', 'SPELL', 5, 'hop + ing = ?', 'hopping', '1-1-1 rule: 1 syllable, 1 vowel, 1 final consonant → double it: hopping.'));
  B.push(T('spl2', 'SPELL', 5, 'hope + ing = ?', 'hoping', 'Silent e drops before a vowel suffix: hope → hoping (one p, or it says "hopping").'));
  B.push(T('spl3', 'SPELL', 5, 'begin + ing = ?', 'beginning', 'Two syllables, stress on the END (be-GIN) → double the n: beginning.'));
  B.push(T('spl4', 'SPELL', 5, 'happy + ness = ?', 'happiness', 'Consonant + y → change y to i: happiness.'));
  B.push(T('spl5', 'SPELL', 5, 'manage + able = ?', 'manageable', 'Keep the e after g so the g stays soft: manageable.'));
  B.push(T('spl6', 'SPELL', 5, 'Plural of wolf = ?', 'wolves', 'Many -f words change f → v and add -es: wolves.'));
  B.push(C('spl7', 'SPELL', 5, 'Which one is spelled correctly?', ['wierd', 'weird', 'weerd'], 'weird', '"Weird" breaks "i before e". Memorize the rule-breakers: weird, their, seize, neighbor.'));
  // Gap 9: capitals + punctuation
  B.push(C('cap1', 'CAPS', 5, 'Which sentence is capitalized correctly?', ['We visited Aunt Rosa in the Fall.', 'We visited aunt Rosa in the fall.', 'We visited Aunt Rosa in the fall.'], 'We visited Aunt Rosa in the fall.', 'Seasons stay lowercase. "Aunt" is capitalized when it is part of her name.'));
  B.push(C('cap2', 'CAPS', 5, 'Which one is correct?', ['My Mom is a nurse.', 'my mom is a nurse.', 'My mom is a nurse.'], 'My mom is a nurse.', 'After "my", mom is a regular noun → lowercase. "Mom" gets a capital only when used as her name: "Can I go, Mom?"'));
  B.push(C('cap3', 'CAPS', 5, 'The two ___ bikes were parked outside. (more than one girl)', ["girl's", "girls'", 'girls'], "girls'", 'Plural owner ending in s → apostrophe AFTER the s: girls\'.'));
  B.push(C('cap4', 'CAPS', 5, 'Which date sentence has the commas right?', ['On May 4, 2025, we flew home.', 'On May 4 2025 we flew home.', 'On May, 4 2025, we flew home.'], 'On May 4, 2025, we flew home.', 'Put a comma between the day and year, and another after the year.'));
  B.push(C('cap5', 'CAPS', 5, 'Which one is punctuated correctly?', ['"Let\'s go," said Parker.', '"Let\'s go", said Parker.', '"Let\'s go." said Parker.'], '"Let\'s go," said Parker.', 'The comma goes INSIDE the closing quotation mark.'));
  B.push(C('cap6', 'CAPS', 5, 'Which one is correct?', ['Turn South at the gas station.', 'Turn south at the gas station.'], 'Turn south at the gas station.', 'Plain directions are lowercase (turn south). Capitalize a REGION: "We moved to the South."'));
  return B;
}

export const BOSS_GAPS = ['DEC', 'DIV', 'FRAC', 'PAT', 'WORD', 'SENT', 'YOU', 'SPELL', 'CAPS'];

export const PRAISE = {
  SVA: ['You jumped right over the interrupter. That is the exact trap.', 'Real subject found. The middle phrase did not fool you.', 'Crossed out the noise and matched the verb. Champion move.'],
  PRON: ['The cover-up trick works every time. Nice.', 'Between you and ME, that was perfect.', 'Doer vs receiver: nailed it.'],
  IRR: ['No fake -ed. You know your irregulars.', 'Third form after the helper. Clean.', 'That verb tried to trick you and lost.'],
  TENSE: ['You found the time clue first. That is the move.', 'Locked in your time zone. Smooth.', 'Every verb in the same time. Exactly right.'],
  NEG: ['One no-word. The echo is gone.', 'Swapped it to an "any" word. Pro move.', 'No double negative can fool you.'],
  HOMO: ['You tested "they are / it is" first. That is why it worked.', 'Sound-alike crushed.', 'Apostrophe only when it means "is" or "are". Perfect.'],
  DEC: ['You counted places in BOTH factors. That kills the decimal trap.'],
  DIV: ['You kept the zero in the quotient. Huge.', 'You read what the remainder MEANS. Smart.'],
  FRAC: ['Common denominator first. That is real fraction power.'],
  PAT: ['n − 1 jumps. You saw the trap.', 'One rule for every row. Exactly.'],
  WORD: ['Converted first, then solved. Step by step wins.'],
  SENT: ['You know your FANBOYS.'],
  YOU: ['You spotted the hidden (You)!'],
  SPELL: ['Rule applied, word spelled. Clean.'],
  CAPS: ['Sharp eyes on capitals and commas.']
};
