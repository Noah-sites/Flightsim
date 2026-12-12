'use strict';
// Scenery paint order defines the visible water/land boundary. A higher land
// polygon (island, pier, path) masks lower water at the same coordinate.
const waterPatches=sceneryGround.filter(g=>g.water||sceneryGround.some(w=>w.water&&g.layer>=w.layer&&Math.hypot(g.x-w.x,g.z-w.z)<g.r+w.r)).slice().reverse();
function insideGround(g,x,z){
 if(Math.hypot(x-g.x,z-g.z)>g.r+.001)return false;
 let inside=false;for(let i=0,j=g.v.length-1;i<g.v.length;j=i++){const a=g.v[i],b=g.v[j];if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])inside=!inside}return inside;
}
function waterAt(x,z){
 for(const g of waterPatches)if(insideGround(g,x,z))return g.water?g.v[0][1]:null;
 const i=Math.floor(x/TERRAIN_CELL),j=Math.floor(z/TERRAIN_CELL),u=x/TERRAIN_CELL-i,v=z/TERRAIN_CELL-j,cell=terrainCellVertices(i,j),tri=(u>=v?[0,2,1]:[0,3,2]).map(k=>cell[k]);
 return terrainColor(tri)==='#528c9e'?terrainHeight(x,z):null;
}
function waterContactPoints(){
 const l=concorde()?30:fighter()?7:18,w=concorde()?12:fighter()?4.9:17,b=concorde()?1.5:fighter()?.85:1.9;
 return [{v:[0,-b,l*.7],kind:'nose'},{v:[0,-b,0],kind:'hull'},{v:[0,-b,-l*.7],kind:'tail'},{v:[-w,.05,-l*.16],kind:'left'},{v:[w,.05,-l*.16],kind:'right'},...(p.gear?[{v:[0,-profile().height,l*.56],kind:'gear'},{v:[0,-profile().height,-l*.25],kind:'gear'}]:[])];
}
function waterImpactSeverity(speed,down,pitch,roll,gear,kind){
 return Math.max(down/6,speed/95,Math.abs(roll)/18,Math.max(0,-pitch)/10,Math.max(0,pitch-10)/16)+(gear?.24:0)+(['left','right'].includes(kind)?.22:0);
}
function checkWaterImpact(dt){
 if(p.y>40||p.velocity[1]>2)return false;
 const start=[p.x,p.y+profile().height,p.z],end=add(start,mul(p.velocity,dt));
 let hit=null;
 for(const point of waterContactPoints()){
  const local=add(add(mul(p.right,point.v[0]),mul(p.up,point.v[1])),mul(p.forward,point.v[2])),a=add(start,local),b=add(end,local);
  for(const t of [0,.5,1]){const q=a.map((v,i)=>mix(v,b[i],t)),level=waterAt(q[0],q[2]);if(level!==null&&q[1]<=level+.04&&(!hit||t<hit.t)){hit={q,level,t,kind:point.kind};break}}
 }
 if(!hit)return false;
 const impact=p.velocity.slice(),speed=Math.hypot(impact[0],impact[2]),down=Math.max(0,-impact[1]),severity=waterImpactSeverity(speed,down,p.pitch,p.roll,p.gear,hit.kind);
 p.x+=impact[0]*dt*hit.t;p.z+=impact[2]*dt*hit.t;p.y+=impact[1]*dt*hit.t;
 splashWater(hit.q,impact,Math.min(2,severity));p.ap=false;p.ground=false;p.touch=false;
 p.water={level:hit.level,age:0,severity,hard:severity>1.2,side:hit.kind==='left'?-1:hit.kind==='right'?1:0};
 if(severity>1.2){crash('water impact');if(!p.broken&&severity>1.5)breakup(impact);p.water.hard=true;msg('HARD WATER IMPACT — structural damage.')}
 else{p.velocity[1]*=.1;p.engineDamage=clamp((p.engineDamage||0)+.2+severity*.3,0,1);msg('WATER CONTACT — ditching.')}
 return true;
}
function updateWaterMotion(dt){
 const w=p.water;w.age+=dt;p.th=0;p.engine*=Math.exp(-dt*2);p.velocity=mul(p.velocity,Math.exp(-dt*(w.hard?3:1.6)));p.x+=p.velocity[0]*dt;p.z+=p.velocity[2]*dt;
 p.y=mix(p.y,w.level-profile().height+.6,1-Math.exp(-dt*2));p.v=Math.hypot(...p.velocity);p.vy=0;
 if(w.age>4&&!w.reported){w.reported=true;msg(w.hard?'Wreck in water — restart to fly again.':'Aircraft ditched — restart to fly again.')}
}
function splashWater(pos,velocity,amount=1){
 const list=p.waterFX??=[];for(let i=0;i<Math.min(25,Math.ceil(10*amount));i++){if(list.length>=120)break;const a=i*2.399963;list.push({pos:pos.slice(),vel:[velocity[0]*.12+Math.cos(a)*6*amount,2+4*amount+((i%4)*1.2),velocity[2]*.12+Math.sin(a)*6*amount],life:1.1,max:1.1})}
}
function updateWaterFX(dt){for(const f of p.waterFX||[]){f.life-=dt;f.pos=add(f.pos,mul(f.vel,dt));f.vel[1]-=9.81*dt;f.vel=mul(f.vel,Math.exp(-dt*.8));const h=waterAt(f.pos[0],f.pos[2]);if(h!==null&&f.pos[1]<h)f.life=0}if(p.waterFX)p.waterFX=p.waterFX.filter(f=>f.life>0)}
function drawWaterFX(){for(const f of p.waterFX||[]){const q=trans(f.pos);if(q[2]<2)continue;const [x,y]=proj(q);ctx.globalAlpha=clamp(f.life/f.max,0,1)*.8;ctx.fillStyle='#d9f4ff';ctx.beginPath();ctx.arc(x,y,clamp(F*.17/q[2],1,7),0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1}
