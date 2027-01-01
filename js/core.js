'use strict';
// Flightsim — core
const $=id=>document.getElementById(id),c=$('flightview'),ctx=c.getContext('2d'),W=c.width,H=c.height,cx=W/2,cy=H*.47;let F=760;
const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
let p,mode='landing',paused=false,external=true,keys={},last=0,cameraMode=1,followRoll=false;
const profiles={
 '737':{label:'737',spec:'Mach 0.82 max · 340 KIAS operating limit · twin turbofan',vmo:340,mmo:.82,height:3.48,eye:3.48,zoom:90,elev:12,near:42,far:155,approach:67,free:115,landingPower:.48,rotation:68,landingMax:86,stallClean:62,stallDirty:51,pitch:8.5,roll:24,yaw:18},
 sr71:{label:'SR-71 BLACKBIRD',spec:'Mach 3.2 class · 85,000 ft cruise · twin J58-inspired engines',vmo:500,mmo:3.2,height:2.75,eye:3.65,zoom:78,elev:12,near:38,far:190,approach:92,free:220,landingPower:.52,rotation:105,landingMax:120,stallClean:83,stallDirty:83,pitch:16,roll:45,yaw:10},
 concorde:{label:'Concorde',spec:'Mach 2.04 cruise · 400 KIAS limit · four Olympus turbojets',vmo:400,mmo:2.04,height:4.2,eye:5.1,zoom:125,elev:12,near:65,far:210,approach:83,free:155,landingPower:.55,rotation:100,landingMax:110,stallClean:78,stallDirty:78,pitch:18,roll:48,yaw:12},
 f16:{label:'F-16C',spec:'Mach 2 at altitude · 50,000+ ft ceiling · 9 G design limit · single engine',vmo:800,mmo:2,height:1.85,eye:2.9,zoom:32,elev:10,near:18,far:90,approach:78,free:180,landingPower:.40,rotation:75,landingMax:100,stallClean:72,stallDirty:60,pitch:46,roll:160,yaw:22},
 hornet:{label:'F/A-18E',spec:'Mach 1.6 class · twin engines · folding wings · carrier operations',vmo:700,mmo:1.6,height:2.35,eye:3.15,zoom:39,elev:11,near:22,far:110,approach:75,free:160,landingPower:.4,rotation:72,landingMax:95,stallClean:65,stallDirty:55,pitch:39,roll:130,yaw:20},
 beaver:{label:'DHC-2 BEAVER',spec:'Floatplane · 14.6 m wingspan · water takeoffs and landings',vmo:120,mmo:.19,height:1.8,eye:2.1,zoom:29,elev:10,near:13,far:75,approach:30,free:43,landingPower:.40,rotation:35,landingMax:40,stallClean:27,stallDirty:23,pitch:27,roll:65,yaw:25},
 rocket:{label:'AURORA V',spec:'153 m SLS-inspired five-stage vehicle · orbital flight · stage separation',vmo:10000,mmo:12,height:0,eye:0,zoom:310,elev:8,near:35,far:850,approach:0,free:0,landingPower:0,rotation:0,landingMax:0,stallClean:0,stallDirty:0,pitch:12,roll:25,yaw:12}
};
let aircraft='737';const profile=()=>profiles[aircraft],hornet=()=>aircraft==='hornet',fighter=()=>aircraft==='f16'||hornet(),blackbird=()=>aircraft==='sr71',concorde=()=>aircraft==='concorde',rocket=()=>aircraft==='rocket',floatplane=()=>aircraft==='beaver';
let boomAudio=null;function unlockAudio(){try{const A=window.AudioContext||window.webkitAudioContext;if(A){boomAudio??=new A();if(boomAudio.state==='suspended')boomAudio.resume().catch(()=>{})}}catch{}}
function sonicBoom(){try{if(!boomAudio||boomAudio.state!=='running')return;const a=boomAudio,t=a.currentTime,b=a.createBuffer(1,Math.ceil(a.sampleRate*.42),a.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++){let x=i/a.sampleRate;d[i]=(Math.random()*2-1)*Math.exp(-x*22)*(1+.6*Math.exp(-Math.pow((x-.065)/.013,2)))}const src=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain();src.buffer=b;filter.type='lowpass';filter.frequency.value=420;gain.gain.value=.28;src.connect(filter).connect(gain).connect(mixer?.bus.Effects||a.destination);src.start(t)}catch{}}
const bindingGroups=[
 ['Flight','all',[
  ['pitchDown','Pitch down','KeyW'],['pitchUp','Pitch up','KeyS'],['rollLeft','Roll left','KeyA'],['rollRight','Roll right','KeyD'],
  ['yawLeft','Rudder left','KeyQ'],['yawRight','Rudder right','KeyE'],['level','Level aircraft','KeyL'],
  ['throttleUp','Throttle up','ShiftLeft'],['throttleDown','Throttle down','ControlLeft']
 ]],
 ['Aircraft systems','plane',[
  ['wheelBrake','Wheel brakes (hold)','Space'],['brake','Toggle parking brake','KeyO'],['taxiIdle','Idle throttle','KeyI'],
  ['reverse','Reverse thrust','KeyV'],['taxiBackup','Taxi backup (hold)','KeyH'],['gear','Landing gear','KeyG'],
  ['flapsExtend','Extend flaps','KeyF'],['flapsRetract','Retract flaps','KeyR'],['autopilot','Autopilot','KeyZ'],
  ['trimUp','Trim nose up','KeyT'],['trimDown','Trim nose down','KeyY'],['spoilers','Speedbrakes','KeyB'],['afterburner','Afterburner (fighters, SR-71)','KeyX']
 ]],
 ['View and session','all',[
  ['camera','Cycle camera','KeyC'],['recenter','Center camera','Home'],['cameraIn','Zoom camera in','PageUp'],
  ['cameraOut','Zoom camera out','PageDown'],['pause','Pause','KeyP'],['expandControls','Controls reference','Slash'],
  ['fullscreenToggle','Fullscreen','KeyU'],['fullControls','Fullscreen touch panel','Backslash'],
  ['deskButton','Flight desk','Semicolon'],['review','Replay flight','End']
 ]],
 ['Airport and maps','plane',[
  ['mouse','Mouse yoke','KeyM'],['rollFollow','Follow roll','KeyK'],['gateAction','Gate action / runway clearance','KeyJ'],['gateChart','Ground chart','Quote'],
  ['miniToggle','Minimap','KeyN'],['miniIn','Zoom minimap in','Equal'],['miniOut','Zoom minimap out','Minus'],
  ['navToggle','Navigation map','Backquote'],['navZoomIn','Zoom chart in','BracketRight'],['navZoomOut','Zoom chart out','BracketLeft'],
  ['navFollow','Follow on chart','Period'],['navClear','Clear waypoint','Delete']
 ]],
 ['Scenarios and carrier','plane',[
  ['approach','Start landing','Digit1'],['departure','Start takeoff','Digit2'],['freeflight','Start free flight','Digit3'],['gateStart','Gate operations','Digit4'],
  ['carrierLaunch','Carrier launch scenario','Digit5'],['carrierApproach','Carrier landing scenario','Digit6'],
  ['hook','Tailhook','Digit7'],['catapult','Catapult','Digit8'],['wingFold','Fold / extend wings','Digit9']
 ]],
 ['Aurora V','rocket',[
  ['launch','Ignite / engine cutoff','Space'],['stage','Separate stage','KeyJ'],['warp','Time warp','KeyK'],['autostage','Auto stage','KeyO'],
  ['mapToggle','Orbital map','KeyM'],['mapIn','Zoom orbital map in','Equal'],['mapOut','Zoom orbital map out','Minus'],
  ['mapFit','Fit orbit','Digit0'],['mapFollow','Follow spacecraft','Period'],['rocketMouse','Mouse yoke','KeyV']
 ]]
];
const bindingDefinitions=Object.fromEntries(bindingGroups.flatMap(([,scope,rows])=>rows.map(([action,label,key])=>[action,{scope,label,key}])));
const defaultBindings=Object.fromEntries(Object.entries(bindingDefinitions).map(([action,{key}])=>[action,key]));
const names=Object.fromEntries(Object.entries(bindingDefinitions).map(([action,{label}])=>[action,label]));
function sharedBindingScope(a,b){
 const first=bindingDefinitions[a].scope,second=bindingDefinitions[b].scope;
 return first===second||first==='all'||second==='all';
}
const reservedBindingCodes=new Set(['','Enter','Escape','Tab','AltLeft','AltRight','MetaLeft','MetaRight','F5','F11','F12']);
function loadBindings(saved){
 const assigned={},valid=Object.keys(defaultBindings);
 const available=(action,key)=>!reservedBindingCodes.has(key)&&!Object.keys(assigned).some(other=>assigned[other]===key&&sharedBindingScope(action,other));
 // Keep existing preferences ahead of new defaults when loading an older save.
 for(const action of valid){
  const key=saved?.[action];
  if(typeof key==='string'&&available(action,key))assigned[action]=key;
 }
 const fallbacks=[...new Set([...Object.values(defaultBindings),'Comma','Digit0','Insert',
  ...Array.from({length:10},(_,i)=>'Numpad'+i),'NumpadAdd','NumpadSubtract','NumpadMultiply','NumpadDivide','NumpadDecimal'])];
 for(const action of valid){
  if(!assigned[action])assigned[action]=[defaultBindings[action],...fallbacks].find(key=>available(action,key));
 }
 return assigned;
}
let settings={pitch:1,roll:1,yaw:1,mouse:1,invert:false,bindings:{...defaultBindings}};
try{const saved=JSON.parse(localStorage.getItem('flight737-controls-v2')||'null');if(saved){for(const k of ['pitch','roll','yaw','mouse'])if(Number.isFinite(saved[k]))settings[k]=clamp(saved[k],.3,1.8);settings.invert=!!saved.invert;settings.bindings=loadBindings(saved.bindings)}}catch{}
let mouseMode=false,mouseX=0,mouseY=0,orbitYaw=0,orbitElev=12,zoom=72,orbitDrag=null,rebinding=null,gamepadPrev=[],padConnected=false,spaceBrake=false;
const controls={pitch:0,roll:0,yaw:0};
const heldControls=new Map();
function saveControls(){try{localStorage.setItem('flight737-controls-v2',JSON.stringify(settings))}catch{}}
function neutral(){keys={};clearHeldControls();mouseX=mouseY=0;spaceBrake=false;orbitDrag=null}
function recenter(){orbitYaw=cameraMode===3?34:0;orbitElev=cameraMode===3?18:profile().elev;zoom=profile().zoom*(cameraMode===3?1.35:1);chase=null}
function toggleMouse(){mouseMode=!mouseMode;mouseX=mouseY=0;$('mousemode').textContent='Mouse yoke: '+(mouseMode?'On':'Off');$('mousemode').classList.toggle('active',mouseMode);$('mouseaim').classList.toggle('active',mouseMode);c.parentElement.classList.toggle('mouseflight',mouseMode)}
function dead(x){return Math.abs(x)<.12?0:Math.sign(x)*(Math.abs(x)-.12)/.88}
function gamepad(menuOnly = false){
 const gp=typeof navigator!=='undefined'&&navigator.getGamepads?Array.from(navigator.getGamepads()).find(g=>g&&g.connected):null;
 padConnected=!!gp;
 if(!gp){gamepadPrev=[];return {pitch:0,roll:0,yaw:0,throttle:0,brake:false}}
 const b=i=>gp.buttons[i]?.value||0;
 const actions={1:'gear',2:'flapsRetract',3:'flapsExtend',4:'spoilers',5:'reverse',8:'camera',9:'pause'};
 for(const [index, name] of Object.entries(actions)){
  const pressed = b(Number(index)) > .5;
  if(pressed && !gamepadPrev[index] && (!menuOnly || name === 'pause')) action(name);
  gamepadPrev[index] = pressed;
 }
 return {pitch:dead(gp.axes[1]||0),roll:dead(gp.axes[0]||0),yaw:dead(gp.axes[2]||0),throttle:b(7)-b(6),brake:b(0)>.5}
}
function controlHeld(action){
 if(keys[action])return true;
 for(const input of heldControls.values())if(input.action===action)return true;
 return false;
}
function axis(a,b){return Number(controlHeld(a))-Number(controlHeld(b))}
function strongest(...v){return v.reduce((a,b)=>Math.abs(b)>Math.abs(a)?b:a,0)}
function action(a){
 if(a==='flapsExtend'||a==='flapsRetract'){if(!rocket()&&!blackbird()&&!concorde()){p.flaps=clamp(p.flaps+(a==='flapsExtend'?10:-10),0,30);sync()}return}
 if(a==='recenter'){recenter();return}
 if(a==='mouse'||a==='rocketMouse'){toggleMouse();return}
 if(a==='cameraIn'||a==='cameraOut'){zoomCamera(a==='cameraIn'?1/1.2:1.2);return}
 const button=$(a);
 if(button&&!button.hidden&&!button.disabled)button.click();
}

// Orthonormal body frame: X right, Y up, Z forward. Integrate rotations
// about the current body axes, never about clamped world Euler angles.
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const add=(a,b)=>a.map((v,i)=>v+b[i]), mul=(a,s)=>a.map(v=>v*s);
const unit=a=>mul(a,1/(Math.hypot(...a)||1));
