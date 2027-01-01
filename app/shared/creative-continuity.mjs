/** Derived from the approved scene data. IDs stay stable across redraws and revisions. */
export function continuityLedger(draft){
  const shots=[],problems=[];
  for(const scene of draft?.scenes??[]){
    for(const shot of scene.production?.shots??[]){
      const stage=shot.stage??{},instances=new Map();
      for(const prop of stage.props??[]){
        const id=prop.instance?.trim();
        if(!id)continue;
        const previous=instances.get(id);
        if(previous&&(previous.model!==prop.model||previous.holder!==prop.holder))
          problems.push({sceneId:scene.production.id,shotId:shot.id,instance:id,text:`The same object instance ${id} has conflicting models or holders in one shot.`});
        instances.set(id,{model:prop.model,holder:prop.holder??null});
      }
      shots.push({sceneId:scene.production.id,shotId:shot.id,environment:scene.environment,
        characterIds:[...(shot.characterIds??[])],objectIds:[...(shot.objectIds??[])],
        instances:[...instances].map(([id,state])=>({id,...state}))});
    }
  }
  return {shots,problems};
}
