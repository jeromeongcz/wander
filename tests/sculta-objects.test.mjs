import assert from 'node:assert/strict';
import test from 'node:test';
import {compileObject,objectSettings,scultaTemplates,suggestedTemplate} from '../app/server/sculta/templates.mjs';
import {stickProject} from './helpers/stick-project.mjs';
import {stickAdapter} from './helpers/stick-project.mjs';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {snapshotRecords,selectRecords} from '../app/server/transfers/records.mjs';
import {validateRecords} from '../app/server/transfers/import.mjs';

test('templates accept bounded parameters and never insert story text into scripts',()=>{
  assert.equal(suggestedTemplate('Old cellphone'),'phone');
  assert.equal(suggestedTemplate('A mystery creature'),null);
  assert.throws(()=>objectSettings({template:'constructor'}));
  assert.throws(()=>objectSettings({template:'cup',scale:Infinity}));
  assert.throws(()=>objectSettings({template:'cup',color:'") | bad'}));
  for(const template of Object.keys(scultaTemplates))assert.ok(compileObject({template}).length);
});

test('Sculta builds a real GLB and reference views, links approved images, and keeps revisions',{timeout:90000},async t=>{
  const f=await stickProject(t),base='/projects/'+f.id,dir=base+'/director';
  await f.ok(dir+'/prop',{version:(await f.doc()).version,name:'Cellphone',description:'A dark phone.'});
  const prop=(await f.doc()).draft.props.find(p=>p.name==='Cellphone'),route=base+'/sculta-objects';
  const started=await f.ok(route+'/'+prop.id+'/generate',{template:'phone'},202);
  let listing,row;
  for(let i=0;i<300;i++){
    listing=await f.ok(route);row=listing.objects.find(o=>o.id===prop.id);
    if(row.job?.state!=='running')break;
    await new Promise(r=>setTimeout(r,30));
  }
  assert.equal(row.job.state,'completed',row.job.detail);
  const model=row.model;assert.ok(model);assert.equal(model.stale,false);
  for(const [view,file] of Object.entries(model.files)){
    const response=await fetch(f.url+'/api/assets/'+file.id),bytes=Buffer.from(await response.arrayBuffer());
    assert.equal(response.status,200);
    assert.equal(view==='glb'?bytes.subarray(0,4).toString():bytes.subarray(0,8).toString('hex'),view==='glb'?'glTF':'89504e470d0a1a0a');
  }
  assert.ok(Object.values(model.checks).every(p=>p.watertight&&!p.non_manifold_edges));
  const saved=await f.ok(route+'/'+prop.id+'/save',{modelId:model.id});
  assert.deepEqual((await f.doc()).draft.props.find(p=>p.id===prop.id).referenceIds,[],'saving does not link the object');
  const assets=await f.ok('/sculta-assets');
  assert.equal(assets.find(a=>a.id===saved.id).glb_id,model.files.glb.id);
  for(const title of ['Lunch box · Sculta','Mug · Sculta']){
    const preset=assets.find(a=>a.title===title);assert.ok(preset);
    const glb=Buffer.from(await (await fetch(f.url+'/api/assets/'+preset.glb_id)).arrayBuffer());
    assert.equal(glb.subarray(0,4).toString(),'glTF');
    assert.ok(Object.values(preset.checks).every(p=>p.watertight&&!p.non_manifold_edges));
  }
  assert.deepEqual((await f.ok('/sculta-assets')).map(a=>a.id).sort(),assets.map(a=>a.id).sort(),'installation is idempotent');
  const linked=await f.ok(route+'/'+prop.id+'/approve',{modelId:model.id});
  assert.equal(linked.libraryId,saved.libraryId);
  assert.ok((await f.doc()).draft.props.find(p=>p.id===prop.id).referenceIds.includes(linked.libraryId));
  assert.ok((await f.ok('/state')).library.find(l=>l.id===linked.libraryId).approved);
  // A selected-project backup must include all model files and remain importable.
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'),{readOnly:true});
  try{
    const store={get:(q,...a)=>db.prepare(q).get(...a),all:(q,...a)=>db.prepare(q).all(...a)};
    const selected=selectRecords(snapshotRecords(store),{kind:'projects',selection:'specific',ids:[f.id]});
    const files=Object.values(selected.data.tables.assets.rows).map(a=>({path:'media/'+a.id}));
    assert.ok(files.some(f=>f.path==='media/'+model.files.glb.id));
    const transferable={...selected.data,browser:{}};
    assert.equal(typeof transferable.schemaVersion,'number');
    assert.doesNotThrow(()=>validateRecords(store,transferable,{records:selected.nodes,files}));
  }finally{db.close();}
  const cached=await f.ok(route+'/'+prop.id+'/generate',{template:'phone'},202);assert.equal(cached.jobId,null);
  const target=(await f.ok(dir+'/targets')).targets.find(t=>t.propId===prop.id&&t.field==='Colors');
  await f.ok(dir+'/edit',{version:(await f.doc()).version,targetId:target.id,value:'Red',apply:true});
  row=(await f.ok(route)).objects.find(o=>o.id===prop.id);assert.equal(row.model.stale,true);
  assert.equal((await f.call(route+'/'+prop.id+'/approve',{modelId:model.id})).status,409);
  assert.equal((await fetch(f.url+'/api/assets/'+model.files.glb.id)).status,200);
  await f.ok(dir+'/prop',{version:(await f.doc()).version,name:'Spare phone',description:'A spare phone.'});
  const spare=(await f.doc()).draft.props.find(p=>p.name==='Spare phone');
  await f.ok(route+'/'+spare.id+'/use',{assetId:saved.id});
  assert.deepEqual((await f.doc()).draft.props.find(p=>p.id===spare.id).referenceIds,[saved.libraryId]);
  const mug=assets.find(a=>a.title==='Mug · Sculta');
  await f.ok(route+'/'+spare.id+'/use',{assetId:mug.id});
  assert.ok((await f.doc()).draft.props.find(p=>p.id===spare.id).referenceIds.includes(mug.library_id));
  const deleted=await fetch(f.url+'/api/projects/'+f.id,{method:'DELETE',headers:{'x-wanderer':'1'}});
  assert.equal(deleted.status,200);
  assert.equal((await f.ok('/sculta-assets')).find(a=>a.id===saved.id).glb_id,model.files.glb.id);
  assert.equal((await fetch(f.url+'/api/assets/'+model.files.glb.id)).status,200);
  assert.ok(started.jobId);
});

test('Autopilot links supported objects before shot planning and leaves unsupported objects alone',{timeout:60000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'sculta-auto-'));
  const server=await start({port:0,dir,creativeAdapters:{Codex:stickAdapter({wide:true,described:true,things:[
    {name:'Cellphone',description:'A dark phone.',fields:[],referenceUses:[]},
    {name:'Mystery artifact',description:'An unknown object.',fields:[],referenceUses:[]},
  ]})}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
  const call=async(path,body)=>{const r=await fetch('http://127.0.0.1:'+server.port+'/api'+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});
    const data=await r.json();assert.ok(r.ok,path+' '+JSON.stringify(data).slice(0,300));return data;};
  await call('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}});
  const {id}=await call('/projects',{title:'Test',kind:'Original short story',format:'16:9',premise:'Mira walks.',
    config:{...configDefault,duration:8,sceneCount:1,details:{research:'disabled',fields:{}}}});
  const route='/projects/'+id+'/autopilot',plan=await call(route);
  await call(route,{confirm:true,budget:plan.budget,stopAtReferences:false,stopBeforeExport:true});
  let state;
  for(let i=0;i<600;i++){
    state=await call('/state');const run=state.autopilot.find(r=>r.projectId===id);
    if(state.creative[id].draft?.props?.some(p=>p.name==='Cellphone'&&p.referenceIds?.length)||run&&run.state!=='running')break;
    await new Promise(r=>setTimeout(r,30));
  }
  const props=state.creative[id].draft?.props??[],phone=props.find(p=>p.name==='Cellphone'),unknown=props.find(p=>p.name==='Mystery artifact');
  assert.ok(phone?.referenceIds?.length,JSON.stringify(state.autopilot).slice(-1500));
  assert.deepEqual(unknown.referenceIds,[]);
  assert.equal((await call('/projects/'+id+'/sculta-objects')).objects.find(o=>o.id===phone.id).model.automatic,1);
  if(state.autopilot.find(r=>r.projectId===id)?.state==='running')await call(route+'/cancel',{});
});
