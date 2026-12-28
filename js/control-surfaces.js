'use strict';

// Keep the existing collision envelopes and replace their corresponding faces
// only in the external mesh. Mark the carved faces for the damage pipeline.
const visualFaceReplacements=new WeakMap();
function replaceVisualFaces(source,start,replacement){
 for(let i=start;i<source.length;i++)visualFaceReplacements.set(source[i],i===start?replacement:[]);
}
function visualAirframe(body){return body.flatMap(face=>visualFaceReplacements.get(face)??face)}

function clipPanel(outline,distance){
 const clipped=[];
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length],d=distance(a),e=distance(b);
  if(d>=0)clipped.push(a);
  if(d*e<0)clipped.push(a.map((value,j)=>mix(value,b[j],d/(d-e))));
 }
 return clipped;
}
function sectionAt(outline,span,station,fraction){
 const a=clipPanel(outline,v=>span(v)-station).filter(v=>Math.abs(span(v)-station)<1e-7);
 a.sort((next,previous)=>next[2]-previous[2]);
 const lead=a[0],trail=a.at(-1);
 return trail.map((v,i)=>mix(v,lead[i],fraction));
}
function panelFaces(outline,thickness,colors,axis,tag){
 const faces=[];
 if(outline.length>=3)slab(faces,outline,thickness,...colors,axis);
 return faces.map(face=>({...face,...tag}));
}
function addHingedPanel(surfaces,outline,hinge,deflection,thickness,colors,axis,tag){
 if(outline.length<3)return;
 const control=deflection.rudder?'rudder':deflection.flap&&deflection.roll?'flaperon':deflection.flap?'flap':
  tag.wingSide&&deflection.pitch?'elevon':deflection.pitch?'elevator':'aileron';
 surfaces.push({origin:hinge[0],axis:unit(add(hinge[1],mul(hinge[0],-1))),deflection,
  faces:panelFaces(outline,thickness,colors,axis,{...tag,control})});
}

// Cut each panel out at its hinge rather than layering a moving surface over
// a solid wing. The authored span is measured outward on each half-wing.
function installTrailingPanels(body,start,surfaces,outline,span,sections,thickness,colors,movingColors,axis,tag){
 const ends=outline.map(span),boundaries=[Math.min(...ends),...sections.flatMap(section=>section.slice(0,2)),Math.max(...ends)];
 const fixed=[];
 for(let i=1;i<boundaries.length;i++){
  const lo=boundaries[i-1],hi=boundaries[i];
  if(hi-lo<1e-7)continue;
  const strip=clipPanel(clipPanel(outline,v=>span(v)-lo),v=>hi-span(v));
  const section=sections.find(([from,to])=>from===lo&&to===hi);
  if(!section){fixed.push(...panelFaces(strip,thickness,colors,axis,tag));continue}
  const [,,fraction,deflection]=section;
  const a=sectionAt(outline,span,lo,fraction),b=sectionAt(outline,span,hi,fraction);
  const fromHinge=v=>v[2]-mix(a[2],b[2],(span(v)-lo)/(hi-lo));
  fixed.push(...panelFaces(clipPanel(strip,fromHinge),thickness,colors,axis,tag));
  addHingedPanel(surfaces,clipPanel(strip,v=>-fromHinge(v)),[a,b],deflection,thickness,movingColors,axis,tag);
 }
 replaceVisualFaces(body,start,fixed);
}
function wingWithPanels(body,surfaces,outline,side,thickness,colors,moving,sections,tag={wingSide:side}){
 const start=body.length;
 slab(body,outline,thickness,...colors);
 installTrailingPanels(body,start,surfaces,outline,v=>v[0]*side,sections,thickness,colors,moving,1,tag);
}
function finWithRudder(body,start,surfaces,outline,thickness,colors,moving,maxAngle){
 const height=outline.map(v=>v[1]);
 installTrailingPanels(body,start,surfaces,outline,v=>v[1],
  [[Math.min(...height)+.04,Math.max(...height)-.02,.43,{rudder:-maxAngle}]],
  thickness,colors,moving,0,{tailSection:'fin'});
}
function stabilator(surfaces,outline,side,thickness,colors,pitch,roll){
 const span=v=>v[0]*side,stations=outline.map(span);
 const hinge=[sectionAt(outline,span,Math.min(...stations)+.002,.57),
  sectionAt(outline,span,Math.max(...stations)-.002,.57)];
 addHingedPanel(surfaces,outline,hinge,{pitch:side*pitch,roll},thickness,colors,1,{tailSection:side<0?'left':'right'});
}

// Each span station describes the centerline, leading and trailing edges,
// and peak thickness. Both fixed skins and moving panels use the same profile.
function profiledPanels(body,start,surfaces,stations,panels,side,axis,colors,tag){
 const profile=[[0,.11],[.15,.79],[.32,1],[.56,.75],[.76,.43],[.91,.18],[1,.06]];
 const sample=(rows,x)=>{
  const i=rows.findIndex(row=>row[0]>=x);
  if(i===0)return rows[0];
  const a=rows[i-1],b=rows[i],t=(x-a[0])/(b[0]-a[0]);
  return a.map((value,j)=>mix(value,b[j],t));
 };
 const point=(span,chord,skin=0)=>{
  const [,offset,lead,trail,thickness]=sample(stations,span);
  const normal=offset+skin*thickness*sample(profile,chord)[1]/2,z=mix(lead,trail,chord);
  return axis===1?[side*span,normal,z]:[normal,span,z];
 };
 const strip=(lo,hi,front,back,style,capLo,capHi)=>{
  const chords=[front,...profile.map(([x])=>x).filter(x=>x>front&&x<back),back];
  const corners=skin=>chords.map(chord=>[point(lo,chord,skin),point(hi,chord,skin)]);
  const top=corners(1),bottom=corners(-1),faces=[];
  for(let i=1;i<chords.length;i++){
   const [a,b]=top[i-1],[c,d]=top[i],[e,f]=bottom[i-1],[g,h]=bottom[i];
   faces.push({v:[a,b,d,c],color:style[0]},{v:[e,g,h,f],color:style[1]});
   if(capLo)faces.push({v:[a,c,g,e],color:style[2]});
   if(capHi)faces.push({v:[b,f,h,d],color:style[2]});
  }
  for(const i of [0,chords.length-1])faces.push({v:[...top[i],...bottom[i].slice().reverse()],color:style[2]});
  return faces;
 };
 const [fixedPaint,panelPaint]=colors;
 const span=[...new Set([...stations.map(([x])=>x),...panels.flatMap(({lo,hi})=>[lo,hi])])].sort((a,b)=>a-b);
 const fixed=[];
 for(let i=1;i<span.length;i++){
  const lo=span[i-1],hi=span[i],panel=panels.find(p=>lo>=p.lo&&hi<=p.hi);
  fixed.push(...strip(lo,hi,0,panel?.hinge??1,fixedPaint,i===1,i===span.length-1));
 }
 replaceVisualFaces(body,start,fixed.map(face=>({...face,...tag})));
 for(const {lo,hi,hinge,control,deflection,travel} of panels){
  const origin=point(lo,hinge),end=point(hi,hinge);
  const edges=[lo,...span.filter(x=>x>lo&&x<hi),hi],faces=[];
  for(let i=1;i<edges.length;i++)faces.push(...strip(edges[i-1],edges[i],hinge+.003,1,panelPaint,i===1,i===edges.length-1));
  surfaces.push({origin,axis:unit(add(end,mul(origin,-1))),deflection,travel,
   faces:faces.map(face=>({...face,...tag,control}))});
 }
}

function movingControlFaces(surfaces){
 const command=p.deck||p.water?.seaplane?p.surfaceCommands:controls;
 const pitch=p.ap?clamp(p.pitchRate/4,-1,1):command?.pitch||0;
 const roll=p.ap?clamp(p.rollRate/10,-1,1):command?.roll||0;
 const yaw=command?.yaw||0,flap=p.flapVisual??p.flaps;
 return surfaces.flatMap(surface=>{
  const {origin,axis,deflection,faces,travel}=surface;
  const side=faces[0].wingSide??(origin[0]<0?-1:1),limit=deflection.limit??32;
  const bank=roll*(deflection.roll??0)*controlHealth('aileron',side);
  const angle=clamp(pitch*(deflection.pitch??0)*controlHealth('elevator')+bank+
   yaw*(deflection.rudder??0)*controlHealth('rudder')+flap*(deflection.flap??0),-limit,limit)*rad;
  const folding=deflection.fold&&p.wingsFolded;
  const extension=travel?clamp(flap/30,0,1):0;
  if(Math.abs(angle)<1e-5&&!folding&&extension===0)return faces;
  const c=Math.cos(angle),s=Math.sin(angle),[ox,oy,oz]=origin,[hx,hy,hz]=axis;
  const transform=([vx,vy,vz])=>{
   const x=vx-ox,y=vy-oy,z=vz-oz,along=(hx*x+hy*y+hz*z)*(1-c);
   const rotated=[ox+x*c+(hy*z-hz*y)*s+hx*along,
    oy+y*c+(hz*x-hx*z)*s+hy*along,oz+z*c+(hx*y-hy*x)*s+hz*along];
   if(extension){rotated[1]+=travel[0]*extension;rotated[2]+=travel[1]*extension;}
   return folding?foldHornetTip(rotated):rotated;
  };
  return faces.map(f=>({...f,v:f.v.map(transform)}));
 });
}
function updateFlapVisual(dt){const last=p.flapVisual??p.flaps;p.flapVisual=last+clamp(p.flaps-last,-20*dt,20*dt)}
function updateSurfaceCommands(dt,gp){
 const previous=p.surfaceCommands??{pitch:0,roll:0,yaw:0};
 const blend=(key,value)=>mix(previous[key],clamp(value,-1,1),1-Math.exp(-dt*6));
 p.surfaceCommands={
  pitch:blend('pitch',strongest(axis('pitchUp','pitchDown')+axis('up','down'),mouseMode?mouseY:0,gp.pitch)),
  roll:blend('roll',strongest(axis('rollRight','rollLeft')+axis('right','left'),mouseMode?mouseX:0,gp.roll)),
  yaw:blend('yaw',strongest(axis('yawRight','yawLeft'),gp.yaw))
 };
}
