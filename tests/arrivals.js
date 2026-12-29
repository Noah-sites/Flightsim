const routes=[];
for(const airport of airports){
 const map=buildTaxiArrival(airport);
 for(const exit of map.exits){
  const samples=sampleGroundPath(exit.taxi.points,2);
  if(!samples.every(([x,z])=>airportAt(x,z)||airportPaved(x,z)))throw Error(airport.code+' '+exit.label+' unpaved');
 }
 routes.push(airport.code);
}
const results=[];
for(const id of ['lhr','dfw'])for(aircraft of ['737','hornet'])for(const long of [false,true]){
 selectedAirport=id;reset('taxiArrival');
 const {map}=p.airportOps,r=map.runway;
 if(long){
  p.initialGlide=null;
  [p.x,p.y,p.z]=airportWorld(r,0,r.length*.80,r.elev+2);
  orient(r.hd,4);p.v=aircraft==='737'?73:76;p.velocity=[p.forward[0]*p.v,-1,p.forward[2]*p.v];
 }else{
  $('course').value='final';toggleDirector(true);
 }
 let count=0;
 for(let i=0;i<9500&&!p.touch&&!p.crashing;i++){
  if(!p.ap)count++;
  keys.pitchUp=!long&&count>0&&count<(fighter()?8:12);
  runSteps(1);
 }
 neutral();updateAirportOps(.2);
 if(!p.touch||p.airportOps.stage!=='rollout'||!p.airportOps.exit)throw Error([id,aircraft,long,'managed touchdown',p.touch,p.airportOps.stage,p.y,p.log.landing?.sink]);
 results.push([id,aircraft,long,p.airportOps.exit.label]);
}
aircraft='737';selectedAirport='dfw';reset('taxiArrival');
const ops=p.airportOps,map=ops.map;
const crossing=airportRunways(map.airport)[1];
const point=u=>{const [x,,z]=airportWorld(crossing,u,500);return [x,z]};
p.ground=true;p.v=0;p.y=map.airport.elev;
routeArrivalToStand(ops,makeAirportOpsRoute([point(-120),point(120)],'Crossing test'));
if(ops.stage!=='crossing')throw Error('Crossing was not identified');
[p.x,p.z]=ops.crossing.point;p.v=3;airportOpsAction();
if(ops.stage!=='crossing')throw Error('Rolling aircraft cleared to cross');
p.v=0;airportOpsAction();
if(ops.stage!=='parking')throw Error('Stopped aircraft was not cleared');
ops.exit=map.exits[0];[p.x,p.z]=map.gatePoint;orient(ops.exit.heading,0);p.brake=true;
updateAirportOps(.2);
if(ops.stage!=='complete'||!p.ended)throw Error('Parking did not complete');
return {routes,results,crossing:true,parked:true};
