// Two different videos may ask the AI at the same time; one video never asks twice, and work on this computer takes turns.
import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {createAutopilot} from '../app/server/autopilot.mjs';
import {stickAdapter} from './helpers/stick-project.mjs';
import {until} from './helpers/app-fixtures.mjs';

test('two projects ask the AI together; the same project and a third one wait',{timeout:60_000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'two-videos-')),plain=stickAdapter({described:true,scenes:1,seconds:8}),held=[];let hold=false;
  const adapter={...plain,generate:async(...a)=>{if(hold)await new Promise(r=>held.push(r));return plain.generate(...a);}},open=()=>start({port:0,dir,creativeAdapters:{Codex:adapter}});
  let server=await open();t.after(async()=>{held.forEach(r=>r());await server.close();await rm(dir,{recursive:true,force:true}).catch(()=>{});});
  // A workspace from before this change only allows one running request in all.
  await server.close();const db=new DatabaseSync(join(dir,'wanderer.sqlite'));db.exec("CREATE UNIQUE INDEX IF NOT EXISTS one_creative_job ON creative_jobs(state) WHERE state='running'");db.close();server=await open();
  const call=async(path,body)=>{const r=await fetch(`http://127.0.0.1:${server.port}/api${path}`,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
  await call('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}});
  const make=async title=>(await call('/projects',{title,kind:'Original short story',format:'16:9',premise:'Mira walks.',config:{...configDefault,duration:8,sceneCount:1,details:{research:'disabled',fields:{}}}})).body.id;
  const [a,b,c]=[await make('A'),await make('B'),await make('C')],state=async()=>(await call('/state')).body;
  const ask=async(id,stage='script')=>call(`/projects/${id}/creative/generate`,{version:(await state()).creative[id].version,stage}),running=async()=>(await state()).jobs.filter(j=>j.state==='running'&&j.route).map(j=>j.project_id).sort();
  // A has a script already, so its own steps can be checked while B asks.
  assert.equal((await ask(a)).status,202);await until(async()=>!(await running()).length&&(await state()).creative[a].draft,'no script');
  hold=true;assert.equal((await ask(b)).status,202);
  assert.equal((await call(`/projects/${a}/creative/approve-script`,{version:(await state()).creative[a].version,confirmSources:true})).status,200);
  const unlock=await call(`/projects/${a}/creative/unlock-script`,{version:(await state()).creative[a].version,confirm:true});assert.equal(unlock.status,200,JSON.stringify(unlock.body));
  await call(`/projects/${a}/creative/approve-script`,{version:(await state()).creative[a].version,confirmSources:true});
  const sceneId=(await state()).creative[a].staging.scenes[0].id,second=await call(`/projects/${a}/creative/generate`,{version:(await state()).creative[a].version,stage:'scene-shots',sceneId});
  assert.equal(second.status,202,JSON.stringify(second.body));assert.deepEqual(await running(),[a,b].sort());
  const same=await ask(b);assert.equal(same.status,409);assert.match(same.body.error,/this project/i);
  const third=await ask(c);assert.equal(third.status,409);assert.match(third.body.error,/two other videos/i);
  await until(()=>held.length===2,'both requests were sent');hold=false;held.splice(0).forEach(r=>r());
  await until(async()=>!(await running()).length,'they did not end');const now=await state();
  assert.ok(now.creative[b].draft);assert.equal(now.creative[a].staging.scenes[0].planned,true);
  assert.equal((await ask(c)).status,202);await until(async()=>!(await running()).length,'the third did not end');
});

/** Two or three projects with stand-in AI and voices. `slow` holds a kind of work of a project until it is released. */
function runs(t,ready){
  const db=new DatabaseSync(':memory:'),store={exec:q=>db.exec(q),get:(q,...a)=>db.prepare(q).get(...a),all:(q,...a)=>db.prepare(q).all(...a),run:(q,...a)=>db.prepare(q).run(...a)};
  db.exec(`CREATE TABLE projects(id TEXT PRIMARY KEY,kind TEXT,premise TEXT);CREATE TABLE creative_plans(project_id TEXT);
    CREATE TABLE creative_jobs(id TEXT,project_id TEXT,state TEXT,stage TEXT,detail TEXT);CREATE TABLE export_jobs(id TEXT,state TEXT);CREATE TABLE jobs(id TEXT,state TEXT,stage TEXT,detail TEXT);CREATE TABLE project_teasers(project_id TEXT)`);
  const projects={},events=[],open=new Map();let n=0;
  for(const [id,written] of Object.entries(ready)){db.prepare('INSERT INTO projects VALUES(?,?,?)').run(id,'Original short story','Mira walks.');db.prepare('INSERT INTO creative_plans VALUES(?)').run(id);projects[id]={written,audio:[{id:id+'-line',title:'Line',kind:'narration',hasAudio:false,pending:null,overlong:false}]};}
  const work=(table,id,kind,done)=>{const job='job-'+(++n);table==='jobs'?store.run('INSERT INTO jobs VALUES(?,?,?,?)',job,'running','',''):store.run('INSERT INTO creative_jobs VALUES(?,?,?,?,?)',job,id,'running','','');
    events.push('+'+id+' '+kind);open.set(id+' '+kind,(state='completed')=>{if(state==='completed')done();events.push('-'+id+' '+kind);open.delete(id+' '+kind);store.run(`UPDATE ${table} SET state=? WHERE id=?`,state,job);});return {id:job};};
  const auto=createAutopilot({store,publish(){},pause:1,exporter:{cancel:()=>false},gates:{},shotLook:{},teaserPick:{},withPage:null,
    autoMusic:{list:()=>[],choose:async()=>{throw Object.assign(new Error('far enough'),{status:409});}},
    creative:{routes:()=>({default:{provider:'Codex'}}),designSteps:()=>[],reviewRoute:()=>null,routeOf:()=>null,free:id=>!store.get("SELECT 1 FROM creative_jobs WHERE project_id=? AND state='running'",id),cancel:()=>false,finishEarly:()=>false,generate:async id=>work('creative_jobs',id,'ai',()=>{projects[id].written=true;}),
      read:id=>({approved:1,version:1,config:{mode:'AI-assisted',duration:60,sceneCount:1,renderingStyle:'Classic Stickman'},staging:{scriptApproved:true,scenes:[]},draft:projects[id].written?{stagedPlanning:true,title:'t',characters:[],environments:[],props:[],scenes:[{title:'One',seconds:60,production:{id:'s',shots:[]}}]}:null})},
    sequences:{inspect:id=>({audio:projects[id].audio,shots:[]}),cancel:()=>{for(const [k,end] of open)if(k.endsWith('voices'))end('cancelled');return true;},prepareAudio:id=>work('jobs',id,'voices',()=>{projects[id].audio[0].hasAudio=true;})}});
  t.after(async()=>{await auto.close();db.close();});
  const go=id=>auto.start(id,{confirm:true,budget:auto.estimate(id).budget}),is=id=>auto.list().find(r=>r.projectId===id);
  return {auto,go,is,events,open,has:key=>until(()=>open.has(key),key+' did not start',5_000),ended:id=>until(()=>is(id).state!=='running'&&is(id),id+' did not end',5_000)};
}
const moment=()=>new Promise(r=>setTimeout(r,60));

test('one video asks the AI while another records, and their recordings take turns',async t=>{
  const f=runs(t,{a:true,b:false,c:true});
  f.go('a');await f.has('a voices');f.go('b');await f.has('b ai');
  assert.throws(()=>f.go('a'),/already being made/);assert.throws(()=>f.go('c'),/Two videos are already being made/);
  f.open.get('b ai')();await moment();assert.equal(f.open.has('b voices'),false,'b waits for the voice of a');assert.match(f.is('b').detail,/Waiting/);
  f.open.get('a voices')();assert.equal((await f.ended('a')).step,'music');await f.has('b voices');f.open.get('b voices')();
  assert.equal((await f.ended('b')).detail,'far enough');assert.deepEqual(f.events,['+a voices','+b ai','-b ai','-a voices','+b voices','-b voices']);
  f.go('c');await f.has('c voices');f.open.get('c voices')();await f.ended('c');
});
test('two videos ask the AI at the same time',async t=>{
  const f=runs(t,{a:false,b:false});f.go('a');f.go('b');await f.has('a ai');await f.has('b ai');
  f.open.get('a ai')();f.open.get('b ai')();await until(()=>f.open.size===1,'one records');await moment();assert.equal(f.open.size,1);
  [...f.open.values()][0]();await until(()=>f.open.size===1&&[f.is('a'),f.is('b')].some(r=>r.state!=='running'),'then the other');[...f.open.values()][0]();await f.ended('a');await f.ended('b');
});
test('cancelling a video that records lets the other one go on',async t=>{
  const f=runs(t,{a:true,b:true});f.go('a');await f.has('a voices');f.go('b');await moment();assert.equal(f.open.has('b voices'),false);
  f.auto.cancel('a');assert.equal((await f.ended('a')).state,'cancelled');await f.has('b voices');f.open.get('b voices')();assert.equal((await f.ended('b')).detail,'far enough');
});

test('Continue works again after a usage limit',{timeout:60_000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'after-limit-')),plain=stickAdapter({described:true,scenes:1,seconds:8});let limited=true,asked=0;
  const adapter={...plain,generate:async(...a)=>{asked++;if(limited)throw Object.assign(new Error('Provider reported a usage limit.'),{status:429,code:'limit'});return plain.generate(...a);}};
  const server=await start({port:0,dir,creativeAdapters:{Codex:adapter}});t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true}).catch(()=>{});});
  const call=async(path,body)=>(await fetch(`http://127.0.0.1:${server.port}/api${path}`,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)})).json();
  await call('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}});
  const {id}=await call('/projects',{title:'A',kind:'Original short story',format:'16:9',premise:'Mira walks.',config:{...configDefault,duration:8,sceneCount:1,details:{research:'disabled',fields:{}}}});
  const run=async()=>(await call('/state')).autopilot.find(r=>r.projectId===id),go=async()=>call(`/projects/${id}/autopilot`,{confirm:true,budget:(await call(`/projects/${id}/autopilot`)).budget});
  await go();await until(async()=>(await run()).state==='stopped','the limit did not stop the run');
  assert.match((await run()).detail,/AI limit was reached/);assert.deepEqual((await call('/state')).aiLimits,['Codex']);assert.equal(asked,1);
  limited=false;await go();await until(()=>asked>1,'Continue did not ask the AI again',15_000);
  assert.deepEqual((await call('/state')).aiLimits,[]);
});
test('Pause stops recording on this computer at once and gives the turn to the other video',async t=>{
  const r=runs(t,{a:true,b:true});r.go('a');await r.has('a voices');r.go('b');await moment();assert.ok(!r.open.has('b voices'));
  r.auto.pause('a');assert.equal((await r.ended('a')).state,'paused');await r.has('b voices');r.open.get('b voices')();await r.ended('b');
  r.go('a');await r.has('a voices');
});
