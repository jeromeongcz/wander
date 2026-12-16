// Story DNA from text references, against a fake provider: no real request is ever made.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { app, until } from './helpers/app-fixtures.mjs';
import { CreativeError } from '../app/server/creative/providers.mjs';

const codex={provider:'Codex',model:'fixture-model',reasoning:'default'};
const key='Codex|fixture-model|default';
const analysis=hook=>({hook,premisePresentation:'p',informationWithheld:'i',storyMechanism:'m',escalation:'e',foreshadowing:'f',revelation:'r',endingTechnique:'end',
  charactersAndStakes:'c',emotionalAnchor:'a',humor:'h',narrationStyle:'n',pacing:'pace',visualStorytelling:'v',doNotCopy:['the lantern']});

function provider(){
  const p={prompts:[],fail:null,hold:null,combines:0};
  p.adapters={Codex:{catalog:async()=>[{id:'fixture-model',label:'Fixture',reasoning:['default']}],
    generate:async(route,prompt,schema,max,signal)=>{
      p.prompts.push(prompt);
      if(p.hold)await new Promise((resolve,reject)=>{signal.addEventListener('abort',()=>reject(new Error('aborted')));void p.hold.then(resolve);});
      const problem=p.fail?.(prompt);
      if(problem)throw problem;
      const combine='guidance' in schema.properties;
      const result=combine?{name:'Fixture',guidance:'Guidance '+(++p.combines),doNotCopy:['a lantern town']}:analysis('hook');
      return {result,actualModel:'fixture-model',actualReasoning:null,usage:{input:100,output:20,reasoning:null}};
    }}};
  return p;
}
async function setup(t,{texts=['First story text.','Second story text.']}={}){
  const p=provider(),f=await app(t,{creativeAdapters:p.adapters});
  assert.equal((await f.post('/ai/routes',{default:codex,overrides:{}})).status,200);
  const base='/discovery/dna';
  const get=async path=>(await fetch(f.url()+'/api'+base+path)).json();
  const del=path=>fetch(f.url()+'/api'+base+path,{method:'DELETE',headers:{'x-wanderer':'1'}}).then(async r=>({status:r.status,body:await r.json()}));
  const id=(await f.post(base,{name:'Town stories'})).body.id;
  if(texts.length)assert.equal((await f.post(`${base}/${id}/references`,{items:texts.map((text,i)=>({title:'Ref '+(i+1),text}))})).status,201);
  const read=()=>get('/'+id);
  const build=(body={})=>f.post(`${base}/${id}/build`,{confirmRoute:key,...body});
  const finished=jobId=>until(async()=>{const j=(await f.state()).jobs.find(j=>j.id===jobId);return j&&j.state!=='running'?j:null;},'job did not finish');
  const built=async body=>{const r=await build(body);assert.equal(r.status,202,JSON.stringify(r.body));return finished(r.body.jobId);};
  return {f,p,id,get,del,read,build,built,finished,at:(path,body)=>f.post(`${base}/${id}${path}`,body)};
}

test('a profile starts as a draft and lists with its references',async t=>{
  const s=await setup(t);
  const {profiles}=await s.get('');
  assert.deepEqual(profiles.map(x=>[x.name,x.status,x.references]),[['Town stories','draft',2]]);
  const full=await s.read();
  assert.deepEqual(full.references.map(r=>[r.title,r.text,r.edited,r.analyzed]),[['Ref 1','First story text.',false,false],['Ref 2','Second story text.',false,false]]);
  assert.equal(full.revision,null);
});

test('names and reference text are checked, and too much text is refused whole rather than cut',async t=>{
  const s=await setup(t,{texts:[]});
  assert.equal((await s.f.post('/discovery/dna',{name:'  '})).status,400);
  assert.equal((await s.at('/references',{items:[]})).status,400);
  const long=await s.at('/references',{items:[{title:'ok',text:'fine'},{title:'Huge',text:'x'.repeat(100_001)}]});
  assert.equal(long.status,400);
  assert.match(long.body.error,/Huge.*100,000/);
  assert.equal((await s.read()).references.length,0,'nothing from a refused batch is kept');
});

test('nothing is sent before the route is confirmed',async t=>{
  const s=await setup(t);
  assert.equal((await s.f.post(`/discovery/dna/${s.id}/build`,{})).status,409);
  assert.equal(s.p.prompts.length,0);
});

test('building reads each reference once, combines them into version 1 and is reported as a job',async t=>{
  const s=await setup(t);
  const job=await s.built();
  assert.equal(job.state,'completed');
  assert.deepEqual([job.process,job.name,job.route.provider,job.done,job.total],['story-dna','Story DNA','Codex',3,3]);
  assert.equal(s.p.prompts.length,3);
  assert.ok(s.p.prompts[0].includes('First story text.')&&!s.p.prompts[0].includes('Second story text.'));
  assert.ok(!s.p.prompts[2].includes('story text.'),'the combine request gets analyses, not transcripts');
  assert.match(s.p.prompts[2],/big/i);
  const full=await s.read();
  assert.equal(full.status,'ready');
  assert.deepEqual([full.revision.number,full.revision.guidance,full.revision.doNotCopy,full.revision.origin],[1,'Guidance 1',['a lantern town'],'ai']);
  assert.ok(full.references.every(r=>r.analyzed));
  assert.ok((await s.f.state()).notices.some(n=>n.job_id===job.id&&n.title==='Story DNA ready'));
});

test('an up to date profile is not built again unless asked to recombine',async t=>{
  const s=await setup(t);await s.built();
  assert.equal((await s.build()).status,409);
  await s.built({recombine:true});
  assert.equal(s.p.prompts.length,4,'one more request: the combine');
  assert.equal((await s.read()).revision.number,2);
});

test('adding a reference reads only the new one and keeps the previous version usable until then',async t=>{
  const s=await setup(t);await s.built();
  await s.at('/references',{items:[{title:'Ref 3',text:'Third story text.'}]});
  let full=await s.read();
  assert.deepEqual([full.status,full.revision.number],['needs-update',1]);
  await s.built();
  assert.equal(s.p.prompts.length,5,'one analysis and one combine');
  full=await s.read();
  assert.deepEqual([full.status,full.revision.number,full.revisions.map(r=>r.number)],['ready',2,[2,1]]);
});

test('a correction keeps the original text, outdates the analysis, and can be undone without another request',async t=>{
  const s=await setup(t);await s.built();
  const ref=(await s.read()).references[0];
  await s.at('/references/'+ref.id,{text:'First story, corrected.'});
  let now=(await s.read());
  assert.deepEqual([now.references[0].text,now.references[0].original,now.references[0].edited,now.references[0].analyzed,now.status],
    ['First story, corrected.','First story text.',true,false,'needs-update']);
  await s.at('/references/'+ref.id,{reset:true});
  now=await s.read();
  assert.deepEqual([now.references[0].edited,now.references[0].analyzed,now.status],[false,true,'ready']);
  assert.equal(s.p.prompts.length,3);
});

test('an excluded or removed reference leaves the profile, and needs at least one to build',async t=>{
  const s=await setup(t);await s.built();
  const [a,b]=(await s.read()).references;
  await s.at('/references/'+a.id,{excluded:true});
  assert.equal((await s.read()).status,'needs-update');
  assert.equal((await s.del(`/${s.id}/references/${b.id}`)).status,200);
  const r=await s.build();
  assert.equal(r.status,400);
  assert.match(r.body.error,/at least one/);
});

test('when one reference fails the others are kept, nothing is combined, and retry reads only that one',async t=>{
  const s=await setup(t);
  s.p.fail=prompt=>prompt.includes('Second story text.')?new CreativeError(502,'Codex stopped.','provider'):null;
  const job=await s.built();
  assert.equal(job.state,'failed');
  assert.match(job.detail,/1 reference could not be read/);
  let full=await s.read();
  assert.deepEqual(full.references.map(r=>[r.analyzed,r.error]),[[true,null],[false,'Codex stopped.']]);
  assert.deepEqual([full.status,full.revision],['failed',null]);
  s.p.fail=null;const before=s.p.prompts.length;
  assert.equal((await s.built({referenceId:full.references[1].id})).state,'completed');
  assert.equal(s.p.prompts.length-before,2);
  full=await s.read();
  assert.deepEqual([full.status,full.references[1].error],['ready',null]);
});

test('a usage limit stops at once, with no further requests',async t=>{
  const s=await setup(t);
  s.p.fail=()=>new CreativeError(429,'Provider reported a usage limit. Automatic retry is off.','limit');
  const job=await s.built();
  assert.equal(job.state,'limit');
  assert.equal(s.p.prompts.length,1);
  s.p.fail=null;
  assert.equal((await s.build()).status,429);
  assert.equal((await s.built({confirmLimit:true})).state,'completed');
});

test('only one build runs at a time, it can be cancelled, and the profile cannot be deleted under it',async t=>{
  const s=await setup(t);
  s.p.hold=new Promise(()=>{});
  const first=await s.build();
  assert.equal(first.status,202);
  assert.equal((await s.build()).status,409);
  assert.equal((await s.del('/'+s.id)).status,409);
  assert.equal((await s.read()).status,'processing');
  await until(async()=>s.p.prompts.length===1,'first request');
  assert.equal((await s.f.post('/jobs/'+first.body.jobId+'/cancel',{})).status,202);
  assert.equal((await s.finished(first.body.jobId)).state,'cancelled');
  assert.equal(s.p.prompts.length,1);
});

test('a result is not applied when the references changed while it was running',async t=>{
  const s=await setup(t,{texts:['Only story text.']});
  let release;s.p.hold=new Promise(r=>{release=r;});
  const started=await s.build();
  await until(async()=>s.p.prompts.length===1,'first request');
  await s.at('/references',{items:[{title:'Late',text:'Added while running.'}]});
  s.p.hold=null;release();
  const job=await s.finished(started.body.jobId);
  assert.equal(job.state,'failed');
  assert.match(job.detail,/changed/);
  assert.equal((await s.read()).revision,null);
});

test('edited DNA becomes a new version, and an earlier version can be restored',async t=>{
  const s=await setup(t);await s.built();
  assert.equal((await s.at('/dna',{guidance:'My own words.',doNotCopy:['swings',' ']})).status,200);
  let full=await s.read();
  assert.deepEqual([full.revision.number,full.revision.guidance,full.revision.doNotCopy,full.revision.origin,full.status],[2,'My own words.',['swings'],'edited','ready']);
  assert.equal((await s.at(`/revisions/${full.revisions[1].id}/restore`,{})).status,200);
  full=await s.read();
  assert.deepEqual([full.revision.number,full.revision.guidance,full.revision.origin,full.revisions.length],[3,'Guidance 1','restored',3]);
  assert.equal((await s.at('/dna',{guidance:'x'.repeat(10_001),doNotCopy:[]})).status,400);
});

test('a profile can be renamed, archived, duplicated without any request, and deleted',async t=>{
  const s=await setup(t);await s.built();
  await s.at('',{name:'Strange towns',description:'For shorts'});
  const copy=await s.at('/duplicate',{});
  assert.equal(copy.status,201);
  const twin=await s.get('/'+copy.body.id);
  assert.deepEqual([twin.name,twin.status,twin.references.length,twin.revision.guidance],['Strange towns copy','ready',2,'Guidance 1']);
  assert.equal(s.p.prompts.length,3);
  await s.at('',{archived:true});
  assert.equal((await s.read()).status,'archived');
  assert.equal((await s.del('/'+s.id)).status,200);
  assert.deepEqual((await s.get('')).profiles.map(x=>x.name),['Strange towns copy']);
});

test('a build interrupted by a restart is reported as interrupted',async t=>{
  const s=await setup(t);
  s.p.hold=new Promise(()=>{});
  const started=await s.build();
  assert.equal(started.status,202);
  await s.f.stop();await s.f.restart();
  const job=(await s.f.state()).jobs.find(j=>j.id===started.body.jobId);
  assert.ok(['interrupted','cancelled'].includes(job.state),job.state);
  assert.equal((await s.read()).references.length,2);
});

test('reading all references again sends every one and makes a new version',async t=>{
  const s=await setup(t);await s.built();
  assert.equal((await s.built({reanalyze:true})).state,'completed');
  assert.equal(s.p.prompts.length,6);
  assert.equal((await s.read()).revision.number,2);
});
