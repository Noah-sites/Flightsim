const realismCheck=(ok,why)=>{if(!ok)throw Error(aircraft+' realism: '+why)};
const realism={};
$('conditions').value='Clear';setClimate();Object.assign(weather,wxTarget);gpuMode='canvas';renderDistance='5000';
realismCheck(landmarks.length===27&&worldTriangles.length>=22511&&metroBuildings.length>10000&&airports.length===7&&allRunways.length===17,'world inventory');
for(aircraft of ['737','concorde','f16','hornet','beaver']){
 reset('free');runSteps(2);const originalVelocity=p.velocity.slice();rotateLocal(12,24,8);
 realismCheck(p.velocity.every((v,i)=>v===originalVelocity[i]),'attitude rotated momentum');
 damageWing(-1,.38,'test');damageControl('aileron',.35,-1);damageControl('elevator',.25);
 realismCheck(p.wingIntegrity[-1]<.7&&p.wingDeformation[-1]>0&&controlHealth('aileron',-1)<1&&controlHealth('elevator')<1,'progressive component damage');
 runSteps(240);realismCheck(Number.isFinite(p.x+p.y+p.z+p.v+p.pitch+p.roll+p.yawRate),'damaged flight finite');
 realism[aircraft]={wing:+p.wingIntegrity[-1].toFixed(2),deformation:+p.wingDeformation[-1].toFixed(2),speed:+p.v.toFixed(1)};
 reset('free');p.y=4000;p.v=profile().stallClean*.88;p.velocity=[0,0,p.v];orient(0,flightTuning().critical+9);p.th=p.engine=.1;
 keys.pitchUp=keys.rollRight=keys.yawRight=true;
 runSteps(200);
 realismCheck(p.departure>.8&&p.stallLevel>.4&&p.stallSide===1,'spin entry');
 neutral();keys.pitchDown=keys.yawLeft=true;runSteps(160);neutral();p.th=1;runSteps(480);
 realismCheck(p.departure<.1&&p.stallLevel<.18&&!p.crashing,'spin recovery');
 reset('free');damageWing(-1,.78);
 // Stay below the undamaged wing's fatigue threshold.
 const load=fighter()?7:concorde()?2.3:floatplane()?3:2.6;
 for(let j=0;j<300&&!p.wingCuts;j++)updateStructuralStress(1/120,load,0);
 realismCheck(p.wingCuts?.[-1]>wingLimits().root&&wingEfficiency(-1)>0&&wingEfficiency(-1)<.5,'partial overload fracture');
 damageWing(-1,1);
 realismCheck(wingEfficiency(-1)===0&&wingEfficiency(1)===1,'lost wing lift');
 realismCheck(!currentAirframeTriangles().some(t=>componentSide(t)===-1||t.station<0)&&
  !waterContactPoints().some(q=>q.kind==='left'),'lost wing contact');
 if(concorde()||aircraft==='737'){
  updateDamageEffects(.1);
  realismCheck(p.engines[0].detached&&!p.damageFX.length&&!damagedFaces(aircraftFaces()).some(f=>f.station<0),'ghost nacelle');
 }
}
aircraft='737';reset('takeoff');runSteps(2);damageTire(0,0,1,'test');
realismCheck(p.legs[0].tires[0].blown&&!p.legs[0].tires[1].blown,'independent tire');
p.ground=true;p.v=45;p.tireSlip=8;p.brake=true;for(let i=0;i<400;i++){rollTires(1/120,true)}
realismCheck(p.groundMarks.length>0&&p.groundMarks.length<=180&&Number.isFinite(p.groundYawRate),'bounded skid and ground loop state');
reset('free');damageEngine(0,.9);for(let i=0;i<1800;i++)updateDamageEffects(1/120);
realismCheck(p.damageFX.length>0&&p.damageFX.length<=120&&p.engines[0].health<.1,'bounded persistent engine effects');
reset('free');for(let i=0;i<80;i++)separateSection([{v:[[0,0,0],[.1,0,0],[0,.1,0]],color:'#fff'}],[0,0,0],[0,0,0]);
updateDebris(1/120);realismCheck(p.debris.length<=64,'bounded debris');
reset('takeoff');p.v=50;p.velocity=[0,0,50];const dry=rollTires(1/120,true);
weather.rain=1;const wet=rollTires(1/120,true);weather.rain=0;
damageTire(0,0,1);const damaged=rollTires(1/120,true);
realismCheck(wet<dry&&damaged<dry&&p.groundYawRate>0,'wet and asymmetric braking');
p.x=48;p.z=300;const grass=groundSurface().type;runSteps(24);
realismCheck(!p.crashing&&p.runwayExcursion&&grass==='grass','excursion');
p.z=1250;realismCheck(groundSurface().type==='dirt','dirt');
reset('landing');p.initialGlide=null;p.z=300;orient(0,0);rotateLocal(0,18,0);
p.y=bodyContactHeight()+.005;p.velocity=[0,-2,70];p.v=70;
realismCheck(runwayContact(1/120)&&p.velocity[1]>0&&p.wingIntegrity[1]<1&&p.groundMarks.length,'banked wing scrape');
reset('takeoff');p.v=55;p.velocity=[0,0,55];p.brake=true;runSteps(24);const frame=tapeAt(2).frame;
damageTire(0,0,1);runSteps(240);
realismCheck(!frame.legs[0].tires[0].blown&&frame.groundMarks.length<p.groundMarks.length,'replay snapshots');
reset('free');damageEngine(0,.9);runSteps(240);
realismCheck(p.engines[0].fire&&p.engineDamage>.45&&playbackPose(tape.count-1).damageFX.length,'fire, thrust and replay');
for(const mode of ['canvas','webgl']){
 gpuMode=mode;selectCamera(1);draw();realismCheck(gpuUsed===(mode==='webgl'),'damaged renderer '+mode);
}
gpuMode='canvas';p.th=p.engine=0;runSteps(640);
realismCheck(!p.engines[0].fire,'fire cooldown');
reset('free');realismCheck(!p.groundMarks&&!p.damageFX&&!p.debris&&!tape.count,'clean reset');
return realism;
