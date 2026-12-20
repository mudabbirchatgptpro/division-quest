/*CORE-START*/
function R(a,b){return a+Math.floor(Math.random()*(b-a+1));}
function pick(a){return a[R(0,a.length-1)];}
function fmt(n,s){var neg=n<0;n=Math.abs(n);var str=String(n);while(str.length<s+1)str='0'+str;var a=str.slice(0,str.length-s),b=s?str.slice(-s):'';b=b.replace(/0+$/,'');return(neg?'-':'')+a+(b?'.'+b:'');}
function p10(k){var x=1;while(k-->0)x*=10;return x;}
var UNIT=['ones','tenths','hundredths','thousandths'];
function pl(n,w){return n+' '+w+(n===1?'':'s');}

var GEN={
  pow10:function(){
    var z=R(1,3),p=p10(z),s=R(0,1),n=R(12,989);if(n%10===0)n+=3;
    var q=fmt(n,s)+' ÷ '+p,a=fmt(n,s+z);
    return{kind:'math',skill:'pow10',q:q,ansStr:a,chk:{qi:n,qs:s+z,di:p,ds:0,ni:n,ns:s},
      steps:p+' has '+pl(z,'zero')+', so the point moves '+pl(z,'place')+' to the left.<br>'+fmt(n,s)+' → <b>'+a+'</b>'};
  },
  dw1:function(small){
    var d=R(3,9),qi=small?R(12,98):R(102,298);if(qi%10===0)qi+=R(1,9);
    var ni=qi*d,dv=fmt(ni,2),a=fmt(qi,2);
    return{kind:'math',skill:small?'dw1s':'dw1',q:dv+' ÷ '+d,ansStr:a,chk:{qi:qi,qs:2,di:d,ds:0,ni:ni,ns:2},
      steps:(small?d+' does not fit into '+dv.split('.')[0]+', so the answer starts with 0 and a point.<br>':'')+
      'Think of '+dv+' as '+ni+' hundredths.<br>'+ni+' ÷ '+d+' = '+qi+', so the answer is '+qi+' hundredths = <b>'+a+'</b><br>Check: '+a+' × '+d+' = '+dv};
  },
  dw1s:function(){return GEN.dw1(true);},
  dw2:function(){
    var d=pick([11,12,13,14,15,16,18,21,24,25]),s=pick([1,1,2]),qi=s===1?R(12,98):R(21,98);if(qi%10===0)qi+=R(1,9);
    var ni=qi*d,dv=fmt(ni,s),a=fmt(qi,s);
    return{kind:'math',skill:'dw2',q:dv+' ÷ '+d,ansStr:a,chk:{qi:qi,qs:s,di:d,ds:0,ni:ni,ns:s},
      steps:'Think of '+dv+' as '+ni+' '+UNIT[s]+'.<br>'+ni+' ÷ '+d+' = '+qi+', so the answer is '+qi+' '+UNIT[s]+' = <b>'+a+'</b><br>Check: '+a+' × '+d+' = '+dv};
  },
  dd:function(){
    var t=R(1,3),di,ds,qi,qs;
    if(t===1){di=R(2,9);ds=1;qi=R(3,12);qs=0;}
    else if(t===2){di=pick([2,4,5,8,25]);ds=2;qi=pick([4,8,12,20,24,40,60,90]);qs=0;}
    else{di=pick([2,3,4,6,12,15]);ds=1;qi=R(12,68);qs=1;if(qi%10===0)qi+=1;}
    var ni=qi*di,ns=qs+ds,dv=fmt(ni,ns),dr=fmt(di,ds),a=fmt(qi,qs),sh=fmt(ni,qs);
    return{kind:'math',skill:'dd',q:dv+' ÷ '+dr,ansStr:a,chk:{qi:qi,qs:qs,di:di,ds:ds,ni:ni,ns:ns},
      steps:'Shift the point '+pl(ds,'place')+' to the right in BOTH numbers.<br>'+dv+' ÷ '+dr+' becomes '+sh+' ÷ '+di+' = <b>'+a+'</b><br>Check: '+a+' × '+dr+' = '+dv};
  },
  est:function(){
    var d=pick([12,15,21,24,31,48]),b=R(3,9),m=pick([1,10]),base=d*b*m;
    var noise=Math.round(base*100*(R(-15,15)/1000)); if(noise===0)noise=37;
    var ni=base*100+noise,dv=fmt(ni,2),right=b*m;
    var ch=[right/10,right,right*10,right*100].map(function(x){return fmt(Math.round(x*10),1);});
    return{kind:'math',skill:'est',q:'Best estimate: '+dv+' ÷ '+d,ansStr:fmt(right,0),choices:ch,chk:{base:base,d:d,right:right,ni:ni},
      steps:dv+' is close to '+base+', and '+base+' ÷ '+d+' = <b>'+right+'</b>.'};
  },
  word:function(){
    var t=R(1,3),g,q;
    if(t===1){g=GEN.dw1(false);q=g.chk.di+' friends split a bill of $'+Number(fmt(g.chk.ni,2)).toFixed(2)+' equally. How many dollars does each friend pay?';}
    else if(t===2){g=GEN.dw2();q='A rope '+fmt(g.chk.ni,g.chk.ns)+' metres long is cut into '+g.chk.di+' equal pieces. How many metres long is each piece?';}
    else{do{g=GEN.dd();}while(g.chk.qs!==0);q='Stickers cost $'+Number(fmt(g.chk.di,g.chk.ds)).toFixed(2)+' each. You spend $'+Number(fmt(g.chk.ni,g.chk.ns)).toFixed(2)+'. How many stickers did you buy?';}
    return{kind:'math',skill:'word',q:q,ansStr:g.ansStr,chk:g.chk,steps:'This is '+g.q+'.<br>'+g.steps};
  }
};
function parseNum(raw){var t=String(raw).replace(/[\s$,]/g,'').replace(/(m|metres|meters|dollars)$/i,'');if(!/^\d*\.?\d+$/.test(t))return null;return parseFloat(t);}
function mathRight(item,raw){var v=parseNum(raw);if(v===null)return false;return Math.abs(v-parseFloat(item.ansStr))<1e-9;}
function slip(item){var c=item.chk,up=Math.random()<.5;return up?fmt(c.qi*10,c.qs):fmt(c.qi,c.qs+1);}

var WHY={
  P:function(g){return'Nothing is owned here, so there is no apostrophe. Just the plural: <b>'+g.a+'</b>';},
  S1:function(g){return'There is one owner, so add an apostrophe and s: <b>'+g.a+'</b>';},
  SP:function(g){return'The owners already end in s, so add only an apostrophe after the s: <b>'+g.a+'</b>';},
  IR:function(g){return'This plural does not end in s, so add an apostrophe and s: <b>'+g.a+'</b>';},
  ITS:function(g){return g.a.toLowerCase()==='its'?'Try saying "it is" in the gap. It makes no sense, so there is no apostrophe: <b>its</b>':'Try saying "it is" (or "it has") in the gap. It works, so use the apostrophe: <b>'+g.a+'</b>';}
};
var BANK=[
 ['P','Three ___ ran across the road.','fox','foxes',"fox's"],
 ['P','Both ___ were late for practice.','girl','girls',"girl's"],
 ['P','The ___ are barking at the mail truck.','dog','dogs',"dog's"],
 ['P','We saw two ___ at the zoo.','monkey','monkeys',"monkey's"],
 ['P','All the ___ went on the field trip.','teacher','teachers',"teacher's"],
 ['P','Five ___ signed up for the team.','child','children',"children's"],
 ['P','The ___ were stacked on the shelf.','box','boxes',"box's"],
 ['P','My ___ live in Boston.','cousin','cousins',"cousin's"],
 ['S1','The ___ bowl is empty.','one dog',"dog's","dogs'"],
 ['S1','My ___ bike has a flat tire.','one sister',"sister's","sisters'"],
 ['S1','The ___ whistle was loud.','one coach',"coach's","coaches'"],
 ['S1','That ___ tail is striped.','one cat',"cat's","cats'"],
 ['S1','The ___ desk is by the window.','one teacher',"teacher's","teachers'"],
 ['S1','My ___ car is blue.','one mom',"mom's","moms'"],
 ['S1','The ___ wing was hurt.','one bird',"bird's","birds'"],
 ['S1','Our ___ goalie made the save.','one team',"team's","teams'"],
 ['SP','All three ___ bowls are empty.','dog, more than one',"dogs'","dog's"],
 ['SP','Both ___ bikes were stolen.','girl, more than one',"girls'","girl's"],
 ['SP','The ___ lounge is for all the teachers.','teacher, more than one',"teachers'","teacher's"],
 ['SP','The two ___ nests were side by side.','bird, more than one',"birds'","bird's"],
 ['SP','The ___ locker room was loud after the win.','player, the whole team',"players'","player's"],
 ['SP','My three ___ rooms are upstairs.','brother, more than one',"brothers'","brother's"],
 ['SP','Both ___ coaches shook hands.','team, more than one',"teams'","team's"],
 ['SP','All the ___ tails were wagging.','puppy, more than one',"puppies'","puppy's"],
 ['IR','The ___ coats are wet.','child, more than one',"children's","childrens'"],
 ['IR','The ___ team won the final.','man, more than one',"men's","mens'"],
 ['IR','The ___ race starts at noon.','woman, more than one',"women's","womens'"],
 ['IR','The ___ voices filled the hall.','person, more than one',"people's","peoples'"],
 ['IR','The ___ cheese was gone.','mouse, more than one',"mice's","mices'"],
 ['IR','The ___ playground is closed today.','child, more than one',"children's","childrens'"],
 ['IR','The ___ honking woke us up.','goose, more than one',"geese's","geeses'"],
 ['IR','The ___ locker room is on the left.','man, more than one',"men's","mens'"],
 ['ITS','The cat licked ___ paw.','its or it\'s','its',"it's"],
 ['ITS','___ raining again.','its or it\'s',"It's",'Its'],
 ['ITS','The robot lost ___ arm.','its or it\'s','its',"it's"],
 ['ITS','I think ___ going to snow.','its or it\'s',"it's",'its'],
 ['ITS','The team won ___ first game.','its or it\'s','its',"it's"],
 ['ITS','___ been a long day.','its or it\'s',"It's",'Its'],
 ['ITS','The tree dropped ___ leaves.','its or it\'s','its',"it's"],
 ['ITS','Look, ___ a shooting star!','its or it\'s',"it's",'its']
].map(function(r,i){return{id:i,rule:r[0],s:r[1],base:r[2],a:r[3],w:r[4]};});
function normG(t){return String(t).replace(/[‘’ʼ`´]/g,"'").replace(/\s+/g,' ').trim().toLowerCase();}
function gramRight(item,raw){return normG(raw)===normG(item.ansStr);}
function gramItem(rule,used){
  var pool=BANK.filter(function(b){return b.rule===rule&&used.indexOf(b.id)<0;});
  if(!pool.length)pool=BANK.filter(function(b){return b.rule===rule;});
  var g=pick(pool);used.push(g.id);
  return{kind:'gram',skill:rule,bank:g.id,q:g.s,base:g.base,ansStr:g.a,wrong:g.w,steps:WHY[rule](g)};
}
function isRight(item,raw){return item.kind==='math'?mathRight(item,raw):gramRight(item,raw);}
function makeClaim(item){
  var lie=Math.random()<.6,shown=lie?(item.kind==='math'?slip(item):item.wrong):item.ansStr;
  item.claim={lie:lie,shown:shown};return item;
}
var ROUNDS=[
 {name:'Gate 1: Slime Scout',mon:'🦠',rules:true,math:['pow10','dw1','dw1s','dw2','dd'],gram:['P','S1','SP','IR','ITS']},
 {name:'Gate 2: Fog Bat',mon:'🦇',math:['pow10','est','dw1s','dw2','dd'],gram:['SP','ITS','S1','IR','P']},
 {name:'Gate 3: The Traitor Mask',mon:'🎭',claims:true,math:['dw1s','dw2','dd','pow10'],gram:['S1','SP','IR','ITS']},
 {name:'Gate 4: Riddle Hydra',mon:'🐍',math:['word','word','est','dd','word'],gram:['SP','IR','ITS','S1','SP']},
 {name:'Gate 5: The Dragon King',mon:'🐲',boss:true,math:['pow10','dw1s','dw2','dd','word'],gram:['P','S1','SP','IR','ITS']}
];
function buildRound(r,used){
  var def=ROUNDS[r],out=[],n=Math.max(def.math.length,def.gram.length);
  for(var i=0;i<n;i++){
    if(def.math[i]){var m=GEN[def.math[i]]();if(def.claims)makeClaim(m);if(def.boss)m.silent=true;out.push(m);}
    if(def.gram[i]){var g=gramItem(def.gram[i],used);if(def.claims)makeClaim(g);if(def.boss)g.silent=true;out.push(g);}
  }
  return out;
}
function fresh(item,used){return item.kind==='math'?GEN[item.skill]():gramItem(item.skill,used);}
function plain(item){var c=JSON.parse(JSON.stringify(item));delete c.claim;delete c.silent;delete c.junked;delete c.ret;delete c.left;delete c.done;delete c.judged;delete c.fixing;delete c.counted;return c;}
/*CORE-END*/
