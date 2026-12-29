const check=(ok,why)=>{if(!ok)throw Error(aircraft+' '+why)};
const planes=Object.keys(profiles).filter(k=>k!=='rocket');
for(aircraft of planes){
 reset('free');const y=p.y,ias=airData(y,p.v).ias;
 toggleDirector();runSteps(3000);
 check(p.ap&&Math.abs(p.y-y)<24&&Math.abs(airData(p.y,p.v).ias-ias)<6,'hold '+[p.ap,p.y-y,p.v,ias,p.pitch,p.roll]);
 keys.pitchUp=true;runSteps(1);check(!p.ap,'override');
}
aircraft='sr71';
for(const [scenario,delta] of [['free',260],['landing',25]]){
 reset(scenario);
 const initial=airData(p.y,p.v);
 check(p.v<initial.maxTAS,'Blackbird spawns within its speed envelope');
 captureFlight();
 $('setAlt').value=Math.round((p.y+delta)*3.28084);
 toggleDirector(true);
 runSteps(4800);
 for(let i=0;i<4;i++){
  check(p.ap&&Math.abs(p.y-p.director.alt)<4&&Math.abs(p.vy)<.6,'Blackbird captures and holds altitude in '+scenario);
  check(Math.abs(airData(p.y,p.v).ias-p.director.speed)<2&&p.engineDamage===0,'Blackbird holds speed without overspeed damage');
  runSteps(600);
 }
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
// Gear-up touchdown must use visible skin height, preserve attitude and rebound.
for(aircraft of ['737','concorde','f16','hornet']){
 reset('landing');p.initialGlide=null;p.gear=false;p.z=300;orient(0,3);p.y=bellyContactHeight()+.005;p.velocity=[0,-5,concorde()?85:70];p.v=Math.hypot(...p.velocity);p.travel=unit(p.velocity);
 check(runwayContact(1/120)&&p.bellySkid&&p.velocity[1]>1&&Math.abs(p.pitch-3)<.001,'belly rebound and attitude');afterStep(1/120);
 runSteps(3600);check(p.ended&&p.bellySkid?.stopped&&p.log.bounces>=1&&p.structuralDamage>.15,'belly scrape and stop');
 reset('landing');p.initialGlide=null;p.gear=false;p.z=300;orient(0,3);p.y=bellyContactHeight()+.005;p.velocity=[0,-13,70];p.v=Math.hypot(...p.velocity);p.travel=unit(p.velocity);
 check(runwayContact(1/120)&&p.crashing,'severe belly impact');
}
// Fracture classification remains on original face arrays even with dents.
for(aircraft of planes){reset('free');const span=shadowDimensions[aircraft][0];check(shearWing(1,'test',[span*.55,0,0]),'wing fracture');const full=aircraftFaces({effects:false}),clean=damagedFaces(full);check(p.debris.length===1&&p.debris[0].faces.length>0,'coherent separated wing');p.dent={point:[0,0,0],depth:.2};const dented=damagedFaces(full);check(clean.length===dented.length&&dented.every(f=>f.v.every(v=>v.every(Number.isFinite))),'fracture with dent');check(currentAirframeTriangles().filter(t=>componentSide(t)===1).every(t=>t.v.every(v=>sideDistance(v)<=1e-7)),'clipped collision wing');function sideDistance(v){return v[0]-p.wingCuts[1]-(fighter()?.22:.55)*1.45}}
aircraft='737';reset('free');damageEngine(1,1);runSteps(120);check(p.yawRate>0,'right yaw');
reset('free');shearWing(1,'test',[16,0,-4]);breakSurface('fin',[0,3,-15]);runSteps(120);
check(!p.broken&&p.debris.length===2&&p.lostTail.fin&&Math.abs(p.roll)<12,'localized fracture');
reset('takeoff');p.v=4;p.velocity=[0,0,4];localImpact({normal:[0,0,-1],contact:[0,0,18]});
check(!p.broken&&!p.crashing&&p.dent,'minor damage');
reset('free');p.v=25;p.velocity=[1,0,25];
check(localImpact({normal:[1,0,0],contact:[1.8,0,5]})&&p.velocity[0]<0&&p.velocity[2]>20,'glancing normal');
// Momentum regression: shallow side contact preserves travel, wing hits impart
// opposite yaw on opposite sides, and a centered nose hit slows the plane.
for(const side of [-1,1]){
 aircraft='f16';reset('free');orient(0,0);p.wind=[0,0,0];p.velocity=[0,0,120];p.v=120;
 const old=p.velocity.slice();check(wingImpact({side,name:'test obstacle',contact:[side*3.7,0,-2],normal:[0,0,-1],outward:true}),'wing impulse');
 check(p.velocity[2]<old[2]&&Math.sign(p.yawRate)===side&&p.debris.length===1,'wing momentum and torque');
}
aircraft='737';reset('free');orient(0,0);p.wind=[0,0,0];p.velocity=[4,0,95];p.v=Math.hypot(...p.velocity);check(localImpact({normal:[-1,0,0],outward:true,contact:[1.8,0,6]})&&p.velocity[0]<0&&p.velocity[2]>90&&!p.crashing,'fast shallow scrape');
reset('free');orient(0,0);p.wind=[0,0,0];p.velocity=[0,0,100];p.v=100;const response=impactResponse({normal:[0,0,-1],outward:true,contact:[0,0,18]});check(response.changed&&p.velocity[2]<30&&Math.abs(p.yawRate)<.01,'centered impact');
reset('free');p.y=18;crash('test');check(p.broken&&p.debris.length<=48&&p.debris[0].velocity[2]>100,'breakup');
runSteps(210);selectCamera(1);$('consoleDeck').hidden=true;draw();

const wreck=JSON.stringify(p);enterReplay();chooseFrame(tape.count-2);
check(playbackPose(tape.cursor).debris.length===p.debris.length,'recorded debris');
drawReplay(0);leaveReplay();check(wreck===JSON.stringify(p),'wreck restored');
reset('free');toggleDirector();runSteps(7520);
check(tape.count===901&&tapeAt(900).frame.log.time-tapeAt(0).frame.log.time>59.99,'60s buffer');
const airportBeforeReplay=p.director.airport;
const flightState=()=>JSON.stringify(p,(key,value)=>key==='airport'&&value===airportBeforeReplay?value.code:value);
const original=flightState();enterReplay();
for(let i=0;i<4;i++){selectCamera(i);chooseFrame(120.5+i);drawReplay(0)}
leaveReplay();check(p.director.airport===airportBeforeReplay&&original===flightState(),'flight intact');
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
