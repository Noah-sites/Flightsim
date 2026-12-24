'use strict';
// Airport campus and individually landscaped sightseeing districts.
// All hard structures are added before the collision BVH is constructed.
const sceneryGround=[],scenerySites=[];
const waterColors=new Set(['#477e95','#54869a','#5190a1']);
const siteStyles={
 'Eiffel Tower':'park','Great Pyramid of Giza':'desert','Statue of Liberty':'island','Big Ben':'urban','Leaning Tower of Pisa':'plaza','Christ the Redeemer':'hill','Taj Mahal':'garden','Sydney Opera House':'harbor','Burj Khalifa':'urban','Tokyo Tower':'urban','Colosseum':'ruins','CN Tower':'urban','Space Needle':'urban','Petronas Towers':'urban','Moai of Rapa Nui':'grass','Golden Gate Bridge':'bridge','Stonehenge':'grass','Chichen Itza':'jungle','Empire State Building':'urban','Sagrada Familia':'urban','Washington Monument':'mall','Brandenburg Gate':'plaza','Angkor Wat':'jungle','Tower Bridge':'bridge','Mount Rushmore':'rock','Louvre Pyramid':'plaza','Shanghai Tower':'urban'
};
const airportExclusion=(x,z)=>airportReserved(x,z)||Math.abs(x)<500&&z>-450&&z<3400;
const launchExclusion=(x,z)=>Math.hypot(x-PAD.x,z-PAD.z)<210;
function groundPatch(v,color,layer=0){const x=v.reduce((a,q)=>a+q[0],0)/v.length,z=v.reduce((a,q)=>a+q[1],0)/v.length;sceneryGround.push({x,z,r:Math.max(...v.map(q=>Math.hypot(q[0]-x,q[1]-z))),color,water:waterColors.has(color),v:v.map(([x,z])=>[x,(waterColors.has(color)?0:terrainHeight(x,z))+.11+layer*.09,z]),layer})}
function groundRect(x,z,w,d,color,layer=0){groundPatch([[x,z],[x+w,z],[x+w,z+d],[x,z+d]],color,layer)}
function groundRing(x,z,rx,rz,color,layer=0,n=32){groundPatch(Array.from({length:n},(_,i)=>{const a=2*Math.PI*i/n;return [x+rx*Math.cos(a),z+rz*Math.sin(a)]}),color,layer)}
function groundRoad(x,z,x2,z2,w,color='#646d70',layer=1){const l=Math.hypot(x2-x,z2-z)||1,dx=-(z2-z)/l*w/2,dz=(x2-x)/l*w/2;groundPatch([[x+dx,z+dz],[x2+dx,z2+dz],[x2-dx,z2-dz],[x-dx,z-dz]],color,layer)}
function sceneBuilding(x,z,w,d,h,col,detail='windows',roof='#89989c'){
 const center=[x+w/2,z+d/2],base=Math.min(terrainHeight(x,z),terrainHeight(x+w,z),terrainHeight(x+w,z+d),terrainHeight(x,z+d));
 if(metroBay(...center)||launchExclusion(...center)||Math.abs(center[0])<90&&center[1]>=-100&&center[1]<=2900)return;
 buildings.push({x,z,w,d,h,col,base,detail,roof})
}
function sceneTree(x,z,h=12,kind='broad'){
 if(metroBay(x,z)||launchExclusion(x,z)||airportExclusion(x,z))return;
 trees.push({x,z,h,base:terrainHeight(x,z),kind})
}
// Bay strips use the same section geometry as the shoreline mask. They share
// edges exactly; no giant decorative rectangle or invisible water gaps.
for(const sections of [BAY_SECTIONS,RIVER_SECTIONS,JFK_INLET_SECTIONS])for(let i=1;i<sections.length;i++){
 const [za,xa,wa]=sections[i-1],[zb,xb,wb]=sections[i];
 groundPatch([[xa-wa,za],[xa+wa,za],[xb+wb,zb],[xb-wb,zb]],'#477e95',2);
}
groundRing(LIBERTY_ISLAND.x,LIBERTY_ISLAND.z,LIBERTY_ISLAND.rx,LIBERTY_ISLAND.rz,'#b9b6a4',3,64);
groundRing(LIBERTY_ISLAND.x,LIBERTY_ISLAND.z,LIBERTY_ISLAND.rx-12,LIBERTY_ISLAND.rz-12,'#819b67',4,64);
// Commercial piers, quay aprons and warehouses follow the eastern shore.
const portSites=[];
for(const z of [-420,2650,3500,5150]){
 const section=baySection(z);if(!section)continue;const shore=section[0]+section[1],length=145,width=25;
 // Solid pier deck doubles as a physical obstacle; the water mask matches it.
 groundRect(shore-length,z-width/2,length+20,width,'#9c9d94',6);
 buildings.push({x:shore-length,z:z-width/2,w:length+20,d:width,h:2.1,base:0,col:'#9c9d94',roof:'#b0b0a5'});
 if(!metroBay(shore+75,z)){sceneBuilding(shore+34,z-37,75,74,14,'#a2a6a2','hangar','#78868a');portSites.push({x:shore+65,z,r:120})}
}
for(const z of [390,650,2180,2500])for(const x of [-575,505]){
 if(Math.abs(x)<500)continue;
 sceneBuilding(x,z,60,90,12,'#a9b3b3','hangar','#76848a');
}
// Airport hardscape, all coordinates aligned with unchanged runway 36.
for(const b of [
 [180,650,180,100,25,'#b3bdc2','hangar','#8c9aa4'],[180,800,180,100,25,'#b8c1c6','hangar','#7b8996'],
 [258,1050,140,330,22,'#b9c8cd','windows','#8c9eaa'],[210,1190,50,48,22,'#aabac2','windows','#96a9b3'],
 [285,1500,42,42,58,'#b0b8b9','windows','#657d88'],[277,1492,58,58,11,'#526d7d','windows','#718896'],
 [250,1870,115,140,19,'#a5afb3','hangar','#748591'],[-340,1220,155,115,21,'#b6bcbd','hangar','#84939b'],
 [-340,1390,155,115,21,'#aeb8be','hangar','#84939b'],[-385,2000,130,80,16,'#aab3b6','hangar','#89969d']
])sceneBuilding(...b);
// Control cab sits atop the tower, with physical collision bounds.
const towerCab=buildings.find(b=>b.x===277&&b.z===1492);if(towerCab)towerCab.base=58;
const airportGroundKey={};
function airportGroundPolygons(){
 rect(-510,-420,1020,3600,'#7e965f',.035);
 rect(-39,-35,78,2870,'#555e63',.07);rect(-32,0,64,2800,'#343e46',.09);
 for(const x of [-30,28])rect(x,0,2,2800,'#f1f0e6',.12);
 for(let z=70;z<2700;z+=65)rect(-.85,z,1.7,31,'#e9e9df',.12);
 for(let i=0;i<8;i++){const x=-25+i*7;rect(x,12,3.5,28,'#f6f5e9',.12);rect(x,2755,3.5,28,'#f6f5e9',.12)}
 for(const s of [-1,1]){rect(s*13-3,300,6,45,'#f0f0e6',.12);rect(s*13-3,2455,6,45,'#f0f0e6',.12)}
 // Parallel taxiways, connecting taxiways, aprons and painted guidance.
 for(const x of [-118,96]){rect(x,75,26,2650,'#60696d',.08);rect(x+12,75,1.5,2650,'#e5bf56',.13)}
 for(const z of [130,590,1320,2180,2640]){rect(-118,z,240,24,'#60696d',.075);rect(-118,z+11,88,1.5,'#e6c15b',.135);rect(32,z+11,90,1.5,'#e6c15b',.135)}
 // Repaint runway over taxiway crossings to keep its markings continuous.
 rect(-32,0,64,2800,'#343e46',.10);for(const x of [-30,28])rect(x,0,2,2800,'#f1f0e6',.14);for(let z=70;z<2700;z+=65)rect(-.85,z,1.7,31,'#e9e9df',.14);
 for(let i=0;i<8;i++){const x=-25+i*7;rect(x,12,3.5,28,'#f6f5e9',.14);rect(x,2755,3.5,28,'#f6f5e9',.14)}
 for(const s of [-1,1]){rect(s*13-3,300,6,45,'#f0f0e6',.14);rect(s*13-3,2455,6,45,'#f0f0e6',.14)}
 rect(122,540,280,1570,'#899195',.075);rect(-405,1070,287,1110,'#838e92',.075);
 for(let z=1080;z<=1430;z+=70){rect(128,z,107,1.8,'#e6c367',.13);rect(229,z-11,2,22,'#e6c367',.13);rect(138,z-24,1,48,'#d4d7d6',.13)}
 for(let z=1120;z<2100;z+=105)rect(-180,z,53,1.5,'#e4c66d',.13);
 for(const [x,from,to] of [[-455,400,2660],[440,400,700],[440,1800,2660]]){
  rect(x,from,15,to-from,'#566369',.08);
  for(let z=from+20;z<to-10;z+=45)rect(x+7,z,1,20,'#b5bdba',.13);
 }
 for(let z=-300;z<0;z+=45)rect(-13,z,26,.8,'#b8c6c6',.09);
}
function drawAirportGround(){
 const distance=Math.hypot(cam.x,cam.z-1400);
 if(distance>renderRange('airport')+1800)return;
 if(extendedRenderDistance()&&distance>12500){drawAirportOutline(airports[0]);return}
 if(gpuFrame)gpuStatic(airportGroundKey,()=>gpuCaptureFaces(airportGroundPolygons));else airportGroundPolygons();
 for(let z=0;z<2800;z+=90)for(const s of [-1,1])airportLight([s*35,.3,z],1.5,'#fffbd2');
 for(let z=-300;z<0;z+=45)for(let x=-12;x<=12;x+=6)airportLight([x,.4,z],1,'#fff3c0');
}
function airportLight(point,size,color){
 if(dark>.08)return;
 if(trans(point)[2]>5)worldSprite(point,size,color,false);
}
// A curated landscape for each original landmark, with themed ground,
 // walkways, water, trees and small surrounding buildings.
for(const l of [...landmarks,{name:'Gateway Arch',x:950,z:1250,radius:425}]){
 const style=siteStyles[l.name]||'park',urban=style==='urban',radius=l.name==='Tokyo Tower'?66.95304657786882:l.name==='Louvre Pyramid'?29.12111916882061:l.radius,r=urban?Math.max(70,radius+35):Math.max(100,radius+75),x=l.x,z=l.z;
 scenerySites.push({x,z,r:r+(urban?25:70),name:l.name,style});
 if(style==='bridge'){
  const golden=l.name==='Golden Gate Bridge',waterWidth=golden?1966:155,waterLength=golden?2200:650,half=golden?1368.5:122;
  // The water runs north/south and the bridge crosses it east/west.
  // Both bridges cross existing geographic waterways.
  for(const s of [-1,1]){
   // Bank roads are supplied by the regional network.
   groundRoad(x+s*half,z,x+s*(half+120),z,golden?27.4:19,'#62696f',3);
  }
 }else if(style==='island'||style==='harbor'){
 if(style==='island'){groundRoad(x-80,z,x+80,z,5,'#d0c7ae',5);groundRoad(x,z-80,x,z+80,5,'#d0c7ae',5);}
 else{const shore=baySection(z),bank=shore[0]+shore[1];groundRect(bank+8,z-100,x+r-bank-8,200,'#b1b8b6',3);groundRoad(bank+20,z,x+r,z,14,'#777e80',4);}
 }else{
  const palette={desert:'#cfba8e',plaza:'#bcb6a5',urban:'#aab1ad',ruins:'#b8a98d',rock:'#97958a',hill:'#738b5e',jungle:'#587954',garden:'#74955f',grass:'#8ca26b',mall:'#809a65',park:'#819b67'};
  if(style==='hill'){groundRing(x,z,35,30,'#b5afa2',2,24);groundRoad(x-32,z,x+32,z,5,'#d1c8b7',3)}else if(style==='rock'){groundRing(x,z,45,36,'#97958a',1,24)}else if(urban)groundRect(x-r,z-r,2*r,2*r,palette[style],1);else groundRing(x,z,r*1.16,r*1.05,palette[style]||palette.park,1);
  if(['urban','plaza','ruins'].includes(style)){groundRect(x-r*.73,z-r*.73,r*1.46,r*1.46,'#c6c0ae',2);for(const s of [-1,1]){groundRoad(x+s*r,z-r,x+s*r,z+r,15,'#677175',3);groundRoad(x-r,z+s*r,x+r,z+s*r,15,'#677175',3)}}
  if(style==='garden'||style==='mall'||style==='park'){for(const s of [-1,1]){groundRoad(x,z+s*r*.45,x,z+s*r*.96,19,'#d0c7ae',3);groundRoad(x+s*r*.45,z,x+s*r*.96,z,15,'#d0c7ae',3)}if(style==='garden'||style==='mall'){const length=r*.36;groundRect(x-10,z+r*.48,20,length,'#5190a1',4);groundRect(x-15,z-r*.84,30,length,'#5190a1',4)}}
  if(style==='desert'){for(let i=0;i<9;i++){const a=i*2.4;groundRing(x+Math.cos(a)*r*.83,z+Math.sin(a)*r*.83,38,17,'#dbc8a1',3,10)}}
  if(style==='rock'){for(let i=0;i<10;i++){const a=i*2.4;groundRing(x+Math.cos(a)*r*.8,z+Math.sin(a)*r*.8,16,12,i%2?'#aaa69a':'#777d73',3,9)}}
 }
 if(!['desert','bridge','rock','island','harbor'].includes(style)){
  const count=style==='jungle'?26:style==='urban'?4:15;
  for(let i=0;i<count;i++){const a=i*Math.PI*2/count+.1,rr=r*(.96+.18*rand());sceneTree(x+rr*Math.cos(a),z+rr*Math.sin(a),9+rand()*11,style==='jungle'?'palm':'broad')}
 }
 if(style==='urban'&&metroProfile(x,z).urban<.25)for(let i=0;i<5;i++){const a=i*2*Math.PI/5+.35,rr=r+65,bx=x+Math.cos(a)*rr,bz=z+Math.sin(a)*rr;if(scenerySites.some(s=>s.x!==x&&Math.hypot(bx-s.x,bz-s.z)<s.r))continue;sceneBuilding(bx-18,bz-20,36,40,18+rand()*42,'#a2adb1','windows','#85949b')}
}
// A dedicated long, flat lake for water approaches and later floatplanes.
groundRing(5400,-4400,1420,780,'#8e9c78',1,64);groundRing(5400,-4400,1320,690,'#477e95',2,64);
scenerySites.push({x:5400,z:-4400,r:1500});
// Small groves rather than uniformly scattered trees, away from built sites.
for(let i=0;i<65;i++){
 const x=-9500+rand()*19000,z=-8000+rand()*21500;
 if(metroProfile(x,z).urban>.3||scenerySites.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+150)||airportExclusion(x,z)||launchExclusion(x,z)||terrainWater(x,z))continue;
 for(let j=0;j<5;j++){const tx=x+(rand()-.5)*190,tz=z+(rand()-.5)*190;if(!scenerySites.some(s=>Math.hypot(tx-s.x,tz-s.z)<s.r))sceneTree(tx,tz,9+rand()*13,'conifer')}
}
// Independent deterministic forest; no changes to city random sequence.
for(let i=0;i<240;i++){
 const a=i*2.399963229728653,r=140+Math.sqrt((i+.5)/240)*1250;
 const x=-11700+Math.cos(a)*r,z=8800+Math.sin(a)*r*.85;
 if(terrainHeight(x,z)>105&&!terrainWater(x,z)&&!metroBay(x,z))sceneTree(x,z,8+terrainHash(i,183)*13,'broad');
}
sceneryGround.sort((a,b)=>a.layer-b.layer);
// Shared airport architecture and collision boxes.
for(const a of airports.slice(1).filter(a=>!a.style)){
 for(const b of airportCampus(a).blocks)sceneBuilding(a.x+b.x,a.z+b.z,b.w,b.d,b.h,b.col,b.detail,b.roof);
}
// Small, deterministic suburban centres outside the DFW airport boundary.
for(const [cx,cz] of [[-3800,-19000],[9500,-18800]]){
 for(let i=0;i<9;i++)for(let j=0;j<8;j++){
  const x=cx+(i-4)*135,z=cz+(j-4)*140;if(airportReserved(x,z)||terrainWater(x,z))continue;
  const h=12+terrainHash(i+cx,j+cz)*35;
  sceneBuilding(x+12,z+15,62,65,h,'#a4a7a3','windows','#8e9594');
  if(j<7)groundRoad(x,z,x,z+140,12,'#687277',2);
  if(i<8)groundRoad(x,z,x+135,z,12,'#687277',2);
 }
}
sceneryGround.sort((a,b)=>a.layer-b.layer);
function drawSceneryGround(){
 for(const g of sceneryGround){if(Math.hypot(g.x-cam.x,g.z-cam.z)>renderRange('scenery')+g.r)continue;const q=trans([g.x,g.centerY??=(terrainHeight(g.x,g.z)),g.z]);if(q[2]+g.r<2)continue;poly(g.v,g.color)}
}
function drawSceneryTree(t){
 const {x,z,h}=t,y=t.base||0,r=h*.22;
 poly([[x-r*.14,y,z],[x+r*.14,y,z],[x+r*.14,y+h*.6,z],[x-r*.14,y+h*.6,z]],'#77634b');
 poly([[x,y,z-r*.14],[x,y,z+r*.14],[x,y+h*.6,z+r*.14],[x,y+h*.6,z-r*.14]],'#77634b');
 const c=t.kind==='palm'?'#608e5a':t.kind==='conifer'?'#426b4b':'#547f50';
 for(const a of [0,Math.PI/2]){const dx=Math.cos(a)*r,dz=Math.sin(a)*r;
 if(t.kind==='conifer'){for(const k of [0,.25])poly([[x-dx*(1-k),y+h*(.22+k),z-dz*(1-k)],[x+dx*(1-k),y+h*(.22+k),z+dz*(1-k)],[x,y+h*(.75+k),z]],c)}
 else poly([[x-dx,y+h*.45,z-dz],[x-dx*.75,y+h*.81,z-dz*.75],[x,y+h,z],[x+dx*.75,y+h*.81,z+dz*.75],[x+dx,y+h*.45,z+dz]],c)}
}
