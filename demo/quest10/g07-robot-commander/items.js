/* Robot Commander item bank (gap #7 + gap #6). Every answer hand-checked.
   skill ids: purpose (R1), you (R2), parts (R3), frag (R4), review (R5: joining sentences)
   st = stage that serves it first (1-5, 6 = boss, 0 = retry pool). End marks are ALWAYS shown. */
(function () {
  const TYPES = ['declarative', 'interrogative', 'imperative', 'exclamatory'];

  // ---------- R1: sentence purpose (end mark shown, so the player judges what the sentence DOES) ----------
  const purpose = [
    { id: 'p1', st: 1, d: 2, t: 'The conveyor belt carries boxes to the loading dock', a: 'declarative', m: '.', why: 'It TELLS a fact about the belt. Nobody is asked or ordered anything.' },
    { id: 'p2', st: 0, d: 1, t: 'Where did the blue robot put the wrench', a: 'interrogative', m: '?', why: 'It ASKS for an answer (where?), so it is interrogative and ends with ?.' },
    { id: 'p3', st: 0, d: 2, t: 'Pick up the red gear', a: 'imperative', m: '.', why: 'It tells someone to DO something (pick up). That is a command: imperative.' },
    { id: 'p4', st: 1, d: 2, t: 'Wow, that robot can fly', a: 'exclamatory', m: '!', why: '"Wow" plus ! shows a big feeling, and nobody is told to DO anything: exclamatory.' },
    { id: 'p5', st: 0, d: 2, t: 'Can you hear the alarm', a: 'interrogative', m: '?', why: 'It ASKS a yes/no question (Can you...?), so it ends with ?.' },
    { id: 'p6', st: 0, d: 2, t: 'Close the hatch before the rain starts', a: 'imperative', m: '.', why: 'Starts with an action verb (Close) and gives an order: imperative.' },
    { id: 'p7', st: 0, d: 3, t: 'What a gigantic magnet that is', a: 'exclamatory', m: '!', why: '"What a..." sentences shout a feeling. They do not ask anything: exclamatory.' },
    { id: 'p8', st: 1, d: 3, t: 'Please hand me the screwdriver', a: 'imperative', m: '.', why: '"Please" makes it polite, but it is still an order to DO something: imperative.' },
    { id: 'p9', st: 1, d: 3, t: 'I wonder why the lights keep blinking', a: 'declarative', m: '.', why: 'It has "why" in it, but it TELLS what I wonder. Nobody is asked to answer: declarative.' },
    { id: 'p10', st: 1, d: 4, t: 'How quickly that drone zoomed past us', a: 'exclamatory', m: '!', why: 'It starts with "How" but it is not asking. It shouts how amazing the speed was: exclamatory.' },
    { id: 'p11', st: 0, d: 3, t: 'How does the robot know where to go', a: 'interrogative', m: '?', why: '"How does...?" really asks for an answer, so it is interrogative.' },
    { id: 'p12', st: 1, d: 4, t: 'Ask the engineer when the shift ends', a: 'imperative', m: '.', why: '"when" is hiding inside, but the sentence orders you to ASK. It is a command, not a question.' },
    { id: 'p13', st: 0, d: 2, t: 'Rolf the cat jumped onto the control panel', a: 'declarative', m: '.', why: 'It TELLS what Rolf did: declarative.' },
    { id: 'p14', st: 0, d: 2, t: 'Is the battery fully charged yet', a: 'interrogative', m: '?', why: '"Is the battery...?" flips the verb to the front to ASK: interrogative.' },
    { id: 'p15', st: 1, d: 4, t: 'Watch out for the falling crates', a: 'imperative', m: '!', why: 'It has !, but it ORDERS you to act (watch out). A strong command ending in ! is still imperative.' },
    { id: 'p16', st: 2, d: 4, t: 'You forgot to lock the storage room', a: 'declarative', m: '.', why: 'The word "You" is written right there, and it TELLS what you did. Not an order: declarative.' },
    { id: 'p17', st: 0, d: 4, t: "Don't press the big red button", a: 'imperative', m: '!', why: '"Don\'t press" orders you NOT to do something. Negative orders with ! are still commands: imperative.' },
    { id: 'p18', st: 0, d: 4, t: 'The robot asked whether the gate was open', a: 'declarative', m: '.', why: 'It REPORTS that a question was asked. The sentence itself tells, so it ends with a period.' },
    { id: 'p19', st: 2, d: 4, t: 'Parker, sort these bolts by size', a: 'imperative', m: '.', why: 'Parker is the one being spoken to. The sentence orders him to sort: imperative with hidden (You).' },
    { id: 'p20', st: 0, d: 3, t: 'What did the inspector say about the leak', a: 'interrogative', m: '?', why: '"What did...?" asks for an answer: interrogative.' },
    { id: 'p21', st: 0, d: 4, t: 'What a mess the spilled oil made', a: 'exclamatory', m: '!', why: '"What a..." with no question shape and no order: it exclaims. Exclamatory.' },
    { id: 'p22', st: 4, d: 5, t: 'Before you leave, turn off the welding torch', a: 'imperative', m: '.', why: 'The main part "turn off the welding torch" is an order. The "before" part just says when: imperative.' },
    { id: 'p23', st: 0, d: 4, t: 'Do you think the robots dream at night', a: 'interrogative', m: '?', why: '"Do you think...?" asks for an answer: interrogative.' },
    { id: 'p24', st: 1, d: 3, t: 'Oh no, the robots are melting in the heat', a: 'exclamatory', m: '!', why: '"Oh no" and the ! show a burst of strong feeling, and nobody is ordered to do anything: exclamatory.' },
    { id: 'p25', st: 1, d: 5, t: 'Tell me whether the motor is too hot', a: 'imperative', m: '.', why: '"whether" sounds like a question, but the sentence orders you to TELL: imperative.' },
    { id: 'p26', st: 1, d: 4, t: 'Rolf, stop chewing the cables', a: 'imperative', m: '!', why: 'The ! shows strong feeling, but it ORDERS Rolf to stop. Orders are imperative, even with !.' },
    { id: 'p27', st: 0, d: 4, t: "The robots can't believe how fast you are", a: 'exclamatory', m: '!', why: 'Nobody is ordered or asked. It TELLS with big feeling and ends with !: exclamatory.' },
    { id: 'p28', st: 0, d: 4, t: 'I asked Parker why the alarm was ringing', a: 'declarative', m: '.', why: 'It REPORTS a question I asked. The sentence itself tells, so it is declarative.' },
    { id: 'p29', st: 0, d: 5, t: 'Never leave the laser on overnight', a: 'imperative', m: '.', why: '"Never leave" is a negative order. Who must never leave it on? (You). Imperative.' },
    // boss purpose attacks
    { id: 'pb1', st: 6, d: 5, t: 'Parker, the door is open', a: 'declarative', m: '.', why: 'A name with a comma does not make a command. This TELLS Parker a fact: declarative.' },
    { id: 'pb2', st: 6, d: 5, t: 'Where the Mega-Bot hides its key is a mystery', a: 'declarative', m: '.', why: 'It starts with "Where", but nobody is asked anything. It TELLS us the hiding place is a mystery: declarative.' },
    { id: 'pb3', st: 6, d: 5, t: 'What a clever trick you pulled, Parker', a: 'exclamatory', m: '!', why: '"What a clever trick" shouts a feeling. It does not ask or order: exclamatory.' },
    { id: 'pb4', st: 0, d: 5, t: 'Tell me what time it is', a: 'imperative', m: '.', why: '"what" is hiding inside, but the sentence orders you to TELL: imperative.' },
  ];

  // ---------- R2: hidden subject (You) ----------
  const you = [
    { id: 'y1', st: 2, d: 2, s: 'Open the door.', a: '(You)', c: [['(You)', 'you'], ['the door', 'object'], ['Open', 'verb'], ['There is no subject', 'none']], why: 'Ask "Who must open?" The person being ordered: (You). (You) open the door.' },
    { id: 'y2', st: 0, d: 2, s: 'Grab the oil can.', a: '(You)', c: [['the oil can', 'object'], ['(You)', 'you'], ['Grab', 'verb'], ['There is no subject', 'none']], why: 'Who must grab? (You). (You) grab the oil can.' },
    { id: 'y3', st: 2, d: 3, s: 'Please stack the boxes.', a: '(You)', c: [['Please', 'please'], ['the boxes', 'object'], ['(You)', 'you'], ['There is no subject', 'none']], why: '"Please" is just a polite word. Who stacks? (You). Please (you) stack the boxes.' },
    { id: 'y4', st: 2, d: 3, s: 'Parker opens the door.', a: 'Parker', c: [['(You)', 'you'], ['Parker', 'stated'], ['the door', 'object'], ['opens', 'verb']], why: 'No comma after Parker, and "opens" tells what Parker does. This is a statement whose subject is Parker.' },
    { id: 'y5', st: 2, d: 4, s: 'Parker, open the door.', a: '(You)', c: [['Parker', 'address'], ['(You)', 'you'], ['the door', 'object'], ['open', 'verb']], why: '"Parker," with a comma = the person you are talking TO. The command\'s subject is still hidden: Parker, (you) open the door.' },
    { id: 'y6', st: 2, d: 4, s: 'Robots, line up by the wall.', a: '(You)', c: [['Robots', 'address'], ['the wall', 'object'], ['(You)', 'you'], ['line', 'verb']], why: '"Robots," is who we are talking to. Robots, (you) line up by the wall.' },
    { id: 'y7', st: 0, d: 3, s: 'The robots line up by the wall.', a: 'The robots', c: [['(You)', 'you'], ['the wall', 'object'], ['The robots', 'stated'], ['line up', 'verb']], why: 'No comma, no order. It TELLS what the robots do. Subject: The robots.' },
    { id: 'y8', st: 2, d: 3, s: "Don't touch the wires.", a: '(You)', c: [['the wires', 'object'], ["Don't", 'verb'], ['There is no subject', 'none'], ['(You)', 'you']], why: 'A "don\'t" order still has a hidden subject: (You) don\'t touch the wires.' },
    { id: 'y9', st: 2, d: 5, s: 'You fixed the robot.', a: 'You (written)', c: [['(You) hidden', 'you'], ['You (written)', 'stated'], ['the robot', 'object'], ['fixed', 'verb']], why: 'Here "You" is WRITTEN and the sentence TELLS what you did. It is a statement, so the subject is the written word You, not a hidden one.' },
    { id: 'y10', st: 2, d: 4, s: 'Mom, please feed Rolf before school.', a: '(You)', c: [['Mom', 'address'], ['Rolf', 'object'], ['(You)', 'you'], ['school', 'when']], why: '"Mom," is who is being spoken to, Rolf gets fed. Who does the feeding? (You).' },
    { id: 'y11', st: 0, d: 3, s: 'Always check your answer.', a: '(You)', c: [['your answer', 'object'], ['Always', 'please'], ['(You)', 'you'], ['There is no subject', 'none']], why: '"Always" just says how often. Who checks? (You) always check your answer.' },
    { id: 'y12', st: 0, d: 4, s: 'After lunch, sweep the factory floor.', a: '(You)', c: [['lunch', 'when'], ['the factory floor', 'object'], ['sweep', 'verb'], ['(You)', 'you']], why: '"After lunch" says when. The order is "sweep", and the hidden subject is (You).' },
    { id: 'y13', st: 0, d: 4, s: 'Rolf, get off the keyboard!', a: '(You)', c: [['Rolf', 'address'], ['the keyboard', 'object'], ['(You)', 'you'], ['get', 'verb']], why: '"Rolf," is who we are yelling at. Rolf, (you) get off the keyboard!' },
    { id: 'y14', st: 0, d: 3, s: 'Rolf gets off the keyboard.', a: 'Rolf', c: [['(You)', 'you'], ['the keyboard', 'object'], ['Rolf', 'stated'], ['gets', 'verb']], why: 'No comma, and it TELLS what Rolf does. Subject: Rolf.' },
    { id: 'y15', st: 0, d: 4, s: 'Be careful with the laser.', a: '(You)', c: [['the laser', 'object'], ['careful', 'please'], ['Be', 'verb'], ['(You)', 'you']], why: '"Be careful" is an order. (You) be careful with the laser.' },
    { id: 'y16', st: 0, d: 5, s: 'The tired engineer, Mr. Mudabbir, fixed the gate.', a: 'The tired engineer, Mr. Mudabbir', c: [['(You)', 'you'], ['The tired engineer, Mr. Mudabbir', 'stated'], ['the gate', 'object'], ['fixed', 'verb']], why: 'No order here: it TELLS what the engineer did. The commas just rename him. Subject: The tired engineer, Mr. Mudabbir.' },
    // typed: type the subject
    { id: 'yt1', st: 2, d: 4, type: 'type', s: 'Hand Parker the wrench.', a: 'you', acc: ['you', '(you)'], why: 'Parker RECEIVES the wrench. The one who must hand it over is hidden: (You) hand Parker the wrench.' },
    { id: 'yt2', st: 0, d: 4, type: 'type', s: 'Bring the robots their batteries.', a: 'you', acc: ['you', '(you)'], why: 'The robots receive batteries. Who brings them? (You).' },
    { id: 'yt3', st: 2, d: 3, type: 'type', s: 'The robots bring their batteries.', a: 'the robots', acc: ['the robots', 'robots'], why: 'This one TELLS what the robots do. The subject is written: The robots.' },
    { id: 'yt4', st: 0, d: 5, type: 'type', s: 'Please, Mr. Mudabbir, check my work.', a: 'you', acc: ['you', '(you)'], why: 'Mr. Mudabbir is being spoken to (commas on both sides). The command\'s subject is (You).' },
    { id: 'yt5', st: 0, d: 4, type: 'type', s: 'Mr. Mudabbir checks my work.', a: 'mr. mudabbir', acc: ['mr mudabbir', 'mr. mudabbir', 'mudabbir'], why: 'No comma, no order. It TELLS what Mr. Mudabbir does, so he is the subject.' },
    // boss you attacks
    { id: 'yb1', st: 6, d: 5, s: 'Please, Parker, open the door.', a: '(You)', c: [['Parker', 'address'], ['Please', 'please'], ['the door', 'object'], ['(You)', 'you']], why: 'Please = polite word. Parker = who is spoken to. The subject of the command is still (You).' },
    { id: 'yb2', st: 6, d: 5, s: 'Everyone, stay calm.', a: '(You)', c: [['Everyone', 'address'], ['(You)', 'you'], ['calm', 'please'], ['stay', 'verb']], why: '"Everyone," is who is spoken to. Everyone, (you) stay calm.' },
    { id: 'yb3', st: 6, d: 5, type: 'type', s: 'Rolf, bring Mr. Mudabbir the robot manual.', a: 'you', acc: ['you', '(you)'], why: 'Rolf is spoken to, Mr. Mudabbir receives the manual. Who brings it? (You).' },
  ];

  // ---------- R3: complete subject | complete predicate (laser cutter) ----------
  // w = words, k = number of words in the complete subject (0 = hidden (You))
  const S = (str) => str.split(' ');
  const parts = [
    { id: 's1', st: 3, d: 2, w: S('The tiny robot beeped.'), k: 3, why: 'Who beeped? The tiny robot. Everything from "beeped" on is the predicate.' },
    { id: 's2', st: 0, d: 2, w: S('Rolf chased the shiny bolt.'), k: 1, why: 'Who chased? Rolf. "chased the shiny bolt" is what he did.' },
    { id: 's3', st: 3, d: 3, w: S('The old factory doors creaked open.'), k: 4, why: 'All the describing words (The old factory) belong with "doors". Cut right before the verb "creaked".' },
    { id: 's4', st: 3, d: 3, w: S('My best friend Sam builds robots on weekends.'), k: 4, why: 'Who builds? My best friend Sam. The verb "builds" starts the predicate.' },
    { id: 's5', st: 3, d: 4, w: S('The robots in the blue room charge their batteries at night.'), k: 6, why: '"in the blue room" tells WHICH robots, so it stays in the subject. Cut before the verb "charge".' },
    { id: 's6', st: 3, d: 4, w: S('A box of bolts fell off the shelf.'), k: 4, why: '"of bolts" describes the box. Cut before the verb "fell".' },
    { id: 's7', st: 3, d: 5, w: S('Three noisy drones with orange lights zoomed over the conveyor belt.'), k: 6, why: '"with orange lights" describes the drones. The action is "zoomed".' },
    { id: 's8', st: 3, d: 3, w: S('Sweep the floor.'), k: 0, why: 'A command! Its subject is the hidden (You), so the WHOLE sentence is the predicate.' },
    { id: 's9', st: 0, d: 3, w: S('Mr. Mudabbir grades every quiz on Friday.'), k: 2, why: 'Who grades? Mr. Mudabbir (two words, one name). Cut before "grades".' },
    { id: 's10', st: 3, d: 5, w: S('The girl who fixed the robot won a prize.'), k: 6, why: '"who fixed the robot" tells WHICH girl, so it belongs to the subject. The main verb is "won".' },
    { id: 's11', st: 3, d: 3, w: S('Please oil the squeaky wheel.'), k: 0, why: 'A polite command. Subject: (You). The whole sentence is the predicate.' },
    { id: 's12', st: 3, d: 5, w: S('Every robot on the night shift needs a new battery.'), k: 6, why: '"on the night shift" tells which robot. Cut before the verb "needs".' },
    { id: 's13', st: 3, d: 4, w: S('The gears and the springs rattled inside the machine.'), k: 5, why: 'Two things did the rattling: The gears AND the springs. Both are in the subject.' },
    { id: 's14', st: 0, d: 3, w: S('Parker and Rolf watched the robots dance.'), k: 3, why: 'Who watched? Parker and Rolf. Cut before "watched".' },
    { id: 's15', st: 0, d: 5, w: S('The shiny new robot with rocket boots flew to the roof.'), k: 7, why: 'Every word up to "boots" describes the robot. The action is "flew".' },
    { id: 's16', st: 0, d: 4, w: S('Stack the crates by the loading dock.'), k: 0, why: 'Starts with an action verb: a command. Subject (You); everything is predicate.' },
    { id: 's17', st: 0, d: 5, w: S('The box that Rolf knocked over was full of springs.'), k: 6, why: '"that Rolf knocked over" tells WHICH box, so it is part of the subject. The main verb is "was".' },
    // boss split attacks
    { id: 'sb1', st: 6, d: 5, w: S('Carefully press the green button.'), k: 0, why: '"Carefully" tells HOW, it is not a who. It is a command, so the subject is hidden (You) and the WHOLE sentence is the predicate.' },
    { id: 'sb2', st: 6, d: 5, w: S('The robot that Parker built last summer still works perfectly.'), k: 7, why: '"that Parker built last summer" tells WHICH robot, so it is part of the subject. The main verb is "works" ("still" goes with it).' },
  ];

  // ---------- R4: fragments ----------
  const FC = [['Complete sentence', 'complete'], ['Fragment: no subject', 'subj'], ['Fragment: no predicate', 'pred'], ['Fragment: unfinished thought', 'dep']];
  const fragId = [
    { id: 'f1', st: 4, d: 3, s: 'Rolled across the factory floor.', a: 'subj', why: 'WHO rolled? Nobody is named. Missing subject.' },
    { id: 'f2', st: 4, d: 3, s: 'The robot with the squeaky wheel.', a: 'pred', why: 'We know WHO, but the robot never DOES anything. Missing predicate.' },
    { id: 'f3', st: 4, d: 3, s: 'Because the lights went out.', a: 'dep', why: 'It has a subject (lights) and verb (went), but "Because..." leaves us waiting: so what happened?' },
    { id: 'f4', st: 0, d: 2, s: 'The robot rolled across the floor.', a: 'complete', why: 'Subject (The robot) + predicate (rolled across the floor) + complete thought.' },
    { id: 'f5', st: 0, d: 4, s: 'Stop.', a: 'complete', why: 'One word, but it is a command: (You) stop. Hidden subject + verb = complete sentence!' },
    { id: 'f6', st: 4, d: 3, s: 'Spins the gears very fast.', a: 'subj', why: 'WHAT spins the gears? Not said. Missing subject.' },
    { id: 'f7', st: 0, d: 3, s: 'All the robots in the north wing.', a: 'pred', why: 'Only a WHO. What did they do? Missing predicate.' },
    { id: 'f8', st: 4, d: 4, s: 'Since the gate was locked.', a: 'dep', why: '"Since..." starts a thought and never finishes it. What happened since the gate was locked?' },
    { id: 'f9', st: 0, d: 4, s: 'Fix it!', a: 'complete', why: 'Command with hidden (You): (You) fix it! Complete.' },
    { id: 'f10', st: 0, d: 4, s: 'Although Rolf likes the warm motor.', a: 'dep', why: '"Although..." sets up a contrast and stops. Unfinished thought.' },
    { id: 'f11', st: 0, d: 3, s: 'The giant crane above the loading dock.', a: 'pred', why: 'A long WHO with no action. Missing predicate.' },
    { id: 'f12', st: 0, d: 5, s: 'If you press the blue button.', a: 'dep', why: 'It even has "you" and "press", but "If..." leaves the thought hanging. What happens if?' },
    { id: 'f13', st: 0, d: 3, s: 'Hums quietly in the corner.', a: 'subj', why: 'WHAT hums? Missing subject.' },
    { id: 'f14', st: 4, d: 5, s: 'The robot that Parker built last summer.', a: 'pred', why: '"built" belongs to the describing part (that Parker built...). The robot itself never DOES anything: missing predicate.' },
    { id: 'f15', st: 4, d: 5, s: 'Rolf, who loves warm motors.', a: 'pred', why: '"who loves warm motors" only describes Rolf. Rolf never does anything: missing predicate.' },
    { id: 'f16', st: 4, d: 4, s: 'After the robots finished their shift, they recharged.', a: 'complete', why: 'The "After..." part is finished by "they recharged" (subject they + verb recharged). Complete sentence.' },
    { id: 'f17', st: 0, d: 4, s: 'Running down the hallway with a wrench.', a: 'subj', why: 'WHO is running? Nobody is named, and "running" alone is not a full verb. Missing subject.' },
    { id: 'f18', st: 4, d: 5, s: 'When the Mega-Bot finally wakes up and sees the mess.', a: 'dep', why: 'Long, with two verbs, but "When..." still leaves us waiting: what happens then? Unfinished thought.' },
    { id: 'f19', st: 4, d: 5, s: 'Wait.', a: 'complete', why: 'A one-word command: (You) wait. Hidden subject + verb = complete!' },
    { id: 'fb1', st: 0, d: 5, s: "Don't move!", a: 'complete', why: 'A command: (You) don\'t move! Hidden subject + verb = complete sentence.' },
  ];
  // repair: type a full sentence; need = what is missing. bank = word chips shown only after a dictionary miss.
  const fragFix = [
    { id: 'r1', st: 4, d: 3, s: 'Zoomed past the window.', need: 'subj', ex: 'The drone zoomed past the window.', bank: ['The drone', 'A rocket', 'My robot', 'It'] },
    { id: 'r2', st: 4, d: 3, s: 'The robot with the purple antenna.', need: 'pred', ex: 'The robot with the purple antenna waved at me.', bank: ['waved at me', 'fell over', 'is broken', 'beeped loudly'] },
    { id: 'r3', st: 4, d: 4, s: 'Because the battery was dead.', need: 'dep', ex: 'Because the battery was dead, the robot stopped.', bank: [', the robot stopped', ', Parker was sad', ', the lights went out'] },
    { id: 'r4', st: 0, d: 3, s: 'Glowed bright green in the dark.', need: 'subj', ex: 'The robot\'s eyes glowed bright green in the dark.', bank: ['The lamp', 'Its eyes', 'The screen', 'It'] },
    { id: 'r5', st: 0, d: 3, s: 'The broken conveyor belt near the door.', need: 'pred', ex: 'The broken conveyor belt near the door squeaked all day.', bank: ['squeaked all day', 'stopped', 'needs oil'] },
    { id: 'r6', st: 0, d: 4, s: 'When the whistle blows at noon.', need: 'dep', ex: 'When the whistle blows at noon, the robots eat lunch.', bank: [', the robots eat lunch', ', we stop working'] },
    { id: 'r7', st: 0, d: 3, s: 'Carried twelve boxes up the ramp.', need: 'subj', ex: 'The strong robot carried twelve boxes up the ramp.', bank: ['The strong robot', 'Parker', 'They'] },
    { id: 'r8', st: 0, d: 4, s: 'My cat Rolf and the cleaning robot.', need: 'pred', ex: 'My cat Rolf and the cleaning robot became best friends.', bank: ['became best friends', 'played all day', 'are asleep'] },
    { id: 'r9', st: 0, d: 5, s: 'Unless someone fixes the leak.', need: 'dep', ex: 'Unless someone fixes the leak, the floor will flood.', bank: [', the floor will flood', ', the robots will rust'] },
    { id: 'rb1', st: 6, d: 5, s: 'While the Mega-Bot was sleeping.', need: 'dep', ex: 'While the Mega-Bot was sleeping, Parker fixed its code.', bank: [', Parker fixed its code', ', the squad snuck in'] },
  ];

  // ---------- R5: joining sentences (gap #6) ----------
  // kinds of sentence: tags simple / compound / complex / broken
  const KC = [['Simple', 'simple'], ['Compound (, + FANBOYS)', 'compound'], ['Complex (because / when...)', 'complex'], ['Broken: run-on or comma splice', 'broken']];
  const kinds = [
    { id: 'k1', st: 5, d: 3, s: 'The robot beeped, and the lights turned green.', a: 'compound', why: 'Two full sentences (The robot beeped / the lights turned green) joined by a comma + "and": compound.' },
    { id: 'k2', st: 5, d: 3, s: 'When the robot beeped, the lights turned green.', a: 'complex', why: '"When the robot beeped" cannot stand alone. It hangs on the full sentence "the lights turned green": complex.' },
    { id: 'k3', st: 5, d: 5, s: 'The robot beeped and flashed its lights.', a: 'simple', why: 'Only ONE subject (The robot) doing two things. "flashed its lights" has no new subject, so it is still a simple sentence. No comma needed.' },
    { id: 'k4', st: 5, d: 4, s: 'The robot beeped the lights turned green.', a: 'broken', why: 'Two full sentences crashed together with NOTHING between them: a run-on. Fix: "beeped, and the lights..."' },
    { id: 'k5', st: 5, d: 4, s: 'The robot beeped, the lights turned green.', a: 'broken', why: 'Two full sentences glued with ONLY a comma: a comma splice. A comma is not strong enough alone; add a FANBOYS word.' },
    { id: 'k6', st: 5, d: 4, s: 'The lights turned green because the robot beeped.', a: 'complex', why: 'A full sentence + a "because" part: complex. (Because-part last = no comma.)' },
    { id: 'k7', st: 0, d: 4, s: 'Parker and Rolf watched the drones.', a: 'simple', why: 'Two names, but ONE subject group doing ONE action (watched). Simple sentence.' },
    { id: 'k8', st: 0, d: 3, s: 'Rolf wanted the bolt, but the robot grabbed it first.', a: 'compound', why: 'Two full sentences joined by comma + "but": compound.' },
    { id: 'k9', st: 0, d: 4, s: 'Unless the alarm stops, nobody can sleep.', a: 'complex', why: '"Unless the alarm stops" cannot stand alone; it hangs on "nobody can sleep": complex.' },
    { id: 'k10', st: 0, d: 4, s: 'The drone flew high, it touched the clouds.', a: 'broken', why: 'Two full sentences glued with only a comma: comma splice. Fix: "flew high, and it touched the clouds."' },
    { id: 'k11', st: 0, d: 5, s: 'The crane lifted the crate and the robots cheered.', a: 'broken', why: 'Two full sentences (The crane lifted the crate / the robots cheered) joined by "and" with no comma: a run-on. Fix: "the crate, and the robots cheered."' },
    { id: 'kb1', st: 6, d: 5, s: 'The Mega-Bot roared and stomped across the floor.', a: 'simple', why: 'One subject (The Mega-Bot) doing two things. "stomped" has no new subject, so this is a simple sentence with no comma.' },
  ];
  // comma placement: click where the comma goes. k = index of the word the comma goes BEFORE (0 = no comma)
  const commas = [
    { id: 'c1', st: 5, d: 3, w: S('Because the gears jammed the robot stopped.'), k: 4, why: 'The "Because" part comes FIRST, so a comma goes right after it: Because the gears jammed, the robot stopped.' },
    { id: 'c2', st: 5, d: 4, w: S('The robot stopped because the gears jammed.'), k: 0, why: 'The "because" part comes LAST. No comma needed.' },
    { id: 'c3', st: 5, d: 3, w: S('The alarm rang so the robots ran outside.'), k: 3, why: 'Two full sentences joined by FANBOYS "so". The comma goes BEFORE so: The alarm rang, so the robots...' },
    { id: 'c4', st: 5, d: 4, w: S('When the whistle blows the robots eat lunch.'), k: 4, why: 'The "When" part comes first, so the comma goes after it: When the whistle blows, the robots eat lunch.' },
    { id: 'c5', st: 5, d: 4, w: S('Rolf napped on the motor and Parker fixed the belt.'), k: 5, why: 'Two full sentences (Rolf napped... / Parker fixed...). Comma BEFORE "and".' },
    { id: 'c6', st: 0, d: 4, w: S('The robots cheered when the boss left.'), k: 0, why: 'The "when" part is LAST. No comma.' },
    { id: 'c7', st: 0, d: 4, w: S('If you press the blue button the gate opens.'), k: 6, why: 'The "If" part comes first: If you press the blue button, the gate opens.' },
    { id: 'c8', st: 0, d: 5, w: S('Although Rolf likes the warm motor he sleeps on the shelf.'), k: 6, why: 'The "Although" part comes first: ...the warm motor, he sleeps on the shelf.' },
    { id: 'c9', st: 0, d: 4, w: S('The drone was fast but the wind was faster.'), k: 4, why: 'Two full sentences joined by "but". Comma BEFORE but.' },
    { id: 'c10', st: 5, d: 5, w: S('Sam built a robot and painted it blue.'), k: 0, why: 'Trap! "painted it blue" has no new subject. It is one sentence with two verbs, so NO comma before "and".' },
    { id: 'c11', st: 0, d: 4, w: S('Parker smiled because the robot danced.'), k: 0, why: 'The "because" part is last. No comma.' },
    { id: 'c12', st: 0, d: 5, w: S('While the Mega-Bot slept Parker fixed its code.'), k: 4, why: 'The "While" part comes first: While the Mega-Bot slept, Parker fixed its code.' },
    { id: 'cb1', st: 6, d: 5, w: S('Although the Mega-Bot is huge it cannot read commas.'), k: 5, why: 'The "Although" part comes first, so the comma goes after "huge": Although the Mega-Bot is huge, it cannot read commas.' },
  ];
  // typed join: combine two sentences with comma + FANBOYS. a/b = the two clauses as they appear joined. f = FANBOYS that fit the meaning
  const joins = [
    { id: 'j1', st: 5, d: 4, a: 'The alarm rang', b: 'the robots ran outside', f: ['so', 'and'], hint: 'The second thing happened BECAUSE of the first. Try "so".' },
    { id: 'j2', st: 5, d: 5, a: 'The drone is small', b: 'it can lift a car', f: ['but', 'yet'], hint: 'Small, but strong: these two ideas are a SURPRISE together. Try "but" or "yet".' },
    { id: 'j3', st: 0, d: 4, a: 'Rolf was hungry', b: 'he ate the snack', f: ['so', 'and'], hint: 'He ate BECAUSE he was hungry. Try "so".' },
    { id: 'j4', st: 0, d: 4, a: 'You can oil the gears', b: 'you can clean the belt', f: ['or', 'and'], hint: 'It is a choice between two jobs. Try "or".' },
    { id: 'j5', st: 0, d: 5, a: 'The robot was tired', b: 'it kept working', f: ['but', 'yet'], hint: 'Tired, but still working: a surprise. Try "but" or "yet".' },
    { id: 'jb1', st: 6, d: 5, a: 'The Mega-Bot is strong', b: 'Parker is smarter', f: ['but', 'yet'], hint: 'Strong vs smarter: a contrast. Try "but" or "yet".' },
  ];
  // older review choices (retry / boss pool)
  const review = [
    { id: 'v1', st: 6, d: 5, s: 'The Mega-Bot beeped, it rolled away.', q: 'What is wrong with this transmission?', a: 'ok', c: [['Comma splice: two sentences glued with only a comma', 'ok'], ['Nothing, it is a correct compound sentence', 'x'], ['It is a fragment', 'x'], ['It needs a question mark', 'x']], why: 'Two full sentences (The Mega-Bot beeped / it rolled away) need a comma + FANBOYS word: "beeped, and it rolled away."' },
    { id: 'v2', st: 0, d: 5, q: 'Which transmission is punctuated correctly?', a: 'ok', c: [['Because the gears jammed the robot stopped.', 'x'], ['Because the gears jammed, the robot stopped.', 'ok'], ['The gears jammed, the robot stopped.', 'x'], ['The gears jammed the robot stopped.', 'x']], why: 'When the "because" part comes FIRST, put a comma after it. The others are a missing comma, a comma splice and a run-on.' },
    { id: 'v3', st: 0, d: 5, s: 'The lights flickered so the robots froze.', q: 'Which fix is correct?', a: 'ok', c: [['The lights flickered, so the robots froze.', 'ok'], ['The lights, flickered so the robots froze.', 'x'], ['The lights flickered so, the robots froze.', 'x'], ['The lights flickered. So, the robots, froze.', 'x']], why: 'Two full sentences joined by a FANBOYS word (so) need a comma BEFORE the FANBOYS word.' },
  ];

  // ================= ROBO-DICTIONARY (for typed repairs) =================
  const L = (s) => s.split(/\s+/).filter(Boolean);
  const DET = new Set(L(`the a an my your his her its our their this that these those every each some one two three four five six seven eight nine ten eleven twelve twenty hundred all both many several no another any most few lots lot much`));
  const PRON = new Set(L(`i you he she it we they someone somebody everyone everybody nobody something everything anyone anybody nothing this that these those`));
  const OBJP = new Set(L(`me him her us them myself yourself himself herself itself ourselves themselves mine yours ours theirs whom`));
  const NAMES = new Set(L(`parker rolf sam mom dad mr mr. mrs mrs. ms ms. dr dr. mudabbir mega-bot megabot tutor-bot robo-cat grandma grandpa nana papa max alex emma liam noah olivia ava mia ben leo zoe lily jack jake luke grace ella ruby omar ali sara sarah aisha zara adam maya kai tom tim anna nina dan dave bob amy jay ivy eli finn owen ryan ethan mason lucas henry james john mike chris kate lucy rose hannah layla yusuf ahmed fatima hamza zain bilal ayesha ibrahim sekou zubi munavar sofia isabella charlotte amelia harper evelyn jackson aiden logan elijah oliver william daniel matthew joseph david carter wyatt jayden dylan gabriel isaac levi nathan caleb hunter connor eli ellie nora riley zoey chloe penny ruby`));
  const NOUN = new Set(L(`robot drone cat dog bird boy girl kid child children friend teacher engineer inspector worker boss crane belt conveyor gear spring bolt box crate door gate window wall floor roof ceiling light lamp alarm battery motor engine machine factory room shelf button lever wire cable screen wrench hammer magnet laser antenna eye arm wheel leg head foot feet team squad helper truck car train rocket ship plane bot puppy kitten mouse mice fish frog dragon monster alien wind rain sun moon star storm water oil smoke steam fire tower bridge ramp dock town city school class student brother sister mother father parent baby man men woman women people person neighbor scientist pilot chef cook driver guard janitor manager code lunch noon whistle leak snack toy ball game book paper plan idea noise sound song music tune dance party prize trophy cake pizza food apple tool wheel bell clock phone computer keyboard monitor panel switch sensor camera siren hallway corner mess shift wing night day morning afternoon evening week summer winter spring fall weekend hour minute time sky cloud ground hill road street house home kitchen garden yard park lab station tank pipe hose bucket mop broom cart wagon tray bin pile stack line row piece part screw nail tape glue paint brush color sticker spark flame beam ray wave signal message transmission command question answer sentence word letter comma period mark test quiz grade work job task chore problem trouble surprise secret key lock map clue treasure coin gold silver metal steel iron copper plastic wood glass rubber hat cap boot shoe sock shirt coat cape crown collar visor goggles helmet shield armor aura energy power speed force heat cold ice snow mud dust dirt sand rock stone leaf tree flower grass bug bee ant spider snake lion tiger bear wolf fox rabbit horse cow pig sheep duck chicken owl shark whale dolphin octopus dinosaur unicorn wizard knight king queen prince princess hero villain captain commander soldier mayor doctor nurse farmer artist singer dancer player coach fan crowd audience everyone family cousin uncle aunt grandmother grandfather friendliness lightning thunder rainbow balloon kite bike bicycle scooter skateboard bus boat sub submarine spaceship planet earth mars space galaxy universe volcano ocean sea lake river pond beach island forest jungle desert mountain cave castle tunnel elevator stairs step ladder fence bench table chair desk bed couch rug blanket pillow window wall roof attic basement garage office store shop market restaurant library museum zoo farm barn field stadium court gym pool`));
  const ADJ = new Set(L(`big small tiny huge giant old new shiny broken red blue green yellow orange purple pink black white silver gold golden bright dark loud quiet happy sad angry tired hungry fast slow strong weak brave smart funny silly noisy clean dirty hot cold warm wet dry heavy light empty full best good bad great little long short tall high low first last next whole same own other friendly scary sleepy rusty squeaky busy lazy careful careless quick slow gentle rough soft hard smooth sharp dull calm wild crazy cool awesome amazing super mega tired excited scared afraid proud kind mean nice polite rude sorry ready late early fine sick well safe dangerous strange weird odd cute ugly pretty beautiful clever wise curious nervous lonely lucky famous rich poor free open closed shut locked stuck loose tight flat round square wide narrow deep shallow thick thin fat skinny young ancient modern electric metal wooden plastic glowing blinking spinning flying rolling cleaning loading working north south east west main extra spare broken best worst better worse favorite special secret hidden real fake true false right wrong easy simple tricky difficult hard important dead alive asleep awake alone together sticky slippery frozen melted burnt bent cracked`));
  const ADV = new Set(L(`not never always often sometimes usually very really too also then now later soon today yesterday tomorrow tonight again away down up out off over under back just still even only almost finally suddenly together alone right straight upstairs downstairs outside inside here there everywhere somewhere nowhere home fast hard loud well quite so maybe perhaps already ever once twice forward backward around about very much more less most least far near ahead behind`));
  const PREP = new Set(L(`in on at to from with without by for of about after before behind near around across through past inside outside above below into onto under over between beside like than until toward towards during against along among upon off up down out`));
  const CONJ = new Set(L(`and but or so yet nor for because when while if since although though unless until as after before whenever wherever where that which who whose what how why`));
  const AUX = new Set(L(`is am are was were be been being has have had do does did can could will would shall should may might must`));
  const IRREG = { went: 'go', gone: 'go', came: 'come', ran: 'run', flew: 'fly', flown: 'fly', broke: 'break', broken: 'break', built: 'build', made: 'make', took: 'take', taken: 'take', got: 'get', gotten: 'get', gave: 'give', given: 'give', saw: 'see', seen: 'see', ate: 'eat', eaten: 'eat', drank: 'drink', slept: 'sleep', woke: 'wake', fell: 'fall', fallen: 'fall', sat: 'sit', stood: 'stand', left: 'leave', shone: 'shine', lit: 'light', hit: 'hit', won: 'win', lost: 'lose', found: 'find', hid: 'hide', hidden: 'hide', caught: 'catch', threw: 'throw', thrown: 'throw', held: 'hold', kept: 'keep', put: 'put', cut: 'cut', knew: 'know', known: 'know', thought: 'think', felt: 'feel', heard: 'hear', said: 'say', told: 'tell', shook: 'shake', froze: 'freeze', frozen: 'freeze', burst: 'burst', slid: 'slide', taught: 'teach', rang: 'ring', rung: 'ring', became: 'become', grew: 'grow', began: 'begin', begun: 'begin', rose: 'rise', sank: 'sink', swam: 'swim', led: 'lead', brought: 'bring', bought: 'buy', fought: 'fight', sang: 'sing', sung: 'sing', wrote: 'write', written: 'write', drew: 'draw', drawn: 'draw', rode: 'ride', ridden: 'ride', drove: 'drive', driven: 'drive', spun: 'spin', swung: 'swing', stuck: 'stick', meant: 'mean', met: 'meet', paid: 'pay', sent: 'send', spent: 'spend', bent: 'bend', blew: 'blow', blown: 'blow', dug: 'dig', fed: 'feed', forgot: 'forget', forgotten: 'forget', hung: 'hang', laid: 'lay', lay: 'lie', read: 'read', sold: 'sell', shot: 'shoot', shut: 'shut', sped: 'speed', stole: 'steal', struck: 'strike', swept: 'sweep', tore: 'tear', wore: 'wear', woken: 'wake', crept: 'creep', leapt: 'leap', fled: 'flee', snuck: 'sneak', dove: 'dive', lit: 'light', wept: 'weep', bit: 'bite', bitten: 'bite', chose: 'choose', chosen: 'choose', did: 'do', done: 'do', had: 'have', was: 'be', were: 'be' };
  const VERB = new Set(L(`go come run walk jump fly zoom roll spin hum glow beep buzz rattle squeak creak stop start fix break build make take get give see look watch wave smile laugh cry yell shout sing dance play eat drink sleep nap rest wake fall drop lift carry push pull press open close lock unlock clean sweep wash paint draw write read sit stand leave move turn shine light flash blink crash bump hit win lose find hide seek catch throw kick help chase grab hold keep put cut know think want need like love hate feel hear say tell ask answer call cheer clap shake shiver melt freeze explode burst bounce slide climb crawl race rush hurry dash wait work learn teach charge plug flood leak drip squeal whistle ring sound purr meow bark hiss stare glare grin giggle snore dream wonder worry fail pass become seem grow begin finish end land rise sink swim float hover power reboot load unload stack sort count check weld spark sparkle twinkle vanish appear disappear return arrive travel follow lead stay rust squeak beep stomp roar zap freeze save rescue protect guard fight trip slip skid tumble topple wobble tip spill splash pour fill empty smash crush bend twist fold snap pop crack tick tock flicker fade dim brighten scream whisper talk speak chat argue agree decide choose pick try touch tap poke hug pat pet feed bring buy sell send spend pay meet find use fix tighten loosen oil grease screw unscrew attach connect plug beep hop skip march marched stomp tiptoe sneak spy search explore discover invent design plan practice train test solve solve calculate measure lift drag tow haul deliver pack unpack wrap open shut lie lay ride drive steer park crash honk beep fly glide soar dive escape enter exit visit welcome thank forgive remember forget miss notice smell taste celebrate cheer applaud blow bite choose weep obey decode beat jam die cool heat warm fry boil cook bake mix stir clean polish shine glitter hiss honk vroom whirr whir clank clang clink thump bang boom crunch munch chew lick sniff yawn stretch scratch nibble pounce sneeze cough giggle wiggle jiggle shiver tremble hurry scurry scamper zip whiz whizz rocket blast launch orbit beam glow twirl swirl flip flop tumble zigzag`));
  // every word that appears in any item is known (so the fragment's own words never trip the dictionary)
  const KNOWN = new Set();
  [purpose.map((x) => x.t), you.map((x) => x.s), parts.map((x) => x.w.join(' ')), fragId.map((x) => x.s), fragFix.map((x) => x.s + ' ' + x.ex + ' ' + x.bank.join(' ')), kinds.map((x) => x.s), commas.map((x) => x.w.join(' ')), joins.map((x) => x.a + ' ' + x.b)]
    .flat().join(' ').toLowerCase().replace(/[^a-z0-9' -]/g, ' ').split(/\s+/).forEach((w) => w && KNOWN.add(w));
  const ALLW = [DET, PRON, OBJP, NAMES, NOUN, ADJ, ADV, PREP, CONJ, AUX, VERB];

  function stems(w) {
    const out = [w];
    if (IRREG[w]) out.push(IRREG[w]);
    if (/'s$/.test(w)) out.push(w.slice(0, -2));
    if (/s'$/.test(w)) out.push(w.slice(0, -1));
    if (/n't$/.test(w)) out.push(w.slice(0, -3), w === "can't" ? 'can' : w === "won't" ? 'will' : w.slice(0, -3));
    if (/ies$/.test(w)) out.push(w.slice(0, -3) + 'y');
    if (/ied$/.test(w)) out.push(w.slice(0, -3) + 'y');
    if (/ves$/.test(w)) out.push(w.slice(0, -3) + 'f', w.slice(0, -3) + 'fe');
    if (/es$/.test(w)) out.push(w.slice(0, -2));
    if (/s$/.test(w)) out.push(w.slice(0, -1));
    if (/ed$/.test(w)) { const b = w.slice(0, -2); out.push(b, b + 'e'); if (/(.)\1$/.test(b)) out.push(b.slice(0, -1)); }
    if (/ing$/.test(w)) { const b = w.slice(0, -3); out.push(b, b + 'e'); if (/(.)\1$/.test(b)) out.push(b.slice(0, -1)); }
    if (/er$/.test(w)) { const b = w.slice(0, -2); out.push(b, b + 'e'); if (/(.)\1$/.test(b)) out.push(b.slice(0, -1)); }
    if (/est$/.test(w)) { const b = w.slice(0, -3); out.push(b, b + 'e'); }
    if (/ily$/.test(w)) out.push(w.slice(0, -3) + 'y');
    return out;
  }
  // returns a Set of categories for a word, or null if unknown
  function cats(raw) {
    const w = raw.toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9'.-]+$/g, '').replace(/\.$/, '');
    if (!w) return new Set(['punct']);
    if (/^\d+$/.test(w)) return new Set(['det']);
    const c = new Set();
    const names = ['det', 'pron', 'objp', 'name', 'noun', 'adj', 'adv', 'prep', 'conj', 'aux', 'verb'];
    stems(w).forEach((s, i) => {
      ALLW.forEach((set, k) => {
        if (!set.has(s)) return;
        const n = names[k];
        if (i === 0 || n === 'verb' || n === 'noun' || n === 'adj' || n === 'aux') c.add(n);
      });
    });
    if (/ly$/.test(w)) { const b = w.slice(0, -2); if (ADJ.has(b) || ADJ.has(b.replace(/i$/, 'y')) || ADJ.has(b + 'le')) c.add('adv'); }
    if (/ing$/.test(w) && c.has('verb')) c.add('adj');
    if (/ed$/.test(w) && c.has('verb')) c.add('adj');
    if (w === 'mr' || w === 'mrs' || w === 'ms' || w === 'dr') c.add('name');
    if (!c.size && KNOWN.has(w)) c.add('other');
    return c.size ? c : null;
  }
  const words = (s) => s.replace(/[,;:!?"]/g, ' ').replace(/\.(?=\s|$)/g, ' ').split(/\s+/).filter(Boolean);
  function unknownWords(s) { return words(s).filter((w) => !cats(w)); }
  const isA = (w, k) => { const c = cats(w); return !!(c && c.has(k)); };
  const isNounish = (w) => isA(w, 'noun') || isA(w, 'name') || isA(w, 'pron');
  const isVerbish = (w) => isA(w, 'verb') || isA(w, 'aux');
  // a clause = something noun-ish, then later a verb
  function hasClause(ws) {
    const n = ws.findIndex(isNounish);
    if (n < 0) return false;
    return ws.slice(n + 1).some(isVerbish);
  }

  // ---------- typed repair checker ----------
  const SUBS = ['because', 'when', 'if', 'although', 'since', 'unless', 'while', 'after', 'before'];
  function norm(s) { return s.toLowerCase().replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim(); }
  // fmt: auto-fix capital/end mark so a right repair is never failed for a missing period
  function tidy(raw) {
    let s = (raw || '').replace(/\s+/g, ' ').trim();
    const notes = [];
    if (s && /^[a-z]/.test(s)) { s = s.charAt(0).toUpperCase() + s.slice(1); notes.push('capital letter'); }
    if (s && !/[.!?]$/.test(s)) { s += '.'; notes.push('end mark'); }
    return { s, notes };
  }
  function fmtTip(notes) { return notes.length ? 'Robo-editor added the ' + notes.join(' and the ') + ' for you. Every sentence needs both!' : ''; }

  function checkFix(item, raw) {
    const t = tidy(raw); const s = t.s;
    if (s.length < 4) return { ok: false, msg: 'Type a whole sentence first.' };
    const unk = unknownWords(s);
    if (unk.length) return { ok: false, free: true, bank: true, msg: 'Robo-dictionary does not know "' + unk.slice(0, 2).join('", "') + '". Use real words (tap a word chip below for ideas).' };
    const core = norm(item.s);
    const low = norm(s);
    const first = core.split(' ')[0];
    const coreNoSub = core.split(' ').slice(1).join(' ');
    if (item.need === 'dep' && low === coreNoSub) return { ok: true, tip: 'Clever: you removed "' + first + '", so the thought is complete. ' + fmtTip(t.notes) };
    const at = low.indexOf(core);
    if (at < 0) return { ok: false, msg: 'Keep the fragment\'s words ("' + item.s.replace(/[.!?]$/, '') + '") and ADD the missing part.' };
    const before = words(s.slice(0, at)); // original case
    const afterStr = s.slice(at + core.length).replace(/^\s*,/, '').replace(/[.!?]$/, '').trim();
    const after = words(afterStr);
    const tip = fmtTip(t.notes);
    if (item.need === 'subj') {
      if (!before.length) return { ok: false, msg: 'Who or what did it? Add a subject IN FRONT, like "The robot ' + core + '."' };
      if (after.length) return { ok: false, msg: 'Just add a WHO in front; keep the rest of the sentence the same.' };
      const last = before[before.length - 1];
      const allNP = before.every((w) => ['det', 'adj', 'noun', 'name', 'pron', 'objp'].some((k) => isA(w, k)) || w.toLowerCase() === 'and');
      if (before.some((w) => isA(w, 'adv') && !isNounish(w) && !isA(w, 'adj'))) return { ok: false, msg: '"' + before.find((w) => isA(w, 'adv')) + '" tells HOW or WHEN, not WHO. Add a person or thing in front, like "The drone".' };
      if (!allNP || !isNounish(last) || (isA(last, 'det') && !isA(last, 'pron'))) return { ok: false, msg: 'Your added part needs to be a WHO or WHAT (a person, a thing, or he/she/it/they), like "The drone ' + core + '."' };
      if (before.length === 1 && isA(last, 'objp') && !isA(last, 'pron')) return { ok: false, msg: '"' + last + '" is an object word. Subjects use I, he, she, we, they: try "' + ({ me: 'I', him: 'He', them: 'They', us: 'We' }[last.toLowerCase()] || 'It') + '".' };
      return { ok: true, tip };
    }
    if (item.need === 'pred') {
      if (before.length) return { ok: false, msg: 'Keep the subject at the start, then add what it DID after it.' };
      if (!after.length) return { ok: false, msg: 'We know WHO. Now add what they DID after it, like "... waved at me."' };
      let i = 0; while (i < after.length - 1 && isA(after[i], 'adv') && !isVerbish(after[i])) i++;
      const v = after[i];
      if (!isVerbish(v)) return { ok: false, msg: '"' + after.join(' ') + '" has no action verb at the front. What did it DO? Like "waved", "fell", "is broken".' };
      if (isA(v, 'aux') && i === after.length - 1) return { ok: false, msg: '"' + v + '" needs more: ' + v + ' WHAT? Like "' + v + ' broken" or "' + v + ' asleep".' };
      return { ok: true, tip };
    }
    // dep: needs a full clause (subject + verb) before or after
    const add = after.length ? after : before;
    if (!add.length) return { ok: false, msg: 'Finish the thought: add a comma and WHAT HAPPENED, like "..., the robots cheered."' };
    if (!hasClause(add)) return { ok: false, msg: 'The added part "' + add.join(' ') + '" needs its own subject + verb, like "the robots cheered".' };
    if (after.length && s.charAt(s.toLowerCase().indexOf(core) + core.length) !== ',') return { ok: true, tip: ('Pro tip: when the "' + first + '" part comes first, put a comma after it. ' + tip).trim() };
    return { ok: true, tip };
  }

  // ---------- typed join checker (comma + FANBOYS) ----------
  const FANBOYS = ['for', 'and', 'nor', 'but', 'or', 'yet', 'so'];
  function checkJoin(item, raw) {
    const t = tidy(raw); const s = t.s;
    const low = s.toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]$/, '').trim();
    const A = item.a.toLowerCase(), B = item.b.toLowerCase();
    const ia = low.indexOf(A), ib = low.lastIndexOf(B);
    if (ia !== 0 || ib < 0) return { ok: false, msg: 'Keep both sentences\' words: start with "' + item.a + '" and end with "' + item.b + '".' };
    if (ib + B.length !== low.length) return { ok: false, msg: 'End with the second sentence: "...' + item.b + '."' };
    const mid = low.slice(A.length, ib); // e.g. ", so "
    const mw = mid.replace(/,/g, ' , ').split(/\s+/).filter(Boolean);
    const fw = mw.filter((w) => w !== ',');
    if (!fw.length) return { ok: false, msg: mid.indexOf(',') >= 0 ? 'That is a COMMA SPLICE: a comma alone cannot hold two sentences. Add a FANBOYS word after the comma.' : 'That is a RUN-ON: two sentences with nothing between them. Add a comma + a FANBOYS word.' };
    if (fw.length > 1 || FANBOYS.indexOf(fw[0]) < 0) return { ok: false, msg: 'Use ONE FANBOYS word between them: for, and, nor, but, or, yet, so.' };
    if (mw[0] !== ',') return { ok: false, msg: 'Almost! Two full sentences need a comma BEFORE "' + fw[0] + '": "' + item.a + ', ' + fw[0] + ' ' + item.b + '."' };
    if (mw[mw.length - 1] === ',') return { ok: false, msg: 'The comma goes BEFORE "' + fw[0] + '", not after it.' };
    if (item.f.indexOf(fw[0]) < 0) return { ok: false, msg: 'Comma is perfect, but does "' + fw[0] + '" fit the meaning? ' + item.hint };
    return { ok: true, tip: fmtTip(t.notes) };
  }

  window.RC_ITEMS = { TYPES, purpose, you, parts, fragId, FC, fragFix, KC, kinds, commas, joins, review, checkFix, checkJoin, SUBS, cats, unknownWords };
})();
