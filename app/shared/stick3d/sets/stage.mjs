/** A theatre stage: a wooden floor, red curtains, backdrop panels, steps and two spotlights. */
import {THREE,part,box,cyl,flat}from '../kit.mjs';
export function stage(){
  const g=new THREE.Group();
  g.add(part(box(40,.3,16),'#8a5e3e',{p:[0,-.15,-3],edge:0,shadow:false}));
  g.add(part(box(40,12,.3),'#3c3a4e',{p:[0,6,-8],edge:0,shadow:false}));
  for(const s of [-1,1]){g.add(part(box(3,11,1),'#a8343c',{p:[s*7.5,5.5,-6],edge:.02}));for(let i=0;i<4;i++)g.add(part(box(.12,11,1.05),'#7a2430',{p:[s*7.5-1+i*.7,5.5,-6],edge:0,shadow:false}));}
  g.add(part(box(18,2,.8),'#a8343c',{p:[0,11,-6],edge:.02}));
  // Boards run toward the audience, the edge of the stage lies in front of everyone, and a painted moon hangs behind.
  for(let i=-12;i<=12;i++)g.add(part(box(.03,.01,16),'#6f4a30',{p:[i*1.5,.006,-3],edge:0,shadow:false}));
  g.add(part(box(40,.5,.3),'#a8754a',{p:[0,-.27,5.1],edge:.01,shadow:false}));
  g.add(part(cyl(1.7,1.7,.08,40),'#f2dda2',{p:[3.6,6.2,-7.7],r:[Math.PI/2,0,0],edge:.02,shadow:false,mat:new THREE.MeshBasicMaterial({color:'#efdba4'})}));
  for(const [x,h] of [[-6,1.6],[-3.4,2.3],[-.6,1.8],[2.4,2.6],[5.4,1.9]])g.add(part(cyl(2.6,2.6,.1,40),'#4d4b66',{p:[x,h-2.2,-7.5],r:[Math.PI/2,0,0],edge:.012,shadow:false}));
  for(const x of [-4,4]){g.add(part(cyl(.2,.3,.8,12),'#4b4a55',{p:[x,9.2,3.5],edge:.04}));const l=new THREE.SpotLight('#fff0cf',60,30,.42,.6,1.5);l.position.set(x,9,4.5);l.target.position.set(x*.15,0,1.5);g.add(l,l.target);}
  g.add(flat(9,4,'#fff6d0',.18,[0,.02,2],[-Math.PI/2,0,0]));
  return g;
}
