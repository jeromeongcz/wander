// Create with AI on a video with more spoken lines than one audio job takes.
import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {createAutopilot} from '../app/server/autopilot.mjs';
import {stickProject} from './helpers/stick-project.mjs';
import {until} from './helpers/app-fixtures.mjs';

test('230 lines are recorded, trimmed and fitted, up to 100 at a time',async t=>{
  const db=new DatabaseSync(':memory:'),store={exec:q=>db.exec(q),get:(q,...a)=>db.prepare(q).get(...a),all:(q,...a)=>db.prepare(q).all(...a),run:(q,...a)=>db.prepare(q).run(...a)};
  db.exec(`CREATE TABLE projects(id TEXT PRIMARY KEY,kind TEXT,premise TEXT);INSERT INTO projects VALUES('p','Original short story','Mira walks.');CREATE TABLE creative_plans(project_id TEXT);INSERT INTO creative_plans VALUES('p');
    CREATE TABLE creative_jobs(id TEXT,project_id TEXT,state TEXT);CREATE TABLE export_jobs(id TEXT,state TEXT);CREATE TABLE jobs(id TEXT,state TEXT,stage TEXT,detail TEXT);CREATE TABLE project_teasers(project_id TEXT)`);
  const audio=Array.from({length:230},(_,i)=>({id:'line-'+i,title:'Line '+i,kind:'narration',hasAudio:false,pending:null,overlong:false})),sizes=[];
  const job=(ids,change)=>{
    assert.ok(ids?.length>0&&ids.length<=100,'one job was given '+(ids?.length??'every')+' lines');
    for(const a of audio)if(ids.includes(a.id))change(a);
    sizes.push(ids.length);const id='job-'+sizes.length;store.run('INSERT INTO jobs VALUES (?,?,?,?)',id,'completed','Done','');return {id};
  };
  const auto=createAutopilot({store,publish(){},pause:1,exporter:{},gates:{},shotLook:{},teaserPick:{},withPage:null,
    autoMusic:{list:()=>[],choose:async()=>{throw Object.assign(new Error('far enough'),{status:409});}},
    creative:{routes:()=>({default:{provider:'Codex'}}),designSteps:()=>[],reviewRoute:()=>null,routeOf:()=>null,free:()=>true,
      read:()=>({approved:1,version:1,config:{mode:'AI-assisted',duration:60,renderingStyle:'Classic Stickman'},staging:{scriptApproved:true,scenes:[]},draft:{stagedPlanning:true,title:'t',characters:[],environments:[],props:[],scenes:[{title:'One',seconds:60,production:{id:'s',shots:[]}}]}})},
    sequences:{inspect:()=>({audio,shots:[]}),
      prepareAudio:(_id,{sequenceIds})=>job(sequenceIds,a=>{a.pending={assetId:'take-'+a.id,trimmed:false};}),
      fitAudio:(_id,{sequenceIds,waiting})=>job(sequenceIds,a=>{if(waiting)a.pending.trimmed=true;else a.overlong=false;}),
      acceptAudio:(_id,{sequenceId})=>{const a=audio.find(x=>x.id===sequenceId);a.pending=null;a.hasAudio=true;a.overlong=true;}}});
  t.after(async()=>{await auto.close();db.close();});
  auto.start('p',{confirm:true,budget:auto.estimate('p').budget});
  const run=await until(()=>{const r=auto.list()[0];return r.state!=='running'&&r;},'the run did not end',20_000);
  assert.equal(run.detail,'far enough');assert.equal(run.step,'music');
  assert.deepEqual(sizes,[100,100,30,100,100,30,100,100,30]);
});

test('an audio job can be given the lines it works on',{timeout:60_000},async t=>{
  const f=await stickProject(t,{narration:'She walks.',dialogue:[{speaker:'Mira',line:'Home.'}]}),base=`/projects/${f.id}/sequences`;
  const {audio}=await f.ok(base);assert.equal(audio.length,2);
  const {id}=await f.ok(base+'/audio',{sequenceIds:[audio[1].id]},202);
  assert.equal((await f.ok('/state')).jobs.find(j=>j.id===id).total,1);
  await until(async()=>(await f.ok('/state')).jobs.find(j=>j.id===id).state!=='running','the job did not end',30_000);
  assert.equal((await f.call(base+'/audio',{sequenceIds:['not-a-line']})).status,409);
});
