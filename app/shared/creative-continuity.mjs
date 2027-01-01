/** Derived from the approved scene data. IDs stay stable across redraws and revisions. */
export function continuityLedger(draft){
  const shots=[],problems=[],transitions=[];
  for(const scene of draft?.scenes??[]){
    let previous=null;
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
      if(previous){
        for(const [id,now] of instances){
          const before=previous.instances.get(id);
          if(!before||before.holder===now.holder)continue;
          const transferred=(previous.actions??[]).some(a=>
            ['pickup','putdown','give'].includes(a.kind)&&
            (a.object===id||a.object===now.model));
          transitions.push({sceneId:scene.production.id,fromShotId:previous.shotId,shotId:shot.id,
            instance:id,from:before.holder,to:now.holder,explained:transferred});
        }
      }
      previous={shotId:shot.id,instances,actions:stage.actions};
      shots.push({sceneId:scene.production.id,shotId:shot.id,environment:scene.environment,
        characterIds:[...(shot.characterIds??[])],objectIds:[...(shot.objectIds??[])],
        instances:[...instances].map(([id,state])=>({id,...state}))});
    }
  }
  return {shots,problems,transitions};
}
