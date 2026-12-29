const check=(ok,message)=>{if(!ok)throw Error(message)};
const input={pitch:0,roll:0,yaw:0,throttle:0,brake:false};
function throttle(value){
 const slider=$('throttle');
 slider.value=100*throttleLever(clamp(value,0,1));
 slider.dispatchEvent(new Event('input'));
}
function step(count=1){
 for(let i=0;i<count&&!p.ended;i++){
  const before=pose();update(1/120,input);
  if(!p.ended)collisionStep(before);
  afterStep(1/120);
  check(!p.crashing&&!p.broken&&!p.wingCuts,$('message').textContent+' at '+[p.x,p.y,p.z,p.hd]);
 }
}
function taxi(route,observe=()=>{}){
 if(p.brake)$('brake').click();
 let lastPower=-1,maxError=0;
 for(let i=0;i<108000;i++){
  if(i%6===0){
   observe();
   const projection=airportOpsProjection(route,p.x,p.z,p.hd);
   const left=route.lengthAt.at(-1)-projection.along;
   const q=airportOpsRoutePoint(route,projection.along+clamp(6+p.v*.95,7,15));
   const offset=headingError(airportOpsHeading(q[0]-p.x,q[1]-p.z),p.hd);
   const cruise=7.8-clamp(Math.abs(offset)/15,0,3.9);
   const speed=Math.min(cruise,Math.sqrt(Math.max(0,left-1.2)*1.55));
   input.pitch=0;input.roll=0;input.yaw=clamp(offset/22,-1,1);
   input.brake=p.v>Math.max(.5,speed+.3)||left<1.5;
   const power=input.brake?0:clamp(.10+(speed-p.v)*.056,0,.34);
   if(Math.abs(power-lastPower)>.011){throttle(power);lastPower=power}
   maxError=Math.max(maxError,projection.distance);
   if(left<4&&airportOpsAt(route.points.at(-1),6)&&p.v<.67){
    throttle(0);input.brake=false;input.yaw=0;
    if(!p.brake)$('brake').click();
    step(22);sync();
    return maxError;
   }
  }
  step();
 }
 throw Error('Taxi time exceeded for '+route.goal+' at '+[p.x,p.z,p.hd,p.v]+' · '+groundSurface().key+' · pitch '+p.pitch+' · power '+p.th);
}
function startGate(kind){
 $('gateStart').click();$(kind).click();
 return p.airportOps;
}
setTime(780);renderDistance='5000';
$('gatePower').value='cold';
let ops=startGate('gateDeparture');
check(mode==='gate'&&ops.stage==='cold'&&p.brake&&p.ground,'Cold G12 spawn');
throttle(.5);step(24);check(p.th===0&&p.v===0,'Cold engines prevent thrust');
$('gateAction').click();step(400);sync();
check(ops.stage==='atGate','Engine start');
$('gateAction').click();step(4000);sync();
check(ops.stage==='departure'&&p.brake&&p.hd===90,'Pushback reaches the handoff safely');
$('gateAction').click();
check(ops.stage==='departure'&&$('gateHint').textContent.includes('Stop'),'Reject early clearance request');
const map=ops.map;
for(const route of [map.departure,map.line,map.returnFromCross,...map.exits.map(e=>e.taxi)]){
 check(sampleGroundPath(route.points,3).every(([x,z])=>airportPaved(x,z)||airportAt(x,z)),route.goal+' is paved');
}

const detour=makeAirportOpsRoute(roundedTaxiPath([[2262,1437],[2456,1437],[2482,1409],[2472,1382],
 [2440,1377],[2412,1370],[2402,1350],[2400,1327]]).map(map.world),'Apron rejoin');
let offRoute=false;
taxi(detour,()=>{offRoute||=ops.guide?.distance>24});
check(offRoute&&ops.guide?.distance<8,'Detect a missed turn and recapture the centerline');

const departureError=taxi(map.departure);
check(departureError<8&&!p.runwayExcursion,'Taxi to hold line without leaving pavement');
check(takeoffClearance(map.runway,map.holding).ready,'The guided hold still accepts a stopped aircraft');
function placeAtHold(u,v,speed){
 const [x,,z]=airportWorld(map.runway,u,v);
 p.x=x;p.z=z;p.v=speed;
 orient(map.runway.hd-90,0);
 check(airportPaved(x,z),'The marked holding area is paved');
}
placeAtHold(73,75,0);
$('gateAction').click();
check(ops.stage==='departure'&&$('gateHint').textContent.includes('Return behind'),'Reject when the nose has crossed the line');
$('brake').click();keys.taxiBackup=true;
step(1470);$('gateAction').click();
check(ops.stage==='departure'&&$('gateHint').textContent.includes('Stop completely'),'Require a stop after backing behind the line');
delete keys.taxiBackup;step(55);$('brake').click();
check(takeoffClearance(map.runway,map.holding).ready,'Backing up corrects a missed hold-short stop');
placeAtHold(123,112,3);
$('gateAction').click();
check(ops.stage==='departure'&&$('gateHint').textContent.includes('Stop completely'),'Moving aircraft gets a stop instruction');
p.v=0;sync();
check(!airportOpsAt(map.hold,16)&&$('gateHint').textContent.includes('ready to request'),'Ready at a previously rejected point');
orient(map.runway.hd-135,0);
$('gateAction').click();
check(ops.stage==='lineup','Accept a stop outside the old hold circle');
taxi(ops.route);
check(Math.abs(headingError(40,p.hd))<3&&airportOpsOnRunway(map.runway)&&!p.runwayExcursion,'Line up on 04L from the expanded hold');
$('brake').click();throttle(1);
sync();
const rotateLabel=$('rotateCue');
check(!rotateLabel.hidden&&rotateLabel.textContent.startsWith('ROTATE AT'),'Show configuration-specific rotation speed on the runway');
const flap10=takeoffRotation().speed;
$('flaps').click();
check(takeoffRotation().speed<flap10,'Additional flaps lower required rotation speed');
p.flaps=10;
let rotatedOnWheels=false,liftAtRelease=0;
for(let i=0;i<13000&&p.y<90;i++){
 const rotation=p.ground?takeoffRotation():null;
 if(rotation&&!rotation.ready)check(p.pitch===0,'Pitch remains level below rotation authority with back pressure');
 if(rotation&&p.pitch>1){rotatedOnWheels=true;liftAtRelease=rotation.lift}
 input.pitch=p.ground?.85:clamp((11-p.pitch)*.18-p.pitchRate*.09,-.3,.45);
 step();
}
check(rotatedOnWheels&&liftAtRelease>9.5,'Nose rotates while the main gear remains loaded until the wing can support the aircraft');
sync();
check(ops.stage==='flight'&&p.y>=90,'The real takeoff transitions to the arrival objective');
check($('gateFlightControls').hidden&&rotateLabel.hidden,'Taxi guidance and rotation cue clear after liftoff');

input.pitch=0;
ops=startGate('gateArrival');
check(ops.stage==='approach'&&p.initialGlide,'Practice arrival uses the normal landing spawn');
check($('gateFlightControls').hidden,'Taxi instructions stay hidden on approach');
$('course').value='final';$('setSpeed').value='141';$('engage').click();
for(let i=0;i<13000&&!p.touch;i++){
 if(!p.ap){
  const altitude=p.y-map.runway.elev,polar=aeroPolar();
  const q=.5*1.225*airData(p.y,p.v).density*p.v*p.v;
  const sink=-clamp(altitude*.26,1.05,3.5);
  const acceleration=clamp((sink-p.velocity[1])*1.02,-2.6,3);
  const alpha=clamp(((9.81+acceleration)*polar.mass/(q*polar.area)-(.24+p.flaps*.018))/polar.slope/rad,-4,11);
  const pitch=Math.asin(p.travel[1])/rad+alpha;
  input.pitch=clamp((pitch-p.pitch)*.26-p.pitchRate*.11,-.4,.4);
  if(i%30===0)throttle(clamp(.32+(72-p.v)*.08,.1,.7));
 }
 step();
}
check(p.touch&&p.landedRunway==='04L'&&ops.stage==='rollout'&&ops.exit,'Landing transitions to exit selection');
sync();
check(!$('gateFlightControls').hidden&&$('gateTask').textContent==='RUNWAY ROLLOUT','Ground instructions resume on touchdown');
const first=ops.exit.label;input.pitch=0;
for(let i=0;i<300&&airportLocal(map.runway,p.x,p.z)[1]<1915;i++){
 throttle(.12);step(20);
 if(p.v<25){throttle(.28);step(100)}
}
input.brake=true;throttle(0);
for(let i=0;i<1000&&p.v>6;i++)step(12);
input.brake=false;
check(ops.exit.label!==first&&ops.exit.late&&p.v<6.2,'Missed exit selects a later reachable exit');
const late=ops.exit.label;
const crossingError=taxi(ops.route);
check(ops.stage==='crossing'&&crossingError<8&&p.brake,'The late exit leads to a stop short of 13L');
$('gateAction').click();
check(ops.stage==='parking','Accept crossing request from the hold line');
const parkingError=taxi(map.returnFromCross);
check(ops.stage==='complete'&&p.ended&&p.brake&&!p.runwayExcursion&&parkingError<8,'Complete the trip parked at G12');

for(const renderer of ['canvas','webgl']){
 gpuMode=renderer;draw();paintNavChart($('navCanvas'));
 check(gpuUsed===(renderer==='webgl'),'Gate scene renders in '+renderer);
}
$('freeflight').click();
check(!p.airportOps&&$('gateFlightControls').hidden,'Free flight clears gate workflows');
const entries=[];
for(const airport of airports){
 selectedAirport=airport.id;
 $('runwayEntry').click();
 const {map:entry}=p.airportOps;
 const name=runwayName(entry.runway);
 check(entry.airport===airport&&airportPaved(p.x,p.z),'Runway-entry spawn is on pavement at '+airport.code);
 check($('gateHint').textContent.includes('ready to request'),'Stop accepted at '+airport.code);
 p.v=2;$('gateAction').click();
 check(p.airportOps.stage==='departure'&&$('gateHint').textContent.includes('Stop completely'),'Stop required at '+airport.code);
 p.v=0;
 const [x,,z]=airportWorld(entry.runway,entry.holding.side*(entry.holding.line+2),entry.holding.station);
 const saved=[p.x,p.z];p.x=x;p.z=z;$('gateAction').click();
 check(p.airportOps.stage==='departure'&&$('gateHint').textContent.includes('Return behind'),'Nose crossing rejected at '+airport.code);
 [p.x,p.z]=saved;$('gateAction').click();
 check(p.airportOps.stage==='lineup'&&$('gateTask').textContent.includes(name),'Cleared on assigned runway at '+airport.code);
 check(sampleGroundPath(entry.line.points,2).every(([x,z])=>airportPaved(x,z)||airportAt(x,z)),'Lineup path paved at '+airport.code);
 entries.push(airport.code);
}

$('aircraftSelect').value='hornet';
$('aircraftSelect').dispatchEvent(new Event('change'));
$('gatePower').value='ready';
ops=startGate('gateDeparture');
check(aircraft==='hornet'&&ops.stage==='atGate','Hornet gate start retains selected aircraft');
$('gateAction').click();step(4000);sync();
check(ops.stage==='departure'&&p.ground,'Hornet completes pushback');
check(taxi(ops.map.departure)<8&&!p.runwayExcursion,'Hornet taxis from gate to the hold line');
$('gateAction').click();
check(ops.stage==='lineup','Hornet requests clearance from the hold line');
taxi(ops.route);
check(takeoffAligned()&&!p.runwayExcursion,'Hornet lines up');
$('brake').click();throttle(1);
for(let i=0;i<12000&&p.y<55;i++){
 input.pitch=p.ground?.85:clamp((12-p.pitch)*.16-p.pitchRate*.08,-.3,.45);
 step();
}
sync();
check(ops.stage==='flight'&&p.y>=55&&$('gateFlightControls').hidden,'Hornet takes off and clears taxi HUD');
return {gate:map.gate.id,runway:runwayName(map.runway),initialExit:first,reassignedExit:late,parked:true,entries,hornetDeparture:true};
