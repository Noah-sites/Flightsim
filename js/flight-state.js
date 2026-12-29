'use strict';
// Flightsim — flight-state
function orient(hd=0,pitch=0){
 const a=hd*rad,b=pitch*rad;
 p.forward=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];
 p.right=[Math.cos(a),0,-Math.sin(a)];p.up=cross(p.forward,p.right);
 attitude();
}
function attitude(){
 const f=p.forward,r=p.right,u=p.up;
 if(Math.hypot(f[0],f[2])>1e-6)p.hd=(Math.atan2(f[0],f[2])/rad+360)%360;
 p.pitch=Math.asin(clamp(f[1],-1,1))/rad;
 p.roll=Math.atan2(-r[1],u[1])/rad;
}
function rotateLocal(pitch,roll,yaw){
 let f=p.forward,r=p.right,u=p.up;
 // Nose-up rotation about local right; right bank about local forward.
 let a=pitch*rad,b=roll*rad,c=yaw*rad;
 [f,u]=[add(mul(f,Math.cos(a)),mul(u,Math.sin(a))),add(mul(u,Math.cos(a)),mul(f,-Math.sin(a)))];
 [r,u]=[add(mul(r,Math.cos(b)),mul(u,-Math.sin(b))),add(mul(u,Math.cos(b)),mul(r,Math.sin(b)))];
 [f,r]=[add(mul(f,Math.cos(c)),mul(r,Math.sin(c))),add(mul(r,Math.cos(c)),mul(f,-Math.sin(c)))];
 p.forward=unit(f);p.right=unit(cross(u,p.forward));p.up=cross(p.forward,p.right);attitude();
}
function reset(m=mode){
 const gateScenario=(m==='runwayEntry'&&supportsRunwayEntry()||
  (m==='gate'||m==='taxiArrival')&&supportsJfkGate()&&selectedAirport==='jfk')?m:null;
 if(airportOpsModes[m])m=gateScenario?airportOpsModes[m]:'free';
 if(p?.log)saveReport();
 bellySupportFlight=null;bellySupportVertices=[];
 if(mixer)mixer.plane=null;
 if(m==='carrierLaunch'||m==='carrierApproach'){if(fighter()){navalReset(m);return}m='free'}
 if(rocket()){$('gateFlightControls').hidden=true;$('rotateCue').hidden=true;$('gateStart').hidden=true;clearTape();deskFlight=null;resetRocket();return}if(floatplane()&&m==='takeoff')m='water';
resetOrbitMap();recenter();mode=m;paused=false;neutral();controls.pitch=controls.roll=controls.yaw=0;p={
 x:0,z:m==='landing'?-3400:m==='free'?100:90,y:m==='landing'?180:m==='free'?1800:0,v:m==='landing'?profile().approach:m==='free'?profile().free:0,hd:0,pitch:m==='landing'?-2.8:0,roll:0,vy:m==='landing'?-3.3:0,th:m==='landing'?profile().landingPower:m==='free'?.9:0,gear:m!=='free',flaps:m==='free'?0:20,brake:false,spoilers:false,reverse:false,trim:0,engine:m==='landing'?profile().landingPower:m==='free'?.9:0,pitchRate:0,rollRate:0,yawRate:0,
 structuralDamage:0,engineDamage:0,engineOut:false,gearCompression:0,bounced:false,ap:false,ground:m==='takeoff',ended:false,touch:false,takeoffComplete:false,ab:false,g:1,boom:0,supersonic:false,stallLevel:0,stallSide:1,
 stallPhase:0,departure:0,aoa:0,slip:0,
 wingIntegrity:{'-1':1,'1':1},wingDeformation:{'-1':0,'1':0},
 controlHealth:{aileronLeft:1,aileronRight:1,elevator:1,rudder:1}};
 if(floatplane()){
 p.gear=false;p.x=m==='landing'?3500:m==='water'?4400:4000;p.z=-4400;p.y=m==='landing'?85:m==='water'?.29:550;p.hd=90;p.pitch=m==='landing'?-2:0;p.v=m==='water'?0:m==='landing'?30:43;p.th=m==='water'?0:m==='landing'?.4:.7;p.engine=p.th;p.ground=false;p.flaps=m==='landing'?20:0;if(m==='water')p.water={level:.29,age:0,flood:0,severity:0,hard:false,side:0,seaplane:true};}
 spawnAirport(m);
 if(blackbird())p.flaps=0;
 orient(p.hd,p.pitch);p.travel=p.forward.slice();p.velocity=mul(p.travel,p.v);
 if(blackbird()&&m==='free'){
  p.y=24500;
  p.v=airData(p.y,0).maxTAS*.98;
  trimSteadyFlight(0);
 }
 if(m==='landing'){p.v=blackbird()?96:floatplane()?32:concorde()?90:hornet()?76:fighter()?82:74;startLandingGlide()}
 $('throttle').value=p.th*100;
 $('approach').classList.toggle('active',m==='landing');
 $('departure').classList.toggle('active',m==='takeoff'||m==='water');
 $('freeflight').classList.toggle('active',m==='free');
 $('pause').textContent='Ⅱ';
 $('flightmode').textContent=m==='landing'?'FINAL APPROACH · '+activeAirport().code+' RWY '+runwayName(airportRunways(activeAirport())[0]):m==='free'?'FREE FLIGHT · AEROBATICS':'DEPARTURE · '+activeAirport().code+' RWY '+runwayName(airportRunways(activeAirport())[0]);
 msg(m==='takeoff'?'Advance takeoff power. When ROTATE appears, gently pull the nose up.':fighter()?(m==='landing'?'Maintain about 145–165 knots, lower the gear and flare gently.':'Arm afterburner with '+boundKey('afterburner')+', then advance throttle above 85%.'):(m==='landing'?'Maintain approach speed. Keep the runway centered and flare just before landing.':'Use '+boundKey('pitchUp')+' to pitch up, '+boundKey('pitchDown')+' to pitch down, and '+boundKey('rollLeft')+' / '+boundKey('rollRight')+' to roll.'));
 if(floatplane()){ $('flightmode').textContent=m==='water'?'BEAVER · LAKE TAKEOFF':m==='landing'?'BEAVER · LAKE APPROACH':'BEAVER · FREE FLIGHT';msg(m==='water'?'Advance throttle, accelerate, then gently pull back above 35 m/s (68 kt).':m==='landing'?'Approach the lake heading east, flare gently and touch down on the floats.':'Explore the waterways. Select Water takeoff to start at the lake.')}
 if(gateScenario){mode=gateScenario;initAirportOps(gateScenario);$('approach').classList.remove('active');$('departure').classList.remove('active')}
 p.flapVisual=p.flaps;
 if(aircraft==='737')initBoeingVisuals();else initFleetVisuals();
 $('gateStart').classList.toggle('active',!!gateScenario);sync()}
function msg(t){$('message').textContent=t}
function sync(){
 $('gateStart').hidden=rocket();$('brake').textContent='BRAKES';
 const cue=$('rotateCue'),showRotate=!rocket()&&!floatplane()&&p.ground&&p.gear&&!p.touch&&!p.deck&&(!hornet()||hornetCanFly())&&!p.brake&&!p.reverse&&!controlHeld('wheelBrake')&&!p.crashing&&!p.ended&&!tape.active&&p.th>.5&&takeoffAligned();
 cue.hidden=!showRotate;
 if(showRotate){
  const rotation=takeoffRotation();
  cue.textContent=rotation.ready?'ROTATE':'ROTATE AT '+Math.ceil(rotation.speed)+' KIAS';
  cue.classList.toggle('ready',rotation.ready);
 }
 syncDesk();syncNaval();syncNavigation();syncAirportOps();if(rocket()){syncRocket();return}
for(const id of ['gear','flaps','brake','autopilot','spoilers','reverse','stallread','trimread','approach','freeflight'])$(id).hidden=false;
 $('departure').textContent=floatplane()?'Water takeoff':'Takeoff';
 if(floatplane())for(const id of ['gear','spoilers','reverse'])$(id).hidden=true;
 if(blackbird()||concorde())$('flaps').hidden=true;
 for(const id of ['stage','warp','autostage','yawControls','orbitread','mapToggle'])$(id).hidden=true;
 $('yawControls').hidden=false;
 $('launch').hidden=true;
 $('fuelread').hidden=true;
 $('stallread').textContent=(p.stallLevel>.32?'STALL · ':p.stallLevel>.12?'BUFFET · ':'')+'AOA '+Math.round(p.aoa)+'°';
 $('afterburner').hidden=!(fighter()||blackbird());
 $('reverse').hidden=fighter()||floatplane()||blackbird();
 $('gread').hidden=!fighter();
 $('gread').textContent=(p.g>=0?'+':'')+p.g.toFixed(1)+' G';
 $('afterburner').classList.toggle('active',p.ab);
 $('afterburner').textContent=p.ab?(p.engine>.85?'AFTERBURNER ON':'AFTERBURNER ARMED'):'AFTERBURNER ARM';
 $('gear').textContent=p.gearLost?'GEAR LOST':p.legs?.some(l=>l.lost)?'GEAR '+p.legs.map((l,i)=>l.lost?'×':'LNR'[i]).join(''):'GEAR '+(p.gear?'DOWN':'UP');$('gear').disabled=!!p.gearLost;
 $('gear').classList.toggle('active',p.gear);
 $('flaps').textContent='FLAPS '+p.flaps+'°';
 $('flaps').classList.toggle('active',p.flaps>0);
 $('brake').classList.toggle('active',p.brake);
 $('autopilot').textContent='AP '+(p.ap?'ON':'OFF');
 $('autopilot').classList.toggle('active',p.ap);
 updateThrottleDisplay();syncFlightHud();
 $('spoilers').classList.toggle('active',p.spoilers);
 $('reverse').classList.toggle('active',p.reverse);
 $('reverse').textContent=p.reverse?'REVERSE ON':'REVERSE';
 $('trimread').textContent='TRIM '+p.trim.toFixed(1)+'°';
 $('engineread').textContent=powerReadout();
 $('enginePanel').textContent=p.engines.map((e,i)=>'E'+(i+1)+(e.detached?' LOST':e.fire?' FIRE':'')+'   '+Math.round(e.health*100)+'% health   /   '+Math.round(e.health*p.engine*100)+'% thrust').join('\n');
 const percent=x=>Math.round(x*100)+'%';
 const controlsStatus=p.controlHealth;
 const tires=p.legs?.map(l=>l.lost?'Lost':l.tires.map(t=>t.blown?'Flat':percent(t.health)).join('/'));
 $('enginePanel').textContent+='\nWings L/R   '+[-1,1].map(side=>percent(wingEfficiency(side))).join(' / ')+
  '\nAilerons L/R   '+[controlsStatus.aileronLeft,controlsStatus.aileronRight].map(percent).join(' / ')+
  '\nElevator   '+percent(controlsStatus.elevator)+'   Rudder   '+percent(controlsStatus.rudder)+
  (tires?'\nTires L · N · R   '+tires.join(' · '):'');
 $('inputread').textContent=padConnected?'GAMEPAD CONNECTED':mouseMode?'MOUSE YOKE ACTIVE':'KEYBOARD READY'}
function finish(t){p.ended=true;msg(t)}
