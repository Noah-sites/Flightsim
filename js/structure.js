'use strict';
function tailSurface(v){
 const aft=floatplane()?-2.7:concorde()?-13:hornet()?-4.7:fighter()?-3:-10;
 if(!v.every(q=>q[2]<aft))return '';
 const tip=floatplane()?1.25:fighter()?2.1:3;
 if(v.some(q=>q[1]>(floatplane()?1:2)))return 'fin';
 if(!concorde()&&v.some(q=>Math.abs(q[0])>tip)&&v.every(q=>q[1]>-.4))
  return v.reduce((s,q)=>s+q[0],0)>0?'right':'left';
 return '';
}
function angularVelocity(){
 return add(mul(p.right,-p.pitchRate*rad),add(mul(p.up,p.yawRate*rad),mul(p.forward,-p.rollRate*rad)));
}
function separateSection(faces,local,kick){
 if(!faces.length)return;
 const center=modelWorld(local),omega=angularVelocity();
 const drift=cross(omega,add(center,mul([p.x,p.y+profile().height,p.z],-1)));
 const pieces=faces.map(f=>({color:f.color,v:f.v.map(v=>add(modelWorld(v),mul(center,-1)))}));
 (p.debris??=[]).push({center,faces:pieces,angle:0,angles:[0,0,0],fragment:true,radius:1.2,
  velocity:add(p.velocity,add(drift,kick)),spin:add(omega,mul(kick,.65))});
}
function breakSurface(section,contact){
 if(!section||p.lostTail?.[section])return;
 const faces=aircraftFaces({effects:false}).filter(f=>tailSurface(f.v)===section);
 if(!faces.length)return;
 (p.lostTail??={})[section]=true;
 const side=section==='fin'?0:section==='left'?-1:1;
 separateSection(faces,contact,add(mul(p.right,side*2),mul(p.up,1.2)));
 p.ap=false;p.structuralDamage=clamp(p.structuralDamage+.1,0,1);
 p.pitchRate-=1;p.yawRate+=side*1.5;
 msg('Tail damage · reduced control authority');hitSound();
}
function bentAirframe(faces){
 if(p.lostTail)faces=faces.filter(f=>!p.lostTail[tailSurface(f.v)]);
 if(!p.wingCuts&&!p.dent)return faces;
 return faces.map(f=>{
  const side=Math.sign(f.v[0][0]),cut=p.wingCuts?.[side];
  if(!p.dent&&(!cut||!wingRegion(f.v)))return f;
  return {...f,v:f.v.map(([x,y,z])=>{
   if(cut&&wingRegion(f.v))y+=Math.max(0,Math.abs(x)-cut+1.3)**2*.13;
   if(p.dent){
    const [u,v,w]=p.dent.point;
    const depth=p.dent.depth*clamp(1-Math.hypot(x-u,y-v,z-w)/3,0,1);
    x-=Math.sign(u)*depth;y-=Math.sign(v)*depth;z-=Math.sign(w)*depth;
   }
   return [x,y,z];
  })};
 });
}
function localImpact(hit){
 const point=hit.contact;
 if(hit.section){breakSurface(hit.section,point);return true}
 if(hit.gear&&p.gear&&hit.name!=='mountain terrain'){
  loseLeg(Math.abs(point[0])<.55?1:point[0]<0?0:2,p.velocity);
  hitSound();return true;
 }
 const normal=hit.normal;
 const closing=Math.abs(dot(p.velocity,normal));
 p.dent={point,depth:clamp(closing*.018,.08,.8)};
 const engine=engineContact(point);
 if((closing<5&&p.v<32)||p.v<12||engine&&p.v<20){
  const sign=dot(p.velocity,normal)>0?-1:1;
  p.velocity=add(mul(p.velocity,.84),mul(normal,sign*closing*.94));
  p.v=Math.hypot(...p.velocity);p.travel=p.v>.01?unit(p.velocity):p.forward.slice();
  if(p.ground){p.th=p.engine=p.v=0;p.velocity=[0,0,0];$('throttle').value=0}
  p.structuralDamage=clamp(p.structuralDamage+closing*.008,0,1);
  p.ap=false;impactFX(modelWorld(point),p.velocity);
  msg('Glancing impact · inspect aircraft');return true;
 }
 return false;
}
