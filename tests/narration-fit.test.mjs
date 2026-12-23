// Trimming and speeding up a narration take so it fits its shot. Recordings are generated locally with known silence.
import assert from 'node:assert/strict';
import test from 'node:test';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {wavOf} from './helpers/synthetic-recording.mjs';

async function setup(t){
  const f=await app(t),s=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true});
  const sheet=async()=>(await f.get(s.scope)).body;
  const cues=(await sheet()).audioPlan.scenes.flatMap(x=>x.shots.flatMap(q=>q.cues));
  const sceneId=(await f.state()).scenes.find(x=>x.project_id===s.id).id;
  const wait=async id=>{await until(async()=>(await job(f,id))?.state!=='running','job did not finish',60000);return job(f,id);};
  const row=async i=>(await sheet()).syncReport.rows.find(r=>r.cueId===cues[i].id);
  const cue=async i=>(await sheet()).audio.find(a=>a.id===cues[i].id);
  /** Give cue i a recording of `lead` quiet, `speech` tone and `tail` quiet. */
  const give=async(i,lead,speech,tail=.05)=>{
    const before=new Set((await f.state()).assets.map(a=>a.id));
    const up=await fetch(f.url()+'/api/scenes/'+sceneId+'/sound/import/effect',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'cue'+i},body:wavOf([...(lead?[['quiet',lead]]:[]),[220,speech],...(tail?[['quiet',tail]]:[])])});
    assert.equal(up.status,201);
    const asset=(await f.state()).assets.find(a=>!before.has(a.id));
    const r=await f.post(s.scope+'/audio',{sourceId:asset.id,sequenceId:cues[i].id});
    assert.equal(r.status,202,JSON.stringify(r.body));
    assert.equal((await wait(r.body.id)).state,'completed');
    return (await cue(i)).assetId;
  };
  const fit=async body=>{const r=await f.post(s.scope+'/audio-fit',body);return r.status===202?{...r,job:await wait(r.body.id)}:r;};
  return {f,s,sheet,cues,row,cue,give,fit};
}
const near=(actual,expected,within=.12)=>assert.ok(Math.abs(actual-expected)<=within,`${actual} is not within ${within} of ${expected}`);

test('dead air alone is cut when that is enough, with no speed change',async t=>{
  const x=await setup(t),slot=(await x.give(0,1.2,3),(await x.row(0)).slot);
  assert.equal((await x.row(0)).status,'too-long');
  const r=await x.fit({auto:true});
  assert.equal(r.job.state,'completed',JSON.stringify(r.job));
  const cue=await x.cue(0);
  assert.equal(cue.overlong,false);assert.ok(cue.duration<=slot+1/24);
  assert.equal(cue.fit.speed,1);assert.ok(cue.fit.trimStart>.1&&cue.fit.trimStart<=1.2,'only silence is cut');
  assert.equal((await x.row(0)).status,'in-sync');
});

test('a line still slightly over after trimming is sped up, within 1.15x',async t=>{
  const x=await setup(t);await x.give(0,.5,4.3);
  const r=await x.fit({auto:true});
  assert.equal(r.job.state,'completed',JSON.stringify(r.job));
  const cue=await x.cue(0);
  assert.equal(cue.overlong,false);assert.ok(cue.fit.speed>1.05&&cue.fit.speed<=1.15,String(cue.fit.speed));
});

test('a line that would need more than 1.15x is left exactly as it was and named',async t=>{
  const x=await setup(t),asset=await x.give(0,.2,5.6);
  const r=await x.fit({auto:true});
  assert.equal(r.status,202);assert.equal(r.job.state,'completed');
  assert.match(r.job.detail,/Cue 01/);assert.match(r.job.detail,/shorter words or a longer shot/);
  const cue=await x.cue(0);
  assert.equal(cue.assetId,asset);assert.equal(cue.fit,null);
});

test('a line that already fits is not touched by Fix all',async t=>{
  const x=await setup(t),fine=await x.give(1,.6,1.5);await x.give(0,1.2,3);
  await x.fit({auto:true});
  assert.equal((await x.cue(1)).assetId,fine);
});

test('with nothing too long, Fix all says so',async t=>{
  const x=await setup(t);await x.give(0,.2,2);
  const r=await x.fit({auto:true});
  assert.equal(r.status,409);assert.match(r.body.error,/No line here is too long/);
});

test('one line can be trimmed and sped up by hand, always measured from the original recording',async t=>{
  const x=await setup(t),original=await x.give(0,1,3,.5);
  let r=await x.fit({sequenceId:x.cues[0].id,trimStart:.5,trimEnd:4.2,speed:1.25});
  assert.equal(r.job.state,'completed',JSON.stringify(r.job));
  let cue=await x.cue(0);
  near(cue.duration,3.7/1.25);assert.deepEqual(cue.fit,{trimStart:.5,trimEnd:4.2,speed:1.25,original,originalDuration:cue.fit.originalDuration});
  near(cue.fit.originalDuration,4.5,.02);
  r=await x.fit({sequenceId:x.cues[0].id,trimStart:.8,trimEnd:4.1,speed:1});
  cue=await x.cue(0);
  near(cue.duration,3.3);assert.equal(cue.fit.original,original,'a second adjustment does not stack on the first');
});

test('caption times move with the trim and the speed',async t=>{
  const x=await setup(t);await x.give(0,1,3,.5);
  await x.fit({sequenceId:x.cues[0].id,trimStart:1,trimEnd:4,speed:1.25});
  const caps=(await x.sheet()).captions.cues.find(c=>c.sequenceId===x.cues[0].id).cues;
  assert.ok(caps.length);
  for(const c of caps)assert.ok(c.start>=0&&c.end<=2.4+.05&&c.end>=c.start,JSON.stringify(caps));
});

test('the volume chosen for a line survives',async t=>{
  const x=await setup(t),asset=await x.give(0,1,3);
  assert.equal((await x.f.post(x.s.scope+'/audio-mix',{sequenceId:x.cues[0].id,assetId:asset,revision:0,gain:.4})).status,200);
  await x.fit({auto:true});
  assert.equal((await x.cue(0)).mix.gain,.4);
});

test('back to original restores the recording that was there first',async t=>{
  const x=await setup(t),original=await x.give(0,1.2,3);
  await x.fit({auto:true});
  const r=await x.f.post(x.s.scope+'/audio-fit',{sequenceId:x.cues[0].id,reset:true});
  assert.equal(r.status,200,JSON.stringify(r.body));
  const cue=await x.cue(0);
  assert.equal(cue.assetId,original);assert.equal(cue.fit,null);
});

test('a scene can have its dead air cut and its speed set in one go',async t=>{
  const x=await setup(t);await x.give(0,1,2);await x.give(1,.8,1.6);
  const sceneId=(await x.sheet()).shots[0].sceneId;
  let r=await x.fit({sceneId,silence:true});
  assert.equal(r.job.state,'completed',JSON.stringify(r.job));
  let a=await x.cue(0),b=await x.cue(1);
  assert.ok(a.fit.trimStart>.8&&b.fit.trimStart>.6);assert.equal(a.fit.speed,1);
  r=await x.fit({sceneId,speed:1.1});
  a=await x.cue(0);
  assert.equal(a.fit.speed,1.1);assert.ok(a.fit.trimStart>.8,'setting the speed keeps the trim');
});

test('impossible adjustments are refused',async t=>{
  const x=await setup(t);await x.give(0,1,3);
  const id=x.cues[0].id;
  for(const body of [{sequenceId:id,trimStart:0,trimEnd:4,speed:3},{sequenceId:id,trimStart:3,trimEnd:2,speed:1},{sequenceId:id,trimStart:0,trimEnd:99,speed:1},{sequenceId:id,trimStart:-1,trimEnd:3,speed:1},{sceneId:'nope',speed:1.1},{}])
    assert.ok([400,404,409].includes((await x.f.post(x.s.scope+'/audio-fit',body)).status),JSON.stringify(body));
});

test('the silence in a recording can be read, for the trim sliders',async t=>{
  const x=await setup(t);await x.give(0,1,3,.6);
  const r=await x.f.post(x.s.scope+'/audio-fit',{sequenceId:x.cues[0].id,measure:true});
  assert.equal(r.status,200,JSON.stringify(r.body));
  near(r.body.speechStart,1);near(r.body.speechEnd,4);near(r.body.duration,4.6,.03);
});

test('silence is trimmed from lines waiting for review, and the original can still be brought back',async t=>{
  const x=await setup(t),inVideo=await x.give(0,0,2,0);await x.give(0,1.2,1.5,.6);
  await x.give(1,0,2,0);await x.give(1,0,1.5,0);
  const [long,plain]=[await x.cue(0),await x.cue(1)];near(long.pending.duration,3.3);assert.equal(long.pending.trimmed,false);
  const r=await x.fit({waiting:true});
  assert.equal(r.job.state,'completed',JSON.stringify(r.job));assert.match(r.job.detail,/1 line trimmed\. 1 line had no silence to cut\./);
  const cue=await x.cue(0),other=await x.cue(1);
  near(cue.pending.duration,1.66);assert.equal(cue.pending.trimmed,true);assert.equal(cue.assetId,inVideo,'nothing in the video changes before approval');
  assert.equal(other.pending.assetId,plain.pending.assetId,'a line with no silence keeps its recording');assert.equal(other.pending.trimmed,true);
  assert.equal((await x.fit({waiting:true})).status,409,'nothing is left to trim');
  assert.equal((await x.f.post(x.s.scope+'/audio-accept',{sequenceId:x.cues[0].id,assetId:cue.pending.assetId})).status,200);
  assert.equal((await x.cue(0)).assetId,cue.pending.assetId);
  assert.equal((await x.f.post(x.s.scope+'/audio-fit',{sequenceId:x.cues[0].id,reset:true})).status,200);
  assert.equal((await x.cue(0)).assetId,long.pending.assetId,'back to the recording as it was spoken');
});
