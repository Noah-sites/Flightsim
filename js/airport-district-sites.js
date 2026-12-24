'use strict';

function districtRooms(site,part){
 if(!part)return;
 const {x,z,w,d}=districtBounds(part.footprint),y=part.groundY-site.elev;
 const paint=(target,u,v,color,h,span,edge)=>{
  const setback=target===part.glow?.195:target===part.detail?.177:.15;
  const a=edge==='south'?[u,y+v,z-setback]:[x+w+setback,y+v,u];
  const b=edge==='south'?[u+span,y+v,z-setback]:[x+w+setback,y+v,u+span];
  const lift=p=>[p[0],p[1]+h,p[2]];
  airportAddFace(site,target,[a,b,lift(b),lift(a)],color,edge==='south'?[0,0,-1]:[1,0,0]);
  target.at(-1).physical=false;
 };
 for(const edge of ['south','east']){
  const min=edge==='south'?x:z,len=edge==='south'?w:d;
  const step=len/(Math.floor(len/6)+1);
  for(let u=min+step;u<min+len-step*.58;u+=step){
   paint(part.shell,u-1.03,1.6,'#d9cfb7',1.66,2.06,edge);
   paint(part.detail,u-.79,1.79,'#415c61',1.28,1.58,edge);
   if(Math.floor(u/step)%2===0)paint(part.glow,u-.72,1.84,'#cf9e59',1.15,1.44,edge);
  }
 }
 paint(part.detail,x+w*.51,0,'#51564d',2.25,1.18,'south');
}
function districtStreetFront(site,id,name,x,z,w,d,wall,roof,height=5.1,rise=2.4){
 const part=districtObject(site,id,name,x,z,w,d,height,{wall,roof},rise,false);
 if(!part)return null;
 districtRooms(site,part);
 if(districtInParcel(site,id,{x:x-1,z:z-5,w:w+2,d:d+7})){
  districtRect(site,x-1,z-5,w+2,d+7,site.id==='ridge'?'#788267':'#a7a78c',1);
  districtRect(site,x+w*.53,z-5,1.2,5,'#c7b8a1',3,true);
 }
 return part;
}
function districtLocalLane(site,points,width,color='#717570'){
 airportRibbon(sampleGroundPath(points),width,q=>districtFace(site,q,color,3));
}
function districtAccess(site,id,points,width,color='#717570'){
 districtLocalLane(site,points,width,color);
 site.connections.push({id,points,width});
}
function districtRoadSign(site,x,z,label,width=12){
 const y=districtGround(site,x,z),low=y+1.55,top=y+3.25;
 const panel=districtProp(site,'Access sign',airportFootprint(x-width/2,z-.12,width,.24),low,top,'#2b4d54');
 for(const dx of [-width*.36,width*.36])districtProp(site,'Sign support',airportFootprint(x+dx-.1,z-.1,.2,.2),y,low,'#7b8988');
 for(const side of [-1,1]){
  const edge=z+side*.137;
  const point=(u,v)=>[x-side*u,v-site.elev,edge];
  airportLettering(label,(width-1.4)/(label.length*4),.20,(u,v,w,h)=>airportAddFace(site,panel.shell,
   [point(u,low+.32+v),point(u+w,low+.32+v),point(u+w,low+.32+v+h),point(u,low+.32+v+h)],
   '#f2e6cd',[0,0,side]));
 }
}
function districtMarinaRamp(site){
 const [endX,endZ]=site.routes.get('W-P1').points[0],x=endX-18,half=2.5;
 const footprint=[[x,endZ-half],[endX,endZ-half],[endX,endZ+half],[x,endZ+half]];
 const deckY=Math.max(...footprint.map(([u,v])=>districtGround(site,u,v)))+.68-site.elev;
 const bottomY=districtGround(site,x,endZ)+.12-site.elev;
 const ramp=airportStructure(site,'Marina shore ramp',footprint,deckY,bottomY);
 const points=footprint.map(([u,v])=>[u,u===endX?deckY:bottomY,v]);
 airportAddFace(site,ramp.shell,points,'#b5a384',[0,1,0]);
 for(const [a,b,normal] of [[0,1,[0,0,-1]],[3,2,[0,0,1]]]){
  airportAddFace(site,ramp.shell,[points[a],points[b],
   [points[b][0],bottomY,points[b][2]],[points[a][0],bottomY,points[a][2]]],'#82735b',normal);
  const edge=points[a][2];
  airportAddFace(site,ramp.shell,[points[a],points[b],[endX,deckY+.64,edge],[x,bottomY+.64,edge]],'#ad9d82',normal);
 }
}
function districtFreight(site,id,name,x,z,w,d,h,rise,roof){
 const part=districtObject(site,id,name,x,z,w,d,h,{roof},rise,false);
 const doorHeight=Math.min(h-.35,4.9);
 for(let u=x+9;u<x+w-16;u+=16)districtDoor(site,part,u,8.3,doorHeight);
 if(id==='E02')for(let u=z+11;u<z+d-18;u+=19){
  districtDoor(site,part,u,7.6,doorHeight,'east');
  districtDoor(site,part,u,7.6,doorHeight,'west');
 }
 districtPlacard(site,part,name);
 return part;
}
function districtFindVacantLot(site,id,w,d,near){
 const ext=districtBounds(site.plan.zones[id].polygonLocalM);
 let best=null,distance=Infinity;
 for(let x=ext.x+8;x+w<ext.x+ext.w-8;x+=10)for(let z=ext.z+8;z+d<ext.z+ext.d-8;z+=10){
  const score=Math.hypot(x+w/2-near[0],z+d/2-near[1]);
  if(score>=distance)continue;
  const b={x,z,w,d};
  if(districtBlocked(site,b)||metroGardenPatches.some(g=>districtOverlaps(
   {x:site.x+x,z:site.z+z,w,d},{x:g.x,z:g.z,w:100,d:100},3)))continue;
  best=b;distance=score;
 }
 return best;
}
function districtShelter(site,id,x,z,w,d,name){
 const part=districtObject(site,id,name,x,z,w,d,5.35,{wall:'#a8ada3',roof:'#576d72'},.8);
 districtPlacard(site,part,name);
 return part;
}
function districtReserveStrips(site,id,count,color){
 const polygon=site.plan.zones[id].polygonLocalM,b=districtBounds(polygon);
 for(let i=0;i<count;i++){
  const x=b.x+3+(b.w-16)*terrainHash(i,131),z=b.z+3+(b.d-35)*terrainHash(i,225);
  const w=1.5+terrainHash(i,31)*4,d=9+terrainHash(i,69)*19;
  const area={x,z,w,d};
  if(!districtInParcel(site,id,area)||districtSamples(area).some(([u,v])=>districtWater(site,u,v)!==null))continue;
  if(site.id==='home'&&metroRoadIntersects({x:site.x+x,z:site.z+z,w,d}))continue;
  districtRect(site,x,z,w,d,color,1,true);
 }
 site.marks.push({id,kind:'landscape reserve',b});
}
function districtLamp(site,x,z,color,height=5.25){
 const y=districtGround(site,x,z);
 districtProp(site,'Street lantern',airportFootprint(x-.1,z-.1,.2,.2),y,y+height,'#667372');
 districtProp(site,'Lantern head',airportFootprint(x-.71,z-.25,1.4,.5),y+height-.28,y+height,'#a4a8a0');
 site.lights.push({p:[site.x+x, y+height-.32,site.z+z],color,size:1.65});
}
function buildWestCoastDistrict(s){
 // W01 — Passenger curb against the existing terminal's eastern apron.
 districtGroundArea(s,252,223,175,90,'#91968d',1);
 districtLocalLane(s,[[252,275],[440,275]],9);
 districtShelter(s,'W01',283,224,82,15,'WEST COAST');
 districtParking(s,'W01',463,171,108,69);
 districtAccess(s,'W01-PARK',[[519,276.9],[519,234]],8.5);
 districtRoadSign(s,533,257,'PARKING');
 districtLamp(s,418,283,'#ffe0ac');
 districtLamp(s,466,279,'#ffe0ac');

 // W02 — Shops along the loop and two rows of homes behind them.
 const coastWalls=['#c4b79d','#a4beba','#c2a69a','#d0c9b5','#a2b6b9'];
 const coastRoofs=['#516970','#746052','#708282','#864f46'];
 const homes=[[969,-251],[1029,-259],[1094,-238],[1260,-246],[1262,-169],[1253,-90],
  [1261,5],[1255,77],[1258,166],[1241,264],[1128,270],[965,275],
  [966,189],[968,101],[979,3],[986,-89],[1060,-144],[1071,132]];
 for(const [i,[x,z]] of homes.entries()){
  const part=districtStreetFront(s,'W02',i<3?'Harbor shop':'Harbor house',x,z,27+(i%3)*2,32-(i%3)*2,
   coastWalls[i%coastWalls.length],coastRoofs[i%coastRoofs.length]);
  if(i===1)districtPlacard(s,part,'HARBOR');
 }
 districtGroundArea(s,1007,-50,116,53,'#b1a896',1);
 districtLocalLane(s,[[900,-7],[1067,-7],[1198,-7]],2.6,'#bdb29a');
 districtRect(s,1019,-26,91,1.3,'#d6c9af',2);
 districtLamp(s,1064,-30,'#ffcb97');
 districtTrees(s,'W02',11,'broad');

 // W03 and W04 — Repair slips, quay and floating docks across the sampled bank.
 districtGroundArea(s,1186,822,343,152,'#959691',1);
 districtFreight(s,'W03','BOAT REPAIR',1208,933,86,52,6.9,2.4,'#67878a');
 districtFreight(s,'W03','MARINE WORKS',1405,756,92,52,6.2,2.1,'#986953');
 districtLamp(s,1485,1065,'#ffd298');
 districtGroundArea(s,1460,1055,65,41,'#aeab95',1);
 const quay=[[1452,1007],[1496,1026],[1524,1054],[1510,1082],[1482,1090]];
 districtAccess(s,'W03-QUAY',quay,4.2,'#d0b997');
 const fence=[[1445,1015],[1489,1040],[1506,1058]];
 for(const [x,z] of sampleGroundPath(fence,8)){
  const y=districtGround(s,x,z);
  districtProp(s,'Quay bollard',airportFootprint(x-.24,z-.24,.48,.48),y+.08,y+1.09,'#556961','#d8cbc0');
 }
 districtMarinaRamp(s);
 const fingerDocks=[[[1732,1090],[1732,956]],[[1790,1090],[1790,970]],[[1834,1118],[1926,1030]],[[1871,1160],[1970,1160]]];
 for(const points of fingerDocks)airportRibbon(points,2.7,poly=>{
  const sea=Math.max(...poly.map(([x,z])=>districtWater(s,x,z)??districtGround(s,x,z)));
  airportPrism(s,'Marina finger float',poly,sea+.53-s.elev,{...s.style,wall:'#8e7a65',roof:'#b6a58b'},{base:sea+.11-s.elev,glass:false});
 });
 for(const [i,[x,z]] of [[1740,1003],[1783,1044],[1798,992],[1844,1080],[1920,1172],[1951,1150]].entries()){
  const water=districtWater(s,x,z);
  if(water===null)continue;
  const hull=airportFootprint(x-1.8,z-5.7,3.6,11.4,1.2),col=coastRoofs[i%coastRoofs.length];
  districtProp(s,'Moored boat',hull,water+.08,water+1.08,col,'#dfdac6');
  districtProp(s,'Moored boat',airportFootprint(x-1.08,z-2.5,2.16,4.4,.35),water+1.08,water+1.87,'#728991','#e9e2d0');
  if(i%2===0)districtProp(s,'Moored boat',airportFootprint(x-.08,z+.37,.16,.16),water+1.87,water+5,'#c1bba5');
 }
 districtReserveStrips(s,'W05',44,'#83915e');
 // A low approach to the existing pyramid. Keep the landmark pad and sightline.
 const path=[[-1069,1880],[-1025,1975],[-1008,2140],[-985,2235]];
 airportRibbon(sampleGroundPath(path),3.9,q=>{
  if(q.every(([x,z])=>districtWater(s,x,z)===null))districtFace(s,q,'#c6ae84',1);
 });
 s.marks.push({id:'W06',kind:'park access'});
}
function buildEastfieldDistrict(s){
 // E01 — The stand surface and taxi spur participate in the normal ground model.
 const apron=s.plan.zones.E01.polygonLocalM,b=districtBounds(apron);
 districtGroundArea(s,b.x,b.z,b.w,b.d,'#969e9d',1);
 s.paved.push(apron);
 for(let z=1210;z<2120;z+=25)districtRect(s,137,z,250,.21,'#808887',2,true);
 districtRect(s,186,1225,.85,891,'#f0c866',4);
 districtRect(s,183,1844,29,1.1,'#edc665',4);
 for(const [i,z] of [1400,1618,1990].entries()){
  districtRect(s,185,z-.52,154,1.04,'#efc65e',4);
  districtRect(s,316,z-13,.8,26,'#ca8359',4);
  districtRect(s,286,z-6,24,12,'#7a8281',2);
  airportParkedJet(s,{px:290,pz:z,hd:270},['#97594a','#b0904b','#527b81'][i]);
  districtLamp(s,368,z+40,'#ffdfb3',10.8);
 }
 s.marks.push({id:'E01',kind:'cargo apron',b});
 // E02 — Three different hangar profiles and a land-side service court.
 districtGroundArea(s,428,1280,314,829,'#838b89',1);
 districtFreight(s,'E02','CARGO ONE',460,1300,146,99,10.2,2.8,'#9caaa9');
 districtFreight(s,'E02','CARGO TWO',463,1578,180,128,13.4,0,'#71828b');
 districtFreight(s,'E02','CARGO THREE',457,1830,184,164,10.5,4.4,'#859399');
 for(let j=0;j<12;j++){
  const x=682+(j%2)*25,z=j<4?1336+j*27:1547+(j-4)*67;
  const y=districtGround(s,x,z);
  districtProp(s,'Freight trailer',airportFootprint(x,z,2.55,13.7,.22),y+.25,y+3.74,
   j%3===0?'#a29a85':'#bdc4c0','#dce2d6');
  districtRect(s,x-1.7,z-.7,.17,17,'#cfbf95',3,true);
 }
 // Signed service crossing between the parking plane row and the truck court.
 districtAccess(s,'E02-CARGO',[[366,1766],[425,1766],[467,1766]],11.5);
 for(const x of [388,395,402,409,416])districtRect(s,x,1761.2,1.7,9.6,'#dec267',5);
 districtRoadSign(s,432,1778,'CARGO TRANSFER',16);
 districtLamp(s,672,1715,'#ffe2bb',9);
 districtLamp(s,680,1955,'#ffe2bb',9);

 // Separate public entry, roadside services and the maintenance end.
 districtGroundArea(s,262,402,282,69,'#838a86',1);
 districtAccess(s,'E03-ENTRY',[[295,490],[295,460],[315,443]],11);
 districtRoadSign(s,309,469,'DEPARTURES',13);
 districtParking(s,'E03',294,367,161,38);
 districtParking(s,'E03',524,570,147,82);
 const hotel=districtObject(s,'E03','Airport hotel',419,535,91,62,11.8,{wall:'#a9a18e',roof:'#65777b'});
 districtPlacard(s,hotel,'EASTFIELD');
 districtShelter(s,'E03',279,508,82,17,'DEPARTURES');
 districtLamp(s,379,474,'#ffe0af');
 districtLamp(s,568,523,'#ffe0af');
 const village=[[937,-387],[952,-255],[937,-142],[958,-45],[997,52],[1131,-409],[1137,-263],[1140,-118],[1127,35],[1121,150]];
 for(const [i,[x,z]] of village.entries()){
  const part=districtStreetFront(s,'E04','Bench service shop',x,z,29,23,
   ['#b19881','#9eaca8','#b4b1a0'][i%3],['#5e737c','#8d725f'][i%2]);
  if(i===3)districtPlacard(s,part,'CREW CAFE');
 }
 districtTrees(s,'E04',12,'broad');
 districtTrees(s,'E05',47,'pine');
 s.marks.push({id:'E05',kind:'protected foothills'});
 districtGroundArea(s,454,2335,255,238,'#89918a',1);
 districtFreight(s,'E06','MAINTENANCE',473,2375,115,81,7.25,2.45,'#9ba5a1');
 districtFreight(s,'E06','STORES',612,2575,86,62,6.2,1.8,'#7d9193');
 districtLamp(s,632,2445,'#ffdbab');
}
function buildHighridgeDistrict(s){
 districtGroundArea(s,-508,301,270,305,'#8c8c7d',1);
 districtFreight(s,'H01','HIGHRIDGE',-482,205,93,70,5.9,2.4,'#64746b');
 districtFreight(s,'H01','HANGAR',-348,540,99,72,5.6,2,'#7c7767');
 districtShelter(s,'H01',-373,371,54,38,'AIRSTRIP');
 districtParking(s,'H01',-473,509,68,44);
 districtLamp(s,-405,465,'#ffc887');

 // H02 follows the low western bench. Foundations step each footprint into the slope.
 districtParking(s,'H02',-726,-2771,77,45);
 districtLocalLane(s,[[-642,-2670],[-705,-2669],[-744,-2679],[-745,-2704],[-708,-2724]],6.4,'#777769');
 const lodge=districtStreetFront(s,'H02','Highridge lodge',-806,-2672,57,38,'#9f8160','#4e6055',5.8,2.9);
 districtPlacard(s,lodge,'RIDGE LODGE');
 for(const [i,[x,z]] of [[-801,-2861],[-743,-2855],[-678,-2840],[-801,-2762],[-794,-2585],
  [-726,-2604],[-784,-2503],[-715,-2506],[-798,-2435],[-720,-2419]].entries()){
  districtStreetFront(s,'H02','Mountain cabin',x,z,19+(i%3)*2,25,
   ['#9b805d','#af9170','#887965'][i%3],['#58624e','#745a4c','#514f45'][i%3],4.1);
 }
 districtLamp(s,-701,-2714,'#ffbc78');
 districtLamp(s,-740,-2633,'#ffbc78');

 // Choose the surveyed trail end for the low, terrain-supported lookout.
 const x=-740,z=1008,w=8,d=10,outline=airportFootprint(x,z,w,d);
 const heights=districtSamples({x,z,w,d}).map(([u,v])=>districtGround(s,u,v));
 const ground=Math.min(...heights),top=Math.max(...heights)+.56;
 const fits=districtInParcel(s,'H03',{x,z,w,d})&&heights.every(y=>top-y+1.06<=4);
 if(fits){
  const deck=airportPrism(s,'Highridge lookout deck',outline,top-s.elev,
   {...s.style,roof:'#ad9676'},{base:ground-.06-s.elev,glass:false});
  const rail=(u,v,w,d)=>airportPrism(s,'Lookout railing',airportFootprint(u,v,w,d),top+1.06-s.elev,
   s.style,{base:top+.85-s.elev,glass:false});
  rail(x,z+d-.21,w,.21);rail(x,z,.21,d);rail(x+w-.21,z,.21,d);
  s.placed.set('H03',[deck]);
  deck.parcelId='H03';deck.programHeight=top-ground+1.06;
  s.lights.push({p:[s.x+x+6,top+.58,s.z+z+8.6],color:'#ffc584',size:1.1});
 }
 districtReserveStrips(s,'H04',35,'#74876a');
 districtTrees(s,'H05',76,'pine');
 s.marks.push({id:'H05',kind:'preserved ridge'});
}
function buildMetroDistrict(s){
 // Use vacant parts of the existing street blocks and retain the original city water and layout.
 const arrival=districtFindVacantLot(s,'M01',63,42,[1020,2080]);
 if(arrival){
  districtParking(s,'M01',arrival.x,arrival.z,arrival.w,arrival.d);
  const aisle=arrival.z+arrival.d/2;
  districtAccess(s,'M01-PARK',[[1250,aisle],[arrival.x+11,aisle]],8);
  districtRoadSign(s,arrival.x+11,aisle-8,'ARRIVALS PARKING',16);
  districtLamp(s,arrival.x+1,arrival.z+arrival.d-1,'#ffe3b5');
  s.lots.push(arrival);
 }
 districtRoadSign(s,680,1790,'ARRIVALS',13);
 districtRoadSign(s,-680,1790,'FREIGHT',11);
 const pavilion=districtFindVacantLot(s,'M01',36,21,[923,2080]);
 if(pavilion)districtShelter(s,'M01',pavilion.x,pavilion.z,pavilion.w,pavilion.d,'ARRIVALS');
 for(const [w,d,name,near] of [[61,37,'GROUND SERVICE',[-1170,1570]],[39,29,'SERVICE BAY',[-930,1610]]]){
  const b=districtFindVacantLot(s,'M02',w,d,near);
  if(b)districtFreight(s,'M02',name,b.x,b.z,b.w,b.d,7.5,1.6,'#778582');
 }
 const q=districtFindVacantLot(s,'M03',43,32,[1220,2790]);
 if(q){
  const part=districtObject(s,'M03','Airport hotel',q.x,q.z,q.w,q.d,16.5,{wall:'#9aada9',roof:'#637d7d'});
  districtPlacard(s,part,'METRO HOTEL');
 }
 districtReserveStrips(s,'M04',28,'#819271');
}
const districtBuilders={coast:buildWestCoastDistrict,east:buildEastfieldDistrict,ridge:buildHighridgeDistrict,home:buildMetroDistrict};
for(const site of airportDistricts){
 site.existing=buildings.concat(metroBuildings).filter(b=>Math.abs(b.x-site.x)<4600&&Math.abs(b.z-site.z)<4300);
 districtRoutes(site);
 districtBuilders[site.id](site);
 districtFinish(site);
}
