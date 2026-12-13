'use strict';
const clock={minutes:13*60,rate:0};
let dark=0,dusk=0,sun=[0,1,0],lightScale=[1,1,1];
deskPage('time','Light',`
<label>Local time<input id="hour" type="range" min="0" max="1439" value="780"><span id="timeLabel">13:00</span></label>
<label>Time progression<select id="clockRate"><option value="0">Fixed</option><option value="1">Real time</option><option value="60">1 min / sec</option><option value="600">10 min / sec</option></select></label>
<div class="deskRow"><button data-sun="360">Dawn</button><button data-sun="780">Day</button><button data-sun="1090">Sunset</button><button data-sun="1320">Night</button></div>
<p>Navigation and runway lights come on at twilight. Lower the gear for landing lights.</p>`);
function setTime(minutes){
 clock.minutes=minutes;$('hour').value=minutes;updateClock();
}
function updateClock(){
 const m=Math.floor(clock.minutes);$('timeLabel').textContent=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 if(document.activeElement!==$('hour'))$('hour').value=m;
}
$('hour').oninput=e=>setTime(+e.target.value);
$('clockRate').onchange=e=>clock.rate=+e.target.value;
document.querySelectorAll('[data-sun]').forEach(b=>b.onclick=()=>setTime(+b.dataset.sun));
function solarLight(){
 const t=((p.recordedMinutes??clock.minutes)/720-.5)*Math.PI;
 sun=unit([Math.cos(t),Math.sin(t),.33]);
 dark=rocket()?0:clamp((.13-sun[1])/.32,0,1);
 dusk=rocket()?0:clamp(1-Math.abs(sun[1])/.29,0,1)*(1-cloudAmount*.76);
 lightScale=[1-dark*.86+dusk*.09,1-dark*.80-dusk*.10,1-dark*.64-dusk*.19];
}
function skyColor(day,night,orange){
 return 'rgb('+day.map((v,i)=>Math.round(mix(mix(v,night[i],dark),orange[i],dusk*.91))).join(',')+')';
}
function skyDome(){
 const sky=ctx.createLinearGradient(0,0,0,H);
 sky.addColorStop(0,skyColor([35,102,155],[4,10,29],[64,59,111]));
 sky.addColorStop(.49,skyColor([114,165,199],[22,39,68],[255,150,80]));
 sky.addColorStop(1,skyColor([196,222,236],[37,55,81],[255,211,137]));
 ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 if(rocket())return;
 const point=v=>{const z=dot(cam.forward,v);if(z<.05)return null;return [cx+F*dot(cam.right,v)/z,cy-F*dot(cam.up,v)/z]};
 if(dark>.2){
  ctx.fillStyle='rgba(218,232,255,'+(dark*(1-cloudAmount)*.9)+')';
  for(const v of nightStars){const q=point(v);if(q)ctx.fillRect(q[0],q[1],1.4,1.4)}
 }
 const moon=sun[1]<-.06,q=point(moon?mul(sun,-1):sun);if(!q)return;
 const r=moon?9:15,glow=ctx.createRadialGradient(...q,r,...q,r*8);
 glow.addColorStop(0,moon?'#b5d6ff70':'#ffda88aa');glow.addColorStop(1,'#f7cd8400');
 ctx.fillStyle=glow;ctx.fillRect(q[0]-r*8,q[1]-r*8,r*16,r*16);
 ctx.fillStyle=moon?'#dbe9fd':'#fff8cf';ctx.beginPath();ctx.arc(...q,r,0,Math.PI*2);ctx.fill();
}
const nightStars=Array.from({length:920},(_,i)=>unit([Math.sin(i*431),cloudHash(i,7,1),Math.cos(i*431)]));
function lightPoint(v,color,size=1,aircraftLight=false){
 const q=trans(v),z=q[2];if(z<3||z>9000||haze*z>3||Math.abs(q[0])*F>z*(cx+5)||Math.abs(q[1])*F>z*(H-cy+5))return;
 const r=size*clamp(1500/z,.63,1.6);
 if(gpuFrame){gpuBillboard(v,r,'!'+color);return}
 const rgba=gpuColor(color),alpha=(aircraftLight?1:clamp(dark*2,0,1))*Math.exp(-haze*z);
 worldSprite(v,r,'rgba('+rgba.slice(0,3).map(x=>Math.round(x*255)).join(',')+','+alpha+')',false);
}
function paintLight(f){
 const [x,y]=proj(f.view),r=f.size;
 ctx.globalAlpha=(f.aircraftLight?1:clamp(dark*2,0,1))*Math.exp(-haze*f.depth);
 ctx.fillStyle=f.color;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.globalAlpha=1;
}
function drawRunwayLights(){
 for(const a of allRunways){
  if(Math.hypot(a.x-cam.x,a.z+a.length/2-cam.z)>9500)continue;
  const light=(x,z,color,r)=>lightPoint(airportWorld(a,x,z,a.elev+.45),color,r);
  for(let z=0;z<a.length;z+=45){
   light(0,z,z>a.length-300?'#ff454a':'#fffbe0',.9);
   for(const side of [-1,1])light(side*(a.width/2+1),z,z>a.length-600?'#ffd078':'#c8e6ff',1.1);
  }
  for(let x=-a.width/2;x<=a.width/2;x+=4){light(x,0,'#47ffa4',1.4);light(x,a.length,'#ff5553',1.4)}
  for(let z=-720;z<0;z+=45)for(let x=-1;x<=1;x++)light(x*(z%180?3:13),z,'#ffe3a7',1);
 }
}
function cityLights(){
 const range=Math.min(renderRange('city'),graphicQuality().near+1000);
 for(const c of metroChunks.values()){
  if(!metroChunkVisible(c,range))continue;
  for(const road of c.roads)if(road.width>=17){
   const [x,y,z]=road.v[0];lightPoint([x,y+6,z],'#ffb56d',.69);
  }
  for(const b of c.buildings){
   if(b.seed<.35||!metroVisibleBuilding(b))continue;
   const part=b.parts.length===3?b.parts[1]:b.parts[0];
   const {x,z,w,d,h,base}=part;
   const edge=cam.z<z?z-.4:z+d+.4;
   const levels=h>60?5:2;
   for(let i=0;i<levels;i++){
    const y=base+h*(i+.6)/levels;
    const color=(i+b.seed*7)%3>1?'#ffda93':'#c9e4ff';
    if(cam.z<z||cam.z>z+d)lightPoint([x+w*(.18+((b.seed+i*.29)%.64)),y,edge],color,.63);
    if(cam.x<x||cam.x>x+w)lightPoint([cam.x<x?x-.4:x+w+.4,y,z+d*.37],color,.54);
   }
  }
 }
 for(const l of landmarks){
  if(Math.hypot(cam.x-l.x,cam.z-l.z)>Math.min(9500,renderRange('landmark')))continue;
  const bridge=l.name.includes('Bridge');
  const step=Math.max(1,Math.floor(l.faces.length/(bridge?160:18)));
  for(let i=0;i<l.faces.length;i+=step)lightPoint(l.faces[i].v[0],bridge?'#ffd092':'#ffe5bb',.87);
 }
 for(let i=0;i<archFaces.length;i+=6)lightPoint(archFaces[i].v[1],'#c3e4ff',1.2);
}
function drawLights(){
 if(rocket())return;
 if(dark>.08){drawRunwayLights();cityLights()}
 if(!external||p.broken)return;
 const [span,len]=shadowDimensions[aircraft];
 const t=waterClock%1.2;
 for(const side of [-1,1]){
  if(p.wingCuts?.[side])continue;
  const tip=modelWorld([side*(p.wingsFolded?span*.71:span),floatplane()?.82:aircraft==='737'?.9:.12,floatplane()?0:-len*.26]);
  lightPoint(tip,t<.075?'#ffffff':side<0?'#ff3938':'#3bff97',t<.075?2.6:1.8,true);
  if(p.gear&&dark>.1)lightPoint(modelWorld([side*span*.21,-.65,len*.1]),'#fff9dc',2);
 }
 if(t>.55&&t<.7)lightPoint(modelWorld([0,profile().height*.58,0]),'#ff4b33',2,true);
}
