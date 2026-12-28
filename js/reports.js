'use strict';
deskPage('log','Report',`<output id="flightLog"></output><p id="records"></p><label>Recent flights<select id="pastFlight"></select></label><output id="previousLog"></output>`);
const logKey='flight-journal-1';
let journal={best:{},recent:[]};
try{const j=JSON.parse(localStorage.getItem(logKey));if(j?.best&&Array.isArray(j.recent))journal=j}catch{}
function startReport(){
 clearTape();
 p.log={plane:profile().label,time:0,alt:p.y,speed:p.v,distance:0,x:p.x,z:p.z,damage:0,bounces:0};
}
function recordContact(site,v,error,x=0,z=0,zone=0){
 const r=p.log;if(!r)return;
 if(!r.landing)r.landing={site,sink:Math.max(0,-v[1]),speed:Math.hypot(v[0],v[2]),pitch:p.pitch,bank:p.roll,error,x,offset:z-zone,runway:!!zone,gear:p.gear||floatplane()};
 r.last=r.time;
}
function grade(r){
 const l=r.landing;if(!l)return null;
 if(r.crash||['Terrain','Ditching'].includes(l.site))return 0;
 const penalty=Math.max(0,l.sink-(l.site==='CV-01'?2:1))*12+
 Math.abs(l.bank)*2+l.error*2+Math.max(0,Math.abs(l.pitch-4)-4)*2+
 Math.abs(l.x)*.9+Math.max(0,Math.abs(l.offset)-(l.site==='CV-01'?18:100))*.045+
 r.bounces*12+(!l.gear||r.lost?40:0)+r.damage*20;
 return Math.round(clamp(100-penalty,0,100));
}
function afterStep(dt){
 if(rocket())return;
 updateFlapVisual(dt);
 if(aircraft==='737')stepBoeingVisuals(dt);else stepFleetVisuals(dt);
 updateAirportOps(dt);
 const r=p.log;r.time+=dt;r.alt=Math.max(r.alt,p.y);r.speed=Math.max(r.speed,p.v);
 r.distance+=Math.hypot(p.x-r.x,p.z-r.z);r.x=p.x;r.z=p.z;
 r.lost=!!p.legs?.some(l=>l.lost);r.crash=!!p.crashing;
 r.damage=Math.max(r.damage,p.structuralDamage,p.engineDamage,p.gearWear||0,1-wingEfficiency(-1),1-wingEfficiency(1),p.tireDamage||0);
 if(p.gearGroundResponse)r.bounces++;recordFrame();
 if(p.ended||!r.finalized&&(p.broken||p.wreckRest||p.deck?.stopped||p.water&&r.landing&&r.time-r.last>4)){
  r.finalized=true;saveReport();
 }else if(!r.saved&&r.landing&&r.time-r.last>4&&(p.ground||p.bellySkid))saveReport();
}
function reportText(r){
 const l=r.landing,score=grade(r),n=Math.round;
 return [r.plane+'   /   '+Math.floor(r.time/60)+':'+String(Math.floor(r.time%60)).padStart(2,'0')+'   /   '+(r.distance/1852).toFixed(2)+' NM',
 'Peak   '+n(r.alt*3.28084)+' ft   ·   '+n(r.speed*KT)+' kt TAS',
 'Damage   '+n(100*r.damage)+'%'+(r.lost?'   ·   Gear lost':'')+(r.crash?'   ·   Crash':''),
 ...(l?[l.site+'   /   '+score+'   '+(score>=90?'Excellent':score>=75?'Good':score>=55?'Firm':'Unsafe'),
 n(l.sink*196.85)+' fpm down   ·   '+n(l.speed*KT)+' kt horizontal',
 l.pitch.toFixed(1)+'° pitch   ·   '+l.bank.toFixed(1)+'° bank',
 ...(l.runway?[l.error.toFixed(1)+'° off heading   ·   '+n(Math.abs(l.x))+' m '+(l.x<0?'left':'right'),n(Math.abs(l.offset))+' m '+(l.offset<0?'short':'long')+' of aim point']:[]),
 'Bounces   '+r.bounces]:[])].join('\n');
}
function saveReport(){
 const r=p.log;
 if(!r||!r.landing&&r.time<10&&!r.crash)return;
 const score=grade(r);
 if(!r.saved){r.saved=Date.now()+Math.random();journal.recent.unshift({...r});journal.recent.length=Math.min(12,journal.recent.length)}
 const item=journal.recent.find(q=>q.saved===r.saved);if(item)Object.assign(item,r);
 const b=journal.best[r.plane]??={score:0,distance:0};
 b.distance=Math.max(b.distance,r.distance);
 if((p.ended||p.v<2||p.deck?.stopped||p.water?.seaplane)&&score!=null&&!r.crash&&!r.lost&&(p.touch||p.water?.seaplane))b.score=Math.max(b.score,score);
 try{localStorage.setItem(logKey,JSON.stringify(journal))}catch{}
 $('pastFlight').replaceChildren(...journal.recent.map((q,i)=>new Option(q.plane+' · '+(q.landing?.site||'Flight')+' · '+Math.floor(q.time)+' s',i)));
 $('pastFlight').onchange();
}
$('pastFlight').onchange=()=>{$('previousLog').textContent=journal.recent[$('pastFlight').value]?reportText(journal.recent[$('pastFlight').value]):''};
$('pastFlight').replaceChildren(...journal.recent.map((q,i)=>new Option(q.plane+' · '+Math.floor(q.time)+' s',i)));
$('pastFlight').onchange();
function renderReport(){
 if(!p.log||deskPages.get('log').page.hidden||$('consoleDeck').hidden)return;
 $('flightLog').textContent=reportText(p.log);
 const b=journal.best[p.log.plane];$('records').textContent=b?'Best landing '+b.score+'/100 · Longest '+(b.distance/1852).toFixed(1)+' NM':'No saved flights for this aircraft yet.';
}
