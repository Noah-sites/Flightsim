'use strict';
// Sample every 8 fixed steps. Share immutable meshes, pack debris transforms.
const tape={frames:new Array(901),head:0,count:0,steps:0,active:false};
function clearTape(){
 tape.frames.fill(null);tape.head=tape.count=tape.steps=0;
}
function recordFrame(){
 if(++tape.steps%8&&!p.ended)return;
 const frame={recordedMinutes:clock.minutes,recordedWeather:{...weather}};
 for(const k of Object.keys(p))if(p[k]===null||typeof p[k]!=='object')frame[k]=p[k];
 for(const k of ['forward','right','up','velocity','travel','wind','wingLoss'])if(p[k])frame[k]=p[k].slice();
 for(const k of ['wingCuts','wingIntegrity','wingDeformation','controlHealth','surfaceCommands','lostTail','director','water','deck','initialGlide','bellySkid','log','dent'])if(p[k])frame[k]={...p[k]};
 if(p.tug){const {x,z,hd}=p.tug;frame.tug={x,z,hd}}
 if(p.legs)frame.legs=p.legs.map(v=>({...v,tires:v.tires?.map(t=>({...t}))}));
 if(p.engines)frame.engines=p.engines.map(v=>({...v}));
 if(p.groundMarks)frame.groundMarks=p.groundMarks.slice();
 const bits=p.debris||[],poses=new Float32Array(bits.length*6);
 bits.forEach((d,i)=>{poses.set(d.center,i*6);poses.set(d.angles||[0,0,d.angle],i*6+3)});
 const fx=(p.impactFX||[]).slice(-18).map(f=>({pos:f.pos.slice(),life:f.life,max:f.max,spark:f.spark,tireSmoke:f.tireSmoke,rubber:f.rubber}));
 const damageFX=(p.damageFX||[]).slice(-24).map(f=>({pos:f.pos.slice(),size:f.size,life:f.life,max:f.max,fire:f.fire}));
 const sample={frame,poses,fx,damageFX,meshes:bits.map(d=>d.faces),controls:{...controls},navalTime,waterClock,navTarget};
 tape.frames[tape.head]=sample;tape.head=(tape.head+1)%tape.frames.length;tape.count=Math.min(tape.count+1,tape.frames.length);
}
function tapeAt(i){return tape.frames[(tape.head+tape.frames.length-tape.count+i)%tape.frames.length]}
function playbackPose(cursor){
 const i=Math.floor(cursor),a=tapeAt(i),b=tapeAt(Math.min(i+1,tape.count-1)),t=cursor-i;
 const state={...a.frame,ended:false,impactFX:a.fx,damageFX:a.damageFX||[]};
 for(const key of ['x','y','z','v','vy'])state[key]=mix(a.frame[key],b.frame[key],t);
 if(a.frame.tug&&b.frame.tug){
  const from=a.frame.tug,to=b.frame.tug;
  state.tug={x:mix(from.x,to.x,t),z:mix(from.z,to.z,t),hd:from.hd+headingError(to.hd,from.hd)*t};
 }
 state.flapVisual=mix(a.frame.flapVisual??a.frame.flaps,b.frame.flapVisual??b.frame.flaps,t);
 state.noseSteer=mix(a.frame.noseSteer||0,b.frame.noseSteer||0,t);
 if(a.frame.fleetGear!=null)for(const key of fleetAnimationKeys)state[key]=mix(a.frame[key],b.frame[key],t);
 if(a.frame.boeingGear!=null){
  for(const key of ['boeingGear','boeingSpoiler','boeingReverse','boeingWheelTravel','trim'])state[key]=mix(a.frame[key],b.frame[key],t);
  state.engines=a.frame.engines.map((engine,i)=>({...engine,fanPhase:mix(engine.fanPhase||0,b.frame.engines[i].fanPhase||0,t)}));
 }
 if(a.frame.surfaceCommands&&b.frame.surfaceCommands)state.surfaceCommands=Object.fromEntries(
  Object.keys(a.frame.surfaceCommands).map(key=>[key,mix(a.frame.surfaceCommands[key],b.frame.surfaceCommands[key],t)]));
 for(const key of ['forward','up','right'])state[key]=unit(a.frame[key].map((v,j)=>mix(v,b.frame[key][j],t)));
 state.debris=a.meshes.map((faces,j)=>{
  const values=Array.from(a.poses.subarray(j*6,j*6+6),(v,k)=>mix(v,b.poses[j*6+k]??v,t));
  return {faces,fragment:true,center:values.slice(0,3),angles:values.slice(3),angle:0};
 });
 return state;
}
deskPage('replay','Replay','<p>Review up to 60 seconds of this flight. Live simulation freezes during review.</p><button class="primary" id="review">Review flight</button><output id="reviewHint"></output>');
function enterReplay(){
 if(tape.count<2){$('reviewHint').textContent='Fly a little longer to begin recording.';return}
 Object.assign(tape,{active:true,playing:true,cursor:Math.max(0,tape.count-151),saved:{cameraMode,orbitYaw,orbitElev,zoom,chase}});
 neutral();$('consoleDeck').hidden=true;$('transport').hidden=false;$('timeline').max=tape.count-1;
 $('playbackCamera').value=cameraMode;$('fsim').classList.add('reviewing');chase=null;
 for(const el of document.querySelectorAll('#fsim > :not(#flightStage),#flightViewTools,#miniPanel'))el.inert=true;
 if(mixer)mixer.bus.Master.gain.setTargetAtTime(0,boomAudio.currentTime,.02);
}
function leaveReplay(){
 tape.active=false;neutral();last=0;physicsAccumulator=0;
 const saved=tape.saved;selectCamera(saved.cameraMode);
 ({orbitYaw,orbitElev,zoom,chase}=saved);
 $('transport').hidden=true;$('fsim').classList.remove('reviewing');
 for(const el of document.querySelectorAll('#fsim > :not(#flightStage),#flightViewTools,#miniPanel'))el.inert=false;
 miniLast=navLast=-Infinity;lastHudSync=-Infinity;sync();
}
function chooseFrame(n){tape.cursor=clamp(n,0,tape.count-1);chase=null;tape.playing=false}
$('review').onclick=enterReplay;$('returnLive').onclick=leaveReplay;
$('timeline').oninput=e=>chooseFrame(+e.target.value);
$('backFive').onclick=()=>chooseFrame(tape.cursor-75);
$('aheadFive').onclick=()=>chooseFrame(tape.cursor+75);
$('playbackCamera').onchange=e=>selectCamera(+e.target.value);
$('playTape').onclick=()=>{
 if(tape.cursor>=tape.count-1&&+$('playRate').value>0)chooseFrame(0);
 if(tape.cursor<=0&&+$('playRate').value<0)chooseFrame(tape.count-1);
 tape.playing=!tape.playing;
};
function drawReplay(dt){
 if(tape.playing){
  tape.cursor=clamp(tape.cursor+dt*15*Number($('playRate').value),0,tape.count-1);
  if(tape.cursor===0||tape.cursor===tape.count-1)tape.playing=false;
 }
 const i=Math.floor(tape.cursor),sample=tapeAt(i),next=tapeAt(Math.min(i+1,tape.count-1)),live={p,controls:{...controls},navalTime,waterClock,navTarget,paused};
 try{
  p=playbackPose(tape.cursor);attitude();
  for(const key of Object.keys(controls))controls[key]=mix(sample.controls[key],next.controls[key],tape.cursor-i);
  ({waterClock,navalTime,navTarget}=sample);paused=false;
  draw();$('timeline').value=tape.cursor;
  $('playTape').textContent=tape.playing?'Pause':'Play';
  $('timeAgo').textContent=((tape.cursor-tape.count+1)/15).toFixed(1)+' s'+(p.broken?' · Breakup':p.crashing?' · Impact':p.touch?' · Touchdown':p.gearLost?' · Gear loss':p.wingCuts?' · Fracture':'');
 }finally{
  ({p,waterClock,navalTime,navTarget,paused}=live);Object.assign(controls,live.controls);
 }
}
