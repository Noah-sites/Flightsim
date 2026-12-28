'use strict';
// Bind the visual mesh and swept contacts to the same three struts.
const gearSets=new Map();
const wheelbases=new Map();
function gearLayout(){
 if(!gearSets.has(aircraft)){
  const parts=[-1,0,1].map(side=>({side,faces:[],tris:[],low:Infinity}));
  for(const face of aircraftMeshRegistry[aircraft].gear){
   const center=face.v.reduce((s,v)=>s+v[0],0)/face.v.length;
   const leg=parts[Math.abs(center)<.55?1:center<0?0:2];
   leg.faces.push(face);
   for(const v of face.v)if(v[1]<leg.low){leg.low=v[1];leg.point=v}
  }
  for(const l of parts){
   l.tris=trianglesFrom(l.faces,'gear');
   // Use the bottom center of each wheel represented in the model.
   const [,y,z]=l.point;
   l.contacts=aircraft==='737'?boeing737.legs[l.side+1].contacts:blackbird()?[[l.side*4.1,y,l.side?-5:9]]:
    concorde()&&l.side?[[l.side*4,y,-10],[l.side*4,y,-9]]:
    hornet()&&!l.side?[[0,y,4.83],[0,y,5.17]]:
    [[l.side?l.side*(hornet()?1.26:concorde()?4:.8):0,y,l.side?(hornet()?-1.9:-1.6):concorde()?22:4]];
  }
  gearSets.set(aircraft,parts);
  const mains=parts[0].contacts.concat(parts[2].contacts);
  const mainY=mains.reduce((sum,point)=>sum+point[1],0)/mains.length;
  const mainZ=mains.reduce((sum,point)=>sum+point[2],0)/mains.length;
  const noseZ=parts[1].contacts.reduce((sum,point)=>sum+point[2],0)/parts[1].contacts.length;
  wheelbases.set(aircraft,{mainY,mainZ,wheelbase:noseZ-mainZ});
 }
 return gearSets.get(aircraft);
}
function mainGearGeometry(){
 gearLayout();
 return wheelbases.get(aircraft);
}
function struts(){
 return p.legs??=gearLayout().map(part=>({wear:0,compression:0,rate:0,lost:false,tires:part.contacts.map(()=>({health:1,blown:false}))}));
}
function damageTire(legIndex,tireIndex,amount,reason='overload'){
 const leg=struts()[legIndex],tire=leg?.tires?.[tireIndex];if(leg?.lost||!tire||tire.blown||amount<=0)return false;
 tire.health=clamp(tire.health-amount,0,1);
 p.tireDamage=Math.max(p.tireDamage||0,1-tire.health);
 if(tire.health>.05)return false;
 tire.health=0;tire.blown=true;p.tireDamage=1;p.ap=false;
 const part=gearLayout()[legIndex],at=modelWorld(part.contacts[tireIndex]);
 const fragments=p.impactFX??=[];
 for(let i=0;i<5&&fragments.length<80;i++)fragments.push({pos:at.slice(),vel:add(mul(p.velocity,.08),[part.side*(i-2),1+i*.25,-1+i*.4]),life:.5+i*.08,max:.5+i*.08,spark:false,rubber:true});
 msg((legIndex===1?'NOSE':legIndex===0?'LEFT':'RIGHT')+' TIRE BLOWOUT ('+reason+') — braking and directional control reduced.');
 return true;
}
function groundSurface(){
 const a=airportAt(p.x,p.z,0);let type='grass';
 if(a||airportPaved(p.x,p.z))type='asphalt';else if(Math.abs(Math.sin(p.x*.0017)+Math.cos(p.z*.0013))<.38)type='dirt';
 const wet=weather.rain>.18;return {type,wet,key:wet?'wet '+type:type};
}
function groundLevel(){const a=airportAt(p.x,p.z,1);return a?a.elev:terrainHeight(p.x,p.z)}
function gearMesh(contact=false){
 if(aircraft==='737'&&!contact)return boeingGearPose();
 if(!p.legs)return contact?wheelTriangles[aircraft]:aircraftMeshRegistry[aircraft].gear;
 const out=[];
 gearLayout().forEach((part,i)=>{
  const l=p.legs[i];if(l.lost)return;
  const source=contact?part.tris:part.faces;
  const flat=l.tires.some(t=>t.blown);
  const steer=i===1&&p.ground&&!p.deck?(p.noseSteer||0)*rad:0;
  const pivot=part.contacts[0][2],c=Math.cos(steer),s=Math.sin(steer);
  if(l.compression<.001&&!flat&&!steer){out.push(...source);return}
  for(const f of source){
   const vertices=f.v.map(([x,y,z])=>{
    const index=part.contacts.length===1?0:aircraft==='737'?+(x>part.side*boeing737Dimensions.mainX):+(z>(i===1?5:-9.5));
    const offset=flat&&l.tires[index].blown?Math.max(0,part.low+.13-y):0;
    return [steer?x*c+(z-pivot)*s:x,y+offset+l.compression*clamp((part.low+1.2-y)/.85,0,1),steer?pivot+(z-pivot)*c-x*s:z];
   });
   const result=contact?triangle(...vertices,'gear'):{...f,v:vertices};
   if(result)out.push(result);
  }
 });
 return out;
}
function wheelClearance(){
 if(!p.legs)return -lowestContact(wheelTriangles[aircraft])+.07;
 let low=0;
 gearLayout().forEach((part,i)=>{
  if(!p.legs[i].lost)low=Math.min(low,lowestContact(part.tris)+p.legs[i].compression);
 });
 return .07-low;
}
function loseLeg(i,velocity){
 const leg=struts()[i];if(leg.lost)return;
 const part=gearLayout()[i],center=modelWorld(part.point);
 const detached=aircraft==='737'?boeingGearPose(i):part.faces;
 leg.lost=true;leg.wear=1;p.ap=false;
 const faces=detached.map(f=>({color:f.color,v:f.v.map(v=>add(modelWorld(v),mul(center,-1)))}));
 (p.debris??=[]).push({faces,center,velocity:add(velocity,mul(p.right,part.side*2)),angle:0,angles:[0,0,0],spin:[2,part.side*4,3],radius:.65,fragment:true});
 p.gearLost=p.legs.every(l=>l.lost);if(p.gearLost)p.gear=false;
}
function loadStruts(load){
 const legs=struts(),lowest=gearLayout().map((part,i)=>legs[i].lost?100:lowestContact(part.tris)+legs[i].compression);
 const min=Math.min(...lowest);
 for(let i=0;i<3;i++){
  const l=legs[i];if(l.lost)continue;
  const share=clamp(1-(lowest[i]-min)/.6,0,1);
  const stress=load*share;
  l.rate=Math.min(5,stress*.55);l.wear=clamp(l.wear+Math.max(0,stress-3)*.065,0,1);
  if(stress>4.2){const tire=stress+(i-1)*(p.tireSlip||0)*.08>5.7?0:1;damageTire(i,tire%l.tires.length,clamp((stress-4.2)*.22,0,1),'landing load')}
  if(stress>=(i===1?8.8:9.5)||l.wear>=1)loseLeg(i,p.velocity);
 }
 p.gearWear=Math.max(...legs.map(l=>l.wear));
 return legs.some(l=>l.lost);
}
function suspensionStep(dt){
 if(!p.legs&&!p.ground||floatplane()||p.bellySkid)return;
 const brake=p.brake||keys.wheelBrake||p.reverse,turn=controls.yaw*clamp(p.v/28,0,1);
 const surface=p.ground&&!p.deck?groundSurface():{type:'asphalt'};
 const rough=surface.type==='grass'?.035:surface.type==='dirt'?.06:0;
 const floor=p.ground&&!p.deck?groundLevel():0;
 let sum=0;
 struts().forEach((l,i)=>{
  if(l.lost)return;
  let bump=0;
  if(rough){
   const [x,,z]=modelWorld(gearLayout()[i].point);
   bump=clamp(terrainHeight(x,z)-floor,-.1,.1)+rough*Math.sin((x+z)*.16)*clamp(p.v/28,0,1);
  }
  const target=p.ground?clamp(.07+bump+(brake&&p.v>1?(i===1?.08:-.02):0)-(i-1)*turn*.04-(i===1?p.pitch*.015:0),0,.22):0;
  l.rate+=((target-l.compression)*(surface.type==='asphalt'?190:145)-(surface.type==='asphalt'?17:13)*l.rate)*dt;
  l.compression=clamp(l.compression+l.rate*dt,0,.36);
  sum+=l.compression;
 });
 p.gearCompression=sum/3;
 if(p.ground&&!p.deck)p.y=floor-p.gearCompression+mainGearRise(p.pitch);
}
function groundRollSpeed(){return p.v-(p.backupSpeed||0)}
function groundVelocity(){
 const h=p.hd*rad,x=Math.sin(h),z=Math.cos(h),slip=p.tireSlip||0;
 const speed=groundRollSpeed();
 return [x*speed+z*slip,0,z*speed-x*slip];
}
function mainGearRise(pitch){
 const {mainY,mainZ}=mainGearGeometry(),angle=pitch*rad;
 return mainY*(1-Math.cos(angle))-mainZ*Math.sin(angle);
}
function groundArcVelocity(dt,heading,pitch,turn,speed){
 const {mainY,mainZ}=mainGearGeometry();
 const old=heading*rad,pitchBefore=pitch*rad,pitchAfter=p.pitch*rad;
 const half=turn*rad/2,mid=old+half,next=old+2*half;
 const axleTravel=speed*(half?Math.sin(half)/half:1);
 const oldOffset=mainZ*Math.cos(pitchBefore)-mainY*Math.sin(pitchBefore);
 const newOffset=mainZ*Math.cos(pitchAfter)-mainY*Math.sin(pitchAfter);
 const lateral=p.tireSlip||0;
 return [
  axleTravel*Math.sin(mid)+lateral*Math.cos(mid)+(oldOffset*Math.sin(old)-newOffset*Math.sin(next))/dt,
  0,
  axleTravel*Math.cos(mid)-lateral*Math.sin(mid)+(oldOffset*Math.cos(old)-newOffset*Math.cos(next))/dt
 ];
}
function tireGrip(l){
 if(l.lost)return 0;
 let sum=0;for(const t of l.tires)sum+=t.blown?0:.7+.3*t.health;
 return sum/l.tires.length;
}
function nosewheelSteering(dt,command,surface){
 const speed=groundRollSpeed(),v=Math.abs(speed),legs=struts(),{wheelbase}=mainGearGeometry();
 const tiller=1-terrainSmooth((v-8)/17);
 const contact=legs[1].lost?0:1-terrainSmooth((p.pitch-1.5)/5);
 const grip=(surface.type==='asphalt'?1:surface.type==='grass'?.60:.51)*(surface.wet?.72:1);
 const target=clamp(command*settings.yaw,-1,1)*mix(9,44,tiller)*contact;
 const current=p.noseSteer||0;
 p.noseSteer=current+clamp(target-current,-dt*100,dt*100);
 const yaw=speed*Math.tan(p.noseSteer*rad)/wheelbase/rad;
 const wheelRate=yaw*tireGrip(legs[1])*grip*contact;
 // Let the rudder take over as the aircraft unloads its nose or picks up speed.
 const rudder=controls.yaw*settings.yaw*clamp(v*.32,0,12);
 const rate=mix(rudder,wheelRate,tiller);
 const lateralLimit=(3.3+1.6*grip)*grip/Math.max(1,v)/rad;
 return clamp(rate,-lateralLimit,lateralLimit);
}
function rollTires(dt,brake,surface=groundSurface()){
 const grip=(surface.type==='asphalt'?1:surface.type==='grass'?.42:.31)*(surface.wet?.58:1);
 const legs=struts(),left=tireGrip(legs[0]),right=tireGrip(legs[2]),nose=tireGrip(legs[1]);
 const intact=(left+right)*.5,limit=(brake?3.1:5.8)*grip*(.28+.6*intact+.12*nose);
 const slip=p.tireSlip||0;
 p.tireSlip=slip-clamp(slip,-limit*dt,limit*dt);
 p.skidding=Math.abs(p.tireSlip)>2;
 const skid=clamp((Math.abs(slip)-4)/12,0,1);
 // A flat drags on its own side. Braking shifts yaw toward the intact main gear.
 const moment=(left-right)*(.18-(brake?.64*grip:0))*p.v+slip*skid*clamp(p.v/22,0,3);
 p.groundYawRate=mix(p.groundYawRate||0,clamp(moment,-68,68),1-Math.exp(-dt*2.8));
 if(p.skidding&&p.v>18){
  const i=slip>0?2:0,which=Math.floor(p.log.time*7)%legs[i].tires.length;
  damageTire(i,which,dt*Math.abs(slip)*.006,'skid');
 }
 if((p.skidding||brake&&p.v>12||surface.type!=='asphalt'&&p.v>8)&&p.ground){
  p.markClock=(p.markClock||0)+dt;
  if(p.markClock>.045){
   p.markClock=0;
   for(const i of [0,2])if(!legs[i].lost){
    const at=modelWorld(gearLayout()[i].contacts[0]);
    at[1]=terrainHeight(at[0],at[2])+.21;
    if(surface.type==='asphalt')addGroundMark('skid',at,p.hd,clamp(Math.abs(slip)/8+(brake?.25:0),.16,.78));
    else if(!surface.wet)wheelPuff(at,false);
   }
  }
 }
 const rolling=surface.type==='asphalt'?.12:surface.type==='grass'?.78:1.05;
 return rolling+(1-intact)*.38+Math.min(1.1,Math.abs(slip)*.09)+
  (brake?(p.skidding?2:3.2)*grip*intact:0)+(p.reverse?1.5*(1-p.engineDamage):0);
}
// Immutable geometry lets replay frames share mark history.
function addGroundMark(type,pos,heading,intensity){
 if(p.deck||p.bellySkid?.deck)return;
 const marks=p.groundMarks??=[],a=heading*rad,w=type==='scrape'?.16:.11;
 const half=clamp(p.v*(type==='scrape'?.034:.026),.25,3);
 const r=[Math.cos(a)*w,0,-Math.sin(a)*w],f=[Math.sin(a)*half,0,Math.cos(a)*half];
 const start=add(pos,mul(f,-1)),end=add(pos,f),left=mul(r,-1);
 marks.push({pos,v:[add(start,r),add(start,left),add(end,left),add(end,r)],color:'rgba(32,30,29,'+intensity*.76+')'});
 if(marks.length>180)marks.shift();
}
function drawGroundMarks(){
 for(const m of p.groundMarks||[])if(Math.hypot(m.pos[0]-cam.x,m.pos[2]-cam.z)<1800)poly(m.v,m.color);
}
function wheelPuff(pos,tireSmoke){
 const fx=p.impactFX??=[];
 for(let n=0;n<(tireSmoke?4:1)&&fx.length<80;n++){
  const life=1.1+n*.12;
  fx.push({pos:pos.slice(),vel:add(mul(p.velocity,.08),[n*.3-.4,.7+n*.18,-.8+n*.3]),life,max:life,tireSmoke});
 }
}
function touchdownSmoke(){
 const legs=struts();
 gearLayout().forEach((part,i)=>{
  if(legs[i].lost)return;
  for(const point of part.contacts){
   const pos=modelWorld(point);
   if(pos[1]<=groundLevel()+.36)wheelPuff(pos,true);
  }
 });
}
