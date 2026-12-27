/** Hands on things: take, put down, open, write, and the work people do with them. They need to know where the thing lies, so they work on finished poses. */
import {clamp,ease,mix} from './motion.mjs';
import {boxOf} from './dressing.mjs';

/** These may also be done on a part of the drawn place, such as a door or a table, and then name no thing. */
export const workKinds=['eat','drink','stir','wipe','fix','tap','wear','reach'];
export const handKinds=['pickup','putdown','open','write',...workKinds];
const tools={write:'pen',stir:'spoon',wipe:'cloth'};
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
    if(kind==='pickup'&&p>=.5&&!by){holders[object]=action.subject;rests[object]=1-ease((p-.5)/.24);}
    if(kind==='putdown'){if(p>=.5)holders[object]=null;rests[object]=ease((p-.27)/.23);}
    if(kind==='drink'&&model&&!held){holders[object]=p>=.25&&p<.85?action.subject:null;rests[object]=Math.max(1-ease((p-.25)/.08),ease((p-.77)/.08));}
    if(kind==='wear'&&model){if(!held&&p>=.3){holders[object]=action.subject;rests[object]=1-ease((p-.3)/.1);}pose.wears={...pose.wears,[object]:ease((p-.45)/.25)};}
    if(t>=action.start+action.duration)continue;
    let x=pose.x+ahead*(kind==='tap'?.95:.6)*size,y=ground+(kind==='tap'?2:kind==='wipe'?1.3:1.62)*size,half=.2*size;
    if(!held&&!model&&kind!=='tap'&&lying.counter)y=lying.counter+.12;
    if(model&&!held){
      const boxes=model.shapes.map(boxOf),[x1,y1,x2,y2]=[0,1,2,3].map(i=>Math[i<2?'min':'max'](...boxes.map(b=>b[i]))),part={write:.45,stir:.9,wipe:.8,tap:.9,eat:.75}[kind]??.6;
      x=prop.x+(x1+x2)/2*prop.scale;y=prop.y+(y1+(y2-y1)*part)*prop.scale*(prop.flat??1);half=(x2-x1)*prop.scale/2;
    }
    const edge=work?Math.min(.3,.5/action.duration):.3,near=ease(p/edge)*ease((1-p)/edge),toward=Math.sign(x-pose.x)||1;
    pose.face=mix(pose.face,toward,near);
    // Things are held in the right hand, so that is the one that takes and leaves them; what is wide takes both. A phone for a call has its own hand.
    const reach={weight:near,side:pose.phone?object===pose.phone.object?pose.phone.side:-pose.phone.side:1},say=v=>{pose.gesture={...pose.gesture,talk:Math.max(pose.gesture.talk,v)};};
    if(lying.wide?.[at]&&['pickup','putdown'].includes(kind))Object.assign(reach,{both:true,side:undefined,spread:Math.min(.6,half/size)});
    else if(kind==='open')Object.assign(reach,{both:true,side:undefined,spread:half/size*(.4+.6*ease((p-.3)/.4))});
    else if(kind==='write'){x+=near*.13*Math.sin(t*5);y+=near*.045*Math.sin(t*17);}
    else if(kind==='eat'){
      // Every bite goes from the food to the mouth, and is chewed.
      const q=p*Math.max(1,Math.round(action.duration/1.6))%1,k=ease((q-.28)/.22)*ease((.95-q)/.2);
      reach.head={k,x:.2,y:-.5*(pose.headSize??1)};if(!held&&q>.22&&q<.66)pose.bite=model?.shapes.at(-1).color??'#e0a458';
      say(near*.45*ease((q-.6)/.08)*ease((1-q)/.05)*Math.abs(Math.sin(t*10)));
    }else if(kind==='drink'){const k=ease((p-.3)/.15)*ease((.8-p)/.15);reach.head={k,x:.3,y:-.5*(pose.headSize??1)};pose.tilt=.5*k;}
    else if(kind==='wear')Object.assign(reach,{both:true,side:undefined,spread:Math.min(.45,half/size),head:{k:ease((p-.35)/.25),y:.35*(pose.headSize??1),spread:.85*(pose.headSize??1)}});
    else if(kind==='stir'){const r=Math.min(.24*size,half*.5);x+=r*Math.cos(t*5);y+=.18*size+r*.4*Math.sin(t*5);}
    else if(kind==='wipe')x+=near*.5*size*Math.sin(t*4.5);
    else if(kind==='fix')Object.assign(reach,{both:true,side:undefined,spread:Math.min(.24,half/size*.6)+.05*Math.sin(t*6)}),y+=.06*size*Math.sin(t*9);
    else if(kind==='tap'){const beat=Math.max(0,Math.sin(t*9));if(held){reach.side*=-1;reach.onHand=true;}else if(model)y+=.22*size*beat;else x-=ahead*.22*size*beat;}
    // Bent knees and a bent back bring the hands down to what lies low.
    // Behind a table a deep bend would only hide the face.
    pose.stoop=Math.max(pose.stoop??0,near*(1-(reach.head?.k??0))*(1-.8*(pose.kneeling??0))*clamp((1.15-(y-ground)/size)/.85)*(lying.counter?.25:1));
    pose.reach={...reach,x:(x-pose.x)/size,y:(y-ground)/size};
    if(near>.6&&tools[kind])pose.tool=tools[kind];
    if(pose.phone)pose.toolSide=reach.side;
  }
  return out;
}
