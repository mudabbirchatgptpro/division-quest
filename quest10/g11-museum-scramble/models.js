// Procedural 3D models of the 21 study-guide artifacts. Stylized, built from primitives.
import * as T from 'three';

const mat=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.82,metalness:0,flatShading:true},o));
function m(geo,material,x=0,y=0,z=0,rx=0,ry=0,rz=0){const o=new T.Mesh(geo,material);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=true;return o}
const cyl=(rt,rb,h,s=10,open=false)=>new T.CylinderGeometry(rt,rb,h,s,1,open);
const box=(w,h,d)=>new T.BoxGeometry(w,h,d);
const cone=(r,h,s=10,open=false)=>new T.ConeGeometry(r,h,s,1,open);
const sph=(r,w=12,h=9)=>new T.SphereGeometry(r,w,h);
const V=(x,y,z)=>new T.Vector3(x,y,z);
const UP=new T.Vector3(0,1,0);
function rod(a,b,r,material){const d=new T.Vector3().subVectors(b,a),L=d.length();const o=new T.Mesh(new T.CylinderGeometry(r,r,L,6),material);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(UP,d.normalize());o.castShadow=true;return o}
function prism(w,h,d){const s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(0,h);s.closePath();const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false});g.translate(0,0,-d/2);return g}
function tex(draw,w=256,h=256){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
function stand(g,h=1.1,head=true){const w=mat(0x3a2f4a,{flatShading:false});g.add(m(cyl(.22,.26,.06,16),w,0,.03,0));g.add(m(cyl(.025,.025,h,8),w,0,h/2,0));if(head)g.add(m(sph(.13),mat(0xcaa77a,{flatShading:false}),0,h+.08,0))}
function cradle(g,x){const w=mat(0x4a3423);g.add(m(cyl(.06,.06,.5,6),w,x,.06,0,Math.PI/2,0,0))}

const B={
 // ---------- homes ----------
 h1(g){const wood=mat(0x8a5a36),dark=mat(0x5a3a22);
  g.add(m(box(1.3,.6,1),wood,0,.3,0));g.add(m(prism(1.46,.42,1.06),dark,0,.6,0));
  g.add(m(new T.CircleGeometry(.12,12),mat(0x1a1009),0,.17,.502));
  const totem=(x,z,h)=>{const cols=[0xb5452e,0x1f6f6b,0xe8d8b0,0x2a2a2a];for(let i=0;i<5;i++)g.add(m(cyl(.085,.085,h/5,8),mat(cols[i%4]),x,h/5*(i+.5),z));g.add(m(box(.5,.07,.05),mat(0xb5452e),x,h*.84,z));g.add(m(cone(.07,.14,4),mat(0x2a2a2a),x,h*.7,z+.1,Math.PI/2,0,0))};
  totem(0,.66,1.3);totem(-.58,.58,.8);totem(.58,.58,.8)},
 h2(g){const earth=mat(0x7d6b4c),soil=mat(0x4f4030),snow=mat(0xf4f8ff);
  const dome=m(new T.SphereGeometry(.72,14,7,0,Math.PI*2,0,Math.PI/2),earth,0,0,0);dome.scale.y=.55;g.add(dome);
  g.add(m(new T.TorusGeometry(.8,.09,6,18),soil,0,.04,0,Math.PI/2,0,0));
  g.add(m(cyl(.16,.16,.03,12),mat(0x120b06),0,.4,0));
  const lad=mat(0x6a4a2a);g.add(rod(V(-.07,.25,0),V(-.1,.85,.12),.018,lad));g.add(rod(V(.07,.25,0),V(.04,.85,.12),.018,lad));
  for(let i=0;i<4;i++)g.add(rod(V(-.08-i*.008,.45+i*.1,.04+i*.02),V(.06-i*.008,.45+i*.1,.04+i*.02),.012,lad));
  [[.35,.24,.3],[-.4,.2,-.25],[.1,.3,-.45],[-.3,.26,.36]].forEach(p=>{const s=m(sph(.14,8,6),snow,p[0],p[1],p[2]);s.scale.y=.3;g.add(s)})},
 h3(g){const bark=mat(0x8b3a2a),bark2=mat(0x6e2c20);
  g.add(m(cone(.5,1.05,9),bark2,0,.525,0));
  for(let i=0;i<9;i++){const p=new T.Group();p.rotation.y=i/9*Math.PI*2+.2;const s=m(box(.24,1.12,.05),i%2?bark:bark2,0,.52,.3,-.44,0,0);p.add(s);g.add(p)}
  g.add(m(prism(.26,.42,.06),mat(0x160d08),0,0,.47,-.3,0,0));
  for(let i=0;i<4;i++)g.add(rod(V(0,.95,0),V(Math.cos(i*1.7)*.12,1.25,Math.sin(i*1.7)*.12),.015,bark2))},
 h4(g){const a=mat(0xd9a066),a2=mat(0xc98f58),dk=mat(0x2a1a10),wood=mat(0x6a4a2a);
  g.add(m(box(1.45,.42,.95),a,0,.21,0));g.add(m(box(1.02,.38,.72),a2,-.14,.61,-.08));g.add(m(box(.56,.34,.5),a,-.26,.97,-.14));
  [[-.5,.24,.48],[0,.24,.48],[.5,.24,.48],[-.4,.64,.285],[.1,.64,.285],[-.26,1,.115]].forEach(p=>g.add(m(box(.11,.14,.02),dk,p[0],p[1],p[2])));
  for(let i=0;i<5;i++)g.add(m(cyl(.022,.022,.14,6),wood,-.55+i*.27,.37,.5,Math.PI/2,0,0));
  for(let i=0;i<4;i++)g.add(m(cyl(.02,.02,.12,6),wood,-.5+i*.24,.75,.3,Math.PI/2,0,0));
  const ladder=(x,y0,y1,z)=>{g.add(rod(V(x-.06,y0,z+.16),V(x-.06,y1,z),.014,wood));g.add(rod(V(x+.06,y0,z+.16),V(x+.06,y1,z),.014,wood));for(let i=1;i<5;i++){const k=i/5;g.add(rod(V(x-.06,y0+(y1-y0)*k,z+.16*(1-k)),V(x+.06,y0+(y1-y0)*k,z+.16*(1-k)),.01,wood))}};
  ladder(.5,0,.56,.48);ladder(.2,.42,.94,.29)},
 h5(g){const hide=mat(0xf2e3c2,{side:T.DoubleSide}),pole=mat(0x5b3a1e);
  g.add(m(cone(.6,1.2,12,true),hide,0,.6,0));
  g.add(m(cyl(.405,.495,.18,12,true),mat(0xb5452e,{side:T.DoubleSide}),0,.3,0));
  g.add(m(cyl(.155,.2,.08,12,true),mat(0x3a2a1a,{side:T.DoubleSide}),0,.87,0));
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;g.add(rod(V(Math.cos(a)*.1,.95,Math.sin(a)*.1),V(-Math.cos(a)*.22,1.55,-Math.sin(a)*.22),.014,pole))}
  g.add(m(prism(.26,.42,.03),mat(0x2a1a10),0,.01,.5,-.46,0,0));
  for(let i=0;i<5;i++)g.add(m(sph(.035,6,5),mat(0x1f6f6b),Math.sin(i*1.256)*.47,.3,Math.cos(i*1.256)*.47))},
 h6(g){const t=tex((c,w,h)=>{c.fillStyle='#ece5d3';c.fillRect(0,0,w,h);for(let i=0;i<140;i++){c.fillStyle=i%3?'#4a3b2e':'#b8a98e';c.fillRect(Math.random()*w,Math.random()*h,8+Math.random()*26,2+Math.random()*3)}c.strokeStyle='#8a7a62';c.lineWidth=2;for(let y=40;y<h;y+=52){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}});
  const dome=m(new T.SphereGeometry(.66,16,8,0,Math.PI*2,0,Math.PI/2),mat(0xffffff,{map:t,flatShading:false}),0,0,0);dome.scale.set(1,.82,1);g.add(dome);
  const hoop=mat(0x6a4a2a);for(let i=0;i<3;i++){const h=m(new T.TorusGeometry(.67,.016,5,20,Math.PI),hoop,0,0,0,0,i*Math.PI/3,0);h.scale.y=.83;g.add(h)}
  const door=m(new T.CircleGeometry(.17,12,0,Math.PI),mat(0x1a1009),0,0,.645,-.12,0,0);door.scale.y=1.5;g.add(door)},
 h7(g){const wood=mat(0x6a4a2a),thatch=mat(0xb9a04a),thatch2=mat(0x8f7c34);
  [[-.48,-.36],[.48,-.36],[-.48,.36],[.48,.36]].forEach(p=>g.add(m(cyl(.04,.045,1,7),wood,p[0],.5,p[1])));
  g.add(m(box(1.14,.06,.9),mat(0x8a6a44),0,.38,0));
  g.add(m(cone(1,.24,4),thatch2,0,1.02,0,0,Math.PI/4,0));
  g.add(m(cone(.82,.52,4),thatch,0,1.3,0,0,Math.PI/4,0));
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2;g.add(m(cone(.05,.2,4),thatch,Math.cos(a)*.74,.93,Math.sin(a)*.74,Math.PI,0,0))}
  g.add(rod(V(.3,0,.6),V(.3,.4,.44),.016,wood));g.add(rod(V(.42,0,.6),V(.42,.4,.44),.016,wood))},
 // ---------- clothing ----------
 c1(g){stand(g);const bark=mat(0x7a4a2a,{side:T.DoubleSide}),lt=mat(0xa9744a,{side:T.DoubleSide});
  g.add(m(cyl(.15,.5,.72,14,true),bark,0,.7,0));g.add(m(cyl(.5,.54,.1,14,true),lt,0,.3,0));
  g.add(m(new T.TorusGeometry(.15,.035,6,14),lt,0,1.06,0,Math.PI/2,0,0));
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2;g.add(rod(V(Math.cos(a)*.17,1.04,Math.sin(a)*.17),V(Math.cos(a)*.5,.36,Math.sin(a)*.5),.008,mat(0x5a3418)))}},
 c2(g){stand(g,.62,false);g.add(m(sph(.2),mat(0xcaa77a,{flatShading:false}),0,.78,0));
  const t=tex((c,w,h)=>{c.fillStyle='#d8bd84';c.fillRect(0,0,w,h);c.strokeStyle='#5a3418';c.lineWidth=10;for(const y of[70,150]){c.beginPath();for(let x=0;x<=w;x+=32)c.lineTo(x,y+(x/32%2?-26:26));c.stroke()}c.fillStyle='#8a2f1c';c.fillRect(0,200,w,18);c.fillRect(0,20,w,10)});
  t.wrapS=T.RepeatWrapping;t.repeat.x=3;
  g.add(m(cyl(.13,.3,.34,16),mat(0xffffff,{map:t,flatShading:false}),0,1.03,0))},
 c3(g){stand(g,.5,false);const cloth=mat(0x5b3f33,{flatShading:false});
  const sh=m(sph(.3),cloth,0,.62,0);sh.scale.set(1.5,.6,.85);g.add(sh);g.add(m(cyl(.07,.08,.16,10),mat(0xcaa77a),0,.84,0));g.add(m(sph(.15),mat(0xcaa77a,{flatShading:false}),0,1.03,0));
  const shell=mat(0xfdfaf2,{roughness:.35});for(let i=0;i<24;i++){const a=i/24*Math.PI*2;const x=Math.cos(a)*.27,d=Math.sin(a);g.add(m(cyl(.042,.042,.02,10),shell,x,.6-d*.2+.03,.17-d*.03+Math.abs(x)*-.25+.07,Math.PI/2,0,a))}},
 c4(g){stand(g);const wh=mat(0xf4efe6,{flatShading:false,side:T.DoubleSide});
  g.add(m(cyl(.14,.34,.84,14,true),wh,0,.54,0));g.add(m(cyl(.335,.345,.05,14,true),mat(0x2d3a6b,{side:T.DoubleSide}),0,.15,0));g.add(m(cyl(.325,.332,.03,14,true),mat(0xb5452e,{side:T.DoubleSide}),0,.22,0));
  g.add(m(new T.TorusGeometry(.2,.03,6,16),mat(0xb5452e),0,.66,0,Math.PI/2,0,0));g.add(rod(V(.2,.66,.02),V(.26,.36,.06),.02,mat(0xb5452e)));
  g.add(rod(V(-.13,.94,0),V(.1,1.08,.02),.03,wh))},
 c5(g){const wood=mat(0x5b3a1e);g.add(rod(V(-.62,0,0),V(-.62,1.15,0),.03,wood));g.add(rod(V(.62,0,0),V(.62,1.15,0),.03,wood));g.add(rod(V(-.7,1.1,0),V(.7,1.1,0),.025,wood));
  const t=tex((c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#8a5a36';c.beginPath();c.moveTo(20,30);c.bezierCurveTo(90,0,170,10,236,26);c.lineTo(252,60);c.bezierCurveTo(232,110,240,170,250,214);c.lineTo(214,236);c.bezierCurveTo(150,222,96,240,40,236);c.lineTo(6,206);c.bezierCurveTo(26,150,18,90,4,58);c.closePath();c.fill();
   c.fillStyle='#f0e2c0';c.fillRect(58,70,140,112);c.strokeStyle='#2a1a10';c.lineWidth=5;c.strokeRect(58,70,140,112);
   for(let i=0;i<4;i++){c.fillStyle=i%2?'#1f1f1f':'#b5452e';c.beginPath();const x=76+i*35;c.moveTo(x,140);c.lineTo(x+17,118);c.lineTo(x+34,140);c.lineTo(x+17,162);c.closePath();c.fill()}c.fillStyle='#1f6f6b';c.fillRect(70,84,116,12)});
  const geo=new T.PlaneGeometry(1.15,1,10,8);const p=geo.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getX(i)*5)*.05+(p.getY(i)-.5)*-.12);geo.computeVertexNormals();
  g.add(m(geo,mat(0xffffff,{map:t,transparent:true,alphaTest:.5,side:T.DoubleSide,flatShading:false}),0,.6,.03))},
 c6(g){const skin=mat(0xc9a36b),fr=mat(0xb08a52),wood=mat(0x5b3a1e);
  g.add(rod(V(-.5,1.06,0),V(.5,1.06,0),.022,wood));g.add(rod(V(0,1.06,0),V(0,1.25,0),.012,wood));g.add(m(cyl(.2,.24,.05,14),mat(0x3a2f4a),0,.025,0));g.add(rod(V(0,0,-.12),V(0,1.06,-.02),.02,mat(0x3a2f4a)));
  for(const sx of[-1,1]){g.add(m(cyl(.12,.085,.9,9),skin,sx*.19,.55,0));g.add(rod(V(sx*.19,1,0),V(sx*.19,1.06,0),.01,fr));
   for(let i=0;i<11;i++)g.add(m(box(.1,.016,.012),fr,sx*(.19+.14-i*.003),.16+i*.075,0,0,0,sx*-.25));
   for(let i=0;i<3;i++)g.add(m(sph(.022,6,5),mat(i%2?0x1f6f6b:0xb5452e),sx*.19,.3+i*.08,.1))}},
 c7(g){stand(g);const base=mat(0x3b2a1a,{side:T.DoubleSide});g.add(m(cyl(.17,.5,.7,14,true),base,0,.7,0));
  const cols=[0x7a4b24,0x5a3418,0x9a6a3c,0x2e2218];
  for(let r=0;r<4;r++){const n=10+r*3,y=.96-r*.18,rad=.2+r*.085;for(let i=0;i<n;i++){const a=i/n*Math.PI*2+r*.3;const piv=new T.Group();piv.position.set(Math.cos(a)*rad,y,Math.sin(a)*rad);piv.rotation.y=-a+Math.PI/2;const f=m(sph(.07,6,5),mat(cols[(i+r)%4]),0,-.08,.02,.42,0,0);f.scale.set(.75,2,.22);piv.add(f);const tip=m(sph(.03,5,4),mat(0xf0e6d0),0,-.2,.07);tip.scale.set(1.4,.8,.4);piv.add(tip);g.add(piv)}}},
 // ---------- tools ----------
 t1(g){const c=mat(0x9a6a3c),d=mat(0x6e4a28);const y0=.5;
  for(let i=0;i<6;i++){const k=i/5,r=.36*(1-k)+.02;const ring=m(new T.TorusGeometry(r,.014,5,16),d,-.65+k*1.3,y0,0,0,Math.PI/2,0);g.add(ring)}
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2;g.add(rod(V(-.65,y0+Math.cos(a)*.36,Math.sin(a)*.36),V(.67,y0+Math.cos(a)*.02,Math.sin(a)*.02),.011,c))}
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;g.add(rod(V(-.65,y0+Math.cos(a)*.36,Math.sin(a)*.36),V(-.35,y0+Math.cos(a)*.08,Math.sin(a)*.08),.009,d))}
  for(const x of[-.45,.4]){g.add(rod(V(x,0,-.14),V(x,y0-.12,.1),.02,d));g.add(rod(V(x,0,.14),V(x,y0-.12,-.1),.02,d))}
  const fish=m(sph(.07,8,6),mat(0xe0705a),.1,y0-.02,0);fish.scale.set(2,.8,.5);g.add(fish);g.add(m(cone(.05,.08,4),mat(0xe0705a),-.06,y0-.02,0,0,0,-Math.PI/2))},
 t2(g){const wood=mat(0x6a4426),ant=mat(0xe8dcc0);
  g.add(m(box(.7,.1,.4),mat(0x5a4636),0,.05,0));
  g.add(rod(V(-.12,.1,0),V(-.02,.55,0),.03,wood));g.add(rod(V(-.02,.55,0),V(.1,1.05,0),.028,wood));g.add(m(cone(.03,.14,6),mat(0x2a1a10),-.135,.04,0,0,0,Math.PI+.22));
  g.add(rod(V(-.14,1.02,0),V(.34,1.1,0),.035,ant));g.add(m(sph(.045,6,5),ant,-.14,1.02,0));g.add(m(sph(.045,6,5),ant,.34,1.1,0));
  for(let i=0;i<3;i++){const x=.12+i*.11;g.add(m(sph(.055,7,6),mat(0xf2ecf7),x,.14,.08-i*.07));g.add(rod(V(x,.17,.08-i*.07),V(x+.04,.36,.08-i*.07),.008,mat(0x4f8f3a)));g.add(m(sph(.03,5,4),mat(0x7a6ad0),x+.04,.38,.08-i*.07))}},
 t3(g){const gold=mat(0xc99a3e,{side:T.DoubleSide,flatShading:false}),sh=mat(0xfdfaf2,{roughness:.35});
  const pts=[[0,0],[.3,.02],[.5,.2],[.57,.42],[.52,.56]].map(p=>new T.Vector2(p[0],p[1]));g.add(m(new T.LatheGeometry(pts,20),gold));
  for(let i=0;i<4;i++)g.add(m(new T.TorusGeometry(.33+i*.07,.008,4,20),mat(0x8a6420),0,.06+i*.13,0,Math.PI/2,0,0));
  for(let i=0;i<20;i++){const a=i/20*Math.PI*2;g.add(m(sph(.03,6,5),sh,Math.cos(a)*.52,.57,Math.sin(a)*.52))}
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2+.15;g.add(rod(V(Math.cos(a)*.56,.5,Math.sin(a)*.56),V(Math.cos(a)*.6,.36,Math.sin(a)*.6),.005,mat(0x8a6420)));g.add(m(cone(.035,.07,6),sh,Math.cos(a)*.6,.33,Math.sin(a)*.6,Math.PI,0,0))}
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2;const f=m(sph(.05,5,4),mat(i%3?0xc0392b:0x1f1f1f),Math.cos(a)*.56,.28,Math.sin(a)*.56);f.scale.set(.5,1.6,.5);f.rotation.z=Math.cos(a)*-.5;f.rotation.x=Math.sin(a)*.5;g.add(f)}},
 t4(g){const t=tex((c,w,h)=>{c.fillStyle='#e7c9a0';c.fillRect(0,0,w,h);c.fillStyle='#b5552e';c.fillRect(0,0,w,46);c.fillRect(0,214,w,42);c.strokeStyle='#1f1410';c.lineWidth=7;
   for(const y of[84,150]){c.beginPath();for(let x=0;x<=w;x+=32){c.lineTo(x,y+(x/32%2?-22:22))}c.stroke()}c.fillStyle='#1f1410';for(let x=8;x<w;x+=64){c.fillRect(x,108,18,18);c.fillRect(x+32,176,18,18)}c.fillRect(0,48,w,7);c.fillRect(0,205,w,7)});
  t.wrapS=T.RepeatWrapping;t.repeat.x=2;
  const pts=[[0,0],[.26,0],[.5,.3],[.56,.5],[.44,.76],[.23,.9],[.27,1]].map(p=>new T.Vector2(p[0],p[1]));
  g.add(m(new T.LatheGeometry(pts,24),mat(0xffffff,{map:t,side:T.DoubleSide,flatShading:false,roughness:.6})));g.add(m(cyl(.22,.22,.02,16),mat(0x1a100a),0,.9,0))},
 t5(g){const wood=mat(0x5b3a1e);g.add(rod(V(-.45,0,-.3),V(0,1.05,-.08),.022,wood));g.add(rod(V(.45,0,-.3),V(0,1.05,-.08),.022,wood));g.add(rod(V(0,0,-.55),V(0,1.05,-.08),.022,wood));
  const t=tex((c,w,h)=>{c.fillStyle='#e3cfa2';c.fillRect(0,0,w,h);c.strokeStyle='#8a2f1c';c.lineWidth=14;c.beginPath();c.arc(128,128,112,0,7);c.stroke();c.strokeStyle='#1f6f6b';c.lineWidth=5;c.beginPath();c.arc(128,128,96,0,7);c.stroke();
   c.fillStyle='#3a2416';c.beginPath();c.ellipse(128,132,46,22,0,0,7);c.fill();c.fillRect(92,140,10,44);c.fillRect(112,144,10,40);c.fillRect(140,144,10,40);c.fillRect(160,140,10,44);
   c.beginPath();c.moveTo(160,122);c.lineTo(186,84);c.lineTo(200,90);c.lineTo(178,136);c.fill();c.beginPath();c.ellipse(198,84,16,9,.5,0,7);c.fill();c.fillRect(74,120,8,40)});
  g.add(m(cyl(.56,.56,.05,28),mat(0xb08a52),0,.66,0,Math.PI/2,0,0));g.add(m(new T.CircleGeometry(.55,28),mat(0xffffff,{map:t,flatShading:false}),0,.66,.03));
  for(const sx of[-1,1])for(let i=0;i<2;i++){const x=sx*(.42+i*.1),y=.42+i*.2;g.add(rod(V(x,y+.14,.03),V(x,y,.05),.006,wood));const f=m(sph(.05,6,5),mat(0xf4f1e8),x,y-.1,.05);f.scale.set(.6,2.2,.25);g.add(f);const tip=m(sph(.03,5,4),mat(0x1f1f1f),x,y-.2,.05);tip.scale.set(.9,1.2,.4);g.add(tip)}},
 t6(g){const bark=mat(0xece5d3,{side:T.DoubleSide,flatShading:false}),wood=mat(0x6a4a2a),seam=mat(0x3a2a1e);
  const hull=m(new T.SphereGeometry(.5,18,8,0,Math.PI*2,Math.PI/2,Math.PI/2),bark,0,.42,0);hull.scale.set(1.6,.5,.42);g.add(hull);
  const rimG=new T.TorusGeometry(.5,.016,5,28);rimG.scale(1.6,.42,1);g.add(m(rimG,wood,0,.42,0,Math.PI/2,0,0));
  for(const sx of[-1,1]){const tip=m(cone(.08,.3,5),bark,sx*.8,.5,0,0,0,sx*-.5);tip.scale.z=.5;g.add(tip)}
  for(let i=-3;i<=3;i++){const x=i*.19,w=.2*Math.sqrt(1-(x/.8)*(x/.8));g.add(rod(V(x,.41,-w),V(x,.41,w),.01,wood))}
  for(let i=-5;i<=5;i++){const x=i*.13,w=.2*Math.sqrt(Math.max(0,1-(x/.8)*(x/.8)))+.012;for(const sz of[-1,1])g.add(m(box(.05,.012,.012),seam,x,.36,sz*w))}
  cradle(g,-.4);cradle(g,.4);
  g.add(rod(V(-.3,.5,.3),V(.5,.3,.42),.016,wood));const bl=m(sph(.08,6,5),wood,.56,.285,.43);bl.scale.set(1.6,.3,.8);g.add(bl)},
 t7(g){const log=mat(0x5a3d25),inner=mat(0x24160c);
  g.add(m(cyl(.21,.21,1.3,10),log,0,.33,0,0,0,Math.PI/2));for(const sx of[-1,1])g.add(m(cone(.21,.32,10),log,sx*.81,.33,0,0,0,sx*-Math.PI/2));
  g.add(m(box(1.3,.08,.27),inner,0,.5,0));g.add(m(box(1.34,.03,.04),log,0,.535,.15));g.add(m(box(1.34,.03,.04),log,0,.535,-.15));
  cradle(g,-.45);cradle(g,.45);
  g.add(rod(V(-.5,.56,.02),V(.35,.78,.1),.016,mat(0x8a6a44)));const bl=m(sph(.09,6,5),mat(0x8a6a44),-.58,.54,.01);bl.scale.set(1.5,.3,.8);g.add(bl);
  for(let i=0;i<4;i++)g.add(m(cone(.05,.16,5),mat(0x6e5a3a),-.3+i*.2,.08,.32))}
 ,
 // ---------- math mission: locked code crate ----------
 x1(g){const st=mat(0x2b2f6e,{flatShading:false,metalness:.5,roughness:.35}),band=mat(0xffd25e,{flatShading:false,metalness:.7,roughness:.3}),lit=new T.MeshBasicMaterial({color:0x22d3ee});
  g.add(m(box(1.2,.9,.9),st,0,.45,0));
  for(const x of[-.42,.42])g.add(m(box(.1,.94,.94),band,x,.45,0));
  g.add(m(box(1.24,.1,.94),band,0,.88,0));
  g.add(m(cyl(.2,.2,.06,20),band,0,.42,.47,Math.PI/2,0,0));g.add(m(cyl(.11,.11,.08,16),lit,0,.42,.49,Math.PI/2,0,0));
  const t=tex((c,w,h)=>{c.fillStyle='#0b0822';c.fillRect(0,0,w,h);c.fillStyle='#22d3ee';c.font='bold 190px Trebuchet MS';c.textAlign='center';c.textBaseline='middle';c.fillText('÷',w/2,h/2+10)});
  const face=new T.MeshBasicMaterial({map:t});
  g.add(m(new T.PlaneGeometry(.56,.56),face,0,.935,0,-Math.PI/2,0,0));g.add(m(new T.PlaneGeometry(.5,.5),face,0,.45,-.455,0,Math.PI,0))}
};

// Build one artifact, normalized so its base sits on y=0 and its largest side is ~1.5 units.
export function buildArtifact(id){
 const inner=new T.Group();(B[id]||B.t4)(inner);
 const bb=new T.Box3().setFromObject(inner),size=bb.getSize(new T.Vector3()),c=bb.getCenter(new T.Vector3());
 const k=1.5/Math.max(size.x,size.y,size.z);
 inner.position.set(-c.x*k,-bb.min.y*k,-c.z*k);inner.scale.setScalar(k);
 const g=new T.Group();g.add(inner);g.userData.id=id;return g;
}
export const ARTIFACT_IDS=Object.keys(B).filter(k=>k!=='x1');
