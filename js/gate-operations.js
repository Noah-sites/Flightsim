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

function jfkPaintNetwork(airport){
 if(airport.paintNetwork)return airport.paintNetwork;
 const segments=[],nodes=[],ids=new Map();
 const key=([x,z])=>Math.round(x*100)+','+Math.round(z*100);
 const node=point=>{
  const id=key(point);
  if(!ids.has(id)){ids.set(id,nodes.length);nodes.push({point,links:[]})}
  return ids.get(id);
 };
 const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
 const vector=(a,b)=>[b[0]-a[0],b[1]-a[1]];
 const inside=t=>t>=-1e-7&&t<=1+1e-7;
 const addSplit=(segment,t)=>segment.splits.push(clamp(t,0,1));
 for(const route of airportTaxiRoutes(airport)){
  const points=sampleGroundPath(taxiMarkingPath(route),30).map(([x,z])=>[x+airport.x,z+airport.z]);
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],delta=vector(a,b),length=Math.hypot(...delta);
   if(length<.01)continue;
   segments.push({a,b,delta,length,splits:[0,1]});
  }
 }
 for(let i=0;i<segments.length;i++){
  const p=segments[i];
  for(let j=i+1;j<segments.length;j++){
   const q=segments[j];
   if(Math.max(p.a[0],p.b[0])+.02<Math.min(q.a[0],q.b[0])||
      Math.max(q.a[0],q.b[0])+.02<Math.min(p.a[0],p.b[0])||
      Math.max(p.a[1],p.b[1])+.02<Math.min(q.a[1],q.b[1])||
      Math.max(q.a[1],q.b[1])+.02<Math.min(p.a[1],p.b[1]))continue;
   const offset=vector(p.a,q.a),det=cross(p.delta,q.delta);
   if(Math.abs(det)>1e-7){
    const t=cross(offset,q.delta)/det,u=cross(offset,p.delta)/det;
    if(inside(t)&&inside(u)){addSplit(p,t);addSplit(q,u)}
   }else if(Math.abs(cross(offset,p.delta))/p.length<.005){
    for(const [a,b] of [[p,q],[q,p]])for(const point of [b.a,b.b]){
     const [x,z]=vector(a.a,point),t=(x*a.delta[0]+z*a.delta[1])/(a.length*a.length);
     if(inside(t))addSplit(a,t);
    }
   }
  }
 }
 const edges=[];
 for(const segment of segments){
  let last;
  for(const t of segment.splits.sort((a,b)=>a-b)){
   const id=node([segment.a[0]+segment.delta[0]*t,segment.a[1]+segment.delta[1]*t]);
   if(last!=null&&last!==id){
    const a=nodes[last].point,b=nodes[id].point,length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const edge={a:last,b:id,length,samples:sampleGroundPath([a,b],3)};
    edges.push(edge);nodes[last].links.push(edge);nodes[id].links.push(edge);
   }
   last=id;
  }
 }
 return airport.paintNetwork={nodes,edges};
}

function jfkTaxiRoute(airport,start,end,runway,goal){
 const {routeCache=new Map(),clearCache=new Map()}=airport;
 airport.routeCache=routeCache;airport.clearCache=clearCache;
 const key=[runwayName(runway),...start,...end,goal].join(',');
 if(routeCache.has(key))return routeCache.get(key);
 const runwayKey=runway.index;
 if(!clearCache.has(runwayKey))clearCache.set(runwayKey,new Map());
 const route=planJfkTaxiRoute(airport,start,end,runway,goal,clearCache.get(runwayKey));
 if(routeCache.size>=1500)routeCache.clear();
 routeCache.set(key,route);
 return route;
}
function planJfkTaxiRoute(airport,start,end,runway,goal,clearEdges){
 const {nodes,edges}=jfkPaintNetwork(airport);
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const clear=([x,z])=>{
  const [u,v]=airportLocal(runway,x,z);
  return !(Math.abs(u)<runway.width/2+3&&v>0&&v<runway.length)&&jfkTaxiClear(airport,x,z);
 };
 const allowed=edge=>{
  if(!clearEdges.has(edge))clearEdges.set(edge,edge.samples.every(clear));
  return clearEdges.get(edge);
 };
 const joins=(point,limit)=>{
  const result=[];
  for(const edge of edges){
   const a=nodes[edge.a].point,b=nodes[edge.b].point,dx=b[0]-a[0],dz=b[1]-a[1];
   const t=clamp(((point[0]-a[0])*dx+(point[1]-a[1])*dz)/(edge.length*edge.length),0,1);
   const joint=[a[0]+t*dx,a[1]+t*dz],gap=distance(point,joint);
   if(gap>limit||!allowed(edge)||!sampleGroundPath([point,joint],2).every(clear))continue;
   result.push({edge,joint,gap,t});
  }
  return result;
 };
 const entries=joins(start,65),exits=joins(end,.08);
 if(!entries.length||!exits.length)return null;
 const targets=new Map();
 for(const {edge,joint,t} of exits){
  for(const [id,cost] of [[edge.a,t*edge.length],[edge.b,(1-t)*edge.length]]){
   if(cost<(targets.get(id)?.cost??Infinity))targets.set(id,{joint,cost});
  }
 }
 const nearest=Math.min(...entries.map(entry=>entry.gap));
 const open=[],costs=new Map();
 const bearing=(p,q)=>airportOpsHeading(q[0]-p[0],q[1]-p[1]);
 const turnBetween=(a,b)=>a==null?0:Math.abs(headingError(b,a));
 const add=(id,cost,parent,joint,incoming,heading)=>{
  const key=id+':'+incoming, previous=costs.get(key);
  if(previous!=null&&cost>=previous)return;
  costs.set(key,cost);
  const state={id,cost,key,parent,joint,heading,score:cost+distance(nodes[id].point,end)};
  let lo=0,hi=open.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(open[mid].score>state.score)lo=mid+1;else hi=mid}
  open.splice(lo,0,state);
 };
 for(const {edge,joint,gap,t} of entries){
  if(gap>nearest+9)continue;
  for(const [id,length] of [[edge.a,t*edge.length],[edge.b,(1-t)*edge.length]]){
   const entryHeading=gap>.5?bearing(start,joint):null;
   const heading=length>.05?bearing(joint,nodes[id].point):entryHeading;
   const turn=turnBetween(entryHeading,heading);
   if(turn>100)continue;
   add(id,gap*3+length+turn*.4,null,joint,'entry'+edge.a+'-'+edge.b,heading);
  }
 }
 let best;
 while(open.length){
  const state=open.pop(),{id,cost,score,key,heading}=state;
  if(cost!==costs.get(key))continue;
  if(best&&score>=best.cost)break;
  const target=targets.get(id);
  if(target){
   const turn=target.cost>.05?turnBetween(heading,bearing(nodes[id].point,target.joint)):0;
   if(turn<=100&&cost+target.cost+turn*.4<(best?.cost??Infinity))
    best={state,cost:cost+target.cost+turn*.4,joint:target.joint};
  }
  for(const edge of nodes[id].links){
   const next=edge.a===id?edge.b:edge.a;
   if(next===state.parent?.id||!allowed(edge))continue;
   const out=bearing(nodes[id].point,nodes[next].point),turn=turnBetween(heading,out);
   if(turn<=100)add(next,cost+edge.length+turn*.4+Math.max(0,turn-65)*2,state,null,id,out);
  }
 }
 if(!best)return null;
 const points=[end,best.joint];
 for(let state=best.state;state;state=state.parent){
  points.push(nodes[state.id].point);
  if(!state.parent)points.push(state.joint);
 }
 const painted=points.reverse();
 const entry=painted[0],forward=painted.find(point=>distance(entry,point)>.01);
 const route=makeAirportOpsRoute([start,...painted].filter((point,i,all)=>!i||distance(point,all[i-1])>.01),goal);
 route.entryHeading=forward?airportOpsHeading(forward[0]-entry[0],forward[1]-entry[1]):null;
 return route;
}

// Enable locally to bring back player-controlled tug steering.
const manualPushback=false;

function buildPushbackGuide(airport,gate,start,hold,runway,plane){
 const [nose,main]=tugGearStations(plane);
 const large=plane==='737';
 const track=large?boeing737Dimensions.mainX:fleetGearSpecs[plane].main[0];
 const span=large?boeing737Dimensions.span:fleetDimensions[plane].span;
 const tail=large?boeing737Dimensions.tail:-fleetDimensions[plane].length*.5;
 const poseClear=({point,heading})=>{
  const wheel=(side,ahead)=>tugPoint(...point,heading,side,ahead);
  return [wheel(0,nose+tugHitchOffset),wheel(0,nose),wheel(track,main),wheel(-track,main)]
   .every(([x,z])=>tugGroundClear(airport,x,z)&&!airportAt(x,z,3))&&
   [wheel(0,tail),wheel(span/2,main),wheel(-span/2,main)]
    .every(([x,z])=>tugGroundClear(airport,x,z,true));
 };
 const gateHeading=(gate.hd+180)%360,candidates=[];
 for(const straight of [28,36,44,52,64,78,92]){
  const turnStart=tugPoint(...start,gate.hd,0,straight);
  const lead=sampleGroundPath([start,turnStart],1).map(point=>({point,heading:gateHeading}));
  if(!lead.every(poseClear))continue;
  candidates.push(lead);
  for(const side of [-1,1])for(const radius of [25,34,45]){
   const steps=Math.ceil(radius*Math.PI/2);
   const arc=Array.from({length:steps},(_,i)=>{
    const angle=(i+1)*90/steps;
    return {point:tugPoint(...turnStart,gate.hd,side*radius*(1-Math.cos(angle*rad)),radius*Math.sin(angle*rad)),
     heading:(gateHeading+side*angle+360)%360};
   });
   if(arc.every(poseClear))candidates.push([...lead,...arc]);
  }
 }
 const clearEdges=new Map(),goal='Hold short · '+runwayName(runway);
 let best=null,bestTurn=Infinity,bestLength=Infinity;
 for(const poses of candidates){
  const {point:end,heading}=poses.at(-1);
  const taxi=jfkTaxiRoute(airport,end,hold,runway,goal,clearEdges);
  if(!taxi||taxi.entryHeading==null)continue;
  // The handoff has to satisfy the same short-distance turn check as the taxi route.
  const sharpHandoff=taxi.points.slice(1).some((point,i)=>{
   if(taxi.lengthAt[i]>35||taxi.lengthAt[i+1]-taxi.lengthAt[i]<=.01)return false;
   const previous=taxi.points[i];
   return Math.abs(headingError(airportOpsHeading(point[0]-previous[0],point[1]-previous[1]),heading))>100;
  });
  if(sharpHandoff)continue;
  const ahead=airportOpsRoutePoint(taxi,Math.min(20,taxi.lengthAt.at(-1)));
  const joinTurn=Math.abs(headingError(airportOpsHeading(ahead[0]-end[0],ahead[1]-end[1]),heading));
  if(joinTurn>105)continue;
  const turn=Math.round(Math.abs(headingError(taxi.entryHeading,heading)));
  const route=makeAirportOpsRoute(poses.map(p=>p.point),'Pushback stop');
  const length=route.lengthAt.at(-1);
  // Ignore small bearing differences between samples along the same painted line.
  if(turn>bestTurn||turn===bestTurn&&length>=bestLength)continue;
  bestTurn=turn;bestLength=length;
  route.headings=poses.map(p=>p.heading);
  route.stopHeading=heading;
  route.taxi=taxi;
  best=route;
 }
 return best;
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
 const pushGuide=buildPushbackGuide(airport,gate,start,hold,runway,plane);
 return {airport,runway,gate,gatePoint:start,gateHeading:(gate.hd+180)%360,hold,
  pushGuide,taxiways:base.taxiways,
  holding:standard?base.holding:{side,station,line,outline:bounds},
  line:standard?base.line:makeAirportOpsRoute(roundedTaxiPath([hold,point(side*24,station),point(0,station+25),point(0,station+120)]),'RWY '+name+' centerline')};
}


function buildJfkOperations(){
 const airport=jfkAirport(),runway=airportRunways(airport)[0];
 const gate=airportGates(airport).find(g=>g.id==='G12'),taxi=airportTaxiRoutes(airport);
 const world=([x,z])=>[airport.x+x,airport.z+z];
 const lead=taxi.find(r=>r.name==='Gate G12');
 const gatePoint=world([gate.px,gate.pz]),leadEnd=world(lead.points[0]);
 const exits=taxi.filter(r=>r.hold?.[0]===runway&&r.hold[2]>75&&!r.arrival).map((connector,index)=>{
  const points=taxiMarkingPath(connector).map(world),end=points.at(-1);
  const arrival=jfkTaxiRoute(airport,end,leadEnd,runway,'Gate '+gate.id);
  if(!arrival)return null;
  return {station:connector.hold[2],side:connector.hold[1],label:'K'+(index+2),threshold:points[0],
   taxi:makeAirportOpsRoute([...points,...arrival.points.slice(1),gatePoint],'Gate '+gate.id)};
 }).filter(Boolean);
 const runwayStation=station=>{const [x,,z]=airportWorld(runway,0,station);return [x,z]};
 return {airport,runway,gate,gatePoint,gateHeading:(gate.hd+180)%360,exits,runwayStation,
  taxiways:taxi.filter(r=>!r.hold).map(r=>({name:r.name,...makeAirportOpsRoute(taxiMarkingPath(r).map(world),r.name)})),
  beyondRunway:runwayStation(runway.length-24)};
}
function buildRunwayEntry(airport){
 const runway=airportRunways(airport)[0],holding=airportDepartureHold(airport);
 const point=(u,v)=>{const [x,,z]=airportWorld(runway,u,v);return [x,z]};
 const {spawn,side,station,line}=holding;
 const hold=point(...spawn),name=runwayName(runway);
 const lineup=airport.style==='jfk'?
  [...jfk04LLineupPath(holding),[0,station+118]].map(([u,v])=>point(u,v)):
  roundedTaxiPath([hold,point(side*line,station),point(side*24,station),point(0,station+22),point(0,station+118)]);
 return {airport,runway,holding,hold,taxiways:airportTaxiRoutes(airport).filter(r=>!r.hold).map(r=>({name:r.name,
  ...makeAirportOpsRoute(taxiMarkingPath(r).map(([x,z])=>[airport.x+x,airport.z+z]),r.name)})),
  line:makeAirportOpsRoute(lineup,'RWY '+name+' centerline')};
}
function buildTaxiArrival(airport,runway=airportRunways(airport)[0],reversed=false){
 if(airport.style==='jfk'&&runway.index===0&&!reversed)return jfkOperations??=buildJfkOperations();
 const direction=reversed?reverseRunway(runway):runway;
 const {side,parallel,offset,station}=airportArrivalStand(airport,runway);
 const stationForStand=station;
 const world=(u,v)=>{const [x,,z]=airportWorld(runway,u,v);return [x,z]};
 const runwayStation=v=>world(0,reversed?runway.length-v:v);
 const gatePoint=world(offset,station),gate={id:'P'+((runway.index??0)+1)};
 const goal='Stand '+gate.id;
 if(airport.style==='jfk'){
  const tracks=airportTaxiRoutes(airport);
  const worldPoint=([x,z])=>[airport.x+x,airport.z+z];
  const exits=tracks.filter(t=>t.arrival?.index===runway.index&&t.arrival.direction===(reversed?-1:1))
   .map(t=>{
    const {station,slot,along}=t.arrival;
    const standPath=tracks.find(t=>t.standIndex===runway.index&&t.standDirection===along);
    const mouth=station+t.arrival.direction*34+along*34,standEntry=stationForStand-along*24;
    const profile=jfkParallelProfile(runway).filter(([v])=>v>Math.min(mouth,standEntry)&&v<Math.max(mouth,standEntry));
    if(along<0)profile.reverse();
    const bridge=profile.map(([v,u])=>relativeAirfieldPoint(airport,runway,u,v));
    const points=[...t.points,...bridge,...standPath.points].map(worldPoint);
    return {station:reversed?runway.length-station:station,threshold:points[0],side:reversed?-side:side,
     label:String.fromCharCode(75+runway.index)+(slot+1),heading:airportOpsHeading(
      points.at(-1)[0]-points.at(-2)[0],points.at(-1)[1]-points.at(-2)[1]),
     taxi:makeAirportOpsRoute(points,goal)};
   }).sort((a,b)=>a.station-b.station);
  return {airport,runway:direction,gate,gatePoint,exits,runwayStation,taxiways:[],stand:true,
   beyondRunway:runwayStation(runway.length-25)};
 }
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
 const dock=tugPoint(x,z,h,0,nose+tugHitchOffset);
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
 if(arriving&&o.bridgeMove?.to&&p.log.time<o.bridgeMove.at+jfkBridgeSeconds)return;
 const route=tug.route,finish=route.lengthAt.at(-1);
 const remaining=finish-tug.distance;
 tug.distance=Math.min(finish,tug.distance+dt*Math.min(2.4,.55+remaining*.8));
 const next=airportOpsRoutePoint(route,tug.distance);
 if(!tugGroundClear(o.map.airport,...next)){
  if(arriving){p.tug=null;setJfkBridge(o,false,p.log.time);airportOpsSet(o.coldTug?'cold':'atGate');msg('Tug approach blocked. Request the tug again when clear.')}
  else tug.route=null;
  return;
 }
 const ahead=airportOpsRoutePoint(route,Math.min(finish,tug.distance+.4));
 if(Math.hypot(ahead[0]-next[0],ahead[1]-next[1])>.01)tug.hd=airportOpsHeading(ahead[0]-next[0],ahead[1]-next[1]);
 [tug.x,tug.z]=next;
 if(tug.distance<finish)return;
 tug.route=null;
 if(arriving){
  tug.hd=p.hd;tug.controlled=manualPushback;tug.speed=0;tug.distance=0;chase=null;neutral();
  p.brake=manualPushback;
  airportOpsSet('pushback',o.map.pushGuide);
  msg(manualPushback?'Tug connected. Release the parking brake to begin.':'Tug connected. Automated pushback in progress.');
 }
}
function updateAirportPushback(dt,gp){
 const o=p.airportOps,tug=p.tug;
 if(!o||!tug)return false;
 if(tug.route){
  updateTugService(dt,o,tug);
  return o.stage==='tugApproach'||o.stage==='pushback';
 }
 if(o.stage==='pushback'&&!manualPushback){
  updateAutomaticPushback(dt,gp,o,tug);
  return true;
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
  const [nx,nz]=tugPoint(x,z,heading,0,-tugHitchOffset);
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
const tugAxleOffset=1.18;
const tugHitchOffset=1.65;

function followTugHitch(tug,noseX,noseZ){
 // During reverse motion the hitch leads the rear axle. Aim the rear axle
 // along its own track and solve the chassis position from the nose gear.
 const rear=tugPoint(tug.x,tug.z,tug.hd,0,-tugAxleOffset);
 const dx=rear[0]-noseX,dz=rear[1]-noseZ;
 const travel=tugHitchOffset-tugAxleOffset-Math.hypot(dx,dz);
 if(Math.abs(travel)<1e-7){
  [tug.x,tug.z]=tugPoint(noseX,noseZ,tug.hd,0,tugHitchOffset);
  return;
 }
 const desired=airportOpsHeading(dx,dz);
 // Tire steering limits soften the transition from straight push into the arc.
 const maxTurn=Math.abs(travel)*.27/rad;
 const turn=clamp(headingError(desired,tug.hd),-maxTurn,maxTurn);
 tug.hd=(tug.hd+turn+360)%360;
 [tug.x,tug.z]=tugPoint(noseX,noseZ,tug.hd,0,tugHitchOffset);
 tug.curvature=turn*rad/travel;
}

function updateAutomaticPushback(dt,gp,o,tug){
 const route=o.map.pushGuide,finish=route.lengthAt.at(-1),remaining=finish-tug.distance;
 const braking=p.brake||controlHeld('wheelBrake')||gp.brake;
 const target=braking?0:Math.min(2.9,Math.sqrt(3*remaining));
 tug.speed+=clamp(target-tug.speed,-4*dt,1.8*dt);
 tug.distance=Math.min(finish,tug.distance+dt*tug.speed);
 const i=route.lengthAt.findIndex((distance,i)=>i>0&&distance>=tug.distance);
 const t=(tug.distance-route.lengthAt[i-1])/(route.lengthAt[i]-route.lengthAt[i-1]);
 const heading=(route.headings[i-1]+t*headingError(route.headings[i],route.headings[i-1])+360)%360;
 const [x,z]=airportOpsRoutePoint(route,tug.distance);
 p.velocity=[(x-p.x)/dt,0,(z-p.z)/dt];
 p.x=x;p.z=z;p.v=p.vy=0;p.backupSpeed=tug.speed;
 p.y=groundLevel()-(p.gearCompression||0);orient(heading,0);p.travel=p.forward.slice();
 const [nose]=tugGearStations();
 followTugHitch(tug,...tugPoint(x,z,heading,0,nose));
 if(tug.distance===finish)disconnectPushback(o,route.taxi);
}
function drawServiceTug(){
 const t=p.tug;if(!t)return;
 const y=terrainHeight(t.x,t.z);
 for(const [width,length,front,base,top,color] of [
  [2.35,3.8,0,.27,.9,'#dbad48'],[1.55,1.45,.66,.9,1.85,'#5d7887'],
  [.39,.85,-tugAxleOffset,0,.52,'#292e33'],[.39,.85,tugAxleOffset,0,.52,'#292e33']
 ]){
  const wheel=base===0;
  for(const [side,ahead] of wheel?[[-1.16,front],[1.16,front]]:[[0,front]]){
   const center=tugPoint(t.x,t.z,t.hd,side,ahead);
   const curvature=wheel&&ahead>0?(t.curvature??0):0;
   const steer=Math.atan2(2*tugAxleOffset*curvature,1-side*curvature)/rad;
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>
    tugPoint(...center,t.hd+steer,a*width/2,b*length/2));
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
function disconnectPushback(o,plannedTaxi){
 const {map}=o;
 const tug=p.tug;
 tug.controlled=false;tug.speed=0;tug.distance=0;tug.curvature=0;
 p.v=p.vy=p.backupSpeed=0;p.velocity=[0,0,0];p.brake=true;
 chase=null;neutral();
 const exit=[tug.x,tug.z],past=tugPoint(...exit,tug.hd,0,5);
 const options=[1,-1].map(side=>[exit,past,tugPoint(...past,tug.hd,side*12,5)]);
 const clear=options.find(points=>sampleGroundPath(points,1).every(point=>tugGroundClear(map.airport,...point)));
 tug.route=clear?makeAirportOpsRoute(clear,'Service stand'):null;
 if(!clear)p.tug=null;
 const route=plannedTaxi??jfkTaxiRoute(map.airport,[p.x,p.z],map.hold,map.runway,'Hold short · '+runwayName(map.runway));
 if(o.coldTug){o.taxiAfterStart=route;o.timer=3.2;airportOpsSet('starting')}
 else if(route)routeArrivalToStand(o,route);
 else airportOpsSet('departure');
 msg(route?'Tug disconnected. Follow the taxi route to '+runwayName(map.runway)+'.':
  'Tug disconnected. No taxi guide from this position. Taxi manually to the '+runwayName(map.runway)+' hold-short line.');
}
function airportOpsAction(){
 const o=p.airportOps;if(!o||paused&&o.stage!=='pushback'||tape.active||p.crashing||p.ended)return;
 const {map}=o;
 if((o.stage==='atGate'||o.stage==='cold')&&airportOpsStopped()&&p.brake&&p.th<.02){
  if(!map.pushGuide){msg('No clear pushback route from this stand.');return}
  const path=tugServicePath(map);
  if(!path){msg('The tug has no clear approach to this stand.');return}
  o.coldTug=o.stage==='cold';
  setJfkBridge(o,true,p.log.time);
  const [[x,z],[nx,nz]]=path;
  p.tug={x,z,hd:airportOpsHeading(nx-x,nz-z),speed:0,distance:0,controlled:false,
   route:makeAirportOpsRoute(path,'Nose gear')};
  airportOpsSet('tugApproach');p.th=p.engine=p.backupSpeed=0;$('throttle').value='0';neutral();
 }else if(o.stage==='tugApproach'){
  setJfkBridge(o,false,p.log.time);
  p.tug=null;airportOpsSet(o.coldTug?'cold':'atGate');
 }else if(o.stage==='pushback'){
  disconnectPushback(o);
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
 if(o.stage==='crossing'&&o.crossing&&airportOpsOnRunway(o.crossing.runway)){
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
   routeArrivalToStand(o,exit.taxi);
   o.notice='';
  }
 }
 if(!o.route)return;
 const projection=airportOpsProjection(o.route,p.x,p.z,p.hd);
 if(!projection){o.guide=null;return}
 const lookahead=clamp(12+p.v*2.7,13,43);
 const target=airportOpsRoutePoint(o.route,projection.along+lookahead);
 const turn=headingError(airportOpsHeading(target[0]-p.x,target[1]-p.z),p.hd);
 let taxiway='',nearest=22;
 for(const track of map.taxiways){
  const d=airportOpsProjection(track,...target,p.hd)?.distance??Infinity;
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
 const buttons={cold:'Request tug',atGate:'Request tug',tugApproach:'Cancel tug',pushback:manualPushback?'Disconnect tug':'End Pushback',departure:'Request takeoff clearance',crossing:'Request '+crossingName+' crossing'};
 action.hidden=!buttons[stage];action.disabled=paused&&stage!=='pushback'||p.crashing||p.ended;
 if(buttons[stage])action.textContent=buttons[stage];
 $('brake').textContent='PARKING BRAKE';
 const clearance=stage==='departure'?takeoffClearance(map.runway,map.holding):null;
 let hint=o.noticeUntil>p.log.time?o.notice:'';
 if(clearance&&(clearance.ready||o.clearanceUntil>p.log.time||!guide||guide.remaining<90||airportOpsOnRunway(map.runway,1)))hint=clearance.hint;
 if(!hint&&stage==='starting')hint='Starting engines… '+Math.ceil(o.timer)+' s';
 if(!hint&&stage==='pushback'&&!manualPushback)hint=p.brake?'Pushback paused · release the parking brake to resume':
  'Following the blue pushback guide'+(o.guide?' · '+Math.ceil(o.guide.remaining)+' m to stop':'');
 if(!hint&&stage==='pushback')hint=p.brake?'Parking brake set · press '+boundKey('brake')+' to release':
  p.tug?.blocked?'Clearance limit · pull forward to straighten, or disconnect':
  o.guide?.distance>5?'Outside pushback guide · steer toward the cyan lane':
  o.guide&&o.guide.remaining<=2?'At the stop marker · brake or disconnect':
  'Hold '+boundKey('taxiBackup')+' to follow the arrows'+(o.guide?' · '+Math.ceil(o.guide.remaining)+' m to stop':'');
 if(!hint&&stage==='tugApproach')hint=o.bridgeMove?.to&&p.log.time<o.bridgeMove.at+jfkBridgeSeconds?
  'Jet bridge retracting':'Waiting for automatic nose-gear hookup';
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
  const {points:routePoints,lengthAt}=o.route;
  const points=[airportOpsRoutePoint(o.route,d),...routePoints.filter((_,i)=>lengthAt[i]>d&&lengthAt[i]<d+5),
   airportOpsRoutePoint(o.route,d+5)];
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
