const requireAerial=(ok,message)=>{if(!ok)throw Error(message)};
const ridge=districtSite('ridge'),road=highridgeRoadSegments,bench=highridgeBenchLinks;
const junction=road.at(-1).line.slice(2);
requireAerial(String(road[0].line.slice(0,2))===String(highridgeBenchPath[0]),'bench junction');
requireAerial(metroArterials.some(r=>!r.faces&&String(r.line.slice(2))===String(junction)),
 'connection to the existing Eastborough arterial');
requireAerial([...road,...bench].every(r=>metroConnected.has(r)&&r.faces.length>0),'continuous pavement in the retained road network');

let length=0,maxGrade=0;
const samples=sampleGroundPath(highridgeRoadPath,4);
for(const [i,[x,z]] of samples.entries()){
 requireAerial(waterAt(x,z)===null&&!airportAt(x,z,80)&&
  Object.values(ridge.plan.safeguards).every(q=>!airportContains(q,x-ridge.x,z-ridge.z)), 'pass clears water and runway reserves');
 if(!i)continue;
 const [u,v]=samples[i-1],d=Math.hypot(x-u,z-v);
 length+=d;maxGrade=Math.max(maxGrade,100*Math.abs(terrainHeight(x,z)-terrainHeight(u,v))/d);
}
requireAerial(maxGrade<=15,'surveyed pass grade '+maxGrade);
for(const r of road)for(const f of r.faces){
 const [x,y,z]=f.v.reduce((sum,p)=>add(sum,mul(p,1/f.v.length)),[0,0,0]);
 requireAerial(waterAt(x,z)===null&&y>=terrainHeight(x,z)+.15,'pavement stays above the dry terrain');
}

const access=[['coast','W01-PARK',[519,250]],['coast','W03-QUAY',[1474,1016.5]],
 ['east','E03-ENTRY',[295,479]],['east','E02-CARGO',[408,1766]],['home','M01-PARK',[1256,2039]]];
for(const [id,key,[x,z]] of access){
 const site=districtSite(id),wx=site.x+x,wz=site.z+z;
 requireAerial(site.connections.some(c=>c.id===key)&&[...site.tiles.values()].some(tile=>
  tile.faces.some(f=>f.layer===3&&airportContains(f.v.map(p=>[p[0],p[2]]),wx,wz))),key+' visible pavement');
}
const coast=districtSite('coast'),ramp=coast.structures.find(p=>p.name==='Marina shore ramp');
const dock=coast.structures.find(p=>p.name==='Marina floating boardwalk');
const [dockX,dockZ]=coast.routes.get('W-P1').points[0];
requireAerial(ramp&&dock&&ramp.footprint.some(([x])=>x===dockX)&&
 Math.abs(ramp.height-dock.height)<.2&&coast.connections.find(c=>c.id==='W03-QUAY').points.at(-1)[1]===dockZ,
 'quay path and ramp join the existing boardwalk');

camera=()=>{
 F=cameraFocalLength();
 const forward=unit([0,-.14,1]),right=[1,0,0];
 cam={x:0,y:5700,z:0,forward,right,up:cross(forward,right)};
};
setTime(765);p.y=5700;camera();
const ranges={};
for(const distance of [30000,45000,60000]){
 renderDistance=String(distance);
 const tiles=terrainTilesForView(distance);
 const reaches=z=>tiles.some(t=>Math.abs(t.x)<4000&&Math.abs(t.z-z)<2500);
 requireAerial(reaches(41000)===(distance>=45000)&&reaches(54000)===(distance>=60000),'terrain actually reaches '+distance);
 for(const renderer of ['webgl','canvas']){
  gpuMode=renderer;draw();
  requireAerial(gpuUsed===(renderer==='webgl')&&terrainRenderStats.range===distance,'full frame '+renderer+' '+distance);
  requireAerial((terrainRenderStats.mid>0&&terrainRenderStats.far>0)===(distance>30000),'terrain LOD '+distance);
 }
 ranges[distance]=terrainRenderStats.faces;
}
requireAerial(ranges[45000]<ranges[30000]&&ranges[60000]>ranges[45000],'extended terrain draws more land with fewer faces');
return {roadKm:+(length/1000).toFixed(2),maxGrade:+maxGrade.toFixed(2),joinedRoadSegments:road.length+bench.length,
 airportAccess:access.length,terrainFaces:ranges};
