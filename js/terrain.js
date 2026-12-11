'use strict';
// Flightsim — terrain
let seed=183;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const fields=[],buildings=[],trees=[];for(let z=-7000;z<11000;z+=420)for(let x=-5700;x<5700;x+=420){if(Math.abs(x)<250&&z>-400&&z<3300)continue;fields.push({x,z,w:395,d:395,color:['#64845b','#79935d','#718b59','#879961','#5d805b','#9a9c67'][Math.floor(rand()*6)]});if(rand()<.18)trees.push({x:x+rand()*350,z:z+rand()*350,h:8+rand()*12})}
for(let i=0;i<85;i++){let x=(rand()>.5?1:-1)*(400+rand()*3800),z=-1000+rand()*6500;buildings.push({x,z,w:35+rand()*90,d:35+rand()*100,h:10+rand()*80,col:['#c0c5c2','#b3b9b6','#d2cabb','#929da1'][Math.floor(rand()*4)]})}
buildings.push({x:130,z:960,w:95,d:470,h:18,col:'#c2ccd0'},{x:245,z:1250,w:170,d:160,h:13,col:'#abbac4'},{x:180,z:1650,w:17,d:17,h:47,col:'#e0e4df'});


// Deterministic world tiles, in meters. The runway, original sightseeing district
// and launch complex remain at sea level. No random state is used for the terrain.
const TERRAIN_CELL=500,TERRAIN_TILE=2000,TERRAIN_VIEW=14500;
const terrainPads={
 goldenGate:[-8300,1800,850],stonehenge:[-7400,-4400,450],
 chichen:[7300,-3800,450],empire:[7700,800,450],
 sagrada:[8300,4200,450],washington:[-7100,6800,450],
 brandenburg:[-7800,10300,450],angkor:[7800,9500,600],
 towerBridge:[2500,12700,650],rushmore:[-3800,13000,650],
 louvre:[3800,-8500,450],shanghai:[-300,-10400,450]
};
function terrainClamp(t){return Math.max(0,Math.min(1,t))}
function terrainSmooth(t){t=terrainClamp(t);return t*t*(3-2*t)}
function terrainHash(x,z){let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295}
function terrainNoise(x,z,s){x/=s;z/=s;const i=Math.floor(x),j=Math.floor(z),a=terrainSmooth(x-i),b=terrainSmooth(z-j);const u=terrainHash(i,j)*(1-a)+terrainHash(i+1,j)*a,v=terrainHash(i,j+1)*(1-a)+terrainHash(i+1,j+1)*a;return u*(1-b)+v*b}
function terrainMask(x,z){
 const dx=Math.max(0,Math.abs(x)-6250),dz=Math.max(0,-7500-z,z-11500);
 let m=terrainSmooth(Math.hypot(dx,dz)/2200);
 for(const [px,pz,r] of Object.values(terrainPads)){const d=Math.hypot(x-px,z-pz);m=Math.min(m,terrainSmooth((d-r-710)/1000))}
 return m;
}
function terrainWater(x,z){
 // Keep lake surfaces out of the airport and landmark districts.
 return terrainMask(x,z)>.85&&terrainNoise(x+47000,z-12000,7600)<.30&&terrainNoise(x,z,3500)<.65;
}
function terrainVertexHeight(x,z){
 const mask=terrainMask(x,z);if(mask===0)return 0;
 const broad=terrainNoise(x,z,10500),ridge=1-Math.abs(2*terrainNoise(x+21000,z-26000,4600)-1);
 const detail=terrainNoise(x-19000,z+14000,1400),rough=terrainNoise(x,z,600);
 const relief=Math.max(0,broad-.25)*1800+Math.pow(ridge,3)*Math.max(0,broad-.35)*2850+detail*220+rough*90;
 const basin=terrainSmooth((terrainNoise(x+47000,z-12000,7600)-.25)/.19);
 return relief*mask*basin;
}
function terrainCellVertices(i,j){
 const x=i*TERRAIN_CELL,z=j*TERRAIN_CELL,s=TERRAIN_CELL;
 return [[x,terrainVertexHeight(x,z),z],[x+s,terrainVertexHeight(x+s,z),z],[x+s,terrainVertexHeight(x+s,z+s),z+s],[x,terrainVertexHeight(x,z+s),z+s]];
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
 if(y<40&&terrainWater(x,z))return '#528c9e';
 if(y>1550)return slope>.6?'#b9c1c0':'#dce5e6';
 if(y>1050||slope>.95)return terrainHash(Math.floor(x/500),Math.floor(z/500))>.5?'#8f8c7d':'#777d75';
 if(y>600||slope>.5)return '#74866a';
 if(y>200)return '#527957';
 return ['#78915f','#819761','#708c5c','#68875a'][Math.floor(terrainHash(Math.floor(x/500),Math.floor(z/500))*3.999)];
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
 const faces=[];
 for(const tile of tiles)for(const f of tile.faces){
  const v=f.v.map(trans);if(v.every(q=>q[2]<2))continue;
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
