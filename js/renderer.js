'use strict';
// Flightsim — renderer
// Static mesh lighting is calculated once. The shared scene queue sorts once.
const landmarkRenderMeshes=landmarks.map(l=>({...l,faces:l.faces.map(f=>({...f,lit:shade(f.color,cross(add(f.v[1],mul(f.v[0],-1)),add(f.v[2],mul(f.v[0],-1))))}))}));
function drawWorldLandmarks(){
 const range=renderRange('landmark');
 for(const l of landmarkRenderMeshes){
  if(Math.hypot(cam.x-l.x,cam.z-l.z)>range+l.radius)continue;
  const q=trans([l.x,(l.base||0)+l.height*.5,l.z]),r=Math.hypot(l.radius,l.height*.5);
  if(q[2]+r<2||Math.abs(q[0])>Math.max(0,q[2])*W/(2*F)+r*1.5||Math.abs(q[1])>Math.max(0,q[2])*H/(2*F)+r*1.5)continue;
  if(gpuFrame)gpuStatic(l,()=>l.faces);else for(const f of l.faces)poly(f.v,f.lit);
 }
}
// Deterministic world-space cloud banks; no screen-locked sky decorations.
const cloudHash=(x,z,k)=>{const n=Math.sin(x*127.1+z*311.7+k*74.7)*43758.5453;return n-Math.floor(n)};
function drawClouds(){
 const range=renderRange('cloud'),cell=3400,ix=Math.floor(cam.x/cell),iz=Math.floor(cam.z/cell),visible=[];
 const cloudRange=(p.recordedWeather||weather).reduced?Math.min(3,renderCloudRange()):renderCloudRange();
 for(let x=ix-cloudRange;x<=ix+cloudRange;x++)for(let z=iz-cloudRange;z<=iz+cloudRange;z++)for(let layer=0;layer<3;layer++){
  const k=layer*20;if(cloudHash(x,z,k)<.34*(1-cloudAmount))continue;
  const px=(x+.15+.7*cloudHash(x,z,k+1))*cell,pz=(z+.15+.7*cloudHash(x,z,k+2))*cell;
  const py=[2100-cloudAmount*1350,5100,10500][layer]+cloudHash(x,z,k+3)*900;
  const scale=(180+cloudHash(x,z,k+4)*260)*(1+cloudAmount*1.5);
  const center=trans([px,py,pz]);if(center[2]<-scale*3||center[2]>range)continue;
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
  const light=Math.round(255-cloudAmount*83-dark*130);
  g.addColorStop(0,'rgba('+light+','+light+','+light+','+opacity+')');
  g.addColorStop(.48,'rgba('+(light-15)+','+(light-9)+','+(light-4)+','+(opacity*.85)+')');
  g.addColorStop(1,'rgba('+(light-45)+','+(light-30)+','+(light-17)+',0)');
  ctx.fillStyle=g;ctx.fillRect(-size,-size,size*2,size*2);ctx.restore();
 }
 ctx.restore();
}

function drawBackground(){
 skyDome();
 const height=Math.max(0,cam.y);
 const horizonSlope=groundCurvature?Math.sqrt(height*(2*EARTH_RADIUS_M+height))/EARTH_RADIUS_M:0;
 const value=q=>{
  const x=(q[0]-cx)/F,y=(cy-q[1])/F;
  const vertical=cam.forward[1]+cam.right[1]*x+cam.up[1]*y;
  return vertical+horizonSlope*Math.sqrt(Math.max(0,1+x*x+y*y-vertical*vertical));
 };
 const corners=[[0,0],[W,0],[W,H],[0,H]],out=[];
 for(let i=0;i<4;i++){const a=corners[i],b=corners[(i+1)%4],av=value(a),bv=value(b);if(av<=0)out.push(a);if((av<=0)!==(bv<=0)){let t=av/(av-bv);out.push([mix(a[0],b[0],t),mix(a[1],b[1],t)])}}
 if(out.length){ctx.beginPath();out.forEach((q,i)=>i?ctx.lineTo(...q):ctx.moveTo(...q));ctx.closePath();ctx.fillStyle=skyColor([120,145,95],[16,27,38],[130,104,77]);ctx.fill()}
}
let lastHudSync=-Infinity;
function syncRocketFrame(){if(performance.now()-lastHudSync>=100){lastHudSync=performance.now();syncRocket()}}
function drawFrame(){gpuUsed=false;terrainDepthActive=false;sceneBatch=null;if(rocket()&&orbitMapOpen){drawOrbitMap();syncRocketFrame();return}const airspeed=p.ground&&!rocket()&&!p.deck&&!tape.active?Math.hypot(...groundAirflow()):p.v;const air=airData(p.y,airspeed);camera();
 // The rocket view already draws its own spherical Earth.
 groundCurvature=rocket()?0:1/(2*EARTH_RADIUS_M);
 prepareAtmosphere();solarLight();drawBackground();weatherSky();if(rocket()&&(rocketAltitude()>30000||Math.hypot(p.x-PAD.x,p.z-PAD.z)>18000))drawSpace();else drawClouds();
gpuBegin();
if(!rocket()||rocketAltitude()<=30000&&Math.hypot(p.x-PAD.x,p.z-PAD.z)<=18000){
drawTerrain();
drawSceneryGround();drawMetroGround();drawWaterSurface();drawAirportGround();drawAirportLandside();drawAdditionalAirports();drawAirportFloodPools();drawAirportRampPaint();drawAirportDistrictGround();drawTerminalFrontages();if(!rocket()){drawGroundMarks();drawAirportOpsLead();drawWaterWakes();drawWaterRipples()}
sceneBatch=[];
drawAirportBuildings();drawAirportLandside(true);drawAirportDistrictBuildings();drawTerminalFrontages(true);
drawMetroBuildings();
drawWorldScenery();
drawArch();drawNaval();
drawWorldLandmarks();drawLaunchComplex();
}else sceneBatch=[];
if(rocket()){if(external)drawRocket();flushScene();drawRocketHUD();if(paused||p.ended){ctx.fillStyle='#071322b5';ctx.fillRect(0,0,W,H*.82);text(paused?'PAUSED':'FLIGHT ENDED',cx,H*.34,33,'#fff')}syncRocketFrame();return}
drawLights();drawServiceTug();if(external||p.broken||p.tug?.controlled&&!tape.active)drawJet();drawPersistentDamageFX();drawImpactFX();drawWaterFX();flushScene();weatherOverlay();
if(!external&&!p.broken&&!(p.tug?.controlled&&!tape.active))drawCockpitPanel(air);
if(!external&&!p.broken&&!(p.tug?.controlled&&!tape.active)){ctx.save();ctx.translate(cx,cy);ctx.rotate(-p.roll*rad);for(let deg=-20;deg<=20;deg+=5){let y=(p.pitch-deg)*10;if(Math.abs(y)>190)continue;let l=deg===0?65:deg%10===0?43:23;line(-l,y,-13,y,'#b9fbd9aa');line(13,y,l,y,'#b9fbd9aa');if(deg!==0&&deg%10===0){text(deg,-l-18,y+4,11);text(deg,l+18,y+4,11)}}ctx.restore();line(cx-38,cy,cx-13,cy);line(cx+13,cy,cx+38,cy);line(cx-13,cy,cx-13,cy+7);line(cx+13,cy,cx+13,cy+7);ctx.strokeStyle='#d1ffe3';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(cx,cy,4,0,Math.PI*2);ctx.stroke();}
const taxiSpeed=taxiThrottleActive()&&p.v<17;
const compactReadouts=!tape.active&&c.clientWidth<=660;
const speedX=compactReadouts?W*.25:103,altitudeX=compactReadouts?W*.692:W-103;
const readoutY=compactReadouts?H*.72:cy;
ctx.fillStyle='#183b3a99';ctx.fillRect(speedX-38,readoutY-20,76,39);ctx.fillRect(altitudeX-38,readoutY-20,76,39);
text(Math.round((taxiSpeed?Math.hypot(groundRollSpeed(),p.tireSlip||0):air.ias)*KT),speedX,readoutY+7,24);text(Math.round(p.y*3.28084),altitudeX,readoutY+7,24);
text(taxiSpeed?(p.backupSpeed>0?'BACKUP KT':'GROUND KT'):'KIAS',speedX,readoutY-29,11);text('FEET',altitudeX,readoutY-29,11);
text(String(Math.round(p.hd)||360).padStart(3,'0')+'°',cx,40,23);line(cx-85,49,cx+85,49);for(let i=-4;i<=4;i++)line(cx+i*20,49,cx+i*20,55);
if(fighter()||blackbird()){text('M '+air.mach.toFixed(2)+'  '+p.g.toFixed(1)+' G',cx,H*.12,18,'#bcffd1');if(p.ab&&p.engine>.85)text('AFTERBURNER',cx,H*.65,15,'#ffbe80');if(p.boom>0)text('MACH 1 · SONIC BOOM',cx,H*.18,18,'#e4f9ff')}
if(p.log?.landing&&p.log.time-p.log.last>2&&p.log.time-p.log.last<10)text('LANDING '+grade(p.log)+'/100 · Flight desk / Report',cx,H*.28,14,'#ffe4ae');
if(navTarget){const n=navigationInfo();text('WPT '+navTarget.name+' · '+Math.round(n.bearing)+'° · '+(n.distance/1852).toFixed(1)+' NM',cx,H*.24,13,'#f4d093')}
if(!p.broken&&p.engineDamage>.01)text(powerReadout(),cx,H*.18,14,'#ffb269');
if(p.ap)text(directorLabel(),cx,H*.20,13,"#9affcf");else if(p.initialGlide)text('INITIAL GLIDE · '+Math.ceil(p.initialGlide.duration-p.initialGlide.time)+'s',cx,H*.20,13,'#e5f3dc');
if(!p.crashing&&air.ias<(p.flaps>0?profile().stallDirty:profile().stallClean)&&!p.ground&&!p.water&&!p.ended)text('STALL — INCREASE AIRSPEED',cx,88,19,'#ffb269');if(p.bellySkid)text(p.bellySkid.contact?'BELLY SCRAPE':'AIRFRAME REBOUND',cx,111,17,'#ff986b');else if(p.gearLost)text('LANDING GEAR LOST',cx,111,17,'#ff986b');else if(!p.crashing&&p.y<100&&!p.gear&&!p.ground&&!p.water&&!floatplane())text('LANDING GEAR',cx,111,17,'#ffb269');let dist=Math.max(0,-airportLocal(activeAirport(),p.x,p.z)[1])/1852;text(p.deck?'CV-01 · DECK':p.navalMode?'CV-01 · '+(p.hook?'HOOK DOWN':'HOOK UP'):p.water?(p.water.seaplane?'WATER TAXI':'WATER · FLOOD '+Math.round((p.water.flood||0)*100)+'%'):floatplane()?'LAKE OPERATIONS':mode==='landing'&&!p.touch?'RWY '+runwayName(airportRunways(activeAirport())[0])+'  '+dist.toFixed(1)+' NM':'RWY '+runwayName(airportRunways(activeAirport())[0]),cx,H*.78,15);if(paused||p.ended){ctx.fillStyle='#071322b5';ctx.fillRect(0,0,W,H*.82);text(paused?'PAUSED':$('message').textContent.startsWith('SUCCESS')?'FLIGHT COMPLETE':'FLIGHT ENDED',cx,H*.34,33,'#ffffff');text(paused?'Tap pause to continue':'Tap restart to fly again',cx,H*.42,17,'#d3e3ef')}
if(!tape.active&&performance.now()-lastHudSync>=100){lastHudSync=performance.now();$('tasread').textContent='TAS '+Math.round(airspeed*KT)+' KT · M '+air.mach.toFixed(2);$('speed').textContent=Math.round(air.ias*KT);$('altitude').textContent=Math.round(p.y*3.28084).toLocaleString();$('heading').textContent=String(Math.round(p.hd)||360).padStart(3,'0');$('vs').textContent=(p.vy>0?'+':'')+Math.round(p.vy*196.85/10)*10;sync()}}

function drawImpactFX(){for(const f of p.impactFX||[]){const q=trans(f.pos);if(q[2]<2)continue;const r=Math.min(45,F*(f.spark?.08:.4+(1-f.life/f.max)*2)/q[2]),alpha=Math.max(0,f.life/f.max)*(f.spark?.9:f.tireSmoke?.22:f.rubber?.55:.28),rgb=f.spark?'255,189,101':f.rubber?'36,38,39':f.tireSmoke?'214,215,211':'165,155,140';worldSprite(f.pos,Math.max(1,r),'rgba('+rgb+','+alpha+')')}}

const gpuTreeChunks=new Map();
for(const t of trees){const i=Math.floor(t.x/500),j=Math.floor(t.z/500),key=i+','+j;if(!gpuTreeChunks.has(key))gpuTreeChunks.set(key,{x:i*500+250,z:j*500+250,trees:[]});gpuTreeChunks.get(key).trees.push(t)}
function drawWorldScenery(){
 const range=renderRange('building'),quality=graphicQuality();
 if(!gpuFrame){for(const b of buildings)if(Math.hypot(b.x-cam.x,b.z-cam.z)<range)box(b);for(const t of trees){const d=Math.hypot(t.x-cam.x,t.z-cam.z);if(d>quality.tree)continue;const q=trans([t.x,(t.base||0)+t.h*.5,t.z]);if(q[2]+t.h<2||Math.abs(q[0])>Math.max(0,q[2])*W/(2*F)+t.h||Math.abs(q[1])>Math.max(0,q[2])*H/(2*F)+t.h)continue;drawSceneryTree(t)};return}
 for(const b of buildings){if(Math.hypot(b.x-cam.x,b.z-cam.z)>range)continue;gpuStatic(b,()=>gpuBoxFaces(b));if(Math.hypot(b.x-p.x,b.z-p.z)<quality.detail)drawMetroPart(b,true,true)}
 for(const c of gpuTreeChunks.values()){
  if(Math.hypot(c.x-cam.x,c.z-cam.z)>quality.tree+350)continue;
  const q=trans([c.x,15,c.z]);if(q[2]<-400||Math.abs(q[0])>Math.max(0,q[2])*W/(2*F)+500||Math.abs(q[1])>Math.max(0,q[2])*H/(2*F)+500)continue;
  gpuStatic(c,()=>gpuCaptureFaces(()=>{for(const t of c.trees)drawSceneryTree(t)}));
 }
}
const frameDiagnostics={fps:0,ms:0,frames:0,last:0,acc:0};
function draw(){
 const start=performance.now();
 try{drawFrame()}catch(e){if(gpuMode!=='webgl'||gpuDisabled&&!gpuFrame)throw e;gpuError=String(e.message||e);gpuDisabled=true;gpuFrame=false;gpu=null;sceneBatch=null;drawFrame()}
 drawNavigation();const now=performance.now(),d=frameDiagnostics;
 if(d.last>0&&now>d.last){d.acc+=now-d.last;d.frames++;if(d.acc>=500){d.fps=d.frames*1000/d.acc;d.acc=0;d.frames=0}}
 d.last=now;d.ms=d.ms?d.ms*.85+(now-start)*.15:now-start;
 const label=$('renderStatus');if(label&&now-(d.labelTime??-1000)>=500){d.labelTime=now;label.textContent=(gpuUsed?'WebGL 2':gpuMode==='webgl'?(gpuDisabled?'Canvas fallback':'Canvas · space/map'):'Canvas')+' · '+(d.fps?d.fps.toFixed(0):'—')+' FPS · '+d.ms.toFixed(1)+' ms CPU'+(gpuUsed?' · '+gpuStats.draws+' draws':'');label.title=gpuError||'Frame diagnostics; CPU time excludes asynchronous GPU completion.'}
}
