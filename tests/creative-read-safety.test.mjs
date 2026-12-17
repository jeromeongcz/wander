import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {configDefault} from '../app/shared/creative.ts';
import {newScene,newIdentity,emptyVisual} from '../app/shared/creative-v2.ts';
import {assertReadablePlan,assertReadableConfig} from '../app/server/creative/readable-plan.mjs';

const completeScene=()=>({title:'Scene',seconds:5,beat:'',narration:'',dialogue:[],characters:[],environment:'',shot:'',art:'',motion:'',transition:'Cut',audio:'',sourceIds:[],production:newScene(5,true)});
const valid=()=>({schemaVersion:2,title:'Saved plan',logline:'',storyArc:'',characters:[],environments:[],scenes:[]});
const sql=(f,fn)=>{const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));try{return fn(db);}finally{db.close();}};
const project=async(f,title)=>(await f.post('/projects',{title,kind:'Folklore',format:'16:9'})).body.id;
const config={...configDefault,details:{fields:{'Production plan format':'sequences'}}};

test('read safety checks preserve unfinished creative choices, receipts and additive metadata byte-for-byte',()=>{
  const draft={...valid(),characters:[{name:'Hero',description:'',identity:{...newIdentity(),id:'stable-id',fields:{Age:''},approved:true}}],props:[{...newIdentity(),name:'Prop',description:'',fields:{Materials:''}}],artDirection:{...emptyVisual(),approved:true},stagedPlanning:{approvedScript:'existing-receipt',planned:{scene:'existing-basis'}},extraFutureField:{keep:true},scenes:[{...completeScene(),seconds:-1}]};
  const before=JSON.stringify(draft);assert.doesNotThrow(()=>assertReadablePlan(draft));assert.equal(JSON.stringify(draft),before,'structural checks neither normalize nor enforce creative approval');
});

for(const [name,change] of [
  ['numeric scene collection',d=>d.scenes=5],['missing character collection',d=>delete d.characters],
  ['null scene member',d=>d.scenes=[null]],['non-object profile',d=>d.characters=['hero']],
  ['non-string identity field',d=>d.characters=[{name:'Hero',description:'',identity:{...newIdentity(),fields:{Age:75}}}]],
  ['non-array shot collection',d=>{d.scenes=[completeScene()];d.scenes[0].production.shots=5;}],
  ...['dialogue','sourceIds','characters'].map(key=>['missing scene '+key,d=>{d.scenes=[completeScene()];delete d.scenes[0][key];}]),
  ['incomplete shot',d=>{d.scenes=[completeScene()];d.scenes[0].production.shots=[{id:'shot-id',title:'Shot',seconds:5}];}],
])test(`current-schema ${name} is isolated without changing stored data or other projects`,async t=>{
  const f=await app(t),bad=await project(f,'Damaged'),healthy=await project(f,'Healthy');
  const draft=valid();change(draft);const bytes=JSON.stringify(draft);
  sql(f,db=>{db.prepare('INSERT INTO creative_plans(project_id,config,draft,version,approved) VALUES (?,?,?,?,?)').run(bad,JSON.stringify(config),bytes,4,42);db.prepare('INSERT INTO creative_plans(project_id,config,draft,version) VALUES (?,?,?,?)').run(healthy,JSON.stringify(config),JSON.stringify(valid()),2);});
  const r=await f.get('/state?project='+bad);assert.equal(r.status,200);assert.equal(r.body.creative[bad].unreadable,true);assert.equal(r.body.creative[bad].draft,null);assert.ok(r.body.projects.some(p=>p.id===healthy));
  const good=await f.get('/state?project='+healthy);assert.equal(good.status,200);assert.deepEqual(good.body.creative[healthy].draft,valid());
  sql(f,db=>assert.deepEqual({...db.prepare('SELECT draft,version,approved FROM creative_plans WHERE project_id=?').get(bad)},{draft:bytes,version:4,approved:42}));
});

test('malformed current-schema approved history is isolated without rewriting the historical receipt',async t=>{
  const f=await app(t),id=await project(f,'History');const damaged=JSON.stringify({...valid(),scenes:5});
  sql(f,db=>{db.prepare('INSERT INTO creative_plans(project_id,config,draft,version) VALUES (?,?,?,2)').run(id,JSON.stringify(config),JSON.stringify(valid()));db.prepare('INSERT INTO creative_history(project_id,version,draft,approved,created) VALUES (?,1,?,42,1)').run(id,damaged);});
  assert.equal((await f.get('/state?project='+id)).body.creative[id].unreadable,true);
  sql(f,db=>assert.equal(db.prepare('SELECT draft FROM creative_history WHERE project_id=?').get(id).draft,damaged));
});

// Use the app's public constructors to exercise every required core field, not just the reported examples.
test('every required Draft, scene, production, shot, identity and sequence field is enforced',t=>{
  const base={...valid(),characters:[{name:'Hero',description:'',identity:newIdentity()}],scenes:[completeScene()]};
  const contracts=[
    ['plan',d=>d,['schemaVersion','title','logline','storyArc','characters','environments','scenes']],
    ['scene',d=>d.scenes[0],['title','seconds','beat','narration','dialogue','characters','environment','shot','art','motion','transition','audio','sourceIds']],
    ['production',d=>d.scenes[0].production,Object.keys(base.scenes[0].production)],
    ['shot',d=>d.scenes[0].production.shots[0],Object.keys(base.scenes[0].production.shots[0]).filter(key=>key!=='sequences')],
    ['identity',d=>d.characters[0].identity,Object.keys(base.characters[0].identity)],
    ['sequence',d=>d.scenes[0].production.shots[0].sequences[0],Object.keys(base.scenes[0].production.shots[0].sequences[0]).filter(key=>!['fullFrame','frameHint'].includes(key))],
  ];
  assert.doesNotThrow(()=>assertReadablePlan(base));let count=0;
  for(const [name,select,keys] of contracts)for(const key of keys){
    const original=select(base)[key],wrongType=Array.isArray(original)?{}:typeof original==='object'?[]:typeof original==='string'?0:'wrong type';
    for(const wrong of ['missing',null,wrongType]){
      const draft=structuredClone(base),record=select(draft);if(wrong==='missing')delete record[key];else record[key]=wrong;
      assert.throws(()=>assertReadablePlan(draft),TypeError,`${name}.${key} must reject ${String(wrong)}`);count++;
    }
  }
  t.diagnostic(`Checked ${count} required-field deletion/type cases`);
});

test('historical derived-hint omission stays readable for the existing repair workflow',()=>{
  const draft={...valid(),scenes:[completeScene()]};
  delete draft.scenes[0].production.shots[0].sequences[0].frameHint;
  const before=JSON.stringify(draft);assert.doesNotThrow(()=>assertReadablePlan(draft));assert.equal(JSON.stringify(draft),before);
  draft.scenes[0].production.shots[0].sequences[0].frameHint='damaged';assert.throws(()=>assertReadablePlan(draft),TypeError);
});

const badConfigs=[
  ['numeric sources',c=>c.sources=5],
  ['numeric production format',c=>c.details.fields['Production plan format']=5],
  ['missing genre',c=>delete c.genre],
  ['missing sources',c=>delete c.sources],
  ['null source entry',c=>c.sources=[null]],
  ['incomplete source',c=>c.sources=[{id:'S1'}]],
  ['invalid generation field',c=>c.generation={frameContinuity:'yes'}],
  ['invalid details fields',c=>c.details.fields=[]],
  ['incomplete motion preferences',c=>c.motionPlanning={version:1}],
];
for(const [name,change] of badConfigs)test(`saved config with ${name} is isolated in full and summary reads`,async t=>{
  const f=await app(t),bad=await project(f,'Damaged config'),healthy=await project(f,'Healthy');
  const damaged=structuredClone(config);change(damaged);const bytes=JSON.stringify(damaged);
  sql(f,db=>{db.prepare('INSERT INTO creative_plans(project_id,config,draft,version,approved) VALUES (?,?,null,4,42)').run(bad,bytes);db.prepare('INSERT INTO creative_plans(project_id,config,draft,version) VALUES (?,?,null,1)').run(healthy,JSON.stringify(configDefault));});
  for(const path of ['/state','/state?project='+bad,'/state?project='+healthy,'/state?project=']){
    const r=await f.get(path);assert.equal(r.status,200);assert.equal(r.body.creative[bad].unreadable,true);assert.deepEqual(r.body.creative[bad].config,configDefault);assert.ok(r.body.projects.some(p=>p.id===healthy));
  }
  assert.equal((await f.get('/state?project='+healthy)).body.creative[healthy].unreadable,undefined);
  sql(f,db=>assert.deepEqual({...db.prepare('SELECT config,version,approved FROM creative_plans WHERE project_id=?').get(bad)},{config:bytes,version:4,approved:42}));
});

test('legacy optional settings and partial generation preferences stay readable without defaulting or rewriting',async t=>{
  const f=await app(t),id=await project(f,'Legacy settings');
  const legacy={...configDefault,style:'Historical custom look',generation:{quality:'project'},futureSetting:{preserve:true},sources:[{id:'legacy-id',title:'Old evidence',url:'http://legacy.example',excerpt:'',verified:false}],minActionsPerShot:'retired and ignored'};delete legacy.sceneCount;
  const bytes=JSON.stringify(legacy);assert.doesNotThrow(()=>assertReadableConfig(legacy));assert.equal(JSON.stringify(legacy),bytes);
  sql(f,db=>db.prepare('INSERT INTO creative_plans(project_id,config,draft,version) VALUES (?,?,null,1)').run(id,bytes));
  const expected={...legacy};delete expected.minActionsPerShot;
  for(const path of ['/state?project='+id,'/state?project=']){const r=await f.get(path);assert.equal(r.status,200);assert.deepEqual(r.body.creative[id].config,expected);assert.equal(r.body.creative[id].unreadable,undefined);}
  sql(f,db=>assert.equal(db.prepare('SELECT config FROM creative_plans WHERE project_id=?').get(id).config,bytes));
});

test('every required core config and source field is enforced',t=>{
  const base={...configDefault,sources:[{id:'S1',title:'Source',url:'https://example.test',excerpt:'',verified:true}]};
  const before=JSON.stringify(base);assert.doesNotThrow(()=>assertReadableConfig(base));let count=0;
  for(const [select,keys] of [[c=>c,['genre','style','duration','language','quality','mode','dialogue','captions','sources']],[c=>c.sources[0],Object.keys(base.sources[0])]])for(const key of keys){
    const original=select(base)[key],wrong=Array.isArray(original)?{}:typeof original==='string'?0:'wrong type';
    for(const value of ['missing',null,wrong]){const c=structuredClone(base),record=select(c);if(value==='missing')delete record[key];else record[key]=value;assert.throws(()=>assertReadableConfig(c),TypeError,key);count++;}
  }
  assert.equal(JSON.stringify(base),before);t.diagnostic(`Checked ${count} required-config deletion/type cases`);
});
