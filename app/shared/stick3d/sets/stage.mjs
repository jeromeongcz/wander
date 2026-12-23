/** A theatre stage: a wooden floor, red curtains, backdrop panels, steps and two spotlights. */
import {THREE,part,box,cyl,flat}from '../kit.mjs';
export function stage(){
  const g=new THREE.Group();
  g.add(part(box(40,.3,16),'#8a5e3e',{p:[0,-.15,-3],edge:0,shadow:false}));
  g.add(part(box(40,12,.3),'#3c3a4e',{p:[0,6,-8],edge:0,shadow:false}));
  for(const s of [-1,1]){g.add(part(box(3,11,1),'#a8343c',{p:[s*7.5,5.5,-6],edge:.02}));for(let i=0;i<4;i++)g.add(part(box(.12,11,1.05),'#7a2430',{p:[s*7.5-1+i*.7,5.5,-6],edge:0,shadow:false}));}
  g.add(part(box(18,2,.8),'#a8343c',{p:[0,11,-6],edge:.02}));
  for(let i=0;i<3;i++)g.add(part(box(6,.25,1.3),'#a8754a',{p:[0,.12+i*.25,2.6+(2-i)*1.0-.2],edge:.03}));
  for(const x of [-4,4]){g.add(part(cyl(.2,.3,.8,12),'#4b4a55',{p:[x,9.2,-3],edge:.04}));const l=new THREE.SpotLight('#fff0cf',60,30,.4,.5,1.5);l.position.set(x,9,-3);l.target.position.set(x*.2,0,0);g.add(l,l.target);}
  g.add(flat(9,4,'#fff6d0',.18,[0,.02,0],[-Math.PI/2,0,0]));
  return g;
}
