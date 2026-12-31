// Create with AI stops once at References: what the person chose is kept, what was left empty is drawn new.
import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {stickAdapter} from './helpers/stick-project.mjs';

const until=async(ready,why)=>{for(const end=Date.now()+20_000;Date.now()<end;await new Promise(r=>setTimeout(r,50))){const v=await ready();if(v)return v;}assert.fail(why);};
async function stopped(t){
  const asked=[],dir=await mkdtemp(join(tmpdir(),'auto-references-')),server=await start({port:0,dir,creativeAdapters:{Codex:stickAdapter({wide:true,described:true,onPrompt:p=>asked.push(p)})}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true}).catch(()=>{});});
  const call=async(path,body)=>{const r=await fetch(`http://127.0.0.1:${server.port}/api`+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)}),answer=await r.json();assert.ok(r.status<300,path+' '+JSON.stringify(answer).slice(0,300));return answer;};
  await call('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}});
  const {id}=await call('/projects',{title:'Pauwi',kind:'Original short story',format:'16:9',premise:'Mira walks home.',config:{...configDefault,duration:8,sceneCount:1,details:{research:'disabled',fields:{}}}});
  const plan=()=>call(`/projects/${id}/autopilot`),mine=async()=>(await call('/state')).autopilot.find(r=>r.projectId===id),doc=async()=>(await call('/state')).creative[id];
  const go=async()=>call(`/projects/${id}/autopilot`,{confirm:true,budget:(await plan()).budget,stopAtReferences:true,stopBeforeExport:true});
  assert.equal((await plan()).references,true);await go();
  const run=await until(async()=>{const r=await mine();return r?.state!=='running'&&r;},'it did not stop');
  assert.deepEqual([run.state,run.choosing],['paused',true],run.detail);assert.match(run.detail,/The AI draws every one you leave empty/);
  assert.equal((await plan()).references,false,'it stops there once');
  const {draft,staging,approved}=await doc();assert.ok(staging.scenes.every(s=>s.planned)&&approved,'the shots are planned and Video Production is open');
  const place='place-'+draft.environments[0].identity.id;assert.deepEqual(draft.stickDesigns.picks[place],{saved:''});
  const planned=async()=>{await go();await until(async()=>{const r=await mine();return r.state!=='running'||!['shots','references'].includes(r.step);},'it did not get past References');const d=await doc();await call(`/projects/${id}/autopilot/cancel`,{});return d.draft;};
  return {call,id,doc,mine,place,planned};
}
test('a reference the person chose is used as it is',{timeout:60_000},async t=>{
  const {call,id,doc,place,planned}=await stopped(t),{version,draft}=await doc();
  const mine={id:place,name:'Ang bahay namin',category:'location',shapes:[{type:'rect',color:'#112233',points:[-12,-6,12,10],width:.1,glow:false}],parts:[],seats:[]};
  await call(`/projects/${id}/creative/draft`,{version,draft:{...draft,stickDesigns:{...draft.stickDesigns,models:[mine],picks:{...draft.stickDesigns.picks,[place]:{saved:mine.name}}}}});
  const {models,picks}=(await planned()).stickDesigns;assert.deepEqual(models.map(m=>[m.id,m.name,m.shapes[0].color]),[[place,mine.name,'#112233']]);assert.equal(picks[place].saved,mine.name);
});
test('a reference left empty is drawn by the AI',{timeout:60_000},async t=>{
  const {place,planned}=await stopped(t),{models}=(await planned()).stickDesigns;assert.equal(models.find(m=>m.id===place)?.shapes[0].color,'#2f6b3a');
});
