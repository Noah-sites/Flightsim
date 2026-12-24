'use strict';
const METRO_BLOCK=125,METRO_CHUNK=1000,metroChunks=new Map();
function metroHash(i,j,s=0){return terrainHash(i+Math.imul(s,92821),j+Math.imul(s,18313))}
function metroLand(x,z){return !airportReserved(x,z)&&!metroBay(x,z)&&bayDistance(x,z)>35&&Math.hypot(x-700,z+900)>275&&!(Math.abs(x)<560&&z>-500&&z<3450)}
function metroLotAllowed(x,z,w,d,h){
 const samples=[[x,z],[x+w,z],[x,z+d],[x+w,z+d],[x+w/2,z+d/2]];
 return !buildings.some(q=>x<q.x+q.w+8&&x+w>q.x-8&&z<q.z+q.d+8&&z+d>q.z-8)&&samples.every(([a,b])=>metroLand(a,b)&&metroAirportClear(a,b,h)&&!scenerySites.some(s=>(a-s.x)**2+(b-s.z)**2<(s.r+12)**2)&&waterAt(a,b)===null);
}
function metroChunk(i,j){const key=i+','+j;if(!metroChunks.has(key))metroChunks.set(key,{i,j,x:i*METRO_CHUNK,z:j*METRO_CHUNK,roads:[],lots:[],buildings:[]});return metroChunks.get(key)}
function metroBlock(i,j){
 const x=i*METRO_BLOCK,z=j*METRO_BLOCK,m=metroProfile(x+METRO_BLOCK/2,z+METRO_BLOCK/2);
 if(m.urban<.045||metroHash(i,j,2)>Math.min(.99,m.urban*1.3+.04))return null;
 if(!metroLand(x+METRO_BLOCK/2,z+METRO_BLOCK/2))return null;
 return {i,j,x,z,m,chunk:metroChunk(Math.floor(x/METRO_CHUNK),Math.floor(z/METRO_CHUNK))};
}
const metroBlocks=[];
for(let i=-75;i<76;i++)for(let j=-65;j<93;j++){const b=metroBlock(i,j);if(b)metroBlocks.push(b)}

function segmentBox(x,z,x2,z2,b,pad=0){
 if(Math.max(x,x2)<b.x-pad||Math.min(x,x2)>b.x+b.w+pad||
    Math.max(z,z2)<b.z-pad||Math.min(z,z2)>b.z+b.d+pad)return false;
 let lo=0,hi=1;
 for(const [p,d,min,max] of [[x,x2-x,b.x-pad,b.x+b.w+pad],[z,z2-z,b.z-pad,b.z+b.d+pad]]){
  if(Math.abs(d)<1e-9){if(p<min||p>max)return false;continue}
  const a=(min-p)/d,c=(max-p)/d;lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));if(lo>hi)return false;
 }
 return true;
}
function metroRoad(x,z,x2,z2,w,color='#626b70',access=false){
 const len=Math.hypot(x2-x,z2-z)||1,dx=-(z2-z)/len*w/2,dz=(x2-x)/len*w/2;
 const v=[[x+dx,z+dz],[x2+dx,z2+dz],[x2-dx,z2-dz],[x-dx,z-dz]];
 const samples=[...v,[(x+x2)/2,(z+z2)/2]];
 if(!samples.every(([a,b])=>(access||metroLand(a,b))&&waterAt(a,b)===null&&!scenerySites.some(s=>s.name&&s.style!=='bridge'&&s.style!=='harbor'&&(a-s.x)**2+(b-s.z)**2<(s.r*.82)**2))||buildings.some(b=>segmentBox(x,z,x2,z2,b,w/2)))return null;
 return {v:v.map(([a,b])=>[a,terrainHeight(a,b)+.17,b]),color,width:w,line:[x,z,x2,z2]};
}
const metroRoadKeys=new Set();
function addMetroRoad(c,x,z,x2,z2,w,color){
 const k=[x,z,x2,z2].join(',');if(metroRoadKeys.has(k))return;const r=metroRoad(x,z,x2,z2,w,color);if(r){metroRoadKeys.add(k);c.roads.push(r)}
}
for(const b of metroBlocks){
 const {i,j,x,z,chunk}=b,s=METRO_BLOCK,w=i%4===0?17:9,d=j%4===0?17:9;
 addMetroRoad(chunk,x,z,x+s,z,d);addMetroRoad(chunk,x,z,x,z+s,w);
 addMetroRoad(chunk,x+s,z,x+s,z+s,(i+1)%4===0?17:9);
 addMetroRoad(chunk,x,z+s,x+s,z+s,(j+1)%4===0?17:9);
}
const metroArterials=[];
const eastboroughApproach=[[2150,1650],[3000,2350],[3900,3250],[4750,3700]];
function metroRoute(route,w=24,access=false){
 for(let i=1;i<route.length;i++){
  const [x,z]=route[i-1],[a,b]=route[i],n=Math.ceil(Math.hypot(a-x,b-z)/100);
  for(let j=0;j<n;j++){const u=j/n,v=(j+1)/n,r=metroRoad(mix(x,a,u),mix(z,b,u),mix(x,a,v),mix(z,b,v),w,'#525e66',access);if(r)metroArterials.push(r)}
 }
}
// Airport ring and access streets curve around the enlarged arch park.
for(const route of [
 [[-1500,-1125],[1625,-1125],[1625,3875],[-1500,3875],[-1500,-1125]],
 [[-680,-1125],[-680,3875]],[[680,-1125],[680,625],[1625,625]],[[1625,1875],[680,1875],[680,3875]],
 eastboroughApproach,
 [[6322,4200],[6750,4200],[6750,4500]],[[6078,4200],[5750,4200]],
 [[-10900,1800],[-9788.5,1800]],[[-6811.5,1800],[-5750,1800],[-5750,4250],[5750,4250],[5750,2900]],
 [[-3750,2650],[-3750,4250]],[[3650,2900],[3650,4250]]
])metroRoute(route);
metroRoute([[-447.5,1800],[-1500,1800]],12,true);
metroRoute([[447.5,1800],[1625,1800]],12,true);
const highridgeRoadPath=roundedTaxiPath(highridgeRoadPlan.points,highridgeRoadPlan.unroundedTurns);
// Clip the ribbon against terrain triangles so the surface follows every fold
// in the pass, including places where the grade changes within a road segment.
function drapedRoadFaces(poly,color,lift){
 const faces=[],xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]);
 for(let i=Math.floor(Math.min(...xs)/TERRAIN_CELL);i<=Math.floor(Math.max(...xs)/TERRAIN_CELL);i++){
  for(let j=Math.floor(Math.min(...zs)/TERRAIN_CELL);j<=Math.floor(Math.max(...zs)/TERRAIN_CELL);j++){
   for(const cell of terrainSubcells(i,j))for(const indices of [[0,1,2],[0,2,3]]){
    let part=poly;
    for(let side=0;side<3&&part.length>=3;side++){
     const a=cell[indices[side]],b=cell[indices[(side+1)%3]],next=[];
     const offset=([x,z])=>(b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]);
     for(let k=0;k<part.length;k++){
      const p=part[k],q=part[(k+1)%part.length],u=offset(p),v=offset(q);
      if(u>=0)next.push(p);
      if((u<0&&v>0)||(u>0&&v<0))next.push(p.map((n,l)=>mix(n,q[l],u/(u-v))));
     }
     part=next;
    }
    if(part.length>=3)faces.push({color,v:part.map(([x,z])=>[x,terrainHeight(x,z)+lift,z])});
   }
  }
 }
 return faces;
}
function highridgeRoadRibbon(path,width,color){
 const samples=sampleGroundPath(path,28),segments=[];
 airportRibbon(samples,width+3.6,poly=>{
  const i=segments.length;
  segments.push({line:[...samples[i],...samples[i+1]],width,faces:drapedRoadFaces(poly,'#817f6a',.17)});
 });
 let i=0;
 airportRibbon(samples,width,poly=>segments[i++].faces.push(...drapedRoadFaces(poly,color,.24)));
 return segments;
}
const passAsphalt='#485356';
const highridgeRoadSegments=highridgeRoadRibbon(highridgeRoadPath,highridgeRoadPlan.widthM,passAsphalt);
const highridgeBench=airportDistrictPlan.ridge.routes.find(r=>r.id==='H-R1');
const highridgeThreshold=airportDistrictPlan.ridge.threshold36WorldM;
const highridgeBenchPath=highridgeBench.centerlineLocalM.map(([x,z])=>[highridgeThreshold[0]+x,highridgeThreshold[1]+z]);
const highridgeBenchLinks=highridgeRoadRibbon(highridgeBenchPath,highridgeBench.widthM,'#555e61');
const highridgeTurnPads=[highridgeRoadPath[0],...highridgeRoadPlan.unroundedTurns.map(i=>highridgeRoadPlan.points[i])];
for(const point of highridgeTurnPads){
 const [x,z]=point,segment=highridgeRoadSegments.find(r=>r.line[0]===x&&r.line[1]===z);
 const turnout=Array.from({length:12},(_,i)=>[x+9*Math.cos(i*Math.PI/6),z+9*Math.sin(i*Math.PI/6)]);
 segment.faces.push(...drapedRoadFaces(turnout,passAsphalt,.26));
}
metroArterials.push(...highridgeRoadSegments,...highridgeBenchLinks);
// Spatial intersection graph, including T-junctions and crossing arterials.
function metroRoadGraph(roads){
 const parent=roads.map((_,i)=>i),bins=new Map(),size=250;
 function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
 function join(i,j){const a=root(i),b=root(j);if(a!==b)parent[b]=a}
 function dist(x,z,a,b,c,d){const dx=c-a,dz=d-b,t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),0,1);return (x-a-dx*t)**2+(z-b-dz*t)**2}
 function touches(a,b){
  const [x,z,u,v]=a.line,[p,q,r,s]=b.line,dx=u-x,dz=v-z,ex=r-p,ez=s-q,det=dx*ez-dz*ex;
  if(x===p&&z===q||u===r&&v===s||x===r&&z===s||u===p&&v===q)return true;
  if(Math.abs(det)>1e-9){const t=((p-x)*ez-(q-z)*ex)/det,k=((p-x)*dz-(q-z)*dx)/det;if(t>=0&&t<=1&&k>=0&&k<=1)return true}
  const tol=Math.min(a.width,b.width)/2+.1;
  return Math.min(dist(x,z,p,q,r,s),dist(u,v,p,q,r,s),dist(p,q,x,z,u,v),dist(r,s,x,z,u,v))<=tol*tol;
 }
 for(let i=0;i<roads.length;i++){
  const a=roads[i],[x,z,u,v]=a.line,pad=a.width/2+1,seen=new Set();
  for(let j=Math.floor((Math.min(x,u)-pad)/size);j<=Math.floor((Math.max(x,u)+pad)/size);j++)for(let k=Math.floor((Math.min(z,v)-pad)/size);k<=Math.floor((Math.max(z,v)+pad)/size);k++){
   const key=j+','+k,list=bins.get(key)||[];
   for(const other of list)if(!seen.has(other)){seen.add(other);if(touches(a,roads[other]))join(i,other)}
   list.push(i);bins.set(key,list);
  }
 }
 const groups=new Map();for(let i=0;i<roads.length;i++){const k=root(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(roads[i])}
 return [...groups.values()].sort((a,b)=>b.length-a.length);
}
const metroBridgeLinks=[{line:[-9788.5,1800,-6811.5,1800],width:27.4,bridge:true},{line:[6078,4200,6322,4200],width:19,bridge:true}];
const allMetroRoads=[...metroChunks.values()].flatMap(c=>c.roads).concat(metroArterials);
const metroInitialComponents=metroRoadGraph(allMetroRoads.concat(metroBridgeLinks));
// Drop isolated orphan streets rather than leave disconnected road islands.
// Keep genuine bridge routes only if connected to the main network.
const metroConnected=new Set(metroInitialComponents[0]);
for(const c of metroChunks.values())c.roads=c.roads.filter(r=>metroConnected.has(r));
for(let i=metroArterials.length-1;i>=0;i--)if(!metroConnected.has(metroArterials[i]))metroArterials.splice(i,1);
const metroRoadAudit={initialComponents:metroInitialComponents.length,removed:allMetroRoads.filter(r=>!metroConnected.has(r)).length,bridges:metroBridgeLinks.filter(r=>metroConnected.has(r)).length};
// Index every retained road, including access roads, before assigning lots.
const metroRoadBins=new Map(),ROAD_LOT_GRID=250;
for(const r of [...metroChunks.values()].flatMap(c=>c.roads).concat(metroArterials)){
 const [x,z,u,v]=r.line,pad=r.width/2+2;
 for(let i=Math.floor((Math.min(x,u)-pad)/ROAD_LOT_GRID);i<=Math.floor((Math.max(x,u)+pad)/ROAD_LOT_GRID);i++)for(let j=Math.floor((Math.min(z,v)-pad)/ROAD_LOT_GRID);j<=Math.floor((Math.max(z,v)+pad)/ROAD_LOT_GRID);j++){
  const key=i+','+j;if(!metroRoadBins.has(key))metroRoadBins.set(key,[]);metroRoadBins.get(key).push(r);
 }
}
function metroRoadIntersects(b,pad=2){
 const seen=new Set();
 for(let i=Math.floor(b.x/ROAD_LOT_GRID);i<=Math.floor((b.x+b.w)/ROAD_LOT_GRID);i++)for(let j=Math.floor(b.z/ROAD_LOT_GRID);j<=Math.floor((b.z+b.d)/ROAD_LOT_GRID);j++){
  for(const r of metroRoadBins.get(i+','+j)||[]){if(seen.has(r))continue;seen.add(r);if(segmentBox(...r.line,b,r.width/2+pad))return true}
 }
 return false;
}
function metroChunkVisible(c,range=8500){
 if(Math.hypot(cam.x-c.x-500,cam.z-c.z-500)>range)return false;
 const q=trans([c.x+500,c.height??100,c.z+500]);return q[2]>-900&&Math.abs(q[0])<Math.max(0,q[2])*W/(2*F)+1100&&Math.abs(q[1])<Math.max(0,q[2])*H/(2*F)+1100;
}
const metroArterialChunks=new Map();
for(const r of metroArterials){
 const [x,z,u,v]=r.line,i=Math.floor((x+u)/2/METRO_CHUNK),j=Math.floor((z+v)/2/METRO_CHUNK),key=i+','+j;
 if(!metroArterialChunks.has(key))metroArterialChunks.set(key,{x:i*METRO_CHUNK,z:j*METRO_CHUNK,height:terrainHeight((i+.5)*METRO_CHUNK,(j+.5)*METRO_CHUNK),faces:[]});
 metroArterialChunks.get(key).faces.push(...(r.faces||[r]));
}
function drawMetroGround(){
 for(const c of metroChunks.values()){if(!metroChunkVisible(c,renderRange('road')))continue;const far=Math.hypot(cam.x-c.x-500,cam.z-c.z-500)>graphicQuality().roadDetail;if(gpuFrame){const key=(far?c.gpuRoadFar??={}:c.gpuRoadNear??={});gpuStatic(key,()=>far?c.roads.filter(r=>r.width>=17):c.roads)}else for(const r of c.roads)if(!far||r.width>=17)poly(r.v,r.color)}
 for(const c of metroArterialChunks.values()){
  if(!metroChunkVisible(c,renderRange('arterial')))continue;
  if(gpuFrame)gpuStatic(c,()=>c.faces);else for(const f of c.faces)poly(f.v,f.color);
 }
 drawMetroGarden();
}

const metroBuildings=[],metroParks=[];
const metroPalettes={modern:['#91a6b0','#6a8294','#b6c0bf','#71858b','#a5a8a1','#536c80'],historic:['#baab94','#a99d8d','#bcb8ad','#8c9395','#a4a49c','#7f919b']};
// Architectural variation is modeled as solid stepped volumes rather than
// painting a different shape over an inaccurate collision box.
function metroBuildingParts(b){
 const {x,z,w,d,h,base,seed,style}=b,parts=[];
 function part(insetX,insetZ,y,height,col=b.col,roof=b.roof,detail=b.detail){
  parts.push({x:x+w*insetX,z:z+d*insetZ,w:w*(1-2*insetX),d:d*(1-2*insetZ),base:base+y,h:height,col,roof,detail,style});
 }
 if(h>75&&style==='modern'&&seed>.28){
  const podium=h*(.14+.08*seed),crown=h*.10;
  part(0,0,0,podium,b.col,b.roof,'windows');
  part(.10,.10,podium,h-podium-crown,b.col,b.roof,'windows');
  part(.23,.23,h-crown,crown,'#8599a5','#aab5b9','');
 }else if(h>25&&style==='historic'&&seed>.42){
  const top=Math.min(4,h*.12);
  part(0,0,0,h-top);
  part(.13,.10,h-top,top,b.roof,b.roof,'');
 }else if(h>18&&seed>.60){
  const top=Math.min(3.5,h*.12);part(0,0,0,h-top);part(.27,.24,h-top,top,'#879399',b.roof,'');
 }else part(0,0,0,h);
 return parts;
}
function metroBuilding(b,x,z,w,d,h,style,n){
 if(!metroLotAllowed(x,z,w,d,h)||metroRoadIntersects({x,z,w,d}))return;
 const i=b.i,j=b.j,col=metroPalettes[style][Math.floor(metroHash(i,j,40+n)*metroPalettes[style].length)];
 const base=Math.min(terrainHeight(x,z),terrainHeight(x+w,z),terrainHeight(x,z+d),terrainHeight(x+w,z+d));
 const q={x,z,w,d,h,col,base,roof:style==='modern'?'#9aa7ad':metroHash(i,j,70+n)>.55?'#8d7766':'#8e8b80',detail:w>80?'hangar':'windows',style,block:b,seed:metroHash(i,j,60+n)};
 q.parts=metroBuildingParts(q);metroBuildings.push(q);b.chunk.buildings.push(q);b.chunk.maxH=Math.max(b.chunk.maxH||0,base+h);
}
function generateMetroBlock(b){
 const {x,z,m,i,j}=b,style=metroHash(i,j,101)<m.styleBlend?'historic':'modern',core=m.district==='core',density=m.urban;
 const logistics=(Math.abs(x)>560&&Math.abs(x)<950&&z>-400&&z<3300&&metroHash(i,j,103)<.62)||bayDistance(x+62,z+62)<450&&m.peak<.35;
 if(logistics){metroBuilding(b,x+15,z+15,91,82,8+18*metroHash(i,j,91),style,0);return}
 if(metroHash(i,j,5)<(core?(style==='historic'?.075:.035):.085)){metroParks.push(b);return}
 const n=core?(style==='modern'?3:4):m.district==='inner'?(style==='modern'?3:4):m.district==='neighborhood'?2:m.district==='suburb'?2:1;
 for(let k=0;k<n;k++){
  const lotStyle=metroHash(i,j,110+k)<m.styleBlend?'historic':'modern';
  const col=k%2,row=k>>1,shift=lotStyle==='historic'?(metroHash(i,j,7)-.5)*8:0,xx=x+12+col*54+shift,zz=z+12+row*54-shift;
  const low=['suburb','rural'].includes(m.district),w=low?12+metroHash(i,j,8+k)*10:style==='historic'?32+metroHash(i,j,8+k)*16:35+metroHash(i,j,8+k)*13,d=low?13+metroHash(i,j,15+k)*9:style==='historic'?39+metroHash(i,j,15+k)*10:36+metroHash(i,j,15+k)*12;
  const noise=metroHash(i,j,25+k),height=core?(style==='modern'?65+245*m.peak*Math.pow(noise,1.65):(k===0?40+175*m.peak*Math.pow(noise,1.5):18+95*m.peak*Math.pow(noise,2))):m.district==='inner'?18+62*density*noise:m.district==='neighborhood'?9+24*density*noise:4+7*noise;
  // Lower buildings at the approach edges rather than leaving wide empty lots.
  const cx=xx+w/2,cz=zz+d/2,nearApproach=m.airportEdge<1800&&(cz<0||cz>2800);
  let adjusted=height;
  if(nearApproach){while(adjusted>=4&&![[xx,zz],[xx+w,zz],[xx,zz+d],[xx+w,zz+d],[cx,cz]].every(([a,b])=>metroAirportClear(a,b,adjusted)))adjusted-=3}
  if(adjusted>=4)metroBuilding(b,xx,zz,w,d,adjusted,lotStyle,k);
 }
}
const METRO_ENABLED=['modern','historic'];
for(const b of metroBlocks)if(METRO_ENABLED.includes(b.m.side))generateMetroBlock(b);
// Public gardens occupy reserved, dry blocks. Decorative paths are flush;
// trees are added to the normal scenery/physics collection.
const metroGardenPatches=[];
for(const b of metroParks){
 const x=b.x+12,z=b.z+12;
 if(!metroLotAllowed(x,z,100,100,0)||metroRoadIntersects({x,z,w:100,d:100}))continue;
 const patch=(a,c,w,d,color)=>({v:[[a,c],[a+w,c],[a+w,c+d],[a,c+d]].map(([u,v])=>[u,terrainHeight(u,v)+.22,v]),color});
 const garden=[patch(x,z,100,100,'#799565'),patch(x+46,z,8,100,'#c8c1ad'),patch(x,z+46,100,8,'#c8c1ad')];
 metroGardenPatches.push({x,z,garden});
 for(const [dx,dz] of [[23,24],[76,24],[24,76],[76,76]])sceneTree(x+dx,z+dz,8+metroHash(b.i,b.j,dx+dz)*6,'broad');
}
function drawMetroGarden(){
 for(const g of metroGardenPatches){if(Math.hypot(cam.x-g.x,cam.z-g.z)>renderRange('garden'))continue;for(const f of g.garden)poly(f.v,f.color)}
}
// A distant low-rise block has a small aggregate visual silhouette. Tall
// buildings retain their individual forms; exact collisions always use parts.
for(const c of metroChunks.values()){
 const groups=new Map();c.towers=[];c.farBlocks=[];
 for(const b of c.buildings){
  if(b.h>=65){c.towers.push(b);continue}
  if(!groups.has(b.block))groups.set(b.block,[]);groups.get(b.block).push(b);
 }
 for(const bs of groups.values()){
  const x=Math.min(...bs.map(b=>b.x)),z=Math.min(...bs.map(b=>b.z)),x2=Math.max(...bs.map(b=>b.x+b.w)),z2=Math.max(...bs.map(b=>b.z+b.d)),base=Math.min(...bs.map(b=>b.base));
  const h=bs.reduce((n,b)=>n+b.h,0)/bs.length;
  c.farBlocks.push({x,z,w:x2-x,d:z2-z,base,h,col:bs[0].col,roof:bs[0].roof});
 }
}
const metroRenderCache=new Map();
function metroTouchRender(c){
 const key=c.i+','+c.j;metroRenderCache.delete(key);metroRenderCache.set(key,c);
 if(metroRenderCache.size>180){const k=metroRenderCache.keys().next().value,old=metroRenderCache.get(k);for(const b of old.buildings)for(const p of b.parts)p.mesh=null;for(const b of old.farBlocks)b.mesh=null;metroRenderCache.delete(k)}
}
function metroVisibleBuilding(b){
 const q=trans([b.x+b.w/2,b.base+b.h/2,b.z+b.d/2]),r=Math.hypot(b.w,b.h,b.d)/2;
 return q[2]+r>=2&&Math.abs(q[0])<=Math.max(0,q[2])*W/(2*F)+r&&Math.abs(q[1])<=Math.max(0,q[2])*H/(2*F)+r;
}
function drawMetroPart(b,detail=false,detailsOnly=false){
 const {x,z,w,d,h,base:y}=b;
 const visible=[cam.z<z,cam.x>x+w,cam.z>z+d,cam.x<x,cam.y>y+h];
 if(!visible.some(Boolean))return;
 if(!detailsOnly){const mesh=b.mesh??=gpuBoxFaces(b);for(let i=0;i<5;i++)if(visible[i])poly(mesh[i].v,mesh[i].lit)}
 if(!detail||!b.detail)return;
 // Close facade detail on the two visible sides; distant window bands would
 // alias into noise and are deliberately omitted.
 if(b.detail==='hangar'){if(visible[0])poly([[x+w*.13,y+1,z-.08],[x+w*.87,y+1,z-.08],[x+w*.87,y+h*.75,z-.08],[x+w*.13,y+h*.75,z-.08]],'#354a57');return}
 const step=b.style==='historic'?4.6:5.2,n=Math.min(16,Math.floor(h/step));
 for(let k=0;k<n;k++){
  const low=y+2+k*step,top=Math.min(y+h-.2,low+1.7);if(top<=low)break;
  const c=b.style==='historic'?'#676d70':'#456778';
  if(visible[0])poly([[x+w*.09,low,z-.08],[x+w*.91,low,z-.08],[x+w*.91,top,z-.08],[x+w*.09,top,z-.08]],c);
  if(visible[1])poly([[x+w+.08,low,z+d*.09],[x+w+.08,low,z+d*.91],[x+w+.08,top,z+d*.91],[x+w+.08,top,z+d*.09]],c);
  if(visible[2])poly([[x+w*.09,low,z+d+.08],[x+w*.91,low,z+d+.08],[x+w*.91,top,z+d+.08],[x+w*.09,top,z+d+.08]],c);
  if(visible[3])poly([[x-.08,low,z+d*.09],[x-.08,low,z+d*.91],[x-.08,top,z+d*.91],[x-.08,top,z+d*.09]],c);
 }
}
function drawMetroBuildings(){
 const cityRange=renderRange('city'),farRange=renderRange('far'),quality=graphicQuality(),near=Math.min(quality.near,cityRange*.5);
 for(const c of metroChunks.values()){
  if(!c.buildings.length||!metroChunkVisible(c,cityRange))continue;
  const distance=Math.hypot(cam.x-c.x-500,cam.z-c.z-500);
  // Do not use distant approximations anywhere near the aircraft or camera.
  // At short ranges use the existing block silhouettes beyond half the
  // selected range. Keep full detail around both the plane and the camera.
  const far=distance>near&&Math.hypot(p.x-c.x-500,p.z-c.z-500)>near;
  if(gpuFrame){
   const key=far?(distance<farRange?c.gpuFar??={}:c.gpuSkyline??={}):c.gpuNear??={};
   gpuStatic(key,()=>{const bs=far?c.towers:c.buildings,faces=bs.flatMap(b=>b.parts.flatMap(gpuBoxFaces));if(far&&distance<farRange)for(const b of c.farBlocks)faces.push(...gpuBoxFaces(b));return faces});
   if(!far&&distance<1500)for(const b of c.buildings)if(Math.hypot(cam.x-b.x-b.w/2,cam.z-b.z-b.d/2)<quality.detail&&metroVisibleBuilding(b))for(const part of b.parts)drawMetroPart(part,true,true);
   continue;
  }
  if(!far||distance<farRange||c.towers.length)metroTouchRender(c);
  if(far&&distance<farRange)for(const b of c.farBlocks)if(metroVisibleBuilding(b))drawMetroPart(b);
  const bs=far?c.towers:c.buildings;
  for(const b of bs){
   if(!metroVisibleBuilding(b))continue;
   const close=Math.hypot(cam.x-b.x-b.w/2,cam.z-b.z-b.d/2)<quality.detail;
   for(const part of b.parts)drawMetroPart(part,close);
  }
 }
}
// Lazily construct solid, independently indexed collision boxes. No visual
// distance/LOD setting can disable collision coverage.
const metroCollisionCache=new Map();
function visitMetroWorld(bounds,fn){
 const i0=Math.floor(bounds.lo[0]/METRO_CHUNK),i1=Math.floor(bounds.hi[0]/METRO_CHUNK),j0=Math.floor(bounds.lo[2]/METRO_CHUNK),j1=Math.floor(bounds.hi[2]/METRO_CHUNK);
 for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
  const c=metroChunks.get(i+','+j);if(!c?.buildings.length||bounds.lo[1]>(c.maxH||0)+1)continue;
  if(!c.bvh){c.bvh=buildBVH(c.buildings.flatMap(b=>b.parts.map(part=>convexBridgePart(boxCollisionFaces(part),'city building','box'))));metroCollisionCache.set(c.i+','+c.j,c);if(metroCollisionCache.size>32){const key=metroCollisionCache.keys().next().value;metroCollisionCache.get(key).bvh=null;metroCollisionCache.delete(key)}}
  if(visitBVH(c.bvh,bounds,fn))return true;
 }
 return false;
}
