/** Derived from the approved scene data. IDs stay stable across redraws and revisions. */
export function continuityLedger(draft){
  const shots=[],problems=[],transitions=[],untracked=[],lastSeen=new Map();
  for(const scene of draft?.scenes??[]){
    for(const shot of scene.production?.shots??[]){
      const stage=shot.stage??{},instances=new Map(),counts=new Map();
      for(const prop of stage.props??[])counts.set(prop.model,(counts.get(prop.model)??0)+1);
      for(const prop of stage.props??[]){
        const id=prop.instance?.trim()||(counts.get(prop.model)===1?'inferred:model:'+prop.model:null);
        if(!id){untracked.push({sceneId:scene.production.id,shotId:shot.id,model:prop.model});continue;}
        const previous=instances.get(id);
        if(previous)
          problems.push({sceneId:scene.production.id,shotId:shot.id,instance:id,text:`The same object instance ${id} appears more than once in one shot.`});
        instances.set(id,{model:prop.model,holder:prop.holder??null});
      }
      for(const [id,now] of instances){
        const before=lastSeen.get(id);
        if(before?.model&&now.model&&before.model!==now.model)
          problems.push({sceneId:scene.production.id,shotId:shot.id,instance:id,text:`Object instance ${id} was ${before.model} in another shot but is now ${now.model}. Keep one object identity across the film.`});
        if(before&&before.holder!==now.holder){
          const transferred=(before.actions??[]).some(a=>
            ['pickup','putdown','give'].includes(a.kind)&&
            (a.object===id||a.object===now.model));
          transitions.push({sceneId:scene.production.id,fromSceneId:before.sceneId,fromShotId:before.shotId,shotId:shot.id,
            instance:id,from:before.holder,to:now.holder,explained:transferred});
        }
        lastSeen.set(id,{...now,sceneId:scene.production.id,shotId:shot.id,actions:stage.actions});
      }
      shots.push({sceneId:scene.production.id,shotId:shot.id,environment:scene.environment,environmentId:draft.environments?.find(e=>e.name===scene.environment)?.identity?.id??null,
        characterIds:[...(shot.characterIds??[])],objectIds:[...(shot.objectIds??[])],
        instances:[...instances].map(([id,state])=>({id,...state}))});
    }
  }
  return {shots,problems,transitions,untracked};
}
/** Direct scene changes and later shots that reuse one of its explicit prop instances. */
export function sceneRevisionImpact(draft,sceneId){
  const shots=continuityLedger(draft).shots,direct=shots.filter(s=>s.sceneId===sceneId);
  const ids=new Set(direct.flatMap(s=>s.instances.map(p=>p.id)));
  const last=shots.findLastIndex(s=>s.sceneId===sceneId);
  const review=shots.slice(last+1).filter(s=>s.instances.some(p=>ids.has(p.id)));
  return {direct:direct.map(s=>s.shotId),review:review.map(s=>s.shotId)};
}

/** Shots whose saved character or object references use a selected identity. */
export function identityRevisionImpact(draft,id){
  return continuityLedger(draft).shots.filter(s=>
    s.characterIds.includes(id)||s.environmentId===id||s.objectIds.includes(id)||s.instances.some(p=>p.model===id))
    .map(s=>({sceneId:s.sceneId,shotId:s.shotId}));
}

/** Scenes after a changed prop instance must be planned again; unrelated scenes stay current. */
export function dependentScenesAfterPropChange(before,after){
  const old=continuityLedger(before).shots,newer=continuityLedger(after).shots;
  const oldByShot=new Map(old.map(s=>[s.shotId,s]));
  const changed=new Map();
  for(const [index,shot] of newer.entries()){
    const prior=oldByShot.get(shot.shotId),a=new Map(prior?.instances.map(p=>[p.id,p])??[]),b=new Map(shot.instances.map(p=>[p.id,p]));
    for(const id of new Set([...a.keys(),...b.keys()])){
      const was=a.get(id),now=b.get(id);
      if(JSON.stringify(was)===JSON.stringify(now))continue;
      const first=changed.get(id);
      changed.set(id,first===undefined?index:Math.min(first,index));
    }
  }
  const oldIds=new Set(newer.map(s=>s.shotId));
  for(const shot of old)if(!oldIds.has(shot.shotId))for(const prop of shot.instances){
    const first=newer.findIndex(s=>s.sceneId===shot.sceneId);
    changed.set(prop.id,Math.min(changed.get(prop.id)??Infinity,first<0?0:first));
  }
  const affected=new Set();
  for(const [id,at] of changed){
    const origin=newer[at]?.sceneId;
    for(const shot of newer.slice(at+1))if(shot.sceneId!==origin&&shot.instances.some(p=>p.id===id))affected.add(shot.sceneId);
  }
  return [...affected];
}
