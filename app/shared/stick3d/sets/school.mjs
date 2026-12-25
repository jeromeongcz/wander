/** A school: a long front with a door, windows, steps and a flag, a yard fence, a bench and a tree. */
import {THREE,part,sph,box,cyl,flat}from '../kit.mjs';
import {lightWindows} from './village.mjs';
export function school(time){
  const g=new THREE.Group();
  g.add(part(box(90,.2,60),'#b6d79a',{p:[0,-.1,-14],edge:0,shadow:false}));
  g.add(part(box(60,.24,4.6),'#d1c4ad',{p:[0,-.08,1.8],edge:0,shadow:false}));
  g.add(part(box(14,5,4),'#e6c184',{p:[0,2.7,-5],edge:.012}),part(box(14.6,.5,4.6),'#a8554b',{p:[0,5.4,-5],edge:.02}));
  g.add(part(box(3.4,2.4,3.4),'#e6c184',{p:[0,6,-5],edge:.012}),part(new THREE.ConeGeometry(2.6,1.6,4),'#a8554b',{p:[0,7.9,-5],r:[0,Math.PI/4,0],edge:.02}));
  g.add(part(box(1.6,2.4,.12),'#7d5b3e',{p:[0,1.4,-2.94],edge:.04}));
  for(const x of [-5.4,-3.4,-1.9,1.9,3.4,5.4])for(const y of [1.8,4])g.add(part(box(1,1.2,.1),'#fff4d6',{p:[x,y,-2.95],edge:.03}),part(box(.8,1,.12),'#bfe3f0',{p:[x,y,-2.93],edge:0,shadow:false}));
  for(let i=0;i<3;i++)g.add(part(box(2.8-i*.2,.2,.8),'#bfb5a6',{p:[0,.1+i*.2,-2.6+(2-i)*.0+.3-i*.1],edge:.03}));
  g.add(part(cyl(.05,.05,5.4,10),'#4b4a55',{p:[8.4,2.7,-1],edge:.05}),part(box(1.4,.8,.04),'#d9604f',{p:[9.1,5,-1],edge:.03}));
  for(let i=0;i<14;i++)g.add(part(box(.13,.8,.08),'#f1e8d6',{p:[-14+i*.55,.4,-.45],edge:.06}));
  g.add(part(box(2.2,.12,.6),'#8a5a3a',{p:[-4.4,.55,-.6],edge:.03}),part(box(2.2,.5,.1),'#8a5a3a',{p:[-4.4,.85,-.9],edge:.03}));
  for(const x of [-5.3,-3.5])g.add(part(box(.12,.5,.5),'#4b4a55',{p:[x,.27,-.6],edge:.04}));
  const t=new THREE.Group();t.add(part(cyl(.16,.24,2,10),'#7d5b3e',{p:[0,1,0],edge:.05}),part(sph(1.2),'#5f9a5a',{p:[0,2.8,0],edge:.02}));t.position.set(-10,0,-2.6);g.add(t);
  return lightWindows(g,time);
}
