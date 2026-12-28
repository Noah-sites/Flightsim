'use strict';
// Deterministic moving ships. Deck coordinates and collisions are ship-local.
let navalTime=0;
const carrier={name:'CV-01 Horizon',cx:-8500,cz:-4800,r:600,speed:6,phase:0,carrier:true,deck:19,half:150,width:68,parts:[]};
const ships=[carrier,{name:'Cargo ship Atlas',cx:-9380,cz:-1750,r:210,speed:4,phase:1,half:82,width:25,parts:[]},{name:'Support ship Meridian',cx:-8050,cz:-6500,r:200,speed:4.5,phase:2,half:58,width:18,parts:[]}];
function shipBox(s,x,z,w,d,base,h,col,roof=col){s.parts.push({x,z,w,d,base,h,col,roof})}
shipBox(carrier,-15,-144,30,286,-3,15,'#53616b');
shipBox(carrier,-24,-150,48,300,8,9,'#687780');
shipBox(carrier,-34,-150,68,300,17,2,'#555e65','#3e494f');
shipBox(carrier,18,12,13,46,19,17,'#8a969d');shipBox(carrier,20,17,9,25,36,6,'#a0abb1');shipBox(carrier,23,25,2,2,42,15,'#606f7a');
for(const s of ships.slice(1)){
 shipBox(s,-s.width/2,-s.half,s.width,s.half*2,-3,10,'#485863','#737c80');
 shipBox(s,-s.width*.37,-s.half*.8,s.width*.74,s.half*.34,7,12,'#a2a9aa');
 for(let i=0;i<5;i++)shipBox(s,-s.width*.40,-s.half*.35+i*s.half*.24,s.width*.8,s.half*.21,7,6,['#9b5141','#3f7183','#b08e53'][i%3]);
}
function shipPose(s,t=navalTime){
 const a=t*s.speed/s.r+s.phase,c=Math.cos(a),sn=Math.sin(a);
 return {x:s.cx+s.r*c,z:s.cz+s.r*sn,hd:(Math.atan2(-sn,c)/rad+360)%360,right:[c,0,sn],forward:[-sn,0,c],velocity:[-sn*s.speed,0,c*s.speed]};
}
function shipWorld(q,v){return [q.x+q.right[0]*v[0]+q.forward[0]*v[2],v[1],q.z+q.right[2]*v[0]+q.forward[2]*v[2]]}
function shipLocal(q,v){const d=[v[0]-q.x,v[1],v[2]-q.z];return [dot(d,q.right),v[1],dot(d,q.forward)]}
function shipPoseLocal(q,a){const rot=v=>[dot(v,q.right),v[1],dot(v,q.forward)];return {...a,center:shipLocal(q,a.center),right:rot(a.right),up:rot(a.up),forward:rot(a.forward)}}
function advanceNaval(dt){for(const s of ships)s.previous=shipPose(s);navalTime+=dt}
function deckArea(x,z,margin=0){return Math.abs(x)<carrier.width/2-margin&&Math.abs(z)<carrier.half-margin}
function navalReset(m){
 if(!fighter())return false;
 reset('free');const q=shipPose(carrier);m==='carrierLaunch'?spawnDeck(q):spawnCarrierApproach(q);p.flapVisual=p.flaps;p.navalMode=m;mode=m;initFleetVisuals();startReport();syncNaval();return true;
}
function spawnDeck(q){
 const v=shipWorld(q,[-8,carrier.deck,-112]);p.x=v[0];p.y=v[1];p.z=v[2];orient(q.hd,0);p.v=0;p.vy=0;p.velocity=q.velocity.slice();p.travel=p.forward.slice();p.ground=true;p.gear=true;p.flaps=20;p.th=0;p.engine=0;p.deck={x:-8,z:-112,heading:0,speed:0,catapult:false,arrest:false,parked:true};p.hook=false;p.touch=false;$('throttle').value=0;msg('CARRIER DECK — advance throttle, then press CATAPULT.');$('flightmode').textContent='CV-01 · DECK';
}
function spawnCarrierApproach(q){
 // Aim at the predicted moving deck rather than the ship's initial heading.
 q=shipPose(carrier,navalTime+(hornet()?22:20));const v=shipWorld(q,[-8,carrier.deck+1540*Math.tan(3*rad),-1650]);p.x=v[0];p.y=v[1];p.z=v[2];orient(q.hd,-3);p.v=78;p.velocity=mul(p.forward,p.v);p.travel=p.forward.slice();p.vy=p.velocity[1];p.ground=false;p.gear=true;p.flaps=20;p.th=.4;p.engine=.4;p.hook=true;p.deck=null;p.touch=false;p.v=hornet()?76:82;startLandingGlide();$('throttle').value=p.th*100;msg('CARRIER APPROACH — hook down, keep deck centerline aligned.');$('flightmode').textContent='CV-01 · FINAL';
}
function toggleHook(){if(!fighter())return;p.hook=!p.hook;syncNaval();msg(p.hook?'TAILHOOK DOWN':'TAILHOOK UP')}
function launchCatapult(){
 if(!fighter()||!p.deck||(hornet()&&!hornetCanFly())||p.deck.catapult||p.deck.speed>2||Math.abs(p.deck.x+8)>3||p.deck.z>-95||p.engine<.65){msg('CATAPULT — stop on the launch track and spool engine above 65%.');return false}
 p.deck.catapult=true;p.deck.parked=false;p.hook=false;p.brake=false;p.deck.heading=0;msg('CATAPULT LAUNCH');syncNaval();return true;
}
function syncNaval(){
 $('wingFold').hidden=!hornet();if(hornet()){$('wingFold').textContent=p.wingsFolded?'WINGS FOLDED':hornetCanFly()?'WINGS EXTENDED':'EXTENDING WINGS';$('wingFold').disabled=!p.ground||p.v>2||!!p.deck?.catapult}
 for(const id of ['carrierLaunch','carrierApproach','hook','catapult'])$(id).hidden=!fighter();
 if(!fighter())return;
 $('hook').textContent='HOOK '+(p.hook?'DOWN':'UP');$('hook').classList.toggle('active',!!p.hook);$('catapult').disabled=!p.deck||!!p.deck.catapult;
}
function deckLift(q,d){
 p.deck=null;p.ground=false;p.touch=false;p.y=carrier.deck+.35;orient(q.hd+d.heading,8);p.velocity=add(mul(p.forward,d.speed),q.velocity);p.v=Math.hypot(...p.velocity);p.travel=unit(p.velocity);p.vy=p.velocity[1];msg('CARRIER LAUNCH — positive climb, raise gear.');$('flightmode').textContent='CV-01 · AIRBORNE';
}
function updateCarrierDeck(dt,gp){
 const d=p.deck,q=shipPose(carrier);gp=gp||gamepad();
 updateSurfaceCommands(dt,gp);
 const power=strongest(axis('throttleUp','throttleDown'),gp.throttle);if(power){p.th=clamp(p.th+power*dt*.28,0,1);$('throttle').value=p.th*100}
 p.engine=mix(p.engine,p.th,1-Math.exp(-dt/1.3));const brake=p.brake||keys.wheelBrake||gp.brake;
 const old=d.z;
 if(d.catapult){d.speed=Math.min(82,d.speed+28*dt);d.heading=0}
 else if(d.parked)d.speed=0;
 else if(d.arrest)d.speed=Math.max(0,d.speed-24*dt);
 else{const yaw=strongest(axis('yawRight','yawLeft'),gp.yaw);d.heading+=yaw*dt*clamp(d.speed*.4,0,12);d.speed=Math.max(0,d.speed+(p.engine*(1-p.engineDamage)*7-.13-(brake?4:0))*dt)}
 if(hornet()&&!hornetCanFly())d.speed=Math.min(d.speed,12);
 const a=d.heading*rad;d.x+=Math.sin(a)*d.speed*dt;d.z+=Math.cos(a)*d.speed*dt;
 if(!d.catapult&&!d.arrest&&p.hook&&d.speed>10&&Math.abs(d.x)<24&&[-88,-74,-60,-46].some(w=>old-7<=w&&d.z-7>=w)){d.arrest=true;p.th=0;p.engine=0;$('throttle').value=0;msg('WIRE CAUGHT — arresting aircraft.')}
 const v=shipWorld(q,[d.x,carrier.deck,d.z]);p.x=v[0];p.y=v[1];p.z=v[2];orient(q.hd+d.heading,0);p.v=d.speed;p.vy=0;p.velocity=add(mul(p.forward,d.speed),q.velocity);p.travel=p.forward.slice();
 if(d.catapult&&d.speed>=80){deckLift(q,d);return}
 const pitch=strongest(axis('pitchUp','pitchDown')+axis('up','down'),gp.pitch);if((!hornet()||hornetCanFly())&&!d.arrest&&!d.catapult&&d.speed>=profile().rotation&&pitch>.4){deckLift(q,d);return}
 if(!deckArea(d.x,d.z,3)){p.deck=null;p.ground=false;crash('carrier deck excursion');return}
 if(d.arrest&&d.speed<.5&&!d.stopped){d.stopped=true;d.speed=0;msg('SUCCESS — arrested landing. Aircraft stopped on carrier.');$('flightmode').textContent='CV-01 · RECOVERED'}
}
function checkCarrierTouchdown(dt){
 // Reject distant aircraft before computing detailed gear or belly geometry.
 if(p.ground||p.water||p.crashing||p.velocity[1]>=0||p.y>carrier.deck+40||p.y<carrier.deck-5)return false;
 const q=shipPose(carrier);if(Math.hypot(p.x-q.x,p.z-q.z)>carrier.half+100)return false;
 // Match wheel contact tolerance to the collision sweep, then settle to deck level.
 // A pitched aircraft's wheels can extend below the nominal reference plane.
 // Detect actual wheel contact before the generic solid sweep can flag it.
 let lowest=0;
 if(p.gear&&fighter())for(const t of gearMesh(true))for(const v of t.v){
  lowest=Math.min(lowest,profile().height+p.right[1]*v[0]+p.up[1]*v[1]+p.forward[1]*v[2]);
 }
 const contactY=carrier.deck+(p.gear?Math.max(.18,-lowest+.09):fighter()?bellyContactHeight():0);
 if(p.ground||p.water||p.crashing||p.velocity[1]>=0||p.y<carrier.deck-(p.gear?.1:5)||p.y+p.velocity[1]*dt>contactY)return false;
 const t=clamp((contactY-p.y)/(p.velocity[1]*dt),0,1),v=[p.x+p.velocity[0]*dt*t,carrier.deck,p.z+p.velocity[2]*dt*t],local=shipLocal(q,v);
 if(!deckArea(local[0],local[2],3))return false;
 const rel=add(p.velocity,mul(q.velocity,-1)),speed=Math.hypot(rel[0],rel[2]),heading=((p.hd-q.hd+540)%360)-180;
 recordContact("CV-01",rel,Math.abs(heading),local[0],local[2],-50);
 p.x=v[0];p.y=contactY;p.z=v[2];
 if(!fighter()){crash('carrier deck impact');return true}
 if(!p.gear||p.legs?.some(l=>l.lost))return beginBellySlide(carrier.deck,carrier);
 if(-rel[1]>6||Math.abs(p.roll)>12||Math.abs(heading)>12||p.pitch< -6||p.pitch>15||speed>94)return hardGearResponse(carrier.deck,rel,Math.sin(heading*rad)*speed+Math.abs(p.roll)*.45+Math.max(0,speed-94)*.5);
 loadStruts(-rel[1]*.5);p.y=carrier.deck;
 p.deck={x:local[0],z:local[2],heading,speed,catapult:false,arrest:false};p.ap=false;p.ground=true;p.touch=true;p.v=speed;p.vy=0;orient(q.hd+heading,0);p.th=0;p.engine=0;$('throttle').value=0;msg(p.hook?'DECK CONTACT — hold centerline for arresting wire.':'DECK CONTACT — hook up; brake or go around.');$('flightmode').textContent='CV-01 · DECK CONTACT';return true;
}
// Moving-frame sweep retains modeled ship solids, including island and cargo.
function navalCollisionStep(previous,next,radius){
 for(const s of ships){
  const q=shipPose(s),old=s.previous||q;
  if(Math.min(Math.hypot(previous.center[0]-old.x,previous.center[2]-old.z),Math.hypot(next.center[0]-q.x,next.center[2]-q.z))>s.half+radius+Math.hypot(next.center[0]-previous.center[0],next.center[2]-previous.center[2])+10)continue;
  const a=shipPoseLocal(old,previous),b=shipPoseLocal(q,next),move=add(b.center,mul(a.center,-1));
  const change=Math.max(...['forward','up','right'].map(k=>Math.acos(clamp(dot(a[k],b[k]),-1,1))));
  const pad=CONTACT+radius*Math.sin(change/2)*2;
  const bounds=sweptBounds({lo:a.center.map(x=>x-radius),hi:a.center.map(x=>x+radius)},move,pad);
  const parts=s.parts.filter(part=>!(s.carrier&&(p.deck||p.bellySkid?.deck||p.gearGroundResponse||previous.ground&&previous.center[1]>carrier.deck)&&part.base<carrier.deck)).map(part=>part.solid??=convexBridgePart(boxCollisionFaces(part),s.name,'box')).filter(o=>overlaps(o,bounds));
  if(!parts.length)continue;
  const body=rocket()?rocketStageTriangles[p.stage]:currentAirframeTriangles();
  const tris=p.gear&&!p.deck?body.concat(gearMesh(true)):body;
  const hits=[];
  for(const t of tris){
   const moving=triangle(...t.v.map(v=>posePoint(v,a)),t.name);if(!moving)continue;
   const sweep=sweptBounds(moving,move,pad);
   for(const o of parts){if(!overlaps(o,sweep))continue;const hit=sweptSAT(moving,o,move,pad);if(!hit)continue;
    const point=obstacleContact(moving,o,move,hit,pad),center=add(a.center,mul(move,hit.time)),local=add(point,mul(center,-1));
    const n=o.planes.reduce((u,v)=>dot(point,u.n)-u.d>dot(point,v.n)-v.d?u:v).n;
    hits.push({side:componentSide(t),section:rocket()||componentSide(t)||t.name==='gear'?'':tailSurface(t.v),gear:t.name==='gear',name:s.name+' collision',time:hit.time,outward:true,surfaceVelocity:q.velocity,normal:add(add(mul(q.right,n[0]),[0,n[1],0]),mul(q.forward,n[2])),contact:[a.right,a.up,a.forward].map((axis,k)=>clamp(dot(local,axis),t.lo[k],t.hi[k]))})
   }
  }
  hits.sort((a,b)=>a.time-b.time);
  for(const hit of hits){
   if(rocket()){crash(hit.name);return true}
   if(impactContactSpeed(hit)<.05)continue;
   const at=interpolatePose(previous,next,hit.time);
   if(hit.side){const oldCut=p.wingCuts?.[hit.side];if(oldCut!=null&&Math.abs(hit.contact[0])>=oldCut-.15)continue;
    p.x=at.center[0];p.y=at.center[1]-profile().height;p.z=at.center[2];p.right=at.right;p.up=at.up;p.forward=at.forward;attitude();
    if(wingImpact(hit))return true;continue
   }p.x=at.center[0];p.y=at.center[1]-profile().height;p.z=at.center[2];p.right=at.right;p.up=at.up;p.forward=at.forward;attitude();
   if(p.deck){p.deck=null;p.ground=false}
   if(localImpact(hit)){p.x+=hit.normal[0]*.055;p.y+=hit.normal[1]*.055;p.z+=hit.normal[2]*.055;return true}
   collisionCrash(hit);return true;
  }
 }
 return false;
}
function canvasFlightDeck(part,faces){
 if(part.canvasMesh)return part.canvasMesh;
 // Tile the long deck surfaces so the Canvas depth sort remains local to the
 // aircraft. A single 300-meter face can otherwise sort in front of a parked jet.
 return part.canvasMesh=faces.flatMap(({v:[a,b,c,d],lit})=>{
  const cols=Math.ceil(Math.hypot(...add(b,mul(a,-1)))/8);
  const rows=Math.ceil(Math.hypot(...add(d,mul(a,-1)))/8);
  const point=(u,v)=>a.map((x,i)=>mix(mix(x,b[i],u),mix(d[i],c[i],u),v));
  const tiles=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const l=i/cols,r=(i+1)/cols,t=j/rows,b=(j+1)/rows;
   tiles.push({v:[point(l,t),point(r,t),point(r,b),point(l,b)],lit});
  }
  return tiles;
 });
}
function drawNaval(){
 for(const s of ships){
  const q=shipPose(s);if(Math.hypot(q.x-cam.x,q.z-cam.z)>renderRange('landmark'))continue;
  for(const part of s.parts){
   const faces=part.mesh??=gpuBoxFaces(part).filter((f,i)=>!(s.carrier&&part.base<17&&part.w>=30&&i===4));
   const nearbyCanvas=!gpuFrame&&s.carrier&&part.w>=30&&Math.hypot(q.x-cam.x,q.z-cam.z)<450;
   for(const f of nearbyCanvas?canvasFlightDeck(part,faces):faces)poly(f.v.map(v=>shipWorld(q,v)),f.lit);
  }
  const patch=(x,z,w,d,y,color)=>poly([[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]].map(v=>shipWorld(q,v)),color);
  if(s.carrier){
   for(let z=-140;z<143;z+=16)patch(-8.6,z,1.2,9,19.06,'#deddd1');
   for(const x of [-27,11])for(let z=-145;z<145;z+=10)patch(x,z,.7,10,19.07,'#e1c268');
   for(const z of [-88,-74,-60,-46])patch(-28,z,45,.45,19.09,'#222c32');
   for(let z=-116;z<19;z+=9)patch(-9,z,2,9,19.075,'#bdc2c5');
   for(const x of [-27,11])for(let z=-145;z<145;z+=14)patch(x,z,1.3,1.3,19.10,'#d4efdd');
  }
  for(const side of [-1,1]){const v=[[side*s.width*.3,.34,-s.half],[side*s.width*.7,.34,-s.half-55],[side*s.width*.85,.34,-s.half-95],[side*s.width*.42,.34,-s.half-55]].map(v=>shipWorld(q,v));poly(v,'rgba(217,243,249,.28)')}
 }
}
