'use strict';

// 737-800W, meters. X is starboard, Y is up, Z is forward.
// Boeing D6-58325-7 rev B §§2.2.6, 2.3.3; contours use the three-view in
// D6-58325-6 rev A §2.2.12. The simulator's origin sits ahead of the mains.
const boeing737Dimensions={
 nose:17.19,tail:-22.28,span:35.79,tailSpan:14.35,tailHeight:12.55,
 centerHeight:3.48,bodyWidth:3.76,engineX:4.83,fanRadius:61*.0254/2,
 mainX:2.86,mainZ:-2.50,noseZ:13.10,mainTire:.54,noseTire:.36
};
const boeing737Body=[
 // Z, center Y, half-width, upper and lower radii
 [-20.83,.79,.03,.035,.035],[-20.33,.77,.25,.20,.18],[-19.3,.63,.49,.39,.35],
 [-17.7,.50,.80,.61,.72],[-16.0,.35,1.09,.93,1.04],[-14.2,.20,1.40,1.31,1.46],
 [-12,.09,1.65,1.67,1.80],[-9,.04,1.83,1.93,1.96],[-6,.04,1.88,1.98,1.98],
 [7,.04,1.88,1.98,1.98],[10.9,.04,1.88,1.98,1.98],[12.75,.06,1.83,1.92,1.91],
 [13.72,.09,1.72,1.77,1.84],[14.50,.10,1.54,1.58,1.74],[15.16,.08,1.33,1.34,1.58],
 [15.70,-.04,1.11,1.06,1.34],[16.16,-.17,.90,.79,1.11],[16.55,-.30,.67,.58,.87],
 [16.86,-.41,.44,.39,.60],[17.08,-.50,.22,.21,.35],[17.19,-.52,.015,.025,.03]
];
const boeingWingStations=[
 // Semispan, center Y, leading Z, trailing Z, maximum thickness
 [1.10,-.78,3.36,-4.30,.87],[1.88,-.73,2.33,-4.30,.77],
 [4.83,-.64,.20,-4.30,.65],[5.60,-.60,-.25,-4.30,.59],
 [8.75,-.40,-1.93,-5.25,.43],[12.30,-.17,-3.80,-6.29,.28],
 [15.20,.07,-5.30,-7.14,.20],[16.72,.21,-6.15,-7.43,.17],
 [17.10,.30,-6.43,-7.53,.14]
];
const boeingTailStations=[
 [.47,1.14,-16.0,-19.88,.38],[1.72,1.22,-16.83,-20.24,.36],
 [4.80,1.63,-19.16,-21.43,.22],[boeing737Dimensions.tailSpan/2,1.96,-21.28,boeing737Dimensions.tail,.10]
];
const boeingFinStations=[
 [1.02,0,-11.25,-20.05,.52],[2.44,0,-15.19,-20.17,.56],
 [8.63,0,-19.73,-21.34,.22],[boeing737Dimensions.tailHeight-boeing737Dimensions.centerHeight,0,-20.31,-21.46,.10]
];
const boeingWingPaint=['#dce3e7','#aab9c4','#8699a7'];
const boeingPanelPaint=['#d5dee4','#a2b3bf','#738a9b'];
const boeingFinPaint=['#1c4e74','#245a80','#214765'];
const boeingTirePaint=['#252b31','#2e363d','#182027'];

function boeingSample(stations,station){
 const i=stations.findIndex(row=>row[0]>=station);
 if(i<=0)return i===0?stations[0]:stations.at(-1);
 const a=stations[i-1],b=stations[i],t=(station-a[0])/(b[0]-a[0]);
 return a.map((value,j)=>mix(value,b[j],t));
}
function boeingBodyPoint(z,azimuth,offset=0){
 const [,y,rx,upper,lower]=boeingSample(boeing737Body,z);
 const s=Math.sin(azimuth),c=Math.cos(azimuth);
 return [(rx+offset)*c,y+((s>=0?upper:lower)+offset)*s,z];
}
function boeingPaintPatch(dst,outline,color,offset,decals=false){
 const points=outline.map(([z,a])=>boeingBodyPoint(z,a,offset));
 const [z,a]=outline.reduce(([z,a],[u,v])=>[z+u/outline.length,a+v/outline.length],[0,0]);
 const center=boeingBodyPoint(z,a,offset);
 const normal=[Math.cos(a),Math.sin(a),0];
 if(!decals){dst.push({v:points,color,cullNormal:normal});return}
 for(let i=0;i<points.length;i++){
  dst.push({v:[center,points[i],points[(i+1)%points.length]],color,decalNormal:normal});
 }
}
function boeingPaintOutline(dst,z,a,width,height,color){
 // Beveled corners and two samples per side let the border follow the skin.
 const shape=[[-.5,-.35],[-.42,-.5],[0,-.5],[.42,-.5],[.5,-.35],[.5,0],
  [.5,.35],[.42,.5],[0,.5],[-.42,.5],[-.5,.35],[-.5,0]];
 const point=([u,v],inset)=>[z+u*(width-inset),a+v*(height-inset*.55)];
 for(let i=0;i<shape.length;i++){
  const p=shape[i],q=shape[(i+1)%shape.length];
  boeingPaintPatch(dst,[point(p,0),point(q,0),point(q,.036),point(p,.036)],color,.017,true);
 }
}
function boeingFuselage(dst){
 const cabinLower=.214,cabinUpper=.382,n=28;
 const glassBands=[[cabinLower,cabinUpper],[Math.PI-cabinUpper,Math.PI-cabinLower]];
 const angles=[...Array.from({length:n+1},(_,i)=>i*2*Math.PI/n)
  .filter(a=>!glassBands.some(([lo,hi])=>a>lo&&a<hi)),...glassBands.flat()].sort((a,b)=>a-b);
 const zValues=[...new Set([...boeing737Body.map(([z])=>z),-4.5,-2,0,2,4.5,8.5])]
  .sort((a,b)=>a-b);
 const skin=(z0,z1,a,b,color)=>{
  dst.push({v:[[z0,a],[z0,b],[z1,b],[z1,a]].map(([z,a])=>boeingBodyPoint(z,a)),color,winding:1});
 };
 for(let i=1;i<angles.length;i++){
  const a=angles[i-1],b=angles[i];
  if(glassBands.some(([lo,hi])=>a===lo&&b===hi))continue;
  const color=Math.sin((a+b)/2)<-.41?'#b6c8d5':'#edf2f5';
  for(let j=1;j<zValues.length;j++)skin(zValues[j-1],zValues[j],a,b,color);
 }
 // The cabin windows are inset colors in the fuselage skin. Both renderers
 // see the same mesh, including the corners of the curved window band.
 const windows=[];
 for(let z=-13.64;z<=11.35;z+=.503)
  if(![.67,-.39].some(exit=>Math.abs(z-exit)<.35))windows.push(z);
 const halfWidth=.127;
 for(const [low,high] of glassBands){
  let last=zValues[0];
  const plainTo=end=>{
   const rings=[last,...zValues.filter(z=>z>last&&z<end),end];
   for(let j=1;j<rings.length;j++)skin(rings[j-1],rings[j],low,high,'#edf2f5');
  };
  for(const z of windows){
   const left=z-halfWidth,right=z+halfWidth,bevel=.033,y=.041;
   plainTo(left);
   const points=[[left,low+y],[left,high-y],[left+bevel,high],[right-bevel,high],
    [right,high-y],[right,low+y],[right-bevel,low],[left+bevel,low]];
   boeingPaintPatch(dst,points,'#324c5d',0);
   for(const [a,b,c] of [
    [[left,low],points[0],points[7]],[[left,high],points[2],points[1]],
    [[right,low],points[6],points[5]],[[right,high],points[4],points[3]]
   ])boeingPaintPatch(dst,[a,b,c],'#edf2f5',0);
   last=right;
  }
  plainTo(zValues.at(-1));
 }
 for(const z of [zValues[0],zValues.at(-1)]){
  face(dst,angles.slice(0,-1).map(a=>boeingBodyPoint(z,a)),z>0?'#edf2f5':'#54616a');
 }
 // Angular windshield panes wrap from the nose onto both sides of the flight deck.
 const glazing=[
  [[16.39,1.55],[15.49,1.55],[15.43,1.11],[16.17,1.00]],
  [[16.10,.97],[15.38,1.07],[14.86,.83],[15.23,.57],[15.82,.63]],
  [[15.74,.59],[15.17,.53],[14.81,.79],[14.49,.68],[14.95,.46]]
 ];
 for(const side of [-1,1]){
  const az=a=>side===1?a:Math.PI-a;
  for(const [i,pane] of glazing.entries()){
   boeingPaintPatch(dst,pane.map(([z,a])=>[z,az(a)]),'#758d9b',.033,true);
   const [z,a]=pane.reduce(([z,a],[u,v])=>[z+u/pane.length,a+v/pane.length],[0,0]);
   boeingPaintPatch(dst,pane.map(([u,v])=>[mix(z,u,.88),az(mix(a,v,.85))]),i===0?'#233946':'#294350',.043,true);
  }
  const doorZ=[12.06,-14.68];
  for(const z of doorZ){
   boeingPaintOutline(dst,z,az(.075),.94,1.07,'#718594');
   boeingPaintPatch(dst,[[z-.27,az(.15)],[z-.08,az(.15)],[z-.08,az(.128)],[z-.27,az(.128)]],'#637783',.026,true);
  }
  for(const z of [0.67,-.39])boeingPaintOutline(dst,z,az(.275),.67,.45,'#718594');
  if(side>0)for(const z of [8.6,-11.05])boeingPaintOutline(dst,z,az(-.78),1.25,.29,'#738997');

 }
 // Pair of cabin-floor antenna blades and the APU exhaust at the tail cone.
 slab(dst,[[-.055,1.89,5.6],[.055,1.89,5.6],[.041,2.25,5.44],[-.041,2.10,5.0]],.09,'#e5eaef','#8f9fa9','#a8bac4');
 disc(dst,0,.79,-20.835,.027,.032,'#222e38',12);
}

const boeingAirfoil=[[0,.07],[.035,.48],[.12,.86],[.28,1],[.49,.88],[.67,.66],[.81,.47],[.92,.27],[1,.055]];
function boeingFoil(stations,side,vertical=false){
 return (x,chord,skin=0)=>{
  const [,center,lead,trail,height]=boeingSample(stations,x);
  const thickness=height*boeingSample(boeingAirfoil,chord)[1]/2;
  const y=center+skin*thickness;
  const z=mix(lead,trail,chord);
  return vertical?[y,x,z]:[side*x,y,z];
 };
}
function boeingStrip(point,lo,hi,start,end,color,closeEnds=false){
 const chords=[start,...boeingAirfoil.map(([c])=>c).filter(c=>c>start&&c<end),end];
 const top=chords.map(c=>[point(lo,c,1),point(hi,c,1)]);
 const bottom=chords.map(c=>[point(lo,c,-1),point(hi,c,-1)]);
 const faces=[];
 for(let i=1;i<chords.length;i++){
  const [a,b]=top[i-1],[c,d]=top[i],[e,f]=bottom[i-1],[g,h]=bottom[i];
  const normal=cross(add(b,mul(a,-1)),add(d,mul(a,-1)));
  const winding=dot(normal,add(a,mul(e,-1)))<0?-1:1;
  faces.push({v:[a,b,d,c],color:color[0],winding},{v:[e,g,h,f],color:color[1],winding});
  if(closeEnds){face(faces,[a,c,g,e],color[2]);face(faces,[b,f,h,d],color[2])}
 }
 for(const i of [0,chords.length-1]){
  face(faces,[top[i][0],bottom[i][0],bottom[i][1],top[i][1]],color[2]);
 }
 return faces;
}
function boeingTag(faces,tag){return faces.map(f=>({...f,...tag}))}
function boeingRotation([ox,oy,oz],[ax,ay,az],angle){
 if(!angle)return v=>v;
 const c=Math.cos(angle*rad),s=Math.sin(angle*rad);
 return ([vx,vy,vz])=>{
  const x=vx-ox,y=vy-oy,z=vz-oz,d=(ax*x+ay*y+az*z)*(1-c);
  return [ox+x*c+(ay*z-az*y)*s+ax*d,oy+y*c+(az*x-ax*z)*s+ay*d,oz+z*c+(ax*y-ay*x)*s+az*d];
 };
}
function boeingHinge(point,lo,hi,chord){
 const origin=point(lo,chord),end=point(hi,chord);
 return {origin,axis:unit(add(end,mul(origin,-1)))};
}
function boeingPanel(point,stations,lo,hi,front,end,paint,tag){
 const edges=[lo,...stations.filter(x=>x>lo&&x<hi),hi];
 const faces=[];
 for(let i=1;i<edges.length;i++){
  faces.push(...boeingStrip(point,edges[i-1],edges[i],front,end,paint,i===1||i===edges.length-1));
 }
 return boeingTag(faces,tag);
}

function boeingWing(body,surfaces,side){
 const tag={wingSide:side},point=boeingFoil(boeingWingStations,side);
 const flaps=[[1.99,5.36,.742],[5.79,12.12,.748]];
 const slats=[[5.79,7.81],[7.85,10.31],[10.35,12.96],[13.0,16.68]];
 const kruegers=[[2.03,3.30],[3.34,4.55]];
 const aileron=[12.24,16.65,.755];
 const stations=[...new Set([...boeingWingStations.map(([x])=>x),...flaps.flatMap(s=>s.slice(0,2)),
  ...slats.flat(),...kruegers.flat(),...aileron.slice(0,2)])].sort((a,b)=>a-b);
 for(let i=1;i<stations.length;i++){
  const lo=stations[i-1],hi=stations[i];
  const leading=slats.some(([a,b])=>lo>=a&&hi<=b);
  const trailing=[...flaps,aileron].find(([a,b])=>lo>=a&&hi<=b);
  body.push(...boeingTag(boeingStrip(point,lo,hi,leading?.134:0,trailing?.[2]??1,boeingWingPaint,
   i===1||i===stations.length-1),tag));
 }
 const [ailLo,ailHi,ailHinge]=aileron;
 surfaces.push({...boeingHinge(point,ailLo,ailHi,ailHinge),deflection:{roll:20},
  faces:boeingPanel(point,stations,ailLo,ailHi,ailHinge+.003,1,boeingPanelPaint,{...tag,control:'aileron'})});
 for(const [lo,hi] of slats){
  const {origin,axis}=boeingHinge(point,lo,hi,.134);
  surfaces.push({
   faces:boeingPanel(point,stations,lo,hi,0,.132,boeingWingPaint,{...tag,control:'slat'}),
   pose({flap}){
    if(!flap)return;
    const travel=clamp(flap/18,0,1),rotate=boeingRotation(origin,axis,side*12*travel);
    return v=>{const [x,y,z]=rotate(v);return [x,y-.062*travel,z+.12*travel]};
   }
  });
 }
 for(const [lo,hi] of kruegers){
  const {origin,axis}=boeingHinge(point,lo,hi,.035);
  const panel=(x,c,s)=>{const [u,y,z]=point(x,c,-1);return [u,y-.020+s*.012,z]};
  surfaces.push({
   faces:boeingPanel(panel,stations,lo,hi,.035,.192,boeingPanelPaint,{...tag,control:'krueger'}),
   pose({flap}){if(flap)return boeingRotation(origin,axis,-side*135*clamp(flap/14,0,1))}
  });
 }

 for(const [lo,hi,hinge] of flaps){
  const {origin,axis}=boeingHinge(point,lo,hi,hinge);
  const tabHinge=boeingHinge(point,lo,hi,.907);
  // The cove curves over the flap nose, concealing most of the sightline at low detents.
  const flapPoint=(x,c,s)=>{
   const [u,y,z]=point(x,c,s);
   return [u,y-s*.028*clamp(1-(c-hinge)/.066,0,1),z];
  };
  const move=flap=>{
   const t=clamp(flap/30,0,1),rotate=boeingRotation(origin,axis,-side*flap);
   return v=>{const [x,y,z]=rotate(v);return [x,y-.17*t,z-(hi<6?.27:.24)*t]};
  };
  const flapTag={...tag,control:'flap'};
  surfaces.push({
   faces:boeingPanel(flapPoint,stations,lo,hi,hinge-.004,.907,boeingPanelPaint,flapTag),
   pose:({flap})=>{if(flap)return move(flap)}
  },{
   faces:boeingPanel(point,stations,lo,hi,.909,1,boeingPanelPaint,{...tag,control:'flapTab'}),
   pose({flap}){
    if(!flap)return;
    const t=clamp(flap/30,0,1),flapMove=move(flap),tabMove=boeingRotation(tabHinge.origin,tabHinge.axis,-side*9*t);
    return v=>{const [x,y,z]=flapMove(tabMove(v));return [x,y-.035*t,z-.067*t]};
   }
  });
  for(const x of [mix(lo,hi,.25),mix(lo,hi,.77)]){
   const [u,y,z]=point(x,hinge,-1);
   const pod=[];
   // Keep the fixed fairing forward of the cove. The exposed track moves below the flap.
   tube(pod,[[u,y-.24,z-.065,.026,.028],[u,y-.22,z+.20,.126,.105],
    [u,y-.17,z+.59,.154,.146],[u,y-.12,z+.92,.115,.095],[u,y-.088,z+1.23,.023,.027]],8,'#a9bcc9');
   body.push(...boeingTag(pod,{...tag,flapFairing:true}));
   const track=[];
   boeingRod(track,[u,y-.205,z+.53],[u,y-.084,z-.245],.051,.045,'#6a8294',6);
   surfaces.push({
    faces:boeingTag(track,{...tag,control:'flapTrack'}),
    pose({flap}){
     if(!flap)return;
     const t=clamp(flap/30,0,1);
     return v=>{
      const aft=clamp((z+.45-v[2])/.70,0,1);
      return [v[0],v[1]-.155*t*aft,v[2]-.27*t*aft];
     };
    }
   });
  }
 }

 const spoilers=[[2.15,3.99,true],[4.06,5.40,false],[5.85,7.17,false],
  [7.24,8.62,false],[8.69,10.17,false],[10.24,11.74,true]];
 for(const [lo,hi,groundOnly] of spoilers){
  const spoiler=(x,c,s=0)=>{const [u,y,z]=point(x,c,1);return [u,y+.009+s*.007,z]};
  const {origin,axis}=boeingHinge(spoiler,lo,hi,.559);
  surfaces.push({
   faces:boeingPanel(spoiler,stations,lo,hi,.559,.732,['#cad6de','#8d9eac','#728898'],{...tag,control:'spoiler'}),
   pose({roll}){
    const bank=groundOnly?0:Math.max(0,roll*side)*19*controlHealth('aileron',side);
    const lift=groundOnly?p.ground?53:0:p.ground?48:32;
    const angle=side*Math.max(bank,lift*(p.boeingSpoiler??0));
    if(angle)return boeingRotation(origin,axis,angle);
   }
  });
 }
 const winglet=[
  [17.06,.30,-6.40,-7.51,.12],[17.28,.40,-6.51,-7.64,.108],
  [17.47,.74,-6.68,-7.75,.091],[17.56,1.17,-6.87,-7.91,.082],
  [17.64,1.71,-7.06,-8.06,.069],[17.77,2.35,-7.33,-8.25,.052],
  [17.895,3.16,-7.68,-8.50,.0]
 ];
 const tip=(height,c,s)=>{
  const [x,y,lead,trail,t]=boeingSample(winglet,height);
  return [side*(x+s*t*.5),y,mix(lead,trail,c)];
 };
 for(let i=1;i<winglet.length;i++){
  body.push(...boeingTag(boeingStrip(tip,winglet[i-1][0],winglet[i][0],0,1,boeingFinPaint,i===1||i===winglet.length-1),tag));
 }
}
function boeingTail(body,surfaces,side){
 const vertical=side===0,stations=vertical?boeingFinStations:boeingTailStations,point=boeingFoil(stations,side,vertical);
 const [lo,hi,hinge]=vertical?[2.52,8.94,.715]:[1.03,7.03,.704];
 const edges=[...stations.map(([x])=>x),lo,hi].sort((a,b)=>a-b);
 const tag={tailSection:vertical?'fin':side<0?'left':'right'};
 const color=vertical?boeingFinPaint:boeingWingPaint;
 for(let i=1;i<edges.length;i++){
  const a=edges[i-1],b=edges[i];
  body.push(...boeingTag(boeingStrip(point,a,b,0,a>=lo&&b<=hi?hinge:1,color,i===1||i===edges.length-1),tag));
 }
 surfaces.push({...boeingHinge(point,lo,hi,hinge),deflection:vertical?{rudder:-29}:{pitch:side*25},
  faces:boeingPanel(point,edges.filter(x=>x>lo&&x<hi),lo,hi,hinge+.003,1,vertical?boeingFinPaint:boeingPanelPaint,
   {...tag,control:vertical?'rudder':'elevator'})});
}

function boeingRod(dst,from,to,r0,r1,color,segments=10){
 const axis=unit(add(to,mul(from,-1))),u=unit(cross(axis,Math.abs(axis[1])>.85?[1,0,0]:[0,1,0])),w=cross(axis,u);
 const ring=(center,r)=>Array.from({length:segments},(_,i)=>{
  const t=2*Math.PI*i/segments;
  return add(center,add(mul(u,r*Math.cos(t)),mul(w,r*Math.sin(t))));
 });
 const a=ring(from,r0),b=ring(to,r1);
 for(let i=0;i<segments;i++){
  const j=(i+1)%segments;
  face(dst,[a[i],a[j],b[j],b[i]],color);
 }
 face(dst,a.slice().reverse(),color);face(dst,b,color);
}

function boeingEngine(body,side){
 const x=side*boeing737Dimensions.engineX,y=-1.81;
 const shell=[],sleeve=[],cascade=[];
 // The nacelle is flattened below the fan centerline for ground clearance.
 const ring=([z,rx,ry,low],i,n)=>{
  const a=2*Math.PI*i/n,s=Math.sin(a);
  const floor=Math.max(-.90,s);
  return [x+rx*Math.cos(a),y+(s<0?low*floor:ry*s),z];
 };
 const surface=(dst,rows,colors,n=22)=>{
  for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){
   const v=[ring(rows[j-1],i,n),ring(rows[j-1],i+1,n),ring(rows[j],i+1,n),ring(rows[j],i,n)];
   face(dst,v,colors[j-1]||colors.at(-1));
  }
 };
 const mouth=[3.83,1.066,1.00,1.13],lip=[3.71,1.173,1.055,1.17];
 const belt=[2.76,1.225,1.075,1.207],joint=[1.79,1.159,1.045,1.182];
 const aft=[.80,.96,.98,1.025];
 surface(shell,[mouth,lip,belt,joint],['#aebfc9','#e0e8ec','#d3dfe7']);
 const fan=boeing737Dimensions.fanRadius;
 surface(shell,[[3.86,.888,.858,.960],[3.64,.831,.807,.901],[3.14,fan,fan,fan/.90]],
  ['#abbac1','#667b89']);
 surface(shell,[mouth,[3.86,.888,.858,.960]],['#d0dce2']);
 surface(sleeve,[joint,[1.18,1.092,1.021,1.134],aft],['#e1e8ed','#d2dfe7']);
 surface(shell,[[1.0,.879,.900,.958],[.42,.774,.763,.821],[-.13,.554,.551,.612]],['#8799a6','#627988']);
 surface(shell,[[.42,.53,.53,.59],[-.13,.49,.505,.55],[-.79,.34,.33,.36],[-1.0,.14,.14,.155]],
  ['#6d8190','#bac8cd','#889ca6']);
 disc(shell,x,y,-.99,.145,.145,'#485d6b',18);
 disc(shell,x,y,3.05,fan+.003,fan+.003,'#273742',24);
 for(let i=0;i<20;i++){
  const a=2*Math.PI*i/20;
  const along=(r,z)=>[x+Math.cos(a)*r*1.12,y+Math.sin(a)*r*1.13,z];
  const bar=[];
  boeingRod(bar,along(.997,1.772),along(.997,1.25),.021,.021,i%2?'#6f8493':'#394e5b',4);
  cascade.push(...bar);
 }
 // Swept pylon rooted into the lower wing, with a smooth transition into the cowl.
 const pylon=[
  [2.30,-.97,-1.16,.18],[1.53,-.44,-1.15,.27],[.55,-.39,-1.25,.33],[-.90,-.53,-1.34,.30],[-2.08,-.64,-1.17,.12]
 ];
 for(let i=1;i<pylon.length;i++){
  const points=([z,hi,lo,half])=>[[x-half,lo,z],[x+half,lo,z],[x+half*.72,hi,z],[x-half*.72,hi,z]];
  const a=points(pylon[i-1]),b=points(pylon[i]);
  for(let j=0;j<4;j++)face(shell,[a[j],a[(j+1)%4],b[(j+1)%4],b[j]],'#acbec9');
  if(i===1)face(shell,a,'#acbec9');
  if(i===pylon.length-1)face(shell,b,'#acbec9');
 }
 const rotor=[];
 const hubArm=(angle,r,z)=>[x+r*Math.cos(angle),y+r*Math.sin(angle),z];
 for(let i=0;i<24;i++){
  const a=i*2*Math.PI/24;
  face(rotor,[hubArm(a,.18,3.149),hubArm(a+.12,.47,3.142),hubArm(a+.25,fan,3.133),
   hubArm(a+.13,fan,3.135),hubArm(a-.004,.47,3.159),hubArm(a-.085,.19,3.165)],i%3?'#849ba7':'#a4bac4');
 }
 tube(rotor,[[x,y,3.138,.198,.198],[x,y,3.25,.17,.17],[x,y,3.39,.098,.098],[x,y,3.43,.035,.035]],16,'#576973');
 disc(rotor,x,y,3.432,.037,.037,'#bfcdd4',12);
 const station={station:x};
 body.push(...boeingTag(shell,station));
 return {x,y,sleeve:boeingTag(sleeve,station),cascade:boeingTag(cascade,station),rotor:boeingTag(rotor,station)};
}

function boeingWheel([x,y,z],radius,halfWidth,segments){
 const tire=[],hub=[];
 const ring=(offset,r,i)=>{
  const a=i*2*Math.PI/segments;
  return [x+offset,y+Math.cos(a)*r,z+Math.sin(a)*r];
 };
 const rows=[[-halfWidth,radius*.84],[-halfWidth*.78,radius*.976],[-halfWidth*.48,radius],
  [halfWidth*.48,radius],[halfWidth*.78,radius*.976],[halfWidth,radius*.84]];
 for(let i=0;i<segments;i++)for(let j=1;j<rows.length;j++){
  face(tire,[ring(...rows[j-1],i),ring(...rows[j-1],i+1),ring(...rows[j],i+1),ring(...rows[j],i)],
   boeingTirePaint[j===3?0:1]);
 }
 for(const side of [-1,1]){
  const disc=(offset,r)=>Array.from({length:segments},(_,i)=>ring(side*offset,r,i));
  face(tire,disc(halfWidth+.001,radius*.843),boeingTirePaint[2]);
  face(hub,disc(halfWidth+.007,radius*.503),'#9cafba');
  face(hub,disc(halfWidth+.013,radius*.31),'#4d626f');
  face(hub,disc(halfWidth+.019,radius*.17),'#bbc8cd');
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3,rx=radius*.407;
   const b=[x+side*(halfWidth+.019),y+rx*Math.cos(a),z+rx*Math.sin(a)];
   face(hub,Array.from({length:6},(_,j)=>{
    const t=j*Math.PI/3;
    return [b[0],b[1]+radius*.047*Math.cos(t),b[2]+radius*.047*Math.sin(t)];
   }),'#405362');
  }
 }
 return {center:[x,y,z],tire,hub};
}
function boeingGearLegs(){
 const d=boeing737Dimensions;
 return [-1,0,1].map(side=>{
  const x=side*d.mainX,z=side?d.mainZ:d.noseZ;
  const radius=side?d.mainTire:d.noseTire,axle=-d.centerHeight+radius;
  const anchor=[x,side?-1.68:-1.24,z],piston=[x,axle+.26,z];
  const strut=[];
  boeingRod(strut,[x,side?-1.17:-1.28,z],piston,side?.143:.102,side?.096:.076,'#aebfc9');
  boeingRod(strut,piston,[x,axle,z],side?.085:.064,side?.077:.055,'#d3dee3');
  boeingRod(strut,[x-(side?.47:.34),axle,z],[x+(side?.47:.34),axle,z],side?.084:.059,side?.084:.059,'#596d7a');
  boeingRod(strut,[x+(side?.29:.069),anchor[1]+.04,z+.44],[x,axle+.18,z],.045,.057,'#8fa6b4');
  boeingRod(strut,[x,axle+.44,z-.19],[x,axle+.15,z-.06],.045,.044,'#728a99',7);
  if(side)slab(strut,[[x+side*.20,-1.55,z+.50],[x+side*.21,-1.55,z-.57],
   [x+side*.22,axle+.38,z-.53],[x+side*.20,axle+.34,z+.45]],.08,'#bacad4','#a1b5c3','#758d9c',0);
  const scale=side?.276:.212,halfWidth=side?.166:.106;
  const wheels=[-scale,scale].map(a=>boeingWheel([x+a,axle,z],radius,halfWidth,16));
  const contacts=[-scale,scale].map(a=>[x+a,-d.centerHeight,z]);
  // Wide tread rings make a compact swept-contact mesh with the same radius and axle.
  const collision=contacts.flatMap(([u])=>{
   const v=(offset,i)=>[u+offset,axle-radius*Math.cos(i*Math.PI/4),z+radius*Math.sin(i*Math.PI/4)];
   return Array.from({length:8},(_,i)=>({v:[v(-halfWidth,i),v(halfWidth,i),v(halfWidth,i+1),v(-halfWidth,i+1)],color:'#303944'}));
  });
  return {side,anchor,radius,wheels,strut,contacts,collision};
 });
}
function boeingWheelWellDetails(body){
 // Wing-to-body fairing follows the wheel wells and closes the roots around the legs.
 const contours=[
  [-7.75,1.30,-.98,.76,.67],[-6.48,1.85,-1.10,.72,.65],[-4.02,3.14,-1.19,.72,.74],
  [-1.90,3.22,-1.16,.69,.76],[-.20,2.54,-1.11,.65,.72],[2.40,1.86,-.97,.70,.60],[4.42,1.39,-.95,.74,.57]
 ];
 const n=24;
 const ring=([z,rx,y,upper,lower],i)=>{
  const t=i*2*Math.PI/n,s=Math.sin(t);
  return [rx*Math.cos(t),y+(s>=0?upper:lower)*s,z];
 };
 for(let j=1;j<contours.length;j++)for(let i=0;i<n;i++){
  face(body,[ring(contours[j-1],i),ring(contours[j-1],i+1),ring(contours[j],i+1),ring(contours[j],i)],'#acbfcc');
 }
}
function boeingNoseDoors(){
 const z=boeing737Dimensions.noseZ;
 return [-1,1].map(side=>{
  const outline=[[side*.024,-1.861,z-1.00],[side*.42,-1.817,z-.96],
   [side*.37,-1.695,z+1.48],[side*.024,-1.714,z+1.59]];
  const faces=[];
  slab(faces,outline,.038,'#a7bdcd','#b2c3ce','#677f8e');
  return {side,faces,hinge:[side*.40,-1.80,z]};
 });
}
function buildBoeing737(){
 const body=[],surfaces=[],engines=[];
 boeingFuselage(body);
 boeingWheelWellDetails(body);
 for(const side of [-1,1]){
  boeingWing(body,surfaces,side);
  boeingTail(body,surfaces,side);
  engines.push(boeingEngine(body,side));
 }
 boeingTail(body,surfaces,0);
 const legs=boeingGearLegs();
 return {body,surfaces,legs,engines,doors:boeingNoseDoors(),gear:legs.flatMap(l=>l.collision),dynamic:boeingDynamic};
}

function boeingTrimTail(faces){
 if(!p.trim)return faces;
 const rotate=boeingRotation([0,1.26,-18.24],[1,0,0],p.trim);
 return faces.map(f=>f.tailSection==='right'||f.tailSection==='left'?{...f,v:f.v.map(rotate)}:f);
}

function boeingDynamic(){
 const out=[];
 for(let i=0;i<boeing737.engines.length;i++){
  const {x,y,sleeve,cascade,rotor}=boeing737.engines[i];
  const phase=p.engines?.[i]?.fanPhase||0,reverse=p.boeingReverse||0;
  const center=[x,y,3.16];
  boeingPushMoved(out,rotor,boeingRotation(center,[0,0,1],phase));
  if(reverse>.015){
   boeingPushMoved(out,sleeve,v=>[v[0],v[1],v[2]-.48*reverse]);
   out.push(...cascade);
  }else out.push(...sleeve);
 }
 return out;
}
function boeingPushMoved(dst,faces,pose){
 for(const f of faces)dst.push({...f,v:f.v.map(pose)});
}
function boeingGearPose(legOnly=null){
 if(p.gearLost)return [];
 const out=[],travel=clamp(p.boeingGear??Number(p.gear),0,1);
 const main=clamp((travel-.12)/.80,0,1),nose=clamp((travel-.17)/.78,0,1);
 const smooth=t=>t*t*(3-2*t);
 const noseOpen=clamp(Math.min(travel/.17,(1-travel)/.15),0,1);
 for(const {side,faces,hinge} of legOnly===null?boeing737.doors:[]){
  boeingPushMoved(out,faces,boeingRotation(hinge,[0,0,1],side*84*smooth(noseOpen)));
 }
 boeing737.legs.forEach(({side,anchor,radius,wheels,strut},i)=>{
  const leg=p.legs?.[i];
  if(legOnly!==null&&legOnly!==i||leg?.lost||!side&&nose===0)return;
  const extension=side?main:nose,fold=1-smooth(extension);
  const steer=!side&&p.ground?p.noseSteer||0:0;
  const compression=leg?.compression||0,roll=(p.boeingWheelTravel||0)/radius/rad;
  const steerWheel=boeingRotation(anchor,[0,1,0],steer);
  const foldLeg=boeingRotation(anchor,side?[0,0,1]:[1,0,0],(side?-side:-1)*90*fold);
  const place=([x,y,z],flat=false)=>{
   const low=-boeing737Dimensions.centerHeight;
   const tireRise=flat?Math.max(0,low+.13-y):0;
   const spring=compression*clamp((low+1.2-y)/.85,0,1);
   return foldLeg(steerWheel([x,y+spring+tireRise,z]));
  };
  boeingPushMoved(out,strut,v=>place(v));
  wheels.forEach(({center,tire,hub},j)=>{
   const flat=leg?.tires[j]?.blown;
   boeingPushMoved(out,tire,v=>place(v,flat));
   const spin=boeingRotation(center,[1,0,0],roll);
   boeingPushMoved(out,hub,v=>place(spin(v),flat));
  });
 });
 return out;
}
function initBoeingVisuals(){
 p.boeingGear=Number(p.gear);p.boeingSpoiler=0;p.boeingReverse=0;p.boeingWheelTravel=0;
}
function stepBoeingVisuals(dt){
 const approach=(value,target,speed)=>value+clamp(target-value,-dt*speed,dt*speed);
 p.boeingGear=approach(p.boeingGear??Number(p.gear),Number(p.gear),1/2.55);
 p.boeingSpoiler=approach(p.boeingSpoiler||0,Number(!!p.spoilers),2.75);
 p.boeingReverse=approach(p.boeingReverse||0,Number(!!p.reverse&&p.ground),1.8);
 if(p.ground&&p.gear)p.boeingWheelTravel=(p.boeingWheelTravel||0)+groundRollSpeed()*dt;
 for(const e of p.engines||[]){
  const spin=e.detached?0:Math.max(p.engine*e.health*4200,clamp(p.v,0,200)*1.6);
  e.fanPhase=(e.fanPhase||0)+spin*dt;
 }
}
