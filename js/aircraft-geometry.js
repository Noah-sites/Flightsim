'use strict';

// Shared local-space mesh primitives and airfoil profiles.
const modelTirePaint=['#252b31','#2e363d','#182027'];

function modelSample(stations,station){
 const i=stations.findIndex(row=>row[0]>=station);
 if(i<=0)return i===0?stations[0]:stations.at(-1);
 const a=stations[i-1],b=stations[i],t=(station-a[0])/(b[0]-a[0]);
 return a.map((value,j)=>mix(value,b[j],t));
}
const modelAirfoil=[[0,.07],[.035,.48],[.12,.86],[.28,1],[.49,.88],[.67,.66],[.81,.47],[.92,.27],[1,.055]];
function modelFoil(stations,side,vertical=false){
 return (x,chord,skin=0)=>{
  const [,center,lead,trail,height]=modelSample(stations,x);
  const thickness=height*modelSample(modelAirfoil,chord)[1]/2;
  const y=center+skin*thickness;
  const z=mix(lead,trail,chord);
  return vertical?[y,x,z]:[side*x,y,z];
 };
}
function modelStrip(point,lo,hi,start,end,color,closeEnds=false){
 const chords=[start,...modelAirfoil.map(([c])=>c).filter(c=>c>start&&c<end),end];
 const top=chords.map(c=>[point(lo,c,1),point(hi,c,1)]);
 const bottom=chords.map(c=>[point(lo,c,-1),point(hi,c,-1)]);
 const faces=[];
 for(let i=1;i<chords.length;i++){
  const [a,b]=top[i-1],[c,d]=top[i],[e,f]=bottom[i-1],[g,h]=bottom[i];
  const normal=cross(add(b,mul(a,-1)),add(d,mul(a,-1)));
  const winding=dot(normal,add(a,mul(e,-1)))<0?-1:1;
  faces.push({v:[a,b,d,c],color:color[0],winding},{v:[e,g,h,f],color:color[1],winding});
  if(closeEnds){face(faces,[a,c,g,e],color[2]);face(faces,[b,f,h,d],color[2])}
 }
 for(const i of [0,chords.length-1]){
  face(faces,[top[i][0],bottom[i][0],bottom[i][1],top[i][1]],color[2]);
 }
 return faces;
}
function modelTag(faces,tag){return faces.map(f=>({...f,...tag}))}
function modelRotation([ox,oy,oz],[ax,ay,az],angle){
 if(!angle)return v=>v;
 const c=Math.cos(angle*rad),s=Math.sin(angle*rad);
 return ([vx,vy,vz])=>{
  const x=vx-ox,y=vy-oy,z=vz-oz,d=(ax*x+ay*y+az*z)*(1-c);
  return [ox+x*c+(ay*z-az*y)*s+ax*d,oy+y*c+(az*x-ax*z)*s+ay*d,oz+z*c+(ax*y-ay*x)*s+az*d];
 };
}
function modelHinge(point,lo,hi,chord){
 const origin=point(lo,chord),end=point(hi,chord);
 return {origin,axis:unit(add(end,mul(origin,-1)))};
}
function modelPanel(point,stations,lo,hi,front,end,paint,tag){
 const edges=[lo,...stations.filter(x=>x>lo&&x<hi),hi];
 const faces=[];
 for(let i=1;i<edges.length;i++){
  faces.push(...modelStrip(point,edges[i-1],edges[i],front,end,paint,i===1||i===edges.length-1));
 }
 return modelTag(faces,tag);
}

function modelRod(dst,from,to,r0,r1,color,segments=10){
 const axis=unit(add(to,mul(from,-1))),u=unit(cross(axis,Math.abs(axis[1])>.85?[1,0,0]:[0,1,0])),w=cross(axis,u);
 const ring=(center,r)=>Array.from({length:segments},(_,i)=>{
  const t=2*Math.PI*i/segments;
  return add(center,add(mul(u,r*Math.cos(t)),mul(w,r*Math.sin(t))));
 });
 const a=ring(from,r0),b=ring(to,r1);
 for(let i=0;i<segments;i++){
  const j=(i+1)%segments;
  face(dst,[a[i],a[j],b[j],b[i]],color);
 }
 face(dst,a.slice().reverse(),color);face(dst,b,color);
}

function modelWheel([x,y,z],radius,halfWidth,segments){
 const tire=[],hub=[];
 const ring=(offset,r,i)=>{
  const a=i*2*Math.PI/segments;
  return [x+offset,y+Math.cos(a)*r,z+Math.sin(a)*r];
 };
 const rows=[[-halfWidth,radius*.84],[-halfWidth*.78,radius*.976],[-halfWidth*.48,radius],
  [halfWidth*.48,radius],[halfWidth*.78,radius*.976],[halfWidth,radius*.84]];
 for(let i=0;i<segments;i++)for(let j=1;j<rows.length;j++){
  face(tire,[ring(...rows[j-1],i),ring(...rows[j-1],i+1),ring(...rows[j],i+1),ring(...rows[j],i)],
   modelTirePaint[j===3?0:1]);
 }
 for(const side of [-1,1]){
  const disc=(offset,r)=>Array.from({length:segments},(_,i)=>ring(side*offset,r,i));
  face(tire,disc(halfWidth+.001,radius*.843),modelTirePaint[2]);
  face(hub,disc(halfWidth+.007,radius*.503),'#9cafba');
  face(hub,disc(halfWidth+.013,radius*.31),'#4d626f');
  face(hub,disc(halfWidth+.019,radius*.17),'#bbc8cd');
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3,rx=radius*.407;
   const b=[x+side*(halfWidth+.019),y+rx*Math.cos(a),z+rx*Math.sin(a)];
   face(hub,Array.from({length:6},(_,j)=>{
    const t=j*Math.PI/3;
    return [b[0],b[1]+radius*.047*Math.cos(t),b[2]+radius*.047*Math.sin(t)];
   }),'#405362');
  }
 }
 return {center:[x,y,z],tire,hub};
}
function modelPushMoved(dst,faces,pose){
 for(const f of faces)dst.push({...f,v:f.v.map(pose)});
}

// Bake passenger windows into the skin. Canvas and WebGL see the same faces
// without stacking a transparent strip over distant body polygons.
function modelCabinShell(dst,zValues,point,paint,windows,{lower,upper,halfWidth,bevel,rise,glass,segments}){
 const bands=[[lower,upper],[Math.PI-upper,Math.PI-lower]];
 const angles=[...Array.from({length:segments+1},(_,i)=>i*2*Math.PI/segments)
  .filter(a=>!bands.some(([lo,hi])=>a>lo&&a<hi)),...bands.flat()].sort((a,b)=>a-b);
 const skin=(z0,z1,a,b,color)=>{
  dst.push({v:[[z0,a],[z0,b],[z1,b],[z1,a]].map(([z,a])=>point(z,a)),color,winding:1});
 };
 for(let i=1;i<angles.length;i++){
  const a=angles[i-1],b=angles[i];
  if(bands.some(([lo,hi])=>a===lo&&b===hi))continue;
  const color=paint(Math.sin((a+b)/2));
  for(let j=1;j<zValues.length;j++)skin(zValues[j-1],zValues[j],a,b,color);
 }
 for(const [low,high] of bands){
  let last=zValues[0];
  const color=paint(Math.sin((low+high)/2));
  const plainTo=end=>{
   const rings=[last,...zValues.filter(z=>z>last&&z<end),end];
   for(let j=1;j<rings.length;j++)skin(rings[j-1],rings[j],low,high,color);
  };
  const patch=(vertices,color)=>{
   const a=vertices.reduce((sum,v)=>sum+v[1],0)/vertices.length;
   dst.push({v:vertices.map(([z,t])=>point(z,t)),color,cullNormal:[Math.cos(a),Math.sin(a),0]});
  };
  for(const z of windows){
   const left=z-halfWidth,right=z+halfWidth;
   plainTo(left);
   const outline=[[left,low+rise],[left,high-rise],[left+bevel,high],[right-bevel,high],
    [right,high-rise],[right,low+rise],[right-bevel,low],[left+bevel,low]];
   patch(outline,glass);
   for(const corner of [
    [[left,low],outline[0],outline[7]],[[left,high],outline[2],outline[1]],
    [[right,low],outline[6],outline[5]],[[right,high],outline[4],outline[3]]
   ])patch(corner,color);
   last=right;
  }
  plainTo(zValues.at(-1));
 }
 return angles;
}
