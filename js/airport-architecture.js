'use strict';

// Airport-local metres. Physical shell faces are registered with the world BVH;
// panes, fascia and roof details share the shell position but carry no collider.
const airportMaterials={
 jfk:{wall:'#85969b',base:'#5f6a70',glass:'#355a6a',pane:'#527b89',frame:'#c8c6b6',roof:'#bfc5bd',edge:'#596e75',trim:'#eee2c4'},
 lhr:{wall:'#7f98a1',base:'#566d78',glass:'#234e64',pane:'#437488',frame:'#acc4ca',roof:'#cbd7d8',edge:'#4d6675',trim:'#d9eeee'},
 dfw:{wall:'#adaa99',base:'#74776b',glass:'#3a5862',pane:'#567783',frame:'#d4cbb4',roof:'#c6c4ad',edge:'#716c60',trim:'#f5e5bd'}
};
function airportFootprint(x,z,width,depth,bevel=0){
 if(!bevel)return [[x,z],[x+width,z],[x+width,z+depth],[x,z+depth]];
 return [[x+bevel,z],[x+width-bevel,z],[x+width,z+bevel],[x+width,z+depth-bevel],
  [x+width-bevel,z+depth],[x+bevel,z+depth],[x,z+depth-bevel],[x,z+bevel]];
}
function airportContains(points,x,z){
 let inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [ax,az]=points[i],[bx,bz]=points[j];
  if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
 }
 return inside;
}
function airportAddFace(a,faces,points,color,normal=null){
 const v=points.map(([x,y,z])=>[a.x+x,a.elev+y,a.z+z]);
 const n=normal||cross(add(v[1],mul(v[0],-1)),add(v[2],mul(v[0],-1)));
 faces.push({v,color:shade(color,n),normal:n});
}
function airportStructure(a,name,footprint,height,base=0){
 const xs=footprint.map(p=>p[0]),zs=footprint.map(p=>p[1]);
 const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
 const part={name,footprint,height,base,x:a.x+x,z:a.z+z,radius:Math.max(...footprint.map(p=>Math.hypot(p[0]-x,p[1]-z))),shell:[],detail:[],glow:[],lights:[]};
 a.structures.push(part);return part;
}
function airportFacade(a,part,from,to,base,topA,topB,m,glass=true){
 const dx=to[0]-from[0],dz=to[1]-from[1],length=Math.hypot(dx,dz);
 const out=[dz/length,0,-dx/length],face=(target,left,right,lowA,lowB,highA,highB,offset,color)=>{
  const p=(t,y)=>[from[0]+t*dx+out[0]*offset,y,from[1]+t*dz+out[2]*offset];
  airportAddFace(a,target,[p(left,lowA),p(right,lowB),p(right,highB),p(left,highA)],color,out);
  if(offset)target.at(-1).physical=false;
 };
 face(part.shell,0,1,base,base,topA,topB,0,m.wall);
 if(!glass||length<5||Math.min(topA,topB)-base<5)return;
 const top=Math.min(topA,topB),low=base+Math.min(3.2,(top-base)*.26),high=top-1.15;
 if(high<=low)return;
 face(part.shell,.015,.985,low,low,high,high,.075,m.glass);
 face(part.shell,0,1,high,high,high+.72,high+.72,.16,m.frame);
 face(part.shell,0,1,low-.5,low-.5,low,low,.14,m.edge);
 const bays=Math.max(1,Math.ceil(length/6.4)),mullion=Math.min(.045,.13/length);
 for(let i=0;i<bays;i++){
  const l=i/bays,r=(i+1)/bays;
  if(i>0)face(part.detail,l-mullion,l+mullion,low,low,high,high,.152,m.frame);
  if(i%3!==1)face(part.detail,l+.11/bays,r-.1/bays,low+.35,low+.35,mix(low,high,.66),mix(low,high,.66),.12,i%3===0?m.pane:m.glass);
  if(i%3===1){
   face(part.glow,l+.13/bays,r-.13/bays,low+.38,low+.38,mix(low,high,.48),mix(low,high,.48),.25,
    i%2===0?'#8b754d':'#758a8a');
  }
 }
 const middle=mix(low,high,.48);
 face(part.detail,.02,.98,middle,middle,middle+.15,middle+.15,.16,m.frame);
}
function airportPrism(a,name,outline,height,m,{base=0,glass=true}={}){
 const part=airportStructure(a,name,outline,height,base);
 for(let i=0;i<outline.length;i++)airportFacade(a,part,outline[i],outline[(i+1)%outline.length],base,height,height,m,glass);
 airportAddFace(a,part.shell,outline.map(([x,z])=>[x,height,z]),m.roof,[0,1,0]);
 return part;
}
function airportVault(a,name,x,z,width,depth,eave,rise,m,segments=10){
 const part=airportStructure(a,name,airportFootprint(x,z,width,depth),eave+rise);
 const shape=Array.from({length:segments+1},(_,i)=>eave+rise*Math.sin(Math.PI*i/segments)**.8);
 const ridge=(i,d,dy=0)=>[x+width*i/segments,shape[i]+dy,z+d];
 airportFacade(a,part,[x+width,z],[x+width,z+depth],0,eave,eave,m);
 airportFacade(a,part,[x,z+depth],[x,z],0,eave,eave,m);
 for(let i=0;i<segments;i++){
  const left=x+width*i/segments,right=x+width*(i+1)/segments;
  airportFacade(a,part,[left,z],[right,z],0,shape[i],shape[i+1],m);
  airportFacade(a,part,[right,z+depth],[left,z+depth],0,shape[i+1],shape[i],m);
  const n=[shape[i]-shape[i+1],width/segments,0];
  airportAddFace(a,part.shell,[ridge(i,-1),ridge(i+1,-1),ridge(i+1,depth+1),ridge(i,depth+1)],i===segments/2-1?m.pane:m.roof,n);
  for(const end of [-1,depth+1]){
   airportAddFace(a,part.shell,[ridge(i,end,-.9),ridge(i+1,end,-.9),ridge(i+1,end),ridge(i,end)],m.trim,[0,0,end<0?-1:1]);
  }
  for(let d=8;d<depth;d+=15)airportAddFace(a,part.detail,
   [ridge(i,d,.12),ridge(i+1,d,.12),ridge(i+1,d+.33,.12),ridge(i,d+.33,.12)],m.edge,n);
 }
 return part;
}
function airportTerminalArc(a,name,cx,cz,inside,outside,direction,m,height){
 const start=direction-Math.PI*.48,end=direction+Math.PI*.48,count=18;
 const polar=(r,i)=>[cx+r*Math.cos(mix(start,end,i/count)),cz+r*Math.sin(mix(start,end,i/count))];
 // One continuous concourse with an open landside court. The collision and
 // camera footprint follow the concave inner edge instead of spanning the court.
 const outer=Array.from({length:count+1},(_,i)=>polar(outside,i));
 const inner=Array.from({length:count+1},(_,i)=>polar(inside,i));
 const part=airportStructure(a,name,outer.concat([...inner].reverse()),height);
 for(let i=0;i<count;i++){
  airportFacade(a,part,outer[i],outer[i+1],0,height,height,m);
  airportFacade(a,part,inner[i+1],inner[i],0,height-1.2,height-1.2,m);
  const top=(p,y)=>[p[0],y,p[1]];
  const middleA=polar((inside+outside)*.5,i),middleB=polar((inside+outside)*.5,i+1);
  airportAddFace(a,part.shell,[top(outer[i],height),top(outer[i+1],height),top(middleB,height+1.4),top(middleA,height+1.4)],m.roof,[0,1,0]);
  airportAddFace(a,part.shell,[top(middleA,height+1.4),top(middleB,height+1.4),top(inner[i+1],height-1.2),top(inner[i],height-1.2)],i%3===0?m.frame:m.trim,[0,1,0]);
 }
 airportFacade(a,part,inner[0],outer[0],0,height-1.2,height,m);
 airportFacade(a,part,outer.at(-1),inner.at(-1),0,height,height-1.2,m);
 part.height+=1.4;
 return part;
}
function airportTower(a,x,z,height,radius,m,style){
 const ring=(r,n,angle)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n+angle),z+r*Math.sin(i*2*Math.PI/n+angle)]);
 const count=style==='dfw'?8:style==='lhr'?12:10;
 airportPrism(a,'Tower base',airportFootprint(x-13,z-12,26,24,3),7,m);
 airportPrism(a,'Tower shaft',ring(radius*.53,count,.12),height-6,m,{base:7,glass:false});
 airportPrism(a,'Control cab',ring(radius,count,.12),height,m,{base:height-6});
 airportPrism(a,'Tower crown',ring(radius*1.08,count,.12),height+1.15,{...m,roof:m.trim},{base:height,glass:false});
 airportPrism(a,'Tower aerial',ring(.28,4,0),height+7,m,{base:height+1.15,glass:false});
}
function airportBuildings(a){
 if(a.structures)return a.structures;
 a.structures=[];
 if(!a.style)return a.structures;
 const m=airportMaterials[a.style];
 const hall=(name,x,z,w,d,h,bevel=8,material=m)=>airportPrism(a,name,airportFootprint(x,z,w,d,bevel),h,material);
 if(a.style==='jfk'){
  const [[x,z,w,d,h],t4,t8,t1,t7]=a.terminals;
  hall('Terminal 5 headhouse',x,z,w,d,h,23);
  hall('Terminal 5 east pier',x+w-9,z+48,124,43,h-2,12);
  hall('Terminal 5 north pier',x+49,z+d-6,50,107,h-3,11);
  hall('Terminal 5 concourse link',x-26,z+44,32,45,10,4);
  const shell={...m,roof:'#ede3ca',trim:'#faf0dc',pane:'#55746e'};
  airportVault(a,'Flight Center south shell',x-110,z+17,72,39,7,12,shell,10);
  airportVault(a,'Flight Center north shell',x-108,z+55,75,42,7,14,shell,10);
  const [u,v,tw,td,th]=t4;
  airportVault(a,'Terminal 4 arrivals hall',u,v,tw,td,th-5,11,{...m,roof:'#c9d1cc'},12);
  hall('Terminal 4 west concourse',u+25,v-115,51,121,14);
  hall('Terminal 4 east concourse',u+tw-65,v-136,48,140,15);
  const [s,t,sw,sd,sh]=t8;
  hall('Terminal 8 headhouse',s,t,sw,sd,sh,19,{...m,roof:'#abb9b9'});
  hall('Terminal 8 satellite',s+34,t+112,201,47,13,11);
  hall('Terminal 8 connector',s+104,t+82,28,41,12,4);
  hall('Terminal 1',...t1,13);
  hall('Terminal 7',...t7,11);
  airportTower(a,1940,1615,66,10,m,a.style);
 }else if(a.style==='lhr'){
  const [[x,z,w,d,h],t5b,t5c,t2,t3,t4]=a.terminals;
  airportVault(a,'Terminal 5A',x,z,w,d,h-6,15,m,14);
  hall('Terminal 5A landside gallery',x-44,z+20,49,d-40,12,13);
  airportVault(a,'Terminal 5B',...t5b,5,{...m,roof:'#c7d2d4'},8);
  airportVault(a,'Terminal 5C',...t5c,4,{...m,roof:'#aebfc3'},8);
  hall('Terminal 2 Queen’s Terminal',...t2,24);
  hall('Terminal 2 pier',t2[0]+72,t2[1]+120,200,43,14,10);
  hall('Terminal 3',...t3,17,{...m,roof:'#b5bfbb'});
  hall('Terminal 3 satellite',t3[0]+30,t3[1]+154,174,43,14,10);
  hall('Terminal 4',...t4,10);
  airportTower(a,1810,-720,72,8.5,m,a.style);
 }else{
  for(const [i,terminal] of a.terminals.entries()){
   const [x,z,w,d,h]=terminal,west=i===1||i===3;
   const cx=west?x+w:x,cz=z+d/2,letter='ABCDE'[i];
   const material=i===3?{...m,glass:'#315e70',roof:'#d0cab4'}:m;
   airportTerminalArc(a,'Terminal '+letter,cx,cz,d/2-48,d/2,west?Math.PI:0,material,h);
   hall('Terminal '+letter+' arrivals',cx-43,cz-32,86,64,10,7,material);
  }
  airportTower(a,1605,2760,64,10,m,a.style);
 }
 airportLandsideBuildings(a,m);
 airportRampStructures(a,m);
 airportLightStructures(a,m);
 airportAirTrainStructures(a,m);
 return a.structures;
}
function drawAirportBuildings(){
 const near=Math.min(renderRange('airport'),9400),range=extendedRenderDistance()?renderRange('airport'):near;
 for(const a of airfieldLayouts){
  const distant=extendedRenderDistance()&&Math.hypot(cam.x-a.x,cam.z-a.z)>near;
  const level=airportLevelView(a);
  for(const part of airportBuildings(a)){
   if(distant&&part.radius<24)continue;
   drawAirportStructure(a,part,level,range);
  }
  if(!distant)drawJfkServiceCarts(a);
 }
}
function drawAirportStructure(a,part,level,range){
 const distance=Math.hypot(part.x-cam.x,part.z-cam.z);
 if(distance>range+part.radius)return;
 const view=trans([part.x,a.elev+part.height*.5,part.z]),radius=part.radius+part.height+5;
 if(view[2]<-radius||Math.abs(view[0])>view[2]*Math.max(cx,W-cx)/F+radius*1.4)return;
 const ops=p.airportOps;
 const bridge=part.retractable;
 const activeBridge=bridge&&ops?.map.airport===a&&ops.map.gate===bridge.gate;
 const retract=activeBridge?jfkBridgePosition(ops,p.log.time):bridge&&jfkTerminal5Service[bridge.gate.id]==='ready'?1:0;
 const draw=faces=>{
  if(retract){
   const {gate,scale}=bridge,{x,z,dx,dz,reach}=gate;
   const shift=({v,...face})=>({...face,v:v.map(([wx,y,wz])=>{
    const along=(wx-a.x-x)*dx+(wz-a.z-z)*dz;
    const travel=retract*11*(scale?along/reach:1);
    return [wx-dx*travel,y,wz-dz*travel];
   })});
   if(gpuFrame&&retract===1){
    const meshes=bridge.folded??=new WeakMap();
    if(!meshes.has(faces))meshes.set(faces,faces.map(shift));
    const folded=meshes.get(faces);
    gpuStatic(folded,()=>folded);
   }else for(const source of faces){
    const {v,color}=shift(source);
    poly(v,color,undefined,airportLevelFace(level,v,a.elev));
   }
   return;
  }
  if(gpuFrame){gpuStatic(faces,()=>faces);return}
  for(const f of faces){
   const [x,y,z]=f.v[0],n=f.normal;
   if(f.twoSided||n[0]*(cam.x-x)+n[1]*(cam.y-y)+n[2]*(cam.z-z)>0)poly(f.v,f.color,undefined,airportLevelFace(level,f.v,a.elev));
  }
 };
 draw(part.shell);
 if(distance<Math.min(650,graphicQuality().detail+55)+part.radius&&cam.y<a.elev+370)draw(part.detail);
 if(dark>.56&&distance<1600){
  for(const f of part.glow){
   const [x,y,z]=f.v[0],n=f.normal;
   if(n[0]*(cam.x-x)+n[1]*(cam.y-y)+n[2]*(cam.z-z)<=0)continue;
   if(gpuFrame){
    const color=gpuColor(f.color);
    const hex='#'+color.slice(0,3).map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
    poly(f.v,'!'+hex);
   }else{
    const view=f.v.map(trans);
    if(visiblePolygon(view))sceneBatch.push({color:f.color,view,depth:Math.min(...view.map(p=>p[2]))-.04,emissive:true,skipTerrain:airportLevelFace(level,f.v,a.elev)});
   }
  }
 }
}
function airportCollisionFaces(){
 return airfieldLayouts.flatMap(a=>airportBuildings(a).flatMap(part=>part.shell.filter(f=>f.physical!==false)));
}
function airportCameraHeight(x,y,z){
 for(const a of airfieldLayouts){
  const b=fieldBounds(a);
  if(x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue;
  for(const part of airportBuildings(a)){
   if(y<a.elev+part.base-1||y>=a.elev+part.height+1||Math.hypot(x-part.x,z-part.z)>part.radius+1)continue;
   if(airportContains(part.footprint,x-a.x,z-a.z))y=a.elev+part.height+1.5;
  }
 }
 return airportDistrictCameraHeight(x,y,z);
}
