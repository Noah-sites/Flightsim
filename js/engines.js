'use strict';
const engineStations={sr71:[-5.25,5.25],'737':[-5.55,5.55],concorde:[-6.1,-4.1,4.1,6.1],hornet:[-.88,.88],f16:[0],beaver:[0]};
deskPage('power','Engines','<output id="enginePanel"></output><p>Failure practice · left to right. Damage lasts until the flight resets.</p><div id="failures"></div>');
function initPower(){
 p.engines=engineStations[aircraft].map(x=>({x,health:1}));
 $('failures').replaceChildren();
 p.engines.forEach((e,i)=>{
  const row=document.createElement('div');row.className='deskRow';row.textContent='Engine '+(i+1);
  for(const [name,amount] of [['Damage 25%',.25],['Fail',1]]){
   const b=document.createElement('button');b.textContent=name;
   b.onclick=()=>{damageEngine(i,amount);sync()};row.append(b);
  }
  $('failures').append(row);
 });
}
function damageEngine(i,amount){
 const e=p.engines[i];if(!e.health||amount<=0)return;
 e.health=clamp(e.health-amount,0,1);
 if(e.health<.24&&amount>.08)e.fire=true;
 if(e.health<.04){e.health=0;p.engineOut=true;msg('Engine '+(i+1)+' offline. Check remaining power.');cue(370,.5,.3,true,'Alerts')}
 if(e.health<.78){p.ap=false;p.initialGlide=null}
 p.engineDamage=1-p.engines.reduce((s,e)=>s+e.health,0)/p.engines.length;
}
function damageAll(amount){p.engines.forEach((e,i)=>damageEngine(i,amount))}
function engineYaw(ias){
 if(!p.engineDamage||p.engines.length===1)return 0;
 let torque=0;
 for(const e of p.engines)torque+=e.x*(1-e.health);
 const airflow=clamp((ias??airData(p.y,p.v).ias)/85,.25,1.2);
 return torque*p.engine*(hornet()?1.75:concorde()?.38:.78)/Math.max(1,p.engines.length/2)/Math.sqrt(airflow);
}
function engineContact([x,y,z]){
 const zone=blackbird()?[-5,10]:concorde()?[-12,9]:floatplane()?[3.5,1.6]:fighter()?[-5,4]:[0,3.5];
 if(Math.abs(z-zone[0])>zone[1]||Math.abs(y+(fighter()||floatplane()?0:1))>1.6)return false;
 const i=p.engines.findIndex(e=>!e.detached&&Math.abs(e.x-x)<(fighter()?.8:1.45));
 if(i<0)return false;
 damageEngine(i,clamp(p.v/65,.12,1));return true;
}
function powerReadout(){
 return p.engines.map((e,i)=>'E'+(i+1)+' '+ (e.detached?'LOST':e.fire?'FIRE':e.health?Math.round(p.engine*e.health*100)+'%':'OUT')).join('   ');
}
function engineWorld(e){
 const [y,z]=blackbird()?[0,-14.22]:concorde()?[-.85,-20.1]:floatplane()?[0,3.6]:hornet()?[-.08,-9.16]:fighter()?[0,-7.42]:[-1.2,-2.72];
 return modelWorld([e.x,y,z]);
}
function updateDamageEffects(dt){
 if(!p.engineDamage&&!p.damageFX?.length)return;
 const fx=p.damageFX??=[],sparse=weather.reduced||Math.hypot(cam.x-p.x,cam.z-p.z)>250;
 for(let i=0;i<p.engines.length&&!p.broken;i++){
  const e=p.engines[i];
  if(e.detached||e.health>.76&&!e.fire)continue;
  if(e.fire){
   e.cooling=p.engine<.08?(e.cooling||0)+dt:0;
   if(p.water||e.cooling>5)e.fire=false;
   else{
    damageEngine(i,dt*.005);
    p.structuralDamage=Math.min(1,p.structuralDamage+dt*.002);
    if(p.structuralDamage>=1&&!p.crashing)crash('engine fire compromised the airframe');
   }
  }
  if(p.water)continue;
  const rate=(sparse?2:1)*(e.fire?.035:.075)*Math.max(1,p.engines.length/2);
  e.fxClock=(e.fxClock||0)+dt;
  if(e.fxClock<rate)continue;
  e.fxClock%=rate;
  if(fx.length>=120)continue;
  const phase=p.log.time*17+i,fire=e.fire&&Math.sin(phase*3)>.15;
  const life=fire?.36:2.8,wind=p.wind||[0,0,0];
  fx.push({pos:engineWorld(e),vel:add(mul(p.velocity,fire?.68:.12),
   [wind[0]+Math.sin(phase)*.5,fire?1.8:.7,wind[2]+Math.cos(phase)*.5]),life,max:life,fire,size:fire?.32:.48});
 }
 let n=0;
 const damp=Math.exp(-dt*.22);
 for(const f of fx){
  if((f.life-=dt)<=0)continue;
  for(let i=0;i<3;i++){f.pos[i]+=f.vel[i]*dt;f.vel[i]*=damp}
  f.vel[1]+=dt*(f.fire?1.2:.45);f.size+=dt*(f.fire?.55:1.7);
  fx[n++]=f;
 }
 fx.length=n;
}
function drawPersistentDamageFX(){
 for(const f of p.damageFX||[]){if(Math.hypot(f.pos[0]-cam.x,f.pos[2]-cam.z)>2600)continue;const q=trans(f.pos);if(q[2]<2)continue;const r=Math.min(64,F*f.size/q[2]),a=clamp(f.life/f.max,0,1);ctx.globalAlpha=(f.fire?.82:.34)*a;ctx.fillStyle=f.fire?'#ff8a35':'#42484c';ctx.beginPath();ctx.arc(...proj(q),Math.max(1,r),0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
}
