// Every progress step makes each open tab ask for the whole state again, so one answer must read a plan once.
import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {createRequirements} from '../app/server/references/requirements.mjs';
import {renderingStyles} from '../app/shared/rendering-styles.ts';
import {createGates} from '../app/server/gates.mjs';

test('listing references reads the plan of a project a fixed number of times, however many references it has',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());let reads=0;
  const store={exec:q=>db.exec(q),get:(q,...a)=>{if(/FROM creative_plans/.test(q))reads++;return db.prepare(q).get(...a);},all:(q,...a)=>db.prepare(q).all(...a),run:(q,...a)=>db.prepare(q).run(...a),tx:f=>f()};
  db.exec(`CREATE TABLE projects(id TEXT PRIMARY KEY);CREATE TABLE creative_plans(project_id TEXT,config TEXT,draft TEXT);CREATE TABLE imagegen_results(id TEXT,requirement_id TEXT,state TEXT,meta TEXT);
    CREATE TABLE library_entries(id TEXT,asset_id TEXT,approved INTEGER);CREATE TABLE assets(id TEXT);INSERT INTO projects VALUES('p')`);
  const style=value=>db.prepare('UPDATE creative_plans SET config=?').run(JSON.stringify({renderingStyle:value}));
  db.prepare('INSERT INTO creative_plans VALUES(?,?,?)').run('p','{}',JSON.stringify({characters:[],environments:[],props:[]}));style(renderingStyles[0]);
  const requirements=createRequirements({store,publish(){},artwork:{}});
  const add=n=>db.prepare("INSERT INTO asset_requirements(id,project_id,key,kind,name,source,created,updated) VALUES(?,'p',?,'object',?,'plan',1,1)").run('r'+n,'k'+n,'Thing '+n);
  const cost=()=>{reads=0;const rows=requirements.list();return [rows.length,reads];};
  add(1);const [,one]=cost();for(let n=2;n<=20;n++)add(n);
  assert.deepEqual(cost(),[20,one]);
  // Nothing is remembered between two answers: a changed style shows at once.
  style(renderingStyles[1]);assert.equal(requirements.list()[0].renderingStyle,renderingStyles[1]);
});

test('checking which steps are open reads each plan once',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());db.exec("CREATE TABLE projects(id TEXT PRIMARY KEY);INSERT INTO projects VALUES('p')");
  const plan={approved:1,config:{},draft:{}};let reads=0;
  const gates=createGates({store:{exec:q=>db.exec(q),all:q=>db.prepare(q).all()},creative:{read:()=>{reads++;return plan;}},
    sequences:{has:(id,c)=>c===plan,approvalStatus:(id,fps,c)=>({visuals:c===plan,compose:false})}});
  assert.deepEqual(gates.list(),{p:{plan:true,visuals:true,compose:false,max:2}});assert.equal(reads,1);
});
