'use strict';
// Optional practice challenges. Existing flight physics and report scoring remain authoritative.
const challenges={
 crosswind:{title:'Crosswind approach',plane:'737',mode:'landing',weather:'Custom',wind:[90,22,18,40,0,0],goal:'Land on the selected runway and stop. Correct drift with bank and rudder.'},
 storm:{title:'Storm approach',plane:'737',mode:'landing',weather:'Storm',goal:'Land and stop on the selected runway in severe weather.'},
 engine:{title:'Single engine emergency',plane:'737',mode:'landing',weather:'Clear',failure:12,goal:'An engine fails after 12 seconds. Maintain control, land and stop.'},
 carrier:{title:'Carrier recovery',plane:'hornet',mode:'carrierApproach',weather:'Clear',goal:'Catch an arresting wire and stop on CV-01.'}
};
let challengeRun=null,challengeBest={};
try{const saved=JSON.parse(localStorage.getItem('flightsim-challenges-1'));if(saved&&typeof saved==='object'&&!Array.isArray(saved))challengeBest=saved}catch{}
deskPage('challenges','Challenges',`<label>Scenario<select id="challengeSelect">${Object.entries(challenges).map(([id,c])=>'<option value="'+id+'">'+c.title+'</option>').join('')}</select></label><div class="deskRow"><button id="challengeStart">Start challenge</button><button id="challengeExit">End challenge</button></div><output id="challengeInfo"></output><p>Starts a new flight. Existing flight controls and landing reports apply. Scores are practice records, not certifications.</p>`);
function challengeInfo(){
 const id=$('challengeSelect').value,c=challenges[id],r=challengeRun;
 $('challengeInfo').textContent=c.goal+'\nBest: '+(Number.isFinite(challengeBest[id])?challengeBest[id]+'/100':'—')+(r?'\n'+challenges[r.id].title+' · '+r.status:'');
}
function startChallenge(){
 if(tape.active)return;
 const id=$('challengeSelect').value,c=challenges[id];if(!c)return;
 challengeRun=null;
 if(aircraft!==c.plane){$('aircraftSelect').value=c.plane;$('aircraftSelect').onchange({target:$('aircraftSelect')})}
 $('conditions').value=c.weather;
 if(c.wind)c.wind.forEach((v,i)=>$('wx'+i).value=v);
 setClimate();Object.assign(weather,wxTarget);weather.flash=0;weather.thunder=0;
 reset(c.mode);
 // Do not allow the initial calm-air assist to mask challenging weather.
 p.initialGlide=null;
 challengeRun={id,flight:p,target:c.mode==='carrierApproach'?'CV-01':activeAirport().code,status:'In progress',done:false,fired:false};
 challengeInfo();$('consoleDeck').hidden=true;msg(c.goal);
}
function finishChallenge(r,score,status){
 r.done=true;r.status=status+' · '+score+'/100';
 challengeBest[r.id]=Math.max(Number(challengeBest[r.id])||0,score);
 try{localStorage.setItem('flightsim-challenges-1',JSON.stringify(challengeBest))}catch{}
 challengeInfo();msg(challenges[r.id].title+' — '+r.status);
}
function stepChallenge(){
 const r=challengeRun;if(!r||r.done)return;
 if(r.flight!==p){r.done=true;r.status='Abandoned';challengeInfo();return}
 const c=challenges[r.id],log=p.log;if(!log)return;
 if(p.crashing||p.broken){finishChallenge(r,0,'Unsuccessful');return}
 if(c.failure&&!r.fired&&log.time>=c.failure){r.fired=true;damageEngine(0,1);p.engines[0].fire=false;msg('Engine 1 failed — maintain control and continue approach.')}
 if(log.landing&&log.landing.site!==r.target){finishChallenge(r,0,'Wrong landing site');return}
 const stopped=r.target==='CV-01'?p.deck?.stopped:p.ground&&p.v<2&&log.time-log.last>2;
 if(log.landing&&stopped&&(!c.failure||r.fired)){const score=grade(log)||0;finishChallenge(r,score,score>=55?'Completed':'Unsafe landing');return}
 if(p.ended)finishChallenge(r,0,'Unsuccessful');
}
$('challengeSelect').onchange=challengeInfo;
$('challengeStart').onclick=startChallenge;
$('challengeExit').onclick=()=>{challengeRun=null;challengeInfo();msg('Challenge ended — continue in free practice.')} ;
challengeInfo();
