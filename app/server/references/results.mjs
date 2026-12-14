import {ImageGenError} from './error.mjs';

/** Pictures saved for a project, whether uploaded or generated, and which one a scene shows. */
export function createResults({store,publish}){
  const {get,all,run,tx}=store;
  const err=(status,message,code)=>new ImageGenError(status,message,code);
  const decodeResult=r=>({...r,meta:JSON.parse(r.meta)});
  const results=()=>all("SELECT * FROM imagegen_results WHERE state!='discarded' ORDER BY created DESC LIMIT 300").map(decodeResult);
  // Every candidate of one project's references. The newest-300 list above is shared by all projects and would hide older ones.
  const referenceResults=projectId=>all("SELECT * FROM imagegen_results WHERE project_id=? AND requirement_id IS NOT NULL AND state!='discarded' ORDER BY created DESC",projectId).map(decodeResult);
  // The app state is reloaded on every change, so it omits the bulky provenance fields. Sequence details still carry them.
  const stateResults=()=>results().map(r=>{const {dispatchedWorkflow,compiler,visualContext,referenceSelection,generationRecipe,...meta}=r.meta;return {...r,meta};});
  function use(resultId){
    const r=get("SELECT * FROM imagegen_results WHERE id=? AND state!='discarded'",resultId);
    if(!r)throw err(404,'Generated image not found.');
    tx(()=>{
      const before=get('SELECT asset_id FROM scenes WHERE id=?',r.scene_id)?.asset_id??null;
      const meta=JSON.parse(r.meta);
      // Remember what the scene showed before, so "Stop using" can put it back.
      if(before!==r.id)run('UPDATE imagegen_results SET meta=? WHERE id=?',JSON.stringify({...meta,previousAssetId:before}),r.id);
      if(before&&before!==r.id)run("UPDATE imagegen_results SET state='candidate' WHERE id=? AND state='used'",before);
      run('UPDATE scenes SET asset_id=? WHERE id=?',r.id,r.scene_id);
      run("UPDATE imagegen_results SET state='used' WHERE id=?",r.id);
      run('UPDATE projects SET updated=? WHERE id=?',Date.now(),r.project_id);
    });
    publish();return {id:r.id};
  }
  /** Stops using an image as the scene picture. The scene goes back to what it showed before, or to no picture. The image is kept. */
  function unuse(resultId){
    const r=get("SELECT * FROM imagegen_results WHERE id=? AND state='used'",resultId);
    if(!r)throw err(404,'This image is not the scene picture.');
    const meta=JSON.parse(r.meta);
    tx(()=>{
      // A picture discarded since it was replaced must not come back as the scene picture.
      const prev=meta.previousAssetId&&get('SELECT id FROM assets WHERE id=?',meta.previousAssetId)&&!get("SELECT id FROM imagegen_results WHERE id=? AND state='discarded'",meta.previousAssetId)?meta.previousAssetId:null;
      if(get('SELECT id FROM scenes WHERE id=? AND asset_id=?',r.scene_id,r.id))run('UPDATE scenes SET asset_id=? WHERE id=?',prev,r.scene_id);
      if(prev)run("UPDATE imagegen_results SET state='used' WHERE id=? AND state='candidate'",prev);
      run("UPDATE imagegen_results SET state='candidate' WHERE id=?",r.id);
      run('UPDATE projects SET updated=? WHERE id=?',Date.now(),r.project_id);
    });
    publish();return {id:r.id};
  }
  function discard(resultId){
    const r=get("SELECT * FROM imagegen_results WHERE id=? AND state!='discarded'",resultId);
    if(!r)throw err(404,'Generated image not found.');
    if(get('SELECT id FROM asset_requirements WHERE chosen_asset_id=?',r.id)||get('SELECT asset_id FROM sequence_frames WHERE original_id=? OR asset_id=?',r.id,r.id)||get('SELECT id FROM library_entries WHERE asset_id=? AND approved IS NOT NULL',r.id))throw err(409,'This artwork is approved or used as a reference. Keep it or explicitly approve another version first.');
    if(get('SELECT id FROM scenes WHERE asset_id=?',r.id))throw err(409,'This image is the scene’s current picture. Use another picture first.');
    run("UPDATE imagegen_results SET state='discarded' WHERE id=?",r.id);
    publish();return {id:r.id};
  }
  /** Undo a discard: the image returns to the candidate pool. It never becomes the scene picture or an approved version by itself. */
  function restore(resultId){
    const r=get("SELECT * FROM imagegen_results WHERE id=? AND state='discarded'",resultId);
    if(!r)throw err(404,'Discarded image not found.');
    run("UPDATE imagegen_results SET state='candidate' WHERE id=?",r.id);
    publish();return {id:r.id};
  }
  return {results,referenceResults,stateResults,use,unuse,discard,restore};
}
