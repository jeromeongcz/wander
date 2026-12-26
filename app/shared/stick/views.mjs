/** A place drawn from the viewpoint of its reference: what the picture shows, where, and how deep. Data and geometry only; `matched.mjs` draws it.
 * Units: the picture is 10 tall and 10 × aspect wide, y goes up, x 0 is its middle, y 0 its lower edge. */
import {boxOf} from './dressing.mjs';
import {spaced} from './placement.mjs';
import {depthAt,layout3d} from '../stick3d/layout.mjs';

/** A grown-up on the flat stage is this tall, so this is what turns stage units into picture units. */
export const ADULT=4.5;
/** From the middle of the head to the feet of a grown-up who lies down. */
const LYING=3.5;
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
    return {id,name:text(v?.name)||'Reference view',aspect,eye,people:num(v?.people,.4,4,1),middle:x(v?.middle,0),walls,
      ceiling:{color:hex(v?.ceiling?.color,'#d9d2c4'),beam:hex(v?.ceiling?.beam,'#efe9dc'),finish:oneOf(v?.ceiling?.finish,ceilingFinishes)},
      ground:{color:hex(v?.ground?.color,'#9a9184'),finish:oneOf(v?.ground?.finish,floorFinishes)},
      floor:floor.length>2?floor:[[-half,0],[half,0],[half,foot],[-half,foot]],items,spots};
  });
}
/** What a shot keeps of its choice: which view, how it is framed, and who or what was moved by hand. */
export function cleanMatch(m){
  if(!m||typeof m!=='object'||Array.isArray(m))return null;
  const at=Object.entries(m.at??{}).filter(([id,p])=>/^[\w-]{1,100}$/.test(id)&&Number.isFinite(p?.x)&&Number.isFinite(p?.y)).slice(0,40).map(([id,p])=>[id,{x:num(p.x,-20,20,0),y:num(p.y,-6,9.2,0)}]);
  return {...(named(m.view)?{view:m.view}:{}),...(num(m.x,-15,15,0)?{x:num(m.x,-15,15,0)}:{}),...(num(m.y,-10,10,0)?{y:num(m.y,-10,10,0)}:{}),...(num(m.zoom,.5,4,1)!==1?{zoom:num(m.zoom,.5,4,1)}:{}),...(at.length?{at:Object.fromEntries(at)}:{})};
}
/** The view a shot asks for, or null: without the option, and when that view is no longer there, the shot is drawn as it always was. */
export function viewOf(stage,designs){
  const asked=stage?.matchView;if(!asked)return null;
  const views=designs?.models?.find(m=>m.id===stage.place)?.views??[];
  return (asked.view?views.find(v=>v.id===asked.view):views[0])??null;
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
    const {base,lie:{head,feet,top,cover,stripe=cover}}=beds.shift(),face=feet[0]>=head[0]?1:-1,[dx,dy]=[feet[0]-head[0],feet[1]-head[1]];
    out.set(id,{x:head[0],y:head[1],k:Math.hypot(dx,dy)/LYING,turn:Math.atan2(dy*face,dx*face),face,base,head,feet,top,cover,stripe,from:[(top[0][0]+top[1][0])/2,base-.1]});
  }
  return out;
}
const inside=(view,x,y)=>{const f=floorAt(view,y);return {x:Math.min(f.hi,Math.max(f.lo,x)),y:f.y};};

/** Where each person belongs: by hand, else on the view's own places from left to right. Whoever touches another stays beside them.
 * `from` is the place on the flat stage that lands on (x, y); a step on the stage is a step from there. */
export function standsOf(stage,view,seconds=0){
  const saved=stage.matchView?.at??{},actors=spaced(stage).actors??[],actions=stage.actions??[],riders=new Set((stage.objects??[]).flatMap(o=>(o.riders??[]).map(r=>r.actor)));
  const rest=a=>{
    // The place they stay at longest, so somebody who walks in ends up where they belong.
    let x=a.x,since=0,best=[-1,a.x];const stay=till=>{if(till-since>best[0])best=[till-since,x];};
    for(const m of actions.filter(m=>m.subject===a.id&&['walk','run'].includes(m.kind)&&Number.isFinite(m.targetX)).sort((p,q)=>p.start-q.start)){stay(m.start);x=m.targetX;since=m.start+m.duration;}
    stay(seconds);return best[1];
  };
  const asleep=bedsOf(stage,view),people=actors.filter(a=>!riders.has(a.id)&&!asleep.has(a.id)).map(a=>({id:a.id,from:rest(a),sits:actions.some(m=>m.subject===a.id&&m.kind==='sit')})),group=new Map(people.map(p=>[p.id,p.id]));
  const root=id=>group.get(id)===id?id:root(group.get(id));
  for(const m of actions)if(['give','hug','holdhands','push'].includes(m.kind)&&group.has(m.subject)&&group.has(m.with))group.set(root(m.with),root(m.subject));
  const teams=[...new Set(people.map(p=>root(p.id)))].map(id=>{const all=people.filter(p=>root(p.id)===id);return {all,from:all.reduce((n,p)=>n+p.from,0)/all.length,sits:all.length===1&&all[0].sits&&!saved[all[0].id]};});
  const out=new Map(),line=lineOf(view);
  // Side by side in a picture, never with the first of the list always in front.
  const seat=(own,spots)=>{const chosen=spots.slice(0,own.length).sort((a,b)=>a.x-b.x);[...own].sort((a,b)=>a.from-b.from).forEach((team,i)=>{
    const f=floorAt(view,line),lo=Math.max(f.lo,-5*view.aspect)+.6,hi=Math.min(f.hi,5*view.aspect)-.6,spot=chosen[i]??{x:lo+(hi-lo)*(i+.5)/own.length,y:line};
    for(const p of team.all){const k=sizeAt(view,spot.y);out.set(p.id,{x:spot.x+(p.from-team.from)*k,y:spot.y,from:p.from,...(spot.sit&&p.sits?{seated:true}:{})});}
  });};
  const chairs=view.spots.filter(s=>s.sit),sitting=teams.filter(t=>t.sits).slice(0,chairs.length);
  seat(sitting,chairs);
  // Nobody is placed right in front of somebody who sits, or of the face of somebody in bed, while there is another place.
  const used=chairs.slice(0,sitting.length),hides=s=>used.some(c=>c.y>s.y&&Math.abs(c.x-s.x)<sizeAt(view,s.y)+.5*sizeAt(view,c.y))||[...asleep.values()].some(b=>Math.abs(b.x-s.x)<sizeAt(view,s.y)+.6*b.k)?1:0;
  seat(teams.filter(t=>!sitting.includes(t)),view.spots.filter(s=>!s.sit).sort((a,b)=>hides(a)-hides(b)));
  for(const p of people)if(saved[p.id]){const {x,y}=saved[p.id],chair=p.sits&&chairs.some(s=>Math.hypot(s.x-x,s.y-y)<.6);out.set(p.id,{x,y,from:p.from,...(chair?{seated:true}:{})});}
  return out;
}
/** Where people stand when the view names no more places. */
export const lineOf=view=>{const ys=view.spots.filter(s=>!s.sit).map(s=>s.y).sort((a,b)=>a-b),floor=view.floor.map(p=>p[1]);return ys.length?ys[Math.floor(ys.length/2)]:(Math.min(...floor)+Math.max(...floor))/2;};
/** The same, some time into the shot: a walk away from the camera goes up the floor and gets smaller. */
export function standAt(stand,view,layout,id,x,t){
  const change=layout?depthAt(layout,id,t)-depthAt(layout,id,0):0,first=sizeAt(view,stand.y),k=first*8/Math.max(3,8+change),y=change?view.eye-k*ADULT/view.people:stand.y,at=inside(view,stand.x+(x-stand.from)*k,y);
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
  spots:view.spots.map(s=>({id:s.id,name:s.name,...(s.sit?{sit:true}:{})}))});
