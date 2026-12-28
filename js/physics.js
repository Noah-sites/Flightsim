'use strict';
// Flightsim — physics
// ISA atmosphere and subsonic pitot relation; speed in m/s internally.
const KT=1.943844,A0=340.294;
const AIRLINER_TAKEOFF_THRUST=3.8;
function airData(h,v){
 h=clamp(h,0,blackbird()?32000:20000);const T=288.15-.0065*Math.min(h,11000);
 const pressure=Math.pow(T/288.15,5.25588)*Math.exp(-Math.max(0,h-11000)/6341.6);
 const sound=A0*Math.sqrt(T/288.15),mach=v/sound;
 const VMO=profile().vmo/KT,MMO=profile().mmo;const qc=pressure*(Math.pow(1+.2*mach*mach,3.5)-1);
 const ias=A0*Math.sqrt(5*(Math.pow(1+qc,2/7)-1));
 const limitQC=Math.pow(1+.2*Math.pow(VMO/A0,2),3.5)-1;
 const maxMachCAS=Math.sqrt(5*(Math.pow(1+limitQC/pressure,2/7)-1));
 return {ias,mach,density:pressure*288.15/T,maxTAS:sound*Math.min(MMO,maxMachCAS)};
}
// Calibrated clean drag polar: peak L/D approximately 17 (737), 9 (F-16).
function aeroPolar(){return blackbird()?{cd0:.012,k:.16,cl0:.12,slope:3.4,area:167,mass:55000,span:16.9}:hornet()?{cd0:.032,k:.105,cl0:.18,slope:4.5,area:46.5,mass:18500,span:13.6}:floatplane()?{cd0:.043,k:.065,cl0:.30,slope:4.8,area:23.2,mass:2000,span:14.6}:concorde()?{cd0:.014,k:.13,cl0:.12,slope:3.1,area:358.25,mass:135000,span:25.6}:fighter()?{cd0:.028,k:.11,cl0:.10,slope:4.1,area:27.87,mass:12000,span:9.96}:{cd0:.019,k:.0455,cl0:.24,slope:5.2,area:124.6,mass:65000,span:35.8}}
function liftCoefficient(alpha,polar,stall=0){
 const cl0=blackbird()||concorde()?polar.cl0:polar.cl0+p.flaps*(floatplane()?.015:hornet()?.012:fighter()?0:.018);
 const raw=clamp(cl0+polar.slope*alpha*rad,fighter()?-1.4:-1.1,fighter()?1.65:1.65+p.flaps*.025);
 const {critical,postStall}=flightTuning();
 return raw*(1-.72*stall)*(1-clamp((Math.abs(alpha)-critical)/32,0,1)*(1-postStall));
}
function liftEfficiency(wingHealth){
 return (p.spoilers?.65:1)*(1-.35*(p.structuralDamage||0))*wingHealth;
}
function takeoffAligned(){
 const ops=p.airportOps;
 return !ops||ops.stage==='lineup'&&airportOpsOnRunway(ops.map.runway)&&Math.abs(headingError(ops.map.runway.hd,p.hd))<12;
}
function groundAirflow(){
 const horizontal=groundVelocity(),wind=p.wind||[0,0,0];
 return [horizontal[0]-wind[0],0,horizontal[2]-wind[2]];
}
function takeoffRotation(){
 const flow=groundAirflow();
 const speed=Math.hypot(...flow),air=airData(p.y,speed),density=1.225*air.density;
 const q=.5*density*speed*speed;
 const polar=aeroPolar(),efficiency=liftEfficiency((wingEfficiency(-1)+wingEfficiency(1))*.5);
 const liftPerPressure=polar.area/polar.mass*efficiency;
 const referencePitch=aircraft==='737'?10:11;
 const rotationLift=liftCoefficient(referencePitch,polar)*liftPerPressure;
 const elevator=controlHealth('elevator')*(1-.36*((p.lostTail?.left?1:0)+(p.lostTail?.right?1:0)));
 // Dynamic pressure must also let the elevator overcome the nose gear load.
 const elevatorQ=.5*1.225*(profile().rotation*.84)**2/Math.max(.01,elevator);
 const targetQ=Math.max(elevatorQ,.93*9.81/Math.max(.001,rotationLift));
 const forwardFlow=dot(flow,p.forward),upFlow=-dot(flow,p.up);
 const alpha=Math.atan2(upFlow,forwardFlow)/rad;
 const liftUp=speed>.01?unit(add(p.up,mul(flow,upFlow/(speed*speed))))[1]:1;
 return {
  ready:q>=targetQ&&forwardFlow>0&&elevator>.05,
  speed:airData(p.y,Math.sqrt(2*targetQ/density)).ias*KT,
  lift:q*liftCoefficient(alpha,polar)*liftPerPressure*liftUp
 };
}
const tuningByType={
 sr71:{critical:23,postStall:.42,wingDrop:18,spin:42,yawSpin:20,pitchI:2.7,rollI:2.6,yawI:3.2,stability:.65,rudder:.65},
 hornet:{critical:27,postStall:.48,wingDrop:30,spin:88,yawSpin:40,pitchI:1.25,rollI:.72,yawI:1.28,stability:.72,rudder:1.08},
 beaver:{critical:17,postStall:.34,wingDrop:24,spin:58,yawSpin:24,pitchI:1.9,rollI:1.65,yawI:2.35,stability:.92,rudder:.92},
 concorde:{critical:25,postStall:.58,wingDrop:17,spin:42,yawSpin:18,pitchI:2.4,rollI:2.9,yawI:3.6,stability:.54,rudder:.60},
 f16:{critical:29,postStall:.52,wingDrop:35,spin:96,yawSpin:43,pitchI:1.08,rollI:.62,yawI:1.16,stability:.67,rudder:1.12},
 737:{critical:16,postStall:.30,wingDrop:22,spin:62,yawSpin:26,pitchI:2.5,rollI:2.2,yawI:3.1,stability:.88,rudder:.82}
};
function flightTuning(){return tuningByType[aircraft]}
// Angular acceleration with aircraft-specific response and aerodynamic damping.
// Solve steady descending flight in the same force model used by update().
function trimLandingApproach(pathAngle=3){
 const polar=aeroPolar(),gamma=-pathAngle*rad,air=airData(p.y,p.v),q=.5*1.225*air.density*p.v*p.v*polar.area/polar.mass;
 const cl0=blackbird()?.12:floatplane()?.30+p.flaps*.015:concorde()?.12:hornet()?.18+p.flaps*.012:fighter()?.10:.24+p.flaps*.018;
 const ge=1-.55/(1+Math.pow(16*Math.max(0,p.y)/polar.span,2));
 const dragFor=cl=>q*(polar.cd0+polar.k*cl*cl*ge+.012*p.flaps/10+(p.gear?.025:0)+((fighter()||concorde()||blackbird())?.035*Math.exp(-Math.pow((air.mach-1.05)/.24,2)):0));
 const clFor=a=>clamp(cl0+polar.slope*a,-1.1,fighter()?1.65:1.65+p.flaps*.025);
 const thrustFor=a=>(dragFor(clFor(a))+9.81*Math.sin(gamma))/Math.cos(a);
 let lo=0,hi=18*rad;
 for(let i=0;i<36;i++){const a=(lo+hi)/2;if(q*clFor(a)+thrustFor(a)*Math.sin(a)<9.81*Math.cos(gamma))lo=a;else hi=a}
 const alpha=(lo+hi)/2,thrustMax=blackbird()?5.5*Math.pow(air.density,.32):floatplane()?3.6*Math.pow(air.density,.55):concorde()?5.8*Math.pow(air.density,.32):fighter()?(hornet()?6.5:7.2)*Math.pow(air.density,.32):3.8*Math.pow(air.density,.35);
 const hd=p.hd*rad;
 orient(p.hd,(gamma+alpha)/rad);p.travel=[Math.sin(hd)*Math.cos(gamma),Math.sin(gamma),Math.cos(hd)*Math.cos(gamma)];p.velocity=mul(p.travel,p.v);p.vy=p.velocity[1];p.th=p.engine=clamp(thrustFor(alpha)/thrustMax,0,1);p.aoa=alpha/rad;p.approachPitch=p.pitch;p.g=q*clFor(alpha)/9.81;
}
// Gentle landing-start assist: a shallow glide transitions to the normal
// approach over ten seconds. No position teleport or collision override.
function startLandingGlide(){
 const speed=p.v,duration=10,initialAngle=.65;
 // Compensate for the shallower first few seconds so the approach still
 // intersects approximately the same touchdown area.
 p.y-=speed*duration*(Math.sin(3*rad)-Math.sin(initialAngle*rad))*.5;
 trimLandingApproach(initialAngle);
 const pitch0=p.pitch,throttle0=p.th;
 const saved={velocity:p.velocity.slice(),travel:p.travel.slice(),vy:p.vy,aoa:p.aoa,g:p.g};
 trimLandingApproach(3);
 const pitch3=p.pitch,throttle3=p.th;
 orient(p.hd,pitch0);Object.assign(p,saved);p.th=p.engine=throttle0;
 p.approachPitch=pitch3;
 p.initialGlide={time:0,duration,speed,pitch0,pitch3,throttle0,throttle3,command:throttle0,gear:p.gear,flaps:p.flaps,angle:initialAngle};
}
function updateInitialGlide(dt,pc,rc,yc,power,gp){
 const g=p.initialGlide;if(!g)return;
 if(Math.abs(pc)+Math.abs(rc)+Math.abs(yc)>.055||Math.abs(power)>.055||Math.abs(p.th-g.command)>.012||p.gear!==g.gear||p.flaps!==g.flaps||p.brake||gp.brake||controlHeld('wheelBrake')||p.spoilers||p.ap||p.ground||p.water||p.engineOut||p.structuralDamage>.01||p.wingCuts||axis('trimUp','trimDown')){
  p.initialGlide=null;return;
 }
 g.time=Math.min(g.duration,g.time+dt);
 const t=g.time/g.duration,s=t*t*(3-2*t);
 g.angle=mix(.65,3,s);
 const pitch=mix(g.pitch0,g.pitch3,s);
 rotateLocal(clamp((pitch-p.pitch)*3,-4,4)*dt,0,0);
 p.th=g.command=mix(g.throttle0,g.throttle3,s);
}
function initialGlideForce(dt){
 const g=p.initialGlide;if(!g)return;
 const desired=-g.speed*Math.sin(g.angle*rad);
 // A bounded acceleration assist counteracts transient sink, without
 // overriding lateral motion, player inputs, or collision handling.
 p.velocity[1]+=clamp((desired-p.velocity[1])*2.5,-2.2,2.2)*dt;
 if(g.time>=g.duration){p.initialGlide=null;}
}
// The 737 profile gives full manual rates in deg/s. Keep the existing
// input filter and integrate body rates, including a smooth roll-out.
// Only pilot commands are scaled. The aircraft can still stall or tumble.
function airlinerPitch(input,ias,approachBlend){
 const speedFraction=clamp(ias/profile().rotation,0,1);
 if(p.ground)return input*3.6*speedFraction*speedFraction;
 // At higher TAS the same pitch rate would demand more normal acceleration.
 // This is a handling cue, not a hard limit on the simulated G load.
 const limit=Math.min(profile().pitch,1.5*9.81/(Math.max(55,p.v)*rad));
 // Keep small flare corrections effective at approach speeds. Blend back
 // to the clean response between 150 and 180 KIAS even with flaps out.
 // This curve stays increasing across the entire stick travel.
 const flap=clamp(p.flaps/20,0,1)*approachBlend;
 const remaining=1-Math.abs(input);
 const shaped=input*(1+2.5*flap*remaining*remaining);
 return shaped*speedFraction*limit*(input<0 ? .68 : 1);
}
function angularStep(rate,target,dt,axis,authority,damping=1){
 const t=flightTuning(),inertia=axis==='pitch'?t.pitchI:axis==='roll'?t.rollI:t.yawI;
 const slowing=rate*(target-rate)<0;
 const response=clamp(authority,.15,1.35)/inertia*(slowing?damping:1);
 return rate+clamp((target-rate)*response*3,-180,180)*dt;
}
function update(dt,framePad){
 if(!paused&&!p.ended)advanceNaval(dt);p.gearGroundResponse=false;p.tailContact=false;
 if(rocket()){updateRocket(dt,framePad);return}
 updateWeather(dt);suspensionStep(dt);updateDebris(dt);updateWaterFX(dt);updateDamageEffects(dt);if(p.bellySkid){if(!paused&&!p.ended)updateBellySlide(dt,framePad);return}if(p.water){updateWaterMotion(dt,framePad);return}if(p.crashing){updateWreck(dt);return}if(p.deck){updateCarrierDeck(dt,framePad);return}
 const gp=framePad||gamepad();
 if(paused||p.ended)return;
 if(updateAirportPushback(dt))return;
 if(!p.ground)relativeFlow();
 const pc=strongest(axis('pitchUp','pitchDown')+axis('up','down'),mouseMode?mouseY:0,gp.pitch);
 const rc=strongest(axis('rollRight','rollLeft')+axis('right','left'),mouseMode?mouseX:0,gp.roll);
 const yc=strongest(axis('yawRight','yawLeft'),gp.yaw);
 const rise=1-Math.exp(-dt*4.2),fall=1-Math.exp(-dt*6);
 const smooth=(current,target)=>mix(current,target,Math.abs(target)>Math.abs(current)?rise:fall);
 controls.pitch=smooth(controls.pitch,clamp(pc,-1,1));
 controls.roll=smooth(controls.roll,clamp(rc,-1,1));
 controls.yaw=smooth(controls.yaw,clamp(yc,-1,1));
 if(Math.abs(pc)+Math.abs(rc)+Math.abs(yc)>.08)p.ap=false;
 const power=airportOpsPowerLocked()?0:strongest(axis('throttleUp','throttleDown'),gp.throttle);
 updateInitialGlide(dt,pc,rc,yc,power,gp);
 if(power){adjustThrottle(power*dt*.28);if(p.th>0)p.reverse=false}
 p.trim=clamp(p.trim+axis('trimUp','trimDown')*dt*1.3,-5,5);
 const brake=p.brake||controlHeld('wheelBrake')||gp.brake;
 const wheels=p.ground?groundSurface():null;
 const previousHeading=p.hd,previousPitch=p.pitch,previousSpeed=groundRollSpeed();
 const departureRoll=p.ground&&p.gear&&!p.touch&&(!hornet()||hornetCanFly())&&!brake&&!p.reverse&&previousSpeed>=0&&takeoffAligned();
 let groundTurn=0,rotating=false;
 if(!p.ground){p.reverse=false;p.backupSpeed=0}
 p.engine=mix(p.engine,p.th,1-Math.exp(-dt/1.3));
 const engineFactor=(1-(p.engineDamage||0));
 const effectivePower=p.engine*engineFactor;
 if(p.ap&&(Math.abs(power)>.05||axis('trimUp','trimDown')||p.spoilers||p.brake))p.ap=false;
 const air=airData(p.y,p.v),ias=air.ias;
 if(p.ap&&guideFlight(dt)){
  rotateLocal(p.pitchRate*dt,p.rollRate*dt,p.yawRate*dt);
 }else{
  const stallAuthority=1-.65*p.stallLevel;
  const authority=clamp(air.ias/65,.15,1.35)*stallAuthority;
  const polar=aeroPolar();
  const glideAlpha=(Math.sqrt(polar.cd0/polar.k)-polar.cl0)/polar.slope/rad;
  const currentAlpha=Math.atan2(-dot(p.travel||p.forward,p.up),dot(p.travel||p.forward,p.forward))/rad;
  const glideWeight=!p.ground&&!(p.approachPitch!=null&&p.flaps>0&&(p.gear||floatplane())&&p.engine>.06&&!p.engineOut)?clamp((.35-effectivePower)/.3,0,1)*clamp(1-Math.abs(controls.pitch)*3,0,1)*(1-p.stallLevel)*(1-p.departure):0;
  const stabilityPitch=clamp((glideAlpha+p.trim*.6-currentAlpha)*1.4,-12,12)*glideWeight;
  const elevator=controlHealth('elevator'),ailerons=(controlHealth('aileron',-1)+controlHealth('aileron',1))*.5;
  const is737=aircraft==='737';
  const approachBlend=is737?clamp((180-ias*KT)/30,0,1):0;
  const tailFactor=1-.36*((p.lostTail?.left?1:0)+(p.lostTail?.right?1:0));
  const stallFactor=controls.pitch>0?1-clamp(p.stallLevel*2,0,.98):1;
  const pitchCommand=is737
   ? airlinerPitch(controls.pitch,ias,approachBlend)*elevator*tailFactor*settings.pitch*stallAuthority
   : controls.pitch*elevator*tailFactor*profile().pitch*settings.pitch*authority;
  const pitchTarget=stabilityPitch+pitchCommand*stallFactor+p.trim*.32*(1-p.stallLevel);
  const rollAuthority=is737?authority/1.35:authority;
  const rollTarget=controls.roll*ailerons*(1-.62*Math.max(...(p.wingLoss||[0])))*profile().roll*settings.roll*rollAuthority;
  const gRate=fighter()?8*9.81/Math.max(55,p.v)/rad:Infinity;
  const limited=clamp(pitchTarget,-gRate*.5,gRate);
  // Reduce carry-over on release or reversal without slowing initial response.
  const pitchDamping=is737?1+.6*(1-approachBlend):1;
  p.pitchRate=angularStep(p.pitchRate,limited,dt,'pitch',authority,pitchDamping);
  p.rollRate=angularStep(p.rollRate,rollTarget,dt,'roll',authority,is737?1.8:1);
  if(p.ground){
   const wheelTurn=nosewheelSteering(dt,yc,wheels);
   groundTurn=(engineYaw(ias)*clamp(p.v/50,0,1)+(p.groundYawRate||0)*clamp(p.v/3,0,1)+wheelTurn)*dt;
   rotating=departureRoll&&takeoffRotation().ready;
   const change=rotating?clamp(p.pitchRate,-5,is737?4:7)*dt:-p.pitch*(1-Math.exp(-dt*5));
   const groundPitch=clamp(p.pitch+change,0,12);
   orient(p.hd+groundTurn,groundPitch);
   p.y+=mainGearRise(groundPitch)-mainGearRise(previousPitch);
   p.pitchRate=rotating&&groundPitch<12?(groundPitch-previousPitch)/dt:0;
   p.rollRate=0;
  }else{
   // Rudder authority is limited by lateral acceleration and falls with speed.
   const yawLimit=(fighter()?1.5:.35)*9.81/Math.max(35,p.v)/rad;
   // Weathercock stability aligns the nose with airflow in normal flight.
   // Fade assistance in stalls so deliberate spins and damage remain possible.
   const slipAngle=Math.atan2(dot(p.travel||p.forward,p.right),dot(p.travel||p.forward,p.forward))/rad;
   const coordination=(1-p.stallLevel)*(1-p.departure)*(1-.55*Math.abs(controls.yaw))*(p.wingCuts?0:1)*flightTuning().stability;
   const yawTarget=controls.yaw*controlHealth('rudder')*(p.lostTail?.fin?.24:1)*settings.yaw*profile().yaw*authority*flightTuning().rudder+engineYaw(ias)+clamp(slipAngle*(fighter()?.035:.025),-.6,.6)*coordination*(1-Math.min(1,Math.abs(controls.yaw)*4));
   const rudderGoal=clamp(yawTarget,-yawLimit-12*coordination,yawLimit+12*coordination);
   p.yawRate=fighter()?angularStep(p.yawRate||0,rudderGoal,dt,'yaw',authority):mix(p.yawRate||0,rudderGoal,1-Math.exp(-dt*5));
   const asymmetry=wingEfficiency(-1)-wingEfficiency(1);
   const pressure=clamp(p.v/profile().free,.15,1.5);
   p.yawRate+=asymmetry*pressure*6*dt;
   p.rollRate=clamp(p.rollRate+asymmetry*clamp(p.g,-2,3)*pressure*95*dt,-260,260);
   rotateLocal(p.pitchRate*dt,p.rollRate*dt,p.yawRate*dt);
  }
 }
 const stallSpeed=p.flaps>0?profile().stallDirty:profile().stallClean;
 if(p.ground){p.travel=p.forward.slice();p.stallLevel=0;p.departure=0;p.aoa=0;p.slip=0}
 else{
  const travel=p.travel||p.forward;
  p.aoa=Math.atan2(-dot(travel,p.up),dot(travel,p.forward))/rad;
  p.slip=Math.asin(clamp(dot(travel,p.right),-1,1))/rad;
  const tuning=flightTuning(),critical=tuning.critical;
  const low=clamp((stallSpeed-ias)/(stallSpeed*.35),0,1);
  const alpha=clamp((Math.abs(p.aoa)-critical)/18,0,1);
  const demand=Math.max(low*.65,alpha,low*clamp(Math.abs(p.aoa)/critical,0,1)),old=p.stallLevel;
  p.stallLevel=mix(old,demand,1-Math.exp(-dt*(demand>old?2.6:1.8)));
  if(old<.18&&p.stallLevel>=.18){p.stallSide=Math.sign(p.slip||controls.yaw||controls.roll||Math.sin(p.x+p.z))||1;p.ap=false;msg('STALL — reduce angle of attack, add power and oppose spin with rudder.')}
  if(old>=.18&&p.stallLevel<.18)msg('Stall recovering — regain airspeed before pulling up.');
  p.stallPhase+=dt*19;
  const severity=p.stallLevel;
  const deliberate=controls.pitch>.45&&Math.abs(controls.yaw)>.45&&Math.abs(controls.roll)>.35;
  if(deliberate&&p.departure<.2)p.stallSide=Math.sign(controls.yaw);
  const opposite=clamp(-controls.yaw*p.stallSide,0,1),unload=clamp(-controls.pitch,0,1),neutralRoll=1-clamp(Math.abs(controls.roll),0,1);
  const recovery=clamp(opposite*.62+unload*.30+neutralRoll*.08,0,1);
  // Departure requires asymmetric airflow or sustained aggressive controls.
  const asymmetric=Math.max(Math.abs(p.slip)/35,Math.abs(controls.yaw)*.8,Math.abs(controls.roll)*.65);
  const extreme=clamp((Math.abs(p.aoa)-critical-18)/45,0,1);
  const trigger=severity*clamp(asymmetric+extreme*.55,0,1);
  const forced=deliberate&&(severity>.18||ias<stallSpeed*1.15||Math.abs(p.aoa)>critical);
  const heldSpin=p.departure>.45&&severity>.22&&recovery<.25&&controls.pitch>-.35;
  const departTarget=forced?1:heldSpin?Math.max(.65,trigger):trigger>.48?trigger:0;
  p.departure=mix(p.departure,departTarget,1-Math.exp(-dt*(departTarget>p.departure?3:1.1+recovery*3)));
  const spin=clamp((p.departure-.18)/.65,0,1);
  if(spin>.55&&deliberate&&!p.spinWarned){p.spinWarned=true;msg('DEEP STALL — release controls and apply opposite rudder to recover.');}if(spin<.2)p.spinWarned=false;
  // Align in both local axes, including when inverted or flying tail-first.
  const target=unit(add(travel,mul(p.up,Math.tan((fighter()?5:3)*rad))));
  const pitchError=Math.atan2(dot(target,p.up),dot(target,p.forward))/rad;
  const yawError=Math.atan2(dot(target,p.right),dot(target,p.forward))/rad;
  const stability=clamp(ias/stallSpeed,.35,2);
  const restore=severity*(1-.75*spin)*stability;
  const nose=clamp(pitchError*3.4,-120,120)*restore;
  const yawAlign=clamp(yawError*.08,-3,3)*restore*p.stallLevel*(1-Math.min(1,Math.abs(controls.yaw)*4));
  const buffet=Math.sin(p.stallPhase)*severity*3;
  const rollDamp=-p.rollRate*severity*.65;
  const wingDrop=p.stallSide*severity*(1-spin)*clamp(asymmetric,.12,1)*tuning.wingDrop;
  const uprightBreak=low*(1-spin)*clamp((p.pitch+10)/30,0,1)*clamp(p.up[1],0,1)*45;
  if(severity>.35&&p.pitchRate>0&&p.aoa>0)p.pitchRate*=Math.exp(-dt*10);
  rotateLocal((nose-uprightBreak+buffet-unload*spin*18)*dt,(rollDamp+wingDrop+p.stallSide*spin*tuning.spin*(1-.88*recovery)+buffet)*dt,(yawAlign+p.stallSide*spin*tuning.yawSpin*(1-recovery))*dt);

 }
 const induced=1.7*Math.pow(67/Math.max(45,ias),2)*(p.ground?clamp(ias/70,0,1):1);
 const parasitic=.00033*ias*ias;
 const config=.00030*ias*ias*(p.flaps/20+(p.gear?.5:0)+(p.spoilers?1.35:0));
 const thrust=effectivePower*10.8*Math.pow(air.density,.35);
 const rolling=p.ground?rollTires(dt,brake,wheels):0;
 let acc=.25*(thrust-parasitic-induced-config)-rolling;
 if(aircraft==='737'&&p.ground&&!p.touch&&!p.reverse){
  // Blend from the taxi throttle response into the airborne engine model.
  acc+=(AIRLINER_TAKEOFF_THRUST-2.7)*effectivePower*Math.pow(air.density,.35)*terrainSmooth((p.engine-.5)/.5);
 }
 if(fighter()){
  const ab=p.ab?clamp((p.engine-.85)/.15,0,1):0;
  const jetThrust=(effectivePower*(hornet()?6.5:7.2)+ab*(hornet()?4.6:5.8)*engineFactor)*Math.pow(air.density,.32);
  const jetDrag=.000019*ias*ias+.65*Math.pow(70/Math.max(50,ias),2)+1.7*Math.exp(-Math.pow((air.mach-1.05)/.24,2));
  const extra=.000045*ias*ias*(p.flaps/20+(p.gear?.7:0)+(p.spoilers?1.5:0));
  acc=jetThrust-jetDrag-extra-rolling;
  if(p.ground)p.g=1;
 }

 // Gameplay envelope: respect both the low-altitude CAS and high-altitude Mach limits.
 if(blackbird()&&p.ground)acc=(effectivePower*5.5+(p.ab?clamp((p.engine-.85)/.15,0,1)*4*engineFactor:0))-.00004*ias*ias-rolling;
 if(concorde()&&p.ground)acc=effectivePower*5.8-.000035*ias*ias-rolling;
 if(p.ground){
  updateTaxiRoll(dt,wheels,brake,acc,hornet()&&!hornetCanFly()?12:air.maxTAS);
  p.velocity=groundArcVelocity(dt,previousHeading,previousPitch,groundTurn,(previousSpeed+groundRollSpeed())/2);
 }
 else{
  // Specific forces (N/kg): lift perpendicular to airflow, thrust along nose,
  // drag opposite velocity and gravity fixed in world coordinates.
  const flow=p.travel;
  const rho=1.225*air.density,q=.5*rho*p.v*p.v;
  const polar=aeroPolar(),wingArea=polar.area,mass=polar.mass;
  const cl=liftCoefficient(p.aoa,polar,p.stallLevel);
  const liftDir=add(p.up,mul(flow,-dot(p.up,flow)));
  const wingHealth=(wingEfficiency(-1)+wingEfficiency(1))*.5;
  const lift=Math.min(fighter()?9*9.81:3.5*9.81,Math.max(-3*9.81,q*wingArea/mass*cl))*liftEfficiency(wingHealth);
  const liftForce=Math.hypot(...liftDir)>.001?mul(unit(liftDir),lift):[0,0,0];
  const thrustAcc=blackbird()?(effectivePower*5.5+(p.ab?clamp((p.engine-.85)/.15,0,1)*4*engineFactor:0))*Math.pow(air.density,.32):floatplane()?effectivePower*3.6*Math.pow(air.density,.55):concorde()?effectivePower*5.8*Math.pow(air.density,.32):fighter()?(effectivePower*(hornet()?6.5:7.2)+(p.ab?clamp((p.engine-.85)/.15,0,1)*(hornet()?4.6:5.8)*engineFactor:0))*Math.pow(air.density,.32):effectivePower*AIRLINER_TAKEOFF_THRUST*Math.pow(air.density,.35);
  const groundEffect=1-.55/(1+Math.pow(16*Math.max(0,p.y)/polar.span,2));
  const damageDrag=(1-wingHealth)*.12+Math.abs(wingEfficiency(-1)-wingEfficiency(1))*.025;
  const cd=polar.cd0+polar.k*cl*cl*groundEffect+.012*p.flaps/10+(p.gear?.025:0)+(p.spoilers?.07:0)+p.stallLevel*.16+damageDrag+((fighter()||concorde()||blackbird())?.035*Math.exp(-Math.pow((air.mach-1.05)/.24,2)):0);
  const overspeed=Math.max(0,p.v/air.maxTAS-1);
  const drag=q*wingArea/mass*(cd+Math.min(1,overspeed*overspeed*4));
  const lateralSpeed=dot(p.travel,p.right)*p.v;
  const side=mul(p.right,-clamp(lateralSpeed*clamp(q*wingArea/mass*.09,.5,4)*(1-.8*p.stallLevel),-15,15));
  const force=add(add(mul(p.forward,thrustAcc),mul(flow,-drag)),add(add(liftForce,side),[0,-9.81,0]));
  p.velocity=add(p.velocity,mul(force,dt));initialGlideForce(dt);
  relativeFlow();
  p.g=mix(p.g,lift/9.81,1-Math.exp(-dt*5));
  const stress=Math.max(0,Math.abs(q*wingArea/mass*cl/9.81)/(fighter()?9:3.5)-1,overspeed*2-.12);
  // Load demand above the flight envelope is treated as fatigue, not instantaneous breakage.
  const oldDamage=p.structuralDamage||0;
  p.structuralDamage=clamp(oldDamage+Math.min(stress,2)*dt*.035,0,1);
  updateStructuralStress(dt,q*wingArea/mass*cl/9.81,overspeed);
  if(oldDamage<.2&&p.structuralDamage>=.2)msg('STRUCTURAL DAMAGE — reduce speed and G-load.');
  if(p.structuralDamage>=1){crash('structural failure');return}
  const intakeStress=clamp((Math.abs(p.aoa)-(fighter()?35:22))/30,0,1)*effectivePower;
  const wear=dt*(Math.max(0,overspeed-.08)*.12+intakeStress*.035);
  if(wear>0)damageAll(wear);

 }if(fighter()||concorde()||blackbird()){const sup=airData(p.y,p.v).mach>=1;if(sup&&!p.supersonic){p.boom=1;sonicBoom()}p.supersonic=sup;p.boom=Math.max(0,p.boom-dt)}
if(p.ground){
 p.vy=0;
 if(rotating&&p.pitch>0&&takeoffRotation().lift>=9.81){
  p.y=Math.max(p.y,groundLevel()+runwayRotationClearance());
  p.velocity[1]=Math.max(0,(mainGearRise(p.pitch)-mainGearRise(previousPitch))/dt);
  p.vy=p.velocity[1];p.ground=false;p.groundAirport=null;
  relativeFlow();msg('Airborne. Raise gear once climbing and retract flaps as you gain speed.');
 }
}
else{p.vy=p.velocity[1];if(checkCarrierTouchdown(dt))return;if(runwayContact(dt))return;if(checkWaterImpact(dt))return;p.y+=p.vy*dt;if(p.y<=0){if(p.gear&&!floatplane()&&waterAt(p.x,p.z)===null){hardGearResponse(terrainHeight(p.x,p.z),p.velocity,2);return}if(!p.gear&&!floatplane()&&airportAt(p.x,p.z,2)&&p.y> -5){/* wheel reference may be below the runway until skin contact */}else{p.y=0;crash('terrain impact')}}}
p.x+=p.velocity[0]*dt;p.z+=p.velocity[2]*dt;
 if(p.ground){
  if(!p.runwayExcursion&&!airportAt(p.x,p.z)&&!airportPaved(p.x,p.z)){
   p.runwayExcursion=true;msg('RUNWAY EXCURSION — reduce power on '+groundSurface().key+'.');
  }
  if(waterAt(p.x,p.z)!==null){crash('runway excursion into water');return}
  if(Math.abs(p.groundYawRate)>32&&p.v>24){
   p.structuralDamage=clamp(p.structuralDamage+dt*.08,0,1);
   if(Math.abs(p.groundYawRate)>55)crash('ground loop');
  }
  if(!p.crashing&&p.touch&&!p.backupSpeed&&Math.hypot(p.v,p.tireSlip)<1.3&&(!p.airportOps||p.airportOps.stage==='otherRunway'))
   finish(airportAt(p.x,p.z)?'SUCCESS — safely landed and stopped.':'Stopped off the runway.');
 }
 if(mode==='takeoff'&&p.y-activeAirport().elev>460&&!p.gear&&!p.takeoffComplete){p.takeoffComplete=true;msg('SUCCESS — takeoff complete. Continue flying freely!')}}
