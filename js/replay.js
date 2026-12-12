'use strict';
// Sample every 8 fixed steps. Share immutable meshes, pack debris transforms.
const tape={frames:new Array(901),head:0,count:0,steps:0,active:false};
function clearTape(){
 tape.frames.fill(null);tape.head=tape.count=tape.steps=0;
}
function recordFrame(){
 if(++tape.steps%8&&!p.ended)return;
 const frame={};
 for(const k of Object.keys(p))if(p[k]===null||typeof p[k]!=='object')frame[k]=p[k];
 for(const k of ['forward','right','up','velocity','travel','wingLoss'])if(p[k])frame[k]=p[k].slice();
 for(const k of ['wingCuts','lostTail','director','water','deck','initialGlide','bellySkid','log','dent'])if(p[k])frame[k]={...p[k]};
 for(const k of ['legs','engines'])if(p[k])frame[k]=p[k].map(v=>({...v}));
 const bits=p.debris||[],poses=new Float32Array(bits.length*6);
 bits.forEach((d,i)=>{poses.set(d.center,i*6);poses.set(d.angles||[0,0,d.angle],i*6+3)});
 const fx=(p.impactFX||[]).slice(-18).map(f=>({pos:f.pos.slice(),life:f.life,max:f.max,spark:f.spark}));
 const sample={frame,poses,fx,meshes:bits.map(d=>d.faces),controls:{...controls},navalTime,waterClock,navTarget};
 tape.frames[tape.head]=sample;tape.head=(tape.head+1)%tape.frames.length;tape.count=Math.min(tape.count+1,tape.frames.length);
}
function tapeAt(i){return tape.frames[(tape.head+tape.frames.length-tape.count+i)%tape.frames.length]}
function playbackPose(cursor){
 const i=Math.floor(cursor),a=tapeAt(i),b=tapeAt(Math.min(i+1,tape.count-1)),t=cursor-i;
 const state={...a.frame,ended:false,impactFX:a.fx};
 for(const key of ['x','y','z','v','vy'])state[key]=mix(a.frame[key],b.frame[key],t);
 for(const key of ['forward','up','right'])state[key]=unit(a.frame[key].map((v,j)=>mix(v,b.frame[key][j],t)));
 state.debris=a.meshes.map((faces,j)=>{
  const values=Array.from(a.poses.subarray(j*6,j*6+6),(v,k)=>mix(v,b.poses[j*6+k]??v,t));
  return {faces,fragment:true,center:values.slice(0,3),angles:values.slice(3),angle:0};
 });
 return state;
}
