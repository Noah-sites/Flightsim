'use strict';

function airportGates(a){
 if(a.gates)return a.gates;
 const gates=[];
 const gate=(id,x,z,hd,parked=false,reach=26)=>{
  const h=hd*rad,dx=Math.sin(h),dz=Math.cos(h);
  gates.push({id,x,z,hd,dx,dz,parked,reach,px:x+dx*(reach+20),pz:z+dz*(reach+20)});
 };
 if(a.style==='jfk'){
  for(let i=0;i<3;i++)gate('G'+(i+11),2242+i*62,1590,180,i!==1);
  gate('G14',2523,1660,90,true);
  for(let i=0;i<3;i++)gate('B'+(i+22),2150+i*72,1170,0,i===1);
  for(let i=0;i<3;i++)gate('T'+(i+41),2470+i*64,1970,180,i===1);
  gate('T48',2490,2129,0);
 }else if(a.style==='lhr'){
  for(let i=0;i<4;i++){
   gate('A'+(i+10),688+i*71,-706,0,i%2===0,29);
   gate('A'+(i+20),688+i*71,-906,180,i%2!==0,26);
  }
  for(let i=0;i<2;i++){
   gate('B'+(i+31),1193,-853+i*76,90,i===0);
   gate('C'+(i+41),1337,-826+i*74,270,i===1);
   gate('D'+(i+21),2040,-786+i*64,270,i===0);
  }
  for(let i=0;i<3;i++)gate('E'+(i+6),2550+i*75,-800,180,i===2);
 }else if(a.style==='dfw'){
  for(const [i,t] of a.terminals.entries()){
   const [x,z,w,d]=t,west=i===1||i===3,cx=west?x+w:x,cz=z+d/2;
   for(let j=0;j<5;j++){
    const h=(west?Math.PI:0)+(j-2)*.48,r=d/2;
    gate('ABCDE'[i]+(10+j),cx+Math.cos(h)*r,cz+Math.sin(h)*r,(90-h/rad+360)%360,j===0||j===3,22);
   }
  }
 }
 return a.gates=gates;
}
function airportLocalBox(x,z,w,d,hd=0){
 const h=hd*rad,c=Math.cos(h),s=Math.sin(h);
 return airportFootprint(-w/2,-d/2,w,d).map(([u,v])=>[x+u*c+v*s,z-u*s+v*c]);
}
const jfkTerminal5Service={G11:'baggage',G12:'boarding',G13:'catering',G14:'ready'};
const jfkBridgeSeconds=2.8;
function jfkTerminal5Gate(airport,gate){
 return airport.style==='jfk'&&!!jfkTerminal5Service[gate?.id];
}
function jfkBridgePosition(ops,time){
 const move=ops?.bridgeMove;
 if(!move)return 0;
 const t=clamp((time-move.at)/jfkBridgeSeconds,0,1);
 return mix(move.from,move.to,t*t*(3-2*t));
}
function setJfkBridge(ops,retracted,time){
 if(jfkTerminal5Gate(ops.map.airport,ops.map.gate))
  ops.bridgeMove={from:jfkBridgePosition(ops,time),to:Number(retracted),at:time};
}
function airportRampStructures(a,m){
 const steel={...m,wall:'#8c9999',roof:'#c0c6bd',frame:'#d4d8ca',glass:'#445d68',pane:'#617985',edge:'#576a6f'};
 for(const g of airportGates(a)){
  const {x,z,dx,dz,hd,reach}=g;
  const bridge=airportPrism(a,'Gate '+g.id+' jet bridge',airportLocalBox(x+dx*reach*.48,z+dz*reach*.48,3.9,reach,hd),6.3,steel,{base:3.6});
  const cab=airportPrism(a,'Gate '+g.id+' boarding cab',airportLocalBox(x+dx*reach,z+dz*reach,5.9,6,hd),6.65,steel,{base:3.15});
  airportPrism(a,'Jet bridge support',airportLocalBox(x+dx*reach*.69,z+dz*reach*.69,1.8,2.2,hd),3.65,steel,{glass:false});
  const side=[dz,-dx],front=.1+reach*.68;
  for(const s of [-1,1]){
   for(let offset=3;offset<reach-4;offset+=3.5){
    const pane=(v,h)=>[x+dx*v+side[0]*s*2.0,h,z+dz*v+side[1]*s*2.0];
    airportAddFace(a,bridge.detail,[pane(offset,4.45),pane(offset+3.14,4.45),pane(offset+3.14,5.78),pane(offset,5.78)],
     s===1?'#54717e':'#40586a',[side[0]*s,0,side[1]*s]);
   }
  }
  if(jfkTerminal5Gate(a,g)){
   bridge.retractable={gate:g,scale:true};
   cab.retractable={gate:g,scale:false};
   // The telescoping sections are decorative. The fixed support remains solid.
   for(const part of [bridge,cab])for(const face of part.shell)face.physical=false;
  }
  const center=[x+dx*front+side[0]*2.07,z+dz*front+side[1]*2.07];
  const sign=[center[0]-dx*2,center[1]-dz*2];
  const panel=(u,y,w,h,c)=>airportAddFace(a,bridge.detail,
   [[u,y],[u+w,y],[u+w,y+h],[u,y+h]].map(([t,v])=>[sign[0]+dx*t,v,sign[1]+dz*t]),c,[side[0],0,side[1]]);
  panel(0,4.18,4,1.41,'#202c34');
  airportLettering(g.id,.27,.21,(u,y,w,h)=>panel(u+2,4.36+y,w,h,'#ffe6a4'));
  if(g.parked&&a.style!=='jfk')airportParkedJet(a,g,a.style==='dfw'?'#ab5547':a.style==='lhr'?'#385878':'#3b7580');
  if(a.style!=='jfk'){
   const motor=airportPrism(a,'Pushback tug',airportLocalBox(x+dx*(reach+7)+side[0]*7,z+dz*(reach+7)+side[1]*7,2.8,5.8,hd),1.25,
    {...steel,wall:'#b9b6a4',roof:'#e1d8b7'},{glass:false});
   airportPrism(a,'Tug cab',airportLocalBox(motor.x-a.x+dx*1.15,motor.z-a.z+dz*1.15,2.3,2.2,hd),1.9,steel,{base:1.25,glass:false});
  }
  if(jfkTerminal5Gate(a,g)){
   const state=jfkTerminal5Service[g.id],u=state==='catering'?13:-14,v=16;
   const eqx=x+dx*v+side[0]*u,eqz=z+dz*v+side[1]*u;
   if(state==='baggage'||state==='catering'){
    const body=airportPrism(a,state==='baggage'?'T5 belt loader':'T5 catering truck',
     airportLocalBox(eqx,eqz,2.3,state==='baggage'?6.4:5.4,hd),state==='baggage'?1.2:3.2,
     {...steel,wall:'#8e9e9e',roof:'#d7d6c4'},{glass:false});
    if(state==='baggage')airportPrism(a,'Raised baggage belt',
     airportLocalBox(eqx+dx*2,eqz+dz*2,1.25,3.9,hd),2.05,{...steel,roof:'#464d4d'},
     {base:1.15,glass:false});
    for(const f of body.detail)f.physical=false;
   }
   if(state==='boarding')continue;
   if(state==='ready')continue;
  }
  if(!g.parked)continue;
  for(let i=0;i<3;i++){
   const q=reach+(a.style==='jfk'?-12:1)+i*3.1,offset=12;
   airportPrism(a,'Baggage cart',airportLocalBox(x+dx*q-side[0]*offset,z+dz*q-side[1]*offset,1.8,2.55,hd),1.72,
    {...steel,wall:'#7a8d92',roof:'#b0afa0'},{base:.31,glass:false});
  }
 }
}
function airportParkedJet(a,g,livery){
 const pose={x:g.px,z:g.pz,hd:(g.hd+180)%360,elev:3.45};
 const outline=airportLocalBox(g.px,g.pz,4,38,pose.hd);
 const part=airportStructure(a,'Parked narrow-body aircraft',outline,9.9);
 const faces=[];
 tube(faces,[[-18.8,.20,.12],[-14.5,.03,1.45],[-8,0,1.91],[12,0,1.9],[15.3,.02,1.72],[17.1,.04,1.20],[19.3,0,.08]]
  .map(([z,y,r])=>[0,y,z,r,r]),10,(j,i)=>i===5||i===0?(j===0?livery:'#a8b3b6'):'#e9eae4');
 for(const s of [-1,1]){
  slab(faces,[[s*1.3,-.45,4.8],[s*17.8,.75,-4.25],[s*17.9,.75,-6.05],[s*6.4,-.15,-6.8],[s*1.3,-.45,-5.3]],.34,'#d5d9d7','#a9b3b5','#8b9fa1');
  slab(faces,[[s*.8,.18,-12.3],[s*6.8,.57,-16.5],[s*6.8,.57,-17.75],[s*.8,.18,-17.5]],.2,'#d5d9d7','#a9b3b5','#8b9fa1');
  tube(faces,[[s*5.55,-1.2,-2.6,.86,.83],[s*5.55,-1.2,-1.3,1.27,1.22],[s*5.55,-1.2,2.9,1.25,1.2]],8,livery);
  disc(faces,s*5.55,-1.2,2.91,1.03,1,'#25323a',8);
  for(let z=-9;z<12;z+=1.7){
   face(faces,[[s*1.83,.35,z],[s*1.83,.35,z+.61],[s*1.83,.64,z+.61],[s*1.83,.64,z]],'#3e535c');
  }
  face(faces,[[s*1.42,.62,15.3],[s*.69,.53,17.58],[s*.53,1.03,16.55],[s*1.23,1.23,15.15]],'#263c47');
  slab(faces,[[s*2.15,-1.65,-2.5],[s*2.15,-1.65,-1.9],[s*2.15,-3.27,-1.9],[s*2.15,-3.27,-2.5]],.1,'#485357','#4a5759','#384549');
 }
 slab(faces,[[0,.5,-10.8],[0,6.5,-16.2],[0,6.5,-18],[0,.4,-18.2]],.2,livery,livery,livery);
 for(const f of faces){
  const points=f.v.map(([x,y,z])=>airportWorld(pose,x,z,y+pose.elev));
  // Aircraft panels use both windings in the shared mesh format.
  airportAddFace(a,part.shell,points,f.color);
  part.shell.at(-1).twoSided=true;
 }
}
const jfkServiceLane=[[2227,1580],[2233,1577.5],[2382,1577.5],[2390,1580],[2382,1582.5],[2233,1582.5],[2227,1580]];
function drawJfkServiceCarts(a){
 if(a.style!=='jfk'||Math.hypot(cam.x-a.x-2310,cam.z-a.z-1580,cam.y-a.elev)>530)return;
 const lane=a.t5CartRoute??=makeAirportOpsRoute(roundedTaxiPath(jfkServiceLane),'Terminal 5 service lane');
 const total=lane.lengthAt.at(-1),clock=p.log?.time??0;
 for(const phase of [0,.5]){
  const d=(clock*2.6+phase*total)%total;
  const [x,z]=airportOpsRoutePoint(lane,d),next=airportOpsRoutePoint(lane,(d+.35)%total);
  const heading=airportOpsHeading(next[0]-x,next[1]-z);
  const view=trans([a.x+x,a.elev+1,a.z+z]);
  if(view[2]<-8||Math.abs(view[0])>Math.max(0,view[2])*Math.max(cx,W-cx)/F+10)continue;
  const box=(at,w,l,base,top,col)=>{
   const local=tugPoint(x,z,heading,0,at);
   const corners=airportLocalBox(...local,w,l,heading);
   const face=y=>corners.map(([u,v])=>[a.x+u,a.elev+y,a.z+v]);
   const low=face(base),high=face(top);
   poly(high,col);
   for(let i=0;i<4;i++)poly([low[i],low[(i+1)%4],high[(i+1)%4],high[i]],col);
  };
  box(.45,1.35,1.7,.18,.86,'#d6af58');
  box(-1.7,1.42,1.45,.18,1.28,'#7a969d');
 }
}
function airportRampPaint(a){
 if(a.rampPaint)return a.rampPaint;
 const tiles=new Map();
 function shape(v,color,y){
  const x=v.reduce((s,p)=>s+p[0],0)/v.length,z=v.reduce((s,p)=>s+p[1],0)/v.length;
  const i=Math.floor(x/190),j=Math.floor(z/190),key=i+','+j;
  if(!tiles.has(key))tiles.set(key,{x:a.x+(i+.5)*190,z:a.z+(j+.5)*190,faces:[]});
  tiles.get(key).faces.push({v:v.map(([u,w])=>[a.x+u,a.elev+y,a.z+w]),color});
 }
 const rect=(x,z,w,d,c,y)=>shape(airportFootprint(x,z,w,d),c,y);
 if(a.style==='jfk'){
  airportRibbon(roundedTaxiPath(jfkServiceLane),.36,p=>shape(p,'#ece4bd',.221));
  // Light slab joints and occasional panel tints over the connected concrete.
  const joint=(x,z,w,d,color,level)=>{
   for(const piece of clipToAirportApron(a,airportFootprint(x,z,w,d)))shape(piece,color,level);
  };
  for(let x=1830;x<2880;x+=24){
   joint(x,820,.11,1680,'#91918a',.108);
   for(let z=820;z<2500;z+=24){
    joint(x,z,24,.11,'#92938c',.108);
    if(terrainHash(x,z)>.88)joint(x+.2,z+.2,23.6,23.6,'#9c9d95',.101);
   }
  }
 }else for(const [x,z,w,d] of airportAirside[a.style].aprons){
  for(let u=16;u<w;u+=16)for(let v=0;v<d;v+=64)rect(x+u,z+v,.12,Math.min(64,d-v),'#868b87',.108);
  for(let u=0;u<w;u+=32)for(let v=(u%64===0?16:32);v<d;v+=32)rect(x+u,z+v,Math.min(32,w-u),.12,'#858b86',.108);
  for(let u=0;u<w-12;u+=24)for(let v=0;v<d-12;v+=24)if(terrainHash(u+x,v+z)>.81){
   rect(x+u+1,z+v+1,11.6,11.6,'#929691',.101);
  }
 }
 for(const g of airportGates(a)){
  const {x,z,dx,dz,reach}=g,right=[dz,-dx];
  const point=(u,v)=>[x+u*right[0]+v*dx,z+u*right[1]+v*dz];
  const strip=(u,v,w,d,c,y=.224)=>shape([point(u,v),point(u+w,v),point(u+w,v+d),point(u,v+d)],c,y);
  const outer=reach+49;
  for(const s of [-1,1])strip(s*24-.2,reach-2,.32,51,'#c87755');
  strip(-24,outer,48,.37,'#c87755');
  strip(-.37,reach+1,.74,50,'#f1c55d');
  strip(-7,reach+13,14,.66,'#f1c55d');
  strip(-7,reach+10,.53,4.2,'#f1c55d');
  strip(-6,outer-8,12,6,'#555b59');
  airportLettering(g.id,1,1,(u,v,w,d)=>strip(u,outer-7+v,w,d,'#f5d479',.232));
  if(g.parked){
   strip(-2.7,reach+4,5.4,30,'#797e7d',.204);
   strip(-16,reach+19,32,5,'#797e7d',.205);
  }
 }
 return a.rampPaint=[...tiles.values()];
}
function drawAirportRampPaint(){
 for(const a of airfieldLayouts){
  if(Math.hypot(a.x-cam.x,a.z-cam.z)>6100)continue;
  const level=airportLevelView(a);
  for(const tile of airportRampPaint(a)){
   const distance=Math.hypot(tile.x-cam.x,tile.z-cam.z,cam.y-a.elev);
   if(distance>graphicQuality().detail*.87+350)continue;
   const q=trans([tile.x,a.elev,tile.z]);
   if(q[2]<-170||Math.abs(q[0])>q[2]*Math.max(cx,W-cx)/F+235)continue;
   if(gpuFrame)gpuStatic(tile,()=>tile.faces);
   else for(const f of tile.faces)poly(f.v,f.color,undefined,airportLevelFace(level,f.v,a.elev));
  }
 }
}
