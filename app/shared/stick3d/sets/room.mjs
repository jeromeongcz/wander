/** A room: floor, back and side walls, a window with curtains, a shelf, a table, a bed and a rug. Open to the camera. */
import {THREE,part,sph,box,cyl,flat}from '../kit.mjs';
export function room(time){
  const g=new THREE.Group();
  g.add(part(box(40,.2,24),'#c79a6b',{p:[0,-.1,-6],edge:0,shadow:false}));
  g.add(part(box(40,12,.3),'#e8d9c1',{p:[0,6,-6.2],edge:0,shadow:false}));
  for(const s of [-1,1])g.add(part(box(.3,12,24),'#dfcdb0',{p:[s*14,6,-6],edge:0,shadow:false}));
  g.add(part(box(40,.5,.4),'#9a7b5b',{p:[0,.25,-6],edge:.02,shadow:false}));
  g.add(part(box(3.6,3.2,.2),'#fff4d6',{p:[-3.4,5,-6],edge:.02}),part(box(3.2,2.8,.25),'#bfe3f0',{p:[-3.4,5,-5.95],edge:0,shadow:false}));
  for(const s of [-1,1])g.add(part(box(.9,3.6,.3),'#d9604f',{p:[-3.4+s*2.2,5,-5.8],edge:.03}));
  g.add(flat(11,5,'#b85a4c',.95,[2.4,.02,-1],[-Math.PI/2,0,0]));
  g.add(part(box(5,.18,1.4),'#8a5a3a',{p:[6.2,1.2,-5.3],edge:.03}),part(box(4.6,.18,1.2),'#8a5a3a',{p:[6.2,2.6,-5.3],edge:.03}));
  for(const [x,y,c] of [[4.8,1.52,'#e8567a'],[5.4,1.58,'#6fb0a6'],[6,1.5,'#f2c14e'],[7,2.92,'#6f8fa6'],[7.6,2.88,'#b9604d']])g.add(part(box(.4,.7,.6),c,{p:[x,y,-5.3],edge:.04}));
  g.add(part(box(3.4,.2,2),'#a8754a',{p:[-7.5,1.5,-2.6],edge:.03}));
  for(const [dx,dz] of [[-1.5,-.8],[1.5,-.8],[-1.5,.8],[1.5,.8]])g.add(part(box(.22,1.5,.22),'#8a5a3a',{p:[-7.5+dx,.75,-2.6+dz],edge:.04}));
  g.add(part(sph(.35),'#f2c14e',{p:[-7.5,1.95,-2.6],edge:.05}));
  g.add(part(box(4.2,.6,2.2),'#6f8fa6',{p:[8.6,.45,-2.6],edge:.03}),part(box(4.2,.5,.6),'#f1e8d6',{p:[8.6,1.1,-3.5],edge:.03}),part(box(.3,1.2,2.4),'#8a5a3a',{p:[10.7,.6,-2.6],edge:.03}));
  g.add(part(cyl(.05,.05,3.4,10),'#4b4a55',{p:[-10.6,1.7,-4],edge:.05}),part(new THREE.ConeGeometry(.7,.7,16),'#ffe8a3',{p:[-10.6,3.6,-4],edge:.04,mat:new THREE.MeshBasicMaterial({color:'#ffe8a3'})}));
  // A ceiling lamp, lit once it is dark.
  const dark=time==='night'||time==='sunset';
  g.add(part(cyl(.02,.02,3.4,8),'#4b4a55',{p:[1.4,7.2,-2.4],edge:0}),part(new THREE.CylinderGeometry(.28,.62,.45,24),'#4f8a7c',{p:[1.4,5.3,-2.4],edge:.03}),part(sph(.24),'#ffe8a3',{p:[1.4,5.05,-2.4],edge:0,shadow:false,mat:new THREE.MeshBasicMaterial({color:dark?'#ffe9a8':'#efe3bd'})}));
  if(dark){const l=new THREE.PointLight('#ffcf8a',time==='night'?14:6,13,1.5);l.position.set(1.4,4.7,-2);g.add(l);}
  return g;
}
