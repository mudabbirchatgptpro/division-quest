// 3D diorama of the seven lands: terrain, weather, animals, artifacts, boss, camera.
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildArtifact} from './models.js';

const S=.04,X=x=>(x-500)*S,Z=y=>(y-300)*S;
const H={nw:.7,pl:1.15,ci:.75,sw:.9,gp:.5,ew:.65,se:.4};
const COL={nw:0x3b8f7d,pl:0xa3b56b,ci:0xe0c15a,sw:0xdd7f45,gp:0xcdaa6d,ew:0x6aaa55,se:0x8a9f4a};
const CEN={nw:[122,150],pl:[218,135],ci:[200,300],sw:[315,385],gp:[440,260],ew:[720,220],se:[700,390]};
const SLOT={nw:[[122,92],[124,160],[122,222]],pl:[[180,172],[236,180],[262,92]],ci:[[215,240],[262,300],[205,378]],sw:[[285,370],[345,372],[330,412]],
            gp:[[380,150],[500,200],[470,400]],ew:[[650,200],[760,240],[850,130]],se:[[640,372],[722,385],[790,478]]};
const SLOT_OF={h:0,c:1,t:2};
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function inPoly(p,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const[xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>p[1])!==(yj>p[1])&&p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi)c=!c}return c}
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;

export function createWorld(canvas,REG,ORDER,cb){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
 const scene=new T.Scene();scene.fog=new T.Fog(0x1b1447,70,150);
 const camera=new T.PerspectiveCamera(46,1,.5,400);scene.add(camera);
 const rand=rng(7);
 const mat=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.85,flatShading:true},o));
 const M={};const mm=(c,o)=>M[c]||(M[c]=mat(c,o));
 function mk(geo,material,x,y,z,parent,shadow=true){const o=new T.Mesh(geo,material);o.position.set(x,y,z);o.castShadow=shadow;if(parent)parent.add(o);return o}

 /* ---------- light ---------- */
 scene.add(new T.HemisphereLight(0xbcd2ff,0x3a2c4a,1.15));
 const sun=new T.DirectionalLight(0xffe6c0,2.6);sun.position.set(-16,30,14);sun.castShadow=true;
 sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=-26;sc.right=26;sc.top=20;sc.bottom=-20;sc.near=5;sc.far=80;sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;scene.add(sun);
 const rim=new T.DirectionalLight(0x8a6cff,.9);rim.position.set(14,10,-20);scene.add(rim);
 const auraLight=new T.PointLight(0xb060ff,0,70,1.4);auraLight.position.set(0,7,0);scene.add(auraLight);

 /* ---------- ocean ---------- */
 const oceanMat=new T.ShaderMaterial({uniforms:{t:{value:0}},
  vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float t;varying vec2 vU;void main(){vec2 p=vU*150.;
   float w=sin(p.x*1.1+t)*.5+sin(p.y*1.5-t*1.2)*.5+sin((p.x+p.y)*.8+t*.7)*.5+sin((p.x-p.y)*2.3-t*1.6)*.25;
   vec3 c=mix(vec3(.02,.07,.22),vec3(.05,.24,.48),smoothstep(-1.2,1.6,w));c+=smoothstep(1.3,1.6,w)*.1;
   float d=length(vU-.5)*2.;c=mix(c,vec3(.035,.022,.11),smoothstep(.12,.55,d));gl_FragColor=vec4(c,1.);}`});
 const ocean=new T.Mesh(new T.PlaneGeometry(400,400),oceanMat);ocean.rotation.x=-Math.PI/2;ocean.position.y=.02;scene.add(ocean);

 /* ---------- terrain ---------- */
 const noiseC=document.createElement('canvas');noiseC.width=noiseC.height=128;{const c=noiseC.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,128,128);for(let i=0;i<1400;i++){const v=200+Math.floor(rand()*55);c.fillStyle=`rgb(${v},${v},${v})`;c.fillRect(rand()*128,rand()*128,2+rand()*5,2+rand()*5)}}
 const noiseTex=new T.CanvasTexture(noiseC);noiseTex.wrapS=noiseTex.wrapT=T.RepeatWrapping;noiseTex.repeat.set(.35,.35);noiseTex.colorSpace=T.SRGBColorSpace;
 const regs={},pickables=[];
 for(const r of ORDER){
  const poly=REG[r].pts.split(' ').map(p=>p.split(',').map(Number));
  const shape=new T.Shape(poly.map(p=>new T.Vector2(X(p[0]),-Z(p[1]))));
  const geo=new T.ExtrudeGeometry(shape,{depth:H[r],bevelEnabled:true,bevelThickness:.08,bevelSize:.07,bevelOffset:-.07,bevelSegments:2});geo.rotateX(-Math.PI/2);
  const base=new T.Color(COL[r]);
  const material=new T.MeshStandardMaterial({color:base.clone(),roughness:.92,flatShading:true,map:noiseTex,emissive:0x000000});
  const mesh=new T.Mesh(geo,material);mesh.castShadow=mesh.receiveShadow=true;mesh.userData.r=r;
  const skirt=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x2a2238,roughness:1}));skirt.scale.set(1.004,1,1.004);skirt.position.y=-.9;
  const grp=new T.Group();grp.add(mesh);grp.add(skirt);scene.add(grp);pickables.push(mesh);
  regs[r]={grp,mesh,material,base,poly,top:H[r]+.08,mode:null,hover:false,shake:0,emT:new T.Color(0),cen:new T.Vector3(X(CEN[r][0]),H[r]+.08,Z(CEN[r][1]))};
 }
 const slotBusy=[];for(const r of ORDER)SLOT[r].forEach(s=>slotBusy.push(s));
 function scatter(r,n,margin,filter,minGap=14){const R=regs[r],xs=R.poly.map(p=>p[0]),ys=R.poly.map(p=>p[1]);const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);const out=[];let tries=0;
  while(out.length<n&&tries++<n*60){const p=[x0+rand()*(x1-x0),y0+rand()*(y1-y0)];
   if(!inPoly(p,R.poly)||!inPoly([p[0]+margin,p[1]],R.poly)||!inPoly([p[0]-margin,p[1]],R.poly)||!inPoly([p[0],p[1]+margin],R.poly)||!inPoly([p[0],p[1]-margin],R.poly))continue;
   if(filter&&!filter(p))continue;if(slotBusy.some(s=>Math.hypot(s[0]-p[0],s[1]-p[1])<17))continue;if(out.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<minGap))continue;out.push(p)}return out}
 const G={cone:(r,h,s=7)=>new T.ConeGeometry(r,h,s),cyl:(a,b,h,s=7)=>new T.CylinderGeometry(a,b,h,s),sph:(r,w=7,h=6)=>new T.SphereGeometry(r,w,h),box:(w,h,d)=>new T.BoxGeometry(w,h,d)};
 const sways=[];
 function conifer(R,p,h,c=0x1f5c3a){const g=new T.Group();g.position.set(X(p[0]),R.top,Z(p[1]));mk(G.cyl(.05,.07,h*.3,5),mm(0x5a3a22),0,h*.15,0,g);mk(G.cone(h*.3,h*.55,7),mm(c),0,h*.5,0,g);mk(G.cone(h*.22,h*.45,7),mm(c),0,h*.8,0,g);R.grp.add(g);return g}
 function leafy(R,p,h,c,trunk=0x6a4a2a){const g=new T.Group();g.position.set(X(p[0]),R.top,Z(p[1]));mk(G.cyl(.045,.06,h*.5,5),mm(trunk),0,h*.25,0,g);const f=mk(G.sph(h*.34,7,6),mm(c),0,h*.68,0,g);f.scale.y=.9;R.grp.add(g);return g}
 // Northwest Coast: dense tall conifers, rain
 scatter('nw',20,6,null,9).forEach(p=>conifer(regs.nw,p,1.3+rand()*.9,rand()<.5?0x1f5c3a:0x17503a));
 // Plateau: snowy mountains, a few pines
 const mount=(p,r,h)=>{const R=regs.pl,g=new T.Group();g.position.set(X(p[0]),R.top,Z(p[1]));mk(G.cone(r,h,6),mm(0x7f8794),0,h/2,0,g);mk(G.cone(r*.42,h*.42,6),mm(0xf6f9ff),0,h*.8,0,g);R.grp.add(g)};
 mount([232,100],1.25,2.7);mount([192,92],.95,1.9);mount([268,140],.9,1.7);mount([170,130],.7,1.3);mount([215,150],.6,1.1);
 scatter('pl',6,8,p=>p[1]>150,10).forEach(p=>conifer(regs.pl,p,.8+rand()*.4,0x3a6f4a));
 // California-Intermountain: redwoods by the coast, sage in the basin, shells
 scatter('ci',7,8,p=>p[0]<205&&p[1]<345,11).forEach(p=>{const R=regs.ci,h=1.9+rand()*.8,g=new T.Group();g.position.set(X(p[0]),R.top,Z(p[1]));mk(G.cyl(.09,.14,h*.7,6),mm(0x8b3a2a),0,h*.35,0,g);mk(G.cone(.42,h*.5,7),mm(0x2a6a3f),0,h*.8,0,g);R.grp.add(g)});
 scatter('ci',12,6,p=>p[0]>205||p[1]>345,11).forEach(p=>{const b=mk(G.sph(.2,6,5),mm(0x9aa77a),X(p[0]),regs.ci.top+.1,Z(p[1]),regs.ci.grp);b.scale.y=.65});
 [[128,270],[150,335],[176,395]].forEach(p=>{const s=mk(G.cone(.16,.14,8),mm(0xfdfaf2,{roughness:.4}),X(p[0]),regs.ci.top+.07,Z(p[1]),regs.ci.grp);s.rotation.z=.4});
 // Southwest: mesas, cacti, sun
 scatter('sw',3,16,null,34).forEach(p=>{const r=.45+rand()*.3,h=.5+rand()*.4;mk(G.cyl(r*.8,r,h,7),mm(0xc96f3b),X(p[0]),regs.sw.top+h/2,Z(p[1]),regs.sw.grp);mk(G.cyl(r*.82,r*.82,.06,7),mm(0xd98a4a),X(p[0]),regs.sw.top+h+.03,Z(p[1]),regs.sw.grp)});
 scatter('sw',8,6,null,12).forEach(p=>{const g=new T.Group();g.position.set(X(p[0]),regs.sw.top,Z(p[1]));const c=mm(0x3f8f4a);mk(G.cyl(.07,.07,.7,6),c,0,.35,0,g);mk(G.cyl(.045,.045,.3,5),c,.17,.45,0,g);mk(G.cyl(.045,.045,.12,5),c,.1,.33,0,g).rotation.z=Math.PI/2;mk(G.cyl(.045,.045,.24,5),c,-.16,.36,0,g);mk(G.cyl(.045,.045,.11,5),c,-.09,.27,0,g).rotation.z=Math.PI/2;g.rotation.y=rand()*6;regs.sw.grp.add(g)});
 const sunBall=new T.Mesh(new T.SphereGeometry(.42,16,12),new T.MeshBasicMaterial({color:0xffe27a,toneMapped:false}));sunBall.position.set(X(318),4.6,Z(372));scene.add(sunBall);
 const glowC=document.createElement('canvas');glowC.width=glowC.height=128;{const c=glowC.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.3,'rgba(255,255,255,.45)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,128,128)}
 const glowTex=new T.CanvasTexture(glowC);
 const glow=(col,size)=>{const s=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:col,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));s.scale.set(size,size,1);return s};
 const sunGlow=glow(0xffc04a,4.5);sunBall.add(sunGlow);
 // Great Plains: grass, buffalo herd
 {const pts=scatter('gp',150,5,null,5),im=new T.InstancedMesh(G.cone(.07,.28,4),mat(0xa9b04a),pts.length),d=new T.Object3D();pts.forEach((p,i)=>{d.position.set(X(p[0]),regs.gp.top+.14,Z(p[1]));d.rotation.y=rand()*6;d.scale.setScalar(.7+rand()*.9);d.updateMatrix();im.setMatrixAt(i,d.matrix)});im.receiveShadow=true;regs.gp.grp.add(im)}
 const herd=[];
 function animal(body,head,leg,sc,hump){const g=new T.Group();mk(G.box(.7,.36,.3),mm(body),0,.42,0,g);if(hump)mk(G.box(.34,.2,.32),mm(body),.14,.64,0,g);mk(G.box(.26,.26,.24),mm(head),.46,.44,0,g);
  const legs=[];[[-.25,-.1],[-.25,.1],[.25,-.1],[.25,.1]].forEach(p=>legs.push(mk(G.box(.08,.26,.08),mm(leg),p[0],.13,p[1],g)));g.scale.setScalar(sc);g.userData.legs=legs;return g}
 for(let i=0;i<8;i++){const b=animal(0x4a2f1e,0x2e1c12,0x2e1c12,.95+rand()*.3,true);b.userData.ph=i/8*Math.PI*2+rand()*.4;b.userData.rx=50+rand()*30;b.userData.rz=70+rand()*40;b.userData.sp=.1+rand()*.05;regs.gp.grp.add(b);herd.push(b)}
 // Eastern Woodlands: mixed forest with birch, lakes, deer
 scatter('ew',34,7,p=>!(Math.hypot((p[0]-640)/30,(p[1]-130)/16)<1)&&!(Math.hypot((p[0]-712)/26,(p[1]-172)/14)<1),10).forEach((p,i)=>{if(i%3===0)leafy(regs.ew,p,1.2+rand()*.4,0x9fd07a,0xf2efe6);else if(i%3===1)leafy(regs.ew,p,1.1+rand()*.5,0x3f8f4a);else conifer(regs.ew,p,1.1+rand()*.5,0x2f6f45)});
 const waterM=new T.MeshStandardMaterial({color:0x3f8fd6,roughness:.15,metalness:.2});
 [[640,130,.95,.42],[712,172,.8,.34]].forEach(l=>{const w=mk(new T.CylinderGeometry(1,1,.04,20),waterM,X(l[0]),regs.ew.top+.03,Z(l[1]),regs.ew.grp,false);w.scale.set(l[2],1,l[3])});
 [[676,238],[748,275]].forEach((p,i)=>{const d=animal(0xb9844a,0xb9844a,0x6a4a2a,.7,false);d.position.set(X(p[0]),regs.ew.top,Z(p[1]));d.rotation.y=i?2.4:.6;[-1,1].forEach(s=>{const a=mk(G.cyl(.012,.012,.26,4),mm(0xe8dcc0),.48,.68,s*.07,d);a.rotation.z=s*.2-.3});regs.ew.grp.add(d)});
 // Southeast: palms, cypress, swamp pools, gator
 scatter('se',9,7,null,15).forEach(p=>{const R=regs.se,g=new T.Group();g.position.set(X(p[0]),R.top,Z(p[1]));const h=1.3+rand()*.5;mk(G.cyl(.05,.08,h,5),mm(0x8a6a44),0,h/2,0,g);for(let k=0;k<6;k++){const f=mk(G.cone(.09,.75,4),mm(0x2f9a4a),Math.cos(k*1.05)*.3,h-.02,Math.sin(k*1.05)*.3,g);f.rotation.set(Math.sin(k*1.05)*1.25,0,-Math.cos(k*1.05)*1.25)}g.userData.ph=rand()*6;sways.push(g);R.grp.add(g)});
 scatter('se',6,6,null,13).forEach(p=>{const R=regs.se,g=new T.Group();g.position.set(X(p[0]),R.top,Z(p[1]));mk(G.cone(.2,.4,6),mm(0x6e5a3a),0,.2,0,g);mk(G.cyl(.05,.07,.8,5),mm(0x6e5a3a),0,.6,0,g);const f=mk(G.sph(.34,7,5),mm(0x4f7f4a),0,1.1,0,g);f.scale.y=.6;R.grp.add(g)});
 const swampM=new T.MeshStandardMaterial({color:0x2f6f6a,roughness:.2});
 scatter('se',5,9,null,22).forEach(p=>{const w=mk(new T.CylinderGeometry(1,1,.04,14),swampM,X(p[0]),regs.se.top+.03,Z(p[1]),regs.se.grp,false);w.scale.set(.5+rand()*.4,1,.3+rand()*.25)});
 {const g=new T.Group();g.position.set(X(672),regs.se.top,Z(408));mk(G.box(.7,.1,.2),mm(0x3f7f3a),0,.07,0,g);mk(G.box(.3,.08,.16),mm(0x3f7f3a),.48,.07,0,g);mk(G.cone(.07,.4,4),mm(0x3f7f3a),-.5,.07,0,g).rotation.z=Math.PI/2;g.rotation.y=.5;regs.se.grp.add(g)}

 /* ---------- weather ---------- */
 function precip(x0,x1,z0,z1,y0,y1,n,col,size,speed,drift){const pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=x0+rand()*(x1-x0);pos[i*3+1]=y0+rand()*(y1-y0);pos[i*3+2]=z0+rand()*(z1-z0)}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));const pts=new T.Points(geo,new T.PointsMaterial({color:col,size,transparent:true,opacity:.8,depthWrite:false}));scene.add(pts);return{pts,y0,y1,speed,drift,n}}
 const rain=precip(X(88),X(155),Z(60),Z(245),regs.nw.top,5,300,0x9fd0ff,.17,9,0);
 const snow=precip(X(155),X(290),Z(60),Z(205),regs.pl.top,5.5,110,0xffffff,.2,1.4,.4);
 const cloudM=new T.MeshStandardMaterial({color:0xd4dbea,roughness:1,transparent:true,opacity:.9});
 const clouds=[];[[112,95],[126,150],[118,205],[205,85]].forEach((p,i)=>{const c=new T.Group();c.position.set(X(p[0]),5.3+(i%2)*.3,Z(p[1]));for(let k=0;k<4;k++){const b=mk(G.sph(.7+rand()*.4,8,6),cloudM,(k-1.5)*.7,rand()*.2,rand()*.5,c,false);b.scale.y=.55}c.userData.x=c.position.x;scene.add(c);clouds.push(c)});

 /* ---------- labels ---------- */
 function label(text){const c=document.createElement('canvas');c.width=640;c.height=128;const x=c.getContext('2d');x.font='bold 58px "Trebuchet MS",Verdana,sans-serif';x.textAlign='center';x.textBaseline='middle';x.lineWidth=12;x.strokeStyle='#0b0822';x.lineJoin='round';
  let fs=58;while(x.measureText(text).width>610&&fs>30){fs-=2;x.font=`bold ${fs}px "Trebuchet MS",Verdana,sans-serif`}x.strokeText(text,320,64);x.fillStyle='#fff';x.fillText(text,320,64);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const s=new T.Sprite(new T.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.scale.set(11,2.2,1);s.renderOrder=20;s.visible=false;return s}
 for(const r of ORDER){const R=regs[r];R.label=label(REG[r].n);R.label.position.set(R.cen.x,R.top+4,R.cen.z);R.grp.add(R.label)}

 /* ---------- plinth + artifacts ---------- */
 const PL=new T.Vector3(X(392),0,Z(585));
 {const stone=new T.MeshStandardMaterial({color:0x3a3358,roughness:.5,metalness:.3});mk(new T.CylinderGeometry(2.3,2.7,2.6,28),stone,PL.x,1.3,PL.z,scene).receiveShadow=true;
  mk(new T.TorusGeometry(2.3,.08,8,40),new T.MeshBasicMaterial({color:0xffd25e}),PL.x,2.6,PL.z,scene,false).rotation.x=Math.PI/2;}
 const plGlow=glow(0xffd25e,9);plGlow.position.set(PL.x,3.4,PL.z);plGlow.material.opacity=.35;scene.add(plGlow);
 const plLight=new T.PointLight(0xffe0a0,30,12,1.6);plLight.position.set(PL.x+1,5.5,PL.z+2);scene.add(plLight);
 const HAND_Y=3.3,HAND_S=3.8,TROPHY_S=1.6,TILT=-.62;
 let hand=null;const trophies={};
 const tweens=[];
 function tween(dur,fn,done){tweens.push({t:0,dur,fn,done})}
 function slotPos(id,r){const s=SLOT[r][SLOT_OF[id[0]]];return new T.Vector3(X(s[0]),regs[r].top,Z(s[1]))}
 function fly(obj,to,toScale,dur,arc,done,tilt=0){const from=obj.position.clone(),fs=obj.scale.x,t0=obj.rotation.x;tween(dur,k=>{const e=ease(k);obj.position.lerpVectors(from,to,e);obj.position.y+=Math.sin(k*Math.PI)*arc;obj.scale.setScalar(fs+(toScale-fs)*e);obj.rotation.x=t0+(tilt-t0)*e},done)}
 function dismiss(){if(!hand)return;const h=hand;hand=null;
  if(trophies[h.id]){const r=trophies[h.id].r;fly(h.obj,slotPos(h.id,r),TROPHY_S,.6,3,()=>{regs[r].grp.attach(h.obj);h.obj.position.y=regs[r].top})}
  else{const o=h.obj,s0=o.scale.x;tween(.25,k=>o.scale.setScalar(s0*(1-k)),()=>scene.remove(o))}}
 function showArtifact(id){
  if(hand&&hand.id===id)return;dismiss();if(!id)return;
  let obj;const to=new T.Vector3(PL.x,HAND_Y,PL.z);
  if(trophies[id]){obj=trophies[id].obj;scene.attach(obj);fly(obj,to,HAND_S,.7,4,null,TILT)}
  else{obj=buildArtifact(id);obj.position.copy(to);obj.rotation.x=TILT;obj.scale.setScalar(.01);scene.add(obj);const hs=id==='x1'?HAND_S*.6:HAND_S;tween(.4,k=>obj.scale.setScalar(Math.max(.01,hs*(1-Math.pow(1-k,3)))))}
  hand={id,obj,wob:0};}
 function deliver(id,r){if(!hand||hand.id!==id)return;const h=hand;hand=null;trophies[id]={obj:h.obj,r};
  const to=slotPos(id,r);fly(h.obj,to,TROPHY_S,.9,6,()=>{regs[r].grp.attach(h.obj);h.obj.position.y=regs[r].top;h.obj.rotation.set(0,0,0);h.obj.children[0].rotation.y=-.4;burst(to.clone().setY(to.y+.4),0xffd25e,14);regs[r].jump=1})}

 /* ---------- power grid (math mission): a land goes dark, a crystal marks it when switched back on ---------- */
const crystals={};
function power(r,on){const R=regs[r];R.off=!on;
 if(crystals[r]){R.grp.remove(crystals[r]);delete crystals[r]}
 if(on){R.jump=1;burst(r,0x22d3ee,34);const g=new T.Group();
  mk(new T.OctahedronGeometry(.6),new T.MeshStandardMaterial({color:0x9ffcff,emissive:0x22d3ee,emissiveIntensity:1.5,roughness:.2,flatShading:true}),0,0,0,g,false);
  g.add(glow(0x22d3ee,4.5));g.position.set(R.cen.x,R.top+2.6,R.cen.z);g.scale.setScalar(.01);R.grp.add(g);crystals[r]=g;tween(.5,k=>g.scale.setScalar(Math.max(.01,k)))}}

/* ---------- boss ---------- */
 const boss=new T.Group();boss.visible=false;scene.add(boss);const BOSS_HOME=new T.Vector3(X(470),7,Z(215));
 const metal=new T.MeshStandardMaterial({color:0x8d94c4,roughness:.4,metalness:.45,emissive:0x000000});
 const eyeM=new T.MeshBasicMaterial({color:0xff3355});
 {mk(new T.BoxGeometry(2.4,1.7,1.7),metal,0,0,0,boss);mk(new T.BoxGeometry(1.5,1.1,1.3),metal,0,1.35,0,boss);
  mk(new T.SphereGeometry(.2,10,8),eyeM,-.36,1.42,.66,boss,false);mk(new T.SphereGeometry(.2,10,8),eyeM,.36,1.42,.66,boss,false);
  mk(new T.BoxGeometry(.8,.1,.05),eyeM,0,1.05,.67,boss,false);
  mk(new T.CylinderGeometry(.04,.04,.7,6),metal,0,2.2,0,boss);const tip=mk(new T.SphereGeometry(.16,10,8),new T.MeshBasicMaterial({color:0x22d3ee}),0,2.6,0,boss,false);tip.add(glow(0x22d3ee,2));
  for(const s of[-1,1]){const arm=new T.Group();arm.position.set(s*1.4,.1,0);mk(new T.BoxGeometry(.35,1.5,.35),metal,s*.2,-.5,0,arm);mk(new T.BoxGeometry(.6,.25,.6),metal,s*.2,-1.35,0,arm);boss.add(arm);(boss.userData.arms=boss.userData.arms||[]).push(arm)}
  const ring=mk(new T.TorusGeometry(2.1,.07,6,40),new T.MeshBasicMaterial({color:0xff6b81}),0,-.2,0,boss,false);ring.rotation.x=Math.PI/2;boss.userData.ring=ring;
  const ring2=mk(new T.TorusGeometry(2.5,.04,6,40),new T.MeshBasicMaterial({color:0xc084fc}),0,-.2,0,boss,false);boss.userData.ring2=ring2;
  const jet=glow(0xff6b81,5);jet.position.y=-1.4;boss.add(jet);const eg=glow(0xff3355,3);eg.position.set(0,1.4,.8);boss.add(eg);}
 const bossS={on:false,flash:0,spin:0,dead:false};
 function bossEnter(){boss.visible=true;bossS.on=true;bossS.dead=false;boss.scale.setScalar(1.7);boss.position.set(BOSS_HOME.x,34,BOSS_HOME.z);const from=boss.position.clone();tween(1.3,k=>{boss.position.lerpVectors(from,BOSS_HOME,1-Math.pow(1-k,3))})}
 function bossHit(){bossS.flash=1;burst(boss.position.clone(),0xff6b81,26);burst(boss.position.clone(),0xffd25e,12)}
 function bossTaunt(){bossS.spin=1}
 function bossDie(){bossS.dead=true;for(let i=0;i<5;i++)setTimeout(()=>burst(boss.position.clone().add(new T.Vector3((rand()-.5)*3,(rand()-.5)*2,(rand()-.5)*2)),[0xffd25e,0xff6b81,0x22d3ee,0xc084fc][i%4],30),i*140);
  tween(1,k=>{boss.scale.setScalar(1.7*(1-k)+.001);boss.rotation.y+=.5},()=>{boss.visible=false;bossS.on=false})}

 /* ---------- hidden key (behind the big Plateau mountain) ---------- */
 const key=new T.Group();{const gm=new T.MeshStandardMaterial({color:0xffd25e,metalness:.9,roughness:.2,emissive:0xaa7a10,emissiveIntensity:.6});
  mk(new T.TorusGeometry(.2,.06,8,16),gm,0,.45,0,key);mk(new T.CylinderGeometry(.05,.05,.5,8),gm,0,.05,0,key);mk(new T.BoxGeometry(.18,.07,.06),gm,.1,-.1,0,key);mk(new T.BoxGeometry(.13,.07,.06),gm,.08,.02,0,key);
  const hit=mk(new T.SphereGeometry(.55,8,6),new T.MeshBasicMaterial({visible:false}),0,.2,0,key,false);hit.userData.key=true;key.userData.hit=hit;
  key.position.set(X(232),regs.pl.top+.55,Z(70));key.visible=false;regs.pl.grp.add(key);}
 let keyOn=false;

 /* ---------- particles ---------- */
 const pool=[],pmats={};const pgeo=new T.BoxGeometry(.16,.16,.16);let pi=0;
 for(let i=0;i<200;i++){const p=new T.Mesh(pgeo,new T.MeshBasicMaterial());p.visible=false;p.userData={v:new T.Vector3(),life:0};scene.add(p);pool.push(p)}
 function burst(at,color,n=16){const pos=typeof at==='string'?(at==='boss'?boss.position.clone():at==='plinth'?new T.Vector3(PL.x,HAND_Y+1,PL.z):regs[at].cen.clone().setY(regs[at].top+.5)):at;
  const m=pmats[color]||(pmats[color]=new T.MeshBasicMaterial({color}));
  for(let i=0;i<n;i++){const p=pool[pi++%pool.length];p.material=m;p.visible=true;p.position.copy(pos);p.userData.v.set((Math.random()-.5)*9,3+Math.random()*8,(Math.random()-.5)*9);p.userData.life=.9+Math.random()*.5;p.scale.setScalar(.6+Math.random())}}

 /* ---------- camera ---------- */
 const controls=new OrbitControls(camera,canvas);controls.enablePan=false;controls.enableDamping=true;controls.dampingFactor=.08;controls.minDistance=12;controls.maxDistance=75;controls.minPolarAngle=.2;controls.maxPolarAngle=1.3;controls.rotateSpeed=.6;
 const HOME_T=new T.Vector3(0,0,1.9),EL=50*Math.PI/180;let homePos=new T.Vector3(0,30,30),sideW=460;
 function fit(){const W=innerWidth,Hh=innerHeight;renderer.setSize(W,Hh,false);camera.aspect=W/Hh;camera.setViewOffset(W,Hh,sideW/2,-22,W,Hh);camera.updateProjectionMatrix();
  const f=(Hh/2)/Math.tan(camera.fov*Math.PI/360),availW=Math.max(300,W-sideW-20),availH=Math.max(260,Hh-150);
  const D=Math.max(17.6*f/(availW/2*.97),11.2*f/(availH/2*.95));homePos=new T.Vector3(HOME_T.x,HOME_T.y+D*Math.sin(EL),HOME_T.z+D*Math.cos(EL))}
 let camTween=null;
 function camTo(pos,tgt,dur=1){const p0=camera.position.clone(),t0=controls.target.clone();camTween={t:0,dur,p0,t0,p1:pos.clone(),t1:tgt.clone()}}
 function flyHome(dur){camTo(homePos,HOME_T,dur||1)}
 function flyTo(r,k=.72){const c=regs[r].cen;const tgt=new T.Vector3().lerpVectors(HOME_T,c,.55).setY(0);const dist=homePos.distanceTo(HOME_T)*k;camTo(new T.Vector3(tgt.x,tgt.y+dist*Math.sin(EL),tgt.z+dist*Math.cos(EL)),tgt,.9)}
 function setSide(w){sideW=w;fit();camera.position.copy(homePos);controls.target.copy(HOME_T)}
 addEventListener('resize',()=>{fit()});

 /* ---------- pointer ---------- */
 const ray=new T.Raycaster(),ndc=new T.Vector2();let live=false,down=null,hoverR=null;
 const shown=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
 function hitLand(){let best=null;for(const r of ORDER)for(const h of ray.intersectObject(regs[r].grp,true)){const o=h.object;if(!o.isMesh||o===key.userData.hit||!shown(o))continue;if(!best||h.distance<best.d)best={d:h.distance,r};break}return best}
 function aim(e,dx,dy){const b=canvas.getBoundingClientRect();ndc.set((e.clientX+dx-b.left)/b.width*2-1,-((e.clientY+dy-b.top)/b.height)*2+1);ray.setFromCamera(ndc,camera)}
 function pick(e,near){aim(e,0,0);
  let g=hitLand();
  if(keyOn){const k=ray.intersectObject(key.userData.hit,false);if(k.length&&(!g||k[0].distance<g.d+.3))return{key:true}}
  if(!g&&near)for(let i=0;i<8&&!g;i++){aim(e,Math.cos(i*Math.PI/4)*near,Math.sin(i*Math.PI/4)*near);g=hitLand()}
  return g?{r:g.r}:null}
 canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
 canvas.addEventListener('pointerup',e=>{if(!down)return;const moved=Math.hypot(e.clientX-down[0],e.clientY-down[1]);down=null;if(moved>16)return;const p=pick(e,16);if(!p)return;if(p.key)return cb.onKey&&cb.onKey();cb.onRegion&&cb.onRegion(p.r)});
 canvas.addEventListener('pointermove',e=>{if(down)return;const p=pick(e);const r=p&&p.r||null;if(r!==hoverR){if(hoverR)regs[hoverR].hover=false;hoverR=r;if(r)regs[r].hover=true}canvas.style.cursor=p&&(p.key||(r&&(live||regs[r].mode==='pulse')))?'pointer':'grab'});
 canvas.addEventListener('pointerleave',()=>{if(hoverR)regs[hoverR].hover=false;hoverR=null});

 /* ---------- loop ---------- */
 const clock=new T.Clock(),GREEN=new T.Color(0x4ade80),RED=new T.Color(0xff4466),WHITE=new T.Color(0xffffff),BLACK=new T.Color(0),tmpC=new T.Color();let time=0,aura=false,running=true;
 function frame(){if(!running)return;requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.05);time+=dt;oceanMat.uniforms.t.value=time*1.3;
  for(const r of ORDER){const R=regs[r];let lift=0,em=0,ec=WHITE,dark=0;
   switch(R.mode){case'show':lift=.6;em=.13;break;case'pulse':lift=.3+.18*Math.sin(time*7);em=.1+.2*(.5+.5*Math.sin(time*7));break;case'hit':lift=.35;em=.45;ec=GREEN;break;case'miss':em=.4;ec=RED;break;case'dim':lift=-.3;dark=.8;break}
   if(R.off){dark=Math.max(dark,.86);lift-=.28}
   if(R.hover&&!R.mode&&live){lift+=.22;em+=.16}
   if(R.jump>0){lift+=Math.sin(R.jump*Math.PI)*.5;R.jump=Math.max(0,R.jump-dt*2.4)}
   R.grp.position.y+=(lift-R.grp.position.y)*Math.min(1,dt*10);
   R.grp.position.x=R.mode==='miss'?Math.sin(time*50)*.07:0;
   R.material.emissive.lerp(tmpC.copy(ec).multiplyScalar(em),.2);R.material.color.lerp(tmpC.copy(R.base).multiplyScalar(1-dark),.2)}
  for(const p of[rain,snow]){const a=p.pts.geometry.attributes.position;for(let i=0;i<p.n;i++){let y=a.getY(i)-p.speed*dt;if(y<p.y0)y=p.y1;a.setY(i,y);if(p.drift)a.setX(i,a.getX(i)+Math.sin(time+i)*p.drift*dt)}a.needsUpdate=true}
  clouds.forEach((c,i)=>{c.position.x=c.userData.x+Math.sin(time*.2+i)*.4});
  herd.forEach(b=>{const u=b.userData,a=u.ph+time*u.sp,x=440+Math.cos(a)*u.rx,y=255+Math.sin(a)*u.rz;b.position.set(X(x),regs.gp.top+Math.abs(Math.sin(time*6+u.ph))*.04,Z(y));b.rotation.y=-Math.atan2(Math.cos(a)*u.rz,-Math.sin(a)*u.rx);u.legs.forEach((l,i)=>l.rotation.z=Math.sin(time*7+u.ph+(i%2?Math.PI:0))*.5)});
  sways.forEach(g=>{g.rotation.z=Math.sin(time*1.2+g.userData.ph)*.06});
  sunGlow.material.opacity=.7+.2*Math.sin(time*2);for(const r in crystals)crystals[r].rotation.y+=dt*1.6;
  if(hand){const o=hand.obj;o.children[0].rotation.y+=dt*.9;if(hand.wob>0){hand.wob=Math.max(0,hand.wob-dt*2.5);o.rotation.z=Math.sin(hand.wob*30)*.25*hand.wob}else o.rotation.z=0}
  plGlow.material.opacity=hand?.4+.1*Math.sin(time*3):.12;
  if(keyOn){key.rotation.y+=dt*2;key.position.y=regs.pl.top+.55+Math.sin(time*2)*.08;if(Math.floor(time*10)%110===0)burst(key.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,2.6,0)),0xffd25e,1)}
  if(bossS.on&&!bossS.dead){boss.position.y+=((BOSS_HOME.y+Math.sin(time*1.7)*.4)-boss.position.y)*(boss.position.y>BOSS_HOME.y+3?0:.1);
   boss.rotation.y=Math.sin(time*.8)*.35+bossS.spin*Math.PI*4*ease(1-bossS.spin);boss.rotation.z=Math.sin(time*1.3)*.05+bossS.flash*.3*Math.sin(time*40);
   boss.userData.ring.rotation.z+=dt*2;boss.userData.ring2.rotation.x+=dt*1.6;boss.userData.ring2.rotation.y+=dt*1.1;boss.userData.arms.forEach((a,i)=>a.rotation.x=Math.sin(time*2+i*3)*.3);
   bossS.flash=Math.max(0,bossS.flash-dt*2.2);bossS.spin=Math.max(0,bossS.spin-dt*1.1);metal.emissive.setScalar(.06+bossS.flash*.9)}
  auraLight.intensity+=((aura?90+30*Math.sin(time*3):0)-auraLight.intensity)*.1;
  for(const p of pool){if(!p.visible)continue;const u=p.userData;u.life-=dt;if(u.life<=0){p.visible=false;continue}u.v.y-=18*dt;p.position.addScaledVector(u.v,dt);p.rotation.x+=dt*8;p.rotation.y+=dt*6;if(p.position.y<.05){p.position.y=.05;u.v.y*=-.4;u.v.x*=.6;u.v.z*=.6}}
  for(let i=tweens.length-1;i>=0;i--){const w=tweens[i];w.t+=dt;const k=Math.min(1,w.t/w.dur);w.fn(k);if(k>=1){tweens.splice(i,1);w.done&&w.done()}}
  if(camTween){const c=camTween;c.t+=dt;const k=ease(Math.min(1,c.t/c.dur));camera.position.lerpVectors(c.p0,c.p1,k);controls.target.lerpVectors(c.t0,c.t1,k);if(c.t>=c.dur)camTween=null}
  controls.update();renderer.render(scene,camera)}
 fit();camera.position.copy(homePos);controls.target.copy(HOME_T);frame();

 return{
  setLive(v){live=!!v},
  mark(r,mode){regs[r].mode=mode||null},
  clearMarks(){for(const r of ORDER){regs[r].mode=null;regs[r].label.visible=false}},
  label(r,on){regs[r].label.visible=on!==false},
  flyTo,flyHome,setSide,
  showArtifact,deliver,shakeArtifact(){if(hand)hand.wob=1},
  bossEnter,bossHit,bossTaunt,bossDie,
  keyOn(v){keyOn=!!v;key.visible=!!v},
 power,
  setAura(v){aura=!!v},
  burst,
  screenOf(where){const v=typeof where==='string'?(where==='boss'?boss.position.clone():where==='plinth'?new T.Vector3(PL.x,HAND_Y+1,PL.z):regs[where].cen.clone()):where.clone();v.project(camera);return[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]},
  reset(){dismiss();if(hand){scene.remove(hand.obj);hand=null}for(const id in trophies){const o=trophies[id].obj;o.parent&&o.parent.remove(o);delete trophies[id]}boss.visible=false;bossS.on=false;keyOn=false;key.visible=false;aura=false;for(const r of ORDER){regs[r].mode=null;regs[r].label.visible=false;regs[r].off=false;if(crystals[r]){regs[r].grp.remove(crystals[r]);delete crystals[r]}}flyHome(.6)},
  debug:{scene,camera,regs,trophies,boss,key,controls,get hand(){return hand}}
 };
}
