'use strict';
// Flightsim — renderer
// Static mesh lighting is calculated once. The shared scene queue sorts once.
const landmarkRenderMeshes=landmarks.map(l=>({...l,faces:l.faces.map(f=>({...f,lit:shade(f.color,cross(add(f.v[1],mul(f.v[0],-1)),add(f.v[2],mul(f.v[0],-1))))}))}));
function drawWorldLandmarks(){
 for(const l of landmarkRenderMeshes){
  if(Math.hypot(cam.x-l.x,cam.z-l.z)>renderRange('landmark')+l.radius)continue;
  const q=trans([l.x,(l.base||0)+l.height*.5,l.z]),r=Math.hypot(l.radius,l.height*.5);
  if(q[2]+r<2||Math.abs(q[0])>Math.max(0,q[2])*W/(2*F)+r*1.5||Math.abs(q[1])>Math.max(0,q[2])*H/(2*F)+r*1.5)continue;
  if(gpuFrame)gpuStatic(l,()=>l.faces);else for(const f of l.faces)poly(f.v,f.lit);
 }
}
// Deterministic world-space cloud banks; no screen-locked sky decorations.
const cloudHash=(x,z,k)=>{const n=Math.sin(x*127.1+z*311.7+k*74.7)*43758.5453;return n-Math.floor(n)};
function drawClouds(){
 const cell=3400,ix=Math.floor(cam.x/cell),iz=Math.floor(cam.z/cell),visible=[];
 const cloudRange=renderCloudRange();
 for(let x=ix-cloudRange;x<=ix+cloudRange;x++)for(let z=iz-cloudRange;z<=iz+cloudRange;z++)for(let layer=0;layer<3;layer++){
  const k=layer*20;if(cloudHash(x,z,k)<.34)continue;
  const px=(x+.15+.7*cloudHash(x,z,k+1))*cell,pz=(z+.15+.7*cloudHash(x,z,k+2))*cell;
  const py=[2100,5100,10500][layer]+cloudHash(x,z,k+3)*900;
  const scale=180+cloudHash(x,z,k+4)*260;
  const center=trans([px,py,pz]);if(center[2]<-scale*3||center[2]>renderRange('cloud'))continue;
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
function syncRocketFrame(){if(performance.now()-lastHudSync>=100){lastHudSync=performance.now();syncRocket()}}
function drawFrame(){gpuUsed=false;if(rocket()&&orbitMapOpen){drawOrbitMap();syncRocketFrame();return}const air=airData(p.y,p.v);camera();drawBackground();if(rocket()&&(rocketAltitude()>30000||Math.hypot(p.x-PAD.x,p.z-PAD.z)>18000))drawSpace();else drawClouds();
gpuBegin();
if(!rocket()||rocketAltitude()<=30000&&Math.hypot(p.x-PAD.x,p.z-PAD.z)<=18000){
drawTerrain();
drawSceneryGround();drawMetroGround();drawWaterSurface();drawAirportGround();if(!rocket()){drawWaterWakes();drawWaterRipples()}
for(let i=0;i<4;i++){let q=trans([-43-i*4,.7,280]);if(q[2]>4){let a=proj(q);let glide=Math.atan2(p.y,Math.max(1,280-p.z))/rad;const color=glide>3.7?'#fff':glide<2.5?'#ff4945':i<2?'#fff':'#ff4945';if(gpuFrame)gpuBillboard([-43-i*4,.7,280],3.4,color);else{ctx.fillStyle=color;ctx.beginPath();ctx.arc(...a,3.4,0,Math.PI*2);ctx.fill()}}}
sceneBatch=[];
drawMetroBuildings();
drawWorldScenery();
drawArch();
drawWorldLandmarks();drawLaunchComplex();
}else sceneBatch=[];
if(rocket()){if(external)drawRocket();flushScene();drawRocketHUD();if(paused||p.ended){ctx.fillStyle='#071322b5';ctx.fillRect(0,0,W,H*.82);text(paused?'PAUSED':'FLIGHT ENDED',cx,H*.34,33,'#fff')}syncRocketFrame();return}
if(external||p.broken)drawJet();flushScene();drawImpactFX();drawWaterFX();
if(!external&&!p.broken&&fighter()){drawFighterPanel(air)}
else if(!external&&!p.broken){ctx.fillStyle='#18242e';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(39,0);ctx.lineTo(114,H*.82);ctx.lineTo(W-114,H*.82);ctx.lineTo(W-39,0);ctx.lineTo(W,0);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();line(114,H*.82,W-114,H*.82,'#334553',5);for(let i=0;i<3;i++){let x=W/2+(i-1)*133,y=H*.91;ctx.fillStyle='#080f17';ctx.fillRect(x-59,y-36,118,70);text(['IAS','ATTITUDE','ALT'][i],x,y-17,12,'#829aab');text([Math.round(air.ias*KT),Math.round(p.pitch)+'°',Math.round(p.y*3.28084)][i],x,y+12,24,'#a8e9e8')}}
if(!external&&!p.broken){ctx.save();ctx.translate(cx,cy);ctx.rotate(-p.roll*rad);for(let deg=-20;deg<=20;deg+=5){let y=(p.pitch-deg)*10;if(Math.abs(y)>190)continue;let l=deg===0?65:deg%10===0?43:23;line(-l,y,-13,y,'#b9fbd9aa');line(13,y,l,y,'#b9fbd9aa');if(deg!==0&&deg%10===0){text(deg,-l-18,y+4,11);text(deg,l+18,y+4,11)}}ctx.restore();line(cx-38,cy,cx-13,cy);line(cx+13,cy,cx+38,cy);line(cx-13,cy,cx-13,cy+7);line(cx+13,cy,cx+13,cy+7);ctx.strokeStyle='#d1ffe3';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(cx,cy,4,0,Math.PI*2);ctx.stroke();}
ctx.fillStyle='#183b3a99';ctx.fillRect(65,cy-20,76,39);ctx.fillRect(W-141,cy-20,76,39);text(Math.round(air.ias*KT),103,cy+7,24);text(Math.round(p.y*3.28084),W-103,cy+7,24);text('KIAS',103,cy-29,11);text('FEET',W-103,cy-29,11);text(String(Math.round(p.hd)||360).padStart(3,'0')+'°',cx,40,23);line(cx-85,49,cx+85,49);for(let i=-4;i<=4;i++)line(cx+i*20,49,cx+i*20,55);
if(fighter()){text('M '+air.mach.toFixed(2)+'  '+p.g.toFixed(1)+' G',cx,H*.12,18,'#bcffd1');if(p.ab&&p.engine>.85)text('AFTERBURNER',cx,H*.65,15,'#ffbe80');if(p.boom>0)text('MACH 1 · SONIC BOOM',cx,H*.18,18,'#e4f9ff')}
if(air.ias<(p.flaps>0?profile().stallDirty:profile().stallClean)&&!p.ground&&!p.water&&!p.ended)text('STALL — INCREASE AIRSPEED',cx,88,19,'#ffb269');if(p.y<100&&!p.gear&&!p.ground&&!p.water&&!floatplane())text('LANDING GEAR',cx,111,17,'#ffb269');let dist=Math.max(0,-p.z)/1852;text(p.water?(p.water.seaplane?'WATER TAXI':'WATER · FLOOD '+Math.round((p.water.flood||0)*100)+'%'):floatplane()?'LAKE OPERATIONS':mode==='landing'&&!p.touch?'RWY 36  '+dist.toFixed(1)+' NM':'RWY 36',cx,H*.78,15);if(paused||p.ended){ctx.fillStyle='#071322b5';ctx.fillRect(0,0,W,H*.82);text(paused?'PAUSED':$('message').textContent.startsWith('SUCCESS')?'FLIGHT COMPLETE':'FLIGHT ENDED',cx,H*.34,33,'#ffffff');text(paused?'Tap pause to continue':'Tap restart to fly again',cx,H*.42,17,'#d3e3ef')}
if(performance.now()-lastHudSync>=100){lastHudSync=performance.now();$('tasread').textContent='TAS '+Math.round(p.v*KT)+' KT · M '+air.mach.toFixed(2);$('speed').textContent=Math.round(air.ias*KT);$('altitude').textContent=Math.round(p.y*3.28084).toLocaleString();$('heading').textContent=String(Math.round(p.hd)||360).padStart(3,'0');$('vs').textContent=(p.vy>0?'+':'')+Math.round(p.vy*196.85/10)*10;sync()}}

function drawImpactFX(){for(const f of p.impactFX||[]){const q=trans(f.pos);if(q[2]<2)continue;const [x,y]=proj(q),r=Math.min(45,F*(f.spark?.08:.4+(1-f.life/f.max)*2)/q[2]);ctx.globalAlpha=Math.max(0,f.life/f.max)*(f.spark?.9:.28);ctx.fillStyle=f.spark?'#ffbd65':'#a59b8c';ctx.beginPath();ctx.arc(x,y,Math.max(1,r),0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1}

const gpuTreeChunks=new Map();
for(const t of trees){const i=Math.floor(t.x/500),j=Math.floor(t.z/500),key=i+','+j;if(!gpuTreeChunks.has(key))gpuTreeChunks.set(key,{x:i*500+250,z:j*500+250,trees:[]});gpuTreeChunks.get(key).trees.push(t)}
function drawWorldScenery(){
 if(!gpuFrame){buildings.filter(b=>Math.hypot(b.x-cam.x,b.z-cam.z)<renderRange('building')).forEach(box);for(const t of trees){const d=Math.hypot(t.x-cam.x,t.z-cam.z);if(d>graphicQuality().tree)continue;const q=trans([t.x,(t.base||0)+t.h*.5,t.z]);if(q[2]+t.h<2||Math.abs(q[0])>Math.max(0,q[2])*W/(2*F)+t.h||Math.abs(q[1])>Math.max(0,q[2])*H/(2*F)+t.h)continue;drawSceneryTree(t)};return}
 for(const b of buildings){if(Math.hypot(b.x-cam.x,b.z-cam.z)>renderRange('building'))continue;gpuStatic(b,()=>gpuBoxFaces(b));if(Math.hypot(b.x-p.x,b.z-p.z)<graphicQuality().detail)drawMetroPart(b,true,true)}
 for(const c of gpuTreeChunks.values()){
  if(Math.hypot(c.x-cam.x,c.z-cam.z)>graphicQuality().tree+350)continue;
  const q=trans([c.x,15,c.z]);if(q[2]<-400||Math.abs(q[0])>Math.max(0,q[2])*W/(2*F)+500||Math.abs(q[1])>Math.max(0,q[2])*H/(2*F)+500)continue;
  gpuStatic(c,()=>gpuCaptureFaces(()=>{for(const t of c.trees)drawSceneryTree(t)}));
 }
}
const frameDiagnostics={fps:0,ms:0,frames:0,last:0,acc:0};
function draw(){
 const start=performance.now();
 try{drawFrame()}catch(e){if(gpuMode!=='webgl'||gpuDisabled&&!gpuFrame)throw e;gpuError=String(e.message||e);gpuDisabled=true;gpuFrame=false;gpu=null;sceneBatch=null;drawFrame()}
 const now=performance.now(),d=frameDiagnostics;
 if(d.last>0&&now>d.last){d.acc+=now-d.last;d.frames++;if(d.acc>=500){d.fps=d.frames*1000/d.acc;d.acc=0;d.frames=0}}
 d.last=now;d.ms=d.ms?d.ms*.85+(now-start)*.15:now-start;
 const label=$('renderStatus');if(label&&now-(d.labelTime??-1000)>=500){d.labelTime=now;label.textContent=(gpuUsed?'WebGL 2':gpuMode==='webgl'?(gpuDisabled?'Canvas fallback':'Canvas · space/map'):'Canvas')+' · '+(d.fps?d.fps.toFixed(0):'—')+' FPS · '+d.ms.toFixed(1)+' ms CPU'+(gpuUsed?' · '+gpuStats.draws+' draws':'');label.title=gpuError||'Frame diagnostics; CPU time excludes asynchronous GPU completion.'}
}
