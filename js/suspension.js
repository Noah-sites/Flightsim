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
 return p.legs??=gearLayout().map(()=>({wear:0,compression:0,rate:0,lost:false}));
}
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
  const target=p.ground?clamp(.07+(brake&&p.v>1?(i===1?.08:-.02):0)-(i-1)*turn*.04-(i===1?p.pitch*.015:0),0,.16):0;
  l.rate+=((target-l.compression)*190-17*l.rate)*dt;
  l.compression=clamp(l.compression+l.rate*dt,0,.36);
  sum+=l.compression;
 });
 p.gearCompression=sum/3;
 if(p.ground&&!p.deck)p.y=runwayGround(p).elev-p.gearCompression;
}
function rollTires(dt,brake){
 // Lateral grip saturates under braking. Retain cross-track motion at touchdown.
 const grip=brake?3.1:5.8;
 const slip=(p.tireSlip||0)-controls.yaw*Math.min(13,p.v*.25)*dt;
 p.tireSlip=slip-clamp(slip,-grip*dt,grip*dt);
 p.skidding=Math.abs(p.tireSlip)>2;
 return .12+Math.min(.6,Math.abs(p.tireSlip)*.09)+(brake?(p.skidding?2:3.2):0)+(p.reverse?1.5:0);
}
