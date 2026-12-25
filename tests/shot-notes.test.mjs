import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {splitShotNotes} from '../app/shared/shot-notes.ts';
import {stickAdapter} from './helpers/stick-project.mjs';
import {until} from './helpers/app-fixtures.mjs';

test('only the storyboard and shot planning parts are left out',()=>{
  assert.deepEqual(splitShotNotes('STORY\nMira walks.\n\nSTORYBOARD AND SHOT PLANNING\n\nUse 14 shots.\n- Props\n\nAUDIO DIRECTION\nSoft piano.'),
    {headings:['STORYBOARD AND SHOT PLANNING'],rest:'STORY\nMira walks.\n\nAUDIO DIRECTION\nSoft piano.'});
  assert.deepEqual(splitShotNotes('## Story\nMira walks.\n## Shot list\n### Shot 1\nWide.\n## Music\nPiano.'),{headings:['Shot list'],rest:'## Story\nMira walks.\n## Music\nPiano.'});
  // A scene after the storyboard heading is story, so it stays.
  assert.equal(splitShotNotes('STORYBOARD\nUse 14 shots.\n\nSCENE 1\nMira walks.').rest,'SCENE 1\nMira walks.');
  for(const notes of ['Mira keeps a storyboard in her bag.','A story\nwith a shot plan inside a sentence.','','STORYBOARD\nMira walks.'])
    assert.deepEqual(splitShotNotes(notes),{headings:[],rest:notes});
});

test('a long brief can be regenerated without its shot planning, and the notes keep it',async t=>{
  const prompts=[],dir=await mkdtemp(join(tmpdir(),'shot-notes-'));let fail=false;
  const adapter=stickAdapter({onPrompt:p=>{prompts.push(p);if(fail)throw new Error('offline');}});
  const server=await start({port:0,dir,creativeAdapters:{Codex:adapter}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true}).catch(()=>{});});
  const api=`http://127.0.0.1:${server.port}/api`,state=()=>fetch(api+'/state').then(r=>r.json());
  const post=async(path,body)=>{const r=await fetch(api+path,{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
  await post('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}});
  const premise='Mira walks home.\n\nSHOT PLANNING\n'+'Use a wide shot. '.repeat(1600)+'\n\nMUSIC\nSoft piano.';
  const {body:{id}}=await post('/projects',{title:'Grove',kind:'Original short story',format:'16:9',premise,config:{...configDefault,duration:8,sceneCount:1}});
  const ask=async more=>post(`/projects/${id}/creative/generate`,{version:(await state()).creative[id].version,stage:'script',force:true,...more});
  const last=async()=>until(async()=>{const j=(await state()).jobs.find(j=>j.project_id===id);return j&&j.state!=='running'?j:null;});

  const refused=await ask({});
  assert.equal(refused.status,400);assert.match(refused.body.error,/Shorten the creative brief/);assert.equal(prompts.length,0);
  assert.equal((await ask({leaveOutShotNotes:true})).status,202);
  assert.equal((await last()).state,'completed');
  assert.equal(prompts.length,1);assert.ok(!prompts[0].includes('wide shot'));assert.match(prompts[0],/Mira walks home\./);assert.match(prompts[0],/Soft piano\./);
  assert.equal((await state()).projects.find(p=>p.id===id).premise,premise,'the notes are not changed');

  fail=true;await ask({leaveOutShotNotes:true});const failed=await last();assert.equal(failed.state,'failed');
  fail=false;assert.equal((await post(`/jobs/${failed.id}/creative-retry`,{confirm:true})).status,202);
  await until(async()=>prompts.length===3);assert.equal(prompts[2],prompts[1],'a retry sends the same request');
  await last();
});
