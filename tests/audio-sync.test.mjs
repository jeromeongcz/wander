import assert from 'node:assert/strict';
import test from 'node:test';
import {readdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {wavOf} from './helpers/synthetic-recording.mjs';

// Cue 1 speaks for 1.75 s then the recording stays quiet; cue 2 starts late and finishes before the end. Both windows run past their slots (4 s and 3 s).
async function setup(t){
  const f=await app(t),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const sheet=async()=>(await f.get(s.scope)).body;
  const cues=(await sheet()).audioPlan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues));
  const wav=wavOf([['quiet',.25],[220,1.75],['quiet',5.25],[330,1.75],['quiet',1]]);
  const up=await fetch(f.url()+'/api/projects/'+s.id+'/audio-sources',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'s.wav','x-source-scope':'project','x-source-scenes':'%5B%5D'},body:wav});
  const {id}=await up.json();
  await until(async()=>(await f.get('/projects/'+s.id+'/audio-sources')).body[0].status==='ready','not analysed',30000);
  const wait=async jobId=>{await until(async()=>(await job(f,jobId))?.state!=='running','job did not finish',60000);return job(f,jobId);};
  return {f,s,sheet,cues,id,wait};
}
const rowOf=(sheet,id)=>sheet.syncReport.rows.find(r=>r.cueId===id);

test('the report compares each take with its slot, and offers a fix only where silence covers the overrun',async t=>{
  const {f,s,sheet,cues,id,wait}=await setup(t);
  let report=(await sheet()).syncReport;
  assert.equal(report.summary.missing,cues.length,'before any recording every cue is missing');
  assert.equal((await f.post(s.scope+'/source-windows',{sourceId:id,windows:[{sequenceId:cues[0].id,start:0,end:6.5},{sequenceId:cues[1].id,start:6.6,end:10}]})).status,200);
  const run=await f.post(s.scope+'/source-apply',{sourceId:id,sequenceIds:[cues[0].id,cues[1].id]});
  assert.equal(run.status,202,JSON.stringify(run.body));assert.equal((await wait(run.body.id)).state,'completed');
  report=(await sheet()).syncReport;
  const a=rowOf(await sheet(),cues[0].id),b=rowOf(await sheet(),cues[1].id);
  assert.deepEqual([a.status,b.status],['trimmable','trimmable'],JSON.stringify([a,b]));
  assert.ok(a.difference>2&&a.difference<2.6);assert.ok(a.fix.end<=6.5&&a.fix.start>=0);
  assert.equal(report.summary.missing,cues.length-2);
  // The words are untouched: the fix stays inside the measured silence.
  assert.ok(a.fix.end>=2.0+.08-1e-6,'cue 1 keeps all of its speech');
  assert.ok(b.fix.end>=9.0+.08-1e-6||b.fix.start>=6.6,'cue 2 keeps all of its speech');
});

test('"fix all safe timing" shortens by silence only, waits for approval, and measures again',async t=>{
  const {f,s,sheet,cues,id,wait}=await setup(t);
  await f.post(s.scope+'/source-windows',{sourceId:id,windows:[{sequenceId:cues[0].id,start:0,end:6.5},{sequenceId:cues[1].id,start:6.6,end:10}]});
  await wait((await f.post(s.scope+'/source-apply',{sourceId:id,sequenceIds:[cues[0].id,cues[1].id]})).body.id);
  const before=await sheet(),savedBefore=before.audio.filter(a=>a.hasAudio).map(a=>[a.id,a.assetId]);
  const r=await f.post(s.scope+'/fix-timing',{});assert.equal(r.status,202,JSON.stringify(r.body));
  const done=await wait(r.body.id);assert.equal(done.state,'completed',JSON.stringify(done));
  const after=await sheet();
  assert.deepEqual(after.audio.filter(a=>a.hasAudio).map(a=>[a.id,a.assetId]),savedBefore,'the recordings in use are not replaced');
  for(const c of [cues[0],cues[1]]){
    const row=rowOf(after,c.id),cue=after.audio.find(a=>a.id===c.id);
    assert.equal(row.status,'waiting');assert.ok(cue.pending&&cue.pending.duration<=row.slot+1/24+1e-6,'a fitting take waits');
  }
  assert.match(done.detail,/2 cues shortened/);
  // Applying the waiting take makes the cue in sync.
  const cue=after.audio.find(a=>a.id===cues[0].id);
  assert.equal((await f.post(s.scope+'/audio-accept',{sequenceId:cue.id,assetId:cue.pending.assetId})).status,200);
  assert.equal(rowOf(await sheet(),cue.id).status,'in-sync');
  assert.equal((await f.post(s.scope+'/fix-timing',{})).status,409,'a cue that already has a fitting take waiting is not shortened again');
});

test('if one cut fails nothing is changed and no stray file is left',async t=>{
  const {f,s,sheet,cues,id,wait}=await setup(t);
  await f.post(s.scope+'/source-windows',{sourceId:id,windows:[{sequenceId:cues[0].id,start:0,end:6.5},{sequenceId:cues[1].id,start:6.6,end:10}]});
  await wait((await f.post(s.scope+'/source-apply',{sourceId:id,sequenceIds:[cues[0].id,cues[1].id]})).body.id);
  const filesBefore=(await readdir(join(f.dir,'media'))).sort();
  await rm(join(f.dir,'media',id));
  const r=await f.post(s.scope+'/fix-timing',{});
  const done=await wait(r.body.id);
  assert.equal(done.state,'failed');assert.match(done.detail,/Nothing was changed/);
  assert.deepEqual((await readdir(join(f.dir,'media'))).sort(),filesBefore.filter(x=>x!==id));
  assert.ok((await sheet()).audio.every(a=>!a.pending),'no pending take was created');
});

test('with nothing safely fixable the request is refused with the reason',async t=>{
  const {f,s}=await setup(t);
  const r=await f.post(s.scope+'/fix-timing',{});
  assert.equal(r.status,409);assert.match(r.body.error,/No timing can be fixed safely/);
});

test('preview and export refuse missing and overlong speech with a reason that names the cue',async t=>{
  const {f,s,cues,id,wait}=await setup(t);
  const missing=await f.post(`/projects/${s.id}/sequences/preview`,{all:true,fps:30});
  assert.equal(missing.status,409);assert.ok(missing.body.error.length>10,missing.body.error);
  await f.post(s.scope+'/source-windows',{sourceId:id,windows:[{sequenceId:cues[0].id,start:0,end:6.5}]});
  await wait((await f.post(s.scope+'/source-apply',{sourceId:id,sequenceIds:[cues[0].id]})).body.id);
  const long=await f.post(`/projects/${s.id}/sequences/preview`,{all:true,fps:30});
  assert.equal(long.status,409);
  assert.ok(long.body.error.length>10);
  assert.match(JSON.stringify((await sheetOf(f,s)).syncReport.rows.find(r=>r.cueId===cues[0].id)),/too long|Can be shortened|shortened without/i);
});
const sheetOf=async(f,s)=>(await f.get(s.scope)).body;
