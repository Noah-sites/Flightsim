'use strict';

// Airport-local metres. Each curb has a real public-facing facade and a
// driveway tied to an existing street or airport access spine.
const terminalFrontagePlan={
 home:{roads:[
  [12,[447.5,1090],[429,1106],[421,1134],[421,1311],[429,1337],[447.5,1360]],
  [15,[447.5,700],[447.5,1800]]
 ],doors:[['METRO ARRIVALS',398,1230,1,0,23]]},
 coast:{roads:[
  [12,[252,275],[243,275],[243,154],[260,143],[422,143],[440,161],[440,275]]
 ],doors:[['WEST COAST TERMINAL',215,204,1,0,28]]},
 east:{roads:[
  [13,[315,443],[276,433],[251,407],[244,370],[244,164],[258,144],[284,144],[303,169],[303,222],[276,252],[244,252]]
 ],doors:[['EASTFIELD TERMINAL',215,204,1,0,29]]},
 ridge:{roads:[
  [10,[-435,495],[-390,489],[-380,530],[-392,610],[-400,690],[-400,1700],[-370,1910],[-300,1990],
   [0,2025],[290,1990],[355,1910],[355,430],[330,335],[267,298],[244,274],[244,165],
   [257,143],[292,143],[313,165],[313,214],[284,252],[244,252]]
 ],doors:[['HIGHRIDGE TERMINAL',215,204,1,0,29]]},
 jfk:{roads:[
  [13,[1890,1100],[1940,1117],[2050,1117],[2070,1136],[2070,1172],[2055,1191],[1996,1191],[1968,1164],[1960,1155]],
  [13,[1910,1240],[1990,1244],[2100,1245],[2260,1250],[2362,1266]],
  [13,[2440,1280],[2535,1308],[2580,1325],[2675,1325],
   [2690,1312],[2675,1295],[2610,1295],[2588,1325]],
  [13,[1910,1470],[1896,1480],[1885,1495]],
  [14,[1830,1745],[1900,1750],[2008,1750],[2020,1750]],
  [10,[2162,1750],[2181,1750],[2200,1753],[2231,1753],[2241,1761],[2241,1778],[2232,1786],[2201,1786],[2181,1775],[2162,1750]],
  [13,[2120,1930],[2152,1952],[2157,2021],[2225,2042],[2379,2032],[2395,2026],[2395,2003],[2382,1988],
   [2340,1988],[2327,2002],[2332,2035]],
  [13,[2225,2042],[2290,2060],[2330,2150],[2350,2308],[2390,2375],[2538,2375],[2555,2383],[2555,2400],
   [2543,2412],[2496,2412],[2480,2375]]
 ],tunnels:[[[1828,910],[1878,1010]],[[2362,1266],[2440,1280]],[[2020,1750],[2162,1750]]],doors:[
  ['TERMINAL 1',2637,1350,0,-1,25],['TERMINAL 4',2090,1146,-1,0,20],['TERMINAL 5',2236,1732,0,1,24],
  ['TERMINAL 7',2580,2388,-1,0,27],['TERMINAL 8',2420,2016,-1,0,25]
 ]},
 lhr:{roads:[
  [13,[400,-828],[416,-810],[435,-802]],
  [13,[396,-920],[410,-920],[424,-912]],
  [13,[583,-803],[584,-820],[584,-843],[584,-863]],
  [15,[2380,-1130],[2375,-1090],[2362,-1010],[2362,-972]],
  [15,[2362,-911],[2360,-852],[2341,-795],[2334,-758],[2334,-716],[2354,-681],[2440,-681],[2478,-705],
   [2488,-731],[2488,-795],[2465,-822],[2405,-822],[2360,-852]],
  [13,[2490,-1130],[2560,-1144],[2630,-1148],[2660,-1137]],
  [13,[2725,-1121],[2790,-1129],[2880,-1129],[2919,-1129],[2943,-1123],[2953,-1118]]
 ],tunnels:[[[435,-802],[583,-803]],[[424,-912],[584,-863]],[[2362,-972],[2362,-911]],[[2660,-1137],[2725,-1121]]],doors:[
  ['TERMINAL 2',2310,-751,1,0,24],['TERMINAL 3',2515,-754,-1,0,27],
  ['TERMINAL 4',2867,-1104,0,-1,25],['TERMINAL 5',608,-828,-1,0,24]
 ]},
 dfw:{roads:[
  [23,[1550,110],[1655,282]],
  [23,[1680,386],[1675,2955]],
  [23,[1668,3076],[1651,3200],[1630,3350],[1500,3650]],
  [13,[1679,950],[1550,950],[1490,939],[1399,939],[1384,940],[1376,949],[1386,957],[1436,957],[1460,941]],
  [13,[1679,949],[1760,951],[1844,944],[1910,944],[1925,945],[1932,952],[1918,960],[1870,960],[1844,944]],
  [13,[1677,1751],[1550,1754],[1490,1756],[1409,1756],[1387,1757],[1379,1766],[1389,1775],[1434,1775],[1460,1756]],
  [13,[1677,1751],[1760,1760],[1844,1756],[1910,1756],[1929,1757],[1934,1766],[1920,1774],[1870,1774],[1844,1756]],
  [13,[1676,2603],[1760,2601],[1844,2595],[1910,2595],[1929,2596],[1934,2605],[1920,2613],[1870,2613],[1844,2595]]
 ],tunnels:[[[1655,282],[1680,386]],[[1675,2955],[1668,3076]]],doors:[
  ['TERMINAL A',1905,910,0,1,34],['TERMINAL B',1406,910,0,1,29],['TERMINAL C',1905,1725,0,1,31],
  ['TERMINAL D',1411,1725,0,1,31],['TERMINAL E',1905,2565,0,1,30]
 ]}
};

function terminalFrontagePaths(a){
 const plan=terminalFrontagePlan[a.id];
 return a.terminalFrontagePaths??=plan.roads.map(([width,...points])=>({width,points:roundedTaxiPath(points)}));
}

function terminalFrontageGeometry(a){
 if(a.terminalFrontageGeometry)return a.terminalFrontageGeometry;
 const plan=terminalFrontagePlan[a.id],ground=[],paint=[],doors=[];
 const surface=(target,polygon,color,height,curb=false)=>{
  const pieces=a.style==='jfk'&&!curb?outsideTaxiAprons(polygon,airportApronPieces(a)):[polygon];
  for(const piece of pieces)target.push(...drapedRoadFaces(piece.map(([x,z])=>[a.x+x,a.z+z]),color,height));
 };
 for(const {width,points} of terminalFrontagePaths(a)){
  const t5=a.style==='jfk'&&points[0][0]===2162&&points[0][1]===1750;
  const runs=t5?[sampleGroundPath(points,12)]:airportServiceRoadRuns(a,sampleGroundPath(points,35),width+2.5);
  for(const path of runs){
   airportRibbon(path,width+2.5,poly=>surface(ground,poly,'#777c72',.197,t5));
   airportRibbon(path,width,poly=>surface(ground,poly,'#515b60',.276,t5));
   for(let i=1;i<path.length;i++){
    const p=path[i-1],q=path[i],length=Math.hypot(p[0]-q[0],p[1]-q[1]);
    if(a.style==='jfk'?i%5!==1||length<2:length<7)continue;
    const marks=[.21,.62].map(t=>p.map((v,j)=>mix(v,q[j],t)));
    airportRibbon(marks,.34,poly=>surface(paint,poly,'#d9dbd1',.352,t5));
   }
  }
 }
 if(a.style==='jfk'){
  for(const [z,color,label] of [[1749.2,'#efc270','DROP OFF'],[1790.1,'#e4e4d6','PICK UP']]){
   for(let x=2204;x<=2228;x+=7){
    surface(paint,airportFootprint(x,z,5.7,.27),color,.397,true);
   }
   airportLettering(label,.36,.41,(u,v,w,d)=>
    surface(paint,airportFootprint(2206+u,z+(z<1760?2:-4)+v,w,d),color,.41,true));
  }
 }
 // The roads dip through these taxiway crossings. The surface mesh ends at
 // each portal mouth so taxi pavement and its wheel contacts stay continuous.
 for(const [from,to] of plan.tunnels||[]){
  for(const [start,end] of [[from,to],[to,from]]){
   const length=Math.hypot(end[0]-start[0],end[1]-start[1]);
   const dx=(end[0]-start[0])/length,dz=(end[1]-start[1])/length;
   const [x,z]=start,y=terrainHeight(a.x+x,a.z+z)-a.elev,half=a.style==='dfw'?10.8:6.8;
   const point=(u,v,h)=>[x-u*dz+v*dx,y+h,z+u*dx+v*dz];
   const mouth=[point(0,-9,0),point(0,2,0)].map(([x,,z])=>[x,z]);
   airportRibbon(mouth,half*2+2.2,poly=>surface(ground,poly,'#aaa89e',.306,a.style==='jfk'&&x===2162&&z===1750));
   airportRibbon(mouth,half*2-1,poly=>surface(ground,poly,'#343b3c',.323,a.style==='jfk'&&x===2162&&z===1750));
   airportAddFace(a,doors,[point(-half,0,0),point(half,0,0),point(half,0,3.65),point(-half,0,3.65)],'#252e31',[-dx,0,-dz]);
   airportAddFace(a,doors,[point(-half-1,0,3.6),point(half+1,0,3.6),point(half+1,0,4.5),point(-half-1,0,4.5)],'#beb9a9',[-dx,0,-dz]);
   airportAddFace(a,doors,[point(-half-1,0,4.5),point(half+1,0,4.5),point(half+1,6,4.5),point(-half-1,6,4.5)],'#8e928c',[0,1,0]);
  }
 }
 for(const [name,x,z,dx,dz,curb] of plan.doors){
  const y=terrainHeight(a.x+x,a.z+z)-a.elev;
  const point=(along,out)=>[x-along*dz+out*dx,z+along*dx+out*dz];
  const groundRect=(target,left,right,start,end,color,height)=>
   surface(target,[point(left,start),point(right,start),point(right,end),point(left,end)],color,height,name==='TERMINAL 5'&&a.style==='jfk');
  groundRect(ground,-15,15,.03,curb-5,'#b0ad9d',.304);
  groundRect(ground,-15,15,curb-6.1,curb-5,'#e1ce8e',.344);
  for(let i=-2.4;i<2.4;i+=1.2)groundRect(paint,i,i+.59,curb-5,curb+4.8,'#eeeadd',.409);
  const front=(u,v,d)=>{const [x,z]=point(u,d);return [x,y+v,z]};
  const face=(u,v,w,h,d,color)=>airportAddFace(a,doors,
   [front(u,v,d),front(u+w,v,d),front(u+w,v+h,d),front(u,v+h,d)],color,[dx,0,dz]);
  face(-3.8,.17,7.6,3.65,.26,'#26383d');
  for(const u of [-3.45,-1.7,.14,1.96])face(u,.35,1.49,3.08,.29,'#6e9ca8');
  face(-7.5,3.81,15,1.48,.33,'#29434c');
  airportLettering(name,Math.min(.245,13.8/(name.length*4)),.198,
   (u,v,w,h)=>face(u,4.03+v,w,h,.36,'#f4e8cb'));
 }
 return a.terminalFrontageGeometry={ground,paint,doors};
}

function drawTerminalFrontages(structures=false){
 for(const a of airports){
  const plan=terminalFrontagePlan[a.id];
  if(!plan)continue;
  const [,x,z]=plan.doors[0],range=Math.hypot(a.x+x-cam.x,a.z+z-cam.z,cam.y-a.elev);
  if(range>(structures?2300:Math.min(19000,renderRange('airport'))))continue;
  const {ground,paint,doors}=terminalFrontageGeometry(a);
  const draw=faces=>{
   if(gpuFrame){gpuStatic(faces,()=>faces);return}
   for(const f of faces)poly(f.v,f.color);
  };
  if(structures){
   // Back sides are inside the solid terminal shell.
   if(gpuFrame)draw(doors);
   else for(const f of doors){
    const [x,y,z]=f.v[0];
    if(dot(f.normal,[cam.x-x,cam.y-y,cam.z-z])>0)poly(f.v,f.color);
   }
  }else{
   draw(ground);
   if(range<4700)draw(paint);
  }
 }
}

function drawTerminalFrontageChart(g,{point,scale}){
 if(scale<.024)return;
 g.strokeStyle='#ceba97';g.lineWidth=1.3;
 for(const a of airports){
  const plan=terminalFrontagePlan[a.id];
  if(!plan)continue;
  for(const {points} of terminalFrontagePaths(a)){
   g.beginPath();
   points.forEach(([x,z],i)=>i?g.lineTo(...point(a.x+x,a.z+z)):g.moveTo(...point(a.x+x,a.z+z)));
   g.stroke();
  }
  g.setLineDash([2,2]);
  for(const [from,to] of plan.tunnels||[]){
   g.beginPath();g.moveTo(...point(a.x+from[0],a.z+from[1]));g.lineTo(...point(a.x+to[0],a.z+to[1]));g.stroke();
  }
  g.setLineDash([]);
 }
}
