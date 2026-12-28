'use strict';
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
function slab(dst,outline,thickness,top,bottom,edge,axis=1){
 const upper=outline.map(v=>v.map((x,i)=>x+(i===axis?thickness/2:0)));
 const lower=outline.map(v=>v.map((x,i)=>x-(i===axis?thickness/2:0)));
 face(dst,upper,top);face(dst,lower.slice().reverse(),bottom);
 for(let i=0;i<upper.length;i++){let j=(i+1)%upper.length;face(dst,[upper[i],lower[i],lower[j],upper[j]],edge)}
}
const boeing737=buildBoeing737();
function modelWorld(v){return add([p.x,p.y+profile().height,p.z],add(add(mul(p.right,v[0]),mul(p.up,v[1])),mul(p.forward,v[2])))}
function shade(color,n){
 const l=Math.hypot(...n)||1;
 // Two-sided lighting retains detail on thin wing surfaces and the curved body.
 const d=.56+.44*Math.abs((n[0]*-.35+n[1]*.87+n[2]*.35)/l);
 const hex=color.slice(1);return 'rgb('+[0,2,4].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*d)).join(',')+')'
}
function fragmentRotate(v,a){let [x,y,z]=v;let c=Math.cos(a[0]),s=Math.sin(a[0]);[y,z]=[y*c-z*s,y*s+z*c];c=Math.cos(a[1]);s=Math.sin(a[1]);[x,z]=[x*c+z*s,-x*s+z*c];c=Math.cos(a[2]);s=Math.sin(a[2]);return [x*c-y*s,x*s+y*c,z]}
// Heading-aware silhouette follows terrain and carrier deck, not sea level.
const shadowDimensions={
 sr71:[fleetDimensions.sr71.span/2,16.41,1.12], '737':[boeing737Dimensions.span/2,20.9,boeing737Dimensions.bodyWidth/2],
 concorde:[fleetDimensions.concorde.span/2,31.32,1.45],f16:[fleetDimensions.f16.span/2,7.55,1.05],
 hornet:[fleetDimensions.hornet.span/2,9.15,1.55],beaver:[fleetDimensions.beaver.span/2,5.36,.77]
};
function shadowSurface(x,z){
 const q=shipPose(carrier),l=shipLocal(q,[x,0,z]);
 return deckArea(l[0],l[2])?carrier.deck:Math.max(terrainHeight(x,z),waterAt(x,z)??-Infinity);
}
function aircraftShadowGeometry(){
 const d=shadowDimensions[aircraft];if(!d)return [];
 const base=shadowSurface(p.x,p.z),agl=Math.max(0,p.y-base);if(agl>900)return [];
 let [w,l,b]=d;if(hornet())w=mix(w,fleetDimensions.hornet.foldX+(w-fleetDimensions.hornet.foldX)*Math.cos(83*rad),p.fleetFold||0);
 const left=p.wingCuts?.[-1]??w,right=p.wingCuts?.[1]??w,tail=floatplane()?.55:.48;
 const outline=[[-b,l*.88],[0,l],[b,l*.88],[b,l*.25],[right,-l*.19],[right,-l*.34],[b,-l*.45],[b,-l*.68],[w*tail,-l*.84],[w*tail,-l*.95],[b*.6,-l],[0,-l],[-b*.6,-l],[-w*tail,-l*.95],[-w*tail,-l*.84],[-b,-l*.68],[-b,-l*.45],[-left,-l*.34],[-left,-l*.19],[-b,l*.25]];
 const project=([x,z])=>{const v=modelWorld([x,0,z]);let ground=shadowSurface(v[0],v[2]),dx=v[0],dz=v[2];for(let i=0;i<2;i++){const h=Math.max(0,v[1]-ground);dx=v[0]-h*sun[0]/Math.max(.25,sun[1]);dz=v[2]-h*sun[2]/Math.max(.25,sun[1]);ground=shadowSurface(dx,dz)}return [dx,ground+.18,dz]};
 return {points:outline.map(project),center:project([0,0]),alpha:.25*(1-agl/900)*(1-dark)*(1-cloudAmount*.8)};
}
function drawAircraftShadow(){
 const s=aircraftShadowGeometry();if(!s.points)return;
 for(let i=0;i<s.points.length;i++)poly([s.center,s.points[i],s.points[(i+1)%s.points.length]],'rgba(24,35,32,'+s.alpha+')');
}
const aircraftFaceNormals=new WeakMap(),aircraftPaint=new Map();
function aircraftFaceNormal(face){
 let n=aircraftFaceNormals.get(face);
 if(n)return n;
 const [a,b,c]=face.v;
 n=unit(cross(add(b,mul(a,-1)),add(c,mul(a,-1))));
 aircraftFaceNormals.set(face,n);
 return n;
}
function aircraftPaintColor(color,light){
 let shades=aircraftPaint.get(color);
 if(!shades){
  const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
  shades=Array.from({length:49},(_,i)=>'rgb('+rgb.map(v=>Math.round(v*(.56+.44*i/48))).join(',')+')');
  aircraftPaint.set(color,shades);
 }
 return shades[Math.min(48,Math.round(48*light))];
}
function drawJet(){
 if(!p.broken&&!p.water)drawAircraftShadow();
 const faces=p.broken?[]:aircraftFaces({gear:true,effects:true});
 const {right:r,up:u,forward:f}=p,oy=p.y+profile().height,light=[-.35,.87,.35];
 const matrix=([x,y,z])=>[p.x+r[0]*x+u[0]*y+f[0]*z,oy+r[1]*x+u[1]*y+f[1]*z,p.z+r[2]*x+u[2]*y+f[2]*z];
 const localLight=[dot(light,r),dot(light,u),dot(light,f)];
 const eye=[cam.x-p.x,cam.y-oy,cam.z-p.z],localEye=[dot(eye,r),dot(eye,u),dot(eye,f)];
 for(const face of damagedFaces(faces)){
  const decal=face.decalNormal;
  const cull=decal||face.cullNormal||face.winding&&aircraftFaceNormal(face);
  if(!gpuFrame&&cull&&dot(cull,add(localEye,mul(face.v[0],-1)))*(face.winding||1)<0)continue;
  const points=face.v.map(matrix),world=p.water||p.crashing?clipSubmerged(points):points;
  if(world.length<3)continue;
  const color=face.color[0]==='#'?aircraftPaintColor(face.color,Math.abs(dot(aircraftFaceNormal(face),localLight))):face.color;
  poly(world,color,null,false,decal?-.32:0);
 }
 for(const d of p.debris||[]){if(Math.hypot(d.center[0]-p.x,d.center[1]-p.y,d.center[2]-p.z)>1800)continue;const c=Math.cos(d.angle),s=Math.sin(d.angle);for(const f of d.faces){const v=clipSubmerged(f.v.map(v=>add(d.center,d.angles?fragmentRotate(v,d.angles):[v[0]*c-v[1]*s,v[0]*s+v[1]*c,v[2]])));if(v.length>=3)poly(v,f.color)}}
}

function toggleWingFold(){
 if(!hornet()||!p.ground||p.v>2||p.wingCuts||p.deck?.catapult){msg('WING FOLD — stop on the ground or carrier deck.');return false}
 p.wingsFolded=!p.wingsFolded;syncNaval();msg(p.wingsFolded?'WINGS FOLDED — taxi only.':'WINGS EXTENDING — wait for the tips to lock.');return true;
}

const aircraftMeshRegistry={
 sr71:{...buildBlackbird(),...buildFleetGear('sr71')},
 '737':boeing737,
 concorde:{...buildConcorde(),...buildFleetGear('concorde')},
 f16:{...buildFalcon(),...buildFleetGear('f16')},
 hornet:{...buildSuperHornet(),...buildFleetGear('hornet')},
 beaver:{...buildBeaver(),gear:[]}
};
function aircraftFaces({gear=false,effects=true}={}){
 const m=aircraftMeshRegistry[aircraft];if(!m)return [];
 const airframe=m.body.concat(movingControlFaces(m.surfaces),gear&&!p.gearLost&&m.gear.length?gearMesh():[],m.dynamic?m.dynamic(effects):[]);
 return aircraft==='737'?boeingTrimTail(airframe):posedFleetFaces(airframe);
}
