/** Derived from the approved scene data. IDs stay stable across redraws and revisions. */
export function continuityLedger(draft){
  const shots=[],problems=[],transitions=[],lastSeen=new Map();
  for(const scene of draft?.scenes??[]){
    for(const shot of scene.production?.shots??[]){
      const stage=shot.stage??{},instances=new Map();
      for(const prop of stage.props??[]){
        const id=prop.instance?.trim();
        if(!id)continue;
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
      shots.push({sceneId:scene.production.id,shotId:shot.id,environment:scene.environment,
        characterIds:[...(shot.characterIds??[])],objectIds:[...(shot.objectIds??[])],
        instances:[...instances].map(([id,state])=>({id,...state}))});
    }
  }
  return {shots,problems,transitions};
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
    s.characterIds.includes(id)||s.objectIds.includes(id)||s.instances.some(p=>p.model===id))
    .map(s=>({sceneId:s.sceneId,shotId:s.shotId}));
}
