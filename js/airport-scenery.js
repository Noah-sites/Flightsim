'use strict';
// Shared runway/taxiway paint geometry. Surface rectangles are also used
// by tire friction, so taxiways and aprons are not merely decoration.
function airportBuildingSafe(a,x,z,w,d){
 const cx=a.x+x+w/2,cz=a.z+z+d/2,radius=Math.hypot(w,d)/2+35;
 return airportRunways(a).every(r=>{const [u,v]=airportLocal(r,cx,cz);return Math.abs(u)>r.width/2+radius+35||v< -radius-60||v>r.length+radius+60});
}
function airportCampus(a){
 if(a.campus)return a.campus;
 const blocks=[],roads=[],aprons=[];
 const add=(x,z,w,d,h,col='#aebcc3',roof='#8199a5',detail='windows')=>{
  if(airportBuildingSafe(a,x,z,w,d))blocks.push({x,z,w,d,h,col,roof,detail});
 };
 const terminals=[[115,170,65,80,12],[150,285,45,35,16]];
 for(const [x,z,w,d,h] of terminals){
  add(x,z,w,d,h);
  add(x+w,z+d*.2,35,35,Math.max(5,h-4));
  // Taxi pavement approaches the terminal from the runway side. The public
  // forecourt is built separately on the opposite side of the building.
  aprons.push([x-95,z-95,230-(x-95),d+190]);
  roads.push([a.width/2+55,z+d/2,x,z+d/2,26]);
 }
 roads.push([20,210,55,302.5,32]);
 const [x,z]=terminals[0];
 add(x-75,z-135,18,18,24,'#b0b9bc','#526e7d');add(x-80,z-140,28,28,8,'#718b98','#c5d1d4');
 add(x-190,z-110,85,60,13,'#939fa5','#b5bfc1','hangar');
 add(x-190,z-35,85,48,11,'#89989f','#aebabc','hangar');
 return a.campus={blocks,roads,aprons};
}
// Airside routes and their width are shared by the paint, chart and surface queries.
const airportAirside={
 jfk:{sides:[-1,-1,1,-1],
  // Cross sections of one continuous terminal apron, tapering at both ends.
  apronSections:[[820,1930,2420],[875,1840,2500],[1270,1840,2500],[1370,1980,2715],
   [1440,1980,2805],[1780,1980,2805],[1870,2080,2855],[2260,2080,2875],
   [2435,2080,2865],[2500,2160,2770]],
  routes:[[[1940,920],[2050,745],[2360,745],[2520,755]],[[1900,1280],[2040,1335],[2450,1335],[2545,1310],[2550,1480],[2800,1500],[2800,1810],[2730,2220],[2525,2260],[2525,2470],[2260,2470]],[[2070,1280],[2055,1530],[2055,1720],[2110,1800],[2200,1890],[2320,1880],[2400,1828],[2660,1828],[2800,1810]],[[2520,755],[2650,1060],[2545,1310]],[[2380,746.25],[2394,798],[2400,873],[2400,1420]]],
  links:[[2,1100,1,-1],[3,3180,0,0]]},
 lhr:{sides:[1,-1],aprons:[[485,-1140,1030,660],[1700,-1090,1070,652],[2700,-1242,460,430]],
  routes:[[[530,-1165],[640,-1050],[900,-977],[1460,-975],[1675,-940],[1810,-945],[2500,-936],[2770,-974],[3060,-1070]],[[530,-1165],[470,-845],[500,-625],[690,-545],[1540,-535],[1860,-545],[2650,-555],[2970,-660],[3060,-1070]],[[1640,-940],[1630,-680],[1540,-535]],[[2450,-940],[2690,-1140],[3010,-1180]]],
  links:[[0,600,1,0],[0,1770,1,2],[0,3140,1,-1],[1,425,0,0],[1,2800,0,-1]]},
 dfw:{sides:[1,1,-1,-1,-1,1,-1],aprons:[[952,580,490,555],[952,1400,485,580],[1875,580,472,555],[1875,1400,472,580],[1875,2230,472,565]],
  routes:[[[830,335],[935,498],[947,2850],[1110,3010],[2180,3010],[2355,2860],[2360,550],[2240,335],[830,335]],[[930,1235],[1070,1220],[1320,1220]],[[2360,1210],[2210,1210],[1900,1200]],[[2350,2070],[2180,2070],[1900,2070]],[[940,2080],[1110,2070],[1320,2070]]],
  links:[[0,345,0,0],[1,2985,0,3],[2,3030,0,4],[2,495,0,6],[3,3050,0,4],[4,1040,0,6],[5,2560,0,3],[6,400,0,6]]}
};
const airportGlyphs={
 '0':['111','101','101','101','111'],'1':['010','110','010','010','111'],'2':['111','001','111','100','111'],
 '3':['111','001','111','001','111'],'4':['101','101','111','001','001'],'5':['111','100','111','001','111'],
 '6':['111','100','111','101','111'],'7':['111','001','010','010','010'],'8':['111','101','111','101','111'],
 '9':['111','101','111','001','111'],A:['010','101','111','101','101'],B:['110','101','110','101','110'],
 C:['111','100','100','100','111'],D:['110','101','101','101','110'],E:['111','100','110','100','111'],
 F:['111','100','110','100','100'],G:['111','100','101','101','111'],H:['101','101','111','101','101'],
 I:['111','010','010','010','111'],J:['001','001','001','101','111'],K:['101','101','110','101','101'],
 L:['100','100','100','100','111'],M:['101','111','111','101','101'],N:['101','111','111','111','101'],
 O:['111','101','101','101','111'],P:['111','101','111','100','100'],Q:['111','101','101','110','011'],
 R:['110','101','110','101','101'],S:['111','100','111','001','111'],T:['111','010','010','010','010'],
 U:['101','101','101','101','111'],V:['101','101','101','101','010'],W:['101','101','111','111','101'],
 X:['101','101','010','101','101'],Y:['101','101','010','010','010'],Z:['111','001','010','100','111']
};
function airportLettering(label,cellW,cellH,rectangle){
 const start=-(label.length*4-1)*cellW/2;
 [...label].forEach((char,i)=>airportGlyphs[char]?.forEach((row,y)=>{
  for(const mark of row.matchAll(/1+/g))rectangle(start+(4*i+mark.index)*cellW,(4-y)*cellH,mark[0].length*cellW,cellH);
 }));
}
function reverseRunway(r){
 const [x,,z]=airportWorld(r,0,r.length);
 const n=Number(runwayName(r).slice(0,2)),side=runwayName(r)[2];
 return {...r,x,z,hd:(r.hd+180)%360,designator:String((n+17)%36+1).padStart(2,'0')+({L:'R',R:'L',C:'C'}[side]||'')};
}
function relativeAirfieldPoint(a,r,u,v){
 const [x,,z]=airportWorld(r,u,v);
 return [x-a.x,z-a.z];
}
const airportHoldOffset=runway=>runway.width/2+45;
function airportDepartureHold(airport){
 const runway=airportRunways(airport)[0],half=runway.width/2;
 const side=airport.style?airportAirside[airport.style].sides[0]:1;
 const station=airport.style?75:100,line=half+(airport.style?45:22);
 // Coordinates of the holding apron in runway space, winding out from the hold line.
 const outline=[[line,station-18],[line+51,station-18],[line+51,station+18],[line,station+18]]
  .map(([u,z])=>[u*side,z]);
 if(side<0)outline.reverse();
 return {line,outline,side,station,spawn:[side*(line+34),station]};
}
function airportArrivalStand(airport,runway){
 const side=airport.style?airportAirside[airport.style].sides[runway.index]:1;
 const parallel=side*(runway.width/2+(airport.style?104:55));
 return {side,parallel,offset:parallel+side*35,station:runway.length*.62};
}
function jfk04LLineupPath({spawn,side,station}){
 const radius=38;
 const curve=Array.from({length:19},(_,i)=>{
  const angle=i*Math.PI/36;
  return [side*radius*(1-Math.sin(angle)),station+radius*(1-Math.cos(angle))];
 });
 curve[curve.length-1]=[0,station+radius];
 return [spawn,...curve];
}
function jfk04LExit(r,station){
 const direction=station===r.length*.25?1:-1;
 return [[0,station-47],[0,station-31],[-21,station-5],[-48,station],[-89,station],
  [-115,station+direction*20],[-r.width/2-104,station+direction*54]];
}
function jfkBezier(a,b,c,d){
 return Array.from({length:41},(_,i)=>{
  const t=i/40,u=1-t;
  return a.map((x,j)=>u*u*u*x+3*u*u*t*b[j]+3*u*t*t*c[j]+t*t*t*d[j]);
 });
}
function jfkParallelProfile(r){
 if(r.index!==2)return [];
 return [[1250,134.5],
  ...jfkBezier([134.5,1250],[134.5,1315],[104,1340],[104,1400]).slice(1).map(([u,v])=>[v,u]),
  [1540,104],
  ...jfkBezier([104,1540],[104,1590],[134.5,1610],[134.5,1660]).slice(1).map(([u,v])=>[v,u])];
}
function jfkParallelOffset(r,side,v){
 const profile=jfkParallelProfile(r);
 for(let i=1;i<profile.length;i++){
  const [a,u]=profile[i-1],[b,w]=profile[i];
  if(v>=a&&v<=b)return mix(u,w,(v-a)/(b-a));
 }
 return side*134.5;
}
function jfkDirectionalExit(side,station,roll,along,offset){
 const radius=34;
 const arc=(fn)=>Array.from({length:25},(_,i)=>fn(i*Math.PI/48));
 return [
  ...arc(t=>[side*radius*(1-Math.cos(t)),station+roll*radius*Math.sin(t)]),
  ...arc(t=>[side*(offset-radius+radius*Math.sin(t)),station+roll*radius+along*radius*(1-Math.cos(t))])
 ];
}
function airportTaxiRoutes(a){
 if(!a.style)return [];
 if(a.taxiRoutes)return a.taxiRoutes;
 const plan=airportAirside[a.style],runways=airportRunways(a);
 const routes=plan.routes.map((points,i)=>({points,width:27,name:String.fromCharCode(65+i)}));
 if(a.style==='jfk'){
  // A and D meet the runway parallel at one shared point.
  const runway=runways[0],junction=relativeAirfieldPoint(a,runway,-runway.width/2-104,1660);
  routes[0].points=[...routes[0].points.slice(0,-1),junction];
  routes[3].points=[junction,...routes[3].points.slice(1)];
  routes[1].points=[[1940,920],...routes[1].points];
  routes[2].points=[closestTaxiMark([2070,1280],routes[1]),...routes[2].points];
  routes[2].points[routes[2].points.length-1]=closestTaxiMark([2800,1810],routes[1]);
  routes[3].points=[...routes[3].points.slice(0,-1),closestTaxiMark(routes[3].points.at(-1),routes[1])];
  const eastMerge=closestTaxiMark([2330,745],{points:taxiMarkingPath(routes[0])}),eastFeed=[2400,900];
  routes[4].points=[...jfkBezier(eastMerge,[2380,eastMerge[1]],[2400,829],eastFeed),[2400,1420]];
  routes[4].precurved=true;
  // Merge each stand into a specific apron lane in its usable taxi direction.
  const merges={
   G11:[2,2057,1412,-1,55,60],
   G13:[4,2400,1400,-1,40,38],
   G14:[1,2800,1732,1,58,37],
   B22:[2,2066,1435,1,50,56],
   B23:[1,2300,1335,1,47,46],
   B24:[1,2372,1335,1,47,46],
   T41:[2,2401,1828,-1,34,39],
   T42:[2,2466,1828,-1,34,39],
   T43:[2,2665,1828,1,34,39],
   T48:[1,2525,2308,1,38,45]
  };
  for(const gate of airportGates(a)){
   const points=gate.id==='G12'?jfkG12LeadIn():jfkGateLeadIn(gate,routes,merges[gate.id]);
   routes.push({points,width:12,name:'Gate '+gate.id,precurved:true});
  }
 }
 if(a.style==='jfk'){
  const stand=routes.find(r=>r.name==='Gate T48');
  const b=taxiMarkingPath(routes[1]);
  const start=stand.points[13],end=b.find(p=>p[0]<2620&&p[0]>2550&&p[1]>2220);
  routes.push({name:'T48 outbound',width:15,precurved:true,
   points:jfkBezier(start,[2507,2250],[end[0]-44,end[1]+9],end)});
 }
 for(const [i,r] of runways.entries()){
  const side=plan.sides[i],offset=side*(r.width/2+104);
  const profile=a.style==='jfk'?jfkParallelProfile(r):[];
  const points=[[35,offset],...profile,[r.length-(a.style==='jfk'&&i>0?28:35),offset]]
   .map(([v,u])=>relativeAirfieldPoint(a,r,u,v));
  routes.push({points,width:26,name:String.fromCharCode(75+i),precurved:profile.length>0});
  for(const z of [75,r.length*.25,r.length*.54,r.length*.78,r.length-75]){
   const jfk04L=a.style==='jfk'&&i===0;
   const lineup=jfk04L&&z===75;
   const curve=lineup?[[offset,z],...jfk04LLineupPath(airportDepartureHold(a))]:
    a.style==='jfk'&&(z===75||z===r.length-75)?[[0,z],[offset,z]]:
    jfk04L?jfk04LExit(r,z):[[0,z],[offset*.72,z],[offset,z+Math.min(51,(r.length-z)-28)]];
   routes.push({points:curve.map(([u,v])=>relativeAirfieldPoint(a,r,u,v)),
    width:24,name:String.fromCharCode(75+i),hold:[r,side,z],precurved:lineup});
  }
 }
 for(const [index,z,path,point] of plan.links){
  const r=runways[index],offset=plan.sides[index]*(r.width/2+104),source=relativeAirfieldPoint(a,r,offset,z);
  const target=plan.routes[path].at(point),delta=[target[0]-source[0],target[1]-source[1]];
  routes.push({points:[source,[source[0]+delta[0]*.28,source[1]+delta[1]*.43],target],width:28,name:String.fromCharCode(75+index)});
 }
 if(a.style==='jfk'){
  for(const [index,r] of runways.entries()){
   const side=plan.sides[index],{parallel,offset,station:stand}=airportArrivalStand(a,r);
   const local=(p)=>relativeAirfieldPoint(a,r,...p);
   const stdName=String.fromCharCode(75+index);
   for(const along of [-1,1]){
    const turn=along*24;
    routes.push({name:stdName+' stand',width:19,precurved:true,
     standDirection:along,standIndex:index,
     points:jfkBezier([parallel,stand-turn],[parallel,stand-turn*.35],[offset-side*17,stand],[offset,stand]).map(local)});
   }
   for(const direction of [-1,1]){
    if(index===0&&direction===1)continue;
    const stations=[
     {[-1]:[400,1065,1725,2610,3085]},
     {1:[410,870,1330,1945,2280],[-1]:[255,715,1175,1790,2125]},
     {1:[475,1020,1600,2300,2700],[-1]:[320,870,1415,2150,2580]},
     {1:[650,1450,2245,3305,3950],[-1]:[500,1295,2090,3150,3715]}
    ];
    for(const [slot,station] of stations[index][direction].entries()){
     const along=station<stand?1:-1;
     routes.push({name:stdName+' exit',width:24,precurved:true,arrival:{index,direction,slot,station,along},
      points:jfkDirectionalExit(side,station,direction,along,Math.abs(jfkParallelOffset(r,side,station+direction*34+along*34))).map(local),
      hold:[r,side,station+direction*34]});
    }
   }
  }
  const parallel=routes.find(r=>r.name==='K'&&!r.hold);
  const source=relativeAirfieldPoint(a,runways[1],-runways[1].width/2-104,790);
  routes.push({points:[source,closestTaxiMark(source,parallel)],width:28,name:'K–L crossing'});
  const e={points:taxiMarkingPath(routes[4])};
  const eFeed=closestTaxiMark([2400,880],e),kSouth=closestTaxiMark([2370,585],parallel);
  routes.push({points:jfkBezier(eFeed,[eFeed[0],782],[kSouth[0]+74,kSouth[1]+88],kSouth),
   width:25,precurved:true,name:'E–K sweep'});
  const b={points:taxiMarkingPath(routes[1])};
  const bSouth=closestTaxiMark([2800,1600],b),kNorth=closestTaxiMark([3169,1540],parallel);
  routes.push({points:jfkBezier(bSouth,[2800,1735],[kNorth[0]-85,kNorth[1]-101],kNorth),
   width:27,precurved:true,name:'B–K'});
  const m=routes.find(r=>r.name==='M'&&!r.hold);
  const mJoin=closestTaxiMark([2338,2767],m),bWest=closestTaxiMark([2450,2470],b);
  routes.push({points:jfkBezier(bWest,[2340,2470],[mJoin[0]+80,mJoin[1]-67],mJoin),
   width:27,precurved:true,name:'B–M sweep'});
  const n=routes.find(r=>r.name==='N'&&r.points.length===2&&!r.hold);
  const nJoin=closestTaxiMark([1720,1000],n),bFeed=closestTaxiMark([1925,1050],b);
  routes.push({points:jfkBezier(bFeed,[bFeed[0]+6,bFeed[1]-48],[nJoin[0]+60,nJoin[1]-50],nJoin),
   width:27,precurved:true,name:'B–N sweep'});
  for(const [i,runway] of runways.entries()){
   for(const reversed of [false,true]){
    if(i===0&&!reversed)continue;
    const end=reversed?reverseRunway(runway):runway;
    const side=plan.sides[i]*(reversed?-1:1);
    const station=reversed?runway.length-75:75;
    const connector=routes.find(r=>r.hold?.[0]===runway&&r.hold[2]===station);
    const spawn=[side*(airportHoldOffset(end)+25),75];
    const stop=relativeAirfieldPoint(a,end,...spawn);
    const join=closestTaxiMark(stop,connector);
    if(Math.hypot(join[0]-stop[0],join[1]-stop[1])>.01)
     routes.push({points:[join,stop],width:12,name:runwayName(end)+' hold lead'});
   }
  }
 }
 if(a.style==='dfw'){
  // Cross-field taxiways join the outer parallels and central concourses.
  for(const [from,to,z] of [[0,1,345],[0,1,2965],[2,3,520],[3,4,1040],[2,3,3010]]){
   const points=[from,to].map(i=>relativeAirfieldPoint(a,runways[i],plan.sides[i]*(runways[i].width/2+104),z));
   routes.push({points,width:28,name:'T'});
  }
 }
 return a.taxiRoutes=routes;
}
function sampleGroundPath(points,step=24){
 const samples=[points[0]];
 for(let i=1;i<points.length;i++){
  const [a,b]=[points[i-1],points[i]],count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/step);
  for(let k=1;k<count;k++)samples.push(a.map((u,j)=>mix(u,b[j],k/count)));
  if(count)samples.push(b);
 }
 return samples;
}
function roundedTaxiPath(points,unroundedTurns=[]){
 const path=[points[0]];
 for(let i=1;i<points.length-1;i++){
  const [a,b,c]=points.slice(i-1,i+2);
  const trim=Math.min(38,Math.hypot(a[0]-b[0],a[1]-b[1])*.35,Math.hypot(c[0]-b[0],c[1]-b[1])*.35);
  if(trim<1||unroundedTurns.includes(i)){path.push(b);continue}
  const inset=p=>{const k=trim/Math.hypot(p[0]-b[0],p[1]-b[1]);return b.map((v,j)=>mix(v,p[j],k))};
  const from=inset(a),to=inset(c);
  for(let step=0;step<=5;step++){const t=step/5;path.push(from.map((v,j)=>mix(mix(v,b[j],t),mix(b[j],to[j],t),t)))}
 }
 path.push(points.at(-1));return path;
}
function jfkGateLeadIn(gate,routes,[lane,x,z,direction,departure,arrival]){
 const route=routes[lane],path=taxiMarkingPath(route);
 const start=[gate.x+gate.dx*(gate.reach+51),gate.z+gate.dz*(gate.reach+51)];
 const end=closestTaxiMark([x,z],route);
 let tangent=[0,1],nearest=Infinity;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  if(!length)continue;
  const t=Math.max(0,Math.min(1,((end[0]-a[0])*dx+(end[1]-a[1])*dz)/(length*length)));
  const distance=Math.hypot(a[0]+t*dx-end[0],a[1]+t*dz-end[1]);
  if(distance<nearest){nearest=distance;tangent=[dx/length*direction,dz/length*direction]}
 }
 const first=[start[0]+gate.dx*departure,start[1]+gate.dz*departure];
 const last=[end[0]-tangent[0]*arrival,end[1]-tangent[1]*arrival];
 return Array.from({length:41},(_,i)=>{
  const t=i/40,u=1-t;
  return start.map((v,k)=>u*u*u*v+3*u*u*t*first[k]+3*u*t*t*last[k]+t*t*t*end[k]);
 });
}
function jfkG12LeadIn(){
 // Start on the stand axis and finish tangent to apron taxiway E.
 return Array.from({length:33},(_,i)=>{
  const t=i/32,u=1-t;
  return [2304*(u*u*u+3*u*u*t)+2400*(3*u*t*t+t*t*t),
   1513*u*u*u+1450*3*u*u*t+1440*3*u*t*t+1378*t*t*t];
 });
}
function closestTaxiMark([x,z],route){
 const path=taxiMarkingPath(route);
 let nearest=path[0],distance=Infinity;
 for(let i=1;i<path.length;i++){
  const [a,b]=path[i-1],dx=path[i][0]-a,dz=path[i][1]-b;
  const lengthSquared=dx*dx+dz*dz;
  if(!lengthSquared)continue;
  const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/lengthSquared));
  const point=[a+t*dx,b+t*dz],gap=Math.hypot(x-point[0],z-point[1]);
  if(gap<distance){distance=gap;nearest=point}
 }
 return nearest;
}
function airportServiceRoadRuns(airport,points,width){
 if(airport.style!=='jfk')return [points];
 const samples=sampleGroundPath(points,4),runs=[];
 let current=[];
 for(let i=1;i<samples.length;i++){
  const [x,z]=samples[i-1],p=samples[i],dx=p[0]-x,dz=p[1]-z,length=Math.hypot(dx,dz)||1;
  const overAirside=[-1,0,1].some(side=>airportPaved(airport.x+x+dx/2-side*dz*width/(2*length),
   airport.z+z+dz/2+side*dx*width/(2*length)));
  if(overAirside){if(current.length)runs.push(current);current=[]}
  else {if(!current.length)current.push(samples[i-1]);current.push(p)}
 }
 if(current.length)runs.push(current);
 return runs;
}
function taxiMarkingPath(route){
 return route.precurved?route.points:roundedTaxiPath(route.points);
}
function airportApronPieces(a){
 if(a.apronPieces)return a.apronPieces;
 const plan=a.style?airportAirside[a.style]:airportCampus(a);
 if(plan.apronSections){
  const sections=plan.apronSections;
  return a.apronPieces=sections.slice(1).map(([z,rightStart,rightEnd],i)=>{
   const [prev,leftStart,leftEnd]=sections[i];
   return [[leftStart,prev],[leftEnd,prev],[rightEnd,z],[rightStart,z]];
  });
 }
 return a.apronPieces=plan.aprons.map(([x,z,w,d])=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]);
}
function apronHalfPlane(a,b,sign=1){
 return ([x,z])=>sign*((b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]));
}
function clipTaxiSurface(points,evaluate){
 const result=[];
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],da=evaluate(a),db=evaluate(b);
  if(da>=0)result.push(a);
  if((da<0&&db>0)||(da>0&&db<0)){
   const t=da/(da-db);
   result.push([mix(a[0],b[0],t),mix(a[1],b[1],t)]);
  }
 }
 const area=result.reduce((sum,[x,z],i)=>{
  const [u,v]=result[(i+1)%result.length];
  return sum+x*v-u*z;
 },0);
 return Math.abs(area)>.001?result:[];
}
function airportApronContains(a,x,z){
 return airportApronPieces(a).some(piece=>piece.every((p,i)=>
  apronHalfPlane(p,piece[(i+1)%piece.length])([x,z])>=-1e-6));
}
function clipToAirportApron(a,points){
 return airportApronPieces(a).map(piece=>piece.reduce((inside,p,i)=>
  clipTaxiSurface(inside,apronHalfPlane(p,piece[(i+1)%piece.length])),points)).filter(piece=>piece.length);
}
function outsideTaxiAprons(points,aprons){
 let pieces=[points];
 for(const apron of aprons){
  pieces=pieces.flatMap(piece=>{
   const outside=[];
   for(let i=0;i<apron.length;i++){
    const a=apron[i],b=apron[(i+1)%apron.length];
    const cut=clipTaxiSurface(piece,apronHalfPlane(a,b,-1));
    if(cut.length)outside.push(cut);
    piece=clipTaxiSurface(piece,apronHalfPlane(a,b));
    if(!piece.length)break;
   }
   return outside;
  });
 }
 return pieces;
}
function airfieldPavement(a){
 if(a.pavement)return a.pavement;
 const faces=[],paved=new Map();
 const campus={x:a.x,z:a.z,hd:0,elev:a.elev};
 function surface(r,points,layer,color,physical=false){
  const v=points.map(([u,z])=>airportWorld(r,u,z,r.elev+layer));
  const xs=v.map(q=>q[0]),zs=v.map(q=>q[2]),x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
  const radius=Math.max(...v.map(q=>Math.hypot(q[0]-x,q[2]-z)));
  const f={v,layer,color,x,z,radius,range:physical||layer<.27?Infinity:radius<5?2200:radius<12?4200:Infinity};faces.push(f);
  if(!physical)return;
  for(let i=Math.floor(Math.min(...xs)/250);i<=Math.floor(Math.max(...xs)/250);i++){
   for(let j=Math.floor(Math.min(...zs)/250);j<=Math.floor(Math.max(...zs)/250);j++){
    const key=i+','+j;if(!paved.has(key))paved.set(key,[]);paved.get(key).push(v);
   }
  }
 }
 const rect=(r,x,z,w,d,layer,color,physical)=>surface(r,[[x,z],[x+w,z],[x+w,z+d],[x,z+d]],layer,color,physical);
 const ribbon=(points,width,layer,color,physical)=>airportRibbon(points,width,
  v=>surface(campus,v,layer,color,physical));
 if(!a.style){
  for(const [x,z,u,v,width] of airportCampus(a).roads){
   ribbon([[x,z],[u,v]],width,.11,'#747f83',true);
   ribbon([[x,z],[u,v]],1,.19,'#e5bc52');
  }
 }
 const plot=airportApronPieces(a);
 for(const piece of plot)surface(campus,piece,.075,a.style==='jfk'?'#a2a29a':'#9b9e9a',true);
 for(const route of airportTaxiRoutes(a)){
  const path=taxiMarkingPath(route);
  if(a.style==='jfk'){
   for(const [width,layer,color] of [[route.width+9,.08,'#888d87'],[route.width,.11,'#626a6b']]){
    airportRibbon(path,width,vertices=>{
     for(const piece of outsideTaxiAprons(vertices,plot))surface(campus,piece,layer,color,true);
    });
   }
  }else{
   ribbon(path,route.width+9,.08,'#888d87',true);
   ribbon(path,route.width,.11,'#626a6b',true);
  }
  ribbon(path,.62,.19,'#f5c651');
  if(!route.hold)continue;
  const [r,side,z]=route.hold,u=side*airportHoldOffset(r);
  for(const k of [-1.7,-.6])rect(r,u+side*k,z-11,.34,22,.215,'#f2c553');
  for(const k of [.6,1.7])for(let j=-10;j<11;j+=3)rect(r,u+side*k,z+j,.34,1.8,.215,'#f2c553');
 }
 if(a.style!=='jfk'){
  const r=airportRunways(a)[0],{outline,line,side,station}=airportDepartureHold(a);
  surface(r,outline,.105,'#626a6b',true);
  ribbon(outline.map(([u,z])=>relativeAirfieldPoint(a,r,u,z)),.55,.205,'#c39e4e');
  if(!a.style){
   for(const k of [0,1])rect(r,side*line+k*.8,station-11,.38,22,.215,'#f2c553');
  }
 }
 if(a.style==='jfk'){
  const allTaxi=airportTaxiRoutes(a);
  const crossingLanes=allTaxi.filter(t=>!t.hold&&t.points.length===2&&
   (['K','L','N','K–L crossing'].includes(t.name)));
  const mParallel=allTaxi.find(t=>t.name==='M'&&!t.hold);
  const corridors=[...crossingLanes.map(t=>t.points),
   [mParallel.points[0],mParallel.points[1]],
   mParallel.points.slice(-2)];
  for(const [from,to] of corridors)for(const crossed of airportRunways(a)){
   const [u0,v0]=airportLocal(crossed,a.x+from[0],a.z+from[1]);
   const [u1,v1]=airportLocal(crossed,a.x+to[0],a.z+to[1]);
   const crossing=-u0/(u1-u0),station=mix(v0,v1,crossing);
   if(crossing<=0||crossing>=1||station<0||station>crossed.length)continue;
   const dx=to[0]-from[0],dz=to[1]-from[1],length=Math.hypot(dx,dz);
   const crossbar=(left,right,t)=>[left,right].map(side=>[
    from[0]+dx*t-side*dz/length,from[1]+dz*t+side*dx/length
   ]);
   for(const side of [-1,1]){
    const hold=(side*airportHoldOffset(crossed)-u0)/(u1-u0);
    if(hold<0||hold>1)continue;
    const away=Math.sign(hold-crossing);
    for(const offset of [.55,1.55])ribbon(crossbar(-12,12,hold+away*offset/length),.34,.215,'#f2c553');
    for(const offset of [.55,1.55])for(let s=-12;s<12;s+=3)
     ribbon(crossbar(s,s+1.8,hold-away*offset/length),.34,.215,'#f2c553');
   }
  }
 }
 for(const r of airportRunways(a)){
  const w=r.width/2,L=r.length;
  if(a.style){
   for(const side of [-1,1])for(let i=0;i<7;i++){
    const u=side*(w+14+i*16);
    rect(r,Math.min(u,u+side*16),30,16,L-60,.028,
     (a.style==='dfw'?['#788b5e','#798e61']:['#758c61','#778e63'])[i%2]);
   }
  }else{
   const side=w+55;
   for(const s of [-1,1]){
    rect(r,s*side-13,30,26,L-60,.12,'#727a7e',true);
    rect(r,s*side-.55,30,1.1,L-60,.19,'#e9bd55');
    for(let z=100;z<L-50;z+=Math.max(400,L/6))rect(r,s<0?-side:w,z,side-w,24,.12,'#727a7e',true);
   }
  }
  {
   const {parallel,offset,station}=airportArrivalStand(a,r);
   const left=Math.min(parallel,offset)-14;
   rect(r,left,station-42,Math.abs(offset-parallel)+28,84,.12,'#737c80',true);
   rect(r,offset-11,station-22,22,.55,.20,'#e9bd55');
   rect(r,offset-.35,station-22,.7,44,.20,'#e9bd55');
  }
  rect(r,-w-10,-60,r.width+20,L+120,.13,'#737872',true);
  rect(r,-w-2,0,r.width+4,L,.24,'#394047',true);
  for(const z of [130,L-410]){
   for(const side of [-1,1])rect(r,side*2.5-1.7,z,3.4,210,.275,'#3c4146');
  }
  for(let z=0;z<L;z+=132){
   const d=Math.min(132,L-z);
   rect(r,-w,z,r.width,d,.25,Math.floor(z/132)%3===1?'#4b5054':'#474d52');
  }
  for(const side of [-1,1])rect(r,side*(w-1.7)-.45,0,.9,L,.29,'#f0ebe0');
  for(let z=170;z<L-165;z+=54)rect(r,-.46,z,.92,30,.29,'#f0ebe0');
  for(const end of [r,reverseRunway(r)]){
   for(let x=-w+3;x<w-3;x+=4)rect(end,x,9,2.15,26,.3,'#f4f0e6');
   const label=runwayName(end);
   airportLettering(label,2.25,3.2,(x,z,width,depth)=>rect(end,x,62+z,width,depth,.31,'#fff9e9'));
   for(const side of [-1,1]){
    for(const z of [150,455,600])for(let i=0;i<(z===150?3:2);i++){
     rect(end,side*(6+i*3.2)-.8,z,1.6,22,.3,'#f1eee2');
    }
    rect(end,side*(w*.53)-2.65,300,5.3,44,.3,'#f1eee2');
   }
  }
 }
 a.pavedGrid=paved;
 return a.pavement=faces.sort((x,y)=>x.layer-y.layer);
}
function airportRibbon(points,width,quad){
 const offsets=points.map((p,i)=>{
  function normal(a,b){
   const x=b[0]-a[0],z=b[1]-a[1],l=Math.hypot(x,z)||1;return [-z/l,x/l];
  }
  const prior=i?normal(points[i-1],p):normal(p,points[1]);
  const next=i<points.length-1?normal(p,points[i+1]):prior;
  const x=prior[0]+next[0],z=prior[1]+next[1],scale=width/Math.max(1.25,x*next[0]+z*next[1])/2;
  return [[p[0]+x*scale,p[1]+z*scale],[p[0]-x*scale,p[1]-z*scale]];
 });
 for(let i=1;i<offsets.length;i++)quad([offsets[i-1][0],offsets[i-1][1],offsets[i][1],offsets[i][0]]);
}
function airportPaved(x,z){
 const key=Math.floor(x/250)+','+Math.floor(z/250);
 for(const a of airports){
  if(Math.abs(x-a.x)>7800||Math.abs(z-a.z)>7800)continue;
  airfieldPavement(a);
  for(const v of a.pavedGrid.get(key)||[]){
   let positive=false,negative=false;
   for(let i=0;i<v.length;i++){
    const p=v[i],q=v[(i+1)%v.length],edge=(x-p[0])*(q[2]-p[2])-(z-p[2])*(q[0]-p[0]);
    positive||=edge>1e-6;negative||=edge< -1e-6;
   }
   if(!positive||!negative)return true;
  }
 }
 return airportDistrictPaved(x,z);
}
const distantAirportPavement=new Map();
function airportOutlinePavement(a){
 if(distantAirportPavement.has(a.id))return distantAirportPavement.get(a.id);
 const faces=[];
 const strip=(r,x,z,w,d,level,color)=>{
  faces.push({v:[[x,z],[x+w,z],[x+w,z+d],[x,z+d]].map(([u,v])=>airportWorld(r,u,v,r.elev+level)),color});
 };
 for(const r of airportRunways(a)){
  strip(r,-r.width/2-11,0,r.width+22,r.length,.08,'#757d7f');
  strip(r,-r.width/2,0,r.width,r.length,.19,'#39464b');
  for(const u of [-r.width/2+2,r.width/2-3.5])strip(r,u,18,1.6,r.length-36,.26,'#e8ecdf');
 }
 if(a.style){
  const axis={x:a.x,z:a.z,hd:0,elev:a.elev};
  for(const piece of airportApronPieces(a))faces.push({v:piece.map(([x,z])=>airportWorld(axis,x,z,a.elev+.07)),color:a.style==='jfk'?'#a2a29a':'#959d9b'});
 }
 distantAirportPavement.set(a.id,faces);
 return faces;
}
function drawAirportOutline(a){
 const faces=airportOutlinePavement(a);
 if(gpuFrame)gpuStatic(faces,()=>faces);else for(const f of faces)poly(f.v,f.color);
}
function drawAdditionalAirports(){
 for(const a of airports.slice(1)){
  const distance=Math.hypot(a.x-cam.x,a.z-cam.z);
  if(distance>renderRange('airport')+4700)continue;
  if(extendedRenderDistance()&&distance>12500){drawAirportOutline(a);continue}
  const faces=airfieldPavement(a);
  if(gpuFrame)gpuStatic(a,()=>faces);
  else{
   const level=airportLevelView(a);
   for(const f of faces){
    const dx=f.x-cam.x,dz=f.z-cam.z,dy=a.elev-cam.y;
    if(f.range<Infinity&&dx*dx+dy*dy+dz*dz>f.range*f.range)continue;
    const depth=dx*cam.forward[0]+dy*cam.forward[1]+dz*cam.forward[2];
    const lateral=dx*cam.right[0]+dy*cam.right[1]+dz*cam.right[2];
    if(depth+f.radius<2||Math.abs(lateral)>depth*Math.max(cx,W-cx)/F+f.radius*1.25)continue;
    poly(f.v,f.color,undefined,airportLevelFace(level,f.v,a.elev));
   }
  }
 }
}
