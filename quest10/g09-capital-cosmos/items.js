// CAPITAL COSMOS item bank (gap #9: capitalization + punctuation; gap #10: usage)
// Sentence syntax:  [[wrong|right]] = the ONE error (spaces allowed inside)
//                   {{text|key}}    = a decoy: looks suspicious but is CORRECT (key names the misconception)
(function () {
  const RULES = [
    { id: 'proper', name: 'Proper Nouns & Titles', icon: '🪐', color: '#38f2ff',
      rule: 'Capitalize the NAME of one specific person, place, or thing.<br>In titles, capitalize the first word and every important word. Small words (a, an, the, and, of, in, on, to) stay lowercase.',
      ex: 'We hiked [[mount washington|Mount Washington]] with our {{teacher|common}} last summer.',
      steps: ['Scan each word: is it the NAME of one specific thing?', '"mount washington" names ONE real mountain, so both words get capitals.', '"teacher" is not a name here, so it stays lowercase.'] },
    { id: 'days', name: 'Days, Months, Holidays (Not Seasons)', icon: '📅', color: '#ffd23f',
      rule: 'Days, months, and holidays get capitals: Monday, March, Thanksgiving.<br>Seasons do NOT: spring, summer, fall, winter.',
      ex: 'Every {{winter|season}} we go skating on [[new year\'s day|New Year\'s Day]]',
      steps: ['Find the time words: "winter" and "new year\'s day".', '"winter" is a season, so it stays lowercase.', 'New Year\'s Day is a holiday, so its words get capitals.'] },
    { id: 'family', name: 'Mom vs. my mom', icon: '👪', color: '#ff7ad9',
      rule: 'Use a capital for Mom, Dad, Grandma when the word is used as a NAME.<br>Test: swap in a real name. If it still works, capitalize. After my, your, his, our: lowercase.',
      ex: 'I told [[mom|Mom]] that {{my dad|mymom}} was home.',
      steps: ['Swap test: "I told Sarah" works, so "Mom" is a name here. Capital!', '"my Sarah" does not work, so "my dad" stays lowercase.', 'Fixed: I told Mom that my dad was home.'] },
    { id: 'dir', name: 'north vs. the North', icon: '🧭', color: '#7dff8a',
      rule: 'north, south, east, west are lowercase when they point the way (drive north).<br>Capitalize them when they NAME a region: the Midwest, the Deep South, the West Coast.',
      ex: 'We drove [[North|north]] to see our cousins in the {{Midwest|region}} last summer.',
      steps: ['"drove North": is it pointing a direction or naming a place?', 'It points the way, so it should be lowercase: north.', '"the Midwest" names a region, so its capital is correct.'] },
    { id: 'apos', name: 'Apostrophes: owner, plural, its/it\'s', icon: '🐾', color: '#ff9f43',
      rule: 'Owner gets an apostrophe: Rolf\'s toy, two dogs\' bowls. Just "more than one" gets NO apostrophe: three apples.<br>it\'s = it is (or it has). its = belongs to it.',
      ex: '[[Its|It\'s]] funny when Rolf licks {{its|its}} own paw.',
      steps: ['Say it out loud with "it is": "It is funny..." makes sense, so it needs the apostrophe: It\'s.', 'Second one: "licks it is own paw" makes no sense.', 'So that one means "belongs to it": its, no apostrophe. Already right!'] },
    { id: 'comma', name: 'Comma Jobs', icon: '☄️', color: '#b18cff',
      rule: 'Commas go between items in a list (eggs, milk, and bread), after an intro word or intro part (Yes, / However, / When the bell rang,),<br>and between a date and a year or a city and a state (July 4, 2026 / Austin, Texas).',
      ex: '[[However|However,]] we bought {{eggs,|ok}} milk, and bread.',
      steps: ['"However" is an intro word that starts the sentence.', 'Intro words need a comma after them: However,', '"eggs, milk, and bread" is a list, and its commas are already right.'] },
    { id: 'quote', name: 'Quotation Marks', icon: '💬', color: '#ff5d73',
      rule: 'Put quotation marks around the exact words someone says. The quote starts with a capital.<br>Commas and end marks go INSIDE the closing quotation mark: "We won!" yelled Parker.',
      ex: 'Parker said, [[we|"We]] won the space race!"',
      steps: ['Where do Parker\'s exact words start? At "we".', 'Open the quote there, and start it with a capital: "We', 'The ! is already inside the closing mark. Fixed: Parker said, "We won the space race!"'] },
    { id: 'usage', name: 'Usage: Verbs & Pronouns', icon: '🛡️', color: '#9be7ff',
      rule: 'The verb matches the REAL subject, not the words in between: The box of crayons IS. Irregular past: brought, swam, ran, has lain. Keep one tense.<br>Cover the extra name to test a pronoun: Leo and I went / gave it to Leo and me. One "no" word per idea. their / there / they\'re.',
      ex: 'The box of {{crayons|ok}} [[are|is]] on the shelf.',
      steps: ['What is on the shelf? The BOX (one box).', '"of crayons" is just extra information in between, so it does not decide the verb.', 'One box, so: The box of crayons is on the shelf.'] },
  ];

  const DECOY_MSG = {
    season: 'Seasons (spring, summer, fall, winter) stay lowercase. That word was already right.',
    mymom: 'After my, your, his, or our, family words stay lowercase. That one was already right.',
    direction: 'That word just points the way, so lowercase is right.',
    region: 'That word NAMES a region, so its capital is right.',
    common: 'That is a regular word, not the name of one specific thing, so lowercase is right.',
    plural: 'That word just means "more than one". No owner, so no apostrophe. Already right.',
    its: '"its" with no apostrophe means "belongs to it". That one was already right.',
    ok: 'That one already follows the rules.',
  };
  // which rule card explains each decoy
  const DECOY_RULE = { season: 'days', mymom: 'family', direction: 'dir', region: 'dir', common: 'proper', plural: 'apos', its: 'apos' };

  // ---------- ZAP items: click the wrong word, then pick (or type) the fix ----------
  // Distractors (d) are near-misses: the half-right fix a kid really makes.
  const Z = [
    // proper nouns & titles
    { r: 'proper', lv: 1, t: 'Parker\'s [[cat rolf|cat Rolf]] naps on the warm laptop every afternoon.', d: ['Cat Rolf', 'Cat rolf'], why: 'Rolf is the name of one specific cat, so it gets a capital. "cat" is just a kind of animal, so it stays lowercase.' },
    { r: 'proper', lv: 2, t: 'Our {{class|common}} wrote letters to the {{mayor|common}} of [[chicago, illinois.|Chicago, Illinois.]]', d: ['Chicago, illinois.', 'chicago, Illinois.'], why: 'Chicago and Illinois each name one specific place, so BOTH get capitals. ("mayor" stays lowercase because no name follows it.)' },
    { r: 'proper', lv: 2, t: 'Have you seen the movie [[finding nemo|Finding Nemo]] with your {{cousins?|common}}', d: ['Finding nemo', 'finding Nemo'], why: 'Titles: the first word and important words get capitals. Finding Nemo.' },
    { r: 'proper', lv: 3, t: 'The Statue of Liberty stands in [[new york harbor.|New York Harbor.]]', d: ['New York harbor.', 'new York Harbor.'], why: 'New York Harbor is the name of one specific harbor, so every word of the name is capitalized.' },
    { r: 'proper', lv: 3, t: 'Our class took a {{trip|common}} to the [[museum of science|Museum of Science]] in Boston.', d: ['Museum Of Science', 'museum of Science'], why: 'It is the name of one museum. Important words get capitals, but the small word "of" stays lowercase.' },
    { r: 'proper', lv: 3, t: 'My {{doctor|common}} works with [[dr. lopez|Dr. Lopez]] at the clinic.', d: ['dr. Lopez', 'Dr. lopez'], why: 'A title before a name (Dr. Lopez) is part of the name, so both get capitals. "my doctor" alone stays lowercase.', type: true },
    { r: 'proper', lv: 3, t: 'My [[Teacher, mrs. kim,|teacher, Mrs. Kim,]] showed us photos of Abraham Lincoln.', d: ['Teacher, Mrs. Kim,', 'teacher, mrs. Kim,'], why: '"teacher" after "my" is just a job word: lowercase. "Mrs. Kim" is her name, and the title Mrs. is part of the name: capitals.' },
    { r: 'proper', lv: 3, t: 'Through the {{telescope,|common}} we spotted a [[Comet near jupiter.|comet near Jupiter.]]', d: ['Comet near Jupiter.', 'comet near jupiter.'], why: '"a comet" is not the name of one specific comet, so lowercase. Jupiter IS a name, so it gets a capital.' },
    { r: 'proper', lv: 4, t: 'My brother laughed through the whole book [[Diary Of A Wimpy Kid.|Diary of a Wimpy Kid.]]', d: ['Diary of A Wimpy Kid.', 'diary of a wimpy kid.'], why: 'In titles, small words like "of" and "a" stay lowercase unless they are the first word.', type: true },
    { r: 'proper', lv: 4, t: 'This year, our class play is [[The Cat In The Hat.|The Cat in the Hat.]]', d: ['The cat in the hat.', 'the Cat in the Hat.'], why: 'The first word of a title is always capitalized ("The"), but small words in the middle ("in", "the") stay lowercase.' },
    { r: 'proper', lv: 4, t: 'We biked across the [[golden gate bridge|Golden Gate Bridge]] in San Francisco.', d: ['Golden gate Bridge', 'Golden Gate bridge'], why: 'Golden Gate Bridge is the name of one specific bridge, so all three words are capitalized.' },
    { r: 'proper', lv: 3, t: 'We visited a {{state park|common}} and then hiked [[mount washington.|Mount Washington.]]', d: ['Mount washington.', 'mount Washington.'], why: 'Mount Washington is one specific mountain, so both words get capitals. "a state park" is not a name.' },
    { r: 'proper', lv: 5, t: 'Rolf watched the {{birds|common}} while I read [[Harry Potter And The Goblet Of Fire.|Harry Potter and the Goblet of Fire.]]', d: ['Harry Potter and The Goblet of Fire.', 'Harry potter and the goblet of fire.'], why: 'Title rule: important words get capitals, but "and", "the", and "of" stay lowercase in the middle.' },
    { r: 'proper', lv: 4, t: 'We hiked {{west|direction}} for an hour to reach the [[grand canyon.|Grand Canyon.]]', d: ['Grand canyon.', 'grand Canyon.'], why: 'The Grand Canyon is a specific place, so both words get capitals. "west" just points the way.' },
    { r: 'proper', lv: 2, t: 'Our school is on [[maple street,|Maple Street,]] right next to the {{library.|common}}', d: ['Maple street,', 'maple Street,'], why: 'A street name is a proper noun: Maple Street.', type: true },

    // days, months, holidays, not seasons
    { r: 'days', lv: 1, t: 'Our field trip to the {{zoo|common}} is on [[friday, october 9.|Friday, October 9.]]', d: ['Friday, october 9.', 'friday, October 9.'], why: 'Days of the week AND months both get capitals: Friday, October 9.' },
    { r: 'days', lv: 2, t: 'We plant tomatoes every {{spring,|season}} usually on the first [[saturday in may.|Saturday in May.]]', d: ['Saturday in may.', 'saturday in May.'], why: 'Days (Saturday) and months (May) get capitals. Seasons like spring do not.' },
    { r: 'days', lv: 3, t: 'We build snow forts every [[Winter|winter]] in Vermont.', d: ['winters'], why: 'Seasons are not names, so "winter" stays lowercase.', type: true },
    { r: 'days', lv: 3, t: 'In the [[Spring and Summer,|spring and summer,]] Rolf chases butterflies through the garden.', d: ['Spring and summer,', 'spring and Summer,'], why: 'Seasons stay lowercase, ALL of them: spring and summer.' },
    { r: 'days', lv: 2, t: 'We eat turkey with our {{cousins|common}} on [[thanksgiving day.|Thanksgiving Day.]]', d: ['Thanksgiving day.', 'thanksgiving Day.'], why: 'Thanksgiving Day is the full name of a holiday, so both words get capitals.' },
    { r: 'days', lv: 3, t: 'School starts on the first [[tuesday in september.|Tuesday in September.]]', d: ['Tuesday In September.', 'Tuesday in september.'], why: 'Days and months get capitals: Tuesday, September. The small word "in" does not.' },
    { r: 'days', lv: 3, t: 'We rake leaves every {{autumn,|season}} and we shovel snow from [[december to february.|December to February.]]', d: ['December to february.', 'december to February.'], why: 'Months get capitals (December, February); seasons (autumn) do not.' },
    { r: 'days', lv: 4, t: 'Last [[Fall,|fall,]] our team won every soccer game in October.', d: ['falls,'], why: '"fall" is a season, so it stays lowercase even though October (a month) is capitalized.', type: true },
    { r: 'days', lv: 4, t: 'The library is closed on [[New year\'s day.|New Year\'s Day.]]', d: ['New year\'s Day.', 'new Year\'s day.'], why: 'A holiday name gets capitals on every important word: New Year\'s Day.' },
    { r: 'days', lv: 4, t: 'This {{summer,|season}} we will visit Grandma on the [[fourth of july.|Fourth of July.]]', d: ['Fourth Of July.', 'fourth of July.'], why: 'The Fourth of July is a holiday: capitalize Fourth and July, but "of" stays lowercase.', type: true },
    { r: 'days', lv: 3, t: 'My cousin visits from [[december 20 to january 2,|December 20 to January 2,]] when the {{winter|season}} snow begins.', d: ['December 20 to january 2,', 'december 20 to January 2,'], why: 'Months get capitals (December, January); the season word "winter" does not.' },
    { r: 'days', lv: 4, t: 'The {{summer|season}} reading contest ends on [[labor day.|Labor Day.]]', d: ['labor Day.', 'Labor day.'], why: 'Labor Day is a holiday, so both words get capitals. "summer" stays lowercase.' },

    // family words
    { r: 'family', lv: 2, t: 'Can [[mom|Mom]] drive us to practice after school?', d: ['my Mom'], why: 'Swap test: "Can Sarah drive us" works, so Mom is used as a name. Capital!', type: true },
    { r: 'family', lv: 3, t: 'My [[Mom and Dad|mom and dad]] make the best pancakes in the world.', d: ['mom and Dad', 'Mom and dad'], why: '"My" covers BOTH words: my mom and (my) dad. After "my", family words are lowercase.' },
    { r: 'family', lv: 3, t: 'Yesterday [[dad and my Uncle|Dad and my uncle]] said that {{my mom|mymom}} would pick us up.', d: ['Dad and My Uncle', 'dad and my uncle'], why: 'Swap test: "Yesterday Sam said" works, so Dad is a name: capital. "my uncle" has "my": lowercase.' },
    { r: 'family', lv: 3, t: 'I helped {{my grandma|mymom}} bake bread, and then [[grandpa joe|Grandpa Joe]] ate three slices.', d: ['grandpa Joe', 'Grandpa joe'], why: 'Grandpa Joe is a family title used with a name, so both words get capitals. "my grandma" stays lowercase.' },
    { r: 'family', lv: 4, t: 'Our [[Uncle and Aunt|uncle and aunt]] live in Texas with their two dogs.', d: ['uncle and Aunt', 'Uncle and aunt'], why: '"Our" covers both words, so both stay lowercase: our uncle and aunt.' },
    { r: 'family', lv: 4, t: 'We visited [[aunt rosa|Aunt Rosa]] after {{my dad|mymom}} finished work.', d: ['aunt Rosa', 'Aunt rosa'], why: 'Aunt Rosa is a title plus a name, so both get capitals. "my dad" stays lowercase.' },
    { r: 'family', lv: 4, t: 'Please pass the [[salt dad.|salt, Dad.]]', d: ['salt, dad.', 'salt Dad.'], why: 'When you talk TO someone, the family word is a name (capital), and a comma sets it off: "Please pass the salt, Dad."' },
    { r: 'family', lv: 4, t: '{{My aunt|mymom}} and [[uncle ray|Uncle Ray]] took us to the aquarium.', d: ['uncle Ray', 'Uncle ray'], why: 'Uncle Ray is a title plus a name: both capitals. "My aunt" stays lowercase.' },
    { r: 'family', lv: 4, t: 'Leo said that [[his Dad coaches the tigers.|his dad coaches the Tigers.]]', d: ['his Dad coaches the Tigers.', 'his dad coaches the tigers.'], why: 'After "his", family words are lowercase. The team name Tigers IS a name, so it gets a capital.' },
    { r: 'family', lv: 3, t: 'Did [[grandma remember to feed rolf?|Grandma remember to feed Rolf?]]', d: ['grandma remember to feed Rolf?', 'Grandma remember to feed rolf?'], why: 'Swap test: "Did Ana remember" works, so Grandma is a name. Rolf is a name too. Two capitals.' },
    { r: 'family', lv: 5, t: 'Ask [[grandpa whether my Mom|Grandpa whether my mom]] already called.', d: ['Grandpa whether my Mom', 'grandpa whether my mom'], why: 'No "my" before Grandpa and the swap test works ("Ask Leo"), so: Grandpa. But "my mom" has "my", so: lowercase.' },

    // directions vs regions
    { r: 'dir', lv: 2, t: 'This {{fall,|season}} the geese flew [[South toward florida.|south toward Florida.]]', d: ['South toward Florida.', 'south toward florida.'], why: 'The geese flew in a direction, so "south" is lowercase. Florida is the name of a state: capital.' },
    { r: 'dir', lv: 3, t: 'My cousins live in the [[deep south,|Deep South,]] where it is hot in July.', d: ['Deep south,', 'deep South,'], why: '"the Deep South" is the name of a region of the country, so both words get capitals.', type: true },
    { r: 'dir', lv: 3, t: 'Drive two miles [[North on main street|north on Main Street]] and turn left at the gas station.', d: ['North on Main Street', 'north on main street'], why: '"north" points the way to drive: lowercase. Main Street is the name of a street: capitals.' },
    { r: 'dir', lv: 4, t: 'Pioneers crossed the plains to settle the [[wild west.|Wild West.]]', d: ['Wild west.', 'wild West.'], why: '"the Wild West" is the name of a region in history, so both words get capitals.' },
    { r: 'dir', lv: 3, t: 'Our house faces [[East toward lake erie,|east toward Lake Erie,]] so the sunrise wakes up Rolf every morning.', d: ['East toward Lake Erie,', 'east toward lake erie,'], why: 'The house faces a direction, so "east" is lowercase. Lake Erie is the name of one lake: capitals.' },
    { r: 'dir', lv: 3, t: 'Huge apple orchards fill the [[pacific northwest|Pacific Northwest]] near Seattle.', d: ['Pacific northwest', 'pacific Northwest'], why: '"the Pacific Northwest" names a region, so both words get capitals.', type: true },
    { r: 'dir', lv: 4, t: 'The storm moved [[Northeast|northeast]] toward the coast of Maine.', d: ['NorthEast', 'North-East'], why: 'The storm moved in a direction, so "northeast" is lowercase, one word.' },
    { r: 'dir', lv: 5, t: 'Grandma grew up in the [[midwest,|Midwest,]] but now she lives {{south|direction}} of Boston.', d: ['Mid-West,', 'MidWest,'], why: '"the Midwest" names a region: one capital at the start, one word. "south of Boston" just points the way: lowercase.' },
    { r: 'dir', lv: 4, t: 'The [[west coast|West Coast]] has giant redwood trees.', d: ['West coast', 'west Coast'], why: 'The West Coast names a region, so both words get capitals.' },

    // apostrophes
    { r: 'apos', lv: 2, t: '[[Rolfs|Rolf\'s]] favorite toy is a squeaky mouse.', d: ['Rolfs\'', 'Rolfs\'s'], why: 'The toy belongs to Rolf (one owner), so add \'s: Rolf\'s.' },
    { r: 'apos', lv: 3, t: 'I bought three [[apple\'s|apples]] at the market.', d: ['apples\'', 'apple'], why: '"apples" just means more than one apple. Nobody owns anything, so no apostrophe.' },
    { r: 'apos', lv: 3, t: 'The cat licked [[it\'s|its]] paw after dinner.', d: ['its\'', 'it is'], why: 'Test it: "licked it is paw" makes no sense. The paw belongs to it, so: its.', type: true },
    { r: 'apos', lv: 3, t: '[[Its|It\'s]] too cold to play outside today.', d: ['Its\'', 'Its\'s'], why: 'Test it: "It is too cold" makes sense, so use the contraction It\'s.' },
    { r: 'apos', lv: 4, t: 'The {{students|plural}} waited outside [[Principal Diazs|Principal Diaz\'s]] office.', d: ['Principal Diazs\'', 'principal Diaz\'s'], why: 'The office belongs to one person, Principal Diaz, so add \'s. The title right before her name gets a capital too. "students" is just a plural.' },
    { r: 'apos', lv: 4, t: 'The three [[girl\'s|girls\']] jackets were piled on one chair.', d: ['girls', 'girls\'s'], why: 'Three girls own the jackets. Plural owner ending in s: add just an apostrophe: girls\'.', type: true },
    { r: 'apos', lv: 4, t: 'My two [[brother\'s|brothers]] share a bedroom with bunk beds.', d: ['brothers\'', 'brother'], why: '"brothers" just means more than one brother. They are not owning anything in this sentence.' },
    { r: 'apos', lv: 4, t: 'The team lost {{its|its}} first game, but [[its|it\'s]] going to win the next one.', d: ['its\'', 'it'], why: '"it is going to win" makes sense, so it needs It\'s. The first "its" (belongs to the team) is already right.', type: true },
    { r: 'apos', lv: 5, t: 'The [[childrens\'|children\'s]] coats hung on the hooks.', d: ['childrens', 'childrens\'s'], why: '"children" is already plural without an s, so add \'s: children\'s.' },
    { r: 'apos', lv: 5, t: 'Both [[teacher\'s|teachers\']] cars were parked by the gym.', d: ['teachers', 'teacher\'s\''], why: 'Two teachers own the cars. Plural ending in s: put the apostrophe after the s: teachers\'.' },
    { r: 'apos', lv: 3, t: 'Rolf chased the {{mice|plural}} and the [[bird\'s|birds]] around the yard.', d: ['birds\'', 'birds\'s'], why: '"birds" is just more than one bird. No owner, so no apostrophe.' },
    { r: 'apos', lv: 4, t: '[[Whos|Who\'s]] ready for the science fair on Monday?', d: ['Whose', 'Whos\''], why: 'Who\'s = who is. "Who is ready" makes sense, so use the apostrophe. (Whose means "belongs to whom".)' },
    { r: 'apos', lv: 5, t: 'The {{Smiths|plural}} moved next door, and the [[Smiths|Smiths\']] dog barks at night.', d: ['Smith\'s', 'Smiths\'s'], why: 'The dog belongs to the Smiths (a whole family, plural). Plural ending in s: add just an apostrophe. The first "Smiths" is only a plural.' },

    // commas
    { r: 'comma', lv: 2, t: 'Astronauts need [[helmets|helmets,]] boots, and oxygen tanks.', d: ['helmets;', 'helmets.'], why: 'Items in a list are separated by commas: helmets, boots, and oxygen tanks.' },
    { r: 'comma', lv: 2, t: '[[Well|Well,]] that was the hardest test ever.', d: ['Well.', 'Well;'], why: '"Well" is an intro word, so a comma follows it.' },
    { r: 'comma', lv: 3, t: '[[However|However,]] the rocket did not launch on time.', d: ['However.', 'However;'], why: 'Intro words like "However" are followed by a comma.', type: true },
    { r: 'comma', lv: 3, t: 'We moved to [[Austin|Austin,]] Texas, last summer.', d: ['Austin.', 'Austin;'], why: 'Put a comma between a city and its state: Austin, Texas.' },
    { r: 'comma', lv: 3, t: 'Astronauts first landed on the moon on July [[20|20,]] 1969.', d: ['20.', '20;'], why: 'Put a comma between the day and the year: July 20, 1969.' },
    { r: 'comma', lv: 3, t: 'After we finished [[lunch|lunch,]] we raced to the playground.', d: ['lunch.', 'lunch;'], why: '"After we finished lunch" is an intro part with its own subject and verb, so a comma marks where it ends.' },
    { r: 'comma', lv: 5, t: 'On Saturday, September 12, [[2026|2026,]] we will launch our model rocket.', d: ['2026.', '2026;'], why: 'When a full date comes in the middle of a sentence, a comma also goes after the year.', type: true },
    { r: 'comma', lv: 4, t: 'My aunt lives at 45 Pine Road, [[Denver|Denver,]] Colorado.', d: ['Denver.', 'Denver;'], why: 'In an address, a comma separates the city and the state: Denver, Colorado.' },
    { r: 'comma', lv: 3, t: '[[Actually|Actually,]] the sun is a star.', d: ['Actually.', 'Actually;'], why: '"Actually" is an intro word, so a comma follows it.' },
    { r: 'comma', lv: 4, t: 'When the bell [[rang|rang,]] everyone ran to the window.', d: ['rang.', 'rang;'], why: 'A sentence that starts with a "When..." part needs a comma where that intro part ends.' },
    { r: 'comma', lv: 3, t: 'Rolf [[jumped|jumped,]] spun, and landed on his feet.', d: ['jumped.', 'jumped;'], why: 'A list of actions needs commas too: jumped, spun, and landed.' },
    { r: 'comma', lv: 4, t: 'Grandma was born on June [[5|5,]] 1960, in Ohio.', d: ['5.', '5;'], why: 'A comma goes between the day and the year: June 5, 1960.' },

    // quotation marks
    { r: 'quote', lv: 3, t: 'Mom said, [[come|"Come]] inside for dinner."', d: ['"come', 'Come"'], why: 'Open the quotation where Mom\'s exact words begin, and start the quote with a capital: "Come' },
    { r: 'quote', lv: 4, t: '"Look at that [[comet"!|comet!"]] shouted Parker.', d: ['comet!', 'comet",'], why: 'The exclamation mark belongs to Parker\'s words, so it goes INSIDE the closing quotation mark.' },
    { r: 'quote', lv: 3, t: '[[Where|"Where]] is my telescope?" asked Leo.', d: ['Where"', '"where'], why: 'Leo\'s words begin at "Where", so open the quotation there.' },
    { r: 'quote', lv: 4, t: 'The coach [[said|said,]] "Run two more laps."', d: ['said.', 'said"'], why: 'Put a comma after "said" right before the quotation starts.', type: true },
    { r: 'quote', lv: 4, t: '"I love this [[game".|game,"]] said Parker.', d: ['game",', 'game."'], why: 'When the sentence keeps going ("said Parker"), the quote ends with a comma, and the comma goes INSIDE the quotation mark.', type: true },
    { r: 'quote', lv: 3, t: 'The vet said, [["he|"He]] is a very healthy cat."', d: ['he"', '"HE'], why: 'A quoted sentence starts with a capital letter: "He is..."' },
    { r: 'quote', lv: 4, t: '"Can we go to the [[planetarium?|planetarium?"]] asked Maya.', d: ['planetarium"?', 'planetarium,"'], why: 'Maya\'s question ends at "planetarium", so close the quotation after the question mark.' },
    { r: 'quote', lv: 5, t: 'Dad asked, "Who left the door [[open"?|open?"]]', d: ['open."', 'open"'], why: 'Dad\'s words are the question, so the ? goes INSIDE the closing quotation mark.' },
    { r: 'quote', lv: 3, t: '[[we|"We]] won the robot contest!" yelled the team.', d: ['"we', 'We"'], why: 'Open the quote where the team\'s words begin and use a capital: "We' },
    { r: 'quote', lv: 4, t: 'Grandpa [[whispered|whispered,]] "Look, a shooting star!"', d: ['whispered.', 'whispered;'], why: 'A comma goes after "whispered", right before the quotation starts.' },
    { r: 'quote', lv: 5, t: '"Rolf, please get off the [[keyboard".|keyboard,"]] I said.', d: ['keyboard",', 'keyboard."'], why: 'The sentence continues with "I said", so the quote ends with a comma, INSIDE the quotation mark.' },

    // usage (gap 10): agreement with interrupting phrases, irregular past, tense, pronoun case, double negatives, homophones
    { r: 'usage', lv: 3, t: 'The box of crayons [[are|is]] on the top shelf.', d: ['were', 'be'], why: 'The subject is "box" (one box). "of crayons" is extra information in between, so: is.' },
    { r: 'usage', lv: 4, t: 'One of my friends [[have|has]] a pet snake.', d: ['have got', 'are having'], why: 'The subject is "One" (one friend). "of my friends" is in between, so the verb is singular: has.' },
    { r: 'usage', lv: 4, t: 'The stars in the night sky [[shines|shine]] brightly tonight.', d: ['is shining', 'shined'], why: 'The subject is "stars" (many). "in the night sky" is in between, so do not match "sky": The stars shine.' },
    { r: 'usage', lv: 4, t: 'The players on our team [[is|are]] tired after practice.', d: ['was', 'has been'], why: 'The subject is "players" (many), not "team". Many players: are.' },
    { r: 'usage', lv: 5, t: 'The flock of geese [[fly|flies]] south every fall.', d: ['flys', 'are flying'], why: 'The subject is "flock" (one flock), so the verb is singular: flies. (y changes to i, then add -es.)' },
    { r: 'usage', lv: 3, t: 'Mom [[brang|brought]] cupcakes to school yesterday.', d: ['brung', 'bringed'], why: '"bring" is irregular. Its past tense is "brought" (not brang, brung, or bringed).', type: true },
    { r: 'usage', lv: 3, t: 'We [[swimmed|swam]] across the lake last summer.', d: ['swum', 'swimming'], why: '"swim" is irregular: today I swim, yesterday I swam, I have swum. "Last summer" needs: swam.' },
    { r: 'usage', lv: 5, t: 'My library book has [[laid|lain]] on the floor all week.', d: ['layed', 'lied'], why: '"lie" (to rest) is irregular: lie, lay, has lain. The book is resting, so: has lain. ("laid" is for putting something down.)' },
    { r: 'usage', lv: 4, t: 'Rolf jumped on the table and [[knocks|knocked]] over my milk.', d: ['knock', 'is knocking'], why: 'Keep one tense. "jumped" is past, so the second verb is past too: knocked.' },
    { r: 'usage', lv: 4, t: 'When the bell rang, everyone [[grabs|grabbed]] their backpacks.', d: ['grab', 'grabbing'], why: 'Keep one tense. "rang" is past, so: grabbed.' },
    { r: 'usage', lv: 4, t: 'Mom gave the tickets to Leo and [[I|me]].', d: ['myself', 'mine'], why: 'Cover up "Leo and": "Mom gave the tickets to me" sounds right. After "to", use me.' },
    { r: 'usage', lv: 4, t: 'Leo and [[me|I]] watched the meteor shower.', d: ['myself', 'mine'], why: 'Cover up "Leo and": "I watched" sounds right, "me watched" does not. Subjects use I.' },
    { r: 'usage', lv: 5, t: 'Just between you and [[I|me]], this test was easy.', d: ['myself', 'mine'], why: 'After "between", use me: between you and me. (Test: "between us", not "between we".)', type: true },
    { r: 'usage', lv: 4, t: 'Rolf doesn\'t want [[no|any]] dinner tonight.', d: ['none', 'nothing'], why: '"doesn\'t" is already the "no" word. Two no-words cancel out, so use "any".' },
    { r: 'usage', lv: 4, t: 'There [[isn\'t nobody|isn\'t anybody]] in the classroom.', d: ['ain\'t nobody', 'isn\'t nobody\'s'], why: '"isn\'t" + "nobody" is a double negative. Keep one no-word: There isn\'t anybody (or: There is nobody).' },
    { r: 'usage', lv: 3, t: '[[Their|They\'re]] going to the planetarium tomorrow.', d: ['There', 'Theyre'], why: 'Test it: "They are going" makes sense, so use they\'re.' },
    { r: 'usage', lv: 3, t: 'Please put your telescope over [[their|there]] by the window.', d: ['they\'re', 'thier'], why: '"there" is a place (it has "here" inside it). "their" means belongs to them.' },
    { r: 'usage', lv: 4, t: 'The kids left [[there|their]] lunches on the bus.', d: ['they\'re', 'thier'], why: 'The lunches belong to the kids, so use the owner word: their.' },
  ];

  // ---------- PICK items: which transmission is correct? (first choice is correct; shuffled at runtime) ----------
  const P = [
    { r: 'apos', lv: 3, c: ['The cat chased its tail.', 'The cat chased it\'s tail.', 'The cat chased its\' tail.'], why: 'The tail belongs to the cat: its (no apostrophe).' },
    { r: 'apos', lv: 3, c: ['It\'s my turn to feed Rolf.', 'Its my turn to feed Rolf.', 'Its\' my turn to feed Rolf.'], why: '"It is my turn" makes sense, so: It\'s.' },
    { r: 'apos', lv: 4, c: ['Both boys\' bikes have flat tires.', 'Both boy\'s bikes have flat tires.', 'Both boys bikes have flat tires.'], why: 'Two boys own the bikes: plural owner ending in s gets just an apostrophe: boys\'.' },
    { r: 'apos', lv: 5, c: ['The children\'s toys were everywhere.', 'The childrens\' toys were everywhere.', 'The childrens toys were everywhere.'], why: '"children" is already plural (no s), so add \'s: children\'s.' },
    { r: 'days', lv: 3, c: ['We swim every summer, mostly in July.', 'We swim every Summer, mostly in July.', 'We swim every summer, mostly in july.'], why: 'Seasons lowercase (summer), months capitalized (July).' },
    { r: 'family', lv: 4, c: ['I asked Mom if my dad could come.', 'I asked mom if my Dad could come.', 'I asked Mom if my Dad could come.'], why: '"asked Mom" is a name (capital). "my dad" has "my" (lowercase).' },
    { r: 'dir', lv: 4, c: ['We drove north to visit the Midwest.', 'We drove North to visit the midwest.', 'We drove north to visit the midwest.'], why: 'north points the way (lowercase); the Midwest names a region (capital).' },
    { r: 'comma', lv: 4, c: ['On May 5, 2026, we flew to Denver, Colorado.', 'On May 5 2026, we flew to Denver, Colorado.', 'On May, 5, 2026, we flew to Denver Colorado.'], why: 'Date: May 5, 2026, (comma between day and year, and after the year). Place: Denver, Colorado.' },
    { r: 'quote', lv: 4, c: ['"Watch out!" yelled Dad.', '"Watch out"! yelled Dad.', '"Watch out! yelled Dad."'], why: 'Only Dad\'s words go inside the quotes, and the ! goes inside too.' },
    { r: 'proper', lv: 4, c: ['We read Hatchet and The Secret Garden.', 'We read hatchet and the secret garden.', 'We read Hatchet And The Secret Garden.'], why: 'Titles get capitals, but the joining word "and" between two titles is not part of either title.' },
    { r: 'comma', lv: 4, c: ['Well, we need eggs, milk, and bread.', 'Well we need eggs, milk, and bread.', 'Well, we need, eggs, milk, and bread.'], why: 'Comma after the intro word "Well", and commas between list items. No comma before the list starts.' },
    { r: 'quote', lv: 4, c: ['Leo asked, "Are you ready?"', 'Leo asked, "are you ready"?', 'Leo asked "Are you ready?"'], why: 'Comma after "asked", capital to start the quote, and the ? inside the closing mark.' },
  ];

  // ---------- Gap 10 usage picks (sector 5 + boss shield generators) ----------
  const U = [
    { r: 'usage', lv: 4, c: ['The box of crayons is on the shelf.', 'The box of crayons are on the shelf.', 'The box of crayons were on the shelf.'], why: 'The subject is "box" (one box). "of crayons" is just in between, so: is.' },
    { r: 'usage', lv: 4, c: ['Rolf and I built a fort.', 'Rolf and me built a fort.', 'Me and Rolf built a fort.'], why: 'Cover up "Rolf and": "I built a fort" sounds right, "me built" does not.' },
    { r: 'usage', lv: 5, c: ['This secret is between you and me.', 'This secret is between you and I.', 'This secret is between I and you.'], why: 'After "between", use me: between you and me.' },
    { r: 'usage', lv: 5, c: ['They\'re bringing their telescope over there.', 'Their bringing they\'re telescope over there.', 'There bringing their telescope over they\'re.'], why: 'they\'re = they are; their = belongs to them; there = a place.' },
    { r: 'usage', lv: 4, c: ['Yesterday we swam and brought snacks.', 'Yesterday we swimmed and brought snacks.', 'Yesterday we swam and bringed snacks.'], why: 'Irregular past tense: swim becomes swam, bring becomes brought.' },
    { r: 'usage', lv: 4, c: ['I don\'t have any homework.', 'I don\'t have no homework.', 'I don\'t got no homework.'], why: 'One "no" word per idea. "don\'t" + "no" is a double negative, so use "any".' },
    { r: 'usage', lv: 5, c: ['The stack of books on the desks is tall.', 'The stack of books on the desks are tall.', 'The stack of books on the desks were tall.'], why: 'The real subject is "stack" (one), so: is.' },
    { r: 'usage', lv: 5, c: ['Rolf has lain on my bed all day.', 'Rolf has laid on my bed all day.', 'Rolf has layed on my bed all day.'], why: '"lie" (to rest) is irregular: lie, lay, has lain. Rolf is resting, not putting something down, so: has lain.' },
    { r: 'usage', lv: 4, c: ['Yesterday we went to the park and played tag.', 'Yesterday we went to the park and play tag.', 'Yesterday we go to the park and played tag.'], why: 'Keep one tense. "Yesterday" means past, so BOTH verbs are past: went, played.' },
    { r: 'usage', lv: 5, c: ['The cookies in the jar are gone.', 'The cookies in the jar is gone.', 'The cookies in the jar was gone.'], why: 'The subject is "cookies" (many), not "jar". Many cookies: are.' },
  ];

  // ---------- LIGHTNING rounds: one blank, two near-miss words, rapid fire ----------
  // [rule, sentence with {} for the blank, right word, wrong word, why]
  const L = [
    ['days', 'We go camping every {} near the lake.', 'summer', 'Summer', 'Seasons stay lowercase, even when they feel important.'],
    ['days', 'The county fair opens on {}.', 'Labor Day', 'labor day', 'Labor Day is a holiday, so both words get capitals.'],
    ['days', 'Our spelling test is next {}.', 'Wednesday', 'wednesday', 'Days of the week always get a capital.'],
    ['proper', 'We crossed the {} on a ferry.', 'Mississippi River', 'mississippi river', 'The name of one specific river gets capitals.'],
    ['proper', 'Our class walked along the {} near school.', 'river', 'River', 'Just "a river", not the name of one: lowercase.'],
    ['proper', 'My favorite book is {}.', 'Charlotte\'s Web', 'Charlotte\'s web', 'Every important word in a title gets a capital.'],
    ['proper', 'Our {} gave a speech at the assembly.', 'principal', 'Principal', 'A job word with no name after it stays lowercase.'],
    ['family', '{}, can Rolf sleep on my bed tonight?', 'Mom', 'mom', 'You are talking TO her, so Mom is used as a name: capital.'],
    ['family', 'I asked my {} for help with fractions.', 'dad', 'Dad', 'After "my", family words stay lowercase.'],
    ['family', 'Is {} coming to dinner on Sunday?', 'Grandma', 'grandma', 'Swap test: "Is Ana coming" works, so it is a name: capital.'],
    ['family', 'Her {} lives on a farm in Ohio.', 'aunt', 'Aunt', 'After "her", family words stay lowercase.'],
    ['dir', 'Turn {} at the next traffic light.', 'west', 'West', 'Pointing the way: lowercase.'],
    ['dir', 'Our family moved to the {} last year.', 'West Coast', 'west coast', 'The West Coast names a region: capitals.'],
    ['dir', 'Many farmers in the {} grow corn.', 'Midwest', 'midwest', 'The Midwest names a region: capital.'],
    ['dir', 'The geese flew {} in October.', 'south', 'South', 'The geese flew in a direction: lowercase.'],
    ['apos', 'The {} tail is long and fluffy.', 'cat\'s', 'cats', 'One cat owns the tail, so: cat\'s.'],
    ['apos', 'Rolf spotted three {} in the barn.', 'mice', 'mice\'s', '"mice" is already plural, and nothing is owned: no apostrophe.'],
    ['apos', '{} raining again, so recess is inside.', 'It\'s', 'Its', '"It is raining" makes sense, so: It\'s.'],
    ['apos', 'The robot lost {} battery cover.', 'its', 'it\'s', 'The cover belongs to the robot: its (no apostrophe).'],
    ['apos', 'All of the {} lockers are painted blue.', 'students\'', 'student\'s', 'Many students own the lockers. Plural ending in s: students\'.'],
    ['apos', 'We picked six {} at the orchard.', 'peaches', 'peach\'s', 'Just more than one peach: no apostrophe.'],
    ['apos', 'The two {} bedroom is a mess.', 'boys\'', 'boy\'s', 'TWO boys share the room. Plural owner ending in s: boys\'.'],
    ['apos', '{} jacket is on the floor?', 'Whose', 'Who\'s', '"Who is jacket" makes no sense. Whose = belongs to whom.'],
    ['usage', 'The bag of apples {} too heavy to lift.', 'is', 'are', 'The subject is "bag" (one bag), so: is.'],
    ['usage', 'Leo and {} built a robot for the fair.', 'I', 'me', 'Cover "Leo and": "I built" sounds right.'],
    ['usage', 'Grandpa gave the map to Leo and {}.', 'me', 'I', 'Cover "Leo and": "gave the map to me". After "to", use me.'],
    ['usage', 'Yesterday Mom {} cookies to my class.', 'brought', 'brung', 'Irregular past of bring: brought.'],
    ['usage', 'Rolf has {} in the sun all morning.', 'lain', 'laid', 'Resting: lie, lay, has lain.'],
    ['usage', 'We don\'t have {} snacks left.', 'any', 'no', '"don\'t" is already the no-word: use any.'],
    ['usage', '{} going to the space museum on Friday.', 'They\'re', 'Their', '"They are going" makes sense: They\'re.'],
    ['usage', 'The kids in my class {} pizza day.', 'love', 'loves', 'The subject is "kids" (many), not "class": love.'],
    ['usage', 'I opened the door and {} outside.', 'ran', 'run', 'Keep one tense: opened (past), so ran (past).'],
  ];

  // ---------- BOSS: Mothership paragraphs with exactly 8 hidden errors ----------
  const BOSS = [
    { name: 'Transmission Alpha', r: ['days', 'comma', 'comma', 'family', 'quote', 'proper', 'apos', 'apos'], d: [['Saturday.', 'Saturday;'], ['Denver.', 'Denver;'], ['4.', '4;'], ['Mom,', '"Mom'], ['Look"', 'Look'], ['Rocky mountains', 'rocky Mountains'], ['Its\'', 'Its\'s'], ['moms\'', 'mom']],
      t: 'On [[saturday,|Saturday,]] {{my mom|mymom}} and I flew to [[Denver|Denver,]] Colorado. The trip was on July [[4|4,]] 2026, in the middle of {{summer.|season}} When we landed, [[mom|Mom]] said, [["look|"Look]] at those mountains!" We could see the [[rocky mountains|Rocky Mountains]] to the {{west.|direction}} [[Its|It\'s]] the most beautiful place I have ever seen. My [[moms|mom\'s]] friend let us sleep in her cabin.' },
    { name: 'Transmission Omega', r: ['family', 'proper', 'proper', 'comma', 'days', 'quote', 'apos', 'apos'], d: [['Grand Pa', 'grandPa'], ['lakes', 'Lakes'], ['Lake superior.', 'lake Superior.'], ['sandwiches;', 'sandwiches.'], ['January,', 'january,'], ['Stay"', '"stay'], ['waves', 'waves,'], ['it\'s\'', 'its\'']],
      t: 'Last {{winter,|season}} [[grandpa|Grandpa]] drove us {{north|direction}} to see a famous [[Lake|lake]] called [[lake superior.|Lake Superior.]] We packed [[sandwiches|sandwiches,]] cocoa, and blankets. On [[january|January]] 3, 2026, huge waves crashed. [[Stay|"Stay]] close to me," Grandpa said. The [[waves\'s|waves\']] icy spray froze on the rocks. The lake froze, and [[it\'s|its]] edges sparkled like glass.' },
  ];

  // ---------- SECRET wormhole challenge (legendary) ----------
  const SECRET = { r: 'apos', lv: 5, c: ['The Joneses\' cat, Rolf\'s best friend, sleeps on their porch.', 'The Jones\'s cat, Rolfs best friend, sleeps on their porch.', 'The Joneses cat, Rolf\'s best friend, sleeps on there porch.'],
    why: 'The Jones family = the Joneses. They own the cat, so: the Joneses\'. The friend belongs to Rolf: Rolf\'s. "their" = belongs to them.' };

  // ---------- parser ----------
  function parse(t) {
    const re = /\[\[([^\]|]+)\|([^\]]+)\]\]|\{\{([^}|]+)\|([^}]+)\}\}|(\S+)/g;
    const tokens = []; let m;
    while ((m = re.exec(t))) {
      if (m[1] !== undefined) tokens.push({ text: m[1], fix: m[2] });
      else if (m[3] !== undefined) tokens.push({ text: m[3], decoy: m[4] });
      else tokens.push({ text: m[5] });
    }
    return tokens;
  }
  const join = (toks, fixed) => toks.map(k => (fixed && k.fix) ? k.fix : k.text).join(' ');

  let n = 0;
  const zap = Z.map(z => {
    const tokens = parse(z.t);
    const e = tokens.find(k => k.fix);
    return { id: 'z' + (n++), kind: z.type ? 'type' : 'zap', skill: z.r, lv: z.lv, tokens, why: z.why,
      wrong: e.text, answer: e.fix, choices: [e.fix, ...z.d], prompt: join(tokens, false), fixed: join(tokens, true) };
  });
  const pick = P.map(p => ({ id: 'p' + (n++), kind: 'pick', skill: p.r, lv: p.lv, why: p.why, answer: p.c[0], choices: p.c.slice(), prompt: 'Which transmission is 100% correct?' }));
  const usage = U.map(p => ({ id: 'u' + (n++), kind: 'pick', skill: p.r, lv: p.lv, why: p.why, answer: p.c[0], choices: p.c.slice(), prompt: 'Which sentence is correct?' }));
  const light = L.map(([r, s, a, w, why]) => ({ id: 'l' + (n++), kind: 'light', skill: r, lv: 3, sentence: s, answer: a, wrong: w, choices: [a, w], why,
    full: s.replace('{}', a), fullWrong: s.replace('{}', w), prompt: s.replace('{}', '____') }));
  const boss = BOSS.map((b, bi) => {
    const tokens = parse(b.t); let ei = 0;
    tokens.forEach(k => { if (k.fix) { k.d = b.d[ei]; k.r = b.r[ei]; ei++; } });
    return { id: 'b' + bi, name: b.name, tokens, prompt: join(tokens, false), fixed: join(tokens, true) };
  });
  const secret = { id: 'secret', kind: 'pick', skill: SECRET.r, lv: 5, why: SECRET.why, answer: SECRET.c[0], choices: SECRET.c.slice(), prompt: 'Wormhole riddle: which one is perfect?' };

  // flat list for QA (every gradable item)
  const all = [];
  zap.forEach(z => all.push({ skill: z.skill, kind: z.kind, prompt: z.prompt + '  [zap the wrong word: "' + z.wrong + '"]', answer: z.answer, choices: z.kind === 'type' ? undefined : z.choices, fixed: z.fixed }));
  pick.concat(usage, [secret]).forEach(p => all.push({ skill: p.skill, kind: 'pick', prompt: p.prompt, answer: p.answer, choices: p.choices }));
  light.forEach(l => all.push({ skill: l.skill, kind: 'light', prompt: 'Fill the blank: ' + l.prompt, answer: l.answer, choices: l.choices, fixed: l.full }));
  boss.forEach(b => b.tokens.filter(k => k.fix).forEach(k => all.push({ skill: 'boss', kind: 'zap', prompt: b.prompt + '  [error: "' + k.text + '"]', answer: k.fix, choices: [k.fix, ...k.d] })));

  window.CC_DATA = { RULES, DECOY_MSG, DECOY_RULE, zap, pick, usage, light, boss, secret, all, parse };
  if (typeof module !== 'undefined') module.exports = window.CC_DATA;
})();
