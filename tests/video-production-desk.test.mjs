// What Video Production can change about a finished video: captions and recordings, without approving every shot again.
import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {synthAmbience} from '../app/server/audio/engine.mjs';

const fps=30;
async function finished(t){
  const f=await app(t),setup=await sequenceControlFixture(f,{shotLengths:[4,3,3,2],duration:12,audio:true}),base=setup.scope;let n=0;
  const sceneId=(await f.state()).scenes.find(s=>s.project_id===setup.id).id,sheet=async()=>(await f.get(base)).body,ok=async(path,body)=>{const r=await f.post(path,body);assert.equal(r.status,200,path+' '+JSON.stringify(r.body).slice(0,300));return r.body;};
  /** Gives a line a recording, or a new take when it has one. */
  const record=async(sequenceId,seconds)=>{
    const known=new Set((await f.state()).assets.map(a=>a.id)),sent=await fetch(f.url()+'/api/scenes/'+sceneId+'/sound/import/effect',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'take'+n},body:synthAmbience(seconds+(n++)*.001)});assert.equal(sent.status,201);
    const sourceId=(await f.state()).assets.find(a=>!known.has(a.id)&&a.mime==='audio/wav'&&a.scene_id===sceneId).id,r=await f.post(base+'/audio',{sourceId,sequenceId});assert.equal(r.status,202,JSON.stringify(r.body));
    await until(async()=>(await job(f,r.body.id))?.state!=='running','the recording did not finish',60_000);return (await sheet()).audio.find(a=>a.id===sequenceId);
  };
  for(const a of (await sheet()).audio)if(!a.hasAudio)await record(a.id,.8);
  const approveShots=async()=>ok(base+'/approve-shots',{expectedVersions:(await ok(base+'/preview',{all:true,fps})).reviewVersions,fps});
  await approveShots();await ok(`/projects/${setup.id}/compose/approve`,{fps});
  const master=async()=>(await ok(base+'/preview',{all:true,composition:true,fps})).shots,approvals=async()=>{const {approvals:a}=await sheet();return [a.visuals,a.compose];};
  assert.deepEqual(await approvals(),[true,true]);
  return {dir:f.dir,setup,base,sheet,ok,record,master,approvals,approveShots,post:f.post};
}

test('a caption style or corrected words reach the finished video, and every approval is kept',{timeout:120_000},async t=>{
  const f=await finished(t),before=await f.master();
  await f.ok(f.base+'/caption-style',{scope:'project',targetId:'',revision:0,style:{enabled:true,preset:'boxed',size:'large',position:1}});
  assert.deepEqual(await f.approvals(),[true,true]);const styled=await f.master();
  assert.ok(styled.every(q=>q.captionLook.size==='large'&&q.captionLook.position===1),JSON.stringify(styled.map(q=>q.captionLook)));
  assert.deepEqual(styled.map(q=>q.audio),before.map(q=>q.audio));
  const row=(await f.sheet()).captions.cues.find(c=>c.assetId);
  await f.ok(f.base+'/caption-cues',{sequenceId:row.sequenceId,assetId:row.assetId,revision:row.revision,cues:[{start:0,end:.7,text:'Bagong salita'}]});
  assert.deepEqual(await f.approvals(),[true,true]);assert.ok((await f.master()).some(q=>q.cues.some(c=>c.text==='Bagong salita')));
  await f.ok(f.base+'/caption-style',{scope:'project',targetId:'',revision:1,style:null});assert.deepEqual(await f.approvals(),[true,true]);
  // A refused change leaves everything as it was.
  assert.equal((await f.post(f.base+'/caption-style',{scope:'project',targetId:'',revision:9,style:{enabled:false}})).status,409);assert.deepEqual(await f.approvals(),[true,true]);
});
test('a saved timeline keeps its cuts when the captions change',{timeout:120_000},async t=>{
  const f=await finished(t),list=await f.master(),edits=list.map((q,i)=>({id:q.id,start:i?0:.5,end:q.seconds}));
  await f.ok(f.base+'/composition',{version:0,edits});await f.ok(`/projects/${f.setup.id}/compose/approve`,{fps});
  await f.ok(f.base+'/caption-style',{scope:'project',targetId:'',revision:0,style:{enabled:true,size:'small'}});
  assert.deepEqual(await f.approvals(),[true,true]);const [first]=await f.master();assert.equal(first.seconds,list[0].seconds-.5);assert.equal(first.captionLook.size,'small');
});
test('a recording approved in Video Production keeps its shot approved; one that is too long does not',{timeout:120_000},async t=>{
  const f=await finished(t),lines=(await f.sheet()).audio.filter(a=>a.kind==='narration'),[line]=lines,playing=async()=>(await f.master()).some(q=>q.audio.some(a=>a.src===wanted));let wanted;
  wanted=(await f.record(line.id,.6)).pending.assetId;assert.equal(await playing(),false,'a take waits to be heard first');
  await f.ok(f.base+'/audio-accept',{sequenceId:line.id,assetId:wanted,keepShots:true});assert.deepEqual(await f.approvals(),[true,true]);assert.equal(await playing(),true);
  // Elsewhere, such as in Scene Production, a changed shot is looked at again as before.
  wanted=(await f.record(line.id,.5)).pending.assetId;await f.ok(f.base+'/audio-accept',{sequenceId:line.id,assetId:wanted});assert.deepEqual(await f.approvals(),[false,false]);
  await f.approveShots();await f.ok(`/projects/${f.setup.id}/compose/approve`,{fps});
  await f.record(line.id,30);assert.equal((await f.post(f.base+'/audio-accept',{all:true,fitting:true,keepShots:true})).status,409,'only what fits is taken');assert.deepEqual(await f.approvals(),[true,true]);
  const said=await f.ok(f.base+'/audio-accept',{all:true,keepShots:true});assert.match(said.message,/1 shot needs approval again: .*longer/);assert.deepEqual(await f.approvals(),[false,false]);
});
test('captions that run ahead of the voice are found, and are put on its real words without another approval',{timeout:120_000},async t=>{
  const f=await finished(t),line=(await f.sheet()).audio.find(a=>a.kind==='narration'),row=async()=>(await f.sheet()).captions.cues.find(c=>c.sequenceId===line.id);
  assert.ok(!(await row()).late);
  // As older recordings are saved: the words were timed by the voice, the captions were not.
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite')),at='FROM sequence_audio WHERE sequence_id=?',meta=JSON.parse(db.prepare('SELECT metadata '+at).get(line.id).metadata);
  const words=['Una','dalawa'].map((word,i)=>({word,start:.45+i*.15,end:.55+i*.15}));
  db.prepare('UPDATE sequence_audio SET metadata=? WHERE sequence_id=?').run(JSON.stringify({...meta,words,captions:[{start:0,end:.7,text:'Una dalawa'}]}),line.id);db.close();
  assert.equal((await row()).late,true);
  const said=await f.ok(f.base+'/caption-fit',{});assert.equal(said.matched,1);assert.match(said.message,/follow the voice now/);
  const fixed=await row();assert.ok(!fixed.late);assert.ok(Math.abs(fixed.cues[0].start-.45)<.1,JSON.stringify(fixed.cues));assert.deepEqual(await f.approvals(),[true,true]);
});
