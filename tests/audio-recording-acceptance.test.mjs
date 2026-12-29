import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {passVideoCheck} from './helpers/pass-video-check.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {multiSpeakerRecording} from './helpers/synthetic-recording.mjs';
import {analyseFile} from '../app/server/audio/source-analysis.mjs';
import {probe} from '../app/server/export/native.mjs';
import {wordsOf} from '../app/shared/word-align.ts';

// External audio Phase 5: one uploaded recording, aligned and cut into cues, reaches the preview and the exported file at the right times,
// with caption words taken from the recording and the final audio as long as the video.
const fps=30;
test('an aligned recording plays at the planned times in the export, captions get word times, and the audio is as long as the video',async t=>{
  const box={words:[]};
  const recognizer={status:async()=>({engine:{found:true},model:{installed:true},languages:['English'],download:{state:'idle'}}),
    recognize:async()=>({engine:'stand-in',model:'stand-in',language:'English',words:box.words}),install:async()=>({}),cancelInstall:()=>({}),close(){}};
  const f=await app(t,{recognizer}),setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const sheet=async()=>(await f.get(setup.scope)).body;
  const cues=(await sheet()).audioPlan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues));
  // Truth: each cue is spoken from a quarter second after its slot starts to a quarter second before it ends.
  const spoken=cues.map(c=>({id:c.id,text:c.text,from:c.start+.25,to:c.end-.25}));
  box.words=spoken.flatMap(c=>{const w=wordsOf(c.text),step=(c.to-c.from)/w.length;return w.map((text,i)=>({text,start:c.from+i*step,end:c.from+(i+1)*step-.02}));});
  const up=await fetch(f.url()+'/api/projects/'+setup.id+'/audio-sources',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'session.wav','x-source-scope':'project','x-source-scenes':'%5B%5D'},
    body:multiSpeakerRecording(cues,12,()=>220)});
  assert.equal(up.status,201);const {id:sourceId}=await up.json();
  const finish=async jobId=>{await until(async()=>(await job(f,jobId))?.state!=='running','job did not finish',90000);const j=await job(f,jobId);assert.equal(j.state,'completed',JSON.stringify(j));return j;};
  await until(async()=>(await f.get('/projects/'+setup.id+'/audio-sources')).body[0].status==='ready','not analysed',30000);
  await finish((await f.post(setup.scope+'/source-align',{sourceId})).body.id);
  const {windows}=(await f.get('/projects/'+setup.id+'/audio-sources')).body[0];
  assert.equal(windows.length,cues.length);
  const apply=await f.post(setup.scope+'/source-apply',{sourceId,sequenceIds:windows.map(w=>w.sequenceId)});
  assert.equal(apply.status,202,JSON.stringify(apply.body));await finish(apply.body.id);
  const report=(await sheet()).syncReport;
  assert.equal(report.summary['in-sync'],cues.length,JSON.stringify(report.rows.map(r=>[r.number,r.status,r.detail])));
  // Preview, approval, composition and a real export.
  const review=await f.post(`/projects/${setup.id}/sequences/preview`,{all:true,fps});
  assert.equal(review.status,200,JSON.stringify(review.body).slice(0,300));
  // The preview's master audio is the same plan as the export: every cue plays once, from its own file, at its slot.
  // Caption words come from the recording: in each shot the first word starts a quarter second into the cue, as it was spoken (shot time).
  const found=[];(function walk(v){if(Array.isArray(v)){v.forEach(walk);return;}if(v&&typeof v==='object'){if(Array.isArray(v.words)&&v.words[0]?.text)found.push(v.words);Object.values(v).forEach(walk);}})(review.body);
  for(const c of cues)assert.ok(found.some(words=>Math.abs(words[0].start-(c.shotStart+.25))<.03),'caption words for '+c.id+': '+JSON.stringify(found.map(w=>[w.length,w[0].start])));
  assert.equal(found.reduce((n,w)=>n+w.length,0),cues.reduce((n,c)=>n+c.text.split(/\s+/).filter(Boolean).length,0),'every word of every cue has a time');
  const master=review.body.master?.sceneCues??[];
  assert.ok(!JSON.stringify(review.body).includes(sourceId),'the whole recording is never played beside its windows');
  assert.ok(master.every(c=>!c.src.includes(sourceId)));
  assert.equal((await f.post(`/projects/${setup.id}/sequences/approve-shots`,{expectedVersions:review.body.reviewVersions,fps})).status,200);
  assert.equal((await f.post(`/projects/${setup.id}/compose/approve`,{fps})).status,200);
  await passVideoCheck((path,body)=>body?f.post(path,body):f.get(path),setup.id);
  const started=await f.post(`/projects/${setup.id}/export`,{sceneId:null,resolution:'720p',fps,quality:'draft',captions:'off',transition:'Cut'});
  assert.equal(started.status,202,JSON.stringify(started.body).slice(0,300));
  await until(async()=>{const j=await job(f,started.body.id);if(j&&['failed','interrupted','cancelled'].includes(j.state))assert.fail(JSON.stringify(j));return j?.state==='completed';},'export',240000);
  const file=join(f.dir,'exports',started.body.id+'.mp4'),info=await probe(file);
  const video=info.streams.find(s=>s.codec_type==='video'),audio=info.streams.find(s=>s.codec_type==='audio');
  assert.ok(audio,'the export has audio');
  assert.ok(Math.abs(+audio.duration-+video.duration)<=1/fps+.05,`audio ${audio.duration}s and video ${video.duration}s differ by more than a frame`);
  assert.ok(Math.abs(+info.format.duration-12)<.1);
  // The exported speech sits where the recording had it: loud in the middle of each cue, quiet at every slot edge between cues.
  const heard=await analyseFile(file,{duration:+audio.duration});
  const quiet=at=>heard.silences.some(s=>at>=s.start-.02&&at<=s.end+.02);
  for(const c of spoken)assert.equal(quiet((c.from+c.to)/2),false,'speech is present in the middle of '+c.id);
  for(const c of spoken.slice(0,-1))assert.equal(quiet(c.to+.2),true,'a gap follows '+c.id+' where the recording was quiet');
});
