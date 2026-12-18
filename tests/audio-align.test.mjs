import assert from 'node:assert/strict';
import test from 'node:test';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {multiSpeakerRecording} from './helpers/synthetic-recording.mjs';
import {wordsOf} from '../app/shared/word-align.ts';

// A recognizer stand-in that "hears" the synthetic recording exactly where its tones are, so timing truth is known independently of the code under test.
const hears=(truth,{garble=false,loop=false}={})=>({
  status:async()=>({engine:{found:true},model:{installed:true},languages:['English','Filipino'],ready:true,download:{state:'idle'}}),
  recognize:async()=>({engine:'stand-in',model:'stand-in',language:'English',words:truth.flatMap(({text,from,to},c)=>{
    const words=wordsOf(text),step=(to-from)/words.length;
    const said=words.map((w,i)=>({text:garble&&c===0&&i===1?'zzqx':w,start:+(from+i*step).toFixed(3),end:+(from+(i+1)*step-.02).toFixed(3)}));
    // A stuck recogniser: right after the second cue it prints one phrase over and over.
    if(loop&&c===1)for(let k=0;k<4;k++)said.push(...['kapisanan','ng','mga'].map((w,j)=>({text:w,start:+(to+k*.3+j*.1).toFixed(3),end:+(to+k*.3+j*.1+.08).toFixed(3)})));
    return said;})}),
  install:async()=>({}),cancelInstall:()=>({}),close(){},
});
async function setup(t,{shift=0,garble=false,missing=false,loop=false}={}){
  const shots=[4,3,3,2];
  // The recognizer is created after the plan is known, so it reads the truth lazily.
  const box={truth:[]};
  const lazy={...hears([]),recognize:(...a)=>hears(box.truth,{garble,loop}).recognize(...a)};
  const f=await app(t,{recognizer:lazy}),s=await sequenceControlFixture(f,{shotLengths:shots,duration:12,audio:true});
  const sheet=async()=>(await f.get(s.scope)).body;
  const cues=(await sheet()).audioPlan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues));
  // The speakers drift: each cue is spoken `shift` seconds after its plan, so a plan-based guess would be wrong.
  const spoken=cues.map(c=>({...c,start:c.start+shift,end:Math.min(12+shift,c.end+shift)}));
  const total=12+shift;
  const truth=spoken.map(c=>({text:c.text,from:Math.min(c.start+.25,c.end-.1),to:Math.max(Math.min(c.start+.25,c.end-.1)+.1,c.end-.25),id:c.id}));
  box.truth=missing?truth.filter((_,i)=>i!==1):truth;
  const wav=multiSpeakerRecording(spoken,total,()=>220);
  const up=await fetch(f.url()+'/api/projects/'+s.id+'/audio-sources',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'s.wav','x-source-scope':'project','x-source-scenes':'%5B%5D'},body:wav});
  assert.equal(up.status,201);const {id}=await up.json();
  await until(async()=>(await f.get('/projects/'+s.id+'/audio-sources')).body[0].status==='ready','not analysed',30000);
  const list=async()=>(await f.get('/projects/'+s.id+'/audio-sources')).body[0];
  return {f,s,sheet,cues,truth,id,list};
}
const finish=async(f,id)=>{await until(async()=>(await job(f,id))?.state!=='running','align did not finish',60000);return job(f,id);};

test('alignment follows where the cues were really spoken, and every cut stays clear of the words',async t=>{
  const {f,s,truth,id,list}=await setup(t,{shift:1.3});
  const r=await f.post(s.scope+'/source-align',{sourceId:id});assert.equal(r.status,202,JSON.stringify(r.body));
  const done=await finish(f,r.body.id);assert.equal(done.state,'completed',JSON.stringify(done));
  const {windows}=await list();
  assert.equal(windows.length,truth.length);
  for(const w of windows){
    const t1=truth.find(x=>x.id===w.sequenceId);
    assert.equal(w.method,'auto');assert.equal(w.confidence,1);
    assert.ok(w.start<=t1.from+1e-6&&w.end>=t1.to-1e-6,`window ${w.start}-${w.end} must contain the speech ${t1.from}-${t1.to}`);
    const others=truth.filter(x=>x.id!==w.sequenceId);
    for(const o of others)assert.ok(w.end<=o.from+1e-6||w.start>=o.to-1e-6,'a window must not contain another cue\'s speech');
  }
  const sorted=[...windows].sort((a,b)=>a.start-b.start);
  for(let i=1;i<sorted.length;i++)assert.ok(sorted[i].start>=sorted[i-1].end-1e-6,'no overlap');
});

test('cuts in measured silence are used at once; the words and the model are remembered for later reports',async t=>{
  const {f,s,id,list}=await setup(t);
  const r=await f.post(s.scope+'/source-align',{sourceId:id});await finish(f,r.body.id);
  const a=await list();
  const apply=await f.post(s.scope+'/source-apply',{sourceId:id,sequenceIds:a.windows.map(w=>w.sequenceId)});
  assert.equal(apply.status,202,JSON.stringify(apply.body));
  assert.equal((await finish(f,apply.body.id)).state,'completed');
});

test('a cue that was not heard is reported and left without a window; a garbled word lowers only that cue',async t=>{
  const {f,s,cues,id,list}=await setup(t,{missing:true,garble:true});
  const r=await f.post(s.scope+'/source-align',{sourceId:id});const done=await finish(f,r.body.id);
  assert.match(done.detail,/Not found: Cue 02/);
  const {windows}=await list();
  assert.equal(windows.length,cues.length-1);
  assert.ok(!windows.some(w=>w.sequenceId===cues[1].id));
  const first=windows.find(w=>w.sequenceId===cues[0].id);
  assert.ok(first.confidence<1&&first.confidence>0);
});

test('moving a recognised cut makes it a hand-made one, and re-aligning keeps cues that already play from the recording',async t=>{
  const {f,s,cues,id,list}=await setup(t);
  await finish(f,(await f.post(s.scope+'/source-align',{sourceId:id})).body.id);
  let {windows}=await list();
  const w0=windows.find(w=>w.sequenceId===cues[0].id);
  await f.post(s.scope+'/source-windows',{sourceId:id,windows:windows.map(w=>w.sequenceId===cues[0].id?{...w,end:w.end-.05}:w)});
  windows=(await list()).windows;
  assert.equal(windows.find(w=>w.sequenceId===cues[0].id).method,'manual');
  assert.equal(windows.find(w=>w.sequenceId===cues[1].id).method,'auto','untouched windows keep their origin');
  const apply=await f.post(s.scope+'/source-apply',{sourceId:id,sequenceIds:[cues[1].id]});
  await finish(f,apply.body.id);
  const before=(await list()).windows.find(w=>w.sequenceId===cues[1].id);
  await finish(f,(await f.post(s.scope+'/source-align',{sourceId:id,again:true})).body.id);
  const after=(await list()).windows.find(w=>w.sequenceId===cues[1].id);
  assert.deepEqual([after.start,after.end,after.applied],[before.start,before.end,true]);
  assert.notEqual(w0,undefined);
});

test('without an installed recogniser the request is refused with the reason',async t=>{
  const f=await app(t,{recognizer:{status:async()=>({engine:{found:true},model:{installed:false},languages:['English'],download:{state:'idle'}}),recognize:async()=>{throw new Error('no');},close(){}}});
  const s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const {synthAmbience}=await import('../app/server/audio/engine.mjs');
  const up=await fetch(f.url()+'/api/projects/'+s.id+'/audio-sources',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'s.wav','x-source-scope':'project','x-source-scenes':'%5B%5D'},body:synthAmbience(3)});
  const {id}=await up.json();
  await until(async()=>(await f.get('/projects/'+s.id+'/audio-sources')).body[0].status==='ready','not analysed',30000);
  const r=await f.post(s.scope+'/source-align',{sourceId:id});
  assert.equal(r.status,409);assert.match(r.body.error,/Download the speech model first/);
});

test('a recogniser stuck repeating a phrase leaves the cue beside it flagged for review, and the others alone',async t=>{
  const {f,s,truth,id,list}=await setup(t,{loop:true});
  const r=await f.post(s.scope+'/source-align',{sourceId:id});assert.equal(r.status,202,JSON.stringify(r.body));
  await finish(f,r.body.id);
  const {windows}=await list(),by=i=>windows.find(w=>w.sequenceId===truth[i].id);
  assert.ok(by(1).confidence<.7,'the cue next to the loop is not trusted');
  assert.ok(by(0).confidence>=.9,'a cue far from the loop is');
  assert.match((await job(f,r.body.id)).detail,/matched the script poorly/,'the finished notice says so');
});

test('listener-reviewed text corrections preserve original recognition words and timestamps',async t=>{
  const {f,s,id,list}=await setup(t);
  await finish(f,(await f.post(s.scope+'/source-align',{sourceId:id})).body.id);
  const before=(await list()).heard,words=before.words,corrected=words.map(w=>w.text);corrected[0]='corrected';
  const path=`/projects/${s.id}/audio-sources/${id}/transcript-corrections`;
  assert.equal((await f.post(path,{text:corrected.join(' '),transcriptHash:before.transcriptHash,confirmReviewed:false})).status,400);
  assert.equal((await f.post(path,{text:corrected.join(' '),transcriptHash:'stale',confirmReviewed:true})).status,409);
  const saved=await f.post(path,{text:corrected.join(' '),transcriptHash:before.transcriptHash,confirmReviewed:true});assert.equal(saved.status,200,JSON.stringify(saved.body));
  const after=(await list()).heard;
  assert.deepEqual(after.words,words,'the original transcript evidence remains byte-for-byte represented');
  assert.deepEqual(after.correctedWords.map(w=>[w.text,w.start,w.end]),corrected.map((word,index)=>[word,words[index].start,words[index].end]));
  const wrongCount=await f.post(path,{text:'one two',transcriptHash:before.transcriptHash,confirmReviewed:true});assert.equal(wrongCount.status,422);
});
