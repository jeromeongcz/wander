import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {newIdentity} from '../app/shared/creative-v2.ts';

// CR-003: creative approval leaves later scenes unplanned. Scene planning must still work afterwards, one scene at a time.
const model={id:'fixture',label:'Local test fixture',reasoning:['default','low']};
const routes={default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{script:{provider:'Claude Code',model:'fixture',reasoning:'low'}}};
const seconds=[8,7,8];
function plan(){
  const mira=newIdentity(),forest=newIdentity();
  return {title:'Grove',logline:'Mira crosses a grove.',storyArc:'She walks on.',characters:[{name:'Mira',description:'Green coat',identity:{...mira,fields:{Age:'Adult',Hair:'Long black hair',Clothing:'Travel coat','Physical appearance':'Slender, tall'}}}],
    environments:[{name:'Forest',description:'A cedar grove',identity:forest}],props:[],artDirection:{fields:{'Art style':'Painted','Color palette':'Amber'}}};
}
test('scene 2 can be planned after creative approval while scene 3 stays unplanned',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'scene-after-approval-'));
  const scenes=seconds.map((n,i)=>({title:'Scene '+(i+1),seconds:n,beat:'Mira walks.',narration:'Quietly she walks.',dialogue:[],characters:['Mira'],environment:'Forest',sourceIds:[]}));
  const adapter={catalog:async()=>[model],generate:async(_route,prompt,schema)=>{
    let result;
    if(schema.properties?.scenes&&!schema.properties.scenes.items.properties.production){
      result={...plan(),script:[],scenes:scenes.map(({title,seconds,beat,narration,dialogue,characters,environment,sourceIds})=>({title,seconds,beat,narration,dialogue,characters,environment,sourceIds}))};
      result.characters=result.characters.map(({name,description})=>({name,description}));
      result.environments=result.environments.map(({name,description})=>({name,description}));
      result.props=[];
    }else{
      const brief=JSON.parse(prompt.slice(prompt.lastIndexOf('\n')+1)),s=brief.scene;
      const shotSchema=schema.properties.shots.items.properties;
      assert.deepEqual(shotSchema.characterIds.items.enum,brief.characters.map(x=>x.id));
      assert.ok(shotSchema.stage);
      result={objective:s.beat,emotion:'Quiet',style:[],shots:[{title:s.title+' wide',seconds:s.seconds,fields:[{key:'Objective',value:s.beat},{key:'Framing',value:'Wide view'}],characterIds:brief.characters.map(x=>x.id),objectIds:[],camera:'Static',narrationWords:s.narration.trim().split(/\s+/).length,dialogueLines:s.dialogue.length,stage:{environment:'forest',effect:'none',camera:'static',actors:brief.characters.map((x,i)=>({id:x.id,x:i*2-1,face:1,scale:1,color:'#d5a64e'})),actions:[],props:[],objects:[],comic:[],crowd:null}}]};
    }
    return {result,actualModel:'fixture',usage:{input:210,output:300,reasoning:null}};
  }};
  const server=await start({port:0,dir,creativeAdapters:{Codex:adapter,'Claude Code':adapter}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
  const api=`http://127.0.0.1:${server.port}/api`;
  const call=async(path,body)=>{const r=await fetch(api+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
  const state=async()=>(await call('/state')).body;
  const wait=async jobId=>{for(let i=0;i<400;i++){const j=(await state()).jobs.find(x=>x.id===jobId);if(j&&['failed','cancelled','completed'].includes(j.state))return j;await new Promise(r=>setTimeout(r,25));}throw new Error('job timed out');};
  const cfg={...configDefault,duration:23,sceneCount:3,renderingStyle:'Photorealistic',details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
  const created=await call('/projects',{title:'Grove',kind:'Original short story',format:'16:9',premise:'Mira crosses a grove.',config:cfg});
  assert.equal(created.status,201,JSON.stringify(created.body));
  const id=created.body.id;
  assert.equal((await call('/ai/routes',routes)).status,200);
  const doc=async()=>(await state()).creative[id];
  const script=await call(`/projects/${id}/creative/generate`,{version:(await doc()).version,stage:'script'});
  assert.equal(script.status,202,JSON.stringify(script.body));
  assert.equal((await wait(script.body.id)).state,'completed');
  assert.equal((await call(`/projects/${id}/creative/approve-script`,{version:(await doc()).version,confirmSources:true})).status,200);
  // Visual Identity comes before scene planning: complete the character appearance first.
  const identified=structuredClone((await doc()).draft);
  for(const c of identified.characters)c.identity={...c.identity,fields:{...c.identity?.fields,Age:'Adult',Hair:'Long black hair',Clothing:'Travel coat','Physical appearance':'Slender, tall'}};
  assert.equal((await call(`/projects/${id}/creative/draft`,{version:(await doc()).version,draft:identified})).status,200);
  const ids=(await doc()).staging.scenes.map(s=>s.id);
  const first=await call(`/projects/${id}/creative/generate`,{version:(await doc()).version,stage:'scene-shots',sceneBatch:'missing',sceneIds:[ids[0]],force:true});
  assert.equal(first.status,202,JSON.stringify(first.body));
  assert.equal((await wait(first.body.id)).state,'completed');
  const approved=await call(`/projects/${id}/creative/approve`,{version:(await doc()).version,continue:true});
  assert.equal(approved.status,200,JSON.stringify(approved.body));
  // The reported defect: after creative approval, the next scene cannot be planned.
  const second=await call(`/projects/${id}/creative/generate`,{version:(await doc()).version,stage:'scene-shots',sceneBatch:'missing',sceneIds:[ids[1]],force:true});
  assert.equal(second.status,202,JSON.stringify(second.body).slice(0,300));
  const finished=await wait(second.body.id);
  assert.equal(finished.state,'completed',JSON.stringify(finished).slice(0,400));
  const current=await doc();
  assert.deepEqual(current.staging.scenes.map(s=>s.planned),[true,true,false]);
});

test('an approved creative plan with no planned scenes still opens Scene Production',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'scene-zero-plans-'));
  const scenes=seconds.map((n,i)=>({title:'Scene '+(i+1),seconds:n,beat:'Mira walks.',narration:'Quietly she walks.',dialogue:[],characters:['Mira'],environment:'Forest',sourceIds:[]}));
  const adapter={catalog:async()=>[model],generate:async(_route,_prompt,schema)=>{
    assert.ok(!schema.properties?.scenes?.items?.properties?.production,'only the script stage should run here');
    const base={...plan(),script:[],scenes:scenes.map(({title,seconds,beat,narration,dialogue,characters,environment,sourceIds})=>({title,seconds,beat,narration,dialogue,characters,environment,sourceIds}))};
    base.characters=base.characters.map(({name,description})=>({name,description}));
    base.environments=base.environments.map(({name,description})=>({name,description}));
    base.props=[];
    return {result:base,actualModel:'fixture',usage:{input:210,output:300,reasoning:null}};
  }};
  const server=await start({port:0,dir,creativeAdapters:{Codex:adapter,'Claude Code':adapter}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
  const api=`http://127.0.0.1:${server.port}/api`;
  const call=async(path,body)=>{const r=await fetch(api+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
  const state=async()=>(await call('/state')).body;
  const wait=async jobId=>{for(let i=0;i<400;i++){const j=(await state()).jobs.find(x=>x.id===jobId);if(j&&['failed','cancelled','completed'].includes(j.state))return j;await new Promise(r=>setTimeout(r,25));}throw new Error('job timed out');};
  const cfg={...configDefault,duration:23,sceneCount:3,renderingStyle:'Photorealistic',details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
  const created=await call('/projects',{title:'Grove',kind:'Original short story',format:'16:9',premise:'Mira crosses a grove.',config:cfg});
  const id=created.body.id;
  assert.equal((await call('/ai/routes',routes)).status,200);
  const doc=async()=>(await state()).creative[id];
  const script=await call(`/projects/${id}/creative/generate`,{version:(await doc()).version,stage:'script'});
  assert.equal((await wait(script.body.id)).state,'completed');
  assert.equal((await call(`/projects/${id}/creative/approve-script`,{version:(await doc()).version,confirmSources:true})).status,200);
  const identified=structuredClone((await doc()).draft);
  for(const c of identified.characters)c.identity={...c.identity,fields:{...c.identity?.fields,Age:'Adult',Hair:'Long black hair',Clothing:'Travel coat','Physical appearance':'Slender, tall'}};
  assert.equal((await call(`/projects/${id}/creative/draft`,{version:(await doc()).version,draft:identified})).status,200);
  assert.equal((await call(`/projects/${id}/creative/approve`,{version:(await doc()).version,continue:true})).status,200);
  // The review's acceptance: Scene Production opens with zero planned shots.
  const sheet=await call(`/projects/${id}/sequences`);
  assert.equal(sheet.status,200,JSON.stringify(sheet.body).slice(0,300));
  // Unplanned scenes appear as placeholder shots with no sequences; no shot is planned yet.
  assert.equal(new Set(sheet.body.shots.map(q=>q.sceneId)).size,3);
  assert.ok(sheet.body.shots.every(q=>(q.sequences??[]).length===0));
});
