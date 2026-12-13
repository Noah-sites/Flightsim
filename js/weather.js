'use strict';
// Direction is meteorological (from), speed in knots. Blend vector components
// through north without spinning a 359° wind around the compass.
const climates={
 Clear:[0,0,0,0,0,0],Cloudy:[285,10,12,72,0,12],Rain:[250,15,25,85,70,26],
 Fog:[20,3,2,45,0,96],Storm:[225,29,72,100,100,53]
};
const weatherFields=['Wind from · °','Wind · kt','Turbulence','Cloud cover','Rain','Fog'];
const wxTarget={x:0,z:0,turb:0,cloud:0,rain:0,fog:0,storm:0};
const weather={...wxTarget,time:0,flash:0,next:9,reduced:false};
deskPage('weather','Weather',`
<label>Conditions<select id="conditions">${[...Object.keys(climates),'Custom'].map(k=>'<option>'+k+'</option>').join('')}</select></label>
${weatherFields.map((k,i)=>`<label>${k}<input type="range" id="wx${i}" value="0" max="${[359,60][i]||100}"><span id="wxOut${i}">0</span></label>`).join('')}
<label>Reduced effects<input type="checkbox" id="liteWeather"></label>
<output id="windInfo"></output><p>Weather blends in over several seconds. Wind direction indicates where the air comes from.</p>`);
function setClimate(){
 const values=climates[$('conditions').value]||weatherFields.map((_,i)=>+$('wx'+i).value);
 values.forEach((v,i)=>{$('wx'+i).value=v;$('wxOut'+i).textContent=v});
 const [from,kt,t,c,r,f]=values;
 Object.assign(wxTarget,{x:-kt/KT*Math.sin(from*rad),z:-kt/KT*Math.cos(from*rad),turb:t/100,cloud:c/100,rain:r/100,fog:f/100,storm:$('conditions').value==='Storm'?1:0});
}
$('conditions').onchange=setClimate;
weatherFields.forEach((_,i)=>$('wx'+i).oninput=()=>{$('conditions').value='Custom';setClimate()});
$('liteWeather').onchange=e=>weather.reduced=e.target.checked;
function updateWeather(dt){
 clock.minutes=(clock.minutes+clock.rate*dt/60)%1440;
 const w=weather;
 w.time+=dt;
 const blend=1-Math.exp(-dt*.34);
 for(const key in wxTarget)w[key]=Math.abs(w[key]-wxTarget[key])<.0001?wxTarget[key]:mix(w[key],wxTarget[key],blend);
 const t=w.time,h=clamp(1-(p.y-2200)/2800,0,1),r=w.turb*(.3+.7*h);
 const gust=1+r*.24*(Math.sin(t*1.6)+Math.sin(.73*t));
 const wind=p.wind??=[0,0,0];
 wind[0]=w.x*gust+r*2*Math.sin(3.2*t);
 wind[1]=r*(Math.sin(2.4*t)+.6*Math.sin(t*5.8)+.7*Math.cos(t*.41));
 wind[2]=w.z*gust+r*1.7*Math.sin(t*2.2);
 w.flash=Math.max(0,w.flash-3*dt);
 if(t>w.next){
  w.next=t+7+4*(1+Math.sin(t));
  if(w.storm>.55&&h>.1){w.flash=h;w.thunder=t+1.3}
 }
 if(w.thunder&&t>w.thunder){cue(145,1.95,1.5);w.thunder=0}
 if(r>.001&&!p.ground&&!p.crashing&&!p.water&&!p.bellySkid){
  p.rollRate+=dt*r*5*Math.sin(3.4*t);p.pitchRate+=dt*r*2*Math.sin(4.8*t);
 }
}
function relativeFlow(){
 const v=p.velocity,w=p.wind;
 const flow=[v[0]-w[0],v[1]-w[1],v[2]-w[2]];
 p.v=Math.hypot(...flow);p.travel=p.v>.01?mul(flow,1/p.v):p.forward.slice();
}
function windCorrection(course){
 if(!p.wind)return 0;
 const across=p.wind[0]*Math.cos(course*rad)-p.wind[2]*Math.sin(course*rad);
 // Allow up to 45 degrees of crab in strong crosswinds; keep a bounded
 // command when the desired ground track is physically unattainable.
 return -Math.asin(clamp(across/Math.max(10,p.v),-Math.SQRT1_2,Math.SQRT1_2))/rad;
}
function windLabel(){
 if(!p.wind)return '';
 const [x,,z]=p.wind;
 return 'WIND '+String(Math.round((Math.atan2(-x,-z)/rad+360)%360)%360).padStart(3,'0')+'°  '+Math.round(Math.hypot(x,z)*KT)+' KT';
}
let haze=0,precip=0,cloudAmount=0;
const mistCache=new Map();
function prepareAtmosphere(){
 const w=p.recordedWeather||weather,h=clamp((3800-cam.y)/2200,0,1);
 precip=rocket()?0:w.rain*h;
 cloudAmount=rocket()?0:w.cloud;
 haze=rocket()?0:(w.fog**3*.003*clamp(1-cam.y/1300,0,1)+precip*.00024+w.cloud*.000035*h);
 if(haze<.000001)haze=0;
}
function mistColor(color,z){
 if(!haze&&!dark&&!dusk)return color;
 const n=haze?Math.round(32*(1-Math.exp(-haze*z))):0;
 const key=color+'|'+n+'|'+Math.round(dark*40)+'|'+Math.round(dusk*40);
 if(!mistCache.has(key)){
  if(mistCache.size>4096)mistCache.clear();
  const [r,g,b,a]=gpuColor(color);
  mistCache.set(key,'rgba('+[r,g,b].map((v,i)=>Math.round(clamp(lightScale[i]*mix(v*255,[172,188,198][i],n/32),0,255))).join(',')+','+a+')');
 }
 return mistCache.get(key);
}
function weatherSky(){
 if(rocket())return;
 const strength=clamp(cloudAmount*.54+precip*.19+Math.min(.65,haze*340),0,.94);
 if(strength>.001){ctx.fillStyle=skyColor([148,166,180],[27,43,68],[150,119,113]);ctx.globalAlpha=strength;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1}
}
function weatherOverlay(){
 const w=p.recordedWeather||weather;
 if(precip>.02){
  const count=precip*(w.reduced?55:240);
  ctx.strokeStyle='rgba(221,241,255,.49)';ctx.lineWidth=1;ctx.beginPath();
  for(let i=0;i<count;i++){
   const x=((i*177.17-w.time*w.x*3)%W+W)%W,y=(i*42.7+w.time*(430+i%9*41))%H;
   ctx.moveTo(x,y);ctx.lineTo(x-w.x*.35+(x-cx)*p.v*.00018,y+9+(y-cy)*p.v*.00016);
  }
  ctx.stroke();
 }
 if(w.flash>0&&!w.reduced){ctx.fillStyle='rgba(211,225,255,'+w.flash*.35+')';ctx.fillRect(0,0,W,H)}
 if(p.wind&&Math.hypot(...p.wind)>.3)text(windLabel(),W-20,H*.72,13,'#dcf1ff','right');
}
