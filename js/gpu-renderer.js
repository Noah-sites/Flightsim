'use strict';
// Optional GPU backend. The Canvas flight view remains the input surface,
// sky/HUD compositor and complete fallback. No external dependency.
let gpu=null,gpuFrame=false,gpuDisabled=false,gpuMode='canvas',gpuCapture=null,gpuUsed=false,gpuError='';
const gpuStats={draws:0,triangles:0,uploads:0};
const graphicPresets={
 low:{terrain:8500,city:7800,near:1650,far:6000,road:3600,roadDetail:1250,tree:1200,detail:230,cloud:3,water:140},
 balanced:{terrain:14500,city:11000,near:3300,far:8500,road:6500,roadDetail:2600,tree:2200,detail:520,cloud:5,water:600},
 high:{terrain:18000,city:13500,near:4300,far:10500,road:8500,roadDetail:3400,tree:3200,detail:780,cloud:5,water:600}
};
let graphicsQuality='balanced';
function graphicQuality(){return graphicPresets[graphicsQuality]||graphicPresets.balanced}
// Render distance is a visual setting only. Auto preserves the previous
// quality-based distances; explicit ranges do not modify local mesh detail.
const renderDistanceOptions=['auto','5000','10000','15000','22000','30000','45000','60000'];
let renderDistance='auto';
function extendedRenderDistance(){return renderDistance==='45000'||renderDistance==='60000'}
function renderRange(kind){
 if(renderDistance==='auto'||!renderDistanceOptions.includes(renderDistance)){
  const q=graphicQuality();
  switch(kind){
   case 'terrain':case 'city':case 'far':case 'road':return q[kind];
   case 'arterial':return q.terrain;
   case 'landmark':return q.terrain+2500;
   case 'arch':return q.terrain+4500;
   case 'scenery':return 15000;
   case 'building':return 9000;
   case 'airport':return 18000;
   case 'garden':return 3800;
   case 'cloud':return 24000;
  }
  return undefined;
 }
 const d=Number(renderDistance);
 // Distant scenery uses cheaper LODs; small features fade sooner than the
 // terrain and skyline. Never reduce any physical collision range.
 switch(kind){
  case 'far':return extendedRenderDistance()?d:d*.78;
  case 'road':return d*.60;
  case 'arterial':return extendedRenderDistance()?d:d*.60;
  case 'cloud':return Math.min(d,36000);
  case 'building':return d*.8;
  case 'garden':return Math.min(5000,d*.36);
  default:return d;
 }
}
function renderCloudRange(){return renderDistance==='auto'?graphicQuality().cloud:Math.ceil(renderRange('cloud')/3400)}

const gpuColors=new Map();
function gpuColor(value){
 if(gpuColors.has(value))return gpuColors.get(value);
 let rgba;const hex=/^#([0-9a-f]{3,8})$/i.exec(value),rgb=/^rgba?\(([^)]+)\)$/.exec(value);
 if(hex){let s=hex[1];if(s.length===3||s.length===4)s=[...s].map(c=>c+c).join('');rgba=[0,2,4,6].map(i=>i<s.length?parseInt(s.slice(i,i+2),16)/255:1)}
 else if(rgb){const a=rgb[1].split(',').map(Number);rgba=[a[0]/255,a[1]/255,a[2]/255,a[3]??1]}
 else rgba=[.5,.5,.5,1];
 if(gpuColors.size>=2048)gpuColors.clear();gpuColors.set(value,rgba);return rgba;
}
function gpuInit(){
 if(gpuDisabled)return null;if(gpu)return gpu;
 try{
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true,depth:true});
  if(!gl||typeof gl.createShader!=='function')throw Error('WebGL 2 unavailable');
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
  const vs=shader(gl.VERTEX_SHADER,`#version 300 es
precision highp float;
in vec3 aPosition; in vec4 aColor;
uniform vec3 uEye,uRight,uUp,uForward;
uniform vec4 uProjection;
uniform float uGroundCurvature;
out vec4 vColor;out float vDepth;
void main(){vec3 d=aPosition-uEye;d.y-=uGroundCurvature*dot(d.xz,d.xz);float z=dot(d,uForward);float x=dot(d,uRight),y=dot(d,uUp);gl_Position=vec4(x*uProjection.x,y*uProjection.y+z*uProjection.z,z-4.0,z);vDepth=z;vColor=aColor;}`);
  const fs=shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
uniform vec3 uLight;uniform float uHaze;in vec4 vColor;in float vDepth;out vec4 frag;
void main(){if(vDepth<2.0||vDepth>100000.0)discard;gl_FragDepth=log2(max(1.0,vDepth))/log2(100000.0);vec3 lit=vColor.a>1.5?vColor.rgb:vColor.rgb*uLight;
frag=vec4(mix(lit,vec3(.675,.737,.776)*uLight,1.-exp(-uHaze*vDepth)),min(1.,vColor.a));}`);
  const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const pos=gl.getAttribLocation(program,'aPosition'),color=gl.getAttribLocation(program,'aColor');
  const uniforms=Object.fromEntries(['Eye','Right','Up','Forward','Projection','Haze','Light','GroundCurvature'].map(k=>[k,gl.getUniformLocation(program,'u'+k)]));
  gpu={canvas,gl,program,pos,color,uniforms,stream:gl.createBuffer(),opaque:[],alpha:[],cache:new Map(),cacheBytes:0};
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();gpuDisabled=true;gpuFrame=false;gpu=null});
  canvas.addEventListener('webglcontextrestored',()=>{gpuDisabled=false;gpu=null});
  return gpu;
 }catch(e){gpuError=String(e.message||e);gpuDisabled=true;gpu=null;return null}
}
function gpuBegin(){
 gpuUsed=false;if(gpuMode!=='webgl'||rocket()&&(rocketAltitude()>30000||Math.hypot(p.x-PAD.x,p.z-PAD.z)>18000))return false;
 const g=gpuInit();if(!g)return false;const gl=g.gl;
 g.opaque.length=0;g.alpha.length=0;gpuStats.draws=gpuStats.triangles=gpuStats.uploads=0;
 gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.useProgram(g.program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
 gl.uniform3f(g.uniforms.Eye,cam.x,cam.y,cam.z);gl.uniform3fv(g.uniforms.Right,cam.right);gl.uniform3fv(g.uniforms.Up,cam.up);gl.uniform3fv(g.uniforms.Forward,cam.forward);
 gl.uniform1f(g.uniforms.GroundCurvature,groundCurvature);
 gl.uniform3fv(g.uniforms.Light,lightScale);gl.uniform1f(g.uniforms.Haze,haze);gl.uniform4f(g.uniforms.Projection,2*F/W,2*F/H,1-2*cy/H,0);gpuFrame=true;gpuUsed=true;return true;
}
function gpuAppend(out,v,color){
 for(let i=1;i<v.length-1;i++)for(const q of [v[0],v[i],v[i+1]])out.push(q[0],q[1],q[2],color[0],color[1],color[2],color[3]);
}
function gpuPoly(v,color){
 const rgba=color[0]==="!"?[...gpuColor(color.slice(1)).slice(0,3),2]:gpuColor(color);if(!rgba.every(Number.isFinite)||v.length<3)return;
 if(rgba[3]<.999){const depth=v.reduce((s,q)=>s+trans(q)[2],0)/v.length;gpu.alpha.push({v,color:rgba,depth})}
 else gpuAppend(gpu.opaque,v,rgba);
}
function gpuBind(buffer){
 const {gl,pos,color}=gpu;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(color);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,28,0);gl.vertexAttribPointer(color,4,gl.FLOAT,false,28,12);
}
function gpuDraw(buffer,count){if(!count)return;gpuBind(buffer);gpu.gl.drawArrays(gpu.gl.TRIANGLES,0,count);gpuStats.draws++;gpuStats.triangles+=count/3}
function gpuStream(data){if(!data.length)return;const g=gpu,gl=g.gl;gl.bindBuffer(gl.ARRAY_BUFFER,g.stream);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STREAM_DRAW);gpuStats.uploads++;gpuDraw(g.stream,data.length/7)}
function gpuFinish(){
 if(!gpuFrame||!gpu)return;const g=gpu,gl=g.gl;
 gpuStream(g.opaque);g.alpha.sort((a,b)=>b.depth-a.depth);const alpha=[];
 for(const f of g.alpha)gpuAppend(alpha,f.v,f.color);
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gpuStream(alpha);gl.depthMask(true);
 gpuFrame=false;ctx.drawImage(g.canvas,0,0,W,H);
}

// At 60 km, many small visible terrain and scenery batches fit within the
// byte budget but exceed a low buffer count, causing repeated re-uploads.
const GPU_CACHE_BYTES=64*1024*1024,GPU_CACHE_COUNT=2048;
function gpuStatic(key,makeFaces){
 if(!gpuFrame||!gpu)return false;
 const g=gpu,gl=g.gl;let entry=g.cache.get(key);
 if(entry){g.cache.delete(key);g.cache.set(key,entry)}
 else{
  const data=[];for(const f of makeFaces())gpuAppend(data,f.v,gpuColor(f.lit||f.color));
  if(!data.length)return true;
  const array=new Float32Array(data),buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,array,gl.STATIC_DRAW);
  gpuStats.uploads++;entry={buffer,count:array.length/7,bytes:array.byteLength};g.cache.set(key,entry);g.cacheBytes+=entry.bytes;
  while((g.cache.size>GPU_CACHE_COUNT||g.cacheBytes>GPU_CACHE_BYTES)&&g.cache.size>1){const k=g.cache.keys().next().value,e=g.cache.get(k);gl.deleteBuffer(e.buffer);g.cacheBytes-=e.bytes;g.cache.delete(k)}
 }
 gpuDraw(entry.buffer,entry.count);return true;
}
// Axis-aligned boxes share the same two-sided directional light.
const boxTints=new Map();
function boxTint(color,roof){
 const key=color+roof;
 if(!boxTints.has(key))boxTints.set(key,shade(color,roof?[0,1,0]:[1,0,0]));
 return boxTints.get(key);
}
function gpuBoxFaces(b){return buildingMesh(b).map((f,i)=>({v:f.v,color:f.color,lit:boxTint(f.color,i===4)}))}

function gpuCaptureFaces(draw){
 const previous=gpuCapture,faces=[];gpuCapture=faces;
 try{draw();return faces}finally{gpuCapture=previous}
}
function gpuBillboard(point,size,color){
 const depth=(point[0]-cam.x)*cam.forward[0]+(point[1]-cam.y)*cam.forward[1]+(point[2]-cam.z)*cam.forward[2];
 if(depth<5)return;const r=Math.max(.04,size*depth/F),u=mul(cam.up,r),v=mul(cam.right,r);
 poly([add(point,add(u,v)),add(point,add(u,mul(v,-1))),add(point,add(mul(u,-1),mul(v,-1))),add(point,add(mul(u,-1),v))],color);
}
