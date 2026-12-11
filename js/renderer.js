'use strict';
// Flightsim — renderer
function drawWorldLandmarks(){
 const batch=[];
 for(const l of landmarks){
  if(Math.hypot(p.x-l.x,p.z-l.z)>14000)continue;
  const q=trans([l.x,l.height*.5,l.z]),r=Math.hypot(l.radius,l.height*.5);
  if(q[2]+r<2||Math.abs(q[0])>Math.max(0,q[2])*W/(2*F)+r*1.5||Math.abs(q[1])>Math.max(0,q[2])*H/(2*F)+r*1.5)continue;
  for(const f of l.faces){let v=f.v.map(trans),depth=v.reduce((s,q)=>s+q[2],0)/v.length;if(v.every(q=>q[2]<2))continue;const a=add(f.v[1],mul(f.v[0],-1)),b=add(f.v[2],mul(f.v[0],-1));batch.push({f,depth,color:shade(f.color,cross(a,b))})}
 }
 batch.sort((a,b)=>b.depth-a.depth);for(const {f,color} of batch)poly(f.v,color);
}

// Deterministic world-space cloud banks; no screen-locked sky decorations.
const cloudHash=(x,z,k)=>{const n=Math.sin(x*127.1+z*311.7+k*74.7)*43758.5453;return n-Math.floor(n)};
function drawClouds(){
 const cell=3400,ix=Math.floor(cam.x/cell),iz=Math.floor(cam.z/cell),visible=[];
 for(let x=ix-5;x<=ix+5;x++)for(let z=iz-5;z<=iz+5;z++)for(let layer=0;layer<3;layer++){
  const k=layer*20;if(cloudHash(x,z,k)<.34)continue;
  const px=(x+.15+.7*cloudHash(x,z,k+1))*cell,pz=(z+.15+.7*cloudHash(x,z,k+2))*cell;
  const py=[2100,5100,10500][layer]+cloudHash(x,z,k+3)*900;
  const scale=180+cloudHash(x,z,k+4)*260;
  const center=trans([px,py,pz]);if(center[2]<-scale*3||center[2]>24000)continue;
  if(Math.abs(center[0])>Math.max(0,center[2])*W/(2*F)+scale*4||Math.abs(center[1])>Math.max(0,center[2])*H/(2*F)+scale*4)continue;
  for(let i=0;i<7;i++){
   const angle=cloudHash(x,z,k+5+i)*Math.PI*2,dist=scale*cloudHash(x,z,k+12+i)*1.6;
   const q=trans([px+Math.cos(angle)*dist,py+(cloudHash(z,x,k+i)-.4)*scale*.55,pz+Math.sin(angle)*dist]);
   const radius=scale*(.55+.65*cloudHash(z,x,k+9+i));
   if(q[2]<Math.max(10,radius*.35))continue;
   const screen=proj(q),size=Math.min(W*1.5,F*radius/q[2]);
   if(size<2||screen[0]+size*1.6<0||screen[0]-size*1.6>W||screen[1]+size<0||screen[1]-size>H)continue;
   visible.push({screen,size,depth:q[2]});
  }
 }
 visible.sort((a,b)=>b.depth-a.depth);
 ctx.save();
 for(const {screen,size,depth} of visible){
  const [x,y]=screen;ctx.save();ctx.translate(x,y);ctx.scale(1.35,.78);
  const g=ctx.createRadialGradient(0,-size*.18,size*.08,0,0,size);
  const opacity=Math.min(.88,Math.max(.18,depth/650));
  g.addColorStop(0,'rgba(255,255,255,'+opacity+')');
  g.addColorStop(.48,'rgba(240,246,251,'+(opacity*.85)+')');
  g.addColorStop(1,'rgba(210,225,238,0)');
  ctx.fillStyle=g;ctx.fillRect(-size,-size,size*2,size*2);ctx.restore();
 }
 ctx.restore();
}

function drawBackground(){
 const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#23669b');sky.addColorStop(1,'#c4deec');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 const value=q=>cam.forward[1]+cam.right[1]*(q[0]-cx)/F+cam.up[1]*(cy-q[1])/F;
 const corners=[[0,0],[W,0],[W,H],[0,H]],out=[];
 for(let i=0;i<4;i++){const a=corners[i],b=corners[(i+1)%4],av=value(a),bv=value(b);if(av<=0)out.push(a);if((av<=0)!==(bv<=0)){let t=av/(av-bv);out.push([mix(a[0],b[0],t),mix(a[1],b[1],t)])}}
 if(out.length){ctx.beginPath();out.forEach((q,i)=>i?ctx.lineTo(...q):ctx.moveTo(...q));ctx.closePath();ctx.fillStyle='#78915f';ctx.fill()}
}
function drawFighterPanel(air){
 ctx.fillStyle='#19282f';ctx.beginPath();ctx.moveTo(0,H*.82);ctx.lineTo(W*.17,H*.82);ctx.lineTo(W*.32,H*.71);ctx.lineTo(W*.68,H*.71);ctx.lineTo(W*.83,H*.82);ctx.lineTo(W,H*.82);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();
 for(const s of [-1,1]){const x=cx+s*128;ctx.fillStyle='#071b18';ctx.fillRect(x-67,H*.83,134,72);ctx.strokeStyle='#4f6266';ctx.strokeRect(x-67,H*.83,134,72);text(s<0?'FLIGHT DATA':'ENGINE',x,H*.865,13,'#81dfae');text(s<0?'M '+air.mach.toFixed(2):Math.round(p.engine*100)+'%',x,H*.912,22,'#a3f8b4');text(s<0?p.g.toFixed(1)+' G':p.ab&&p.engine>.85?'AFTERBURNER':'MIL / IDLE',x,H*.942,12,'#81dfae')}
 text('F-16C',cx,H*.88,18,'#a3f8b4');text('FLIGHT HUD',cx,H*.92,12,'#81dfae');
}
let lastHudSync=-Infinity;
function draw(){if(rocket()&&orbitMapOpen){drawOrbitMap();syncRocket();return}const air=airData(p.y,p.v);camera();drawBackground();if(rocket()&&(rocketAltitude()>30000||Math.hypot(p.x-PAD.x,p.z-PAD.z)>18000))drawSpace();else drawClouds();
if(!rocket()||rocketAltitude()<=30000&&Math.hypot(p.x-PAD.x,p.z-PAD.z)<=18000){
drawTerrain();
for(const a of fields){if(Math.abs(a.z-p.z)<11000&&Math.abs(a.x-p.x)<8500)rect(a.x,a.z,a.w,a.d,a.color)}
rect(-650,-100,1300,3500,'#8a9f73');rect(-39,-35,78,2870,'#5b6366');rect(-32,0,64,2800,'#454d55',.03);rect(-30,0,2,2800,'#f0efdc',.06);rect(28,0,2,2800,'#f0efdc',.06);rect(95,50,18,2700,'#687277');rect(113,760,240,780,'#8a9295');rect(105,1000,180,20,'#ddbb54',.08);
for(let z=70;z<2700;z+=65)rect(-.7,z,1.4,31,'#e7e8e2',.08);for(let i=0;i<8;i++){let x=-25+i*7;rect(x,12,3.5,28,'#f6f5e9',.08);rect(x,2755,3.5,28,'#f6f5e9',.08)}
for(let s of [-1,1]){rect(s*13-3,300,6,45,'#f0f0e6',.08);for(let z=0;z<2800;z+=90){let q=trans([s*35,.3,z]);if(q[2]>5){let a=proj(q);ctx.fillStyle='#fffbd2';ctx.fillRect(a[0]-1.5,a[1]-1.5,3,3)}}}
for(let i=0;i<4;i++){let q=trans([-43-i*4,.7,280]);if(q[2]>4){let a=proj(q);let glide=Math.atan2(p.y,Math.max(1,280-p.z))/rad;ctx.fillStyle=glide>3.7?'#fff':glide<2.5?'#ff4945':i<2?'#fff':'#ff4945';ctx.beginPath();ctx.arc(...a,3.4,0,Math.PI*2);ctx.fill()}}
sceneBatch=[];
buildings.filter(b=>Math.hypot(b.x-p.x,b.z-p.z)<9000&&!landmarks.some(l=>Math.hypot(b.x+b.w/2-l.x,b.z+b.d/2-l.z)<l.radius+90)).sort((a,b)=>Math.hypot(b.x-p.x,b.z-p.z)-Math.hypot(a.x-p.x,a.z-p.z)).forEach(box);for(const t of trees){if(Math.hypot(t.x-p.x,t.z-p.z)>2200)continue;poly(treeFace(t),'#456a48')}
drawArch();
drawWorldLandmarks();drawLaunchComplex();
}else sceneBatch=[];
if(rocket()){if(external)drawRocket();flushScene();drawRocketHUD();if(paused||p.ended){ctx.fillStyle='#071322b5';ctx.fillRect(0,0,W,H*.82);text(paused?'PAUSED':'FLIGHT ENDED',cx,H*.34,33,'#fff')}syncRocket();return}
if(external||p.broken)drawJet();flushScene();drawImpactFX();
if(!external&&!p.broken&&fighter()){drawFighterPanel(air)}
else if(!external&&!p.broken){ctx.fillStyle='#18242e';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(39,0);ctx.lineTo(114,H*.82);ctx.lineTo(W-114,H*.82);ctx.lineTo(W-39,0);ctx.lineTo(W,0);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();line(114,H*.82,W-114,H*.82,'#334553',5);for(let i=0;i<3;i++){let x=W/2+(i-1)*133,y=H*.91;ctx.fillStyle='#080f17';ctx.fillRect(x-59,y-36,118,70);text(['IAS','ATTITUDE','ALT'][i],x,y-17,12,'#829aab');text([Math.round(air.ias*KT),Math.round(p.pitch)+'°',Math.round(p.y*3.28084)][i],x,y+12,24,'#a8e9e8')}}
if(!external&&!p.broken){ctx.save();ctx.translate(cx,cy);ctx.rotate(-p.roll*rad);for(let deg=-20;deg<=20;deg+=5){let y=(p.pitch-deg)*10;if(Math.abs(y)>190)continue;let l=deg===0?65:deg%10===0?43:23;line(-l,y,-13,y,'#b9fbd9aa');line(13,y,l,y,'#b9fbd9aa');if(deg!==0&&deg%10===0){text(deg,-l-18,y+4,11);text(deg,l+18,y+4,11)}}ctx.restore();line(cx-38,cy,cx-13,cy);line(cx+13,cy,cx+38,cy);line(cx-13,cy,cx-13,cy+7);line(cx+13,cy,cx+13,cy+7);ctx.strokeStyle='#d1ffe3';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(cx,cy,4,0,Math.PI*2);ctx.stroke();}
ctx.fillStyle='#183b3a99';ctx.fillRect(65,cy-20,76,39);ctx.fillRect(W-141,cy-20,76,39);text(Math.round(air.ias*KT),103,cy+7,24);text(Math.round(p.y*3.28084),W-103,cy+7,24);text('KIAS',103,cy-29,11);text('FEET',W-103,cy-29,11);text(String(Math.round(p.hd)||360).padStart(3,'0')+'°',cx,40,23);line(cx-85,49,cx+85,49);for(let i=-4;i<=4;i++)line(cx+i*20,49,cx+i*20,55);
if(fighter()){text('M '+air.mach.toFixed(2)+'  '+p.g.toFixed(1)+' G',cx,H*.12,18,'#bcffd1');if(p.ab&&p.engine>.85)text('AFTERBURNER',cx,H*.65,15,'#ffbe80');if(p.boom>0)text('MACH 1 · SONIC BOOM',cx,H*.18,18,'#e4f9ff')}
if(air.ias<(p.flaps>0?profile().stallDirty:profile().stallClean)&&!p.ground&&!p.ended)text('STALL — INCREASE AIRSPEED',cx,88,19,'#ffb269');if(p.y<100&&!p.gear&&!p.ground)text('LANDING GEAR',cx,111,17,'#ffb269');let dist=Math.max(0,-p.z)/1852;text(mode==='landing'&&!p.touch?'RWY 36  '+dist.toFixed(1)+' NM':'RWY 36',cx,H*.78,15);if(paused||p.ended){ctx.fillStyle='#071322b5';ctx.fillRect(0,0,W,H*.82);text(paused?'PAUSED':$('message').textContent.startsWith('SUCCESS')?'FLIGHT COMPLETE':'FLIGHT ENDED',cx,H*.34,33,'#ffffff');text(paused?'Tap pause to continue':'Tap restart to fly again',cx,H*.42,17,'#d3e3ef')}
if(performance.now()-lastHudSync>=100){lastHudSync=performance.now();$('tasread').textContent='TAS '+Math.round(p.v*KT)+' KT · M '+air.mach.toFixed(2);$('speed').textContent=Math.round(air.ias*KT);$('altitude').textContent=Math.round(p.y*3.28084).toLocaleString();$('heading').textContent=String(Math.round(p.hd)||360).padStart(3,'0');$('vs').textContent=(p.vy>0?'+':'')+Math.round(p.vy*196.85/10)*10;sync()}}

function drawImpactFX(){for(const f of p.impactFX||[]){const q=trans(f.pos);if(q[2]<2)continue;const [x,y]=proj(q),r=Math.min(45,F*(f.spark?.08:.4+(1-f.life/f.max)*2)/q[2]);ctx.globalAlpha=Math.max(0,f.life/f.max)*(f.spark?.9:.28);ctx.fillStyle=f.spark?'#ffbd65':'#a59b8c';ctx.beginPath();ctx.arc(x,y,Math.max(1,r),0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1}
