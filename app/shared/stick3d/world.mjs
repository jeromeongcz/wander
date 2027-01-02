/** Turns a shot's stage into what the 3D world draws: one flat cut-out per character, in the shot's character style, standing at its depth. */
import {partOf} from '../stick/paint.mjs';
import {buildStage} from '../stick/build.mjs';
import {naturalMoves,typesOf} from '../stick/natural.mjs';
import {layout3d,depthAt,WORLD_SCALE} from './layout.mjs';
import {mix} from '../stick/motion.mjs';

/** A figure's picture: a fixed window around one figure standing at x=0, 3.6 by 5.2 flat-stage units, feet 0.4 above the bottom. */
export const CUT={w:288,h:416,zoom:80,width:3.6,height:5.2,foot:.4,centerY:2.2};
/** The crowd behind the cast is one wide picture, 15 units across (it stands in x from -7 to 7). */
export const CROWD={width:15,height:3.8,foot:.2,centerY:1.7,depth:4};
/** Props and vehicles are flat pictures too: a 8 by 5 unit window around where they stand. */
export const THING={width:8,height:5,foot:.4,centerY:2.1};
/** Accepted at the Task 1 gate: a figure's pose is redrawn this many times a second (animation on twos), staggered across frames. Its place still moves every frame. */
export const FIGURE_FPS=15;

/** The cut-outs of one frame. `h` is the frame's pixel height: a picture needs only about as many pixels as it covers on screen. */
export function cutoutsFor(stick,seconds,time,h,{figureFps=FIGURE_FPS,solidFor=()=>null}={}){
  const {stage,designs,style}=stick,speech=stick.speech,layout=layout3d({...stage,actions:naturalMoves(stage,typesOf(designs),seconds)},{seconds});
  const live=buildStage(stage,designs,style,time,seconds,speech,16,9,true);
  const at=new Map(),moments=new Map(),n=live.figures.length;
  const posed=live.figures.map((f,i)=>{
    if(!figureFps)return f;
    const tf=Math.max(0,Math.floor(time*figureFps-i/n))/figureFps;
    if(!at.has(tf))at.set(tf,buildStage(stage,designs,style,tf,seconds,speech,16,9,true));moments.set(f.id,at.get(tf));
    return at.get(tf).figures[i];
  });
  // Whoever stands at a bed is behind it or in front of it, as in the flat drawing, also when they were planned at the same depth.
  const deep=id=>{const own=depthAt(layout,id,time),by=live.figures.find(f=>f.id===id)?.bedside;return by?by.front?Math.min(own,depthAt(layout,by.bed,time)-.3):Math.max(own,depthAt(layout,by.bed,time)+.3):own;};
  const q=Math.min(1,Math.max(.4,h/720)),S=WORLD_SCALE;
  // Somebody lying down, bending over or in bed is wider than a person standing; whoever jumps needs room above.
  const wide=f=>f.wide?THING.width/CUT.width:1,taller=f=>f.tall?1.2:1;
  const cutouts=live.figures.map((f,i)=>({
    id:f.id,position:[f.x*S,0,layout.streetZ-deep(f.id)],
    width:CUT.width*wide(posed[i])*S,height:CUT.height*taller(posed[i])*S,foot:CUT.foot*S,
    key:[style,Math.round(CUT.w*q*wide(posed[i])),taller(posed[i]),f.id,posed[i].key].join('|'),
    picture:{w:Math.round(CUT.w*q*wide(posed[i])),h:Math.round(CUT.h*q*taller(posed[i])),zoom:CUT.zoom*q,centerY:CUT.centerY+CUT.height*(taller(posed[i])-1)/2,nodes:posed[i].nodes},
  }));
  const things=[],held=new Map(layout.actors.map(a=>[a.id,a]));
  const solids=[],front=new Map();
  for(const [n,now] of (live.things??[]).entries()){
    // What is in a hand is drawn at the same moment as that hand, or it would run ahead of it.
    const then=now.holder&&moments.get(now.holder)?.things[n],thing=then?.holder===now.holder?{...then,x:now.x}:now;
    const solid=solidFor(thing.model)&&!thing.holder&&!thing.moving&&!thing.handled;
    if(solid){solids.push({id:thing.id,model:thing.model,x:thing.x*S,z:layout.streetZ-(thing.depth??.5)});continue;}
    const holder=thing.holder&&held.get(thing.holder),lies=thing.depth??((thing.rest?.front??thing.front)?-.4:.5),
      near=id=>deep(id)-.05,inHand=holder&&(thing.passing?mix(near(holder.id),near(thing.passing.with),thing.passing.k):near(holder.id)),planned=holder?mix(inHand,lies,Math.min(1,(thing.rest?.k??0)*4)):lies,
      // A seat stands behind whoever sits on it, or it would hide their legs like a table.
      depth=Math.max(planned,...(thing.sitters??[]).map(id=>depthAt(layout,id,seconds)+.1)),zoom=CUT.zoom*q*.6,
      // Whoever sits high on a vehicle is in its picture, with the head above it, and a long one is in it from end to end.
      tall=thing.aboard?THING.height*1.4:THING.height,long=Math.max(THING.width,(thing.half??0)*2),w=Math.round(long*zoom),hh=Math.round(tall*zoom);
    if(thing.holder)front.set(thing.holder,Math.max(front.get(thing.holder)??-Infinity,layout.streetZ-depth));
    things.push({id:thing.id,thing:thing.model,of:thing.holder,grip:thing.grip,staticPicture:thing.staticPicture,position:[thing.x*S,0,layout.streetZ-depth],width:long*S,height:tall*S,foot:THING.foot*S,
      ...(thing.grip?{grip:thing.grip,staticPicture:{key:[style,'static',thing.staticKey].join('|'),width:long*S,height:tall*S,foot:THING.foot*S,
        picture:{w,h:hh,zoom,centerY:THING.centerY+(tall-THING.height)/2,nodes:thing.staticNodes}}}:{}),
      key:[style,'thing',w,thing.key].join('|'),picture:{w,h:hh,zoom,centerY:THING.centerY+(tall-THING.height)/2,nodes:thing.nodes}});
  }
  // Fingers around a thing, or a spoon, once more in front of it.
  live.figures.forEach((f,i)=>{if(posed[i].grips){const c=cutouts[i],near=Math.max(layout.streetZ-deep(f.id)+.09,(front.get(f.id)??-Infinity)+.04);things.push({...c,id:f.id+':grip',of:f.id,key:c.key+'|grip',position:[c.position[0],c.position[1],near],picture:{...c.picture,nodes:()=>partOf(posed[i].nodes(),'grip')}});}});
  // A reaching hand can be in front of a table even when the character's
  // picture plane is behind it. Draw the reaching arms over the table.
  live.figures.forEach((f,i)=>{
    const contact=posed[i].worldContact;
    if(!contact||!Object.values(contact).some(q=>q.weight>0&&q.front!==false))return;
    const c=cutouts[i];
    things.push({...c,id:f.id+':contact',of:f.id,frontContact:true,key:c.key+'|contact',
      picture:{...c.picture,nodes:()=>['arms','grip'].flatMap(part=>partOf(posed[i].nodes(),part))}});
  });
  cutouts.unshift(...things);
  if(live.crowd){
    const tf=figureFps?Math.floor(time*figureFps)/figureFps:time,crowd=figureFps?buildStage(stage,designs,style,tf,seconds,speech,16,9,true).crowd:live.crowd;
    const zoom=CUT.zoom*q*.5;
    cutouts.unshift({
      id:'crowd',position:[0,0,layout.streetZ-CROWD.depth],width:CROWD.width*S,height:CROWD.height*S,foot:CROWD.foot*S,
      key:[style,'crowd',Math.round(CROWD.width*zoom),crowd.key].join('|'),
      picture:{w:Math.round(CROWD.width*zoom),h:Math.round(CROWD.height*zoom),zoom,centerY:CROWD.centerY,nodes:crowd.nodes},
    });
  }
  const figs=live.stands.map(f=>({id:f.id,x:f.x*S,z:layout.streetZ-deep(f.id)}));
  return {layout,cutouts,things:things.flatMap(t=>t.thing??[]),actors:figs,solids,handPoints:Object.fromEntries(posed.map(f=>[f.id,f.handPoints]))};
}

/** The most pixels one picture may have, and the sizes it grows in: a slow zoom then redraws a picture a few times, not on every frame. */
const MAX_PIXELS=6e6,SIZES=[1,1.25,1.5,1.75,2,2.5,3,3.5,4,4.7,5.4,6.2,7.1,8.2,9.5];
/** The same cut-outs with as many pixels as the camera shows of them, so a close person is drawn sharp and never stretched. One outside the frame keeps the small picture. */
export function sharpened(cutouts,{position:p,target,fov},w,h){
  const look=target.map((v,i)=>v-p[i]),length=Math.hypot(...look),[x,y,z]=look.map(v=>v/length),side=Math.hypot(x,z),half=Math.tan(fov*Math.PI/360);
  return cutouts.map(c=>{
    const dx=c.position[0]-p[0],dy=c.position[1]+c.height/2-c.foot-p[1],dz=c.position[2]-p[2],depth=dx*x+dy*y+dz*z;
    if(depth<=.1||Math.abs((dz*x-dx*z)/side)-c.width/2>half*w/h*depth)return c;
    const need=h/(2*half*depth)*c.height/c.picture.h,k=Math.min(SIZES.find(s=>s>=need*.9)??SIZES.at(-1),Math.sqrt(MAX_PIXELS/(c.picture.w*c.picture.h)));
    return k<=1?c:{...c,key:c.key+'|x'+k.toFixed(2),picture:{...c.picture,exact:true,w:Math.round(c.picture.w*k),h:Math.round(c.picture.h*k),zoom:c.picture.zoom*k}};
  });
}

/** What the 3D world cannot draw as asked or draws a simpler way, named so a shot can be fixed. Never throws. */
export function worldWarnings(stick,seconds,solidFor=()=>null){
  const layout=layout3d(stick.stage,{seconds}),out=[...layout.warnings];
  for(const p of stick.stage.props??[])if(!solidFor(p.model))out.push(`prop ${p.model} has no 3D model and is drawn flat`);
  for(const o of stick.stage.objects??[])if(!solidFor(o.model))out.push(`object ${o.id} has no 3D model and is drawn flat`);
  return out;
}
