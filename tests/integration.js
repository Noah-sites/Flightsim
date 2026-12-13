const check=(value,why)=>{if(!value)throw Error(aircraft+' '+why)};
const result={};setTime(780);renderDistance='5000';
for(aircraft of ['737','concorde','f16','hornet','beaver']){
 reset('takeoff');p.th=1;
 for(let i=0;i<6000&&!p.crashing&&(p.ground||p.water);i++){
 if(p.v>profile().rotation-2)keys.pitchUp=true;
 runSteps(1);
 }
 keys.pitchUp=false;runSteps(120);
 check(!p.ground&&!p.water&&!p.crashing&&p.y>1,'takeoff');
 result[aircraft]=[p.v,p.y,p.z,p.ground,!!p.water,!!p.crashing,p.pitch].map(n=>typeof n==='number'?+n.toFixed(2):n);
 draw();
}
for(aircraft of ['737','concorde','f16','hornet']){
 let count=0;reset('landing');$('course').value='final';toggleDirector(true);
 for(let i=0;i<8500&&!p.crashing&&!p.touch&&!p.bellySkid;i++){
  if(!p.ap)count++;
  keys.pitchUp=count>0&&count<(concorde()?16:fighter()?8:12);
  runSteps(1)
 }
 check(p.touch&&!p.crashing&&!p.log.bounces,'flare');
 result[aircraft+' land']=[p.v,p.y,p.z,p.touch,p.log.bounces,p.log.landing?.sink,p.crashing,p.ap,p.pitch].map(n=>typeof n==='number'?+n.toFixed(1):n)
}
aircraft='hornet';reset('carrierLaunch');p.th=1;runSteps(240);launchCatapult();runSteps(600);check(!p.ground&&!p.crashing,'catapult');result.deck=[p.ground,p.crashing,p.y,p.deck?.speed];draw();
aircraft='rocket';reset('launch');draw();igniteRocket();runSteps(1000);draw();result.rocket=[p.ground,p.y,p.ended];separateRocket();draw();toggleOrbitMap();draw();result.orbit=[p.stage,orbitMapOpen];check(!p.ended&&p.stage===1&&orbitMapOpen,'launch and orbit map');
toggleOrbitMap();p.y+=150000;draw();toggleOrbitMap();draw();
aircraft='737';reset('landing');p.initialGlide=null;p.gear=false;p.y=bellyContactHeight()+.005;p.z=380;p.velocity=[0,-2,64];
damageEngine(0,1);runSteps(1);check(p.bellySkid&&!p.broken,'engine out belly landing');
runSteps(3600);check(p.ended&&p.bellySkid.stopped,'skid stop');
for(const a of airports){
 selectedAirport=a.id;reset('landing');check(p.y>a.elev&&airportLocal(a,p.x,p.z)[1]<0,'airport spawn');
 p.initialGlide=null;const q=airportWorld(a,0,250,a.elev+.01);[p.x,p.y,p.z]=q;p.velocity=[Math.sin(a.hd*rad)*70,-1,Math.cos(a.hd*rad)*70];p.v=70;orient(a.hd,0);p.travel=unit(p.velocity);
 runSteps(1);check(p.touch&&p.groundAirport===a.id,'local touchdown '+a.code);
}
selectedAirport='home';reset('free');toggleMinimap();toggleNavigation();draw();
check(!$('miniPanel').hidden&&navOpen,'maps');toggleMinimap();toggleNavigation();
for(const preset of ['Clear','Cloudy','Rain','Fog','Storm']){
 $('conditions').value=preset;setClimate();Object.assign(weather,wxTarget);
 for(const hour of [6,13,18.15,22]){
  setTime(hour*60);draw();
  check(Number.isFinite(haze+dark+dusk),'environment');
 }
}
gpuMode='webgl';draw();check(gpuUsed,'WebGL '+gpuError);
return result
