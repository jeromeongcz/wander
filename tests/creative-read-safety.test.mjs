import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {configDefault} from '../app/shared/creative.ts';
import {assertReadablePlan} from '../app/server/creative/readable-plan.mjs';

const valid=()=>({schemaVersion:2,title:'Saved plan',logline:'',storyArc:'',characters:[],environments:[],scenes:[]});
const sql=(f,fn)=>{const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));try{return fn(db);}finally{db.close();}};
const project=async(f,title)=>(await f.post('/projects',{title,kind:'Folklore',format:'16:9'})).body.id;
const config={...configDefault,details:{fields:{'Production plan format':'sequences'}}};

test('read safety checks preserve unfinished creative choices, receipts and additive metadata byte-for-byte',()=>{
  const draft={...valid(),characters:[{name:'Hero',description:'',identity:{id:'stable-id',fields:{Age:''},referenceIds:[],referenceUses:[],approved:true}}],props:[{name:'Prop',description:'',fields:{Materials:''}}],artDirection:{fields:{},approved:true},stagedPlanning:{approvedScript:'existing-receipt',planned:{scene:'existing-basis'}},extraFutureField:{keep:true},scenes:[{title:'',seconds:-1,narration:'',characters:[],dialogue:[],production:{id:'stable-scene',shots:[]}}]};
  const before=JSON.stringify(draft);assert.doesNotThrow(()=>assertReadablePlan(draft));assert.equal(JSON.stringify(draft),before,'structural checks neither normalize nor enforce creative approval');
});

for(const [name,change] of [
  ['numeric scene collection',d=>d.scenes=5],['missing character collection',d=>delete d.characters],
  ['null scene member',d=>d.scenes=[null]],['non-object profile',d=>d.characters=['hero']],
  ['non-string identity field',d=>d.characters=[{name:'Hero',identity:{fields:{Age:75}}}]],
  ['non-array shot collection',d=>d.scenes=[{production:{shots:5}}]],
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
