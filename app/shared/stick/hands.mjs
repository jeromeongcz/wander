/** Hands on things: pick up, put down, open and write. They need to know where the thing lies, so they work on finished poses. */
import {clamp,ease,mix} from './motion.mjs';
import {boxOf} from './dressing.mjs';

export const handKinds=['pickup','putdown','open','write'];
const REACH=.8;
/** `lying` are the props where they rest, in the shot's own order. Sets who holds what in `holders`: null once it is put down. */
export function handle(poses,actions,t,lying,models,holders){
  const out=poses.map(p=>({...p}));
  for(const action of actions.filter(a=>handKinds.includes(a.kind)).sort((a,b)=>a.start-b.start)){
    const pose=out.find(p=>p.actor.id===action.subject),at=lying.asked.indexOf(action.object),prop=lying.props[at],model=models.find(m=>m.id===prop?.model);
    if(!pose||!model||t<action.start)continue;
    const p=clamp((t-action.start)/action.duration),{kind}=action,boxes=model.shapes.map(boxOf),size=pose.actor.scale;
    if(kind==='pickup'&&p>=.5)holders[action.object]=action.subject;
    if(kind==='putdown'&&p>=.5)holders[action.object]=null;
    if(t>=action.start+action.duration)continue;
    const [x1,y1,x2,y2]=[0,1,2,3].map(i=>Math[i<2?'min':'max'](...boxes.map(b=>b[i]))),x=prop.x+(x1+x2)/2*prop.scale,y=prop.y+(y1+(y2-y1)*(kind==='write'?.45:.6))*prop.scale;
    const near=ease(p/.3)*ease((1-p)/.3),toward=Math.sign(x-pose.x)||1,step=clamp(Math.abs(x-pose.x)-REACH*size,0,1.8);
    pose.x+=toward*step*near;pose.face=mix(pose.face,toward,near);
    const pen=kind==='write'&&near>.6,wiggle=kind==='write'?near:0;
    // Things are always held in the right hand, so that is the one that takes and leaves them.
    pose.reach={x:(x+wiggle*.13*Math.sin(t*5)-pose.x)/size,y:(y+wiggle*.045*Math.sin(t*17)-(pose.actor.y??0))/size,weight:near,both:kind==='open',spread:kind==='open'?(x2-x1)*prop.scale/2/size*(.4+.6*ease((p-.3)/.4)):0,...(kind==='open'?{}:{side:1})};
    if(pen)pose.pen=true;
  }
  return out;
}
