
import {createWorld} from './world.js';
import {ITEMS_M,STAGES_M,SKILLS,SKEYS,N_STAGE_ITEMS,parseNum,numEq,hint} from './math.js';
const GAME_ID='g11-museum-scramble';
const $=s=>document.querySelector(s);
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(0,i);[a[i],a[j]]=[a[j],a[i]]}return a};
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- content ---------- */
const ORDER=['nw','pl','ci','sw','gp','ew','se'];
const R={
 nw:{n:'Northwest Coast',c:'#7b6be0',lab:[152,46],land:'Rainy coast. Giant CEDAR forests. Rivers full of salmon.',
     pts:'95,60 150,60 152,120 155,205 150,238 108,245 98,215 88,160 88,110',ico:[['🌲',122,125],['🌲',124,205]]},
 pl:{n:'Plateau',c:'#7fb069',lab:[218,150],land:'High land between mountains, far from the ocean. Freezing winters. Wild ROOTS to dig.',
     pts:'150,60 290,60 285,140 265,205 155,205 152,120',ico:[['⛰️',215,112]]},
 ci:{n:'California-Intermountain',c:'#2a9d8f',lab:[210,300],land:'California coast with REDWOOD trees and ocean SHELLS, plus dry basin land with grasses.',
     pts:'108,245 150,238 155,205 265,205 300,250 310,330 245,345 225,412 252,520 236,526 190,425 150,350 120,290',ico:[['🌳',185,265],['🐚',150,335]]},
 sw:{n:'Southwest',c:'#e09f3e',lab:[320,372],land:'Hot, dry desert. Few trees. CLAY for adobe bricks and pots. Farmers grew COTTON.',
     pts:'245,345 310,330 400,335 405,430 300,430 225,412',ico:[['🌵',300,410],['☀️',365,410]]},
 gp:{n:'Great Plains',c:'#b08968',lab:[440,250],land:'Flat grassland. Almost no trees. Huge BUFFALO herds.',
     pts:'290,60 560,60 575,150 590,260 585,330 600,400 560,452 522,522 482,462 432,472 405,430 400,335 310,330 300,250 265,205 285,140',ico:[['🦬',430,190],['🌾',490,340],['🌾',360,300]]},
 ew:{n:'Eastern Woodlands',c:'#e9c46a',lab:[720,235],land:'Thick forests, lakes and snowy winters. BIRCH trees and DEER.',
     pts:'560,60 600,92 655,78 700,118 745,150 790,122 900,58 925,95 898,150 860,200 842,258 852,300 838,325 700,335 585,330 590,260 575,150',ico:[['🦌',650,265],['🌲',800,185],['🌲',740,300]]},
 se:{n:'Southeast',c:'#b5546a',lab:[700,385],land:'Hot, sticky and swampy. PALM and CYPRESS trees.',
     pts:'585,330 700,335 838,325 800,372 790,412 832,500 815,542 778,482 760,424 700,428 640,442 560,452 600,400',ico:[['🌴',775,460],['🐊',650,410]]}
};
const A=(id,cat,art,a,why,pre)=>({id,m:id,cat,kind:'map',say:'Where is this from?',art,a,reg:a,why,pre});
const ITEMS_L=[
 ...ORDER.map(r=>({id:'m-'+r,cat:'map',kind:'map',say:'Click this land on the map:',art:R[r].n,a:r,reg:r,why:R[r].land})),
 A('h1','home','wood house with cedar totem poles','nw','CEDAR trees grow huge on the rainy Northwest Coast. Cedar = Northwest Coast.',{q:'Giant cedar trees need lots of...',o:['RAIN','DESERT SUN'],line:'Cedar forests grow where it rains a lot.'}),
 A('h2','home','underground winter house','pl','Plateau winters are freezing. A house dug into the earth stays warm.'),
 A('h3','home','cone-shaped redwood house','ci','REDWOOD trees grow in California. Redwood = California-Intermountain.'),
 A('h4','home','adobe pueblo apartments','sw','ADOBE is sun-dried clay brick. The desert Southwest has clay and sun, but few trees.',{q:'Adobe bricks are made of...',o:['SUN-DRIED CLAY','TREE BARK'],line:'Adobe = clay dried hard in the sun.'}),
 A('h5','home','buffalo-skin teepee','gp','BUFFALO lived on the Great Plains. A teepee packs up fast to follow the herds.'),
 A('h6','home','birch-bark wigwam','ew','BIRCH trees fill the forests of the Eastern Woodlands.'),
 A('h7','home','palm-leaf chickee built on a platform','se','PALM trees grow in the hot Southeast. The platform keeps the floor above swampy ground.',{q:'A house with no walls fits weather that is...',o:['HOT AND STICKY','FREEZING'],line:'No walls lets the breeze through in hot, sticky weather.'}),
 A('c1','cloth','waterproof cedar-bark cape','nw','CEDAR again, and waterproof for all that rain: Northwest Coast.'),
 A('c2','cloth','woven-grass basket hat','pl','Tricky one. The clamshell must be California (it needs an ocean), so the grass hat is the Plateau.',{q:'Is the Plateau next to the ocean?',o:['NO, IT IS INLAND','YES'],line:'The Plateau sits inland, between mountain ranges.'}),
 A('c3','cloth','clamshell necklace','ci','Clams live in the OCEAN. California has a coast, the Plateau does not.'),
 A('c4','cloth','woven cotton dress','sw','Farmers in the desert Southwest grew COTTON and wove it.'),
 A('c5','cloth','buffalo-hide blanket','gp','BUFFALO = Great Plains, every time.'),
 A('c6','cloth','deerskin leggings','ew','DEER live in forests. Deerskin = Eastern Woodlands.',{q:'Deer live mostly in...',o:['FORESTS','OPEN DESERT'],line:'Deer are forest animals.'}),
 A('c7','cloth','turkey-feather ceremonial cape','se','Every other land is already used on this page, so the turkey-feather cape is the Southeast.'),
 A('t1','tool','cedar-bark fish trap','nw','CEDAR bark and rivers full of salmon: Northwest Coast.'),
 A('t2','tool','wood-handled tool for digging roots','pl','Plateau people dug wild ROOTS for food.'),
 A('t3','tool','grass basket with shells, beads, and feathers','ci','SHELLS come from the ocean, so this basket is from California-Intermountain.',{q:'Shells come from...',o:['THE OCEAN','THE MOUNTAINS'],line:'Shells = ocean = a land with a coast.'}),
 A('t4','tool','clay pot','sw','CLAY is the building block of the Southwest: adobe homes, clay pots.'),
 A('t5','tool','buffalo-hide shield','gp','BUFFALO hide = Great Plains.'),
 A('t6','tool','birch-bark canoe','ew','BIRCH bark = Eastern Woodlands, a land of lakes and rivers.'),
 A('t7','tool','cypress dugout canoe','se','CYPRESS trees grow in Southeast swamps.',{q:'Cypress trees grow in...',o:['SWAMPS','DRY DESERT'],line:'Cypress trees stand right in swamp water.'}),
 {id:'b1',m:'h4',cat:'boss',kind:'type',say:'TYPE the name of its land:',art:'adobe pueblo apartments',a:'sw',reg:'sw',why:'Adobe is clay brick from the desert Southwest.'},
 {id:'b2',m:'h3',cat:'boss',kind:'type',say:'TYPE the name of its land:',art:'cone-shaped redwood house',a:'ci',reg:'ci',why:'Redwoods grow in California: California-Intermountain.'},
 {id:'b3',m:'h2',cat:'boss',kind:'type',say:'TYPE the name of its land:',art:'underground winter house',a:'pl',reg:'pl',why:'Dug into the earth for freezing Plateau winters.'},
 {id:'b4',m:'h7',cat:'boss',kind:'type',say:'TYPE the name of its land:',art:'palm-leaf chickee',a:'se',reg:'se',why:'Palm trees grow in the hot, swampy Southeast.'},
 {id:'b5',m:'h6',cat:'boss',kind:'type',say:'TYPE the name of its land:',art:'birch-bark wigwam',a:'ew',reg:'ew',why:'Birch forests = Eastern Woodlands.'},
 {id:'b6',cat:'boss',kind:'map',say:'No artifact this time. Read the clue, click the land:',art:'It rains most days. The trees are giant and the rivers are full of salmon.',small:1,a:'nw',reg:'nw',why:'Rain + giant cedar trees + salmon = Northwest Coast.'},
 {id:'b7',cat:'boss',kind:'map',say:'No artifact this time. Read the clue, click the land:',art:'Almost no trees. Just grass to the horizon and thundering herds.',small:1,a:'gp',reg:'gp',why:'Grassland + buffalo herds = Great Plains.'},
 {id:'b8',m:'t7',cat:'boss',kind:'map',say:'Two canoes are on your study guide. Click the land of the:',art:'CYPRESS dugout canoe',a:'se',reg:'se',why:'Cypress grows in Southeast swamps. The BIRCH canoe is the Eastern Woodlands one.'},
 {id:'b9',cat:'boss',kind:'pick',say:'Three came from ONE land. Tap the fake:',art:'Which does NOT belong?',small:1,o:['buffalo-hide shield','buffalo-skin teepee','birch-bark canoe','buffalo-hide blanket'],a:'birch-bark canoe',reg:'gp',why:'Birch = Eastern Woodlands. The other three are Great Plains buffalo.'},
 {id:'b10',cat:'boss',kind:'pick',say:'Three came from ONE land. Tap the fake:',art:'Which does NOT belong?',small:1,o:['cedar-bark fish trap','cypress dugout canoe','waterproof cedar-bark cape','wood house with cedar totem poles'],a:'cypress dugout canoe',reg:'nw',why:'Cypress = Southeast swamps. Cedar = Northwest Coast.'},
 {id:'b11',cat:'boss',kind:'pick',say:'Careful, two of these are close:',art:'Which one came from the Plateau?',small:1,o:['clamshell necklace','woven-grass basket hat','deerskin leggings','clay pot'],a:'woven-grass basket hat',reg:'pl',why:'The clamshell needs an ocean (California). The grass hat is the Plateau.'},
 {id:'b12',cat:'boss',kind:'pick',say:'Explain it:',art:'Why did Great Plains people live in teepees?',small:1,o:['Few trees to build with, and a teepee could move to follow the buffalo','Teepees were warmer than any other home','They had no tools for cutting wood','It never rained on the plains'],a:'Few trees to build with, and a teepee could move to follow the buffalo',reg:'gp',why:'The land had few trees, and the people followed the buffalo herds.'},
 {id:'b13',cat:'boss',kind:'pick',say:'Explain it:',art:'Why was the Plateau winter house dug into the ground?',small:1,o:['The earth around it kept people warm in freezing winters','To hide from buffalo herds','Because the ground was swampy','To stay cool in the desert sun'],a:'The earth around it kept people warm in freezing winters',reg:'pl',why:'Plateau winters are freezing, and the earth holds warmth.'},
 {id:'b14',cat:'boss',kind:'pick',say:'Explain it:',art:'Why was the chickee built up on a platform?',small:1,o:['To keep the floor above wet, swampy ground','To see buffalo from far away','To keep snow out','Because palm trees are short'],a:'To keep the floor above wet, swampy ground',reg:'se',why:'The Southeast is swampy, so the floor sits above the wet ground.'},
 {id:'bz',cat:'final',kind:'pick',say:'FINAL BLOW. The big idea of the whole lesson:',art:'Why were homes, clothes and tools so different from land to land?',small:1,o:['People used the natural resources of their own environment','Each group copied its neighbors','Everyone traded for the same materials','The weather was the same everywhere'],a:'People used the natural resources of their own environment',reg:null,why:'Different land, different resources, so different homes, clothes and tools.'}
];
const STAGES_L=[
 {cat:'map',name:'THE MAP'},
 {cat:'home',name:'HOMES',rule:'RULE 1: People built with what their land gave them. Find the MATERIAL word, then ask: where does that grow or live?',
  ex:['buffalo-skin teepee','Material word: <b>BUFFALO</b> skin','Buffalo herds lived on <b>flat grassland</b>','So it is from the <b>Great Plains</b>'],exR:'gp',exM:'h5'},
 {cat:'cloth',name:'CLOTHING',rule:'RULE 2: Each land is used only ONCE per page. If a clue fits two lands, find what only ONE of them has.',
  ex:['clamshell necklace','Clams live in the <b>OCEAN</b>','The Plateau is inland. <b>California has a coast</b>','So it is <b>California-Intermountain</b>'],exR:'ci',exM:'c3'},
 {cat:'tool',name:'TOOLS',rule:'RULE 3: Same material, same land. Cedar on a tool points to the same place as cedar on a house.',
  ex:['cedar-bark fish trap','Material word: <b>CEDAR</b> again','Cedar forests and <b>rivers full of salmon</b>','So it is from the <b>Northwest Coast</b>'],exR:'nw',exM:'t1'}
];
const UPS={
 aura:{e:'🟣',n:'Dark Energy Aura',d:'+5 gems on every right answer. Your map glows.'},
 eagle:{e:'🦅',n:'Eagle Eye',d:'Once per stage, a wrong answer gets a second try.'},
 shield:{e:'🛡️',n:'Combo Shield',d:'Once per stage, a miss does not break your combo.'},
 lucky:{e:'🍀',n:'Lucky Crates',d:'Crates drop more often, with rarer loot.'},
 jam:{e:'📡',n:'Rival Jammer',d:'Mr. Mudabbir scores nothing for the next 6 questions.'},
 breaker:{e:'⚡',n:'Boss Breaker',d:'+20 gems for every hit on the boss.'}
};
let MISSION='lands',ITEMS=ITEMS_L,STAGES=STAGES_L,KEYS=ORDER;
const MATH=()=>MISSION==='math',kname=k=>MATH()?SKILLS[k]:R[k].n;
const PORDER=['se','ew','gp','sw','ci','pl','nw'];
function setMission(m){MISSION=m;ITEMS=m==='math'?ITEMS_M:ITEMS_L;STAGES=m==='math'?STAGES_M:STAGES_L;KEYS=m==='math'?SKEYS:ORDER;
 $('#bank').innerHTML=shuffle(KEYS).map(r=>`<div class="chip" id="chip-${r}">${kname(r)}<i></i></div>`).join('');
 if(m!=='math')for(const r of KEYS)$('#chip-'+r).onclick=()=>chipClick(r)}
const QUIP_BAD=['"I\'ll take those points."','"Too slow!"','"Even Rolf the cat knew that one."','"My lead is growing."'];
const QUIP_GOOD=['"Okay... that was actually good."','"Lucky. Probably."','"Stop reading the clues so well!"','"Hmm. I need to speed up."'];

/* ---------- sound ---------- */
let AC=null,muted=false;
function tone(f,d,t,v,w){if(muted)return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain(),s=AC.currentTime+(w||0);o.type=t||'sine';o.frequency.value=f;g.gain.setValueAtTime(v||.1,s);g.gain.exponentialRampToValueAtTime(.001,s+d);o.connect(g);g.connect(AC.destination);o.start(s);o.stop(s+d)}catch(e){}}
const sfx={
 ok(){tone(660,.1,'triangle',.12);tone(990,.16,'triangle',.12,.08)},
 bad(){tone(170,.28,'sawtooth',.09)},
 loot(){[523,659,784,1047].forEach((f,i)=>tone(f,.12,'square',.06,i*.07))},
 hit(){tone(95,.3,'square',.14);tone(60,.4,'sawtooth',.1,.05)},
 win(){[523,659,784,1047,1319,1568].forEach((f,i)=>tone(f,.28,'triangle',.11,i*.12))},
 tick(){tone(520,.05,'sine',.06)}
};
$('#mute').onclick=()=>{muted=!muted;$('#mute').textContent=muted?'🔇':'🔊'};

/* ---------- map ---------- */
let W;
const lab=(r,on)=>W.label(r,on),mark=(r,mode)=>W.mark(r,mode);
function clearMarks(){W.clearMarks()}
function centerOf(el){const b=el.getBoundingClientRect();return[b.left+b.width/2,b.top+b.height/2]}
function burst(x,y,col,n){for(let i=0;i<(n||14);i++){const p=document.createElement('div');p.className='p';p.style.left=x+'px';p.style.top=y+'px';p.style.background=col;const a=Math.random()*6.28,d=40+Math.random()*90;p.style.setProperty('--dx',Math.cos(a)*d+'px');p.style.setProperty('--dy',Math.sin(a)*d+'px');document.body.appendChild(p);setTimeout(()=>p.remove(),750)}}
function shake(){document.body.classList.add('shake');setTimeout(()=>document.body.classList.remove('shake'),420)}
let toastT,quipT;
function toast(html,col){const t=$('#toast');t.innerHTML=html;t.style.borderColor=col||'#fff';t.style.boxShadow='0 0 30px '+(col||'#fff');t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),1700)}
function quip(txt){const q=$('#quip');q.textContent='Mr. Mudabbir: '+txt;q.classList.add('on');clearTimeout(quipT);quipT=setTimeout(()=>q.classList.remove('on'),2600)}

/* ---------- state ---------- */
let S,replay=false;
function reset(){
 S={gems:0,rival:0,streak:0,best:0,stage:0,queue:[],cur:null,mode:'idle',stats:{},missed:[],up:{},used:{},jam:0,secret:false,
    inBoss:false,bossHP:0,bossMax:MATH()?7:8,pw:0,lit:0,qIn:0,tries:0,junk:0,bet:0,total:0,cleared:0,t0:Date.now(),first:{r:0,t:0}};
 KEYS.forEach(r=>S.stats[r]={r:0,t:0});
 ITEMS.forEach(i=>{delete i._retry;delete i._pre;delete i._half});
 W.reset();if(MATH())ORDER.forEach(r=>W.power(r,false));$('#boss').classList.remove('on');hud();
}
function hud(){
 $('#gems').textContent=S.gems;$('#streak').textContent=S.streak;
 $('#combo').classList.toggle('hot',S.streak>=3);
 const mx=Math.max(300,S.gems,S.rival)*1.05;
 $('#bYou i').style.width=(S.gems/mx*100)+'%';$('#bRiv i').style.width=(S.rival/mx*100)+'%';
 $('#bYou span').textContent='YOU '+S.gems;$('#bRiv span').textContent='MR. MUDABBIR '+S.rival+(S.jam>0?' 📡':'');
 document.querySelectorAll('#dots i').forEach((d,i)=>{const cur=S.inBoss?4:S.stage;d.className=i<cur?'done':i===cur?'on':''});
 for(const r of KEYS){const s=S.stats[r],c=$('#chip-'+r);c.querySelector('i').style.width=(s.t?s.r/s.t*100:0)+'%';c.classList.toggle('star',s.t>=(MATH()?2:3)&&s.r/s.t>=.8)}
 if(S.inBoss){$('#bossHP i').style.width=(S.bossHP/S.bossMax*100)+'%';$('#bossTxt').textContent=S.bossHP+'/'+S.bossMax}
}
const card=h=>{$('#card').innerHTML=h};
function fb(h,cls){const f=$('#fb');if(f){f.className=cls||'';f.innerHTML=h}}
function ov(h){$('#ovBox').innerHTML=h;$('#ov').classList.add('on')}
function ovOff(){$('#ov').classList.remove('on')}

/* ---------- flow ---------- */
function title(){
 ov(`<h2>🏛️ MUSEUM SCRAMBLE</h2>
 <p>A rogue robot called <b>THE SCRAMBLER</b> is loose in the museum. <b>Mr. Mudabbir</b> says he can score more than you.</p>
 <p>Earn gems, pick your own upgrades, beat the boss. Each mission hides one <b>secret</b>. 🐈 Rolf is on guard.</p>
 <p style="color:#ffd25e"><b>Pick your mission:</b></p>
 <div class="ups"><button class="up" id="go" style="width:360px"><span class="e">🗺️</span><b>MISSION 1 · SEVEN LANDS</b><span>Social studies. Send every scrambled artifact back to its land.</span></button>
 <button class="up" id="goM" style="width:360px"><span class="e">🔐</span><b>MISSION 2 · CODE CRATES</b><span>Math 6-1 to 6-4. Crack decimal division codes to switch the lands back on.</span></button></div>`);
 const go=m=>{sfx.win();ovOff();setMission(m);reset();startStage(0)};
 $('#go').onclick=()=>go('lands');$('#goM').onclick=()=>go('math');
}
function startStage(i){
 S.stage=i;S.used={};S.qIn=0;clearMarks();hud();
 if(i===0&&!MATH())return teach(0);
 W.keyOn(true);W.flyHome();
 const st=STAGES[i];
 card(`<div class="tag">STAGE ${i+1} · ${st.name}</div>${st.intro?`<div class="say">${st.intro}</div>`:''}<div class="rule">${st.rule}</div>
 <div class="say">Watch one:</div><div class="art small">${st.ex[0]}</div>
 <div class="step">${st.ex[1]}</div><div class="step">${st.ex[2]}</div><div class="step">${st.ex[3]}</div><div id="goSlot"></div>`);
 W.showArtifact(st.exM);
 const steps=[...document.querySelectorAll('.step')];
 (async()=>{for(let k=0;k<steps.length;k++){await wait(replay?350:1100);steps[k].classList.add('on');sfx.tick()}
  if(st.exR){ORDER.forEach(r=>mark(r,r!==st.exR?'dim':'show'));lab(st.exR);W.flyTo(st.exR)}
  await wait(replay?200:700);
  $('#goSlot').innerHTML='<button class="big" id="go2">MY TURN ▶</button>';$('#go2').onclick=()=>{clearMarks();W.showArtifact(null);W.flyHome();beginQueue()};})();
}
let teachT;
function teach(k){
 clearTimeout(teachT);clearMarks();
 if(k>=ORDER.length){W.flyHome();
  card(`<div class="tag">STAGE 1 · THE MAP</div><div class="rule">Names are OFF now. The pictures on the map are your clues.</div>
  <div class="say">I call out a land. You click it. Seven lands, then the artifacts start.</div><button class="big" id="go2">READY ▶</button>`);
  $('#go2').onclick=beginQueue;return}
 const r=ORDER[k];ORDER.forEach(x=>mark(x,x!==r?'dim':'show'));lab(r);sfx.tick();W.flyTo(r);
 card(`<div class="tag">MEET THE 7 LANDS · ${k+1} of 7</div><div class="art">${R[r].n}</div>
 <div class="say" style="font-size:25px">${R[r].land.replace(/\b([A-Z]{4,})\b/g,'<b style="color:#ffd25e">$1</b>')}</div>
 <div class="hint">CAPITAL words are the clue materials. Remember them.</div>
 <button class="big" id="nx">NEXT ▶</button>${replay?'<button class="ghost" id="sk">Skip the tour ▶▶</button>':''}`);
 $('#nx').onclick=()=>teach(k+1);
 if(replay)$('#sk').onclick=()=>teach(99);
 teachT=setTimeout(()=>{if($('#nx'))teach(k+1)},9000);
}
function beginQueue(){
 clearTimeout(teachT);clearMarks();
 const cat=STAGES[S.stage].cat;
 S.queue=shuffle(ITEMS.filter(i=>i.cat===cat));S.total=S.queue.length;S.cleared=0;S.qIn=0;nextQ();
}
function nextQ(){
 clearMarks();
 if(S.inBoss&&S.bossHP<=0)return bossWin();
 if(!S.queue.length)return stageEnd();
 const it=S.cur=S.queue.shift();S.tries=0;S.junk=0;S.bet=0;S.qIn++;delete it._half;
 if(it.pre&&!it._pre){it._pre=true;return showPre(it)}
 proceed(it);
}
function proceed(it){
 if(!it._retry&&S.gems>=20&&(S.stage>0||MATH())&&(S.qIn===3||(S.inBoss&&S.qIn===5)))return showBet(it);
 showQ(it);
}
function head(it){return S.inBoss?`<div class="tag">BOSS FIGHT · hit ${S.bossMax-S.bossHP+1} of ${S.bossMax}</div>`:`<div class="tag">${STAGES[S.stage].name} · ${Math.min(S.cleared+1,S.total)} of ${S.total}${it._retry?' · SECOND CHANCE':''}</div>`}
function showPre(it){
 S.mode='pre';const o=shuffle(it.pre.o);
 card(`<div class="tag">⚡ QUICK CHECK</div><div class="art small">${it.pre.q}</div>
 <div class="bets">${o.map(x=>`<button class="opt" data-v="${x}">${x}</button>`).join('')}</div><div id="fb"></div>`);
 document.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{if(S.mode!=='pre')return;S.mode='wait';
  const ok=b.dataset.v===it.pre.o[0];
  if(ok){S.gems+=3;sfx.ok();fb('<b>✓ +3</b> '+it.pre.line,'ok')}else{sfx.bad();fb('<b>✗</b> '+it.pre.line,'bad')}
  hud();setTimeout(()=>proceed(it),ok?1100:2200)});
}
function showBet(it){
 S.mode='bet';
 card(`${head(it)}<div class="say">🎲 BET TIME. Read it first:</div><div class="art small">${it.art}</div>
 <div class="say">How sure are you? Right = win the bet. Wrong = lose it.</div>
 <div class="bets"><button class="opt" data-b="0">No bet</button><button class="opt" data-b="20">Bet 20 💎</button>${S.gems>=50?'<button class="opt" data-b="50">Bet 50 💎</button>':''}</div>`);
 document.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{S.bet=+b.dataset.b;sfx.tick();showQ(it)});
}
function showQ(it){
 S.mode='ask';W.showArtifact(it.m||null);
 let h=head(it)+`<div class="say">${it.say}</div><div class="art${it.small?' small':''}">${it.art}</div>`;
 if(S.bet)h+=`<div class="hint">🎲 ${S.bet} gems on the line</div>`;
 if(it.kind==='map'){h+=`<div class="hint">👆 Click the land on the map${it.cat==='map'?'':', or its name under the map'}</div>`;W.setLive(true)}
 else W.setLive(false);
 if(it.kind==='pick')h+=shuffle(it.o).map(x=>`<button class="opt" data-v="${x.replace(/"/g,'&quot;')}">${x}</button>`).join('');
 if(it.kind==='type')h+='<input id="ti" autocomplete="off" spellcheck="false" placeholder="Type the land, press Enter"><div class="hint">The 7 names are under the map. Spelling counts (a little).</div>';
 if(it.kind==='num')h+=`<input id="ti" autocomplete="off" spellcheck="false" inputmode="decimal" placeholder="Type the answer, press Enter"><div class="hint">${it.tip||'📝 Work it out on paper first.'}</div>`;
 h+='<div id="fb"></div>';card(h);
 if(it.kind==='pick')document.querySelectorAll('.opt').forEach(b=>b.onclick=()=>pickClick(b));
 if(it.kind==='type'||it.kind==='num'){const ti=$('#ti');ti.focus();ti.onkeydown=e=>{if(e.key==='Enter')(it.kind==='num'?typedNum:typed)(ti.value)}}
}
function mapClick(r){
 const it=S.cur;if(!it)return;
 if(S.mode==='ask'&&it.kind==='map')return answer(r);
 if(S.mode==='fix'&&it.kind==='map'&&r===it.a)return fixDone();
}
function chipClick(r){const it=S.cur;if(!it||it.kind!=='map')return;if(S.mode==='ask'&&it.cat==='map')return;mapClick(r)}
function pickClick(b){
 const it=S.cur,v=b.dataset.v;
 if(S.mode==='ask')return answer(v,b);
 if(S.mode==='fix'&&v===it.a)return fixDone();
}
function lev(a,b){const m=[];for(let i=0;i<=a.length;i++){m[i]=[i];for(let j=1;j<=b.length;j++)m[i][j]=i?Math.min(m[i-1][j]+1,m[i][j-1]+1,m[i-1][j-1]+(a[i-1]===b[j-1]?0:1)):j}return m[a.length][b.length]}
const NAMES={nw:['northwestcoast','northwest','nwcoast'],ci:['californiaintermountain','california','intermountain','californiaandintermountain'],pl:['plateau'],sw:['southwest'],gp:['greatplains','plains'],ew:['easternwoodlands','woodlands','easternwoodland'],se:['southeast']};
function matchRegion(txt){const s=(txt||'').toLowerCase().replace(/[^a-z]/g,'');if(s.length<4)return null;let best=null,bd=99,tie=false;
 for(const r in NAMES)for(const c of NAMES[r]){const d=lev(s,c);if(d<bd){bd=d;best=r;tie=false}else if(d===bd&&best!==r)tie=true}
 return bd<=2&&!tie?best:null}
function typed(txt){
 const it=S.cur,r=matchRegion(txt);
 if(S.mode==='fix'){if(r===it.a)fixDone();return}
 if(S.mode!=='ask')return;
 if(!r){S.junk++;if(S.junk>=3)return answer('??');sfx.bad();return fb('That is not one of the 7 lands. Check the names under the map, and your spelling.','info')}
 answer(r);
}
function typedNum(txt){
 const it=S.cur,v=parseNum(txt);
 if(S.mode==='fix'){if(v!==null&&numEq(v,it.a))fixDone();return}
 if(S.mode!=='ask')return;
 if(v===null){S.junk++;if(S.junk>=3)return answer('??');sfx.bad();return fb('Type a number, like 0.45','info')}
 answer(v);
}
function answer(v,el){
 const it=S.cur,ok=it.kind==='num'?v!=='??'&&numEq(v,it.a):v===it.a,first=S.tries===0;S.tries++;
 if(first){if(!it._retry){S.first.t++;if(ok)S.first.r++}if(it.reg&&!it._retry){S.stats[it.reg].t++;if(ok)S.stats[it.reg].r++;if(window.PQS)window.PQS.record(it.reg,ok)}
  if(!ok&&!S.missed.includes(it))S.missed.push(it)}
 if(ok)return right(it,v,el);
 if(first&&S.up.eagle&&!S.used.eagle){S.used.eagle=true;sfx.bad();toast('🦅 EAGLE EYE<br><span style="font-size:19px">Free second try. '+(MATH()?'Check the decimal point.':'Read the material word.')+'</span>','#22d3ee');
  if(it.kind==='map'&&R[v])mark(v,'miss');if(el){el.classList.add('wrongp');el.disabled=true}
  if($('#ti')){$('#ti').value='';$('#ti').focus()}return}
 if(it.kind==='num'&&first&&v!=='??'){it._half=true;sfx.bad();W.shakeArtifact();
  if(S.up.shield&&!S.used.shield){S.used.shield=true;toast('🛡️ COMBO SHIELD<br><span style="font-size:19px">Combo saved</span>','#22d3ee')}else S.streak=0;
  const lost=S.bet;if(S.bet){S.gems=Math.max(0,S.gems-S.bet);S.bet=0}
  fb(`<b>✗ ${v} is not it.</b>${lost?' Bet lost.':''} ${hint(it,v)}<div class="fixhint">One more try.</div>`,'info');
  const ti=$('#ti');ti.value='';ti.focus();hud();return}
 wrong(it,v,el);
}
function right(it,v,el){
 S.mode='wait';W.setLive(false);
 S.streak++;S.best=Math.max(S.best,S.streak);
 let gain=10+(S.streak>=10?10:S.streak>=6?6:S.streak>=3?3:0)+(S.up.aura?5:0);
 if(it._retry||it._half)gain=Math.ceil(gain/2);
 if(S.inBoss&&S.up.breaker)gain+=20;
 gain+=S.bet;S.gems+=gain;S.cleared++;
 if(S.jam>0)S.jam--;else S.rival+=rnd(12,20);
 sfx.ok();
 if(R[it.a]){mark(it.a,'hit');lab(it.a);W.burst(it.a,S.up.aura?0xc084fc:0x4ade80,22)}
 else if(el){el.classList.add('right');burst(...centerOf(el),'#4ade80',16)}
 if(it.m){if(MATH()){W.burst('plinth',S.up.aura?0xc084fc:0x22d3ee,26);W.showArtifact(null)}else W.deliver(it.m,it.a)}
 if(MATH()&&!S.inBoss){S.pw++;const n=Math.floor(S.pw*7/N_STAGE_ITEMS);while(S.lit<n){const r=PORDER[S.lit++];W.power(r,true);lab(r)}}
 fb(`<b>✓ +${gain} 💎</b>${S.bet?' (bet won!)':''} ${it.why}`,'ok');
 let delay=1500;
 if(S.inBoss){S.bossHP--;sfx.hit();shake();$('#boss').classList.add('hurt');setTimeout(()=>$('#boss').classList.remove('hurt'),400);burst(...centerOf($('#bossFace')),'#ff6b81',22);W.bossHit()}
 else if(Math.random()<(S.up.lucky?.4:.24)){delay=2100;setTimeout(crate,500)}
 if(S.streak===5||S.streak===10||S.streak===15)setTimeout(()=>quip(QUIP_GOOD[rnd(0,QUIP_GOOD.length-1)]),400);
 hud();setTimeout(nextQ,delay);
}
function crate(){
 const x=Math.random()*(S.up.lucky?.75:1);
 const t=x<.03?['LEGENDARY','#ffd25e',120,'👑']:x<.15?['EPIC','#c084fc',50,'💜']:x<.4?['RARE','#22d3ee',25,'💠']:['COMMON','#cbd5e1',10,'📦'];
 S.gems+=t[2];sfx.loot();toast(`${t[3]} ${t[0]} CRATE<br>+${t[2]} 💎`,t[1]);burst(innerWidth*.3,150,t[1],t[2]>=50?40:18);if(t[2]>=50)shake();hud();
}
function wrong(it,v,el){
 S.mode='fix';W.setLive(false);sfx.bad();W.shakeArtifact();if(S.inBoss)W.bossTaunt();
 if(S.up.shield&&!S.used.shield){S.used.shield=true;toast('🛡️ COMBO SHIELD<br><span style="font-size:19px">Combo saved</span>','#22d3ee')}else S.streak=0;
 if(S.bet){S.gems=Math.max(0,S.gems-S.bet)}
 if(S.jam>0)S.jam--;else S.rival+=rnd(12,20)+8;
 if(Math.random()<.6)quip(QUIP_BAD[rnd(0,QUIP_BAD.length-1)]);
 const picked=v==='??'?(MATH()?'no number':'no land'):it.kind==='pick'?'"'+v+'"':it.kind==='num'?v:R[v].n;
 const how=it.kind==='map'?'👆 Click the glowing land to lock it in':it.kind==='pick'?'👆 Tap the right answer to lock it in':'⌨️ Type <b>'+(it.kind==='num'?it.a:R[it.a].n)+'</b> to lock it in';
 fb(`<b>✗ You ${it.kind==='num'?'typed':'picked'} ${picked}.</b>${S.bet?' Bet lost.':''}${it.kind==='num'?'<br>':' '}${it.why}<div class="fixhint">${how}</div>`,'bad');
 if(R[it.a]){if(R[v]){mark(v,'miss');lab(v)}mark(it.a,'pulse');lab(it.a)}
 if(it.kind==='pick')document.querySelectorAll('.opt').forEach(b=>{if(b.dataset.v===it.a)b.classList.add('right');else{b.disabled=true;if(b===el)b.classList.add('wrongp')}});
 if($('#ti')){const ti=$('#ti');ti.value='';ti.focus()}
 if(S.inBoss){$('#bossTxt').textContent='RE-SCRAMBLE! '+S.bossHP+'/'+S.bossMax}
 S.bet=0;hud();
}
function fixDone(){
 const it=S.cur;S.mode='wait';sfx.tick();it._retry=true;
 const tail=S.queue.length&&S.queue[S.queue.length-1].cat==='final'?1:0;
 S.queue.splice(Math.min(S.inBoss?2:3,S.queue.length-tail),0,it);
 setTimeout(nextQ,350);
}
function stageEnd(){
 if(S.inBoss)return bossWin();
 sfx.win();burst(innerWidth/2,innerHeight/2,'#ffd25e',40);W.showArtifact(null);
 const pool=shuffle(Object.keys(UPS).filter(k=>!S.up[k]&&!(k==='breaker'&&S.stage<2))).slice(0,3);
 ov(`<h2>STAGE CLEAR</h2><p>${STAGES[S.stage].name} ${MATH()?'cracked':'sorted'}. You: <b>${S.gems}</b> 💎 · Mr. Mudabbir: <b>${S.rival}</b></p>
 <p style="color:#ffd25e"><b>Pick ONE upgrade. Your call.</b></p>
 <div class="ups">${pool.map(k=>`<button class="up" data-k="${k}"><span class="e">${UPS[k].e}</span><b>${UPS[k].n}</b><span>${UPS[k].d}</span></button>`).join('')}</div>`);
 document.querySelectorAll('.up').forEach(b=>b.onclick=()=>{const k=b.dataset.k;S.up[k]=true;sfx.loot();
  if(k==='aura')W.setAura(true);if(k==='jam')S.jam=6;
  ovOff();S.stage<3?startStage(S.stage+1):bossIntro()});
}
function bossIntro(){
 S.inBoss=true;S.used={};S.qIn=0;S.bossHP=S.bossMax;clearMarks();
 $('#boss').classList.add('on');hud();sfx.hit();shake();W.showArtifact(null);W.flyHome();W.bossEnter();
 card(`<div class="tag">BOSS FIGHT</div><div class="art">THE SCRAMBLER</div>
 <div class="rule">${MATH()?'Mixed codes now: whole-number long division, word problems, error hunts. Every right answer is a hit.':'No more easy clicks. Type the names, spot the fake, explain WHY. Every right answer is a hit.'}</div>
 <div class="say">Miss, and it re-scrambles the question and throws it back.</div><button class="big" id="go2">FIGHT ▶</button>`);
 $('#go2').onclick=()=>{
  const weak=r=>{const s=S.stats[r];return s&&s.t?s.r/s.t:1};
  const pool=shuffle(ITEMS.filter(i=>i.cat==='boss')).sort((a,b)=>weak(a.reg)-weak(b.reg));
  const pick=pool.filter(i=>i.must),kinds={};
  for(const it of pool){if(pick.length>=S.bossMax-1)break;if(it.must)continue;kinds[it.kind]=(kinds[it.kind]||0)+1;if(kinds[it.kind]<=3)pick.push(it)}
  S.queue=shuffle(pick).concat(ITEMS.filter(i=>i.cat==='final'));S.total=S.queue.length;S.cleared=0;nextQ()};
}
function foundKey(){
 if(!S||S.secret)return;
 S.secret=true;S.gems+=100;W.keyOn(false);sfx.win();shake();
 toast('🗝️ SECRET FOUND<br>Golden Compass · LEGENDARY<br>+100 💎','#ffd25e');W.burst('pl',0xffd25e,60);hud();
}
function bossWin(){
 S.mode='done';sfx.win();shake();$('#bossFace').textContent='💥';W.bossDie();
 for(let i=0;i<6;i++)setTimeout(()=>burst(rnd(200,innerWidth-200),rnd(150,innerHeight-200),['#ffd25e','#4ade80','#22d3ee','#c084fc'][i%4],30),i*180);
 setTimeout(results,1500);
}
function results(){
 const acc=S.first.t?S.first.r/S.first.t:0,beat=S.gems>S.rival;
 const th=MATH()?2:3,mastered=KEYS.filter(r=>{const s=S.stats[r];return s.t>=th&&s.r/s.t>=.8});
 const weak=KEYS.filter(r=>!mastered.includes(r));
 const stars=acc>=.9&&beat?3:acc>=.75?2:1,mins=Math.round((Date.now()-S.t0)/60000);
 try{localStorage.setItem('pq10:'+GAME_ID+(MATH()?'-math':''),JSON.stringify({done:true,stars,score:S.gems,rulesMastered:mastered.length,rulesTotal:KEYS.length,secret:S.secret,ts:Date.now()}))}catch(e){}
 try{window.parent&&window.parent!==window&&window.parent.postMessage({pq10:'done',game:GAME_ID},'*')}catch(e){}
 const seen=new Set(),miss=S.missed.filter(i=>!seen.has(i.art)&&seen.add(i.art));
 ov(`<h2>${beat?'YOU BEAT MR. MUDABBIR!':'SCRAMBLER DOWN'}</h2>
 <div class="stars">${'★'.repeat(stars)}<i>${'★'.repeat(3-stars)}</i></div>
 <p>You <b>${S.gems}</b> 💎 vs Mr. Mudabbir <b>${S.rival}</b>${beat?'':' · so close. Rematch?'}</p>
 <div class="res">
  <div><h3>${MATH()?'SKILLS':'LANDS'} MASTERED ${mastered.length}/${KEYS.length}</h3>${mastered.map(r=>'✅ '+kname(r)).join('<br>')||'None yet'}${weak.length?'<br><span style="color:#ffb4c0">Still shaky: '+weak.map(r=>kname(r)).join(', ')+'</span>':''}</div>
  <div><h3>RUN STATS</h3>First-try accuracy: <b>${Math.round(acc*100)}%</b><br>Best combo: <b>${S.best}</b><br>Secret: <b>${S.secret?'FOUND 🗝️':'still hidden...'}</b><br>Time: ${mins} min</div>
  <div style="grid-column:1/3"><h3>${miss.length?(MATH()?'YOUR TRICKY ONES (redo these on paper)':'YOUR TRICKY ONES (put these on your own test!)'):(MATH()?'ZERO MISSES. Decimal division is locked in.':'ZERO MISSES. Now write your own 10-question test.')}</h3>
  <ul style="margin:0;padding-left:22px">${miss.map(i=>`<li>${i.art} → <b>${i.kind==='pick'||i.kind==='num'?i.a:R[i.a].n}</b></li>`).join('')}</ul></div>
 </div><button class="big" id="again">PLAY AGAIN ▶</button> <button class="ghost" id="other" style="font-size:22px;padding:12px 20px">Pick a mission ▶</button>`);
 $('#other').onclick=()=>{$('#bossFace').textContent='🤖';reset();title()};
 $('#again').onclick=()=>{replay=true;$('#bossFace').textContent='🤖';ovOff();reset();startStage(0)};
}

/* ---------- boot ---------- */
try{W=createWorld($('#gl'),R,ORDER,{onRegion:r=>mapClick(r),onKey:()=>foundKey()});W.setSide($('#side').offsetWidth+34)}catch(e){console.error(e);location.replace('flat.html')}
$('#home').onclick=()=>W.flyHome();
setMission('lands');
window.__W=W;window.__dbg={startStage:i=>startStage(i),nextQ:()=>nextQ(),click:r=>mapClick(r),key:()=>foundKey(),num:v=>typedNum(v),mission:m=>{ovOff();setMission(m);reset();startStage(0)}};
window.__pq10={gameId:GAME_ID,items:ITEMS_L.concat(ITEMS_M).map(i=>({skill:i.cat,prompt:(i.say+' '+i.art),answer:i.kind==='pick'||i.kind==='num'?i.a:R[i.a].n,choices:i.o||(i.kind==='map'?ORDER.map(r=>R[r].n):undefined),why:i.why})),
 state:()=>S,debugSkip(){ovOff();if(!S)reset();S.stage=3;S.gems=Math.max(S.gems,60);bossIntro()}};
reset();title();
