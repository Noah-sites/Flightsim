'use strict';

const airportLandside={
 jfk:{
  roads:[[[1500,735],[1720,795],[1828,910]],[[1878,1010],[1910,1240],[1910,1505]],
   [[1890,978],[1960,1155],[1910,1240]],[[1895,1480],[1810,1615],[1840,1810],[1940,1925],[2120,1930]],
   [[1828,1749],[1882,1749],[1890,1718],[1890,1576],[1904,1563],[1956,1563],[1970,1579],[1970,1719],[1955,1746],[1910,1749]],
   [[2850,1880],[2950,2050],[3050,2225]],[[1879,1472],[1895,1480]],[[1940,1925],[2000,2340],[2010,2615],[2205,2650]]],
  lots:[[1900,1664,59,64],[1850,1020,177,86],[1870,1370,179,87],[1960,1730,136,85],[2880,2080,124,105]],
  buildings:[['T5 parking garage',1901,1588,58,64,15],['Parking garage',1748,1425,131,68,10],['Airport hotel',1980,1780,88,31,17],
   ['Cargo hangar',2055,2630,98,50,16],['Cargo hangar',2185,2670,119,45,14]],
  fences:[[[2820,940],[2835,1030],[2920,1160]],[[2930,2290],[2660,2475],[2490,2515]]]
 },
 lhr:{
  roads:[[[1600,-1240],[1570,-1170],[490,-1170],[390,-1045],[400,-828]],
   [[1600,-1240],[1648,-1171],[1900,-1175],[2120,-1130],[2490,-1130]],
   [[1675,-420],[1830,-388],[2030,-449],[2340,-450],[2445,-408],[2690,-413],[3020,-405]]],
  lots:[[410,-995,134,126],[572,-1040,120,85],[1820,-632,169,80],[2380,-722,105,73],[1810,-365,220,117]],
  buildings:[['Parking garage',450,-965,100,73,13],['Airport hotel',514,-918,89,32,17],
   ['Central parking garage',1882,-598,110,50,10],['Cargo hangar',2950,-465,166,49,17],
   ['Maintenance hangar',2630,-417,126,49,20],['Airport services',1825,-347,107,33,10]],
  fences:[[[387,-1075],[360,-907],[365,-666],[475,-546]],[[2730,-279],[3110,-275],[3260,-417]]]
 },
 dfw:{
  roads:[[[1651,3200],[1840,3260],[2180,3275],[2420,3400]]],
  lots:[[1430,836,162,96],[1730,816,163,120],[1435,1624,159,122],[1731,1625,161,120],
   [1727,2462,174,130],[1495,2810,93,108],[2088,3090,235,108]],
  buildings:[['Terminal B parking',1440,851,141,69,9],['Terminal A parking',1749,832,145,77,11],
   ['Terminal D parking',1459,1645,117,70,13],['Terminal C parking',1754,1650,133,74,11],
   ['Terminal E parking',1761,2491,115,74,9],['Airport hotel',1584,2180,64,81,23],
   ['Cargo hangar',2170,3180,162,78,22],['Maintenance hangar',2210,3290,147,63,18]],
  fences:[[[2240,3030],[2385,3070],[2500,3260],[2515,3535]],[[1025,2890],[1090,3155],[1315,3300]]]
 }
};
const jfkAirTrainAlignment=[
 [1770,1000],[1777,1090],[1810,1220],[1815,1330],[1922,1430],
 [1917,1530],[1870,1645],[1873,1750],[1940,1855],[2005,1965],
 [2020,2140],[2038,2315],[2095,2520],[2145,2552]
];
function jfkAirTrainPath(){
 return roundedTaxiPath(jfkAirTrainAlignment);
}
function airportAirTrainStructures(a,m){
 if(a.style!=='jfk')return;
 const material={...m,wall:'#78858b',roof:'#909b9a',edge:'#4d585f'};
 const path=sampleGroundPath(jfkAirTrainPath(),15),elevation=13;
 for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i],dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
  if(len<.15)continue;
  const hd=Math.atan2(dx,dz)/rad,cx=(x+u)/2,cz=(z+v)/2;
  const deck=airportPrism(a,'AirTrain guideway',airportLocalBox(cx,cz,9.2,len+.03,hd),
   elevation,material,{base:elevation-1.25,glass:false});
  for(const offset of [-3.3,-1.55,1.55,3.3]){
   const rail=airportLocalBox(cx+offset*dz/len,cz-offset*dx/len,.14,len+.045,hd);
   airportAddFace(a,deck.shell,rail.map(([x,z])=>[x,elevation+.06,z]),'#343e45',[0,1,0]);
   deck.shell.at(-1).physical=false;
  }
 }
 const piers=sampleGroundPath(jfkAirTrainPath(),38);
 for(let i=1;i<piers.length-1;i++){
  const [x,z]=piers[i];
  if(airportApronContains(a,x,z)||airportAt(a.x+x,a.z+z,12)||
   airportTaxiRoutes(a).some(route=>{
    const [u,v]=closestTaxiMark([x,z],route);
    return Math.hypot(u-x,v-z)<route.width/2+6;
   })||a.structures.some(part=>part.base<elevation-1.25&&airportContains(part.footprint,x,z)))continue;
  airportPrism(a,'AirTrain support',airportFootprint(x-1.05,z-1.05,2.1,2.1,.24),
   elevation-1.25,material,{glass:false});
 }
}

function airportLandsideBuildings(a,m){
 const plan=airportLandside[a.style];
 for(const [name,x,z,w,d,h] of plan.buildings){
  if(!airportBuildingSafe(a,x,z,w,d))continue;
  const hanger=name.includes('hangar'),garage=name.includes('parking')||name.includes('garage');
  const material=garage?{...m,wall:'#7c8077',glass:'#4b5150',pane:'#666b64',roof:'#9b9c8d',frame:'#afafa0'}:m;
  if(hanger){
   const part=airportVault(a,name,x,z,w,d,h-5,5,{...m,glass:'#445256',roof:'#b9bdb5'},8);
   for(const s of ['north','south']){
    const back=s==='north'?z-.14:z+d+.14,side=s==='north'?-1:1;
    const paint=(u,y,width,hi,color)=>airportAddFace(a,part.detail,
     [[x+u,y,back],[x+u+width,y,back],[x+u+width,hi,back],[x+u,hi,back]],color,[0,0,side]);
    paint(w*.13,.4,w*.74,h-5,'#59676d');
    for(let u=w*.14;u<w*.85;u+=8)paint(u,.5,.27,h-5.2,'#a6afaa');
   }
  }else{
   const part=airportPrism(a,name,airportFootprint(x,z,w,d,3),h,material);
   if(garage)for(let y=2.7;y<h-.3;y+=2.65){
    for(const [edge,side] of [[z-.22,-1],[z+d+.22,1]]){
     airportAddFace(a,part.shell,[[x+2,y,edge],[x+w-2,y,edge],[x+w-2,y+.49,edge],[x+2,y+.49,edge]],'#b6b6a8',[0,0,side]);
     part.shell.at(-1).physical=false;
    }
   }
  }
 }
}
function airportLandsideFaces(a){
 if(a.landsideFaces)return a.landsideFaces;
 const {roads,lots,fences}=airportLandside[a.style],base=[],detail=[],mesh=[];
 const surface=(target,points,color,height)=>{
  if(a.style==='jfk'){
   for(const piece of outsideTaxiAprons(points,airportApronPieces(a)))addSurface(target,piece,color,height);
   return;
  }
  addSurface(target,points,color,height);
 };
 const addSurface=(target,points,color,height)=>{
  const v=points.map(([x,z])=>[a.x+x,terrainHeight(a.x+x,a.z+z)+height,a.z+z]),center=v.reduce((sum,q)=>add(sum,mul(q,1/v.length)),[0,0,0]);
  target.push({v,color,center,radius:Math.max(...v.map(q=>Math.hypot(q[0]-center[0],q[2]-center[2])))});
 };
 for(const [i,route] of roads.entries()){
  const width=i===0?23:13.5;
  for(const path of airportServiceRoadRuns(a,roundedTaxiPath(route),width+5)){
   airportRibbon(path,width+5,v=>surface(base,v,'#858b80',.059));
   airportRibbon(path,width,v=>surface(base,v,'#565e60',.086));
   for(const s of [-1,1]){
    const marker=path.map(([x,z],i)=>{
     const q=path[Math.max(0,i-1)],r=path[Math.min(path.length-1,i+1)],l=Math.hypot(r[0]-q[0],r[1]-q[1])||1;
     return [x+(r[1]-q[1])*s*(width/2-1)/l,z-(r[0]-q[0])*s*(width/2-1)/l];
    });
    airportRibbon(marker,.19,v=>surface(detail,v,'#cfd1c4',.116));
   }
  }
 }
 for(const [x,z,w,d] of lots){
  surface(base,airportFootprint(x,z,w,d,5),'#686e6c',.12);
  for(let u=x+8;u<x+w-8;u+=3.15)for(let v=z+6;v<z+d-8;v+=18){
   surface(detail,airportFootprint(u,v,.13,5),'#b8b9ab',.145);
   if(terrainHash(u,v)>.72)surface(detail,airportFootprint(u+.48,v+.8,1.94,4.2,.27),
    ['#aeb4b1','#536570','#847162','#d7d3c6'][Math.floor(terrainHash(v,u)*4)],.163);
  }
 }
 for(const path of fences)for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i],d=Math.hypot(u-x,v-z);
  for(let t=0;t<d;t+=13.5){
   const end=Math.min(t+13.5,d),point=(section,h)=>{
    const wx=a.x+mix(x,u,section/d),wz=a.z+mix(z,v,section/d);
    return [wx,terrainHeight(wx,wz)+h,wz];
   };
   mesh.push({v:[point(t,0),point(t,2.15),point(t+.3,2.15),point(t+.3,0)],color:'#777d74'});
   for(const h of [.45,1.22,1.94])mesh.push({v:[point(t,h),point(t,h+.085),point(end,h+.085),point(end,h)],color:'#8a8e7c'});
  }
 }
 return a.landsideFaces={base,detail,mesh};
}
function drawAirportLandside(structures=false){
 for(const a of airfieldLayouts){
  const range=Math.hypot(a.x+1450-cam.x,a.z+850-cam.z,cam.y-a.elev);
  if(range>(structures?3100:8800))continue;
  const {base,detail,mesh}=airportLandsideFaces(a);
  const draw=faces=>{if(gpuFrame)gpuStatic(faces,()=>faces);else for(const f of faces)poly(f.v,f.color)};
  if(structures)draw(mesh);
  else{
   draw(base);
   if(range<2650){
    if(gpuFrame)draw(detail);
    else for(const f of detail){
     const [x,z,depth]=trans(f.center);
     if(depth> -f.radius&&depth<650+f.radius&&Math.abs(x)<depth*Math.max(cx,W-cx)/F+f.radius*1.35&&
      Math.abs(z)<depth*(H-cy)/F+f.radius)poly(f.v,f.color);
    }
   }
  }
 }
}
