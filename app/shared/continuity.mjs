/** The facts that carry from one shot to the next: who holds what and where people stand. Worked out here, so nothing has to be taken on trust. */
const HANDS=new Set(['pickup','putdown','give']);

/** What a shot leaves behind: each held thing as "holder|thing", the things left lying, and where each person ends up. */
export function endOfShot(stage={}){
  const held=new Set((stage.props??[]).filter(p=>p.holder).map(p=>p.holder+'|'+p.model)),at=new Map((stage.actors??[]).map(a=>[a.id,a.x]));
  const down=new Set((stage.props??[]).filter(p=>!p.holder).map(p=>p.model));
  for(const a of [...(stage.actions??[])].sort((p,q)=>p.start-q.start)){
    if(a.kind==='walk'||a.kind==='run'||a.kind==='jump'){if(Number.isFinite(a.targetX))at.set(a.subject,a.targetX);}
    else if(HANDS.has(a.kind)&&a.object){
      if(a.kind==='pickup'){held.add(a.subject+'|'+a.object);down.delete(a.object);}
      else{held.delete(a.subject+'|'+a.object);if(a.kind==='give'&&a.with)held.add(a.with+'|'+a.object);else if(a.kind==='putdown')down.add(a.object);}
    }
  }
  return {held,down,at};
}

/**
 * What does not follow from the shot before, in plain words, as `{shotId,text}`. `shots` are the story's in order, each with its
 * `sceneId` and `stage`; only shots of one scene follow each other. `name` gives the name of a person or thing.
 */
export function continuityProblems(shots,name=id=>id){
  const out=[];
  shots.forEach((shot,i)=>{
    const stage=shot.stage;if(!stage)return;
    const say=text=>out.push({shotId:shot.id,text}),actors=stage.actors??[],here=new Set([...actors.map(a=>a.id),...(stage.objects??[]).map(o=>o.id)]),actions=stage.actions??[];
    for(const id of new Set(actions.map(a=>a.subject)))if(!here.has(id))say(`${name(id)} does something but is not in the shot.`);
    const prev=shots[i-1];if(!prev?.stage||prev.sceneId!==shot.sceneId)return;
    const before=endOfShot(prev.stage),props=stage.props??[],lying=new Set((prev.stage.props??[]).filter(p=>!p.holder).map(p=>p.model));
    const did=(kinds,who,thing)=>actions.some(a=>a.object===thing&&kinds.includes(a.kind)&&(a.subject===who||a.with===who));
    for(const key of before.held){
      const [who,thing]=key.split('|');
      if(!here.has(who)||props.some(p=>p.holder===who&&p.model===thing)||did(['putdown','give'],who,thing))continue;
      say(props.some(p=>p.model===thing)?`${name(thing)} left ${name(who)}’s hand without being put down or passed on.`:`${name(thing)} was in ${name(who)}’s hand and is gone.`);
    }
    for(const p of props){
      if(!p.holder||before.held.has(p.holder+'|'+p.model)||did(['pickup','give'],p.holder,p.model))continue;
      // Only a thing seen lying there, or in someone else's hand, was somewhere else a moment ago.
      if(lying.has(p.model)||[...before.held].some(k=>k.endsWith('|'+p.model)))say(`${name(p.model)} is already in ${name(p.holder)}’s hand, though nobody picked it up.`);
    }
    for(const thing of before.down)if(!props.some(p=>p.model===thing))say(`${name(thing)} was lying there in the shot before and is gone.`);
    for(const thing of new Set(props.filter(p=>!p.holder).map(p=>p.model))){
      if(!before.down.has(thing)&&![...before.held].some(k=>k.endsWith('|'+thing)))say(`${name(thing)} is lying there, but was not in the shot before.`);
    }
    for(const a of actors){const was=before.at.get(a.id);if(was!==undefined&&Math.abs(a.x-was)>4)say(`${name(a.id)} jumps across the picture: they ended the shot before at the other side.`);}
  });
  return out;
}
