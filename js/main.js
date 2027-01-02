'use strict';
// Flightsim — main
let physicsAccumulator=0;
const PHYSICS_STEP=1/120;
const pauseDialog = $('pauseMenu');
let flightFrame = null;

function queueFlightFrame(){
 if(flightFrame===null)flightFrame=requestAnimationFrame(loop);
}

function syncFlightLoop(){
 if(!fsRoot.inert){
  queueFlightFrame();
  return;
 }
 if(flightFrame!==null){
  cancelAnimationFrame(flightFrame);
  flightFrame=null;
 }
 last=0;
 physicsAccumulator=0;
 // Apply the paused audio gain once before stopping the frame loop.
 mixFlight();
}

function loop(t){
 flightFrame=null;
 const dt = last ? Math.min((t - last) / 1000, .1) : 0;
 last = t;
 if(tape.active){
  drawReplay(dt);
  queueFlightFrame();
  return;
 }
 if(pauseDialog.open){
  paused = true;
  gamepad(true);
  physicsAccumulator = 0;
 }else if(paused || p.ended || controlsDialog.open){
  physicsAccumulator = 0;
 }else{
  physicsAccumulator += dt;
  const framePad = gamepad();
  let steps = 0;
  while(physicsAccumulator >= PHYSICS_STEP && !pauseDialog.open && !paused && !p.ended && steps++ < 8){
   const previous = pose();
   update(PHYSICS_STEP, framePad);
   if(!p.ended) collisionStep(previous);
   afterStep(PHYSICS_STEP);
   if(typeof stepChallenge === 'function') stepChallenge();
   physicsAccumulator -= PHYSICS_STEP;
  }
  if(steps >= 8) physicsAccumulator = Math.min(physicsAccumulator, PHYSICS_STEP);
 }
 mixFlight();
 draw();
 queueFlightFrame();
}
// Touchscreen pitch follows conventional flight-stick directions:
// push forward (upper arrow) to lower the nose; pull back to raise it.
function touchControlKey(key,touch){return touch?(key==='up'?'down':key==='down'?'up':key):key}
const mobilePad=typeof matchMedia==='function'&&matchMedia('(hover: none), (pointer: coarse)').matches;
document.querySelectorAll('[data-hold]').forEach(b=>{
 const physical=b.dataset.hold;
 if(mobilePad&&(physical==='up'||physical==='down'))b.setAttribute('aria-label',physical==='up'?'Pitch down':'Pitch up');
 function on(e){
  if(e.button!==0||tape.active)return;
  e.preventDefault();if(heldControls.has(b))return;
  const action=touchControlKey(physical,mobilePad||e.pointerType==='touch'||e.pointerType==='pen');
  heldControls.set(b,{action,pointer:e.pointerId});b.classList.add('held');
  try{b.setPointerCapture(e.pointerId)}catch{}
 }
 function off(e){if(heldControls.get(b)?.pointer===e.pointerId)releaseHeldControl(b)}
 b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('lostpointercapture',off);
 b.addEventListener('keydown',e=>{
  if(tape.active||e.code!=='Space'&&e.code!=='Enter')return;
  e.preventDefault();e.stopPropagation();
  if(!e.repeat&&!heldControls.has(b)){heldControls.set(b,{action:physical,key:e.code});b.classList.add('held')}
 });
 b.addEventListener('keyup',e=>{if(heldControls.get(b)?.key===e.code)releaseHeldControl(b)});
 b.addEventListener('blur',()=>{if(heldControls.get(b)?.key)releaseHeldControl(b)});
});
$('gear').onclick=()=>{if(!p.ground&&!floatplane()&&!p.gearLost&&!p.bellySkid)p.gear=!p.gear;sync()};
$('flaps').onclick=()=>{if(blackbird()||concorde())return;p.flaps=({0:10,10:20,20:30,30:0})[p.flaps];sync()};
$('brake').onclick=()=>{p.brake=!p.brake;sync()};
$('spoilers').onclick=()=>{p.spoilers=!p.spoilers;sync()};
$('reverse').onclick=()=>{if(fighter()||blackbird()||floatplane()||rocket())return;if(!p.ground){msg('Reverse thrust is available only on the ground.');return}p.reverse=!p.reverse;if(p.reverse){p.th=0;$('throttle').value=0}sync()};
$('autopilot').onclick=()=>{toggleDirector();sync()};
$('level').onclick=()=>{orient(p.hd,rocket()?90:0);p.rollRate=p.pitchRate=0;p.trim=0;p.ap=false;controls.pitch=controls.roll=0};
$('pause').onclick=()=>{
 if(pauseDialog.open){pauseDialog.close();return}
 neutral();
 paused = true;
 pauseDialog.showModal();
};
$('resumeFlight').onclick=()=>pauseDialog.close();
pauseDialog.addEventListener('close', ()=>{
 if(!$('fsim').inert) paused = false;
 neutral();
});
$('pauseFlightActions').addEventListener('click', event=>{
 if(event.target.closest('button')) pauseDialog.close();
});
$('reset').onclick=()=>reset();$('approach').onclick=()=>reset('landing');$('departure').onclick=()=>reset('takeoff');$('freeflight').onclick=()=>reset('free');
$('carrierLaunch').onclick=()=>reset('carrierLaunch');$('carrierApproach').onclick=()=>reset('carrierApproach');$('hook').onclick=toggleHook;$('catapult').onclick=launchCatapult;$('wingFold').onclick=toggleWingFold;
const cameraNames=['Cockpit','Chase','Free Orbit','Cinematic'];function selectCamera(i){cameraMode=i;external=i!==0;recenter();$('camera').textContent='Camera: '+cameraNames[i]}
$('camera').onclick=()=>selectCamera((cameraMode+1)%cameraNames.length);
$('rollFollow').onclick=()=>{followRoll=!followRoll;const b=$('rollFollow');b.textContent='Follow roll: '+(followRoll?'On':'Off');b.setAttribute('aria-pressed',String(followRoll));b.classList.toggle('active',followRoll);b.blur()};
$('launch').onclick=()=>{if(rocket())igniteRocket()};
$('mapToggle').onclick=toggleOrbitMap;$('mapIn').onclick=()=>changeMapZoom(1.4);$('mapOut').onclick=()=>changeMapZoom(1/1.4);$('mapFit').onclick=fitOrbitMap;$('mapFollow').onclick=toggleMapFollow;
$('stage').onclick=separateRocket;$('warp').onclick=cycleRocketWarp;$('autostage').onclick=toggleRocketAuto;
$('afterburner').onclick=()=>{if(fighter()||blackbird()){unlockAudio();p.ab=!p.ab;sync()}};
$('aircraftSelect').onchange=e=>{unlockAudio();aircraft=e.target.value in profiles?e.target.value:'737';$('specText').textContent=profile().spec;selectCamera(1);reset(rocket()?'launch':floatplane()?'water':'free');$('aircraftSelect').blur()};
$('specText').textContent=profile().spec;$('camera').textContent='Camera: Cockpit';

$('mousemode').onclick=toggleMouse;

const continuous=new Set(['pitchUp','pitchDown','rollLeft','rollRight','yawLeft','yawRight','throttleUp','throttleDown','wheelBrake','trimUp','trimDown','taxiBackup']);
const arrows={ArrowUp:'pitchDown',ArrowDown:'pitchUp',ArrowLeft:'rollLeft',ArrowRight:'rollRight'};
const canonical=code=>code==='ShiftRight'?'ShiftLeft':code==='ControlRight'?'ControlLeft':code;
function getAction(code){
 const scope=rocket()?'rocket':'plane',key=canonical(code);
 return Object.keys(settings.bindings).find(action=>settings.bindings[action]===key&&['all',scope].includes(bindingDefinitions[action].scope))||arrows[key];
}
const referenceOnly=[
 ['Camera, menus and replay',[
  ['Orbit camera','Right-drag'],['Restart flight','Enter'],['Navigate buttons and menus','Tab / Shift + Tab'],
  ['Activate focused button','Enter / Space'],['Play or pause replay','Space'],['Jump five seconds in replay','← / →'],['Exit replay','Esc']
 ]]
];
const bindingStatus=$('bindingStatus'),bindingInstructions=bindingStatus.textContent;
const bindingsGrid=$('bindgrid'),bindingButtons=new Map();
for(const [title,entries] of [...bindingGroups.map(([heading,,rows])=>[heading,rows.map(row=>row[0])]),...referenceOnly]){
 const group=document.createElement('section'),heading=document.createElement('h3');
 heading.textContent=title;group.className='bindingGroup';group.append(heading);
 for(const entry of entries){
  const editable=typeof entry==='string',row=document.createElement(editable?'button':'div');
  const label=document.createElement('span'),key=document.createElement('kbd');
  row.className='bindingRow';label.textContent=editable?names[entry]:entry[0];
  if(editable){
   row.type='button';row.dataset.binding=entry;bindingButtons.set(entry,row);
   row.onclick=()=>{rebinding=rebinding===entry?null:entry;neutral();drawBindings()};
  }else key.textContent=entry[1];
  row.append(label,key);group.append(row);
 }
 bindingsGrid.append(group);
}
function drawBindings(){
 const assigned=Object.values(settings.bindings);
 for(const [action,row] of bindingButtons){
  const key=settings.bindings[action],editing=rebinding===action;
  const alternate=Object.keys(arrows).find(code=>arrows[code]===action&&!assigned.includes(code));
  row.lastElementChild.textContent=editing?'Press key…':displayKey(key)+(alternate?' / '+displayKey(alternate):'');
  row.setAttribute('aria-pressed',String(editing));
 }
 bindingStatus.textContent=rebinding?'Press a new key for '+names[rebinding].toLowerCase()+', or Escape to cancel.':bindingInstructions;
 $('taxiBackup').title='Hold '+boundKey('taxiBackup')+' or hold this button to back up near a stop, at idle, with brakes released.';
 syncOrbitMapLabel();
 renderedGuide=null;syncFlightHud();
}
function assignBinding(action,key){
 const updated={...settings.bindings},previous=updated[action];
 const displaced=Object.keys(updated).filter(other=>other!==action&&updated[other]===key&&sharedBindingScope(action,other));
 updated[action]=key;
 for(const other of displaced)delete updated[other];
 for(const other of displaced){
  if(!Object.keys(updated).some(bound=>updated[bound]===previous&&sharedBindingScope(bound,other)))updated[other]=previous;
 }
 settings.bindings=loadBindings(updated);saveControls();
}
$('expandControls').onclick=()=>{neutral();controlsDialog.showModal()};
$('closeControls').onclick=()=>controlsDialog.close();
controlsDialog.addEventListener('close',()=>{rebinding=null;neutral();drawBindings()});
function drawSettings(){for(const k of ['pitch','roll','yaw','mouse']){$(k+'Sens').value=Math.round(settings[k]*100);$(k+'Val').textContent=Math.round(settings[k]*100)+'%'}$('invert').checked=settings.invert;drawBindings()}
for(const k of ['pitch','roll','yaw','mouse'])$(k+'Sens').oninput=e=>{settings[k]=Number(e.target.value)/100;$(k+'Val').textContent=e.target.value+'%';saveControls()};
$('invert').onchange=e=>{settings.invert=e.target.checked;saveControls()};
$('defaults').onclick=()=>{settings={pitch:1,roll:1,yaw:1,mouse:1,invert:false,bindings:{...defaultBindings}};rebinding=null;saveControls();drawSettings()};
document.addEventListener('keydown',e=>{
 const code=canonical(e.code);
 const focusable=e.target.matches?.('button, input, select, textarea, summary, a[href], [contenteditable=true]');
 if(tape.active){
  if(code==='Escape'){e.preventDefault();leaveReplay()}
  else if(!focusable){
   const replayActions={Space:'playTape',ArrowLeft:'backFive',ArrowRight:'aheadFive'};
   if(replayActions[code]){e.preventDefault();if(!e.repeat)$(replayActions[code]).click()}
  }
  return;
 }
 if(pauseDialog.open){
  if(!e.target.matches?.('input, select') && getAction(code)==='pause'){
   e.preventDefault();
   if(!e.repeat) pauseDialog.close();
  }
  return;
 }
 if(controlsDialog.open){
  if(!rebinding)return;
  if(code!=='Tab')e.preventDefault();
  if(code!=='Escape'&&code!=='Tab'&&(reservedBindingCodes.has(code)||e.metaKey||e.altKey||(e.ctrlKey&&code!=='ControlLeft'))){
   bindingStatus.textContent='Choose a different key. This key is reserved for the browser or navigation.';return;
  }
  if(code!=='Escape'&&code!=='Tab')assignBinding(rebinding,code);
  rebinding=null;drawBindings();return;
 }
 if(e.target.closest?.('#consoleDeck')&&e.target.matches('input,select,button')){
  if(code==='Enter'||code==='Escape'){if(!e.target.matches('button'))e.target.blur();return}
  if(e.target.matches('input,select'))return;
 }
 if(focusable&&(code==='Enter'||code==='Space'))return;
 if(code==='Enter'){e.preventDefault();if(!e.repeat){neutral();physicsAccumulator=0;reset()}return}
 if(e.target?.matches?.('input,select,textarea,[contenteditable=true]'))return;
 if((e.metaKey||e.altKey||e.ctrlKey)&&code!=='ControlLeft'&&!keys.throttleDown)return;
 if(code==='Escape'&&flightExpanded&&!nativeFullscreen()){e.preventDefault();exitFlightFullscreen();return}
 const a=getAction(code);if(!a)return;e.preventDefault();
 if(continuous.has(a)){keys[a]=true;return}if(!e.repeat)action(a)
});
document.addEventListener('keyup',e=>{const a=getAction(e.code);if(a)keys[a]=false});
document.addEventListener('click',e=>{
 const button=e.target.closest?.('button');
 if(e.detail>0&&button&&!button.closest('#settings, #pauseMenu, #consoleDeck, #transport'))button.blur();
});
c.addEventListener('contextmenu',e=>e.preventDefault());
c.addEventListener('pointerdown',e=>{if(rocket()&&orbitMapOpen){mapPointerDown(e);return}if((e.button===2||e.pointerType==='touch')&&external){orbitDrag={x:e.clientX,y:e.clientY};c.setPointerCapture?.(e.pointerId);e.preventDefault()}});
c.addEventListener('pointermove',e=>{
 if(rocket()&&orbitMapOpen){mapPointerMove(e);return}
 if(orbitDrag){orbitYaw=(orbitYaw-(e.clientX-orbitDrag.x)*.35+540)%360-180;orbitElev=clamp(orbitElev+(e.clientY-orbitDrag.y)*.25,-5,65);orbitDrag={x:e.clientX,y:e.clientY};return}
 if(mouseMode&&e.pointerType==='mouse'&&!controlsDialog.open){const r=c.getBoundingClientRect();mouseX=clamp((e.clientX-r.left-r.width/2)/(r.width*.27)*settings.mouse,-1,1);mouseY=clamp((e.clientY-r.top-r.height*.47)/(r.height*.30)*settings.mouse*(settings.invert?-1:1),-1,1);$('mouseaim').style.left=((e.clientX-r.left)/r.width*100)+'%';$('mouseaim').style.top=((e.clientY-r.top)/r.height*100)+'%'}
});
function stopOrbit(e){mapPointers.delete(e.pointerId);orbitDrag=null}
c.addEventListener('pointerup',stopOrbit);c.addEventListener('pointercancel',stopOrbit);c.addEventListener('lostpointercapture',stopOrbit);
c.addEventListener('pointerleave',()=>{if(!orbitDrag){mouseX=mouseY=0;$('mouseaim').style.left='50%';$('mouseaim').style.top='47%'}});
function zoomCamera(scale){
 if(rocket()&&orbitMapOpen)changeMapZoom(1/scale);
 else if(external)zoom=clamp(zoom*scale,profile().near,profile().far);
}
c.addEventListener('wheel',e=>{if(external||rocket()&&orbitMapOpen){e.preventDefault();zoomCamera(Math.exp(e.deltaY*.0012))}},{passive:false});
c.addEventListener('dblclick',()=>{if(rocket()&&orbitMapOpen){fitOrbitMap();return}if(external)recenter()});
window.addEventListener('blur',()=>{clearMapPointers();neutral()});
const renderMode=$('renderMode');
try{gpuMode=localStorage.getItem('flightsim-renderer')==='webgl'?'webgl':'canvas'}catch{}
renderMode.value=gpuMode;
const distanceSelect=$('renderDistance');
try{const saved=localStorage.getItem('flightsim-distance');if(renderDistanceOptions.includes(saved))renderDistance=saved}catch{}
distanceSelect.value=renderDistance;
distanceSelect.onchange=()=>{renderDistance=renderDistanceOptions.includes(distanceSelect.value)?distanceSelect.value:'auto';try{localStorage.setItem('flightsim-distance',renderDistance)}catch{}distanceSelect.blur()};
const qualitySelect=$('graphicsQuality');try{const saved=localStorage.getItem('flightsim-quality');if(saved in graphicPresets)graphicsQuality=saved}catch{}qualitySelect.value=graphicsQuality;qualitySelect.onchange=()=>{graphicsQuality=qualitySelect.value in graphicPresets?qualitySelect.value:'balanced';try{localStorage.setItem('flightsim-quality',graphicsQuality)}catch{}qualitySelect.blur()};
renderMode.onchange=()=>{gpuMode=renderMode.value==='webgl'?'webgl':'canvas';try{localStorage.setItem('flightsim-renderer',gpuMode)}catch{}if(gpuMode==='webgl'){gpuDisabled=false;gpuError=''}renderMode.blur()};
const fovInput=$('cameraFov');
try{const saved=localStorage.getItem('flightsim-fov');if(saved!==null&&Number.isFinite(Number(saved)))cameraFov=clamp(Number(saved),45,90)}catch{}
function syncFov(){fovInput.value=cameraFov;$('cameraFovRead').textContent=cameraFov+'°';try{localStorage.setItem('flightsim-fov',String(cameraFov))}catch{}}
fovInput.oninput=()=>{cameraFov=clamp(Number(fovInput.value),45,90);syncFov()};
$('cameraFovReset').onclick=()=>{cameraFov=66;syncFov();fovInput.blur()};syncFov();
// Fullscreen is a user-initiated view change, not a flight reset.
let flightExpanded=false,enteredNative=false,fullscreenAttempt=0;
const fsRoot=$('fsim'),stage=$('flightStage'),flightScreen=c.parentElement;
function nativeFullscreen(){return document.fullscreenElement||document.webkitFullscreenElement||null}
function fitFlightScreen(){
 if(!flightExpanded){flightScreen.style.width='';return}
 const w=stage.clientWidth,h=stage.clientHeight;
 if(w>0&&h>0)flightScreen.style.width=Math.min(w,h*W/H)+'px';
}
function setFlightExpanded(on){
 flightExpanded=on;fsRoot.classList.toggle('expanded',on);document.body.classList.toggle('flight-expanded',on);
 $('fullscreenToggle').textContent=on?'Exit fullscreen':'Fullscreen';$('fullscreenToggle').setAttribute('aria-pressed',String(on));$('fullscreenToggle').classList.toggle('active',on);
 $('fullControls').hidden=!on;if(on)fsRoot.classList.toggle('hide-flight-controls',!mobilePad);
 syncFullscreenControls();fitFlightScreen();neutral();
}
function syncFullscreenControls(){
 const visible=!fsRoot.classList.contains('hide-flight-controls'),button=$('fullControls');
 button.setAttribute('aria-label',visible?'Hide lower flight controls':'Show lower flight controls');
 button.setAttribute('aria-pressed',String(visible));
}
function exitFlightFullscreen(){
 fullscreenAttempt++;const native=nativeFullscreen()===fsRoot;enteredNative=false;setFlightExpanded(false);
 if(native){const exit=document.exitFullscreen||document.webkitExitFullscreen;try{const result=exit?.call(document);result?.catch?.(()=>{})}catch{}}
}
async function toggleFlightFullscreen(){
 if(flightExpanded){exitFlightFullscreen();return}
 const attempt=++fullscreenAttempt;setFlightExpanded(true);$('fullscreenToggle').blur();
 const request=fsRoot.requestFullscreen||fsRoot.webkitRequestFullscreen;
 if(!request)return; // CSS fallback, e.g. iPad browsers without element fullscreen.
 try{await request.call(fsRoot);if(attempt!==fullscreenAttempt){if(nativeFullscreen()===fsRoot)(document.exitFullscreen||document.webkitExitFullscreen)?.call(document);return}enteredNative=nativeFullscreen()===fsRoot;}catch{}fitFlightScreen()
}
function fullscreenChanged(){
 if(nativeFullscreen()===fsRoot){enteredNative=true;if(!flightExpanded)setFlightExpanded(true)}
 else if(enteredNative){enteredNative=false;setFlightExpanded(false)}
 fitFlightScreen();
}
$('fullscreenToggle').onclick=toggleFlightFullscreen;
$('fullControls').onclick=()=>{fsRoot.classList.toggle('hide-flight-controls');syncFullscreenControls();fitFlightScreen();$('fullControls').blur()};
document.addEventListener('fullscreenchange',fullscreenChanged);document.addEventListener('webkitfullscreenchange',fullscreenChanged);
window.addEventListener('resize',fitFlightScreen);if(typeof ResizeObserver==='function')new ResizeObserver(fitFlightScreen).observe(stage);
initNavigation();drawSettings();selectCamera(1);reset();
new MutationObserver(syncFlightLoop).observe(fsRoot,{attributeFilter:['inert']});
syncFlightLoop();
