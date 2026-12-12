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

function metroRoad(x,z,x2,z2,w,color='#626b70'){
 const len=Math.hypot(x2-x,z2-z)||1,dx=-(z2-z)/len*w/2,dz=(x2-x)/len*w/2;
 const v=[[x+dx,z+dz],[x2+dx,z2+dz],[x2-dx,z2-dz],[x-dx,z-dz]];
 if(!v.every(([a,b])=>metroLand(a,b)))return null;
 return {v:v.map(([a,b])=>[a,terrainHeight(a,b)+.17,b]),color};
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
for(const route of [[[-6900,1800],[-5750,1800],[-5750,4250],[5750,4250],[5750,2900]],[[-3750,2650],[-3750,4250]],[[3650,2900],[3650,4250]],[[600,0],[600,3300],[600,4250]],[[-600,0],[-600,3300],[-600,4250]]]){
 for(let i=1;i<route.length;i++){const [x,z]=route[i-1],[a,b]=route[i],len=Math.hypot(a-x,b-z),n=Math.ceil(len/125);for(let j=0;j<n;j++){const u=j/n,v=(j+1)/n,r=metroRoad(mix(x,a,u),mix(z,b,u),mix(x,a,v),mix(z,b,v),24,'#525e66');if(r)metroArterials.push(r)}}
}
function metroChunkVisible(c,range=8500){
 if(Math.hypot(cam.x-c.x-500,cam.z-c.z-500)>range)return false;
 const q=trans([c.x+500,100,c.z+500]);return q[2]>-900&&Math.abs(q[0])<Math.max(0,q[2])*W/(2*F)+1100&&Math.abs(q[1])<Math.max(0,q[2])*H/(2*F)+1100;
}
function drawMetroGround(){
 for(const c of metroChunks.values()){if(!metroChunkVisible(c))continue;for(const r of c.roads)poly(r.v,r.color)}
 for(const r of metroArterials)poly(r.v,r.color);
}
