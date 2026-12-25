// A recording whose file is gone must not close the page where the line can be recorded again.
import assert from 'node:assert/strict';
import test from 'node:test';
import {rm} from 'node:fs/promises';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {synthAmbience} from '../app/server/audio/engine.mjs';
import {start} from '../app/server/index.mjs';
import {stickProject} from './helpers/stick-project.mjs';

test('Scene Production opens without the file of a recording, names the problem, and the line can be recorded again',async t=>{
  const f=await stickProject(t,{dialogue:[{speaker:'Mira',line:'I am going home.'}]}),path=`/projects/${f.id}/sequences`;
  const scene=(await f.ok('/state')).scenes.find(s=>s.project_id===f.id).id;
  let url=f.url,n=0;
  const call=async(to,body)=>{const r=await fetch(url+'/api'+to,body&&{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
  const ok=async(...args)=>{const r=await call(...args);assert.ok(r.status<300,args[0]+' '+r.status+' '+JSON.stringify(r.body).slice(0,300));return r.body;};
  const record=async sequenceId=>{
    const known=new Set((await ok('/state')).assets.map(a=>a.id));
    const r=await fetch(`${url}/api/scenes/${scene}/sound/import/effect`,{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'take'},body:synthAmbience(2+n++*.01)});assert.equal(r.status,201);
    const sourceId=(await ok('/state')).assets.find(a=>!known.has(a.id)&&a.mime==='audio/wav').id,{id}=await ok(path+'/audio',{sourceId,sequenceId});
    for(let i=0;i<400;i++){const job=(await ok('/state')).jobs.find(j=>j.id===id);if(job.state!=='running'){assert.equal(job.state,'completed',job.detail);return;}await new Promise(r=>setTimeout(r,25));}
    assert.fail('recording timed out');
  };
  const line=(await ok(path)).audio.find(a=>a.kind==='dialogue').id;
  await record(line);
  const ready=await ok(path),shot=ready.approvals.shots[0];
  assert.equal(shot.ready,true,shot.reason);
  await rm(join(f.dir,'media',ready.audio.find(a=>a.id===line).assetId));
  // The measured loudness is kept while the program runs. Another length asks for it again, as a restart does.
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));db.prepare('UPDATE sequence_audio SET duration=duration-0.01 WHERE sequence_id=?').run(line);db.close();
  const again=await start({port:0,dir:f.dir});
  try{
    url=`http://127.0.0.1:${again.port}`;
    const page=await ok(path);
    assert.equal(page.approvals.shots[0].ready,false);assert.match(page.approvals.shots[0].reason,/recording/i);
    await ok('/state');
    await ok(path+'/preview',{shotId:shot.id,fps:30,visualOnly:true});
    await record(line);
    assert.ok((await ok(path)).audio.find(a=>a.id===line).pending?.assetId,'the new recording waits to be accepted');
  }finally{await again.close();}
});
