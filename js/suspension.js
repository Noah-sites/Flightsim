'use strict';
// Bind the visual mesh and swept contacts to the same three struts.
const gearSets=new Map();
function gearLayout(){
 if(!gearSets.has(aircraft)){
  const parts=[-1,0,1].map(side=>({side,faces:[],tris:[],low:Infinity}));
  for(const face of aircraftMeshRegistry[aircraft].gear){
   const center=face.v.reduce((s,v)=>s+v[0],0)/face.v.length;
   const leg=parts[Math.abs(center)<.55?1:center<0?0:2];
   leg.faces.push(face);
   for(const v of face.v)if(v[1]<leg.low){leg.low=v[1];leg.point=v}
  }
  for(const l of parts)l.tris=trianglesFrom(l.faces,'gear');
  gearSets.set(aircraft,parts);
 }
 return gearSets.get(aircraft);
}
function struts(){
 return p.legs??=gearLayout().map((part,i)=>({wear:0,compression:0,rate:0,lost:false,tires:Array.from({length:i===1?2:2},()=>({health:1,blown:false}))}));
}
function tireState(){for(const l of struts())l.tires??=Array.from({length:2},()=>({health:1,blown:false}));return p.legs}
function damageTire(legIndex,tireIndex,amount,reason='overload'){
 const leg=tireState()[legIndex],tire=leg?.tires?.[tireIndex];if(!tire||tire.blown||amount<=0)return false;
 tire.health=clamp(tire.health-amount,0,1);
 if(tire.health>.05)return false;
 tire.health=0;tire.blown=true;p.ap=false;
 const part=gearLayout()[legIndex],at=modelWorld(part.point||[part.side,-profile().height,0]);
 for(let i=0;i<5;i++)(p.impactFX??=[]).push({pos:at.slice(),vel:add(mul(p.velocity,.08),[part.side*(i-2),1+i*.25,-1+i*.4]),life:.5+i*.08,max:.5+i*.08,spark:false,rubber:true});
 msg((legIndex===1?'NOSE':legIndex===0?'LEFT':'RIGHT')+' TIRE BLOWOUT — braking and directional control reduced.');
 return true;
}
function groundSurface(){
 const a=airportAt(p.x,p.z,0);let type='grass';
 if(a)type='asphalt';else if(Math.abs(Math.sin(p.x*.0017)+Math.cos(p.z*.0013))<.38)type='dirt';
 const wet=(precip||0)>.18;return {type,wet,key:wet?'wet '+type:type};
}
function groundLevel(){const a=airportAt(p.x,p.z,1);return a?a.elev:terrainHeight(p.x,p.z)}
function gearMesh(contact=false){
 if(!p.legs)return contact?wheelTriangles[aircraft]:aircraftMeshRegistry[aircraft].gear;
 const out=[];
 gearLayout().forEach((part,i)=>{
  const l=p.legs[i];if(l.lost)return;
  const source=contact?part.tris:part.faces;
  if(l.compression<.001){out.push(...source);return}
  for(const f of source)out.push({...f,v:f.v.map(([x,y,z])=>[x,y+l.compression*clamp((part.low+1.2-y)/.85,0,1),z])});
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
 leg.lost=true;leg.wear=1;p.ap=false;
 const faces=part.faces.map(f=>({color:f.color,v:f.v.map(v=>add(modelWorld(v),mul(center,-1)))}));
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
  if(stress>4.2){const tire=stress+(i-1)*(p.tireSlip||0)*.08>5.7?0:1;damageTire(i,tire,clamp((stress-4.2)*.22,0,1),'landing load')}
  if(stress>=(i===1?8.8:9.5)||l.wear>=1)loseLeg(i,p.velocity);
 }
 p.gearWear=Math.max(...legs.map(l=>l.wear));
 return legs.some(l=>l.lost);
}
function suspensionStep(dt){
 if(!p.legs&&!p.ground||floatplane()||p.bellySkid)return;
 const brake=p.brake||keys.wheelBrake||p.reverse,turn=controls.yaw*clamp(p.v/28,0,1);
 let sum=0;
 struts().forEach((l,i)=>{
  if(l.lost)return;
  const surface=p.ground?groundSurface():{type:'asphalt'},rough=surface.type==='grass'?.035:surface.type==='dirt'?.06:0;
  const bump=rough*Math.sin((p.x+p.z)*.16+i*2.1)*clamp(p.v/28,0,1);
  const target=p.ground?clamp(.07+bump+(brake&&p.v>1?(i===1?.08:-.02):0)-(i-1)*turn*.04-(i===1?p.pitch*.015:0),0,.22):0;
  l.rate+=((target-l.compression)*(surface.type==='asphalt'?190:145)-(surface.type==='asphalt'?17:13)*l.rate)*dt;
  l.compression=clamp(l.compression+l.rate*dt,0,.36);
  sum+=l.compression;
 });
 p.gearCompression=sum/3;
 if(p.ground&&!p.deck)p.y=groundLevel()-p.gearCompression;
}
function rollTires(dt,brake){
 // Lateral grip saturates under braking and varies by surface/tire condition.
 const surface=groundSurface(),surfaceGrip=surface.type==='asphalt'?(surface.wet?.58:1):surface.type==='grass'?.42:.31;
 const tires=tireState(),intact=tires.flatMap(l=>l.tires).filter(t=>!t.blown).length/tires.flatMap(l=>l.tires).length;
 const grip=(brake?3.1:5.8)*surfaceGrip*(.38+.62*intact);
 const slip=(p.tireSlip||0)-controls.yaw*Math.min(13,p.v*.25)*dt;
 p.tireSlip=slip-clamp(slip,-grip*dt,grip*dt);
 p.skidding=Math.abs(p.tireSlip)>2;
 const imbalance=(tires[2].tires.filter(t=>t.blown).length-tires[0].tires.filter(t=>t.blown).length)/2;
 p.groundYawRate=mix(p.groundYawRate||0,imbalance*p.v*.16+p.tireSlip*p.v*.006,1-Math.exp(-dt*(surfaceGrip<.5?1.4:3.5)));
 if(p.skidding&&p.v>18){const side=p.tireSlip>0?2:0,which=Math.floor((p.log?.time||0)*7)%2;damageTire(side,which,dt*Math.abs(p.tireSlip)*.006,'skid')}
 if((p.skidding||brake&&p.v>12)&&p.ground){p.markClock=(p.markClock||0)+dt;if(p.markClock>.045){p.markClock=0;addGroundMark('skid',[p.x,p.y+.03,p.z],p.hd,clamp(Math.abs(p.tireSlip)/8+(brake?.25:0),.16,.78));}}
 const rolling=surface.type==='asphalt'?.12:surface.type==='grass'?.78:1.05;
 const braking=brake?(p.skidding?2:3.2)*surfaceGrip*intact:0;
 return rolling+Math.min(1.1,Math.abs(p.tireSlip)*.09)+braking+(p.reverse?1.5:0);
}
function addGroundMark(type,pos,heading,intensity=.4){
 const marks=p.groundMarks??=[];marks.push({type,pos:pos.slice(),heading,intensity,age:0});if(marks.length>180)marks.splice(0,marks.length-180);
}
function updateGroundEffects(dt){for(const m of p.groundMarks||[])m.age+=dt;if(p.groundMarks?.length>180)p.groundMarks.splice(0,p.groundMarks.length-180)}
function drawGroundMarks(){
 for(const m of p.groundMarks||[]){if(Math.hypot(m.pos[0]-cam.x,m.pos[2]-cam.z)>1800)continue;const a=m.heading*rad,r=[Math.cos(a),0,-Math.sin(a)],f=[Math.sin(a),0,Math.cos(a)],w=m.type==='scrape'?.16:.09,l=m.type==='scrape'?.7:.48;
  const color=m.type==='scrape'?'rgba(55,57,58,'+m.intensity*.72+')':'rgba(24,27,29,'+m.intensity*.62+')';poly([add(m.pos,add(mul(r,w),mul(f,l))),add(m.pos,add(mul(r,-w),mul(f,l))),add(m.pos,add(mul(r,-w),mul(f,-l))),add(m.pos,add(mul(r,w),mul(f,-l)))],color)}
}
function touchdownSmoke(){
 for(const [i,part] of gearLayout().entries()){if(struts()[i].lost)continue;const pos=modelWorld(part.point||[part.side,-profile().height,0]);for(let n=0;n<4;n++)(p.impactFX??=[]).push({pos:pos.slice(),vel:add(mul(p.velocity,.08),[part.side*(n-1.5)*.3,.7+n*.18,-.8+n*.3]),life:1.1+n*.12,max:1.1+n*.12,spark:false,tireSmoke:true});}
}
