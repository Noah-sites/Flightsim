const check=(ok,why)=>{if(!ok)throw Error(selectedAirport+' '+aircraft+': '+why)};
const planes=['737','concorde','f16','hornet','sr71'];
const departures={},landings={};
renderDistance='5000';
const assertWorld=(r,q,margin)=>airportAt(q[0],q[2],margin)?.id===r.id;
for(const a of airfieldLayouts){
 $('airportSelect').value=a.id;
 $('airportSelect').dispatchEvent(new Event('change'));
 check(selectedAirport===a.id,'airport selector');
 const runways=airportRunways(a);
 const routes=airportTaxiRoutes(a),gates=airportGates(a);
 check(new Set(runways.map(runwayName)).size===runways.length,'unique runway designators');
 check(gates.length>=10&&new Set(gates.map(g=>g.id)).size===gates.length,'numbered gates');
 check(a.structures.some(b=>b.name==='Control cab'),'control tower');
 for(const route of routes){
  const points=roundedTaxiPath(route.points);
  for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1].map((n,j)=>(n+points[i][j])*.5);
   check(airportPaved(a.x+x,a.z+z),'paved taxiway '+route.name);
   check(Math.abs(terrainHeight(a.x+x,a.z+z)-a.elev)<.45,'level taxiway '+route.name);
  }
 }
 for(const g of gates){
  check(airportPaved(a.x+g.px,a.z+g.pz),'paved stand '+g.id);
  check(!airportAt(a.x+g.px,a.z+g.pz,20),'stand clear of runway '+g.id);
 }
 for(const r of runways){
  for(const z of [55,r.length*.24,r.length*.5,r.length*.75,r.length-55]){
   for(const side of [-1,0,1]){
    const q=airportWorld(r,side*(r.width/2-1),z);
    check(assertWorld(r,q,0)&&Math.abs(terrainHeight(q[0],q[2])-r.elev)<.12,'runway surface '+runwayName(r));
   }
  }
  check(runwayName(reverseRunway(reverseRunway(r)))===runwayName(r),'reciprocal labels');
  for(const end of [r,reverseRunway(r)]){
   const q=airportWorld(end,0,-600,end.elev+34);
   check(terrainHeight(q[0],q[2])<q[1]-8,'final clearance '+runwayName(end));
  }
 }
 const shell=a.structures.find(b=>b.height>=17&&b.footprint.length>=4);
 const wall=shell.shell.find(f=>f.physical!==false&&Math.abs(f.normal[1])<.01);
 const v=wall.v.reduce((sum,q)=>add(sum,mul(q,.25)),[0,0,0]);
 const box={lo:v.map(n=>n-.7),hi:v.map(n=>n+.7)};
 check(visitSurfaceWorld(box,t=>t.name==='airport structure'),'terminal registered for physical collisions');
 const n=unit(wall.normal),center=add(v,mul(n,-1));
 check(airportCameraHeight(...center)>center[1],'camera stays outside terminal');
 aircraft='f16';reset('free');
 [p.x,p.y,p.z]=add(v,mul(n,18));p.y-=profile().height;
 orient(Math.atan2(-n[0],-n[2])/rad,0);
 p.velocity=mul(n,-44);p.v=44;
 const previous=pose();
 p.x-=n[0]*16;p.z-=n[2]*16;
 collisionStep(previous);
 check(p.crashing||p.structuralDamage>0||Object.keys(p.wingCuts||{}).length>0,'visible terminal shell contact');
 for(const plane of planes){
  aircraft=plane;keys.pitchUp=false;
  reset('takeoff');p.th=1;
  const r=runways[0],initial=airportLocal(r,p.x,p.z);
  check(p.ground&&Math.abs(initial[0])<.01&&initial[1]>0,'departure spawn');
  for(let i=0;i<8500&&p.ground&&!p.crashing;i++){
   if(p.v>profile().rotation-2)keys.pitchUp=true;
   runSteps(1);
  }
  keys.pitchUp=false;runSteps(145);
  check(!p.ground&&!p.crashing&&p.y>r.elev,'takeoff');
  departures[a.code+' '+aircraft]=Math.round(airportLocal(r,p.x,p.z)[1]);
  for(const landing of runways){
   reset('landing');
   const start=airportLocal(r,p.x,p.z);
   check(!p.ground&&start[1]<0&&p.y>r.elev,'approach spawn');
   p.initialGlide=null;
   [p.x,p.y,p.z]=airportWorld(landing,0,259,landing.elev+.013);
   const speed=aircraft==='sr71'?99:aircraft==='concorde'?83:72;
   orient(landing.hd,0);p.v=speed;
   p.velocity=[p.forward[0]*speed,-1.2,p.forward[2]*speed];p.travel=unit(p.velocity);
   runSteps(3);
   check(p.touch&&!p.crashing&&p.groundAirport===a.id,'touchdown '+runwayName(landing));
   landings[a.code]=(landings[a.code]||0)+1;
  }
 }
 // Check airport surfaces use existing steering and brake mechanics off the runway.
 const route=routes[0],start=route.points[0],next=route.points[1];
 const heading=Math.atan2(next[0]-start[0],next[1]-start[1])/rad;
 aircraft='737';reset('takeoff');
 p.x=a.x+start[0];p.z=a.z+start[1];p.y=a.elev;orient(heading,0);
 p.v=6;p.th=.11;p.engine=.11;p.velocity=groundVelocity();p.travel=unit(p.velocity);
 runSteps(180);
 check(p.ground&&!p.crashing&&!p.runwayExcursion&&groundSurface().type==='asphalt','taxi physics');
 syncMinimap();drawNavigation();
 setTime(1320);
 for(const view of ['canvas','webgl']){
  gpuMode=view;draw();
  check(view!=='webgl'||gpuUsed,'night WebGL');
 }
 setTime(780);gpuMode='canvas';
}
check([2.3,2.6,3,3.25,3.6].map(papiWhites).join(',')==='0,1,2,3,4','PAPI color sequence');
return {departures,landings};
