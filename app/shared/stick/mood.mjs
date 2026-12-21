/** Marks that set the newer expressions apart, drawn over any head in any style. */
import {jsx,Oval,Capsule} from './art/runtime.mjs';

const INK='#1a1723';
// Raised brows are only for designed heads: on a built-in head they sit on the hair as a second pair.
export function Mood({gesture,t,face,brows=false}){
  const {angry=0,surprised=0,cry=0,laugh=0,think=0,confused=0}=gesture,x=face*.1;
  const brow=(side,inner,outer,key)=>jsx(Capsule,{key,a:[x+side*.18,inner],b:[x+side*.6,outer],width:.1,c:INK});
  return [
    angry>0&&[-1,1].map(side=>brow(side,.5-.22*angry,.55+.08*angry,'angry'+side)),
    brows&&surprised>0&&[-1,1].map(side=>brow(side,.55+.2*surprised,.55+.15*surprised,'surprised'+side)),
    cry>0&&[-1,1].map(side=>{const fall=(t*1.4+(side>0?.5:0))%1;return jsx(Oval,{key:side,x:x+side*.42,y:-.12-fall*.75,rx:.07*cry,ry:.12*cry,c:'#7fc4ea',z:.02})}),
    laugh>0&&[-1,1].map(side=>jsx(Capsule,{key:side,a:[side*1.15,.35],b:[side*(1.15+.3*laugh),.55],width:.07,c:INK})),
    think>0&&[0,1,2].map(i=>jsx(Oval,{key:i,x:face*(.95+i*.3),y:.85+i*.3,rx:think*(.07+i*.04),c:INK})),
    confused>0&&[brows&&brow(1,.55+.2*confused,.55+.3*confused,'confused'),jsx(Capsule,{key:'stem',a:[face*1.25,.75],b:[face*1.25,.75+.35*confused],width:.1,c:INK}),jsx(Oval,{key:'dot',x:face*1.25,y:.55,rx:.07*confused,c:INK})]
  ];
}
