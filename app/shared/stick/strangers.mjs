/** People nobody named: shoppers, commuters and passers-by, drawn like the cast but smaller, softer and out of step. */
import {jsx,resolve} from './art/runtime.mjs';
import {actorPose} from './motion.mjs';
import {StorytimePerson,timeBody} from './art/storytime.mjs';
import {blend} from './paint.mjs';

const busy=/\bmall\b|check-?out|shop|store|market|palengke|terminal|\bstops?\b|station|plaza|church|simbahan|restaurant|canteen|carinderia|fiesta|hospital|airport|\bport\b|\bpark\b|lobby/i,street=/street|road|sidewalk|bridge|alley|kanto/i;
const waiting=/terminal|\bstops?\b|station|church|simbahan|hospital|airport|lobby|restaurant|canteen|carinderia/i;
const deserted=/\balone\b|\bempty\b|deserted|abandoned|nobody|no one|\bclosed\b|after closing|mag-?isa|walang (?:ibang )?tao|sarado/i;
/** Who would be there when a plan says nothing: a public place has strangers in it, unless the story says it is empty. */
export function strangersFor(place,...words){
  const name=String(place??'');
  if(deserted.test([name,...words].join(' ')))return null;
  return busy.test(name)?{count:6,activity:waiting.test(name)?'stand':'walk'}:street.test(name)?{count:3,activity:'walk'}:null;
}

const skins=['#a56a45','#c08a5e','#8a5a3c','#d9a878'],hairs=['#231e2a','#2b2233','#3b271d','#4a2f22'],tops=['#c9596b','#4f7fb0','#6d9a5b','#8a6fb0','#d08a3e','#3f8f8a','#b8494a','#7a7f92'],cuts=[['bob','long','ponytail','bun'],['messy','cap','messy','bald']],patterns=[null,'stripe',null,'flower','dots',null,'check'];
const haze='#8d7c82',pick=(list,n)=>list[n%list.length],soft=c=>blend(c,haze,.24);
const look=n=>{const fem=n%2===0,old=n%7===3;return {fem,old,child:false,cut:pick(cuts[fem?0:1],n*3+(n>>2)),hair:soft(old?'#8a8790':pick(hairs,n*5)),skin:soft(pick(skins,n*3+1)),build:.96+.05*(n%4),top:pick(fem?['blouse','tee','dress']:['tee','blouse','tee'],n>>1),topColor:soft(pick(tops,n*3)),long:n%5===0,lower:fem&&(n>>1)%3===2?'dress':'trousers',lowerColor:'#474b55',shoe:'#4a4048',pattern:fem||pick(patterns,n)!=='flower'?pick(patterns,n):null,glasses:n%6===5,mole:false,beard:false,moustache:!fem&&n%5===1};};
// More than this many would only hide one another.
export const mostStrangers=8,span=5.6;
/** `cast` is where the named people stand, so those who stand still are seen between them. `raised` lifts them to be seen over a counter; elsewhere their feet are on the ground. */
export function strangerElements(crowd,t,seed,cast=[],raised=false,{Person,body}={Person:StorytimePerson,body:()=>timeBody}){
  const count=Math.min(mostStrangers,Math.round(crowd?.count)||0);if(count<1)return null;
  const people=Array.from({length:count},(_,i)=>{
    const n=i+seed,walks=crowd.activity==='walk'&&i%3!==2,dir=(n*7)%2?1:-1,row=i/Math.max(1,count-1),scale=(raised?.56:.6)+.12*row;
    let x=-span+2*span*((i*.618+seed*.29)%1);
    if(walks)x=((x+span+dir*t*(.55+.12*(n%3)))%(2*span)+2*span)%(2*span)-span;
    else for(const c of cast)if(Math.abs(x-c)<.75)x=c+(x<c?-1:1)*1.15;
    const id='stranger'+i,actor={id,x:0,face:walks?dir:n%2?1:-1,scale:1,color:'#888888',seed:n*3+1};
    // A walk is taken from the middle of a long one, where the steps are even.
    const actions=walks?[{subject:id,kind:'walk',start:0,duration:60,targetX:dir*40}]:crowd.activity==='cheer'?[{subject:id,kind:'wave',start:0,duration:600},{subject:id,kind:'laugh',start:0,duration:600}]:i%2?[{subject:id,kind:'talk',start:0,duration:600}]:[];
    const pose={...actorPose(actor,{duration:600,actors:[actor],actions,cues:[],camera:'static'},walks?20+t:t+n),body:body(look(n)),x:0};
    return jsx('group',{key:i,position:[x,raised?.95-.4*row:.1-.18*row,0],scale},jsx(Person,{poseState:pose,look:look(n),z:0}));
  });
  // Just in front of the place, which with all its details reaches almost to 0, and behind the first prop or vehicle.
  // All at one depth, in the order drawn: nobody's arm or head can come through a vehicle or a prop in front of them.
  const level=node=>({...node,z:0,...(node.children?{children:node.children.map(level)}:{})});
  return jsx('node',{node:{kind:'group',x:0,y:0,rot:0,scale:1,z:-.004,children:resolve(people).nodes.map(level)}});
}
