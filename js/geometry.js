'use strict';
// Flightsim — geometry
let cam={},chase=null,cameraFov=66;
function cameraFocalLength(fov=cameraFov){return W/(2*Math.tan(clamp(fov,45,90)*rad/2))}
function camera(){
 if(rocket()){rocketCamera();return}
 if(p.tug?.controlled&&!tape.active){
  // Frame the whole rig and leave room behind the tail for reversing.
  const t=p.tug,h=p.hd*rad,large=aircraft==='737';
  const [x,z]=tugPoint(p.x,p.z,p.hd,0,large?-6:-3);
  const target=[x,p.y+1.5,z];
  const offset=large?43:25;
  const pos=[x+Math.cos(h)*offset,p.y+(large?37:24),z-Math.sin(h)*offset];
  pos[1]=Math.max(pos[1],airportCameraHeight(pos[0],pos[1],pos[2]));
  const forward=unit(add(target,mul(pos,-1))),right=unit(cross([0,1,0],forward));
  F=cameraFocalLength();cam={x:pos[0],y:pos[1],z:pos[2],forward,right,up:cross(forward,right)};return;
 }
 const f=p.forward,r=p.right,u=p.up;
 F=cameraFocalLength();if(!external&&!p.broken){const eye=add([p.x,p.y+profile().height,p.z],add(mul(u,profile().eye-profile().height),mul(f,blackbird()?8:floatplane()?1.8:concorde()?23:fighter()?3.4:0)));cam={x:eye[0],y:eye[1],z:eye[2],right:r,up:u,forward:f};return}
 // World-stabilized chase: follow horizontal heading, never aircraft roll or pitch.
 const horizontal=Math.hypot(f[0],f[2]);
 const now=performance.now(),dt=chase?Math.min(.1,Math.max(0,(now-chase.time)/1000)):0;
 let heading=chase?.heading ?? (horizontal>.15?Math.atan2(f[0],f[2]):p.hd*rad);
 if(horizontal>.25){
  const desired=Math.atan2(f[0],f[2]);
  const delta=Math.atan2(Math.sin(desired-heading),Math.cos(desired-heading));
  if(cameraMode!==2)heading+=delta*(1-Math.exp(-dt*(cameraMode===3?1.2:4)));
 }
 chase={heading,time:now,wreckTarget:chase?.wreckTarget};
 const a=heading+orbitYaw*rad,e=orbitElev*rad;
 let target=[p.x,p.y+profile().height,p.z];if(p.broken&&p.debris?.length){const active=p.debris.filter(d=>d.fragment);if(active.length)target=active.reduce((a,d)=>add(a,mul(d.center,1/active.length)),[0,0,0]);const old=chase.wreckTarget||target;target=old.map((v,i)=>mix(v,target[i],1-Math.exp(-dt*3)));chase.wreckTarget=target;}
 // Dolly compensation preserves apparent aircraft size as FOV changes.
 const distance=zoom*F/cameraFocalLength(66);
 const pos=[target[0]-Math.sin(a)*distance*Math.cos(e),Math.max(1.8,target[1]+distance*Math.sin(e)),target[2]-Math.cos(a)*distance*Math.cos(e)];
 pos[1]=Math.max(pos[1],terrainHeight(pos[0],pos[2])+1.8);
 // Keep the camera outside nearby solid building volumes; do not pull it
 // through an intervening object, which should naturally occlude the plane.
 const nearBuildings=[];
 if(pos[1]<350){const i=Math.floor(pos[0]/METRO_CHUNK),j=Math.floor(pos[2]/METRO_CHUNK);for(let x=i-1;x<=i+1;x++)for(let z=j-1;z<=j+1;z++){const chunk=metroChunks.get(x+','+z);if(chunk)nearBuildings.push(...chunk.buildings)}}
 if(pos[1]<350){for(const b of buildings){if(pos[0]>b.x-1&&pos[0]<b.x+b.w+1&&pos[2]>b.z-1&&pos[2]<b.z+b.d+1&&pos[1]>=(b.base||0)-1&&pos[1]<(b.base||0)+b.h+1)pos[1]=(b.base||0)+b.h+1.5}
 for(const b of nearBuildings){if(pos[0]<b.x-1||pos[0]>b.x+b.w+1||pos[2]<b.z-1||pos[2]>b.z+b.d+1)continue;for(const q of b.parts){if(pos[0]>q.x-1&&pos[0]<q.x+q.w+1&&pos[2]>q.z-1&&pos[2]<q.z+q.d+1&&pos[1]>=q.base-1&&pos[1]<q.base+q.h+1)pos[1]=q.base+q.h+1.5}}}
 pos[1]=airportCameraHeight(pos[0],pos[1],pos[2]);
 const ahead=cameraMode===2?0:distance*.16;const aim=add(target,[Math.sin(heading)*ahead,distance*.05,Math.cos(heading)*ahead]);const look=unit(add(aim,mul(pos,-1)));
 let cr=unit(cross([0,1,0],look)),cu=cross(look,cr);
 if(followRoll){
  // Rotate the view basis around its optical axis, without moving the chase position.
  const angle=p.roll*rad,co=Math.cos(angle),si=Math.sin(angle);
  const rr=add(mul(cr,co),mul(cu,-si));
  cu=add(mul(cu,co),mul(cr,si));cr=rr;
 }
 cam={x:pos[0],y:pos[1],z:pos[2],right:cr,up:cu,forward:look};
}
// Camera-local approximation to a spherical Earth (meters). At 60 km
// the parabolic drop differs from the exact spherical drop by under 1 cm.
const EARTH_RADIUS_M=6371000;
let groundCurvature=0;
function curvedViewHeight(v,x,z){
 return v[1]-cam.y-groundCurvature*(x*x+z*z);
}
function trans(v){
 const x=v[0]-cam.x,z=v[2]-cam.z,y=curvedViewHeight(v,x,z);
 const r=cam.right,u=cam.up,f=cam.forward;
 return [x*r[0]+y*r[1]+z*r[2],x*u[0]+y*u[1]+z*u[2],x*f[0]+y*f[1]+z*f[2]];
}
function proj(v){return [cx+F*v[0]/v[2],cy-F*v[1]/v[2]]}
let sceneBatch=null;
// Canvas terrain occlusion: a bounded screen-space reciprocal-depth grid.
// Rasterize the same terrain triangles used by the visible terrain pass.
// Small tiles trade precise edge coverage for a much cheaper fallback than
// software-rendering the entire world. The WebGL backend uses real depth.
const TERRAIN_DEPTH_STEP=6,terrainDepthW=Math.ceil(W/TERRAIN_DEPTH_STEP),terrainDepthH=Math.ceil(H/TERRAIN_DEPTH_STEP);
const terrainDepth=new Float32Array(terrainDepthW*terrainDepthH);
const terrainSolid=new Float32Array(terrainDepth.length);
function sealTerrainDepth(){
 terrainSolid.fill(0);
 for(let j=1;j<terrainDepthH-1;j++)for(let i=1;i<terrainDepthW-1;i++){
  const k=j*terrainDepthW+i;terrainSolid[k]=Math.min(terrainDepth[k],terrainDepth[k-1],terrainDepth[k+1],terrainDepth[k-terrainDepthW],terrainDepth[k+terrainDepthW]);
 }
}
let terrainDepthActive=false;
function clipViewNear(a){
 const out=[];let prev=a[a.length-1];
 for(const q of a){
  if((q[2]>=2)!==(prev[2]>=2)){const t=(2-prev[2])/(q[2]-prev[2]);out.push([mix(prev[0],q[0],t),mix(prev[1],q[1],t),2])}
  if(q[2]>=2)out.push(q);prev=q;
 }
 return out;
}
function depthProjected(a){
 return clipViewNear(a).map(q=>[cx+F*q[0]/q[2],cy-F*q[1]/q[2],1/q[2]]);
}
function depthPlane(a,b,c){
 const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],d=dx*ey-dy*ex;
 if(Math.abs(d)<1e-7)return null;
 const u=((b[2]-a[2])*ey-(c[2]-a[2])*dy)/d,v=(dx*(c[2]-a[2])-ex*(b[2]-a[2]))/d;
 return [u,v,a[2]-u*a[0]-v*a[1]];
}
function depthBounds(v){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const q of v){x0=Math.min(x0,q[0]);y0=Math.min(y0,q[1]);x1=Math.max(x1,q[0]);y1=Math.max(y1,q[1])}
 const s=TERRAIN_DEPTH_STEP;
 return [Math.max(0,Math.floor(x0/s)),Math.max(0,Math.floor(y0/s)),Math.min(terrainDepthW-1,Math.floor(x1/s)),Math.min(terrainDepthH-1,Math.floor(y1/s))];
}
function rasterTerrainDepth(a){
 const v=depthProjected(a),s=TERRAIN_DEPTH_STEP;
 for(let k=1;k<v.length-1;k++){
  const t=[v[0],v[k],v[k+1]],plane=depthPlane(...t);if(!plane)continue;
  const [x0,y0,x1,y1]=depthBounds(t),[u,w,b]=plane;
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
   const x=Math.min(W-.5,(i+.5)*s),y=Math.min(H-.5,(j+.5)*s);
   let pos=false,neg=false;
   for(let n=0;n<3;n++){const q=t[n],r=t[(n+1)%3],e=(r[0]-q[0])*(y-q[1])-(r[1]-q[1])*(x-q[0]);if(e>0)pos=true;if(e<0)neg=true}
   if(pos&&neg)continue;
   const d=u*x+w*y+b,idx=j*terrainDepthW+i;if(d>terrainDepth[idx])terrainDepth[idx]=d;
  }
 }
}
// A depth margin avoids fighting ground decals or near-coplanar surfaces.
// Clip only cells where terrain is materially nearer; leave unsampled cells
// visible so a coarse depth grid does not erase thin skyline detail.
function terrainVisibilityClip(a){
 if(!terrainDepthActive)return 0;
 const v=depthProjected(a);if(v.length<3)return 0;
 let plane=null;for(let i=1;i<v.length-1&&!plane;i++)plane=depthPlane(v[0],v[i],v[i+1]);
 if(!plane)return 0;
 const [u,w,b]=plane,[x0,y0,x1,y1]=depthBounds(v),s=TERRAIN_DEPTH_STEP;
 if(x0>x1||y0>y1)return 0;
 // Fast path: avoid clip path allocations for the common wholly visible face.
 let blockedAny=false;
 for(let j=y0;j<=y1&&!blockedAny;j++){const y=Math.min(H-.5,(j+.5)*s);for(let i=x0;i<=x1;i++){
  const t=terrainSolid[j*terrainDepthW+i];if(!t)continue;
  const x=Math.min(W-.5,(i+.5)*s),d=u*x+w*y+b;if(d>0&&t>d*1.012&&t-d>d*t){blockedAny=true;break}
 }}
 if(!blockedAny)return 0;
 let hidden=0,visible=0;const runs=[];
 for(let j=y0;j<=y1;j++){
  let start=-1;
  for(let i=x0;i<=x1;i++){
   const x=Math.min(W-.5,(i+.5)*s),y=Math.min(H-.5,(j+.5)*s),d=u*x+w*y+b,t=terrainSolid[j*terrainDepthW+i];
   const blocked=d>0&&t>d*1.012&&t-d>d*t;
   if(blocked){hidden++;if(start>=0){runs.push([start,j,i-start]);start=-1}}
   else{visible++;if(start<0)start=i}
  }
  if(start>=0)runs.push([start,j,x1+1-start]);
 }
 if(!hidden)return 0;if(!visible)return -1;
 ctx.save();ctx.beginPath();for(const [i,j,n] of runs)ctx.rect(i*s,j*s,n*s,s);ctx.clip();return 1;
}
// World-space sprites participate in the same terrain and object depth pass.
function worldSprite(point,size,color,round=true){
 const q=trans(point);if(q[2]<2)return;
 const r=size*q[2]/F,v=[],n=round?12:4;
 for(let i=0;i<n;i++){const a=round?i*Math.PI*2/n:Math.PI/4+i*Math.PI/2,scale=round?1:Math.SQRT2;
  v.push(add(point,add(mul(cam.right,r*Math.cos(a)*scale),mul(cam.up,r*Math.sin(a)*scale))))}
 poly(v,color);
}

function visiblePolygon(v){
 const kx=Math.max(cx,W-cx)/F,kyTop=cy/F,kyBottom=(H-cy)/F;
 let near=true,left=true,right=true,top=true,bottom=true;
 for(const [x,y,z] of v){
  if(z>=2)near=false;
  if(x>=-kx*z)left=false;if(x<=kx*z)right=false;
  if(y<=kyTop*z)top=false;if(y>=-kyBottom*z)bottom=false;
 }
 // Side-plane rejection is conservative when a polygon crosses the near plane.
 return !near&&!left&&!right&&!top&&!bottom;
}
function flushScene(){
 const batch=sceneBatch;sceneBatch=null;if(gpuFrame){gpuFinish();return}
 batch.sort((a,b)=>b.depth-a.depth);
 for(const f of batch)if(f.lamp)paintLight(f);else paintPolygon(f.view,!f.emissive&&(haze||dark||dusk)?mistColor(f.color,f.depth):f.color,f.skipTerrain);
}
function poly(v,color,view,skipTerrain=false,depthBias=0){
 if(gpuCapture){gpuCapture.push({v,color});return}if(gpuFrame){gpuPoly(v,color);return}
 const a=view||v.map(trans);if(!visiblePolygon(a))return;
 if(sceneBatch){sceneBatch.push({color,view:a,skipTerrain,depth:a.reduce((s,q)=>s+q[2],0)/a.length+depthBias});return}
 paintPolygon(a,haze||dark||dusk?mistColor(color,a[0][2]):color,skipTerrain);
}
function paintPolygon(a,color,skipTerrain=false){
 const clip=skipTerrain?0:terrainVisibilityClip(a);if(clip<0)return;
 // Clip directly into the path. Most faces need no intersection.
 ctx.beginPath();
 let prev=a[a.length-1],count=0;
 for(let i=0;i<a.length;i++){
  const q=a[i];
  if((q[2]>=2)!==(prev[2]>=2)){
   const t=(2-prev[2])/(q[2]-prev[2]);
   ctx.lineTo(cx+F*.5*mix(prev[0],q[0],t),cy-F*.5*mix(prev[1],q[1],t));count++;
  }
  if(q[2]>=2){const scale=F/q[2];ctx.lineTo(cx+scale*q[0],cy-scale*q[1]);count++}
  prev=q;
 }
 if(count>=3){ctx.closePath();ctx.fillStyle=color;ctx.fill()}
 if(clip>0)ctx.restore();
}
function rect(x,z,w,d,color,y=0){poly([[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]],color)}
function buildingMesh(b){
 const {x,z,w,d,h,col}=b,y=b.base||0,v=[[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d],[x,y+h,z],[x+w,y+h,z],[x+w,y+h,z+d],[x,y+h,z+d]];
 return [[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0],[4,7,6,5]].map((ids,i)=>({v:ids.map(k=>v[k]),color:i===4?(b.roof||col):col}));
}
function box(b){for(const f of buildingMesh(b)){const n=cross(add(f.v[1],mul(f.v[0],-1)),add(f.v[2],mul(f.v[0],-1)));poly(f.v,shade(f.color,n))}
 if(!b.detail||Math.hypot(b.x-p.x,b.z-p.z)>1800)return;
 const {x,z,w,d,h}=b,y=b.base||0;
 // Glass bands and hangar doors are painted onto the actual building faces.
 if(b.detail==='hangar'){poly([[x+w*.13,y+1,z-.08],[x+w*.87,y+1,z-.08],[x+w*.87,y+h*.75,z-.08],[x+w*.13,y+h*.75,z-.08]],'#354a57')}
 else for(let floor=0;floor<Math.min(16,Math.floor(h/5));floor++){const low=y+3+floor*5;if(low+1.8>y+h)break;poly([[x+w*.08,low,z-.08],[x+w*.92,low,z-.08],[x+w*.92,low+1.8,z-.08],[x+w*.08,low+1.8,z-.08]],'#416372');poly([[x+w+.08,low,z+d*.09],[x+w+.08,low,z+d*.91],[x+w+.08,low+1.8,z+d*.91],[x+w+.08,low+1.8,z+d*.09]],'#416372')}
}
function text(t,x,y,size=16,color='#ddffec',align='center'){ctx.fillStyle=color;ctx.font=size+'px monospace';ctx.textAlign=align;ctx.fillText(t,x,y)}
function line(x,y,x2,y2,color='#baffd5',w=1.5){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()}

