'use strict';

function papiWhites(glide){
 return [3.5,3.17,2.83,2.5].filter(angle=>glide>=angle).length;
}
function airportRunwayLights(r){
 if(r.airfieldLights)return r.airfieldLights;
 const aim=clamp(r.length*.091,160,300),lights=[],signals=[];
 const place=(direction,x,z,c,size,y=.45)=>lights.push({p:airportWorld(direction,x,z,r.elev+y),c,size});
 const ends=[r,reverseRunway(r)];
 for(let z=30;z<r.length;z+=60){
  for(const s of [-1,1])place(r,s*(r.width/2+1.1),z,'#f2ebd7',1.18);
  place(r,0,z,'#fff3dd',.77,.18);
 }
 for(const end of ends){
  for(let x=-r.width/2;x<=r.width/2;x+=5){
   signals.push({end,p:airportWorld(end,x,0,r.elev+.52)});
  }
  for(let z=-45;z>=-720;z-=45){
   const cross=z===-300||z===-600,num=cross?5:z> -280?3:1;
   for(let i=0;i<num;i++)place(end,(i-(num-1)/2)*(cross?7:2.9),z,'#fff1cc',z%180===0?1.52:1.03,.95);
  }
  for(let i=0;i<7;i++)for(const side of [-1,1])place(end,side*r.width*.22,37+i*30,'#f7e5bf',.82);
 }
 return r.airfieldLights={lights,ends,aim,signals};
}
function drawAirfieldRunwayLights(){
 for(const r of allRunways){
  const [side,along]=airportLocal(r,cam.x,cam.z);
  if(Math.abs(side)>4200||along< -9200||along>r.length+9200)continue;
  const {lights,ends,aim,signals}=airportRunwayLights(r);
  if(dark<=.08&&r.id!=='home'&&Math.abs(side)<1300&&along> -1100&&along<r.length+1100){
   for(let z=35;z<r.length;z+=115)for(const s of [-1,1]){
    const point=airportWorld(r,s*(r.width/2+1.1),z,r.elev+.43);
    if(trans(point)[2]<1650)airportLight(point,.85,'#e3e1d8');
   }
  }
  if(dark>.08){
   for(const l of lights)lightPoint(l.p,l.c,l.size);
   for(const end of ends){
    const [,z]=airportLocal(end,cam.x,cam.z);
    for(const signal of signals)if(signal.end===end)lightPoint(signal.p,z<0?'#55f8a2':'#f35243',z<0?1.4:1.18);
   }
  }
  for(const end of ends){
   const [x,z]=airportLocal(end,cam.x,cam.z);
   if(z>aim+3||Math.abs(x)>850+Math.max(0,-z)*.32)continue;
   const [planeX,planeZ]=airportLocal(end,p.x,p.z);
   const glide=Math.atan2(p.y+profile().eye-r.elev-.95,Math.max(1,Math.hypot(aim-planeZ,planeX)))/rad;
   const white=papiWhites(glide);
   for(let i=0;i<4;i++){
    const lamp=airportWorld(end,-r.width/2-12-i*4.35,aim,r.elev+.85);
    lightPoint(lamp,i>=4-white?'#fff9e7':'#ff3e43',dark>.08?1.9:2,true);
   }
  }
 }
}
function airportTaxiLights(a){
 if(a.taxiLights)return a.taxiLights;
 const lights=[];
 for(const route of airportTaxiRoutes(a)){
  if(route.hold||route.name.startsWith('Gate '))continue;
  const path=taxiMarkingPath(route);
  let leftover=0;
  for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i],length=Math.hypot(u-x,v-z);
   if(length<.01)continue;
   for(let t=leftover;t<length;t+=32){
    const px=mix(x,u,t/length),pz=mix(z,v,t/length);
    if(airportAt(a.x+px,a.z+pz,4)||airportAt(a.x+px-(v-z)*route.width/2/length,a.z+pz+(u-x)*route.width/2/length,4)||
     airportAt(a.x+px+(v-z)*route.width/2/length,a.z+pz-(u-x)*route.width/2/length,4))continue;
    lights.push({p:[a.x+px,a.elev+.29,a.z+pz],c:'#5ce5a0',size:.72});
    for(const side of [-1,1]){
     const k=side*(route.width/2+1)/length;
     lights.push({p:[a.x+px-(v-z)*k,a.elev+.53,a.z+pz+(u-x)*k],c:'#5799fd',size:.85});
    }
   }
   leftover=(32+(leftover-length)%32)%32;
  }
 }
 return a.taxiLights=lights;
}
function airportLightStructures(a,m){
 a.floods=[];
 const metal={...m,wall:'#82908e',roof:'#aab7b8'};
 for(const [i,g] of airportGates(a).entries()){
  if(i%2!==1)continue;
  const x=g.x+g.dx*14+g.dz*17,z=g.z+g.dz*14-g.dx*17;
  const pole=airportPrism(a,'Apron light pole',airportFootprint(x-.22,z-.22,.44,.44),15,metal,{glass:false});
  airportPrism(a,'Apron floodlight',airportLocalBox(x,z,2.6,.9,g.hd),15.3,metal,{base:14.7,glass:false});
  pole.lights.push([x+g.dx*.42,15,z+g.dz*.42]);
  a.floods.push({x:x+g.dx*30,z:z+g.dz*30,r:30});
 }
 for(const route of airportTaxiRoutes(a)){
  if(!route.hold)continue;
  const [r,side,z]=route.hold,u=side*(r.width/2+47);
  const lanes=a.style==='jfk'?airportTaxiRoutes(a).filter(t=>!t.name.startsWith('Gate ')):[];
  const stations=a.style==='jfk'?[-19,19,-25,25,-32,32,-42,42,-52,52]:[-17];
  let placement;
  for(const delta of stations){
   const [x,pz]=relativeAirfieldPoint(a,r,u,z+delta);
   const footprint=airportLocalBox(x,pz,4.45,.42,r.hd+90);
   if(a.style==='jfk'&&[...footprint,[x,pz]].some(([x,z])=>airportAt(a.x+x,a.z+z,5)))continue;
   if(lanes.some(lane=>{const [px,pz2]=closestTaxiMark([x,pz],lane);return Math.hypot(px-x,pz2-pz)<lane.width/2+2}))continue;
   placement={x,pz,footprint};break;
  }
  if(!placement)continue;
  const {x,pz,footprint}=placement;
  const sign=airportPrism(a,'Taxiway hold sign',footprint,1.32,
   {...m,wall:'#a13b32',roof:'#69574e'},{base:.36,glass:false});
  const label=runwayName(r);
  const h=(r.hd+90)*rad,right=[Math.cos(h),-Math.sin(h)],out=[Math.sin(h),Math.cos(h)];
  for(const s of [-1,1]){
   const map=(t,y)=>[x+right[0]*t*s+out[0]*s*.25,y,pz+right[1]*t*s+out[1]*s*.25];
   airportLettering(label,.29,.12,(t,y,w,d)=>airportAddFace(a,sign.detail,
    [map(t,.54+y),map(t+w,.54+y),map(t+w,.54+y+d),map(t,.54+y+d)],'#fff4d5',[out[0]*s,0,out[1]*s]));
   sign.lights.push([x+out[0]*s*.28,.89,pz+out[1]*s*.28]);
  }
 }
}
function drawAirportFloodPools(){
 if(dark<.57)return;
 for(const a of airfieldLayouts){
  if(Math.hypot(a.x-cam.x,a.z-cam.z)>6500)continue;
  airportBuildings(a);
  for(const {x,z,r} of a.floods){
   if(Math.hypot(a.x+x-cam.x,a.z+z-cam.z)>2200)continue;
   if(!airportAirside[a.style].aprons.some(([u,v,w,d])=>x-r>=u&&z-r>=v&&x+r<=u+w&&z+r<=v+d))continue;
   for(let i=0;i<4;i++){
    const radius=r*(1-i*.15),color=dark>.83?['#252a2c','#302f2d','#403a30','#504635'][i]:['#505150','#5c5c55','#666256','#746a57'][i];
    const v=Array.from({length:14},(_,j)=>[a.x+x+Math.cos(j*2*Math.PI/14)*radius,a.elev+.107+i*.001,a.z+z+Math.sin(j*2*Math.PI/14)*radius]);
    if(gpuFrame)poly(v,'!'+color);
    else{
     const view=v.map(trans);
     if(visiblePolygon(view))paintPolygon(view,color);
    }
   }
  }
 }
}
function drawAirportNightLights(){
 if(dark<=.08)return;
 for(const a of airfieldLayouts){
  if(Math.hypot(a.x-cam.x,a.z-cam.z)>6500)continue;
  for(const l of airportTaxiLights(a))lightPoint(l.p,l.c,l.size);
  for(const part of airportBuildings(a)){
   if(!part.lights.length||Math.hypot(part.x-cam.x,part.z-cam.z)>4000)continue;
   for(const [i,[x,y,z]] of part.lights.entries()){
    const color=part.name.includes('floodlight')||part.name.includes('light pole')?'#fff0cc':part.name.includes('Tower')?'#ff6654':i%4===0?'#cfdeef':'#ffc582';
    lightPoint([a.x+x,a.elev+y,a.z+z],color,part.name.includes('light pole')?2.15:1.05);
   }
  }
 }
}

