'use strict';

function panelFaces(outline,thickness,colors,axis,tag){
 const faces=[];
 if(outline.length>=3)slab(faces,outline,thickness,...colors,axis);
 return faces.map(face=>({...face,...tag}));
}
function movingControlFaces(surfaces){
 const command=p.deck||p.water?.seaplane?p.surfaceCommands:controls;
 const pitch=p.ap?clamp(p.pitchRate/4,-1,1):command?.pitch||0;
 const roll=p.ap?clamp(p.rollRate/10,-1,1):command?.roll||0;
 const yaw=command?.yaw||0,flap=p.flapVisual??p.flaps;
 return surfaces.flatMap(surface=>{
  const {origin,axis,deflection,faces}=surface;
  if(surface.pose){
   const transform=surface.pose({flap,roll});
   return transform?faces.map(f=>({...f,v:f.v.map(transform)})):faces;
  }
  const side=faces[0].wingSide??(origin[0]<0?-1:1),limit=deflection.limit??32;
  const bank=roll*(deflection.roll??0)*controlHealth('aileron',side);
  const split=(deflection.split??0)*(p.fleetBrake||0)*controlHealth('rudder');
  const angle=clamp(split+pitch*(deflection.pitch??0)*controlHealth('elevator')+bank+
   yaw*(deflection.rudder??0)*controlHealth('rudder')+flap*(deflection.flap??0),-limit,limit)*rad;
  if(Math.abs(angle)<1e-5)return faces;
  const transform=modelRotation(origin,axis,angle/rad);
  return faces.map(f=>({...f,v:f.v.map(transform)}));
 });
}
function updateFlapVisual(dt){const last=p.flapVisual??p.flaps;p.flapVisual=last+clamp(p.flaps-last,-20*dt,20*dt)}
function updateSurfaceCommands(dt,gp){
 const previous=p.surfaceCommands??{pitch:0,roll:0,yaw:0};
 const blend=(key,value)=>mix(previous[key],clamp(value,-1,1),1-Math.exp(-dt*6));
 p.surfaceCommands={
  pitch:blend('pitch',strongest(axis('pitchUp','pitchDown')+axis('up','down'),mouseMode?mouseY:0,gp.pitch)),
  roll:blend('roll',strongest(axis('rollRight','rollLeft')+axis('right','left'),mouseMode?mouseX:0,gp.roll)),
  yaw:blend('yaw',strongest(axis('yawRight','yawLeft'),gp.yaw))
 };
}
