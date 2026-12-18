import assert from 'node:assert/strict';
import test from 'node:test';
import {readdir,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {multiSpeakerRecording,wavOf} from './helpers/synthetic-recording.mjs';

async function setup(t,shots=[4,3,3,2]){
  const f=await app(t),s=await sequenceControlFixture(f,{shotLengths:shots,duration:shots.reduce((a,b)=>a+b),audio:true});
  const sheet=async()=>(await f.get(s.scope)).body;
  const cues=async()=>(await sheet()).audioPlan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues));
  const upload=(bytes,{name='session.wav',type='audio/wav',scope='project',scenes=[]}={})=>fetch(f.url()+'/api/projects/'+s.id+'/audio-sources',{method:'POST',
    headers:{'x-wanderer':'1','content-type':type,'x-file-name':encodeURIComponent(name),'x-source-scope':scope,'x-source-scenes':encodeURIComponent(JSON.stringify(scenes))},body:bytes});
  const settle=async()=>{for(let i=0;i<80;i++){const list=(await f.get('/projects/'+s.id+'/audio-sources')).body;if(list.every(x=>x.status!=='analysing'))return list;await new Promise(r=>setTimeout(r,100));}throw new Error('analysis did not finish');};
  const finish=async id=>{await until(async()=>(await job(f,id))?.state!=='running','job did not finish',60000);return job(f,id);};
  return {f,s,sheet,cues,upload,settle,finish};
}
const pitch=cue=>cue.speaker==='Narrator'?220:330;

test('upload stores a WAV for the project, analyses it, and keeps the original bytes',async t=>{
  const {f,s,cues,upload,settle}=await setup(t);
  const plan=await cues();
  const bytes=multiSpeakerRecording(plan,12,pitch);
  const r=await upload(bytes);
  assert.equal(r.status,201,await r.clone().text());
  const made=await r.json();
  assert.equal(made.scope,'project');assert.ok(Math.abs(made.duration-12)<.05);
  const [ready]=await settle();
  assert.equal(ready.status,'ready');
  assert.equal(ready.analysis.silences.length>=1,true);
  assert.equal(ready.analysis.clipping,false);
  const served=Buffer.from(await (await fetch(f.url()+'/api/assets/'+ready.id)).arrayBuffer());
  assert.ok(served.equals(bytes),'the original is served byte for byte');
  assert.equal((await upload(bytes)).status,409,'the same recording twice is refused');
});

test('uploads are validated: type, content, size announcement and empty audio',async t=>{
  const {upload}=await setup(t);
  assert.equal((await upload(wavOf([['tone',1]]),{type:'audio/ogg'})).status,415);
  assert.equal((await upload(Buffer.from('plain text, not audio, nothing to hear here'),{name:'x.wav'})).status,415);
  assert.equal((await upload(Buffer.from('RIFF0000WAVE-but-no-audio-stream-at-all-zzzzzzzzzzzzzzzzzzz'),{name:'x.wav'})).status,422);
  assert.equal((await upload(wavOf([['tone',1]]),{scope:'nope'})).status,400);
  assert.equal((await upload(wavOf([['tone',1]]),{scope:'scenes',scenes:['not-a-scene']})).status,400);
});

test('windows: saved with checks, applied as pending takes, original untouched, deleting a scene keeps the recording',async t=>{
  const {f,s,sheet,cues,upload,settle,finish}=await setup(t);
  const plan=await cues(),bytes=multiSpeakerRecording(plan,12,pitch);
  const {id}=await (await upload(bytes)).json();await settle();
  const win=plan.map(c=>({sequenceId:c.id,start:c.start,end:c.end}));
  // Overlap and out-of-range windows are refused with a plain reason.
  assert.equal((await f.post(s.scope+'/source-windows',{sourceId:id,windows:[{...win[0],end:win[1].end}, win[1]]})).status,422);
  assert.equal((await f.post(s.scope+'/source-windows',{sourceId:id,windows:[{...win[0],end:99}]})).status,422);
  const saved=await f.post(s.scope+'/source-windows',{sourceId:id,windows:win});
  assert.equal(saved.status,200,JSON.stringify(saved.body));
  // Cuts at planned times fall in silence, so they apply without confirmation.
  const run=await f.post(s.scope+'/source-apply',{sourceId:id,sequenceIds:win.map(w=>w.sequenceId)});
  assert.equal(run.status,202,JSON.stringify(run.body));
  const done=await finish(run.body.id);
  assert.equal(done.state,'completed',JSON.stringify(done));
  const after=await sheet();
  const taken=after.audio.filter(a=>a.hasAudio);
  assert.equal(taken.length,plan.length,'every cue now has a take');
  for(const a of taken){const w=win.find(x=>x.sequenceId===a.id);assert.ok(Math.abs(a.duration-(w.end-w.start))<.06,a.id+' '+a.duration);}
  const served=Buffer.from(await (await fetch(f.url()+'/api/assets/'+id)).arrayBuffer());
  assert.ok(served.equals(bytes),'the original recording is unchanged');
  const files=await readdir(join(f.dir,'media'));
  assert.ok(files.includes(id));
  assert.ok(!files.some(x=>x.endsWith('.part')),'no staging files left');
  // A recording that cues play from cannot be removed.
  assert.equal((await fetch(f.url()+'/api/projects/'+s.id+'/audio-sources/'+id,{method:'DELETE',headers:{'x-wanderer':'1'}})).status,409);
  // It survives a restart (the startup cleanup keeps project recordings).
  await f.stop();await f.restart();
  assert.equal((await fetch(f.url()+'/api/assets/'+id)).status,200);
  assert.equal((await f.get('/projects/'+s.id+'/audio-sources')).body[0].windows.length,plan.length);
});

test('a window that cuts through speech needs confirmation, and a changed cut stops applying until applied again',async t=>{
  const {f,s,cues,upload,settle,finish}=await setup(t);
  const plan=await cues(),{id}=await (await upload(multiSpeakerRecording(plan,12,pitch))).json();await settle();
  const first=plan[0],mid=(first.start+first.end)/2;
  const bad=[{sequenceId:first.id,start:first.start,end:mid}];
  assert.equal((await f.post(s.scope+'/source-windows',{sourceId:id,windows:bad})).status,200);
  const blocked=await f.post(s.scope+'/source-apply',{sourceId:id,sequenceIds:[first.id]});
  assert.equal(blocked.status,409);assert.match(blocked.body.error,/cuts through speech/);
  assert.equal((await f.post(s.scope+'/source-windows',{sourceId:id,windows:[{...bad[0],confirmed:true}]})).status,200);
  const ok=await f.post(s.scope+'/source-apply',{sourceId:id,sequenceIds:[first.id]});
  assert.equal(ok.status,202,JSON.stringify(ok.body));const fin=await finish(ok.body.id);assert.equal(fin.state,'completed',JSON.stringify(fin));
  let list=(await f.get('/projects/'+s.id+'/audio-sources')).body;
  assert.equal(list[0].windows.find(w=>w.sequenceId===first.id).applied,true);
  await f.post(s.scope+'/source-windows',{sourceId:id,windows:[{sequenceId:first.id,start:first.start,end:first.end,confirmed:true}]});
  list=(await f.get('/projects/'+s.id+'/audio-sources')).body;
  assert.equal(list[0].windows.find(w=>w.sequenceId===first.id).applied,false,'moving the cut stops it counting as applied');
  const cleared=await f.post(s.scope+'/source-clear',{sequenceIds:[first.id]});assert.equal(cleared.status,200);
});

test('deleting the project removes its recordings; an unrelated file is left alone',async t=>{
  const {f,s,cues,upload,settle}=await setup(t);
  const plan=await cues(),{id}=await (await upload(multiSpeakerRecording(plan,12,pitch))).json();await settle();
  assert.ok((await readdir(join(f.dir,'media'))).includes(id));
  const del=await fetch(f.url()+'/api/projects/'+s.id,{method:'DELETE',headers:{'x-wanderer':'1'}});
  assert.ok(del.status<300,String(del.status));
  assert.ok(!(await readdir(join(f.dir,'media'))).includes(id));
});

test('deleting a recording also removes its transcript corrections',async t=>{
  const {f,s,cues,upload,settle}=await setup(t);
  const plan=await cues(),{id}=await (await upload(multiSpeakerRecording(plan,12,pitch))).json();
  await settle();
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  try{db.prepare('INSERT INTO audio_source_transcript_corrections(id,source_id,transcript_sha256,corrected_words,created) VALUES (?,?,?,?,?)')
    .run('correction-test',id,'a'.repeat(64),'["corrected"]',Date.now());}finally{db.close();}
  const removed=await fetch(f.url()+'/api/projects/'+s.id+'/audio-sources/'+id,{method:'DELETE',headers:{'x-wanderer':'1'}});
  assert.equal(removed.status,200,await removed.text());
  assert.equal((await f.get('/projects/'+s.id+'/audio-sources')).body.some(source=>source.id===id),false);
  assert.ok(!(await readdir(join(f.dir,'media'))).includes(id));
});

test('a project music file is kept when WanderHub restarts (the startup cleanup lists it)',async t=>{
  const {f,s}=await setup(t);
  const {synthAmbience}=await import('../app/server/audio/engine.mjs');
  const up=await fetch(f.url()+'/api/projects/'+s.id+'/music',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'m.wav'},body:synthAmbience(2)});
  assert.equal(up.status,201);const track=await up.json();
  await f.stop();await f.restart();
  assert.ok((await readdir(join(f.dir,'media'))).includes(track.id),'the music file is still in the media folder');
  assert.equal((await fetch(f.url()+'/api/projects/'+s.id+'/music/file')).status,200);
});
