/** Actions between two characters. Works on the finished poses, because each needs to know where the other is. The steps they take to each other are in natural.mjs. */
import {clamp,ease,mix} from './motion.mjs';
import {bodyPoint,standard,worldPoint} from './rig.mjs';

const together=new Set(['give','hug','holdhands','push','look']);

/** `passing` gets, for a thing going from hand to hand, who else has a hand on it and how much of it is theirs. */
export function interact(poses,actions,t,holders,passing={}){
  const out=poses.map(pose=>({...pose})),find=id=>out.find(p=>p.actor.id===id);
  for(const action of actions.filter(a=>together.has(a.kind)).sort((a,b)=>a.start-b.start)){
    const one=find(action.subject),otherId=action.kind==='look'?action.at:action.with,other=find(otherId);
    if(!one||!other)throw new Error(`${action.kind}: there is no character "${one?otherId:action.subject}" in this shot.`);
    if(t<action.start)continue;
    const p=clamp((t-action.start)/action.duration),active=t<action.start+action.duration,toward=Math.sign(other.x-one.x)||1;
    if(action.kind==='look'){
      if(!active)continue;
      // Somebody in bed looks up without turning round: that would swap their head and feet.
      if(!(one.lying>0))one.face=mix(one.face,toward,ease((t-action.start)/.3));continue;
    }
    if(action.kind==='give'&&action.object){
      holders[action.object]=p<.5?action.subject:otherId;
      const k=.5*(p<.5?ease((p-.38)/.12):1-ease((p-.5)/.12));if(k>0)passing[action.object]={with:p<.5?otherId:action.subject,k};
    }
    if(!active)continue;
    const weight=ease(p/.3)*ease((1-p)/.3),close=ease(p/(action.kind==='push'?.4:.3))*(action.kind==='push'?1:ease((1-p)/.25));
    // Whoever lies down stays as they lie; a visitor looks at their face.
    const flat=[one,other].find(q=>q.lying>.5&&!q.actor.head);
    if(flat){const visitor=flat===one?other:one;visitor.face=mix(visitor.face,visitor.actor.hand?Math.sign(visitor.actor.hand[0]):flat.face<0?1:-1,close);}
    // A hug is seen from the front: turned to each other the big heads meet like a kiss, and one face hides the other.
    else if(action.kind==='hug'&&action.close&&!one.actor.seat&&!other.actor.seat){one.face=mix(one.face,0,close);other.face=mix(other.face,0,close);}
    else{one.face=mix(one.face,toward,close);other.face=mix(other.face,-toward,close);}
    const middle=(one.x+other.x)/2,height={hug:2.2,holdhands:1.6,give:2,push:2.2}[action.kind]+(['holdhands','give'].includes(action.kind)?(one.body?.meet??0)*(action.object?.2:1):0);
    const aim=(pose,x,both)=>{pose.reach={x:(x-pose.x)/pose.actor.scale,y:height,weight,both}};
    // Hands that meet do so at one height, also those of a grown-up and a child.
    const level=pose=>{pose.reach.y=(height*(one.actor.scale+other.actor.scale)/2-(pose.actor.y??0))/pose.actor.scale;};
    if(action.kind==='hug'){aim(one,other.x+toward*.5,true);aim(other,one.x-toward*.5,true)}
    else if(action.kind==='push')aim(one,other.x-toward*.5,true);
    else{
      aim(one,middle,false);aim(other,middle,false);level(one);level(other);
      // The body of somebody lying is turned, so the place where the hands meet is over their chest, and each finds it from their own shoulder.
      if(flat){const side=flat.face<0?-1:1,{hip,shoulder}=flat.body??standard,near=!!flat.actor.ownBed,spot=worldPoint(flat,near?[-side*.5,hip+.7*(shoulder-hip)]:[side*.8,hip+.45*(shoulder-hip)]);
        // In a drawn room the visitor is on this side of the bed, so it is the near hand; and the two stand on different ground, so `hand` says where the hands meet for each.
        for(const pose of [one,other]){[pose.reach.x,pose.reach.y]=bodyPoint(pose,pose.actor.hand?[pose.x+pose.actor.hand[0],pose.actor.hand[1]]:spot);if(pose===flat){pose.reach.side=near?-side:side;pose.reach.with=(flat===one?other:one).actor.id;}}}
      one.reach[action.kind==='give'?'passes':'joins']=other.reach[action.kind==='give'?'passes':'joins']=true;if(action.kind==='give'&&action.object)one.reach.object=other.reach.object=action.object;}
  }
  return {poses:out,holders};
}
