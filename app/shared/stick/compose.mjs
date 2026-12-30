/** Looks at a matched shot as it is drawn and keeps whoever is near us from hiding the others: the faces, the food on the table and what is done there.
 * People are laid over each other on a grid of small cells, from the very shapes that are painted, so size, depth and overlap are those of the picture. */
import {linesOf} from './acting.mjs';
import {shapesOf,useOf} from './furnish.mjs';
import {floorAt,freeFloor,sizeAt} from './views.mjs';

const CELL=.05,WIDE=640,LOW=-2,ROWS=260,index=(x,y)=>(Math.floor((y-LOW)/CELL))*WIDE+Math.floor(x/CELL)+WIDE/2;
const times=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
const put=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]],turned=(x,y,rot=0,sx=1,sy=sx)=>{const c=Math.cos(rot),s=Math.sin(rot);return [c*sx,s*sx,-s*sy,c*sy,x,y];};
const ring=(x,y,rx,ry,rot=0)=>Array.from({length:14},(_,i)=>put(turned(x,y,rot),[rx*Math.cos(i*Math.PI/7),ry*Math.sin(i*Math.PI/7)]));

const paths=new Map();
/** The closed lines of a path, its curves as a few straight pieces. */
function linesIn(d){
  if(paths.has(d))return paths.get(d);
  const out=[];let line=[],at=[0,0],from=[0,0];
  for(const [,cmd,rest] of d.matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)){
    const v=(rest.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi)??[]).map(Number),C=cmd.toUpperCase(),rel=cmd!==C,size={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0}[C];
    if(C==='Z'){at=from;continue;}
    for(let i=0;i+size<=v.length;i+=size){
      const o=rel?at:[0,0],p=k=>[o[0]+v[i+k],o[1]+v[i+k+1]],a=at;
      if(C==='M'&&!i){if(line.length>2)out.push(line);at=from=p(0);line=[at];}
      else if(C==='H'||C==='V'){at=C==='H'?[o[0]+v[i],at[1]]:[at[0],o[1]+v[i]];line.push(at);}
      else if(C==='C'){const [b,c,e]=[p(0),p(2),p(4)];for(const t of [.25,.5,.75,1]){const u=1-t;line.push([0,1].map(k=>u*u*u*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*e[k]));}at=e;}
      else if(C==='Q'||C==='S'){const [b,e]=[p(0),p(2)];for(const t of [.33,.67,1]){const u=1-t;line.push([0,1].map(k=>u*u*a[k]+2*u*t*b[k]+t*t*e[k]));}at=e;}
      else{at=p(size-2);line.push(at);}
    }
  }
  if(line.length>2)out.push(line);if(paths.size>4000)paths.clear();paths.set(d,out);return out;
}
/** Marks the cells inside a closed line. */
function fill(points,into,within){
  const ys=points.map(p=>p[1]),lo=Math.max(0,Math.ceil((Math.min(...ys)-LOW)/CELL-.5)),hi=Math.min(ROWS-1,Math.floor((Math.max(...ys)-LOW)/CELL-.5));
  for(let r=lo;r<=hi;r++){
    const y=LOW+(r+.5)*CELL,xs=[];for(let i=0,j=points.length-1;i<points.length;j=i++){const [a,b]=points[i],[c,d]=points[j];if((b>y)!==(d>y))xs.push(a+(y-b)/(d-b)*(c-a));}
    xs.sort((a,b)=>a-b);
    for(let i=0;i+1<xs.length;i+=2)for(let q=Math.max(0,Math.ceil(xs[i]/CELL-.5)+WIDE/2),end=Math.min(WIDE-1,Math.floor(xs[i+1]/CELL-.5)+WIDE/2);q<=end;q++){const cell=r*WIDE+q;if(within.every(w=>w.has(cell)))into.add(cell);}
  }
}
const solid=f=>f&&(typeof f==='string'||f.p||f.c.every(([,,a])=>(a??1)>.8));
function items(list,m,into,within){
  for(const i of list){
    if(!i)continue;if(Array.isArray(i)){items(i,m,into,within);continue;}if((i.o??1)<.6)continue;
    const own=i.m?times(m,i.m):m;let inside=within;
    if(i.clip){const area=new Set();for(const l of linesIn(i.clip))fill(l.map(p=>put(own,p)),area,[]);inside=[...within,area];}
    if(i.g)items(i.g,own,into,inside);
    else if(solid(i.f)){
      if(i.d)for(const l of linesIn(i.d))fill(l.map(p=>put(own,p)),into,inside);
      if(i.e)fill(ring(i.e[0],i.e[1],i.e[2],i.e[3],i.e[4]).map(p=>put(own,p)),into,inside);
      if(i.r)fill([[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>put(own,[i.r[0]+a*i.r[2],i.r[1]+b*i.r[3]])),into,inside);
    }
  }
}
/** The cells a drawing covers. Shadows and glows cover nothing. */
export function cellsOf(nodes,into=new Set(),m=[1,0,0,1,0,0]){
  for(const n of nodes){
    if((n.opacity??1)<.6)continue;
    if(n.kind==='group')cellsOf(n.children,into,times(m,turned(n.x,n.y,n.rot,n.scale,n.sy??n.scale)));
    else if(n.kind==='art')items(n.items,times(m,turned(n.x??0,n.y??0,n.rot,n.scale??1,-(n.scale??1))),into,[]);
    else if(n.kind==='poly')fill(n.points.map(p=>put(m,p)),into,[]);
    else if(n.kind==='oval')fill(ring(n.x,n.y,n.rx,n.ry,n.rot).map(p=>put(m,p)),into,[]);
    else if(n.kind==='capsule'){const [a,b]=[n.a,n.b],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,u=(b[0]-a[0])/l*n.width/2,v=(b[1]-a[1])/l*n.width/2;fill([[a[0]-u-v,a[1]-v+u],[b[0]+u-v,b[1]+v+u],[b[0]+u+v,b[1]+v-u],[a[0]-u+v,a[1]-v-u]].map(p=>put(m,p)),into,[]);}
  }
  return into;
}

/** The drawing without its pools of light and smoke: they lie over people, but hide nobody. */
export const withoutGlow=nodes=>nodes.flatMap(n=>n.kind==='group'?[{...n,children:withoutGlow(n.children)}]:n.kind==='art'&&n.items.length&&n.items.every(i=>i?.f?.q)?[]:[n]);

/** From here on a face, the food, or a whole person behind a thing counts as hidden. */
export const HIDDEN={face:.35,meal:.55,body:.6};
const STEP=.15,FAR=6,small=a=>(a.scale??1)<.85;
/** Food on a table somebody sits at; what stands on a shelf is only decoration. */
const meal=t=>t.meal;
const boxed=([x1,y1,x2,y2])=>{const out=[];for(let y=y1+CELL/2;y<y2;y+=CELL)for(let x=x1+CELL/2;x<x2;x+=CELL)out.push(index(x,y));return out;};
/** Everybody as cells of the picture: all of them, the face, and what of them is above the hips. */
const cut=built=>built.faces.map(f=>{
  const all=[...cellsOf(f.nodes())],/* From the side the eye and the mouth are at the very front, so that part counts, with a little air before it. */face=f.look?boxed([Math.min(f.x,f.x+.45*f.size*f.look),f.y-.4*f.size,Math.max(f.x,f.x+.45*f.size*f.look),f.y+.25*f.size]):all.filter(c=>{const x=(c%WIDE-WIDE/2+.5)*CELL,y=LOW+(Math.floor(c/WIDE)+.5)*CELL;return ((x-f.x)/(.55*f.size))**2+((y-f.y)/(.5*f.size))**2<1;}),low=f.y-1.5*f.size;
  return {id:f.id,depth:f.foot,back:!!f.back,over:f.over,size:f.size,x:f.at,all,face,upper:all.filter(c=>LOW+Math.floor(c/WIDE)*CELL>low)};
});
/** What a thing of the place covers. It stands still, so that is worked out once. */
const stillCells=new WeakMap(),itemCells=i=>{if(!stillCells.has(i.item))stillCells.set(i.item,cellsOf(i.nodes()));return stillCells.get(i.item);};
const owner=new Int16Array(WIDE*ROWS),stamp=new Int32Array(WIDE*ROWS);let turn=0;
/** Who hides how much of whom. `at` moves somebody sideways, in cells. */
function overlaps(people,things,at=()=>0){
  turn++;const order=people.map((p,i)=>i).sort((a,b)=>people[b].depth-people[a].depth);
  for(const i of order){const dx=at(people[i].id);for(const c of people[i].all){owner[c+dx]=i;stamp[c+dx]=turn;}}
  const by=(cells,dx,counts)=>{const n=new Map();let sum=0;for(const c of cells)if(stamp[c+dx]===turn&&counts(owner[c+dx])){sum++;n.set(owner[c+dx],(n.get(owner[c+dx])??0)+1);}const most=[...n].sort((a,b)=>b[1]-a[1])[0];return {share:sum/(cells.length||1),by:most?people[most[0]].id:null};};
  return {people:people.map((p,i)=>({p,face:p.back?null:by(p.face,at(p.id),o=>o!==i),body:by(p.upper,at(p.id),o=>o!==i).share})),things:things.map(t=>({t,...by(t.cells,0,o=>people[o].over)}))};
}
/** Who covers the most of each face and thing in a drawn moment. */
export function blockersOf(built){
  const seen=overlaps(cut(built),built.things.map(t=>({...t,cells:boxed(t.box)})).filter(t=>t.cells.length)),out=new Map();
  for(const {p,face} of seen.people)if(face?.by)out.set(p.id,face.by);for(const {t,by} of seen.things)if(by)out.set(t.id,by);return out;
}
/** Of everybody on foot, how much of what the picture shows below their chin stands behind a vehicle or a thing of the place. Behind a table or a counter is where people sit and work, and whoever rides or lies down is covered on purpose. */
export function coveredBodies(built,stage,{x,y,w,h}){
  const own=new Set([...built.sitters.keys(),...(stage.objects??[]).flatMap(o=>(o.riders??[]).map(r=>r.actor)),...(stage.actions??[]).filter(a=>a.kind==='lie').map(a=>a.subject)]);
  return built.faces.filter(f=>!own.has(f.id)).flatMap(f=>{
    const chin=f.y-.5*f.size,seen=[...cellsOf(f.nodes())].filter(c=>{const u=(c%WIDE-WIDE/2+.5)*CELL,v=LOW+(Math.floor(c/WIDE)+.5)*CELL;return v<chin&&Math.abs(u-x)<w/2&&Math.abs(v-y)<h/2;});if(seen.length<30)return [];
    const near=built.front.filter(i=>i.base<f.foot-.01&&i.item.kind!=='furniture').map(i=>({item:i.item,cells:itemCells(i)})),count=has=>seen.reduce((n,c)=>n+(has(c)?1:0),0)/seen.length,share=count(c=>near.some(i=>i.cells.has(c)));
    return [{id:f.id,share,by:share?near.map(i=>({item:i.item,n:count(c=>i.cells.has(c))})).sort((a,b)=>b.n-a.n)[0].item:null}];
  });
}
/** Food on a table somebody sits at, and what is used in this shot. */
export const mattersOf=(built,stage)=>built.things.filter(t=>['food','cover'].includes(t.kind)&&[...built.sitters.values()].some(s=>s.table?.id===t.on)||(stage.actions??[]).some(a=>a.object===t.id));
/** The arrangement of a shot: who is moved or turned so that nobody is hidden, and what is still hidden after that.
 * `build(moves,sit,t,checking)` draws the shot; `sitters` are those on seats of the place. Nothing is saved: the shot is arranged the same way each time. */
export function arrange({stage,view,cues,seconds,build}){
  const none={moves:new Map(),sit:null,hides:[]},people=stage.actors??[];if(people.length<2)return none;
  const speaking=[...linesOf({cues,actions:stage.actions,actors:people})],last=Math.max(.05,seconds-.05),opening=Math.min(.7,seconds*.45),halfway=seconds/2,/* The moments the check of a shot looks at as well. */moments=[...new Set([opening,...[.2,.45,.7,.92].map(p=>Math.max(opening,seconds*p))])].map(t=>Math.min(last,t));
  // What of the place stands in front of somebody's face, such as a gate, moved `dx` cells sideways. Whoever sits is behind their own table on purpose.
  const front=(built,p,dx=0)=>{if(p.back||built.sitters.has(p.id)||!p.face.length)return 0;const own=built.front.filter(i=>i.base<p.depth-.01).map(itemCells);return own.length?p.face.reduce((n,c)=>n+(own.some(s=>s.has(c+dx))?1:0),0)/p.face.length:0;};
  const things=built=>built.things.map(t=>({...t,meal:['food','cover'].includes(t.kind)&&[...built.sitters.values()].some(s=>s.table?.id===t.on),cells:boxed(t.box)})).filter(t=>t.cells.length),used=new Set((stage.actions??[]).map(a=>a.object));
  /** What is hidden at the opening, in the middle, at the end and while somebody speaks. */
  const verdict=(moves,sit)=>{
    const out=new Map(),note=(key,p,t)=>out.set(key,{...p,n:(out.get(key)?.n??0)+1,t});let looked=0;
    for(const t of moments){
      const built=build(moves,sit,t),all=cut(built),seen=overlaps(all,things(built));looked++;
      for(const {p,face} of seen.people)if(face&&face.share>HIDDEN.face)note('face:'+p.id,{kind:'hides',id:face.by,other:p.id,speaks:speaking.some(l=>l.id===p.id)},t);
      for(const p of all)if(!out.has('face:'+p.id)&&front(built,p)>HIDDEN.face)note('item:'+p.id,{kind:'hides',id:null,other:p.id,speaks:speaking.some(l=>l.id===p.id)},t);
      const eat=seen.things.filter(q=>meal(q.t)||used.has(q.t.id));for(const q of eat)if(q.share>HIDDEN.meal)note('thing:'+q.t.id,{kind:'hides',id:q.by,name:q.t.name},t);
    }
    // Passing in front of somebody for a moment is fine; staying there is not.
    return [...out.values()].filter(q=>q.n>=2);
  };
  if(stage.matchView.keep)return {...none,hides:verdict(none.moves,null).map(h=>({...h,kept:true}))};
  const actions=stage.actions??[],byHand=stage.matchView.sit??{},spots=stage.matchView.at??{},paired=new Set(actions.filter(a=>['hug','holdhands','push','give'].includes(a.kind)).flatMap(a=>[a.subject,a.with])),walks=new Set(actions.filter(a=>['walk','run'].includes(a.kind)).map(a=>a.subject)),lies=new Set(actions.filter(a=>a.kind==='lie').map(a=>a.subject)),use=useOf(view),free=freeFloor(view),half=5*view.aspect,/* Somebody planned right in front of a bed or a table may stay there and only step aside. */onFloor=(x,y)=>{const f=floorAt(view,y),k=sizeAt(view,y);return x>=Math.max(f.lo,-half)+.3*k&&x<=Math.min(f.hi,half)-.3*k;};
  // A place the plan chose is one of the places of the view, exactly; anywhere else somebody was put by hand and stays.
  const putThere=id=>spots[id]&&!view.spots.some(s=>Math.hypot(s.x-spots[id].x,s.y-spots[id].y)<1e-6);
  /** The best arrangement on these seats. */
  const search=(sit,when=halfway)=>{
    const built=build(new Map(),sit,when),all=cut(built),objects=things(built),sitters=built.sitters,who=new Map(all.map(p=>[p.id,p]));
    const seatBox=(own)=>{const item=view.items.find(i=>i.id===own.item);if(!item||own.kind==='bench')return null;const xs=shapesOf(item,own).flatMap(s=>s.points.filter((_,i)=>s.type==='ellipse'?i===0:i%2===0));return {base:item.base,x:(Math.min(...xs)+Math.max(...xs))/2,w:Math.max(...xs)-Math.min(...xs)};};
    const boxes=new Map([...sitters].map(([id,s])=>[id,seatBox(s.place.own)])),empty=use.seats.filter(s=>![...sitters.values()].some(q=>q.place.seat===s.id)).map(seatBox).filter(Boolean),variants=new Map();
    const options=p=>{
      const s=sitters.get(p.id),out=[],box=boxes.get(p.id),steps=Array.from({length:2*FAR+1},(_,i)=>i-FAR);
      if(s){
        const own=s.face,row=s.table&&box&&['front','back'].includes(own)&&!paired.has(p.id)&&!walks.has(p.id)&&!lies.has(p.id)?s.row:null,ends=s.table&&box&&['left','right'].includes(own)&&!paired.has(p.id)&&!walks.has(p.id)&&!lies.has(p.id),turns=p.back&&!byHand[p.id]?.face&&s.turns?[0,1]:[0];
        for(const k of steps){const x=s.place.x+k*STEP;// Somebody at the end of the table may only sit a little farther from it.
          const back=ends&&k*(own==='left'?1:-1)>0&&Math.abs(k)<3;if(k&&(!back&&(!row||x<row[0]+.25||x>row[1]-.25)||Math.abs(x)>half-.35*s.U))continue;/* Turned towards the others, never away from the table. */for(const turn of turns)out.push({k,way:turn&&(x>middle.x?-1:1)});}
      }else if(!putThere(p.id)&&!paired.has(p.id)&&!lies.has(p.id)){const mayStand=free(p.x,p.depth)?free:onFloor;for(const k of steps)if(!k||mayStand(p.x+k*STEP,p.depth))out.push({k,way:0});}
      return out.length?out:[{k:0,way:0}];
    };
    const cells=p=>way=>{if(!way)return p;const key=p.id+way;if(!variants.has(key))variants.set(key,cut(build(new Map([[p.id,{dx:0,way}]]),sit,when)).find(q=>q.id===p.id));return variants.get(key);};
    const middle=(()=>{const t=[...sitters.values()].find(s=>s.table)?.table;const xs=t?t.surface.map(q=>q[0]):all.map(p=>p.x);return {x:(Math.min(...xs)+Math.max(...xs))/2,w:Math.max(1,Math.max(...xs)-Math.min(...xs))};})(),large=.8*Math.max(...all.map(p=>p.size));
    const state=new Map(all.map(p=>[p.id,{k:0,way:0}]));
    const central=(p,{k,way})=>all.length>2&&p.back&&p.size>=large&&Math.abs(p.x+k*STEP-middle.x)<.2*middle.w?way?.3:.8:0;
    const cost=()=>{
      const now=all.map(p=>cells(p)(state.get(p.id).way)),seen=overlaps(now,objects,id=>Math.round(state.get(id).k*STEP/CELL)),lines=[...boxes].filter(([,b])=>b);let sum=0;
      for(const {p,face,body} of seen.people){if(face)sum+=2.4*face.share+(face.share>.12?.8:0)+(face.share>.5?.6:0);sum+=.7*body;}
      const food=seen.things.filter(q=>meal(q.t)),rest=seen.things.filter(q=>!meal(q.t)),mean=l=>l.reduce((n,q)=>n+q.share,0)/(l.length||1);
      sum+=1.3*mean(food)+(food.some(q=>q.share>.5)?.6:0)+.5*mean(rest)+rest.filter(q=>used.has(q.t.id)&&q.share>.3).length;
      const covered=all.map((p,i)=>front(built,now[i],Math.round(state.get(p.id).k*STEP/CELL)));for(const c of covered)sum+=2.4*c+(c>.12?.8:0)+(c>.5?.6:0);
      for(const p of all){const s=state.get(p.id);sum+=central(p,s)+.12*Math.abs(s.k*STEP)+(s.way?.1:0);}
      lines.forEach(([id,b],i)=>{const x=b.x+state.get(id).k*STEP;for(const o of [...lines.slice(i+1).map(([q,c])=>({...c,x:c.x+state.get(q).k*STEP,moved:state.get(q).k})),...empty])if((state.get(id).k||o.moved)&&Math.abs(o.base-b.base)<.5&&Math.abs(o.x-x)<(o.w+b.w)/2+.02)sum+=3;});
      return {sum,seen,covered};
    };
    const start=cost(),wrong=start.seen.people.some(q=>q.face&&q.face.share>.25)||start.covered.some(c=>c>.25)||start.seen.things.some(q=>(meal(q.t)||used.has(q.t.id))&&q.share>.5)||all.some(p=>central(p,{k:0,way:0}));
    if(!wrong)return {cost:start.sum,moves:new Map()};
    const blame=new Map();for(const {face} of start.seen.people)if(face?.by&&face.share>.1)blame.set(face.by,(blame.get(face.by)??0)+face.share);for(const q of start.seen.things)if(q.by)blame.set(q.by,(blame.get(q.by)??0)+.5*q.share);
    const choices=new Map(all.map(p=>[p.id,options(p)])),first=[...all].sort((a,b)=>(central(b,{k:0,way:0})+(blame.get(b.id)??0))-(central(a,{k:0,way:0})+(blame.get(a.id)??0)))[0],others=all.filter(p=>p!==first&&choices.get(p.id).length>1).sort((a,b)=>b.depth-a.depth);
    let best={cost:start.sum,state:new Map(state)};
    for(const pick of choices.get(first.id)){
      for(const p of all)state.set(p.id,{k:0,way:0});state.set(first.id,pick);let now=cost().sum;
      for(let round=0;round<2;round++){let better=false;for(const p of others){let own=state.get(p.id);for(const o of choices.get(p.id)){state.set(p.id,o);const c=cost().sum;if(c<now-1e-6){now=c;own=o;better=true;}}state.set(p.id,own);}if(!better)break;}
      if(now<best.cost-1e-6)best={cost:now,state:new Map(state)};
    }
    return {cost:best.cost,moves:start.sum-best.cost>.15?new Map([...best.state].filter(([,s])=>s.k||s.way).map(([id,s])=>[id,{dx:Math.round(s.k*STEP*100)/100,way:s.way}])):new Map()};
  };
  let pick={...search(null),sit:null},hides=verdict(pick.moves,null);
  // Somebody who moves in the shot can be clear in the middle of it and hidden before or after.
  for(const when of hides.length?moments:[]){if(!hides.length)break;const other=search(null,when),left=verdict(other.moves,null);if(left.length<hides.length){pick={...other,sit:null};hides=left;}}
  if([...pick.moves.keys()].some(id=>walks.has(id))){const before=verdict(none.moves,null);if(before.length<hides.length){pick={...pick,moves:none.moves};hides=before;}}
  // Moving and turning was not enough: whoever is in front trades places with somebody else, unless their seat was chosen by hand.
  if(hides.length){
    const seated=build(new Map(),null,halfway).sitters,near=[...new Set(hides.map(h=>h.id))].filter(id=>seated.has(id)&&!byHand[id]?.seat),tried=[];
    for(const id of near.slice(0,2))for(const [other,q] of seated){if(other===id||byHand[other]?.seat||tried.length>5||small(people.find(a=>a.id===id))!==small(people.find(a=>a.id===other)))continue;const p=seated.get(id),sit=Object.fromEntries([[id,{...byHand[id],seat:q.place.seat,n:q.place.n}],[other,{...byHand[other],seat:p.place.seat,n:p.place.n}]]);tried.push({...search(sit),sit});}
    for(const t of tried.sort((a,b)=>a.cost-b.cost).slice(0,2)){if(t.cost>pick.cost-.3)break;const left=verdict(t.moves,t.sit);if(left.length<hides.length){pick=t;hides=left;break;}}
  }
  return {moves:pick.moves,sit:pick.sit,hides};
}
