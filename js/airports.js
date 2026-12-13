'use strict';
// Shared runway geometry for scenery, physics, presets and navigation.
const airports=[
 {id:'home',name:'Metro International',code:'MTR',x:0,z:0,hd:0,length:2800,width:64,elev:0},
 {id:'east',name:'Eastfield International',code:'EFI',x:15000,z:-2000,hd:0,length:3600,width:70,elev:0},
 {id:'coast',name:'West Coast Regional',code:'WCR',x:-11800,z:2600,hd:0,length:2200,width:46,elev:0},
 {id:'ridge',name:'Highridge Airstrip',code:'HRA',x:14500,z:15000,hd:0,length:1600,width:38,elev:420}
];
// Fictional geography, real-airport-inspired airfield layouts in metres.
// Each runway is a first-class landing surface; the airport selector chooses
// the primary threshold. Airport campus geometry is shared with the chart.
const airfieldLayouts=[
 {id:'jfk',name:'New York · Kennedy International',code:'JFK',x:-4800,z:-9000,hd:40,elev:4,length:4400,width:60,region:'New York',runways:[[0,0,40,4400,60,'04L'],[2200,-600,40,2560,46,'04R'],[-500,2900,130,3050,46,'13L'],[-900,4200,130,4420,60,'13R']],terminals:[[1350,1350,200,110,23],[1630,1600,215,105,22],[1850,1900,240,110,24],[2050,2200,200,110,19],[1700,2400,225,100,22]],style:'jfk'},
 {id:'lhr',name:'London · Heathrow',code:'LHR',x:9000,z:4500,hd:90,elev:25,length:3902,width:50,region:'London',runways:[[0,0,90,3902,50,'09L'],[0,-1420,90,3658,50,'09R']],terminals:[[1750,-970,310,180,26],[2100,-720,240,125,24],[700,-730,320,165,31],[2450,-1050,310,120,23]],style:'lhr'},
 {id:'dfw',name:'Dallas–Fort Worth International',code:'DFW',x:2000,z:-19000,hd:0,elev:185,length:4085,width:60,region:'Dallas–Fort Worth',runways:[[0,0,0,4085,60,'36L'],[-650,0,0,4085,60,'36R'],[-1550,250,0,2835,46,'36'],[1550,0,0,4085,60,'36C'],[2150,0,0,4085,60,'36R'],[-3000,4200,135,2650,46,'14L'],[2750,-1800,315,2650,46,'32R']],terminals:[[650,450,180,290,20],[650,1170,180,290,20],[650,1890,180,290,20],[650,2610,180,290,20],[650,3330,180,290,20]],style:'dfw'}
];
for(const a of airfieldLayouts)airports.push(a);
function airportRunways(a){
 if(!a.runways)return [a];
 return a.runwayObjects??=a.runways.map(([x,z,hd,length,width,designator],i)=>({id:a.id,name:a.name,code:a.code,x:a.x+x,z:a.z+z,hd,length,width,elev:a.elev,designator,index:i}));
}
const allRunways=airports.flatMap(airportRunways);
function runwayName(a){return a.designator||'36'}
function fieldBounds(a){
 if(a.bounds)return a.bounds;
 if(!a.runways)return null;
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
 const include=(x,z)=>{x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)};
 for(const r of airportRunways(a))for(const x of [-r.width/2-160,r.width/2+160])for(const z of [-180,r.length+180]){const q=airportWorld(r,x,z);include(q[0],q[2])}
 for(const [x,z,w,d] of a.terminals){include(a.x+x-160,a.z+z-160);include(a.x+x+w+160,a.z+z+d+160)}
 return a.bounds={x0:x0-200,x1:x1+200,z0:z0-200,z1:z1+200};
}
let selectedAirport='home';
const activeAirport=()=>airports.find(a=>a.id===selectedAirport)||airports[0];
function airportLocal(a,x,z){const h=a.hd*rad,dx=x-a.x,dz=z-a.z;return [dx*Math.cos(h)-dz*Math.sin(h),dx*Math.sin(h)+dz*Math.cos(h)]}
function airportWorld(a,x,z,y=a.elev){const h=a.hd*rad;return [a.x+x*Math.cos(h)+z*Math.sin(h),y,a.z-x*Math.sin(h)+z*Math.cos(h)]}
function airportReserved(x,z){return airports.slice(1).some(a=>{const b=fieldBounds(a);if(b&&x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1)return true;return airportRunways(a).some(r=>{const [u,v]=airportLocal(r,x,z);return Math.abs(u)<650&&v>-4000&&v<r.length+600})})}
function airportTerrain(x,z,y){
 for(const a of airports.slice(1)){const b=fieldBounds(a);if(b){const d=Math.hypot(Math.max(0,b.x0-500-x,x-b.x1-500),Math.max(0,b.z0-500-z,z-b.z1-500));if(d<1300)y=mix(a.elev,y,terrainSmooth(d/1300));continue}const [u,v]=airportLocal(a,x,z),d=Math.hypot(Math.max(0,Math.abs(u)-700),Math.max(0,-4200-v,v-a.length-750));if(d<1700)y=mix(a.elev,y,terrainSmooth(d/1700))}
 return y;
}
function airportAt(x,z,margin=0){return allRunways.find(a=>{const [u,v]=airportLocal(a,x,z);return Math.abs(u)<=a.width/2+margin&&v>=-margin&&v<=a.length+margin})}
function runwayGround(p){return airportAt(p.x,p.z,8)||airports.find(a=>a.id===p.groundAirport)||activeAirport()}
function spawnAirport(m){
 if(floatplane()||rocket())return;
 const a=airportRunways(activeAirport())[0],z=m==='landing'?-3400:m==='free'?100:90;
 const v=airportWorld(a,0,z,a.elev+(m==='landing'?180:m==='free'?1800:0));
 p.x=v[0];p.y=v[1];p.z=v[2];p.hd=a.hd;p.groundAirport=m==='takeoff'?a.id:null;
}
// Landing gear and airframe contacts are separate. A high forward speed is
// normal for landing; vertical and side loads determine gear failure.
function lowestContact(mesh){
 let low=0;for(const t of mesh)for(const v of t.v)low=Math.min(low,profile().height+dot(v,[p.right[1],p.up[1],p.forward[1]]));return low;
}
function wheelContactHeight(){return wheelClearance()}
function bodyContactHeight(){return -lowestContact(currentAirframeTriangles())+.07}
function hardGearResponse(floor,relative=p.velocity,sideSpeed=0){
 if(!p.gear||p.gearLost||rocket()||floatplane())return false;
 const sink=Math.max(0,-relative[1]),load=Math.hypot(sink,sideSpeed*.20);
 if(!p.log?.landing)recordContact("Terrain",relative,0);
 const snap=loadStruts(load);
 const clearance=Math.max(wheelContactHeight(),bodyContactHeight());
 p.y=Math.max(p.y,floor+clearance+.13);
 const incoming=p.velocity.slice();
 const station=gearLayout().reduce((best,leg)=>modelWorld(leg.point)[1]<modelWorld(best.point)[1]?leg:best);
 p.velocity[1]=clamp(sink*(snap?.12:.38),.65,4);
 p.velocity[0]*=snap?.91:.98;p.velocity[2]*=snap?.91:.98;
 p.v=Math.hypot(...p.velocity);p.vy=p.velocity[1];p.travel=unit(p.velocity);
 // Wheel contact location controls the direction of the bounce torque.
 const lowest=station.point;
 p.pitchRate=clamp((p.pitchRate||0)+Math.min(9,load*.7)*clamp(lowest[2]/Math.max(1,shadowDimensions[aircraft][1]*.35),-1,1),-12,12);
 p.rollRate=clamp((p.rollRate||0)-Math.min(6,load*.45)*clamp(lowest[0]/Math.max(.5,shadowDimensions[aircraft][0]*.18),-1,1),-12,12);
 const cross=dot(p.velocity,p.right),grip=clamp(load*.16,0,.65);p.velocity=add(p.velocity,mul(p.right,-cross*grip));p.v=Math.hypot(...p.velocity);p.vy=p.velocity[1];p.travel=unit(p.velocity);
 p.ground=false;p.touch=false;p.initialGlide=null;p.rotationAssist=0;p.gearGroundResponse=true;p.bounced=true;
 p.gearCompression=snap?0:Math.min(.45,load*.065);
 const at=modelWorld(lowest);at[1]=floor+.12;
 impactFX(at,incoming);
 msg(snap?'LANDING GEAR SNAPPED — prepare for a belly landing.':'HARD TOUCHDOWN — gear bounce; stabilize and flare.');
 return true;
}
// Emergency landing contact solver. p.y is the wheel reference, not the skin;
// a gear-up aircraft can legitimately have a negative reference height.
let bellySupportKey='',bellySupportFlight=null,bellySupportVertices=[];
function bellySupport(){
 const key=[aircraft,p.wingCuts?.[-1],p.wingCuts?.[1],p.wingDeformation?.[-1],p.wingDeformation?.[1],p.wingsFolded,JSON.stringify(p.lostTail||{}),JSON.stringify(p.dent||{})].join(':');
 if(p!==bellySupportFlight||key!==bellySupportKey){
  bellySupportFlight=p;bellySupportKey=key;
  const unique=new Map();
  for(const f of damagedFaces(aircraftFaces({gear:false,effects:false})))for(const v of f.v)unique.set(v.join(','),v);
  bellySupportVertices=[...unique.values()];
 }
 const axis=[p.right[1],p.up[1],p.forward[1]];let low=Infinity,point=[0,0,0];
 for(const v of bellySupportVertices){const y=dot(v,axis)+profile().height;if(y<low){low=y;point=v}}
 return {height:.035-low,point};
}
function bellyContactHeight(){return bellySupport().height}
function bellyCrash(reason){p.bellySkid=null;crash(reason);return true}
function scrapeSparks(pos,velocity){
 const fx=p.impactFX??=[];if(fx.length>60)return;
 for(let i=0;i<4;i++)fx.push({pos:pos.slice(),vel:add(mul(velocity,-.09),[Math.sin(i*7)*3,1.2+i*.6,Math.cos(i*7)*3]),life:.28+i*.06,max:.28+i*.06,spark:true});
}
function bellyImpact(floor,s,point,initial=false){
 const arm=add(modelWorld(point),mul([p.x,p.y+profile().height,p.z],-1));
 const contactVy=p.velocity[1]+cross(angularVelocity(),arm)[1],sink=Math.max(0,-contactVy);
 const speed=Math.hypot(p.velocity[0]-(s.deckVX||0),p.velocity[2]-(s.deckVZ||0));
 if(Math.hypot(sink,Math.abs(p.roll)*.22,Math.max(0,speed-profile().landingMax)*.13)>11.5||Math.abs(p.roll)>35||p.pitch< -19||p.pitch>27)return bellyCrash('severe airframe impact');
 const hard=sink>1.35;
 if(hard){
  const incoming=p.velocity.slice(),rebound=clamp(sink*(sink>7?.28:.48),.45,3.8);
  // Impact impulse, not a scripted takeoff: the next step integrates gravity.
  p.velocity[1]=Math.max(rebound,p.velocity[1]+sink*.72);
  const loss=clamp(sink*.017,.025,.23);
  p.velocity[0]=(p.velocity[0]-(s.deckVX||0))*(1-loss)+(s.deckVX||0);
  p.velocity[2]=(p.velocity[2]-(s.deckVZ||0))*(1-loss)+(s.deckVZ||0);
  const length=shadowDimensions[aircraft][1],span=shadowDimensions[aircraft][0];
  p.pitchRate=clamp(p.pitchRate+clamp(sink*point[2]/(length*length)*75,-13,13),-24,24);
  p.rollRate=clamp(p.rollRate-clamp(sink*point[0]/(span*span)*65,-16,16),-26,26);
  p.yawRate=clamp(p.yawRate+clamp(point[0]*sink*.16,-8,8),-12,12);
  p.structuralDamage=clamp(p.structuralDamage+sink*.032+Math.abs(p.roll)*.003,0,1);
  if(fighter()||!engineContact(point))damageAll(sink*.035);
  s.bounces=(s.bounces||0)+1;s.contact=false;p.gearGroundResponse=true;
  impactFX(modelWorld(point),incoming);
  if(sink>7.5&&Math.abs(point[0])>span*.65)shearWing(Math.sign(point[0]),'runway impact',point);
  msg('BELLY IMPACT — bouncing and scraping. Keep the wings level.');
 }else{
  p.velocity[1]=Math.max(0,p.velocity[1]);s.contact=true;
  if(initial){
   p.structuralDamage=clamp(p.structuralDamage+.025,0,1);
   if(fighter()||!engineContact(point))damageAll(.12);
   impactFX(modelWorld(point),p.velocity);
  }
 }
 if(p.structuralDamage>=.98)return bellyCrash('airframe failed during belly landing');
 return true;
}
function beginBellySlide(floor,deck=null){
 const sink=Math.max(0,-p.velocity[1]);
 if(sink>11.5||Math.abs(p.roll)>35||p.pitch< -19||p.pitch>27)return bellyCrash('severe airframe impact');
 const q=deck?shipPose(carrier):null;
 const s=p.bellySkid={deck:!!deck,deckVX:q?.velocity[0]||0,deckVZ:q?.velocity[2]||0,contact:false,bounces:0,spark:0};
 p.initialGlide=null;p.rotationAssist=0;p.ap=false;p.ab=false;p.ground=false;p.touch=false;p.th=0;p.engine=0;
 // Remaining deployed legs collapse rather than disappearing into the fuselage.
 if(p.gear&&p.legs?.some(l=>l.lost))for(let i=0;i<3;i++)if(!p.legs[i].lost)loseLeg(i,p.velocity);
 p.gear=false;$('throttle').value=0;
 const support=bellySupport(),height=floor+support.height;
 msg('EMERGENCY BELLY LANDING — airframe contact.');
 if(p.y<=height+.10){p.y=height;bellyImpact(floor,s,support.point,true)}
 p.v=Math.hypot(...p.velocity);p.vy=p.velocity[1];p.travel=p.v>.01?unit(p.velocity):p.forward.slice();
 return true;
}
function updateBellySlide(dt,framePad){
 const s=p.bellySkid;if(!s||s.stopped)return;
 const q=s.deck?shipPose(carrier):null;
 if(q){s.deckVX=q.velocity[0];s.deckVZ=q.velocity[2]}
 const gp=framePad||{},vx=s.deckVX||0,vz=s.deckVZ||0,speed=Math.hypot(p.velocity[0]-vx,p.velocity[2]-vz);
 const pc=clamp(axis('pitchUp','pitchDown')+axis('up','down')+(gp.pitch||0),-1,1);
 const rc=clamp(axis('rollRight','rollLeft')+axis('right','left')+(gp.roll||0),-1,1);
 const yc=clamp(axis('yawRight','yawLeft')+(gp.yaw||0),-1,1);
 // Contact damps rotation gradually. Airborne rebounds retain attitude and momentum.
 const damp=s.contact?4.5:1.3,authority=clamp(speed/65,0,1);
 const pitchGoal=(s.contact?-p.pitch*2.2:pc*8*authority),rollGoal=(s.contact?-p.roll*3:rc*9*authority);
 p.pitchRate=mix(p.pitchRate,pitchGoal,1-Math.exp(-dt*damp));
 p.rollRate=mix(p.rollRate,rollGoal,1-Math.exp(-dt*damp));
 p.yawRate=mix(p.yawRate,yc*7*authority,1-Math.exp(-dt*(s.contact?2.6:1)));
 rotateLocal(p.pitchRate*dt,p.rollRate*dt,p.yawRate*dt);
 p.velocity[1]-=9.81*dt;
 p.x+=p.velocity[0]*dt;p.z+=p.velocity[2]*dt;p.y+=p.velocity[1]*dt;
 if(q){const l=shipLocal(q,[p.x,p.y,p.z]);if(!deckArea(l[0],l[2])){s.deck=false;s.deckVX=s.deckVZ=0;s.contact=false;msg('BELLY LANDING — off the carrier deck.');return}}
 const floor=s.deck?carrier.deck:terrainHeight(p.x,p.z),support=bellySupport(),height=floor+support.height;
 if(!s.deck&&waterAt(p.x,p.z)!==null&&p.y<=height+.1){bellyCrash('airframe entered water during belly landing');return}
 if(p.y<=height){
  const was=s.contact;p.y=height;
  if(!bellyImpact(floor,s,support.point,false)||!p.bellySkid)return;
  if(s.contact){
   const surface=groundSurface();
   const braking=(s.deck||surface.type==='asphalt'?4.8:surface.type==='grass'?6.4:7.2)*(surface.wet?.78:1);
   const loss=Math.max(0,1-braking*dt/Math.max(.01,speed));
   p.velocity[0]=(p.velocity[0]-vx)*loss+vx;p.velocity[2]=(p.velocity[2]-vz)*loss+vz;
   const lateral=dot(p.velocity,p.right);p.yawRate=clamp(p.yawRate+lateral*dt*.15,-12,12);
   p.structuralDamage=clamp(p.structuralDamage+speed*dt*.000065,0,1);
   s.spark+=dt;if((!was||s.spark>.065)&&speed>3){s.spark=0;const at=modelWorld(support.point);scrapeSparks(at,p.velocity);addGroundMark('scrape',[at[0],floor+.21,at[2]],p.hd,clamp(speed/70,.2,.9))}
   if(speed<.65&&Math.abs(p.pitchRate)+Math.abs(p.rollRate)<1.8){s.stopped=true;p.velocity=[vx,0,vz];p.v=0;p.vy=0;finish('Aircraft stopped after emergency belly landing.');return}
  }
 }else s.contact=false;
 p.v=Math.hypot(...p.velocity);p.vy=p.velocity[1];p.travel=p.v>.01?unit(p.velocity):p.forward.slice();
 if(p.structuralDamage>=.98||Math.abs(p.roll)>50)bellyCrash('airframe failed during belly landing');
}
function runwayContact(dt){
 if(rocket()||floatplane()||p.velocity[1]>=0)return false;
 const x=p.x+p.velocity[0]*dt,z=p.z+p.velocity[2]*dt,a=airportAt(x,z);
 if(!a||p.y+p.velocity[1]*dt>a.elev+40)return false;
 const wheel=p.gear&&!p.gearLost;
 // The tail can graze the runway just before the main wheels. Resolve
 // that contact here instead of sending normal forward speed to breakup.
 const wheelY=wheel?wheelContactHeight():0;
 const bodyY=!wheel?bellyContactHeight():p.pitch>4||Math.abs(p.roll)>4?bodyContactHeight():0;
 const contact=a.elev+(wheel?Math.max(wheelY,bodyY):bodyY);
 if(p.y+p.velocity[1]*dt>contact||p.y<a.elev-5)return false;
 const rawHd=Math.abs(((p.hd-a.hd+540)%360)-180),hd=Math.min(rawHd,180-rawHd),sink=-p.velocity[1],ias=airData(p.y,p.v).ias;
 if(wheel&&bodyY>wheelY+.02&&Math.abs(p.roll)>=8&&Math.abs(p.roll)<32&&sink<8){
  const {point,height}=bellySupport(),side=Math.sign(point[0])||Math.sign(p.roll),incoming=p.velocity.slice();
  p.y=Math.max(p.y,a.elev+height);
  damageWing(side,clamp((Math.abs(p.roll)-7)*.018+sink*.025,.08,.42),'runway scrape');
  if(!fighter()&&Math.abs(point[0])<7)engineContact(point);
  const at=modelWorld(point);
  addGroundMark('scrape',[at[0],a.elev+.21,at[2]],p.hd,.8);
  p.rollRate-=side*clamp(3+sink*.65,3,9);p.velocity[1]=Math.max(.45,sink*.24);p.ground=false;p.touch=false;p.gearGroundResponse=true;p.bounced=true;
  scrapeSparks(modelWorld(point),incoming);impactFX(modelWorld(point),incoming);msg('WING / NACELLE SCRAPE — aircraft rebounding; level the wings.');return true;
 }
 if(wheel&&bodyY>wheelY+.02&&p.pitch>4&&p.pitch<21&&Math.abs(p.roll)<10&&sink<7){
  const arm=concorde()?26:fighter()?7:16;
  const scrape=bodyY-wheelY;
  p.structuralDamage=clamp(p.structuralDamage+scrape*.025,0,1);
  p.pitchRate=Math.min(p.pitchRate,-2);
  rotateLocal(-clamp((scrape+.05)/arm/rad,.25,3),0,0);
  p.y=Math.max(p.y,a.elev+bodyContactHeight());p.tailContact=true;
  if(!p.scraped){const at=modelWorld(bellySupport().point);impactFX(at,p.velocity);addGroundMark('scrape',[at[0],a.elev+.21,at[2]],p.hd,.56);p.scraped=true;msg('Tail scrape — ease the nose down.')}
  return true;
 }
 const local=airportLocal(a,x,z);if(rawHd>90){local[0]*=-1;local[1]=a.length-local[1]}recordContact(a.code,p.velocity,hd,...local,Math.min(300,a.length*.16));
 p.x=x;p.z=z;p.y=contact;
 if(!wheel||p.legs?.some(l=>l.lost))return beginBellySlide(a.elev);
 if(sink>2.8||ias>=profile().landingMax||Math.abs(p.roll)>12||hd>15){
  return hardGearResponse(a.elev,p.velocity,Math.sin(hd*rad)*p.v+Math.abs(p.roll)*.45+Math.max(0,ias-profile().landingMax)*.5);
 }
 loadStruts(sink);p.tireSlip=dot(p.velocity,p.right);p.v=Math.max(0,dot(p.velocity,[Math.sin(p.hd*rad),0,Math.cos(p.hd*rad)]));touchdownSmoke();
 p.y=a.elev;p.groundAirport=a.id;p.ap=false;p.ground=true;p.touch=true;p.initialGlide=null;p.gearCompression=clamp(sink*.08,0,.45);orient(p.hd,0);p.vy=0;p.velocity=groundVelocity();p.th=p.engine=0;$('throttle').value=0;msg('Touchdown — '+a.name+' · '+Math.round(sink*196.85)+' ft/min. Brake to stop.');return true;
}
function airportCollisionTerrain(previous,next){
 if(rocket()||floatplane())return false;
 const a=airportAt(next.center[0],next.center[2],2);if(!a)return false;
 const height=next.center[1]-profile().height-a.elev;
 return !!p.bellySkid||(!p.gear&&height<2&&height> -5)||p.tailContact||p.gearGroundResponse||(p.ground&&p.groundAirport===a.id)||(previous.ground&&!p.ground&&height>=0&&p.velocity[1]>0)||height>=-.05&&height<1.2&&p.gear&&Math.abs(p.roll)<15&&p.velocity[1]<0&&p.velocity[1]>-5.8;
}
// Shared runway/taxiway paint geometry. Surface rectangles are also used
// by tire friction, so taxiways and aprons are not merely decoration.
function airportBuildingSafe(a,x,z,w,d){
 const cx=a.x+x+w/2,cz=a.z+z+d/2,radius=Math.hypot(w,d)/2+35;
 return airportRunways(a).every(r=>{const [u,v]=airportLocal(r,cx,cz);return Math.abs(u)>r.width/2+radius+35||v< -radius-60||v>r.length+radius+60});
}
function airportCampus(a){
 if(a.campus)return a.campus;
 const blocks=[],stands=[],roads=[],aprons=[];
 const add=(x,z,w,d,h,col='#aebcc3',roof='#8199a5',detail='windows')=>{if(airportBuildingSafe(a,x,z,w,d))blocks.push({x,z,w,d,h,col,roof,detail})};
 const road=(x,z,u,v,width=27)=>roads.push([x,z,u,v,width]);
 const terminal=(x,z,w,d,h)=>{add(x,z,w,d,h);aprons.push([x-95,z-95,w+190,d+190])};
 for(const [x,z,w,d,h] of a.terminals||[[115,170,65,80,12],[150,285,45,35,16]]){
  terminal(x,z,w,d,h);
  if(a.style==='dfw'){
   // Stepped semicircular concourses surrounding a central landside court.
   for(let k=0;k<7;k++){const t=(k-3)*Math.PI/8,xx=x-25+Math.cos(t)*145,zz=z+d/2+Math.sin(t)*145;add(xx-22,zz-23,44,46,h-3,'#aab9bf','#b8c6ca');}
   road(x-95,z-120,x-95,z+d+120,34);
  }else if(a.style==='jfk'){
   add(x+30,z+d,w*.25,125,h-5);add(x+w*.66,z-90,w*.22,90,h-5);
   add(x-65,z+25,65,55,h-4);
  }else if(a.style==='lhr'){
   add(x+w*.25,z-115,45,115,h-5);add(x+w*.68,z+d,48,105,h-5);
   add(x-55,z+d*.22,55,d*.56,h-3);
  }else add(x+w,z+d*.2,35,35,Math.max(5,h-4));
  if(a.style)for(let k=0;k<Math.max(2,Math.floor(d/62));k++){
   const v=z+30+k*62;
   if(airportBuildingSafe(a,x+w+5,v,38,8)&&airportBuildingSafe(a,x+w+50,v-20,64,42)){
    add(x+w+5,v,38,8,5,'#94a6af','#71838a','');stands.push({x:x+w+84,z:v+4,hd:270});
   }
  }
  road(x-95,z+d/2,x+w+95,z+d/2,26);
  road(x+w+95,z-100,x+w+95,z+d+100,26);
 }
 // Connect each terminal apron to its nearest runway-side taxiway. Each
 // segment is a genuine paved rectangle, not a decorative centreline.
 for(const [x,z,w,d] of a.terminals||[[115,170,65,80],[150,285,45,35]]){
  const px=x+w+95,pz=z+d/2;let best=null;
  for(const r of airportRunways(a)){
   const [u,v]=airportLocal(r,a.x+px,a.z+pz),side=Math.sign(u||1)*(r.width/2+55),along=clamp(v,40,r.length-40),q=airportWorld(r,side,along),tx=q[0]-a.x,tz=q[2]-a.z,dist=Math.hypot(px-tx,pz-tz);
   if(!best||dist<best.dist)best={tx,tz,dist};
  }
  if(best)road(px,pz,best.tx,best.tz,28);
 }
 const ts=a.terminals||[[115,170,65,80,12],[150,285,45,35,16]];
 for(let i=1;i<ts.length;i++){const p=ts[i-1],q=ts[i];road(p[0]-95,p[1]+p[3]/2,q[0]-95,q[1]+q[3]/2,32)}
 const t=ts[0];add(t[0]-75,t[1]-135,18,18,a.style?52:24,'#b0b9bc','#526e7d');add(t[0]-80,t[1]-140,28,28,8,'#718b98','#c5d1d4');
 add(t[0]-190,t[1]-110,85,60,13,'#939fa5','#b5bfc1','hangar');
 add(t[0]-190,t[1]-35,85,48,11,'#89989f','#aebabc','hangar');
 return a.campus={blocks,stands,roads,aprons};
}
function airfieldPavement(a){
 if(a.pavement)return a.pavement;
 const out=[];const rect=(r,x,z,w,d,layer,color,paved=false)=>out.push({r,x,z,w,d,layer,color,paved,v:[[x,z],[x+w,z],[x+w,z+d],[x,z+d]].map(([u,v])=>airportWorld(r,u,v,r.elev+layer))});
 for(const r of airportRunways(a)){
  const w=r.width/2,L=r.length,side=w+55;
  rect(r,-w-24,-70,r.width+48,L+140,.06,'#7b8585',true);
  rect(r,-w,0,r.width,L,.17,'#3e474c',true);
  for(const s of [-1,1]){
   rect(r,s*side-13,30,26,L-60,.12,'#727a7e',true);
   rect(r,s*side-.55,30,1.1,L-60,.24,'#e9bd55');
   rect(r,s*(w-2)-.65,0,1.3,L,.26,'#f0f0e7');
   for(let z=100;z<L-50;z+=Math.max(400,L/6))rect(r,s<0?-side:w,z,side-w,24,.12,'#727a7e',true);
  }
  for(let z=80;z<L-70;z+=65)rect(r,-.65,z,1.3,30,.27,'#eeeee5');
  for(const z of [12,L-36])for(let x=-w+4;x<w-3;x+=5)rect(r,x,z,2.7,24,.28,'#f4f4e9');
  for(const z of [280,L-310])for(const s of [-1,1])rect(r,s*w*.48-2.5,z,5,30,.28,'#e9e9df');
 }
 const campus={x:a.x,z:a.z,hd:0,elev:a.elev};
 const plan=airportCampus(a);
 for(const [x,z,w,d] of plan.aprons)rect(campus,x,z,w,d,.105,'#9ca3a4',true);
 for(const [x,z,u,v,width] of plan.roads){const len=Math.hypot(u-x,v-z);if(len<1)continue;const r={x:a.x+x,z:a.z+z,elev:a.elev,hd:Math.atan2(u-x,v-z)/rad};rect(r,-width/2,0,width,len,.135,'#747f83',true);rect(r,-.55,0,1.1,len,.245,'#e5bc52');}
 for(const g of plan.stands){rect(campus,g.x-32,g.z-25,64,50,.145,'#abb0af',true);rect(campus,g.x-28,g.z-.65,56,1.3,.29,'#edc655');rect(campus,g.x-28,g.z-8,1.3,16,.29,'#edc655');}
 const terminals=a.terminals||[[115,170,65,80,12],[150,285,45,35,16]];
 for(const [x,z,w,d] of terminals){
  rect(campus,x-70,z-70,w+140,d+140,.11,'#8c9294',true);
  for(let k=0;k<Math.max(2,Math.floor(d/52));k++){const v=z+25+k*52;rect(campus,x+w+8,v,48,1.2,.25,'#e9be58');rect(campus,x+w+49,v-8,1.2,17,.25,'#e9be58')}
 }
 // Sort the static layers once; the runway remains continuous at taxi crossings.
 return a.pavement=out.sort((x,y)=>x.layer-y.layer);
}
function airportPaved(x,z){
 for(const a of airports.slice(1)){
  if(Math.abs(x-a.x)>7500||Math.abs(z-a.z)>7500)continue;
  for(const q of airfieldPavement(a)){if(!q.paved)continue;const [u,v]=airportLocal(q.r,x,z);if(u>=q.x&&u<=q.x+q.w&&v>=q.z&&v<=q.z+q.d)return true}
 }
 return false;
}
function drawAdditionalAirports(){
 for(const a of airports.slice(1)){
  if(Math.hypot(a.x-cam.x,a.z-cam.z)>renderRange('airport')+6500)continue;
  const faces=airfieldPavement(a);
  if(gpuFrame)gpuStatic(a,()=>faces);else for(const q of faces)poly(q.v,q.color);
  for(const r of airportRunways(a))for(const s of [-1,1])for(let z=0;z<r.length;z+=120)airportLight(airportWorld(r,s*(r.width/2+3),z,r.elev+.4),1.4,'#fffbd2');
 }
}
// Rotate around the lowest actual wheel/body point rather than the origin.
function runwayRotationClearance(){
 const mesh=currentAirframeTriangles().concat(p.gear?gearMesh(true):[]);let lowest=0;
 for(const t of mesh)for(const v of t.v)lowest=Math.min(lowest,profile().height+dot(v,[p.right[1],p.up[1],p.forward[1]]));
 return -lowest+.35;
}
