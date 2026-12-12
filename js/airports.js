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
function runwayContact(dt){
 const x=p.x+p.velocity[0]*dt,z=p.z+p.velocity[2]*dt,a=airportAt(x,z);
 if(!a||a.id==='home'||p.velocity[1]>=0||p.y+p.velocity[1]*dt>a.elev+.32||p.y<a.elev-1)return false;
 const hd=Math.abs(((p.hd-a.hd+540)%360)-180);
 p.x=x;p.z=z;p.y=a.elev;
 if(!p.gear||Math.abs(p.vy)>5.8||airData(p.y,p.v).ias>=profile().landingMax||Math.abs(p.roll)>15||hd>15){crash('hard runway landing');return true}
 p.groundAirport=a.id;p.ground=true;p.touch=true;p.initialGlide=null;p.gearCompression=clamp(-p.vy*.08,0,.45);orient(p.hd,0);p.vy=0;p.velocity=mul(p.forward,p.v);p.th=p.engine=0;$('throttle').value=0;msg('Touchdown — '+a.name+'. Brake to stop.');return true;
}
function airportCollisionTerrain(previous,next){
 if(rocket()||floatplane())return false;
 const a=airportAt(next.center[0],next.center[2],2);if(!a||a.id==='home')return false;
 const height=next.center[1]-profile().height-a.elev;
 return (p.ground&&p.groundAirport===a.id)||(previous.ground&&!p.ground&&height>=0&&p.velocity[1]>0)||height>=-.05&&height<1.2&&p.gear&&Math.abs(p.roll)<15&&p.velocity[1]<0&&p.velocity[1]>-5.8;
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
