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
reset('landing');showPage('ap');draw();
