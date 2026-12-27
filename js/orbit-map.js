'use strict';
// Live two-body coast prediction in the instantaneous orbital plane.
// Does not include future burns or atmospheric drag.
function predictOrbit(R,vr,vt,mu,surface,maxRadius){
 const h=R*vt,q=h*h/mu,ex=q/R-1,ey=-vr*h/mu,e=Math.hypot(ex,ey),energy=(vr*vr+vt*vt)/2-mu/R;
 const apo=energy<0?-mu/(2*energy)*(1+e):Infinity,peri=q/(1+e),pts=[[0,R]],marks=[];
 let impact=false,limited=false;
 if(vt<0.01){if(vr>0){const top=Math.min(apo,maxRadius);pts.push([0,top]);if(Number.isFinite(apo)&&apo<=maxRadius){marks.push({type:"AP",xy:[0,apo],alt:apo-surface});pts.push([0,surface]);impact=true}else limited=true}else{pts.push([0,surface]);impact=true}return {pts,marks,impact,limited,apo,peri,energy,e}}
 const rAt=t=>{const d=1+ex*Math.cos(t)+ey*Math.sin(t);return d>0?q/d:Infinity};
 const xy=(r,t)=>[r*Math.sin(t),r*Math.cos(t)];
 let last=0;
 for(let i=1;i<=720;i++){
  const t=i*Math.PI/360,r=rAt(t);
  if(r<surface||r>maxRadius||!Number.isFinite(r)){
   const hit=r<surface,limit=hit?surface:maxRadius;
   let lo=last,hi=t;for(let j=0;j<32;j++){const m=(lo+hi)/2,rm=rAt(m);if(hit?rm<surface:rm>maxRadius)hi=m;else lo=m}
   pts.push(xy(limit,(lo+hi)/2));impact=hit;limited=!hit;last=(lo+hi)/2;break;
  }
  pts.push(xy(r,t));last=t;
 }
 if(e>1e-5){
  const wrap=t=>(t+2*Math.PI)%(2*Math.PI),thetaPe=wrap(Math.atan2(ey,ex)),thetaAp=wrap(thetaPe+Math.PI);
  if(thetaAp<=last+1e-6&&Number.isFinite(apo)&&apo>=surface&&apo<=maxRadius)marks.push({type:"AP",xy:xy(apo,thetaAp),alt:apo-surface});
  if(thetaPe<=last+1e-6&&peri>=surface)marks.push({type:"PE",xy:xy(peri,thetaPe),alt:peri-surface});
 }
 return {pts,marks,impact,limited,apo,peri,energy,e};
}
// Orthographic 3D camera in fixed planet-centered world coordinates.
// Orbit prediction is still solved analytically in its own plane, then lifted into 3D.
let orbitMapOpen=false,mapZoom=1,mapYaw=.75,mapPitch=.35,mapFollow=false,mapTextureKey='';
const mapPointers=new Map();
function clearMapPointers(){mapPointers.clear()}
function fitOrbitMap(){mapZoom=1;mapYaw=.75;mapPitch=.35;mapFollow=false;mapTextureKey='';const b=$('mapFollow');if(b){b.classList.remove('active');b.setAttribute('aria-pressed','false')}}
function toggleMapFollow(){mapFollow=!mapFollow;const b=$('mapFollow');b.classList.toggle('active',mapFollow);b.setAttribute('aria-pressed',String(mapFollow));if(mapFollow)mapZoom=Math.max(mapZoom,2)}
function syncOrbitMapLabel(){$('mapToggle').textContent=(orbitMapOpen?'Flight view':'Orbital map')+' ('+boundKey('mapToggle')+')'}
function resetOrbitMap(){orbitMapOpen=false;fitOrbitMap();clearMapPointers();const b=$('mapToggle');if(b){syncOrbitMapLabel();b.classList.remove('active');b.setAttribute('aria-pressed','false');$('mapTools').hidden=true;c.parentElement.classList.remove('orbit-map')}}
function toggleOrbitMap(){if(!rocket())return;orbitMapOpen=!orbitMapOpen;mouseX=mouseY=0;orbitDrag=null;clearMapPointers();mapTextureKey='';syncOrbitMapLabel();$('mapToggle').classList.toggle('active',orbitMapOpen);$('mapToggle').setAttribute('aria-pressed',String(orbitMapOpen));$('mapTools').hidden=!orbitMapOpen;c.parentElement.classList.toggle('orbit-map',orbitMapOpen)}
function changeMapZoom(factor){mapZoom=clamp(mapZoom*factor,.55,80)}
function mapPointerDown(e){if(e.pointerType==='mouse'&&e.button!==0&&e.button!==2)return;mapPointers.set(e.pointerId,[e.clientX,e.clientY]);c.setPointerCapture?.(e.pointerId);e.preventDefault()}
function mapPointerMove(e){
 const prev=mapPointers.get(e.pointerId);if(!prev)return;
 const next=[e.clientX,e.clientY],other=[...mapPointers].find(([id])=>id!==e.pointerId)?.[1];
 if(other){const old=Math.hypot(prev[0]-other[0],prev[1]-other[1]),now=Math.hypot(next[0]-other[0],next[1]-other[1]);if(old>4&&now>4)changeMapZoom(now/old)}
 else{mapYaw=(mapYaw-(next[0]-prev[0])*.008)%(2*Math.PI);mapPitch=clamp(mapPitch+(next[1]-prev[1])*.008,-Math.PI/2+.005,Math.PI/2-.005)}
 mapPointers.set(e.pointerId,next);e.preventDefault();
}
function mapCameraBasis(yaw,pitch){
 const right=[Math.cos(yaw),0,-Math.sin(yaw)],normal=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
 return {right,normal,up:cross(normal,right)};
}
function orbitMapProjection(q,origin,scale,basis){
 return [origin[0]+dot(q,basis.right)*scale,origin[1]-dot(q,basis.up)*scale,dot(q,basis.normal)];
}
function orbitMapVisible(q,normal,radius=RE){
 const depth=dot(q,normal);return depth>=0||dot(q,q)-depth*depth>=radius*radius;
}
// Split each polyline at the camera-facing plane. The back pass is painted
// before Earth and the front pass afterward, providing proper globe occlusion.
function mapPath(points,project,front,color,width,dash){
 ctx.beginPath();let open=false;
 for(let i=1;i<points.length;i++){
  let a=project(points[i-1]),b=project(points[i]);
  const av=front?a[2]>=0:a[2]<=0,bv=front?b[2]>=0:b[2]<=0;
  if(!av&&!bv){open=false;continue}
  if(av!==bv){const t=a[2]/(a[2]-b[2]),mid=[mix(a[0],b[0],t),mix(a[1],b[1],t),0];if(!av)a=mid;else b=mid}
  if(!open||!av)ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);open=bv;
 }
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
}
function drawOrbitMap(){
 const r=radial(),R=Math.hypot(...r),u=unit(r),vr=dot(p.velocity,u),tv=add(p.velocity,mul(u,-vr)),vt=Math.hypot(...tv),
 tangent=vt>.01?unit(tv):unit(cross(u,Math.abs(u[2])<.9?[0,0,1]:[1,0,0])),
 d=predictOrbit(R,vr,vt,MU,RE,Math.max(RE*12,R*1.25)),o=orbitData(),
 toWorld=q=>add(mul(tangent,q[0]),mul(u,q[1])),points=d.pts.map(toWorld),
 basis=mapCameraBasis(mapYaw,mapPitch),maxR=Math.max(RE*1.03,R,...d.pts.map(q=>Math.hypot(...q))),
 scale=H*.37/maxR*mapZoom,focus=mapFollow?1:0,
 origin=[W*.55-dot(r,basis.right)*scale*focus,H*.49+dot(r,basis.up)*scale*focus],
 project=q=>orbitMapProjection(q,origin,scale,basis),ship=project(r),radius=RE*scale;
 ctx.fillStyle='#050e1b';ctx.fillRect(0,0,W,H);
 // Fixed world stars rotate with the 3D camera.
 ctx.fillStyle='#718ba5';for(const s of rocketStars){const depth=dot(s,basis.normal);if(depth<.1)continue;const x=W*.5+dot(s,basis.right)*W*.62,y=H*.5-dot(s,basis.up)*H*.72;if(x>=0&&x<W&&y>=0&&y<H)ctx.fillRect(x,y,1.4,1.4)}
 ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
 // Reference plane is the actual current orbital plane, not the screen plane.
 const ring=(rad)=>Array.from({length:121},(_,i)=>{const a=i*Math.PI/60;return toWorld([rad*Math.sin(a),rad*Math.cos(a)])});
 const rings=[ring(RE+100000),ring(RE*2),ring(RE*3),ring(RE*5)];
 for(const front of [false,true]){
  if(front){
   if(radius>0&&origin[0]+radius>=0&&origin[0]-radius<=W&&origin[1]+radius>=0&&origin[1]-radius<=H){
    ctx.beginPath();ctx.arc(...origin,radius,0,Math.PI*2);ctx.fillStyle='#163e65';ctx.fill();
    // Cache static globe frames; invalidate on camera moves, zoom, texture load,
    // or returning from flight (which shares the planet raster).
    const key=[origin[0].toFixed(3),origin[1].toFixed(3),radius.toFixed(3),mapYaw.toFixed(6),mapPitch.toFixed(6),!!planetTexture.land,!!planetTexture.cloud].join('|');
    if(key===mapTextureKey&&planetTexture.land){ctx.drawImage(planetBuffer,0,0,W,H)}
    else{drawMapEarthTexture(origin,radius,basis.up,basis.right);mapTextureKey=key}
    ctx.beginPath();ctx.arc(...origin,radius,0,2*Math.PI);ctx.strokeStyle='#79b9e1';ctx.lineWidth=1.3;ctx.stroke();
   }
  }
  rings.forEach((q,j)=>mapPath(q,project,front,j===0?'#467b9c':'#263e53',1,j===0?[4,5]:[3,8]));
  mapPath(points,project,front,front?'#65e5bc':'#488d80',2.4,[8,4]);
 }
 // Show only physically visible markers. Their labels track the projected positions.
 const visible=q=>orbitMapVisible(q,basis.normal);
 for(const m of d.marks){const q=toWorld(m.xy);if(!visible(q))continue;const [x,y]=project(q),color=m.type==='AP'?'#96d9ff':'#ffc27c';ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();text(m.type+' '+orbitKm(m.alt),x+9,y-10,14,color,'left')}
 const end=points[points.length-1];if(d.impact&&!p.ground&&visible(end)){const [x,y]=project(end);line(x-5,y-5,x+5,y+5,'#ff8a76',2);line(x-5,y+5,x+5,y-5,'#ff8a76',2);text('IMPACT',x+9,y+18,12,'#ff8a76','left')}
 if(visible(r)){
  const [sx,sy]=ship;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.moveTo(sx,sy-8);ctx.lineTo(sx-6,sy+6);ctx.lineTo(sx+6,sy+6);ctx.closePath();ctx.fill();text('AURORA V',sx+12,sy-8,13,'#ffffff','left');
  if(p.v>1){const v=unit(p.velocity),dx=dot(v,basis.right)*38,dy=-dot(v,basis.up)*38;
   if(Math.hypot(dx,dy)>3)for(const retro of [false,true]){const sign=retro?-1:1,color=retro?navColors.retro:navColors.pro,x=sx+sign*dx,y=sy+sign*dy;line(sx,sy,x,y,color,1.6);navSymbol(x,y,retro,color,6);text(retro?'RET':'PRO',x+(retro?-11:11),y-10,11,color,retro?'right':'left')}
  }
 }
 ctx.restore();
 ctx.fillStyle='#091726e8';ctx.fillRect(14,58,230,210);text('3D ORBITAL MAP',27,79,17,'#e4f2ff','left');text(p.ground?'ON LAUNCH PAD':o.escape?'ESCAPE TRAJECTORY':o.orbit?'STABLE ORBIT':'SUBORBITAL',27,101,12,'#7ee7be','left');
 const rows=[['APOAPSIS',orbitKm(o.apo)],['PERIAPSIS',orbitKm(o.peri)],['ALTITUDE',(Math.max(0,rocketAltitude())/1000).toFixed(1)+' KM'],['SPEED',(p.v/1000).toFixed(2)+' KM/S'],['RADIAL SPEED',Math.round(vr)+' M/S'],['TIME WARP',p.actualWarp+'×']];
 rows.forEach(([k,v],i)=>{const y=126+i*21;text(k,27,y,11,'#98aec4','left');text(v,232,y,12,'#e1effa','right')});
 text(!visible(r)?'VEHICLE BEHIND EARTH':mapFollow?'TRACKING VEHICLE':'EARTH-CENTERED VIEW',27,254,11,'#a5b9cb','left');
 if(paused||p.ended)text(paused?'PAUSED':'FLIGHT ENDED',W*.72,65,15,'#ffcd99');
 text('PREDICTED COAST · NO FUTURE BURNS OR DRAG',18,H-37,12,'#8de6ca','left');
 text('DRAG: ROTATE  ·  PINCH / SCROLL: ZOOM  ·  M: FLIGHT',18,H-17,11,'#a5b9cb','left');
 text('MAP '+mapZoom.toFixed(1)+'×',W-18,40,12,'#a5b9cb','right');
}
