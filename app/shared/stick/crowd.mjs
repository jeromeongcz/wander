/** Small background people: varied, out of step, and always behind the cast. */
import {jsx,Oval,Capsule} from './art/runtime.mjs';

export const crowdActivities=['stand','walk','cheer'];
const shirts=['#b9856a','#6f8fa6','#8aa37a','#a2789a','#c2a45f','#7d7f93','#b06a6a','#5f948e'];
const skins=['#f2d0ad','#d9a878','#b47a52','#8a5a3c'];
const trousers=['#3b4a6b','#5a4636','#4a4d57','#5d4a63','#3f5a4a'];
function Person({i,shirt,skin,activity,t,full}){
  const phase=t*(activity==='walk'?5:activity==='cheer'?7:1.6)+i*2.39,ink='#1a1723';
  const swing=activity==='walk'?.3*Math.sin(phase):0,hop=activity==='cheer'?.18*Math.abs(Math.sin(phase)):.02*Math.sin(phase);
  const hand=side=>activity==='cheer'?[side*.75,2.9+hop]:[side*.55+swing*side,1.35+hop];
  // Storybook people have sleeves and trousers in the background too.
  if(full)return [[-1,1].map(side=>[jsx(Capsule,{a:[side*.13,1.25+hop],b:[side*.22+swing*side,.12],width:.36,c:'#3a2a2a'}),jsx(Capsule,{a:[side*.13,1.25+hop],b:[side*.22+swing*side,.12],width:.27,c:trousers[i%trousers.length],z:.0004})]),
    [-1,1].map(side=>[jsx(Capsule,{a:[side*.3,2.2+hop],b:hand(side),width:.27,c:'#3a2a2a',z:.0006}),jsx(Capsule,{a:[side*.3,2.2+hop],b:hand(side),width:.18,c:skin,z:.0008})]),
    jsx(Capsule,{a:[0,1.4+hop],b:[0,2.15+hop],width:.78,c:'#3a2a2a',z:.001}),jsx(Capsule,{a:[0,1.4+hop],b:[0,2.15+hop],width:.69,c:shirt,z:.0012}),
    jsx(Oval,{x:0,y:2.98+hop,rx:.49,ry:.5,c:['#231e2a','#4a2f22','#6b3f24','#8f8b98'][i%4],z:.0014}),jsx(Oval,{x:0,y:2.86+hop,rx:.41,ry:.4,c:skin,z:.0016})];
  return [[-1,1].map(side=>jsx(Capsule,{key:'leg'+side,a:[side*.1,1.25+hop],b:[side*.25+swing*side,.1],width:.16,c:ink})),
    jsx(Capsule,{a:[0,1.3+hop],b:[0,2.2+hop],width:.5,c:shirt}),
    [-1,1].map(side=>jsx(Capsule,{key:'arm'+side,a:[side*.2,2.1+hop],b:hand(side),width:.12,c:ink})),
    jsx(Oval,{x:0,y:2.75+hop,rx:.46,c:ink}),jsx(Oval,{x:0,y:2.73+hop,rx:.4,c:skin,z:.001+i%3*.0001})];
}
export function crowdElements(crowd,t,seed,style){
  if(!crowdActivities.includes(crowd?.activity))return null;
  const count=Math.max(1,Math.min(30,Math.round(crowd.count)||1));
  return Array.from({length:count},(_,i)=>{
    const n=i+seed,x=-7+14*((i*.618+seed*.13)%1),scale=.5+.08*((n*3)%4)/4;
    const drift=crowd.activity==='walk'?((x+7+t*(.5+n%3*.15))%14)-7:x;
    return jsx('group',{key:i,position:[drift,.55+.1*(n%3),-.12],scale},jsx(Person,{i:n,shirt:shirts[n%shirts.length],skin:skins[(n*5)%skins.length],activity:crowd.activity,t,full:style==='Storybook Cartoon'}));
  });
}
