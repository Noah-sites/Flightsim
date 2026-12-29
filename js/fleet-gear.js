'use strict';

// Stations share the local airframe coordinates used by the swept contact mesh.
// Wheel layouts are lateral and fore/aft offsets from each leg's bogie center.
const fleetGearSpecs={
 f16:{
  main:[.91,-1.60,-.62,.323,.107,[[0,0]]],
  nose:[0,4.00,-.56,.231,.089,[[0,0]]],mainFold:78,noseFold:93,seconds:2.6
 },
 hornet:{
  main:[1.40,hornetSideZ(571),-.57,.362,.127,[[0,0]]],
  nose:[0,hornetSideZ(397),-.47,.248,.079,[[-.112,0],[.112,0]]],mainFold:89,noseFold:87,seconds:3.1
 },
 concorde:{
  main:[3.86,-9.65,-.43,.559,.168,[[-.208,-.51],[.208,-.51],[-.208,.51],[.208,.51]]],
  nose:[0,22,-.54,.355,.125,[[-.185,0],[.185,0]]],mainFold:89,noseFold:104,seconds:3.7
 },
 sr71:{
  main:[4.10,-5,-.20,.438,.134,[[-.295,0],[0,0],[.295,0]]],
  nose:[0,9,-.45,.343,.098,[[-.137,0],[.137,0]]],mainFold:83,noseFold:91,seconds:3.4
 }
};
function buildFleetGear(id){
 const config=fleetGearSpecs[id],lower=-profiles[id].height,legs=[],doors=[];
 for(const side of [-1,0,1]){
  const [station,z,pivotY,radius,width,pattern]=side?config.main:config.nose;
  const x=side*station,axle=lower+radius,anchor=[x,pivotY,z],strut=[],gearFaces=[],wheels=[],contacts=[];
  const silver='#b7c7d0',steel='#637d8c',size=id==='concorde'?1.4:1,ankle=[x,axle+.25*size,z];
  modelRod(strut,[x,pivotY+.19*size,z],ankle,.107*size,.075*size,silver,10);
  modelRod(strut,ankle,[x,axle,z],.066*size,.062*size,'#d0dbe0',10);
  modelRod(strut,[x+(side||1)*.23*size,pivotY+.03,z+.53*size],[x,axle+.32*size,z],.046*size,.063*size,steel,8);
  modelRod(strut,[x,axle+.56*size,z-.17*size],[x,axle+.26*size,z+.065*size],.053*size,.038*size,'#91a7b4',8);
  if(id==='hornet'){
   modelRod(strut,[x,pivotY+.14,z-.34*size],[x+side*.19,axle+.45,z+.12],.058,.077,steel,8);
   modelRod(strut,[x+side*.24,pivotY+.08,z+.49],[x,axle+.23,z+.06],.045,.058,'#c2d2da',8);
   const y=pivotY-.07;
   const lip=[];
   slab(lip,[[x-.22,y,z-.39],[x+.22,y,z-.39],[x+.26,y,z+.46],[x-.26,y,z+.46]],
    .045,'#859ba9','#58707f','#9aaebb');
   strut.push(...lip);
  }
  const maxX=Math.max(...pattern.map(([dx])=>Math.abs(dx)))+width*.6;
  const maxZ=Math.max(...pattern.map(([,dz])=>Math.abs(dz)));
  for(const dz of new Set(pattern.map(([,v])=>v))){
   modelRod(strut,[x-maxX,axle,z+dz],[x+maxX,axle,z+dz],.063*size,.063*size,steel,8);
  }
  if(maxZ)modelRod(strut,[x,axle,z-maxZ-.05],[x,axle,z+maxZ+.05],.102,.106,steel,8);
  for(const [tireIndex,[dx,dz]] of pattern.entries()){
   const center=[x+dx,axle,z+dz],wheel=modelWheel(center,radius,width,16);
   if(id==='sr71'&&side)wheel.tire=wheel.tire.map(f=>({...f,color:f.color===modelTirePaint[0]?'#a0a5a5':'#818f98'}));
   wheels.push(wheel);contacts.push([center[0],lower,center[2]]);
   const contact=(a,i)=>[center[0]+a,axle-radius*Math.cos(i*Math.PI/4),center[2]+radius*Math.sin(i*Math.PI/4)];
   for(let i=0;i<8;i++){
    gearFaces.push({v:[contact(-width,i),contact(width,i),contact(width,i+1),contact(-width,i+1)],color:'#3c4850',tireIndex});
   }
  }
  const front=z+(id==='concorde'?1.22:.64),back=z-(side?.94:1.02);
  if(id==='hornet'&&side){
   const {outer,inner,bottom,rear,front}=hornetMainBay,lip=.012,y=bottom+.002;
   const f=[];
   slab(f,[[side*(outer-lip),y,rear-.045+lip],[side*(inner+lip),y,rear-.045+lip],
    [side*(inner+lip),y,front-.045-lip],[side*(outer-lip),y,front-.045-lip]],.020,
    '#a4b6c1','#889ba9','#657784');
   doors.push({leg:side+1,hinge:[side*(outer-lip),y,z],side,faces:modelTag(f,{control:'gearDoor',leg:side+1}),mainBay:true});
  }
  const panels=id==='hornet'&&side?[]:side?[side]:[-1,1];
  for(const h of panels){
   const hornetNose=id==='hornet'&&!side;
   const offset=side?.28:hornetNose?.24:.37,panelX=x+h*offset;
   const y=hornetNose?-.31:pivotY-(side?.015:.09);
   const width=side?offset*2:offset-.023;
   const f=[];
   slab(f,[[panelX,y,back-.03],[panelX-h*width,y-.09,back+.09],
    [panelX-h*width,y-.08,front],[panelX,y,front+.03]],.041,
    '#a8bbc7','#aabaC1','#657f90');
   doors.push({leg:side+1,hinge:[panelX,y,z],side:h,faces:modelTag(f,{control:'gearDoor'})});
  }
  legs.push({side,anchor,radius,strut,wheels,contacts,collision:gearFaces});
 }
 return {legs,gear:legs.flatMap(l=>l.collision),doors,config};
}

function fleetGearPose(model,only=null){
 if(p.gearLost||!model.legs)return [];
 const gear=clamp(p.fleetGear??Number(p.gear),0,1),out=[];
 const smooth=a=>a*a*(3-2*a);
 const doorTravel=clamp(Math.min(gear/.17,1-(gear-.81)/.31),0,1);
 if(only===null)for(const door of model.doors){
  const angle=door.side*(door.mainBay?102*smooth(clamp((gear-.025)/.15,0,1)):75*smooth(doorTravel));
  modelPushMoved(out,door.faces,modelRotation(door.hinge,[0,0,1],angle));
 }
 const extension=smooth(clamp((gear-.12)/.82,0,1));
 if(gear<=.07)return out;
 model.legs.forEach(({side,anchor,radius,strut,wheels},i)=>{
  const leg=p.legs?.[i];
  if(only!==null&&only!==i||leg?.lost)return;
  const steer=!side&&p.ground?(p.deck?27*(p.surfaceCommands?.yaw||0):(p.noseSteer||0)):0;
  const hornetMain=hornet()&&side;
  const mainTravel=smooth(clamp((gear-.19)/.69,0,1));
  if(hornetMain&&gear<.19)return;
  const fold=hornetMain?modelRotation(anchor,[1,0,0],-(1-mainTravel)*model.config.mainFold):
   side?(aircraft==='f16'?modelRotation(anchor,[1,0,0],(1-extension)*model.config.mainFold):
   modelRotation(anchor,[0,0,1],-side*(1-extension)*model.config.mainFold)):
   modelRotation(anchor,[1,0,0],-(1-extension)*model.config.noseFold);
  const steerLeg=modelRotation(anchor,[0,1,0],steer);
  const low=-profile().height,spring=leg?.compression||0;
  const place=([x,y,z],flat=false)=>{
   const offset=flat?Math.max(0,low+.115-y):0;
   return fold(steerLeg([x,y+offset+spring*clamp((low+1.16-y)/.87,0,1),z]));
  };
  modelPushMoved(out,modelTag(strut,{control:'gearStrut',leg:i}),v=>place(v));
  for(const [j,wheel] of wheels.entries()){
   const flat=leg?.tires[j]?.blown;
   const roll=(p.fleetWheelTravel||0)/(radius*rad);
   const spin=modelRotation(wheel.center,[1,0,0],roll);
   modelPushMoved(out,modelTag(wheel.tire,{control:'tire',leg:i}),v=>place(v,flat));
   modelPushMoved(out,modelTag(wheel.hub,{control:'wheelHub',leg:i}),v=>place(spin(v),flat));
  }
 });
 if(hornet()&&only===null&&p.deck&&extension>.98){
  const link=[];
  const angle=clamp(p.deck.catapult?1:.24,0,1);
  const z=model.config.nose[1];
  modelRod(link,[0,-1.63,z],[0,-1.63-.54*angle,z+.69],.045,.053,'#728691',8);
  out.push(...modelTag(link,{control:'launchBar'}));
 }
 return out;
}
function hornetWingTransform(side,fraction){
 const [x,y,z]=hornetFoldHinge;
 return modelRotation([side*x,y,z],[0,0,1],side*83*fraction);
}
function hornetCanFly(){return !p.wingsFolded&&(p.fleetFold||0)<.03}
function posedFleetFaces(faces){
 if(!hornet())return faces;
 const fold=p.fleetFold??Number(!!p.wingsFolded);
 if(!fold)return faces;
 const left=hornetWingTransform(-1,fold),right=hornetWingTransform(1,fold);
 return faces.map(f=>f.foldTip?{...f,v:f.v.map(f.wingSide<0?left:right)}:f);
}
function fleetNoseTarget(){
 if(!p.gear&&!p.ground)return 0;
 if(p.ground)return p.touch&&p.v>18?12.5:5;
 return mode==='landing'||p.vy<-.9&&p.y-groundLevel()<650?12.5:5;
}
const fleetAnimationKeys=['fleetGear','fleetWheelTravel','fleetBrake','fleetFold','fleetHook','fleetDroop','fleetVisor',
 'fleetReverse','fleetSpike','fleetProp','fleetWaterRudder'];
function initFleetVisuals(){
 p.fleetGear=Number(p.gear);p.fleetWheelTravel=0;p.fleetBrake=0;
 p.fleetFold=Number(!!p.wingsFolded);p.fleetHook=Number(!!p.hook);
 p.fleetDroop=concorde()?fleetNoseTarget():0;p.fleetVisor=Number(!!p.fleetDroop);p.fleetReverse=0;
 p.fleetSpike=blackbird()?clamp((airData(p.y,p.v).mach-1.6)/1.6,0,1):0;
 p.fleetProp=0;p.fleetWaterRudder=Number(!!p.water?.seaplane);
}
function stepFleetVisuals(dt){
 const move=(name,target,speed)=>{const value=p[name]??target;p[name]=value+clamp(target-value,-dt*speed,dt*speed)};
 if(fleetGearSpecs[aircraft]){
  move('fleetGear',Number(p.gear),1/fleetGearSpecs[aircraft].seconds);
  if(p.ground&&p.gear)p.fleetWheelTravel+=groundRollSpeed()*dt;
 }
 if(fighter()){
  move('fleetBrake',Number(!!p.spoilers),2.25);
  move('fleetHook',Number(!!p.hook),2);
  if(hornet())move('fleetFold',Number(!!p.wingsFolded),.6);
 }
 if(concorde()){
  const droop=fleetNoseTarget();
  move('fleetVisor',Number(droop>0),.66);
  move('fleetDroop',droop,5.0);
  move('fleetReverse',Number(!!p.reverse&&p.ground),1.85);
 }
 if(blackbird())move('fleetSpike',clamp((airData(p.y,p.v).mach-1.6)/1.6,0,1),.75);
 if(floatplane()){
  move('fleetWaterRudder',Number(!!p.water?.seaplane),1.45);
  p.fleetProp+=dt*Math.max(p.engine*11960*(1-p.engineDamage),Math.min(p.v,60)*12);
 }
}
