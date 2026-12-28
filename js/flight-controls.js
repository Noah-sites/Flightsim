'use strict';

// The ground lever gives small thrust changes room without losing full
// takeoff power at the end of its travel. p.th always stores actual demand.
const TAXI_LEVER_TRAVEL=.62,TAXI_LEVER_POWER=.20;
function taxiThrottleActive(){
 return p.ground&&!p.deck&&!p.water&&!p.bellySkid&&!rocket()&&!floatplane();
}
function taxiBackupAvailable(){
 return taxiThrottleActive()&&p.gear&&!p.gearLost&&!p.legs?.some(leg=>leg.lost)&&!airportOpsPowerLocked()&&!p.ended&&!p.crashing;
}
function taxiBackupReady(surface,brake){
 return taxiBackupAvailable()&&surface.type==='asphalt'&&!p.reverse&&!brake&&p.th<=.005&&p.engine<.12&&p.v<1&&Math.abs(p.tireSlip||0)<.6;
}
function updateTaxiRoll(dt,wheels,brake,acceleration,maxSpeed){
 const backing=controlHeld('taxiBackup')&&taxiBackupReady(wheels,brake);
 if(backing&&p.v>0){p.v=Math.max(0,p.v-2.5*dt);return}
 if(backing){p.backupSpeed=Math.min(1.45,(p.backupSpeed||0)+1.6*dt);return}
 if(p.backupSpeed>0){
  p.backupSpeed=Math.max(0,p.backupSpeed-(brake?7:4.5)*dt);
  return;
 }
 p.v=clamp(p.v+acceleration*dt,0,maxSpeed);
}
function throttleFromLever(value,taxi=taxiThrottleActive()){
 if(!taxi)return value;
 return value<=TAXI_LEVER_TRAVEL?value*TAXI_LEVER_POWER/TAXI_LEVER_TRAVEL:
  mix(TAXI_LEVER_POWER,1,(value-TAXI_LEVER_TRAVEL)/(1-TAXI_LEVER_TRAVEL));
}
function throttleLever(power,taxi=taxiThrottleActive()){
 if(!taxi)return power;
 return power<=TAXI_LEVER_POWER?power*TAXI_LEVER_TRAVEL/TAXI_LEVER_POWER:
  mix(TAXI_LEVER_TRAVEL,1,(power-TAXI_LEVER_POWER)/(1-TAXI_LEVER_POWER));
}
function adjustThrottle(delta){
 p.th=throttleFromLever(clamp(throttleLever(p.th)+delta,0,1));
}
function updateThrottleDisplay(){
 const taxi=taxiThrottleActive(),travel=(throttleLever(p.th,taxi)*100).toFixed(1);
 const percent=(taxi&&p.th<.2?(p.th*100).toFixed(1):Math.round(p.th*100))+'%';
 const locked=airportOpsPowerLocked()||!!(p.water&&!p.water.seaplane);
 const slider=$('throttle');
 if(Math.abs(Number(slider.value)-Number(travel))>=.09)slider.value=travel;
 slider.setAttribute('aria-valuetext',percent+' throttle');
 slider.disabled=locked;
 $('throttleMode').textContent=taxi?'TAXI THROTTLE':'THROTTLE';
 $('throttleMode').title=taxi?'Fine control below 20% thrust. Full travel gives takeoff power.':'';
 $('powerlabel').textContent=$('hudPower').textContent=percent;
 $('throttleMeter').value=p.th*100;
 const spool=clamp(p.engine,0,1)*100;
 $('spoolMarker').style.setProperty('--engine-spool',spool+'%');
 $('hudSpool').textContent='Engine '+Math.round(spool)+'%';
 $('throttleHud').classList.toggle('reversing',!!p.reverse);
 $('hudReverse').hidden=!p.reverse;
 $('taxiIdle').hidden=!taxi;$('taxiIdle').disabled=locked;
 const backupAvailable=taxiBackupAvailable(),held=backupAvailable&&controlHeld('taxiBackup');
 $('taxiBackup').hidden=!backupAvailable;
 $('hudBackup').hidden=!held&&!(p.ground&&p.backupSpeed>0);
 if(!$('hudBackup').hidden)$('hudBackup').textContent=p.backupSpeed>0?'BACKING':p.brake||controlHeld('wheelBrake')?'RELEASE BRAKES':
  p.th>.005||p.engine>=.12?'SET IDLE':p.v>=1?'SLOW DOWN':groundSurface().type!=='asphalt'?'PAVEMENT ONLY':'BACKING';
}
function commandThrottle(power){
 if(tape.active||airportOpsPowerLocked()||p.water&&!p.water.seaplane){updateThrottleDisplay();return}
 p.ap=false;
 p.th=power;
 if(p.th>0)p.reverse=false;
 sync();
}

function releaseHeldControl(button){
 const input=heldControls.get(button);
 if(!input)return;
 heldControls.delete(button);button.classList.remove('held');
 if(input.pointer!=null&&button.hasPointerCapture?.(input.pointer))button.releasePointerCapture(input.pointer);
}
function clearHeldControls(){
 for(const button of heldControls.keys())releaseHeldControl(button);
}

const hud=$('flightHud'),hudSetting=$('hudSetting'),controlsDialog=$('settings');
const throttleHints=[['Throttle up','throttleUp'],['Throttle down','throttleDown']];
const flightGuide=[
 ['Pitch','pitchDown','pitchUp'],['Roll','rollLeft','rollRight'],['Rudder','yawLeft','yawRight'],
 ...throttleHints,['Gear','gear'],['Flaps','flapsExtend','flapsRetract']
];
const groundGuide=[...throttleHints,['Steer','yawLeft','yawRight'],['Brake','wheelBrake']];
const keyGuides={
 flight:flightGuide,
 taxi:[...groundGuide,['Back up (hold)','taxiBackup'],['Reverse','reverse']],
 runway:[...groundGuide,['Back up (hold)','taxiBackup']],
 deck:groundGuide,
 water:[...throttleHints,['Pitch','pitchDown','pitchUp'],['Steer','yawLeft','yawRight']],
 launch:[['Ignite','launch'],...throttleHints,['Orbital map','mapToggle']],
 rocket:[['Pitch','pitchDown','pitchUp'],['Roll','rollLeft','rollRight'],...throttleHints,
  ['Ignite / Cutoff','launch'],['Separate','stage'],['Warp','warp'],['Orbital map','mapToggle']]
};
const keyNames={ShiftLeft:'Shift',ControlLeft:'Ctrl',AltLeft:'Left Alt',AltRight:'Right Alt',MetaLeft:'Left Meta',MetaRight:'Right Meta',
 ArrowDown:'↓',ArrowUp:'↑',ArrowLeft:'←',ArrowRight:'→',Minus:'−',Equal:'=',Comma:',',Period:'.',
 Slash:'/',Backslash:'\\',Semicolon:';',Quote:"'",BracketLeft:'[',BracketRight:']',Backquote:String.fromCharCode(96),
 Delete:'Del',PageUp:'PgUp',PageDown:'PgDn'};
function displayKey(code){return keyNames[code]||code.replace(/^(Key|Digit)/,'').replace(/^Numpad/,'Num ')}
function boundKey(action){return displayKey(settings.bindings[action])}
let showFlightHud=false,renderedGuide;
try{showFlightHud=localStorage.getItem('flightsim-top-controls')==='true'}catch{}
function syncFlightHud(){
 hud.hidden=!showFlightHud||tape.active||!!(p?.crashing||p?.bellySkid);
 hudSetting.checked=showFlightHud;
 if(hud.hidden||!p)return;
 const phase=rocket()?(p.ground?'launch':'rocket'):p.water?.seaplane?'water':
  p.ground?(p.deck?'deck':fighter()||blackbird()?'runway':'taxi'):'flight';
 const guide=phase+':'+aircraft;
 if(renderedGuide===guide)return;
 renderedGuide=guide;
 const entries=keyGuides[phase].filter(([label])=>label==='Flaps'?!(blackbird()||concorde()):label==='Gear'?!floatplane():true);
 hud.replaceChildren(...entries.map(([label,...actions])=>{
  const keys=actions.map(boundKey);
  const item=document.createElement('li'),text=document.createElement('span'),key=document.createElement('kbd');
  text.textContent=label;key.textContent=keys.join(' / ');
  item.append(text,key);
  return item;
 }));
}
function setFlightHud(show){
 showFlightHud=show;
 try{localStorage.setItem('flightsim-top-controls',String(show))}catch{}
 syncFlightHud();
}
hudSetting.onchange=()=>setFlightHud(hudSetting.checked);
$('throttle').oninput=e=>commandThrottle(throttleFromLever(Number(e.target.value)/100));
$('taxiIdle').onclick=()=>commandThrottle(0);
