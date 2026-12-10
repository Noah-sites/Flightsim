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
 for(const {v} of faces)for(let i=1;i<v.length-1;i++){const t=triangle(v[0],v[i],v[i+1],name);if(t)out.push(t)}
 return out;
}
function mergeBounds(a,b){return {lo:a.lo.map((v,k)=>Math.min(v,b.lo[k])),hi:a.hi.map((v,k)=>Math.max(v,b.hi[k]))}}
function overlaps(a,b,pad=0){return a.lo.every((v,k)=>v<=b.hi[k]+pad&&a.hi[k]>=b.lo[k]-pad)}
function sweptBounds(b,d,pad=0){return {lo:b.lo.map((x,k)=>x+Math.min(0,d[k])-pad),hi:b.hi.map((x,k)=>x+Math.max(0,d[k])+pad)}}
function buildBVH(ts){
 const box=ts.reduce((b,t)=>mergeBounds(b,t),ts[0]);const node={lo:box.lo,hi:box.hi};
 if(ts.length<=8){node.tris=ts;return node}
 const size=box.hi.map((v,k)=>v-box.lo[k]),axis=size.indexOf(Math.max(...size));
 ts.sort((a,b)=>(a.lo[axis]+a.hi[axis])-(b.lo[axis]+b.hi[axis]));
 const mid=ts.length>>1;node.left=buildBVH(ts.slice(0,mid));node.right=buildBVH(ts.slice(mid));return node;
}
function visitBVH(node,b,fn){
 if(!overlaps(node,b))return false;
 if(node.tris)return node.tris.some(t=>overlaps(t,b)&&fn(t));
 return visitBVH(node.left,b,fn)||visitBVH(node.right,b,fn);
}
const collisionBuildings=buildings.filter(b=>!landmarks.some(l=>Math.hypot(b.x+b.w/2-l.x,b.z+b.d/2-l.z)<l.radius+90));
function boxCollisionFaces(b){
 const {x,z,w,d,h}=b,v=[[x,0,z],[x+w,0,z],[x+w,0,z+d],[x,0,z+d],[x,h,z],[x+w,h,z],[x+w,h,z+d],[x,h,z+d]];
 return [[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]].map(ids=>({v:ids.map(i=>v[i])}));
}
function treeFace(t){return [[t.x-4,0,t.z],[t.x+4,0,t.z],[t.x,t.h,t.z]]}
const worldTriangles=[...trianglesFrom(padFaces,'launch complex'),...trianglesFrom(archFaces,'Gateway Arch'),...landmarks.flatMap(l=>trianglesFrom(l.faces,l.name)),...collisionBuildings.flatMap(b=>trianglesFrom(boxCollisionFaces(b),'building')),...trees.flatMap(t=>trianglesFrom([{v:treeFace(t)}],'tree'))];
const collisionBVH=buildBVH(worldTriangles);
const airframeTriangles={'737':trianglesFrom(jetFaces,'airframe'),f16:trianglesFrom(f16Faces,'airframe'),rocket:trianglesFrom(rocketFaces,'rocket')};
const wheelTriangles={'737':trianglesFrom(gearFaces,'gear'),f16:trianglesFrom(f16Gear,'gear'),rocket:[]};
// Exact continuous separating-axis test for two triangles when one translates.
// Extra in-plane axes also handle coplanar contact and thin wing/fin surfaces.
function sweptTriangle(a,b,d,pad=CONTACT){
 let enter=0,exit=1;
 const axes=[a.n,b.n];
 for(const e of a.e){axes.push(cross(a.n,e));for(const f of b.e)axes.push(cross(e,f))}
 for(const e of b.e)axes.push(cross(b.n,e));
 for(const raw of axes){
  const len=Math.hypot(...raw);if(len<1e-9)continue;
  const u=mul(raw,1/len),av=a.v.map(v=>dot(v,u)),bv=b.v.map(v=>dot(v,u));
  const low=Math.min(...bv)-Math.max(...av)-pad,high=Math.max(...bv)-Math.min(...av)+pad,vel=dot(d,u);
  if(Math.abs(vel)<1e-9){if(low>0||high<0)return false;continue}
  const t0=low/vel,t1=high/vel;enter=Math.max(enter,Math.min(t0,t1));exit=Math.min(exit,Math.max(t0,t1));if(enter>exit)return false;
 }
 return true;
}
function pose(){return {center:[p.x,p.y+profile().height,p.z],right:p.right.slice(),up:p.up.slice(),forward:p.forward.slice(),ground:p.ground}}
function interpolatePose(a,b,t){
 const interp=(x,y)=>x.map((v,k)=>mix(v,y[k],t));
 const forward=unit(interp(a.forward,b.forward)),right=unit(cross(interp(a.up,b.up),forward));
 return {center:interp(a.center,b.center),forward,right,up:cross(forward,right)};
}
function posePoint(v,q){return add(q.center,add(add(mul(q.right,v[0]),mul(q.up,v[1])),mul(q.forward,v[2])))}
function wingSide(v){if(rocket())return 0;const x=v.reduce((s,q)=>s+q[0],0)/v.length,z=v.reduce((s,q)=>s+q[2],0)/v.length;return Math.abs(x)>(fighter()?1.45:3.5)&&z>(fighter()?-4.1:-9)?Math.sign(x):0}
function missingWing(v){if(!p.lostWings?.length)return false;const side=wingSide(v);return side&&p.lostWings?.includes(side)}
function shearWing(side,hit){
 if(!side||p.lostWings?.includes(side))return false;
 (p.lostWings??=[]).push(side);
 const full=(fighter()?f16Faces.concat(fighterDynamic(false)):jetFaces).filter(f=>wingSide(f.v)===side);
 const faces=full.filter(f=>{const x=f.v.map(v=>v[0]),z=f.v.map(v=>v[2]);return Math.max(...x)-Math.min(...x)>.65||Math.max(...z)-Math.min(...z)>2});
 const center=[p.x,p.y+profile().height,p.z];
 (p.debris??=[]).push({faces:faces.map(f=>({color:f.color,v:f.v.map(v=>add(modelWorld(v),mul(center,-1)))})),center,velocity:add(p.velocity||mul(p.forward,p.v),mul(p.right,side*5)),angle:0});
 p.ap=false;msg('WING SEPARATION — '+hit);return true;
}
function crash(hit){
 if(rocket()){p.v=0;p.vy=0;p.engine=0;p.th=0;finish('Collision — '+hit);return}
 if(p.crashing)return;
 p.crashing=true;p.ap=false;p.th=0;p.engine=0;p.ab=false;p.engineOut=true;
 p.velocity=mul(p.velocity||mul(p.forward,p.v),.45);p.crashSpin=25+Math.min(100,p.v*.4);
 $('throttle').value=0;msg('CRASH — '+hit);
}
function updateWreck(dt){
 p.velocity=add(p.velocity,[0,-9.81*dt,0]);
 p.velocity=mul(p.velocity,Math.exp(-dt*(p.y<=0?3:.35)));
 p.x+=p.velocity[0]*dt;p.z+=p.velocity[2]*dt;p.y+=p.velocity[1]*dt;
 rotateLocal(p.crashSpin*.4*dt,p.crashSpin*dt,p.crashSpin*.3*dt);
 if(p.y<=0){p.y=0;p.velocity[1]=Math.max(0,-p.velocity[1]*.18);p.crashSpin*=Math.exp(-dt*3)}
 p.v=Math.hypot(...p.velocity);p.vy=p.velocity[1];
 if(p.y===0&&p.v<.5){p.velocity=[0,0,0];p.v=0;p.crashSpin=0;msg('Wreck at rest — restart to fly again.')}
}
function updateDebris(dt){for(const d of p.debris||[]){if(d.center[1]<=.2)continue;d.velocity=mul(add(d.velocity,[0,-9.81*dt,0]),Math.exp(-dt*.35));d.center=add(d.center,mul(d.velocity,dt));d.center[1]=Math.max(.2,d.center[1]);d.angle+=dt*2.4}}

function collisionStep(previous){
 if(p.crashing||rocket()&&p.ground)return;
 const next=pose(),delta=add(next.center,mul(previous.center,-1)),radius=rocket()?25:fighter()?9:21;
 const envelope=sweptBounds({lo:previous.center.map(v=>v-radius),hi:previous.center.map(v=>v+radius)},delta,CONTACT);
 const nearGround=envelope.lo[1]<0,nearObject=visitBVH(collisionBVH,envelope,()=>true);
 if(!nearGround&&!nearObject)return;
 const body=airframeTriangles[aircraft].concat(fighter()?trianglesFrom(fighterDynamic(false),'control surface'):[]);
 const all=body.concat(p.gear?wheelTriangles[aircraft]:[]).filter(t=>!missingWing(t.v));
 const change=Math.max(...['forward','up','right'].map(k=>Math.acos(clamp(dot(previous[k],next[k]),-1,1))));
 // Subdivide rotation so the approximation stays within centimeters; translation
 // is continuous, regardless of aircraft speed. Inflate only by the small angular error.
 const n=Math.max(1,Math.min(p.lostWings?.length?2:8,Math.ceil(change/(.35*rad)))),rotPad=2*radius*Math.sin(change/(4*n))+CONTACT;
 for(let i=0;i<n;i++){
  const a=interpolatePose(previous,next,i/n),b=interpolatePose(previous,next,(i+1)/n),mid=interpolatePose(previous,next,(i+.5)/n);
  mid.center=a.center;
  const move=add(b.center,mul(a.center,-1));
  if(nearGround&&!p.ground&&!previous.ground){
   for(const t of body)if(!missingWing(t.v)&&t.v.some(v=>posePoint(v,a)[1]<-CONTACT||posePoint(v,b)[1]<-CONTACT)){crash('airframe struck terrain');return}
  }
  if(!nearObject)continue;
  for(const t of all){
   const verts=t.v.map(v=>posePoint(v,mid)),moving=triangle(...verts,t.name);
   if(!moving)continue;
   const sweep=sweptBounds(moving,move,rotPad);
   let hit=null;
   visitBVH(collisionBVH,sweep,obstacle=>{if(sweptTriangle(moving,obstacle,move,rotPad)){hit=obstacle.name;return true}return false});
   if(hit){if(!rocket()&&p.v>25&&shearWing(wingSide(t.v),hit))return;crash(hit);return}
  }
 }
}

