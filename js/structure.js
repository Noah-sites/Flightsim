'use strict';
function tailSurface(v){
 if(blackbird())return v.every(q=>q[2]<-7)&&v.some(q=>q[1]>2)?'fin':'';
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
 const radius=Math.min(4,Math.max(.2,...pieces.flatMap(f=>f.v.map(v=>Math.hypot(...v)))));
 (p.debris??=[]).push({center,faces:pieces,angle:0,angles:[0,0,0],fragment:true,radius,
  velocity:add(p.velocity,add(drift,kick)),spin:add(omega,mul(kick,.65)),restitution:.18,drag:.32});
}
function controlHealth(kind,side=0){
 if(kind==='aileron')return p.controlHealth[side<0?'aileronLeft':'aileronRight'];
 return p.controlHealth[kind]??1;
}
function damageControl(kind,amount,side=0){
 const key=kind==='aileron'?(side<0?'aileronLeft':'aileronRight'):kind;
 const old=p.controlHealth[key]??1;p.controlHealth[key]=clamp(old-amount,0,1);
 if(amount>0){p.initialGlide=null;p.ap=false}
 if(old>.45&&p.controlHealth[key]<=.45){msg(key.replace(/([A-Z])/g,' $1').toUpperCase()+' DAMAGED — control authority reduced.');}
 return p.controlHealth[key];
}
// Integrity measures the surviving spar. Lost area is accounted for separately.
function wingEfficiency(side){
 const loss=p.wingLoss?.[side<0?0:1]||0;
 return (1-loss)*(.55+.45*p.wingIntegrity[side]);
}
function damageWing(side,amount,reason='stress'){
 if(!side||amount<=0||!wingEfficiency(side))return false;
 const health=p.wingIntegrity[side]=Math.max(0,p.wingIntegrity[side]-amount);
 p.wingDeformation[side]=Math.min(.42,(1-health)*(fighter()?.55:.85));
 p.ap=false;p.initialGlide=null;
 if(health<=.68&&health+amount>.68)msg((side<0?'LEFT':'RIGHT')+' WING DAMAGED — reduce speed and G-load.');
 if(health>.18)return false;
 const {root,span}=wingLimits(),remaining=(p.wingCuts?.[side]??span)-root;
 return shearWing(side,reason,[side*(remaining<(span-root)*.46?root:root+remaining*.44),0,0]);
}
function updateStructuralStress(dt,load,overspeed){
 if(p.ground||p.water||p.crashing||p.broken)return;
 const limit=blackbird()?2.5:fighter()?7.4:concorde()?2.4:floatplane()?3.1:2.7;
 const demand=Math.abs(load)/limit+Math.max(0,overspeed-.02)*2;
 if(demand<.4)return;
 const bias=clamp(p.rollRate*.0015+controls.roll*.1,-.25,.25);
 for(const side of [-1,1]){
  const strength=.43+.57*p.wingIntegrity[side];
  const excess=Math.min(3,demand*(1-side*bias)/strength-1);
  if(excess<=0||!wingEfficiency(side))continue;
  const wear=dt*excess*(.022+.07*(1-strength));
  damageWing(side,wear,'aerodynamic overload');
  if(excess>.35)damageControl('aileron',wear*.6,side);
 }
}
function breakSurface(section,contact){
 if(!section||p.lostTail?.[section])return;
 const faces=aircraftFaces({effects:false}).filter(f=>tailSurface(f.v)===section);
 if(!faces.length)return;
 (p.lostTail??={})[section]=true;
 const side=section==='fin'?0:section==='left'?-1:1;
 const vertices=faces.flatMap(f=>f.v);
 const center=vertices.reduce((a,v)=>add(a,mul(v,1/vertices.length)),[0,0,0]);
 separateSection(faces,center,add(mul(p.right,side*2),mul(p.up,1.2)));
 if(section==='fin')damageControl('rudder',1);else damageControl('elevator',.55,side);
 p.ap=false;p.structuralDamage=clamp(p.structuralDamage+.1,0,1);
 p.pitchRate-=1;p.yawRate+=side*1.5;
 msg('Tail damage · reduced control authority');hitSound();
}
function bentAirframe(faces){
 if(p.lostTail)faces=faces.filter(f=>!p.lostTail[tailSurface(f.v)]);
 const deform=p.wingDeformation;if(!p.dent&&!deform)return faces;
 return faces.map(f=>{
  const wing=!f.station&&wingRegion(f.v),side=wing?Math.sign(f.v.reduce((s,v)=>s+v[0],0)):0,bend=deform?.[side]||0;
  if(!bend&&!p.dent?.point)return f;
  return {...f,v:f.v.map(([x,y,z])=>{
   if(p.dent){
    const [u,v,w]=p.dent.point;
    const depth=p.dent.depth*clamp(1-Math.hypot(x-u,y-v,z-w)/3,0,1);
    x-=Math.sign(u)*depth;y-=Math.sign(v)*depth;z-=Math.sign(w)*depth;
   }
   if(side&&bend){const span=shadowDimensions[aircraft][0],root=fighter()?.8:1.3,t=clamp((Math.abs(x)-root)/(span-root),0,1);y-=bend*t*t*(fighter()?.55:1.35);z-=bend*t*side*.18;}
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
  if(closing>8)breakSurface(hit.section,point);
  else damageControl(hit.section==='fin'?'rudder':'elevator',closing*.09);
  impactResponse(hit,'tail');impactFX(modelWorld(point),p.velocity);return true
 }
 if(hit.gear&&p.gear&&hit.name!=='mountain terrain'){
  const index=Math.abs(point[0])<.55?1:point[0]<0?0:2;
  if(p.legs?.[index]?.lost)return true;
  const incoming=p.velocity.slice();impactResponse(hit,'gear');loseLeg(index,incoming);impactFX(modelWorld(point),incoming);return true
 }
 p.dent={point,depth:clamp(closing*.018,.08,.8)};
 const side=Math.sign(point[0]);if(Math.abs(point[0])>(fighter()?1.2:3.2)){
  damageWing(side,clamp(closing/38,.06,.55),'impact damage');
  damageControl('aileron',clamp(closing/46,.04,.7),side);
 }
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
 const closing=impactContactSpeed(hit);
 if(closing<.05||!wingEfficiency(hit.side))return false;
 const incoming=p.velocity.slice(),count=p.debris?.length||0;
 // Separate before applying the impulse so the fragment inherits its
 // pre-impact momentum; the surviving airframe receives the contact torque.
 if(closing>13)shearWing(hit.side,hit.name,hit.contact);
 else{
  damageControl('aileron',closing*.025,hit.side);
  damageWing(hit.side,clamp(closing/35,.025,.45),'impact overload');
 }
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
