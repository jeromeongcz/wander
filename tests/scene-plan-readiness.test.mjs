import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {newIdentity} from '../app/shared/creative-v2.ts';
import {scenePlanApproved,scenePlanFingerprint} from '../app/server/creative/staged.mjs';

// Phase 3 (CR-SP-003): production approval needs each scene's own plan approval on staged plans.

const scene=(id,extra={})=>({title:'Scene '+id,seconds:4,narration:'n',dialogue:[],characters:[],environment:'',sourceIds:[],production:{id,objective:'walk',emotion:'calm',style:{},shots:[{title:'shot '+id,seconds:4}]},...extra});

test('an unstaged plan has no per-scene plan approval; a staged scene needs its own approval that lapses on change',()=>{
  const unstaged={scenes:[scene('a')]};
  assert.equal(scenePlanApproved(unstaged,'a'),true,'an unstaged plan is covered by the creative approval');
  const approvedDraft={stagedPlanning:{approvedScenes:{a:scenePlanFingerprint(scene('a'))}},scenes:[scene('a'),scene('b')]};
  assert.equal(scenePlanApproved(approvedDraft,'a'),true);
  assert.equal(scenePlanApproved(approvedDraft,'b'),false,'an unapproved scene is not approved');
  const changed={stagedPlanning:approvedDraft.stagedPlanning,scenes:[scene('a',{production:{id:'a',objective:'run',emotion:'calm',style:{},shots:[{title:'shot a',seconds:4}]}}),scene('b')]};
  assert.equal(scenePlanApproved(changed,'a'),false,'a changed scene lapses its approval');
  assert.equal(scenePlanApproved(approvedDraft,'missing'),false,'an unknown scene is not approved');
});

test('shot approval for a scene needs that scene’s plan approval; other scenes are unaffected',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'scene-readiness-'));
  const seconds=[8,7,8];
  const model={id:'fixture',label:'Local test fixture',reasoning:['default','low']};
  const routes={default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{script:{provider:'Claude Code',model:'fixture',reasoning:'low'}}};
  const scenes=seconds.map((n,i)=>({title:'Scene '+(i+1),seconds:n,beat:'Mira walks.',narration:'Quietly she walks.',dialogue:[],characters:['Mira'],environment:'Forest',sourceIds:[]}));
  const adapter={catalog:async()=>[model],generate:async(_route,prompt,schema)=>{
    let result;
    if(schema.properties?.scenes&&!schema.properties.scenes.items.properties.production){
      const mira=newIdentity(),forest=newIdentity();
      result={title:'Grove',logline:'Mira crosses a grove.',storyArc:'She walks on.',script:[],
        characters:[{name:'Mira',description:'Green coat'}],environments:[{name:'Forest',description:'A cedar grove'}],props:[],
        artDirection:{fields:{'Art style':'Painted','Color palette':'Amber'}},
        scenes:scenes.map(({title,seconds,beat,narration,dialogue,characters,environment,sourceIds})=>({title,seconds,beat,narration,dialogue,characters,environment,sourceIds}))};
      void mira;void forest;
    }else{
      const brief=JSON.parse(prompt.slice(prompt.lastIndexOf('\n')+1)),s=brief.scene;
      result={objective:s.beat,emotion:'Quiet',style:[],shots:[{stage:{environment:'forest',effect:'none',camera:'static',actors:[],actions:[],props:[],objects:[],comic:[]},title:s.title+' wide',seconds:s.seconds,fields:[{key:'Objective',value:s.beat},{key:'Framing',value:'Wide view'}],characterIds:brief.characters.map(x=>x.id),objectIds:[],camera:'Static',narration:s.narration,dialogue:[],states:[{at:0,description:'Complete forest view',change:'new-composition',preserve:'Same forest',visibleSubjectIds:[brief.environment[0].id],focus:'Forest',framing:'Wide view',visibleText:''}],movements:[]}]};
    }
    return {result,actualModel:'fixture',usage:{input:210,output:300,reasoning:null}};
  }};
  const server=await start({port:0,dir,creativeAdapters:{Codex:adapter,'Claude Code':adapter}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
  const api=`http://127.0.0.1:${server.port}/api`;
  const call=async(path,body)=>{const r=await fetch(api+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json().catch(()=>null)};};
  const state=async()=>(await call('/state')).body;
  const doc=async id=>(await state()).creative[id];
  const wait=async jobId=>{for(let i=0;i<400;i++){const j=(await state()).jobs.find(x=>x.id===jobId);if(j&&['failed','cancelled','completed'].includes(j.state))return j;await new Promise(r=>setTimeout(r,25));}throw new Error('job did not finish');};
  const cfg={...configDefault,duration:23,sceneCount:3,renderingStyle:'Photorealistic',details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
  const created=await call('/projects',{title:'Grove',kind:'Original short story',format:'16:9',premise:'Mira crosses a grove.',config:cfg});
  assert.equal(created.status,201,JSON.stringify(created.body));
  const id=created.body.id;
  assert.equal((await call('/ai/routes',routes)).status,200);
  const version=async()=>(await doc(id)).version;
  const script=await call(`/projects/${id}/creative/generate`,{version:await version(),stage:'script'});
  assert.equal((await wait(script.body.id)).state,'completed');
  assert.equal((await call(`/projects/${id}/creative/approve-script`,{version:await version(),confirmSources:true})).status,200);
  const identified=structuredClone((await doc(id)).draft);
  for(const c of identified.characters)c.identity={...c.identity,fields:{...c.identity?.fields,Age:'Adult',Hair:'Long black hair',Clothing:'Travel coat','Physical appearance':'Slender, tall'}};
  assert.equal((await call(`/projects/${id}/creative/draft`,{version:await version(),draft:identified})).status,200);
  const ids=(await doc(id)).staging.scenes.map(s=>s.id);
  for(const sid of ids.slice(0,2)){
    const job=await call(`/projects/${id}/creative/generate`,{version:await version(),stage:'scene-shots',sceneBatch:'missing',sceneIds:[sid],force:true});
    assert.equal(job.status,202,JSON.stringify(job.body));
    assert.equal((await wait(job.body.id)).state,'completed');
  }
  for(const sid of ids.slice(0,2))assert.equal((await call(`/projects/${id}/creative/approve-scene`,{version:await version(),sceneId:sid})).status,200);
  assert.equal((await call(`/projects/${id}/creative/approve`,{version:await version(),continue:true})).status,200);
  const rows=async()=>{const sheet=await call(`/projects/${id}/sequences`);assert.equal(sheet.status,200,JSON.stringify(sheet.body).slice(0,200));return sheet.body.approvals.shots;};
  const sceneRows=(list,sid)=>list.filter(r=>r.sceneId===sid);
  // Every planned scene's rows report its approval.
  let current=await rows();
  assert.ok(sceneRows(current,ids[0]).length>0,'scene 1 has shot rows');
  assert.ok(sceneRows(current,ids[0]).every(r=>r.scenePlanApproved===true));
  assert.ok(sceneRows(current,ids[1]).every(r=>r.scenePlanApproved===true));
  // Changing scene 1's production content lapses only scene 1's plan approval.
  const draft=structuredClone((await doc(id)).draft);
  draft.scenes[0].production.shots[0].title='Edited wide shot';
  assert.equal((await call(`/projects/${id}/creative/draft`,{version:await version(),draft})).status,200);
  current=await rows();
  assert.ok(sceneRows(current,ids[0]).every(r=>r.scenePlanApproved===false),'scene 1 lapsed');
  assert.ok(sceneRows(current,ids[1]).every(r=>r.scenePlanApproved===true),'scene 2 keeps its approval');
  // A new approval for a lapsed scene is refused with the scene reason, not an artwork reason.
  const lapsedShot=sceneRows(current,ids[0])[0].id;
  const refused=await call(`/projects/${id}/sequences/approve-shots`,{shotId:lapsedShot,expectedVersions:{},fps:30});
  assert.equal(refused.status,409);
  assert.match(refused.body.error,/Approve this scene's shot plan in Creative Studio/);
  // Approving the scene again restores its approval.
  assert.equal((await call(`/projects/${id}/creative/approve-scene`,{version:await version(),sceneId:ids[0]})).status,200);
  current=await rows();
  assert.ok(sceneRows(current,ids[0]).every(r=>r.scenePlanApproved===true),'scene 1 approved again');
});
