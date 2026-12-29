// Length "Automatic": the script sets how long the video is. A stand-in answers for the AI.
import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../app/server/index.mjs';
import {configDefault,settingsInput,storyLength} from '../app/server/creative/schema.mjs';

const story=lengths=>({title:'Lantern',logline:'Mira crosses a grove.',storyArc:'She leaves and looks back.',script:[],characters:[{name:'Mira',description:'A woman in a green coat'}],environments:[{name:'Forest',description:'A cedar grove'}],props:[],
  scenes:lengths.map((seconds,i)=>({title:'Scene '+(i+1),seconds,beat:'Mira walks on.',narration:'Quietly she walks.',dialogue:[],characters:['Mira'],environment:'Forest',sourceIds:[]}))});
const config={...configDefault,details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
async function setup(t,answer){
  const dir=await mkdtemp(join(tmpdir(),'auto-length-')),asked=[];
  const adapter={catalog:async()=>[{id:'fixture',label:'Fixture',reasoning:['default']}],generate:async(_route,prompt,schema)=>{asked.push({prompt,schema});return {result:answer(asked.length),actualModel:'fixture',usage:{input:1,output:1,reasoning:null}};}};
  const server=await start({port:0,dir,creativeAdapters:{Codex:adapter}});t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
  const call=async(path,body)=>{const r=await fetch(`http://127.0.0.1:${server.port}/api`+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
  await call('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}});
  const make=async c=>(await call('/projects',{title:'Lantern',kind:'Original short story',format:'9:16',premise:'Mira crosses the grove.',config:c})).body.id;
  const doc=async id=>(await call('/state')).body.creative[id];
  const write=async(id,extra={})=>{const r=await call('/projects/'+id+'/creative/generate',{version:(await doc(id)).version,stage:'script',...extra});assert.equal(r.status,202,JSON.stringify(r.body));
    for(let i=0;i<200;i++){const job=(await call('/state')).body.jobs.find(j=>j.id===r.body.id);if(job&&!['running','queued'].includes(job.state))return job;await new Promise(done=>setTimeout(done,25));}assert.fail('the script never came');};
  return {asked,call,make,doc,write};
}

test('the video becomes as long as its script, also after an edit and a new script',async t=>{
  const f=await setup(t,n=>story(n===1?[20,35,22]:[40,50,60,45])),id=await f.make({...config,autoLength:true});
  assert.equal((await f.call('/projects/'+id+'/autopilot')).body.seconds,null,'nothing is promised before the script');
  assert.equal((await f.write(id)).state,'completed');
  assert.match(f.asked[0].prompt,/Choose the length of the whole video yourself/);assert.doesNotMatch(f.asked[0].prompt,/summing exactly|these null|"duration":30/);
  let doc=await f.doc(id);assert.deepEqual([doc.config.duration,doc.config.autoLength],[77,true]);
  const draft=structuredClone(doc.draft);draft.scenes[0].seconds=25;draft.scenes[0].production.shots[0].seconds=25;
  const saved=await f.call('/projects/'+id+'/creative/draft',{version:doc.version,draft});assert.equal(saved.status,200,JSON.stringify(saved.body));assert.equal(saved.body.config.duration,82);
  assert.equal((await f.write(id,{force:true})).state,'completed');doc=await f.doc(id);assert.equal(doc.config.duration,195);
  const approved=await f.call('/projects/'+id+'/creative/approve-script',{version:doc.version,confirmSources:true});assert.equal(approved.status,200,JSON.stringify(approved.body));assert.equal((await f.doc(id)).staging.scriptApproved,true);
  // Any other length counts again as soon as it is chosen.
  assert.equal(settingsInput({...doc.config,autoLength:undefined,duration:60}).autoLength,undefined);
});
test('a chosen length still has to match, and no story goes past 10 minutes',async t=>{
  const f=await setup(t,n=>story(n===1?[20,35,22]:[300,301])),fixed=await f.make({...config,duration:60});
  const refused=await f.write(fixed);assert.equal(refused.state,'failed');assert.match(refused.detail,/77s of 60s/);assert.match(f.asked[0].prompt,/summing exactly to 60 seconds/);
  const long=await f.write(await f.make({...config,autoLength:true}));assert.equal(long.state,'failed');assert.match(long.detail,/601 seconds long; a video can be at most 600/);
  assert.equal(storyLength({duration:30},story([5]).scenes).duration,30);
});
