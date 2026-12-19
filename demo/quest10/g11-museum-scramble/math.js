// Mission 2 content: Grade 5 Topic 6 (divide decimals), lessons 6-1 to 6-4,
// plus whole-number long division review. Answers and worked steps are computed, not typed by hand.

export const SKILLS={s1:'6-1 Powers of 10',s2:'6-2 Estimate',s3:'6-3 One-digit divisor',s4:'6-4 Two-digit divisor',wn:'Whole-number division'};
export const SKEYS=Object.keys(SKILLS);

const comma=s=>{const [i,f]=String(s).split('.');return i.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(f!==undefined?'.'+f:'')};

// Long division of a decimal string by a whole number. Returns the quotient string and the steps a student writes.
export function longDiv(dividend,divisor){
 const [ip,fp='']=String(dividend).split('.');
 const digs=(ip+fp).split('').map(Number),pointAt=ip.length;
 let rem=0,q='',i=0,started=false,extra=0;const steps=[];
 while(i<digs.length||(rem!==0&&extra<5)){
  const ann=i>=digs.length,d=ann?0:digs[i];if(ann)extra++;
  if(i===pointAt)q+='.';
  const cur=rem*10+d,qd=Math.floor(cur/divisor),nr=cur-qd*divisor;
  q+=qd;
  if(qd>0)steps.push(`${ann?'Add a 0: ':''}${cur} ÷ ${divisor} = <b>${qd}</b> (${qd*divisor})${nr?', left '+nr:''}`);
  else if(started||i>=pointAt-1)steps.push(`${ann?'Add a 0: ':''}${cur} ÷ ${divisor} = <b>0</b>, so write 0`);
  if(qd>0)started=true;
  rem=nr;i++;
 }
 q=q.replace(/^0+(?=\d)/,'');
 const why=steps.join('<br>')+(q.includes('.')?`<br>Decimal point goes straight up: <b>${q}</b>`:`<br>Answer: <b>${comma(q)}</b>`);
 return{q,why,exact:rem===0};
}
export function pow10(num,zeros){
 const q=(Number(num)/10**zeros).toFixed(8).replace(/\.?0+$/,'');
 return{q,why:`${comma(10**zeros)} has ${zeros} zero${zeros>1?'s':''}. Move the decimal point ${zeros} place${zeros>1?'s':''} LEFT: ${num} → <b>${q}</b>`};
}

export function parseNum(txt){
 const s=String(txt||'').trim().toLowerCase().replace(/[$,\s]/g,'').replace(/(meters?|m|dollars?|buses)$/,'');
 return /^(\d+\.?\d*|\.\d+)$/.test(s)?s:null;
}
export const numEq=(a,b)=>Math.abs(Number(a)-Number(b))<1e-9;
const digitsOf=s=>{s=String(s);if(s.includes('.'))s=s.replace(/0+$/,'');return s.replace('.','').replace(/^0+/,'')};
export const sameDigits=(a,b)=>!numEq(a,b)&&digitsOf(a)===digitsOf(b);
function range(a){
 if(a<1)return'The answer is less than 1.';
 if(a<10)return`The answer is between ${Math.floor(a)} and ${Math.floor(a)+1}.`;
 const p=10**Math.floor(Math.log10(a)),lo=Math.floor(a/p)*p;return`The answer is between ${lo} and ${lo+p}.`;
}
// Shown after a first wrong try. Never contains the answer.
export function hint(it,v){
 const a=Number(it.a);
 if(sameDigits(v,it.a))return'Your digits are right, but the decimal point is in the wrong place. '+range(a);
 if(it.reg==='s1')return'Count the zeros in the divisor. Move the decimal point that many places LEFT.';
 return'Not yet. '+range(a)+' Check each subtract step on paper.';
}

const base=(id,cat,reg,x)=>Object.assign({id,m:'x1',cat,reg},x);
const P10=(id,cat,num,zeros,show)=>{const r=pow10(num,zeros);return base(id,cat,'s1',{kind:'num',say:'Crack the code:',art:`${num} ÷ ${show||comma(10**zeros)}`,a:r.q,why:(show?`${show} = ${comma(10**zeros)}. `:'')+r.why,tip:'⌨️ Type the answer, press Enter'})};
const LD=(id,cat,reg,dvd,dvs,x)=>{const r=longDiv(dvd,dvs);return base(id,cat,reg,Object.assign({kind:'num',say:'Crack the code:',art:`${comma(dvd)} ÷ ${dvs}`,a:r.q,why:r.why},Number(dvd)<dvs&&!(x&&x.art)?{tip:`📝 On paper: ${dvs} ) ${dvd}. The first number goes INSIDE the bracket.`}:null,x))};
const PK=(id,cat,reg,say,art,o,why,x)=>base(id,cat,reg,Object.assign({kind:'pick',say,art,small:1,o,a:o[0],why},x));

export const ITEMS_M=[
 P10('p1','m1','34.5',1),
 P10('p2','m1','7.2',2,'10²'),
 P10('p3','m1','890',3),
 P10('p4','m1','0.6',1),

 PK('e1','m2','s2','Estimate with easy numbers:','Best estimate for 42.5 ÷ 18?',['about 2','about 20','about 0.2','about 200'],'Compatible numbers: 40 ÷ 20 = 2.'),
 PK('e2','m2','s2','Use an estimate to place the decimal point:','91.44 ÷ 36 has the digits 2 5 4. Which is the answer?',['2.54','25.4','0.254','254'],'90 ÷ 30 = 3, so the answer is near 3. That is 2.54.'),
 PK('e3','m2','s2','Use an estimate to place the decimal point:','6.3 ÷ 9 has just the digit 7. Which is the answer?',['0.7','7','0.07','70'],'6.3 is smaller than 9, so the answer is less than 1. Check: 0.7 × 9 = 6.3.'),
 PK('e4','m2','s2','Estimate with easy numbers:','Best estimate for 156.8 ÷ 32?',['about 5','about 50','about 0.5','about 500'],'Compatible numbers: 150 ÷ 30 = 5.'),

 LD('d1','m3','s3','7.38',6),
 LD('d2','m3','s3','3.92',7),
 LD('d3','m3','s3','5.2',8),
 LD('d4','m3','s3','9',4),

 LD('f1','m4','s4','68.25',15),
 LD('f2','m4','s4','2.52',12),
 LD('f3','m4','s4','46.8',24),
 LD('f4','m4','s4','80.64',32),

 LD('w1','boss','wn','3264',16,{must:1}),
 LD('w2','boss','wn','1827',9,{must:1}),
 PK('w3','boss','wn','Think about the leftovers:','612 students. Each bus holds 25. How many buses are needed?',['25 buses','24 buses','24.48 buses','12 buses'],'612 ÷ 25 = 24 with 12 students left over. Those 12 need one more bus: 25.',{must:1}),
 LD('g1','boss','s4','40.20',12,{say:'Word problem. Type the number:',art:'12 friends split a $40.20 bill equally. How much does each friend pay?',small:1}),
 LD('g2','boss','s3','4.5',6,{say:'Word problem. Type the number:',art:'A 4.5 meter rope is cut into 6 equal pieces. How many meters long is each piece?',small:1}),
 LD('g3','boss','s4','8.4',35),
 P10('g4','boss','0.9',2,'10²'),
 PK('g5','boss','s3','Error detective:','Mia wrote 4.24 ÷ 4 = 1.6. What went wrong?',['She left out a zero. 4 does not go into 2 tenths, so the answer is 1.06','The decimal point is too far left. The answer is 16','Nothing. 1.6 is right','She should have multiplied. The answer is 16.96'],'4 ÷ 4 = 1. Then 2 tenths ÷ 4 = 0 tenths, so write 0. Then 24 hundredths ÷ 4 = 6. Answer: 1.06.'),
 PK('g6','boss','s2','Check it backward:','Which multiplication checks 9.6 ÷ 16 = 0.6?',['0.6 × 16 = 9.6','9.6 × 16 = 0.6','0.6 × 9.6 = 16','16 × 9.6 = 0.6'],'Quotient × divisor = dividend. 0.6 × 16 = 9.6.'),
 {id:'mz',cat:'final',kind:'pick',say:'FINAL BLOW. The big idea:',art:'When you divide a decimal by a whole number, where does the decimal point go in the answer?',small:1,
  o:['Straight above the decimal point in the dividend','Always after the first digit','Wherever the divisor has one','It disappears'],a:'Straight above the decimal point in the dividend',reg:null,m:'x1',
  why:'Divide like whole numbers, then put the point straight above the one in the dividend.'}
];

export const STAGES_M=[
 {cat:'m1',name:'6-1 POWERS OF 10',
  intro:'THE SCRAMBLER drained the power from all seven lands and locked it in code crates. Crack the codes to switch the lands back on.',
  rule:'RULE 1: Dividing by 10 moves the decimal point ONE place LEFT. By 100, two places. By 1,000, three. Count the zeros.',
  ex:['34.5 ÷ 100','100 has <b>2 zeros</b>','Move the point <b>2 places left</b>: 34.5 → .345','Answer: <b>0.345</b>'],exM:'x1'},
 {cat:'m2',name:'6-2 ESTIMATE',
  rule:'RULE 2: Estimate first with COMPATIBLE numbers (numbers that divide easily). The estimate tells you where the decimal point belongs.',
  ex:['81.9 ÷ 39','Easy numbers: <b>80 ÷ 40</b>','80 ÷ 40 = <b>2</b>','So the answer is near 2: <b>2.1</b>, not 21'],exM:'x1'},
 {cat:'m3',name:'6-3 ONE-DIGIT DIVISOR',
  rule:'RULE 3: Divide just like whole numbers. Put the decimal point in the answer STRAIGHT ABOVE the one in the dividend. Nothing to share yet? Write 0 first.',
  ex:['2.45 ÷ 5','5 does not go into 2. Write <b>0.</b> and use 24 tenths','24 ÷ 5 = <b>4</b>, left 4. Then 45 ÷ 5 = <b>9</b>','Answer: <b>0.49</b>'],exM:'x1'},
 {cat:'m4',name:'6-4 TWO-DIGIT DIVISOR',
  rule:'RULE 4: Estimate, divide, bring down. If something is left over at the end, add a ZERO to the dividend and keep going.',
  ex:['7.8 ÷ 12','12 does not go into 7. Write <b>0.</b> Then 78 ÷ 12 = <b>6</b> (72), left 6','Add a zero: 60 ÷ 12 = <b>5</b>','Answer: <b>0.65</b>'],exM:'x1'}
];
export const N_STAGE_ITEMS=ITEMS_M.filter(i=>/^m[1-4]$/.test(i.cat)).length;
