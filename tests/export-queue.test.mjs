// The export queue and the one-heavy-job lock: an export waits its turn, starts by itself, and keeps its turn while it works.
import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {start} from '../app/server/index.mjs';
import {defaultExport} from '../app/shared/export.ts';
import {png,until} from './helpers/app-fixtures.mjs';

async function project(t,renderer){
  const dir=await mkdtemp(join(tmpdir(),'export-queue-')),server=await start({dir,port:0,renderer});
  const db=new DatabaseSync(join(dir,'wanderer.sqlite'));db.exec('PRAGMA busy_timeout=3000');
  t.after(async()=>{db.close();await server.close();await rm(dir,{recursive:true,force:true});});
  const root=`http://127.0.0.1:${server.port}/api`;
  const post=async(path,body)=>(await fetch(root+path,{method:'POST',headers:{'content-type':'application/json','x-wanderer':'1'},body:JSON.stringify(body)})).json();
  const {id}=await post('/projects',{title:'Queue',kind:'Folklore',format:'16:9'}),scene=await post(`/projects/${id}/scenes`,{title:'One'});
  await fetch(`${root}/scenes/${scene.id}/import`,{method:'POST',headers:{'x-wanderer':'1','x-file-name':'s.png','content-type':'image/png'},body:png(64,36)});
  const render=async()=>{const job=await post(`/projects/${id}/export`,{...defaultExport,resolution:'720p',fps:24});return async()=>(await (await fetch(root+'/state')).json()).exports.find(e=>e.id===job.id).state;};
  return {db,render};
}
const video=async({dir})=>{const destination=join(dir,'result.mp4');await writeFile(destination,'video');return {destination,srt:null,width:1280,height:720,seconds:4,frames:96,audio:false};};

test('an export that waits for another heavy job starts by itself when that job is done',async t=>{
  const f=await project(t,(_manifest,params)=>video(params));
  f.db.prepare('INSERT INTO heavy_lock VALUES (1,?,?,?)').run('voice-engine','another job',Date.now());
  const state=await f.render();assert.equal(await state(),'queued');
  f.db.exec('DELETE FROM heavy_lock');
  await until(async()=>await state()==='completed','the export is still waiting',6000);
});

test('an export keeps its lock through a long quiet step',async t=>{
  let finish;const working=Promise.withResolvers();t.after(()=>finish?.());
  t.mock.timers.enable({apis:['setInterval']});
  const f=await project(t,async(_manifest,params)=>{params.progress('Verifying the MP4');working.resolve();await new Promise(done=>{finish=done;});return video(params);});
  const state=await f.render();await working.promise;
  const beat=()=>f.db.prepare('SELECT heartbeat FROM heavy_lock').get()?.heartbeat;
  // As if the step had been quiet for almost as long as the lock lasts.
  const old=Date.now()-55_000;f.db.prepare('UPDATE heavy_lock SET heartbeat=?').run(old);
  t.mock.timers.tick(10_000);
  assert.ok(beat()>old,'the lock was not renewed');
  finish();await until(async()=>await state()==='completed','the export did not finish');
  assert.equal(beat(),undefined,'and it is given back');
});
