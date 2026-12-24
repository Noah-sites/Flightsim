'use strict';

// Built after the terrain, water and Metro lots, before the world BVH is baked.
const districtStyles={
 coast:{wall:'#a5b5b0',roof:'#567783',glass:'#3d6271',pane:'#6d9ba5',frame:'#ddd9c4',edge:'#606e67',trim:'#e8e0c6'},
 east:{wall:'#a6adb0',roof:'#737f86',glass:'#48616d',pane:'#6a8490',frame:'#cfd1c6',edge:'#5a6870',trim:'#d4c9ae'},
 ridge:{wall:'#93795e',roof:'#494f46',glass:'#50483b',pane:'#746953',frame:'#c9b48e',edge:'#5d5343',trim:'#d3bd91'},
 home:{wall:'#a6aaa1',roof:'#6c7e7c',glass:'#425d66',pane:'#68808a',frame:'#c1cbc5',edge:'#627271',trim:'#cdd0bc'}
};
const districtGroundCell=320;
const airportDistricts=Object.entries(airportDistrictPlan).map(([id,plan])=>{
 const {x,z,elev}=airports.find(a=>a.id===id);
 return {id,x,z,elev,plan,structures:[],props:[],lights:[],tiles:new Map(),paved:[],lots:[],marks:[],
  routes:new Map(),placed:new Map(),connections:[],style:districtStyles[id]};
});
function districtSite(id){return airportDistricts.find(s=>s.id===id)}
function districtGround(site,x,z){return terrainHeight(site.x+x,site.z+z)}
function districtWater(site,x,z){return waterAt(site.x+x,site.z+z)}
function districtBounds(poly){
 const x=Math.min(...poly.map(p=>p[0])),z=Math.min(...poly.map(p=>p[1]));
 return {x,z,w:Math.max(...poly.map(p=>p[0]))-x,d:Math.max(...poly.map(p=>p[1]))-z};
}
function districtSamples({x,z,w,d}){
 return [[x,z],[x+w,z],[x+w,z+d],[x,z+d],[x+w/2,z],[x+w,z+d/2],
  [x+w/2,z+d],[x,z+d/2],[x+w/2,z+d/2]];
}
function districtInParcel(site,id,b){
 const {polygonLocalM:t}=site.plan.zones[id];
 return districtSamples(b).every(([x,z])=>airportContains(t,x,z));
}
function districtOverlaps(a,b,pad=0){
 return a.x+a.w+pad>b.x&&a.x-pad<b.x+b.w&&a.z+a.d+pad>b.z&&a.z-pad<b.z+b.d;
}
function districtBlocked(site,b,withRoads=true){
 const q={...b,x:site.x+b.x,z:site.z+b.z};
 if(site.lots.some(o=>districtOverlaps(b,o,1))||site.existing.some(o=>districtOverlaps(q,o,1.7)))return true;
 if(districtSamples(b).some(([x,z])=>Object.values(site.plan.safeguards).some(r=>airportContains(r,x,z))))return true;
 if(!withRoads)return false;
 return metroRoadIntersects(q,1)||[...site.routes.values()].some(r=>
  r.kind!=='reuse'&&r.points.slice(1).some(([x,z],i)=>segmentBox(...r.points[i],x,z,b,r.widthM/2+2)));
}
function districtFace(site,poly,color,layer=0,near=false,fixedHeight=null){
 const v=poly.map(([x,z])=>[site.x+x,(fixedHeight??districtGround(site,x,z))+.11+layer*.041,site.z+z]);
 const {x,z,w,d}=districtBounds(poly),wx=site.x+x+w/2,wz=site.z+z+d/2;
 const i=Math.floor(wx/districtGroundCell),j=Math.floor(wz/districtGroundCell),key=i+','+j;
 if(!site.tiles.has(key))site.tiles.set(key,{x:(i+.5)*districtGroundCell,z:(j+.5)*districtGroundCell,faces:[],detail:[]});
 site.tiles.get(key)[near?'detail':'faces'].push({v,color,layer});
}
function districtRect(site,x,z,w,d,color,layer=0,near=false,fixedHeight=null){
 districtFace(site,airportFootprint(x,z,w,d),color,layer,near,fixedHeight);
}
function districtGroundArea(site,x,z,w,d,color,layer=0,fixedHeight=null){
 const sample=districtSamples({x,z,w,d}).map(([u,v])=>districtGround(site,u,v));
 const span=fixedHeight!==null||Math.max(...sample)-Math.min(...sample)<.12?144:64;
 const nx=Math.ceil(w/span),nz=Math.ceil(d/span);
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  districtRect(site,x+w*i/nx,z+d*j/nz,w/nx,d/nz,color,layer,false,fixedHeight);
 }
}
function districtLightsAlong(site,points,spacing,offset,height,color){
 let next=12;
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],[u,v]=points[i],length=Math.hypot(u-x,v-z);
  if(length<.01)continue;
  for(;next<length;next+=spacing){
   const fraction=next/length,px=mix(x,u,fraction)-(v-z)*offset/length,pz=mix(z,v,fraction)+(u-x)*offset/length;
   const floor=districtWater(site,px,pz)??districtGround(site,px,pz);
   if(height>2)districtLamp(site,px,pz,color,height);
   else site.lights.push({p:[site.x+px,floor+height,site.z+pz],color,size:.95});
  }
  next-=length;
 }
}
function districtCurbLights(site,siteRoute){
 const {kind,widthM,points}=siteRoute;
 if(kind==='taxi'){
  for(const side of [-1,1])districtLightsAlong(site,points,26,side*(widthM/2+.45),.36,'#63a8ff');
 }else if(kind==='new'||kind==='reuse'){
  districtLightsAlong(site,points,kind==='reuse'?210:site.id==='ridge'?305:140,widthM/2+1.5,5.6,site.id==='ridge'?'#ffc380':'#ffe0a5');
 }
}
function districtRoutes(site){
 for(const r of site.plan.routes){
  const points=r.centerlineLocalM;
  site.routes.set(r.id,{...r,points});
  const sampled=r.kind==='pier'?points:sampleGroundPath(points),width=r.widthM;
  if(r.kind==='pier'){
   airportRibbon(sampled,width,q=>{
    const sea=Math.max(...q.map(([x,z])=>districtWater(site,x,z)??districtGround(site,x,z)));
    airportPrism(site,'Marina floating boardwalk',q,sea-site.elev+.68,
     {...site.style,wall:'#857b68',roof:'#b4a68d'},{base:sea-site.elev+.18,glass:false});
   });
   districtLightsAlong(site,points,28,width*.42,.87,'#ffd9a3');
   site.marks.push({id:'W04',kind:'marina'});
   continue;
  }
  if(r.kind!=='reuse'&&r.id!=='H-R1'){
   const material=r.kind==='path'?'#b1a18a':r.kind==='taxi'?'#676e70':'#555e61';
   if(r.kind==='new')airportRibbon(sampled,width+3,q=>districtFace(site,q,'#777b71',1));
   airportRibbon(sampled,width,q=>districtFace(site,q,material,2));
  }
  if(r.kind==='taxi'){
   airportRibbon(sampled,1,q=>districtFace(site,q,'#f2c562',4));
   airportRibbon(sampled,width,q=>site.paved.push(q));
  }else if(r.kind!=='path'){
   for(let i=0;i<sampled.length-1;i+=2){
    const from=sampled[i],to=sampled[i+1],end=from.map((n,j)=>mix(n,to[j],.44));
    airportRibbon([from,end],.23,q=>districtFace(site,q,r.kind==='reuse'?'#ddd1a4':'#d9c89a',4,true));
   }
  }
  districtCurbLights(site,{...r,points});
 }
}
function districtObject(site,id,name,x,z,w,d,height,material={},roofRise=0,glass=true){
 const b={x,z,w,d},zone=site.plan.zones[id],samples=districtSamples(b);
 if(height+roofRise>zone.maxNewStructureHeightM||!districtInParcel(site,id,b)||
    districtBlocked(site,b)||samples.some(([u,v])=>districtWater(site,u,v)!==null))return null;
 const heights=samples.map(([x,z])=>districtGround(site,x,z)-site.elev);
 const floor=Math.max(...heights)+.13,base=Math.min(...heights)-.08,wallTop=floor+height;
 if(floor-base>7.5)return null;
 const palette={...site.style,...material};
 if(floor-base>.85){
  airportPrism(site,name+' foundation',airportFootprint(x,z,w,d),floor,
   {...palette,wall:palette.edge,roof:palette.edge},{base,glass:false});
 }
 const part=airportPrism(site,name,airportFootprint(x,z,w,d),wallTop,palette,{base:floor-base>.85?floor:base,glass});
 if(roofRise){
  part.shell.pop(); // Replace the flat top with the two slopes and the end walls.
  const center=x+w/2,top=wallTop+roofRise;
  const tip=(u,v)=>[u,top,v],eave=(u,v)=>[u,wallTop,v];
  airportAddFace(site,part.shell,[eave(x,z),tip(center,z),tip(center,z+d),eave(x,z+d)],palette.roof,[-roofRise,w/2,0]);
  airportAddFace(site,part.shell,[tip(center,z),eave(x+w,z),eave(x+w,z+d),tip(center,z+d)],palette.roof,[roofRise,w/2,0]);
  for(const [edge,side] of [[z,-1],[z+d,1]]){
   airportAddFace(site,part.shell,[eave(x,edge),eave(x+w,edge),tip(center,edge)],palette.wall,[0,0,side]);
  }
  part.height=top;
 }
 part.groundY=site.elev+floor;
 part.parcelId=id;
 part.programHeight=height+roofRise;
 site.lots.push(b);
 if(!site.placed.has(id))site.placed.set(id,[]);
 site.placed.get(id).push(part);
 return part;
}
function districtPlacard(site,part,name,face='south'){
 if(!part)return;
 const {x,z,w,d}=districtBounds(part.footprint),north=face==='north',s=north?1:-1,bar=Math.min(w*.71,name.length*1.18);
 const mid=x+w/2,edge=north?z+d+.25:z-.25,height=part.groundY-site.elev+Math.min(4.3,part.programHeight*.5);
 const panel=(u,y,width,h,color)=>airportAddFace(site,part.detail,
  [[mid-s*u,y,edge],[mid-s*(u+width),y,edge],[mid-s*(u+width),y+h,edge],[mid-s*u,y+h,edge]],
  color,[0,0,s]);
 panel(-bar/2-.5,height-.13,bar+1,1.18,'#34434a');
 airportLettering(name,bar/(name.length*4),.17,(left,low,w,h)=>panel(left,height+low,w,h,'#f2e6cd'));
}
function districtDoor(site,part,offset,width,height,side='south'){
 if(!part)return;
 const b=districtBounds(part.footprint),y=part.groundY-site.elev;
 const normal=side==='east'?[1,0,0]:side==='west'?[-1,0,0]:[0,0,-1];
 function point(u,h){
  if(side==='east')return [b.x+b.w+.16,h,u];
  if(side==='west')return [b.x-.16,h,u];
  return [u,h,b.z-.16];
 }
 function paint(x,w,y,h,color){
  airportAddFace(site,part.detail,[point(x,y),point(x+w,y),point(x+w,y+h),point(x,y+h)],color,normal);
 }
 paint(offset,width,y,height,'#434e54');
 for(let t=1;t<height;t+=.65)paint(offset,width,y+t,.085,'#87928e');
 paint(offset-.2,.22,y,height,'#c3bbb0');paint(offset+width,.22,y,height,'#c3bbb0');
}
function districtProp(site,name,poly,base,top,wall,roof=wall){
 const part=airportPrism(site,name,poly,top-site.elev,{...site.style,wall,roof},{base:base-site.elev,glass:false});
 site.structures.pop();
 site.props.push(part);
 return part;
}
function districtParking(site,id,x,z,w,d,rows=2){
 const b={x,z,w,d};
 if(!districtInParcel(site,id,b)||districtSamples(b).some(([u,v])=>districtWater(site,u,v)!==null))return;
 districtGroundArea(site,x,z,w,d,'#777b78',1);
 const colors=['#bebeb4','#486472','#864d42','#aab1af','#738171'];
 for(let row=0;row<rows;row++){
  const back=z+3+row*(d-6)/rows;
  for(let i=3;i<w-5;i+=3.15){
   const u=x+i,v=back+(row===0?.6:1.2);
   districtRect(site,u,back,.14,5,'#d9d5bd',3,true);
   if(terrainHash(site.x+u,site.z+v)<.68)continue;
   const y=districtGround(site,u+1.37,v+2.25);
   districtProp(site,'Parked car',airportFootprint(u+.55,v,1.83,4.48,.29),y+.14,y+1.45,colors[Math.floor(terrainHash(u,v)*colors.length)]);
  }
 }
 site.marks.push({id,kind:'parking',b});
}
function districtTrees(site,id,count,kind){
 const polygon=site.plan.zones[id].polygonLocalM,b=districtBounds(polygon);
 for(let i=0,planted=0;i<count*6&&planted<count;i++){
  const x=b.x+terrainHash(i,19)*b.w,z=b.z+terrainHash(i,271)*b.d;
  if(!districtInParcel(site,id,{x:x-3,z:z-3,w:6,d:6})||districtBlocked(site,{x:x-1,z:z-1,w:2,d:2})||districtWater(site,x,z)!==null||
     Object.values(site.plan.safeguards).some(p=>airportContains(p,x,z)))continue;
  const y=districtGround(site,x,z),h=3.6+terrainHash(i,177)*5;
  if(Math.abs(districtGround(site,x-6,z+6)-y)>4)continue;
  const radius=h*(kind==='pine'?.29:.43),color=kind==='pine'?'#476454':'#66885b';
  const part=districtProp(site,'District grove',airportFootprint(x-.14,z-.14,.28,.28),y,y+h*.7,'#6d654f');
  const point=(angle,r,y)=>[x+Math.cos(angle)*r,y-site.elev,z+Math.sin(angle)*r];
  const n=kind==='pine'?5:6;
  for(let j=0;j<n;j++){
   const a=j*2*Math.PI/n,c=(j+1)*2*Math.PI/n;
   airportAddFace(site,part.shell,[point(a,radius,y+h*.34),point(c,radius,y+h*.34),point(0,.05,y+h)],color);
   part.shell.at(-1).twoSided=true;
  }
  part.radius=radius;part.height=y+h-site.elev;planted++;
 }
}
function districtFinish(site){
 for(const tile of site.tiles.values()){
  tile.faces.sort((a,b)=>a.layer-b.layer);
  tile.detail.sort((a,b)=>a.layer-b.layer);
  tile.horizon=tile.faces.filter(({v})=>{
   const b=districtBounds(v.map(([x,,z])=>[x,z]));
   return b.w*b.d>=125;
  });
 }
 const propsByCell=new Map();
 for(const p of site.props){
  const range=p.name==='District grove'?2400:p.name==='Moored boat'?2600:830;
  const i=Math.floor(p.x/districtGroundCell),j=Math.floor(p.z/districtGroundCell),key=[i,j,range].join(',');
  if(!propsByCell.has(key))propsByCell.set(key,{x:(i+.5)*districtGroundCell,z:(j+.5)*districtGroundCell,range,parts:[],faces:[]});
  const cell=propsByCell.get(key);
  cell.parts.push(p);
  cell.faces.push(...p.shell);
 }
 site.propCells=[...propsByCell.values()];
}
function airportDistrictPaved(x,z){
 const s=districtSite('east');
 if(Math.abs(x-s.x)>450||z<s.z+1100||z>s.z+2180)return false;
 return s.paved.some(poly=>airportContains(poly,x-s.x,z-s.z));
}
function airportDistrictCollisionFaces(){
 return airportDistricts.flatMap(site=>site.structures.flatMap(p=>p.shell.filter(f=>f.physical!==false)));
}
function airportDistrictCameraHeight(x,y,z){
 for(const s of airportDistricts){
  if(Math.abs(s.x-x)>4000||Math.abs(s.z-z)>3950)continue;
  for(const part of s.structures){
   if(y<s.elev+part.base-1||y>=s.elev+part.height+1||Math.hypot(x-part.x,z-part.z)>part.radius+1)continue;
   if(airportContains(part.footprint,x-s.x,z-s.z))y=s.elev+part.height+1.5;
  }
 }
 return y;
}
function airportDistrictNear(site,range){
 return Math.hypot(cam.x-site.x,cam.z-site.z)<range+3850;
}
function drawAirportDistrictGround(){
 const near=Math.min(renderRange('airport'),6500),range=extendedRenderDistance()?renderRange('airport'):near;
 for(const s of airportDistricts){
  if(!airportDistrictNear(s,range))continue;
  for(const tile of s.tiles.values()){
   const dist=Math.hypot(tile.x-cam.x,tile.z-cam.z,cam.y-districtGround(s,tile.x-s.x,tile.z-s.z));
   if(dist>range)continue;
   const v=trans([tile.x,s.elev,tile.z]);
   if(v[2]<-230||Math.abs(v[0])>Math.max(0,v[2])*Math.max(cx,W-cx)/F+430)continue;
   const faces=dist<=near?tile.faces:tile.horizon;
   if(gpuFrame){
    gpuStatic(faces,()=>faces);
    if(dist<graphicQuality().detail+260)gpuStatic(tile.detail,()=>tile.detail);
   }else{
    for(const f of faces)poly(f.v,f.color);
    if(dist<graphicQuality().detail+260)for(const f of tile.detail)poly(f.v,f.color);
   }
  }
 }
}
function drawAirportDistrictBuildings(){
 const range=extendedRenderDistance()?renderRange('airport'):6500;
 for(const s of airportDistricts){
  if(!airportDistrictNear(s,range))continue;
  for(const part of s.structures)drawAirportStructure(s,part,null,part.radius>=19?range:6500);
  if(!airportDistrictNear(s,6500))continue;
  for(const cell of s.propCells){
   if(Math.hypot(cell.x-cam.x,cell.z-cam.z)>cell.range+245)continue;
   const view=trans([cell.x,s.elev,cell.z]);
   if(view[2]<-230||Math.abs(view[0])>Math.max(0,view[2])*Math.max(cx,W-cx)/F+430)continue;
   if(gpuFrame)gpuStatic(cell,()=>cell.faces);
   else for(const part of cell.parts)drawAirportStructure(s,part,null,cell.range);
  }
 }
}
function drawAirportDistrictLights(){
 for(const s of airportDistricts){
  if(!airportDistrictNear(s,2900))continue;
  for(const l of s.lights){
   if(Math.hypot(l.p[0]-cam.x,l.p[2]-cam.z)>3300)continue;
   lightPoint(l.p,l.color,l.size);
  }
 }
}
function drawAirportDistrictChart(g,projection){
 const {point,scale}=projection;
 if(scale<.014)return;
 for(const s of airportDistricts){
  const [cx,cy]=point(s.x,s.z),margin=4300*scale;
  if(cx< -margin||cx>g.canvas.width+margin||cy< -margin||cy>g.canvas.height+margin)continue;
  const path=points=>{
   g.beginPath();
   points.forEach(([x,z],i)=>i?g.lineTo(...point(s.x+x,s.z+z)):g.moveTo(...point(s.x+x,s.z+z)));
  };
  g.fillStyle='#859293';
  for(const q of s.paved){path(q);g.fill()}
  for(const r of s.routes.values()){
   path(r.points);
   g.lineWidth=r.kind==='taxi'?1.7:1.05;
   g.strokeStyle={new:'#bca489',reuse:'#bca489',path:'#978567',pier:'#b6dfe0',taxi:'#e0c473'}[r.kind];
   g.stroke();
  }
  if(scale>.028){
   g.strokeStyle='#bcac8d';g.lineWidth=1;
   for(const r of s.connections){path(r.points);g.stroke()}
  }
  if(scale>.028)for(const parts of s.placed.values()){
   if(parts.length===0)continue;
   g.fillStyle='#a5b4af';
   for(const part of parts){path(part.footprint);g.fill()}
  }
 }
}
