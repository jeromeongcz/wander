// References are drawn one at a time. The queue has to survive a reference that cannot start, and a failed one can be tried again.
import assert from 'node:assert/strict';
import test from 'node:test';
import {stickAdapter,stickProject} from './helpers/stick-project.mjs';
import {until} from './helpers/app-fixtures.mjs';

const designs=f=>async ids=>f.ok(`/projects/${f.id}/creative/generate`,{version:(await f.doc()).version,stage:'stick-design',designIds:ids},202);
const placeOf=async f=>'place-'+(await f.doc()).draft.environments[0].identity.id;
const jobOf=async(f,id)=>(await f.ok('/state')).jobs.find(j=>j.id===id);
const ended=(f,id)=>until(async()=>{const j=await jobOf(f,id);return j?.state!=='running'&&j;},'the job did not end');

test('a waiting reference that cannot start stops the queue with a notice, not the app',async t=>{
  let hold=false,release=()=>{};
  const f=await stickProject(t,{gate:()=>hold?new Promise(done=>{release=done;}):null}),ask=designs(f),place=await placeOf(f);
  hold=true;const first=await ask([f.who]);await ask([place]);
  assert.deepEqual((await f.doc()).designing.queued,[place]);
  await until(async()=>(await jobOf(f,first.id)).stage.startsWith('Waiting'),'the first reference did not reach the AI');
  await f.ok('/ai/routes',{default:null,overrides:{}});
  hold=false;release();
  const notice=await until(async()=>(await f.ok('/state')).notices.find(n=>n.title==='Reference design stopped'),'no notice');
  assert.match(notice.detail,/AI route/);
  assert.equal((await f.doc()).designing,undefined);
});

test('a reference that failed can be tried again, also after another one was drawn',async t=>{
  let fail=false;
  const f=await stickProject(t,{gate:()=>{if(fail){fail=false;throw new Error('The AI went away.');}}}),ask=designs(f);
  fail=true;const {id}=await ask([f.who]);assert.equal((await ended(f,id)).state,'failed');
  const other=await ask([await placeOf(f)]);assert.equal((await ended(f,other.id)).state,'completed');
  const again=await f.ok(`/jobs/${id}/creative-retry`,{confirm:true},202);
  assert.equal((await ended(f,again.id)).state,'completed');
});

test('a failed reference is not sent to an AI that was chosen after it failed',async t=>{
  let fail=false;const gate=()=>{if(fail)throw new Error('The AI went away.');};
  const f=await stickProject(t,{server:{creativeAdapters:{Codex:stickAdapter({gate}),'Claude Code':stickAdapter()}}});
  fail=true;const {id}=await designs(f)([f.who]);await ended(f,id);
  await f.ok('/ai/routes',{default:{provider:'Claude Code',model:'fixture',reasoning:'default'},overrides:{}});
  assert.equal((await f.call(`/jobs/${id}/creative-retry`,{confirm:true})).status,409);
});

test('a new place is looked for among the saved designs, then drawn, then drawn from a corner',async t=>{
  const asked=[];let answer='';
  const base=stickAdapter(),adapter={...base,generate:async(route,prompt,schema,...more)=>{
    const p=schema.properties,reply=result=>({result,actualModel:'fixture',usage:{input:1,output:1,reasoning:null}});
    if(p.homes){asked.push('pick');const {places,savedPlaces}=JSON.parse(prompt.slice(prompt.lastIndexOf('\n')+1));return reply({homes:[],objects:[],places:places.map(x=>({id:x.id,home:'',saved:answer||savedPlaces[0].saved}))});}
    if(p.models?.items.properties.view)asked.push('view');else if(p.models)asked.push('draw');
    return base.generate(route,prompt,schema,...more);}};
  const f=await stickProject(t,{server:{creativeAdapters:{Codex:adapter}}}),place=await placeOf(f),ask=designs(f);
  const each=async()=>{asked.length=0;await f.ok(`/projects/${f.id}/creative/generate`,{version:(await f.doc()).version,stage:'stick-design',designIds:[place],each:true},202);await until(async()=>!(await f.doc()).designing,'the queue did not end');return asked.join(' ');};
  assert.equal(await each(),'draw view','without saved designs there is nothing to choose from');
  await f.ok('/stick-library',{projectId:f.id,designId:place},201);
  assert.equal(await each(),'pick','a saved place that fits needs no drawing');
  assert.deepEqual((await f.doc()).draft.stickDesigns.picks[place],{saved:'Forest'});
  answer='none';assert.equal(await each(),'pick draw view');
  assert.equal((await f.doc()).draft.stickDesigns.picks[place].saved,'');
});
