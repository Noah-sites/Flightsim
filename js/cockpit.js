'use strict';
// Instruments share real simulation state, not independent gauge animations.
function cockpitData(air){
 return {ias:Math.round(air.ias*KT),alt:Math.round(p.y*3.28084),vs:Math.round(p.vy*196.85),hd:Math.round(p.hd)%360,mach:air.mach,engine:Math.round(p.engine*(1-(p.engineDamage||0))*(p.engineOut?(fighter()?0:.5):1)*100),pitch:p.pitch,roll:p.roll,g:p.g};
}
function cockpitRect(x,y,w,h,fill,stroke='#4c5c65'){
 ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);ctx.strokeStyle=stroke;ctx.strokeRect(x,y,w,h);
}
function cockpitHorizon(x,y,w,h,d){
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.translate(x+w/2,y+h/2);ctx.rotate(-d.roll*rad);
 const offset=clamp(d.pitch,-90,90)*h/60;
 ctx.fillStyle='#387dab';ctx.fillRect(-w*3,-h*3,w*6,h*3+offset);
 ctx.fillStyle='#966945';ctx.fillRect(-w*3,offset,w*6,h*3);
 line(-w*2,offset,w*2,offset,'#f3efe2',1.5);
 for(let deg=-30;deg<=30;deg+=10){if(!deg)continue;const yy=offset-deg*h/60;line(-w*.18,yy,w*.18,yy,'#eee',1)}
 ctx.restore();line(x+w*.20,y+h/2,x+w*.42,y+h/2,'#f4d45c',2);line(x+w*.58,y+h/2,x+w*.80,y+h/2,'#f4d45c',2);
 ctx.strokeStyle='#657780';ctx.strokeRect(x,y,w,h);
}
function cockpitDial(x,y,r,label,value,max,unit){
 ctx.fillStyle='#080e14';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#728089';ctx.lineWidth=2;ctx.stroke();
 for(let k=0;k<=10;k++){const a=(-135+k*27)*rad;line(x+Math.sin(a)*r*.76,y-Math.cos(a)*r*.76,x+Math.sin(a)*r*.91,y-Math.cos(a)*r*.91,'#b7c7cc',1)}
 const a=(-135+270*clamp(value/max,0,1))*rad;line(x,y,x+Math.sin(a)*r*.72,y-Math.cos(a)*r*.72,'#f7e3ab',2);
 text(label,x,y-r*.30,10,'#abb8c2');text(Math.round(value),x,y+r*.45,16,'#f1f2eb');text(unit,x,y+r*.73,9,'#a3b1b9');
}
function cockpitRead(x,y,w,label,value,color='#bce9d1'){
 cockpitRect(x,y,w,38,'#0a1419');text(label,x+w/2,y+12,10,'#879da8');text(value,x+w/2,y+29,17,color);
}
function drawCockpitPanel(air){
 const d=cockpitData(air),y=H*.79,h=H-y;
 ctx.save();ctx.fillStyle=fighter()?'#17252c':concorde()?'#35393b':floatplane()?'#655b4c':'#23303b';
 ctx.beginPath();ctx.moveTo(0,H);ctx.lineTo(0,y-18);ctx.lineTo(W*.15,y-8);ctx.lineTo(W*.29,y);ctx.lineTo(W*.71,y);ctx.lineTo(W*.85,y-8);ctx.lineTo(W,y-18);ctx.lineTo(W,H);ctx.closePath();ctx.fill();
 if(!fighter()){line(0,0,W*.11,y,'#26323a',12);line(W,0,W*.89,y,'#26323a',12)}
 const mid=y+h*.55,r=Math.min(39,h*.34);
 if(concorde()||floatplane()){
  const xs=[W*.16,W*.28,W*.72,W*.84];
  cockpitDial(xs[0],mid,r,'AIRSPEED',d.ias,concorde()?500:160,'KT');
  cockpitDial(xs[1],mid,r,'ALTITUDE',Math.max(0,d.alt),concorde()?60000:15000,'FT');
  cockpitDial(xs[2],mid,r,'ENGINE',d.engine,100,'%');
  cockpitDial(xs[3],mid,r,'HEADING',d.hd,360,'DEG');
  cockpitHorizon(W*.41,y+18,W*.18,h-34,d);
  text(concorde()?'CONCORDE · M '+d.mach.toFixed(2):'DHC-2 · FLOATS',cx,y+12,12,'#e1dfc8');
 }else{
  cockpitHorizon(W*.32,y+12,W*.25,h-30,d);
  cockpitRead(W*.12,y+16,W*.16,'IAS · KT',d.ias);
  cockpitRead(W*.12,y+60,W*.16,'ALT · FT',d.alt);
  cockpitRead(W*.61,y+16,W*.14,'V/S · FPM',(d.vs>0?'+':'')+d.vs);
  cockpitRead(W*.61,y+60,W*.14,'ENGINE',d.engine+'%');
  cockpitRead(W*.77,y+16,W*.13,fighter()?'MACH':'HEADING',fighter()?d.mach.toFixed(2):String(d.hd||360).padStart(3,'0'));
  cockpitRead(W*.77,y+60,W*.13,fighter()?'G LOAD':'AUTOPILOT',fighter()?d.g.toFixed(1):p.ap?'ON':'OFF');
 }
 text((floatplane()?'FLOATS':p.gearLost?'GEAR LOST':p.gear?'GEAR DOWN':'GEAR UP')+'  ·  FLAPS '+p.flaps+'°  ·  '+(p.brake?'BRAKES ON':'BRAKES OFF')+(hornet()?'  ·  '+(p.hook?'HOOK DOWN':'HOOK UP')+(p.wingsFolded?' · FOLDED':''):'')+(p.engineOut?'  ·  ENGINE FAIL':''),cx,H-7,11,p.engineOut?'#ff9b73':'#bde5cc');
 ctx.restore();
}
