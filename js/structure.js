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
 if(!p.dent)return faces;
 return faces.map(f=>{
  if(!f.v.some(v=>Math.hypot(v[0]-p.dent.point[0],v[1]-p.dent.point[1],v[2]-p.dent.point[2])<3))return f;
  return {...f,v:f.v.map(([x,y,z])=>{
   if(p.dent){
    const [u,v,w]=p.dent.point;
    const depth=p.dent.depth*clamp(1-Math.hypot(x-u,y-v,z-w)/3,0,1);
    x-=Math.sign(u)*depth;y-=Math.sign(v)*depth;z-=Math.sign(w)*depth;
   }
   return [x,y,z];
  })};
 });
}
// Impulse per unit mass, with approximate aircraft-specific moments of inertia.
// All normals point away from the contacted surface. No velocity is redirected
// into a surface, and a sliding contact cannot create forward energy.
function impactResponse(hit,kind='body'){
 const v=p.velocity.slice(),surface=hit.surfaceVelocity||[0,0,0],rel=add(v,mul(surface,-1));
 const arm=add(add(mul(p.right,hit.contact[0]),mul(p.up,hit.contact[1])),mul(p.forward,hit.contact[2]));
 const at=add(rel,cross(angularVelocity(),arm));
 let n=unit(hit.normal||mul(p.forward,-1));
 if(!hit.outward&&dot(at,n)>0)n=mul(n,-1);
 const closing=Math.max(0,-dot(at,n)),speed=Math.hypot(...rel);
 if(closing<.05)return {closing,speed,changed:false,normal:n,incoming:v};
 const [span,length]=shadowDimensions[aircraft]||[5,8];
 const inertia=[Math.max(.7,length*.52)**2,Math.max(.7,Math.hypot(length*.43,span*.4))**2,Math.max(.65,span*.48)**2];
 const invI=w=>[p.right,p.up,p.forward].reduce((sum,b,i)=>add(sum,mul(b,dot(w,b)/inertia[i])),[0,0,0]);
 const lever=cross(arm,n),effective=1+dot(lever,invI(lever));
 const coupling=kind==='wing'?.58:kind==='tail'?.68:kind==='gear'?.75:1;
 const restitution=kind==='body'?.22:kind==='gear'?.25:.16;
 const rigidImpulse=(1+restitution)*closing/effective*coupling;
 // For a surviving fuselage scrape, prevent the center of mass from
 // continuing into a wall even when some of the impulse becomes rotation.
 const separation=kind==='body'?Math.max(0,-dot(rel,n))*1.08:0;
 const normalImpulse=Math.min(Math.max(rigidImpulse,separation),speed*(kind==='body'?1.25:.85)+2);
 const tangent=add(at,mul(n,-dot(at,n))),tangentSpeed=Math.hypot(...tangent);
 const friction=Math.min(tangentSpeed*.15,normalImpulse*(kind==='body'?.25:.16));
 const impulse=add(mul(n,normalImpulse),tangentSpeed>.001?mul(tangent,-friction/tangentSpeed):[0,0,0]);
 let out=add(rel,impulse);const newSpeed=Math.hypot(...out);
 if(newSpeed>speed+.01)out=mul(out,speed/newSpeed);
 p.velocity=add(out,surface);
 const torque=invI(cross(arm,impulse)),limit=fighter()?95:65;
 p.pitchRate=clamp((p.pitchRate||0)-dot(torque,p.right)/rad,-limit,limit);
 p.yawRate=clamp((p.yawRate||0)+dot(torque,p.up)/rad,-limit,limit);
 p.rollRate=clamp((p.rollRate||0)-dot(torque,p.forward)/rad,-limit,limit);
 p.vy=p.velocity[1];if(p.wind&&!p.ground)relativeFlow();else{p.v=Math.hypot(...p.velocity);p.travel=p.v>.01?unit(p.velocity):p.forward.slice()}
 p.ap=false;p.initialGlide=null;p.rotationAssist=0;
 // Ground motion uses a separate tire solver. Carry the post-impact lateral
 // component into it rather than silently resetting velocity next tick.
 if(p.ground&&!p.deck){p.tireSlip=dot(p.velocity,p.right);p.v=Math.max(0,dot(p.velocity,p.forward));if(p.velocity[1]>1.4){p.ground=false;p.touch=false;p.groundAirport=null;p.y+=.12}}
 return {closing,speed,changed:true,normal:n,incoming:v};
}
function impactContactSpeed(hit){
 const arm=add(add(mul(p.right,hit.contact[0]),mul(p.up,hit.contact[1])),mul(p.forward,hit.contact[2]));
 const relative=add(add(p.velocity,mul(hit.surfaceVelocity||[0,0,0],-1)),cross(angularVelocity(),arm));
 const projection=dot(relative,unit(hit.normal||mul(p.forward,-1)));
 return hit.outward?Math.max(0,-projection):Math.abs(projection);
}
function localImpact(hit){
 const point=hit.contact,closing=impactContactSpeed(hit),speed=Math.hypot(...p.velocity);
 if(closing<.05)return true;
 if(hit.section){
  if(p.lostTail?.[hit.section])return true;
  impactResponse(hit,'tail');breakSurface(hit.section,point);impactFX(modelWorld(point),p.velocity);return true
 }
 if(hit.gear&&p.gear&&hit.name!=='mountain terrain'){
  const index=Math.abs(point[0])<.55?1:point[0]<0?0:2;
  if(p.legs?.[index]?.lost)return true;
  const incoming=p.velocity.slice();impactResponse(hit,'gear');loseLeg(index,incoming);impactFX(modelWorld(point),incoming);return true
 }
 p.dent={point,depth:clamp(closing*.018,.08,.8)};
 const engine=engineContact(point);
 // Fast, shallow scrapes can survive: normal speed, not total speed, is
 // decisive. Direct collisions still trigger the original crash system.
 if(closing<5||closing<7&&closing<speed*.075||speed<12||engine&&speed<20){
  const response=impactResponse(hit);
  p.structuralDamage=clamp(p.structuralDamage+closing*.008,0,1);
  if(p.ground){p.th=p.engine=0;$('throttle').value=0}
  impactFX(modelWorld(point),response.incoming);msg('GLANCING IMPACT — aircraft deflected.');return true
 }
 return false;
}
function wingImpact(hit){
 if(impactContactSpeed(hit)<.05)return false;
 const incoming=p.velocity.slice(),count=p.debris?.length||0;
 // Separate before applying the impulse so the fragment inherits its
 // pre-impact momentum; the surviving airframe receives the contact torque.
 const fractured=shearWing(hit.side,hit.name,hit.contact);
 if(!fractured)return false;
 const response=impactResponse(hit,'wing');
 if((p.debris?.length||0)>count&&response.changed){
  const d=p.debris.at(-1),n=response.normal,relative=add(d.velocity,mul(hit.surfaceVelocity||[0,0,0],-1)),vn=dot(relative,n);
  if(vn<0)d.velocity=add(d.velocity,mul(n,-vn*1.15));
 }
 impactFX(modelWorld(hit.contact),incoming);return true
}
function collisionCrash(hit){
 const incoming=p.velocity.slice(),severity={speed:Math.hypot(...incoming),vertical:Math.abs(incoming[1])};
 const response=impactResponse(hit,'body');
 crash(hit.name,response.changed?{...severity,impulse:true}:null);
}
