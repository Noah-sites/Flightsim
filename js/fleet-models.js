'use strict';

// Clean exterior variants. X is starboard, Y is up, Z is forward, in meters.
// Source dimensions are verified against the finished mesh in the browser tests.
const fleetDimensions={
 f16:{length:15.0622,span:9.9568,height:4.8768,nose:7.551},
 hornet:{length:18.34896,span:13.68552,height:4.8768,nose:9.15},
 concorde:{length:62.10,span:25.56,height:11.30,nose:31.32,visorZ:23.15},
 sr71:{length:32.7406,span:16.9418,height:5.6388,nose:16.41},
 beaver:{length:9.9822,span:14.6304,height:3.175,nose:5.3572,floatX:1.4605}
};
const fleetGray=['#aebbc4','#788894','#788994'];
const fleetGrayPanel=['#a7b6c0','#758590','#71828f'];
const fleetWhite=['#e8edf0','#acbcc8','#9dafbc'];
const fleetWhitePanel=['#dce5ea','#a6b8c6','#90a3b2'];
const blackbirdPaint=['#333b44','#222a31','#414b55'];
const blackbirdPanel=['#404b55','#2b333c','#485461'];
const beaverPaint=['#eec54e','#b38f38','#ac8739'];
const beaverPanel=['#e6b945','#b28a37','#a48036'];

function modelSkinPoint(stations,z,azimuth,offset=0,power=1){
 const [,y,rx,upper,lower]=modelSample(stations,z);
 const shape=v=>Math.sign(v)*Math.pow(Math.abs(v),power);
 const s=shape(Math.sin(azimuth)),c=shape(Math.cos(azimuth));
 return [(rx+offset)*c,y+((s>=0?upper:lower)+offset)*s,z];
}
function modelShell(dst,stations,paint,segments=24,power=1,shape=v=>v){
 for(let j=1;j<stations.length;j++)for(let i=0;i<segments;i++){
  const a=i*2*Math.PI/segments,b=(i+1)*2*Math.PI/segments,z0=stations[j-1][0],z1=stations[j][0];
  const middle=Math.sin((a+b)/2);
  const color=typeof paint==='function'?paint(middle,(z0+z1)/2):paint[middle<-.25?1:0];
  const point=(z,t)=>shape(modelSkinPoint(stations,z,t,0,power));
  dst.push({v:[point(z0,a),point(z0,b),point(z1,b),point(z1,a)],color,winding:1});
 }
}
function modelBodyPaint(dst,stations,outline,side,color,power=1,offset=.02){
 const az=a=>side>0?a:Math.PI-a;
 const [z,a]=outline.reduce(([z,a],[q,t])=>[z+q/outline.length,a+t/outline.length],[0,0]);
 const points=outline.map(([u,t])=>modelSkinPoint(stations,u,az(t),offset,power));
 const center=modelSkinPoint(stations,z,az(a),offset,power),normal=[Math.cos(az(a)),Math.sin(az(a)),0];
 for(let i=0;i<points.length;i++)dst.push({v:[center,points[i],points[(i+1)%points.length]],color,decalNormal:normal});
}
function modelCanopy(dst,stations,paint=['#496977','#304956','#243944']){
 const n=16;
 for(let j=1;j<stations.length;j++)for(let i=0;i<n;i++){
  const glass=([z,y,rx,ry],k)=>[Math.cos(k*Math.PI/n)*rx,y+ry*Math.sin(k*Math.PI/n),z];
  const a=stations[j-1],b=stations[j],tone=Math.min(2,Math.floor(Math.abs((i+.5)-n/2)/2.8));
  face(dst,[glass(a,i),glass(a,i+1),glass(b,i+1),glass(b,i)],
   Math.abs(a[0]-b[0])<.045?'#56646b':paint[tone]);
 }
}
function modelDuct(dst,outer,inner,paint,cutout=null,outerPaint=null){
 // Closed ring around a recessed intake. Every cross-section has matching order.
 const loft=sections=>{
  for(let j=1;j<sections.length;j++){
   const a=sections[j-1],b=sections[j];
   for(let i=0;i<a.length;i++){
    const k=(i+1)%a.length;
    if(sections===outer&&cutout?.(j,i))continue;
    face(dst,[a[i],a[k],b[k],b[i]],sections===outer?(outerPaint?.(j,i)??paint[0]):j===1?paint[1]:paint[2]);
   }
  }
 };
 loft(outer);loft(inner);
 const a=outer.at(-1),b=inner[0];
 for(let i=0;i<a.length;i++){
  const k=(i+1)%a.length;
  face(dst,[a[i],a[k],b[k],b[i]],paint[1]);
 }
 face(dst,inner.at(-1),'#17242b');
}
function modelOval(x,y,z,rx,ry,segments=20,power=1){
 return Array.from({length:segments},(_,i)=>{
  const a=i*2*Math.PI/segments,s=Math.sin(a),c=Math.cos(a);
  return [x+rx*Math.sign(c)*Math.pow(Math.abs(c),power),y+ry*Math.sign(s)*Math.pow(Math.abs(s),power),z];
 });
}
function modelOctagon(x,y,z,w,h,slope=0){
 return [[-1,-.62],[-.65,-1],[.64,-1],[1,-.63],[1,.69],[.63,1],[-.67,1],[-1,.66]]
  .map(([a,b])=>[x+w*a+slope*b,y+h*b,z]);
}
function modelNozzleRing(x,y,z0,z1,r0,r1,color=['#56616b','#78838b','#394650']){
 return Array.from({length:20},(_,i)=>{
  const point=(z,r,k)=>{const a=k*Math.PI/10;return [x+r*Math.cos(a),y+r*Math.sin(a),z]};
  return {v:[point(z0,r0,i),point(z0,r0,i+1),point(z1,r1,i+1),point(z1,r1,i)],color:color[i%3]};
 });
}
function fleetExhaust(effects,x,y,z,radius,index){
 const engine=p.engines?.[index],out=[];
 if(engine?.detached)return out;
 const hot=p.engine*(engine?.health??1);
 const opening=radius*mix(.77,1,p.ab&&hot>.83?1:hot*.64);
 const tone=['#5c6973','#879298','#444f58'];
 out.push(...modelNozzleRing(x,y,z+.40,z,radius,opening,tone),
  ...modelNozzleRing(x,y,z,z+.32,opening,opening*.76,['#434f55','#515f67','#39444d']));
 disc(out,x,y,z+.33,opening*.77,opening*.77,'#182229',20);
 if(effects&&p.ab&&hot>.85){
  const pulse=.94+.06*Math.sin(waterClock*39+index*2),len=(1.5+4*clamp((hot-.85)/.15,0,1))*pulse;
  tube(out,[[x,y,z-len,.018,.018],[x,y,z-len*.55,opening*.55,opening*.55],
   [x,y,z+.02,opening*.93,opening*.93]],12,'rgba(255,132,60,.58)');
  tube(out,[[x,y,z-len*.54,.02,.02],[x,y,z+.05,opening*.61,opening*.61]],10,'rgba(160,206,255,.68)');
 }
 return out;
}
function fleetPanel(body,surfaces,stations,panels,paint,panelPaint,tag,side,vertical=false){
 const point=modelFoil(stations,side,vertical);
 const span=[...new Set([...stations.map(([x])=>x),...panels.flatMap(({lo,hi})=>[lo,hi])])].sort((a,b)=>a-b);
 for(let i=1;i<span.length;i++){
  const lo=span[i-1],hi=span[i];
  const active=panels.filter(p=>lo>=p.lo&&hi<=p.hi);
  const front=active.find(p=>p.leading)?.hinge??0,aft=active.find(p=>!p.leading)?.hinge??1;
  body.push(...modelTag(modelStrip(point,lo,hi,front,aft,paint,i===1||i===span.length-1),tag));
 }
 for(const {lo,hi,hinge,control,deflection,leading,pose,seal} of panels){
  const axis=modelHinge(point,lo,hi,hinge);
  const front=leading?0:hinge+.002,end=leading?hinge-.002:1;
  const faces=modelPanel(point,span,lo,hi,front,end,panelPaint,{...tag,control});
  if(seal){
   const cuff=[];
   modelRod(cuff,axis.origin,point(hi,hinge),seal[0],seal[1],panelPaint[2],10);
   faces.push(...modelTag(cuff,{...tag,control,hingeCuff:true}));
  }
  surfaces.push({...axis,deflection,faces,pose:pose?command=>pose(axis,command):undefined});
 }
 return point;
}
function fleetFin(body,surfaces,stations,panels,paint,panelPaint){
 return fleetPanel(body,surfaces,stations,panels,paint,panelPaint,{tailSection:'fin'},1,true);
}
function fleetStabilator(surfaces,side,stations,pitch,roll,paint=fleetGray){
 const point=modelFoil(stations,side),span=stations.map(([x])=>x),lo=span[0],hi=span.at(-1);
 surfaces.push({...modelHinge(point,lo,hi,.43),deflection:{pitch:side*pitch,roll},
  faces:modelPanel(point,span,lo,hi,0,1,paint,{tailSection:side<0?'left':'right',control:'elevator'})});
}
function fleetLeadingEdge(side,from,to,hinge,weight){
 return {lo:from,hi:to,hinge,control:'leadingFlap',leading:true,
  pose({axis,origin},{flap}){
   if(flap)return modelRotation(origin,axis,side*flap*weight);
  }};
}
function fleetHinged(surfaces,faces,origin,axis,angle){
 surfaces.push({faces,pose(command){
  const degrees=angle(command);
  if(degrees)return modelRotation(origin,axis,degrees);
 }});
}

function buildFalcon(){
 const body=[],surfaces=[],collision=[];
 const d=fleetDimensions.f16,tail=d.nose-d.length;
 const fuselage=[
  [tail,.02,.51,.52,.51],[-6.64,.02,.63,.65,.63],[-5.78,.04,.76,.76,.69],
  [-4.12,.05,.94,.77,.79],[-2.18,.07,.943,.83,.81],[.16,.06,.829,.84,.69],
  [1.90,.103,.727,.78,.60],[3.12,.15,.666,.64,.61],[4.11,.17,.526,.48,.49],
  [5.24,.21,.398,.345,.37],[6.56,.23,.195,.18,.19],[7.25,.24,.084,.083,.084],
  [7.43,.25,.029,.031,.032],[d.nose,.25,.006,.006,.006]
 ];
 modelShell(body,fuselage,(y,z)=>z>4.11?'#77828b':y<-.22?'#a3b0bb':'#667780',28,.91);
 modelShell(collision,fuselage.filter((_,i)=>i%2===0||i===fuselage.length-1),fleetGray,8,.91);
 for(const side of [-1,1]){
  const x=side*.91;
  tube(body,[[x*.84,-.42,-2.53,.12,.13],[x*.94,-.47,-1.95,.27,.29],
   [x*.94,-.44,-1.25,.27,.28],[x*.78,-.33,-.77,.077,.12]],14,'#a3b0bb');
 }
 tube(body,[[0,-.45,3.26,.19,.12],[0,-.45,3.76,.25,.23],
  [0,-.44,4.27,.22,.22],[0,-.33,4.73,.093,.11]],14,'#99a8b1');
 const intake=(y,z,w,h)=>modelOval(0,y,z,w,h,20,.72);
 modelDuct(body,[intake(-.56,-2.03,.59,.35),intake(-.58,.62,.69,.47),intake(-.68,2.48,.698,.367)],
  [intake(-.673,2.47,.608,.298),intake(-.61,1.42,.60,.30),intake(-.50,.64,.56,.28)],
  ['#9cabb6','#b4c1c9','#465966']);
 modelCanopy(body,[[.14,.69,.27,.042],[.95,.78,.46,.34],
  [1.92,.82,.511,.46],[2.68,.76,.481,.40],[3.23,.71,.385,.29],[3.76,.62,.232,.17],[4.22,.57,.077,.025]],
  ['#818989','#5b6e72','#344d58']);
 const gray=['#677983','#a2b1ba','#707f8a'];
 const wing=[[.69,.11,2.18,-3.70,.25],[1.19,.10,.88,-3.65,.29],
  [2.42,.08,-.02,-3.40,.22],[4.51,.035,-1.85,-3.08,.12],[d.span/2,.02,-2.02,-2.86,.082]];
 for(const side of [-1,1]){
  fleetPanel(body,surfaces,wing,[fleetLeadingEdge(side,1.33,4.724,.166,.46),
   {lo:1.365,hi:4.725,hinge:.735,control:'flaperon',deflection:{roll:20,flap:-side*.83,limit:42}}],
   gray,['#718491','#9aabb7','#677f90'],{wingSide:side},side);
  const point=modelFoil(wing,side),corners=[point(.69,0),point(d.span/2,0),point(d.span/2,1),point(.69,1)];
  collision.push({v:corners,wingSide:side});
  const lerx=[[side*.57,.31,3.48],[side*1.39,.26,1.18],[side*2.03,.16,-.24],[side*.66,.025,-1.46]];
  slab(body,lerx,.15,'#748696','#8d9ea9','#778b9b');
  fleetStabilator(surfaces,side,[[.52,.04,-4.38,-6.80,.20],[1.25,.038,-4.87,-6.80,.16],
   [2.90,-.06,-6.07,-6.78,.09]],26,11,gray);
  collision.push({v:[[side*.52,.04,-4.38],[side*2.9,-.06,-6.07],[side*2.9,-.06,-6.78],[side*.52,.04,-6.80]],tailSection:side<0?'left':'right'});
  slab(body,[[side*.52,-.50,-4.07],[side*1.08,-.94,-5.40],[side*1.21,-.99,-6.10],[side*.63,-.54,-6.36]],.09,
   '#7d8f9b','#8f9da8','#617785',0);
  const door=[[side*.53,.15,-5.38],[side*.69,.17,-6.35],[side*.63,.07,-6.93],[side*.49,.079,-6.06]];
  const faces=modelTag(panelFaces(door,.049,gray,0,{}),{control:'speedbrake',tailSection:side<0?'left':'right'});
  fleetHinged(surfaces,faces,door[0],unit(add(door[3],mul(door[0],-1))),side===1?()=>-38*(p.fleetBrake||0):()=>38*(p.fleetBrake||0));
 }
 const fin=[[.48,0,-2.32,-7.03,.24],[.96,0,-3.30,-7.07,.21],
  [2.52,0,-5.18,-6.86,.13],[d.height-profiles.f16.height,0,-5.67,-6.90,.08]];
 fleetFin(body,surfaces,fin,[{lo:1,hi:2.89,hinge:.70,control:'rudder',deflection:{rudder:-29}}],gray,fleetGrayPanel);
 collision.push({v:[[0,.5,-2.32],[0,3.0268,-5.67],[0,3.0268,-6.9],[0,.5,-7.03]],tailSection:'fin'});
 const hook=[];
 modelRod(hook,[0,-.55,-5.73],[0,-.58,-7.01],.036,.031,'#8c9ea8',8);
 slab(hook,[[-.05,-.58,-6.96],[.05,-.58,-6.96],[.069,-.63,-7.15],[-.069,-.63,-7.15]],.05,
  '#5c727e','#647983','#647983');
 return {body,surfaces,collision,dimensions:d,lights:[[d.span/2,.05,-2.14],[-d.span/2,.05,-2.14]],dynamic(effects){
  const out=fleetExhaust(effects,0,.02,tail,.515,0);
  if(p.fleetHook)modelPushMoved(out,modelTag(hook,{control:'hook'}),
   modelRotation([0,-.55,-5.73],[1,0,0],-48*p.fleetHook));
  return out;
 }};
}

// Landmarks traced on the top and side views of the single-seat F/A-18E.
// Drawing coordinates are kept here so planform edits can be compared to the reference.
const hornetPlanZ=x=>fleetDimensions.hornet.nose-(530-x)/530*fleetDimensions.hornet.length;
const hornetPlanX=y=>(223-y)/184*fleetDimensions.hornet.span/2;
const hornetSideZ=x=>fleetDimensions.hornet.nose-(x-240)/522*fleetDimensions.hornet.length;
const hornetFoldHinge=[hornetPlanX(93),.08,hornetPlanZ(229)];
// This flat portion of the nacelle ring is shared by the bay opening and its door.
const hornetMainBay={
 rear:-3.49,front:-.63,center:1.18,width:.62,level:-.43,depth:.55,
 get bottom(){return this.level-this.depth},
 get outer(){return this.center+this.width*.85-.075},
 get inner(){return this.center-this.width*.85-.075}
};

function buildSuperHornet(){
 const body=[],surfaces=[],collision=[],d=fleetDimensions.hornet;
 const exhaustZ=hornetPlanZ(27),exhaustX=.79,exhaustY=-.14,radius=.51;
 // [plan x, plan edge y, side-section center, upper depth, lower depth]
 const fuselage=[
  [39,195,-.10,.55,.53],[70,190,-.08,.67,.56],[108,191,-.05,.70,.69],
  [154,193,-.04,.77,.79],[198,196,-.04,.90,.86],[244,202,-.04,.99,.82],
  [278,204,.02,.94,.73],[319,202,.07,.84,.57],[349,205,.13,.73,.48],
  [389,208,.17,.65,.32],[418,210,.17,.56,.285],[433,211,.17,.48,.27],
  [454,211,.16,.40,.25],[477,213,.15,.30,.22],[508,217,.15,.17,.14],[530,223,.16,.006,.006]
 ].map(([x,edge,y,upper,lower])=>[hornetPlanZ(x),y,hornetPlanX(edge),upper,lower]);
 fuselage[0][0]=exhaustZ+.40;
 fuselage.at(-1)[2]=.006;
 // Relieve the common lower shell between the two engine nacelles.
 const belly=([x,y,z])=>{
  const blend=clamp((1.07-z)/2.3,0,1)*clamp((-y-.10)/.5,0,1);
  return [x,mix(y,-.30,blend),z];
 };
 modelShell(body,fuselage,(y,z)=>z>6.03?'#9baab6':y<-.3?'#99acb6':'#aebbc6',32,.77,belly);
 modelShell(collision,fuselage.filter((_,i)=>i%2===0||i===fuselage.length-1),fleetGray,10,.77);
 modelCanopy(body,[
  [330,.84,.08,.018],[347,.79,.39,.31],[369,.76,.46,.64],[390,.75,.44,.71],
  [402,.74,.42,.68],[404,.735,.41,.66],[420,.665,.315,.43],[439,.61,.08,.02]
 ].map(([x,...section])=>[hornetPlanZ(x),...section]));
 const [hinge,hingeY,hingeZ]=hornetFoldHinge,tip=d.span/2;
 const wing=([y,level,leading,trailing,thickness])=>
  [hornetPlanX(y),level,hornetPlanZ(leading),hornetPlanZ(trailing),thickness];
 const foldStation=[hinge,hingeY,hingeZ,hornetPlanZ(141),.22];
 const innerWing=[[1.10,.18,hornetPlanZ(275),hornetPlanZ(130),.33],
  wing([166,.15,264,139,.34]),wing([138,.11,249,139,.28]),foldStation];
 const outerWing=[foldStation,wing([68,.045,217,143,.17]),wing([39,.01,201,147,.087])];
 for(const side of [-1,1]){
  // The inlet opening is taller than it looks in plan. Its outboard edge
  // sits aft of the inboard edge and the lower edge is inset toward the belly.
  const intake=([x,z,y,w,h,rake=0])=>{
   const bevel=.15;
   const outline=[[-1,-1+bevel],[-1+bevel,-1],[1-bevel,-1],[1,-1+bevel],
    [1,1-bevel],[1-bevel,1],[-1+bevel,1],[-1,1-bevel]];
   const ring=outline.map(([u,v])=>[
    side*(x+w*u+.075*v),y+h*v,z-rake*u+.045*v
   ]);
   return side>0?ring:ring.reverse();
  };
  const ductStations=[
   [exhaustX,exhaustZ+.53,exhaustY,.40,.40],
   [.94,-6.15,-.24,.53,.50],
   [hornetMainBay.center,hornetMainBay.rear,hornetMainBay.level,hornetMainBay.width,hornetMainBay.depth],
   [hornetMainBay.center,hornetMainBay.front,hornetMainBay.level,hornetMainBay.width,hornetMainBay.depth],
   [1.18,-.08,-.36,.62,.55],[1.17,1.37,-.34,.59,.57,.26]
  ];
  const outer=ductStations.map(intake);
  const inner=[
   [1.17,1.38,-.34,.534,.511,.26],[1.17,.77,-.36,.527,.499,.16],
   [1.16,-.06,-.39,.51,.476],[1.16,-1.32,-.40,.47,.44]
  ].map(intake);
  const {rear,front,inner:innerEdge,outer:outerEdge,bottom}=hornetMainBay;
  modelDuct(body,outer,inner,['#97aab7','#a9bac5','#344956'],
   (section,edge)=>section===3&&edge===(side>0?1:5),
   (_section,edge)=>edge===(side>0?1:5)?'#889ba9':'#97aab7');
  const bayCorners=[[side*innerEdge,bottom,rear-.045],[side*outerEdge,bottom,rear-.045],
   [side*outerEdge,bottom,front-.045],[side*innerEdge,bottom,front-.045]];
  const bayRoof=bayCorners.map(([x,,z])=>[x,-.20,z]);
  for(let k=0;k<4;k++){
   const next=(k+1)%4;
   face(body,[bayCorners[k],bayCorners[next],bayRoof[next],bayRoof[k]],'#657784');
  }
  face(body,bayRoof,'#536674');

  const roots=[[230,157,.14],[267,167,.175],[293,168,.22],[321,174,.265],
   [349,184,.34],[373,194,.40],[400,206,.47],[423,211,.50]]
   .map(([x,y,height])=>[hornetPlanZ(x),hornetPlanX(y),height]);
  const ductProfile=ductStations.map(([x,z,y,width,height])=>[z,y,x,width,height]);
  const inletShoulder=(z,x)=>{
   const [,y,center,width,height]=modelSample(ductProfile,z);
   const inletTop=(y+height)*clamp((1.52-z)/.4,0,1);
   const blend=clamp((z+.75)/2,0,1)*clamp((2.5-z)/1.25,0,1);
   const [,shellY,shellWidth]=modelSample(fuselage,z);
   return [[side*mix(shellWidth*.83,Math.min(x,center+width*.7),blend),mix(shellY,inletTop,blend),z],
    [side*shellWidth*.76,shellY-.10,z]];
  };
  const crown=([z,x,y])=>{
   const pt=modelSkinPoint(fuselage,z,side>0?.34:Math.PI-.34,0,.77);
   return [pt,[side*mix(Math.abs(pt[0]),x,.43),mix(pt[1],y,.5)+.045,z],
    [side*mix(Math.abs(pt[0]),x,.78),mix(pt[1],y,.83)+.035,z],[side*x,y,z],
    ...inletShoulder(z,x)];
  };
  for(let i=1;i<roots.length;i++){
   const a=crown(roots[i-1]),b=crown(roots[i]);
   for(let k=0;k<a.length-1;k++){
    face(body,[a[k],a[k+1],b[k+1],b[k]],k<3?'#aebbc6':'#97aab7');
   }
  }
  const wingTag={wingSide:side};
  const inPoint=fleetPanel(body,surfaces,innerWing,[fleetLeadingEdge(side,2.10,hinge-.04,.19,.60),
   {lo:1.99,hi:hinge-.04,hinge:.63,control:'flap',seal:[.092,.061],deflection:{flap:-side*1.10,limit:37}}],
   fleetGray,fleetGrayPanel,wingTag,side);
  const tipTag={wingSide:side,foldTip:true};
  const rail=[];
  modelRod(rail,[side*(tip-.066),.025,hornetPlanZ(226)],[side*(tip-.066),.025,hornetPlanZ(145)],.039,.065,'#8fa3b0',8);
  modelRod(rail,[side*(tip-.066),.025,hornetPlanZ(145)],[side*(tip-.066),.025,hornetPlanZ(142)],.065,.032,'#9baeb9',8);
  body.push(...modelTag(rail,tipTag));
  const outPoint=fleetPanel(body,surfaces,outerWing,[fleetLeadingEdge(side,hinge+.036,tip-.095,.172,.58),
   {lo:hinge+.035,hi:tip-.11,hinge:.675,control:'aileron',deflection:{roll:23}}],
   fleetGray,fleetGrayPanel,tipTag,side);
  const section=(point,a,b,tag)=>({v:[point(a,0),point(b,0),point(b,1),point(a,1)],...tag});
  collision.push(section(inPoint,innerWing[0][0],hinge,wingTag),section(outPoint,hinge,tip,tipTag));
  const stab=[[1.13,.08,hornetPlanZ(132),hornetPlanZ(25),.20],
   wing([170,.045,91,26,.175]),wing([146,.005,59,16,.13]),
   wing([128,-.02,37,0,.086]),wing([119,-.025,25,13,.072])];
  fleetStabilator(surfaces,side,stab,26,9);
  const st=modelFoil(stab,side);
  collision.push(section(st,stab[0][0],stab.at(-1)[0],{tailSection:side<0?'left':'right'}));
  const top=d.height-profiles.hornet.height;
  const fin=[[.40,side*1.10,591,687,.26],[.82,side*1.32,623,688,.23],
   [1.73,side*1.74,644,694,.17],[top,side*2.20,670,698,.10]]
   .map(([y,x,lead,aft,t])=>[y,x,hornetSideZ(lead),hornetSideZ(aft),t]);
  const finPoint=fleetFin(body,surfaces,fin,[{lo:.64,hi:top-.13,hinge:.692,control:'rudder',
   deflection:{rudder:-29,split:-side*22}}],fleetGray,fleetGrayPanel);
  collision.push(section(finPoint,fin[0][0],top,{tailSection:'fin'}));
  // Each half of the aft bulkhead joins the common skin to its own nozzle lip.
  const mouth=side*exhaustX,station=fuselage[0][0];
  const rim=k=>{
   const a=Math.PI/2-2*Math.PI*k/28;
   return [mouth+side*radius*Math.cos(a),exhaustY+radius*Math.sin(a),station];
  };
  const surround=k=>{
   if(k<=14)return belly(modelSkinPoint(fuselage,station,side>0?Math.PI/2-k*Math.PI/14:Math.PI/2+k*Math.PI/14,0,.77));
   return [0,mix(-.30,.47,(k-14)/14),station];
  };
  for(let k=0;k<28;k++)face(body,[surround(k),surround(k+1),rim(k+1),rim(k)],k<14?'#92a4b1':'#738994');
 }
 const hook=[];
 modelRod(hook,[0,-.71,-6.56],[0,-.92,-8.42],.070,.058,'#a4b4bf',8);
 for(let i=0;i<4;i++){
  const z=-7.05-i*.32,y=-.71+(z+6.56)*.087;
  modelRod(hook,[0,y,z],[0,y-.018,z-.19],.072,.068,'#354751',8);
 }
 slab(hook,[[-.077,-.91,-8.33],[.077,-.91,-8.33],[.11,-.95,-8.55],[-.11,-.95,-8.55]],.09,
  '#586d79','#53616a','#344c5b');
 return {body,surfaces,collision,dimensions:d,lights:[[tip-.066,.065,hornetPlanZ(212)],[-tip+.066,.065,hornetPlanZ(212)]],dynamic(effects){
  return fleetExhaust(effects,-exhaustX,exhaustY,exhaustZ,radius,0).concat(fleetExhaust(effects,exhaustX,exhaustY,exhaustZ,radius,1),
   modelTag(hook,{control:'hook'}).map(f=>({...f,v:f.v.map(modelRotation([0,-.71,-6.56],[1,0,0],-35*(p.fleetHook||0)))})));
 }};
}

function buildConcorde(){
 const body=[],surfaces=[],collision=[],visor=[],nose=[],d=fleetDimensions.concorde,tail=d.nose-d.length;
 const plane=[
  [tail,.16,.032,.038,.04],[-29.78,.14,.231,.23,.25],[-28.05,.15,.65,.67,.64],
  [-25.48,.10,1.08,1.03,.99],[-21.42,.04,1.385,1.38,1.35],[-17.9,.02,1.447,1.44,1.438],
  [-10,.02,1.45,1.457,1.45],[-1.5,.02,1.45,1.457,1.45],[7.5,.02,1.45,1.457,1.45],
  [14.8,.02,1.44,1.448,1.445],[18.79,.025,1.372,1.39,1.374],
  [20.90,.073,1.182,1.29,1.175],[22.12,.07,1.065,1.059,1.07],[d.visorZ,.06,.87,.83,.91]
 ];
 const radome=[
  plane.at(-1),[24.61,-.055,.725,.644,.724],[25.84,-.175,.57,.520,.588],
  [27.19,-.303,.421,.401,.42],[28.75,-.465,.292,.253,.272],
  [30.20,-.665,.115,.114,.113],[31.14,-.762,.027,.033,.035],[d.nose,-.79,.004,.005,.005]
 ];
 const livery=y=>y<-.36?'#b5c1ca':y<-.16?'#365b83':'#eef1f4';
 const windows=[];
 for(let z=-18.6;z<17.7;z+=.77)if(![17.0,4.6,-8.0,-19.2].some(door=>Math.abs(door-z)<.52))windows.push(z);
 const rings=[...plane.map(([z])=>z),-14,-5,3,11,16].sort((a,b)=>a-b);
 modelCabinShell(body,rings,(z,a)=>modelSkinPoint(plane,z,a),livery,windows,
  {lower:.253,upper:.369,halfWidth:.115,bevel:.025,rise:.023,glass:'#3f5d71',segments:28});
 modelShell(nose,radome,fleetWhite,24);
 const hull=plane.filter((_,i)=>i%2===0||i===plane.length-1);
 modelShell(collision,hull,fleetWhite,8);
 const noseContact=[];
 modelShell(noseContact,[radome[0],radome[2],radome[4],radome.at(-1)],fleetWhite,8);
 collision.push(...modelTag(noseContact,{droopTip:true}));
 for(const side of [-1,1]){
  const mark=(z,a,points,color,offset=.022)=>modelBodyPaint(body,plane,points.map(([u,v])=>[z+u,a+v]),side,color,1,offset);
  const pane=[[-.32,-.07],[.28,-.07],[.30,.06],[-.22,.076]];
  for(const z of [22.70,21.99,21.27])mark(z,.66,pane,'#253c4a',.055);
  for(const z of [17.10,4.59,-8.11,-19.18]){
   for(const w of [-.402,.402])mark(z+w,.065,[[-.012,-.47],[.012,-.47],[.012,.47],[-.012,.47]],'#899eab',.028);
   for(const h of [-.47,.47])mark(z,.065+h,[[-.407,-.009],[.407,-.009],[.407,.009],[-.407,.009]],'#899eab',.028);
  }
 }
 // Dark visor windows ride on the articulated nose and uncover the flight-deck panes.
 for(const side of [-1,1]){
  modelBodyPaint(visor,radome,[[23.20,.82],[24.47,1.01],[25.30,1.14],[24.30,1.40],[23.20,1.50]],
   side,'#3d5b70',1,.042);
  modelBodyPaint(visor,radome,[[23.22,.77],[24.58,1.01],[24.70,1.10],[23.24,.84]],
   side,'#a3b2be',1,.048);
 }
 const wing=[
  [.70,-.54,21.10,-21.38,.46],[1.47,-.53,19.60,-21.25,.54],[2.62,-.478,13.94,-21.10,.53],
  [4.28,-.39,6.10,-20.80,.51],[6.04,-.303,.22,-20.35,.46],[8.50,-.227,-6.02,-19.97,.353],
  [10.61,-.15,-10.82,-18.99,.26],[12.17,-.069,-14.75,-17.96,.172],
  [d.span/2,.002,-16.92,-17.46,.081]
 ];
 for(const side of [-1,1]){
  const panels=[[1.57,5.19,.940,21,0],[5.25,8.63,.925,19,15],[8.69,12.26,.755,18,20]].map(([lo,hi,hinge,pitch,roll])=>
   ({lo,hi,hinge,control:'elevon',deflection:{pitch:side*pitch,roll,limit:29}}));
  const pt=fleetPanel(body,surfaces,wing,panels,fleetWhite,fleetWhitePanel,{wingSide:side},side);
  for(const [lo,hi] of [[.70,2.62],[2.62,6.04],[6.04,10.61],[10.61,d.span/2]])
   collision.push({v:[pt(lo,0),pt(hi,0),pt(hi,1),pt(lo,1)],wingSide:side});
  for(const offset of [4.1,6.1]){
   const x=side*offset,start=body.length,duct=(y,z,w,h)=>modelOctagon(x,y,z,w,h,side*.02);
   modelDuct(body,[duct(-.94,-17.16,.86,.63),duct(-1.04,-14.10,.99,.77),duct(-1.05,-6.9,.99,.72),duct(-.98,-5.08,.91,.63)],
    [duct(-.993,-5.09,.794,.499),duct(-1.10,-6.20,.75,.48),duct(-1.12,-8.23,.712,.443)],
    ['#c0ccd5','#a6b8c4','#536875']);
   for(const f of body.slice(start))f.station=x;
   const tubeFaces=[];
   tube(tubeFaces,[[x,-1.01,-18.11,.64,.58],[x,-1.02,-17.5,.83,.68],[x,-1.03,-8.2,.85,.68]],8,'#b2c0c9');
   collision.push(...modelTag(tubeFaces,{station:x}));
   disc(body,x,-.99,-17.62,.54,.50,'#495d69',16);
  }
 }
 const fin=[[.89,0,-13.51,-30.26,.54],[2.37,0,-17.98,-29.74,.45],[4.25,0,-21.17,-29.01,.38],
  [6.59,0,-24.36,-27.81,.29],[d.height-profiles.concorde.height,0,-25.61,-27.60,.19]];
 const f=fleetFin(body,surfaces,fin,[{lo:1.25,hi:3.67,hinge:.741,control:'rudder',deflection:{rudder:-23}},
  {lo:3.74,hi:6.94,hinge:.705,control:'rudder',deflection:{rudder:-27}}],fleetWhite,fleetWhitePanel);
 collision.push({v:[f(.89,0),f(7.1,0),f(7.1,1),f(.89,1)],tailSection:'fin'});
 const bumper=[];
 modelRod(bumper,[0,-.46,-27.30],[0,-1.12,-28.29],.09,.075,'#899daa',8);
 for(const x of [-.121,.121]){
  const wheel=modelWheel([x,-1.10,-28.31],.14,.050,12);
  bumper.push(...wheel.tire,...wheel.hub);
 }
 return {body,surfaces,collision,dimensions:d,lights:[[d.span/2,.03,-17.03],[-d.span/2,.03,-17.03]],dynamic(effects){
  const angle=p.fleetDroop||0,hinge=[0,.04,d.visorZ];
  const rotate=modelRotation(hinge,[1,0,0],angle),shield=modelRotation(hinge,[1,0,0],angle+(p.fleetVisor||0)*5);
  const out=[];
  if(angle>.01){
   for(let i=0;i<24;i++){
    const a=i*Math.PI/12,b=(i+1)*Math.PI/12,point=(z,t)=>modelSkinPoint(radome,z,t);
    face(out,[point(d.visorZ,a),point(d.visorZ,b),rotate(point(d.visorZ,b)),rotate(point(d.visorZ,a))],'#b4c3cf');
   }
  }
  modelPushMoved(out,modelTag(nose,{control:'droopNose'}),rotate);
  modelPushMoved(out,modelTag(visor,{control:'visor'}),shield);
  if(p.fleetGear>.025)modelPushMoved(out,modelTag(bumper,{control:'tailBumper'}),
   modelRotation([0,-.46,-27.30],[1,0,0],(1-p.fleetGear)*64));
  for(let i=0;i<4;i++){
   const x=p.engines?.[i]?.x??[-6.1,-4.1,4.1,6.1][i];
   const reverse=p.fleetReverse||0,z=-18.10;
   const nacelle=fleetExhaust(false,x,-1.0,z,.69,i);
   out.push(...modelTag(nacelle,{station:x}));
   if(reverse>.01){
    const bucket=[];
    for(const s of [-1,1]){
     const v=[[x-.70,-1+s*.52,z+.38],[x+.70,-1+s*.52,z+.38],[x+.56,-1+s*.69,z-.76],
      [x-.56,-1+s*.69,z-.76]];
     const faces=[];slab(faces,v,.062,'#a5b6c2','#778c9b','#617988');
     modelPushMoved(bucket,faces,modelRotation([x,-1+s*.52,z+.38],[1,0,0],-s*62*reverse));
    }
    out.push(...modelTag(bucket,{station:x,control:'reverser'}));
   }
  }
  return out;
 }};
}

function buildBlackbird(){
 const body=[],surfaces=[],collision=[],spikes=[],d=fleetDimensions.sr71,tail=d.nose-d.length;
 const fuselage=[[tail,.025,.027,.044,.047],[-15.15,.020,.41,.32,.27],[-12.49,.016,.84,.58,.47],
  [-9.09,.012,.99,.68,.61],[-5.41,.029,1.08,.73,.72],[-.84,.033,1.12,.77,.75],
  [4.52,.045,1.125,.86,.79],[8.11,.053,.95,.81,.69],[10.89,.006,.789,.63,.57],
  [13.55,-.036,.44,.375,.32],[15.33,-.07,.21,.16,.16],[d.nose,-.073,.01,.011,.015]];
 modelShell(body,fuselage,(y)=>y<-.19?'#27313a':'#343d46',26,.86);
 modelShell(collision,fuselage.filter((_,i)=>i%2===0||i===fuselage.length-1),blackbirdPaint,8,.86);
 const chine=[ [tail,.027,.036],[-13.07,1.01,.09],[-8.84,1.53,.12],[-3.96,2.32,.15],
  [1.53,2.97,.14],[5.70,2.27,.12],[8.69,1.64,.06],[11.42,1.14,.016],[14.43,.50,-.037],[d.nose,.01,-.073]];
 const wing=[ [1.18,.008,7.58,-14.05,.256],[2.30,.01,5.70,-14.19,.316],[4.27,.018,2.19,-13.70,.35],
  [5.25,.013,.46,-13.49,.34],[6.41,.002,-3.30,-12.77,.28],[7.64,-.006,-6.34,-12.25,.20],
  [d.span/2,-.025,-8.30,-11.66,.107]];
 modelCanopy(body,[[5.35,.805,.135,.04],[5.69,.841,.392,.215],[6.17,.858,.482,.294],
  [6.73,.838,.415,.28],[6.76,.841,.412,.27],[7.05,.818,.312,.173],[7.21,.80,.245,.16],
  [7.47,.807,.425,.282],[8.13,.775,.464,.304],[8.64,.732,.388,.26],
  [8.67,.73,.38,.252],[9.23,.682,.271,.174],[9.91,.565,.052,.034]],
  ['#586d7c','#415561','#253946']);
 for(const side of [-1,1]){
  for(let j=1;j<chine.length;j++){
   const points=([z,x,y])=>{
    const [,cy,rx,ry,low]=modelSample(fuselage,z);
    const blend=Math.min(rx*.88,x*.74);
    return [[side*blend,cy+ry*.56,z],[side*x,y,z],[side*blend,cy-low*.41,z]];
   };
   const a=points(chine[j-1]),b=points(chine[j]);
   face(body,[a[0],a[1],b[1],b[0]],'#3b454f');face(body,[a[1],a[2],b[2],b[1]],'#242f38');
  }
  const startSurface=surfaces.length;
  const pt=fleetPanel(body,surfaces,wing,[[1.64,3.97,.812],[6.45,8.32,.654]].map(([lo,hi,hinge])=>
   ({lo,hi,hinge,control:'elevon',deflection:{pitch:side*23,roll:20}})),
   blackbirdPaint,blackbirdPanel,{wingSide:side},side);
  const outer=surfaces[startSurface+1];
  const rig=modelRotation(outer.origin,outer.axis,side*3);
  outer.faces=outer.faces.map(f=>({...f,v:f.v.map(rig)}));
  for(const [a,b] of [[1.18,4.27],[4.27,6.41],[6.41,d.span/2]])
   collision.push({v:[pt(a,0),pt(b,0),pt(b,1),pt(a,1)],wingSide:side});
  const x=side*5.25,start=body.length;
  const nacelle=[[-14.42,1.01],[-13.56,1.11],[-11.74,1.24],[-8.91,1.275],[-4.06,1.263],
   [.48,1.248],[2.85,1.198],[4.18,1.116]];
  tube(body,nacelle.map(([z,r])=>[x,.035,z,r,r*.98]),26,(j,i)=>j===6?'#465360':i%5?'#323d47':'#3a464f');
  tube(body,[[x,.035,4.18,1.116,1.094],[x,.035,4.23,.982,.964],[x,.035,3.67,.89,.885],
   [x,.035,3.23,.839,.839]],24,'#53606a');
  disc(body,x,.035,3.20,.845,.845,'#19242d',24);
  for(const f of body.slice(start))f.station=x;
  const cone=[];
  tube(cone,[[x,.035,3.09,.724,.71],[x,.035,3.88,.668,.655],[x,.035,4.63,.425,.415],
   [x,.035,5.48,.156,.155],[x,.035,6.03,.018,.018]],24,(j,i)=>i%6?'#46525d':'#5c6972');
  spikes.push(...modelTag(cone,{station:x,control:'inletCone'}));
  const engine=[];
  tube(engine,nacelle.filter((_,i)=>i%2===0||i===nacelle.length-1).map(([z,r])=>[x,.035,z,r,r*.98]),8,'#343d46');
  collision.push(...modelTag(engine,{station:x}));
  const top=d.height-profiles.sr71.height;
  const fin=[[.72,x,-6.73,-13.00,.25],[1.36,x-side*.29,-7.97,-12.96,.22],
   [2.29,x-side*.595,-9.28,-12.46,.16],[top,x-side*.87,-10.55,-12.34,.09]];
  const point=modelFoil(fin,1,true),span=fin.map(([y])=>y);
  surfaces.push({...modelHinge(point,span[0],top,.32),deflection:{rudder:-22},
   faces:modelPanel(point,span,span[0],top,0,1,blackbirdPanel,{tailSection:'fin',control:'rudder'})});
  collision.push({v:[point(.72,0),point(top,0),point(top,1),point(.72,1)],tailSection:'fin'});
 }
 return {body,surfaces,collision,dimensions:d,lights:[[d.span/2,-.01,-8.5],[-d.span/2,-.01,-8.5]],dynamic(effects){
  const out=[];
  const move=p.fleetSpike||0;
  modelPushMoved(out,spikes,([x,y,z])=>[x,y,z-move*.57]);
  for(const [i,x] of [-5.25,5.25].entries())
   out.push(...modelTag(fleetExhaust(effects,x,.035,-14.79,.974,i),{station:x}));
  return out;
 }};
}

function modelFloat(dst,x,stations){
 // Chamfered shoulders and a V-keel; adjacent z stations at the step form the riser.
 const ring=([z,w,deck,keel])=>[[x,deck+.015,z],[x+.80*w,deck,z],[x+w,deck-.12*w,z],
  [x+w*.83,mix(deck,keel,.59),z],[x,keel,z],[x-w*.83,mix(deck,keel,.59),z],
  [x-w,deck-.12*w,z],[x-.80*w,deck,z]];
 const sections=stations.map(ring);
 for(let k=1;k<sections.length;k++){
  const a=sections[k-1],b=sections[k];
  for(let i=0;i<a.length;i++){
   const j=(i+1)%a.length,color=i===3||i===4?'#8a9699':i===0||i===7?'#d9e1df':'#b2c0c3';
   face(dst,[a[i],a[j],b[j],b[i]],color);
  }
 }
 face(dst,sections[0],'#a2b2b7');face(dst,sections.at(-1),'#b7c8c9');
}
function buildBeaver(){
 const body=[],surfaces=[],collision=[],rudders=[],d=fleetDimensions.beaver,tail=d.nose-d.length;
 const fuselage=[[tail,.16,.08,.16,.09],[-4.11,.13,.224,.24,.20],[-3.31,.105,.397,.318,.31],
  [-2.39,.063,.569,.49,.44],[-1.51,.051,.72,.636,.58],[-.54,.035,.767,.733,.64],
  [1.41,.037,.767,.756,.627],[2.48,.029,.736,.759,.629],[2.74,.022,.693,.688,.60],
  [3.15,.04,.622,.55,.52],[3.53,.043,.569,.52,.493],[4.07,.05,.568,.52,.51],[4.37,.052,.50,.47,.46]];
 modelShell(body,fuselage,(y,z)=>z>3.53?'#e0af45':y<-.4?'#e3e8e6':y<-.20?'#305a68':'#ecc44b',24,.49);
 modelShell(collision,fuselage.filter((_,i)=>i%2===0||i===fuselage.length-1),beaverPaint,8,.49);
 const wing=[[.50,.744,1.715,-.945,.25],[1.42,.727,1.735,-.953,.266],[4.98,.851,1.723,-.917,.214],
  [6.88,.917,1.590,-.842,.141],[7.21,.930,1.398,-.652,.107],[d.span/2,.936,.966,-.373,.072]];
 const floatStations=[[-3.96,.13,-1.14,-1.37],[-3.13,.293,-1.12,-1.53],[-1.68,.410,-1.10,-1.637],
  [.10,.478,-1.085,-1.647],[.110,.479,-1.084,-1.800],[1.45,.481,-1.054,-1.800],
  [2.92,.409,-1.027,-1.703],[4.07,.295,-1.005,-1.461],[4.96,.12,-.887,-1.176],[d.nose,.013,-.824,-.87]];
 for(const side of [-1,1]){
  const paint=(points,col,offset=.023)=>modelBodyPaint(body,fuselage,points,side,col,.49,offset);
  for(const [lo,hi,a,b] of [[1.45,2.52,.308,.97],[.16,1.291,.282,.881],[-1.09,.034,.26,.807]]){
   paint([[lo,a],[hi,a],[hi,b*.91],[hi-.23,b],[lo,b]],'#859896',.025);
   paint([[lo+.035,a+.048],[hi-.04,a+.048],[hi-.04,b*.90-.025],[hi-.27,b-.03],[lo+.035,b-.035]],'#2a4654',.037);
  }
  paint([[2.52,.53],[2.94,.61],[2.81,1.28],[2.57,1.48],[2.54,1.15]],'#354f5a',.038);
  for(const z of [.031,1.33,2.67]){
   paint([[z-.013,-.424],[z+.013,-.424],[z+.013,.492],[z-.013,.492]],'#826b3a');
  }
  paint([[.03,-.417],[1.329,-.417],[1.329,-.39],[.03,-.39]],'#826b3a');
  paint([[1.40,-.391],[2.65,-.391],[2.65,-.365],[1.40,-.365]],'#826b3a');
  paint([[1.17,.15],[1.29,.15],[1.29,.20],[1.17,.20]],'#a5b3ae',.030);
  const pt=fleetPanel(body,surfaces,wing,[{lo:.85,hi:4.68,hinge:.682,control:'flap',deflection:{flap:-side*1.18}},
   {lo:4.762,hi:7.18,hinge:.693,control:'aileron',deflection:{roll:23}}],
   beaverPaint,beaverPanel,{wingSide:side},side);
  collision.push({v:[pt(.50,0),pt(d.span/2,0),pt(d.span/2,1),pt(.50,1)],wingSide:side});
  const st=[[.22,.26,-2.66,-4.344,.165],[1.44,.275,-2.86,-4.30,.14],[2.414,.315,-3.31,-4.02,.09]];
  const tp=fleetPanel(body,surfaces,st,[{lo:.29,hi:2.35,hinge:.612,control:'elevator',deflection:{pitch:side*27}}],
   beaverPaint,beaverPanel,{tailSection:side<0?'left':'right'},side);
  collision.push({v:[tp(.22,0),tp(2.414,0),tp(2.414,1),tp(.22,1)],tailSection:side<0?'left':'right'});
  const x=side*d.floatX,float=[];
  modelFloat(float,x,floatStations);
  body.push(...float);
  modelFloat(collision,x,floatStations.filter((_,i)=>[0,2,3,4,5,7,9].includes(i)));
  const tie=[x,-1.02,1.21],rear=[x,-1.06,-1.67],strut=[side*.54,-.50,1.28];
  for(const [a,b,size] of [[[side*.62,-.367,2.12],tie,.073],[[side*.58,-.53,.31],tie,.059],
   [[side*.47,-.405,-1.48],rear,.069],[strut,[side*3.05,.68,.61],.077],
   [tie,[side*.60,-.48,-.08],.016],[rear,[side*.65,-.47,.21],.015]]){
   modelRod(body,a,b,size,size*.75,'#b2c4c7',8);
  }
  slab(body,[[x-.26,-.984,-.61],[x+.24,-.984,-.61],[x+.27,-.974,1.78],[x-.24,-.974,1.78]],.032,
   '#718683','#a0b7b3','#879c9a');
  const paddle=[[x,-1.16,-3.858],[x,-1.14,-4.06],[x,-1.60,-4.15],[x,-1.65,-3.96]];
  rudders.push({origin:[x,-1.14,-3.856],faces:modelTag(panelFaces(paddle,.046,['#98aeb2','#a9bdc0','#657f88'],0,{}),
   {control:'waterRudder'})});
 }
 const top=d.height-profiles.beaver.height,fin=[[.25,0,-2.75,-4.603,.155],[.59,0,-3.00,-4.592,.145],
  [1.17,0,-3.72,-4.545,.105],[top,0,-3.94,-4.37,.065]];
 const f=fleetFin(body,surfaces,fin,[{lo:.35,hi:top-.062,hinge:.64,control:'rudder',deflection:{rudder:-32}}],beaverPaint,beaverPanel);
 collision.push({v:[f(.25,0),f(top,0),f(top,1),f(.25,1)],tailSection:'fin'});
 tube(body,[[0,.051,4.02,.569,.519],[0,.051,4.25,.57,.522],[0,.051,4.405,.52,.48],
  [0,.051,4.444,.439,.423],[0,.051,4.37,.419,.409]],24,'#dfab40');
 disc(body,0,.051,4.26,.445,.410,'#243133',24);
 for(let i=0;i<9;i++){
  const a=i*Math.PI*2/9,arm=(r,z)=>[Math.cos(a)*r,.051+Math.sin(a)*r,z];
  modelRod(body,arm(.18,4.36),arm(.399,4.33),.061,.08,'#64726e',8);
 }
 tube(body,[[0,.051,4.28,.135,.135],[0,.051,4.46,.154,.154],[0,.051,4.61,.102,.102],
  [0,.051,4.644,.046,.046]],18,'#a6b8b4');
 const prop=[];
 const radius=1.2954;
 for(const side of [-1,1]){
  const v=(x,y)=>[side*x,.051+side*y,4.575];
  face(prop,[v(.12,-.071),v(.31,-.123),v(.68,-.135),v(1.19,-.087),v(1.19,.055),
   v(.74,.043),v(.33,.079),v(.13,.074)],'#3a474a');
  face(prop,[v(1.19,-.087),v(1.26,-.07),v(radius,-.036),v(radius,.016),v(1.25,.047),v(1.19,.055)],'#edc550');
 }
 return {body,surfaces,collision,dimensions:d,lights:[[d.span/2,.95,.88],[-d.span/2,.95,.88]],dynamic(){
  const out=[],phase=p.fleetProp||0;
  modelPushMoved(out,modelTag(prop,{control:'propeller'}),modelRotation([0,.051,4.575],[0,0,1],phase));
  if(p.engine>.48)disc(out,0,.051,4.582,radius,radius,'rgba(63,69,69,.095)',26);
  const steer=p.water?.seaplane?p.surfaceCommands?.yaw||0:0;
  for(const {origin,faces} of rudders){
   const yaw=modelRotation(origin,[0,1,0],-steer*29);
   const retract=modelRotation(origin,[1,0,0],86*(1-(p.fleetWaterRudder||0)));
   modelPushMoved(out,faces,v=>yaw(retract(v)));
  }
  return out;
 }};
}
