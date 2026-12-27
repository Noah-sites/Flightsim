'use strict';
// Fictional civilian arcade spaceflight; vehicle parameters are game-balanced.
const PAD={x:700,z:-900},RE=6371000,MU=9.81*RE*RE,earth=[PAD.x,-RE,PAD.z];
const stages=[{name:'LIFTOFF',l:48,r:9,burn:42,a:29},{name:'ASCENT',l:38,r:9,burn:48,a:40},{name:'UPPER ASCENT',l:29,r:6.5,burn:48,a:46},{name:'TRANSFER',l:21,r:5,burn:44,a:52},{name:'ORBITER',l:17,r:3.5,burn:52,a:54}];
const totalHeight=stages.reduce((a,s)=>a+s.l,0),padFaces=[],segments=[],bounds=[];
let z0=0;
// SLS-inspired, deliberately oversized five-stage fictional vehicle.
const panelTone=(i,base)=>{const f=.82+.18*Math.max(0,Math.cos((i-5)*Math.PI/12));return '#'+base.map(n=>Math.round(n*f).toString(16).padStart(2,'0')).join('')};
const rocketBand=(mesh,x,y,z,r,h,col)=>tube(mesh,[[x,y,z,r,r],[x,y,z+h,r,r]],24,col);
for(let i=0;i<5;i++){
 const s=stages[i],b=z0,t=b+s.l,r=s.r,n=i===4?.06:stages[i+1].r,mesh=[];z0=t;bounds.push([b,t]);
 if(i===4){
  // Orion-like capsule, service module and slim launch escape tower.
  tube(mesh,[[0,0,b,r*.84,r*.84],[0,0,b+2,r,r],[0,0,b+5,r,r],[0,0,b+9,r*.43,r*.43],[0,0,b+10,r*.23,r*.23],[0,0,t-2,r*.18,r*.18],[0,0,t,.06,.06]],24,(j,k)=>j===0?'#7d8a94':j===1?'#e0e5e9':panelTone(k,[246,245,238]));
  rocketBand(mesh,0,0,b+4.6,r*1.006,.4,'#293440');
  rocketBand(mesh,0,0,b+10,r*.24,.5,'#404950');
 }else{
  const rings=[[0,0,b,r*.77,r*.77],[0,0,b+2,r,r],[0,0,b+5,r,r],[0,0,t-5,r,r],[0,0,t,n,n]];
  // Two lower gameplay stages form a continuous orange SLS-style core.
  tube(mesh,rings,32,(j,k)=>i<2?(i===0&&j<2?panelTone(k,[215,217,214]):panelTone(k,[216,126,53])):(j===0?'#89959e':j===1?'#c9cfd0':panelTone(k,[241,240,232])));
  for(const z of i<2?[b+5.1,b+s.l*.32,b+s.l*.65,t-5.7]:[b+5.2,t-5.7]){
   rocketBand(mesh,0,0,z,r*1.008,.25,i<2?'#a75e31':'#aab2b4');
  }
  if(i===2){rocketBand(mesh,0,0,b+5.6,r*1.009,1.1,'#26313b');rocketBand(mesh,0,0,t-7,r*1.009,.8,'#26313b')}
 }
 disc(mesh,0,0,b,r*.77,r*.77,'#24323b',24);disc(mesh,0,0,t,n,n,'#a1acb4',24);
 const count=i===0?4:i===1?3:1;
 for(let k=0;k<count;k++){const a=k*2*Math.PI/count+Math.PI/4,o=count===1?0:r*.46,x=o*Math.cos(a),y=o*Math.sin(a),rr=r*(count===1?.42:.23);
  tube(mesh,[[x,y,b-1.1,rr,rr],[x,y,b+.2,rr*.84,rr*.84],[x,y,b+1.5,rr*.52,rr*.52]],16,(j,i)=>i%4===0?'#8d999e':'#59666e');disc(mesh,x,y,b-1.1,rr*.85,rr*.85,'#19232c',16)}
 segments.push(mesh)
}
// 92 m tall five-segment white solid boosters, with dark joints and conical caps.
const sideBoosters=[-1,1].map(sign=>{const mesh=[],x=sign*13.6,r=4.6;
 tube(mesh,[[x,0,0,r*.76,r*.76],[x,0,3,r,r],[x,0,7,r,r],[x,0,80,r,r],[x,0,84,r*.92,r*.92],[x,0,92,.08,.08]],32,(j,k)=>j===0?'#697781':j===1?'#aab3b6':panelTone(k,[245,244,237]));
 for(const z of [7,22,37,52,67,80])rocketBand(mesh,x,0,z,r*1.009,z===7||z===80?1.4:.42,z===7||z===80?'#303b44':'#9ba2a3');
 disc(mesh,x,0,0,r*.76,r*.76,'#24323b',24);
 tube(mesh,[[x,0,-1.1,2.6,2.6],[x,0,1,2,2]],16,'#697d8b');disc(mesh,x,0,-1.1,2.3,2.3,'#142733',16);
 for(const z of [12,72])slab(mesh,[[sign*8,0,z-1],[sign*13.6,0,z-1],[sign*13.6,0,z+1],[sign*8,0,z+1]],1.2,'#627785','#536675','#485d6b');
 return {mesh,sign};
});
const centers=bounds.map(([b])=>(b+totalHeight)/2),rocketMeshes=bounds.map((_,i)=>segments.slice(i).flat().concat(i===0?sideBoosters.flatMap(b=>b.mesh):[]).map(f=>({...f,v:f.v.map(([x,y,z])=>[x,y,z-centers[i]])}))),rocketFaces=rocketMeshes[0];
function padBox(x,z,w,d,h,col){const v=[[x,0,z],[x+w,0,z],[x+w,0,z+d],[x,0,z+d],[x,h,z],[x+w,h,z],[x+w,h,z+d],[x,h,z+d]];for(const ids of [[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0],[4,7,6,5]])face(padFaces,ids.map(i=>v[i]),col)}
// Launch pad on level ground; tower is off to the side, outside launch path.
padBox(PAD.x+41,PAD.z-8,10,16,170,'#a4b0b8');padBox(PAD.x+32,PAD.z-3,8,6,100,'#82919d');padBox(PAD.x-43,PAD.z+20,18,14,7,'#b2bbc1');
for(let i=trees.length-1;i>=0;i--)if(Math.hypot(trees[i].x-PAD.x,trees[i].z-PAD.z)<125)trees.splice(i,1);
for(let i=buildings.length-1;i>=0;i--){const b=buildings[i];if(b.x<PAD.x+125&&b.x+b.w>PAD.x-125&&b.z<PAD.z+125&&b.z+b.d>PAD.z-125)buildings.splice(i,1)}

const position=()=>[p.x,p.y,p.z],radial=()=>add(position(),mul(earth,-1)),rocketAltitude=()=>Math.hypot(...radial())-RE,rocketHalf=()=>totalHeight-centers[p.stage];
function gravityRocket(pos){const r=add(pos,mul(earth,-1)),d=Math.max(RE*.9,Math.hypot(...r));return mul(r,-MU/d**3)}
function orbitData(){const r=radial(),v=p.velocity,h=cross(r,v),h2=dot(h,h),energy=dot(v,v)/2-MU/Math.hypot(...r),e=Math.sqrt(Math.max(0,1+2*energy*h2/MU**2)),peri=h2/(MU*(1+e))-RE,apo=energy<0?-MU/(2*energy)*(1+e)-RE:Infinity;return {peri,apo,vr:dot(v,unit(r)),orbit:peri>=100000&&energy<0,escape:energy>=0}}
function resetRocket(){resetOrbitMap();recenter();mode='launch';paused=false;neutral();controls.pitch=controls.roll=controls.yaw=0;p={x:PAD.x,y:centers[0]+1.15,z:PAD.z,v:0,vy:0,velocity:[0,0,0],hd:0,pitch:90,roll:0,th:0,engine:0,gear:false,ground:true,ended:false,ap:false,ab:false,g:0,flaps:0,fuel:1,ignited:false,countdown:0,elapsed:0,space:false,apogee:0,stage:0,autoStage:true,warp:1,actualWarp:1,angular:[0,0,0],debris:[]};orient(0,90);$('throttle').value=0;$('pause').textContent='Ⅱ';$('flightmode').textContent='AURORA V · LAUNCH PAD';msg('Aurora V ready. Press '+boundKey('launch')+' to launch, '+boundKey('stage')+' to separate, or '+boundKey('warp')+' to change time warp.');syncRocket()}
function igniteRocket(){if(paused||p.ended)return;if(p.ground){if(p.ignited){p.ignited=false;p.countdown=0;p.th=0;$('throttle').value=0;msg('Launch aborted.');return}p.ignited=true;p.countdown=3;p.th=1;$('throttle').value=100;msg('Launch countdown started.');return}if(p.fuel>0){p.ignited=!p.ignited;msg(p.ignited?'Engine restarted.':'Engine cutoff. Coasting.')}else msg('Stage empty. Separate or coast.')}
function separateRocket(){if(!rocket()||p.ground||p.ended||paused||p.stage>=4)return;const k=p.stage,was=p.ignited;const detached=[{mesh:segments[k],kick:[0,0,0]},...(k===0?sideBoosters.map(b=>({mesh:b.mesh,kick:mul(p.right,b.sign*12)})):[])];for(const part of detached)p.debris.push({stage:k,mesh:part.mesh,pos:position(),velocity:add(add(p.velocity,mul(p.forward,-6)),part.kick),right:p.right.slice(),up:p.up.slice(),forward:p.forward.slice(),age:0});[p.x,p.y,p.z]=add(position(),mul(p.forward,centers[k+1]-centers[k]));p.stage++;p.fuel=1;p.engine=0;p.ignited=was||p.autoStage;zoom=clamp(zoom*rocketHalf()/(totalHeight-centers[k]),profile().near,profile().far);msg((k===0?'First stage and both side boosters separated. ':'Stage '+(k+1)+' separated. ')+'Stage '+(p.stage+1)+' · '+stages[p.stage].name)}
function cycleRocketWarp(){if(rocket()&&!p.ground){p.warp=({1:5,5:20,20:1})[p.warp];msg('Requested time warp '+p.warp+'× (restricted in atmosphere and under thrust).')}}
function toggleRocketAuto(){if(rocket()){p.autoStage=!p.autoStage;syncRocket()}}
const orbitKm=n=>Number.isFinite(n)?Math.round(n/1000)+' KM':'ESCAPE';
function syncRocket(){
 syncDesk();syncNaval();syncNavigation();updateThrottleDisplay();syncFlightHud();
 for(const id of ['gear','flaps','brake','autopilot','spoilers','reverse','afterburner','stallread','trimread','approach','freeflight'])$(id).hidden=true;
 for(const id of ['stage','warp','autostage','yawControls','orbitread','launch','fuelread','gread','mapToggle'])$(id).hidden=false;
 $('departure').textContent='Launch pad';$('departure').classList.add('active');$('fuelread').textContent='S'+(p.stage+1)+' FUEL '+Math.ceil(p.fuel*100)+'%';$('gread').textContent=p.g.toFixed(1)+' G';$('powerlabel').textContent=Math.round(p.th*100)+'%';$('engineread').textContent='ENGINE '+Math.round(p.engine*100)+'%';$('launch').textContent=p.countdown>0?'ABORT T−'+Math.ceil(p.countdown):p.ground?'IGNITE / LAUNCH':p.ignited?'ENGINE CUTOFF':'RESTART ENGINE';
 $('stage').textContent=p.stage===4?'FINAL STAGE':'SEPARATE S'+(p.stage+1);$('stage').disabled=p.ground||p.stage===4||p.ended;$('warp').disabled=p.ground;$('warp').textContent='WARP '+p.actualWarp+'×'+(p.warp!==p.actualWarp?' / '+p.warp+'×':'');$('autostage').textContent='AUTO STAGE '+(p.autoStage?'ON':'OFF');$('autostage').classList.toggle('active',p.autoStage);
 const o=orbitData();$('speed').textContent=Math.round(p.v*KT);$('altitude').textContent=Math.round(Math.max(0,p.ground?0:rocketAltitude())*3.28084).toLocaleString();$('heading').textContent=String(Math.round(p.hd)||360).padStart(3,'0');$('vs').textContent=Math.round(o.vr*196.85).toLocaleString();$('tasread').textContent=(p.v/1000).toFixed(2)+' KM/S · T+'+Math.floor(p.elapsed)+' S';$('orbitread').textContent='AP '+orbitKm(o.apo)+' · PE '+orbitKm(o.peri);$('inputread').textContent=padConnected?'GAMEPAD CONNECTED':[boundKey('launch')+' IGNITION',boundKey('stage')+' STAGE',boundKey('warp')+' WARP',boundKey('mapToggle')+' MAP'].join(' · ')
}
function updateRocket(dt,gp){
 if(paused||p.ended)return;gp=gp||gamepad();const power=strongest(axis('throttleUp','throttleDown'),gp.throttle);if(power){p.th=clamp(p.th+power*dt*.3,0,1);$('throttle').value=p.th*100}
 if(p.ground){if(!p.ignited)return;p.countdown=Math.max(0,p.countdown-dt);if(p.countdown>0)return;if(p.th<.4)return;p.ground=false;p.engine=p.th;msg('Liftoff! Tilt gently toward the horizon as you climb.')}
 const h=rocketAltitude();p.actualWarp=h<30000?1:h<100000||p.ignited?Math.min(5,p.warp):p.warp;
 const pc=clamp(strongest(axis('pitchUp','pitchDown')+axis('up','down'),mouseMode?mouseY:0,gp.pitch)*settings.pitch,-1,1),rc=clamp(strongest(axis('rollRight','rollLeft')+axis('right','left'),mouseMode?mouseX:0,gp.roll)*settings.roll,-1,1),yc=clamp(strongest(axis('yawRight','yawLeft'),gp.yaw)*settings.yaw,-1,1);
 const rates=[pc*12,rc*25,yc*12];p.angular=p.angular.map((v,i)=>mix(v,rates[i]*(1+.2*p.stage),1-Math.exp(-dt*6)));rotateLocal(p.angular[0]*dt,p.angular[1]*dt,p.angular[2]*dt);
 const total=dt*p.actualWarp,n=Math.max(1,Math.ceil(total/.04));for(let i=0;i<n&&!p.ended;i++)rocketSubstep(total/n)
}
function rocketSubstep(dt){
 p.elapsed+=dt;const s=stages[p.stage],h=rocketAltitude(),density=h>=100000?0:Math.exp(-Math.max(0,h)/8500);p.engine=mix(p.engine,p.ignited&&p.fuel>0?p.th:0,1-Math.exp(-dt*3));const burn=Math.min(p.fuel,p.engine*dt/s.burn),power=burn*s.burn/dt;p.fuel=Math.max(0,p.fuel-burn);
 const thrust=(s.a+(p.stage===0?5:0))*power*(1+.2*(1-p.fuel)),drag=.000012*density*Math.hypot(...p.velocity),nongrav=add(mul(p.forward,thrust),mul(p.velocity,-drag));
 p.velocity=add(p.velocity,mul(add(gravityRocket(position()),nongrav),dt));[p.x,p.y,p.z]=add(position(),mul(p.velocity,dt));p.v=Math.hypot(...p.velocity);p.vy=dot(p.velocity,unit(radial()));p.g=Math.hypot(...nongrav)/9.81;p.apogee=Math.max(p.apogee,rocketAltitude());
 if(p.fuel<=1e-8){p.fuel=0;if(p.stage<4&&p.autoStage&&p.ignited)separateRocket();else if(p.ignited){p.ignited=false;msg(p.stage===4?'Final stage depleted. Coasting.':'Stage depleted. Press J to separate.')}}
 for(const d of p.debris){d.age+=dt;d.velocity=add(d.velocity,mul(gravityRocket(d.pos),dt));d.pos=add(d.pos,mul(d.velocity,dt))}p.debris=p.debris.filter(d=>d.age<180&&Math.hypot(...add(d.pos,mul(earth,-1)))>RE&&Math.hypot(...add(d.pos,mul(position(),-1)))<15000);
 const nh=rocketAltitude(),o=orbitData();if(nh>=100000&&!p.space){p.space=true;msg('SPACE REACHED — 100 km. Thrust changes velocity; steering alone does not. Aim along the horizon for orbit.')}if(nh<100000&&p.space&&o.vr<0){p.space=false;msg('Atmospheric re-entry. Drag increases.')}
 $('flightmode').textContent='AURORA V · '+(o.escape?'ESCAPE TRAJECTORY':o.orbit?'ORBIT':p.space?'SPACEFLIGHT':o.vr<0?'DESCENT':'ASCENT');
 const c=dot(p.forward,unit(radial())),support=rocketHalf()*Math.abs(c)+(p.stage===0?18.2:stages[p.stage].r)*Math.sqrt(Math.max(0,1-c*c))+1;if(nh<support&&o.vr<0){p.engine=0;p.ignited=false;p.th=0;finish('Collision — planetary surface. Restart with Enter.')}
}
function rocketCamera(){F=640;const target=position(),up=unit(radial());if(!external){const eye=add(target,mul(p.forward,rocketHalf()+2));cam={x:eye[0],y:eye[1],z:eye[2],right:p.right,up:p.up,forward:p.forward};return}let north=unit(cross([1,0,0],up));if(Math.hypot(...north)<.01)north=unit(cross([0,0,1],up));const east=unit(cross(up,north)),a=(orbitYaw+35)*rad,e=orbitElev*rad,pos=add(target,add(mul(add(mul(east,Math.sin(a)),mul(north,-Math.cos(a))),zoom*Math.cos(e)),mul(up,zoom*Math.sin(e)))),look=unit(add(target,mul(pos,-1))),right=unit(cross(up,look));cam={x:pos[0],y:pos[1],z:pos[2],right,up:cross(look,right),forward:look}}
function paintRocketFaces(faces,transform){for(const f of faces)poly(f.v.map(transform),f.color)}
function drawLaunchComplex(){if(Math.hypot(p.x-PAD.x,p.z-PAD.z)>18000||p.y>40000)return;rect(PAD.x-85,PAD.z-85,170,170,'#777e82',.07);rect(PAD.x-15,PAD.z-15,30,30,'#303b44',.10);paintRocketFaces(padFaces,v=>v);if(!rocket())paintRocketFaces(rocketFaces,([x,y,z])=>[PAD.x+x,centers[0]+1.15+z,PAD.z-y])}
function drawRocket(){for(const d of p.debris)paintRocketFaces(d.mesh||segments[d.stage],([x,y,z])=>add(d.pos,add(add(mul(d.right,x),mul(d.up,y)),mul(d.forward,z-centers[d.stage]))));if(p.engine>.02&&!p.ground){const e=[],tail=-rocketHalf()-1,r=stages[p.stage].r,len=(10+25*p.engine)*(1+Math.min(2,Math.max(0,rocketAltitude())/45000));for(let k=0;k<(p.stage===0?4:1);k++){const a=k*Math.PI/2+Math.PI/4,o=p.stage===0?r*.46:0,x=o*Math.cos(a),y=o*Math.sin(a),w=p.stage===0?r*.22:r*.48;tube(e,[[x,y,tail-len,.03,.03],[x,y,tail-len*.55,w*.85,w*.85],[x,y,tail,w,w]],12,'rgba(255,151,48,.72)');tube(e,[[x,y,tail-len*.6,.03,.03],[x,y,tail,w*.65,w*.65]],10,'rgba(184,220,255,.95)')}if(p.stage===0)for(const b of sideBoosters){const x=b.sign*13.6;tube(e,[[x,0,tail-len*.85,.04,.04],[x,0,tail-len*.45,2.2,2.2],[x,0,tail,2.5,2.5]],14,'rgba(255,165,65,.78)');tube(e,[[x,0,tail-len*.45,.05,.05],[x,0,tail,1.55,1.55]],12,'rgba(210,230,255,.92)')}paintRocketFaces(e,modelWorld)}paintRocketFaces(rocketMeshes[p.stage],modelWorld)}
// Ray/sphere intersection renders Earth's actual curved limb from any orientation.
function earthDisk(radius,color){const c=add(earth,mul([cam.x,cam.y,cam.z],-1)),k=dot(c,c)-radius*radius,cr=dot(c,cam.right),cu=dot(c,cam.up),cf=dot(c,cam.forward),lo=-cx/F,hi=(W-cx)/F;ctx.fillStyle=color;ctx.beginPath();if(k<=0){ctx.rect(0,0,W,H);ctx.fill();return}for(let y=0;y<H;y+=2){const t=(cy-y-1)/F,b=cf+cu*t,A=cr*cr-k,B=2*cr*b,C=b*b-k*(1+t*t),d=B*B-4*A*C,pts=[lo,hi];if(Math.abs(A)<1e-8){if(Math.abs(B)>1e-8)pts.push(-C/B)}else if(d>=0){pts.push((-B-Math.sqrt(d))/(2*A),(-B+Math.sqrt(d))/(2*A))}const sorted=pts.filter(x=>x>=lo&&x<=hi).sort((a,b)=>a-b);for(let i=1;i<sorted.length;i++){const l=sorted[i-1],r=sorted[i],s=(l+r)/2;if(b+cr*s>0&&A*s*s+B*s+C>=0)ctx.rect(cx+F*l,y,F*(r-l),2.1)}}ctx.fill()}
// Local equirectangular Earth and cloud maps, bundled with the game.
// Source: three.js r160 examples/textures/planets. Canvas raycasts the curved globe.
const planetTexture={land:null,cloud:null},planetBuffer=document.createElement('canvas'),planetCtx=planetBuffer.getContext('2d');
let planetPixels=null,planetLoading=false;
function loadPlanetTexture(){
 if(planetLoading)return;planetLoading=true;
 for(const [key,path] of [['land','assets/earth.jpg'],['cloud','assets/earth-clouds.png']]){
  const img=new Image();img.onload=()=>{try{const cv=document.createElement('canvas');cv.width=img.naturalWidth;cv.height=img.naturalHeight;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);planetTexture[key]={w:cv.width,h:cv.height,p:g.getImageData(0,0,cv.width,cv.height).data}}catch(err){console.warn('Earth texture unavailable',err)}};img.src=path;
 }
}
const planetLat=28*Math.PI/180,planetLon=-82.5*Math.PI/180,planetSin=Math.sin(planetLat),planetCos=Math.cos(planetLat);
function planetColor(x,y,z,limb,out,i){
 const land=planetTexture.land;
 // Local up is Florida; +x is east, +z is north. Sample a fixed geographic globe.
 const lat=Math.asin(Math.max(-1,Math.min(1,y*planetSin+z*planetCos)));
 const lon=Math.atan2(x,y*planetCos-z*planetSin)+planetLon;
 const u=((lon/(2*Math.PI)+.5)%1+1)%1,v=Math.max(0,Math.min(.999999,.5-lat/Math.PI));
 const ix=Math.min(land.w-1,Math.floor(u*land.w)),iy=Math.min(land.h-1,Math.floor(v*land.h)),k=4*(iy*land.w+ix);
 let r=land.p[k],g=land.p[k+1],b=land.p[k+2];
 const clouds=planetTexture.cloud;
 if(clouds){const ci=4*(Math.floor(v*clouds.h)*clouds.w+Math.floor(u*clouds.w));const a=clouds.p[ci]/255*clouds.p[ci+3]/255*.72;r+=(240-r)*a;g+=(246-g)*a;b+=(255-b)*a}
 const light=.55+.45*Math.max(0,x*.30+y*.91+z*.28),haze=(1-Math.max(0,Math.min(1,limb)))**3*.42;
 out[i]=r*light*(1-haze)+86*haze;out[i+1]=g*light*(1-haze)+151*haze;out[i+2]=b*light*(1-haze)+219*haze;out[i+3]=255;
}
function planetRaster(sample){
 loadPlanetTexture();if(!planetTexture.land)return;
 const w=Math.min(360,Math.max(100,Math.round(W/3))),h=Math.max(1,Math.round(w*H/W));
 if(planetBuffer.width!==w||planetBuffer.height!==h||!planetPixels){planetBuffer.width=w;planetBuffer.height=h;planetPixels=planetCtx.createImageData(w,h)}
 const data=planetPixels.data;data.fill(0);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)sample((i+.5)*W/w,(j+.5)*H/h,data,4*(j*w+i));
 planetCtx.putImageData(planetPixels,0,0);ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(planetBuffer,0,0,W,H);ctx.restore();
}
function drawEarthTexture(){
 const ox=cam.x-earth[0],oy=cam.y-earth[1],oz=cam.z-earth[2],k=ox*ox+oy*oy+oz*oz-RE*RE;if(k<=0)return;
 const [rx,ry,rz]=cam.right,[ux,uy,uz]=cam.up,[fx,fy,fz]=cam.forward;
 planetRaster((sx,sy,data,i)=>{
  const a=(sx-cx)/F,b=(cy-sy)/F,dx=fx+rx*a+ux*b,dy=fy+ry*a+uy*b,dz=fz+rz*a+uz*b;
  const A=dx*dx+dy*dy+dz*dz,B=ox*dx+oy*dy+oz*dz,D=B*B-A*k;if(B>=0||D<0)return;
  const root=Math.sqrt(D),t=k/(-B+root),x=(ox+t*dx)/RE,y=(oy+t*dy)/RE,z=(oz+t*dz)/RE;
  planetColor(x,y,z,root/(RE*Math.sqrt(A)),data,i);
 });
}
function drawMapEarthTexture(origin,radius,up,right){
 const normal=unit(cross(right,up));
 planetRaster((sx,sy,data,i)=>{
  const a=(sx-origin[0])/radius,b=(origin[1]-sy)/radius,q=1-a*a-b*b;if(q<0)return;
  const d=Math.sqrt(q),x=right[0]*a+up[0]*b+normal[0]*d,y=right[1]*a+up[1]*b+normal[1]*d,z=right[2]*a+up[2]*b+normal[2]*d;
  planetColor(x,y,z,d,data,i);
 });
}
const rocketStars=Array.from({length:350},(_,i)=>{const y=1-2*(i+.5)/350,a=i*2.39996323,r=Math.sqrt(1-y*y);return [r*Math.cos(a),y,r*Math.sin(a)]});
function drawSpace(){const f=clamp((rocketAltitude()-30000)/65000,0,1),sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#030715');sky.addColorStop(1,'rgb('+Math.round(22*(1-f))+','+Math.round(64*(1-f))+','+Math.round(113*(1-f))+')');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);ctx.fillStyle='rgba(240,246,255,'+f*.85+')';for(const s of rocketStars){const z=dot(s,cam.forward);if(z<.15)continue;const x=cx+F*dot(s,cam.right)/z,y=cy-F*dot(s,cam.up)/z;if(x>=0&&x<W&&y>=0&&y<H)ctx.fillRect(x,y,1.5,1.5)}earthDisk(RE+11000,'#70bce5');const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#286aa0');g.addColorStop(.55,'#194a81');g.addColorStop(1,'#102b54');earthDisk(RE,g);drawEarthTexture()}
// Velocity directions are inertial, independent of the rocket's attitude.
const navColors={pro:'#aaff98',retro:'#ffb178'};
function navSymbol(x,y,retro,color,r=8){
 ctx.save();ctx.strokeStyle=color;ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.stroke();
 if(retro){line(x-r*.48,y-r*.48,x+r*.48,y+r*.48,color,1.7);line(x-r*.48,y+r*.48,x+r*.48,y-r*.48,color,1.7);
 for(const a of [Math.PI/4,3*Math.PI/4,5*Math.PI/4,7*Math.PI/4])line(x+r*Math.cos(a),y+r*Math.sin(a),x+(r+5)*Math.cos(a),y+(r+5)*Math.sin(a),color,1.6)}
 else{for(const a of [0,2*Math.PI/3,4*Math.PI/3])line(x+r*Math.cos(a),y+r*Math.sin(a),x+(r+7)*Math.cos(a),y+(r+7)*Math.sin(a),color,1.8);ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,1.6,0,2*Math.PI);ctx.fill()}
 ctx.restore();
}
function drawVelocityMarkers(){
 if(p.v<1)return;
 const pro=unit(p.velocity);
 // Project the two antipodal velocity directions into the camera. A marker
 // behind the camera is never drawn as though it were in front.
 for(const retro of [false,true]){
  const dir=retro?mul(pro,-1):pro,color=retro?navColors.retro:navColors.pro,label=retro?'RETROGRADE':'PROGRADE';
  const vx=dot(dir,cam.right),vy=dot(dir,cam.up),vz=dot(dir,cam.forward);
  const x=cx+F*vx/Math.max(.00001,vz),y=cy-F*vy/Math.max(.00001,vz);
  if(vz>.05&&x>=26&&x<=W-26&&y>=112&&y<=H*.74){
   navSymbol(x,y,retro,color);text(label,x,y+26,11,color);
  }else{
   // Edge cue points toward the off-screen direction; BEHIND distinguishes
   // the far hemisphere. Exact antipodal alignment gets a vertical fallback.
   const dx=Math.hypot(vx,vy)>.0001?vx:0,dy=Math.hypot(vx,vy)>.0001?-vy:(retro?1:-1);
   const k=Math.min((W*.36)/Math.max(1e-8,Math.abs(dx)),(dy<0?cy-112:H*.73-cy)/Math.max(1e-8,Math.abs(dy)));
   const px=cx+dx*k,py=cy+dy*k;
   navSymbol(px,py,retro,color,6);text(label+(vz<=0?' · BEHIND':''),px,py+(dy<0?18:-15),11,color);
  }
 }
 // Show both angles from the spacecraft nose even in external camera view.
 const angle=Math.acos(clamp(dot(pro,p.forward),-1,1))/rad;
 ctx.save();ctx.fillStyle='#091726c9';ctx.fillRect(14,H*.60,166,58);
 navSymbol(30,H*.60+16,false,navColors.pro,5);text('PRO '+Math.round(angle)+'°',45,H*.60+20,12,navColors.pro,'left');
 navSymbol(30,H*.60+40,true,navColors.retro,5);text('RET '+Math.round(180-angle)+'°',45,H*.60+44,12,navColors.retro,'left');ctx.restore();
}
function drawRocketHUD(){const h=Math.max(0,rocketAltitude()),o=orbitData();text('AURORA V / '+(p.ground?'PAD':o.orbit?'ORBIT':p.space?'SPACEFLIGHT':'ASCENT'),cx,36,19,'#c8edff');text('STAGE '+(p.stage+1)+' / 5 · '+stages[p.stage].name,cx,61,14);text('PITCH '+Math.round(p.pitch)+'° · ROLL '+Math.round(p.roll)+'° · HDG '+Math.round(p.hd)+'°',cx,84,13);text((h/1000).toFixed(2)+' KM',W-115,cy,22);text((p.v/1000).toFixed(2)+' KM/S',112,cy,22);drawVelocityMarkers();if(p.countdown>0)text('T−'+Math.ceil(p.countdown),cx,128,38,'#ffcc78');for(let i=0;i<5;i++){const x=cx-155+i*63;ctx.fillStyle='#26394c';ctx.fillRect(x,H*.80,56,11);ctx.fillStyle=i<p.stage?'#53616e':i===p.stage?'#8fe4ff':'#718ca2';ctx.fillRect(x,H*.80,56*(i===p.stage?p.fuel:1),11);text('S'+(i+1),x+28,H*.80-5,11)}text('FUEL '+Math.ceil(p.fuel*100)+'% · '+p.actualWarp+'× · '+p.g.toFixed(1)+' G',cx,H*.86,15);text('AP '+orbitKm(o.apo)+'   PE '+orbitKm(o.peri)+'   MAX '+orbitKm(p.apogee),cx,H*.92,13,'#c8e1ee')}
