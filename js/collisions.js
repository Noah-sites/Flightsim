'use strict';
// Flightsim — collisions
// Collision geometry follows visible surfaces, including open arch and lattice gaps.
// Collision uses the same surface geometry as rendering, not inflated probe spheres.
// Small numerical contact tolerance; swept SAT prevents tunneling at high speed.
const CONTACT=.025;
function boundsOf(v){return {lo:[0,1,2].map(k=>Math.min(...v.map(q=>q[k]))),hi:[0,1,2].map(k=>Math.max(...v.map(q=>q[k])))}}
function triangle(a,b,c,name){
 const e=[add(b,mul(a,-1)),add(c,mul(b,-1)),add(a,mul(c,-1))],n=cross(e[0],e[1]);
 if(Math.hypot(...n)<1e-9)return null;
 return {v:[a,b,c],e,n:unit(n),name,...boundsOf([a,b,c])};
}
function trianglesFrom(faces,name){
 const out=[];
 for(const {v,station} of faces)for(let i=1;i<v.length-1;i++){
  const t=triangle(v[0],v[i],v[i+1],name);
  if(t){if(station)t.station=station;out.push(t)}
 }
 return out;
}
function overlaps(a,b,pad=0){return a.lo.every((v,k)=>v<=b.hi[k]+pad&&a.hi[k]>=b.lo[k]-pad)}
function sweptBounds(b,d,pad=0){return {lo:b.lo.map((x,k)=>x+Math.min(0,d[k])-pad),hi:b.hi.map((x,k)=>x+Math.max(0,d[k])+pad)}}
function buildBVH(ts){
 const lo=ts[0].lo.slice(),hi=ts[0].hi.slice(),node={lo,hi};
 for(let i=1;i<ts.length;i++)for(let j=0;j<3;j++){
  lo[j]=Math.min(lo[j],ts[i].lo[j]);hi[j]=Math.max(hi[j],ts[i].hi[j]);
 }
 if(ts.length<=8){node.tris=ts;return node}
 const size=hi.map((v,k)=>v-lo[k]),axis=size.indexOf(Math.max(...size));
 ts.sort((a,b)=>(a.lo[axis]+a.hi[axis])-(b.lo[axis]+b.hi[axis]));
 const mid=ts.length>>1;node.left=buildBVH(ts.slice(0,mid));node.right=buildBVH(ts.slice(mid));return node;
}
function visitBVH(node,b,fn){
 if(!overlaps(node,b))return false;
 if(node.tris)return node.tris.some(t=>overlaps(t,b)&&fn(t));
 return visitBVH(node.left,b,fn)||visitBVH(node.right,b,fn);
}
const collisionBuildings=buildings;
function boxCollisionFaces(b){
 const {x,z,w,d,h}=b,y=b.base||0,v=[[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d],[x,y+h,z],[x+w,y+h,z],[x+w,y+h,z+d],[x,y+h,z+d]];
 return [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]].map(ids=>({v:ids.map(i=>v[i])}));
}
function treeFace(t){const y=t.base||0,r=t.h*.22;return [[t.x-r,y,t.z],[t.x+r,y,t.z],[t.x,y+t.h,t.z]]}
// Exact convex parts generated from the scaled visual faces. No cable is dropped.
function convexBridgePart(faces,name,kind){
 const v=[],normals=[],edges=[],planes=[],seen=new Set();
 for(const f of faces){for(const q of f.v){const key=q.join(',');if(!seen.has(key)){seen.add(key);v.push(q)}}
  const n=cross(add(f.v[1],mul(f.v[0],-1)),add(f.v[2],mul(f.v[0],-1)));if(Math.hypot(...n)>1e-8)normals.push(unit(n));
  for(let i=0;i<f.v.length;i++)edges.push(add(f.v[(i+1)%f.v.length],mul(f.v[i],-1)));
 }
 const center=v.reduce((s,q)=>add(s,mul(q,1/v.length)),[0,0,0]);
 const uniqueAxis=(list,raw)=>{const len=Math.hypot(...raw);if(len<1e-8)return;const u=mul(raw,1/len);if(!list.some(a=>Math.abs(dot(a,u))>1-1e-9))list.push(u)};
 const axes=[],edgeAxes=[];for(const n of normals)uniqueAxis(axes,n);for(const e of edges)uniqueAxis(edgeAxes,e);
 // Projection ranges of the static convex solid are reusable. Both signs of
 // each face normal give supporting planes for contact clipping.
 for(const n of axes){const values=v.map(q=>dot(q,n));planes.push({n,d:Math.max(...values)},{n:mul(n,-1),d:-Math.min(...values)})}
 return {kind,name,v,axes,edgeAxes,planes,center,faces,...boundsOf(v)};
}
const bridgeParts=[],bridgeTriangleFaces=[];
for(const l of landmarks){if(!l.collisionParts.length)continue;const used=new Set();for(const part of l.collisionParts){const fs=l.faces.slice(part.first,part.end);bridgeParts.push(convexBridgePart(fs,l.name,part.kind));for(let i=part.first;i<part.end;i++)used.add(i)}bridgeTriangleFaces.push(...l.faces.filter((f,i)=>!used.has(i)))}
const worldTriangles=[...trianglesFrom(padFaces,'launch complex'),...trianglesFrom(archFaces,'Gateway Arch'),...landmarks.filter(l=>!l.collisionParts.length).flatMap(l=>trianglesFrom(l.faces,l.name)),...trianglesFrom(bridgeTriangleFaces,'Golden Gate Bridge'),...trianglesFrom(airportCollisionFaces(),'airport structure'),
 ...trianglesFrom(airportDistrictCollisionFaces(),'airport district structure'),...collisionBuildings.flatMap(b=>trianglesFrom(boxCollisionFaces(b),'building')),...trees.flatMap(t=>trianglesFrom([{v:treeFace(t)}],'tree'))];
const collisionBVH=buildBVH(worldTriangles.concat(bridgeParts));
// Debris retains the original surface tests; expand only nearby bridge parts.
function visitSurfaceWorld(b,fn){const visit=o=>o.kind?(o.surfaceTriangles??=trianglesFrom(o.faces,o.name)).some(t=>overlaps(t,b)&&fn(t)):fn(o);return visitBVH(collisionBVH,b,visit)||visitMetroWorld(b,visit)}
// Low-poly aircraft proxies; world obstacles retain their exact mesh.
function fighterProxyMesh(){
 const out=[];
 function part(v,id){out.push(...trianglesFrom([{v}],id))}
 const w=.8,h=.8,z0=-6.4,z1=7;
 const box=[[-w,-h,z0],[w,-h,z0],[w,h,z0],[-w,h,z0],[-w,-h,z1],[w,-h,z1],[w,h,z1],[-w,h,z1]];
 for(const ids of [[0,1,2,3],[4,5,6,7],[0,3,7,4],[1,2,6,5],[0,1,5,4],[3,2,6,7]])part(ids.map(i=>box[i]),'body');
 const ring=(z,r)=>[[-r,-r,z],[r,-r,z],[r,r,z],[-r,r,z]],a=ring(-7.4,.64),b=ring(-6.4,.8);
 for(let j=0;j<4;j++)part([a[j],a[(j+1)%4],b[(j+1)%4],b[j]],'body');
 part(a,'body');
 for(const side of [-1,1]){
  part([[side*.7,0,1.6],[side*4.95,.05,-2.3],[side*4.95,.05,-3.1],[side*1.1,0,-3.9]],side<0?'leftWing':'rightWing');
  part([[side*.65,.05,-4.35],[side*2.85,.08,-6.1],[side*2.85,.08,-6.65],[side*.6,.05,-6.6]],'tail');
 }
 part([[0,.55,-3.1],[0,3.3,-5.35],[0,3.3,-6.25],[0,.5,-6.8]],'tail');
 return out;
}
function boeingProxyMesh(){
 const out=[];
 const addFaces=(faces,name,tailSection)=>{
  const tris=trianglesFrom(faces,name);
  if(tailSection)for(const tr of tris)tr.tailSection=tailSection;
  out.push(...tris);
 };
 const hullZ=[-20.83,-19.3,-16,-12,-6,10.9,13.72,15.16,16.55,17.19];
 const rings=hullZ.map(z=>Array.from({length:8},(_,i)=>boeingBodyPoint(z,i*Math.PI/4)));
 for(let j=1;j<rings.length;j++)for(let i=0;i<8;i++){
  const k=(i+1)%8;
  addFaces([{v:[rings[j-1][i],rings[j-1][k],rings[j][k],rings[j][i]]}],'body');
 }
 for(const side of [-1,1]){
  const wing=boeingFoil(boeingWingStations,side),tail=boeingFoil(boeingTailStations,side);
  const name=side<0?'leftWing':'rightWing';
  for(const [lo,hi] of [[1.1,5.6],[5.6,12.3],[12.3,17.1]]){
   addFaces([{v:[wing(lo,0),wing(hi,0),wing(hi,1),wing(lo,1)]}],name);
  }
  addFaces([{v:[[side*17.1,.30,-6.43],[side*17.895,3.16,-7.68],[side*17.895,3.16,-8.50],[side*17.1,.30,-7.53]]}],name);
  addFaces([{v:[tail(.47,0),tail(7.175,0),tail(7.175,1),tail(.47,1)]}],'tail',side<0?'left':'right');
  const x=side*boeing737Dimensions.engineX,faces=[];
  tube(faces,[[x,-1.81,-.79,.34,.33],[x,-1.81,.8,.96,.99],[x,-1.81,2.76,1.225,1.086],[x,-1.81,3.83,1.066,1.02]],8,'#ffffff');
  disc(faces,x,-1.81,3.83,1.066,1.02,'#ffffff',8);
  addFaces(faces.map(f=>({...f,station:x})),'body');
 }
 const fin=boeingFoil(boeingFinStations,0,true),crown=boeing737Dimensions.tailHeight-boeing737Dimensions.centerHeight;
 addFaces([{v:[fin(1.02,0),fin(2.44,0),fin(crown,0),fin(crown,1),fin(1.02,1)]}],'tail','fin');
 return out;
}
const rocketStageTriangles=rocketMeshes.map(mesh=>trianglesFrom(mesh,'rocket'));
const airframeTriangles={sr71:trianglesFrom(sr71Body,'body').concat(trianglesFrom(sr71WingFaces.filter(f=>f.v[0][0]<0),'leftWing'),trianglesFrom(sr71WingFaces.filter(f=>f.v[0][0]>0),'rightWing')),beaver:trianglesFrom(beaverFaces.filter(f=>!beaverWingFaces.includes(f)),'body').concat(trianglesFrom(beaverWingFaces.filter(f=>f.v.reduce((a,v)=>a+v[0],0)<0),'leftWing'),trianglesFrom(beaverWingFaces.filter(f=>f.v.reduce((a,v)=>a+v[0],0)>0),'rightWing')),concorde:trianglesFrom(concordeFaces.filter(f=>!concordeWingFaces.includes(f)),'body').concat(trianglesFrom(concordeWingFaces.filter(f=>f.v.reduce((a,v)=>a+v[0],0)<0),'leftWing'),trianglesFrom(concordeWingFaces.filter(f=>f.v.reduce((a,v)=>a+v[0],0)>0),'rightWing')),'737':boeingProxyMesh(),f16:fighterProxyMesh(),hornet:trianglesFrom(hornetBody,'body').concat(trianglesFrom(hornetWingFaces.concat(hornetTips).filter(f=>f.v.reduce((s,v)=>s+v[0],0)<0),'leftWing'),trianglesFrom(hornetWingFaces.concat(hornetTips).filter(f=>f.v.reduce((s,v)=>s+v[0],0)>0),'rightWing')),rocket:trianglesFrom(rocketFaces,'rocket')};
const foldedHornetTriangles=trianglesFrom(hornetBody,'body').concat(
 hornetWingFaces.concat(hornetFoldedTips).flatMap(f=>trianglesFrom([f],f.v[0][0]<0?'leftWing':'rightWing')));
function stationLost(x){return x!=null&&Math.abs(x)>p.wingCuts?.[Math.sign(x)]}
// Shared damaged collision mesh for runway clearance, terrain, buildings and ships.
let damagedCollisionKey='',damagedCollisionMesh=[];
function currentAirframeTriangles(){const mesh=hornet()&&p.wingsFolded?foldedHornetTriangles:airframeTriangles[aircraft];if(!p.lostTail&&!p.wingCuts)return mesh;
 const key=[aircraft,p.wingsFolded,p.wingCuts?.[-1],p.wingCuts?.[1],JSON.stringify(p.lostTail||{})].join(':');if(key===damagedCollisionKey)return damagedCollisionMesh;
 damagedCollisionKey=key;damagedCollisionMesh=mesh.flatMap(t=>{if(stationLost(t.station)||p.lostTail?.[t.tailSection??tailSurface(t.v)])return [];if(t.station)return [t];const side=componentSide(t),cut=p.wingCuts?.[side];if(!side||cut==null)return [t];if(cut<=wingLimits().root)return [];const v=clipWingPolygon(t.v,side,cut,false),out=[];for(let i=1;i<v.length-1;i++){const q=triangle(v[0],v[i],v[i+1],t.name);if(q)out.push(q)}return out});return damagedCollisionMesh
}
function componentSide(t){return t.name==='leftWing'?-1:t.name==='rightWing'?1:0}

const wheelTriangles={sr71:trianglesFrom(sr71Gear,'gear'),beaver:[],concorde:trianglesFrom(concordeGear,'gear'),'737':trianglesFrom(boeing737.gear,'gear'),f16:trianglesFrom(f16Gear,'gear'),hornet:trianglesFrom(hornetGear,'gear'),rocket:[]};
// Exact continuous separating-axis test for two triangles when one translates.
// Extra in-plane axes also handle coplanar contact and thin wing/fin surfaces.
// Swept separating-axis intervals: continuous over the entire translation.
// Convex prisms use their actual face and edge directions, not inflated boxes.
function sweptSAT(a,b,d,pad=CONTACT){
 let enter=0,exit=1;
 const axes=b.kind?[a.n,...b.axes]:[a.n,b.n];
 for(const e of a.e){
  axes.push(cross(a.n,e));
  for(const edge of (b.kind?b.edgeAxes:b.e))axes.push(cross(e,edge));
 }
 if(!b.kind)for(const e of b.e)axes.push(cross(b.n,e));
 for(const raw of axes){
  const len=Math.hypot(...raw);if(len<1e-9)continue;
  const u=mul(raw,1/len),av=a.v.map(v=>dot(v,u)),bv=b.v.map(v=>dot(v,u));
  const low=Math.min(...bv)-Math.max(...av)-pad,high=Math.max(...bv)-Math.min(...av)+pad,vel=dot(d,u);
  if(Math.abs(vel)<1e-9){if(low>0||high<0)return null;continue}
  const t0=low/vel,t1=high/vel;enter=Math.max(enter,Math.min(t0,t1));exit=Math.min(exit,Math.max(t0,t1));if(enter>exit)return null;
 }
 return {time:enter,exit};
}
function clipConvexContact(v,part,pad){
 let out=v;
 for(const {n,d} of part.planes){
  if(!out.length)break;const next=[];
  for(let i=0;i<out.length;i++){
   const a=out[i],b=out[(i+1)%out.length],da=dot(a,n)-d-pad,db=dot(b,n)-d-pad;
   if(da<=0)next.push(a);if((da<=0)!==(db<=0))next.push(a.map((x,k)=>mix(x,b[k],da/(da-db))));
  }
  out=next;
 }
 return out;
}
function obstacleContact(moving,o,move,hit,pad){
 if(!o.kind)return o.v.reduce((s,v)=>add(s,mul(v,1/3)),[0,0,0]);
 // Take the actual clipped contact polygon at first impact. Small numeric
 // tolerance accommodates the conservative rotational envelope.
 const v=moving.v.map(q=>add(q,mul(move,Math.min(hit.exit,hit.time+1e-6))));
 const clipped=clipConvexContact(v,o,pad+1e-6);
 if(clipped.length)return clipped.reduce((s,q)=>add(s,mul(q,1/clipped.length)),[0,0,0]);
 return v.reduce((best,q)=>Math.hypot(...add(q,mul(o.center,-1)))<Math.hypot(...add(best,mul(o.center,-1)))?q:best,v[0]);
}
function pose(){return {center:[p.x,p.y+profile().height,p.z],right:p.right.slice(),up:p.up.slice(),forward:p.forward.slice(),ground:p.ground}}
function interpolatePose(a,b,t){
 const interp=(x,y)=>x.map((v,k)=>mix(v,y[k],t));
 const forward=unit(interp(a.forward,b.forward)),right=unit(cross(interp(a.up,b.up),forward));
 return {center:interp(a.center,b.center),forward,right,up:cross(forward,right)};
}
function posePoint(v,q){return add(q.center,add(add(mul(q.right,v[0]),mul(q.up,v[1])),mul(q.forward,v[2])))}
function fractureDistance(v,side,cut){return side*v[0]-cut-(fighter()?.22:.55)*(Math.sin(v[2]*1.7)+.45*Math.sin(v[2]*4.1))}
function clipWingPolygon(v,side,cut,outer){
 const out=[];for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length],da=fractureDistance(a,side,cut),db=fractureDistance(b,side,cut),inside=outer?da>=0:da<=0,next=outer?db>=0:db<=0;if(inside)out.push(a);if(inside!==next)out.push(a.map((x,k)=>mix(x,b[k],da/(da-db))))}return out;
}
function wingRegion(v){if(blackbird())return sr71WingFaces.some(f=>f.v===v);if(hornet())return hornetWingFaces.concat(hornetTips,hornetFoldedTips).some(f=>f.v===v);if(floatplane())return beaverWingFaces.some(f=>f.v===v);if(concorde())return concordeWingFaces.some(f=>f.v===v);return v.some(q=>Math.abs(q[0])>(fighter()?1.4:3.4))&&v.every(q=>q[2]>(fighter()?-4.1:-9))}
function faceWingSide(f){
 if(f.station||f.tailSection)return 0;
 return f.wingSide??(wingRegion(f.v)?Math.sign(f.v.reduce((sum,v)=>sum+v[0],0)):0);
}
// Clip the original mesh first. Deformation changes vertex identity and must never precede fracture classification.
const damagedFaceCache=new WeakMap();
function damagedFaces(faces){
 if(!p.wingCuts&&!p.lostTail&&!p.dent&&!p.wingDeformation?.[-1]&&!p.wingDeformation?.[1])return faces;
 const key=[aircraft,p.wingCuts?.[-1],p.wingCuts?.[1],p.wingDeformation?.[-1],p.wingDeformation?.[1],JSON.stringify(p.lostTail||{}),JSON.stringify(p.dent||{})].join(':');
 return faces.flatMap(f=>{const cached=damagedFaceCache.get(f);if(cached?.key===key)return cached.faces;let out=[f];
  if(stationLost(f.station))return [];
  if(p.wingCuts){const side=faceWingSide(f),cut=p.wingCuts[side];if(cut!=null){const v=cut<=wingLimits().root?[]:clipWingPolygon(f.v,side,cut,false);out=v.length>=3?[{...f,v}]:[]}}
  out=bentAirframe(out);damagedFaceCache.set(f,{key,faces:out});return out;
 });
}
function wingLimits(){
 return {span:blackbird()?8.45:floatplane()?7.3:concorde()?12.8:hornet()?6.8:fighter()?4.95:17.9,
  root:blackbird()?1.05:floatplane()?.55:concorde()?1.1:fighter()?.8:1.4};
}
function shearWing(side,hit,point){
 if(!side)return false;
 const {span,root}=wingLimits();
 const cut=clamp(Math.abs(point[0]),root,span-.2);
 p.wingCuts??={};const old=p.wingCuts[side]??span;if(cut>=old-.15)return false;
 p.wingCuts[side]=cut;
 const fraction=(cut-root)/(span-root);
 p.wingIntegrity[side]=fraction?Math.max(.55,p.wingIntegrity[side]*.88):0;
 p.wingDeformation[side]=0;
 damageControl('aileron',Math.min(controlHealth('aileron',side),(old-cut)/(.55*(span-root))),side);
 if(concorde())damageControl('elevator',.5*(old-cut)/(span-root));
 if(!fighter()&&!floatplane())p.engines.forEach((e,i)=>{if(side*e.x>cut){damageEngine(i,1);e.detached=true;e.fire=false}});
 p.wingLoss=[-1,1].map(k=>clamp((span-(p.wingCuts[k]??span))/(span-root),0,1));
 const full=aircraftFaces({gear:false,effects:false});
 const faces=full.filter(f=>faceWingSide(f)===side).flatMap(f=>{let v=old===span?f.v:clipWingPolygon(f.v,side,old,false);if(cut>root)v=clipWingPolygon(v,side,cut,true);return v.length>=3?[{...f,v}]:[]});
 for(const f of full)if(side*f.station>cut&&side*f.station<=old)faces.push(f);
 if(faces.length){const verts=faces.flatMap(f=>f.v),center=verts.reduce((a,v)=>add(a,mul(v,1/verts.length)),[0,0,0]);separateSection(faces,center,add(mul(p.right,side*2.8),mul(p.up,-1.2)));const fragment=p.debris.at(-1);fragment.spin=fragment.spin.map(v=>clamp(v,-1.7,1.7));}
 p.ap=false;msg('WING FRACTURE — '+hit);return true;
}
function breakup(impactVelocity){
 if(p.broken)return;
 p.broken=true;damageAll(1);p.engine=0;
 const faces=damagedFaces(aircraftFaces({gear:!p.gearLost&&p.gear,effects:false}));
 const groups=new Map(),size=fighter()?1.7:3.8;
 for(const f of faces){const c=f.v.reduce((a,v)=>add(a,mul(v,1/f.v.length)),[0,0,0]);const key=c.map(x=>Math.floor(x/size)).join(',');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(f)}
 const chunks=[...groups.values()];const limit=Math.min(48,Math.max(1,64-(p.debris?.length||0)));
 for(let i=limit;i<chunks.length;i++)chunks[i%limit].push(...chunks[i]);
 for(const fs of chunks.slice(0,limit)){
 const verts=fs.flatMap(f=>f.v),local=verts.reduce((a,v)=>add(a,mul(v,1/verts.length)),[0,0,0]),center=modelWorld(local);
 const omega=angularVelocity(),offset=add(center,mul([p.x,p.y+profile().height,p.z],-1));
 const kick=add(cross(omega,offset),mul(unit(offset),Math.min(4,p.v*.025)));
 const pieces=fs.map(f=>({color:f.color,v:f.v.map(v=>add(modelWorld(v),mul(center,-1)))}));
 (p.debris??=[]).push({faces:pieces,center,velocity:add(impactVelocity,kick),angle:0,angles:[0,0,0],spin:add(omega,[Math.sin(center[0])*2,Math.cos(center[2])*2,Math.sin(center[1])*2]),radius:Math.min(3,Math.max(.15,...pieces.flatMap(f=>f.v.map(v=>Math.hypot(...v))))),fragment:true});
 }
 msg('AIRFRAME BREAKUP — restart to fly again.');
}
function crash(hit,contact=null){
 if(rocket()){p.v=0;p.vy=0;p.engine=0;p.th=0;finish('Collision — '+hit);return}
 if(p.crashing)return;
 p.crashing=true;p.bellySkid=null;p.ap=false;p.ab=false;damageAll(Math.min(.85,p.v/180));
 const impactVelocity=(p.velocity||mul(p.forward,p.v)).slice();
 p.velocity=mul(impactVelocity,contact?.impulse?.82:.45);p.crashSpin=contact?.impulse?clamp(p.rollRate||0,-110,110):clamp((p.rollRate||0)+p.v*.65,-110,110);p.wreckImpulse=!!contact?.impulse;
 impactFX([p.x,p.y+profile().height,p.z],impactVelocity);msg('CRASH — '+hit);
 if((contact?.speed??p.v)>45||(contact?.vertical??Math.abs(p.vy))>12||hit==='structural failure')breakup(impactVelocity);
}
function updateWreck(dt){
 if(p.broken){p.v=0;p.vy=0;p.engine=0;return;}
 p.engine=mix(p.engine,p.th,1-Math.exp(-dt*1.5));
 const power=p.engine*(1-(p.engineDamage||0));
 if(p.wreckRest&&power<.08)return;
 p.wreckRest=false;
 p.velocity=add(p.velocity,mul(p.forward,power*(fighter()?7.2:3.8)*dt));
 p.velocity=add(p.velocity,[0,-9.81*dt,0]);
 p.velocity=mul(p.velocity,Math.exp(-dt*(p.y<=0?3:.35)));
 p.x+=p.velocity[0]*dt;p.z+=p.velocity[2]*dt;p.y+=p.velocity[1]*dt;
 if(p.wreckImpulse){rotateLocal(p.pitchRate*dt,p.rollRate*dt,p.yawRate*dt);const decay=Math.exp(-dt*(p.y<=0?2:.5));p.pitchRate*=decay;p.rollRate*=decay;p.yawRate*=decay}else rotateLocal(p.crashSpin*.4*dt,p.crashSpin*dt,p.crashSpin*.3*dt);
 const bottom=Math.min(...currentAirframeTriangles().flatMap(t=>t.v.map(v=>profile().height+dot(v,[p.right[1],p.up[1],p.forward[1]]))));
 const floor=terrainHeight(p.x,p.z)+Math.max(0,-bottom);
 if(p.y<=floor){p.y=floor;p.velocity[1]=Math.max(0,-p.velocity[1]*.12);const friction=Math.max(0,1-4.5*dt/Math.max(.01,Math.hypot(p.velocity[0],p.velocity[2])));
 p.velocity[0]*=friction;p.velocity[2]*=friction;p.crashSpin*=Math.exp(-dt*2)}
 p.v=Math.hypot(...p.velocity);p.vy=p.velocity[1];
 if(p.y<=floor+.01&&p.v<.5&&!p.wreckRest){p.velocity=[0,0,0];p.v=0;p.crashSpin=0;p.wreckRest=true;msg('Wreck at rest — restart to fly again.')}
}
function impactFX(pos,velocity){
 hitSound();
 const fx=p.impactFX??=[];if(fx.length>71)return;
 for(let i=0;i<9;i++){const spark=i<3;fx.push({pos:pos.slice(),vel:add(mul(velocity,.12),[Math.sin(i*7)*8,2+i*.65,Math.cos(i*7)*8]),life:spark?.35:1.8,max:spark?.35:1.8,spark})}
}
// Only project vertices when the fragment's bounding sphere can touch ground.
function fragmentSupport(d,clearance){
 if(!d.contactVerts){
  d.contactVerts=[];let r2=0;
  for(const f of d.faces)for(const v of f.v){
   d.contactVerts.push(v);
   r2=Math.max(r2,v[0]*v[0]+v[1]*v[1]+v[2]*v[2]);
  }
  d.supportRadius=Math.sqrt(r2);
 }
 if(clearance>d.supportRadius+.02)return 0;
 const [ax,ay,az]=d.angles||[0,0,d.angle];
 const sx=Math.sin(ax),cx=Math.cos(ax),sy=Math.sin(ay),cy=Math.cos(ay),sz=Math.sin(az),cz=Math.cos(az);
 const vx=sz*cy,vy=cz*cx+sz*sy*sx,vz=-cz*sx+sz*sy*cx;
 let support=.02;
 for(const v of d.contactVerts)support=Math.max(support,-v[0]*vx-v[1]*vy-v[2]*vz);
 return support;
}
function updateDebris(dt){
 if(p.debris?.length>64)p.debris.splice(0,p.debris.length-64);
 for(const f of p.impactFX||[]){f.life-=dt;f.pos=add(f.pos,mul(f.vel,dt));f.vel[1]+=(f.spark?-9.81:.8)*dt;f.vel=mul(f.vel,Math.exp(-dt*1.5))}
 if(p.impactFX?.length){
  let n=0;for(const f of p.impactFX)if(f.life>0)p.impactFX[n++]=f;p.impactFX.length=n;
 }
 for(const d of p.debris||[]){
 if(d.rest)continue;
 if(d.center[1]<-200){d.rest=true;continue}
 const previous=d.center,drag=Math.exp(-dt*(d.drag??.35));
 d.velocity[1]-=9.81*dt;
 for(let i=0;i<3;i++)d.velocity[i]*=drag;
 const move=[d.velocity[0]*dt,d.velocity[1]*dt,d.velocity[2]*dt],radius=Math.min(2,d.radius||.35);
 let obstacle=null;
 if(previous[1]+Math.min(0,move[1])-radius<=Math.max(collisionBVH.hi[1],400)){
 const envelope={lo:[0,0,0],hi:[0,0,0]};
 for(let i=0;i<3;i++){
  envelope.lo[i]=previous[i]+Math.min(0,move[i])-radius;
  envelope.hi[i]=previous[i]+Math.max(0,move[i])+radius;
 }
 visitSurfaceWorld(envelope,t=>{const dist=dot(add(previous,mul(t.v[0],-1)),t.n),vn=dot(move,t.n);if(Math.abs(vn)<1e-8)return false;const time=-dist/vn;if(time<0||time>1)return false;const q=add(previous,mul(move,time));if(!t.e.every((e,i)=>dot(cross(e,add(q,mul(t.v[i],-1))),t.n)>=-radius*Math.hypot(...e)))return false;if(!obstacle||time<obstacle.time)obstacle={t,time};return false});
 }
 if(obstacle){const n=obstacle.t.n;d.center=add(previous,mul(move,Math.max(0,obstacle.time-.02)));impactFX(d.center,d.velocity);d.velocity=mul(add(d.velocity,mul(n,-(1+(d.restitution??.35))*dot(d.velocity,n))),.72);if(d.spin)d.spin=add(mul(d.spin,.55),mul(cross(n,d.velocity),.035/Math.max(.5,radius)))}else for(let i=0;i<3;i++)d.center[i]+=move[i];
 const floor=terrainHeight(d.center[0],d.center[2]);
 const support=fragmentSupport(d,d.center[1]-floor),localFloor=support+floor;
 const water=d.center[1]>localFloor+radius+2?null:waterAt(d.center[0],d.center[2]);if(water!==null&&d.center[1]<=water+radius){if(!d.wet){d.wet=true;splashWater([d.center[0],water,d.center[2]],d.velocity,.45)}d.velocity=mul(d.velocity,Math.exp(-dt*4));d.velocity[1]=Math.min(-.25,d.velocity[1]);if(d.center[1]<water-8){d.rest=true;continue}}
 else if(d.center[1]<=localFloor){if(d.velocity[1]<-4)impactFX([d.center[0],localFloor-support,d.center[2]],d.velocity);d.center[1]=localFloor;d.velocity[1]=d.velocity[1]<-1?Math.abs(d.velocity[1])*(d.restitution??.2):0;d.velocity[0]*=Math.exp(-dt*5);d.velocity[2]*=Math.exp(-dt*5);if(d.spin)d.spin=mul(d.spin,Math.exp(-dt*4));if(Math.hypot(...d.velocity)<.5){d.rest=true;continue}}
 if(d.angles){for(let i=0;i<3;i++)d.angles[i]+=d.spin[i]*dt}else d.angle+=dt*2.4;
 }
}

function collisionStep(previous){
 if(p.crashing||rocket()&&(p.ground||rocketAltitude()>1500||Math.hypot(p.x-PAD.x,p.z-PAD.z)>18000))return;
 const next=pose(),delta=add(next.center,mul(previous.center,-1)),radius=blackbird()?19:rocket()?rocketHalf()+12:floatplane()?9:concorde()?34:hornet()?11:fighter()?9:21;
 if(navalCollisionStep(previous,next,radius))return;
 const envelope=sweptBounds({lo:previous.center.map(v=>v-radius),hi:previous.center.map(v=>v+radius)},delta,CONTACT);
 const terrainTris=p.bellySkid||p.ground&&!rocket()&&Math.abs(p.y-groundLevel())<.5||airportCollisionTerrain(previous,next)?[]:terrainTrianglesIn(envelope);
 const visitWorld=(bounds,fn)=>visitBVH(collisionBVH,bounds,fn)||visitMetroWorld(bounds,fn)||terrainTris.some(t=>overlaps(t,bounds)&&fn(t));
 const nearGround=envelope.lo[1]<0&&!p.ground&&!previous.ground&&!p.water&&!p.bellySkid&&!p.gearGroundResponse&&!p.tailContact,nearObject=visitWorld(envelope,()=>true);
 if(!nearGround&&!nearObject)return;
 const body=rocket()?rocketStageTriangles[p.stage]:currentAirframeTriangles();
 const all=p.gear?body.concat(gearMesh(true)):body;
 const change=Math.max(...['forward','up','right'].map(k=>Math.acos(clamp(dot(previous[k],next[k]),-1,1))));
 // Subdivide rotation so the approximation stays within centimeters; translation
 // is continuous, regardless of aircraft speed. Inflate only by the small angular error.
 const n=Math.max(1,Math.min(32,Math.ceil(change/(.35*rad)))),rotPad=2*radius*Math.sin(change/(4*n))+CONTACT;
 for(let i=0;i<n;i++){
  const a=interpolatePose(previous,next,i/n),b=interpolatePose(previous,next,(i+1)/n),mid=interpolatePose(previous,next,(i+.5)/n);
  mid.center=a.center;
  const move=add(b.center,mul(a.center,-1));
  if(nearGround&&!(!p.gear&&airportAt(p.x,p.z,2)&&p.y> -5)){
   for(const t of body){
 const contact=t.v.find(v=>[posePoint(v,a),posePoint(v,b)].some(q=>q[1]<-CONTACT&&waterAt(q[0],q[2])===null));
 if(!contact)continue;
 const side=componentSide(t);
 if(side){wingImpact({side,name:'terrain',contact,normal:[0,1,0],outward:true});continue}
 if(!rocket())collisionCrash({name:'airframe struck terrain',contact,normal:[0,1,0],outward:true});else crash('airframe struck terrain');return;
 }
  }
  if(!nearObject)continue;
  const hits=[];
  for(const t of all){
   const side=componentSide(t),cut=p.wingCuts?.[side];
   if(side&&cut!=null&&t.v.every(v=>fractureDistance(v,side,cut)>0))continue;
   const moving=triangle(...t.v.map(v=>posePoint(v,mid)),t.name);if(!moving)continue;
   const sweep=sweptBounds(moving,move,rotPad);
   let first=null;
   visitWorld(sweep,obstacle=>{
    const impact=sweptSAT(moving,obstacle,move,rotPad);
    if(impact&&(!first||impact.time<first.impact.time))first={obstacle,impact};
    return false;
   });
   if(first){
    const {obstacle,impact}=first,nearest=obstacleContact(moving,obstacle,move,impact,rotPad);
    const center=add(mid.center,mul(move,impact.time)),local=add(nearest,mul(center,-1)),xs=t.v.map(v=>v[0]);
    const normal=obstacle.n?mul(obstacle.n,dot(add(center,mul(obstacle.v[0],-1)),obstacle.n)>=0?1:-1):obstacle.planes.reduce((a,b)=>dot(nearest,a.n)-a.d>dot(nearest,b.n)-b.d?a:b).n;
    const point=[mid.right,mid.up,mid.forward].map((axis,k)=>clamp(dot(local,axis),t.lo[k],t.hi[k]));
    hits.push({side,normal,outward:true,section:rocket()||side||t.name==='gear'?'':t.tailSection??tailSurface(t.v),gear:t.name==='gear',name:obstacle.name,time:impact.time,contact:point});
   }
  }
  hits.sort((a,b)=>a.time-b.time);
  for(const hit of hits){
   if(!rocket()&&impactContactSpeed(hit)<.05)continue;
   // Resolve a wing fracture at its swept contact pose as well as a body hit.
   const q=interpolatePose(previous,next,(i+hit.time)/n);
   if(hit.side&&!rocket()){
    const oldCut=p.wingCuts?.[hit.side];if(oldCut!=null&&Math.abs(hit.contact[0])>=oldCut-.15)continue;
    p.x=q.center[0];p.y=q.center[1]-profile().height;p.z=q.center[2];p.forward=q.forward;p.right=q.right;p.up=q.up;attitude();
    if(wingImpact(hit))return;continue
   }
   // Resolve the earliest body contact at its swept time, not beyond the obstacle.
   p.x=q.center[0];p.y=q.center[1]-profile().height;p.z=q.center[2];
   p.forward=q.forward;p.right=q.right;p.up=q.up;attitude();
   if(hit.gear&&!rocket()&&p.gear&&hit.name==='mountain terrain'&&p.velocity[1]<0){hardGearResponse(terrainHeight(p.x,p.z),p.velocity,2);return}
   if(!rocket()&&localImpact(hit)){p.x+=hit.normal[0]*.055;p.y+=hit.normal[1]*.055;p.z+=hit.normal[2]*.055;return}
   if(rocket())crash(hit.name);else collisionCrash(hit);return;
  }
 }
}

