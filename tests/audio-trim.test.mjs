// Trimming a library sound: a new file, the original untouched, AI speech still marked, and the copy outlives its original.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app,until} from './helpers/app-fixtures.mjs';
import {wavOf} from './helpers/synthetic-recording.mjs';

const recognizer={status:async()=>({engine:{found:false},model:{installed:false},languages:[],download:{state:'idle'}})};
const settled=f=>until(async()=>(await f.state()).jobs.every(j=>j.state!=='running'),'work did not finish',40000);
const head={'x-wanderer':'1'},api=f=>f.url()+'/api/audio-production/library';
const send=async(f,bytes,name,type)=>{const made=await(await fetch(api(f),{method:'POST',headers:{...head,'content-type':type,'x-file-name':name},body:bytes})).json();await settled(f);return made;};
const list=async f=>(await f.get('/audio-production/library')).body,sha=b=>createHash('sha256').update(b).digest('hex');
const trim=(f,id,start,end)=>f.post(`/audio-production/library/${id}/trim`,{start,end}),del=(f,id)=>fetch(api(f)+'/'+id,{method:'DELETE',headers:head});
const bytesOf=async(f,id)=>Buffer.from(await(await fetch(`${api(f)}/${id}/file`)).arrayBuffer());

test('a part is kept as a new file, an MP3 stays an MP3, and the original is untouched',async t=>{
  const f=await app(t,{recognizer}),work=await mkdtemp(join(tmpdir(),'trim-'));t.after(()=>rm(work,{recursive:true,force:true}));
  const mp3=join(work,'a.mp3');execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=f=330:d=8','-c:a','libmp3lame',mp3]);
  const song=await readFile(mp3),wav=wavOf([['tone',5]]),made=[await send(f,song,'Gitara.mp3','audio/mpeg'),await send(f,wav,'Boses.wav','audio/wav')];
  for(const [i,mime] of ['audio/mpeg','audio/wav'].entries()){
    const {status,body}=await trim(f,made[i].id,1,3.5);assert.equal(status,201,JSON.stringify(body));
    assert.deepEqual([body.role,body.mime,body.sourceId,body.synthetic],['trimmed',mime,made[i].id,false]);assert.match(body.name,/trimmed 0-01 to 0-04\.(mp3|wav)$/);
    const at=join(work,'out'+i);await (await import('node:fs/promises')).writeFile(at,await bytesOf(f,body.id));
    const real=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',at]));assert.ok(Math.abs(real-2.5)<.1,`${mime} is ${real}s long`);
  }
  assert.equal(sha(await bytesOf(f,made[0].id)),sha(song));assert.equal((await f.state()).jobs.filter(j=>j.name==='Trimming audio'&&j.state==='completed').length,2);
});
test('a trim that keeps nothing, everything, too much or the same part again is refused',async t=>{
  const f=await app(t,{recognizer}),{id,duration}=await send(f,wavOf([['tone',5]]),'Boses.wav','audio/wav');
  for(const [start,end] of [[0,duration],[2,2],[3,1],[-1,2],[0,9],['a',2]])assert.equal((await trim(f,id,start,end)).status,400,`${start}-${end}`);
  assert.equal((await trim(f,id,0,2)).status,201);assert.equal((await trim(f,id,0,2)).status,409);assert.equal((await list(f)).length,2,'nothing else was kept');
});
test('a trimmed copy stays when its original is deleted, also a copy of an enhanced copy, and AI speech still says so',async t=>{
  const f=await app(t,{recognizer}),voice=await send(f,wavOf([['tone',5]]),'Boses.wav','audio/wav'),ai=await send(f,wavOf([['tone',4]]),'AI.wav','audio/wav');
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));db.prepare("UPDATE audio_library SET role='generated' WHERE id=?").run(ai.id);db.close();
  await f.post(`/audio-production/library/${voice.id}/enhance`,{preset:'loudness'});await settled(f);
  const enhanced=(await list(f)).find(e=>e.role==='enhanced'),one=(await trim(f,voice.id,0,2)).body,two=(await trim(f,enhanced.id,0,3)).body,three=(await trim(f,ai.id,0,2)).body,again=(await trim(f,three.id,0,1)).body;
  assert.ok(three.synthetic&&again.synthetic);
  for(const id of [voice.id,ai.id]){const gone=await del(f,id);assert.equal(gone.status,200,await gone.text());}
  const left=Object.fromEntries((await list(f)).map(e=>[e.id,e]));assert.deepEqual(Object.keys(left).sort(),[one.id,two.id,three.id,again.id].sort());
  assert.deepEqual([one,two,three,again].map(e=>left[e.id].synthetic),[false,false,true,true]);assert.ok((await bytesOf(f,one.id)).length>1000);
  // The same bytes added by hand and a copy without its original can live side by side.
  assert.equal((await del(f,three.id)).status,200);assert.ok((await list(f)).find(e=>e.id===again.id).synthetic);
});
