/** The facts that carry from one shot to the next: who holds what and where people stand. Worked out here, so nothing has to be taken on trust. */
const HANDS=new Set(['pickup','putdown','give']);
const keyOf=p=>p.instance??p.model;

/** What a shot leaves behind: each held thing as "holder|thing", the things left lying, and where each person ends up. */
export function endOfShot(stage={}){
  const held=new Set((stage.props??[]).filter(p=>p.holder).map(p=>p.holder+'|'+keyOf(p))),at=new Map((stage.actors??[]).map(a=>[a.id,a.x]));
  const depth=new Map((stage.actors??[]).map(a=>[a.id,a.depth??0]));
  const down=new Set((stage.props??[]).filter(p=>!p.holder).map(keyOf));
  for(const a of [...(stage.actions??[])].sort((p,q)=>(p.start+(p.duration??0))-(q.start+(q.duration??0)))){
    if(a.kind==='walk'||a.kind==='run'||a.kind==='jump'){if(Number.isFinite(a.targetX))at.set(a.subject,a.targetX);if(Number.isFinite(a.targetDepth))depth.set(a.subject,a.targetDepth);}
    else if(HANDS.has(a.kind)&&a.object){
      if(a.kind==='pickup'){held.add(a.subject+'|'+a.object);down.delete(a.object);}
      else{held.delete(a.subject+'|'+a.object);if(a.kind==='give'&&a.with)held.add(a.with+'|'+a.object);else if(a.kind==='putdown')down.add(a.object);}
    }
  }
  return {held,down,at,depth};
}

/**
 * What does not follow from the shot before, in plain words, as `{shotId,text}`. `shots` are the story's in order, each with its
 * `sceneId` and `stage`; only shots of one scene follow each other. `name` gives the name of a person or thing.
 */
export function continuityProblems(shots,name=id=>id){
  const out=[];
  shots.forEach((shot,i)=>{
    const stage=shot.stage;if(!stage)return;
    const say=(text,blocking=false)=>out.push({shotId:shot.id,text,...(blocking?{blocking}: {})}),actors=stage.actors??[],here=new Set([...actors.map(a=>a.id),...(stage.objects??[]).map(o=>o.id)]),actions=stage.actions??[];
    for(const id of new Set(actions.map(a=>a.subject)))if(!here.has(id))say(`${name(id)} does something but is not in the shot.`);
    let prev=shots[i-1];
    if(!prev?.stage)return;
    // A memory is a separate moment. Props and positions need not match the
    // present across that boundary. Continuity still applies inside the memory.
    if((stage.memory??'')!==(prev.stage.memory??'')){
      if(stage.memory)return;
      prev=shots.slice(0,i-1).findLast(q=>q.stage&&!q.stage.memory&&q.sceneId===shot.sceneId);
      if(!prev?.stage)return;
    }
    const samePlace=stage.place&&stage.place===prev.stage.place&&stage.time===prev.stage.time&&(stage.transition??'Cut')==='Cut';
    if(prev.sceneId!==shot.sceneId&&!samePlace)return;
    const before=endOfShot(prev.stage),props=stage.props??[];
    const names=new Map([...(prev.stage.props??[]),...props].map(p=>[keyOf(p),p.model]));
    const known=new Set([...(prev.stage.props??[]),...props].filter(p=>p.instance).map(keyOf));
    const label=key=>name(names.get(key)??key);
    const cropped=['close','detail','shoulder'].includes(stage.shot);
    const did=(kinds,who,thing)=>actions.some(a=>a.object===thing&&kinds.includes(a.kind)&&(a.subject===who||a.with===who));
    for(const key of before.held){
      const [who,thing]=key.split('|');
      if(!here.has(who)||props.some(p=>p.holder===who&&keyOf(p)===thing)||did(['putdown','give'],who,thing))continue;
      if(props.some(p=>keyOf(p)===thing))say(`${label(thing)} left ${name(who)}’s hand without being put down or passed on.`,known.has(thing));
      else if(!cropped)say(`${label(thing)} was in ${name(who)}’s hand and is gone.`);
    }
    for(const p of props){
      const thing=keyOf(p);
      if(!p.holder||before.held.has(p.holder+'|'+thing)||did(['pickup','give'],p.holder,thing))continue;
      // Only a thing seen lying there, or in someone else's hand, was somewhere else a moment ago.
      if(before.down.has(thing)||[...before.held].some(k=>k.endsWith('|'+thing)))say(`${label(thing)} is already in ${name(p.holder)}’s hand, though nobody picked it up.`,known.has(thing));
    }
    for(const thing of before.down)if(!cropped&&!props.some(p=>keyOf(p)===thing))say(`${label(thing)} was lying there in the shot before and is gone.`);
    for(const thing of new Set(props.filter(p=>!p.holder).map(keyOf))){
      if(!before.down.has(thing)&&![...before.held].some(k=>k.endsWith('|'+thing)))say(`${label(thing)} is lying there, but was not in the shot before.`);
    }
    for(const a of actors){const was=before.at.get(a.id);if(was!==undefined&&Math.hypot(a.x-was,(a.depth??0)-(before.depth.get(a.id)??0))>4)say(`${name(a.id)} jumps across the picture: they ended the shot before at the other side.`);}
  });
  return out;
}
