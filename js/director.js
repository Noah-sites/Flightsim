'use strict';
const deskPages=new Map();
function deskPage(id,name,html){
 const tab=document.createElement('button'),page=document.createElement('section');
 tab.textContent=name;page.innerHTML=html;page.hidden=true;
 $('deskTabs').append(tab);$('deskPages').append(page);
 tab.onclick=()=>showPage(id);deskPages.set(id,{tab,page});
}
function showPage(id){
 for(const [key,{tab,page}] of deskPages){
  page.hidden=key!==id;tab.classList.toggle('active',key===id);
 }
 $('consoleDeck').hidden=false;$('consoleDeck').scrollTop=0;
}
$('deskButton').onclick=()=>{if($('consoleDeck').hidden)showPage('ap');else $('consoleDeck').hidden=true};
$('closeDesk').onclick=()=>{$('consoleDeck').hidden=true};
deskPage('ap','Guidance',`
<label>Course<select id="course"><option value="hold">Heading hold</option><option value="route">Direct to waypoint</option><option value="final">Primary runway approach</option></select></label>
<label>Heading · degrees<input id="setHd" type="number" min="0" max="360"></label>
<label>Altitude · ft MSL<input id="setAlt" type="number" min="0" max="60000" step="100"></label>
<label>Indicated speed · kt<input id="setSpeed" type="number" min="1"></label>
<div class="deskRow"><button id="capture">Use current</button><button class="primary" id="engage">Engage / apply</button><button id="cutAP">Off</button></div>
<output id="guidance"></output><p>Tap the minimap to set a waypoint. Approach follows a 3° path to the selected airport. Configure gear and flaps, then take over to flare. No terrain avoidance. Z captures current values or disconnects.</p>`);
const headingError=(a,b)=>(a-b+540)%360-180;
function captureCourse(){
 p.director.course='hold';p.director.hd=p.hd;
 $('course').value='hold';$('setHd').value=Math.round(p.hd);courseFields();
}
function courseFields(){
 $('setHd').disabled=$('course').value!=='hold';$('setAlt').disabled=$('course').value==='final';
}
$('course').onchange=courseFields;
function captureFlight(){
 $('setAlt').max=blackbird()?100000:60000;
 $('setAlt').value=Math.round(p.y*3.28084);
 $('setSpeed').value=Math.round(airData(p.y,p.v).ias*KT);
 $('setHd').value=Math.round(p.hd);$('course').value='hold';courseFields();
}
$('capture').onclick=captureFlight;
$('cutAP').onclick=()=>{p.ap=false;sync()};
$('engage').onclick=()=>{toggleDirector(true);sync()};
function directorReady(){
 return !rocket()&&!p.ground&&!p.water&&!p.ended&&!p.crashing&&!p.bellySkid&&!p.wingCuts&&Math.min(...Object.values(p.controlHealth),p.wingIntegrity[-1],p.wingIntegrity[1])>.82&&!p.engineOut&&p.engineDamage<.1&&p.structuralDamage<.18&&p.stallLevel<.12&&Math.abs(p.roll)<65&&Math.abs(p.pitch)<40;
}
function toggleDirector(apply=false){
 if(!apply&&p.ap){p.ap=false;return}
 if(!directorReady()){msg('AP unavailable — stabilize in flight and check damage.');return}
 if(!apply)captureFlight();
 const course=$('course').value;
 if(course==='route'&&!navTarget){msg('Choose a waypoint on the minimap first.');return}
 const airport=airports.find(a=>a.code===navTarget?.name)||activeAirport();
 if(course==='final'&&(floatplane()||airportLocal(airport,p.x,p.z)[1]>=0)){msg('Approach needs a runway ahead. Join before the threshold.');return}
 const min=(p.flaps?profile().stallDirty:profile().stallClean)*1.08;
 p.director={course,airport,hd:clamp(+$('setHd').value,0,360)%360,alt:clamp(+$('setAlt').value,0,blackbird()?100000:60000)/3.28084,
 speed:clamp(+$('setSpeed').value/KT,min,profile().vmo/KT),integral:0};
 $('setSpeed').value=Math.round(p.director.speed*KT);
 p.ap=true;p.initialGlide=null;msg('Autopilot engaged. Manual input disconnects.');
}
function directorLabel(){
 const d=p.director;
 return (d.course==='final'?d.airport.code+' · GS '+Math.round(d.deviation||0)+' m':d.course==='route'?'DIRECT':'HDG '+Math.round(d.hd)+'°')+
 '   /   '+Math.round(d.alt*3.28084)+' FT   /   '+Math.round(d.speed*KT)+' KT';
}
function guideFlight(dt){
 if(!directorReady()){p.ap=false;return false}
 const d=p.director,air=airData(p.y,p.v),polar=aeroPolar(),speed=Math.max(12,p.v),sr71=blackbird();
 let descent=0;
 if(d.course==='route'){
  const n=navigationInfo();
  if(!n||n.distance<Math.max(100,speed*2)){captureCourse();msg('Waypoint reached — holding heading.')}
  else d.hd=n.bearing;
 }
 if(d.course==='final'){
  const a=d.airport,[x,z]=airportLocal(a,p.x,p.z);
  d.hd=(a.hd+360-clamp(Math.atan2(x,Math.max(220,speed*7))/rad,-28,28))%360;
  d.alt=a.elev+(Math.min(300,a.length*.16)-z)*Math.tan(3*rad);d.deviation=p.y-d.alt;
  descent=-speed*Math.sin(3*rad);
  if(p.y-a.elev<12||z>250){p.ap=false;msg('AP released — fly the flare or go around.');return false}
 }
 const bank=clamp(headingError(d.hd+(d.course==='hold'?0:windCorrection(d.hd)),p.hd)*1.6,-25,25);
 const climb=clamp((d.alt-p.y)*.16+descent,sr71?Math.max(-25,-speed*.11):-speed*.11,
  sr71?Math.min(22,speed*.07):speed*.07);
 const q=.6125*air.density*speed*speed*polar.area/polar.mass;
 const zero=polar.cl0+p.flaps*(floatplane()?.015:hornet()?.012:fighter()||concorde()?0:.018);
 const bankLift=Math.max(.5,q*Math.cos(p.roll*rad));
 const cl=9.81/bankLift;
 // Jet thrust is pitched above the flight path at approach speed and offsets some lift.
 const thrustLift=sr71?p.engine*5.5*air.density**.32*Math.sin(p.aoa*rad):0;
 const alpha=clamp(((9.81-thrustLift)/bankLift-zero)/polar.slope/rad,-4,sr71?18:concorde()||fighter()?22:14);
 const verticalGain=sr71?clamp(32/speed,.055,.34):.35;
 const pitch=alpha+climb/speed/rad+clamp((climb-p.vy)*verticalGain,-4,4);
 const authority=clamp(air.ias/profile().rotation,.25,1.25);
 const turn=9.81*Math.tan(p.roll*rad)/speed/rad;
 p.pitchRate=angularStep(p.pitchRate,clamp((pitch-p.pitch)*1.15+turn*Math.sin(p.roll*rad)-p.pitchRate*.55,-6,6),dt,'pitch',authority);
 p.rollRate=angularStep(p.rollRate,clamp((bank-p.roll)*1.1-p.rollRate*.5,-15,15),dt,'roll',authority);
 p.yawRate=angularStep(p.yawRate,clamp(turn*Math.cos(p.roll*rad)+p.slip*.42,-6,6),dt,'yaw',authority);
 const err=Math.min(d.speed,airData(p.y,air.maxTAS).ias)-air.ias;
 const drag=q*(polar.cd0+polar.k*cl**2+.0012*p.flaps+(p.gear?.025:0)+(sr71?waveDrag(air.mach):0));
 // Blackbird speed hold must include the available afterburner thrust.
 const power=sr71?5.5:floatplane()?3.6:concorde()?5.8:hornet()?6.5:fighter()?7.2:3.8;
 let throttle;
 if(sr71){
  const required=Math.max(0,(drag+9.81*climb/speed)/Math.pow(air.density,.32));
  const dry=required/power;
  if(dry>.85||err>2)p.ab=true;else if(dry<.70&&err<0)p.ab=false;
  const feed=p.ab&&dry>.85?(required+4*.85/.15)/(power+4/.15):dry;
  const correction=feed+err*.055;
  const command=correction+d.integral;
  if((err>0&&command<1)||(err<0&&command>0))d.integral=clamp(d.integral+err*dt*.012,-.4,.5);
  throttle=correction+d.integral;
 }else{
  d.integral=clamp(d.integral+err*dt*.012,-.4,.5);
  throttle=(drag+9.81*climb/speed)/(power*air.density**.35)+err*.11+d.integral;
 }
 p.th+=clamp(clamp(throttle,0,1)-p.th,-dt*.45,dt*.45);
 return true;
}
let deskFlight;
function syncDesk(){
 $('deskButton').hidden=rocket();
 if(rocket()){$('consoleDeck').hidden=true;return}
 if(deskFlight!==p){deskFlight=p;initPower();startReport();captureFlight()}
 $('windInfo').textContent=windLabel();updateClock();renderReport();
 $('guidance').textContent=p.ap?directorLabel():navTarget?'Waypoint · '+navTarget.name:'Manual flight · '+activeAirport().code;
}
