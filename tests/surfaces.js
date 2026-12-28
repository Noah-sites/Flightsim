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
 const rest=surface.faces[0].v,axis=surface.axis,origin=surface.origin;
 const span=kind==='rudder'?1:0;
 const aft=v=>v[2]-origin[2]-(v[span]-origin[span])*axis[2]/axis[span];
 const trailing=rest.reduce((index,v,i)=>aft(v)<aft(rest[index])?i:index,0);
 return movingControlFaces([surface])[0].v[trailing][axisIndex]-rest[trailing][axisIndex];
}

aircraft='737';beginAirportOps('gate');
selectCamera(1);
check(p.flaps===10&&p.flapVisual===10,'JFK gate starts at its configured flap detent');
key('KeyR');runSteps(70);
check(p.flaps===0&&p.flapVisual===0,'keyboard retracts the flaps');
const airlinerMesh=aircraftMeshRegistry['737'];
for(const panel of airlinerMesh.surfaces){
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
check(coordinate(visible(),'flap',2)<flapRetracted-.19,'extended flaps shift aft as well as down');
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

aircraft='hornet';reset('carrierLaunch');
const unfolded=coordinate(visible(),'aileron',1,1);toggleWingFold();
check(coordinate(visible(),'aileron',1,1)>unfolded+.7,'aileron follows the folding wingtip');
key('KeyE');runSteps(95,false);key('KeyE',false);
check(p.deck&&p.surfaceCommands.yaw>.8,'rudder receives carrier-deck input');
aircraft='beaver';reset('water');key('KeyQ');runSteps(95,false);key('KeyQ',false);
check(p.water?.seaplane&&p.surfaceCommands.yaw<-.8,'rudder receives float-taxi input');
return {airframes:Object.keys(systems).length,flaps:[0,10,20,30],renderers:['Canvas','WebGL'],replay:true};
