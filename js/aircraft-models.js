'use strict';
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
 const x=s*5.55,y=-1.20,first=jetFaces.length;
 tube(jetFaces,[[x,y,-2.5,.76,.76],[x,y,-1.7,1.12,1.10],[x,y,1.8,1.31,1.25],[x,y,2.8,1.27,1.22],[x,y,3.0,1.05,1.02]],20,'#dfe8ed');
 tube(jetFaces,[[x,y,-2.52,.75,.75],[x,y,-2.72,.54,.54],[x,y,-2.40,.44,.44]],20,'#697984');
 disc(jetFaces,x,y,-2.43,.44,.44,'#202c36');
 disc(jetFaces,x,y,2.98,1.03,.99,'#27323d');
 disc(jetFaces,x,y,3.0,.27,.27,'#73818c');
 slab(jetFaces,[[x-.30,-.4,-.7],[x+.30,-.4,-.7],[x+.32,-.4,2.0],[x-.32,-.4,2.0]],.95,'#b1bfca','#8798a4','#9aaab8');
 for(const f of jetFaces.slice(first))f.station=x;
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
 for(const k of f16Surfaces){const angle=(k.kind==='tail'?controls.pitch*controlHealth('elevator')*.25:controls.roll*controlHealth('aileron',k.side)*k.side*.28)+p.flaps*.005;const outline=k.outline.map(v=>[v[0],v[1]+(v[2]-k.pivot)*Math.sin(angle),v[2]]);slab(dst,outline,.085,'#a3b2bd','#74828d','#788995')}
 if(includeEffects&&!p.engineOut&&p.ab&&p.engine>.85){const len=(3+7*clamp((p.engine-.85)/.15,0,1))*(.88+.12*Math.sin(performance.now()*.035));tube(dst,[[0,0,-7.48-len,.025,.025],[0,0,-7.48-len*.5,.32,.34],[0,0,-7.48,.52,.54]],14,'rgba(255,126,44,.68)');tube(dst,[[0,0,-7.5-len*.6,.025,.025],[0,0,-7.5,.35,.37]],12,'rgba(165,206,255,.90)')}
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
 const fs=[],a=waterClock*(p.engine*(1-p.engineDamage)>.08?38:1.6);
 for(let j=0;j<2;j++){const t=a+j*Math.PI,u=[Math.cos(t),Math.sin(t)],v=[-u[1],u[0]],pt=(r,w)=>[u[0]*r+v[0]*w,u[1]*r+v[1]*w,4.48];face(fs,[pt(.10,-.10),pt(1.18,-.06),pt(1.18,.06),pt(.10,.10)],p.engine>.3?'rgba(68,78,85,.55)':'#49535b')}
 return fs;
}
// Heading-aware silhouette follows terrain and carrier deck, not sea level.
const shadowDimensions={ sr71:[8.45,16.35,1.12], '737':[18.1,19.05,1.9],concorde:[12.8,30.8,1.5],f16:[4.95,7.48,1.05],hornet:[6.8,9.15,1.55],beaver:[7.3,4.56,.74]};
function shadowSurface(x,z){
 const q=shipPose(carrier),l=shipLocal(q,[x,0,z]);
 return deckArea(l[0],l[2])?carrier.deck:Math.max(terrainHeight(x,z),waterAt(x,z)??-Infinity);
}
function aircraftShadowGeometry(){
 const d=shadowDimensions[aircraft];if(!d)return [];
 const base=shadowSurface(p.x,p.z),agl=Math.max(0,p.y-base);if(agl>900)return [];
 let [w,l,b]=d;if(p.wingsFolded)w*=.738;
 const left=p.wingCuts?.[-1]??w,right=p.wingCuts?.[1]??w,tail=floatplane()?.55:.48;
 const outline=[[-b,l*.88],[0,l],[b,l*.88],[b,l*.25],[right,-l*.19],[right,-l*.34],[b,-l*.45],[b,-l*.68],[w*tail,-l*.84],[w*tail,-l*.95],[b*.6,-l],[0,-l],[-b*.6,-l],[-w*tail,-l*.95],[-w*tail,-l*.84],[-b,-l*.68],[-b,-l*.45],[-left,-l*.34],[-left,-l*.19],[-b,l*.25]];
 const project=([x,z])=>{const v=modelWorld([x,0,z]);let ground=shadowSurface(v[0],v[2]),dx=v[0],dz=v[2];for(let i=0;i<2;i++){const h=Math.max(0,v[1]-ground);dx=v[0]-h*sun[0]/Math.max(.25,sun[1]);dz=v[2]-h*sun[2]/Math.max(.25,sun[1]);ground=shadowSurface(dx,dz)}return [dx,ground+.18,dz]};
 return {points:outline.map(project),center:project([0,0]),alpha:.25*(1-agl/900)*(1-dark)*(1-cloudAmount*.8)};
}
function drawAircraftShadow(){
 const s=aircraftShadowGeometry();if(!s.points)return;
 for(let i=0;i<s.points.length;i++)poly([s.center,s.points[i],s.points[(i+1)%s.points.length]],'rgba(24,35,32,'+s.alpha+')');
}
function drawJet(){
 if(!p.broken&&!p.water)drawAircraftShadow();
 const faces=p.broken?[]:aircraftFaces({gear:p.gear,effects:true});
 const sorted=damagedFaces(faces).map(f=>{
  const world=clipSubmerged(f.v.map(modelWorld));if(world.length<3)return null;const view=gpuFrame?null:world.map(trans);
  let u=world[1].map((x,i)=>x-world[0][i]),v=world[2].map((x,i)=>x-world[0][i]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  return {world,view,depth:view?view.reduce((s,v)=>s+v[2],0)/view.length:0,color:f.color.startsWith('#')?shade(f.color,n):f.color};
 }).filter(Boolean);
 for(const f of sorted)poly(f.world,f.color,f.view);
 for(const d of p.debris||[]){if(Math.hypot(d.center[0]-p.x,d.center[1]-p.y,d.center[2]-p.z)>1800)continue;const c=Math.cos(d.angle),s=Math.sin(d.angle);for(const f of d.faces){const v=clipSubmerged(f.v.map(v=>add(d.center,d.angles?fragmentRotate(v,d.angles):[v[0]*c-v[1]*s,v[0]*s+v[1]*c,v[2]])));if(v.length>=3)poly(v,f.color)}}
}

const concordeFaces=[],concordeGear=[],concordeWingFaces=[];
tube(concordeFaces,[[0,0,-30.8,.08,.08],[0,0,-26,.9,.95],[0,0,-20,1.45,1.5],[0,0,15,1.45,1.5],[0,.05,23,1.1,1.15],[0,-.15,27,.65,.65],[0,-.65,30.8,.035,.035]],24,(j,i)=>i>12?'#c1c9d0':'#f0f2f4');
for(const side of [-1,1]){
 const wing=[[side*1.1,0,20],[side*3,0,10],[side*6,0,0],[side*10,0,-9],[side*12.8,0,-17],[side*11.8,0,-20],[side*1.1,0,-20]];
 slab(concordeWingFaces,wing,.35,'#e6e9ed','#aab5bf','#a0aab3');
 for(const x of [side*4.1,side*6.1]){const first=concordeFaces.length;tube(concordeFaces,[[x,-.85,-20,.82,.8],[x,-.85,-8,.9,.85],[x,-.85,-4,.9,.8]],12,'#aab4bd');disc(concordeFaces,x,-.85,-20.1,.72,.7,'#333b42');disc(concordeFaces,x,-.85,-3.95,.73,.65,'#252e36');for(const f of concordeFaces.slice(first))f.station=x}
 face(concordeFaces,[[side*.08,1,-14],[side*.08,7,-23],[side*.08,7,-27],[side*.08,1,-29]],'#e1e6eb');
 face(concordeFaces,[[side*.95,.8,23],[side*.75,1.05,25],[side*.55,.55,26],[side*.85,.35,24]],'#263d50');
}
concordeFaces.push(...concordeWingFaces);
for(const [x,z] of [[0,22],[-4,-10],[4,-10]]){slab(concordeGear,[[x-.13,-2.4,z-.13],[x+.13,-2.4,z-.13],[x+.13,-2.4,z+.13],[x-.13,-2.4,z+.13]],2.4,'#b9c3cb','#818b94','#909aa2');for(const dz of (x?[0,1]:[0]))tube(concordeGear,[[x,-3.65,z+dz-.25,.45,.55],[x,-3.65,z+dz+.25,.45,.55]],14,'#30363a')}

// Single source for visible and damaged aircraft meshes.
// F/A-18E-inspired twin-engine carrier fighter: 18.3 m long, 13.6 m span.
const hornetBody=[],hornetWingFaces=[],hornetTips=[],hornetFoldedTips=[],hornetGear=[];
tube(hornetBody,[[0,0,-9.15,.85,.63],[0,0,-7.5,1.34,.78],[0,0,-3.8,1.55,.90],[0,0,1.2,1.37,.85],[0,.05,3.7,.85,.76],[0,.03,6,.49,.48],[0,0,8.3,.19,.20],[0,0,9.15,.025,.025]],20,(j,i)=>i>10?'#82909a':'#aab4bb');
for(const s of [-1,1]){
 tube(hornetBody,[[s*.88,-.08,-9.15,.59,.6],[s*.88,-.08,-7.2,.74,.68],[s*.88,-.08,-3.8,.8,.78]],16,'#788690');disc(hornetBody,s*.88,-.08,-9.16,.51,.52,'#293138',16);
 tube(hornetBody,[[s*1.07,-.49,-4,.65,.45],[s*1.19,-.53,1.1,.74,.47],[s*1.26,-.48,2.5,.65,.42]],14,'#87949b');disc(hornetBody,s*1.26,-.48,2.51,.57,.35,'#1e2b32',14);
 slab(hornetWingFaces,[[s*1.0,.06,3.8],[s*2.7,.06,1.8],[s*4.75,.07,-1.3],[s*4.75,.07,-3.65],[s*1.25,.06,-4.5]],.18,'#a8b3bb','#798993','#88969e');
 const tip=[];slab(tip,[[s*4.75,.07,-1.3],[s*6.8,.10,-2.45],[s*6.8,.10,-3.65],[s*4.75,.07,-3.65]],.12,'#a8b3bb','#798993','#88969e');
 hornetTips.push(...tip);hornetFoldedTips.push(...tip.map(f=>({...f,v:f.v.map(([x,y,z])=>[s*(4.75+(Math.abs(x)-4.75)*.13),.07+(Math.abs(x)-4.75)*.991+(y-.07),z])})));
 slab(hornetBody,[[s*.8,.12,-5.1],[s*3.6,.18,-6.9],[s*3.6,.18,-8.05],[s*.8,.12,-8.5]],.14,'#a4adb5','#78868e','#77848c');
 const fin=[[s*1.20,.45,-4.8],[s*2.1,3.45,-6.65],[s*2.25,3.45,-7.95],[s*1.25,.45,-8.45]];
 for(const off of [-.07,.07])face(hornetBody,fin.map(v=>[v[0]+off,v[1],v[2]]),'#a1adb5');
}
tube(hornetBody,[[0,.72,1.0,.54,.08],[0,.84,2.2,.68,.48],[0,.84,3.5,.62,.47],[0,.72,4.6,.41,.23],[0,.70,5.2,.10,.03]],16,'rgba(54,110,139,.78)');
for(const [x,z] of [[0,5.0],[-1.26,-1.9],[1.26,-1.9]]){
 slab(hornetGear,[[x-.09,-.9,z-.09],[x+.09,-.9,z-.09],[x+.09,-.9,z+.09],[x-.09,-.9,z+.09]],1.25,'#c5cbd0','#929fa6','#a0aab0');
 for(const dz of x?[0]:[-.17,.17]){tube(hornetGear,[[x,-1.99,z+dz-.16,.28,.36],[x,-1.99,z+dz+.16,.28,.36]],12,'#30363a');disc(hornetGear,x,-1.99,z+dz+.17,.28,.36,'#252b2f',12)}
}
function hornetDynamic(effects=true){
 const dst=(p.wingsFolded?hornetFoldedTips:hornetTips).slice();
 if(p.hook){slab(dst,[[-.085,-.38,-6.4],[.085,-.38,-6.4],[.085,-2.2,-9.4],[-.085,-2.2,-9.4]],.09,'#b1bbc1','#74818a','#919da4')}
 if(effects&&p.ab&&p.engine>.85)for(const x of [-.88,.88]){if(!p.engines[x<0?0:1].health)continue;const len=3+6*clamp((p.engine-.85)/.15,0,1);tube(dst,[[x,-.08,-9.2-len,.02,.02],[x,-.08,-9.2-len*.5,.34,.36],[x,-.08,-9.2,.48,.5]],12,'rgba(255,139,53,.72)')}
 return dst;
}
function toggleWingFold(){
 if(!hornet()||!p.ground||p.v>2||p.wingCuts||p.deck?.catapult){msg('WING FOLD — stop on the ground or carrier deck.');return false}
 p.wingsFolded=!p.wingsFolded;syncNaval();msg(p.wingsFolded?'WINGS FOLDED — taxi only.':'WINGS EXTENDED — ready for flight.');return true;
}

// SR-71: 32.7 m long, 16.9 m span, chines, delta wing and twin canted fins.
const sr71Body=[],sr71WingFaces=[],sr71Gear=[];
tube(sr71Body,[[0,0,-16.35,.05,.05],[0,0,-12, .85,.64],[0,0,-5,1.12,.83],[0,0,3,1.12,.88],[0,0,9,.9,.78],[0,-.05,13,.55,.42],[0,-.10,16.35,.025,.025]],20,(j,i)=>i>10?'#202329':'#34383e');
for(const s of [-1,1]){
 slab(sr71Body,[[0,0,16.2],[s*1.8,0,8],[s*2.7,0,1],[s*1.1,0,-12],[0,0,-15]],.16,'#34383e','#22262b','#43484e');
 slab(sr71WingFaces,[[s*1.05,0,7],[s*4.4,0,1],[s*8.45,0,-8.4],[s*8.45,0,-11.1],[s*3.1,0,-13],[s*1.05,0,-12]],.24,'#353a40','#22262b','#464b51');
 const x=s*5.25,first=sr71Body.length;
 tube(sr71Body,[[x,0,-14.2,.78,.78],[x,0,-12,1.15,1.15],[x,0,-3,1.25,1.25],[x,0,2,1.16,1.16],[x,0,3.1,1.03,1.03]],20,'#30343a');
 disc(sr71Body,x,0,3.12,1.01,1.01,'#15191d');
 tube(sr71Body,[[x,0,2.9,.65,.65],[x,0,5.1,.025,.025]],16,'#474b50');
 disc(sr71Body,x,0,-14.22,.72,.72,'#171b20');
 for(const f of sr71Body.slice(first))f.station=x;
 const fin=[[x,.65,-7.3],[x-s*.85,3.8,-10.6],[x-s*.85,3.8,-12.1],[x,.65,-13.2]];
 for(const off of [-.07,.07])face(sr71Body,fin.map(v=>[v[0]+off,v[1],v[2]]),'#3c4147');
}
tube(sr71Body,[[0,.65,5.4,.48,.06],[0,.81,6.5,.58,.42],[0,.81,8.8,.52,.40],[0,.66,10.1,.22,.12]],16,'#293e4c');
for(const [x,z] of [[0,9],[-4.1,-5],[4.1,-5]]){
 slab(sr71Gear,[[x-.12,-1.4,z-.12],[x+.12,-1.4,z-.12],[x+.12,-1.4,z+.12],[x-.12,-1.4,z+.12]],1.8,'#a6a9aa','#777c80','#92989d');
 tube(sr71Gear,[[x,-2.28,z-.27,.36,.47],[x,-2.28,z+.27,.36,.47]],16,'#30363a');
 disc(sr71Gear,x,-2.28,z-.28,.36,.47,'#343b40');disc(sr71Gear,x,-2.28,z+.28,.36,.47,'#343b40');
}
function sr71Dynamic(effects=true){
 const out=[];
 if(effects&&p.ab&&p.engine>.85)for(const e of p.engines){if(!e.health||e.detached)continue;const len=4+8*clamp((p.engine-.85)/.15,0,1);tube(out,[[e.x,0,-14.25-len,.02,.02],[e.x,0,-14.25-len*.5,.42,.42],[e.x,0,-14.25,.7,.7]],14,'rgba(255,139,53,.70)')}
 return out;
}

const aircraftMeshRegistry={
 sr71:{body:sr71Body.concat(sr71WingFaces),gear:sr71Gear,dynamic:sr71Dynamic},
 '737':{body:jetFaces,gear:gearFaces},
 concorde:{body:concordeFaces,gear:concordeGear},
 f16:{body:f16Faces,gear:f16Gear,dynamic:fighterDynamic},
 hornet:{body:hornetBody.concat(hornetWingFaces),gear:hornetGear,dynamic:hornetDynamic},
 beaver:{body:beaverFaces,gear:[],dynamic:effects=>effects?beaverPropeller():[]}
};
function aircraftFaces({gear=false,effects=true}={}){
 const m=aircraftMeshRegistry[aircraft];if(!m)return [];
 return m.body.concat(gear&&!p.gearLost?gearMesh():[],m.dynamic?m.dynamic(effects):[]);
}
