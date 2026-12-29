const check=(ok,why)=>{if(!ok)throw Error(aircraft+' surfaces: '+why)};
const key=(code,down=true)=>document.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
const visible=()=>damagedFaces(aircraftFaces({gear:p.gear,effects:false}));
const coordinate=(faces,kind,axis,side)=>{
 const vertices=faces.filter(f=>f.control===kind&&(side===undefined||f.wingSide===side||f.tailSection===(side<0?'left':'right'))).flatMap(f=>f.v);
 check(vertices.length,'missing '+kind);
 return vertices.reduce((total,v)=>total+v[axis],0)/vertices.length;
};
function trailingEdgeMotion(kind,axisIndex,side){
 const surface=aircraftMeshRegistry[aircraft].surfaces.find(s=>s.faces[0].control===kind&&
  (side===undefined||s.faces[0].wingSide===side||s.faces[0].tailSection===(side<0?'left':'right')));
 check(surface,'missing '+kind);
 const rest=surface.faces.flatMap(f=>f.v),axis=surface.axis,origin=surface.origin;
 const span=kind==='rudder'?1:0;
 const aft=v=>v[2]-origin[2]-(v[span]-origin[span])*axis[2]/axis[span];
 const trailing=rest.reduce((index,v,i)=>aft(v)<aft(rest[index])?i:index,0);
 return movingControlFaces([surface]).flatMap(f=>f.v)[trailing][axisIndex]-rest[trailing][axisIndex];
}

aircraft='737';beginAirportOps('gate');
selectCamera(1);
check(p.flaps===10&&p.flapVisual===10,'JFK gate starts at its configured flap detent');
key('KeyR');runSteps(70);
check(p.flaps===0&&p.flapVisual===0,'keyboard retracts the flaps');
const airlinerMesh=aircraftMeshRegistry['737'];
for(const panel of airlinerMesh.surfaces.filter(s=>['aileron','elevator','rudder'].includes(s.faces[0].control))){
 const {v:[front],control,wingSide,tailSection}=panel.faces[0];
 const fixedSkin=airlinerMesh.body.filter(f=>f.wingSide===wingSide&&f.tailSection===tailSection).flatMap(f=>f.v);
 const gap=Math.min(...fixedSkin.map(v=>Math.hypot(...v.map((value,i)=>value-front[i]))));
 check(gap>.001&&gap<.035,`${control} has a narrow seam where it meets the fixed skin`);
}
const flapNeutral=coordinate(visible(),'flap',1);
const flapRetracted=coordinate(visible(),'flap',2);
let last=flapNeutral;
for(const detent of [10,20,30]){
 key('KeyF');runSteps(16);
 check(p.flaps===detent&&p.flapVisual<detent,'flaps travel gradually toward '+detent);
 runSteps(55);
 const lower=coordinate(visible(),'flap',1);
 check(p.flapVisual===detent&&lower<last-.08,'flap geometry follows detent '+detent);
 last=lower;
}
check(coordinate(visible(),'flap',2)<flapRetracted-.075,'extended flaps shift aft as well as down');
const rudderNeutral=coordinate(visible(),'rudder',0);
const beforeNose=JSON.stringify(gearMesh());
key('KeyE');runSteps(120);
check(coordinate(visible(),'rudder',0)>rudderNeutral+.12,'right rudder moves to starboard');
check(p.noseSteer>15&&JSON.stringify(gearMesh())!==beforeNose,'nose gear steers while the parked fuselage remains still');
key('KeyE',false);runSteps(135);
check(Math.abs(coordinate(visible(),'rudder',0)-rudderNeutral)<.01&&Math.abs(p.noseSteer)<.1,'rudder and nose gear center on release');
key('KeyQ');runSteps(120);key('KeyQ',false);
check(coordinate(visible(),'rudder',0)<rudderNeutral-.12,'left rudder moves to port');
runSteps(135);
for(const mode of ['canvas','webgl']){
 gpuMode=mode;draw();
 check(gpuUsed===(mode==='webgl'),'chase view renders with '+mode);
}
gpuMode='canvas';

reset('free');const neutralFaces=visible();
key('KeyS');runSteps(85,false);key('KeyS',false);
for(const side of [-1,1])check(coordinate(visible(),'elevator',1,side)>coordinate(neutralFaces,'elevator',1,side)+.06,'pitch up lifts both elevator trailing edges');
runSteps(130,false);
key('KeyD');runSteps(85,false);key('KeyD',false);
check(coordinate(visible(),'aileron',1,1)>coordinate(neutralFaces,'aileron',1,1)+.05,'right roll raises the right aileron');
check(coordinate(visible(),'aileron',1,-1)<coordinate(neutralFaces,'aileron',1,-1)-.05,'right roll lowers the left aileron');

clearTape();key('KeyF');runSteps(34,false);
const cursor=tape.count-1.5;
const a=tapeAt(Math.floor(cursor)).frame.flapVisual,b=tapeAt(Math.ceil(cursor)).frame.flapVisual;
check(a<b&&playbackPose(cursor).flapVisual>a&&playbackPose(cursor).flapVisual<b,'replay interpolates moving flaps');

// Reference dimensions use the rendered mesh, independent of the authored constants.
reset('free');
const mesh=visible().flatMap(f=>f.v);
const extent=(vertices,i)=>Math.max(...vertices.map(v=>v[i]))-Math.min(...vertices.map(v=>v[i]));
check(Math.abs(extent(mesh,2)-39.47)<.018,'Boeing three-view length '+extent(mesh,2));
check(Math.abs(extent(mesh,0)-35.79)<.018,'Boeing three-view wingspan');
check(Math.abs(Math.max(...mesh.map(v=>v[1]))+profile().height-12.55)<.015,'Boeing standing tail height');
const tailplanes=visible().filter(f=>['left','right'].includes(f.tailSection)).flatMap(f=>f.v);
check(Math.abs(extent(tailplanes,0)-14.35)<.018,'Boeing horizontal tail span');
const elevatorY=coordinate(visible(),'elevator',1,1);
p.trim=4;
check(coordinate(visible(),'elevator',1,1)>elevatorY+.13,'pitch trim moves the stabilizer and elevator together');
p.trim=0;
const layout=gearLayout();
check(Math.abs(layout[2].contacts[0][0]-layout[0].contacts[0][0]-5.72)<.001,'Boeing main gear track');
check(Math.abs(mainGearGeometry().wheelbase-15.60)<.001,'Boeing wheelbase');
check(p.boeingGear===0,'free flight begins with gear stowed');
$('gear').click();runSteps(120,false);
check(p.boeingGear>.35&&p.boeingGear<.45,'gear extends continuously through the middle of its travel');
runSteps(200,false);
check(p.boeingGear===1,'gear reaches its fully extended pose');
$('gear').click();runSteps(120,false);
check(p.boeingGear>.55&&p.boeingGear<.65,'gear retracts continuously');
runSteps(200,false);
check(p.boeingGear===0,'gear reaches its stowed pose');
const spoilerRest=coordinate(visible(),'spoiler',1);
const fanPhase=p.engines[0].fanPhase;
$('spoilers').click();runSteps(64,false);
check(coordinate(visible(),'spoiler',1)>spoilerRest+.09,'speed-brake animation raises the flight spoilers');
check(p.engines[0].fanPhase>fanPhase,'powered fan keeps spinning');
const overlapTriangle=(ta,tb)=>{
 const crossEdge=(source,target)=>source.v.some((a,i)=>{
  const move=add(source.v[(i+1)%3],mul(a,-1)),from=target.v[0];
  const u=add(target.v[1],mul(from,-1)),v=add(target.v[2],mul(from,-1));
  const h=cross(move,v),det=dot(u,h);
  if(Math.abs(det)<1e-8)return false;
  const s=add(a,mul(from,-1)),j=dot(s,h)/det;
  if(j<0||j>1)return false;
  const q=cross(s,u),k=dot(move,q)/det,t=dot(v,q)/det;
  return k>=0&&j+k<=1&&t>1e-5&&t<1-1e-5;
 });
 return overlaps(ta,tb)&&[crossEdge(ta,tb),crossEdge(tb,ta)].some(Boolean);
};
const fairings=trianglesFrom(airlinerMesh.body.filter(f=>f.flapFairing),'track fairing');
for(let setting=0;setting<=30;setting+=2.5){
 p.flapVisual=setting;
 const top=visible().filter(f=>['flap','flapTab'].includes(f.control)&&f.color===boeingPanelPaint[0]);
 const triangles=trianglesFrom(top,'flap skin');
 check(visible().every(f=>f.v.every(v=>v.every(Number.isFinite))),'finite 737 geometry at '+setting+'°');
 check(!triangles.some(a=>fairings.some(b=>overlapTriangle(a,b))), 'track fairings clear the flap tops at '+setting+'°');
}
const deployed=coordinate(visible(),'slat',2);
p.flapVisual=0;
check(deployed>coordinate(visible(),'slat',2)+.07,'leading edge slats extend forward');
reset('takeoff');
p.v=4;stepBoeingVisuals(.25);
check(p.boeingWheelTravel>.9,'wheel motion uses the aircraft ground speed');
$('reverse').click();stepBoeingVisuals(.25);
check(p.boeingReverse>.4&&p.boeingReverse<.5,'reverser follows deployment instead of jumping');

const systems={737:'aileron',f16:'flaperon',hornet:'aileron',beaver:'aileron',concorde:'elevon',sr71:'elevon'};
for(const [plane,rollSurface] of Object.entries(systems)){
 aircraft=plane;reset('free');
 const baseline=visible(),left=coordinate(baseline,rollSurface,1,-1),right=coordinate(baseline,rollSurface,1,1);
 controls.roll=.9;controls.yaw=.9;
 const turned=visible();
 check(coordinate(turned,rollSurface,1,-1)<left-.025&&coordinate(turned,rollSurface,1,1)>right+.025,'opposite roll deflections');
 check(trailingEdgeMotion('rudder',0)>.03,'rudder trailing edge deflects');
 controls.roll=0;controls.pitch=.9;
 const pitchPart=rollSurface==='elevon'?'elevon':'elevator';
 check(trailingEdgeMotion(pitchPart,1,-1)>.03&&trailingEdgeMotion(pitchPart,1,1)>.03,'both pitch trailing edges deflect');
 const flapPart=plane==='f16'?'flaperon':'flap';
 if(plane==='concorde'||plane==='sr71')check(!baseline.some(f=>f.control===flapPart),'tailless delta keeps its elevon-only wing');
 else{
  p.flapVisual=30;
  check(coordinate(visible(),flapPart,1)<coordinate(baseline,flapPart,1)-.07,'landing flaps deploy symmetrically');
 }
 const control=p.controlHealth.aileronRight;p.controlHealth.aileronRight=0;controls.roll=.9;controls.pitch=0;p.flapVisual=0;
 check(Math.abs(coordinate(visible(),rollSurface,1,1)-right)<1e-7,'loss of roll authority is visible');
 p.controlHealth.aileronRight=control;
 breakSurface('fin');
 check(!visible().some(f=>f.tailSection==='fin')&&p.debris.length===1,'fin and rudder are both removed after tail loss');
 check(shearWing(1,'test',[wingLimits().span*.55,0,0]),'wing tears at the test cut');
 const clipped=visible().filter(f=>f.wingSide===1).flatMap(f=>f.v);
 check(clipped.every(v=>v[0]<p.wingCuts[1]+1),'moving faces clip with the remaining wing');
 check(visible().every(f=>f.v.every(v=>v.every(Number.isFinite))),'posed geometry stays finite');
}

// Manufacturer or museum dimensions, independent of the mesh constants.
const references={
 f16:[15.0622,9.9568,4.8768,[1,1,1]],hornet:[18.349,13.686,4.8768,[1,2,1]],
 concorde:[62.10,25.56,11.30,[4,2,4]],sr71:[32.7406,16.9418,5.6388,[3,2,3]],
 beaver:[9.9822,14.6304,3.175,null]
};
for(const [id,[length,span,height,wheels]] of Object.entries(references)){
 aircraft=id;reset('free');
 const points=visible().flatMap(f=>f.v);
 check(Math.abs(extent(points,2)-length)<.023,'reference aircraft length');
 check(Math.abs(extent(points,0)-span)<.02,'reference wingspan');
 check(Math.abs(Math.max(...points.map(v=>v[1]))+profile().height-height)<.023,'reference aircraft height');
 if(!wheels)continue;
 check(gearLayout().every((leg,i)=>leg.contacts.length===wheels[i]),'reference wheel layout');
 check(!gearMesh().some(f=>f.control==='tire'),'stowed wheels inside the bays');
 $('gear').click();runSteps(100,false);
 check(p.fleetGear>.16&&p.fleetGear<.40,'gear travels continuously');
 const cursor=tape.count-1.5,begin=tapeAt(Math.floor(cursor)).frame.fleetGear,end=tapeAt(Math.ceil(cursor)).frame.fleetGear;
 check(playbackPose(cursor).fleetGear>begin&&playbackPose(cursor).fleetGear<end,'gear animation interpolates in replay');
 runSteps(365,false);
 check(p.fleetGear===1&&gearMesh().some(f=>f.control==='tire'),'wheels are visible at full extension');
 $('gear').click();runSteps(480,false);
 check(p.fleetGear===0&&!gearMesh().some(f=>f.control==='tire'),'gear retracts into the bays');
 for(const renderer of ['canvas','webgl']){
  gpuMode=renderer;draw();check(gpuUsed===(renderer==='webgl'),'rendered by '+renderer);
 }
}

aircraft='f16';reset('takeoff');p.flapVisual=0;
const le=coordinate(visible(),'leadingFlap',1,1);
p.flapVisual=30;
check(coordinate(visible(),'leadingFlap',1,1)<le-.026,'leading-edge flap droops');
const brakeLight=coordinate(visible(),'speedbrake',0,1);
$('spoilers').click();runSteps(79);
check(Math.abs(coordinate(visible(),'speedbrake',0,1)-brakeLight)>.025,'speed brakes open');
check(p.fleetGear===1,'gear remains down on the runway');

aircraft='hornet';reset('carrierLaunch');
const outerAileronHeight=()=>Math.max(...visible()
 .filter(f=>f.control==='aileron'&&f.wingSide===1).flatMap(f=>f.v.map(v=>v[1])));
// The outer-hinged main doors must clear the tires whenever they are moving.
for(let i=0;i<=100;i++){
 p.fleetGear=i/100;
 const mesh=gearMesh();
 for(const leg of [0,2]){
  const points=control=>mesh.filter(f=>f.control===control&&f.leg===leg).flatMap(f=>f.v);
  const tires=points('tire'),door=points('gearDoor');
  const nearestDoor=Math.min(...door.map(v=>Math.abs(v[0])));
  check(door.length&&tires.every(v=>Math.abs(v[0])<nearestDoor-.02),'main door clears the tire throughout retraction');
  if(i===19)check(tires.length&&tires.every(([x,y,z])=>Math.abs(x)>hornetMainBay.inner&&
   Math.abs(x)<hornetMainBay.outer&&y>hornetMainBay.bottom&&y<-.20&&
   z>hornetMainBay.rear&&z<hornetMainBay.front-.045),
   'main tire parks inside the bay');
 }
}
p.fleetGear=1;
const hornetFlaps=aircraftMeshRegistry.hornet.surfaces.filter(s=>s.faces[0].control==='flap');
const flapHinges=hornetFlaps.map(s=>s.faces.filter(f=>f.hingeCuff));
for(const angle of [0,5,10,15,20,25,30]){
 p.flapVisual=angle;
 for(const [i,s] of hornetFlaps.entries()){
  const live=movingControlFaces([s]).filter(f=>f.hingeCuff);
  const distance=([x,y,z])=>Math.hypot(...cross([x-s.origin[0],y-s.origin[1],z-s.origin[2]],s.axis));
  check(live.length&&live.every((face,j)=>face.v.every((v,k)=>Math.abs(distance(v)-distance(flapHinges[i][j].v[k]))<.001)),
   'flap cuff stays centered on its hinge through deployment');
 }
}
p.flapVisual=p.flaps;
const unfolded=outerAileronHeight();
const collisionSpan=()=>Math.max(...currentAirframeTriangles().flatMap(f=>f.v.map(v=>v[0])));
const fullSpan=collisionSpan();
toggleWingFold();runSteps(100,false);
check(p.fleetFold>.44&&p.fleetFold<.56&&p.deck,'wingtip folds progressively on the carrier');
check(collisionSpan()<fullSpan-.4,'collision tip follows the animated hinge');
runSteps(121,false);
check(outerAileronHeight()>unfolded+1.6,'aileron follows the folding wingtip');
toggleWingFold();runSteps(227,false);check(hornetCanFly(),'the tips unlock after extending');
const hookUp=coordinate(visible(),'hook',1);
toggleHook();runSteps(75,false);
check(coordinate(visible(),'hook',1)<hookUp-.37,'the arresting hook rotates down');
key('KeyE');runSteps(95,false);key('KeyE',false);
check(p.deck&&p.surfaceCommands.yaw>.8,'rudder receives carrier-deck input');
for(const renderer of ['webgl','canvas']){
 gpuMode=renderer;draw();check(gpuUsed===(renderer==='webgl'),'carrier renders with '+renderer);
}

aircraft='concorde';reset('takeoff');
check(p.fleetDroop===5&&$('flaps').hidden,'taxi nose detent and correct flight controls');
reset('landing');check(p.fleetDroop===12.5,'landing nose detent');
const noseDown=coordinate(visible(),'droopNose',1);
reset('free');
check(p.fleetDroop===0&&coordinate(visible(),'droopNose',1)>noseDown+.45,'the visor and flight nose retract');
check(aircraftMeshRegistry.concorde.surfaces.filter(s=>s.faces[0].control==='elevon').length===6,'six elevons');
check(aircraftMeshRegistry.concorde.surfaces.filter(s=>s.faces[0].control==='rudder').length===2,'two rudder sections');
// Compare the swept elevon bounds with the visible engine housings and outlets.
const bounds=faces=>[0,1,2].map(axis=>{
 const values=faces.flatMap(f=>f.v.map(v=>v[axis]));
 return [Math.min(...values),Math.max(...values)];
});
const nacelleBounds=[-6.1,-4.1,4.1,6.1].map(x=>bounds(visible().filter(f=>f.station===x)));
for(const pitch of [-1,-.5,0,.5,1])for(const roll of [-1,-.5,0,.5,1]){
 Object.assign(controls,{pitch,roll});
 for(const surface of aircraftMeshRegistry.concorde.surfaces.filter(s=>s.faces[0].control==='elevon')){
  const swept=bounds(movingControlFaces([surface]));
  check(nacelleBounds.every(engine=>engine.some(([min,max],axis)=>swept[axis][0]>max+.05||
   swept[axis][1]<min-.05)),'Concorde elevons clear the nacelles through combined pitch and roll');
 }
}
Object.assign(controls,{pitch:0,roll:0});
const flap=p.flaps;action('flapsExtend');check(p.flaps===flap,'Concorde has no conventional flaps');
reset('takeoff');$('reverse').click();runSteps(84,false);
check(visible().some(f=>f.control==='reverser')&&p.fleetReverse>.9,'reverser buckets deploy on rollout');

aircraft='sr71';reset('free');
check(p.fleetSpike>.55,'high-Mach state retracts the inlet cones');
const fastInlet=coordinate(visible(),'inletCone',2);
p.v=150;p.velocity=mul(p.forward,p.v);runSteps(160,false);
check(coordinate(visible(),'inletCone',2)>fastInlet+.26,'inlet cones extend at low speed');

aircraft='beaver';reset('water');
const rudder=JSON.stringify(visible().filter(f=>f.control==='waterRudder'));
key('KeyQ');runSteps(95,false);key('KeyQ',false);
check(p.water?.seaplane&&p.surfaceCommands.yaw<-.8,'rudder receives float-taxi input');
check(JSON.stringify(visible().filter(f=>f.control==='waterRudder'))!==rudder,'float rudders visibly steer');
p.engine=.7;const prop=p.fleetProp;stepFleetVisuals(.125);
check(p.fleetProp>prop+500,'propeller turns under power');
gpuMode='webgl';draw();check(gpuUsed,'floatplane on water renders in WebGL');
gpuMode='canvas';draw();check(!gpuUsed,'floatplane on water renders in Canvas');
return {airframes:Object.keys(systems).length,flaps:[0,10,20,30],renderers:['Canvas','WebGL'],replay:true};
