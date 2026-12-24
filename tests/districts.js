const requireDistrict=(ok,message)=>{if(!ok)throw Error(message)};
const result={};
const tabulatedParcels=airportDistricts.flatMap(s=>Object.keys(s.plan.zones));
requireDistrict(tabulatedParcels.length===21 && new Set(tabulatedParcels).size===21,'21 unique blueprint parcels');
requireDistrict(airportDistricts.reduce((n,s)=>n+s.routes.size,0)===14,'14 built alignments');
setTime(780);
renderDistance='5000';
const spot=(site,[x,z])=>[site.x+x,site.z+z];

for(const s of airportDistricts){
 $('airportSelect').value=s.id;
 $('airportSelect').dispatchEvent(new Event('change'));
 const r=airportRunways(activeAirport())[0];
 requireDistrict(r.x===s.plan.threshold36WorldM[0]&&r.z===s.plan.threshold36WorldM[1]&&
   r.length===s.plan.runway.endLocalM[1]&&r.width===s.plan.runway.widthM&&r.elev===s.plan.runway.elevationM,
   s.id+' unchanged runway');
 for(const [id,z] of Object.entries(s.plan.zones)){
  const built=s.placed.get(id)||[];
  const marks=s.marks.filter(m=>m.id===id);
  requireDistrict(built.length+marks.length>0,id+' constructed or protected');
  for(const part of built){
   requireDistrict(districtInParcel(s,id,districtBounds(part.footprint)),id+' bounds');
   requireDistrict(part.programHeight<=z.maxNewStructureHeightM,id+' height cap');
   requireDistrict(part.footprint.every(([x,z])=>districtWater(s,x,z)===null),id+' shoreline');
   requireDistrict(!part.footprint.some(([x,z])=>Object.values(s.plan.safeguards).some(q=>airportContains(q,x,z))),
    id+' flight reserve');
  }
  if(z.developmentMode==='preserve')requireDistrict(built.length===0,id+' buildings in reserve');
 }
 for(const route of s.routes.values()){
  const points=sampleGroundPath(route.points,25);
  const wet=points.filter(q=>waterAt(...spot(s,q))!==null).length;
  requireDistrict(route.kind==='pier'?wet>0&&wet<points.length:wet===0,route.id+' shore continuity');
  if(route.targetMaxFinishedGradePct){
   for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[u,v]=points[i];
    const grade=100*Math.abs(districtGround(s,x,z)-districtGround(s,u,v))/Math.hypot(u-x,v-z);
    requireDistrict(grade<=route.targetMaxFinishedGradePct+.1,route.id+' road grade '+grade);
   }
  }
 }
 const wall=s.structures.find(part=>part.parcelId&&part.programHeight>5).shell.find(f=>Math.abs(f.normal[1])<.01);
 const center=wall.v.reduce((sum,q)=>add(sum,mul(q,.25)),[0,0,0]);
 requireDistrict(visitSurfaceWorld({lo:center.map(n=>n-.7),hi:center.map(n=>n+.7)},t=>t.name==='airport district structure'),
  s.id+' collision geometry');
 aircraft='737';reset('takeoff');
 p.th=1;
 for(let i=0;i<8500&&p.ground&&!p.crashing;i++){
  if(p.v>profile().rotation-2)keys.pitchUp=true;
  runSteps(1);
 }
 keys.pitchUp=false;
 runSteps(92);
 requireDistrict(!p.ground&&!p.crashing&&p.y>r.elev,s.id+' departure');
 const touchdowns=[];
 for(const end of [r,reverseRunway(r)]){
  reset('landing');p.initialGlide=null;
  [p.x,p.y,p.z]=airportWorld(end,0,230,r.elev+.014);
  orient(end.hd,0);p.v=73;p.velocity=[p.forward[0]*73,-1.15,p.forward[2]*73];p.travel=unit(p.velocity);
  runSteps(3);
  requireDistrict(p.touch&&!p.crashing&&p.groundAirport===r.id,s.id+' touchdown '+runwayName(end));
  touchdowns.push(runwayName(end));
 }
 toggleMinimap();drawNavigation();toggleMinimap();
 for(const variant of ['canvas','webgl']){
  gpuMode=variant;draw();
  requireDistrict(variant!=='webgl'||gpuUsed,s.id+' renderer');
 }
 result[s.id]={parcels:Object.keys(s.plan.zones).length,routes:s.routes.size,touchdowns};
}

const w=districtSite('coast'),bridge=w.routes.get('W-R1').points.at(-1);
requireDistrict(metroArterials.some(({line})=>Math.hypot(line[0]-w.x-bridge[0],line[1]-w.z-bridge[1])<.01),
 'Harbor road joins the existing Golden Gate approach');
const e=districtSite('east'),taxi=e.routes.get('E-T1'),join=taxi.points[0];
for(const q of [join,[160,1845],[185,1870],[282,1990]]){
 requireDistrict(airportPaved(...spot(e,q)),'Paved cargo and taxi route at '+q);
}
requireDistrict(e.structures.filter(p=>p.name==='Parked narrow-body aircraft').length===3,'three Eastfield cargo stands');
requireDistrict(districtSite('ridge').placed.get('H03')?.length===1,'terrain-tested Highridge lookout');
result.cargoTaxiQuery=true;
return result;
