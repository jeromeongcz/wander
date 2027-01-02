/** Create an approved local image through the public artwork API. */
export async function identityReference(f){
  const project=await f.ok('/projects',{title:'Reference source',format:'16:9',kind:'Folklore'},201);
  const scene=await f.ok('/projects/'+project.id+'/scenes',{title:'Reference'},201);
  const job=await f.ok('/scenes/'+scene.id+'/artwork/generate',{preset:'Mist on the River',seed:138},202);
  for(let i=0;i<200;i++){
    const state=await f.ok('/state'),done=state.jobs.find(j=>j.id===job.id);
    if(done&&done.state!=='running'){
      if(done.state!=='completed')throw Error(done.detail);
      const asset=state.scenes.find(s=>s.id===scene.id).asset_id;
      const entry=await f.ok('/assets/'+asset+'/library',{title:'River reference',role:'Reference sheet',license:'Original procedural artwork',tags:[]});
      return {id:entry.id,approve:()=>f.ok('/library/'+entry.id+'/approve',{})};
    }
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Reference artwork timed out');
}
