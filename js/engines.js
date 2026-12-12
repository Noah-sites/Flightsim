'use strict';
const engineStations={'737':[-5.55,5.55],concorde:[-6.1,-4.1,4.1,6.1],hornet:[-.88,.88],f16:[0],beaver:[0]};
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
 if(e.health<.04){e.health=0;p.engineOut=true;msg('Engine '+(i+1)+' offline. Check remaining power.');cue(370,.5,.3,true,'Alerts')}
 if(e.health<.78){p.ap=false;p.initialGlide=null}
 p.engineDamage=1-p.engines.reduce((s,e)=>s+e.health,0)/p.engines.length;
}
function damageAll(amount){p.engines.forEach((e,i)=>damageEngine(i,amount))}
function engineYaw(){
 let torque=0;
 for(const e of p.engines)torque+=e.x*(1-e.health);
 const airflow=clamp(airData(Math.max(0,p.y),Math.max(0,p.v)).ias/85,.25,1.2);
 return torque*p.engine*(hornet()?1.75:concorde()?.38:.78)/Math.max(1,p.engines.length/2)/Math.sqrt(airflow);
}
function engineContact([x,y,z]){
 const zone=concorde()?[-12,9]:floatplane()?[3.5,1.6]:fighter()?[-5,4]:[0,3.5];
 if(Math.abs(z-zone[0])>zone[1]||Math.abs(y+(fighter()||floatplane()?0:1))>1.6)return false;
 const i=p.engines.findIndex(e=>Math.abs(e.x-x)<(fighter()?.8:1.45));
 if(i<0)return false;
 damageEngine(i,clamp(p.v/65,.12,1));return true;
}
function powerReadout(){
 return p.engines.map((e,i)=>'E'+(i+1)+' '+(e.health?Math.round(p.engine*e.health*100)+'%':'OUT')).join('   ');
}
function drawEngineDamage(){
 if(!external||p.broken||!p.engineDamage)return;
 for(const e of p.engines){
  if(e.health>.7)continue;
  const at=modelWorld([e.x,fighter()?0:-.8,concorde()?-20:floatplane()?3:fighter()?-8:-3]);
  for(let i=0;i<7;i++){
   const age=(waterClock*1.5+i/7)%1;
   const q=trans(add(at,add(mul(p.travel,-age*Math.min(42,p.v*.36)),[0,age*3,0])));
   if(q[2]<2)continue;
   ctx.fillStyle='rgba(75,80,87,'+(.36*(1-age)*(1-e.health))+')';
   ctx.beginPath();ctx.arc(...proj(q),Math.min(55,F*(.35+age*2)/q[2]),0,Math.PI*2);ctx.fill();
  }
 }
}
