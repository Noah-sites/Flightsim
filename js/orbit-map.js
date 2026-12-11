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
let orbitMapOpen=false,mapZoom=1;
function resetOrbitMap(){orbitMapOpen=false;mapZoom=1;const b=$('mapToggle');if(b){b.textContent='Orbital map (M)';b.classList.remove('active');b.setAttribute('aria-pressed','false');$('mapTools').hidden=true;c.parentElement.classList.remove('orbit-map')}}
function toggleOrbitMap(){if(!rocket())return;orbitMapOpen=!orbitMapOpen;mouseX=mouseY=0;orbitDrag=null;$('mapToggle').textContent=orbitMapOpen?'Flight view (M)':'Orbital map (M)';$('mapToggle').classList.toggle('active',orbitMapOpen);$('mapToggle').setAttribute('aria-pressed',String(orbitMapOpen));$('mapTools').hidden=!orbitMapOpen;c.parentElement.classList.toggle('orbit-map',orbitMapOpen)}
function changeMapZoom(factor){mapZoom=clamp(mapZoom*factor,.6,80)}
function drawOrbitMap(){
 const r=radial(),R=Math.hypot(...r),u=unit(r),vr=dot(p.velocity,u),vt=Math.hypot(...add(p.velocity,mul(u,-vr))),d=predictOrbit(R,vr,vt,MU,RE,Math.max(RE*12,R*1.25)),o=orbitData(),maxR=Math.max(RE*1.03,R,...d.pts.map(q=>Math.hypot(...q))),fit=H*.37/maxR,scale=fit*mapZoom,focus=clamp((mapZoom-1)/1.6,0,1),origin=[W*.51,H*.49+R*scale*focus];
 const proj=q=>[origin[0]+q[0]*scale,origin[1]-q[1]*scale],ship=proj([0,R]);
 ctx.fillStyle='#050e1b';ctx.fillRect(0,0,W,H);
 ctx.fillStyle='#6a829b';for(let i=0;i<100;i++){const x=(i*193.117+35)%W,y=(i*93.311+45)%H;ctx.fillRect(x,y,i%9===0?1.7:1,i%9===0?1.7:1)}
 ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
 function ring(radius,col,dash=[]){ctx.beginPath();ctx.arc(...origin,radius*scale,0,Math.PI*2);ctx.strokeStyle=col;ctx.lineWidth=1;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])}
 for(let i=2;i<=5;i++)ring(RE*i,'#24374a',[3,8]);
 const g=ctx.createRadialGradient(origin[0]-RE*scale*.22,origin[1]-RE*scale*.28,0,...origin,RE*scale);g.addColorStop(0,'#307aa9');g.addColorStop(.8,'#163d65');g.addColorStop(1,'#0c2c4e');ctx.beginPath();ctx.arc(...origin,RE*scale,0,Math.PI*2);ctx.fillStyle=g;ctx.fill();const tangent=vt>.01?unit(add(p.velocity,mul(u,-vr))):unit(cross(u,Math.abs(u[2])<.9?[0,0,1]:[1,0,0]));drawMapEarthTexture(origin,RE*scale,u,tangent);ring(RE,'#7bb9df');ring(RE+100000,'#477e9d',[4,5]);
 // Trajectory is clipped at impact; a dashed line denotes unpowered prediction.
 ctx.beginPath();d.pts.map(proj).forEach((q,i)=>i?ctx.lineTo(...q):ctx.moveTo(...q));ctx.strokeStyle='#65e5bc';ctx.lineWidth=2.5;ctx.setLineDash([8,4]);ctx.stroke();ctx.setLineDash([]);
 for(const m of d.marks){const [x,y]=proj(m.xy),color=m.type==='AP'?'#96d9ff':'#ffc27c';ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,4,0,2*Math.PI);ctx.fill();text(m.type+' '+orbitKm(m.alt),x+9,y-10,14,color,'left')}
 if(d.impact&&!p.ground){const [x,y]=proj(d.pts[d.pts.length-1]);line(x-5,y-5,x+5,y+5,'#ff8a76',2);line(x-5,y+5,x+5,y-5,'#ff8a76',2);text('IMPACT',x+9,y+18,12,'#ff8a76','left')}
 const [sx,sy]=ship;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.moveTo(sx,sy-8);ctx.lineTo(sx-6,sy+6);ctx.lineTo(sx+6,sy+6);ctx.closePath();ctx.fill();text('AURORA V',sx+12,sy-8,13,'#ffffff','left');
 if(p.v>1){const mag=Math.hypot(vt,vr),dx=vt/mag*35,dy=-vr/mag*35;
 for(const retro of [false,true]){const sign=retro?-1:1,color=retro?navColors.retro:navColors.pro,x=sx+sign*dx,y=sy+sign*dy;line(sx,sy,x,y,color,1.6);navSymbol(x,y,retro,color,6);text(retro?'RET':'PRO',x+(retro?-11:11),y-10,11,color,retro?'right':'left')}
 }
 if(origin[0]>50&&origin[0]<W-50&&origin[1]>70&&origin[1]<H-60)text('EARTH',origin[0],origin[1],16,'#b4d7ed');
 ctx.restore();
 ctx.fillStyle='#091726e8';ctx.fillRect(14,58,230,190);text('ORBITAL MAP',27,79,17,'#e4f2ff','left');text(p.ground?'ON LAUNCH PAD':o.escape?'ESCAPE TRAJECTORY':o.orbit?'STABLE ORBIT':'SUBORBITAL',27,101,12,'#7ee7be','left');
 const rows=[['APOAPSIS',orbitKm(o.apo)],['PERIAPSIS',orbitKm(o.peri)],['ALTITUDE',(Math.max(0,rocketAltitude())/1000).toFixed(1)+' KM'],['SPEED',(p.v/1000).toFixed(2)+' KM/S'],['RADIAL SPEED',Math.round(vr)+' M/S'],['TIME WARP',p.actualWarp+'×']];
 rows.forEach(([k,v],i)=>{const y=126+i*21;text(k,27,y,11,'#98aec4','left');text(v,232,y,12,'#e1effa','right')});
 if(paused||p.ended)text(paused?'PAUSED':'FLIGHT ENDED',W*.72,65,15,'#ffcd99');
 text('PREDICTED COAST · NO FUTURE BURNS OR DRAG',18,H-37,12,'#8de6ca','left');text('M: FLIGHT VIEW  ·  SCROLL / + −: ZOOM  ·  FIT: RESET',18,H-17,11,'#a5b9cb','left');
 text('MAP '+mapZoom.toFixed(1)+'×',W-18,40,12,'#a5b9cb','right');
}
