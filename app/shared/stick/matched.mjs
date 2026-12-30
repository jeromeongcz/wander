/** Draws a shot from the viewpoint of its reference: the room behind, then things and people by how far away they stand. People stay animated figures of their own. */
import {jsx,Fragment,Poly,Capsule,Oval,ArtworkTreatmentContext,resolve} from './art/runtime.mjs';
import {Props} from './art/models.mjs';
import {ambientNodes} from './ambient.mjs';
import {Blanket,FootBlanket} from './bed.mjs';
import {comicElements} from './comic.mjs';
import {atHour} from './hours.mjs';
import {effectFor,effectNodes} from './effects.mjs';
import {CinemaAir,outsideOnly,softened} from './art/cinematic-places.mjs';
import {PALM,armsOn,embraces,gripOf,handsAt,ofPlace,poseOf,sitOf,touches,unsupported} from './seating.mjs';
import {frontOf,shapesOf,useOf} from './furnish.mjs';
import {arrange} from './compose.mjs';
import {partOf} from './paint.mjs';
import {shade} from './dressing.mjs';
import {standard} from './rig.mjs';
import {lensOf,pulled,pushIn,surge} from './camera.mjs';
import {ADULT,around,bedsOf,depthsOf,floorAt,frameOf,lineOf,sizeAt,standAt,standsOf,viewOf,worktop} from './views.mjs';

/** How far the fingers of a resting hand reach past the wrist, by the length of the forearm. */
const TIP=.62;
const FAR=16;
const heightsOf=t=>[Math.min(...t.surface.map(p=>p[1])),Math.max(...t.surface.map(p=>p[1]))];
/** Whether a drop or a leaf is seen through this pane, wholly inside its edges. */
const within=(node,box,pane)=>{
  const xs=node.points?node.points.map(p=>p[0]):[node.x-node.rx,node.x+node.rx],ys=node.points?node.points.map(p=>p[1]):[node.y-node.ry,node.y+node.ry],p=pane.points;
  if(Math.min(...xs)<box[0]||Math.max(...xs)>box[2]||Math.min(...ys)<box[1]||Math.max(...ys)>box[3])return false;
  if(pane.type!=='polygon')return true;
  const x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;let odd=false;
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)if((p[i+1]>y)!==(p[j+1]>y)&&x<(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1])+p[i])odd=!odd;
  return odd;
};
/** The height of a wall's edge at x: edges are straight, so a wall goes on past the picture as it began. */
const edge=(w,key,x)=>w[key][0]+(w[key][1]-w[key][0])*(x-w.x1)/(w.x2-w.x1);

function Wall({wall,view,first,last}){
  const lo=first?-FAR:wall.x1,hi=last?FAR:wall.x2,up=x=>edge(wall,'top',x),down=x=>edge(wall,'foot',x),{color,trim,side}=wall,face=side==='back'?color:shade(color,side==='left'?.93:.9);
  // Boards have one width everywhere in the room, so their lines meet in the corner.
  const near=side==='left'?wall.x2:wall.x1,far=side==='left'?lo:hi,foot=edge(wall,'foot',near),top=edge(wall,'top',near),step=.21,rows=[];
  if(wall.finish!=='plaster')for(let i=0,y=down(side==='back'?(lo+hi)/2:near);y<(side==='back'?Math.max(up(lo),up(hi)):top)-.02;i++,y+=step){
    const tone=shade(face,[1,.965,1.03,.985,1.015][i*3%5]);
    if(side==='back'){
      // Under a sloping roof a board ends where the roof begins.
      const cut=at=>{const a=up(lo),b=up(hi);if(at<=Math.min(a,b)||a===b)return [lo,hi];const x=lo+(at-a)/(b-a)*(hi-lo);return a<b?[Math.min(hi,x),hi]:[lo,Math.max(lo,x)];},[a,b]=cut(y),[c,d]=cut(y+step);
      if(b-a>.05)rows.push(jsx(Poly,{key:i,points:[[a,y],[b,y],[d,Math.min(up(d),y+step)],[c,Math.min(up(c),y+step)]],c:tone,z:.002}),jsx(Capsule,{key:'l'+i,a:[a,y],b:[b,y],width:.03,c:shade(face,.72),z:.004}));
    }else{
      const t=v=>(v-foot)/(top-foot),at=(v,x)=>down(x)+(up(x)-down(x))*Math.min(1,t(v));
      rows.push(jsx(Poly,{key:i,points:[[near,at(y,near)],[far,at(y,far)],[far,at(y+step,far)],[near,at(y+step,near)]],c:tone,z:.002}),jsx(Capsule,{key:'l'+i,a:[near,at(y,near)],b:[far,at(y,far)],width:.03,c:shade(face,.7),z:.004}));
    }
  }
  const beam=(a,b,width,z)=>[jsx(Capsule,{a,b,width:width+.07,c:shade(trim,.42),z}),jsx(Capsule,{a,b,width,c:trim,z:z+.001})];
  return [jsx(Poly,{points:[[lo,down(lo)],[hi,down(hi)],[hi,up(hi)],[lo,up(lo)]],c:face,z:0}),rows,beam([lo,up(lo)],[hi,up(hi)],.17,.01),beam([lo,down(lo)+.07],[hi,down(hi)+.07],.1,.01),
    side!=='back'&&beam([near,foot+.1],[near,top],.12,.02)];
}
function Room({view}){
  const {walls,eye,middle,ceiling,ground}=view,back=walls.find(w=>w.side==='back'),out=(p,k)=>[middle+(p[0]-middle)*k,eye+(p[1]-eye)*k];
  const lines=[],along=(key,count)=>Array.from({length:count+1},(_,i)=>{const x=back.x1+(back.x2-back.x1)*i/count;return [x,edge(back,key,x)];});
  const beam=(a,b,width,z)=>lines.push(jsx(Capsule,{a,b,width:width+.07,c:shade(ceiling.beam,.42),z}),jsx(Capsule,{a,b,width,c:ceiling.beam,z:z+.001}));
  if(back&&ceiling.finish==='beams'){
    const ends=along('top',1);
    for(let z=.97;z>.16;z-=.035)lines.push(jsx(Capsule,{a:out(ends[0],1/z),b:out(ends[1],1/z),width:.05/z,c:shade(ceiling.color,.8),z:.002}));
    for(const p of along('top',6))beam(p,out(p,6),.13,.004);
    for(const z of [.74,.5])beam(out(ends[0],1/z),out(ends[1],1/z),.17,.008);
  }
  if(back&&ground.finish!=='cement'){
    const ends=along('foot',1);
    for(const p of along('foot',ground.finish==='tiles'?8:14))lines.push(jsx(Capsule,{a:p,b:out(p,8),width:.03,c:shade(ground.color,.72),z:.002}));
    if(ground.finish==='tiles')for(let z=.9;z>.12;z*=.84)lines.push(jsx(Capsule,{a:out(ends[0],1/z),b:out(ends[1],1/z),width:.03,c:shade(ground.color,.72),z:.002}));
  }
  // Polished cement: light from the windows lies on it in soft pools.
  if(ground.finish==='cement')for(const [x,y,rx,ry,o] of [[-.55,.25,1.5,.34,.1],[.2,.1,2.1,.3,.08],[.5,.5,1.2,.26,.1],[.75,.75,.7,.2,.12],[-.1,-.12,2.6,.4,.07]])
    lines.push(jsx(Oval,{x:x*5*view.aspect,y:y*Math.max(1,eye-1.5),rx,ry,c:shade(ground.color,1.35),opacity:o,z:.003}));
  return [jsx(Poly,{points:[[-FAR,eye],[FAR,eye],[FAR,30],[-FAR,30]],c:ceiling.color,z:0}),jsx(Poly,{points:[[-FAR,-20],[FAR,-20],[FAR,eye],[-FAR,eye]],c:ground.color,z:0}),
    back&&jsx(Poly,{points:[[-FAR,-20],[FAR,-20],[FAR,Math.min(...back.foot)-2.6],[-FAR,Math.min(...back.foot)-2.6]],c:shade(ground.color,.94),z:.001}),lines,
    walls.filter(w=>w.side==='back').concat(walls.filter(w=>w.side!=='back')).map((wall,i)=>jsx('group',{key:wall.side,position:[0,0,.1+i*.1]},jsx(Wall,{wall,view,first:wall===walls[0],last:wall===walls.at(-1)})))];
}

/** A home stands still: its walls and things are worked out once for each light, and every later frame has the very same shapes. */
const stills=new WeakMap();
const stillOf=(view,look,key,make)=>{
  const looks=stills.get(view)??stills.set(view,new WeakMap()).get(view),known=looks.get(look)??looks.set(look,new Map()).get(look);
  if(!known.has(key))known.set(key,resolve(jsx(ArtworkTreatmentContext.Provider,{value:look},make())).nodes);
  return known.get(key);
};
/** The parts of a person that are at one depth when they sit at a table: `legs`, `arms`, or everything else. */
/** `buildStage` is handed in, because it is what calls this. `look` is how the style treats its places; `lamps` says that they burn all night. */
const plans=new WeakMap();
/** How the people of a shot are arranged, worked out once for the shot and the same in every frame of it. */
function planOf(stage,designs,style,seconds,cues,view,build){
  const of=plans.get(stage)??plans.set(stage,new WeakMap()).get(stage),known=of.get(designs)??of.set(designs,new Map()).get(designs),key=[style,seconds,JSON.stringify((cues??[]).map(c=>[c.speakerId,c.start,c.duration]))].join();
  if(!known.has(key))known.set(key,arrange({stage,view,cues,seconds,build}));
  return known.get(key);
}
const NEAR={medium:7,shoulder:6,tight:5,close:3.6};
/** As high as a picture 1.8 wide asks for, with some wall around it. */
const h0=frame=>1.25*frame.h/frame.w*(1.8/2.7);
/** A closer moment of a shot that follows its view: nearer to the same room, on whoever it is about. It stays still until the next cut. */
function nearer(frame,view,cut,headsAt){
  const times=[.1,.5,.9].map(p=>cut.from+cut.span*p),all=times.flatMap(headsAt),near=[cut.focus,...cut.actions.filter(a=>['hug','holdhands','give','push'].includes(a.kind)&&a.with&&[a.subject,a.with].includes(cut.focus)).flatMap(a=>[a.subject,a.with])],own=all.filter(f=>near.includes(f.id)),seen=cut.shot==='medium'||cut.shot==='shoulder'||!own.length?all:own;
  if(!NEAR[cut.shot]||!seen.length)return frame;
  const size=Math.max(...seen.map(f=>f.size)),lo=Math.min(...seen.map(f=>f.x-1.1*f.size)),hi=Math.max(...seen.map(f=>f.x+1.1*f.size)),top=Math.max(...seen.map(f=>f.y+1.3*f.size)),low=Math.min(...seen.map(f=>f.y-1.3*f.size)),shape=frame.w/frame.h;
  const h=Math.min(frame.h,Math.max(NEAR[cut.shot]*size,(hi-lo)/shape,(top-low)/.6)),w=h*shape,half=5*view.aspect,within=(v,a,b)=>a>b?(a+b)/2:Math.min(b,Math.max(a,v));
  return {x:within((lo+hi)/2,-half+w/2,half-w/2),y:within(top+.1*h-h/2,h/2,10-h/2),w,h};
}
const cookware=/kawali|palayok|kaldero|kaserola|\bwok\b|\bpots?\b|\bpans?\b|\bstove|\bkalan|grill|ihawan/i;
export function buildMatched(given,designs,style,t,seconds,cues,w,h,checking,buildStage,look,lamps=false,arranged){
  const plan=arranged??planOf(given,designs,style,seconds,cues,viewOf(given,designs),(moves,sit,at)=>buildMatched(given,designs,style,at,seconds,cues,w,h,'parts',buildStage,look,lamps,{moves,sit}));
  const asked=plan.sit?{...given,matchView:{...given.matchView,sit:{...given.matchView.sit,...plan.sit}}}:given,moved=id=>plan.moves.get(id)??{dx:0,way:0};
  const {matchView:_,...bare}=asked,bodies=buildStage(bare,designs,style,t,seconds,cues,16,9,'match','bodies'),stage={...asked,actors:(asked.actors??[]).map(a=>bodies.get(a.id)?.child?{...a,scale:Math.min(bodies.get(a.id).scale,.8)}:a)};
  const view=atHour(viewOf(stage,designs),stage.time,stage.effect,lamps),match=stage.matchView,frame=frameOf(view,w/h,match),stands=standsOf(stage,view,seconds),depths=depthsOf(stage,seconds),beds=bedsOf(stage,view);
  // Whoever is moved aside takes the stool along; the room itself stays as it is saved.
  for(const [id,{dx}] of plan.moves){const s=stands.get(id);if(dx&&s)stands.set(id,{...s,x:s.x+dx,...(s.place?{place:{...s.place,x:s.place.x+dx}}:{})});}
  const sitters=new Map([...stands].filter(([,s])=>s.place).map(([id,s])=>[id,sitOf(view,s.place,bodies.get(id),stage.matchView.sit?.[id]?.size)])),play=handsAt(stage,view,sitters,t),lost=new Set((stands.problems??[]).filter(p=>p.kind==='none').map(p=>p.id));
  if(checking==='problems')return [...(stands.problems??[]),...handsAt(stage,view,sitters,seconds).problems,...unsupported(stage,sitters),...plan.hides];
  // The camera goes a little to the side when somebody would be cut off there, unless it was placed by hand. It never leaves the picture.
  if(!stage.matchView.x&&!stage.matchView.keep){
    const xs=[...stands].map(([,s])=>[s.x-.42*sizeAt(view,s.y),s.x+.42*sizeAt(view,s.y)]),lo=Math.min(...xs.map(v=>v[0])),hi=Math.max(...xs.map(v=>v[1])),left=frame.x-frame.w/2-lo,right=hi-frame.x-frame.w/2,room=5*view.aspect-frame.w/2;
    if(room>0&&(left>0)!==(right>0))frame.x=Math.min(room,Math.max(-room,left>0?Math.max(frame.x-left,hi-frame.w/2):Math.min(frame.x+right,lo+frame.w/2)));
  }
  // `steady`: the widest this moment gets. What stands still is painted once that way, however the camera leans.
  let steady;const full=frame.h,frameZoom=f=>h/f.h;
  const cut=!checking||checking==='faces'?buildStage(bare,designs,style,t,seconds,cues,w,h,'match','framing'):null;
  if(cut&&(match.follow||['push','reveal'].includes(stage.camera))&&!match.zoom&&!match.x&&!match.y){
    const known=plan.near??=new Map(),whole={...frame},headsAt=at=>buildMatched(given,designs,style,at,seconds,cues,w,h,'heads',buildStage,look,lamps,plan).faces,once=(key,make)=>{if(!known.has(key))known.set(key,make());return known.get(key);};
    const near=cut=>once([cut.shot,cut.focus,cut.from,w/h].join(),()=>nearer(whole,view,cut,headsAt));
    Object.assign(frame,near(cut));
    if(cut.camera==='reveal'){const a=near({...cut,shot:'close',focus:cut.first}),k=pulled(cut,t),mid=(p,q)=>p+(q-p)*k,h=a.h*(frame.h/a.h)**k;Object.assign(frame,{x:mid(a.x,frame.x),y:mid(a.y,frame.y),w:h*whole.w/whole.h,h});}
    else if(cut.book){
      // It leans in up to the framing, not past it, so nobody is cut off; a wide shot stays the reference itself. Only a strong feeling of one person goes on as far as it must.
      const own=['push','static'].includes(cut.camera)?cut:{...cut,camera:'static'},end=cut.from+cut.span,most=pushIn(own,end),half=5*view.aspect,shape=whole.w/whole.h,felt=surge(own,t);
      const one=felt===null?null:cut.focus??(cut.actors.length===1?cut.actors[0].id:null),face=one&&once(['face',one,cut.from].join(),()=>headsAt(cut.from+cut.span/2).find(f=>f.id===one)??null);
      // Where there is no room to begin wider, it goes in as far as every head stays in the picture.
      const least=once(['least',cut.shot,cut.focus,cut.from].join(),()=>Math.max(0,...[.1,.5,.9].flatMap(p=>headsAt(cut.from+cut.span*p)).flatMap(f=>{const [x,y]=[Math.abs(f.x-frame.x),Math.abs(f.y-frame.y)];return x<frame.w/2&&y<frame.h/2?[2*(x+1.2*f.size)/shape,2*(y+1.3*f.size)]:[];})));
      const from=cut.shot==='wide'&&felt===null?frame.h:Math.min(whole.h,frame.h*most),to=Math.min(frame.h,cut.shot==='wide'&&felt===null?frame.h:Math.max(face?0:least,from/most)),within=(v,a,b)=>a>b?(a+b)/2:Math.min(b,Math.max(a,v));
      // Always a part of what it began with, whose room is painted already.
      const at=(k,near,begun)=>{
        const h=from*(to/from)**k,w=h*shape,towards=(v,on,size)=>face?within(v+(on-v)*.5*near,on+1.25*face.size-size/2,on-1.25*face.size+size/2):v;
        const x=towards(frame.x,face?.x,w),y=towards(frame.y,face?.y,h);
        if(begun)return {x:within(x,begun.x-(begun.w-w)/2,begun.x+(begun.w-w)/2),y:within(y,begun.y-(begun.h-h)/2,begun.y+(begun.h-h)/2),w,h};
        return {x:within(x,w/2-half,half-w/2),y:within(y,h/2,10-h/2),w,h};
      },still=at(0,0);
      if(from>to+1e-6){Object.assign(frame,at(Math.log(pushIn(own,Math.min(t,end)))/Math.log(most),felt??0,still));steady={x:still.x,y:still.y,zoom:frameZoom(still)};}
    }
  }
  // A single thing with nobody there, such as a photo, hangs on the back wall, and a closer shot is of that thing.
  const wall=match.follow&&!stage.actors?.length&&stage.props?.length===1&&stage.shot&&stage.shot!=='wide'&&view.walls.find(v=>v.side==='back'),hung=wall&&designs.models?.find(m=>m.id===stage.props[0].model),picture=hung&&(()=>{
    const s=stage.props[0].scale??1,[a,b,c,d]=around(hung).map(v=>v*s),k=1.8/Math.max(c-a,d-b),x=(wall.x1+wall.x2)/2,y=(view.eye+Math.min(...wall.top))/2+.2;return {x,y,k,cx:(a+c)/2,cy:(b+d)/2};})();
  if(picture&&!match.zoom&&!match.x&&!match.y){const h=Math.min(frame.h,2.7*h0(frame));Object.assign(frame,{x:picture.x,y:picture.y,w:h*frame.w/frame.h,h});steady=undefined;}
  const camera={x:frame.x,y:frame.y,zoom:frameZoom(frame),...(steady?{steady}:{})};
  // The camera stays where the reference was seen from: only the framing above comes nearer, so the figures themselves are not panned, zoomed or cut.
  const {matchView,over,...rest}=stage,calm={...rest,camera:'static',shot:'wide',actors:(stage.actors??[]).map(a=>sitters.has(a.id)?{...a,ownSeat:true,...(sitters.get(a.id).look?{face:sitters.get(a.id).look}:{}),seat:{...poseOf(sitters.get(a.id),play.hands.get(a.id),armsOn(stage,sitters,a.id,t,cues)),back:sitters.get(a.id).face==='back',...(moved(a.id).way?{way:moved(a.id).way}:{})}}:stands.get(a.id)?.seated||lost.has(a.id)?{...a,ownSeat:true}:beds.has(a.id)?{...a,ownBed:beds.get(a.id).cover,face:beds.get(a.id).face}:stands.get(a.id)?.visits?{...a,x:stands.get(a.id).from}:a),actions:(stage.actions??[]).filter(a=>!ofPlace(a.object)&&!touches(a,stage,sitters)&&!(a.kind==='sit'&&lost.has(a.subject))).map(({camera,shot,...a})=>a)};
  const part=mode=>buildStage(calm,designs,style,t,seconds,cues,16,9,'match',mode),objects=calm.objects??[];
  const line=lineOf(view),at=match.at??{},ground=(x,depth=0)=>{const k=sizeAt(view,line)*8/Math.max(3,8+depth),f=floorAt(view,view.eye-k*ADULT/view.people);return {x:Math.min(f.hi,Math.max(f.lo,view.middle*.4+x*sizeAt(view,f.y))),y:f.y,from:x,k:sizeAt(view,f.y)};};
  const riding=new Map(objects.flatMap(o=>{const spot=at[o.id]?{...at[o.id],from:o.x,k:sizeAt(view,at[o.id].y)}:ground(o.x,o.depth);return [[o.id,spot],...(o.riders??[]).map(r=>[r.actor,spot])];}));
  /** Where a point of the flat stage lands for whoever stands there now. */
  const personAt=(id,x)=>{const own=sitters.get(id);if(own)return {x:own.place.x+(x-stands.get(id).from)*own.U/own.s,y:own.place.floor,k:own.U/own.s};const ride=riding.get(id);if(ride)return {x:ride.x+(x-ride.from)*ride.k,y:ride.y,k:ride.k};return standAt(stands.get(id)??ground(x),view,depths,id,x,t);};
  // In a bed of the place the stage is laid along that bed, with the head on its pillow; before they lie down they stand beside it.
  const down=new Map();
  const layIn=(id,lying,snug)=>{const b=beds.get(id),s=sizeOf(id),blend=(p,q)=>p+(q-p)*lying,/* The head of whoever is shorter lies on the pillow as well. */[u,v]=[(1.34+(bodies.get(id)?.body.head??standard.head)-standard.head)*b.face*s*b.k,-1.65*s*b.k],k=blend(sizeAt(view,b.from[1]),b.k),turn=b.turn*lying;
    down.set(id,{x:blend(b.from[0],b.x+u*Math.cos(b.turn)-v*Math.sin(b.turn)),y:blend(b.from[1],b.y+u*Math.sin(b.turn)+v*Math.cos(b.turn)),k,turn,base:b.base-.11,pull:Math.max(0,lying*2-1),snug});};
  const sizeOf=id=>calm.actors.find(a=>a.id===id).scale||1,inBed=(id,nodes)=>{const bed=down.get(id);return {...bed,content:()=>jsx('group',{rotation:[0,0,bed.turn]},raw(nodes()))};};
  const first=beds.size?part(false).figures:[];for(const f of first)if(beds.has(f.id))layIn(f.id,f.lying,!f.busy);
  // Whoever holds the hand of somebody in that bed reaches for where it is in the picture.
  for(const f of first)if(f.meets&&down.has(f.id)){
    const bed=down.get(f.id),[u,v]=f.meets.at.map(n=>n*bed.k),[c,s]=[Math.cos(bed.turn),Math.sin(bed.turn)],visitor=first.find(q=>q.id===f.meets.with),own=personAt(visitor.id,visitor.x),body=visitor.arm;
    // No farther than the arm of the visitor is long.
    const to=[(bed.x+u*c-v*s-own.x)/own.k,(bed.y+u*s+v*c-own.y)/own.k],from=[Math.sign(to[0])*body.neck,body.shoulder],far=Math.min(1,body.length*.97/Math.hypot(to[0]-from[0],to[1]-from[1])),hand=to.map((n,i)=>from[i]+(n-from[i])*far),[x,y]=[own.x+hand[0]*own.k-bed.x,own.y+hand[1]*own.k-bed.y];
    const his=[(x*c+y*s)/bed.k,(y*c-x*s)/bed.k];calm.actors=calm.actors.map(a=>a.id===visitor.id?{...a,hand}:a.id===f.id?{...a,hand:his}:a);
  }
  const heads=part('faces').faces.map(f=>{const bed=down.get(f.id);if(bed){const [u,v]=[(f.x-f.at)*bed.k,f.y*bed.k],x=bed.x+u*Math.cos(bed.turn)-v*Math.sin(bed.turn);return {id:f.id,x,y:bed.y+u*Math.sin(bed.turn)+v*Math.cos(bed.turn),size:f.size*bed.k,at:x,foot:bed.base};}const p=personAt(f.id,f.at);return {id:f.id,x:p.x+(f.x-f.at)*p.k,y:p.y+f.y*p.k,size:f.size*p.k,at:p.x,foot:p.y};});
  if(checking==='faces'||checking==='heads')return {view:camera,faces:heads};
  const {figures,things,crowd}=part(false);
  // Every joint of whoever sits, where it is in the picture: whose arm or leg is where, for checking.
  if(checking==='joints')return {view:camera,people:figures.flatMap(f=>{const s=sitters.get(f.id),j=f.joints;if(!s||!j)return [];
    const arm=a=>[a.shoulder,a.elbow,a.hand,...(a.palm==null?[]:[[a.hand[0]+Math.sin(a.palm)*TIP*s.B.arm[1],a.hand[1]-Math.cos(a.palm)*TIP*s.B.arm[1]]])].map(s.picture),shin=s.B.leg[1];
    return [{id:f.id,seat:s.place.seat,n:s.place.n,at:[s.place.x,s.place.y],unit:s.U,left:arm(j.left),right:arm(j.right),legs:j.feet.map((q,i)=>[[j.hip[0]+(i?1:-1)*(s.open?.1:0),j.hip[1]],[q.x-(s.open?s.d*.03:0),q.y+shin*.985],[q.x,q.y]].map(s.picture))}];})};
  // Whose layer it is, for what is in focus.
  let whose=null;
  const layers=[],places=new Map(figures.map(f=>[f.id,personAt(f.id,f.x)])),put=(base,x,y,k,content,order=0)=>layers.push({base,order,x,y,k,content,whose}),raw=nodes=>nodes.map((node,key)=>jsx('node',{key,node})),lit=content=>jsx(ArtworkTreatmentContext.Provider,{value:look},content);
  const shadow=(wide,high=.2)=>jsx(Oval,{x:0,y:.02,rx:wide,ry:high,c:'#15101c',opacity:.24,z:-.4});
  const still=(key,make)=>{const nodes=stillOf(view,look,key,make);return ()=>raw(nodes);};
  put(1e4,0,0,1,still('room',()=>jsx(Room,{view})));
  // Weather is behind the hills and trees when it is in the sky, and outside the window when somebody is in a room.
  const weather=effectFor(stage.effect,designs),sky=!view.walls.length,fallen=item=>!weather||!outsideOnly.includes(weather.kind)?[]:(item.outlooks??[]).flatMap(o=>{
    const [x1,y1,x2,y2]=o.box,area=sky?{x:frame.x,y:frame.y,width:w/camera.zoom,height:h/camera.zoom}:{x:(x1+x2)/2,y:(y1+y2)/2,width:x2-x1,height:y2-y1};
    const seen=softened(effectNodes(sky?weather:{...weather,size:weather.size*2},t,{...area,sky:0}).filter(n=>sky||within(n,o.box,o.pane))),up=n=>n.z<2;
    return [{at:o.sky,nodes:seen.filter(up)},...(sky?[]:[{at:o.to,nodes:seen.filter(n=>!up(n))}])].filter(q=>q.nodes.length);
  });
  // A table somebody sits at is drawn piece by piece, so arms can lie between its top and the things on it, and a mug can leave it.
  const use=useOf(view),moving=[...play.things],split=new Set([...[...sitters.values()].flatMap(s=>s.item?[s.item.id]:[]),...moving.map(([id])=>use.things.find(x=>x.id===id).item)]),byId=id=>view.items.find(i=>i.id===id),onTop=(item,y)=>item.base-.006+(y-9)*4e-4;
  const under=new Map([...sitters.values()].filter(s=>s.between&&s.item).map(s=>[s.place.own.item,s.item.base+.002]));
  const shifted=[...sitters].filter(([id,s])=>moved(id).dx&&s.place.own.item).map(([id,s])=>({item:s.place.own.item,dx:moved(id).dx,shapes:shapesOf(byId(s.place.own.item),s.place.own)}));
  view.items.forEach((item,i)=>{
    const slid=shifted.filter(s=>s.item===item.id);
    if(slid.length){
      const base=under.get(item.id)??item.base,left=item.shapes.filter(q=>!slid.some(s=>s.shapes.includes(q)));
      [{dx:0,shapes:left},...slid].forEach(({dx,shapes},n)=>shapes.length&&put(base,dx,0,1,still(['slid',i,n,item.shapes.indexOf(shapes[0]),shapes.length].join(),()=>jsx(Props,{models:[{id:item.id,shapes}],props:[{model:item.id,x:0,y:0,scale:1}]})),2-i*.01-n*1e-3));
      return;
    }
    if(split.has(item.id)){
      const things=use.things.filter(x=>x.item===item.id&&x.state!=='rejected'),taken=new Set(things.flatMap(x=>x.shapes)),draw=(key,shapes)=>still([i,key].join(),()=>jsx(Props,{models:[{id:item.id,shapes}],props:[{model:item.id,x:0,y:0,scale:1}]}));
      put(item.base,0,0,1,draw('top',item.shapes.filter((_,n)=>!taken.has(n))),2-i*.01);
      for(const x of things){
        const q=play.things.get(x.id),picture=draw(x.id,x.shapes.map(n=>item.shapes[n]));if(q?.by)continue;
        const at=q?.at??x.base;put(onTop(item,at[1]),at[0]-x.base[0],at[1]-x.base[1],1,picture,1);
      }
      return;
    }
    const base=under.get(item.id)??(item.on==='floor'?item.base:item.on==='ceiling'?999:1e3),cuts=fallen(item);let from=0;
    [...cuts,{at:item.shapes.length}].forEach(({at,nodes},n)=>{
      const start=from;from=at;
      if(at>start)put(base,0,0,1,still([i,start,at].join(),()=>jsx(Props,{models:[{id:item.id,shapes:item.shapes.slice(start,at)}],props:[{model:item.id,x:0,y:0,scale:1}]})),2-i*.01-n*1e-3);
      if(nodes)put(base,0,0,1,()=>raw(nodes.map((o,k)=>({...o,z:k*1e-4}))),2-i*.01-n*1e-3-5e-4);
    });
  });
  const alone=new Map();let parts=null;
  for(const f of figures){
    whose=f.id;
    if(beds.has(f.id)){const p=inBed(f.id,beds.get(f.id).short&&f.lying>.5?()=>['body','arms','grip'].flatMap(part=>partOf(f.nodes(),part)):f.nodes);alone.set(f.id,p);put(p.base,p.x,p.y,p.k,p.content,1);const {head,feet,top,cover,stripe}=beds.get(f.id);put(p.base-.01,0,0,1,()=>lit(jsx(beds.get(f.id).short?FootBlanket:Blanket,{head,feet,top,size:beds.get(f.id).k*sizeOf(f.id),pull:p.pull,snug:p.snug,drop:.95,color:cover,stripe})),1);continue;}
    const s=sitters.get(f.id);
    if(s&&f.sitting>.3){
      const {place,U,item}=s,seat=byId(place.own.item),k=U/s.s,layer=(base,part,order)=>put(base,place.x,place.floor,k,()=>raw(partOf(f.nodes(),part)),order);
      const deep=(under.get(place.own.item)??seat?.base??place.floor)-.001-(9-place.floor)*1e-5;
      // Behind a table only the arms come over it. At its end the legs go under it and the rest is in front.
      // Seen from behind, the legs are on the far side of the seat and the arms on the far side of the body.
      const back=s.face==='back';layer(back?deep+.002:deep,'legs',3);layer(s.between?item.base-.0095:deep,'body',2.9);
      const reach=Math.min(...['left','right'].map(q=>s.picture(f.hands[q])[1])),reached=s.behind?onTop(item,Math.min(reach,heightsOf(s.table)[1])-.02):s.between?item.base-.0099:deep;
      layer(reached,'arms',back?2.95:2.5);
      // An arm around somebody passes behind them; only its hand is in front, once it lies on their shoulder.
      const wrap=f.actor.seat?.arms,hug=wrap?.around&&embraces(stage,sitters).find(a=>a.subject===f.id);
      if(hug){const o=sitters.get(hug.with),behind=byId(o.place.own.item)?.base-.001-(9-o.place.floor)*1e-5;layer(behind+1e-7,'around',4);layer(wrap.over?behind-1e-7:behind+1e-7,'over',1);}
      for(const [id,q] of moving)if(q.by===f.id){
        const x=use.things.find(z=>z.id===id),[ex,ey]=f.hands[q.side+'Elbow'],[wx,wy]=f.hands[q.side],far=Math.hypot(wx-ex,wy-ey)||1,[hx,hy]=s.picture([wx+(wx-ex)/far*PALM,wy+(wy-ey)/far*PALM]),[gx,gy]=gripOf(x,s),own=byId(x.item),turn=(play.hands.get(f.id).tilt??0)*.9*(s.side?s.d:gx<(x.box[0]+x.box[2])/2?1:-1);
        put(reached,hx,hy,1,()=>jsx('group',{rotation:[0,0,turn]},jsx('group',{position:[-gx,-gy,0]},still([view.items.indexOf(own),x.id].join(),()=>jsx(Props,{models:[{id:own.id,shapes:x.shapes.map(n=>own.shapes[n])}],props:[{model:own.id,x:0,y:0,scale:1}]}))())),2.6);
      }
      // The arm of a sofa that is nearer to us than whoever sits beside it.
      if(seat){const front=frontOf(seat,place.own);if(front.length)put(deep,moved(f.id).dx,0,1,still(['front',place.own.id].join(),()=>jsx(Props,{models:[{id:seat.id,shapes:front}],props:[{model:seat.id,x:0,y:0,scale:1}]})),2);}
      alone.set(f.id,{x:place.x,y:place.floor,k,content:()=>raw(f.nodes())});continue;
    }
    const p=personAt(f.id,f.x),content=()=>[!riding.has(f.id)&&shadow(f.wide?2.3:.95),raw(f.nodes())];alone.set(f.id,{...p,content});
    // On a sofa of the place somebody sits in front of its back, not of the floor before it.
    put(p.y,p.x,p.y,p.k,content);
    // In a hug the near arm of each lies on the other, over whoever is drawn later.
    const hug=(stage.actions??[]).find(a=>a.kind==='hug'&&!(stage.props??[]).some(p=>p.holder===a.subject||p.holder===a.with)&&[a.subject,a.with].includes(f.id)&&t>a.start+a.duration*.2&&t<a.start+a.duration*.85);
    if(hug){const o=figures.find(q=>q.id===(hug.subject===f.id?hug.with:hug.subject));if(o&&!sitters.has(o.id)&&!sitters.has(f.id)&&!(f.lying>0||o.lying>0))put(Math.min(p.y,personAt(o.id,o.x).y)-.03,p.x,p.y,p.k,()=>raw(partOf(f.nodes(),'arms')),1);}
    if(f.grips)put(p.y-.04,p.x,p.y,p.k,()=>raw(partOf(f.nodes(),'grip')),1);
  }
  whose=null;
  if(checking==='parts'||checking===true){
    const boards=use.tables.filter(q=>q.kind==='table'&&q.state!=='rejected').map(q=>byId(q.item)?.base??9),board=Math.min(9,...boards);
    parts={faces:heads.flatMap(f=>{const p=alone.get(f.id),s=sitters.get(f.id);return p?[{...f,face:1,look:moved(f.id).way||({left:-1,right:1}[s?.face]??0),back:!moved(f.id).way&&(s?s.face==='back'&&s.turns:(stage.actors??[]).find(a=>a.id===f.id)?.view==='back'),over:s&&figures.find(q=>q.id===f.id).sitting>.3?!s.behind:f.foot<board,nodes:()=>resolve(jsx('group',{position:[p.x,p.y,0],scale:p.k},p.content())).nodes}]:[];}),
      things:use.things.filter(x=>x.state!=='rejected'&&!play.things.get(x.id)?.by).map(x=>{const q=play.things.get(x.id),dx=q?q.at[0]-x.base[0]:0,dy=q?q.at[1]-x.base[1]:0,own=byId(x.item);return {id:x.id,name:x.name,kind:x.kind,on:x.on,box:[x.box[0]+dx,x.box[1]+dy,x.box[2]+dx,x.box[3]+dy],nodes:()=>resolve(jsx('group',{position:[dx,dy,0]},still(['alone',view.items.indexOf(own),x.id].join(),()=>jsx(Props,{models:[{id:own.id,shapes:x.shapes.map(n=>own.shapes[n])}],props:[{model:own.id,x:0,y:0,scale:1}]}))())).nodes};}),sitters,
      front:view.items.filter(i=>i.on==='floor').map(item=>({item,base:item.base,nodes:()=>resolve(raw(stillOf(view,look,['alone',item.id].join(),()=>jsx(Props,{models:[{id:item.id,shapes:item.shapes}],props:[{model:item.id,x:0,y:0,scale:1}]})))).nodes})).concat(things.filter(q=>riding.has(q.id)).map(q=>{const p=personAt(q.id,q.x);return {item:{id:q.id,kind:'vehicle'},base:p.y+.02,nodes:()=>resolve(jsx('group',{position:[p.x,p.y,0],scale:p.k},raw(q.nodes()))).nodes};}))};
    if(checking==='parts')return parts;
  }
  const shown=stage.props??[],doer=thing=>{const model=shown[Number(thing.id.slice(4))]?.model;return (stage.actions??[]).find(a=>a.object===model)?.subject;},top=view.items.filter(i=>i.top).sort((a,b)=>a.base-b.base)[0];
  const lies=things.filter(q=>/^prop\d+$/.test(q.id)&&!q.holder&&q.bottom>.5&&!q.handled&&!at[q.model]),worked=things.some(q=>/^prop\d+$/.test(q.id)&&q.handled);
  // A room without a table of its own gets the app's for a meal, in front of whoever is there, with the food on it.
  const board=match.follow&&!top&&!worked&&figures.length&&things.some(q=>q.id.startsWith('table'))?{y:Math.min(...figures.map(f=>personAt(f.id,f.x).y))-.12}:null;
  // Whoever works or eats at the room's own table needs no other; what they work on lies on it.
  const own=worktop(view)?.item,atOwn=id=>{const s=stands.get(id);if(!own||!s?.seated)return !!s?.works;const k=sizeAt(view,s.y),[x1,,x2]=around(own);return s.x>x1-1.2*k&&s.x<x2+1.2*k&&Math.abs(s.y-own.base)<1.5*k;},bench=things.some(q=>q.handled&&atOwn(doer(q)))&&own,busy=bench?[...[...stands.values()].filter(s=>s.works).map(s=>s.x),...use.things.filter(x=>x.item===bench.id).map(x=>(x.box[0]+x.box[2])/2)]:[];
  // Where it smokes in a room: over what is cooked in, else over the stove.
  const steam=[],cooks=(q,x,y,k)=>{if(cookware.test(designs.models?.find(m=>m.id===(shown[Number(q.id.slice(4))]?.model??q.model))?.name??''))steam.push({x,y:y+.5*k,k});};
  // What is as high as a person, such as a ladder, stands behind everybody: also behind whoever works at it.
  const last=Math.max(-9,...figures.filter(f=>!beds.has(f.id)).map(f=>personAt(f.id,f.x).y))+.05;
  for(const q of things){
    if(picture&&q.id==='prop0'){put(view.eye,picture.x-picture.cx*picture.k,picture.y-(q.bottom+picture.cy)*picture.k,picture.k,()=>raw(q.nodes()));continue;}
    if(board&&(q.id.startsWith('table')||lies.includes(q))){
      const near=figures.reduce((a,b)=>Math.abs(b.x-q.x)<Math.abs(a.x-q.x)?b:a),k=sizeAt(view,board.y);put(board.y,personAt(near.id,near.x).x+(q.x-near.x)*k,board.y,k,()=>raw(q.nodes()),q.id.startsWith('table')?1:2);continue;
    }
    const beside=(id,base)=>{if(beds.has(id)){const p=inBed(id,q.nodes);put(p.base-.02,p.x,p.y,p.k,p.content,1);return;}const s=stands.get(id),p=s?standAt({...s,from:s.from},view,depths,id,q.x,t):personAt(id,q.x);cooks(q,p.x,p.y+(q.bottom??0)*p.k,p.k);put(p.y+base,p.x,p.y,p.k,()=>raw(q.nodes()),1);};
    if(riding.has(q.id)){const p=personAt(q.id,q.x);places.set(q.id,p);put(p.y+.02,p.x,p.y,p.k,()=>[shadow(2.4,.3),raw(q.nodes())]);continue;}
    // The app's own table is needed only where hands work on it; the room has its furniture already.
    if(bench&&q.id.startsWith('table'))continue;
    if(q.id.startsWith('table')){const who=worked&&things.map(doer).find(Boolean);if(who)beside(who,-.02);continue;}
    if(q.holder){whose=q.holder;beside(q.holder,-.03);whose=null;continue;}
    const model=shown[Number(q.id.slice(4))]?.model??q.model,stood=(x,y)=>{if(!places.has(model))places.set(model,{x,y});};
    if(at[model]){const p=at[model],k=sizeAt(view,p.y);stood(p.x,p.y);put(p.y,p.x,p.y-(q.bottom>.5?q.bottom*k:0),k,()=>raw(q.nodes()),1);continue;}
    if(!q.sitters?.length&&!q.holder&&q.high?.()>3.4){
      const own=q.handled&&stands.get(doer(q)),p=own?standAt(own,view,depths,doer(q),q.x,t):ground(q.x,q.depth),y=floorAt(view,Math.max(last,p.y)).y;stood(p.x,y);put(Math.max(last,p.y),p.x,y,sizeAt(view,y),()=>raw(q.nodes()),1);continue;
    }
    if(q.handled&&doer(q)){beside(doer(q),bench&&atOwn(doer(q))?bench.base-.01-stands.get(doer(q)).y:-.03);continue;}
    if(q.sitters?.length){beside(q.sitters[0],.02);continue;}
    // The table that hands work on stands in front of the room's own, so everything lies on that one.
    const cook=!bench&&q.bottom>.5&&worked&&things.some(x=>x.id.startsWith('table'))&&things.map(doer).find(Boolean);if(cook){beside(cook,-.025);continue;}
    if(q.bottom>.5&&top){
      const n=lies.indexOf(q),k=sizeAt(view,top.base),[lo,hi,y]=top.top,room=x=>Math.min(...busy.map(b=>Math.abs(b-x)));
      // On a table somebody works at it lies where there is most room.
      const x=bench===top?Array.from({length:13},(_,i)=>lo+.6*k+(hi-lo-1.2*k)*i/12).reduce((a,b)=>room(b)>room(a)+.01?b:a):lo+(hi-lo)*(n+.5)/lies.length;busy.push(x);
      stood(x,y);cooks(q,x,y,k);put(top.base-.01,x,y-q.bottom*k,k,()=>raw(q.nodes()),1.99);continue;
    }
    const p=ground(q.x,q.depth);stood(p.x,p.y);put(p.y,p.x,p.y,p.k,()=>raw(q.nodes()),1);
  }
  // Rain and fog lie over the place, behind the people.
  if(sky&&['rain','storm','fog'].includes(weather?.kind))put(Math.max(-9,...figures.map(f=>personAt(f.id,f.x).y))+.01,frame.x,Math.max(...view.floor.map(p=>p[1])),w/camera.zoom/13,()=>jsx(CinemaAir,{time:stage.time,effect:weather.kind==='fog'?'fog':'rain',t:stage.life==='still'?0:t}));
  if(crowd&&(stage.crowd?.count>0||!view.walls.length)){const y=Math.max(...view.floor.map(p=>p[1])),k=sizeAt(view,y);put(y,0,y,k,()=>raw(crowd.nodes()),1);}
  if(!steam.length&&view.walls.length)for(const i of view.items.filter(i=>/\bstove|\bkalan\b|\boven\b|pugon/i.test(i.name)).slice(0,1)){const b=around(i);steam.push({x:(b[0]+b[2])/2,y:b[3],k:sizeAt(view,i.base??lineOf(view))});}
  layers.sort((a,b)=>b.base-a.base||b.order-a.order);
  // The room behind the first person is as soft as the lens says, less in a picture from farther away. A thing in front of somebody, or right behind them such as their bed or bench, is as sharp as they are.
  const lens=cut&&lensOf(cut,t);if(lens){
    const near=cut.refocus?1:Math.max(0,Math.min(1,(full/frame.h-1.15)/.5));let soft=lens.soft*near;
    layers.forEach((l,i)=>{const own=l.whose??layers.slice(i+1).find(o=>o.whose&&l.base-o.base<.4)?.whose;if(own)soft=lens.people[own]??0;l.soft=soft;});
  }
  // shortcut: a figure is up to 3 deep, so 60 layers keep apart; beyond that neighbours may mix. Draw layer by layer if a shot ever needs more.
  const step=Math.min(3,186/layers.length),{nodes}=resolve(layers.map((l,i)=>jsx('group',{key:i,position:[l.x,l.y,-95+i*step],scale:l.k,soft:l.soft,alive:!!l.whose},l.content())).concat(jsx('group',{key:'marks',position:[0,0,93]},comicElements(stage.comic,heads,t,style))));
  const wind=['rain','storm','wind','snow','leaves'].includes(stage.effect)?1:0;
  return {view:{...camera,background:look.color(view.ceiling.color)},nodes:ambientNodes(nodes,t,{life:stage.life,wind,seed:heads.length},{x:0,y:0}),stands:[...places].map(([id,{x,y}])=>({id,x,y,...(sitters.has(id)?{seat:sitters.get(id).place.seat,n:sitters.get(id).place.n}:{})})),
    frame,...(steam.length?{steam}:{}),...(parts?{faces:parts.faces,things:parts.things,front:parts.front,sitters}:{})};
}
