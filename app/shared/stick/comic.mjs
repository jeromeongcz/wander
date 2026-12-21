/** Comic marks around a character: flat shapes that follow the head while their time runs. */
import {jsx,Poly,Capsule,Oval} from './art/runtime.mjs';

export const comicKinds=['speedlines','impact','sweat','exclaim','question'];
function Mark({kind,t,ink,accent,water,face}){
  if(kind==='speedlines')return [-.5,0,.5].map((y,i)=>jsx(Capsule,{key:i,a:[-face*(1.3+i%2*.3),y],b:[-face*(2.3+.15*Math.sin(t*20+i)),y],width:.07,c:ink}));
  if(kind==='impact')return Array.from({length:8},(_,i)=>{const a=i*Math.PI/4,r=1.6+.1*Math.sin(t*30);return jsx(Capsule,{key:i,a:[Math.cos(a)*1.2,Math.sin(a)*1.2],b:[Math.cos(a)*r,Math.sin(a)*r],width:.09,c:accent})});
  if(kind==='sweat'){const fall=(t*.9)%1*.4;return [jsx(Poly,{points:[[1.1,.9-fall],[.98,.5-fall],[1.22,.5-fall]],c:water}),jsx(Oval,{x:1.1,y:.46-fall,rx:.13,c:water})]}
  if(kind==='exclaim')return [jsx(Capsule,{a:[.95,1],b:[1.05,1.65],width:.18,c:accent}),jsx(Oval,{x:.92,y:.72,rx:.11,c:accent})];
  return [[[.8,1.45],[1,1.65]],[[1,1.65],[1.25,1.45]],[[1.25,1.45],[1.05,1.15]]].map(([a,b],i)=>jsx(Capsule,{key:i,a,b,width:.13,c:accent})).concat(jsx(Oval,{key:'dot',x:1.04,y:.85,rx:.09,c:accent}));
}
/** `heads` gives each character's head centre, size and facing in world units; the first is the default subject. */
export function comicElements(items,heads,t,style){
  const mono=style==='Monochrome Stickman';
  return (items??[]).filter(item=>comicKinds.includes(item.kind)).map((item,i)=>{
    const head=item.subject?heads.find(h=>h.id===item.subject):heads[0];
    if(!head)throw new Error(`Comic ${item.kind}: there is no character "${item.subject}" in this shot.`);
    if(t<item.start||t>=item.start+item.duration)return null;
    // Kept small enough that a mark stays on screen even in a close-up.
    return jsx('group',{key:i,position:[head.x,head.y,2.5],scale:head.size*.6},
      jsx(Mark,{kind:item.kind,t,face:head.face,ink:'#777777',accent:'#e8a84a',water:mono?'#d6d6d6':'#7fc4ea'}));
  });
}
