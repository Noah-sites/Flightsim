// Manual 737 handling at default sensitivity in calm air. One tick is 1/120 s.
const check=(ok,why)=>{if(!ok)throw Error('737 handling: '+why)};
aircraft='737';
function press(key,ticks,speed=profile().free){
 reset('free');
 p.v=speed;p.velocity=mul(p.forward,p.v);
 keys[key]=true;runSteps(ticks);keys[key]=false;
}
for(const key of ['rollLeft','rollRight']){
 const sign=key==='rollLeft'?-1:1;
 press(key,24);runSteps(360);
 check(p.roll*sign>2&&p.roll*sign<4&&Math.abs(p.rollRate)<.1,'short bank '+p.roll);
 press(key,120);runSteps(360);
 check(p.roll*sign>15&&p.roll*sign<22,'one-second bank '+p.roll);
}
for(const key of ['pitchUp','pitchDown']){
 const sign=key==='pitchUp'?1:-1;
 press(key,24);runSteps(360);
 check(p.pitch*sign>.4&&p.pitch*sign<1.3,'pitch tap '+p.pitch);
 press(key,120);runSteps(360);
 check(p.pitch*sign>3&&p.pitch*sign<7&&Math.abs(p.pitchRate)<.1,'pitch release '+p.pitch);
}
// At the free-flight altitude these speeds cover roughly 180 to 300 KIAS.
let prior=Infinity;
for(const speed of [101,115,140,167]){
 press('rollRight',240,speed);
 check(p.roll>26&&p.roll<34&&p.rollRate<25,'sustained bank '+p.roll);
 keys.rollLeft=true;runSteps(96);
 check(p.rollRate<0,'roll reversal');
 press('pitchUp',120,speed);
 check(p.pitch>1&&p.pitch<4&&p.pitch<prior,'pitch versus speed '+p.pitch);
 prior=p.pitch;
}
// Check that intermediate stick positions still have distinct responses.
for(const mode of ['landing','free']){
 let last=-Infinity;
 for(const input of [-1,-.75,-.5,-.25,0,.25,.5,.75,1]){
  reset(mode);
  const pad={pitch:input,roll:0,yaw:0,throttle:0,brake:false};
  for(let i=0;i<120;i++)update(1/120,pad);
  check(p.pitch>last,'stick travel '+mode+' '+input);
  last=p.pitch;
 }
}
reset('takeoff');p.th=1;
for(let i=0;i<6000&&p.ground;i++){
 if(p.v>profile().rotation-2)keys.pitchUp=true;
 runSteps(1);
}
check(!p.ground&&p.pitchRate>2&&p.pitchRate<4,'rotation '+p.pitchRate);
neutral();runSteps(600);
check(!p.ground&&!p.crashing&&p.y>8,'initial climb '+p.y);
reset('landing');$('course').value='final';toggleDirector(true);
let manual=0;
for(let i=0;i<8500&&!p.touch&&!p.crashing;i++){
 if(!p.ap)manual++;
 keys.pitchUp=manual>0&&manual<12;
 runSteps(1);
}
check(p.touch&&!p.crashing&&!p.log.bounces,'flare '+p.log.landing?.sink);
const sink=p.log.landing.sink;
reset('landing');
return {sink};
