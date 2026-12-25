/** Actions between two characters. Works on the finished poses, because each needs to know where the other is. The steps they take to each other are in natural.mjs. */
import {clamp,ease,mix} from './motion.mjs';

const together=new Set(['give','hug','holdhands','push','look']);

export function interact(poses,actions,t,holders){
  const out=poses.map(pose=>({...pose})),find=id=>out.find(p=>p.actor.id===id);
  for(const action of actions.filter(a=>together.has(a.kind)).sort((a,b)=>a.start-b.start)){
    const one=find(action.subject),otherId=action.kind==='look'?action.at:action.with,other=find(otherId);
    if(!one||!other)throw new Error(`${action.kind}: there is no character "${one?otherId:action.subject}" in this shot.`);
    if(action.kind!=='look'&&Math.abs(one.actor.x-other.actor.x)>7)throw new Error(`${action.kind}: ${action.subject} and ${otherId} are too far apart.`);
    if(t<action.start)continue;
    const p=clamp((t-action.start)/action.duration),active=t<action.start+action.duration,toward=Math.sign(other.x-one.x)||1;
    if(action.kind==='look'){
      if(!active)continue;
      one.face=mix(one.face,toward,ease((t-action.start)/.3));continue;
    }
    if(action.kind==='give'&&action.object)holders[action.object]=p<.5?action.subject:otherId;
    if(!active)continue;
    const weight=ease(p/.3)*ease((1-p)/.3),close=ease(p/(action.kind==='push'?.4:.3))*(action.kind==='push'?1:ease((1-p)/.25));
    one.face=mix(one.face,toward,close);other.face=mix(other.face,-toward,close);
    const middle=(one.x+other.x)/2,height={hug:2.2,holdhands:1.6,give:2,push:2.2}[action.kind];
    const aim=(pose,x,both)=>{pose.reach={x:(x-pose.x)/pose.actor.scale,y:height,weight,both}};
    if(action.kind==='hug'){aim(one,other.x+toward*.5,true);aim(other,one.x-toward*.5,true)}
    else if(action.kind==='push')aim(one,other.x-toward*.5,true);
    else{aim(one,middle,false);aim(other,middle,false);if(action.kind==='give')one.reach.passes=other.reach.passes=true;}
  }
  return {poses:out,holders};
}
