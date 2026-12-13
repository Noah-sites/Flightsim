// Run in a fresh page before other test suites.
const med=(fn,n=9)=>{
 const times=[];
 for(let i=-3;i<n;i++){const start=performance.now();fn();if(i>=0)times.push(performance.now()-start)}
 return +times.sort((a,b)=>a-b)[n>>1].toFixed(2);
};
const results={load:Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),
 world:[landmarks.length,worldTriangles.length,metroBuildings.length,metroRoadAudit.removed,airports.length]};
for(const d of ['5000','auto']){
 renderDistance=d;
 results['Canvas '+d]=med(draw);
}
renderDistance='5000';
results.free=med(()=>{reset('free');runSteps(120)},15);
results.final=med(()=>{reset('landing');runSteps(120)},15);
results.roll=med(()=>{reset('takeoff');p.th=1;runSteps(120)},15);
reset('free');shearWing(1,'benchmark',[12,0,0]);p.dent={point:[3,0,-4],depth:.12};
const original=aircraftFaces({effects:false});
results.mesh100=med(()=>{for(let i=0;i<100;i++)damagedFaces(original)});
results.debris=med(()=>{reset('free');p.y=18;crash('test');runSteps(120)});
reset('landing');gpuMode='webgl';
results['WebGL 5000']=med(draw,7);
if(!gpuUsed)throw Error(gpuError||'No WebGL');
results.gpu={...gpuStats};gpuMode='canvas';
return results;
