/** Puts the people of a shot on the seats the place itself has, and lets their hands use what lies on its table.
 * No furniture is ever added: whoever finds no seat stays standing, and `problems` says so. Positions are in the picture; what goes to the skeleton is in its own units. */
import {clamp,ease,kneeFor,mix} from './motion.mjs';
import {linesOf} from './acting.mjs';
import {ADULT,around,sizeAt} from './views.mjs';
import {inPolygon,middleOf,placesOf,spread,usable,useOf} from './furnish.mjs';

/** What sitting hands can do with a thing of the place. */
export const thingActions=['pickup','putdown','drink','reach','give'];
export const ofPlace=id=>typeof id==='string'&&/^thing-[\w-]+$/.test(id);
/** Whether somebody is on their seat at this moment: sitting down ends with a stand or a walk. */
export const onSeat=(stage,id,t)=>{const last=(stage.actions??[]).filter(a=>a.subject===id&&['sit','stand','walk','run','lie','kneel'].includes(a.kind)&&a.start<=t+1e-6).sort((a,b)=>a.start-b.start).at(-1);return last?.kind==='sit'&&(last.start<=.05||t>=last.start+last.duration-1e-6);};
/** Two on one seat with nobody between them. */
const besides=(sitters,p,q)=>p.seat===q.seat&&p.n!==q.n&&![...sitters.values()].some(({place:o})=>o.seat===p.seat&&(o.n-p.n)*(o.n-q.n)<0);
/** An arm around somebody: only a Hug set for two who sit side by side on one seat. */
export const embraces=(stage,sitters)=>(stage.actions??[]).filter(a=>{const [p,q]=[a.subject,a.with].map(id=>sitters.get(id)?.place);return a.kind==='hug'&&p&&q&&besides(sitters,p,q)&&sitters.get(a.subject).open&&onSeat(stage,a.subject,a.start)&&onSeat(stage,a.with,a.start);});
const beside=['give','hug','holdhands','push'];
/** Which seat each person takes. `people` are those who sit, each with {id, child, from: where the plan has them}. A choice made by hand comes first. */
export function assign(stage,view,people){
  const use=useOf(view),asked=stage.matchView?.sit??{},half=5*view.aspect,open=use.seats.filter(s=>usable(s)&&!/\bdriver\b/i.test(s.name)),/* Only whoever is put there drives. */all=open.flatMap(s=>placesOf(view,s).map(p=>({...p,own:s}))).filter(p=>Math.abs(p.x)<half-.1),taken=new Map(),problems=[],key=p=>p.seat+':'+p.n;
  for(const p of people){
    const want=asked[p.id];if(!want?.seat)continue;
    const seat=use.seats.find(s=>s.id===want.seat&&s.state!=='rejected'),spot=seat&&placesOf(view,seat)[Math.min(seat.capacity-1,want.n??0)];
    if(!spot)problems.push({kind:'gone',id:p.id});else if([...taken.values()].some(q=>key(q)===key(spot)))problems.push({kind:'shared',id:p.id,name:seat.name});else taken.set(p.id,{...spot,own:seat,...(want.face?{face:want.face}:{}),byHand:true});
  }
  const rest=people.filter(p=>!taken.has(p.id)),free=all.filter(p=>![...taken.values()].some(q=>key(q)===key(p))),actions=stage.actions??[],touch=(a,b)=>actions.some(m=>beside.includes(m.kind)&&[m.subject,m.with].includes(a)&&[m.subject,m.with].includes(b));
  const front=t=>view.items.find(i=>i.id===t.item),covers=(p,at)=>use.tables.some(t=>t.kind==='table'&&front(t)?.base>-9&&front(t).base<(view.items.find(i=>i.id===p.own.item)?.base??9)&&Math.abs(middleX(t)-at.x)<widthOf(t)/2);
  // A stool that is partly behind the table shows its person less than one in front of it.
  const hidden=p=>{const own=view.items.find(i=>i.id===p.own.item),b=own&&around(own);return use.tables.some(t=>{const i=t.kind==='table'&&front(t),c=i&&around(i);return i&&own&&i.base<own.base&&b[0]<c[2]&&b[2]>c[0];});};
  const size=p=>sizeAt(view,p.floor),largest=Math.max(...free.map(size),.01);
  // How well one place suits one person: seen from the front or the side, near, and not a child behind the table.
  // In front of the table, or of anybody else, a child hides less than a grown-up.
  const covering=(a,p,b,q)=>!a.child&&q.floor>p.floor+.05&&Math.abs(p.x-q.x)<.75*size(p)?b.child?1.4:.4:0;
  const suits=(person,p)=>{
    const face=p.own.face,things=actions.filter(a=>a.subject===person.id&&ofPlace(a.object)).flatMap(a=>use.things.filter(t=>t.id===a.object)),far=things.reduce((n,t)=>n+Math.max(0,Math.hypot(t.grip[0]-p.x,t.grip[1]-p.y)/size(p)-1.7),0);
    return (face==='back'?person.child?-1.2:-1.9:0)-(p.own.added&&person.child?2.2:0)+.35*size(p)/largest-(person.child&&covers(p,p)?.9:0)+(p.own.item&&view.items.find(i=>i.id===p.own.item)?.keep?.1:0)-1.2*far-(p.own.face!=='front'&&hidden(p)?.45:0);
  };
  // Benches along both sides, as in a jeepney: people fill both of them, with the floor between them.
  const rows=['left','right'].every(face=>open.some(s=>s.kind==='bench'&&s.face===face));
  const together=(a,p,b,q)=>{
    const near=Math.abs(p.x-q.x)/((size(p)+size(q))/2),same=p.seat===q.seat,close=touch(a.id,b.id);
    return -1.3*Math.max(0,1.15-near)*(same?.35:rows?.1:1)-(same&&rows&&!close?.7:0)+(same&&(close||!rows&&a.child!==b.child)?.6:0)-(same&&!close&&a.child===b.child?.25:0)+(close&&!same?-.8:0)-covering(a,p,b,q)-covering(b,q,a,p)-(Math.sign(p.x-q.x)*Math.sign(a.from-b.from)<0?.3:0);
  };
  let best=[{score:0,picks:[]}];
  for(const person of rest)best=best.flatMap(b=>{
    const left=free.filter(p=>!b.picks.some(q=>q.p&&key(q.p)===key(p)));
    return [...left.map(p=>({score:b.score+suits(person,p)+[...b.picks.filter(q=>q.p),...[...taken].map(([id,p])=>({person:people.find(q=>q.id===id),p}))].reduce((n,q)=>n+together(person,p,q.person,q.p),0),picks:[...b.picks,{person,p}]})),{score:b.score-6,picks:[...b.picks,{person,p:null}]}];
  }).sort((a,b)=>b.score-a.score).slice(0,150);
  for(const {person,p} of best[0].picks)if(p)taken.set(person.id,p);else{
    const waiting=use.seats.filter(s=>s.state==='check').length;problems.push({kind:'none',id:person.id,waiting});
  }
  for(const seat of open.filter(s=>s.capacity>2)){
    const here=[...taken].filter(([,p])=>p.seat===seat.id).sort((a,b)=>a[1].n-b[1].n);
    if(here.length<seat.capacity)spread(view,seat,here.map(([,p])=>p.n)).forEach((spot,i)=>taken.set(here[i][0],{...here[i][1],...spot}));
  }
  return {taken,problems};
}
const middleX=t=>(Math.min(...t.surface.map(p=>p[0]))+Math.max(...t.surface.map(p=>p[0])))/2,widthOf=t=>Math.max(...t.surface.map(p=>p[0]))-Math.min(...t.surface.map(p=>p[0]));
const rowAt=(t,y)=>{const xs=t.surface.flatMap(([a,b],i)=>{const [c,d]=t.surface[(i+1)%t.surface.length];return (b<=y)!==(d<=y)?[a+(y-b)/(d-b)*(c-a)]:[];});return [Math.min(...xs),Math.max(...xs)];};
const heightsOf=t=>[Math.min(...t.surface.map(p=>p[1])),Math.max(...t.surface.map(p=>p[1]))];

/** How one person sits: in the units of their skeleton, whose feet are on the floor under the seat. */
export function sitOf(view,place,person,size=1){
  const s=sitting(view,place,person,size),own=place.own.face;
  // Whoever turns to a neighbour on a sofa turns the head: hips and legs stay where the sofa faces, in front of the own place.
  return place.own.kind==='bench'&&place.face&&place.face!==own&&!s.table?{...sitting(view,{...place,face:own},person,size),look:{left:-1,right:1}[place.face]??0}:s;
}
function sitting(view,place,{body:B,scale},size){
  const use=useOf(view),s=scale*size,U=sizeAt(view,place.floor)*s,face=place.face??place.own.face,side=face==='left'||face==='right',d=face==='left'?-1:face==='right'?1:place.x>view.middle+.2?-1:1,[thigh,shin]=B.leg,ground=.17;
  const hip=Math.max(.35,(place.y-place.floor)/U+.085*B.hip),knee=ground+shin,hang=hip>knee+.16,toUs=face==='front'?.36:0,ankle=(hang?hip-.1-shin*.97:ground)-toUs,ahead=side?d*((hang?thigh*.9:Math.sqrt(Math.max(.04,thigh**2-(knee-hip)**2)))-(hang?.1:.04)):0;
  const at=([x,y])=>[(x-place.x)/U,(y-place.floor)/U],picture=([x,y])=>[place.x+x*U,place.floor+y*U];
  // The table they sit at, when it is within reach of their hands.
  const arm=(B.arm[0]+B.arm[1])*.97,shoulder=lean=>[-Math.sin(-lean*d)*(B.shoulder-B.hip),hip+Math.cos(lean)*(B.shoulder-B.hip)],seatItem=view.items.find(i=>i.id===place.own.item);
  const table=place.own.half?undefined:use.tables.filter(t=>t.state!=='rejected'&&t.kind==='table').map(t=>{
    const [lo,hi]=heightsOf(t),y=lo+(hi-lo)*(face==='front'?.72:face==='back'?.25:place.floor>around(view.items.find(i=>i.id===t.item))[1]+.06?.3:.2),[x1,x2]=rowAt(t,y),x=face==='right'?Math.max(x1+.14,place.x+.45*U):face==='left'?Math.min(x2-.14,place.x-.55*U):Math.min(x2-.3,Math.max(x1+.3,place.x)),p=at([x,y]),[sx,sy]=shoulder(.1);
    return {t,x,y,d:Math.hypot(p[0]-sx,p[1]-sy)};
  }).filter(q=>q.d<arm+.12).sort((a,b)=>a.d-b.d)[0];
  const item=table&&view.items.find(i=>i.id===table.t.item),behind=!!item&&face==='front'&&seatItem&&item.base<seatItem.base,between=!!item&&side&&place.floor>around(item)[1]+.06&&seatItem?.base<=item.base+.7;
  // On a sofa, with no table to turn to, people sit back at ease and half turned to us, in a style whose bodies can show it.
  const open=!!B.quarter&&side&&(place.own.half||!table&&place.own.kind==='bench'),kneeX=d*thigh*TURNED,down=ankle-.2;
  const feet=[-1,1].map(i=>open?[kneeX+i*B.neck*.5,down+(i*d>0?.08:0)]:side?[ahead+(table||hang?i*.07:i*d>0?-d*.12:d*.1),ankle+(i*d>0?.03:0)]:[i*.2,ankle]);
  const lap=i=>side?[d*thigh*(i*d>0?.86:.5),hip+(i*d>0?.13:.17)]:face==='front'?[i*(B.lapAt?.[0]??.25)*.8,hip-.06]:null,rest=i=>{
    if(!table)return lap(i);
    if(side)return at([table.x+d*(i*d>0?.2:-.04)*U,table.y+(i*d>0?.05:-.03)*U]);
    // Seen from behind, the hands are in front of the body, below the shoulders.
    const p=at([table.x,table.y]);return face==='back'?[i*B.neck*.5,Math.min(p[1],hip+.12*(B.shoulder-B.hip))]:[p[0]+i*.27,p[1]+(i>0?.03:0)];
  };
  // The two ends of a thigh of somebody half turned to us, along its upper edge.
  const top=i=>[[i*B.neck*.3,hip],[feet[(i+1)/2][0],feet[(i+1)/2][1]+shin*.985]];
  return {U,s,face,side,open,turns:!!B.quarter,row:table&&rowAt(table.t,face==='back'?heightsOf(table.t)[0]+.02:heightsOf(table.t)[1]-.02),d,hip,feet,thigh:top,hang,table:table?.t,item,behind,between,arm,shoulder,lap,rest,at,picture,B,place,lean:open?.05:side?.09:0};
}
/** How long a thigh looks that points half at us. */
const TURNED=.6;
const near=(a,b,k)=>[mix(a[0],b[0],k),mix(a[1],b[1],k)];
/** The hand closes on the side of a cup that is nearest to whoever takes it. */
export const gripOf=(x,s)=>x.kind==='mug'?[(s.side?s.d<0:x.base[0]>s.place.x===false)?x.box[2]-.05:x.box[0]+.05,(x.box[1]+x.box[3])/2]:x.grip;
/** From the wrist to the middle of a closed hand. */
export const PALM=.13;
/** Where every used thing is and what every sitting hand does at this moment. `sitters` is a map from id to `sitOf`. */
export function handsAt(stage,view,sitters,t){
  const use=useOf(view),things=new Map(),hands=new Map(),problems=[],thing=id=>use.things.find(x=>x.id===id&&x.state!=='rejected'),spots=new Map();
  for(const [id,s] of sitters)hands.set(id,{left:null,right:null,lean:s.lean,tilt:0,grip:{}});
  const where=x=>things.get(x.id)?.at??x.base,shift=(x,s)=>{const [gx,gy]=gripOf(x,s);return [gx-x.base[0],gy-x.base[1]];},nearSide=s=>s.d>0?'left':'right';
  const mouth=s=>{const {B}=s,h=B.head-B.hip;const [x,y]=B.sip??[.36+.09*h,-.5];return s.side&&!s.open?[s.d*x,s.hip+h+y]:[s.d*.1,s.hip+h+y-.05];},hold=(s,side)=>{
    const up=s.hip+.42*(s.B.shoulder-s.B.hip),p=s.side?[s.d*.62*s.arm,up]:[(side==='left'?-1:1)*.26,up];if(s.table){const [,hi]=heightsOf(s.table),low=s.at([0,hi])[1]+(s.behind?.22:.12);p[1]=Math.max(p[1],low);}return p;};
  const wrist=(s,p)=>{const [x,y]=s.shoulder(s.lean),l=Math.hypot(p[0]-x,p[1]-y)||1;return [p[0]-(p[0]-x)/l*PALM,p[1]-(p[1]-y)/l*PALM];};
  // Leaning in brings a thing within reach that the arm alone does not get to.
  const leanTo=(s,p)=>{for(let l=s.lean;l<=.42;l+=.03){const [x,y]=s.shoulder(l);if(Math.hypot(p[0]-x,p[1]-y)<=s.arm)return l;}return null;};
  for(const a of [...(stage.actions??[])].filter(a=>ofPlace(a.object)&&thingActions.includes(a.kind)).sort((a,b)=>a.start-b.start)){
    const s=sitters.get(a.subject),x=thing(a.object),fail=kind=>problems.push({kind,id:a.subject,action:a.kind,name:x?.name});
    if(!x){fail('missing');continue;}if(!s||!onSeat(stage,a.subject,a.start)){fail('standing');continue;}
    if(x.state==='check'){fail('unsure');continue;}
    if(!x.moves&&a.kind!=='reach'){fail('fixed');continue;}
    const state=things.get(x.id)??things.set(x.id,{at:x.base,by:null,side:null}).get(x.id),me=hands.get(a.subject),grip=state.by?null:[where(x)[0]+shift(x,s)[0],where(x)[1]+shift(x,s)[1]],target=grip&&wrist(s,s.at(grip)),lean=target?leanTo(s,target):s.lean;
    if(state.by&&state.by!==a.subject){fail('held');continue;}if(lean===null){fail('far');continue;}
    const free=['left','right'].filter(k=>![...things.values()].some(q=>q!==state&&q.by===a.subject&&q.side===k)),pick=state.side??(s.side?[nearSide(s),nearSide(s)==='left'?'right':'left'].find(k=>free.includes(k)):free.sort((p,q)=>Math.abs((p==='left'?-.4:.4)-target[0])-Math.abs((q==='left'?-.4:.4)-target[0]))[0]);
    if(!pick){fail('full');continue;}
    const p=clamp((t-a.start)/a.duration),done=t>=a.start+a.duration,on=t>=a.start,go=(v,k)=>{const from=me[pick]??s.rest(pick==='left'?-1:1)??[s.d*.2,s.hip+.1];me[pick]=near(from,v,k);},H=hold(s,pick),M=mouth(s),lies=target;
    if(!on)continue;
    const held=state.by===a.subject,span=(u,v)=>ease((p-u)/(v-u));
    if(a.kind==='reach'){if(!done){const k=span(0,.35)*(1-span(.65,1)),q=x.moves?lies:s.at([grip[0],x.base[1]+.1]);go(q,k);me.lean=mix(me.lean,lean,k);}}
    else if(a.kind==='pickup'){
      if(held)continue;
      const k=span(0,.45);go(lies,k);me.lean=mix(me.lean,lean,k*(1-span(.45,1)));
      if(p>=.45){Object.assign(state,{by:a.subject,side:pick});me[pick]=near(lies,H,span(.45,1));me.grip[pick]=true;}
    }else if(a.kind==='drink'){
      if(held){me[pick]=near(H,M,span(0,.3)*(1-span(.7,1)));me.grip[pick]=true;me.tilt=span(.28,.42)*(1-span(.6,.72));}
      else{
        const k=span(0,.2),up=span(.2,.42)*(1-span(.66,.86)),back=1-span(.86,1),inHand=p>=.2&&p<.86;
        if(!done){me[pick]=null;go(near(lies,M,up),Math.min(k,back));me.lean=mix(me.lean,lean,Math.min(k,back)*(1-up));}
        if(inHand){Object.assign(state,{by:a.subject,side:pick,brief:true});me.grip[pick]=true;me.tilt=span(.4,.5)*(1-span(.58,.68));}
        else if(state.brief)Object.assign(state,{by:null,side:null,brief:false});
      }
    }else if(a.kind==='putdown'){
      if(!held){fail('empty');continue;}
      const onto=a.onto?thing(a.onto):null,to=onto?[...onto.base]:Array.isArray(a.spot)?a.spot:x.base,ok=onto?onto.kind==='plate'&&x.kind==='food':use.tables.some(t=>usable(t)&&inPolygon(to,t.surface))&&!use.things.some(o=>o.id!==x.id&&o.state!=='rejected'&&Math.hypot((o.base[0]-to[0]),2*(o.base[1]-to[1]))<.16);
      if(!ok){fail('place');me[pick]=H;me.grip[pick]=true;continue;}
      const point=wrist(s,s.at([to[0]+shift(x,s)[0],to[1]+shift(x,s)[1]])),l=leanTo(s,point);if(l===null){fail('far');me[pick]=H;me.grip[pick]=true;continue;}
      const k=span(0,.55);
      if(p<.55){me[pick]=near(H,point,k);me.grip[pick]=true;me.lean=mix(me.lean,l,k);}
      else{Object.assign(state,{by:null,side:null,at:to});me[pick]=null;if(!done){go(point,1-span(.55,1));me.lean=mix(me.lean,l,1-span(.55,1));}}
    }else if(a.kind==='give'){
      const other=sitters.get(a.with);if(!held){fail('empty');continue;}if(!other||!onSeat(stage,a.with,a.start)){fail('standing');continue;}
      const mine=s.picture(H),theirs=other.picture(hold(other,nearSide(other))),meet=[(mine[0]+theirs[0])/2,Math.max(mine[1],theirs[1])],A=s.at(meet),Bq=other.at(meet),l1=leanTo(s,A),l2=leanTo(other,Bq);if(l1===null||l2===null){fail('far');me[pick]=H;me.grip[pick]=true;continue;}
      const you=hands.get(a.with),side=other.side?nearSide(other):Bq[0]<0?'left':'right',HB=hold(other,side);
      if(p<.5){me[pick]=near(H,A,span(0,.4));me.grip[pick]=true;you[side]=near(other.rest(side==='left'?-1:1)??[0,other.hip+.1],Bq,span(.05,.42));me.lean=mix(me.lean,l1,span(0,.4));you.lean=mix(you.lean,l2,span(0,.4));}
      else{Object.assign(state,{by:a.with,side});me[pick]=null;if(!done){go(A,1-span(.55,1));me.lean=mix(me.lean,l1,1-span(.55,1));you.lean=mix(you.lean,l2,1-span(.55,1));}you[side]=near(Bq,HB,span(.55,1));you.grip[side]=true;}
    }
  }
  // What somebody holds stays in front of them between two actions, also when nothing is planned for it.
  for(const [id,q] of things)if(q.by&&!onSeat(stage,q.by,t)){problems.push({kind:'left',id:q.by,name:thing(id)?.name});Object.assign(q,{by:null,side:null});}
  for(const [,q] of things)if(q.by){const me=hands.get(q.by);if(!me[q.side])me[q.side]=hold(sitters.get(q.by),q.side);me.grip[q.side]=true;}
  return {things,hands,problems};
}
/** Where the hands of somebody on a sofa go, by what they do. Every target is a point on the own body, in the units of the own skeleton, whose bones then find the elbow:
 * at rest on the own thigh, on the own chest, or open before the own shoulder, going out and in from a bent elbow, while they tell something. From one to the other the forearm turns around the elbow, which always points outwards, so nothing jumps. */
export function armsOn(stage,sitters,id,t,cues){
  const s=sitters.get(id);if(!s?.open)return null;
  const {B,d,place}=s,[u,l]=B.arm,reach=u+l,[mx,sy]=s.shoulder(s.lean),seed=(stage.actors??[]).findIndex(a=>a.id===id),next=[...sitters.values()].filter(o=>o!==s&&besides(sitters,place,o.place)).map(o=>Math.sign(o.place.x-place.x));
  // The arm that moves is the one with room beside it.
  const active=next.includes(-d)&&!next.includes(d)?d:-d,out={};
  const during=list=>Math.max(0,...list.map(q=>ease(clamp((t-q.start)/.7))*(1-ease(clamp((t-q.start-q.duration)/.7))))),still=1-during((stage.actions??[]).filter(a=>a.subject===id&&a.kind==='laugh')),lines=linesOf({cues,actions:stage.actions,actors:stage.actors}).filter(q=>q.id===id).sort((a,b)=>a.start-b.start);
  for(const i of [-1,1]){
    // Each hand lies on its own thigh, as far along it as it can while the elbow stays bent; the arms never cross.
    const near=i!==d,[a,b]=s.thigh(i),sh=[mx+i*B.neck*Math.cos(s.lean),sy],on=k=>[mix(a[0],b[0],k),mix(a[1],b[1],k)+.15];const far=k=>Math.hypot(on(k)[0]-sh[0],on(k)[1]-sh[1]),most=reach*(near?.91:.95);let k=near?.28:.8;
    while(k>(near?-.4:.6)&&far(k)>most)k-=.05;
    const short=Math.min(1,most/far(k)),wrist=on(k).map((v,n)=>mix(sh[n],v,short)),elbow=kneeFor(sh,wrist,u,l,i),down=(p,q)=>Math.atan2(q[0]-p[0],p[1]-q[1])*-i;
    // Angles from straight down, counted towards the middle of the own body: upper arm, forearm, hand. The wrist hardly bends.
    const fore=down(elbow,wrist);let pose=[down(sh,elbow),fore,fore+clamp((near?.95:-.3)-fore,-.35,.35)],hand='rest';
    if(i===active&&lines.length){
      // A line begins with the hand on the chest; the next one is told with the hand.
      const chest=during(lines.filter((_,n)=>n%2===0))*still,talk=during(lines.filter((_,n)=>n%2===1))*still,beat=Math.sin(t*3.1+seed),go=(to,k)=>{pose=pose.map((v,n)=>mix(v,to[n],k));};
      go([-.34,2.2+.03*beat,2.05],chest);go([-.5+.12*beat,2.05+.3*beat,2.75+.25*beat],talk);if(talk>.5)hand='loose';
    }
    const [e,w,palm]=pose,to=[sh[0]-i*(Math.sin(e)*u+Math.sin(w)*l),sh[1]-Math.cos(e)*u-Math.cos(w)*l];
    out[i<0?'left':'right']={to,palm:-i*palm,bend:i,hand};
  }
  // Around somebody: behind their back, with the hand over the shoulder that is farther away.
  for(const a of embraces(stage,sitters))if(a.subject===id){
    const k=during([{start:a.start<=.05?-1:a.start,duration:a.duration-.7+(a.start<=.05?1:0)}]),o=sitters.get(a.with),way=o.place.x<place.x?-1:1,side=way<0?'left':'right',arm=out[side];if(!(k>0)||out.around)continue;
    const [x,y]=s.at(o.picture([way*(o.B.neck+.05),o.hip+(o.B.shoulder-o.B.hip)*1.03]));
    out[side]={...arm,to:[mix(arm.to[0],x,k),mix(arm.to[1],y,k)],palm:mix(arm.palm,-way*.2,k)};Object.assign(out,k>.25?{around:side,over:k>.9}:{});
  }
  return out;
}
/** What goes to the skeleton. */
export const poseOf=(s,h,arms)=>({side:s.side,...(s.open?{open:true}:{}),...(arms?{arms}:{}),...(s.side&&s.table?{flat:true}:{}),d:s.d,hip:s.hip,feet:s.feet,lean:h.lean*s.d,left:h.left??s.rest(-1),right:h.right??s.rest(1),fixed:{left:!!h.left,right:!!h.right},grip:h.grip,...(h.tilt?{tilt:h.tilt}:{})});

const words={pickup:'pick up',putdown:'put down',drink:'drink from',reach:'reach for',give:'pass on',eat:'eat',open:'open',wipe:'wipe',sweep:'sweep with',stir:'stir',fix:'fix',tap:'tap',write:'write on',wear:'put on'};
/** Everything about sitting and handling that cannot be drawn as planned, in plain words. */
export function sayProblems(problems,name=id=>id){
  return [...new Set(problems.map(({kind,id,name:thing,waiting,action,other,speaks,kept})=>{
    const who=name(id),it=thing?`“${thing}”`:'that thing',doing=words[action]??action;
    return kind==='hides'?`${id?who:'Something'} hides ${other?name(other)+'’s face'+(speaks?' while they speak':''):it}. ${kept?'Let Wander arrange the people, or choose another seat.':'Wander tried other places, turns and seats, and none was clear. Choose another seat, or show fewer people in this shot.'}`:kind==='none'?`${who} has no free seat here and stays standing.${waiting?` ${waiting} ${waiting===1?'seat still needs':'seats still need'} your approval in References.`:' No chair is added to the room.'}`:kind==='gone'?`The seat chosen for ${who} is no longer there.`:kind==='shared'?`${who} and somebody else were given the same seat, ${it}.`
      :kind==='missing'?`${who} cannot ${doing} something that is not in this place any more.`:kind==='standing'?`${action==='give'?'Both people have':who+' has'} to sit at the table to ${doing} ${it}.`:kind==='unsure'?`${it} was not approved yet, so ${who} leaves it alone.`:kind==='fixed'?`${who} cannot ${doing} ${it}: it stays where it is.`
      :kind==='held'?`${who} cannot ${doing} ${it} while somebody else holds it.`:kind==='far'?`${it} is too far away for ${who} to ${doing}.`:kind==='full'?`${who} has no free hand to ${doing} ${it}.`:kind==='empty'?`${who} does not hold ${it}, so it cannot be ${action==='give'?'passed on':'put down'}.`:kind==='place'?`There is no free place for ${it} where ${who} should put it.`:kind==='touch'?`${who} cannot ${({holdhands:'hold hands with'})[action]??action} somebody while one of them sits on a seat of this place. Let both stand, or leave it out.`:kind==='left'?`${who} stands up with ${it}, so it stays on the table. Let ${who} put it down or give it on first.`:`${who} cannot ${doing} ${it}: that is not supported.`;
  }))];
}
/** What was planned with things of the place that hands cannot do. */
export const unsupported=(stage,sitters=new Map(),held=embraces(stage,sitters))=>(stage.actions??[]).flatMap(a=>held.includes(a)?[]:ofPlace(a.object)&&!thingActions.includes(a.kind)?[{kind:'unsupported',id:a.subject,action:a.kind}]:touches(a,stage,sitters)?[{kind:'touch',id:a.subject,action:a.kind}]:[]);
/** Bodies that sit on seats of the place are not brought together: that would pull somebody off the seat. */
export const touches=(a,stage,sitters)=>['hug','holdhands','push'].includes(a.kind)&&[a.subject,a.with].some(id=>sitters.has(id)&&onSeat(stage,id,a.start));
export {ADULT,middleOf};
