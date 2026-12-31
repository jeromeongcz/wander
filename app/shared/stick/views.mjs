/** A place drawn from the viewpoint of its reference: what the picture shows, where, and how deep. Data and geometry only; `matched.mjs` draws it.
 * Units: the picture is 10 tall and 10 × aspect wide, y goes up, x 0 is its middle, y 0 its lower edge. */
import {boxOf} from './dressing.mjs';
import {spaced} from './placement.mjs';
import {handKinds} from './hands.mjs';
import {depthAt,layout3d} from '../stick3d/layout.mjs';
import {faces,usable,useFor,useOf} from './furnish.mjs';
import {withChairs} from './side-chairs.mjs';
import {assign} from './seating.mjs';
import {bedsideOf} from './natural.mjs';

/** A grown-up on the flat stage is this tall, so this is what turns stage units into picture units. */
export const ADULT=4.5;
/** From the middle of the head to the feet of a grown-up who lies down, and to the hips. */
const LYING=3.5,TRUNK=1.75;
export const wallSides=['left','back','right'],itemKinds=['furniture','door','window','decor'],hangs=['left','back','right','ceiling','floor'];
const wallFinishes=['boards','plaster','amakan'],ceilingFinishes=['beams','plain'],floorFinishes=['cement','boards','tiles'];
const list=(v,max=1e3)=>Array.isArray(v)?v.slice(0,max):[],num=(v,lo,hi,fallback)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):fallback;
const text=(v,max=60)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,max):'',hex=(v,fallback)=>/^#[0-9a-f]{6}$/i.test(v)?v:fallback,oneOf=(v,all)=>all.includes(v)?v:all[0];
const named=v=>typeof v==='string'&&/^[\w-]{1,60}$/.test(v),own=(items,make)=>{const seen=new Set();return items.flatMap((v,i)=>{const id=named(v?.id)?v.id:'n'+(i+1);if(seen.has(id))return [];const out=make(v,id);if(out)seen.add(id);return out?[out]:[];});};

/** Saved and AI views alike are only ever shapes and numbers. A view without anything in it is no view. */
export function cleanViews(input,cleanShapes){
  return own(list(input,4),(v,id)=>{
    const aspect=num(v?.aspect,.4,2.5,.75),half=5*aspect,eye=num(v?.eye,1,9.5,5.5),y=(n,f)=>num(n,-6,16,f),x=(n,f)=>num(n,-half-4,half+4,f);
    const walls=list(v?.walls,3).filter((w,i,all)=>wallSides.includes(w?.side)&&all.findIndex(q=>q?.side===w.side)===i).flatMap(w=>{
      const x1=x(w.x1,-half),x2=x(w.x2,half),top=[y(w.top?.[0],eye+3),y(w.top?.[1],eye+3)],foot=[y(w.foot?.[0],eye-1.5),y(w.foot?.[1],eye-1.5)];
      // The eye looks straight at a wall somewhere between its foot and its top; anything else is no wall of this picture.
      return x2-x1<.05||Math.min(...top)<=eye||Math.max(...foot)>=eye?[]:[{side:w.side,x1,x2,top,foot,color:hex(w.color,'#c9bfa8'),trim:hex(w.trim,'#e8e2d6'),finish:oneOf(w.finish,wallFinishes)}];
    }).sort((a,b)=>a.x1-b.x1);
    const items=own(list(v?.items,48),(m,key)=>{
      const shapes=cleanShapes(m?.shapes);if(!shapes.length)return null;
      const b=around({shapes}),on=hangs.includes(m.on)?m.on:'floor',top=list(m.top,3);
      return {id:key,name:text(m.name)||key,kind:oneOf(itemKinds.includes(m.kind)?m.kind:'decor',itemKinds),on,...(on==='floor'?{base:num(m.base,-6,eye-.2,Math.min(eye-.2,b[1]))}:{}),...(m.keep===true?{keep:true}:{}),
        ...(on==='floor'&&top.length===3&&top.every(Number.isFinite)?{top:[x(Math.min(top[0],top[1])),x(Math.max(top[0],top[1])),y(top[2])]}:{}),
        ...(on==='floor'&&m.lie?.top?.length===4&&[m.lie.head,m.lie.feet,...m.lie.top].every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))&&Math.hypot(m.lie.feet[0]-m.lie.head[0],m.lie.feet[1]-m.lie.head[1])>.5?{lie:{head:[x(m.lie.head[0]),y(m.lie.head[1])],feet:[x(m.lie.feet[0]),y(m.lie.feet[1])],top:m.lie.top.map(p=>[x(p[0]),y(p[1])]),cover:hex(m.lie.cover,'#5f86b3'),...(hex(m.lie.stripe)?{stripe:m.lie.stripe}:{})}}:{}),shapes};
    });
    if(!items.length)return null;
    const foot=Math.min(eye-.3,...walls.filter(w=>w.side==='back').flatMap(w=>w.foot)),floor=list(v?.floor,12).filter(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)).map(([a,b])=>[x(a),num(b,-6,eye-.3,0)]);
    const spots=own(list(v?.spots,12),(s,key)=>Number.isFinite(s?.x)&&Number.isFinite(s?.y)?{id:key,name:text(s.name)||key,x:x(s.x),y:num(s.y,-6,eye-.3,foot),...(s.sit===true?{sit:true}:{})}:null);
    const view={id,name:text(v?.name)||'Reference view',aspect,eye,people:num(v?.people,.4,4,1),middle:x(v?.middle,0),walls,
      ceiling:{color:hex(v?.ceiling?.color,'#d9d2c4'),beam:hex(v?.ceiling?.beam,'#efe9dc'),finish:oneOf(v?.ceiling?.finish,ceilingFinishes)},
      ground:{color:hex(v?.ground?.color,'#9a9184'),finish:oneOf(v?.ground?.finish,floorFinishes)},
      floor:floor.length>2?floor:[[-half,0],[half,0],[half,foot],[-half,foot]],items,spots};
    // Where people can sit and what lies on the tables is saved with the view, so every shot in it uses the same.
    const use=useFor(view,v?.use);return use.seats.length||use.tables.length?{...view,use}:view;
  });
}
/** What a shot keeps of its choice: which view, how it is framed, and who or what was moved by hand. */
export function cleanMatch(m){
  if(!m||typeof m!=='object'||Array.isArray(m))return null;
  const at=Object.entries(m.at??{}).filter(([id,p])=>/^[\w-]{1,100}$/.test(id)&&Number.isFinite(p?.x)&&Number.isFinite(p?.y)).slice(0,40).map(([id,p])=>[id,{x:num(p.x,-20,20,0),y:num(p.y,-6,9.2,0)}]);
  const sit=Object.entries(m.sit??{}).filter(([id,s])=>/^[\w-]{1,100}$/.test(id)&&(named(s?.seat)||Number.isFinite(s?.size))).slice(0,12).map(([id,s])=>[id,{...(named(s.seat)?{seat:s.seat,n:Math.round(num(s.n,0,5,0))}:{}),...(faces.includes(s.face)?{face:s.face}:{}),...(Number.isFinite(s.size)&&s.size!==1?{size:num(s.size,.7,1.3,1)}:{})}]);
  return {...(named(m.view)?{view:m.view}:{}),...(num(m.x,-15,15,0)?{x:num(m.x,-15,15,0)}:{}),...(num(m.y,-10,10,0)?{y:num(m.y,-10,10,0)}:{}),...(num(m.zoom,.5,4,1)!==1?{zoom:num(m.zoom,.5,4,1)}:{}),...(at.length?{at:Object.fromEntries(at)}:{}),...(sit.length?{sit:Object.fromEntries(sit)}:{}),...(m.keep===true?{keep:true}:{}),...(m.follow===true?{follow:true}:{})};
}
/** Nobody stands between two people of whom one walks up to hug the other: they start behind whoever comes. */
const clearWay=({actors,actions=[]})=>actors.map(a=>{
  const hug=actions.find(m=>m.kind==='hug'&&m.with&&![m.subject,m.with].includes(a.id)&&actions.some(w=>w.kind==='walk'&&w.subject===m.subject&&w.start<m.start)),[who,to]=[hug?.subject,hug?.with].map(id=>actors.find(b=>b.id===id));
  return who&&to&&(a.x-who.x)*(a.x-to.x)<0&&!actions.some(m=>m.subject===a.id&&['walk','run'].includes(m.kind))?{...a,x:who.x-Math.sign(to.x-who.x)*2}:a;
});
/** A place drawn both for tall and for wide videos is seen in the drawings of the video's own shape. A place with one shape is seen as it is. */
export function ofShape(views,format){
  const wide=views.filter(v=>v.aspect>1);
  return !format||!wide.length||wide.length===views.length?views:format==='9:16'?views.filter(v=>v.aspect<=1):wide;
}
/** A shot in a place with an approved view shows that view, also when the place got it after the shot was planned. Not when somebody turned it off, or when the shot needs a side no view shows. */
export function followView(stage,views){
  return !stage||!views.length||stage.matchView||stage.viewAsked||stage.ownView?stage:{...stage,...(stage.actors?{actors:clearWay(stage)}:{}),matchView:{view:views[0].id,follow:true}};
}
/** The view a shot asks for, or null: without the option, and when that view is no longer there, the shot is drawn as it always was. */
export function viewOf(stage,designs){
  const asked=stage?.matchView;if(!asked)return null;
  const views=designs?.models?.find(m=>m.id===stage.place)?.views??[];
  const view=(asked.view?views.find(v=>v.id===asked.view):views[0])??null;return view&&withChairs(stage,fitted(view));
}
/** Whether somebody lies down indoors while the view only shows the building from outside: a bed does not stand in the street. Not once people were given places in that view. */
export const bedOutside=(stage,view)=>!view.walls.length&&stage.environment==='room'&&!Object.keys(stage.matchView?.at??{}).length&&!view.items.some(i=>i.lie)&&(stage.actions??[]).some(a=>a.kind==='lie');
/** The view with people as large as its seats ask for: the same everywhere in it, sitting or standing. */
const sizes=new WeakMap();
export function fitted(view){
  if(sizes.has(view))return sizes.get(view);
  const size=useOf(view).people?.size??view.people,items=view.items.map(grounded),own=size===view.people&&items.every((i,n)=>i===view.items[n]);
  sizes.set(view,own?view:{...view,people:size,items,use:useOf(view)});return sizes.get(view);
}
/** What lies flat on the ground, by the first thing its name says: “Concrete street”, not “Street lamp” or “Tree over the yard”. */
const FLAT=/^(?:[\w'-]+ ){0,3}(?:floor|mat|rug|carpet|banig|sahig|yard|bakuran|street|road|kalsada|kalye|path|pathway|walkway|sidewalk|bangketa|pavement|driveway|lawn|damuhan|ground|soil|court|plaza)$/i;
export const liesFlat=item=>item.on==='floor'&&!item.top&&!item.lie&&item.kind!=='furniture'&&FLAT.test(item.name.split(/,|:| (?:of|with|and|in|at|on|over|under|by|beside|near|outside|behind|sa|ng|na) /i)[0].trim());
/** A table stands where its legs do. One that was planned well behind them would show people in front of its top, as if they stood on it. The ground begins at its far edge: planned at the near one it would cover everybody who stands on it. */
function grounded(item){
  if(liesFlat(item)){const far=Math.max(...item.shapes.map(s=>boxOf(s)[3]));return item.base<far?{...item,base:far}:item;}
  if(!item.top||!(item.base>-Infinity))return item;
  const boxes=item.shapes.map(boxOf),wide=boxes.reduce((a,b)=>(b[2]-b[0])*(b[3]-b[1])>(a[2]-a[0])*(a[3]-a[1])?b:a);
  const feet=item.shapes.flatMap(({type,points:p},i)=>{const [x1,y1,x2,y2]=boxes[i];return ['rect','line'].includes(type)&&p.length===4&&y2-y1>.4&&x2-x1<.3*(y2-y1)&&y1<wide[1]?[y1]:[];}),far=Math.max(...feet);
  return feet.length>1&&item.base-far>.3?{...item,base:far}:item;
}
/** How high hands work, for a person of size 1: as high as the app's own table. */
const HANDS=1.4;
/** The table in the room that hands can work on (not a low one for coffee, nor one nearer the camera than people belong), and how far from the camera whoever works there stands: right behind it, where its top is as high as their hands need. */
export function worktop(view){
  for(const item of view.items.filter(i=>i.top).sort((a,b)=>a.base-b.base)){
    const [lo,hi,at]=item.top,y=item.base+.04,k=sizeAt(view,y),rise=y+HANDS*k-at;
    if(hi-lo>.8*k&&Math.abs(floorAt(view,y).y-y)<.01&&rise>-.1*k&&rise<.6*k&&!(view.spots?.length&&k>1.1*Math.max(...view.spots.map(s=>sizeAt(view,s.y)))))return {item,lo,hi,y};
  }
  return null;
}
/** Who works with a thing on a table while they stand. */
const worksAt=(stage,id)=>(stage.actions??[]).some(a=>a.subject===id&&handKinds.includes(a.kind)&&(stage.props??[]).some(p=>(p.instance??p.model)===a.object&&!p.holder));
/** Who cleans something of the place itself. shortcut: a short wipe in a shot where somebody cries or is sad dries tears; give the action its own target when a story needs both. */
const cleans=(stage,id)=>(stage.actions??[]).some(a=>a.subject===id&&a.kind==='wipe'&&!a.object&&!(a.duration<3&&stage.actions.some(q=>['cry','sad'].includes(q.kind))));
/** Where somebody stands who wipes a table of the room, and the part of its top the cloth goes over. They stay behind a counter they are behind already; else they stand in front of the nearer end, turned to it, so that the hand on the top is seen. */
function wiping(view,own,others){
  const at=i=>own.y>i.base&&own.x>i.top[0]-.5&&own.x<i.top[1]+.5;
  for(const item of view.items.filter(i=>i.top).sort((a,b)=>at(b)-at(a)||a.base-b.base)){
    const [lo,hi,top]=item.top,half=5*view.aspect,behind=at(item),y=behind?own.y:item.base-.05,k=sizeAt(view,y),high=(top-y)/k;
    if(hi-lo<.6*k||high<.8||high>2.25||Math.abs(floorAt(view,y).y-y)>.01||view.spots.length&&k>1.1*Math.max(...view.spots.map(s=>sizeAt(view,s.y))))continue;
    if(behind){const far=Math.max(top,...(useOf(view).tables.find(t=>t.item===item.id)?.surface??[]).map(p=>p[1]));return {x:own.x,y,wipes:{lo,hi,y:far+.08*k}};}
    const ends=[lo-.45*k,hi+.45*k].filter(x=>Math.abs(x)<=half-.5*k).sort((a,b)=>Math.abs(a-own.x)-Math.abs(b-own.x)),x=ends.find(x=>others.every(o=>Math.abs(o.x-x)>=.5*(k+sizeAt(view,o.y))))??ends[0];
    if(x!==undefined)return {x,y,wipes:{lo,hi,y:top}};
  }
  return null;
}
export const around=item=>{const b=item.shapes.map(boxOf);return [0,1,2,3].map(i=>Math[i<2?'min':'max'](...b.map(x=>x[i])));};

/** How large one stage unit is for somebody whose feet are at this height of the picture. */
export const sizeAt=(view,y)=>view.people*Math.max(.15,view.eye-y)/ADULT;
/** From one end of the floor to the other at this height. An end at the side of the picture is open: people may walk in there. */
export function floorAt(view,y){
  const ys=view.floor.map(p=>p[1]),at=Math.min(Math.max(...ys)-.01,Math.max(Math.min(...ys)+.01,y)),half=5*view.aspect;
  const xs=view.floor.flatMap((p,i)=>{const q=view.floor[(i+1)%view.floor.length];return (p[1]<=at)!==(q[1]<=at)?[p[0]+(at-p[1])/(q[1]-p[1])*(q[0]-p[0])]:[];});
  const lo=Math.min(...xs),hi=Math.max(...xs);
  return {y:at,lo:lo<=-half+.1?-Infinity:lo,hi:hi>=half-.1?Infinity:hi};
}
/** Who lies in which bed of the place: where their head is, how large they are and how the bed turns them; `from` is where they stand before they lie down. Somebody moved by hand lies where they were put. */
export function bedsOf(stage,view){
  const beds=view.items.filter(i=>i.lie),out=new Map();
  for(const id of new Set((stage.actions??[]).filter(a=>a.kind==='lie').map(a=>a.subject))){
    const actor=(stage.actors??[]).find(a=>a.id===id);if(!actor||stage.matchView?.at?.[id]||!beds.length)continue;
    const {base,lie:{head,feet,top,cover,stripe=cover}}=beds.shift(),face=feet[0]>=head[0]?1:-1,[dx,dy]=[feet[0]-head[0],feet[1]-head[1]],long=Math.hypot(dx,dy),near=sizeAt(view,base);
    // A bed seen from its foot end is short in the picture: the legs are out of sight under the blanket, so nobody has to be tiny to fit.
    const short=long<.5*LYING*near;
    out.set(id,{x:head[0],y:head[1],k:short?Math.min(.8*near,long/TRUNK):long/LYING,short,turn:Math.atan2(dy*face,dx*face),face,base,head,feet,top,cover,stripe,from:[(top[0][0]+top[1][0])/2,base-.1]});
  }
  return out;
}
/** Whether somebody ends up sitting in this shot. */
const sitsIn=(stage,id)=>(stage.actions??[]).filter(a=>a.subject===id&&['sit','stand'].includes(a.kind)).some(a=>a.kind==='sit');
const inside=(view,x,y)=>{const f=floorAt(view,y);return {x:Math.min(f.hi,Math.max(f.lo,x)),y:f.y};};

/** Where each person belongs: by hand, else on the view's own places from left to right. Whoever touches another stays beside them.
 * `from` is the place on the flat stage that lands on (x, y); a step on the stage is a step from there. */
export function standsOf(stage,view,seconds=0){
  const saved=stage.matchView?.at??{},{actors=[],actions=[]}=spaced(stage),riders=new Set((stage.objects??[]).flatMap(o=>(o.riders??[]).map(r=>r.actor)));
  const rest=a=>{
    // The place they stay at longest, so somebody who walks in ends up where they belong.
    let x=a.x,since=0,best=[-1,a.x,0];const stay=till=>{if(till-since>best[0])best=[till-since,x,since];};
    for(const m of actions.filter(m=>m.subject===a.id&&['walk','run'].includes(m.kind)&&Number.isFinite(m.targetX)).sort((p,q)=>p.start-q.start)){stay(m.start);x=m.targetX;since=m.start+m.duration;}
    stay(seconds);return best;
  };
  const asleep=bedsOf(stage,view),sitters=actors.filter(a=>!riders.has(a.id)&&!asleep.has(a.id)&&sitsIn(stage,a.id)&&!(saved[a.id]&&!stage.matchView?.sit?.[a.id]?.seat)),seated=useOf(view).seats.length?assign(stage,view,sitters.map(a=>({id:a.id,child:(a.scale??1)<.85,from:rest(a)[1]}))):{taken:new Map(),problems:[]};
  // Whoever holds the hand of somebody in bed stands in front of it, beside the chest; the face stays free.
  const visits=new Map(actions.filter(m=>['give','hug','holdhands'].includes(m.kind)).flatMap(m=>[[m.subject,m.with],[m.with,m.subject]]).filter(([id,to])=>asleep.has(to)&&!asleep.has(id)&&!saved[id]&&!seated.taken.has(id)&&!riders.has(id)).map(([id,to])=>{
    const bed=asleep.get(to),[flat,visitor]=[to,id].map(q=>actors.find(a=>a.id===q));return [id,{...inside(view,bed.x+bed.face*1.9*bed.k,bed.base-.1),from:bedsideOf({...flat,face:bed.face},flat.x,visitor),visits:true}];}));
  const people=actors.filter(a=>!riders.has(a.id)&&!asleep.has(a.id)&&!visits.has(a.id)&&!seated.taken.has(a.id)).map(a=>({id:a.id,from:rest(a)[1],sits:actions.some(m=>m.subject===a.id&&m.kind==='sit')})),group=new Map(people.map(p=>[p.id,p.id]));
  const root=id=>group.get(id)===id?id:root(group.get(id));
  for(const m of actions)if(['give','hug','holdhands','push'].includes(m.kind)&&group.has(m.subject)&&group.has(m.with))group.set(root(m.with),root(m.subject));
  const teams=[...new Set(people.map(p=>root(p.id)))].map(id=>{const all=people.filter(p=>root(p.id)===id);return {all,from:all.reduce((n,p)=>n+p.from,0)/all.length,sits:all.length===1&&all[0].sits&&!saved[all[0].id]};});
  const out=new Map(visits),line=lineOf(view);out.problems=seated.problems;
  // Whoever walks in or away is at the seat while they sit, so it is that place on the stage that lands on the seat.
  const sitsAt=a=>{const start=Math.min(...actions.filter(m=>m.subject===a.id&&m.kind==='sit').map(m=>m.start));return actions.filter(m=>m.subject===a.id&&['walk','run'].includes(m.kind)&&Number.isFinite(m.targetX)&&m.start<start).sort((p,q)=>p.start-q.start).at(-1)?.targetX??a.x;};
  for(const [id,p] of seated.taken)out.set(id,{x:p.x,y:p.floor,from:sitsAt(actors.find(a=>a.id===id)),seated:true,place:p});
  // Side by side in a picture, never with the first of the list always in front.
  const seat=(own,spots)=>{const chosen=spots.slice(0,own.length).sort((a,b)=>a.x-b.x);[...own].sort((a,b)=>a.from-b.from).forEach((team,i)=>{
    const f=floorAt(view,line),lo=Math.max(f.lo,-5*view.aspect)+.6,hi=Math.min(f.hi,5*view.aspect)-.6,spot=chosen[i]??{x:lo+(hi-lo)*(i+.5)/own.length,y:line};
    for(const p of team.all){const k=sizeAt(view,spot.y);out.set(p.id,{x:spot.x+(p.from-team.from)*k,y:spot.y,from:p.from,...(spot.sit&&p.sits?{seated:true}:{})});}
  });};
  const chairs=useOf(view).seats.length?[]:view.spots.filter(s=>s.sit),sitting=teams.filter(t=>t.sits).slice(0,chairs.length);
  seat(sitting,chairs);
  // Nobody is placed right in front of somebody who sits, or of the face of somebody in bed, while there is another place.
  const used=[...chairs.slice(0,sitting.length),...[...seated.taken.values()].map(p=>({x:p.x,y:p.floor}))],hides=s=>used.some(c=>c.y>s.y&&Math.abs(c.x-s.x)<sizeAt(view,s.y)+.5*sizeAt(view,c.y))||[...asleep.values()].some(b=>Math.abs(b.x-s.x)<sizeAt(view,s.y)+.6*b.k)?1:0;
  // In a room somebody lies in a bed, elsewhere on the ground.
  const grounded=p=>stage.environment!=='room'&&actions.some(m=>m.subject===p.id&&m.kind==='lie');
  const standing=teams.filter(t=>!sitting.includes(t)),named=view.spots.filter(s=>!s.sit),clear=named.filter(s=>!hides(s));
  if(stage.matchView?.follow&&!used.length)lineUp(view,standing,out,people.some(grounded)?.9:.15);
  else seat(standing,used.length&&standing.length>clear.length?roomFor(view,standing.length,named,used):named.sort((a,b)=>hides(a)-hides(b)));
  for(const p of people)if(saved[p.id]){const {x,y}=saved[p.id],chair=p.sits&&chairs.some(s=>Math.hypot(s.x-x,s.y-y)<.6);out.set(p.id,{x,y,from:p.from,...(chair?{seated:true}:{})});}
  const table=stage.matchView?.follow&&worktop(view);
  const beside=table?people.filter(p=>!saved[p.id]&&!out.get(p.id).seated).sort((a,b)=>out.get(a.id).x-out.get(b.id).x):[];
  if(beside.some(p=>worksAt(stage,p.id))){
    const k=sizeAt(view,table.y),to=beside.map(p=>worksAt(stage,p.id)?{...out.get(p.id),x:Math.min(table.hi,Math.max(table.lo,out.get(p.id).x)),y:table.y,works:true}:{...out.get(p.id),y:Math.max(out.get(p.id).y,table.y+.1)});
    // Too close together, they share the length of the table.
    if(to.some((q,i)=>i&&q.x-to[i-1].x<1.05*k))to.forEach((q,i)=>{q.x=table.lo+(table.hi-table.lo)*(to.length>1?i/(to.length-1):.5);});
    beside.forEach((p,i)=>out.set(p.id,to[i]));
  }
  for(const p of people)if(cleans(stage,p.id)&&!out.get(p.id).seated&&!out.get(p.id).works){
    const own=out.get(p.id);if(saved[p.id]&&!view.spots.some(s=>Math.hypot(s.x-own.x,s.y-own.y)<1e-6))continue;
    Object.assign(own,wiping(view,own,[...out].filter(([id])=>id!==p.id).map(([,s])=>s)));
  }
  // Whoever ends up on the ground lies in front of the feet of the others, not behind them.
  for(const p of people)if(out.size>1&&!saved[p.id]&&grounded(p)){const y=Math.min(...[...out].filter(([id])=>id!==p.id).map(([,s])=>s.y)),own=out.get(p.id);if(own.y>=y)own.y=Math.max(Math.min(.2,y)-.02,y-.3*sizeAt(view,y));}
  // A child who gets something from a grown-up, or holds their hand, stands in front: behind them the large head of the grown-up covers the face. Places set by hand stay.
  const sized=id=>people.some(p=>p.id===id)&&!out.get(id).seated&&(actors.find(a=>a.id===id).scale??1);
  for(const m of actions)if(['give','holdhands'].includes(m.kind)&&sized(m.subject)&&sized(m.with)){
    const [child,grown]=[m.subject,m.with].sort((a,b)=>sized(a)-sized(b)),own=out.get(child),y=out.get(grown).y;
    if(sized(child)<.85&&sized(grown)>=.85&&own.y>=y&&(!saved[child]||view.spots.some(s=>Math.hypot(s.x-own.x,s.y-own.y)<1e-6)))Object.assign(own,inside(view,own.x,y-.05));
  }
  // Whoever comes nearer or walks away is as far as their place says while they stay there.
  if(stage.matchView?.follow)for(const a of actors)if(out.has(a.id)&&!saved[a.id]&&!visits.has(a.id))out.get(a.id).since=rest(a)[2];
  return out;
}
/** Everybody on the named places when they fit there; else side by side over the whole width, every second one a step back, so nobody is cut off or hidden. */
function lineUp(view,teams,out,nearest){
  const half=5*view.aspect,free=freeFloor(view),named=view.spots.filter(s=>!s.sit).slice(0,teams.length).sort((a,b)=>a.x-b.x),own=[...teams].sort((a,b)=>a.from-b.from);
  const put=spots=>own.flatMap((team,i)=>team.all.map(p=>{const k=sizeAt(view,spots[i].y);return {id:p.id,x:spots[i].x+(p.from-team.from)*k,y:spots[i].y,k,from:p.from,team:i};}));
  const fits=all=>all.every(p=>Math.abs(p.x)<=half-.6*p.k&&all.every(q=>q.team===p.team||Math.abs(q.x-p.x)>=.5*(p.k+q.k)));
  let all=named.length===own.length?put(named):null;
  if(!all||!fits(all)){
    const wide=own.map(t=>1+(Math.max(...t.all.map(p=>p.from))-Math.min(...t.all.map(p=>p.from)))),sum=wide.reduce((n,v)=>n+v,0);
    // Where the floor is too narrow for everybody, they stand nearer to us, on the first row with room for all of them, but not nearer than `nearest`: somebody lying in front of them needs room above the captions.
    const rowAt=y=>{const f=floorAt(view,y),k=sizeAt(view,y),lo=Math.max(f.lo+.3*k,.15-half),hi=Math.min(f.hi-.3*k,half-.15);return {y,k,lo,room:hi-lo,each:(hi-lo)/sum/k};},middle=lineOf(view),rows=[rowAt(middle)],near=nearest>.15?nearest:Math.min(.15,...view.spots.map(s=>s.y));
    for(let y=middle-.15;y>=near;y-=.15)rows.push(rowAt(y));
    // Where everybody stands on the floor when they share the whole width, they do.
    const whole={...rows[0],lo:.15-half,room:2*half-.3},f0=floorAt(view,middle);let edge=whole.lo;const dry=wide.every(n=>{const x=edge+whole.room*n/sum/2;edge+=whole.room*n/sum;return x>=f0.lo&&x<=f0.hi;});
    const row=dry?whole:rows.find(r=>r.each>=1.25)??rows.reduce((a,b)=>b.each>a.each+1e-9?b:a),{y:line,k,room}=row;let at=row.lo;
    // Where even that row is tight, the outer ones stand at its very ends, still whole in the picture.
    const f=floorAt(view,line),left=Math.max(f.lo+.3*k,.55*k-half),right=Math.min(f.hi-.3*k,half-.55*k),ends=!dry&&row.each<.95&&own.length>1&&right-left>room*(1-1/own.length);
    all=put(own.map((t,i)=>{const x=ends?left+(right-left)*i/(own.length-1):at+room*wide[i]/sum/2;at+=room*wide[i]/sum;const back=[.9,.7,.5,.3].map(d=>line+d*k).find(y=>free(x,y,.2));return {x,y:own.length>2&&i%2?back??(dry||row===rows[0]?line-.5*k:Math.max(near,line-.5*k)):line};}));
  }
  // People who touch stay as far apart as they are, and all of them inside the picture.
  for(const i of own.keys()){const mine=all.filter(p=>p.team===i),lo=Math.min(...mine.map(p=>p.x-.6*p.k))+half,hi=half-Math.max(...mine.map(p=>p.x+.6*p.k)),by=mine.length>1&&lo+hi>=0?Math.max(0,-lo)-Math.max(0,-hi):0;for(const p of mine)p.x+=by;}
  for(const {id,x,y,from} of all)out.set(id,{x,y,from});
}
/** Tells whether somebody can stand here: on the floor and not in the furniture. */
export function freeFloor(view){
  const // People stand on mats and boards.
  things=view.items.filter(i=>i.on==='floor'&&!/\b(floor|mat|rug|carpet|banig|sahig|yard)\b/i.test(i.name)).map(i=>({base:i.base,box:around(i)})).filter(i=>i.base<i.box[3]-.3),half=5*view.aspect;
  return (x,y,room=.35)=>{const f=floorAt(view,y),k=sizeAt(view,y);return Math.abs(f.y-y)<=.01&&x>=Math.max(f.lo,-half)+.6*k&&x<=Math.min(f.hi,half)-.6*k&&!things.some(({base,box:[a,b,c]})=>x>a-room*k&&x<c+room*k&&y>b-.1&&y<Math.max(base,b+.35*(c-a)));};
}
/** Places for more people than the view names: on free floor, beside the furniture or behind it, each where the faces of the others stay in sight. */
function roomFor(view,count,named,used){
  const free=freeFloor(view),half=5*view.aspect,spots=[...named],out=[];
  for(let y=lineOf(view)-.5;y<view.eye-1;y+=.15){const f=floorAt(view,y),k=sizeAt(view,y);if(f.y<y-.01)break;for(let x=Math.max(f.lo,-half)+.6*k;x<=Math.min(f.hi,half)-.6*k;x+=.15)if(free(x,y))spots.push({x,y});}
  // About as far away as those who sit, so everybody has one size.
  const crowd=used.map(u=>({...u,sits:true})),like=used.reduce((n,u)=>n+sizeAt(view,u.y),0)/used.length,score=s=>{const k=sizeAt(view,s.y);return (s.id?.2:0)-1.5*Math.abs(k-like)-crowd.reduce((n,o)=>n+(o.sits&&s.y<o.y?6:4)*Math.max(0,1.25-2*Math.abs(s.x-o.x)/(k+sizeAt(view,o.y))),0);};
  while(out.length<count&&spots.length){const best=spots.reduce((a,b)=>score(b)>score(a)+1e-9?b:a);out.push(best);crowd.push(best);spots.splice(spots.indexOf(best),1);}
  return out;
}
/** Where people stand when the view names no more places. */
export const lineOf=view=>{const ys=view.spots.filter(s=>!s.sit).map(s=>s.y).sort((a,b)=>a-b),floor=view.floor.map(p=>p[1]);return ys.length?ys[Math.floor(ys.length/2)]:(Math.min(...floor)+Math.max(...floor))/2;};
/** The same, some time into the shot: a walk away from the camera goes up the floor and gets smaller. */
export function standAt(stand,view,layout,id,x,t){
  const change=layout?depthAt(layout,id,t)-depthAt(layout,id,stand.since??0):0,first=sizeAt(view,stand.y),k=first*8/Math.max(3,8+change),y=change?view.eye-k*ADULT/view.people:stand.y,at=inside(view,stand.x+(x-stand.from)*k,y);
  return {x:at.x,y:change?at.y:stand.y,k:change?sizeAt(view,at.y):k};
}
export const depthsOf=(stage,seconds)=>(stage.actions??[]).some(a=>a.targetDepth!==undefined)?layout3d(stage,{seconds}):null;

/** The part of the picture a video of this shape shows: everything marked as important, and as little else as possible. */
export function frameOf(view,shape,match={}){
  const half=5*view.aspect,keep=view.items.filter(i=>i.keep).map(around),pad=.18;
  const box=keep.length?[Math.max(-half,Math.min(...keep.map(b=>b[0]))-pad),Math.max(0,Math.min(...keep.map(b=>b[1]))-pad),Math.min(half,Math.max(...keep.map(b=>b[2]))+pad),Math.min(10,Math.max(...keep.map(b=>b[3]))+pad)]:[0,5,0,5];
  const full=Math.min(2*half,10*shape),w=Math.max(full,box[2]-box[0],(box[3]-box[1])*shape),h=w/shape,middle=(lo,hi,size,a,b)=>size>=hi-lo?(lo+hi)/2:Math.min(hi-size/2,Math.max(lo+size/2,(a+b)/2));
  const zoom=match?.zoom??1;
  return {x:num(middle(-half,half,w,box[0],box[2])+(match?.x??0),-half,half,0),y:num(middle(0,10,h,box[1],box[3])+(match?.y??0),0,10,5),w:w/zoom,h:h/zoom};
}
/** What this framing leaves out of what matters, by name. */
export const cutOff=(view,frame)=>view.items.filter(i=>i.keep).filter(i=>{const [a,b,c,d]=around(i),half=5*view.aspect,box=[Math.max(-half,a),Math.max(0,b),Math.min(half,c),Math.min(10,d)],seen=[Math.max(box[0],frame.x-frame.w/2),Math.max(box[1],frame.y-frame.h/2),Math.min(box[2],frame.x+frame.w/2),Math.min(box[3],frame.y+frame.h/2)];
  return Math.max(0,seen[2]-seen[0])*Math.max(0,seen[3]-seen[1])<.92*(box[2]-box[0])*(box[3]-box[1]);}).map(i=>i.name);
/** How far the frame goes past the sides of the reference, where only bare wall can be drawn. */
export const pastSides=(view,frame)=>Math.max(0,frame.x+frame.w/2-5*view.aspect)+Math.max(0,-5*view.aspect-(frame.x-frame.w/2));

const across=(view,x)=>x<-view.aspect*5/3?'left':x>view.aspect*5/3?'right':'middle';
/** The view in words and few numbers, for whoever plans the shots. */
export const describeView=view=>({id:view.id,name:view.name,wallsSeen:view.walls.map(w=>w.side),
  layout:view.items.map(i=>{const b=around(i);return {name:i.name,where:i.on==='floor'?(i.base<2?'foreground ':i.base<3.6?'middle ':'back ')+across(view,(b[0]+b[2])/2):i.on+(i.on==='ceiling'?'':' wall, ')+(i.on==='ceiling'?'':across(view,(b[0]+b[2])/2)),...(i.kind==='furniture'||i.kind==='decor'?{}:{kind:i.kind})};}),
  spots:view.spots.filter(s=>!s.sit||!useOf(view).seats.length).map(s=>({id:s.id,name:s.name,...(s.sit?{sit:true}:{})})),...describeUse(useOf(view))});
/** Only what is certain or approved is offered to a plan. */
const describeUse=use=>{const seats=use.seats.filter(usable),things=use.things.filter(usable);return {
  ...(seats.length?{seats:seats.map(s=>({id:s.id,name:s.name,holds:s.capacity}))}:{}),...(things.length?{things:things.map(t=>({id:t.id,name:t.name,on:use.tables.find(q=>q.id===t.on)?.name,...(t.moves?{canBeLifted:true}:{})}))}:{})};};
