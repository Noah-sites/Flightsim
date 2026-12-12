'use strict';
const levels={Master:55,Engines:65,Wind:45,Effects:70,Alerts:65};
try{const saved=JSON.parse(localStorage.getItem('flight-mix'));for(const k in levels)if(Number.isFinite(saved?.[k]))levels[k]=clamp(saved[k],0,100)}catch{}
deskPage('sound','Audio',Object.keys(levels).map(k=>`<label>${k}<input type="range" id="mix${k}" value="${levels[k]}" min="0" max="100"><span id="level${k}">${levels[k]}%</span></label>`).join('')+'<p>Engine, wind and warning levels follow the flight and camera. Tap any control to enable sound.</p>');
let mixer=null;
for(const key in levels)$('mix'+key).oninput=e=>{
 unlockAudio();levels[key]=+e.target.value;$('level'+key).textContent=levels[key]+'%';
 try{localStorage.setItem('flight-mix',JSON.stringify(levels))}catch{}
};
function prepareMix(a){
 const bus={},voices=[];
 for(const key in levels){
  const g=bus[key]=a.createGain();g.gain.value=0;g.connect(bus.Master===g?a.destination:bus.Master);
 }
 const noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate),data=noise.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 function voice(key,type,hz){
  const gain=a.createGain(),filter=a.createBiquadFilter(),src=type?a.createOscillator():a.createBufferSource();
  if(type)src.type=type;else{src.buffer=noise;src.loop=true}
  filter.frequency.value=hz;gain.gain.value=0;src.connect(filter).connect(gain).connect(bus[key]);src.start();
  voices.push({src,gain:gain.gain,tune:type?src.frequency:filter.frequency});
 }
 voice('Engines','triangle',780);voice('Engines','sine',1800);voice('Engines',null,500);
 voice('Wind',null,1000);voice('Effects',null,150);
 return {bus,voices,noise,nextAlert:0,lastHit:0};
}
function cue(hz,duration,level,tone=false,channel='Effects'){
 const a=boomAudio;if(!mixer||a.state!=='running'||paused||document.hidden)return;
 const t=a.currentTime,src=tone?a.createOscillator():a.createBufferSource(),gain=a.createGain(),filter=a.createBiquadFilter();
 if(tone)src.frequency.value=hz;else src.buffer=mixer.noise;
 filter.frequency.value=hz*1.4;src.connect(filter).connect(gain).connect(mixer.bus[channel]);
 gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(level,t+.012);
 gain.gain.exponentialRampToValueAtTime(.0001,t+duration);src.start();src.stop(t+duration);
}
function hitSound(){
 if(!mixer||boomAudio.currentTime<mixer.lastHit)return;
 mixer.lastHit=boomAudio.currentTime+.14;cue(280,.42,.85);
}
const signatures={'737':[52,5.8],concorde:[79,4.7],f16:[92,6.5],hornet:[70,7.1],beaver:[32,2.05],rocket:[29,2.5]};
function mixFlight(){
 const a=boomAudio;if(!a||a.state!=='running')return;
 mixer??=prepareMix(a);
 const m=mixer,t=a.currentTime;
 if(t-m.updated<.035&&m.silent===(paused||document.hidden))return;
 m.updated=t;m.silent=paused||document.hidden;
 for(const k in levels)m.bus[k].gain.setTargetAtTime(k==='Master'&&m.silent?0:levels[k]/100,t,.04);
 const [base,harmonic]=signatures[aircraft],inside=external?1:.43;
 const power=clamp((p.engine||0)*(1-(p.engineDamage||0)),0,1);
 const hz=base*(.6+power*1.55),speed=clamp(p.v/240,0,1.5);
 function set(i,level,freq){
  const v=m.voices[i];v.gain.setTargetAtTime(level*inside,t,.08);v.tune.setTargetAtTime(freq,t,.09);
 }
 set(0,power*(floatplane()?.28:.16),hz);set(1,power*.055,hz*harmonic);
 set(2,power*(rocket()?.94:p.ab?.7:.42),220+power*950);
 set(3,rocket()&&rocketAltitude()>30000?0:.015+speed*.42+precip*.55,350+speed*1700);
 const fire=(p.engines||[]).some(e=>e.fire),scrape=p.bellySkid?.contact||p.skidding;
 set(4,scrape?Math.min(1,.25+speed*(p.brake||keys.wheelBrake?3:1)):fire?.16:p.ground?.04:0,scrape?1700:fire?680:220);
 if(m.plane===p){
  if(m.gear!==p.gear)cue(165,.78,.58);
  if(m.flaps!==p.flaps)cue(650,.55,.24);
  if(!m.ground&&(p.ground||p.water)||!m.bounce&&p.bounced)cue(135,.5,.98);
  if(!m.crash&&p.crashing||m.wing!==String(p.wingLoss))cue(960,.85,.67);
  if(t>m.nextAlert&&!rocket()&&!p.ground&&!p.water&&!p.crashing&&(p.stallLevel>.13||p.engineOut||!p.gear&&!floatplane()&&p.vy<0&&p.y-terrainHeight(p.x,p.z)<75)){
   cue(p.stallLevel>.13?820:440,.27,.22,true,'Alerts');m.nextAlert=t+1.1;
  }
 }
 Object.assign(m,{plane:p,gear:p.gear,flaps:p.flaps,ground:p.ground||p.water,bounce:p.bounced,crash:p.crashing,wing:String(p.wingLoss)});
}
document.addEventListener('keydown',unlockAudio);
document.addEventListener('pointerdown',unlockAudio);
document.addEventListener('visibilitychange',()=>{if(mixer&&document.hidden)mixer.bus.Master.gain.setTargetAtTime(0,boomAudio.currentTime,.02)});
