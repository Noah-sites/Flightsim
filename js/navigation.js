'use strict';
// Separate chart canvas; does not replace flight view or pause flight.
let navOpen=false,navFollow=false,navScale=1,navTarget=null,navLast=-Infinity;
const navView={x:0,z:3000,range:22500},navMapCache={key:'',canvas:null},miniMapCache={key:'',canvas:null};
let miniOpen=false,miniRange=6000,miniLast=-Infinity;
function syncMinimap(){const visible=miniOpen&&!rocket();$('miniPanel').hidden=!visible;$('miniToggle').hidden=rocket();$('miniToggle').classList.toggle('active',visible);$('miniToggle').setAttribute('aria-pressed',String(visible));$('miniToggle').textContent=visible?'Minimap: On':'Minimap: Off'}
function toggleMinimap(){if(rocket())return;miniOpen=!miniOpen;try{localStorage.setItem('flightsim-minimap',String(miniOpen))}catch{}syncMinimap();miniLast=-Infinity;drawNavigation()}
function changeMiniRange(factor){miniRange=clamp(miniRange*factor,1500,24000);miniLast=-Infinity;drawNavigation()}
function navigationInfo(){
 if(!navTarget)return null;
 const dx=navTarget.x-p.x,dz=navTarget.z-p.z;
 const distance=Math.hypot(dx,dz),bearing=(Math.atan2(dx,dz)/rad+360)%360;
 return {distance,bearing,eta:Math.hypot(p.velocity[0],p.velocity[2])>5?distance/Math.hypot(p.velocity[0],p.velocity[2]):Infinity};
}
function setNavigationTarget(target){navTarget=target;if(p?.ap&&p.director.course==="route"&&!target)captureCourse();navLast=miniLast=-Infinity}
function toggleNavigation(){navOpen=!navOpen&&!rocket();$('navPanel').hidden=!navOpen;$('navToggle').classList.toggle('active',navOpen);navLast=-Infinity;drawNavigation()}
function syncNavigation(){if(rocket()){navOpen=false;$('navPanel').hidden=true}$('navToggle').hidden=rocket();$('airportSelect').disabled=rocket()||floatplane();syncMinimap()}
function navProjection(w,h,mini=false){
 const taxi=airportOpsGroundMap(),airport=taxi?p.airportOps.map.airport:null;
 const range=mini?(taxi?Math.min(miniRange,1700):miniRange):(taxi?2700:navView.range)/navScale;
 const follow=mini||navFollow,step=mini?Math.max(65,range/12):500;
 const ox=follow?Math.round(p.x/step)*step:taxi?airport.x+1250:navView.x;
 const oz=follow?Math.round(p.z/step)*step:taxi?airport.z+1280:navView.z,scale=Math.min(w,h)/(range*2);
 return {ox,oz,scale,point:(x,z)=>[w/2+(x-ox)*scale,h/2-(z-oz)*scale],world:(x,y)=>[ox+(x-w/2)/scale,oz-(y-h/2)/scale]};
}
function navBackground(w,h,t,mini=false){
 const cache=mini?miniMapCache:navMapCache,key=[w,h,t.ox,t.oz,t.scale].join(',');if(cache.key===key)return cache.canvas;
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),step=12;
 for(let x=0;x<w;x+=step)for(let y=0;y<h;y+=step){const [wx,wz]=t.world(x+step/2,y+step/2),alt=terrainHeight(wx,wz),m=metroProfile(wx,wz);g.fillStyle=metroBay(wx,wz)||terrainWater(wx,wz)?'#31566b':alt>1000?'#84918e':alt>400?'#677a69':m.urban>.25?'#68777d':'#455d4e';g.fillRect(x,y,step,step)}
 g.strokeStyle='#a5b5bd35';g.lineWidth=1;
 const interval=mini?(miniRange<=3000?1000:miniRange<=12000?2000:5000):5000;const [left,top]=t.world(0,0),[right,bottom]=t.world(w,h);
 for(let x=Math.ceil(left/interval)*interval;x<=right;x+=interval){const q=t.point(x,0)[0];g.beginPath();g.moveTo(q,0);g.lineTo(q,h);g.stroke()}
 for(let z=Math.ceil(bottom/interval)*interval;z<=top;z+=interval){const q=t.point(0,z)[1];g.beginPath();g.moveTo(0,q);g.lineTo(w,q);g.stroke()}
 cache.key=key;cache.canvas=c;return c;
}
function paintNavChart(c,mini=false){
 const g=c.getContext('2d'),w=c.width,h=c.height,t=navProjection(w,h,mini),point=t.point;
 g.drawImage(navBackground(w,h,t,mini),0,0);g.font=(mini?'13px':'12px')+' system-ui';g.textBaseline='middle';g.lineWidth=1.5;
 const label=(name,x,y,color)=>{g.fillStyle=color;g.fillText(name,x+8,y-7)};
 for(const l of landmarks){const [x,y]=point(l.x,l.z);g.fillStyle='#bcc8c5';g.fillRect(x-2,y-2,4,4);if(!mini&&navScale>1.3)label(l.name,x,y,'#c9d4d5')}
 g.strokeStyle='#bca489';g.lineWidth=1.1;
 for(const path of [eastboroughApproach,highridgeRoadPath,highridgeBenchPath]){
  g.beginPath();
  path.forEach(([x,z],i)=>i?g.lineTo(...point(x,z)):g.moveTo(...point(x,z)));
  g.stroke();
 }
 if(!mini&&navScale>1.3)label(highridgeRoadPlan.name,...point(9400,12000),'#d5c2a4');
 drawAirportDistrictChart(g,t);
 drawTerminalFrontageChart(g,t);
 for(const a of airports){
  const [x,y]=point(a.x,a.z);
  if(a.style){
   const path=(points,closed=false)=>{
    g.beginPath();
    for(const [i,[u,v]] of points.entries()){
     if(i)g.lineTo(...point(a.x+u,a.z+v));else g.moveTo(...point(a.x+u,a.z+v));
    }
    if(closed)g.closePath();
   };
   if(t.scale>.015){
    g.fillStyle='#7c847f';
    for(const piece of airportApronPieces(a)){path(piece,true);g.fill()}
    g.strokeStyle='#b6aa78';g.lineWidth=1;
    for(const route of airportTaxiRoutes(a)){path(taxiMarkingPath(route));g.stroke()}
    if(a.style==='jfk'){g.strokeStyle='#a6bccb';g.lineWidth=1.5;path(jfkAirTrainPath());g.stroke()}
    g.fillStyle='#c1c9c4';
    for(const part of airportBuildings(a)){
     if(part.radius<20||part.name==='Parked narrow-body aircraft')continue;
     path(part.footprint,true);g.fill();
    }
   }
  }
  g.strokeStyle='#fff4d0';g.lineWidth=2;
  for(const r of airportRunways(a)){
   const end=airportWorld(r,0,r.length),[u,v]=point(end[0],end[2]),[rx,ry]=point(r.x,r.z);
   g.beginPath();g.moveTo(rx,ry);g.lineTo(u,v);g.stroke();
  }
  g.fillStyle='#163444';g.fillRect(x-5,y-5,10,10);g.strokeRect(x-5,y-5,10,10);label(a.code,x,y,'#fff4d0');
 }
 drawAirportOpsChart(g,t);
 for(const s of ships){const q=shipPose(s),[x,y]=point(q.x,q.z);g.fillStyle='#76d3ef';g.fillRect(x-3,y-3,6,6);if(s===carrier)label('CV-01',x,y,'#8ce5ff')}
 const [px,py]=point(p.x,p.z);
 if(navTarget){const [x,y]=point(navTarget.x,navTarget.z);g.strokeStyle='#f0bb62';g.setLineDash([6,4]);g.beginPath();g.moveTo(px,py);g.lineTo(x,y);g.stroke();g.setLineDash([]);g.strokeRect(x-5,y-5,10,10);label(navTarget.name,x,y,'#ffe0a4')}
 g.save();g.translate(px,py);g.rotate(p.hd*rad);g.fillStyle='#c8fff2';g.beginPath();g.moveTo(0,-10);g.lineTo(7,8);g.lineTo(0,4);g.lineTo(-7,8);g.closePath();g.fill();g.restore();
 g.fillStyle='#e2ecef';g.fillText('N ↑',10,13);const km=airportOpsGroundMap()?1:mini?(miniRange<=3000?1:miniRange<=12000?2:5):5;g.fillText(km+' km',10,h-18);g.fillRect(10,h-8,km*1000*t.scale,2);
 if(mini)return;
 const d=navigationInfo();$('navReadout').textContent=airportOpsGroundMap()&&p.airportOps.route?'Taxi route · '+p.airportOps.route.goal:d?navTarget.name+' · BRG '+String(Math.round(d.bearing)%360).padStart(3,'0')+'° · '+(d.distance/1852).toFixed(1)+' NM · '+(Number.isFinite(d.eta)?Math.ceil(d.eta/60)+' min':'—'):'Tap the map or select an airport to set a waypoint.';
}
function drawNavigation(){
 if(rocket())return;const now=performance.now();
 if(navOpen&&now-navLast>=180){navLast=now;paintNavChart($('navCanvas'))}
 if(miniOpen&&now-miniLast>=200){miniLast=now;paintNavChart($('miniCanvas'),true)}
}
function navClick(e,mini=false){
 const c=$(mini?'miniCanvas':'navCanvas'),r=c.getBoundingClientRect(),sx=(e.clientX-r.left)*c.width/r.width,sy=(e.clientY-r.top)*c.height/r.height,t=navProjection(c.width,c.height,mini),[x,z]=t.world(sx,sy);
 const a=airports.find(a=>Math.hypot(a.x-x,a.z-z)*t.scale<14);
 setNavigationTarget(a?{name:a.code,x:a.x,z:a.z}:{name:'Waypoint',x,z});drawNavigation();
}
function initNavigation(){
 $('navToggle').onclick=toggleNavigation;
 $('navZoomIn').onclick=()=>{navScale=clamp(navScale*1.5,.65,5);navLast=-Infinity;drawNavigation()};
 $('navZoomOut').onclick=()=>{navScale=clamp(navScale/1.5,.65,5);navLast=-Infinity;drawNavigation()};
 $('navFollow').onclick=()=>{navFollow=!navFollow;$('navFollow').classList.toggle('active',navFollow);navLast=-Infinity;drawNavigation()};
 $('navClear').onclick=()=>{setNavigationTarget(null);$('navDestination').value='';drawNavigation()};
 $('navDestination').onchange=e=>{const a=airports.find(a=>a.id===e.target.value);setNavigationTarget(a?{name:a.code,x:a.x,z:a.z}:null);drawNavigation()};
 $('navCanvas').addEventListener('click',e=>navClick(e));
 $('miniCanvas').addEventListener('click',e=>navClick(e,true));$('miniToggle').onclick=toggleMinimap;
 $('miniIn').onclick=()=>changeMiniRange(.5);$('miniOut').onclick=()=>changeMiniRange(2);
 try{miniOpen=localStorage.getItem('flightsim-minimap')==='true'}catch{}syncMinimap();
}

