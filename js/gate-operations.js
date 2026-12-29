'use strict';

const airportOpsModes={gate:'takeoff',runwayEntry:'takeoff',taxiArrival:'landing'};
let gateStartCold=false;
let jfkOperations;

function buildJfkOperations(){
 const airport=airfieldLayouts.find(a=>a.id==='jfk'),runway=airportRunways(airport)[0];
 const gate=airportGates(airport).find(g=>g.id==='G12');
 const taxi=airportTaxiRoutes(airport);
 const connector=taxi.find(r=>r.name==='K'&&!r.hold&&r.points.length===3);
 const local=(u,v)=>relativeAirfieldPoint(airport,runway,u,v);
 const world=([x,z])=>[airport.x+x,airport.z+z];
 const parallel=runway.width/2+104;
 const [,junction]=airportLocal(runway,...world(connector.points[0]));
 const hold=local(96,85),crossHold=local(parallel,2130);
 const apron=[...connector.points,...taxi[0].points.slice(1,3),...taxi[4].points.slice(0,-1),[2400,1335]];
 const gatePoint=[gate.px,gate.pz],gateHeading=(gate.hd+180)%360;
 const push={straight:65,radius:42,speed:4.3};
 push.length=push.straight+push.radius*Math.PI/2;
 const pushPose=distance=>{
  const angle=clamp((distance-push.straight)/push.radius,0,Math.PI/2);
  return {point:[gate.px-push.radius*(1-Math.cos(angle)),gate.pz-Math.min(distance,push.straight)-push.radius*Math.sin(angle)],heading:angle/rad};
 };
 const pushEnd=pushPose(push.length).point;
 const parking=[...apron,[2400,1370],[2370,1406],[2335,1420],[2304,1460],gatePoint];
 const out=[pushEnd,[2325,1437],[2371,1422],[2394,1402],[2400,1374],...apron.slice().reverse()];
 const route=(points,goal)=>makeAirportOpsRoute(roundedTaxiPath(points).map(world),goal);
 const line=route([hold,local(69,75),local(33,75),local(0,84),local(0,128),local(0,235)],'RWY 04L centerline');
 const departure=route([...out,local(parallel,195),local(parallel,135),local(115,111),hold],'Hold short · 04L');
 const exits=airportTaxiRoutes(airport).filter(r=>r.hold?.[0]===runway&&r.hold[2]>75).map(t=>{
  const station=t.hold[2],points=t.points;
  const final=points.at(-1),[,end]=airportLocal(runway,...world(final));
  const late=end>2130;
  return {station,late,label:'K'+(station===runway.length*.25?2:station===runway.length*.54?3:station===runway.length*.78?4:5),
   threshold:world(local(0,station-47)),taxi:route(
    late?[...points,local(parallel,2130)]:[...points,local(parallel,junction),...parking.slice(1)],
    late?'Hold short · 13L':'Gate '+gate.id),final:world(final)};
 });
 const taxiways=taxi.filter(r=>!r.hold).map(({name,points})=>({name,...route(points,name)}));
 return {airport,runway,gate,gatePoint:world(gatePoint),gateHeading,push,pushPose,world,departure,line,exits,taxiways,
  holding:airportDepartureHold(airport),hold:world(hold),crossHold:world(crossHold),returnFromCross:route([crossHold,local(parallel,junction),...parking.slice(1)],'Gate '+gate.id),
  beyondRunway:world(local(0,runway.length-24)),runwayStation:station=>world(local(0,station))};
}
function buildRunwayEntry(airport){
 // Reuse the complete JFK lineup path, including its curved lead-on.
 if(airport.style==='jfk')return jfkOperations??=buildJfkOperations();
 const runway=airportRunways(airport)[0],holding=airportDepartureHold(airport);
 const point=(u,v)=>{const [x,,z]=airportWorld(runway,u,v);return [x,z]};
 const {spawn,side,station,line}=holding;
 const hold=point(...spawn),name=runwayName(runway);
 const lineup=[hold,point(side*line,station),point(side*24,station),point(0,station+22),point(0,station+118)];
 return {airport,runway,holding,hold,taxiways:[],
  line:makeAirportOpsRoute(roundedTaxiPath(lineup),'RWY '+name+' centerline')};
}
function buildTaxiArrival(airport,runway=airportRunways(airport)[0],reversed=false){
 if(airport.style==='jfk'&&runway.index===0&&!reversed)return jfkOperations??=buildJfkOperations();
 const direction=reversed?reverseRunway(runway):runway;
 const {side,parallel,offset,station}=airportArrivalStand(airport,runway);
 const world=(u,v)=>{const [x,,z]=airportWorld(runway,u,v);return [x,z]};
 const runwayStation=v=>world(0,reversed?runway.length-v:v);
 const gatePoint=world(offset,station),gate={id:'P'+((runway.index??0)+1)};
 const goal='Stand '+gate.id;
 const tracks=airportTaxiRoutes(airport).filter(t=>t.hold?.[0]===runway);
 const connectors=tracks.length?tracks.map(t=>({
  points:t.points.map(([x,z])=>[airport.x+x,airport.z+z]),station:t.hold[2],name:t.name
 })):Array.from({length:Math.ceil((runway.length-150)/Math.max(400,runway.length/6))},(_,i)=>{
  const station=112+i*Math.max(400,runway.length/6);
  return {station,name:'A',points:[world(0,station),world(parallel,station)]};
 });
 const exits=connectors.map(({points,station:exitStation,name},i)=>{
  const [,end]=airportLocal(runway,...points.at(-1));
  const heading=end<station?runway.hd:(runway.hd+180)%360;
  const sign=end<station?1:-1;
  const path=[...points,world(parallel,station-sign*27),world(offset,station-sign*13),gatePoint];
  const along=reversed?runway.length-exitStation:exitStation;
  return {station:along,threshold:points[0],side:reversed?-side:side,label:name+(i+1),
   heading,taxi:makeAirportOpsRoute(roundedTaxiPath(path),goal)};
 }).sort((a,b)=>a.station-b.station);
 return {airport,runway:direction,gate,gatePoint,exits,runwayStation,taxiways:[],stand:true,
  beyondRunway:runwayStation(runway.length-25)};
}

function routeArrivalToStand(o,route){
 const {map}=o;
 const other=airportRunways(map.airport).filter(r=>r.index!==map.runway.index);
 const length=route.lengthAt.at(-1);
 for(let d=35;d<length;d+=4){
  const at=airportOpsRoutePoint(route,d),runway=other.find(r=>{
   const [u,v]=airportLocal(r,...at);
   return Math.abs(u)<r.width/2+4&&v>=0&&v<=r.length;
  });
  if(!runway||o.clearedCrossings?.includes(runway))continue;
  const stop=d-32,point=airportOpsRoutePoint(route,stop);
  const approach=route.points.filter((_,i)=>route.lengthAt[i]<stop).concat([point]);
  o.crossing={runway,point,route:makeAirportOpsRoute([point,...route.points.filter((_,i)=>route.lengthAt[i]>stop)],route.goal)};
  airportOpsSet('crossing',makeAirportOpsRoute(approach,'Hold short · '+runwayName(runway)));
  return;
 }
 o.crossing=null;
 airportOpsSet('parking',route);
}

function supportsRunwayEntry(){return !rocket()&&!floatplane()}
function supportsJfkGate(){return aircraft==='737'||hornet()}
function makeAirportOpsRoute(points,goal){
 const lengthAt=[0];
 for(let i=1;i<points.length;i++)lengthAt.push(lengthAt[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
 return {points,lengthAt,goal};
}
function airportOpsRoutePoint(route,distance){
 const {points,lengthAt}=route;
 for(let i=1;i<points.length;i++){
  if(distance>lengthAt[i])continue;
  const t=clamp((distance-lengthAt[i-1])/Math.max(.01,lengthAt[i]-lengthAt[i-1]),0,1);
  return [mix(points[i-1][0],points[i][0],t),mix(points[i-1][1],points[i][1],t)];
 }
 return points.at(-1);
}
function airportOpsHeading(x,z){return (Math.atan2(x,z)/rad+360)%360}
function airportOpsProjection(route,x,z,heading){
 let best=null,score=Infinity;
 const {points,lengthAt}=route;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=lengthAt[i]-lengthAt[i-1];
  if(len<.001)continue;
  const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(len*len),0,1);
  const q=[a[0]+t*dx,a[1]+t*dz],distance=Math.hypot(x-q[0],z-q[1]);
  const bearing=airportOpsHeading(dx,dz),cost=distance+7*(1-Math.cos(headingError(bearing,heading)*rad));
  if(cost<score){score=cost;best={distance,point:q,along:lengthAt[i-1]+t*len,index:i,bearing}}
 }
 return best;
}
function beginAirportOps(kind){
 if(tape.active)return;
 unlockAudio();
 if(kind!=='gate'&&!supportsRunwayEntry()){msg('Choose a wheeled aircraft for runway entry.');return}
 if(kind==='gate'&&!supportsJfkGate()){
  $('aircraftSelect').value='737';
  $('aircraftSelect').onchange({target:$('aircraftSelect')});
 }
 if(kind==='gate'){selectedAirport='jfk';$('airportSelect').value='jfk'}
 gateStartCold=$('gatePower').value==='cold';
 $('consoleDeck').hidden=true;
 navTarget=null;navFollow=false;navScale=1;$('navFollow').classList.remove('active');
 $('navDestination').value='';
 reset(kind);
}
function initAirportOps(kind){
 const map=kind==='runwayEntry'?buildRunwayEntry(activeAirport()):kind==='taxiArrival'?buildTaxiArrival(activeAirport()):(jfkOperations??=buildJfkOperations());
 if(kind==='runwayEntry'){
  [p.x,p.z]=map.hold;p.y=map.airport.elev;p.groundAirport=map.airport.id;p.brake=true;
  orient((map.runway.hd-map.holding.side*90+360)%360,0);p.travel=p.forward.slice();p.velocity=[0,0,0];
  p.airportOps={entryOnly:true,map,stage:'departure',refresh:0};
  airportOpsSet('departure',makeAirportOpsRoute([map.hold,map.line.points[1]],map.line.goal));
  msg('Stop behind the yellow line and request takeoff clearance.');
  return;
 }
 p.airportOps={stage:kind==='gate'?(gateStartCold?'cold':'atGate'):'approach',map,timer:0,refresh:0,pushDistance:0,runwaySeen:false};
 if(kind==='gate'){
  [p.x,p.z]=map.gatePoint;p.y=map.airport.elev;p.groundAirport=map.airport.id;p.brake=true;p.flaps=10;
  orient(map.gateHeading,0);p.travel=p.forward.slice();p.velocity=[0,0,0];
 }
 $('flightmode').textContent=kind==='gate'?'JFK · GATE '+map.gate.id:map.airport.code+' · FINAL '+runwayName(map.runway);
 msg(kind==='gate'?'Use the gate controls to push back. Taxi with light power, steer with '+boundKey('yawLeft')+' / '+boundKey('yawRight')+', and brake for the turns.':
  'Land on runway '+runwayName(map.runway)+', then follow the taxi route to '+map.gate.id+'.');
 navLast=miniLast=-Infinity;
}
function airportOpsSet(stage,route=null){
 const o=p.airportOps;
 o.stage=stage;o.route=route;o.guide=null;o.refresh=0;
 const name=runwayName(o.map.runway),code=o.map.airport.code;
 if(stage==='departure')$('flightmode').textContent=code+' · TAXI TO '+name;
 if(stage==='lineup')$('flightmode').textContent=code+' · RUNWAY '+name;
 navLast=miniLast=-Infinity;
}

function airportOpsPowerLocked(){
 const stage=p.airportOps?.stage;
 return stage==='cold'||stage==='starting'||stage==='pushback';
}
function updateAirportPushback(dt){
 const o=p.airportOps;
 if(o?.stage!=='pushback')return false;
 const {map}=o,oldX=p.x,oldZ=p.z;
 o.pushDistance=Math.min(map.push.length,o.pushDistance+dt*map.push.speed);
 const next=map.pushPose(o.pushDistance);
 [p.x,p.z]=map.world(next.point);
 p.y=groundLevel();orient(next.heading,0);p.travel=p.forward.slice();
 p.velocity=[(p.x-oldX)/dt,0,(p.z-oldZ)/dt];p.v=Math.hypot(p.velocity[0],p.velocity[2]);p.vy=0;
 if(o.pushDistance===map.push.length){
  p.v=0;p.velocity=[0,0,0];p.brake=true;
  airportOpsSet('departure',map.departure);
  msg('Pushback complete. Release the parking brake and follow the taxi route to 04L.');
 }
 return true;
}
function airportOpsAt(point,radius){
 return Math.hypot(p.x-point[0],p.z-point[1])<=radius;
}
function airportOpsStopped(){
 return p.ground&&!p.backupSpeed&&Math.hypot(p.v,p.tireSlip||0)<.75;
}
function airportOpsOnRunway(runway,margin=0){
 const [u,v]=airportLocal(runway,p.x,p.z);
 return Math.abs(u)<runway.width/2+margin&&v>=-margin&&v<=runway.length+margin;
}
function takeoffClearance(runway,holding){
 const {line,outline,side,station}=holding,name=runwayName(runway);
 const [u,v]=airportLocal(runway,p.x,p.z);
 const angle=headingError(p.hd,runway.hd)*rad,mesh=aircraftMeshRegistry[aircraft].dimensions;
 const length=mesh?.length??39.5,span=mesh?.span??36;
 const reach=Math.max(length*.53*Math.abs(Math.sin(angle)),span*.5*Math.abs(Math.cos(angle)));
 const inside=outline.every(([a,b],i)=>{
  const [c,d]=outline[(i+1)%outline.length];
  return (c-a)*(v-b)-(d-b)*(u-a)>=-.001;
 });
 if(airportOpsOnRunway(runway,1)||Math.abs(v-station)<68&&side*u>=0&&side*u-reach<line)
  return {ready:false,hint:'Return behind the hold line · keep the whole aircraft on the taxiway side'};
 if(!inside||!airportPaved(p.x,p.z))return {ready:false,hint:'Stop in the marked '+name+' holding area behind the yellow line'};
 if(!airportOpsStopped())return {ready:false,hint:'Stop completely in the '+name+' holding area to request clearance'};
 return {ready:true,hint:'Holding short of '+name+' · ready to request clearance'};
}
function airportOpsAction(){
 const o=p.airportOps;if(!o||paused||tape.active||p.crashing||p.ended)return;
 const {map}=o;
 if(o.stage==='cold'){
  o.timer=3.2;airportOpsSet('starting');cue(180,.35,.13,true,'Effects');
 }else if(o.stage==='atGate'&&airportOpsStopped()&&p.th<.02){
  airportOpsSet('pushback');p.th=p.engine=0;p.brake=false;$('throttle').value='0';neutral();
 }else if(o.stage==='departure'){
  const clearance=takeoffClearance(map.runway,map.holding);
  if(!clearance.ready){o.clearanceUntil=p.log.time+5;syncAirportOps();return}
  const projection=airportOpsProjection(map.line,p.x,p.z,p.hd);
  const route=projection.distance>14?makeAirportOpsRoute([[p.x,p.z],...map.line.points],map.line.goal):map.line;
  o.notice='';airportOpsSet('lineup',route);
  msg('Cleared for takeoff, runway '+runwayName(map.runway)+'. Line up on heading '+String(map.runway.hd||360).padStart(3,'0')+'° and advance takeoff power.');
 }else if(o.stage==='crossing'&&o.crossing){
  const {runway,point,route}=o.crossing;
  const name=runwayName(runway);
  if(!airportOpsStopped()||!airportOpsAt(point,12)||airportOpsOnRunway(runway,12)){
   o.notice='Stop at the marked hold before crossing '+name+'.';o.noticeUntil=p.log.time+5;syncAirportOps();return;
  }
  (o.clearedCrossings??=[]).push(runway);
  o.notice='';routeArrivalToStand(o,route);msg('Cleared to cross runway '+name+'.');
 }else if(o.stage==='crossing'){
  const [,v]=airportLocal(map.runway,p.x,p.z);
  if(!airportOpsStopped()||v<2112||!airportOpsAt(map.crossHold,22)){
   o.notice='Stop before the 13L crossing line to request clearance.';o.noticeUntil=p.log.time+5;syncAirportOps();return;
  }
  o.notice='';airportOpsSet('parking',map.returnFromCross);
  msg('Cleared to cross Runway 13L. Continue on Taxiway K toward Gate '+map.gate.id+'.');
 }
 syncAirportOps();
}
function pickAirportOpsExit(o,along){
 const {map}=o,exits=map.exits;
 const braking=Math.max(0,(p.v*p.v-7*7)/(weather.rain>.18?4.2:6.1));
 const exit=exits.find(e=>e.station-32>along+Math.max(34,braking+24))||
   exits.find(e=>e.station-30>along)||exits.at(-1);
 o.exit=exit;o.backtrack=along>exit.station+24;
 const here=map.runwayStation(clamp(along,0,map.runway.length));
 const join=o.backtrack?[here,map.beyondRunway,exit.threshold]:[here,exit.threshold];
 o.route=makeAirportOpsRoute(join.concat(exit.taxi.points.slice(1)),exit.taxi.goal);
 navLast=miniLast=-Infinity;
}
function updateAirportOps(dt){
 const o=p.airportOps;if(!o||p.crashing||p.ended)return;
 let {map}=o;
 if(o.stage==='starting'){
  o.timer-=dt;
  if(o.timer<=0){airportOpsSet('atGate');msg('Engines ready. Begin pushback when clear.')}
 }
 if(o.stage==='crossing'&&airportOpsOnRunway(o.crossing?.runway??airportRunways(map.airport)[2])){
  o.notice='Runway crossing requires clearance. Return to the hold line.';o.noticeUntil=p.log.time+5;
 }
 if(o.stage==='lineup'){
  if(p.ground&&airportOpsOnRunway(map.runway)&&Math.abs(headingError(map.runway.hd,p.hd))<12)o.runwaySeen=true;
  if(!p.ground&&o.runwaySeen){
   if(o.entryOnly){p.airportOps=null;$('flightmode').textContent=map.airport.code+' · DEPARTURE';return}
   airportOpsSet('flight');$('flightmode').textContent='JFK · RETURN TO 04L';
  }
 }
 if((o.stage==='flight'||o.stage==='approach')&&p.ground&&p.touch){
  if(o.stage==='approach'&&p.landedRunway!==runwayName(map.runway)){
   const runway=airportRunways(map.airport).find(r=>[runwayName(r),runwayName(reverseRunway(r))].includes(p.landedRunway));
   if(runway&&p.groundAirport===map.airport.id)o.map=map=buildTaxiArrival(map.airport,runway,p.landedRunway!==runwayName(runway));
  }
  if(p.landedRunway!==runwayName(map.runway)||p.groundAirport!==map.airport.id){
   airportOpsSet('otherRunway');msg('Runway '+runwayName(map.runway)+' was assigned for this arrival.');return;
  }
  airportOpsSet('rollout');
  $('flightmode').textContent=map.airport.code+' · TAXI TO '+map.gate.id;
 }
 if(o.stage==='parking'&&airportOpsStopped()&&p.brake&&airportOpsAt(map.gatePoint,9)&&Math.abs(headingError(o.exit?.heading??map.gateHeading,p.hd))<14){
  airportOpsSet('complete');finish('SUCCESS — parked at '+map.airport.code+' '+map.gate.id+'.');return;
 }

 o.refresh-=dt;if(o.refresh>0)return;
 o.refresh=.12;
 if(o.stage==='rollout'){
  const [u,along]=airportLocal(map.runway,p.x,p.z);
  if(!o.exit||Math.abs(u)<22&&along>o.exit.station+24&&(!o.backtrack||!map.stand&&along<o.exit.station+70))pickAirportOpsExit(o,along);
  const exit=map.exits.find(e=>Math.abs(along-e.station)<(map.stand?37:110)&&(e.side??1)*u>(map.stand?map.runway.width/2+5:28));
  if(exit){
   o.exit=exit;
   if(map.stand)routeArrivalToStand(o,exit.taxi);
   else airportOpsSet(exit.late?'crossing':'parking',exit.taxi);
   o.notice='';
  }
 }
 if(!o.route)return;
 const projection=airportOpsProjection(o.route,p.x,p.z,p.hd);
 const lookahead=clamp(12+p.v*2.7,13,43);
 const target=airportOpsRoutePoint(o.route,projection.along+lookahead);
 const turn=headingError(airportOpsHeading(target[0]-p.x,target[1]-p.z),p.hd);
 let taxiway='',nearest=22;
 for(const track of map.taxiways){
  const d=airportOpsProjection(track,...target,p.hd).distance;
  if(d<nearest){nearest=d;taxiway=track.name}
 }
 o.guide={...projection,target,turn,taxiway,remaining:Math.max(0,o.route.lengthAt.at(-1)-projection.along)};
}
function syncAirportOps(){
 const panel=$('gateFlightControls'),o=p.airportOps;
 panel.hidden=!o||!p.ground||tape.active;
 if(panel.hidden)return;
 const {stage,map,guide}=o,crossingName=o.crossing?runwayName(o.crossing.runway):'13L';
 const action=$('gateAction'),titles={
  cold:'COLD AT GATE '+map.gate?.id,starting:'ENGINE START',atGate:'GATE '+map.gate?.id,pushback:'PUSHBACK',
  departure:'TAXI TO '+runwayName(map.runway),lineup:'CLEARED FOR '+runwayName(map.runway),
  rollout:'RUNWAY ROLLOUT',crossing:'TAXI TO '+crossingName+' HOLD',parking:'TAXI TO '+(map.stand?'STAND ':'GATE ')+map.gate?.id,
  otherRunway:'ARRIVAL RUNWAY CHANGED',complete:'PARKED · '+map.gate?.id
 };
 $('gateTask').textContent=titles[stage];
 const buttons={cold:'Start engines',atGate:'Push back',departure:'Request takeoff clearance',crossing:'Request '+crossingName+' crossing'};
 action.hidden=!buttons[stage];action.disabled=paused||p.crashing||p.ended;
 if(buttons[stage])action.textContent=buttons[stage];
 $('brake').textContent='PARKING BRAKE';
 const clearance=stage==='departure'?takeoffClearance(map.runway,map.holding):null;
 let hint=o.noticeUntil>p.log.time?o.notice:'';
 if(clearance&&(clearance.ready||o.clearanceUntil>p.log.time||!guide||guide.remaining<90||airportOpsOnRunway(map.runway,1)))hint=clearance.hint;
 if(!hint&&stage==='starting')hint='Starting engines… '+Math.ceil(o.timer)+' s';
 if(!hint&&stage==='pushback')hint=Math.round(o.pushDistance/map.push.length*100)+'% · Tug steering';
 if(!hint&&stage==='atGate')hint='Parking brake set · idle throttle for pushback';
 if(!hint&&stage==='rollout'){
  hint=o.backtrack?'Slow down and turn back at the runway end for exit '+o.exit?.label:
   o.exit?'Slow to 12 kt or below for exit '+o.exit.label:'Brake for the next reachable exit';
 }
 if(!hint&&stage==='crossing'&&o.crossing&&airportOpsAt(o.crossing.point,18))hint='Stop at the yellow line and request crossing clearance';
 if(!hint&&stage==='lineup'&&takeoffAligned())hint='Runway '+runwayName(map.runway)+' · advance takeoff power';
 if(!hint&&guide){
  if(guide.distance>24)hint='Off route · rejoin the marked taxiway ahead or turn back safely';
  else if(stage==='parking'&&airportOpsAt(map.gatePoint,22))hint='Align at the stand, stop and set the parking brake';
  else{
   const turn=Math.abs(guide.turn)>19?(guide.turn>0?'Bear right':'Bear left'):'Follow centerline';
   hint=turn+(guide.taxiway?' on '+guide.taxiway:'')+' · '+o.route.goal+' · '+Math.round(guide.remaining)+' m';
  }
 }
 if(clearance&&!hint)hint=clearance.hint;
 if(!hint&&stage==='complete')hint='Parking brake set. Flight complete.';
 if(!hint&&stage==='lineup')hint='Line up with the runway centerline before advancing takeoff power.';
 $('gateHint').textContent=hint;
 $('gateChart').textContent=p.ground?'Ground chart':'Navigation chart';
}
function airportOpsGroundMap(){return !!p.airportOps&&(p.ground||p.airportOps.stage==='rollout')}
function drawAirportOpsChart(g,{point}){
 const o=p.airportOps;if(!o?.route||tape.active)return;
 const {points,lengthAt}=o.route,active=o.guide?.along??0;
 if(o.stage==='departure'){
  g.beginPath();
  for(const [i,[u,v]] of o.map.holding.outline.entries()){
   const [x,,z]=airportWorld(o.map.runway,u,v);
   g[i?'lineTo':'moveTo'](...point(x,z));
  }
  g.closePath();g.fillStyle='#ffd58b44';g.fill();
  g.strokeStyle='#ffd58b';g.lineWidth=1;g.stroke();
 }
 const start=Math.max(lengthAt[0],active-24);
 g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(...point(...airportOpsRoutePoint(o.route,start)));
 for(let i=1;i<points.length;i++)if(lengthAt[i]>start)g.lineTo(...point(...points[i]));
 g.strokeStyle='#17343d';g.lineWidth=5;g.stroke();g.strokeStyle='#6ff1d3';g.lineWidth=2.5;g.stroke();
 const [x,z]=point(...points.at(-1));
 g.fillStyle=o.stage==='departure'||o.stage==='crossing'?'#ffd58b':'#6ff1d3';
 g.fillRect(x-3,z-3,6,6);g.fillText(o.route.goal,x+8,z+13);
 g.lineCap='butt';g.lineJoin='miter';
}
function drawAirportOpsLead(){
 const o=p.airportOps;
 if(!o?.guide||!o.route||!p.ground||tape.active||o.guide.distance>27)return;
 if(o.crossing){
  const {point}=o.crossing,before=airportOpsRoutePoint(o.route,o.route.lengthAt.at(-1)-8);
  const dx=point[0]-before[0],dz=point[1]-before[1],len=Math.max(1,Math.hypot(dx,dz));
  const marking=[-1,1].map(side=>[point[0]+side*dz*9/len,point[1]-side*dx*9/len]);
  airportRibbon(marking,.8,v=>poly(v.map(([x,z])=>[x,terrainHeight(x,z)+.39,z]),'#ffd58b'));
 }
 const start=o.guide.along+8,end=Math.min(start+150,o.route.lengthAt.at(-1));
 for(let d=start;d+5<end;d+=13){
  const points=[airportOpsRoutePoint(o.route,d),airportOpsRoutePoint(o.route,d+5)];
  airportRibbon(points,.9,v=>poly(v.map(([x,z])=>[x,terrainHeight(x,z)+.38,z]),'#6ae2c3'));
 }
}

deskPage('gate','Gate ops',`
<label>JFK gate start<select id="gatePower"><option value="ready">Ready at G12</option><option value="cold">Cold at G12</option></select></label>
<div class="deskRow"><button id="gateDeparture" class="primary">Start at Gate G12</button><button id="gateArrival">Practice taxi-in at selected airport</button></div>
<div class="deskRow"><button id="runwayEntry">Practice runway entry at selected airport</button></div>
<p>Use light power and rudder for taxi turns. Follow the ground route on the navigation chart or minimap.</p>`);
$('gateStart').onclick=()=>showPage('gate');
$('runwayEntry').onclick=()=>beginAirportOps('runwayEntry');
$('gateDeparture').onclick=()=>beginAirportOps('gate');
$('gateArrival').onclick=()=>beginAirportOps('taxiArrival');
$('gateAction').onclick=airportOpsAction;
$('gateChart').onclick=()=>{
 if(flightExpanded){toggleMinimap();return}
 toggleNavigation();$('gateChart').blur();
 if(navOpen)$('navPanel').scrollIntoView({block:'nearest'});
};
