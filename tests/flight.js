const check=(ok,why)=>{if(!ok)throw Error(aircraft+' '+why)};
const planes=Object.keys(profiles).filter(k=>k!=='rocket');
for(aircraft of planes){
 reset('free');const y=p.y,ias=airData(y,p.v).ias;
 toggleDirector();runSteps(3000);
 check(p.ap&&Math.abs(p.y-y)<24&&Math.abs(airData(p.y,p.v).ias-ias)<6,'hold '+[p.ap,p.y-y,p.v,ias,p.pitch,p.roll]);
 keys.pitchUp=true;runSteps(1);check(!p.ap,'override');
}
aircraft='737';reset('free');setNavigationTarget({name:'Test',x:2000,z:5000});
$('course').value='route';toggleDirector(true);runSteps(2400);check(p.hd>10&&p.hd<50,'turn '+p.hd);
setNavigationTarget(null);reset('landing');$('course').value='final';toggleDirector(true);runSteps(3600);
check(p.ap&&Math.abs(p.director.deviation)<9,'glide '+p.director.deviation);
reset('landing');function contact(sink,roll=0){
 reset('landing');p.initialGlide=null;p.z=300;p.y=.01;orient(0,0);rotateLocal(0,roll,0);
 p.velocity=[0,-sink,72];p.v=Math.hypot(...p.velocity);p.travel=unit(p.velocity);
 check(runwayContact(1/120),'runway');afterStep(1/120);
}
contact(5);check(p.log.bounces===1&&grade(p.log)<70,'bounce');
contact(1);check(p.touch&&grade(p.log)>95,'soft landing');
runSteps(510);check(!!JSON.parse(localStorage.getItem(logKey)).recent[0].landing,'journal');
mixFlight();check(mixer.voices.length===5,'mixer');cue(500,.2,.3,true);
$('mixMaster').value=0;$('mixMaster').dispatchEvent(new Event('input'));check(levels.Master===0,'mute');
contact(11,7);check(p.legs[2].lost&&!p.legs[0].lost&&!p.broken,'single strut');
contact(12);check(p.gearLost&&p.debris.length===3&&!p.broken,'gear separation');
contact(1);p.brake=true;runSteps(45);check(p.legs[1].compression>p.legs[0].compression,'weight transfer');
for(aircraft of planes){
 reset('free');damageEngine(0,.25);check(p.engines[0].health===.75,'partial failure');
 damageEngine(0,1);runSteps(180);check(p.engineOut&&p.engines.slice(1).every(e=>e.health===1),'isolated failure');
 if(p.engines.length>1)check(p.yawRate<0,'asymmetry');
}
aircraft='737';reset('free');damageEngine(1,1);runSteps(120);check(p.yawRate>0,'right yaw');
reset('free');shearWing(1,'test',[16,0,-4]);breakSurface('fin',[0,3,-15]);runSteps(120);
check(!p.broken&&p.debris.length===2&&p.lostTail.fin&&Math.abs(p.roll)<12,'localized fracture');
reset('takeoff');p.v=4;p.velocity=[0,0,4];localImpact({normal:[0,0,-1],contact:[0,0,18]});
check(!p.broken&&!p.crashing&&p.dent,'minor damage');
reset('free');p.v=25;p.velocity=[1,0,25];
check(localImpact({normal:[1,0,0],contact:[1.8,0,5]})&&p.velocity[0]<0&&p.velocity[2]>20,'glancing normal');
reset('free');p.y=18;crash('test');check(p.broken&&p.debris.length<=48&&p.debris[0].velocity[2]>100,'breakup');
runSteps(210);selectCamera(1);$('consoleDeck').hidden=true;draw();

const wreck=JSON.stringify(p);enterReplay();chooseFrame(tape.count-2);
check(playbackPose(tape.cursor).debris.length===p.debris.length,'recorded debris');
drawReplay(0);leaveReplay();check(wreck===JSON.stringify(p),'wreck restored');
reset('free');toggleDirector();runSteps(7520);
check(tape.count===901&&tapeAt(900).frame.log.time-tapeAt(0).frame.log.time>59.99,'60s buffer');
const original=JSON.stringify(p);enterReplay();
for(let i=0;i<4;i++){selectCamera(i);chooseFrame(120.5+i);drawReplay(0)}
leaveReplay();check(original===JSON.stringify(p),'flight intact');
enterReplay();drawReplay(0);

leaveReplay();reset('free');$('conditions').value='Custom';$('wx0').value=270;$('wx1').value=20;setClimate();
runSteps(1200);check(p.x>20&&p.wind[0]>8,'wind drift '+p.x);
for(const preset of Object.keys(climates)){
 $('conditions').value=preset;setClimate();reset('landing');runSteps(480);draw();
 if(preset==='Fog')check(haze>.0004,'fog');
 if(preset==='Storm')check(precip>.6,'rain');
}
showPage('weather');sync();draw();

$('conditions').value='Clear';setClimate();runSteps(2600);reset('landing');$('consoleDeck').hidden=true;
for(const minute of [360,720,1090,1320]){
 setTime(minute);draw();check(minute===720?dark===0:dark>0,'sun phase');
}
clock.rate=600;runSteps(120);clock.rate=0;check(Math.abs(clock.minutes-1330)<.01,'time advance');
draw();
