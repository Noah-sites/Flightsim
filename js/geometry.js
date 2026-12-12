'use strict';
// Flightsim — geometry
let cam={},chase=null;
function camera(){
 if(rocket()){rocketCamera();return}
 const f=p.forward,r=p.right,u=p.up;
 F=external?760-100*clamp(airData(p.y,p.v).mach/(fighter()?2:1),0,1):760;if(!external&&!p.broken){const eye=add([p.x,p.y+profile().height,p.z],add(mul(u,profile().eye-profile().height),mul(f,floatplane()?1.8:concorde()?23:fighter()?3.4:0)));cam={x:eye[0],y:eye[1],z:eye[2],right:r,up:u,forward:f};return}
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
 const pos=[target[0]-Math.sin(a)*zoom*Math.cos(e),Math.max(1.8,target[1]+zoom*Math.sin(e)),target[2]-Math.cos(a)*zoom*Math.cos(e)];
 pos[1]=Math.max(pos[1],terrainHeight(pos[0],pos[2])+1.8);
 const ahead=cameraMode===2?0:zoom*.16;const aim=add(target,[Math.sin(heading)*ahead,zoom*.05,Math.cos(heading)*ahead]);const look=unit(add(aim,mul(pos,-1)));
 let cr=unit(cross([0,1,0],look)),cu=cross(look,cr);
 if(followRoll){
  // Rotate the view basis around its optical axis, without moving the chase position.
  const angle=p.roll*rad,co=Math.cos(angle),si=Math.sin(angle);
  const rr=add(mul(cr,co),mul(cu,-si));
  cu=add(mul(cu,co),mul(cr,si));cr=rr;
 }
 cam={x:pos[0],y:pos[1],z:pos[2],right:cr,up:cu,forward:look};
}
function trans(v){const d=[v[0]-cam.x,v[1]-cam.y,v[2]-cam.z];return [dot(d,cam.right),dot(d,cam.up),dot(d,cam.forward)]}
function proj(v){return [cx+F*v[0]/v[2],cy-F*v[1]/v[2]]}
let sceneBatch=null;
function flushScene(){const batch=sceneBatch;sceneBatch=null;batch.sort((a,b)=>b.depth-a.depth);for(const f of batch)poly(f.v,f.color,f.view)}
function poly(v,color,view){let a=view||v.map(trans),out=[];if(sceneBatch){if(a.every(q=>q[2]<2))return;sceneBatch.push({v,color,view:a,depth:a.reduce((s,q)=>s+q[2],0)/a.length});return;}for(let i=0;i<a.length;i++){let u=a[i],w=a[(i+1)%a.length],ui=u[2]>=2,wi=w[2]>=2;if(ui)out.push(u);if(ui!==wi){let t=(2-u[2])/(w[2]-u[2]);out.push([mix(u[0],w[0],t),mix(u[1],w[1],t),2])}}if(out.length<3)return;ctx.beginPath();out.map(proj).forEach((q,i)=>i?ctx.lineTo(...q):ctx.moveTo(...q));ctx.closePath();ctx.fillStyle=color;ctx.fill()}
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

/* Procedural 737-inspired mesh, dimensions in meters. All components share the
   world projection, so the fuselage, wings and engines turn in three dimensions. */
const jetFaces=[],gearFaces=[];
function face(dst,v,color){dst.push({v,color})}
function tube(dst,rings,segments,color){
 const points=rings.map(r=>Array.from({length:segments},(_,i)=>{
  const a=i*Math.PI*2/segments;return [r[0]+r[3]*Math.cos(a),r[1]+r[4]*Math.sin(a),r[2]]
 }));
 for(let j=0;j<points.length-1;j++)for(let i=0;i<segments;i++){
  const k=(i+1)%segments;face(dst,[points[j][i],points[j][k],points[j+1][k],points[j+1][i]],typeof color==='function'?color(j,i):color)
 }
}
function disc(dst,x,y,z,rx,ry,col,n=18){face(dst,Array.from({length:n},(_,i)=>{let a=i*2*Math.PI/n;return [x+rx*Math.cos(a),y+ry*Math.sin(a),z]}),col)}
function slab(dst,outline,thickness,top,bottom,edge){
 const upper=outline.map(v=>[v[0],v[1]+thickness/2,v[2]]),lower=outline.map(v=>[v[0],v[1]-thickness/2,v[2]]);
 face(dst,upper,top);face(dst,lower.slice().reverse(),bottom);
 for(let i=0;i<upper.length;i++){let j=(i+1)%upper.length;face(dst,[upper[i],lower[i],lower[j],upper[j]],edge)}
}
const bodyR=[[-18.8,.20,.12],[-17.4,.10,.66],[-14.5,.03,1.45],[-10,0,1.83],[-5,0,1.91],[0,0,1.91],[6,0,1.91],[12,0,1.9],[15.3,.02,1.72],[17.1,.04,1.20],[18.7,.02,.62],[19.3,0,.08]];
tube(jetFaces,bodyR.map(r=>[0,r[1],r[0],r[2],r[2]*1.02]),24,(j,i)=>Math.sin((i+.5)*Math.PI/12)<-.35?'#96a9ba':'#edf2f5');
// Blue accent stripe and passenger windows follow the curvature of the fuselage.
for(let s of [-1,1]){
 for(let z=-10;z<14;z+=.86){let x=s*1.83;face(jetFaces,[[x,.53,z],[x,.53,z+.30],[x,.80,z+.30],[x,.80,z]],'#304960')}
 for(let z=-11;z<14;z+=2)face(jetFaces,[[s*1.84,-.48,z],[s*1.84,-.48,z+2],[s*1.89,-.19,z+2],[s*1.89,-.19,z]],'#28618a');
 // Cockpit glazing near the rounded nose.
 face(jetFaces,[[s*1.39,.70,16.0],[s*.97,.84,17.0],[s*.70,1.30,16.05],[s*1.18,1.42,15.42]],'#223b51');
 // Swept main wing: thickness, dihedral, ailerons and swept winglets.
 slab(jetFaces,[[s*1.3,-.45,4.8],[s*17.8,.75,-4.25],[s*17.9,.75,-6.05],[s*6.4,-.15,-6.8],[s*1.3,-.45,-5.3]],.34,'#cbd6df','#a1b1bf','#899ba8');
 slab(jetFaces,[[s*7,-.02,-5.95],[s*16.8,.68,-5.27],[s*17.0,.68,-6.00],[s*7,-.02,-6.6]],.13,'#b4c4d1','#93a3b3','#728697');
 slab(jetFaces,[[s*17.68,.75,-4.25],[s*18.05,3.0,-5.3],[s*18.1,3.0,-6.05],[s*17.82,.75,-6.1]],.12,'#295c83','#315b7a','#64849a');
 slab(jetFaces,[[s*.8,.18,-12.3],[s*6.8,.57,-16.5],[s*6.8,.57,-17.75],[s*.8,.18,-17.5]],.20,'#d5dee5','#a6b6c4','#8096a4');
 // Twin underwing turbofan nacelles with actual circular exhaust openings.
 const x=s*5.55,y=-1.20;
 tube(jetFaces,[[x,y,-2.5,.76,.76],[x,y,-1.7,1.12,1.10],[x,y,1.8,1.31,1.25],[x,y,2.8,1.27,1.22],[x,y,3.0,1.05,1.02]],20,'#dfe8ed');
 tube(jetFaces,[[x,y,-2.52,.75,.75],[x,y,-2.72,.54,.54],[x,y,-2.40,.44,.44]],20,'#697984');
 disc(jetFaces,x,y,-2.43,.44,.44,'#202c36');
 disc(jetFaces,x,y,2.98,1.03,.99,'#27323d');
 disc(jetFaces,x,y,3.0,.27,.27,'#73818c');
 slab(jetFaces,[[x-.30,-.4,-.7],[x+.30,-.4,-.7],[x+.32,-.4,2.0],[x-.32,-.4,2.0]],.95,'#b1bfca','#8798a4','#9aaab8');
}
// Vertical stabilizer, painted blue; two sides and a narrow leading edge.
const fin=[[0,.5,-10.8],[0,6.5,-16.2],[0,6.5,-18.0],[0,.4,-18.2]];
for(let s of [-1,1])face(jetFaces,fin.map(v=>[s*.14,v[1],v[2]]),'#285c86');
for(let i=0;i<fin.length;i++){let a=fin[i],b=fin[(i+1)%fin.length];face(jetFaces,[[-.14,a[1],a[2]],[.14,a[1],a[2]],[.14,b[1],b[2]],[-.14,b[1],b[2]]],'#244763')}
function strut(x,z,y){slab(gearFaces,[[x-.09,y,z-.1],[x+.09,y,z-.1],[x+.09,y,z+.1],[x-.09,y,z+.1]],1.25,'#b9c5cd','#8999a5','#8795a0')}
function wheel(x,y,z,r,w){
 let n=16;for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;let v=(side,a)=>[x+side*w/2,y+r*Math.cos(a),z+r*Math.sin(a)];face(gearFaces,[v(-1,a),v(1,a),v(1,b),v(-1,b)],'#222b32')}
 for(let s of [-1,1]){face(gearFaces,Array.from({length:n},(_,i)=>[x+s*w/2,y+r*Math.cos(i*2*Math.PI/n),z+r*Math.sin(i*2*Math.PI/n)]),'#323b41');face(gearFaces,Array.from({length:n},(_,i)=>[x+s*(w/2+.012),y+r*.48*Math.cos(i*2*Math.PI/n),z+r*.48*Math.sin(i*2*Math.PI/n)]),'#a0acb4')}
}
for(let s of [-1,1]){strut(s*3,-2.5,-2.25);wheel(s*3-.27,-3.0,-2.5,.48,.36);wheel(s*3+.27,-3.0,-2.5,.48,.36)}
strut(0,13,-2.25);wheel(-.23,-3.1,13,.38,.27);wheel(.23,-3.1,13,.38,.27);
function modelWorld(v){return add([p.x,p.y+profile().height,p.z],add(add(mul(p.right,v[0]),mul(p.up,v[1])),mul(p.forward,v[2])))}
function shade(color,n){
 const l=Math.hypot(...n)||1;
 // Two-sided lighting retains detail on thin wing surfaces and the curved body.
 const d=.56+.44*Math.abs((n[0]*-.35+n[1]*.87+n[2]*.35)/l);
 const hex=color.slice(1);return 'rgb('+[0,2,4].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*d)).join(',')+')'
}
// Compact single-seat fighter mesh (meters): fuselage, chin intake, canopy, wings, tail.
const f16Faces=[],f16Gear=[],f16Surfaces=[];
tube(f16Faces,[[0,0,-7.4,.61,.65],[0,0,-6.4,.88,.77],[0,0,-3,1.05,.9],[0,0,0,.96,.84],[0,.02,2.8,.76,.7],[0,.01,4.5,.53,.51],[0,0,6.4,.24,.24],[0,0,7.5,.025,.025]],20,(j,i)=>i>10?'#89969e':'#b9c3ca');
tube(f16Faces,[[0,-.57,-1.5,.53,.4],[0,-.67,1.4,.68,.47],[0,-.67,2.2,.68,.43]],16,'#85929a');disc(f16Faces,0,-.67,2.21,.57,.34,'#18252d',16);
disc(f16Faces,0,0,-7.42,.57,.60,'#252e36');
tube(f16Faces,[[0,0,-7.45,.63,.66],[0,0,-6.65,.78,.77]],20,'#646e76');
for(const side of [-1,1]){
 const s=side;
 slab(f16Faces,[[s*.7,.0,1.6],[s*4.95,.05,-2.3],[s*4.95,.05,-3.1],[s*1.1,0,-3.9]],.14,'#aab6bf','#7c8b96','#778591');
 slab(f16Faces,[[s*.75,.1,3.2],[s*1.85,.06,1.25],[s*1.1,.0,-1]],.12,'#a2afb8','#7c8992','#829099');
 f16Surfaces.push({kind:'aileron',side:s,pivot:-2.85,outline:[[s*2.0,0,-2.85],[s*4.88,.05,-2.3],[s*4.88,.05,-3.15],[s*2,0,-3.85]]});
 f16Surfaces.push({kind:'tail',side:s,pivot:-5.1,outline:[[s*.65,.05,-4.35],[s*2.85,.08,-6.1],[s*2.85,.08,-6.65],[s*.6,.05,-6.6]]});
}
const vf=[[0,.55,-3.1],[0,3.3,-5.35],[0,3.3,-6.25],[0,.5,-6.8]];
for(const side of [-1,1])face(f16Faces,vf.map(v=>[side*.10,v[1],v[2]]),'#8796a3');
const canopyR=[[-.9,.65,.48,.12],[.1,.86,.62,.5],[1.5,.94,.59,.55],[2.8,.70,.39,.28],[3.4,.62,.12,.07]];
for(let j=0;j<canopyR.length-1;j++)for(let i=0;i<12;i++){const pt=(r,k)=>[r[2]*Math.cos(k*Math.PI/12),r[1]+r[3]*Math.sin(k*Math.PI/12),r[0]];face(f16Faces,[pt(canopyR[j],i),pt(canopyR[j],i+1),pt(canopyR[j+1],i+1),pt(canopyR[j+1],i)],i<4?'rgba(92,158,186,.69)':'rgba(33,83,110,.72)')}
slab(f16Faces,[[-.24,.71,.4],[.24,.71,.4],[.24,.71,1.25],[-.24,.71,1.25]],.44,'#26343e','#26343e','#303c43');
for(const [x,z] of [[0,4.0],[-.8,-1.6],[.8,-1.6]]){
 slab(f16Gear,[[x-.06,-1.13,z-.06],[x+.06,-1.13,z-.06],[x+.06,-1.13,z+.06],[x-.06,-1.13,z+.06]],.95,'#bdc7ce','#8996a0','#9aabb5');
 tube(f16Gear,[[x,-1.52,z-.16,.18,.33],[x,-1.52,z+.16,.18,.33]],14,'#30363a');disc(f16Gear,x,-1.52,z-.17,.18,.33,'#20282d');disc(f16Gear,x,-1.52,z+.17,.18,.33,'#20282d');
}
function fighterDynamic(includeEffects=true){
 const dst=[];
 for(const k of f16Surfaces){const angle=(k.kind==='tail'?controls.pitch*.25:controls.roll*k.side*.28)+p.flaps*.005;const outline=k.outline.map(v=>[v[0],v[1]+(v[2]-k.pivot)*Math.sin(angle),v[2]]);slab(dst,outline,.085,'#a3b2bd','#74828d','#788995')}
 if(includeEffects&&p.ab&&p.engine>.85){const len=(3+7*clamp((p.engine-.85)/.15,0,1))*(.88+.12*Math.sin(performance.now()*.035));tube(dst,[[0,0,-7.48-len,.025,.025],[0,0,-7.48-len*.5,.32,.34],[0,0,-7.48,.52,.54]],14,'rgba(255,126,44,.68)');tube(dst,[[0,0,-7.5-len*.6,.025,.025],[0,0,-7.5,.35,.37]],12,'rgba(165,206,255,.90)')}
 return dst;
}
function fragmentRotate(v,a){let [x,y,z]=v;let c=Math.cos(a[0]),s=Math.sin(a[0]);[y,z]=[y*c-z*s,y*s+z*c];c=Math.cos(a[1]);s=Math.sin(a[1]);[x,z]=[x*c+z*s,-x*s+z*c];c=Math.cos(a[2]);s=Math.sin(a[2]);return [x*c-y*s,x*s+y*c,z]}
// Low-poly DHC-2-inspired floatplane, dimensions in meters.
const beaverFaces=[],beaverWingFaces=[];
tube(beaverFaces,[[0,.10,-4.65,.07,.10],[0,.08,-3.55,.32,.34],[0,0,-1.6,.70,.73],[0,0,1.3,.74,.78],[0,0,2.8,.65,.65],[0,0,4.15,.48,.48],[0,0,4.45,.14,.14]],20,(j,i)=>i>10?'#c39839':'#f1cd58');
for(const s of [-1,1]){
 slab(beaverWingFaces,[[s*.55,.72,1.35],[s*7.3,.82,1.25],[s*7.3,.82,-.75],[s*.55,.72,-1.25]],.18,'#efca51','#c9a044','#b7913a');
 slab(beaverFaces,[[s*.18,.2,-2.8],[s*2.45,.25,-3.15],[s*2.45,.25,-4.05],[s*.18,.2,-4.35]],.12,'#edc34c','#c3a048','#b58b35');
 tube(beaverFaces,[[s*1.45,-1.35,-3.4,.08,.13],[s*1.45,-1.35,-2.8,.32,.38],[s*1.45,-1.35,1.7,.42,.45],[s*1.45,-1.25,2.9,.35,.32],[s*1.45,-1.0,3.35,.06,.08]],12,'#c5d1d6');
 for(const z of [-1.5,1.35]){const a=[s*.52,-.45,z],b=[s*1.45,-1.15,z];tube(beaverFaces,[[a[0],a[1],z-.08,.08,.08],[b[0],b[1],z+.08,.08,.08]],8,'#7b8993')}
 face(beaverFaces,[[s*.69,.21,-.95],[s*.71,.21,.78],[s*.68,.61,.78],[s*.66,.61,-.95]],'#344f62');
 face(beaverFaces,[[s*.62,.15,1.02],[s*.53,.15,2.55],[s*.51,.53,2.25],[s*.62,.59,1.02]],'#294657');
 face(beaverFaces,[[s*.05,.18,-2.95],[s*.05,1.8,-3.63],[s*.05,1.7,-4.4],[s*.05,.16,-4.52]],'#e0b748');
}
beaverFaces.push(...beaverWingFaces);
disc(beaverFaces,0,0,4.46,.20,.20,'#343f46',12);
function beaverPropeller(){
 const fs=[],a=waterClock*(p.engine>.08?38:1.6);
 for(let j=0;j<2;j++){const t=a+j*Math.PI,u=[Math.cos(t),Math.sin(t)],v=[-u[1],u[0]],pt=(r,w)=>[u[0]*r+v[0]*w,u[1]*r+v[1]*w,4.48];face(fs,[pt(.10,-.10),pt(1.18,-.06),pt(1.18,.06),pt(.10,.10)],p.engine>.3?'rgba(68,78,85,.55)':'#49535b')}
 return fs;
}
function drawJet(){
 if(!p.broken&&!p.water&&p.y<900){
  const z=p.z+3,x=p.x+4,alpha=.20*Math.max(0,1-p.y/900);
  const shadow=Array.from({length:32},(_,i)=>{let a=i*2*Math.PI/32;return [x+Math.cos(a)*(floatplane()?7.3:concorde()?13:fighter()?5:17),.12,z+Math.sin(a)*(floatplane()?4.7:concorde()?30:fighter()?7.5:15)]});
  poly(shadow,'rgba(24,35,32,'+alpha+')');
 }
 const faces=floatplane()?beaverFaces.concat(beaverPropeller()):concorde()?concordeFaces.concat(p.gear?concordeGear:[]):fighter()?f16Faces.concat(p.gear?f16Gear:[],fighterDynamic()):p.gear?jetFaces.concat(gearFaces):jetFaces;
 const sorted=(p.broken?[]:damagedFaces(faces)).map(f=>{
  const world=clipSubmerged(f.v.map(modelWorld));if(world.length<3)return null;const view=world.map(trans);
  let u=world[1].map((x,i)=>x-world[0][i]),v=world[2].map((x,i)=>x-world[0][i]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  return {world,view,depth:view.reduce((s,v)=>s+v[2],0)/view.length,color:f.color.startsWith('#')?shade(f.color,n):f.color};
 }).filter(Boolean).sort((a,b)=>b.depth-a.depth);
 for(const f of sorted)poly(f.world,f.color,f.view);
 for(const d of p.debris||[]){if(Math.hypot(d.center[0]-p.x,d.center[1]-p.y,d.center[2]-p.z)>1800)continue;const c=Math.cos(d.angle),s=Math.sin(d.angle);for(const f of d.faces){const v=clipSubmerged(f.v.map(v=>add(d.center,d.angles?fragmentRotate(v,d.angles):[v[0]*c-v[1]*s,v[0]*s+v[1]*c,v[2]])));if(v.length>=3)poly(v,f.color)}}
}

// All sightseeing dimensions use the same meter unit as aircraft and terrain.
// Optional x/z dimensions override the stylized mesh footprint where known.
const landmarkDimensions={
 'Eiffel Tower':{h:330,x:125,z:125},'Great Pyramid of Giza':{h:138.5,x:230.3,z:230.3},
 'Statue of Liberty':{h:93},'Big Ben':{h:96},'Leaning Tower of Pisa':{h:56.7},
 'Christ the Redeemer':{h:38,x:28},'Taj Mahal':{h:73,x:95,z:95},
 'Sydney Opera House':{h:67,x:183,z:120},'Burj Khalifa':{h:828},
 'Tokyo Tower':{h:333},'Colosseum':{h:48,x:189,z:156},'CN Tower':{h:553.3},
 'Space Needle':{h:184},'Petronas Towers':{h:451.9},
 'Moai of Rapa Nui':{factor:.5},'Golden Gate Bridge':{h:227,x:2737,z:27.4},
 'Stonehenge':{h:7.3,x:33,z:33},'Chichen Itza':{h:30,x:55.3,z:55.3},
 'Empire State Building':{h:443.2},'Sagrada Familia':{h:172.5},
 'Washington Monument':{h:169.05},'Brandenburg Gate':{h:26,x:65.5,z:11},
 'Angkor Wat':{h:65},'Tower Bridge':{h:65,x:244},'Mount Rushmore':{factor:18.3/28},
 'Louvre Pyramid':{h:21.65},'Shanghai Tower':{h:632}
};
function meshDimensions(faces){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const f of faces)for(const v of f.v)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i])}
 return hi.map((v,i)=>v-lo[i]);
}
function scaleSiteMesh(faces,x,z,d,originalScale=1){
 const [w,h,depth]=meshDimensions(faces),sy=d.h?d.h/h:d.factor/originalScale;
 const sx=d.x?d.x/w:sy,sz=d.z?d.z/depth:sy;
 for(const f of faces)f.v=f.v.map(v=>[x+(v[0]-x)*sx,v[1]*sy,z+(v[2]-z)*sz]);
}
const archFaces=[];
(function buildArch(){
 const height=760,half=380,k=1.65,centerX=950,centerZ=1250,n=96;
 const ring=i=>{
  const t=-1+2*i/n,x=half*t,y=height*(Math.cosh(k)-Math.cosh(k*t))/(Math.cosh(k)-1);
  const slope=-height*k*Math.sinh(k*t)/(half*(Math.cosh(k)-1));
  const normal=unit([-slope,1,0]),radius=14+23*Math.pow(Math.abs(t),1.45);
  return [0,1,2].map(j=>{const a=j*2*Math.PI/3+Math.PI/2;return [centerX+x+normal[0]*radius*Math.cos(a),Math.max(0,y+normal[1]*radius*Math.cos(a)),centerZ+radius*Math.sin(a)]});
 };
 for(let i=0;i<n;i++){const a=ring(i),b=ring(i+1);for(let j=0;j<3;j++){let k=(j+1)%3;archFaces.push({v:[a[j],a[k],b[k],b[j]],color:['#e0e6ea','#9aaab5','#c0cbd3'][j]})}}
})();
scaleSiteMesh(archFaces,950,1250,{h:192,x:192});
function drawArch(){
 if(Math.hypot(p.x-950,p.z-1250)>18000)return;
 const visible=archFaces.map(f=>({f,depth:f.v.reduce((s,v)=>s+trans(v)[2],0)/f.v.length})).sort((a,b)=>b.depth-a.depth);
 for(const {f} of visible)poly(f.v,f.color);
}
// Clip the ground half-plane using world-up direction for every camera ray.
// Unlike a tangent-based Euler horizon, this works upside down and vertically.

/* Low-poly sightseeing world. Geometry is generated once, culled by landmark,
   and depth-sorted as a single mesh batch rather than per individual structure. */
const landmarks=[];
function landmark(name,x,z,scale,build){
 const faces=[];const emit=(v,color)=>faces.push({v:v.map(q=>[x+q[0]*scale,q[1]*scale,z+q[2]*scale]),color});
 const box=(x,y,z,w,h,d,c)=>{const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],e=[x+w/2,y,z+d/2],g=[x-w/2,y,z+d/2],top=v=>[v[0],v[1]+h,v[2]];for(const [u,v] of [[a,b],[b,e],[e,g],[g,a]])emit([u,v,top(v),top(u)],c);emit([a,b,e,g].map(top),c)};
 const tower=(x,z,rings,c,n=12)=>{const rr=rings.map(([y,r,dx=0,dz=0])=>Array.from({length:n},(_,i)=>{let a=i*Math.PI*2/n;return[x+dx+r*Math.cos(a),y,z+dz+r*Math.sin(a)]}));for(let j=0;j<rr.length-1;j++)for(let i=0;i<n;i++)emit([rr[j][i],rr[j][(i+1)%n],rr[j+1][(i+1)%n],rr[j+1][i]],c);emit(rr[rr.length-1],c)};
 const beam=(a,b,r,c,n=6)=>{let d=unit(add(b,mul(a,-1))),u=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),v=cross(d,u);let ring=p=>Array.from({length:n},(_,i)=>add(p,add(mul(u,r*Math.cos(i*2*Math.PI/n)),mul(v,r*Math.sin(i*2*Math.PI/n)))));let aa=ring(a),bb=ring(b);for(let i=0;i<n;i++)emit([aa[i],aa[(i+1)%n],bb[(i+1)%n],bb[i]],c);emit(bb,c)};
 const dome=(x,y,z,r,h,c)=>tower(x,z,[[y,r*.86],[y+h*.20,r],[y+h*.53,r*.87],[y+h*.80,r*.48],[y+h,0]],c,20);
 const clock=(x,y,z,r,c)=>{let points=Array.from({length:20},(_,i)=>[x+r*Math.cos(i*2*Math.PI/20),y+r*Math.sin(i*2*Math.PI/20),z]);emit(points,c);beam([x,y,z-.2],[x,y+r*.72,z-.2],.55,'#343a3e');beam([x,y,z-.2],[x+r*.51,y+r*.18,z-.2],.55,'#343a3e')};
 build({emit,box,tower,beam,dome,clock});
 const target=landmarkDimensions[name];if(!target)throw new Error('Missing landmark scale: '+name);scaleSiteMesh(faces,x,z,target,scale);
 let height=Math.max(...faces.map(f=>Math.max(...f.v.map(v=>v[1]))));
 let radius=Math.max(...faces.map(f=>Math.max(...f.v.map(v=>Math.hypot(v[0]-x,v[2]-z)))));
 landmarks.push({name,x,z,height,radius,faces});
}
const stone='#d3b991',white='#e8e5db',steel='#b8c8d3',green='#79a690';
function lattice({beam,box},h,b,c,accent=c){
 const levels=[0,.22,.44,.67,.85,1].map((t,i)=>({y:t*h,r:b*[1,.68,.40,.23,.13,.045][i]}));
 for(let i=0;i<levels.length-1;i++){
  const l=levels[i],u=levels[i+1];
  for(let s of [-1,1])for(let t of [-1,1]){
   const a=[s*l.r,l.y,t*l.r],b=[s*u.r,u.y,t*u.r];beam(a,b,Math.max(1,l.r*.075),c);
   beam(a,[-s*u.r,u.y,t*u.r],Math.max(.65,l.r*.034),accent);
   beam(a,[s*u.r,u.y,-t*u.r],Math.max(.65,l.r*.034),accent);
   beam([s*l.r,l.y,t*l.r],[-s*l.r,l.y,t*l.r],Math.max(.7,l.r*.05),c);
  }
 }
 for(let i of [1,2,4]){const l=levels[i];box(0,l.y-2,0,l.r*2.5,4,l.r*2.5,c)}
 beam([0,h,0],[0,h*1.1,0],1.5,accent);
}
landmark('Eiffel Tower',-1450,1250,2.2,g=>lattice(g,300,58,'#82664f','#a38b71'));
landmark('Great Pyramid of Giza',-2650,2550,2.2,({emit,box})=>{
 const b=115;for(let i=0;i<4;i++){let a=i*Math.PI/2+Math.PI/4,d=a+Math.PI/2;emit([[Math.cos(a)*b*1.414,0,Math.sin(a)*b*1.414],[Math.cos(d)*b*1.414,0,Math.sin(d)*b*1.414],[0,147,0]],i%2?'#c8ac7b':'#dfc697')}
 for(let i=0;i<8;i++){let t=i/8,y=t*147,r=115*(1-t);box(0,y,0,r*2,.6,r*2,'#d7bd8d')}
});
landmark('Statue of Liberty',-2350,-900,4,({box,tower,beam})=>{
 box(0,0,0,34,9,34,stone);box(0,9,0,22,25,22,'#a69d90');box(0,34,0,26,4,26,stone);
 tower(0,0,[[38,8],[45,7],[62,5],[70,5]],green,12);tower(0,0,[[69,3],[71,4],[77,3.7],[79,1.8]],green,12);
 beam([4,65,0],[10,77,0],2.4,green);beam([10,77,0],[10,88,0],2,green);tower(10,0,[[86,2.5],[89,2.5],[94,.4]],'#e8bd63');
 beam([-4,65,0],[-6,56,3],2.5,green);box(-6,54,4,5,9,2,'#6f9784');
 for(let i=0;i<7;i++){let a=i*2*Math.PI/7;beam([3*Math.cos(a),77,3*Math.sin(a)],[6*Math.cos(a),81,6*Math.sin(a)],.45,green)}
});
landmark('Big Ben',-1050,-1450,3,({box,tower,clock})=>{
 box(0,0,0,12,76,12,stone);for(let x of [-5,5])for(let z of [-5,5])box(x,0,z,1.4,82,1.4,'#b49c75');box(0,74,0,15,10,15,'#c4ad84');
 clock(0,79,-7.6,4.3,'#f7f1d7');box(0,84,0,14,3,14,'#8b795c');tower(0,0,[[87,9],[102,0]],'#655d51',4);tower(0,0,[[102,1],[106,0]],'#79664c',8);
});
landmark('Leaning Tower of Pisa',-3350,-2200,4.5,({tower,beam})=>{
 for(let i=0;i<8;i++){let y=i*7,dx=y*.075; tower(0,0,[[y,7,dx],[y+1,7.2,dx],[y+1.3,6.1,dx],[y+6.4,6.1,dx],[y+7,7.1,dx]],white,18);
 for(let j=0;j<12;j++){let a=j*Math.PI/6;beam([dx+6.35*Math.cos(a),y+1.3,6.35*Math.sin(a)],[dx+.45+6.35*Math.cos(a),y+6.4,6.35*Math.sin(a)],.43,'#f5f0df')}}
});
landmark('Christ the Redeemer',-1550,3750,5,({box,tower,beam})=>{
 box(0,0,0,11,8,10,'#827f75');tower(0,0,[[8,5],[13,4],[25,3],[29,3]],white,12);beam([-3,27,0],[-14,26,0],1.9,white);beam([3,27,0],[14,26,0],1.9,white);tower(0,0,[[29,1.6],[30,2.2],[34,2],[35,.7]],white,12);
});
landmark('Taj Mahal',2600,3150,3.4,({box,tower,dome})=>{
 box(0,0,0,100,4,100,white);box(0,4,0,56,26,56,'#f0eee6');dome(0,30,0,20,24,'#f7f5ee');tower(0,0,[[53,1.2],[59,0]],'#c7a96e',10);
 for(let x of [-18,18])for(let z of [-18,18])dome(x,30,z,7,10,white);
 for(let x of [-44,44])for(let z of [-44,44]){tower(x,z,[[4,3.6],[16,3],[18,3.7],[30,2.8],[32,3.7],[43,2.4],[45,3.3]],white,12);dome(x,45,z,3.2,5,white)}
 box(0,4,-28.15,14,16,.3,'#7f857f');
});
landmark('Sydney Opera House',-3500,650,3.7,({box,emit})=>{
 box(0,0,0,100,6,65,'#a5a29a');
 for(let j=0;j<5;j++){let x=-37+j*17,h=22+12*Math.sin((j+1)*Math.PI/6);for(let i=0;i<10;i++){
 let t=i/10,u=(i+1)/10;const v=(s,k)=>[x+s*12*Math.sin(Math.PI*k),6+h*Math.sin(Math.PI*k*.85),-20+45*k];emit([v(-1,t),v(0,t),v(0,u),v(-1,u)],'#faf7eb');emit([v(0,t),v(1,t),v(1,u),v(0,u)],'#dce4e3');
 }}
});
landmark('Burj Khalifa',3950,4500,1.1,({tower,box})=>{
 tower(0,0,[[0,32],[165,30],[165,25],[315,25],[315,20],[465,20],[465,14],[590,14],[590,8],[705,8],[705,3],[828,0]],steel,12);
 for(let i=0;i<3;i++){let a=i*2*Math.PI/3;for(let j=0;j<5;j++){let r=37-j*5;box(r*Math.cos(a),0,r*Math.sin(a),22-j*2,140+j*75,22-j*2,'#95acba')}}
});
landmark('Tokyo Tower',1900,-2450,1.8,g=>lattice(g,300,45,'#d9543b','#f1e9dc'));
landmark('Colosseum',3500,-750,3,({emit,box})=>{
 const n=36;for(let tier=0;tier<3;tier++)for(let i=0;i<n;i++){if(tier===2&&i>15&&i<27)continue;let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,m=(a+b)/2,y=tier*14;const v=(t,h,r=1)=>[Math.cos(t)*80*r,h,Math.sin(t)*60*r];emit([v(a,y+10),v(b,y+10),v(b,y+14),v(a,y+14)],stone);emit([v(a,y),v(a+.035,y),v(a+.035,y+10),v(a,y+10)],'#c2a989');emit([v(b-.035,y),v(b,y),v(b,y+10),v(b-.035,y+10)],'#c2a989');emit([v(a,y+14),v(b,y+14),v(b,y+14,.85),v(a,y+14,.85)],'#c7b28e');}
});
landmark('CN Tower',-4100,4300,1.5,({tower})=>{
 tower(0,0,[[0,15],[100,12],[320,7],[350,8]],'#c7c9c6',12);tower(0,0,[[335,9],[342,25],[355,25],[365,16],[372,8]],'#c6d5da',20);tower(0,0,[[372,5],[446,5],[446,2],[553,0]],'#e6e5de',12);
});
landmark('Space Needle',-4350,-850,2.6,({tower,beam})=>{
 for(let i=0;i<3;i++){let a=i*2*Math.PI/3;beam([20*Math.cos(a),0,20*Math.sin(a)],[5*Math.cos(a),120,5*Math.sin(a)],2.5,white)}
 tower(0,0,[[0,5],[125,4],[139,17],[144,23],[150,20],[156,9],[160,3]],steel,20);tower(0,0,[[160,2],[184,0]],white,10);
});
landmark('Petronas Towers',4950,2000,1.4,({tower,box})=>{
 for(let x of [-38,38]){tower(x,0,[[0,23],[170,23],[170,20],[245,20],[245,17],[315,17],[315,13],[370,13],[370,8],[407,8],[452,0]],steel,16);for(let y=15;y<370;y+=15)tower(x,0,[[y, y<170?23.5:y<245?20.5:y<315?17.5:13.5],[y+1,y<170?23.5:y<245?20.5:y<315?17.5:13.5]],'#d9e0e3',16)}
 box(0,170,0,76,9,8,'#d6dde2');
});
landmark('Moai of Rapa Nui',1050,-4150,7,({box,emit})=>{
 box(0,0,0,19,3,16,'#776f60');
 for(let x of [-6,0,6]){box(x,3,0,4.2,5,4,'#82796d');box(x,8,0,3.5,6,3.3,'#9a9081');box(x,10.8,2,1.1,2.2,1.2,'#a09685');box(x,12.2,1.8,3.2,.7,.8,'#71695d');box(x,8.8,1.8,2.5,.35,.6,'#6c655b')}
});


 // Additional sightseeing meshes. Each uses the existing shared landmark collision geometry.
 const addSite=(key,name,scale,build)=>{const [x,z]=terrainPads[key];landmark(name,x,z,scale,build)};
 addSite('goldenGate','Golden Gate Bridge',1,({box,beam,emit})=>{
  const red='#b74f39',deck='#62696f',length=2737,span=1280,susp=1966,half=length/2,w=27.4,tower=227;
  // The actual central span is 1280 m, with 343 m side spans on each end.
  // The deck underside is 67 m above the water; the approaches descend to land.
  box(0,67,0,susp,6,w,deck);
  for(const s of [-1,1]){
   const a=s*susp/2,b=s*half;
   const low=[a,67],high=[b,1];
   const verts=(y)=>[[a,low[1]+y,-w/2],[b,high[1]+y,-w/2],[b,high[1]+y,w/2],[a,low[1]+y,w/2]];
   emit(verts(6),deck);emit(verts(0),'#4b5359');
   for(const z of [-w/2,w/2])emit([[a,67,z],[b,1,z],[b,7,z],[a,73,z]],'#727c83');
   for(let i=1;i<=3;i++){const t=i/4,h=67-66*t;box(a+(b-a)*t,0,0,5,h,19,'#888b85')}
   for(const z of [-11,11])box(s*span/2,0,z,10,tower,5.4,red);
   for(const y of [84,139,193,218])box(s*span/2,y,0,8,8,27.4,red);
   box(s*span/2,0,0,19,12,27.4,'#92918b');
  }
  const cableY=x=>Math.abs(x)<=span/2?83+(tower-83)*Math.pow(x/(span/2),2):tower-(tower-77)*(Math.abs(x)-span/2)/(susp/2-span/2);
  for(const z of [-12.6,12.6]){
   const nodes=[];for(let i=0;i<=40;i++)nodes.push(-susp/2+(susp/2-span/2)*i/40);
   for(let i=1;i<=64;i++)nodes.push(-span/2+span*i/64);
   for(let i=1;i<=40;i++)nodes.push(span/2+(susp/2-span/2)*i/40);
   for(let i=0;i<nodes.length-1;i++){const x=nodes[i],nx=nodes[i+1];beam([x,cableY(x),z],[nx,cableY(nx),z],.46,red);if(i%2===0)beam([x,73,z],[x,cableY(x),z],.15,'#a84636')}
  }
 });
 addSite('stonehenge','Stonehenge',5,({box})=>{
  for(let i=0;i<15;i++){if([2,7,11].includes(i))continue;let a=i*Math.PI*2/15,x=15*Math.cos(a),z=15*Math.sin(a);box(x,0,z,2.4,4.8,2.4,'#9c9a87');if(i%2===0)box(x,4.8,z,5,1,2.8,'#b4b0a0')}
  for(let i=0;i<5;i++){let a=i*Math.PI*2/5,x=7*Math.cos(a),z=7*Math.sin(a);box(x-1.5,0,z,2.2,7,2.1,'#8b8b7e');box(x+1.5,0,z,2.2,7,2.1,'#99978a');box(x,7,z,5.3,1.2,2.5,'#aaa89a')}
 });
 addSite('chichen','Chichen Itza',4,({box})=>{
  for(let i=0;i<9;i++)box(0,i*2.6,0,55-i*5,2.6,55-i*5,'#b7ac8e');
  box(0,23.4,0,11,6,11,'#c3b89c');box(0,25,-5.55,2.8,3.6,.2,'#595c54');
  for(let i=0;i<24;i++)for(const s of [-1,1]){box(0,i, s*(28-i*.86),9,1,2.1,'#d0c6a9');box(s*(28-i*.86),i,0,2.1,1,9,'#c3b89c')}
 });
 addSite('empire','Empire State Building',1.6,({box,tower})=>{
  box(0,0,0,73,50,45,'#a9a79c');box(0,50,0,56,80,40,'#bcb9ab');box(0,130,0,38,175,30,'#b7b7b1');
  for(let y=135;y<300;y+=17)box(0,y,0,39,1.2,31,'#818e92');
  box(0,305,0,25,30,21,'#a5a7a3');box(0,335,0,14,29,14,'#c3c7c6');tower(0,0,[[364,4],[390,2],[443,0]],steel,8);
 });
 addSite('sagrada','Sagrada Familia',3.1,({box,tower})=>{
  box(0,0,0,48,32,76,'#b9a78c');
  for(const x of [-18,18])for(const z of [-29,29])for(const k of [-1,1]){let px=x+k*6;tower(px,z,[[0,5],[35,5],[75,3],[103,1.6],[111,0]],'#c1ad8c',10);tower(px,z,[[108,2],[113,2],[117,0]],'#a8957a',8)}
  tower(0,0,[[30,11],[65,9],[105,7],[149,3],[163,0]],stone,12);tower(0,0,[[160,2],[172,0]],white,8);
 });
 addSite('washington','Washington Monument',3.2,({box,tower})=>{
  box(0,0,0,37,2,37,'#dedbd0');box(0,2,0,17,152,17,'#e1dfd6');
  tower(0,0,[[154,12],[169,0]],'#c7c7bf',4);
 });
 addSite('brandenburg','Brandenburg Gate',5,({box,tower})=>{
  box(0,0,0,66,2,13,stone);for(let i=0;i<6;i++)for(const z of [-5,5])tower(-25+i*10,z,[[2,1.8],[14,1.65],[15,2.1]],'#d8c7a5',12);
  box(0,15,0,60,5,14,stone);box(0,20,0,28,2.5,10,'#cbb593');for(let i=0;i<4;i++)box(-4.5+i*3,22.5,0,1.4,3,3,'#739487');
 });
 addSite('angkor','Angkor Wat',2.7,({box,tower})=>{
  box(0,0,0,120,4,105,'#a89f82');box(0,4,0,85,8,77,'#b7aa8b');
  for(const x of [-30,30])for(const z of [-28,28])tower(x,z,[[12,11],[20,10],[30,8],[40,5],[52,2],[58,0]],stone,8);
  tower(0,0,[[12,18],[25,15],[36,12],[50,8],[64,4],[72,0]],'#b9a68b',8);
  for(let i=0;i<10;i++)box(-40+i*8,12,-38,2.4,12,3,'#a4977d');
 });
 addSite('towerBridge','Tower Bridge',2.5,({box,tower,beam})=>{
  box(0,18,0,180,4,15,'#6e7780');
  for(const x of [-32,32]){box(x,0,0,18,62,24,'#b6b4aa');for(const z of [-9,9])for(const s of [-1,1])tower(x+s*6,z,[[58,3],[67,3],[76,0]],'#75899b',4)}
  box(0,51,0,64,5,13,'#9aaebc');for(const s of [-1,1])for(const z of [-8,8]){beam([s*32,52,z],[s*89,22,z],1.5,'#83a7bf');for(let i=1;i<6;i++)beam([s*(32+i*9),22,z],[s*(32+i*9),52-i*4.75,z],.4,'#83a7bf')}
 });
 addSite('rushmore','Mount Rushmore',4,({box,emit})=>{
  // Stylized rock relief with four sculpted profiles, rather than textured art.
  const rock='#9d9b93';emit([[-60,0,-25],[60,0,-25],[48,25,-15],[32,43,-7],[-28,48,-10],[-52,30,-17]],rock);
  box(0,0,8,115,32,46,'#8c8b85');
  for(let i=0;i<4;i++){const x=-40+i*26;box(x,22,-15,20,23,14,'#b6b2a8');box(x,32,-23,13,4,3,'#8f8e87');box(x,28,-25,4,7,4,'#bdb9af');box(x,22,-23,11,3,3,'#98968d');box(x,44,-14,22,6,16,'#a6a39a')}
 });
 addSite('louvre','Louvre Pyramid',6,({emit,beam,box})=>{
  box(0,0,0,42,1,42,'#d5cdbf');const v=[[-17.5,1,-17.5],[17.5,1,-17.5],[17.5,1,17.5],[-17.5,1,17.5]],top=[0,22,0];
  for(let i=0;i<4;i++){let a=v[i],b=v[(i+1)%4];emit([a,b,top],i%2?'#88a9b3':'#a4c2c8');for(let j=0;j<6;j++){let t=j/6;beam(a.map((q,k)=>q+(b[k]-q)*t),top,.12,'#d8e3e4')}}
 });
 addSite('shanghai','Shanghai Tower',1.35,({emit})=>{
  const rings=Array.from({length:25},(_,j)=>Array.from({length:14},(_,i)=>{const a=i*Math.PI/7+j*.052,r=32*(1-.48*j/24)*(1+.14*Math.cos(a*3));return [r*Math.cos(a),j*632/24,r*Math.sin(a)]}));
  for(let j=0;j<24;j++)for(let i=0;i<14;i++){let k=(i+1)%14;emit([rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]],i%3?'#a9c1cb':'#7f9eaf')}
  emit(rings[24],'#c8d5d9');
 });

const concordeFaces=[],concordeGear=[],concordeWingFaces=[];
tube(concordeFaces,[[0,0,-30.8,.08,.08],[0,0,-26,.9,.95],[0,0,-20,1.45,1.5],[0,0,15,1.45,1.5],[0,.05,23,1.1,1.15],[0,-.15,27,.65,.65],[0,-.65,30.8,.035,.035]],24,(j,i)=>i>12?'#c1c9d0':'#f0f2f4');
for(const side of [-1,1]){
 const wing=[[side*1.1,0,20],[side*3,0,10],[side*6,0,0],[side*10,0,-9],[side*12.8,0,-17],[side*11.8,0,-20],[side*1.1,0,-20]];
 slab(concordeWingFaces,wing,.35,'#e6e9ed','#aab5bf','#a0aab3');
 for(const x of [side*4.1,side*6.1]){tube(concordeFaces,[[x,-.85,-20,.82,.8],[x,-.85,-8,.9,.85],[x,-.85,-4,.9,.8]],12,'#aab4bd');disc(concordeFaces,x,-.85,-20.1,.72,.7,'#333b42');disc(concordeFaces,x,-.85,-3.95,.73,.65,'#252e36')}
 face(concordeFaces,[[side*.08,1,-14],[side*.08,7,-23],[side*.08,7,-27],[side*.08,1,-29]],'#e1e6eb');
 face(concordeFaces,[[side*.95,.8,23],[side*.75,1.05,25],[side*.55,.55,26],[side*.85,.35,24]],'#263d50');
}
concordeFaces.push(...concordeWingFaces);
for(const [x,z] of [[0,22],[-4,-10],[4,-10]]){slab(concordeGear,[[x-.13,-2.4,z-.13],[x+.13,-2.4,z-.13],[x+.13,-2.4,z+.13],[x-.13,-2.4,z+.13]],2.4,'#b9c3cb','#818b94','#909aa2');for(const dz of (x?[0,1]:[0]))tube(concordeGear,[[x,-3.65,z+dz-.25,.45,.55],[x,-3.65,z+dz+.25,.45,.55]],14,'#30363a')}
