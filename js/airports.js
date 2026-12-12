'use strict';
// Shared runway geometry for scenery, physics, presets and navigation.
const airports=[
 {id:'home',name:'Metro International',code:'MTR',x:0,z:0,hd:0,length:2800,width:64,elev:0},
 {id:'east',name:'Eastfield International',code:'EFI',x:15000,z:-2000,hd:0,length:3600,width:70,elev:0},
 {id:'coast',name:'West Coast Regional',code:'WCR',x:-11800,z:2600,hd:0,length:2200,width:46,elev:0},
 {id:'ridge',name:'Highridge Airstrip',code:'HRA',x:14500,z:15000,hd:0,length:1600,width:38,elev:420}
];
let selectedAirport='home';
const activeAirport=()=>airports.find(a=>a.id===selectedAirport)||airports[0];
function airportLocal(a,x,z){const h=a.hd*rad,dx=x-a.x,dz=z-a.z;return [dx*Math.cos(h)-dz*Math.sin(h),dx*Math.sin(h)+dz*Math.cos(h)]}
function airportWorld(a,x,z,y=a.elev){const h=a.hd*rad;return [a.x+x*Math.cos(h)+z*Math.sin(h),y,a.z-x*Math.sin(h)+z*Math.cos(h)]}
function airportReserved(x,z){return airports.slice(1).some(a=>{const [u,v]=airportLocal(a,x,z);return Math.abs(u)<650&&v>-4000&&v<a.length+600})}
function airportTerrain(x,z,y){
 for(const a of airports.slice(1)){const [u,v]=airportLocal(a,x,z),d=Math.hypot(Math.max(0,Math.abs(u)-700),Math.max(0,-4200-v,v-a.length-750));if(d<1700)y=mix(a.elev,y,terrainSmooth(d/1700))}
 return y;
}
function airportAt(x,z,margin=0){return airports.find(a=>{const [u,v]=airportLocal(a,x,z);return Math.abs(u)<=a.width/2+margin&&v>=-margin&&v<=a.length+margin})}
function runwayGround(p){return airports.find(a=>a.id===p.groundAirport)||airportAt(p.x,p.z,8)||activeAirport()}
function spawnAirport(m){
 if(floatplane()||rocket())return;
 const a=activeAirport(),z=m==='landing'?-3400:m==='free'?100:90;
 const v=airportWorld(a,0,z,a.elev+(m==='landing'?180:m==='free'?1800:0));
 p.x=v[0];p.y=v[1];p.z=v[2];p.hd=a.hd;p.groundAirport=m==='takeoff'?a.id:null;
}
// Landing gear and airframe contacts are separate. A high forward speed is
// normal for landing; vertical and side loads determine gear failure.
function lowestContact(mesh){
 let low=0;for(const t of mesh)for(const v of t.v)low=Math.min(low,profile().height+dot(v,[p.right[1],p.up[1],p.forward[1]]));return low;
}
function wheelContactHeight(){return -lowestContact(wheelTriangles[aircraft])+.07}
function bodyContactHeight(){return -lowestContact(currentAirframeTriangles())+.07}
function detachLandingGear(velocity){
 if(p.gearLost)return;
 const faces=aircraftMeshRegistry[aircraft].gear,groups=new Map();
 for(const f of faces){const v=f.v.reduce((s,q)=>add(s,mul(q,1/f.v.length)),[0,0,0]);const key=Math.abs(v[0])<.45?'nose':v[0]<0?'left':'right';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(f)}
 for(const [key,fs] of groups){const vs=fs.flatMap(f=>f.v),local=vs.reduce((s,v)=>add(s,mul(v,1/vs.length)),[0,0,0]),center=modelWorld(local),side=key==='left'?-1:key==='right'?1:0;
  (p.debris??=[]).push({faces:fs.map(f=>({color:f.color,v:f.v.map(v=>add(modelWorld(v),mul(center,-1)))})),center,velocity:add(mul(velocity,.82),[side*3,-2,-1]),angle:0,angles:[0,0,0],spin:[2,side*4,3],radius:.65,fragment:true});
 }
 p.gearLost=true;p.gear=false;p.gearCompression=0;p.ap=false;
}
function hardGearResponse(floor,relative=p.velocity,sideSpeed=0){
 if(!p.gear||p.gearLost||rocket()||floatplane())return false;
 const sink=Math.max(0,-relative[1]),load=Math.hypot(sink,sideSpeed*.20);
 if(!p.log?.landing)recordContact("Terrain",relative,0);
 p.gearWear=clamp((p.gearWear||0)+Math.max(0,load-3)*.065,0,1);
 const snap=load>=9.5||p.gearWear>=1;
 const clearance=Math.max(wheelContactHeight(),bodyContactHeight());
 p.y=Math.max(p.y,floor+clearance+.13);
 const incoming=p.velocity.slice();if(snap)detachLandingGear(incoming);
 p.velocity[1]=Math.max(snap?1.4:1.7,sink*(snap?.14:.40));
 p.velocity[0]*=snap?.91:.98;p.velocity[2]*=snap?.91:.98;
 p.v=Math.hypot(...p.velocity);p.vy=p.velocity[1];p.travel=unit(p.velocity);
 p.pitchRate=clamp((p.pitchRate||0)+Math.min(9,load*.7),-12,12);
 p.rollRate=clamp((p.rollRate||0)+(Math.sin(p.x+p.z)>0?1:-1)*Math.min(6,load*.45),-12,12);
 p.ground=false;p.touch=false;p.initialGlide=null;p.rotationAssist=0;p.gearGroundResponse=true;p.bounced=true;
 p.gearCompression=snap?0:Math.min(.45,load*.065);
 impactFX([p.x,floor+.2,p.z],incoming);
 msg(snap?'LANDING GEAR SNAPPED — prepare for a belly landing.':'HARD TOUCHDOWN — gear bounce; stabilize and flare.');
 return true;
}
function beginBellySlide(floor,deck=null){
 const sink=Math.max(0,-p.velocity[1]);
 if(sink>15||Math.abs(p.roll)>30||p.pitch< -15||p.pitch>23){crash('severe airframe impact');return true}
 p.bellySkid={deck:!!deck};p.initialGlide=null;p.rotationAssist=0;p.ap=false;p.ab=false;p.ground=false;p.touch=false;p.th=0;p.engine=0;p.gear=false;p.engineDamage=Math.max(p.engineDamage||0,.4);
 orient(p.hd,0);p.y=floor+bodyContactHeight()+.04;p.velocity[1]=0;p.v=Math.hypot(...p.velocity);p.vy=0;p.travel=unit(p.velocity);$('throttle').value=0;
 impactFX([p.x,floor+.1,p.z],p.velocity);msg('BELLY LANDING — sliding on the airframe.');return true;
}
function updateBellySlide(dt){
 const s=p.bellySkid;if(!s||s.stopped)return;
 const q=s.deck?shipPose(carrier):null,old=s.deck?carrier.previous||q:null;
 if(q){p.x+=q.x-old.x;p.z+=q.z-old.z}
 p.velocity[0]*=Math.exp(-dt*.65);p.velocity[2]*=Math.exp(-dt*.65);p.velocity[1]=0;
 p.x+=p.velocity[0]*dt;p.z+=p.velocity[2]*dt;
 if(q){const l=shipLocal(q,[p.x,p.y,p.z]);if(!deckArea(l[0],l[2])){p.bellySkid=null;p.velocity[1]=-1;return}}
 const floor=q?carrier.deck:terrainHeight(p.x,p.z);p.y=floor+bodyContactHeight()+.04;p.v=Math.hypot(...p.velocity);p.vy=0;
 s.spark=(s.spark||0)+dt;if(s.spark>.24&&p.v>5){s.spark=0;impactFX([p.x,floor+.1,p.z],p.velocity)}
 if(p.v<.6){s.stopped=true;p.velocity=[0,0,0];p.v=0;finish('Aircraft stopped after emergency belly landing.')}
}
function runwayContact(dt){
 if(rocket()||floatplane()||p.velocity[1]>=0)return false;
 const x=p.x+p.velocity[0]*dt,z=p.z+p.velocity[2]*dt,a=airportAt(x,z);
 if(!a||p.y+p.velocity[1]*dt>a.elev+40)return false;
 const wheel=p.gear&&!p.gearLost,contact=a.elev+(wheel?wheelContactHeight():bodyContactHeight());
 if(p.y+p.velocity[1]*dt>contact||p.y<a.elev-1)return false;
 const hd=Math.abs(((p.hd-a.hd+540)%360)-180),sink=-p.velocity[1],ias=airData(p.y,p.v).ias;
 recordContact(a.code,p.velocity,hd,...airportLocal(a,x,z),Math.min(300,a.length*.16));
 p.x=x;p.z=z;p.y=contact;
 if(!wheel)return beginBellySlide(a.elev);
 if(sink>2.8||ias>=profile().landingMax||Math.abs(p.roll)>12||hd>15){
  return hardGearResponse(a.elev,p.velocity,Math.sin(hd*rad)*p.v+Math.abs(p.roll)*.45+Math.max(0,ias-profile().landingMax)*.5);
 }
 p.y=a.elev;p.groundAirport=a.id;p.ap=false;p.ground=true;p.touch=true;p.initialGlide=null;p.gearCompression=clamp(sink*.08,0,.45);orient(p.hd,0);p.vy=0;p.velocity=mul(p.forward,p.v);p.th=p.engine=0;$('throttle').value=0;msg('Touchdown — '+a.name+' · '+Math.round(sink*196.85)+' ft/min. Brake to stop.');return true;
}
function airportCollisionTerrain(previous,next){
 if(rocket()||floatplane())return false;
 const a=airportAt(next.center[0],next.center[2],2);if(!a)return false;
 const height=next.center[1]-profile().height-a.elev;
 return !!p.bellySkid||p.gearGroundResponse||(p.ground&&p.groundAirport===a.id)||(previous.ground&&!p.ground&&height>=0&&p.velocity[1]>0)||height>=-.05&&height<1.2&&p.gear&&Math.abs(p.roll)<15&&p.velocity[1]<0&&p.velocity[1]>-5.8;
}
function drawAdditionalAirports(){
 for(const a of airports.slice(1)){
  if(Math.hypot(a.x-cam.x,a.z+a.length/2-cam.z)>renderRange('airport')+a.length/2)continue;
  const paint=()=>{const r=(x,z,w,d,y,c)=>poly([[x,z],[x+w,z],[x+w,z+d],[x,z+d]].map(([u,v])=>airportWorld(a,u,v,a.elev+y)),c);
   r(-210,-100,420,a.length+200,.04,'#7b9161');r(-a.width/2,0,a.width,a.length,.09,'#404950');
   for(const x of [-a.width/2+2,a.width/2-3])r(x,0,1,a.length,.12,'#e5e5dd');
   for(let z=45;z<a.length-40;z+=65)r(-.7,z,1.4,30,.14,'#eaeae1');
   for(let x=-a.width/2+6;x<a.width/2-4;x+=6){r(x,12,3,24,.14,'#f2f1e8');r(x,a.length-36,3,24,.14,'#f2f1e8')}
   r(65,70,20,a.length-140,.08,'#626a6e');r(85,150,110,220,.09,'#858f92');r(a.width/2,220,65-a.width/2,18,.10,'#626a6e');r(74,70,1,a.length-140,.13,'#e7c15e');
  };
  if(gpuFrame)gpuStatic(a,()=>gpuCaptureFaces(paint));else paint();
  for(const side of [-1,1])for(let z=0;z<a.length;z+=120)airportLight(airportWorld(a,side*(a.width/2+3),z,a.elev+.3),1.4,'#fffbd2');
 }
}

// Rotate around the lowest actual wheel/body point rather than the origin.
function runwayRotationClearance(){
 const mesh=currentAirframeTriangles().concat(p.gear?wheelTriangles[aircraft]:[]);let lowest=0;
 for(const t of mesh)for(const v of t.v)lowest=Math.min(lowest,profile().height+dot(v,[p.right[1],p.up[1],p.forward[1]]));
 return -lowest+.35;
}
