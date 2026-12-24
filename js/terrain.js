'use strict';
// Flightsim — terrain
let seed=183;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const fields=[],buildings=[],trees=[];

// Deterministic world tiles, in meters. The runway, original sightseeing district
// and launch complex remain at sea level. No random state is used for the terrain.
const TERRAIN_CELL=500,TERRAIN_TILE=2000,TERRAIN_VIEW=14500;
// Shared geographic plan: the bay widens away from its bridge narrows.
const BAY_SECTIONS=[[-8500,-8600,0],[-7500,-8800,850],[-5800,-8650,1750],[-3800,-8400,2050],[-1500,-8200,1720],[0,-8300,1450],[1800,-8300,983],[3400,-8500,1470],[5200,-8700,2020],[7100,-9000,1680],[8900,-9000,750],[10000,-8800,0]];
// Tidal inlet beyond the JFK-inspired campus, in the fictional world.
const JFK_INLET_SECTIONS=[[-13400,1190,0],[-13100,990,930],[-12400,740,1470],[-11700,563,1860],[-11000,795,1400],[-10570,1240,830],[-10340,1290,0]];
const LIBERTY_ISLAND={x:-8250,z:-2250,rx:235,rz:185};
const RIVER_SECTIONS=[[-4600,6100,80],[-3500,6220,90],[-1700,6500,115],[500,6360,100],[2400,6100,85],[4200,6200,77.5],[5900,6540,100],[7700,6900,60],[8700,7100,0]];
function baySection(z,sections=BAY_SECTIONS){
 if(z<sections[0][0]||z>sections.at(-1)[0])return null;
 for(let i=1;i<sections.length;i++){const a=sections[i-1],b=sections[i];if(z<=b[0]){const t=(z-a[0])/(b[0]-a[0]);return [mix(a[1],b[1],t),mix(a[2],b[2],t)]}}
 return null;
}
function jfkInletDistance(x,z){const s=baySection(z,JFK_INLET_SECTIONS);return s?Math.abs(x-s[0])-s[1]:Infinity}
function bayDistance(x,z){const s=baySection(z),r=baySection(z,RIVER_SECTIONS);return Math.min(s?Math.abs(x-s[0])-s[1]:Infinity,r?Math.abs(x-r[0])-r[1]:Infinity,jfkInletDistance(x,z))}
function libertyLand(x,z){return ((x-LIBERTY_ISLAND.x)/LIBERTY_ISLAND.rx)**2+((z-LIBERTY_ISLAND.z)/LIBERTY_ISLAND.rz)**2<=1}
function metroBay(x,z){return bayDistance(x,z)<0&&!libertyLand(x,z)&&!airportReserved(x,z)}
const LANDMARK_SITES={
 "Eiffel Tower": [
  -2350,
  1300,
  200
 ],
 "Great Pyramid of Giza": [
  -12500,
  4800,
  300
 ],
 "Statue of Liberty": [
  -8250,
  -2250,
  250
 ],
 "Big Ben": [
  2600,
  1100,
  100
 ],
 "Leaning Tower of Pisa": [
  2000,
  5100,
  100
 ],
 "Christ the Redeemer": [
  -11700,
  8800,
  160,
  710
 ],
 "Taj Mahal": [
  2600,
  5500,
  200
 ],
 "Sydney Opera House": [
  -6410,
  -1200,
  200
 ],
 "Burj Khalifa": [
  -3850,
  2600,
  160
 ],
 "Tokyo Tower": [
  4300,
  3400,
  130
 ],
 "Colosseum": [
  4900,
  4200,
  180
 ],
 "CN Tower": [
  -3050,
  3500,
  120
 ],
 "Space Needle": [
  2900,
  2100,
  100
 ],
 "Petronas Towers": [
  -4200,
  3100,
  150
 ],
 "Moai of Rapa Nui": [
  -11800,
  -7500,
  120
 ],
 "Golden Gate Bridge": [
  -8300,
  1800,
  1900
 ],
 "Stonehenge": [
  -12000,
  -3500,
  120
 ],
 "Chichen Itza": [
  10800,
  -5900,
  180
 ],
 "Empire State Building": [
  -3250,
  2300,
  130
 ],
 "Sagrada Familia": [
  4600,
  1500,
  140
 ],
 "Washington Monument": [
  -2000,
  4400,
  200
 ],
 "Brandenburg Gate": [
  2500,
  4000,
  120
 ],
 "Angkor Wat": [
  12000,
  9800,
  200
 ],
 "Tower Bridge": [
  6200,
  4200,
  200
 ],
 "Mount Rushmore": [
  -3800,
  13000,
  250,
  690
 ],
 "Louvre Pyramid": [
  4400,
  4800,
  120
 ],
 "Shanghai Tower": [
  3700,
  2800,
  150
 ],
 "Gateway Arch": [
  950,
  1250,
  450
 ]
};
const terrainPads={goldenGate:LANDMARK_SITES["Golden Gate Bridge"],stonehenge:LANDMARK_SITES["Stonehenge"],chichen:LANDMARK_SITES["Chichen Itza"],empire:LANDMARK_SITES["Empire State Building"],sagrada:LANDMARK_SITES["Sagrada Familia"],washington:LANDMARK_SITES["Washington Monument"],brandenburg:LANDMARK_SITES["Brandenburg Gate"],angkor:LANDMARK_SITES["Angkor Wat"],towerBridge:LANDMARK_SITES["Tower Bridge"],rushmore:LANDMARK_SITES["Mount Rushmore"],louvre:LANDMARK_SITES["Louvre Pyramid"],shanghai:LANDMARK_SITES["Shanghai Tower"]};
function terrainClamp(t){return Math.max(0,Math.min(1,t))}
function terrainSmooth(t){t=terrainClamp(t);return t*t*(3-2*t)}
function terrainHash(x,z){let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295}
function terrainNoise(x,z,s){x/=s;z/=s;const i=Math.floor(x),j=Math.floor(z),a=terrainSmooth(x-i),b=terrainSmooth(z-j);const u=terrainHash(i,j)*(1-a)+terrainHash(i+1,j)*a,v=terrainHash(i,j+1)*(1-a)+terrainHash(i+1,j+1)*a;return u*(1-b)+v*b}
// Inner sightseeing sites and airport have broad level foundations; hills
// grow gradually between districts. Padding accounts for the 500 m mesh.
const innerPads=Object.entries(LANDMARK_SITES).filter(([name])=>!["Golden Gate Bridge","Stonehenge","Chichen Itza","Empire State Building","Sagrada Familia","Washington Monument","Brandenburg Gate","Angkor Wat","Tower Bridge","Mount Rushmore","Louvre Pyramid","Shanghai Tower"].includes(name)).map(([,v])=>v).concat([[700,-900,200],[5400,-4400,1500]]);
// Local 100 m detail; boundaries align with the 500 m world grid.
const mountainRegions=[
 {site:LANDMARK_SITES['Christ the Redeemer'],bounds:[-14500,-10000,6000,11500],ridge:false},
 {site:LANDMARK_SITES['Mount Rushmore'],bounds:[-6500,-1000,10500,15500],ridge:true}
];
function mountainRelief(x,z){
 let hill=0;
 for(const m of mountainRegions){
  const [px,pz,,elevation]=m.site,dx=x-px,dz=z-pz;
  const d=m.ridge?Math.hypot(dx*.49,dz*1.18):Math.hypot(dx*.88,dz*1.10);
  if(d>2850)continue;
  const flat=m.ridge?100:82,fall=m.ridge?1650:1750;
  let h=elevation*(1-terrainSmooth((d-flat)/fall));
  h+=(terrainNoise(x+6700,z-2500,330)-.5)*85*terrainSmooth((d-flat)/350)*(1-terrainSmooth((d-900)/1000));
  hill=Math.max(hill,Math.max(0,h));
 }
 return hill;
}
function mountainCell(i,j){const x=i*TERRAIN_CELL,z=j*TERRAIN_CELL;return mountainRegions.find(m=>x>=m.bounds[0]&&x<m.bounds[1]&&z>=m.bounds[2]&&z<m.bounds[3])}

const outerPads=Object.values(terrainPads),allTerrainPads=innerPads.concat(outerPads);
const METRO_CENTERS=[{x:-3750,z:2650,name:'Westport',style:'modern'},{x:3650,z:2900,name:'Eastborough',style:'historic'}];
function metroProfile(x,z){
 const a=METRO_CENTERS[0],b=METRO_CENTERS[1],dA=Math.hypot(x-a.x,(z-a.z)*1.10),dB=Math.hypot(x-b.x,(z-b.z)*1.12);
 const d=Math.min(dA,dB),corridor=Math.hypot(Math.max(0,Math.abs(x)-3700),(z-4300)*1.6);
 // The two cities expanded around the airport, including both runway ends.
 const airportEdge=Math.hypot(Math.max(0,Math.abs(x)-620),Math.max(0,-550-z,z-3450));
 const airportUrban=.94*(1-terrainSmooth((airportEdge-750)/2600));
 const west=1-terrainSmooth((dA-900)/5100),east=1-terrainSmooth((dB-900)/5100);
 const merged=1-(1-west)*(1-east);
 const urban=Math.max(merged,airportUrban,.88*(1-terrainSmooth((corridor-350)/1900)));
 const styleBlend=terrainSmooth(.5+(dA-dB)/6500);
 const peak=Math.max(1-terrainSmooth(dA/1900),.82*(1-terrainSmooth(dB/1550)));
 return {d,dA,dB,urban,peak,styleBlend,airportEdge,side:dA<=dB?'modern':'historic',district:peak>.42?'core':urban>.72?'inner':urban>.38?'neighborhood':urban>.10?'suburb':'rural',corridor};
}
function metroAirportClear(x,z,h=0){
 if(Math.abs(x)<560&&z>-500&&z<3450)return false;
 const distance=z<0?-z:z>2800?z-2800:0;
 if(Math.abs(x)<Math.min(700,100+distance*.10)&&distance<6000&&h>Math.max(0,distance*.035-8))return false;
 return true;
}
function districtRelief(x,z){
 const airportDistance=Math.hypot(Math.max(0,Math.abs(x)-520),Math.max(0,-650-z,z-3500));
 let m=terrainSmooth((airportDistance-730)/1250);
 for(const [px,pz,r] of allTerrainPads)m=Math.min(m,terrainSmooth((Math.hypot(x-px,z-pz)-r-730)/950));
 return m*(1-metroProfile(x,z).urban*.94);
}
function terrainMask(x,z){
 const dx=Math.max(0,Math.abs(x)-6250),dz=Math.max(0,-7500-z,z-11500);
 let m=terrainSmooth(Math.hypot(dx,dz)/2200);
 for(const [px,pz,r] of allTerrainPads){const d=Math.hypot(x-px,z-pz);m=Math.min(m,terrainSmooth((d-r-710)/1000))}
 return m;
}
function terrainWater(x,z){
 // Keep lake surfaces out of the airport and landmark districts.
 return !airportReserved(x,z)&&terrainMask(x,z)>.85&&terrainNoise(x+47000,z-12000,7600)<.30&&terrainNoise(x,z,3500)<.65;
}
function naturalTerrainVertexHeight(x,z){
 const coast=bayDistance(x,z);if(coast<650)return 0;
 const hill=mountainRelief(x,z)*terrainSmooth((coast-650)/750);
 const mask=terrainMask(x,z),local=districtRelief(x,z);if(mask===0&&local===0)return hill;
 const broad=terrainNoise(x,z,10500),ridge=1-Math.abs(2*terrainNoise(x+21000,z-26000,4600)-1);
 const detail=terrainNoise(x-19000,z+14000,1400),rough=terrainNoise(x,z,600);
 const relief=Math.max(0,broad-.25)*1800+Math.pow(ridge,3)*Math.max(0,broad-.35)*2850+detail*220+rough*90;
 const basin=terrainSmooth((terrainNoise(x+47000,z-12000,7600)-.25)/.19);
 return Math.max(hill,Math.max(relief*mask*basin,local*(25+85*terrainNoise(x+8500,z-7000,3900)+28*terrainNoise(x,z,1200))*(1-mask))*terrainSmooth((coast-650)/1700));
}
function terrainVertexHeight(x,z){return jfkInletDistance(x,z)<0?0:airportTerrain(x,z,naturalTerrainVertexHeight(x,z))}
const terrainVertices=new Map(),terrainCells=new Map();
function cachedTerrainVertex(i,j){
 const key=i+','+j;if(terrainVertices.has(key))return terrainVertices.get(key);
 const v=[i*TERRAIN_CELL,terrainVertexHeight(i*TERRAIN_CELL,j*TERRAIN_CELL),j*TERRAIN_CELL];
 if(terrainVertices.size>=18000)terrainVertices.delete(terrainVertices.keys().next().value);terrainVertices.set(key,v);return v;
}
function terrainCellVertices(i,j){
 const key=i+','+j;if(terrainCells.has(key))return terrainCells.get(key);
 const v=[cachedTerrainVertex(i,j),cachedTerrainVertex(i+1,j),cachedTerrainVertex(i+1,j+1),cachedTerrainVertex(i,j+1)];
 if(terrainCells.size>=12000)terrainCells.delete(terrainCells.keys().next().value);terrainCells.set(key,v);return v;
}
// Fine grid shares the coarse edge heights, preventing cracks.
const MOUNTAIN_STEP=100,mountainVertices=new Map(),mountainCells=new Map();
function coarseHeight(x,z){
 const i=Math.floor(x/TERRAIN_CELL),j=Math.floor(z/TERRAIN_CELL),u=x/TERRAIN_CELL-i,v=z/TERRAIN_CELL-j;
 const [a,b,c,d]=terrainCellVertices(i,j).map(q=>q[1]);
 return u>=v?a+(b-a)*u+(c-b)*v:a+(c-d)*u+(d-a)*v;
}
function mountainVertex(i,j,m){
 const k=i+','+j;if(mountainVertices.has(k))return mountainVertices.get(k);
 const x=i*MOUNTAIN_STEP,z=j*MOUNTAIN_STEP,b=m.bounds;
 const edge=x===b[0]||x===b[1]||z===b[2]||z===b[3];
 const v=[x,edge?coarseHeight(x,z):terrainVertexHeight(x,z),z];mountainVertices.set(k,v);return v;
}
function mountainCellVertices(i,j,m){
 const k=i+','+j;if(mountainCells.has(k))return mountainCells.get(k);
 const v=[mountainVertex(i,j,m),mountainVertex(i+1,j,m),mountainVertex(i+1,j+1,m),mountainVertex(i,j+1,m)];mountainCells.set(k,v);return v;
}
function terrainSubcells(i,j){
 const m=mountainCell(i,j);if(!m)return [terrainCellVertices(i,j)];
 const n=TERRAIN_CELL/MOUNTAIN_STEP,out=[];
 for(let a=0;a<n;a++)for(let b=0;b<n;b++)out.push(mountainCellVertices(i*n+a,j*n+b,m));
 return out;
}
// Shared mesh and collision interpolation.
function terrainHeight(x,z){
 const i=Math.floor(x/TERRAIN_CELL),j=Math.floor(z/TERRAIN_CELL),u=x/TERRAIN_CELL-i,v=z/TERRAIN_CELL-j;
 const m=mountainCell(i,j);if(!m)return coarseHeight(x,z);
 const fi=Math.floor(x/MOUNTAIN_STEP),fj=Math.floor(z/MOUNTAIN_STEP),fu=x/MOUNTAIN_STEP-fi,fv=z/MOUNTAIN_STEP-fj;
 const [a,b,c,d]=mountainCellVertices(fi,fj,m).map(q=>q[1]);
 return fu>=fv?a+(b-a)*fu+(c-b)*fv:a+(c-d)*fu+(d-a)*fv;
}
function terrainColor(v){
 const y=v.reduce((s,q)=>s+q[1],0)/3,x=v.reduce((s,q)=>s+q[0],0)/3,z=v.reduce((s,q)=>s+q[2],0)/3;
 const slope=(Math.max(...v.map(q=>q[1]))-Math.min(...v.map(q=>q[1])))/Math.max(1,Math.hypot(v[1][0]-v[0][0],v[1][2]-v[0][2]));
 if(v.every(q=>q[1]<.5)&&terrainWater(x,z))return '#528c9e';
 if(y>1550)return slope>.6?'#b9c1c0':'#dce5e6';
 if(y>1050||slope>.95)return terrainHash(Math.floor(x/500),Math.floor(z/500))>.5?'#8f8c7d':'#777d75';
 if(y>600||slope>.5)return terrainNoise(x+9000,z,290)>.53?'#73836b':'#62775f';
 if(y>200)return '#527957';
 const urban=metroProfile(x,z).urban;
 if(urban>.4&&y<55&&slope<.13){const n=terrainNoise(x,z,900);return urban>.72?(n>.5?'#a3a89e':'#929a91'):(n>.5?'#a0a88c':'#919e7d')}
 const n=terrainNoise(x,z,1500);return n<.27?'#71885b':n<.48?'#819761':n<.7?'#789461':'#698654';
}
const terrainCache=new Map();
function terrainTile(i,j){
 const key=i+','+j;if(terrainCache.has(key)){const t=terrainCache.get(key);terrainCache.delete(key);terrainCache.set(key,t);return t}
 const faces=[],n=TERRAIN_TILE/TERRAIN_CELL;let high=0;
 for(let a=0;a<n;a++)for(let b=0;b<n;b++){
  for(const v of terrainSubcells(i*n+a,j*n+b)){
   for(const q of v)high=Math.max(high,q[1]);
   for(const ids of [[0,2,1],[0,3,2]]){const tri=ids.map(k=>v[k]),normal=cross(add(tri[1],mul(tri[0],-1)),add(tri[2],mul(tri[0],-1)));faces.push({v:tri,color:shade(terrainColor(tri),normal)})}
  }
 }
 const tile={x:(i+.5)*TERRAIN_TILE,z:(j+.5)*TERRAIN_TILE,high,faces};terrainCache.set(key,tile);
 if(terrainCache.size>256)terrainCache.delete(terrainCache.keys().next().value);
 return tile;
}
// Extended views preserve the physics mesh nearby. Two coarser rings sample
// the same elevations, with shared border vertices where the resolutions meet.
const HORIZON_TILE=4000,HORIZON_NEAR=14500,HORIZON_MIDDLE=31500;
const horizonTerrainCache=new Map();
let horizonInfrastructure;
let terrainRenderStats={range:0,detail:0,mid:0,far:0,faces:0};
function horizonInfrastructureTiles(){
 const keys=new Set();
 const cover=(x,z,u,v,pad)=>{
  for(let i=Math.floor((Math.min(x,u)-pad)/HORIZON_TILE);i<=Math.floor((Math.max(x,u)+pad)/HORIZON_TILE);i++){
   for(let j=Math.floor((Math.min(z,v)-pad)/HORIZON_TILE);j<=Math.floor((Math.max(z,v)+pad)/HORIZON_TILE);j++)keys.add(i+','+j);
  }
 };
 // Keep runways and regional pavement on their surveyed ground at every LOD.
 for(const a of airports)for(const r of airportRunways(a)){
  const [x,,z]=airportWorld(r,0,r.length);
  cover(r.x,r.z,x,z,a.style?3300:800);
 }
 for(const {line,width} of metroArterials)cover(...line,width);
 return keys;
}
function horizonTerrainLevel(i,j){
 if((horizonInfrastructure??=horizonInfrastructureTiles()).has(i+','+j))return 0;
 const distance=Math.hypot((i+.5)*HORIZON_TILE-cam.x,(j+.5)*HORIZON_TILE-cam.z);
 return distance<=HORIZON_NEAR?0:distance<=HORIZON_MIDDLE?1:2;
}
function horizonTerrainTile(i,j,level,edges){
 const key=[i,j,level,...edges].join(',');
 if(horizonTerrainCache.has(key)){
  const tile=horizonTerrainCache.get(key);
  horizonTerrainCache.delete(key);horizonTerrainCache.set(key,tile);
  return tile;
 }
 const span=level===1?1000:2000,x0=i*HORIZON_TILE,z0=j*HORIZON_TILE;
 const faces=[],vertices=new Map();
 function sample(x,z){
  const k=x+','+z;
  if(!vertices.has(k))vertices.set(k,[x,terrainHeight(x,z),z]);
  return vertices.get(k);
 }
 function face(a,b,c){
  const v=[a,b,c],n=cross(add(b,mul(a,-1)),add(c,mul(a,-1)));
  faces.push({v,color:shade(terrainColor(v),n)});
 }
 for(let ox=0;ox<HORIZON_TILE;ox+=span)for(let oz=0;oz<HORIZON_TILE;oz+=span){
  const x=x0+ox,z=z0+oz,u=x+span,v=z+span;
  const south=oz===0?edges[0]:span,east=ox+span===HORIZON_TILE?edges[1]:span;
  const north=oz+span===HORIZON_TILE?edges[2]:span,west=ox===0?edges[3]:span;
  if(south===span&&east===span&&north===span&&west===span){
   const a=sample(x,z),b=sample(u,z),c=sample(u,v),d=sample(x,v);
   face(a,c,b);face(a,d,c);
   continue;
  }
  const loop=[],center=sample((x+u)/2,(z+v)/2);
  for(let q=x;q<u;q+=south)loop.push(sample(q,z));
  for(let q=z;q<v;q+=east)loop.push(sample(u,q));
  for(let q=u;q>x;q-=north)loop.push(sample(q,v));
  for(let q=v;q>z;q-=west)loop.push(sample(x,q));
  for(let k=0;k<loop.length;k++)face(center,loop[(k+1)%loop.length],loop[k]);
 }
 const tile={x:x0+HORIZON_TILE/2,z:z0+HORIZON_TILE/2,level,faces};
 horizonTerrainCache.set(key,tile);
 if(horizonTerrainCache.size>360)horizonTerrainCache.delete(horizonTerrainCache.keys().next().value);
 return tile;
}
function terrainTileVisible(x,z,range,margin,radius){
 if(Math.hypot(x-cam.x,z-cam.z)>range+margin)return false;
 const q=trans([x,900,z]),depth=Math.max(0,q[2]);
 return q[2]+radius>=2&&Math.abs(q[0])<=depth*W/(2*F)+radius*1.5&&Math.abs(q[1])<=depth*H/(2*F)+radius*1.5;
}
function terrainTilesForView(range){
 const tiles=[];
 if(!extendedRenderDistance()){
  const ix=Math.floor(cam.x/TERRAIN_TILE),iz=Math.floor(cam.z/TERRAIN_TILE),n=Math.ceil(range/TERRAIN_TILE);
  for(let i=ix-n;i<=ix+n;i++)for(let j=iz-n;j<=iz+n;j++){
   if(terrainTileVisible((i+.5)*TERRAIN_TILE,(j+.5)*TERRAIN_TILE,range,1500,3400))tiles.push(terrainTile(i,j));
  }
  return tiles;
 }
 const ix=Math.floor(cam.x/HORIZON_TILE),iz=Math.floor(cam.z/HORIZON_TILE),n=Math.ceil(range/HORIZON_TILE);
 for(let i=ix-n;i<=ix+n;i++)for(let j=iz-n;j<=iz+n;j++){
  if(!terrainTileVisible((i+.5)*HORIZON_TILE,(j+.5)*HORIZON_TILE,range,2800,4700))continue;
  const level=horizonTerrainLevel(i,j);
  if(level===0){
   for(let u=i*2;u<i*2+2;u++)for(let v=j*2;v<j*2+2;v++){
    if(terrainTileVisible((u+.5)*TERRAIN_TILE,(v+.5)*TERRAIN_TILE,range,1500,3400))tiles.push(terrainTile(u,v));
   }
  }else{
   const spacing=[MOUNTAIN_STEP,1000,2000];
   const edges=[[i,j-1],[i+1,j],[i,j+1],[i-1,j]].map(([x,z])=>spacing[Math.min(level,horizonTerrainLevel(x,z))]);
   tiles.push(horizonTerrainTile(i,j,level,edges));
  }
 }
 return tiles;
}
function drawTerrain(){
 if(cam.y>40000)return;
 const range=renderRange('terrain'),tiles=terrainTilesForView(range);
 terrainRenderStats={range,detail:0,mid:0,far:0,faces:0};
 for(const tile of tiles){
  terrainRenderStats[tile.level===1?'mid':tile.level===2?'far':'detail']++;
  terrainRenderStats.faces+=tile.faces.length;
 }
 if(gpuFrame){for(const t of tiles)gpuStatic(t,()=>t.faces);return}
 const faces=[],projected=new Map();
 const projectVertex=q=>{let v=projected.get(q);if(!v){v=trans(q);projected.set(q,v)}return v};
 for(const tile of tiles)for(const f of tile.faces){
  const v=f.v.map(projectVertex);if(v.every(q=>q[2]<2))continue;
  if(!visiblePolygon(v))continue;
  faces.push({f,v,d:(v[0][2]+v[1][2]+v[2][2])/3});
 }
 terrainDepth.fill(0);terrainDepthActive=false;
 faces.sort((a,b)=>b.d-a.d);for(const {f,v} of faces){poly(f.v,f.color,v);rasterTerrainDepth(v)}
 sealTerrainDepth();terrainDepthActive=true;
}
// Limit collision work to cells intersected by the swept aircraft envelope.
const surfaceCells=new Map();
function collisionCells(i,j){
 const key=i+','+j;
 if(!surfaceCells.has(key)){
  if(surfaceCells.size>=64)surfaceCells.delete(surfaceCells.keys().next().value);
  surfaceCells.set(key,terrainSubcells(i,j).map(v=>({v,low:Math.min(...v.map(q=>q[1])),high:Math.max(...v.map(q=>q[1]))})));
 }
 return surfaceCells.get(key);
}
function terrainTrianglesIn(b){
 const out=[];
 if(b.lo[1]>3200)return out;
 const i0=Math.floor(b.lo[0]/TERRAIN_CELL),i1=Math.floor(b.hi[0]/TERRAIN_CELL),j0=Math.floor(b.lo[2]/TERRAIN_CELL),j1=Math.floor(b.hi[2]/TERRAIN_CELL);
 for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
  for(const {v,low,high} of collisionCells(i,j)){if((low===0&&high===0)||high<b.lo[1]||low>b.hi[1])continue;
   for(const ids of [[0,2,1],[0,3,2]]){const t=triangle(...ids.map(k=>v[k]),'mountain terrain');if(t&&overlaps(t,b))out.push(t)}
  }
 }
 return out;
}
