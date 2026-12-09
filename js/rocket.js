'use strict';
// Fictional civilian spaceflight game. Independent from airplane aerodynamics.
const PAD={x:700,z:-900};
const rocketFaces=[],padFaces=[];
tube(rocketFaces,[[0,0,-20,2.8,2.8],[0,0,-18,3.15,3.15],[0,0,-6,3.15,3.15],[0,0,8,3.15,3.15],[0,0,13,2.8,2.8],[0,0,18,1.6,1.6],[0,0,21,.04,.04]],28,(j,i)=>j===0?'#596771':j===3?'#bcc5cc':'#e4e8eb');
disc(rocketFaces,0,0,-20,2.8,2.8,'#35434e',28);
tube(rocketFaces,[[0,0,-21,1.7,1.7],[0,0,-19.8,2.25,2.25]],22,'#68747e');disc(rocketFaces,0,0,-21,1.5,1.5,'#18252e',22);
for(let i=0;i<4;i++){const a=i*Math.PI/2,co=Math.cos(a),si=Math.sin(a);slab(rocketFaces,[[2.8,0,-11],[5.3,0,-18],[5.3,0,-20],[2.8,0,-20]],.25,'#a1aeb8','#8997a2','#677782');for(let j=rocketFaces.length-6;j<rocketFaces.length;j++)rocketFaces[j].v=rocketFaces[j].v.map(([x,y,z])=>[x*co-y*si,x*si+y*co,z])}
tube(rocketFaces,[[0,0,12,2.81,2.81],[0,0,13,2.81,2.81]],28,'#294b62');
function padBox(x,z,w,d,h,col){const v=[[x,0,z],[x+w,0,z],[x+w,0,z+d],[x,0,z+d],[x,h,z],[x+w,h,z],[x+w,h,z+d],[x,h,z+d]];for(const ids of [[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0],[4,7,6,5]])face(padFaces,ids.map(i=>v[i]),col)}
// Launch pad on level ground; tower is off to the side, outside launch path.
padBox(PAD.x+17,PAD.z-8,8,16,53,'#a4b0b8');padBox(PAD.x+11,PAD.z-3,6,6,31,'#82919d');padBox(PAD.x-43,PAD.z+20,18,14,7,'#b2bbc1');
for(let i=trees.length-1;i>=0;i--)if(Math.hypot(trees[i].x-PAD.x,trees[i].z-PAD.z)<125)trees.splice(i,1);
for(let i=buildings.length-1;i>=0;i--){const b=buildings[i];if(b.x<PAD.x+125&&b.x+b.w>PAD.x-125&&b.z<PAD.z+125&&b.z+b.d>PAD.z-125)buildings.splice(i,1)}
function resetRocket(){recenter();mode='launch';paused=false;neutral();controls.pitch=controls.roll=controls.yaw=0;p={x:PAD.x,y:21.12,z:PAD.z,v:0,vy:0,velocity:[0,0,0],hd:0,pitch:90,roll:0,th:0,engine:0,gear:false,ground:true,ended:false,ap:false,ab:false,g:1,flaps:0,fuel:1,ignited:false,countdown:0,elapsed:0,space:false,apogee:0};orient(0,90);$('throttle').value=0;$('pause').textContent='Ⅱ';$('flightmode').textContent='AURORA · LAUNCH PAD';msg('Aurora is on the launch pad. Press IGNITE / LAUNCH or Space to start a three-second countdown.');syncRocket()}
function igniteRocket(){if(paused||p.ended)return;if(p.ground&&!p.ignited){p.ignited=true;p.countdown=3;p.th=1;$('throttle').value=100;msg('Launch countdown started.');return}if(!p.ground&&p.fuel>0){p.ignited=!p.ignited;msg(p.ignited?'Engine restarted.':'Engine cutoff. Coasting.');}}
function syncRocket(){
 for(const id of ['gear','flaps','brake','autopilot','spoilers','reverse','afterburner','stallread','trimread','approach','freeflight'])$(id).hidden=true;
 $('departure').textContent='Launch pad';$('departure').classList.add('active');$('launch').hidden=false;$('fuelread').hidden=false;$('gread').hidden=false;$('fuelread').textContent='FUEL '+Math.ceil(p.fuel*100)+'%';$('gread').textContent=p.g.toFixed(1)+' G';$('powerlabel').textContent=Math.round(p.th*100)+'%';$('engineread').textContent='ENGINE '+Math.round(p.engine*100)+'%';$('launch').textContent=p.countdown>0?'T−'+Math.ceil(p.countdown):p.ground?'IGNITE / LAUNCH':p.ignited?'ENGINE CUTOFF':'RESTART ENGINE';
 $('speed').textContent=Math.round(p.v*KT);$('altitude').textContent=Math.round(Math.max(0,p.y-21.12)*3.28084).toLocaleString();$('heading').textContent=String(Math.round(p.hd)||360).padStart(3,'0');$('vs').textContent=Math.round(p.vy*196.85).toLocaleString();$('tasread').textContent=(p.v/1000).toFixed(2)+' KM/S · T+'+Math.floor(p.elapsed)+' S';$('inputread').textContent=padConnected?'GAMEPAD CONNECTED':'SPACE · IGNITION';
}
function updateRocket(dt){
 const gp=gamepad();if(paused||p.ended)return;
 const power=strongest(axis('throttleUp','throttleDown'),gp.throttle);if(power){p.th=clamp(p.th+power*dt*.3,0,1);$('throttle').value=p.th*100}
 if(p.ground){if(!p.ignited)return;p.countdown=Math.max(0,p.countdown-dt);if(p.countdown>0)return;p.ground=false;p.engine=1;msg('Liftoff! Steer gently. Reach 100 km to enter space.');$('flightmode').textContent='AURORA · ASCENT'}
 p.elapsed+=dt;
 const pc=strongest(axis('pitchUp','pitchDown')+axis('up','down'),mouseMode?mouseY:0,gp.pitch),rc=strongest(axis('rollRight','rollLeft')+axis('right','left'),mouseMode?mouseX:0,gp.roll),yc=strongest(axis('yawRight','yawLeft'),gp.yaw);
 rotateLocal(clamp(pc,-1,1)*12*dt,clamp(rc,-1,1)*25*dt,clamp(yc,-1,1)*12*dt);
 p.engine=mix(p.engine,p.ignited&&p.fuel>0?p.th:0,1-Math.exp(-dt*3));
 p.fuel=Math.max(0,p.fuel-p.engine*dt/190);if(p.fuel<=0)p.ignited=false;
 const h=Math.max(0,p.y-21.12),gravity=9.81*Math.pow(6371000/(6371000+h),2),density=Math.exp(-h/8500);
 const thrust=21*p.engine,drag=.000015*density*Math.hypot(...p.velocity);
 const acc=add(add(mul(p.forward,thrust),[0,-gravity,0]),mul(p.velocity,-drag));
 p.velocity=add(p.velocity,mul(acc,dt));p.x+=p.velocity[0]*dt;p.y+=p.velocity[1]*dt;p.z+=p.velocity[2]*dt;p.v=Math.hypot(...p.velocity);p.vy=p.velocity[1];p.g=thrust/9.81;p.apogee=Math.max(p.apogee,h);
 if(h>=100000&&!p.space){p.space=true;msg('SPACE REACHED — 100 km! You can coast, steer or continue burning remaining fuel.');$('flightmode').textContent='AURORA · SPACEFLIGHT'}
 if(p.y<21.12&&p.vy<0){p.y=21.12;if(Math.abs(p.vy)<4&&Math.hypot(p.velocity[0],p.velocity[2])<3&&p.forward[1]>.98&&Math.hypot(p.x-PAD.x,p.z-PAD.z)<12){p.ground=true;p.ignited=false;p.engine=0;p.v=p.vy=0;p.velocity=[0,0,0];finish('SUCCESS — rocket returned safely to launch pad.')}else crash('terrain impact')}
}
function rocketCamera(){F=640;const target=[p.x,p.y,p.z];if(!external){const eye=add(target,mul(p.forward,19));cam={x:eye[0],y:eye[1],z:eye[2],right:p.right,up:p.up,forward:p.forward};return}
 const a=(orbitYaw+35)*rad,e=orbitElev*rad;const pos=[p.x+Math.sin(a)*zoom*Math.cos(e),Math.max(4,p.y+zoom*Math.sin(e)),p.z-Math.cos(a)*zoom*Math.cos(e)];const look=unit(add(target,mul(pos,-1))),right=unit(cross([0,1,0],look));cam={x:pos[0],y:pos[1],z:pos[2],right,up:cross(look,right),forward:look}}
function paintRocketFaces(faces,transform){const sorted=faces.map(f=>{const v=f.v.map(transform);return {v,color:f.color,d:v.reduce((a,b)=>a+trans(b)[2],0)/v.length}}).sort((a,b)=>b.d-a.d);for(const f of sorted)poly(f.v,f.color)}
function drawLaunchComplex(){if(Math.hypot(p.x-PAD.x,p.z-PAD.z)>18000||p.y>40000)return;rect(PAD.x-65,PAD.z-65,130,130,'#777e82',.07);rect(PAD.x-12,PAD.z-12,24,24,'#303b44',.10);for(let i=0;i<10;i++){rect(PAD.x-55+i*11,PAD.z-57,5,4,'#e3c268',.12);rect(PAD.x-55+i*11,PAD.z+53,5,4,'#e3c268',.12)}paintRocketFaces(padFaces,v=>v);if(!rocket())paintRocketFaces(rocketFaces,([x,y,z])=>[PAD.x+x,21.12+z,PAD.z-y]);}
function drawRocket(){if(p.engine>.02&&!p.ground){const exhaust=[],len=8+18*p.engine+2*Math.sin(performance.now()*.04);tube(exhaust,[[0,0,-21-len,.02,.02],[0,0,-21-len*.6,1.25,1.25],[0,0,-21,1.5,1.5]],16,'rgba(255,151,48,.75)');tube(exhaust,[[0,0,-21-len*.65,.05,.05],[0,0,-21,1,1]],12,'rgba(184,220,255,.95)');paintRocketFaces(exhaust,modelWorld)}paintRocketFaces(rocketFaces,modelWorld)}
function drawSpace(){const f=clamp((p.y-30000)/70000,0,1);ctx.fillStyle='rgba(3,8,22,'+f+')';ctx.fillRect(0,0,W,H);for(let i=0;i<130;i++){const x=(Math.sin(i*23.4)*.5+.5)*W,y=(Math.cos(i*75.2)*.5+.5)*H;ctx.fillStyle='rgba(235,246,255,'+f*.8+')';ctx.fillRect(x,y,1.5,1.5)}}
function drawRocketHUD(){const altitude=Math.max(0,p.y-21.12);text('AURORA  /  '+(p.space?'SPACEFLIGHT':p.ground?'PAD':'ASCENT'),cx,42,19,'#bce7ff');text((altitude/1000).toFixed(2)+' KM',W-115,cy,22);text((p.v/1000).toFixed(2)+' KM/S',112,cy,22);text('FUEL '+Math.ceil(p.fuel*100)+'%',cx,H*.82,18);ctx.fillStyle='#293e50';ctx.fillRect(cx-105,H*.86,210,8);ctx.fillStyle='#92d4ef';ctx.fillRect(cx-105,H*.86,210*p.fuel,8);if(p.countdown>0)text('T−'+Math.ceil(p.countdown),cx,105,38,'#ffcc78');text('APOGEE '+(p.apogee/1000).toFixed(1)+' KM',cx,H*.93,13,'#b3c8d6')}
