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
$('gateAction').click();
check(ops.stage==='lineup','Clearance issued when stopped at hold line');
taxi(map.line);
check(Math.abs(headingError(40,p.hd))<3&&airportOpsOnRunway(map.runway),'Line up on 04L');
$('brake').click();throttle(1);
for(let i=0;i<13000&&p.y<90;i++){
 input.pitch=p.v>68?(p.pitch<8?.55:0):0;
 step();
}
check(ops.stage==='flight'&&p.y>=90,'The real takeoff transitions to the arrival objective');

input.pitch=0;
ops=startGate('gateArrival');
check(ops.stage==='approach'&&p.initialGlide,'Practice arrival uses the normal landing spawn');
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
return {gate:map.gate.id,runway:runwayName(map.runway),initialExit:first,reassignedExit:late,parked:true};
