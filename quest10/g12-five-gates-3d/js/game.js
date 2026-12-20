/* 2026-12-20: every question comes from the shared line (lib/pq-stream.js), so all games ask, record and continue together. */
var PER=[3,3,3,3,5];
function wrapItem(g,r){return{kind:'math',skill:g.skill,name:g.name,lv:g.lv,round:g.round,no:g.no,total:g.total,q:g.q,ansStr:g.a,choices:g.choices||null,traps:g.traps||[],a:g.a,steps:g.why,tip:g.tip,kindq:g.kind,silent:!!ROUNDS[r].boss};}
function buildRound(r){var o=[];for(var i=0;i<PER[r];i++)o.push({slot:1});return o;}
/* the current question is drawn from the line only when he reaches it */
function fill(){var it=S.q[S.i];if(it&&it.slot&&S.round<5){S.q[S.i]=wrapItem(PQS.next(),S.round);save();}return S.q[S.i];}
/* on load: if another game answered the open question meanwhile, take the next one */
PQS.onSkip=function(later){var it=S&&S.q[S.i];if(!S||S.phase!=='play'||G.busy||!it||it.slot||it.done||it.recd||!(later===true?PQS.later():PQS.skip()))return;S.q[S.i]={slot:1};T0=Date.now();save();draw();};
/* Pass: the monster falls, he gets the chest and the walk, and the same question opens the next gate. Not in the last gate. */
function passGate(){var it=cur();if(S.phase!=='play'||G.busy||!it||it.done||it.recd||ROUNDS[S.round].boss)return;PQS.pass();it.done=true;S.coins+=S.bet;S.bet=0;S.rc=S.rt;S.i=S.q.length-1;S.q[S.i]=it;say('Pass! The gate is yours.','ok');save();busy(true);draw();winFx(it,0);}
function resync(){var it=S.q[S.i];if(S.phase==='play'&&it&&!it.slot&&!it.done&&PQS.next().q!==it.q){S.q[S.i]={slot:1};save();}}
function rec(it,ok,raw){if(it.recd)return;it.recd=true;if(PQS.next().q===it.q)PQS.record(it.skill,!!ok,true,raw===undefined?(ok?it.a:''):raw);}
function isRight(it,raw){return it.choices?String(raw)===it.ansStr:PQS.parseNum(raw)!==null&&PQS.numEq(PQS.parseNum(raw),it.ansStr);}
/* Five Gates 3D: game rules and the DOM HUD. The question engine is in core.js (copied verbatim from the 2D game).
   Rules are identical to the 2D "Five Gates"; this file only adds walking, the hero pick and the 3D effects. */
var RULES={
 pow10:'ZEROS: dividing by 10, 100 or 1000 moves the point LEFT one place for each zero.',
 dw1:'POINT STRAIGHT UP: divide like whole numbers and put the point right above the point.',
 dw1s:'POINT STRAIGHT UP: if the divisor does not fit, write 0 and a point, then keep going.',
 dw2:'ESTIMATE FIRST, then divide. The point goes straight up.',
 dd:'SHIFT BOTH: move the point the same number of places in BOTH numbers until the divisor is whole.',
 est:'ESTIMATE FIRST: swap in friendly numbers that divide easily.',
 word:'Write the division first. Then estimate, divide, and multiply back.',
 P:'More than one and nothing owned: NO apostrophe.',
 S1:"One owner: add 's.",
 SP:"Many owners ending in s: add only the apostrophe after the s.",
 IR:"Odd plurals (children, men, women): add 's.",
 ITS:'"its" owns. "it\'s" means it is.'
};
var SKILL_NAME={};PQS.skills.forEach(function(k){SKILL_NAME[k.id]=k.name;});
var RELICS=[
 [['🪨','Pebble of Patience','#8d99ae'],['🧦','Lucky Sock','#b08968'],['🕯️','Stub Candle','#e09f3e'],['🪵','Sturdy Stick','#a47148']],
 [['🧿','Storm Eye','#3a86ff'],['🪽','Swift Wing','#4cc9f0'],['🔮','Fog Orb','#9d4edd'],['🛡️','Mirror Shield','#06d6a0']],
 [['👑','Crown of Zeros','#ffd60a'],['🌌','Dark Energy Aura','#7b2cbf'],['⚡','Thunder Point','#ff9e00'],['🐉','Dragon Scale','#ef233c']]
];
var GN=['Gate 1: Bone Scout','Gate 2: Hollow Rogue','Gate 3: The Traitor Mage','Gate 4: Iron Rattler','Gate 5: The Bone King'];
var HERO_ORDER=['Knight','Mage','Rogue','Barbarian'],HERO_ROLE={Knight:'Knight',Mage:'Mage',Rogue:'Rogue',Barbarian:'Barbarian'};
var KEY='fg3d:line',HKEY='fg3d:hero',S=null,T0=0;
var G={busy:false,hp:100,ready:false,coinPrev:null,stoneKey:''};
function $(id){return document.getElementById(id);}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){return null;}}
function wipe(){try{localStorage.removeItem(KEY);}catch(e){}}
function savedHero(){try{return localStorage.getItem(HKEY)||'';}catch(e){return'';}}
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function hexInt(s){return parseInt(String(s).replace('#',''),16);}
function newRun(){var h=savedHero();S={coins:5,round:0,phase:h?'intro':'pick',hero:h,q:[],i:0,pile:[],used:[],stats:{},relics:[],aura:'#7c6cff',traitors:0,keys:0,bet:0,rc:0,rt:0,boss:{math:[0,0],gram:[0,0]},bossMiss:[],start:Date.now(),msg:'',mcls:''};save();if(G.ready){W.resetRun();enterPhaseWorld();}draw();}
function stat(k){if(!S.stats[k])S.stats[k]={asked:0,cold:0};return S.stats[k];}
function cur(){return S.phase==='play'?fill():S.q[S.i];}
function tutorBox(){return'<div class="tutor"><label for="tpw">Tutor only:</label><input id="tpw" placeholder="type TUTOR" autocomplete="off"><button class="ghost" data-a="tutor" data-v="skip">End this round</button><button class="ghost" data-a="tutor" data-v="reset">New run</button></div>';}
function tutor(what){var v=$('tpw');if(!v||v.value.trim().toUpperCase()!=='TUTOR'){if(v){v.value='';v.placeholder='type TUTOR first';}return;}if(what==='reset'){wipe();newRun();}else if(S.phase==='play'||S.phase==='fix'){endRound();}}
function say(t,c){S.msg=t;S.mcls=c||'';}
function monName(){return S.round<5?GN[S.round].replace(/^Gate \d: /,''):'';}

/* ---------- HUD ---------- */
function setHp(v){G.hp=v;$('hpfill').style.width=v+'%';}
function hud(){
  var ph=S.phase;document.body.dataset.ph=ph;document.documentElement.style.setProperty('--aura',S.aura);
  $('gate').textContent=ph==='pick'?'':(S.round<5?GN[S.round]:'Run complete');
  $('belt').textContent=S.relics.join(' ');
  var c=$('coinN');if(c.textContent!==String(S.coins)){c.textContent=S.coins;if(G.coinPrev!==null&&S.coins>G.coinPrev)bump();}G.coinPrev=S.coins;
  var fightish=/^(bet|play|fix|roundEnd|bossEnd)$/.test(ph)&&!(ph==='fix'&&S.fixing&&S.bossBeat);
  var mb=$('monbar');mb.style.display=fightish?'block':'none';
  if(fightish){$('monname').textContent=monName();var q=S.q.length;$('qn').textContent=(ph==='bet'||ph==='roundEnd'||ph==='bossEnd')?'':((cur()&&cur().ret?'It came back. ':'')+(Math.min(S.i+1,q))+' of '+q);$('hpfill').style.width=G.hp+'%';}
  $('walkhint').style.display=ph==='walk'?'block':'none';
  $('mute').textContent=SFX.isMuted()?'🔇':'🔊';
}
function bump(){var e=$('coins');e.classList.remove('bump');void e.offsetWidth;e.classList.add('bump');}
function vig(){var v=$('vig');v.classList.add('on');setTimeout(function(){v.classList.remove('on');},420);}
function flyCoin(){
  var m=W.monster;var p=m?W.project(W.hero?new W.THREE.Vector3(m.root.position.x,1.6,m.root.position.z):m.root.position):{x:innerWidth*.6,y:innerHeight*.3};
  var to=$('coins').getBoundingClientRect(),tx=to.left+22,ty=to.top+to.height/2;var e=document.createElement('div');e.className='cf';$('fly').appendChild(e);
  var a=e.animate([{transform:'translate('+p.x+'px,'+p.y+'px) scale(.6)',opacity:1},{transform:'translate('+(p.x+(tx-p.x)*.3)+'px,'+(p.y-90)+'px) scale(1.25)',opacity:1,offset:.35},{transform:'translate('+tx+'px,'+ty+'px) scale(.7)',opacity:1}],{duration:750,easing:'cubic-bezier(.3,0,.6,1)'});
  a.onfinish=function(){e.remove();bump();SFX.play('coin');};
}
function dropCoin(){
  var to=$('coins').getBoundingClientRect(),x=to.left+22,y=to.top+to.height/2;var e=document.createElement('div');e.className='cf';$('fly').appendChild(e);SFX.play('coinDrop');
  var a=e.animate([{transform:'translate('+x+'px,'+y+'px) rotate(0)',opacity:1},{transform:'translate('+(x+70)+'px,'+(y+60)+'px) rotate(260deg)',opacity:1,offset:.3},{transform:'translate('+(x+130)+'px,'+(y+420)+'px) rotate(700deg)',opacity:0}],{duration:1100,easing:'cubic-bezier(.4,0,1,1)'});a.onfinish=function(){e.remove();};
}

/* ---------- views: each returns {p: panel html, o: overlay html, two: bool} ---------- */
function vPick(){var h='<div class="title"><h1>Choose your hero</h1><p>Click a hero or press 1 to 4.</p></div>';
  HERO_ORDER.forEach(function(k,i){h+='<button class="hcard'+(S.hero===k?' sel':'')+'" data-a="pick" data-k="'+k+'" id="hc'+i+'"><span class="num">'+(i+1)+'</span><b>'+esc(W.heroInfo[k].name)+'</b><small>'+HERO_ROLE[k]+'</small></button>';});return{c:h};}
function vIntro(){return{o:'<div class="box"><h1>Five Gates</h1><p style="max-width:56ch;margin:0">Five gates. A skeleton guards each one. Every answer you get right with no help casts a spell at it and drops a coin.</p><div class="card" style="width:100%"><h3>HOW IT WORKS</h3>Walk the hall with the arrow keys. Type your answers and press Enter.<br>Right with no help: +1 coin. Throwaway answer: −1 coin.<br>Miss one and it comes back later, in any game, with new numbers.<br>Take a coin challenge before each gate. It pays double only if your checks are on paper.<br>Gate 5 is the Bone King. No hints, no second tries.</div><div class="row center"><button class="primary" data-a="open">Open Gate 1</button><button class="ghost" data-a="changehero">Change hero</button></div></div>'};}
function vWalk(){return{p:'<div class="row center"><button class="primary walk" data-a="walk">Walk there</button><span class="hint">Hold ↑ or W to walk. Or click the floor.</span></div>'};}
function vBet(){var max=Math.min(5,S.coins),b='';for(var k=0;k<=max;k++)b+='<button class="'+(k?'':'ghost')+'" data-a="bet" data-v="'+k+'">'+(k?k+(k===1?' coin':' coins'):'No challenge')+'</button>';
  return{p:'<h2>'+GN[S.round]+'</h2><p style="margin:0 0 8px;font-size:20px">Challenge: get at least <b>'+target()+' of '+S.rt+'</b> right with no help. <span class="hint">Put in coins. Win with your checks on paper and you get double back.</span></p><div class="row">'+b+'</div>'};}
function target(){return Math.ceil(S.rt*.66);}
function vPlay(){
  var it=cur(),def=ROUNDS[S.round],fix=S.phase==='fix',h='',side='',dis=G.busy?' disabled':'';
  if(it.claim&&!fix&&!it.judged){
    var shown=it.kind==='math'?esc(it.q)+' = '+esc(it.claim.shown):esc(it.q).replace('___','<u>'+esc(it.claim.shown)+'</u>');
    h+='<div class="tag">THE TUTOR SAYS</div><div class="q">'+shown+(it.kind==='gram'?'<small>('+esc(it.base)+')</small>':'')+'</div>';
    h+='<div class="row"><button class="good" data-a="judge" data-v="0"'+dis+'>True</button><button class="bad" data-a="judge" data-v="1"'+dis+'>Traitor!</button></div><div class="hint">Or click a stone. Keys: ← True, → Traitor.</div>';
  }else{
    h+='<div class="tag">'+(it.round===1?'QUESTION '+it.no+' OF '+it.total:it.lv<2?'ONE STEP BACK':'REMATCH, NEW NUMBERS')+' · '+esc(SKILL_NAME[it.skill])+'</div><div class="q"'+(it.q.length>40?' style="font-size:26px;line-height:1.35"':'')+'>'+esc(it.q)+(it.kind==='gram'?'<small>('+esc(it.base)+')</small>':'')+'</div>';
    if(fix)side='<div class="card steps"><h3>HOW TO GET IT</h3>'+it.steps+'</div>';
    else if(it.lv<2&&it.tip)side='<div class="card rule"><h3>POWER CARD</h3>'+esc(it.tip)+'</div>';
    if(it.choices)h+='<div class="row">'+it.choices.map(function(c){return'<button class="ghost" data-a="choice" data-v="'+esc(c)+'"'+dis+'>'+esc(c)+'</button>';}).join('')+'</div>';
    else h+='<form id="af" class="row"><input class="ans" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Your answer"'+dis+'><button type="submit"'+dis+'>'+(it.silent?'Lock in':'Strike')+'</button></form>';
    if(fix)h+='<div class="hint">'+(it.choices?'Click':'Type')+' the right answer to move on.</div>';
    else if(it.kind==='math'&&!it.choices)h+='<div class="hint">Work it on paper first.</div>';
    if(S.phase==='play'&&!it.done&&!it.recd)h+='<div class="row"><button class="ghost" data-a="skipq">⏭ Postpone: next question</button>'+(ROUNDS[S.round].boss?'':'<button class="ghost" data-a="pass">🎟 Pass: win this gate, same question at the next</button>')+'</div>';
  }
  return{p:'<div class="cols"><div>'+h+'</div>'+(side?'<div>'+side+'</div>':'')+'</div><div class="msg '+S.mcls+'" id="msg">'+S.msg+'</div>'+tutorBox(),two:!!side};
}
function vRoundEnd(){var h='<div class="row" style="justify-content:space-between"><div><h2>'+(S.won?'Gate cleared':'The skeleton slipped away')+'</h2><span class="hint">right with no help</span></div><div class="big">'+S.rc+' / '+S.rt+'</div>';
  if(S.bet>0){if(!S.won)h+='<div class="msg no">You lost your challenge coins: '+S.bet+'.</div>';else if(!S.betDone)h+='<div class="card"><h3>TUTOR DECIDES</h3>Are the multiply-back checks on paper?<div class="row" style="margin-top:8px"><button class="good" data-a="pay" data-v="2">Yes, pay double</button><button class="ghost" data-a="pay" data-v="1">No, return the coins</button></div></div>';else h+='<div class="msg ok">Challenge settled.</div>';}
  if(S.betDone)h+='<button class="primary" data-a="claim">Claim your relic</button>';return{p:h+'</div>'};}
function vLoot(){var names=['Common','Rare','Legendary'],h='<h2>Pick one relic</h2><div class="hint" style="margin-bottom:6px">'+names[S.loot.tier]+' relics. Score 9 of 10 or better for legendary ones. Something small is hidden in this room.</div><div class="row">';
  S.loot.opts.forEach(function(o,i){h+='<button class="relic" data-a="relic" data-i="'+i+'"><span class="e">'+o[0]+'</span><span><b>'+o[1]+'</b><span class="t">'+names[S.loot.tier]+'</span></span></button>';});
  return{p:h+'</div><div class="msg '+S.mcls+'">'+S.msg+'</div>'};}
function vShop(){return{o:'<div class="box"><h2>The shop</h2><p style="margin:0">A 10 minute break game costs <b>10 coins</b>. You pick the game.</p><div class="row center"><button data-a="buy"'+(S.coins<10?' disabled':'')+'>Buy a break (10 🪙)</button><button class="ghost primary" data-a="skip">Keep my coins</button></div>'+(S.coins<10?'<p class="hint" style="margin:0">You need 10 coins.</p>':'')+'</div>'};}
function vBreak(){return{o:'<div class="box"><h2>Break time</h2><div class="big" id="clock">10:00</div><p class="hint" style="margin:0">Go play. The next gate opens by itself when the clock runs out.</p><button class="ghost" data-a="skip">Back to the gates</button></div>'};}
function vBossEnd(){var b=S.boss,pm=b.math[0]>=Math.ceil(b.math[1]*.8),pg=b.gram[0]>=Math.ceil(b.gram[1]*.8),beat=pm&&pg;
  var h='<div class="row" style="justify-content:space-between"><div><h2>'+(beat?'The Bone King falls':'The Bone King still stands')+'</h2><span class="hint">Pass is 4 out of 5.</span></div><div class="row"><div class="card"><h3>LAST GATE</h3><b style="font:400 34px var(--display);color:var(--gold)">'+b.math[0]+'/'+b.math[1]+'</b> '+(pm?'Beaten':'Not yet')+'</div></div>';
  if(S.bet>0&&!S.betDone)h+='<div class="card"><h3>TUTOR DECIDES</h3>Are the multiply-back checks on paper?<div class="row" style="margin-top:8px"><button class="good" data-a="pay" data-v="2">Yes, pay double</button><button class="ghost" data-a="pay" data-v="1">No, return the coins</button></div></div>';
  else h+='<button class="primary" data-a="afterboss">'+(S.bossMiss.length?'Fix your '+S.bossMiss.length+' miss'+(S.bossMiss.length>1?'es':''):'See the report')+'</button>';return{p:h+'</div>'};}
function reportText(){var b=S.boss,L=['Five Gates report','Time: '+Math.round(((S.end||Date.now())-S.start)/60000)+' min','Last gate: '+b.math[0]+'/'+b.math[1],'All games together: '+PQS.summary().mastered+' of '+PQS.summary().total+' beaten','Coins left: '+S.coins,'','Right with no help, by skill:'];
  Object.keys(SKILL_NAME).forEach(function(k){var s=S.stats[k];if(s)L.push('  '+SKILL_NAME[k]+': '+s.cold+'/'+s.asked);});return L.join('\n');}
function vReport(){var rows='';Object.keys(SKILL_NAME).forEach(function(k){var s=S.stats[k];if(s)rows+='<tr><td>'+esc(SKILL_NAME[k])+'</td><td>'+s.cold+' / '+s.asked+'</td><td>'+(s.asked&&s.cold/s.asked>=.8?'Solid':'Needs more')+'</td></tr>';});
  return{o:'<div class="box"><h1>Run report</h1><div class="row" style="align-items:flex-start;flex-wrap:nowrap;width:100%"><div class="card" style="flex:1.2"><table><tr><th>Skill</th><th>Right with no help</th><th></th></tr>'+rows+'</table></div><div class="card" style="flex:1"><h3>FOR THE PARENT</h3><textarea id="rep" readonly>'+esc(reportText())+'</textarea><div class="row" style="margin-top:6px"><button class="ghost" data-a="copy">Copy report</button><button class="primary" data-a="again">Play again: next questions</button></div></div></div><div class="msg '+S.mcls+'" id="rmsg">'+S.msg+'</div>'+tutorBox()+'</div>'};}

var VIEWS={pick:vPick,intro:vIntro,walk:vWalk,bet:vBet,play:vPlay,fix:vPlay,roundEnd:vRoundEnd,loot:vLoot,shop:vShop,brk:vBreak,bossEnd:vBossEnd,report:vReport};
function draw(){
  hud();var v=VIEWS[S.phase]();var p=$('panel'),o=$('overlay'),c=$('cards');
  p.style.display=v.p?'block':'none';p.className=v.two?'two':'';p.innerHTML=v.p||'';
  o.style.display=v.o?'flex':'none';o.innerHTML=v.o||'';c.style.display=v.c?'block':'none';c.innerHTML=v.c||'';
  syncStones();
  var a=$('ans');if(a&&!a.disabled)a.focus();
}
function syncStones(){
  if(!G.ready)return;var it=S.phase==='play'||S.phase==='fix'?cur():null,k=S.round+'-'+S.i;
  if(G.stoneKey!==k||!it||!it.claim){if(G.stoneKey){W.hideStones();G.stoneKey='';}}
  if(it&&it.claim&&!it.judged&&S.phase==='play'&&!G.stoneKey){G.stoneKey=k;var t=it.kind==='math'?it.q+' = '+it.claim.shown:it.q.replace('___',it.claim.shown);W.showStones(t,it.kind==='gram'?'('+it.base+')':'');}
}

/* ---------- flow ---------- */
function startRound(){
  var r=S.round,q=[],np=[];
  S.pile.forEach(function(e){var it=fresh(e.item,e.left===2?1:2);it.ret=true;it.left=e.left-1;q.push(it);});
  S.pile=np;var main=buildRound(r,S.used);S.q=q.concat(main);S.i=0;S.rc=0;S.rt=main.length;S.bet=0;S.msg='';S.phase='walk';G.hp=100;save();
  W.clearMonster();W.hideStones();G.stoneKey='';W.startWalk(r);draw();
}
function onArrive(){if(S.phase!=='walk')return;S.phase='bet';S.msg='';save();G.hp=100;draw();W.fightBegin(S.round);}
function placeBet(k){S.bet=k;S.coins-=k;S.phase='play';save();draw();T0=Date.now();}
function busy(on){G.busy=on;}
function after(ms,fn){setTimeout(fn,ms);}
function advance(){
  S.i++;S.phase=S.fixing?'fix':'play';T0=Date.now();
  if(S.i>=S.q.length){endRound();return;}
  G.hp=Math.round(100*(S.q.length-S.i)/S.q.length);save();draw();
}
function toPile(){}/* misses come back through the shared line */
function winFx(it,coins){
  busy(true);
  var len=S.q.length,i0=S.i;
  W.fxRight(function(){setHp(Math.round(100*(len-i0-1)/len));if(coins>0)flyCoin();});
  after(1650,function(){busy(false);say('');advance();});
}
function win(it,coins,text){rec(it,1,it.a);var st=stat(it.skill);st.cold++;S.coins+=coins;it.done=true;if(!it.ret)S.rc++;say(text+' +'+coins+' 🪙','ok');save();busy(true);draw();winFx(it,coins);}
function miss(it,text,raw){rec(it,0,raw);toPile(it);say(text,'no');S.phase='fix';save();draw();vig();W.fxMiss();}
function judge(saidTraitor){
  if(G.busy)return;var it=cur();stat(it.skill).asked++;it.judged=true;
  if(it.claim.lie&&saidTraitor){S.traitors++;it.fixing=true;say('Caught! Now type the right answer for +2.','ok');save();W.stoneAnswer('TRAITOR!',true);draw();return;}
  if(!it.claim.lie&&!saidTraitor){W.stoneAnswer('TRUE',false);win(it,1,'Honest answer. Good call.');return;}
  W.stoneAnswer(it.claim.lie?'TRAITOR!':'TRUE',false);miss(it,it.claim.lie?'A traitor slipped past you.':'That one was honest.');
}
function strike(raw){
  if(G.busy)return;var it=cur();raw=String(raw);if(!raw.trim())return;
  if(!it.choices&&PQS.parseNum(raw)===null){say('Type a number, like 0.45','warn');draw();return;}
  if(S.phase==='fix'){if(isRight(it,raw)){say('');advance();}else{say('Not yet. Read the steps and type the right answer.','warn');draw();}return;}
  var ok=isRight(it,raw),dt=Date.now()-T0;
  if(it.silent){rec(it,ok?1:0,raw);var b=S.boss[it.kind];b[1]++;stat(it.skill).asked++;if(ok){b[0]++;stat(it.skill).cold++;S.coins+=2;S.rc++;}else S.bossMiss.push(plain(it));say('Locked in.','warn');it.done=true;save();busy(true);draw();
    W.charge(S.boss.math[1],S.rt);after(1000,function(){busy(false);say('');advance();});return;}
  if(it.fixing){if(ok){win(it,2,'Traitor fixed.');}else miss(it,'You caught it, but that fix is wrong.');return;}
  if(!it.counted){stat(it.skill).asked++;it.counted=true;}
  if(ok){if(it.junked){rec(it,0,it.junkRaw);toPile(it);say('Right, but not first try. No coin.','warn');it.done=true;save();busy(true);draw();winFx(it,0);}else win(it,1,'Hit!');return;}
  var junk=!it.junked&&(dt<2500||/^[01]?$/.test(raw.trim()));
  if(junk){it.junked=true;it.junkRaw=raw;S.coins=Math.max(0,S.coins-1);say('Throwaway answer. −1 🪙. Do it properly.','warn');save();draw();T0=Date.now();W.fxJunk();dropCoin();return;}
  miss(it,'Miss. '+(it.choices?'':PQS.hint(it,raw).replace(' Then check each step on paper.',''))+' It will come back.',raw);
}
function endRound(){
  if(S.fixing){S.fixing=false;S.phase='report';S.round=5;S.end=Date.now();save();enterPhaseWorld();draw();return;}
  var boss=!!ROUNDS[S.round].boss;S.phase=boss?'bossEnd':'roundEnd';S.won=S.rc>=target();if(!S.won)S.betDone=true;else S.betDone=S.bet===0;
  if(boss){var b=S.boss;S.bossBeat=b.math[0]>=Math.ceil(b.math[1]*.8)&&b.gram[0]>=Math.ceil(b.gram[1]*.8);}
  save();draw();
  if(boss){if(S.bossBeat){W.fall(true,true);SFX.play('victory');W.cheerHero();setTimeout(function(){W.openGate(4);},2200);}else W.bossRoar();}
  else{W.fall(S.won,false);if(S.won){SFX.play('victory');W.cheerHero();}}
}
function payBet(m){S.coins+=S.bet*m;S.betDone=true;save();draw();}
function goLoot(){
  var pct=S.rt?S.rc/S.rt:0,tier=pct>=.9?2:pct>=.7?1:0,pool=RELICS[tier].slice(),opts=[];while(opts.length<3){opts.push(pool.splice(R(0,pool.length-1),1)[0]);}
  var side=Math.random()<.5?-1:1;S.loot={tier:tier,opts:opts,kx:side*R(38,50)/10,kz:W.spot(S.round)+R(-4,5),key:true};S.phase='loot';save();draw();
  W.openGate(S.round);W.mode('loot');setTimeout(function(){if(S.phase==='loot'){W.showChest(S.loot.tier);}},900);W.showKey(S.loot.kx,S.loot.kz);
}
function findKey(){if(!S.loot||!S.loot.key)return;S.loot.key=false;S.keys++;S.coins+=3;W.keyGrab();say('Secret key found! +3 🪙','ok');save();draw();flyCoin();}
function takeRelic(i){
  var o=S.loot.opts[i];S.relics.push(o[0]);S.aura=o[2];say('');W.hideKey();W.openChest(hexInt(o[2]),o[0]);S.loot.key=false;
  S.phase='next';if(S.phase==='next'){S.round++;startRound();return;}save();W.mode('fight');draw();
}
function buyBreak(){S.coins-=10;S.brkEnd=Date.now()+600000;S.phase='brk';save();draw();tick();}
function skipShop(){S.round++;startRound();}
function tick(){if(S.phase!=='brk')return;var c=$('clock'),left=Math.max(0,S.brkEnd-Date.now()),m=Math.floor(left/60000),s=Math.floor(left%60000/1000);if(c)c.textContent=m+':'+(s<10?'0':'')+s;if(left>0)setTimeout(tick,500);else skipShop();}
function afterBoss(){
  if(S.bossMiss.length){S.q=S.bossMiss.map(function(x){x.ret=true;x.left=0;return x;});S.bossMiss=[];S.i=0;S.phase='fix';S.round=4;S.fixing=true;say('The Bone King shows you what you missed.','warn');save();draw();return;}
  S.phase='report';S.round=5;S.end=S.end||Date.now();save();enterPhaseWorld();draw();
}
function copyRep(){var t=$('rep');try{navigator.clipboard.writeText(t.value).then(function(){say('Copied.','ok');var m=$('rmsg');if(m){m.textContent='Copied.';m.className='msg ok';}},function(){t.select();});}catch(e){t.select();}}

/* ---------- hero pick ---------- */
function pickHero(k){
  if(S.phase!=='pick'||G.busy)return;busy(true);S.hero=k;try{localStorage.setItem(HKEY,k);}catch(e){}
  W.pickHighlight(HERO_ORDER.indexOf(k));SFX.play('chest');document.querySelectorAll('.hcard').forEach(function(b){b.classList.toggle('sel',b.dataset.k===k);});
  after(1100,function(){busy(false);S.phase='intro';save();enterPhaseWorld();draw();});
}
/* put the 3D world into the state that matches S (used at start, after reload and after a new run) */
function enterPhaseWorld(){
  var ph=S.phase;W.hideStones();G.stoneKey='';W.hideChest();W.hideKey();
  if(ph==='pick'){W.showStage(true);W.mode('pick');return;}
  W.showStage(false);W.setHero(S.hero||'Knight');if(S.relics.length)W.setAura(hexInt(S.aura));else W.clearAura&&W.clearAura();
  var r=Math.min(S.round,4),open=S.round>=5?4:S.round;if(ph==='loot'||ph==='shop'||ph==='brk')open=r+1;W.hallState(open,!!S.bossBeat);
  W.clearMonster();
  if(ph==='intro'){W.placeHero(0,false);W.mode('walk');}
  else if(ph==='walk'){W.placeHero(r,false);W.startWalk(r);}
  else if(ph==='bet'||ph==='play'||(ph==='fix'&&!(S.fixing&&S.bossBeat))){W.placeHero(r,true);W.mode('fight');W.fightBegin(r,true);}
  else if(ph==='fix'){W.placeHero(4,true);W.mode('fight');}
  else if(ph==='roundEnd'||ph==='bossEnd'){W.placeHero(r,true);W.mode('fight');W.tint(r);if(ph==='bossEnd'&&!S.bossBeat)W.fightBegin(4,true);}
  else if(ph==='loot'){W.placeHero(r,true);W.mode('loot');W.showChest(S.loot.tier);if(S.loot.key)W.showKey(S.loot.kx,S.loot.kz);}
  else if(ph==='shop'||ph==='brk'){W.placeHero(r,true);W.mode('fight');}
  else if(ph==='report'){W.placeHero(4,true);W.mode('report');W.cheerHero();}
  W.tint(Math.min(S.round,4));
}

/* ---------- events ---------- */
var ACT={
  pick:function(e){pickHero(e.dataset.k);},open:function(){startRound();},changehero:function(){S.phase='pick';save();enterPhaseWorld();draw();},
  walk:function(){W.autoWalk();},bet:function(e){placeBet(+e.dataset.v);},judge:function(e){judge(e.dataset.v==='1');},
  choice:function(e){strike(e.dataset.v);},pay:function(e){payBet(+e.dataset.v);},claim:goLoot,relic:function(e){takeRelic(+e.dataset.i);},
  buy:buyBreak,skip:skipShop,afterboss:afterBoss,pass:passGate,skipq:function(){PQS.onSkip(true);},again:function(){wipe();newRun();},copy:copyRep,tutor:function(e){tutor(e.dataset.v);}
};
document.addEventListener('click',function(e){SFX.init();var b=e.target.closest&&e.target.closest('[data-a]');if(!b||b.disabled||!G.ready)return;var f=ACT[b.dataset.a];if(f){SFX.play('click');f(b);}});
document.addEventListener('submit',function(e){e.preventDefault();if(e.target.id==='af'){var a=$('ans');strike(a?a.value:'');}});
$('keybtn').addEventListener('click',function(e){e.stopPropagation();SFX.init();findKey();});
$('mute').addEventListener('click',function(){SFX.init();SFX.setMute(!SFX.isMuted());$('mute').textContent=SFX.isMuted()?'🔇':'🔊';});
document.addEventListener('keydown',function(e){
  SFX.init();if(!G.ready||!S)return;var t=e.target,typing=t&&/INPUT|TEXTAREA/.test(t.tagName);
  if(S.phase==='pick'&&/^[1-4]$/.test(e.key)){pickHero(HERO_ORDER[+e.key-1]);return;}
  if(typing)return;
  if(S.phase==='walk'&&(e.key===' '||e.key==='Enter')){e.preventDefault();W.autoWalk();return;}
  if(S.phase==='play'&&cur()&&cur().claim&&!cur().judged&&!G.busy){
    if(e.key==='ArrowLeft'||e.key==='1'||e.key==='t'||e.key==='T'){judge(false);return;}
    if(e.key==='ArrowRight'||e.key==='2'||e.key==='x'||e.key==='X'){judge(true);return;}
  }
  if(e.key==='Enter'&&(!t||t===document.body||t.id==='gl')){var pb=document.querySelector('[data-a].primary:not([disabled])');if(pb){e.preventDefault();pb.click();}}
});

/* per-frame HUD tracking: hero cards under the stage heroes, the clickable hidden key */
function onFrame(){
  if(!S)return;
  if(S.phase==='pick'){var xs=W.heroScreenX();for(var i=0;i<4;i++){var c=$('hc'+i);if(c&&xs[i])c.style.left=xs[i].x+'px';}}
  var kb=$('keybtn');if(S.phase==='loot'&&S.loot&&S.loot.key){var p=W.keyScreen();if(p&&!p.behind){kb.style.display='block';kb.style.left=p.x+'px';kb.style.top=p.y+'px';}else kb.style.display='none';}else kb.style.display='none';
}

/* ---------- boot ---------- */
(function boot(){
  if(!window.W||!W.ready){return setTimeout(boot,40);}
  W.onProgress=function(f){$('lfill').style.width=Math.round(f*100)+'%';};
  W.onArrive=onArrive;W.onFrame=onFrame;W.onStone=function(l){if(S.phase==='play'&&cur()&&cur().claim&&!cur().judged&&!G.busy)judge(l==='TRAITOR!');};
  W.ready.then(function(){
    var old=load();G.ready=true;
    if(old&&old.phase&&old.phase!=='report'&&old.hero){S=old;T0=Date.now();resync();}
    else{var h=savedHero();S={coins:5,round:0,phase:h?'intro':'pick',hero:h,q:[],i:0,pile:[],used:[],stats:{},relics:[],aura:'#7c6cff',traitors:0,keys:0,bet:0,rc:0,rt:0,boss:{math:[0,0],gram:[0,0]},bossMiss:[],start:Date.now(),msg:'',mcls:''};save();}
    window.S=S;
    enterPhaseWorld();draw();
    if(S.phase==='brk')tick();
    if((S.phase==='play'||S.phase==='fix')&&cur()&&cur().done&&!S.fixing){advance();}
    var l=$('loading');l.style.opacity=0;setTimeout(function(){l.style.display='none';},500);
  },function(e){$('ltxt').textContent='Could not load the 3D world. Please reload the page.';console.error(e);});
})();
window.G=G;
