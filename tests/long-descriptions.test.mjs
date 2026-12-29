// A good story is not thrown away because a place is described in many words, and an answer that is refused says why to the next one.
import assert from 'node:assert/strict';
import test from 'node:test';
import {compileNarrative,cutawayPrompt,missingNarrativePrompt,narrativePrompt} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/shared/creative.ts';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../app/server/index.mjs';

const project={title:'Kanto',title_custom:1,premise:'Isang gabi sa kanto.',kind:'Original short story',format:'9:16'},config={...configDefault,duration:20,sceneCount:2,dialogue:false};
const story=(place,prop=80)=>({title:'Kanto',logline:'Isang gabi.',storyArc:'Uwi.',narrator:{gender:'male',ageGroup:'adult'},script:[],characters:[{name:'Lia',description:'A girl',fields:[]}],environments:[{name:'Sala',description:'s'.repeat(place)}],
  props:[{name:'Kumot',description:'k'.repeat(prop)}],artDirection:{fields:[]},continuity:'',scenes:[1,2].map(n=>({title:'Eksena '+n,seconds:10,beat:'Umuwi si Lia.',narration:'Umuwi siya.',dialogue:[],characters:['Lia'],environment:'Sala',sourceIds:[]}))});

async function setup(t,answers){
  const prompts=[],dir=await mkdtemp(join(tmpdir(),'long-text-'));
  const adapter={catalog:async()=>[{id:'fixture',label:'Fixture',reasoning:['default']}],generate:async(_route,prompt)=>{prompts.push(prompt);return {result:answers.shift(),actualModel:'fixture',usage:{input:1,output:1,reasoning:null}};}};
  const server=await start({port:0,dir,creativeAdapters:{Codex:adapter}});t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
  const call=async(path,body)=>{const r=await fetch(`http://127.0.0.1:${server.port}/api`+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)}),out=await r.json();assert.ok(r.ok,JSON.stringify(out));return out;};
  await call('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}});
  const {id}=await call('/projects',{title:'Kanto',kind:'Original short story',format:'9:16',premise:project.premise,config});
  const write=async()=>{const job=await call('/projects/'+id+'/creative/generate',{version:(await call('/state')).creative[id].version,stage:'script',force:true});
    for(let i=0;i<200;i++){const row=(await call('/state')).jobs.find(j=>j.id===job.id);if(row&&!['running','queued'].includes(row.state))return row;await new Promise(done=>setTimeout(done,25));}assert.fail('the script never came');};
  return {prompts,call,id,write};
}

test('a long description is kept whole; one that is far too long is refused with its name and length',()=>{
  const draft=compileNarrative(story(921,921),null,project,config,'t');assert.equal(draft.environments[0].description.length,921);assert.equal(draft.props[0].description.length,921);
  assert.throws(()=>compileNarrative(story(1201),null,project,config,'t'),/Invalid description of “Sala”: it has 1201 characters; at most 1200 fit\./);
  const beat=story(80);beat.scenes[0].beat='b'.repeat(700);assert.throws(()=>compileNarrative(beat,null,project,config,'t'),/Invalid story beat: it has 700 characters; at most 600 fit\./);
});
test('the AI is told how long its texts may be, wherever it writes a story',()=>{
  const draft=compileNarrative(story(80),null,project,config,'t'),short={...draft,stagedPlanning:true,scenes:draft.scenes.slice(0,1)};
  for(const prompt of [narrativePrompt(project,config,'',null),cutawayPrompt(draft,project,config,1),missingNarrativePrompt(short,project,config)])assert.match(prompt,/every description of a character, environment or prop at most 600 characters/);
});
test('a refused answer is explained to the AI once, and not after a story was saved',{timeout:30_000},async t=>{
  const {prompts,write}=await setup(t,[story(1300),story(80),story(80)]);
  const first=await write();assert.equal(first.state,'failed');assert.match(first.detail,/description of “Sala”: it has 1300 characters/);assert.doesNotMatch(prompts[0],/could not be used/);
  assert.equal((await write()).state,'completed');assert.match(prompts[1],/Your previous answer could not be used: Invalid description of “Sala”: it has 1300 characters/);
  assert.equal((await write()).state,'completed');assert.doesNotMatch(prompts[2],/could not be used/);
});
test('the shots of a story with many words are still asked for, one scene or all at once',{timeout:30_000},async t=>{
  const long=story(1190,590);long.props=['Kumot','Payong','Susi'].map(name=>({name,description:'k'.repeat(590)}));long.characters=Array.from({length:7},(_,i)=>({name:'Tao '+i,description:'d'.repeat(590),fields:['Age','Hair','Clothing'].map(key=>({key,value:'f'.repeat(300)}))}));for(const s of long.scenes)s.characters=long.characters.map(c=>c.name);
  const {prompts,call,id,write}=await setup(t,[long,{},{},{}]);assert.equal((await write()).state,'completed');
  const doc=async()=>(await call('/state')).creative[id],base='/projects/'+id+'/creative/';await call(base+'approve-script',{version:(await doc()).version,confirmSources:true});
  const ids=(await doc()).draft.scenes.map(s=>s.production.id),plan=async(body,sent)=>{await call(base+'generate',{version:(await doc()).version,stage:'scene-shots',...body});
    for(let i=0;i<200&&(prompts.length<sent||(await call('/state')).jobs.some(j=>j.state==='running'));i++)await new Promise(done=>setTimeout(done,25));assert.equal(prompts.length,sent);};
  await plan({sceneId:ids[0]},2);await plan({sceneIds:ids,sceneBatch:'missing'},4);
  for(const prompt of prompts.slice(1))assert.ok(Buffer.byteLength(prompt)>28_000,'larger than the old limit: '+Buffer.byteLength(prompt));
});
