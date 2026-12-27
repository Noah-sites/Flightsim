'use strict';

// The ground lever gives small thrust changes room without losing full
// takeoff power at the end of its travel. p.th always stores actual demand.
const TAXI_LEVER_TRAVEL=.62,TAXI_LEVER_POWER=.20;
function taxiThrottleActive(){
 return p.ground&&!p.deck&&!p.water&&!p.bellySkid&&!rocket()&&!floatplane();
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
 for(const slider of [$('throttle'),$('hudThrottle')]){
  if(Math.abs(Number(slider.value)-Number(travel))>=.09)slider.value=travel;
  slider.setAttribute('aria-valuetext',percent+' thrust');
  slider.disabled=locked;
 }
 $('throttleMode').textContent=taxi?'TAXI THROTTLE':'THROTTLE';
 $('hudPowerLabel').textContent=taxi?'Taxi power':'Throttle';
 $('throttleMode').title=taxi?'Fine control below 20% thrust. Full travel gives takeoff power.':'';
 $('powerlabel').textContent=$('hudPower').textContent=percent;
 for(const idle of [$('taxiIdle'),$('hudIdle')]){idle.hidden=!taxi;idle.disabled=locked}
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
function clearHeldControls(root){
 for(const button of heldControls.keys())if(!root||root.contains(button))releaseHeldControl(button);
}

const hud=$('flightHud'),hudStick=$('hudStick'),hudToggle=$('hudToggle'),hudSetting=$('hudSetting');
const hudSystemButtons=[...hud.querySelectorAll('[data-hud]')];
let showFlightHud=false;
try{showFlightHud=localStorage.getItem('flightsim-top-controls')==='true'}catch{}
function syncFlightHud(){
 const available=!rocket()&&!tape.active,visible=showFlightHud&&available;
 hud.hidden=!visible;hudToggle.hidden=!available;hudSetting.checked=showFlightHud;
 hudToggle.classList.toggle('active',visible);hudToggle.setAttribute('aria-pressed',String(visible));
 $('fsim').classList.toggle('has-flight-hud',visible);
 if(!visible){clearHeldControls(hud);return}
 const labels={gear:p.gearLost?'Gear lost':p.gear?'Gear down':'Gear up',flaps:'Flaps '+p.flaps+'°',
  brake:p.airportOps?'Park brake':'Brake',autopilot:p.ap?'AP on':'AP off'};
 for(const button of hudSystemButtons){
  const id=button.dataset.hud,original=$(id),active=original.classList.contains('active');
  button.hidden=original.hidden;button.disabled=original.disabled;
  button.classList.toggle('active',active);
  button.textContent=labels[id];
  if(id!=='flaps')button.setAttribute('aria-pressed',String(active));
 }
}
function setFlightHud(show){
 showFlightHud=show;
 try{localStorage.setItem('flightsim-top-controls',String(show))}catch{}
 syncFlightHud();
}
hudToggle.onclick=()=>setFlightHud(!showFlightHud);
hudSetting.onchange=()=>setFlightHud(hudSetting.checked);
$('hudStickToggle').onclick=()=>{
 hudStick.hidden=!hudStick.hidden;
 $('hudStickToggle').setAttribute('aria-expanded',String(!hudStick.hidden));
 if(hudStick.hidden)clearHeldControls(hudStick);
};
$('throttle').oninput=$('hudThrottle').oninput=e=>commandThrottle(throttleFromLever(Number(e.target.value)/100));
$('taxiIdle').onclick=$('hudIdle').onclick=()=>commandThrottle(0);
for(const button of hudSystemButtons)button.onclick=()=>{if(!tape.active)$(button.dataset.hud).click()};
