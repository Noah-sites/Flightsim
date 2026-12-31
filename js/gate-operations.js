'use strict';

const airportOpsModes={gate:'takeoff',runwayEntry:'takeoff',taxiArrival:'landing'};
let gateStartCold=false;
let jfkOperations;
let selectedJfkGate,selectedJfkRunway;
const jfkAirport=()=>airfieldLayouts.find(a=>a.id==='jfk');

function jfkDepartureEnds(){
 return airportRunways(jfkAirport()).flatMap(r=>[r,reverseRunway(r)])
  .filter(r=>r.length>=1800);
}

function gateFits(g,plane){
 const mesh=plane==='737'
  ? {span:boeing737Dimensions.span,length:boeing737Dimensions.nose-boeing737Dimensions.tail}
  : fleetDimensions[plane];
 const gap=Math.min(...airportGates(jfkAirport()).filter(other=>other!==g)
  .map(other=>Math.hypot(other.px-g.px,other.pz-g.pz)));
 return !!mesh&&(mesh.span??36)+12<gap&&(mesh.length??40)<48;
}

function jfkTaxiClear(airport,x,z){
 return airportPaved(x,z)&&!airport.structures?.some(part=>{
  if(part.base>4||Math.hypot(x-part.x,z-part.z)>part.radius+10)return false;
  const local=[x-airport.x,z-airport.z];
  return part.footprint.every((a,i)=>{
   const b=part.footprint[(i+1)%part.footprint.length];
   return (b[0]-a[0])*(local[1]-a[1])-(b[1]-a[1])*(local[0]-a[0])>=-9*Math.hypot(b[0]-a[0],b[1]-a[1]);
  });
 });
}

function jfkTaxiRoute(airport,start,end,runway,goal){
 if(runway.index===3){
  const marked=jfkMarkedTaxiRoute(airport,start,end,runway,goal);
  if(marked)return marked;
 }
 const step=runway.index===3?8:16,key=(x,z)=>x+','+z;
 const marks=airportTaxiRoutes(airport).flatMap(route=>sampleGroundPath(taxiMarkingPath(route),6))
  .map(([x,z])=>[x+airport.x,z+airport.z]);
 const grid=new Map(),cell=32;
 for(const point of marks){
  const id=key(Math.floor(point[0]/cell),Math.floor(point[1]/cell));
  if(!grid.has(id))grid.set(id,[]);
  grid.get(id).push(point);
 }
 const paintDistance=new Map();
 const distanceToPaint=(x,z)=>{
  const id=key(x,z);
  if(paintDistance.has(id))return paintDistance.get(id);
  const cx=Math.floor(x/cell),cz=Math.floor(z/cell);
  let best=35;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const [u,v] of grid.get(key(cx+i,cz+j))??[]){
   best=Math.min(best,Math.hypot(u-x,v-z));
  }
  paintDistance.set(id,best);return best;
 };
 const crossings=airportRunways(airport).filter(r=>r.index!==runway.index);
 const pavement=new Map();
 const clear=([x,z])=>{
  const id=key(x,z);
  if(!pavement.has(id)){
   const [u,v]=airportLocal(runway,x,z);
   const onAssigned=Math.abs(u)<runway.width/2+3&&v>0&&v<runway.length;
   const onOther=crossings.some(r=>{
    const [side,along]=airportLocal(r,x,z);
    return Math.abs(side)<r.width/2&&along>0&&along<r.length;
   });
   pavement.set(id,!onAssigned&&jfkTaxiClear(airport,x,z)&&(!onOther||distanceToPaint(x,z)<=11));
  }
  return pavement.get(id);
 };
 const edgeClear=(a,b)=>[1,.5,.25,.75].every(t=>clear([mix(a[0],b[0],t),mix(a[1],b[1],t)]));
 const open=[],seen=new Map();
 const estimate=point=>Math.hypot(point[0]-end[0],point[1]-end[1]);
 const add=(point,cost,parent)=>{
  const id=key(...point);
  if(seen.has(id)&&seen.get(id)<=cost)return;
  seen.set(id,cost);
  const node={point,cost,parent,score:cost+estimate(point)*1.45};
  let index=open.length;
  open.push(node);
  while(index>0){
   const parent=(index-1)>>1;
   if(open[parent].score<=node.score)break;
   open[index]=open[parent];index=parent;
  }
  open[index]=node;
 };
 const gx=Math.round(start[0]/step)*step,gz=Math.round(start[1]/step)*step;
 for(const dx of [-step,0,step])for(const dz of [-step,0,step]){
  const point=[gx+dx,gz+dz];
  if(edgeClear(start,point))add(point,Math.hypot(point[0]-start[0],point[1]-start[1]),null);
 }
 while(open.length){
  const node=open[0],last=open.pop();
  if(open.length){
   let index=0;
   while(index*2+1<open.length){
    let child=index*2+1;
    if(child+1<open.length&&open[child+1].score<open[child].score)child++;
    if(open[child].score>=last.score)break;
    open[index]=open[child];index=child;
   }
   open[index]=last;
  }
  if(node.cost!==seen.get(key(...node.point)))continue;
  if(estimate(node.point)<step*1.6&&edgeClear(node.point,end)){
   const points=[end];
   for(let n=node;n;n=n.parent)points.push(n.point);
   return makeAirportOpsRoute([start,...points.reverse()],goal);
  }
  for(const dx of [-step,0,step])for(const dz of [-step,0,step]){
   if(!dx&&!dz)continue;
   const point=[node.point[0]+dx,node.point[1]+dz];
   const cost=node.cost+Math.hypot(dx,dz)*(1+.022*distanceToPaint(...point));
   if(cost<(seen.get(key(...point))??Infinity)&&edgeClear(node.point,point))add(point,cost,node);
  }
 }
 return null;
}

function jfkMarkedTaxiRoute(airport,start,end,runway,goal){
 const nodes=[],cells=new Map(),cell=5;
 const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
 const clear=([x,z])=>{
  const [u,v]=airportLocal(runway,x,z);
  return !(Math.abs(u)<runway.width/2+3&&v>0&&v<runway.length)&&jfkTaxiClear(airport,x,z);
 };
 const segmentClear=(a,b)=>sampleGroundPath([a,b],2).every(clear);
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const connect=(a,b)=>{const cost=distance(nodes[a].point,nodes[b].point);nodes[a].links.push([b,cost]);nodes[b].links.push([a,cost])};
 for(const route of airportTaxiRoutes(airport)){
  let previous=null;
  for(const [x,z] of sampleGroundPath(taxiMarkingPath(route),3)){
   const point=[airport.x+x,airport.z+z];
   if(!clear(point)){previous=null;continue}
   const id=nodes.length;
   nodes.push({point,links:[],cost:Infinity,parent:null});
   for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
    for(const other of cells.get(key(point[0]+u*cell,point[1]+v*cell))??[]){
     if(distance(point,nodes[other].point)<=3.2&&segmentClear(point,nodes[other].point))connect(id,other);
    }
   }
   if(previous!=null&&segmentClear(point,nodes[previous].point))connect(id,previous);
   const bucket=key(...point);
   if(!cells.has(bucket))cells.set(bucket,[]);
   cells.get(bucket).push(id);previous=id;
  }
 }
 const open=[];
 // Join the nearest reachable paint, rather than cutting across the apron.
 const joins=nodes.map((node,i)=>({i,d:distance(start,node.point)}))
  .filter(({i,d})=>d<=65&&segmentClear(start,nodes[i].point));
 const nearest=Math.min(...joins.map(join=>join.d));
 for(const {i,d} of joins){
  if(d>nearest+5)continue;
  nodes[i].cost=d*3;open.push({i,cost:nodes[i].cost});
 }
 const target=new Set(nodes.flatMap((n,i)=>distance(end,n.point)<.05?[i]:[]));
 while(open.length){
  open.sort((a,b)=>b.cost-a.cost);
  const {i,cost}=open.pop(),node=nodes[i];
  if(cost!==node.cost)continue;
  if(target.has(i)){
   const points=[end];
   for(let n=i;n!=null;n=nodes[n].parent)points.push(nodes[n].point);
   return makeAirportOpsRoute([start,...points.reverse().filter((point,index,list)=>!index||distance(point,list[index-1])>.01)],goal);
  }
  for(const [next,delta] of node.links){
   if(cost+delta>=nodes[next].cost)continue;
   Object.assign(nodes[next],{cost:cost+delta,parent:i});open.push({i:next,cost:cost+delta});
  }
 }
 return null;
}

function buildPushbackGuide(airport,gate,start,hold,plane){
 const [nose,main]=tugGearStations(plane);
 const large=plane==='737';
 const span=large?boeing737Dimensions.span:fleetDimensions[plane].span;
 const tail=large?boeing737Dimensions.tail:-fleetDimensions[plane].length*.5;
 const poseClear=({point,heading})=>{
  const wheel=(side,ahead)=>tugPoint(...point,heading,side,ahead);
  return [wheel(0,nose),wheel(2,main),wheel(-2,main)].every(([x,z])=>airportPaved(x,z))&&
   [wheel(0,nose+2),wheel(0,tail),wheel(span/2,main),wheel(-span/2,main)]
    .every(([x,z])=>tugGroundClear(airport,x,z,true));
 };
 const gateHeading=(gate.hd+180)%360;
 let best=null;
 for(const straight of [36,44,52]){
  const turnStart=tugPoint(...start,gate.hd,0,straight);
  for(const side of [-1,1])for(const radius of [24,32]){
   const poses=Array.from({length:19},(_,i)=>{
    const angle=i*5;
    return {point:tugPoint(...turnStart,gate.hd,side*radius*(1-Math.cos(angle*rad)),radius*Math.sin(angle*rad)),
     heading:(gateHeading+side*angle+360)%360};
   });
   const lead=sampleGroundPath([start,turnStart],3).map(point=>({point,heading:gateHeading}));
   if(!lead.every(poseClear)||!poses.every(poseClear))continue;
   const {point:end,heading}=poses.at(-1);
   const toward=airportOpsHeading(hold[0]-end[0],hold[1]-end[1]);
   const score=Math.abs(headingError(toward,heading))+straight*.4+radius*.3;
   if(!best||score<best.score)best={score,heading,points:[start,...poses.map(pose=>pose.point)]};
  }
 }
 const route=makeAirportOpsRoute(best?.points??[start,tugPoint(...start,gate.hd,0,42)],'Pushback stop');
 route.stopHeading=best?.heading;
 return route;
}

function buildJfkDeparture(gate,runway,plane=aircraft){
 const airport=jfkAirport(),base=buildRunwayEntry(airport),name=runwayName(runway);
 const original=airportRunways(airport)[runway.index];
 const side=airportAirside.jfk.sides[original.index]*(original.hd===runway.hd?1:-1);
 const station=75;
 const point=(u,v)=>{const [x,,z]=airportWorld(runway,u,v);return [x,z]};
 const line=airportHoldOffset(runway);
 const bounds=[[line,station-19],[line+65,station-19],[line+65,station+19],[line,station+19]]
  .map(([u,v])=>[u*side,v]);
 if(side<0)bounds.reverse();
 const standard=name===runwayName(base.runway);
 const hold=standard?base.hold:point(side*(line+25),station);
 const start=[airport.x+gate.px,airport.z+gate.pz];
 const pushGuide=buildPushbackGuide(airport,gate,start,hold,plane);
 return {airport,runway,gate,gatePoint:start,gateHeading:(gate.hd+180)%360,hold,
  pushGuide,taxiways:base.taxiways,
  holding:standard?base.holding:{side,station,line,outline:bounds},
  line:standard?base.line:makeAirportOpsRoute(roundedTaxiPath([hold,point(side*24,station),point(0,station+25),point(0,station+120)]),'RWY '+name+' centerline')};
}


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
  let stop=d-32;
  if(map.airport.style==='jfk'){
   // Walk back to the painted clearance boundary, measured across the runway.
   for(stop=d;stop>0;stop=Math.max(0,stop-2)){
    const [u]=airportLocal(runway,...airportOpsRoutePoint(route,stop));
    if(Math.abs(u)>=airportHoldOffset(runway))break;
   }
  }
  const point=airportOpsRoutePoint(route,stop);
  const approach=route.points.filter((_,i)=>route.lengthAt[i]<stop).concat([point]);
  o.crossing={runway,point,route:makeAirportOpsRoute([point,...route.points.filter((_,i)=>route.lengthAt[i]>stop)],route.goal)};
  airportOpsSet('crossing',makeAirportOpsRoute(approach,'Hold short · '+runwayName(runway)));
  return;
 }
 o.crossing=null;
 airportOpsSet(o.departing?'departure':'parking',route);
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
 if(kind==='gate'){
  selectedAirport='jfk';$('airportSelect').value='jfk';
  const gates=airportGates(jfkAirport());
  selectedJfkGate=gates.find(g=>g.id===$('jfkGate').value&&gateFits(g,aircraft))??gates.find(g=>g.id==='G12');
  selectedJfkRunway=jfkDepartureEnds().find(r=>runwayName(r)===$('jfkRunway').value)??airportRunways(jfkAirport())[0];
 }
 gateStartCold=$('gatePower').value==='cold';
 $('consoleDeck').hidden=true;
 navTarget=null;navFollow=false;navScale=1;$('navFollow').classList.remove('active');
 $('navDestination').value='';
 reset(kind);
}
function initAirportOps(kind){
 const map=kind==='runwayEntry'?buildRunwayEntry(activeAirport()):kind==='taxiArrival'?buildTaxiArrival(activeAirport()):buildJfkDeparture(selectedJfkGate,selectedJfkRunway);
 if(kind==='runwayEntry'){
  [p.x,p.z]=map.hold;p.y=map.airport.elev;p.groundAirport=map.airport.id;p.brake=true;
  orient((map.runway.hd-map.holding.side*90+360)%360,0);p.travel=p.forward.slice();p.velocity=[0,0,0];
  p.airportOps={entryOnly:true,map,stage:'departure',refresh:0};
  airportOpsSet('departure',makeAirportOpsRoute([map.hold,map.line.points[1]],map.line.goal));
  msg('Stop behind the yellow line and request takeoff clearance.');
  return;
 }
 p.airportOps={stage:kind==='gate'?(gateStartCold?'cold':'atGate'):'approach',map,timer:0,refresh:0,departing:kind==='gate',runwaySeen:false};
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
 return stage==='cold'||stage==='starting'||stage==='tugApproach'||stage==='pushback';
}
function tugPoint(x,z,heading,side,ahead){
 const h=heading*rad;
 return [x+Math.cos(h)*side+Math.sin(h)*ahead,z-Math.sin(h)*side+Math.cos(h)*ahead];
}
function tugGearStations(plane=aircraft){
 return plane==='737'?[boeing737Dimensions.noseZ,boeing737Dimensions.mainZ]:
  [fleetGearSpecs[plane].nose[1],fleetGearSpecs[plane].main[1]];
}
function tugServicePath(map){
 const [nose]=tugGearStations(),[x,z]=map.gatePoint,h=map.gateHeading;
 const dock=tugPoint(x,z,h,0,nose+1.65);
 const end=tugPoint(...dock,h,0,2.5);
 for(const side of [1,-1]){
  const start=tugPoint(...end,h,side*9,0);
  const entry=tugPoint(...end,h,side*2,0);
  const points=[start,entry,end,dock];
  if(sampleGroundPath(points,1).every(([x,z])=>tugGroundClear(map.airport,x,z)))return points;
 }
 return null;
}
function tugGroundClear(airport,x,z,allowOverhang=false){
 if(!allowOverhang&&!airportPaved(x,z))return false;
 return !airport.structures?.some(part=>{
  if(part.base>2||Math.hypot(x-part.x,z-part.z)>part.radius+2)return false;
  const local=[x-airport.x,z-airport.z];
  return part.footprint.every((a,i)=>{
   const b=part.footprint[(i+1)%part.footprint.length];
   return (b[0]-a[0])*(local[1]-a[1])-(b[1]-a[1])*(local[0]-a[0])>=-Math.hypot(b[0]-a[0],b[1]-a[1]);
  });
 });
}
function updateTugService(dt,o,tug){
 const arriving=o.stage==='tugApproach';
 const route=tug.route,finish=route.lengthAt.at(-1);
 const remaining=finish-tug.distance;
 tug.distance=Math.min(finish,tug.distance+dt*Math.min(2.4,.55+remaining*.8));
 const next=airportOpsRoutePoint(route,tug.distance);
 if(!tugGroundClear(o.map.airport,...next)){
  if(arriving){p.tug=null;airportOpsSet(o.coldTug?'cold':'atGate');msg('Tug approach blocked. Request the tug again when clear.')}
  else tug.route=null;
  return;
 }
 const ahead=airportOpsRoutePoint(route,Math.min(finish,tug.distance+.4));
 if(Math.hypot(ahead[0]-next[0],ahead[1]-next[1])>.01)tug.hd=airportOpsHeading(ahead[0]-next[0],ahead[1]-next[1]);
 [tug.x,tug.z]=next;
 if(tug.distance<finish)return;
 tug.route=null;
 if(arriving){
  tug.hd=p.hd;tug.controlled=true;tug.speed=0;chase=null;neutral();
  airportOpsSet('pushback',o.map.pushGuide);
  msg('Tug connected. Release the parking brake to begin.');
 }
}
function updateAirportPushback(dt,gp){
 const o=p.airportOps,tug=p.tug;
 if(!o||!tug)return false;
 if(tug.route){
  updateTugService(dt,o,tug);
  return o.stage==='tugApproach'||tug.controlled;
 }
 if(!tug.controlled)return false;
 const braking=p.brake||controlHeld('wheelBrake')||gp.brake;
 const forward=strongest(Number(controlHeld('throttleUp')),gp.throttle);
 const target=braking?0:controlHeld('taxiBackup')?-2.9:Math.max(0,forward)*2.4;
 tug.speed+=clamp(target-tug.speed,-(braking?8:4)*dt,(braking?8:4)*dt);
 if(!tug.speed){p.backupSpeed=p.v=0;p.velocity=[0,0,0];return true}
 const steering=strongest(axis('yawRight','yawLeft'),gp.yaw);
 const [nose,main]=tugGearStations();
 const mainTrack=aircraft==='737'?boeing737Dimensions.mainX:fleetGearSpecs[aircraft].main[0];
 const span=aircraft==='737'?boeing737Dimensions.span:fleetDimensions[aircraft].span;
 const tail=aircraft==='737'?boeing737Dimensions.tail:-fleetDimensions[aircraft].length*.5;
 const airport=o.map.airport;
 const nearPavement=([x,z])=>airportPaved(x,z)||[[1.25,0],[-1.25,0],[0,1.25],[0,-1.25]]
  .some(([dx,dz])=>airportPaved(x+dx,z+dz));
 const articulation=headingError(p.hd,tug.hd);
 const maxTurn=Math.abs(tug.speed)*9*dt;
 const requested=steering*tug.speed*9*dt;
 const corrective=clamp(articulation,-maxTurn,maxTurn);
 const [mx,mz]=tugPoint(p.x,p.z,p.hd,0,main);
 let move;
 // Near the coupling limit, trim steering and keep rolling if a safe move exists.
 for(const turn of [requested,requested*.45,0,corrective]){
  const heading=(tug.hd+turn+360)%360;
  const [x,z]=tugPoint(tug.x,tug.z,heading,0,tug.speed*dt);
  const [nx,nz]=tugPoint(x,z,heading,0,-1.65);
  const aircraftHeading=airportOpsHeading(nx-mx,nz-mz);
  const angle=Math.abs(headingError(heading,aircraftHeading));
  if(angle>65||(angle>48&&angle>Math.abs(articulation)&&turn!==corrective))continue;
  const [px,pz]=tugPoint(nx,nz,aircraftHeading,0,-nose);
  const wheels=[[x,z],[nx,nz],tugPoint(px,pz,aircraftHeading,-mainTrack,main),tugPoint(px,pz,aircraftHeading,mainTrack,main)];
  const body=[[px,pz],tugPoint(px,pz,aircraftHeading,0,tail),
   tugPoint(px,pz,aircraftHeading,-span/2,main),tugPoint(px,pz,aircraftHeading,span/2,main)];
  if(!wheels.every(nearPavement)||![...wheels,...body].every(([x,z])=>tugGroundClear(airport,x,z,true)))continue;
  move={x,z,heading,px,pz,aircraftHeading};break;
 }
 if(!move){
  tug.speed=p.backupSpeed=p.v=0;p.velocity=[0,0,0];tug.blocked=true;return true;
 }
 const {x,z,heading,px,pz,aircraftHeading}=move;
 tug.blocked=false;
 p.velocity=[(px-p.x)/dt,0,(pz-p.z)/dt];
 p.x=px;p.z=pz;p.v=Math.max(0,tug.speed);p.backupSpeed=Math.max(0,-tug.speed);
 p.vy=0;p.y=groundLevel()-(p.gearCompression||0);orient(aircraftHeading,0);p.travel=p.forward.slice();
 Object.assign(tug,{x,z,hd:heading});
 return true;
}
function drawServiceTug(){
 const t=p.tug;if(!t)return;
 const y=terrainHeight(t.x,t.z);
 for(const [width,length,front,base,top,color] of [
  [2.35,3.8,0,.27,.9,'#dbad48'],[1.55,1.45,.66,.9,1.85,'#5d7887'],
  [.39,.85,-1.18,0,.52,'#292e33'],[.39,.85,1.18,0,.52,'#292e33']
 ]){
  const wheel=base===0;
  for(const [side,ahead] of wheel?[[-1.16,front],[1.16,front]]:[[0,front]]){
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>tugPoint(t.x,t.z,t.hd,side+a*width/2,ahead+b*length/2));
   const face=h=>corners.map(([x,z])=>[x,y+h,z]);
   const low=face(base),high=face(top);
   poly(high,color);
   for(let i=0;i<4;i++){const j=(i+1)%4;poly([low[i],low[j],high[j],high[i]],color)}
  }
 }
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
 const o=p.airportOps;if(!o||paused&&o.stage!=='pushback'||tape.active||p.crashing||p.ended)return;
 const {map}=o;
 if((o.stage==='atGate'||o.stage==='cold')&&airportOpsStopped()&&p.brake&&p.th<.02){
  const path=tugServicePath(map);
  if(!path){msg('The tug has no clear approach to this stand.');return}
  o.coldTug=o.stage==='cold';
  const [[x,z],[nx,nz]]=path;
  p.tug={x,z,hd:airportOpsHeading(nx-x,nz-z),speed:0,distance:0,controlled:false,
   route:makeAirportOpsRoute(path,'Nose gear')};
  airportOpsSet('tugApproach');p.th=p.engine=p.backupSpeed=0;$('throttle').value='0';neutral();
 }else if(o.stage==='tugApproach'){
  p.tug=null;airportOpsSet(o.coldTug?'cold':'atGate');
 }else if(o.stage==='pushback'){
  const tug=p.tug;
  tug.controlled=false;tug.speed=0;tug.distance=0;
  p.v=p.vy=p.backupSpeed=0;p.velocity=[0,0,0];p.brake=true;
  chase=null;neutral();
  const exit=[tug.x,tug.z],past=tugPoint(...exit,tug.hd,0,5);
  const options=[1,-1].map(side=>[exit,past,tugPoint(...past,tug.hd,side*12,5)]);
  const clear=options.find(points=>sampleGroundPath(points,1).every(point=>tugGroundClear(map.airport,...point)));
  tug.route=clear?makeAirportOpsRoute(clear,'Service stand'):null;
  if(!clear)p.tug=null;
  const routeBuilder=map.gate.id==='G12'&&runwayName(map.runway)==='04L'?jfkMarkedTaxiRoute:jfkTaxiRoute;
  const route=routeBuilder(map.airport,[p.x,p.z],map.hold,map.runway,'Hold short · '+runwayName(map.runway));
  if(o.coldTug){o.taxiAfterStart=route;o.timer=3.2;airportOpsSet('starting')}
  else if(route)routeArrivalToStand(o,route);
  else airportOpsSet('departure');
  msg(route?'Tug disconnected. Follow the taxi route to '+runwayName(map.runway)+'.':
   'Tug disconnected. No taxi guide from this position. Taxi manually to the '+runwayName(map.runway)+' hold-short line.');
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
  if(o.timer<=0){
   if(o.taxiAfterStart){routeArrivalToStand(o,o.taxiAfterStart);o.taxiAfterStart=null;msg('Engines ready. Follow the taxi guide.')}
   else if(o.coldTug){airportOpsSet('departure');msg('Engines ready. No taxi guide. Taxi manually to the hold-short line.')}
   else {airportOpsSet('atGate');msg('Engines ready. Begin pushback when clear.')}
  }
 }
 if(o.stage==='crossing'&&airportOpsOnRunway(o.crossing?.runway??airportRunways(map.airport)[2])){
  o.notice='Runway crossing requires clearance. Return to the hold line.';o.noticeUntil=p.log.time+5;
 }
 if(o.stage==='lineup'){
  if(p.ground&&airportOpsOnRunway(map.runway)&&Math.abs(headingError(map.runway.hd,p.hd))<12)o.runwaySeen=true;
  if(!p.ground&&o.runwaySeen){
   if(o.entryOnly||o.departing){p.airportOps=null;$('flightmode').textContent=map.airport.code+' · DEPARTURE';return}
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
   if(map.stand||!exit.late)routeArrivalToStand(o,exit.taxi);
   else airportOpsSet('crossing',exit.taxi);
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
  cold:'COLD AT GATE '+map.gate?.id,starting:'ENGINE START',atGate:'GATE '+map.gate?.id,tugApproach:'TUG APPROACHING',pushback:'PUSHBACK',
  departure:'TAXI TO '+runwayName(map.runway),lineup:'CLEARED FOR '+runwayName(map.runway),
  rollout:'RUNWAY ROLLOUT',crossing:'TAXI TO '+crossingName+' HOLD',parking:'TAXI TO '+(map.stand?'STAND ':'GATE ')+map.gate?.id,
  otherRunway:'ARRIVAL RUNWAY CHANGED',complete:'PARKED · '+map.gate?.id
 };
 $('gateTask').textContent=titles[stage];
 const buttons={cold:'Request tug',atGate:'Request tug',tugApproach:'Cancel tug',pushback:'Disconnect tug',departure:'Request takeoff clearance',crossing:'Request '+crossingName+' crossing'};
 action.hidden=!buttons[stage];action.disabled=paused&&stage!=='pushback'||p.crashing||p.ended;
 if(buttons[stage])action.textContent=buttons[stage];
 $('brake').textContent='PARKING BRAKE';
 const clearance=stage==='departure'?takeoffClearance(map.runway,map.holding):null;
 let hint=o.noticeUntil>p.log.time?o.notice:'';
 if(clearance&&(clearance.ready||o.clearanceUntil>p.log.time||!guide||guide.remaining<90||airportOpsOnRunway(map.runway,1)))hint=clearance.hint;
 if(!hint&&stage==='starting')hint='Starting engines… '+Math.ceil(o.timer)+' s';
 if(!hint&&stage==='pushback')hint=p.brake?'Parking brake set · press '+boundKey('brake')+' to release':
  p.tug?.blocked?'Clearance limit · pull forward to straighten, or disconnect':
  o.guide?.distance>5?'Outside pushback guide · steer toward the cyan lane':
  o.guide&&o.guide.remaining<=2?'At the stop marker · brake or disconnect':
  'Hold '+boundKey('taxiBackup')+' to follow the arrows'+(o.guide?' · '+Math.ceil(o.guide.remaining)+' m to stop':'');
 if(!hint&&stage==='tugApproach')hint='Waiting for automatic nose-gear hookup';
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
 const pushback=o.stage==='pushback';
 const start=pushback?0:Math.max(lengthAt[0],active-24);
 g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(...point(...airportOpsRoutePoint(o.route,start)));
 for(let i=1;i<points.length;i++)if(lengthAt[i]>start)g.lineTo(...point(...points[i]));
 g.strokeStyle='#17343d';g.lineWidth=5;g.stroke();g.strokeStyle=pushback?'#83eaff':'#6ff1d3';g.lineWidth=2.5;g.stroke();
 const [x,z]=point(...points.at(-1));
 g.fillStyle=pushback||o.stage==='departure'||o.stage==='crossing'?'#ffd58b':'#6ff1d3';
 g.fillRect(x-3,z-3,6,6);g.fillText(pushback&&o.route.stopHeading!=null?o.route.goal+' · nose '+String(Math.round(o.route.stopHeading)||360).padStart(3,'0')+'°':o.route.goal,x+8,z+13);
 g.lineCap='butt';g.lineJoin='miter';
}
function drawPushbackGuide(route){
 const length=route.lengthAt.at(-1);
 const line=(points,width,color)=>airportRibbon(points,width,vertices=>
  poly(vertices.map(([x,z])=>[x,terrainHeight(x,z)+.42,z]),color));
 const pose=distance=>{
  const [x,z]=airportOpsRoutePoint(route,distance);
  const [a,b]=airportOpsRoutePoint(route,Math.max(0,distance-1));
  const [c,d]=airportOpsRoutePoint(route,Math.min(length,distance+1));
  return {x,z,heading:airportOpsHeading(c-a,d-b)};
 };
 const mark=(distance,side,forward=0)=>{
  const {x,z,heading}=pose(distance);
  return tugPoint(x,z,heading,side,forward);
 };
 for(const side of [-1,1]){
  const rail=[];
  for(let d=0;d<length;d+=2)rail.push(mark(d,side*4));
  rail.push(mark(length,side*4));
  line(rail,.42,'#83eaff');
 }
 for(let d=6;d<length-3;d+=7){
  line([mark(d,-2,-1.8),mark(d,0,1),mark(d,2,-1.8)],.62,'#e1faff');
 }
 line([mark(length,-4,-3),mark(length,-4),mark(length,4),mark(length,4,-3)],1.15,'#ffd58b');
 if(route.stopHeading!=null){
  // The gold arrow points along the aircraft nose, opposite the backing path.
  line([mark(length,0,4),mark(length,0,-4)],.72,'#ffd58b');
  line([mark(length,-1.7,-2),mark(length,0,-4),mark(length,1.7,-2)],.72,'#ffd58b');
 }
}
function drawAirportOpsLead(){
 const o=p.airportOps;
 if(!o?.route||!p.ground||tape.active)return;
 if(o.stage==='pushback'){drawPushbackGuide(o.route);return}
 if(!o.guide||o.guide.distance>27)return;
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
<label>Gate <select id="jfkGate"></select></label>
<label>Runway <select id="jfkRunway"></select></label>
<label>JFK gate start<select id="gatePower"><option value="ready">Ready</option><option value="cold">Cold</option></select></label>
<div class="deskRow"><button id="gateDeparture" class="primary">Start at selected gate</button><button id="gateArrival">Practice taxi-in at selected airport</button></div>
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

for(const gate of airportGates(jfkAirport()))$('jfkGate').add(new Option(gate.id,gate.id));
$('jfkGate').value='G12';
for(const runway of jfkDepartureEnds())$('jfkRunway').add(new Option(runwayName(runway),runwayName(runway)));


