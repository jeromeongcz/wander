// Every progress step makes each open tab ask for the whole state again, so one answer must read a plan once.
import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {createRequirements} from '../app/server/references/requirements.mjs';
import {renderingStyles} from '../app/shared/rendering-styles.ts';
import {createGates} from '../app/server/gates.mjs';
import {forgetDraft,planSynopsis,sharedApproved,sharedDraft} from '../app/server/creative/plan-cache.mjs';
import {app} from './helpers/app-fixtures.mjs';

test('listing references reads the plan of a project a fixed number of times, however many references it has',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());let reads=0;
  const store={exec:q=>db.exec(q),get:(q,...a)=>{if(/FROM creative_plans/.test(q))reads++;return db.prepare(q).get(...a);},all:(q,...a)=>db.prepare(q).all(...a),run:(q,...a)=>db.prepare(q).run(...a),tx:f=>f()};
  db.exec(`CREATE TABLE projects(id TEXT PRIMARY KEY);CREATE TABLE creative_plans(project_id TEXT,config TEXT,draft TEXT,approved INTEGER,version INTEGER);CREATE INDEX creative_plans_state ON creative_plans(project_id,version,approved);CREATE TABLE imagegen_results(id TEXT,requirement_id TEXT,state TEXT,meta TEXT);
    CREATE TABLE library_entries(id TEXT,asset_id TEXT,approved INTEGER);CREATE TABLE assets(id TEXT);INSERT INTO projects VALUES('p')`);
  const style=value=>db.prepare('UPDATE creative_plans SET config=?').run(JSON.stringify({renderingStyle:value}));
  db.prepare('INSERT INTO creative_plans VALUES(?,?,?,NULL,1)').run('p','{}',JSON.stringify({characters:[],environments:[],props:[]}));style(renderingStyles[0]);
  const requirements=createRequirements({store,publish(){},artwork:{}});
  const add=n=>db.prepare("INSERT INTO asset_requirements(id,project_id,key,kind,name,source,created,updated) VALUES(?,'p',?,'object',?,'plan',1,1)").run('r'+n,'k'+n,'Thing '+n);
  const cost=()=>{reads=0;const rows=requirements.list();return [rows.length,reads];};
  add(1);cost();const [,one]=cost();for(let n=2;n<=20;n++)add(n);
  assert.deepEqual(cost(),[20,one]);
  // Nothing is remembered between two answers: a changed style shows at once.
  style(renderingStyles[1]);assert.equal(requirements.list()[0].renderingStyle,renderingStyles[1]);
});

test('checking which steps are open reads each plan once',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec("CREATE TABLE projects(id TEXT PRIMARY KEY);INSERT INTO projects VALUES('p')");
  const plan={approved:1,config:{},draft:{}};let reads=0;
  const gates=createGates({store:{exec:q=>db.exec(q),all:q=>db.prepare(q).all()},creative:{plan:()=>{reads++;return plan;}},
    sequences:{has:(id,c)=>c===plan,approvalStatus:(id,fps,c)=>({visuals:c===plan,compose:false})}});
  assert.deepEqual(gates.list(),{p:{plan:true,visuals:true,compose:false,max:2}});assert.equal(reads,1);
});

test('a plan is parsed once for each version, and a changed plan is read again',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());let drafts=0;
  const store={get:(q,...a)=>{if(/^SELECT draft/.test(q))drafts++;return db.prepare(q).get(...a);}};
  db.exec(`CREATE TABLE creative_plans(project_id TEXT PRIMARY KEY,config TEXT,draft TEXT,approved INTEGER,version INTEGER);CREATE INDEX creative_plans_state ON creative_plans(project_id,version,approved);
    CREATE TABLE creative_history(project_id TEXT,version INTEGER,draft TEXT,approved INTEGER);INSERT INTO creative_plans VALUES('p','{}','{"title":"One"}',NULL,1),('empty','{}',NULL,NULL,0)`);
  assert.equal(sharedDraft(store,'empty'),null);assert.equal(sharedDraft(store,'nobody'),null);
  assert.equal(sharedDraft(store,'p').title,'One');assert.equal(sharedDraft(store,'p'),sharedDraft(store,'p'));assert.equal(drafts,1);
  db.exec(`UPDATE creative_plans SET draft='{"title":"Two"}',version=2`);assert.equal(sharedDraft(store,'p').title,'Two');
  // An import can replace a plan without a new version number.
  db.exec(`UPDATE creative_plans SET draft='{"title":"Three"}'`);assert.equal(sharedDraft(store,'p').title,'Three');
  db.exec(`UPDATE creative_plans SET draft='{"title":"Seven"}'`);forgetDraft(store,'p');assert.equal(sharedDraft(store,'p').title,'Seven');
  assert.equal(sharedApproved(store,'p',3),null);
  db.exec(`INSERT INTO creative_history VALUES('p',1,'{"title":"Old"}',5),('p',2,'{"title":"Newer"}',6),('p',3,'{"title":"Not approved"}',NULL)`);
  assert.equal(sharedApproved(store,'p',4).title,'Newer');assert.equal(sharedApproved(store,'p',2).title,'Old');
  db.exec("DELETE FROM creative_plans WHERE project_id='p'");assert.equal(sharedDraft(store,'p'),null);
});

test('the synopsis of a project that is not open is read once for each version, and a damaged plan has none',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());let reads=0;
  const store={get:(q,...a)=>{if(/logline/.test(q))reads++;return db.prepare(q).get(...a);}};
  db.exec(`CREATE TABLE creative_plans(project_id TEXT PRIMARY KEY,config TEXT,draft TEXT,approved INTEGER,version INTEGER);CREATE INDEX creative_plans_state ON creative_plans(project_id,version,approved);
    INSERT INTO creative_plans VALUES('p','{}','{"logline":" One day. ","storyArc":"They go home."}',NULL,1),('empty','{}',NULL,NULL,0),('bare','{}','{"logline":"","storyArc":""}',NULL,1),('damaged','{}','{"logline":',NULL,1)`);
  assert.deepEqual(planSynopsis(store,'p'),{logline:'One day.',storyArc:'They go home.'});planSynopsis(store,'p');assert.equal(reads,1);
  db.exec(`UPDATE creative_plans SET draft='{"logline":"Two days.","storyArc":"They go home."}',version=2 WHERE project_id='p'`);
  assert.equal(planSynopsis(store,'p').logline,'Two days.');
  for(const id of ['empty','bare','damaged','nobody'])assert.equal(planSynopsis(store,id),null,id);
});

test('pages that ask together get the same state, and a change shows at once',async t=>{
  const f=await app(t),titles=async()=>(await(await fetch(f.url()+'/api/state')).json()).projects.map(p=>p.title);
  const add=title=>f.post('/projects',{title,kind:'Folklore',format:'16:9',premise:'Water climbs the city.'});
  assert.equal((await add('First river')).status,201);
  assert.deepEqual(await Promise.all([titles(),titles(),titles()]),[['First river'],['First river'],['First river']]);
  assert.equal((await add('Second river')).status,201);assert.equal((await titles()).length,2);
  assert.deepEqual((await(await fetch(f.url()+'/api/project-list')).json()).projects.map(p=>p.title).sort(),['First river','Second river']);
});
