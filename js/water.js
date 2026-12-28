'use strict';
// Scenery paint order defines the visible water/land boundary. A higher land
// polygon (island, pier, path) masks lower water at the same coordinate.
const waterPatches=sceneryGround.filter(g=>g.water||sceneryGround.some(w=>w.water&&g.layer>=w.layer&&Math.hypot(g.x-w.x,g.z-w.z)<g.r+w.r)).slice().reverse();
// Spatial index keeps polygon checks local; insertion order preserves masks.
const waterGrid=new Map(),WATER_GRID=500;
for(const g of waterPatches){
 const xs=g.v.map(v=>v[0]),zs=g.v.map(v=>v[2]);
 g.waterBounds=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
 const [x0,x1,z0,z1]=g.waterBounds;
 for(let i=Math.floor(x0/WATER_GRID);i<=Math.floor(x1/WATER_GRID);i++)for(let j=Math.floor(z0/WATER_GRID);j<=Math.floor(z1/WATER_GRID);j++){
  const key=i+','+j;if(!waterGrid.has(key))waterGrid.set(key,[]);waterGrid.get(key).push(g);
 }
}
function localWaterPatches(x,z){return waterGrid.get(Math.floor(x/WATER_GRID)+','+Math.floor(z/WATER_GRID))||[]}
function insideGround(g,x,z){
 const [x0,x1,z0,z1]=g.waterBounds;if(x<x0||x>x1||z<z0||z>z1)return false;
 let inside=false;for(let i=0,j=g.v.length-1;i<g.v.length;j=i++){const a=g.v[i],b=g.v[j];if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])inside=!inside}return inside;
}
const naturalWaterCache=new Map();
function naturalWaterCell(i,j){
 const key=i+','+j;if(naturalWaterCache.has(key))return naturalWaterCache.get(key);
 const cell=terrainCellVertices(i,j),wet=[[0,2,1],[0,3,2]].map(ids=>terrainColor(ids.map(k=>cell[k]))==='#528c9e');
 const entry={cell,wet};if(naturalWaterCache.size>=1024)naturalWaterCache.delete(naturalWaterCache.keys().next().value);naturalWaterCache.set(key,entry);return entry;
}
function waterAt(x,z){
 for(const g of localWaterPatches(x,z))if(insideGround(g,x,z))return g.water?g.v[0][1]:null;
 const i=Math.floor(x/TERRAIN_CELL),j=Math.floor(z/TERRAIN_CELL),u=x/TERRAIN_CELL-i,v=z/TERRAIN_CELL-j,{cell,wet}=naturalWaterCell(i,j);
 if(!wet[u>=v?0:1])return null;
 const [a,b,c,d]=cell.map(q=>q[1]);return u>=v?a+(b-a)*u+(c-b)*v:a+(c-d)*u+(d-a)*v;
}
function waterContactPoints(){
 const points=waterProbes();
 if(!p.wingCuts)return points;
 return points.filter(q=>{
  if(q.kind!=='left'&&q.kind!=='right')return true;
  const side=Math.sign(q.v[0]),cut=p.wingCuts[side];
  if(cut==null)return true;
  q.v[0]=side*Math.min(Math.abs(q.v[0]),cut);
  return cut>wingLimits().root;
 });
}
function waterProbes(){
 if(floatplane())return [-1,1].flatMap(s=>[{v:[s*fleetDimensions.beaver.floatX,-1.8,1.4],kind:'float'},{v:[s*fleetDimensions.beaver.floatX,-1.64,-2.1],kind:'float'},{v:[s*fleetDimensions.beaver.span/2,.936,.35],kind:s<0?'left':'right'}]);
 const l=concorde()?30:fighter()?7:18,w=concorde()?12:fighter()?4.9:17,b=concorde()?1.5:fighter()?.85:1.9;
 return [{v:[0,-b,l*.7],kind:'nose'},{v:[0,-b,0],kind:'hull'},{v:[0,-b,-l*.7],kind:'tail'},{v:[-w,.05,-l*.16],kind:'left'},{v:[w,.05,-l*.16],kind:'right'},...(p.gear?[{v:[0,-profile().height,l*.56],kind:'gear'},{v:[0,-profile().height,-l*.25],kind:'gear'}]:[])];
}
function waterImpactSeverity(speed,down,pitch,roll,gear,kind){
 return Math.max(down/6,speed/95,Math.abs(roll)/18,Math.max(0,-pitch)/10,Math.max(0,pitch-10)/16)+(gear?.24:0)+(['left','right'].includes(kind)?.22:0);
}
function checkWaterImpact(dt){
 if(p.y>40||p.velocity[1]>2)return false;
 const start=[p.x,p.y+profile().height,p.z],end=add(start,mul(p.velocity,dt));
 let hit=null;
 for(const point of waterContactPoints()){
  const local=add(add(mul(p.right,point.v[0]),mul(p.up,point.v[1])),mul(p.forward,point.v[2])),a=add(start,local),b=add(end,local);
  for(const t of [0,.5,1]){const q=a.map((v,i)=>mix(v,b[i],t)),level=waterAt(q[0],q[2]);if(level!==null&&q[1]<=level+.04&&(!hit||t<hit.t)){hit={q,level,t,kind:point.kind};break}}
 }
 if(!hit)return false;
 const impact=p.velocity.slice(),speed=Math.hypot(impact[0],impact[2]),down=Math.max(0,-impact[1]),severity=floatplane()?Math.max(down/4.8,speed/43,Math.abs(p.roll)/14,Math.max(0,-p.pitch)/8)+(hit.kind==='float'?0:.4):waterImpactSeverity(speed,down,p.pitch,p.roll,p.gear,hit.kind);
 p.x+=impact[0]*dt*hit.t;p.z+=impact[2]*dt*hit.t;p.y+=impact[1]*dt*hit.t;
 recordContact(floatplane()?"Lake":"Ditching",impact,0);
 splashWater(hit.q,impact,Math.min(2,severity));p.ap=false;p.ground=false;p.touch=false;
 p.water={level:hit.level,age:0,flood:0,severity,hard:severity>1.2,side:hit.kind==='left'?-1:hit.kind==='right'?1:0};
 if(floatplane()&&severity<=1.05&&hit.kind==='float'){p.water.seaplane=true;p.velocity[1]=0;p.y=hit.level;p.pitchRate=p.rollRate=0;msg('WATER LANDING — use rudder to steer or add power to take off.');$('flightmode').textContent='BEAVER · AFLOAT';return true}
 $('flightmode').textContent='WATER · DITCHED';$('throttle').value=0;p.th=0;
 if(severity>1.2){crash('water impact');$('flightmode').textContent='WATER · IMPACT';if(!p.broken&&severity>1.5)breakup(impact);p.water.hard=true;msg('HARD WATER IMPACT — structural damage.')}
 else{p.velocity[1]*=.1;damageAll(.2+severity*.3);msg('WATER CONTACT — ditching.')}
 return true;
}
// Arcade buoyancy: five contact points sample immersion independently.
function waterBuoyancy(){
 const w=p.water,center=[p.x,p.y+profile().height,p.z],l=concorde()?24:fighter()?5:15,b=concorde()?1.5:fighter()?.85:1.9,span=concorde()?9:fighter()?3:12;
 const samples=[[0,-b,l],[0,-b,0],[0,-b,-l],[-span,0,0],[span,0,0]];
 let lift=0,pitchTorque=0,rollTorque=0,wet=0;
 for(const v of samples){
  const q=add(center,add(add(mul(p.right,v[0]),mul(p.up,v[1])),mul(p.forward,v[2]))),level=waterAt(q[0],q[2]);
  if(level===null)continue;wet++;
  const depth=Math.max(0,level-q[1]);
  const force=clamp(depth*13-p.velocity[1]*1.8,0,22)*(1-w.flood);
  lift+=force/3;pitchTorque+=force*v[2]/(l*3);rollTorque-=force*v[0]/(span*3);
 }
 return {lift,pitchTorque,rollTorque,wet};
}
function updateWaterMotion(dt,gp){
 const w=p.water;if(w.seaplane){updateFloatplaneWater(dt,gp);return}w.age+=dt;const level=waterAt(p.x,p.z);
 if(level!==null)w.level=level;
 if(level===null&&w.age>.25){p.water=null;p.y=Math.max(0,p.y);if(!p.crashing)crash('shoreline impact');return}
 p.th=0;if(Number($('throttle').value)!==0)$('throttle').value=0;p.engine*=Math.exp(-dt*2);if(!p.engineOut)damageAll(1);
 const speed=Math.hypot(p.velocity[0],p.velocity[2]);
 const rate=(w.hard||p.broken?.2:.013+.035*w.severity+(p.structuralDamage||0)*.035);
 w.flood=clamp((w.flood||0)+dt*rate,0,1);
 const force=waterBuoyancy(),drag=(.35+.025*speed)*(w.hard?2.2:1)*(p.gear?1.65:1);
 p.velocity[0]*=Math.exp(-dt*drag);p.velocity[2]*=Math.exp(-dt*drag);
 const ay=force.lift-9.81-p.velocity[1]*(w.flood>.85?3.2:1.2);
 p.velocity[1]=clamp(p.velocity[1]+ay*dt,-5,3);
 p.x+=p.velocity[0]*dt;p.z+=p.velocity[2]*dt;p.y+=p.velocity[1]*dt;
 const restoring=(1-w.flood),side=w.side*Math.exp(-w.age*.9);
 if(!p.broken){
  p.pitchRate=mix(p.pitchRate||0,clamp(force.pitchTorque*1.6-p.pitch*1.5*restoring,-22,22),1-Math.exp(-dt*3));
  p.rollRate=mix(p.rollRate||0,clamp(force.rollTorque*1.8-p.roll*1.6*restoring+side*35,-40,40),1-Math.exp(-dt*3));
  rotateLocal(p.pitchRate*dt,p.rollRate*dt,side*8*dt);
 }
 p.v=Math.hypot(...p.velocity);p.vy=p.velocity[1];
 w.wakeClock=(w.wakeClock||0)+dt;
 if(speed>2&&w.wakeClock>.12){w.wakeClock=0;addWaterWake(p.x,p.z,w.level,speed,p.hd);if(speed>12)splashWater([p.x,w.level+.1,p.z],p.velocity,.35)}
 if(w.flood>.8&&!w.sinkReported){w.sinkReported=true;$('flightmode').textContent='WATER · SINKING';msg('Aircraft flooding and sinking.')}
 if(p.y+profile().height<w.level-12){p.velocity=[0,0,0];p.v=0;p.vy=0;$('flightmode').textContent='WATER · SUBMERGED';finish('Aircraft submerged — restart to fly again.')}
 else if(speed<1&&!w.reported){w.reported=true;msg(w.hard?'Wreck in water — flooding.':'Aircraft floating temporarily — flooding has begun.')}
}
function addWaterWake(x,z,y,speed,heading){
 const list=p.waterWake??=[];if(list.length>=70)list.shift();list.push({x,z,y,age:0,speed,heading:heading*rad});
}
function splashWater(pos,velocity,amount=1){if(amount>=.7)addWaterRipple(pos,amount);
 const list=p.waterFX??=[];for(let i=0;i<Math.min(25,Math.ceil(10*amount));i++){if(list.length>=120)break;const a=i*2.399963;list.push({pos:pos.slice(),vel:[velocity[0]*.12+Math.cos(a)*6*amount,2+4*amount+((i%4)*1.2),velocity[2]*.12+Math.sin(a)*6*amount],life:1.1,max:1.1})}
}
let waterClock=0;
function updateWaterFX(dt){waterClock+=dt;for(const r of p.waterRipples||[])r.age+=dt;if(p.waterRipples)p.waterRipples=p.waterRipples.filter(r=>r.age<2.5);for(const w of p.waterWake||[])w.age+=dt;if(p.waterWake)p.waterWake=p.waterWake.filter(w=>w.age<4);for(const f of p.waterFX||[]){f.life-=dt;f.pos=add(f.pos,mul(f.vel,dt));f.vel[1]-=9.81*dt;f.vel=mul(f.vel,Math.exp(-dt*.8));const h=waterAt(f.pos[0],f.pos[2]);if(h!==null&&f.pos[1]<h)f.life=0}if(p.waterFX)p.waterFX=p.waterFX.filter(f=>f.life>0)}
function drawWaterWakes(){for(const w of p.waterWake||[]){if(waterAt(w.x,w.z)===null)continue;const a=w.heading,spread=2+w.age*3,len=3+w.age*5,dx=Math.cos(a),dz=-Math.sin(a),fx=Math.sin(a),fz=Math.cos(a),alpha=(1-w.age/4)*.45;for(const s of [-1,1]){const x=w.x+s*spread*dx,z=w.z+s*spread*dz;poly([[x,w.y+.045,z],[x+s*len*dx-fx*len,w.y+.045,z+s*len*dz-fz*len],[x+s*(len+.7)*dx-fx*len,w.y+.045,z+s*(len+.7)*dz-fz*len]],'rgba(220,247,255,'+alpha+')')}}}
function drawWaterFX(){for(const f of p.waterFX||[]){const q=trans(f.pos);if(q[2]<2)continue;worldSprite(f.pos,clamp(F*.17/q[2],1,7),'rgba(217,244,255,'+clamp(f.life/f.max,0,1)*.8+')')}}

// Clip visible airframe and wreck geometry at the waterline, not at land.
function clipSubmerged(vertices){
 if(!p.water&&!p.crashing)return vertices;
 const center=vertices.reduce((s,v)=>add(s,mul(v,1/vertices.length)),[0,0,0]),level=waterAt(center[0],center[2]);
 if(level===null)return vertices;const out=[];
 for(let i=0;i<vertices.length;i++){const a=vertices[i],b=vertices[(i+1)%vertices.length],ai=a[1]>=level,bi=b[1]>=level;if(ai)out.push(a);if(ai!==bi){const t=(level-a[1])/(b[1]-a[1]);out.push(a.map((v,k)=>mix(v,b[k],t)))}}return out;
}

// Visual ripples only: no per-pixel fluid simulation and no changes to the
// physical contact plane. Sample actual water masks, including islands.
function waterHighlightSegments(x,z,phase,step=44){
 const offset=Math.sin(x*.003+z*.007+phase*.9)*step*.21;
 const cx=x+offset,cz=z+Math.cos(x*.007-z*.005+phase*.75)*step*.23;
 const h=waterAt(cx,cz);if(h===null)return null;
 const len=step*(.24+.13*Math.sin(x*.13+z*.27+phase*1.4)),width=Math.min(1.6,step*.032);
 const a=[cx-len,h+.035,cz],b=[cx+len,h+.035,cz+len*.16],c=[cx+len,h+.035,cz+len*.16+width],d=[cx-len,h+.035,cz+width];
 if([a,b,c,d].some(q=>waterAt(q[0],q[2])===null))return null;
 return [a,b,c,d];
}
// Reuse ripple geometry between animation ticks; camera projection is still live.
const waterHighlights=new Map();let highlightTick=-1;
function drawWaterSurface(){
 if(cam.y>9000)return;
 const tick=Math.floor(waterClock*10);if(tick!==highlightTick){waterHighlights.clear();highlightTick=tick}
 const distance=clamp(cam.y*3+900,1000,4200),step=cam.y>1100?105:cam.y>300?72:44;
 const minX=Math.floor((cam.x-distance)/step)*step,minZ=Math.floor((cam.z-distance)/step)*step;
 // Bounded local grid; far water retains its static base tint.
 const limit=graphicQuality().water;let count=0;for(let x=minX;x<=cam.x+distance&&count<limit;x+=step)for(let z=minZ;z<=cam.z+distance&&count<limit;z+=step){
  if(Math.hypot(x-cam.x,z-cam.z)>distance)continue;
  const q=trans([x,0,z]);if(q[2]<10||Math.abs(q[0])>q[2]*W/(2*F)+step)continue;
  // Most of the world is land. Skip points outside known lake bounds
  // unless their cached terrain cell contains natural water.
  const candidate=localWaterPatches(x,z).some(g=>g.water);
  if(!candidate&&!naturalWaterCell(Math.floor(x/TERRAIN_CELL),Math.floor(z/TERRAIN_CELL)).wet.some(Boolean))continue;
  if(Math.sin(x*12.9898+z*78.233)<-.35)continue;
  const key=x+','+z+','+step;let verts=waterHighlights.get(key);if(!waterHighlights.has(key)){verts=waterHighlightSegments(x,z,tick/10,step);if(waterHighlights.size>=4096)waterHighlights.clear();waterHighlights.set(key,verts)}if(!verts)continue;
  const alpha=.10+.15*(.5+.5*Math.sin(x*.013+z*.019+waterClock*1.7));poly(verts,'rgba(185,231,245,'+alpha+')');count++;
 }
}
// Expanding rings at splash locations are capped, like spray and wake trails.
function addWaterRipple(pos,amount){const ripples=p.waterRipples??=[];if(ripples.length>=24)ripples.shift();ripples.push({x:pos[0],z:pos[2],age:0,amount})}
function drawWaterRipples(){for(const r of p.waterRipples||[]){const h=waterAt(r.x,r.z);if(h===null)continue;const radius=1+r.age*7*r.amount,col='rgba(211,242,250,'+(.42*(1-r.age/2.5))+')';for(let i=0;i<16;i++){const a=i*Math.PI/8,b=(i+1)*Math.PI/8,point=(angle,d)=>[r.x+Math.cos(angle)*d,h+.045,r.z+Math.sin(angle)*d];const v=[point(a,radius),point(b,radius),point(b,radius+.27),point(a,radius+.27)];if(v.every(q=>waterAt(q[0],q[2])!==null))poly(v,col)}}}

function updateFloatplaneWater(dt,gp){
 const w=p.water;w.age+=dt;gp=gp||gamepad();
 updateSurfaceCommands(dt,gp);
 const power=strongest(axis('throttleUp','throttleDown'),gp.throttle);
 if(power){p.th=clamp(p.th+power*dt*.3,0,1);$('throttle').value=p.th*100}
 const pitch=strongest(axis('pitchUp','pitchDown')+axis('up','down'),mouseMode?mouseY:0,gp.pitch),yaw=strongest(axis('yawRight','yawLeft'),gp.yaw);
 p.engine=mix(p.engine,p.th,1-Math.exp(-dt*1.1));const speed=Math.hypot(p.velocity[0],p.velocity[2]),brake=p.brake||keys.wheelBrake||gp.brake;
 const heading=p.hd+yaw*dt*clamp(14-speed*.25,3,14);
 const targetPitch=clamp(2+pitch*10+(speed>18?1.5:0),-3,11);
 orient(heading,mix(p.pitch,targetPitch,1-Math.exp(-dt*3)));
 const drag=.12+.028*speed+.0009*speed*speed+(brake?1.4:0);
 p.v=clamp(speed+(p.engine*(1-p.engineDamage)*4.0-drag)*dt,0,54);p.velocity=[Math.sin(p.hd*rad)*p.v,0,Math.cos(p.hd*rad)*p.v];
 const x=p.x+p.velocity[0]*dt,z=p.z+p.velocity[2]*dt,level=waterAt(x,z);
 if(level===null){p.water=null;p.x=x;p.z=z;p.y=Math.max(0,p.y);crash('floatplane hit shoreline');return}
 p.x=x;p.z=z;p.y=mix(p.y,level+.06*Math.sin(waterClock*2.7),1-Math.exp(-dt*4));p.vy=0;p.g=1;p.stallLevel=0;p.departure=0;
 w.level=level;w.wakeClock=(w.wakeClock||0)+dt;
 if(p.v>2&&w.wakeClock>.12){w.wakeClock=0;addWaterWake(x,z,level,p.v,p.hd);if(p.v>10)for(const s of [-1,1])splashWater([x+s*p.right[0]*fleetDimensions.beaver.floatX,level+.12,z+s*p.right[2]*fleetDimensions.beaver.floatX],p.velocity,.23)}
 if(p.v>=profile().rotation&&pitch>.3&&p.pitch>6&&p.engine*(1-p.engineDamage)>.65&&!brake){
  p.water=null;p.y=level+.45;p.velocity[1]=2.4;p.vy=2.4;p.travel=unit(p.velocity);p.v=Math.hypot(...p.velocity);p.pitchRate=p.rollRate=p.yawRate=0;msg('WATER TAKEOFF — positive climb.');$('flightmode').textContent='BEAVER · AIRBORNE';
 }
}
