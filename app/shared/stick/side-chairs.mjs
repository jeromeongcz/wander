/** Chairs that Wander puts beside a long seat when more people sit in a room than belong on it: two stay on the seat, the third gets a chair at its side and the fourth one at the other side.
 * They belong to the shot. The saved room is not changed, and a room that has chairs of its own uses those first. */
import {middleOf,usable,useOf} from './furnish.mjs';
import {around,freeFloor,sizeAt} from './views.mjs';

const tone=(c,by)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(c.slice(i,i+2),16)*by))).toString(16).padStart(2,'0')).join('');
/** The wood of the long seat, so a chair belongs to it: the colour that most of its boards have. */
const woodOf=item=>{const n=new Map();for(const s of item.shapes)if(/^#[0-9a-f]{6}$/i.test(s.color)){const [r,g,b]=[1,3,5].map(i=>parseInt(s.color.slice(i,i+2),16));if(r>90&&r>g*1.15&&g>b*1.1&&g>r*.42)n.set(s.color,(n.get(s.color)??0)+1);}return [...n].sort((a,b)=>b[1]-a[1])[0]?.[0]??'#96653c';};
/** A plain wooden chair in the units of whoever sits on it, its front legs at (0, 0): seen from the side, looking left, or from the front. */
function chairShapes(side,wood){
  const dark=tone(wood,.78),deep=tone(wood,.66),light=tone(wood,1.2),ink=tone(wood,.34),line=(a,b,c,d,w,col)=>[{type:'line',color:ink,points:[a,b,c,d],width:w+.045,glow:false},{type:'line',color:col,points:[a,b,c,d],width:w,glow:false}],poly=(color,...points)=>({type:'polygon',color,points,width:.02,glow:false});
  return side?[...line(-.02,.31,-.02,.99,.075,dark),...line(.52,.36,.59,2.06,.085,dark),...line(.37,1.98,.59,2.06,.055,wood),...line(.35,1.73,.58,1.81,.055,wood),...line(.34,1.45,.57,1.54,.055,wood),
    poly(dark,-.36,.87,.31,.83,.31,.94,-.36,.98),poly(deep,.31,.83,.58,1.05,.58,1.16,.31,.94),poly(light,-.36,.98,.31,.94,.58,1.16,-.08,1.19),
    ...line(-.3,.03,-.3,.86,.09,wood),...line(.3,-.01,.3,.84,.09,wood),...line(-.27,.36,.29,.32,.055,dark),...line(.3,.97,.36,2.02,.09,wood),...line(.27,1.96,.4,2,.065,light)]
  :[...line(-.4,.26,-.4,.95,.075,dark),...line(.4,.26,.4,.95,.075,dark),...line(-.42,1.05,-.45,2.14,.09,wood),...line(.42,1.05,.45,2.14,.09,wood),...line(-.45,2.04,.45,2.04,.1,wood),...line(-.44,1.74,.44,1.74,.07,wood),...line(-.43,1.44,.43,1.44,.07,wood),
    poly(light,-.42,1.18,.42,1.18,.5,.96,-.5,.96),poly(dark,-.5,.96,.5,.96,.5,.84,-.5,.84),...line(-.44,0,-.44,.84,.09,wood),...line(.44,0,.44,.84,.09,wood),...line(-.42,.36,.42,.36,.055,dark)];
}
const SEAT=1.02;
/** Where the two chairs may stand: across from the long seat, looking at it, and beside its end that is farther away. */
function placesBeside(view,bench){
  const item=view.items.find(i=>i.id===bench.item),box=around(item),free=freeFloor(view),half=5*view.aspect,side=bench.face==='left'?-1:1,[mx]=middleOf(bench),ends=[bench.from,bench.to],far=ends[0][1]>ends[1][1]?ends[0]:ends[1],like=sizeAt(view,bench.foot[1]);
  const tables=view.items.filter(i=>i.on==='floor'&&/table|mesa/i.test(i.name)).map(i=>({base:i.base,box:around(i)})),best=(xs,score)=>{let out=null;for(let y=view.eye-1;y>.6;y-=.1)for(const x of xs){const k=sizeAt(view,y),on=free(x,y,.1);
    // Never much nearer to us than the long seat, or whoever sits there would fill the picture.
    if(!on||Math.abs(x)>half-.62*k||k>1.35*like)continue;const s=score(x,y,k);if(s!==null&&(!out||s>out.s))out={x,y,s};}return out;},xs=Array.from({length:Math.floor(20*half)},(_,i)=>-half+i*.1);
  if(bench.face==='front'){
    // Seen from the front, a chair stands at each end and looks to the middle.
    return [1,-1].map(way=>{const end=way>0?box[2]:box[0],p=best(xs,(x,y,k)=>way*(x-end)<.5*k?null:-Math.abs(x-end-way*.75*k)-1.5*Math.abs(y-bench.foot[1]+.25));return p&&{...p,face:way>0?'left':'right',half:false};});
  }
  const table=tables.find(t=>Math.abs((t.box[0]+t.box[2])/2-mx)<4),across=best(xs,(x,y,k)=>{
    const past=side*(x-(table?side>0?table.box[2]:table.box[0]:far[0]+side*1.2));if(past<(table&&y>table.base?-.1:.3)*k)return null;return -.9*Math.abs(past-.55*k)-2.2*Math.abs(k-like)-(table?.8*Math.abs(y-table.base):0);});
  const near=best(xs,(x,y,k)=>{const past=side*(x-(side>0?box[2]:box[0]));if(past<.32*k||past>1.1*k||across&&Math.abs(x-across.x)<.62*(k+sizeAt(view,across.y)))return null;return -past-1.2*Math.abs(y-(item.base-.15));});
  return [across&&{...across,face:side>0?'left':'right',half:false},near&&{...near,face:side>0?'right':'left',half:true}];
}
const views=new WeakMap();
/** The room with the chairs this many people need. */
export function withChairs(stage,view){
  const riders=new Set((stage.objects??[]).flatMap(o=>(o.riders??[]).map(r=>r.actor))),asked=stage.matchView?.sit??{},spots=stage.matchView?.at??{};
  const sitting=(stage.actors??[]).filter(a=>!riders.has(a.id)&&!(spots[a.id]&&!asked[a.id]?.seat)&&(stage.actions??[]).filter(m=>m.subject===a.id&&['sit','stand'].includes(m.kind)).some(m=>m.kind==='sit'));
  if(sitting.length<3)return view;
  const use=useOf(view),open=use.seats.filter(usable),benches=open.filter(s=>s.kind==='bench'),own=open.filter(s=>s.kind!=='bench').length;if(benches.length!==1)return view;
  const [bench]=benches,wanted=Math.min(2,sitting.length-2)-own;if(wanted<1)return view;
  const byHand=sitting.filter(a=>asked[a.id]?.seat===bench.id).length,key=[wanted,sitting.length,byHand].join();
  const known=views.get(view)??views.set(view,new Map()).get(view);
  if(!known.has(key)){
    // Two or more who were put on the long seat by hand stay there.
    const spare=sitting.length-byHand,chairs=placesBeside(view,bench).filter(Boolean).slice(0,Math.min(wanted,spare)),wood=woodOf(view.items.find(i=>i.id===bench.item)),d=n=>+n.toFixed(3);
    const made=chairs.map((c,i)=>{const k=sizeAt(view,c.y),flip=c.face==='right'&&!c.half?-1:1,id='side-chair-'+(i+1);
      return {item:{id,name:`Added chair ${i+1}`,kind:'furniture',on:'floor',base:d(c.y),shapes:chairShapes(!c.half,wood).map(s=>({...s,points:s.points.map((v,n)=>d(n%2?c.y+v*k:c.x+flip*v*k)),width:d(s.width*k)}))},
        seat:{id,item:id,name:`Added chair ${i+1}`,kind:'chair',surface:[[-.4,.95],[.4,.95],[.4,1.15],[-.4,1.15]].map(([a,b])=>[d(c.x+a*k),d(c.y+b*k)]),from:[d(c.x),d(c.y+SEAT*k)],to:[d(c.x),d(c.y+SEAT*k)],foot:[d(c.x),d(c.y)],face:c.face,capacity:1,sure:1,how:['Added because the long seat is full'],state:'approved',...(c.half?{half:true}:{}),added:true}};});
    known.set(key,made.length?{...view,items:[...view.items,...made.map(m=>m.item)],use:{...use,seats:[...use.seats.map(s=>s===bench?{...s,capacity:Math.min(s.capacity,Math.max(byHand,2,sitting.length-own-made.length))}:s),...made.map(m=>m.seat)]}}:view);
  }
  return known.get(key);
}
