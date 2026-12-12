'use strict';
const METRO_BLOCK=125,METRO_CHUNK=1000,metroChunks=new Map();
function metroHash(i,j,s=0){return terrainHash(i+Math.imul(s,92821),j+Math.imul(s,18313))}
function metroLand(x,z){return !metroBay(x,z)&&bayDistance(x,z)>35&&Math.hypot(x-700,z+900)>275&&!(Math.abs(x)<560&&z>-500&&z<3450)}
function metroLotAllowed(x,z,w,d,h){
 const samples=[[x,z],[x+w,z],[x,z+d],[x+w,z+d],[x+w/2,z+d/2]];
 return samples.every(([a,b])=>metroLand(a,b)&&metroAirportClear(a,b,h)&&!scenerySites.some(s=>Math.hypot(a-s.x,b-s.z)<s.r+12)&&!buildings.some(q=>a>q.x-8&&a<q.x+q.w+8&&b>q.z-8&&b<q.z+q.d+8));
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
