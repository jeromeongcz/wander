/** Marks that set the newer expressions apart, drawn over any head in any style. */
import {jsx,Oval,Rect,Capsule} from './art/runtime.mjs';

const INK='#1a1723';
// Eyes and mouth that a mood redraws. Each head passes its own eye size and skin so they fit any style.
export function Eye({gesture={},r,skin,ink=INK,children}){
  if(gesture.laugh>.5)return [-1,1].map(side=>jsx(Capsule,{key:side,a:[side*r*1.1,-r*.25],b:[0,r*.55],width:r*.5,c:ink,z:.02}));
  if(!(gesture.tired>.3))return children;
  // A heavy lid over the top half, and a shadow under the eye.
  return [jsx('group',{key:'eye',children}),jsx(Rect,{key:'lid',x:0,y:r*.72,w:r*2.5,h:r*1.3,c:skin,z:.04}),
    jsx(Capsule,{key:'edge',a:[-r*1.15,r*.08],b:[r*1.15,r*.08],width:r*.42,c:ink,z:.045}),jsx(Capsule,{key:'bag',a:[-r*.8,-r*1.6],b:[r*.8,-r*1.6],width:r*.22,c:'#8a6f8f',z:.045})];
}
export function Wavy({y,w,c=INK,z}){
  return [0,1,2,3].map(i=>jsx(Capsule,{key:i,a:[-w+i*w/2,y+(i%2?w*.22:-w*.22)],b:[-w+(i+1)*w/2,y+(i%2?-w*.22:w*.22)],width:w*.24,c,z}));
}
// Raised brows are only for designed heads: on a built-in head they sit on the hair as a second pair.
export function Mood({gesture,t,face,brows=false,flat=0}){
  const {angry=0,surprised=0,cry=0,laugh=0,think=0,confused=0}=gesture,x=face*.1,
    // Over somebody who lies down these marks go above the head, not on the chest.
    aside=u=>face*(u-.8*flat),above=v=>v+.6*flat;
  const brow=(side,inner,outer,key)=>jsx(Capsule,{key,a:[x+side*.18,inner],b:[x+side*.6,outer],width:.1,c:INK});
  return [
    angry>0&&[-1,1].map(side=>brow(side,.5-.22*angry,.55+.08*angry,'angry'+side)),
    brows&&surprised>0&&[-1,1].map(side=>brow(side,.55+.2*surprised,.55+.15*surprised,'surprised'+side)),
    cry>0&&[-1,1].map(side=>{const fall=(t*1.4+(side>0?.5:0))%1;return [jsx(Capsule,{key:'stream'+side,a:[x+side*.44,-.14],b:[x+side*.5,-.78],width:.1*cry,c:'#7fc4ea',z:.02}),jsx(Oval,{key:side,x:x+side*.5,y:-.16-fall*.75,rx:.09*cry,ry:.14*cry,c:'#7fc4ea',z:.025})]}),
    laugh>0&&[-1,1].map(side=>jsx(Capsule,{key:side,a:[side*1.15,.35],b:[side*(1.15+.3*laugh),.55],width:.07,c:INK})),
    think>0&&[0,1,2].map(i=>jsx(Oval,{key:i,x:aside(.95+i*.3),y:above(.85+i*.3),rx:think*(.07+i*.04),c:INK})),
    confused>0&&[brows&&brow(1,.55+.2*confused,.55+.3*confused,'confused'),jsx(Capsule,{key:'stem',a:[aside(1.25),above(.75)],b:[aside(1.25),above(.75+.35*confused)],width:.1,c:INK}),jsx(Oval,{key:'dot',x:aside(1.25),y:above(.55),rx:.07*confused,c:INK})]
  ];
}
