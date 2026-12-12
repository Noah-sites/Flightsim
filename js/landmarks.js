'use strict';
// All sightseeing dimensions use the same meter unit as aircraft and terrain.
// Optional x/z dimensions override the stylized mesh footprint where known.
const landmarkDimensions={
 'Eiffel Tower':{h:330,x:125,z:125},'Great Pyramid of Giza':{h:138.5,x:230.3,z:230.3},
 'Statue of Liberty':{h:93},'Big Ben':{h:96},'Leaning Tower of Pisa':{h:56.7},
 'Christ the Redeemer':{h:38,x:28},'Taj Mahal':{h:73,x:95,z:95},
 'Sydney Opera House':{h:67,x:183,z:120},'Burj Khalifa':{h:828},
 'Tokyo Tower':{h:333,x:80,z:80},'Colosseum':{h:48,x:189,z:156},'CN Tower':{h:553.3},
 'Space Needle':{h:184},'Petronas Towers':{h:451.9},
 'Moai of Rapa Nui':{factor:.5},'Golden Gate Bridge':{h:227,x:2737,z:27.4},
 'Stonehenge':{h:7.3,x:33,z:33},'Chichen Itza':{h:30,x:55.3,z:55.3},
 'Empire State Building':{h:443.2},'Sagrada Familia':{h:172.5},
 'Washington Monument':{h:169.05},'Brandenburg Gate':{h:26,x:65.5,z:11},
 'Angkor Wat':{h:65},'Tower Bridge':{h:65,x:244},'Mount Rushmore':{factor:18.3/28},
 'Louvre Pyramid':{h:21.65,x:35,z:35},'Shanghai Tower':{h:632}
};
function meshDimensions(faces){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const f of faces)for(const v of f.v)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i])}
 return hi.map((v,i)=>v-lo[i]);
}
function scaleSiteMesh(faces,x,z,d,originalScale=1){
 const [w,h,depth]=meshDimensions(faces),sy=d.h?d.h/h:d.factor/originalScale;
 const sx=d.x?d.x/w:sy,sz=d.z?d.z/depth:sy;
 for(const f of faces)f.v=f.v.map(v=>[x+(v[0]-x)*sx,v[1]*sy,z+(v[2]-z)*sz]);
}
const archFaces=[];
(function buildArch(){
 const height=760,half=380,k=1.65,centerX=950,centerZ=1250,n=96;
 const ring=i=>{
  const t=-1+2*i/n,x=half*t,y=height*(Math.cosh(k)-Math.cosh(k*t))/(Math.cosh(k)-1);
  const slope=-height*k*Math.sinh(k*t)/(half*(Math.cosh(k)-1));
  const normal=unit([-slope,1,0]),radius=14+23*Math.pow(Math.abs(t),1.45);
  return [0,1,2].map(j=>{const a=j*2*Math.PI/3+Math.PI/2;return [centerX+x+normal[0]*radius*Math.cos(a),Math.max(0,y+normal[1]*radius*Math.cos(a)),centerZ+radius*Math.sin(a)]});
 };
 for(let i=0;i<n;i++){const a=ring(i),b=ring(i+1);for(let j=0;j<3;j++){let k=(j+1)%3;archFaces.push({v:[a[j],a[k],b[k],b[j]],color:['#e0e6ea','#9aaab5','#c0cbd3'][j]})}}
})();
// Intentional oversized original sightseeing arch; retain its original geometry.
function drawArch(){
 if(Math.hypot(cam.x-950,cam.z-1250)>renderRange('arch')+425)return;
 if(gpuFrame){gpuStatic(archFaces,()=>archFaces);return}
 const visible=archFaces.map(f=>({f,depth:f.v.reduce((s,v)=>s+trans(v)[2],0)/f.v.length})).sort((a,b)=>b.depth-a.depth);
 for(const {f} of visible)poly(f.v,f.color);
}
// Clip the ground half-plane using world-up direction for every camera ray.
// Unlike a tangent-based Euler horizon, this works upside down and vertically.

/* Low-poly sightseeing world. Geometry is generated once, culled by landmark,
   and depth-sorted as a single mesh batch rather than per individual structure. */
const landmarks=[];
function landmark(name,x,z,scale,build){
 const site=LANDMARK_SITES[name];if(site){x=site[0];z=site[1]}
 const faces=[],collisionParts=[];const emit=(v,color)=>faces.push({v:v.map(q=>[x+q[0]*scale,q[1]*scale,z+q[2]*scale]),color});
 const box=(x,y,z,w,h,d,c)=>{const first=faces.length;const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],e=[x+w/2,y,z+d/2],g=[x-w/2,y,z+d/2],top=v=>[v[0],v[1]+h,v[2]];for(const [u,v] of [[a,b],[b,e],[e,g],[g,a]])emit([u,v,top(v),top(u)],c);emit([a,b,e,g].map(top),c);if(name==='Golden Gate Bridge')collisionParts.push({kind:'box',first,end:faces.length})};
 const tower=(x,z,rings,c,n=12)=>{const rr=rings.map(([y,r,dx=0,dz=0])=>Array.from({length:n},(_,i)=>{let a=i*Math.PI*2/n;return[x+dx+r*Math.cos(a),y,z+dz+r*Math.sin(a)]}));for(let j=0;j<rr.length-1;j++)for(let i=0;i<n;i++)emit([rr[j][i],rr[j][(i+1)%n],rr[j+1][(i+1)%n],rr[j+1][i]],c);emit(rr[rr.length-1],c)};
 const beam=(a,b,r,c,n=6)=>{const first=faces.length;let d=unit(add(b,mul(a,-1))),u=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),v=cross(d,u);let ring=p=>Array.from({length:n},(_,i)=>add(p,add(mul(u,r*Math.cos(i*2*Math.PI/n)),mul(v,r*Math.sin(i*2*Math.PI/n)))));let aa=ring(a),bb=ring(b);for(let i=0;i<n;i++)emit([aa[i],aa[(i+1)%n],bb[(i+1)%n],bb[i]],c);emit(bb,c);if(name==='Golden Gate Bridge')collisionParts.push({kind:'cable',first,end:faces.length})};
 const dome=(x,y,z,r,h,c)=>tower(x,z,[[y,r*.86],[y+h*.20,r],[y+h*.53,r*.87],[y+h*.80,r*.48],[y+h,0]],c,20);
 const clock=(x,y,z,r,c)=>{let points=Array.from({length:20},(_,i)=>[x+r*Math.cos(i*2*Math.PI/20),y+r*Math.sin(i*2*Math.PI/20),z]);emit(points,c);beam([x,y,z-.2],[x,y+r*.72,z-.2],.55,'#343a3e');beam([x,y,z-.2],[x+r*.51,y+r*.18,z-.2],.55,'#343a3e')};
 build({emit,box,tower,beam,dome,clock});
 const target=landmarkDimensions[name];if(!target)throw new Error('Missing landmark scale: '+name);scaleSiteMesh(faces,x,z,target,scale);
 const base=site?.[3]||0;
 if(base)for(const f of faces)f.v=f.v.map(v=>[v[0],v[1]+base,v[2]]);
 let height=Math.max(...faces.map(f=>Math.max(...f.v.map(v=>v[1]))))-base;
 let radius=Math.max(...faces.map(f=>Math.max(...f.v.map(v=>Math.hypot(v[0]-x,v[2]-z)))));
 landmarks.push({name,x,z,height,radius,base,faces,collisionParts});
}
const stone='#d3b991',white='#e8e5db',steel='#b8c8d3',green='#79a690';
function lattice({beam,box},h,b,c,accent=c){
 const levels=[0,.22,.44,.67,.85,1].map((t,i)=>({y:t*h,r:b*[1,.68,.40,.23,.13,.045][i]}));
 for(let i=0;i<levels.length-1;i++){
  const l=levels[i],u=levels[i+1];
  for(let s of [-1,1])for(let t of [-1,1]){
   const a=[s*l.r,l.y,t*l.r],b=[s*u.r,u.y,t*u.r];beam(a,b,Math.max(1,l.r*.075),c);
   beam(a,[-s*u.r,u.y,t*u.r],Math.max(.65,l.r*.034),accent);
   beam(a,[s*u.r,u.y,-t*u.r],Math.max(.65,l.r*.034),accent);
   beam([s*l.r,l.y,t*l.r],[-s*l.r,l.y,t*l.r],Math.max(.7,l.r*.05),c);
  }
 }
 for(let i of [1,2,4]){const l=levels[i];box(0,l.y-2,0,l.r*2.5,4,l.r*2.5,c)}
 beam([0,h,0],[0,h*1.1,0],1.5,accent);
}
landmark('Eiffel Tower',-1450,1250,2.2,g=>lattice(g,300,58,'#82664f','#a38b71'));
landmark('Great Pyramid of Giza',-2650,2550,2.2,({emit,box})=>{
 const b=115;for(let i=0;i<4;i++){let a=i*Math.PI/2+Math.PI/4,d=a+Math.PI/2;emit([[Math.cos(a)*b*1.414,0,Math.sin(a)*b*1.414],[Math.cos(d)*b*1.414,0,Math.sin(d)*b*1.414],[0,147,0]],i%2?'#c8ac7b':'#dfc697')}
 for(let i=0;i<8;i++){let t=i/8,y=t*147,r=115*(1-t);box(0,y,0,r*2,.6,r*2,'#d7bd8d')}
});
landmark('Statue of Liberty',LIBERTY_ISLAND.x,LIBERTY_ISLAND.z,4,({box,tower,beam})=>{
 box(0,0,0,34,9,34,stone);box(0,9,0,22,25,22,'#a69d90');box(0,34,0,26,4,26,stone);
 tower(0,0,[[38,8],[45,7],[62,5],[70,5]],green,12);tower(0,0,[[69,3],[71,4],[77,3.7],[79,1.8]],green,12);
 beam([4,65,0],[10,77,0],2.4,green);beam([10,77,0],[10,88,0],2,green);tower(10,0,[[86,2.5],[89,2.5],[94,.4]],'#e8bd63');
 beam([-4,65,0],[-6,56,3],2.5,green);box(-6,54,4,5,9,2,'#6f9784');
 for(let i=0;i<7;i++){let a=i*2*Math.PI/7;beam([3*Math.cos(a),77,3*Math.sin(a)],[6*Math.cos(a),81,6*Math.sin(a)],.45,green)}
});
landmark('Big Ben',-1050,-1450,3,({box,tower,clock})=>{
 box(0,0,0,12,76,12,stone);for(let x of [-5,5])for(let z of [-5,5])box(x,0,z,1.4,82,1.4,'#b49c75');box(0,74,0,15,10,15,'#c4ad84');
 clock(0,79,-7.6,4.3,'#f7f1d7');box(0,84,0,14,3,14,'#8b795c');tower(0,0,[[87,9],[102,0]],'#655d51',4);tower(0,0,[[102,1],[106,0]],'#79664c',8);
});
landmark('Leaning Tower of Pisa',-3350,-2200,4.5,({tower,beam})=>{
 for(let i=0;i<8;i++){let y=i*7,dx=y*.075; tower(0,0,[[y,7,dx],[y+1,7.2,dx],[y+1.3,6.1,dx],[y+6.4,6.1,dx],[y+7,7.1,dx]],white,18);
 for(let j=0;j<12;j++){let a=j*Math.PI/6;beam([dx+6.35*Math.cos(a),y+1.3,6.35*Math.sin(a)],[dx+.45+6.35*Math.cos(a),y+6.4,6.35*Math.sin(a)],.43,'#f5f0df')}}
});
landmark('Christ the Redeemer',-1550,3750,5,({box,tower,beam})=>{
 // Art Deco pedestal, robe folds, tapered sleeves, hands and sculpted head.
 box(0,0,0,10.5,.8,9.5,'#797c78');box(0,.8,0,8.4,7.2,7.6,'#a7a49b');
 box(0,1,-3.86,2.2,4.6,.2,'#666963');
 tower(0,0,[[8,3.6],[9,4.1],[14,3.35],[21,2.65],[27,2.6],[31,2.9],[32,1.4]],'#e4e1d8',16);
 for(const s of [-1,1]){
  for(let k=0;k<4;k++){const z=-1.9+k*1.05;beam([s*(2.5+k*.08),28,z*.70],[s*(3.35-k*.10),8.5,z],.12,'#c9c6bd',5)}
  beam([s*2,30,0],[s*6,29.8,0],1.85,'#e9e6dd',8);beam([s*6,29.8,0],[s*12.1,29,0],1.25,'#e7e3da',8);
  box(s*13,28.6,0,2,1.1,1.5,'#dfdcd3');
  for(let i=0;i<4;i++){const x=s*(12.5+i*.38);box(x,28.38,-.8,.31,.38,.28,'#d7d3c9')}
 }
 tower(0,0,[[31.5,1.15],[32.8,1.25],[33.4,1.9],[35.7,2.0],[37.3,1.55],[38,.5]],'#e8e5db',16);
 box(0,34.1,-1.92,.45,1.05,.48,'#d9d5ca');box(0,33.5,-1.77,1.1,.2,.24,'#bdb9af');
});
landmark('Taj Mahal',2600,3150,3.4,({box,tower,dome})=>{
 box(0,0,0,100,4,100,white);box(0,4,0,56,26,56,'#f0eee6');dome(0,30,0,20,24,'#f7f5ee');tower(0,0,[[53,1.2],[59,0]],'#c7a96e',10);
 for(let x of [-18,18])for(let z of [-18,18])dome(x,30,z,7,10,white);
 for(let x of [-44,44])for(let z of [-44,44]){tower(x,z,[[4,3.6],[16,3],[18,3.7],[30,2.8],[32,3.7],[43,2.4],[45,3.3]],white,12);dome(x,45,z,3.2,5,white)}
 box(0,4,-28.15,14,16,.3,'#7f857f');
});
landmark('Sydney Opera House',-3500,650,3.7,({box,emit})=>{
 box(0,0,0,100,6,65,'#a5a29a');
 for(let j=0;j<5;j++){let x=-37+j*17,h=22+12*Math.sin((j+1)*Math.PI/6);for(let i=0;i<10;i++){
 let t=i/10,u=(i+1)/10;const v=(s,k)=>[x+s*12*Math.sin(Math.PI*k),6+h*Math.sin(Math.PI*k*.85),-20+45*k];emit([v(-1,t),v(0,t),v(0,u),v(-1,u)],'#faf7eb');emit([v(0,t),v(1,t),v(1,u),v(0,u)],'#dce4e3');
 }}
});
landmark('Burj Khalifa',3950,4500,1.1,({tower,box})=>{
 tower(0,0,[[0,32],[165,30],[165,25],[315,25],[315,20],[465,20],[465,14],[590,14],[590,8],[705,8],[705,3],[828,0]],steel,12);
 for(let i=0;i<3;i++){let a=i*2*Math.PI/3;for(let j=0;j<5;j++){let r=37-j*5;box(r*Math.cos(a),0,r*Math.sin(a),22-j*2,140+j*75,22-j*2,'#95acba')}}
});
landmark('Tokyo Tower',1900,-2450,1.8,g=>lattice(g,300,45,'#d9543b','#f1e9dc'));
landmark('Colosseum',3500,-750,3,({emit,box})=>{
 const n=36;for(let tier=0;tier<3;tier++)for(let i=0;i<n;i++){if(tier===2&&i>15&&i<27)continue;let a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,m=(a+b)/2,y=tier*14;const v=(t,h,r=1)=>[Math.cos(t)*80*r,h,Math.sin(t)*60*r];emit([v(a,y+10),v(b,y+10),v(b,y+14),v(a,y+14)],stone);emit([v(a,y),v(a+.035,y),v(a+.035,y+10),v(a,y+10)],'#c2a989');emit([v(b-.035,y),v(b,y),v(b,y+10),v(b-.035,y+10)],'#c2a989');emit([v(a,y+14),v(b,y+14),v(b,y+14,.85),v(a,y+14,.85)],'#c7b28e');}
});
landmark('CN Tower',-4100,4300,1.5,({tower})=>{
 tower(0,0,[[0,15],[100,12],[320,7],[350,8]],'#c7c9c6',12);tower(0,0,[[335,9],[342,25],[355,25],[365,16],[372,8]],'#c6d5da',20);tower(0,0,[[372,5],[446,5],[446,2],[553,0]],'#e6e5de',12);
});
landmark('Space Needle',-4350,-850,2.6,({tower,beam})=>{
 for(let i=0;i<3;i++){let a=i*2*Math.PI/3;beam([20*Math.cos(a),0,20*Math.sin(a)],[5*Math.cos(a),120,5*Math.sin(a)],2.5,white)}
 tower(0,0,[[0,5],[125,4],[139,17],[144,23],[150,20],[156,9],[160,3]],steel,20);tower(0,0,[[160,2],[184,0]],white,10);
});
landmark('Petronas Towers',4950,2000,1.4,({tower,box})=>{
 for(let x of [-38,38]){tower(x,0,[[0,23],[170,23],[170,20],[245,20],[245,17],[315,17],[315,13],[370,13],[370,8],[407,8],[452,0]],steel,16);for(let y=15;y<370;y+=15)tower(x,0,[[y, y<170?23.5:y<245?20.5:y<315?17.5:13.5],[y+1,y<170?23.5:y<245?20.5:y<315?17.5:13.5]],'#d9e0e3',16)}
 box(0,170,0,76,9,8,'#d6dde2');
});
landmark('Moai of Rapa Nui',1050,-4150,7,({box,emit})=>{
 box(0,0,0,19,3,16,'#776f60');
 for(let x of [-6,0,6]){box(x,3,0,4.2,5,4,'#82796d');box(x,8,0,3.5,6,3.3,'#9a9081');box(x,10.8,2,1.1,2.2,1.2,'#a09685');box(x,12.2,1.8,3.2,.7,.8,'#71695d');box(x,8.8,1.8,2.5,.35,.6,'#6c655b')}
});


 // Additional sightseeing meshes. Each uses the existing shared landmark collision geometry.
 const addSite=(key,name,scale,build)=>{const [x,z]=terrainPads[key];landmark(name,x,z,scale,build)};
 addSite('goldenGate','Golden Gate Bridge',1,({box,beam,emit})=>{
  const red='#b74f39',deck='#62696f',length=2737,span=1280,susp=1966,half=length/2,w=27.4,tower=227;
  // The actual central span is 1280 m, with 343 m side spans on each end.
  // The deck underside is 67 m above the water; the approaches descend to land.
  box(0,67,0,susp,6,w,deck);
  for(const s of [-1,1]){
   const a=s*susp/2,b=s*half;
   const low=[a,67],high=[b,1];
   const verts=(y)=>[[a,low[1]+y,-w/2],[b,high[1]+y,-w/2],[b,high[1]+y,w/2],[a,low[1]+y,w/2]];
   emit(verts(6),deck);emit(verts(0),'#4b5359');
   for(const z of [-w/2,w/2])emit([[a,67,z],[b,1,z],[b,7,z],[a,73,z]],'#727c83');
   for(let i=1;i<=3;i++){const t=i/4,h=67-66*t;box(a+(b-a)*t,0,0,5,h,19,'#888b85')}
   for(const z of [-11,11])box(s*span/2,0,z,10,tower,5.4,red);
   for(const y of [84,139,193,218])box(s*span/2,y,0,8,8,27.4,red);
   box(s*span/2,0,0,19,12,27.4,'#92918b');
  }
  const cableY=x=>Math.abs(x)<=span/2?83+(tower-83)*Math.pow(x/(span/2),2):tower-(tower-77)*(Math.abs(x)-span/2)/(susp/2-span/2);
  for(const z of [-12.6,12.6]){
   const nodes=[];for(let i=0;i<=40;i++)nodes.push(-susp/2+(susp/2-span/2)*i/40);
   for(let i=1;i<=64;i++)nodes.push(-span/2+span*i/64);
   for(let i=1;i<=40;i++)nodes.push(span/2+(susp/2-span/2)*i/40);
   for(let i=0;i<nodes.length-1;i++){const x=nodes[i],nx=nodes[i+1];beam([x,cableY(x),z],[nx,cableY(nx),z],.46,red);if(i%2===0)beam([x,73,z],[x,cableY(x),z],.15,'#a84636')}
  }
 });
 addSite('stonehenge','Stonehenge',5,({box})=>{
  for(let i=0;i<15;i++){if([2,7,11].includes(i))continue;let a=i*Math.PI*2/15,x=15*Math.cos(a),z=15*Math.sin(a);box(x,0,z,2.4,4.8,2.4,'#9c9a87');if(i%2===0)box(x,4.8,z,5,1,2.8,'#b4b0a0')}
  for(let i=0;i<5;i++){let a=i*Math.PI*2/5,x=7*Math.cos(a),z=7*Math.sin(a);box(x-1.5,0,z,2.2,7,2.1,'#8b8b7e');box(x+1.5,0,z,2.2,7,2.1,'#99978a');box(x,7,z,5.3,1.2,2.5,'#aaa89a')}
 });
 addSite('chichen','Chichen Itza',4,({box})=>{
  for(let i=0;i<9;i++)box(0,i*2.6,0,55-i*5,2.6,55-i*5,'#b7ac8e');
  box(0,23.4,0,11,6,11,'#c3b89c');box(0,25,-5.55,2.8,3.6,.2,'#595c54');
  for(let i=0;i<24;i++)for(const s of [-1,1]){box(0,i, s*(28-i*.86),9,1,2.1,'#d0c6a9');box(s*(28-i*.86),i,0,2.1,1,9,'#c3b89c')}
 });
 addSite('empire','Empire State Building',1.6,({box,tower})=>{
  box(0,0,0,73,50,45,'#a9a79c');box(0,50,0,56,80,40,'#bcb9ab');box(0,130,0,38,175,30,'#b7b7b1');
  for(let y=135;y<300;y+=17)box(0,y,0,39,1.2,31,'#818e92');
  box(0,305,0,25,30,21,'#a5a7a3');box(0,335,0,14,29,14,'#c3c7c6');tower(0,0,[[364,4],[390,2],[443,0]],steel,8);
 });
 addSite('sagrada','Sagrada Familia',3.1,({box,tower})=>{
  box(0,0,0,48,32,76,'#b9a78c');
  for(const x of [-18,18])for(const z of [-29,29])for(const k of [-1,1]){let px=x+k*6;tower(px,z,[[0,5],[35,5],[75,3],[103,1.6],[111,0]],'#c1ad8c',10);tower(px,z,[[108,2],[113,2],[117,0]],'#a8957a',8)}
  tower(0,0,[[30,11],[65,9],[105,7],[149,3],[163,0]],stone,12);tower(0,0,[[160,2],[172,0]],white,8);
 });
 addSite('washington','Washington Monument',3.2,({box,tower})=>{
  box(0,0,0,37,2,37,'#dedbd0');box(0,2,0,17,152,17,'#e1dfd6');
  tower(0,0,[[154,12],[169,0]],'#c7c7bf',4);
 });
 addSite('brandenburg','Brandenburg Gate',5,({box,tower})=>{
  box(0,0,0,66,2,13,stone);for(let i=0;i<6;i++)for(const z of [-5,5])tower(-25+i*10,z,[[2,1.8],[14,1.65],[15,2.1]],'#d8c7a5',12);
  box(0,15,0,60,5,14,stone);box(0,20,0,28,2.5,10,'#cbb593');for(let i=0;i<4;i++)box(-4.5+i*3,22.5,0,1.4,3,3,'#739487');
 });
 addSite('angkor','Angkor Wat',2.7,({box,tower})=>{
  box(0,0,0,120,4,105,'#a89f82');box(0,4,0,85,8,77,'#b7aa8b');
  for(const x of [-30,30])for(const z of [-28,28])tower(x,z,[[12,11],[20,10],[30,8],[40,5],[52,2],[58,0]],stone,8);
  tower(0,0,[[12,18],[25,15],[36,12],[50,8],[64,4],[72,0]],'#b9a68b',8);
  for(let i=0;i<10;i++)box(-40+i*8,12,-38,2.4,12,3,'#a4977d');
 });
 addSite('towerBridge','Tower Bridge',2.5,({box,tower,beam,emit})=>{
  box(0,18,0,128,4,15,'#6e7780');
  for(const s of [-1,1]){const a=s*64,b=s*90,verts=y=>[[a,18+y,-7.5],[b,1+y,-7.5],[b,1+y,7.5],[a,18+y,7.5]];emit(verts(4),'#6e7780');emit(verts(0),'#555f66');for(const z of [-7.5,7.5])emit([[a,18,z],[b,1,z],[b,5,z],[a,22,z]],'#70777b')}
  for(const x of [-32,32]){box(x,0,0,18,62,24,'#b6b4aa');for(const z of [-9,9])for(const s of [-1,1])tower(x+s*6,z,[[58,3],[67,3],[76,0]],'#75899b',4)}
  box(0,51,0,64,5,13,'#9aaebc');for(const s of [-1,1])for(const z of [-8,8]){beam([s*32,52,z],[s*89,22,z],1.5,'#83a7bf');for(let i=1;i<6;i++)beam([s*(32+i*9),22,z],[s*(32+i*9),52-i*4.75,z],.4,'#83a7bf')}
 });
 addSite('rushmore','Mount Rushmore',4,({box,emit})=>{
  // Stylized rock relief with four sculpted profiles, rather than textured art.
  const rock='#9d9b93';emit([[-60,0,-25],[60,0,-25],[48,25,-15],[32,43,-7],[-28,48,-10],[-52,30,-17]],rock);
  box(0,0,8,115,32,46,'#8c8b85');
  for(let i=0;i<4;i++){const x=-40+i*26;box(x,22,-15,20,23,14,'#b6b2a8');box(x,32,-23,13,4,3,'#8f8e87');box(x,28,-25,4,7,4,'#bdb9af');box(x,22,-23,11,3,3,'#98968d');box(x,44,-14,22,6,16,'#a6a39a')}
 });
 addSite('louvre','Louvre Pyramid',6,({emit,beam,box})=>{
  box(0,0,0,35,.15,35,'#d5cdbf');const v=[[-17.5,.15,-17.5],[17.5,.15,-17.5],[17.5,.15,17.5],[-17.5,.15,17.5]],top=[0,21.65,0];
  for(let i=0;i<4;i++){let a=v[i],b=v[(i+1)%4];emit([a,b,top],i%2?'#88a9b3':'#a4c2c8');for(let j=0;j<6;j++){let t=j/6;beam(a.map((q,k)=>q+(b[k]-q)*t),top,.12,'#d8e3e4')}}
 });
 addSite('shanghai','Shanghai Tower',1.35,({emit})=>{
  const rings=Array.from({length:25},(_,j)=>Array.from({length:14},(_,i)=>{const a=i*Math.PI/7+j*.052,r=32*(1-.48*j/24)*(1+.14*Math.cos(a*3));return [r*Math.cos(a),j*632/24,r*Math.sin(a)]}));
  for(let j=0;j<24;j++)for(let i=0;i<14;i++){let k=(i+1)%14;emit([rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]],i%3?'#a9c1cb':'#7f9eaf')}
  emit(rings[24],'#c8d5d9');
 });

