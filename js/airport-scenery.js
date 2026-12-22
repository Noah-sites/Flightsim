'use strict';
// Shared runway/taxiway paint geometry. Surface rectangles are also used
// by tire friction, so taxiways and aprons are not merely decoration.
function airportBuildingSafe(a,x,z,w,d){
 const cx=a.x+x+w/2,cz=a.z+z+d/2,radius=Math.hypot(w,d)/2+35;
 return airportRunways(a).every(r=>{const [u,v]=airportLocal(r,cx,cz);return Math.abs(u)>r.width/2+radius+35||v< -radius-60||v>r.length+radius+60});
}
function airportCampus(a){
 if(a.campus)return a.campus;
 const blocks=[],stands=[],roads=[],aprons=[];
 const add=(x,z,w,d,h,col='#aebcc3',roof='#8199a5',detail='windows')=>{if(airportBuildingSafe(a,x,z,w,d))blocks.push({x,z,w,d,h,col,roof,detail})};
 const road=(x,z,u,v,width=27)=>roads.push([x,z,u,v,width]);
 const terminal=(x,z,w,d,h)=>{add(x,z,w,d,h);aprons.push([x-95,z-95,w+190,d+190])};
 for(const [x,z,w,d,h] of a.terminals||[[115,170,65,80,12],[150,285,45,35,16]]){
  terminal(x,z,w,d,h);
  if(a.style==='dfw'){
   // Stepped semicircular concourses surrounding a central landside court.
   for(let k=0;k<7;k++){const t=(k-3)*Math.PI/8,xx=x-25+Math.cos(t)*145,zz=z+d/2+Math.sin(t)*145;add(xx-22,zz-23,44,46,h-3,'#aab9bf','#b8c6ca');}
   road(x-95,z-120,x-95,z+d+120,34);
  }else if(a.style==='jfk'){
   add(x+30,z+d,w*.25,125,h-5);add(x+w*.66,z-90,w*.22,90,h-5);
   add(x-65,z+25,65,55,h-4);
  }else if(a.style==='lhr'){
   add(x+w*.25,z-115,45,115,h-5);add(x+w*.68,z+d,48,105,h-5);
   add(x-55,z+d*.22,55,d*.56,h-3);
  }else add(x+w,z+d*.2,35,35,Math.max(5,h-4));
  if(a.style)for(let k=0;k<Math.max(2,Math.floor(d/62));k++){
   const v=z+30+k*62;
   if(airportBuildingSafe(a,x+w+5,v,38,8)&&airportBuildingSafe(a,x+w+50,v-20,64,42)){
    add(x+w+5,v,38,8,5,'#94a6af','#71838a','');stands.push({x:x+w+84,z:v+4,hd:270});
   }
  }
  road(x-95,z+d/2,x+w+95,z+d/2,26);
  road(x+w+95,z-100,x+w+95,z+d+100,26);
 }
 // Connect each terminal apron to its nearest runway-side taxiway. Each
 // segment is a genuine paved rectangle, not a decorative centreline.
 for(const [x,z,w,d] of a.terminals||[[115,170,65,80],[150,285,45,35]]){
  const px=x+w+95,pz=z+d/2;let best=null;
  for(const r of airportRunways(a)){
   const [u,v]=airportLocal(r,a.x+px,a.z+pz),side=Math.sign(u||1)*(r.width/2+55),along=clamp(v,40,r.length-40),q=airportWorld(r,side,along),tx=q[0]-a.x,tz=q[2]-a.z,dist=Math.hypot(px-tx,pz-tz);
   if(!best||dist<best.dist)best={tx,tz,dist};
  }
  if(best)road(px,pz,best.tx,best.tz,28);
 }
 const ts=a.terminals||[[115,170,65,80,12],[150,285,45,35,16]];
 for(let i=1;i<ts.length;i++){const p=ts[i-1],q=ts[i];road(p[0]-95,p[1]+p[3]/2,q[0]-95,q[1]+q[3]/2,32)}
 const t=ts[0];add(t[0]-75,t[1]-135,18,18,a.style?52:24,'#b0b9bc','#526e7d');add(t[0]-80,t[1]-140,28,28,8,'#718b98','#c5d1d4');
 add(t[0]-190,t[1]-110,85,60,13,'#939fa5','#b5bfc1','hangar');
 add(t[0]-190,t[1]-35,85,48,11,'#89989f','#aebabc','hangar');
 return a.campus={blocks,stands,roads,aprons};
}
function airfieldPavement(a){
 if(a.pavement)return a.pavement;
 const out=[];const rect=(r,x,z,w,d,layer,color,paved=false)=>out.push({r,x,z,w,d,layer,color,paved,v:[[x,z],[x+w,z],[x+w,z+d],[x,z+d]].map(([u,v])=>airportWorld(r,u,v,r.elev+layer))});
 for(const r of airportRunways(a)){
  const w=r.width/2,L=r.length,side=w+55;
  rect(r,-w-24,-70,r.width+48,L+140,.06,'#7b8585',true);
  rect(r,-w,0,r.width,L,.17,'#3e474c',true);
  for(const s of [-1,1]){
   rect(r,s*side-13,30,26,L-60,.12,'#727a7e',true);
   rect(r,s*side-.55,30,1.1,L-60,.24,'#e9bd55');
   rect(r,s*(w-2)-.65,0,1.3,L,.26,'#f0f0e7');
   for(let z=100;z<L-50;z+=Math.max(400,L/6))rect(r,s<0?-side:w,z,side-w,24,.12,'#727a7e',true);
  }
  for(let z=80;z<L-70;z+=65)rect(r,-.65,z,1.3,30,.27,'#eeeee5');
  for(const z of [12,L-36])for(let x=-w+4;x<w-3;x+=5)rect(r,x,z,2.7,24,.28,'#f4f4e9');
  for(const z of [280,L-310])for(const s of [-1,1])rect(r,s*w*.48-2.5,z,5,30,.28,'#e9e9df');
 }
 const campus={x:a.x,z:a.z,hd:0,elev:a.elev};
 const plan=airportCampus(a);
 for(const [x,z,w,d] of plan.aprons)rect(campus,x,z,w,d,.105,'#9ca3a4',true);
 for(const [x,z,u,v,width] of plan.roads){const len=Math.hypot(u-x,v-z);if(len<1)continue;const r={x:a.x+x,z:a.z+z,elev:a.elev,hd:Math.atan2(u-x,v-z)/rad};rect(r,-width/2,0,width,len,.135,'#747f83',true);rect(r,-.55,0,1.1,len,.245,'#e5bc52');}
 for(const g of plan.stands){rect(campus,g.x-32,g.z-25,64,50,.145,'#abb0af',true);rect(campus,g.x-28,g.z-.65,56,1.3,.29,'#edc655');rect(campus,g.x-28,g.z-8,1.3,16,.29,'#edc655');}
 const terminals=a.terminals||[[115,170,65,80,12],[150,285,45,35,16]];
 for(const [x,z,w,d] of terminals){
  rect(campus,x-70,z-70,w+140,d+140,.11,'#8c9294',true);
  for(let k=0;k<Math.max(2,Math.floor(d/52));k++){const v=z+25+k*52;rect(campus,x+w+8,v,48,1.2,.25,'#e9be58');rect(campus,x+w+49,v-8,1.2,17,.25,'#e9be58')}
 }
 // Sort the static layers once; the runway remains continuous at taxi crossings.
 return a.pavement=out.sort((x,y)=>x.layer-y.layer);
}
function airportPaved(x,z){
 for(const a of airports.slice(1)){
  if(Math.abs(x-a.x)>7500||Math.abs(z-a.z)>7500)continue;
  for(const q of airfieldPavement(a)){if(!q.paved)continue;const [u,v]=airportLocal(q.r,x,z);if(u>=q.x&&u<=q.x+q.w&&v>=q.z&&v<=q.z+q.d)return true}
 }
 return false;
}
function drawAdditionalAirports(){
 for(const a of airports.slice(1)){
  if(Math.hypot(a.x-cam.x,a.z-cam.z)>renderRange('airport')+6500)continue;
  const faces=airfieldPavement(a);
  if(gpuFrame)gpuStatic(a,()=>faces);else for(const q of faces)poly(q.v,q.color);
  for(const r of airportRunways(a))for(const s of [-1,1])for(let z=0;z<r.length;z+=120)airportLight(airportWorld(r,s*(r.width/2+3),z,r.elev+.4),1.4,'#fffbd2');
 }
}
