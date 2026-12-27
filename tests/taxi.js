const check=(ok,why)=>{if(!ok)throw Error('Taxi controls: '+why)};
const putLever=(id,value)=>{
 const slider=$(id);slider.value=value;slider.dispatchEvent(new Event('input'));
};
$('conditions').value='Clear';setClimate();Object.assign(weather,wxTarget);
aircraft='737';reset('takeoff');
putLever('throttle',31);
check(Math.abs(p.th-.10)<.001&&$('powerlabel').textContent==='10.0%','extra slider travel at taxi power');
check(Math.abs($('throttleMeter').value-10)<.01&&$('hudPower').textContent==='10.0%','HUD shows throttle demand instead of position on the taxi scale');
$('reverse').click();
check(!$('hudReverse').hidden&&$('throttleMeter').value===0,'reverse has its own status alongside idle forward throttle');
$('reverse').click();putLever('throttle',31);
$('taxiIdle').click();check(p.th===0,'idle button returns to zero thrust');
keys.throttleUp=true;runSteps(30,false);neutral();
const pulse=p.th;
check(pulse>.02&&pulse<.025,'short throttle input adds about two percentage points while taxiing');
putLever('throttle',100);check(p.th===1&&$('throttleMeter').value===100,'full takeoff power is always available');
putLever('throttle',31);p.ground=false;updateThrottleDisplay();
check(Math.abs(p.th-.1)<.001&&Number($('throttle').value)===10,'changing to flight scale preserves thrust');
putLever('throttle',50);check(p.th===.5&&$('throttleMeter').value===50,'flight throttle remains linear');

const surface={type:'asphalt',wet:false};
function steadySteer(speed,road,command=1){
 reset('takeoff');p.v=speed;controls.yaw=command;
 let rate=0;
 for(let i=0;i<60;i++)rate=nosewheelSteering(1/120,command,road);
 return rate;
}
const taxiRate=steadySteer(6,surface),wetRate=steadySteer(6,{...surface,wet:true});
const grassRate=steadySteer(6,{...surface,type:'grass'}),runwayRate=steadySteer(48,surface);
check(taxiRate>15&&taxiRate<30,'low-speed 737 turn rate is useful for real taxiway curves');
check(wetRate<taxiRate*.85&&grassRate<wetRate,'wet pavement and grass reduce grip');
check(runwayRate>0&&runwayRate<taxiRate/3,'fast runway roll has much gentler steering');
check(steadySteer(0,surface)===0,'heading does not turn at a standstill');
check(Math.abs(steadySteer(6,surface,-1)+taxiRate)<.001,'left and right steering match');
const dt=1/120,{mainZ,wheelbase}=mainGearGeometry(),speed=6;
const axle=()=>[p.x+mainZ*p.forward[0],p.z+mainZ*p.forward[2]];
const start=axle(),initialHeading=p.hd*rad,radius=wheelbase/Math.tan(Math.abs(p.noseSteer)*rad);
for(let i=0;i<120;i++){
 const heading=p.hd,turn=-taxiRate*dt;
 orient(heading+turn,0);
 const [vx,,vz]=groundArcVelocity(dt,heading,0,turn,speed);
 p.x+=vx*dt;p.z+=vz*dt;
}
const finish=axle(),sweep=taxiRate*rad;
const expectedX=start[0]+radius*(Math.cos(initialHeading-sweep)-Math.cos(initialHeading));
const expectedZ=start[1]+radius*(Math.sin(initialHeading)-Math.sin(initialHeading-sweep));
check(Math.hypot(finish[0]-expectedX,finish[1]-expectedZ)<.001,'main axle follows the radius set by nosewheel angle and wheelbase');
reset('takeoff');p.v=6;controls.yaw=1;
const first=nosewheelSteering(1/120,1,surface);
check(first>0&&first<taxiRate*.15,'nosewheel turns in progressively');
for(let i=0;i<60;i++)nosewheelSteering(1/120,1,surface);
damageTire(1,0,1);damageTire(1,1,1);
check(nosewheelSteering(1/120,1,surface)<taxiRate*.2,'loss of nosewheel grip reduces steering');

reset('takeoff');const heading=p.hd;
keys.yawRight=true;runSteps(100,false);neutral();
check(p.hd===heading&&p.v===0&&p.noseSteer>15,'rudder moves the wheel without spinning the stopped plane');
p.v=6;p.th=p.engine=.095;keys.yawRight=true;
runSteps(125,false);neutral();
const [side,along]=airportLocal(airportRunways(activeAirport())[0],p.x,p.z);
check(headingError(p.hd,heading)>12&&side>0&&along>90,'vehicle follows a rolling turn using normal rudder input');
return {groundThrottlePulsePct:+(100*pulse).toFixed(1),dryTurn:+taxiRate.toFixed(1),wetTurn:+wetRate.toFixed(1),fastRollTurn:+runwayRate.toFixed(1)};
