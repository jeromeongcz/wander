import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { MediaCandidateError } from '../media-candidates.mjs';
import { next, uuid, idRoute, Fault, expect, jsonBody, reply } from '../http.mjs';

/** Clips and pictures of a project, and deleting a project or a file. Answers the request, or returns `next` when the address is not one of these. */
export async function mediaRoutes({req,res,url,p,method},{sculta,mediaCandidates,publish,rangeResponse,get,all,facebook,music,audioSources,tx,store,run,dir,publishKits,media}){
  // Uploaded production media (Phase 1B): originals are kept; each upload is an unapproved candidate for one target.
  const mediaRoute=new RegExp(`^/api/projects/(${uuid})/media-candidates(?:/(${uuid})(?:/(file|thumbnail|approve|discard|retime|coverage-options|coverage))?)?$`).exec(p);
  if(mediaRoute){
    const [,projectId,candidateId,action]=mediaRoute;
    try{
      if(!candidateId&&method==='GET')return reply(res,200,mediaCandidates.list(projectId,url.searchParams.get('target')));
      if(!candidateId&&method==='POST'){
        let name;
        try{name=decodeURIComponent(req.headers['x-file-name']??'');}catch{throw new Fault(400,'Invalid file name.');}
        const saved=await mediaCandidates.upload(projectId,{targetText:url.searchParams.get('target'),coverage:url.searchParams.get('coverage'),keepAudio:url.searchParams.get('keepAudio')==='1',name,size:Number(req.headers['content-length']),contentType:req.headers['content-type'],stream:req});
        publish();
        return reply(res,201,saved);
      }
      if(candidateId&&!action&&method==='GET')return reply(res,200,mediaCandidates.get(projectId,candidateId));
      if(candidateId&&action==='file'&&method==='GET'){const file=mediaCandidates.file(projectId,candidateId);return rangeResponse(req,res,file.path,file.mime);}
      if(candidateId&&action==='thumbnail'&&method==='GET'){const thumb=await mediaCandidates.thumbnail(projectId,candidateId,{seconds:Number(url.searchParams.get('t')??0)});return rangeResponse(req,res,thumb.path,thumb.mime);}
      if(candidateId&&action==='approve'&&method==='POST'){const body=req.headers['content-type']==='application/json'?await jsonBody(req,2_000):null;const saved=mediaCandidates.approve(projectId,candidateId,{startSeconds:body?.startSeconds});publish();return reply(res,200,saved);}
      if(candidateId&&action==='discard'&&method==='POST'){const saved=mediaCandidates.discard(projectId,candidateId);publish();return reply(res,200,saved);}
      if(candidateId&&action==='coverage-options'&&method==='GET')return reply(res,200,mediaCandidates.coverageOptions(projectId,candidateId));
      if(candidateId&&action==='coverage'&&method==='POST'){const body=await jsonBody(req,2_000);const made=await mediaCandidates.derive(projectId,candidateId,{startSeconds:Number(body?.startSeconds),endSeconds:Number(body?.endSeconds),speed:Number(body?.speed),keepAudio:body?.keepAudio===true,coverageMode:body?.mode??''});publish();return reply(res,201,made);}
      if(candidateId&&action==='retime'&&method==='POST'){const body=await jsonBody(req,2_000);const made=await mediaCandidates.derive(projectId,candidateId,{startSeconds:Number(body?.startSeconds),endSeconds:Number(body?.endSeconds),speed:Number(body?.speed),keepAudio:body?.keepAudio===true});publish();return reply(res,201,made);}
    }catch(error){
      req.resume();
      if(error instanceof MediaCandidateError)throw new Fault(error.status,error.message);
      throw error;
    }
  }
  let deleteProject=idRoute('projects').exec(p);
  if(method==='DELETE'&&deleteProject){
    const id=deleteProject[1],project=expect(get('SELECT id FROM projects WHERE id=?',id),'Project');
    if(get('SELECT id FROM episodes WHERE project_id=?',id))throw new Fault(409,'Remove this episode from its Series before deleting the project.');
    const tables=all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").map(row=>row.name);
    const activeProjectJob=tables.some(table=>{
      const columns=all('PRAGMA table_info("'+table.replaceAll('"','""')+'")').map(column=>column.name);
      if(!columns.includes('project_id')||!columns.includes('state'))return false;
      return !!get(`SELECT 1 FROM "${table.replaceAll('\"','\"\"')}" WHERE project_id=? AND state IN ('running','queued','paused') LIMIT 1`,id);
    });
    if(activeProjectJob||facebook.usesProject(id)||get("SELECT id FROM jobs WHERE state IN ('running','queued') AND scene_id IN (SELECT id FROM scenes WHERE project_id=?) LIMIT 1",id))throw new Fault(409,'Wait for active project jobs to finish before deleting this project.');
    const references=new Map(tables.map(table=>[table,all('PRAGMA foreign_key_list("'+table.replaceAll('"','""')+'")')]));
    const musicIds=music.fileIdsFor(id),sourceIds=audioSources.fileIdsFor(id);
    const mediaIds=mediaCandidates.fileIdsFor(id);
    const exportIds=all('SELECT id FROM export_jobs WHERE project_id=?',id).map(row=>row.id);
    tx(()=>{
      store.exec('PRAGMA defer_foreign_keys=ON');
      run('DELETE FROM creative_rejected WHERE job IN (SELECT id FROM creative_jobs WHERE project_id=?)',id);
      run("UPDATE assets SET scene_id=NULL,project_id=NULL,owner='retained' WHERE scene_id IN (SELECT id FROM scenes WHERE project_id=?)",id);
      const removed=new Map();
      const processed=new Map();
      const pending=[{table:'projects',values:[id]}];
      while(pending.length){
        const parent=pending.shift();
        const seen=processed.get(parent.table)??new Set();
        const freshParent=parent.values.filter(value=>!seen.has(value));
        for(const value of freshParent)seen.add(value);processed.set(parent.table,seen);
        parent.values=freshParent;
        for(const child of tables){
          if(child==='assets')continue;
          for(const fk of references.get(child)??[]){
            if(fk.table!==parent.table||!parent.values.length)continue;
            const placeholders=parent.values.map(()=>'?').join(',');
            const childKey=all('PRAGMA table_info("'+child+'")').find(column=>column.pk)?.name||'rowid';
            const rows=all('SELECT rowid,"'+childKey+'" AS value FROM "'+child+'" WHERE "'+fk.from+'" IN ('+placeholders+')',...parent.values);
            if(!rows.length)continue;
            const rowids=removed.get(child)??new Set();
            for(const row of rows)rowids.add(row.rowid);
            removed.set(child,rowids);
            const values=rows.map(row=>row.value).filter(value=>value!=null);
            if(values.length)pending.push({table:child,values});
          }
        }
      }
      for(const [table,rowids] of [...removed].reverse()){
        if(table==='assets'||!rowids.size)continue;
        const ids=[...rowids];run('DELETE FROM "'+table+'" WHERE rowid IN ('+ids.map(()=>'?').join(',')+')',...ids);
      }
      run('DELETE FROM projects WHERE id=?',project.id);
    });
    await music.removeFiles(musicIds);
    await audioSources.removeFiles(sourceIds);
    await mediaCandidates.removeFiles(mediaIds);
    await Promise.all(exportIds.flatMap(job=>['.mp4','.srt'].map(ext=>rm(join(dir,'exports',job+ext),{force:true}))));
    await publishKits.removePicture(project.id);
    publish();return reply(res,200,{id});
  }
  let deleteAsset=idRoute('assets').exec(p);
  if(method==='DELETE'&&deleteAsset){
    const id=deleteAsset[1];expect(get('SELECT id FROM assets WHERE id=?',id),'Asset');
    if(sculta.isAsset(id))throw new Fault(409,'This file belongs to a saved Sculta model. Keep the model and its reference views together.');
    // CR-009: artwork that an approved composition still holds cannot be deleted; the snapshot is JSON, so foreign keys do not see it.
    if(all('SELECT snapshot FROM sequence_compose_approvals WHERE snapshot IS NOT NULL').some(row=>row.snapshot.includes(id)))throw new Fault(409,'This artwork is part of an approved composition. Revoke or replace that composition before deleting it.');
    if(get('SELECT 1 FROM sequence_scene_versions WHERE instr(snapshot,?)>0 LIMIT 1',JSON.stringify(id)))throw new Fault(409,'This media is retained by an approved scene version. Keep the historical version or delete the owning project explicitly.');
    // Only the explicitly disposable records are removed. Unknown dependencies fail closed.
    // Keep this check and its mutations in one transaction: no awaited operation may separate them.
    tx(()=>{
      const asset=get('SELECT scene_id FROM assets WHERE id=?',id);
      const shared=all('SELECT s.title,p.title AS project FROM scenes s JOIN projects p ON p.id=s.project_id WHERE s.asset_id=? AND s.id IS NOT ?',id,asset.scene_id);
      if(shared.length)throw new Fault(409,'This file is used by '+shared.map(x=>'“'+x.title+'” in “'+x.project+'”').join(', ')+'. Replace those scene references before deleting it.');
      const saved=all('SELECT id,title,approved FROM library_entries WHERE asset_id=?',id);
      const approved=saved.filter(x=>x.approved!==null);
      if(approved.length)throw new Fault(409,'Approved Asset Library items are protected: '+approved.map(x=>'“'+x.title+'”').join(', ')+'. Keep their file and use the Library version workflow to replace them.');
      for(const item of saved){
        if(get('SELECT 1 FROM artwork_layers WHERE item_id=?',item.id)||get('SELECT 1 FROM library_entries WHERE parent_id=? AND asset_id!=?',item.id,id))
          throw new Fault(409,'The Asset Library item “'+item.title+'” is in use. Remove it from scenes and dependent Library versions before deleting its file.');
      }
      // Schema inspection detects dependencies; it never decides to cascade-delete them.
      const tables=all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
      const quote=name=>'"'+name.replaceAll('"','""')+'"';
      for(const {name} of tables){
        for(const fk of all('PRAGMA foreign_key_list('+quote(name)+')')){
          if(fk.table!=='assets'||['scenes','library_entries'].includes(name))continue;
          if(get('SELECT 1 FROM '+quote(name)+' WHERE '+quote(fk.from)+'=? LIMIT 1',id))
            throw new Fault(409,'This file is retained by '+name.replaceAll('_',' ')+'. Remove or replace it through that feature before deleting it.');
        }
      }
      run('UPDATE scenes SET asset_id=NULL WHERE id=? AND asset_id=?',asset.scene_id,id);
      // Same-file unapproved versions can reference one another; defer their FK check until all are removed.
      store.exec('PRAGMA defer_foreign_keys=ON');
      run('DELETE FROM library_entries WHERE asset_id=?',id);
      run('DELETE FROM assets WHERE id=?',id);
    });
    await rm(join(media,id),{force:true});publish();return reply(res,200,{id});
  }
  return next;
}
