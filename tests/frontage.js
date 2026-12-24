const assertFrontage=(condition,message)=>{if(!condition)throw Error(message)};
const lineDistance=(x,z,a,b)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1];
 const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
 return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
};
const segments=(points,width)=>points.slice(1).map((p,i)=>({line:[...points[i],...p],width}));
const network={
 home:[[[447.5,400],[447.5,2660]],[[447.5,1800],[1625,1800]]],
 ridge:[highridgeBench.centerlineLocalM],
 coast:[districtSite('coast').routes.get('W-R1').points],
 east:[districtSite('east').connections.find(r=>r.id==='E03-ENTRY').points,
  districtSite('east').routes.get('E-R2').points,districtSite('east').routes.get('E-R1').points]
};
const results={};
for(const a of airports){
 const plan=terminalFrontagePlan[a.id],paths=terminalFrontagePaths(a),geometry=terminalFrontageGeometry(a);
 const existing=a.style?airportLandside[a.style].roads.map(road=>roundedTaxiPath(road)):network[a.id];
 const anchor=existing.flatMap((path,i)=>segments(path,i===0&&a.style?23:13.5));
 const roads=paths.flatMap(r=>segments(r.points,r.width));
 const tunnels=(plan.tunnels||[]).flatMap(path=>segments(path,13));
 const publicNetwork=metroRoadGraph([...anchor,...roads,...tunnels]).find(group=>group.includes(anchor[0]));
 assertFrontage(roads.every(road=>publicNetwork.includes(road)),a.code+' driveway reaches the existing access road');

 const taxi=airportTaxiRoutes(a).flatMap(r=>segments(roundedTaxiPath(r.points),r.width));
 for(const {width,points} of paths){
  airportRibbon(sampleGroundPath(points,12),width,poly=>{
   const average=poly.reduce((s,[x,z])=>[s[0]+x/4,s[1]+z/4],[0,0]);
   for(const [x,z] of [...poly,average]){
    assertFrontage(waterAt(a.x+x,a.z+z)===null&&!airportAt(a.x+x,a.z+z,20),a.code+' landside road clears water and runways');
    assertFrontage(!taxi.some(({line:[u,v,q,r],width})=>lineDistance(x,z,[u,v],[q,r])<width/2),a.code+' landside road clears active taxiways');
   }
  });
 }
 const hulls=a.style?airportBuildings(a).map(b=>b.footprint):buildings.filter(b=>
  Math.abs(b.x-a.x)<800&&Math.abs(b.z-a.z)<2000).map(b=>airportFootprint(b.x-a.x,b.z-a.z,b.w,b.d));
 for(const [name,x,z,dx,dz,curb] of plan.doors){
  assertFrontage(hulls.some(p=>p.some((q,i)=>lineDistance(x,z,q,p[(i+1)%p.length])<.1)),name+' door on a real terminal facade');
  const u=x+curb*dx,v=z+curb*dz;
  assertFrontage(paths.some(({points})=>points.some((p,i)=>i>0&&lineDistance(u,v,points[i-1],p)<3)),name+' doorstep links to a drop-off lane');
  assertFrontage(geometry.ground.some(f=>airportContains(f.v.map(([x,,z])=>[x,z]),a.x+u,a.z+v)),name+' asphalt is drawn at curb');
 }

 const [,x,z]=plan.doors[0];
 camera=()=>{
  F=cameraFocalLength();
  const forward=unit([0,-.8,1]),right=[1,0,0];
  cam={x:a.x+x,y:a.elev+510,z:a.z+z-580,forward,right,up:cross(forward,right)};
 };
 p.y=a.elev+510;renderDistance='5000';
 for(const renderer of ['canvas','webgl']){
  gpuMode=renderer;draw();
  assertFrontage(gpuUsed===(renderer==='webgl'),a.code+' renders in '+renderer);
 }
 results[a.code]=plan.doors.length;
}
return results;
