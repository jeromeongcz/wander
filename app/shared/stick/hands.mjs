/** Hands on things: take, put down, open, write, and the work people do with them. They need to know where the thing lies, so they work on finished poses. */
import {clamp,ease,mix} from './motion.mjs';
import {boxOf} from './dressing.mjs';
import {bite,gripOf,phase} from './grips.mjs';
import {standard} from './rig.mjs';

/** These may also be done on a part of the drawn place, such as a door or a table, and then name no thing. */
export const workKinds=['eat','drink','stir','wipe','sweep','fix','tap','wear','reach'];
export const handKinds=['pickup','putdown','open','write',...workKinds];
const tools={write:'pen',stir:'spoon',wipe:'cloth',sweep:'broom'};
/** `lying` are the props where they rest, in the shot's own order, who holds them at first, and the edge of the table in front. Sets who holds what in `holders`: null once it is put down.
 * `rests` gets how much of a held thing is still where it lies (1) instead of in the hand (0), so nothing jumps from one to the other. */
export function handle(poses,actions,t,lying,models,holders,rests={}){
  const out=poses.map(p=>({...p}));
  for(const action of actions.filter(a=>handKinds.includes(a.kind)).sort((a,b)=>a.start-b.start)){
    const pose=out.find(p=>p.actor.id===action.subject),at=lying.asked.indexOf(action.object),prop=lying.props[at],model=models.find(m=>m.id===prop?.model),{kind,object}=action,work=workKinds.includes(kind);
    if(!pose||!model&&!work||t<action.start)continue;
    const p=clamp((t-action.start)/action.duration),size=pose.actor.scale,ground=pose.actor.y??0,ahead=pose.face<0?-1:1;
    // Whoever already holds the thing works on it in the hand.
    const by=holders[object]!==undefined?holders[object]:lying.held?.[at],held=work&&!!model&&by===action.subject;
    // What is already in somebody's hands is not taken from the table a second time.
    // `rests` only makes up for what an arm cannot reach: the hand itself is at the thing by then.
    const use=['pickup','putdown','drink'].includes(kind)&&model?phase(kind,p,held):null;
    if(kind==='pickup'&&use?.held&&!by){holders[object]=action.subject;rests[object]=1-ease((p-.52)/.3);}
    if(kind==='putdown'){if(!use.held)holders[object]=null;rests[object]=ease((p-.2)/.26);}
    if(kind==='drink'&&model&&!held){holders[object]=use.held?action.subject:null;rests[object]=Math.max(1-ease((p-.24)/.12),ease((p-.72)/.12));}
    if(kind==='wear'&&model){if(!held&&p>=.3){holders[object]=action.subject;rests[object]=1-ease((p-.3)/.1);}pose.wears={...pose.wears,[object]:ease((p-.45)/.25)};}
    if(t>=action.start+action.duration)continue;
    const body=pose.body??standard,tall=['eat','drink'].includes(kind)?body.shoulder/standard.shoulder:1;
    let x=pose.x+ahead*(kind==='tap'?.95:.6)*size,y=ground+(kind==='tap'?2:kind==='wipe'?1.3:kind==='sweep'?1.25:1.62)*size*tall,half=.2*size;
    if(!held&&!model&&kind!=='tap'&&kind!=='sweep'&&lying.counter)y=lying.counter+.12;
    // The table of the room itself: the cloth goes over the part of its top that this arm reaches.
    const top=kind==='wipe'&&!model&&pose.actor.wipes;
    if(top){const to=Math.sign((top.lo+top.hi)/2-pose.x)||1;y=ground+top.y;x=clamp(pose.x+to*1.1*size,top.lo+.1*size,top.hi-.1*size);
      // Past .75 the body turns sideways to it; the cloth stays on one side of that, so nobody turns back and forth.
      half=Math.min(.3*size,Math.abs(Math.abs(x-pose.x)-.78*size));}
    if(model&&!held){
      const boxes=model.shapes.map(boxOf),[x1,y1,x2,y2]=[0,1,2,3].map(i=>Math[i<2?'min':'max'](...boxes.map(b=>b[i]))),part={write:.45,stir:.9,wipe:.8,tap:.9,eat:.75}[kind]??.6;
      x=prop.x+(x1+x2)/2*prop.scale;y=prop.y+(y1+(y2-y1)*part)*prop.scale*(prop.flat??1);half=(x2-x1)*prop.scale/2;
    }
    const edge=work?Math.min(.3,.5/action.duration):.3,near=use?Math.max(use.near,use.up):ease(p/edge)*ease((1-p)/edge),toward=Math.sign(x-pose.x)||1;
    pose.face=mix(pose.face,toward,use&&held?0:near);
    // Things are held in the right hand, so that is the one that takes and leaves them; what is wide takes both. A phone for a call has its own hand.
    const reach={weight:near,side:pose.phone?object===pose.phone.object?pose.phone.side:-pose.phone.side:1},say=v=>{pose.gesture={...pose.gesture,talk:Math.max(pose.gesture.talk,v)};};
    const lips=(to,k)=>{if(!(pose.gesture.talk>.1&&!pose.gesture.hush)&&k>0)pose.gesture={...pose.gesture,mouth:{a:'rest',b:to,p:k}};};
    if(use&&kind!=='drink')reach.weight=use.near;
    if(kind==='open')Object.assign(reach,{both:true,side:undefined,spread:half/size*(.4+.6*ease((p-.3)/.4))});
    else if(kind==='write'){x+=near*.13*Math.sin(t*5);y+=near*.045*Math.sin(t*17);}
    else if(kind==='eat'){
      // A plate or bowl stays where it is, on the table or in one hand; the other brings one little bite after another. Something small is itself brought to the mouth.
      const q=p*Math.max(1,Math.round(action.duration/2.4))%1,b=bite(q),grip=model&&gripOf(model,prop.scale/size),whole=held&&!grip.both&&grip.kind!=='under',side=pose.phone?-pose.phone.side:held?-(handOf(actions,action.subject,object,t,out)):1;
      if(whole){pose.use={[object]:{up:near*b.up,tilt:0,food:true}};reach.object=object;}
      else{
        const color=model?.shapes.findLast(s=>!s.glow&&s.type!=='line')?.color??'#e0a458',[x1,,x2,y2]=grip?.box??[-.1,0,.1,0];
        pose.eat={side,near,up:b.up,loaded:b.loaded,spoon:!!grip&&grip.kind!=='pinch'&&grip.kind!=='around',color,from:held?at:undefined,food:held?[(x1+x2)/2-side*(x2-x1)*.08,y2*.75]:grip?[(prop.x-pose.x)/size+(x1+x2)/2-side*(x2-x1)*.08,(prop.y-ground)/size+y2*.75]:[(x-pose.x)/size,(y-ground)/size]};
        if(b.loaded)pose.bite=color;pose.toolSide=side;
      }
      reach.head={k:b.up};lips('A',near*b.open);
      if(b.chew)lips('L',near*b.chew*.5*Math.abs(Math.sin(t*9)));
    }else if(kind==='drink'){
      reach.weight=use?.near??0;reach.head={k:use?.up??0};pose.tip=use?.tilt??0;lips('O',.7*(use?.tilt??0));
      if(use)pose.use={[object]:use};else{const q=phase('drink',p);reach.weight=0;pose.eat={side:1,near,up:q.up,loaded:false,color:null,food:[(x-pose.x)/size,(y-ground)/size]};}
    }
    else if(kind==='wear')Object.assign(reach,{both:true,side:undefined,spread:Math.min(.45,half/size),head:{k:ease((p-.35)/.25),y:.35*(pose.headSize??1),spread:.85*(pose.headSize??1)}});
    else if(kind==='stir'){const r=Math.min(.24*size,half*.5);x+=r*Math.cos(t*5);y+=.18*size+r*.4*Math.sin(t*5);}
    else if(kind==='wipe')x+=near*(top?half:.5*size)*Math.sin(t*4.5);
    else if(kind==='sweep'){Object.assign(reach,{both:true,side:undefined,spread:.08});x+=near*.28*Math.sin(t*3.5);}
    else if(kind==='fix')Object.assign(reach,{both:true,side:undefined,spread:Math.min(.24,half/size*.6)+.05*Math.sin(t*6)}),y+=.06*size*Math.sin(t*9);
    else if(kind==='tap'){const beat=Math.max(0,Math.sin(t*9));if(held){reach.side*=-1;reach.onHand=true;}else if(model)y+=.22*size*beat;else x-=ahead*.22*size*beat;}
    // Bent knees and a bent back bring the hands down to what lies low: as far as the arms of this body need it.
    // Behind a table a deep bend would only hide the face.
    const up=(y-ground)/size,short=body.palm===undefined?0:body.shoulder-Math.sqrt(Math.max(.1,((body.arm[0]+body.arm[1]+body.palm)*.95)**2-Math.max(0,Math.abs(x-pose.x)/size-.3)**2))-up;
    pose.stoop=Math.max(pose.stoop??0,(use?.near??near)*(1-(reach.head?.k??0))*(1-.8*(pose.kneeling??0))*(held&&!use?.near?0:body.palm===undefined?clamp((1.15-up)/.85)*(lying.counter?.25:1):clamp(short/(.42*body.hip+.3))));
    // The hands go to the thing itself, by its grip points, from where it lies.
    if(use){reach.object=object;reach.rest=[(prop.x-pose.x)/size,(prop.y-ground)/size];}
    pose.reach={...reach,x:(x-pose.x)/size,y:(y-ground)/size};
    if(near>.6&&tools[kind])pose.tool=tools[kind];
    if(pose.phone)pose.toolSide=reach.side;
  }
  return out;
}
/** Which hand has a thing: the one towards whoever it was given by or is given to, else the right one. */
export function handOf(actions,id,object,t,people){
  const give=actions.filter(a=>a.kind==='give'&&a.object===object&&[a.subject,a.with].includes(id)).sort((a,b)=>Math.abs(a.start-t)-Math.abs(b.start-t))[0],x=who=>people.find(p=>p.actor.id===who)?.x;
  return give?Math.sign(x(give.subject===id?give.with:give.subject)-x(id))||1:1;
}
