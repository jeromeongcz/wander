/** Draws a shot from the viewpoint of its reference: the room behind, then things and people by how far away they stand. People stay animated figures of their own. */
import {jsx,Fragment,Poly,Capsule,Oval,ArtworkTreatmentContext,resolve} from './art/runtime.mjs';
import {Props} from './art/models.mjs';
import {ambientNodes} from './ambient.mjs';
import {Blanket} from './bed.mjs';
import {comicElements} from './comic.mjs';
import {atHour} from './hours.mjs';
import {effectFor,effectNodes} from './effects.mjs';
import {CinemaAir,outsideOnly,softened} from './art/cinematic-places.mjs';
import {ADULT,around,bedsOf,depthsOf,floorAt,frameOf,lineOf,sizeAt,standAt,standsOf,viewOf} from './views.mjs';

const shade=(color,by)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(color.slice(i,i+2),16)*by))).toString(16).padStart(2,'0')).join('');
const FAR=16;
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
/** `buildStage` is handed in, because it is what calls this. `look` is how the style treats its places; `lamps` says that they burn all night. */
export function buildMatched(stage,designs,style,t,seconds,cues,w,h,checking,buildStage,look,lamps=false){
  const view=atHour(viewOf(stage,designs),stage.time,stage.effect,lamps),match=stage.matchView,frame=frameOf(view,w/h,match),stands=standsOf(stage,view,seconds),depths=depthsOf(stage,seconds),beds=bedsOf(stage,view);
  const camera={x:frame.x,y:frame.y,zoom:h/frame.h};
  // The camera stays where the reference was seen from, so nothing here pans, zooms or cuts.
  const {matchView,over,...rest}=stage,calm={...rest,camera:'static',shot:'wide',actors:(stage.actors??[]).map(a=>stands.get(a.id)?.seated?{...a,ownSeat:true}:beds.has(a.id)?{...a,ownBed:beds.get(a.id).cover,face:beds.get(a.id).face}:a),actions:(stage.actions??[]).map(({camera,shot,...a})=>a)};
  const part=mode=>buildStage(calm,designs,style,t,seconds,cues,16,9,'match',mode),objects=calm.objects??[];
  const line=lineOf(view),at=match.at??{},ground=(x,depth=0)=>{const k=sizeAt(view,line)*8/Math.max(3,8+depth),f=floorAt(view,view.eye-k*ADULT/view.people);return {x:Math.min(f.hi,Math.max(f.lo,view.middle*.4+x*sizeAt(view,f.y))),y:f.y,from:x,k:sizeAt(view,f.y)};};
  const riding=new Map(objects.flatMap(o=>{const spot=at[o.id]?{...at[o.id],from:o.x,k:sizeAt(view,at[o.id].y)}:ground(o.x,o.depth);return [[o.id,spot],...(o.riders??[]).map(r=>[r.actor,spot])];}));
  /** Where a point of the flat stage lands for whoever stands there now. */
  const personAt=(id,x)=>{const ride=riding.get(id);if(ride)return {x:ride.x+(x-ride.from)*ride.k,y:ride.y,k:ride.k};return standAt(stands.get(id)??ground(x),view,depths,id,x,t);};
  // In a bed of the place the stage is laid along that bed, with the head on its pillow; before they lie down they stand beside it.
  const down=new Map();
  const layIn=(id,lying,snug)=>{const b=beds.get(id),s=sizeOf(id),blend=(p,q)=>p+(q-p)*lying,[u,v]=[1.34*b.face*s*b.k,-1.65*s*b.k],k=blend(sizeAt(view,b.from[1]),b.k),turn=b.turn*lying;
    down.set(id,{x:blend(b.from[0],b.x+u*Math.cos(b.turn)-v*Math.sin(b.turn)),y:blend(b.from[1],b.y+u*Math.sin(b.turn)+v*Math.cos(b.turn)),k,turn,base:b.base-.11,pull:Math.max(0,lying*2-1),snug});};
  const sizeOf=id=>calm.actors.find(a=>a.id===id).scale||1,inBed=(id,nodes)=>{const bed=down.get(id);return {...bed,content:()=>jsx('group',{rotation:[0,0,bed.turn]},raw(nodes()))};};
  for(const f of beds.size?part(false).figures:[])if(beds.has(f.id))layIn(f.id,f.lying,!f.busy);
  const heads=part('faces').faces.map(f=>{const bed=down.get(f.id);if(bed){const [u,v]=[(f.x-f.at)*bed.k,f.y*bed.k],x=bed.x+u*Math.cos(bed.turn)-v*Math.sin(bed.turn);return {id:f.id,x,y:bed.y+u*Math.sin(bed.turn)+v*Math.cos(bed.turn),size:f.size*bed.k,at:x,foot:bed.base};}const p=personAt(f.id,f.at);return {id:f.id,x:p.x+(f.x-f.at)*p.k,y:p.y+f.y*p.k,size:f.size*p.k,at:p.x,foot:p.y};});
  if(checking==='faces')return {view:camera,faces:heads};
  const {figures,things,crowd}=part(false),layers=[],places=new Map(figures.map(f=>[f.id,personAt(f.id,f.x)])),put=(base,x,y,k,content,order=0)=>layers.push({base,order,x,y,k,content}),raw=nodes=>nodes.map((node,key)=>jsx('node',{key,node})),lit=content=>jsx(ArtworkTreatmentContext.Provider,{value:look},content);
  const shadow=(wide,high=.2)=>jsx(Oval,{x:0,y:.02,rx:wide,ry:high,c:'#15101c',opacity:.24,z:-.4});
  const still=(key,make)=>{const nodes=stillOf(view,look,key,make);return ()=>raw(nodes);};
  put(1e4,0,0,1,still('room',()=>jsx(Room,{view})));
  // Weather is behind the hills and trees when it is in the sky, and outside the window when somebody is in a room.
  const weather=effectFor(stage.effect,designs),sky=!view.walls.length,fallen=item=>!weather||!outsideOnly.includes(weather.kind)?[]:(item.outlooks??[]).flatMap(o=>{
    const [x1,y1,x2,y2]=o.box,area=sky?{x:frame.x,y:frame.y,width:w/camera.zoom,height:h/camera.zoom}:{x:(x1+x2)/2,y:(y1+y2)/2,width:x2-x1,height:y2-y1};
    const seen=softened(effectNodes(sky?weather:{...weather,size:weather.size*2},t,{...area,sky:0}).filter(n=>sky||within(n,o.box,o.pane))),up=n=>n.z<2;
    return [{at:o.sky,nodes:seen.filter(up)},...(sky?[]:[{at:o.to,nodes:seen.filter(n=>!up(n))}])].filter(q=>q.nodes.length);
  });
  view.items.forEach((item,i)=>{
    const base=item.on==='floor'?item.base:item.on==='ceiling'?999:1e3,cuts=fallen(item);let from=0;
    [...cuts,{at:item.shapes.length}].forEach(({at,nodes},n)=>{
      const start=from;from=at;
      if(at>start)put(base,0,0,1,still([i,start,at].join(),()=>jsx(Props,{models:[{id:item.id,shapes:item.shapes.slice(start,at)}],props:[{model:item.id,x:0,y:0,scale:1}]})),2-i*.01-n*1e-3);
      if(nodes)put(base,0,0,1,()=>raw(nodes.map((o,k)=>({...o,z:k*1e-4}))),2-i*.01-n*1e-3-5e-4);
    });
  });
  const alone=new Map();
  for(const f of figures){
    if(beds.has(f.id)){const p=inBed(f.id,f.nodes);alone.set(f.id,p);put(p.base,p.x,p.y,p.k,p.content,1);const {head,feet,top,cover,stripe}=beds.get(f.id);put(p.base-.01,0,0,1,()=>lit(jsx(Blanket,{head,feet,top,size:beds.get(f.id).k*sizeOf(f.id),pull:p.pull,snug:p.snug,drop:.95,color:cover,stripe})),1);continue;}
    const p=personAt(f.id,f.x),content=()=>[!riding.has(f.id)&&shadow(f.wide?2.3:.95),raw(f.nodes())];alone.set(f.id,{...p,content});
    // On a sofa of the place somebody sits in front of its back, not of the floor before it.
    put(p.y,p.x,p.y,p.k,content);
  }
  const shown=stage.props??[],doer=thing=>{const model=shown[Number(thing.id.slice(4))]?.model;return (stage.actions??[]).find(a=>a.object===model)?.subject;},top=view.items.filter(i=>i.top).sort((a,b)=>a.base-b.base)[0];
  const lies=things.filter(q=>/^prop\d+$/.test(q.id)&&!q.holder&&q.bottom>.5&&!q.handled&&!at[q.model]),worked=things.some(q=>/^prop\d+$/.test(q.id)&&q.handled&&q.bottom>.5);
  for(const q of things){
    const beside=(id,base)=>{if(beds.has(id)){const p=inBed(id,q.nodes);put(p.base-.02,p.x,p.y,p.k,p.content,1);return;}const s=stands.get(id),p=s?standAt({...s,from:s.from},view,depths,id,q.x,t):personAt(id,q.x);put(p.y+base,p.x,p.y,p.k,()=>raw(q.nodes()),1);};
    if(riding.has(q.id)){const p=personAt(q.id,q.x);places.set(q.id,p);put(p.y+.02,p.x,p.y,p.k,()=>[shadow(2.4,.3),raw(q.nodes())]);continue;}
    // The app's own table is needed only where hands work on it; the room has its furniture already.
    if(q.id.startsWith('table')){const who=worked&&things.map(doer).find(Boolean);if(who)beside(who,-.02);continue;}
    if(q.holder){beside(q.holder,-.03);continue;}
    const model=shown[Number(q.id.slice(4))]?.model??q.model,stood=(x,y)=>{if(!places.has(model))places.set(model,{x,y});};
    if(at[model]){const p=at[model],k=sizeAt(view,p.y);stood(p.x,p.y);put(p.y,p.x,p.y-(q.bottom>.5?q.bottom*k:0),k,()=>raw(q.nodes()),1);continue;}
    if(q.handled&&doer(q)){beside(doer(q),-.03);continue;}
    if(q.sitters?.length){beside(q.sitters[0],.02);continue;}
    if(q.bottom>.5&&top){
      const n=lies.indexOf(q),k=sizeAt(view,top.base),[lo,hi,y]=top.top;stood(lo+(hi-lo)*(n+.5)/lies.length,y);put(top.base,lo+(hi-lo)*(n+.5)/lies.length,y-q.bottom*k,k,()=>raw(q.nodes()),1.99);continue;
    }
    const p=ground(q.x,q.depth);stood(p.x,p.y);put(p.y,p.x,p.y,p.k,()=>raw(q.nodes()),1);
  }
  // Rain and fog lie over the place, behind the people.
  if(sky&&['rain','storm','fog'].includes(weather?.kind))put(Math.max(-9,...figures.map(f=>personAt(f.id,f.x).y))+.01,frame.x,Math.max(...view.floor.map(p=>p[1])),w/camera.zoom/13,()=>jsx(CinemaAir,{time:stage.time,effect:weather.kind==='fog'?'fog':'rain',t:stage.life==='still'?0:t}));
  if(crowd&&(stage.crowd?.count>0||!view.walls.length)){const y=Math.max(...view.floor.map(p=>p[1])),k=sizeAt(view,y);put(y,0,y,k,()=>raw(crowd.nodes()),1);}
  layers.sort((a,b)=>b.base-a.base||b.order-a.order);
  // shortcut: a figure is up to 3 deep, so 60 layers keep apart; beyond that neighbours may mix. Draw layer by layer if a shot ever needs more.
  const step=Math.min(3,186/layers.length),{nodes}=resolve(layers.map((l,i)=>jsx('group',{key:i,position:[l.x,l.y,-95+i*step],scale:l.k},l.content())).concat(jsx('group',{key:'marks',position:[0,0,93]},comicElements(stage.comic,heads,t,style))));
  const wind=['rain','storm','wind','snow','leaves'].includes(stage.effect)?1:0;
  return {view:{...camera,background:look.color(view.ceiling.color)},nodes:ambientNodes(nodes,t,{life:stage.life,wind,seed:heads.length},{x:0,y:0}),stands:[...places].map(([id,{x,y}])=>({id,x,y})),
    ...(checking?{faces:heads.flatMap(f=>{const p=alone.get(f.id);return p?[{...f,face:1,nodes:()=>resolve(jsx('group',{position:[p.x,p.y,0],scale:p.k},p.content())).nodes}]:[];})}:{})};
}
