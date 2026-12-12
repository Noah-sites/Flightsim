'use strict';
// Flightsim — terrain
let seed=183;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const fields=[],buildings=[],trees=[];

// Deterministic world tiles, in meters. The runway, original sightseeing district
// and launch complex remain at sea level. No random state is used for the terrain.
const TERRAIN_CELL=500,TERRAIN_TILE=2000,TERRAIN_VIEW=14500;
// Shared geographic plan: the bay widens away from its bridge narrows.
const BAY_SECTIONS=[[-8500,-8600,0],[-7500,-8800,850],[-5800,-8650,1750],[-3800,-8400,2050],[-1500,-8200,1720],[0,-8300,1450],[1800,-8300,983],[3400,-8500,1470],[5200,-8700,2020],[7100,-9000,1680],[8900,-9000,750],[10000,-8800,0]];
const LIBERTY_ISLAND={x:-8250,z:-2250,rx:235,rz:185};
const RIVER_SECTIONS=[[-4600,6100,80],[-3500,6220,90],[-1700,6500,115],[500,6360,100],[2400,6100,85],[4200,6200,77.5],[5900,6540,100],[7700,6900,60],[8700,7100,0]];
function baySection(z,sections=BAY_SECTIONS){
 if(z<sections[0][0]||z>sections.at(-1)[0])return null;
 for(let i=1;i<sections.length;i++){const a=sections[i-1],b=sections[i];if(z<=b[0]){const t=(z-a[0])/(b[0]-a[0]);return [mix(a[1],b[1],t),mix(a[2],b[2],t)]}}
 return null;
}
function bayDistance(x,z){const s=baySection(z),r=baySection(z,RIVER_SECTIONS);return Math.min(s?Math.abs(x-s[0])-s[1]:Infinity,r?Math.abs(x-r[0])-r[1]:Infinity)}
function libertyLand(x,z){return ((x-LIBERTY_ISLAND.x)/LIBERTY_ISLAND.rx)**2+((z-LIBERTY_ISLAND.z)/LIBERTY_ISLAND.rz)**2<=1}
function metroBay(x,z){return bayDistance(x,z)<0&&!libertyLand(x,z)}
const terrainPads={
 goldenGate:[-8300,1800,1900],stonehenge:[-7400,-4400,450],
 chichen:[7300,-3800,450],empire:[7700,800,450],
 sagrada:[8300,4200,450],washington:[-5500,6800,450],
 brandenburg:[-5700,9600,450],angkor:[7800,9500,600],
 towerBridge:[2500,12700,650],rushmore:[-3800,13000,650],
 louvre:[3800,-8500,450],shanghai:[-300,-10400,450]
};
function terrainClamp(t){return Math.max(0,Math.min(1,t))}
function terrainSmooth(t){t=terrainClamp(t);return t*t*(3-2*t)}
function terrainHash(x,z){let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295}
function terrainNoise(x,z,s){x/=s;z/=s;const i=Math.floor(x),j=Math.floor(z),a=terrainSmooth(x-i),b=terrainSmooth(z-j);const u=terrainHash(i,j)*(1-a)+terrainHash(i+1,j)*a,v=terrainHash(i,j+1)*(1-a)+terrainHash(i+1,j+1)*a;return u*(1-b)+v*b}
// Inner sightseeing sites and airport have broad level foundations; hills
// grow gradually between districts. Padding accounts for the 500 m mesh.
const innerPads=[[-1450,1250,300],[-2650,2550,420],[-8250,-2250,250],[-1050,-1450,130],[-3350,-2200,140],[-1550,3750,160],[2600,3150,300],[-3500,650,300],[3950,4500,160],[1900,-2450,180],[3500,-750,310],[-4100,4300,150],[-4350,-850,180],[4950,2000,180],[1050,-4150,140],[950,1250,450],[700,-900,200],[5400,-4400,1500]];
const outerPads=Object.values(terrainPads),allTerrainPads=innerPads.concat(outerPads);
const METRO_CENTERS=[{x:-3750,z:2650,name:'Westport',style:'modern'},{x:3650,z:2900,name:'Eastborough',style:'historic'}];
function metroProfile(x,z){
 const a=METRO_CENTERS[0],b=METRO_CENTERS[1],dA=Math.hypot(x-a.x,(z-a.z)*1.10),dB=Math.hypot(x-b.x,(z-b.z)*1.12);
 const d=Math.min(dA,dB),corridor=Math.hypot(Math.max(0,Math.abs(x)-3700),(z-4300)*1.6);
 const urban=Math.max(1-terrainSmooth((d-900)/5100),.78*(1-terrainSmooth((corridor-350)/1900)));
 const peak=Math.max(1-terrainSmooth(dA/1900),.82*(1-terrainSmooth(dB/1550)));
 return {d,dA,dB,urban,peak,side:dA<=dB?'modern':'historic',district:peak>.42?'core':urban>.72?'inner':urban>.38?'neighborhood':urban>.10?'suburb':'rural',corridor};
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
 for(const [px,pz,r] of outerPads){const d=Math.hypot(x-px,z-pz);m=Math.min(m,terrainSmooth((d-r-710)/1000))}
 return m;
}
function terrainWater(x,z){
 // Keep lake surfaces out of the airport and landmark districts.
 return terrainMask(x,z)>.85&&terrainNoise(x+47000,z-12000,7600)<.30&&terrainNoise(x,z,3500)<.65;
}
function terrainVertexHeight(x,z){
 const coast=bayDistance(x,z);if(coast<650)return 0;
 const mask=terrainMask(x,z),local=districtRelief(x,z);if(mask===0&&local===0)return 0;
 const broad=terrainNoise(x,z,10500),ridge=1-Math.abs(2*terrainNoise(x+21000,z-26000,4600)-1);
 const detail=terrainNoise(x-19000,z+14000,1400),rough=terrainNoise(x,z,600);
 const relief=Math.max(0,broad-.25)*1800+Math.pow(ridge,3)*Math.max(0,broad-.35)*2850+detail*220+rough*90;
 const basin=terrainSmooth((terrainNoise(x+47000,z-12000,7600)-.25)/.19);
 return Math.max(relief*mask*basin,local*(25+85*terrainNoise(x+8500,z-7000,3900)+28*terrainNoise(x,z,1200))*(1-mask))*terrainSmooth((coast-650)/1700);
}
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
// The same diagonal and linear interpolation are used by the mesh and physics.
function terrainHeight(x,z){
 const i=Math.floor(x/TERRAIN_CELL),j=Math.floor(z/TERRAIN_CELL),u=x/TERRAIN_CELL-i,v=z/TERRAIN_CELL-j;
 const [a,b,c,d]=terrainCellVertices(i,j).map(q=>q[1]);
 return u>=v?a+(b-a)*u+(c-b)*v:a+(c-d)*u+(d-a)*v;
}
function terrainColor(v){
 const y=v.reduce((s,q)=>s+q[1],0)/3,x=v.reduce((s,q)=>s+q[0],0)/3,z=v.reduce((s,q)=>s+q[2],0)/3;
 const slope=(Math.max(...v.map(q=>q[1]))-Math.min(...v.map(q=>q[1])))/TERRAIN_CELL;
 if(v.every(q=>q[1]<.5)&&terrainWater(x,z))return '#528c9e';
 if(y>1550)return slope>.6?'#b9c1c0':'#dce5e6';
 if(y>1050||slope>.95)return terrainHash(Math.floor(x/500),Math.floor(z/500))>.5?'#8f8c7d':'#777d75';
 if(y>600||slope>.5)return '#74866a';
 if(y>200)return '#527957';
 const n=terrainNoise(x,z,1500);return n<.27?'#71885b':n<.48?'#819761':n<.7?'#789461':'#698654';
}
const terrainCache=new Map();
function terrainTile(i,j){
 const key=i+','+j;if(terrainCache.has(key)){const t=terrainCache.get(key);terrainCache.delete(key);terrainCache.set(key,t);return t}
 const faces=[],n=TERRAIN_TILE/TERRAIN_CELL;let high=0;
 for(let a=0;a<n;a++)for(let b=0;b<n;b++){
  const v=terrainCellVertices(i*n+a,j*n+b);
  for(const q of v)high=Math.max(high,q[1]);
  for(const ids of [[0,2,1],[0,3,2]]){const tri=ids.map(k=>v[k]);faces.push({v:tri,color:terrainColor(tri)})}
 }
 const tile={x:(i+.5)*TERRAIN_TILE,z:(j+.5)*TERRAIN_TILE,high,faces};terrainCache.set(key,tile);
 if(terrainCache.size>256)terrainCache.delete(terrainCache.keys().next().value);
 return tile;
}
function drawTerrain(){
 if(cam.y>40000)return;
 const r=TERRAIN_VIEW,tiles=[],ix=Math.floor(cam.x/TERRAIN_TILE),iz=Math.floor(cam.z/TERRAIN_TILE),n=Math.ceil(r/TERRAIN_TILE);
 for(let i=ix-n;i<=ix+n;i++)for(let j=iz-n;j<=iz+n;j++){
  const x=(i+.5)*TERRAIN_TILE,z=(j+.5)*TERRAIN_TILE;
  if(Math.hypot(x-cam.x,z-cam.z)>r+1500)continue;
  const q=trans([x,900,z]),radius=2600;
  if(q[2]+radius<2||Math.abs(q[0])>Math.max(0,q[2])*W/(2*F)+radius*1.5||Math.abs(q[1])>Math.max(0,q[2])*H/(2*F)+radius*1.5)continue;
  tiles.push(terrainTile(i,j));
 }
 const faces=[],projected=new Map();
 const projectVertex=q=>{let v=projected.get(q);if(!v){v=trans(q);projected.set(q,v)}return v};
 for(const tile of tiles)for(const f of tile.faces){
  const v=f.v.map(projectVertex);if(v.every(q=>q[2]<2))continue;
  if(v.every(q=>q[0]>Math.max(2,q[2])*W/(2*F))||v.every(q=>q[0]<-Math.max(2,q[2])*W/(2*F))||v.every(q=>q[1]>Math.max(2,q[2])*H/(2*F))||v.every(q=>q[1]<-Math.max(2,q[2])*H/(2*F)))continue;
  faces.push({f,v,d:(v[0][2]+v[1][2]+v[2][2])/3});
 }
 faces.sort((a,b)=>b.d-a.d);for(const {f,v} of faces)poly(f.v,f.color,v);
}
// Limit collision work to cells intersected by the swept aircraft envelope.
function terrainTrianglesIn(b){
 const out=[];
 if(b.lo[1]>3200)return out;
 const i0=Math.floor(b.lo[0]/TERRAIN_CELL),i1=Math.floor(b.hi[0]/TERRAIN_CELL),j0=Math.floor(b.lo[2]/TERRAIN_CELL),j1=Math.floor(b.hi[2]/TERRAIN_CELL);
 for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
  const v=terrainCellVertices(i,j);if(v.every(q=>q[1]===0)||v.every(q=>q[1]<b.lo[1])||v.every(q=>q[1]>b.hi[1]))continue;
  for(const ids of [[0,2,1],[0,3,2]]){const t=triangle(...ids.map(k=>v[k]),'mountain terrain');if(t&&overlaps(t,b))out.push(t)}
 }
 return out;
}
