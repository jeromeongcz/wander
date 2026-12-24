// A line several people say together, saved long ago as a character of its own, is taken out of an approved script without losing the approval.
import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {scriptFingerprint,sceneBasis} from '../app/server/creative/staged.mjs';
import {joinSpeakers} from '../app/shared/group-speaker.ts';
import {stickProject} from './helpers/stick-project.mjs';

test('joining speakers keeps the script and scene plans approved, and any other change is still refused',async t=>{
  const f=await stickProject(t,{others:[{name:'Basti',description:'Blue shirt'}]}),base=`/projects/${f.id}/creative/`,joined='Mira at Basti';
  await f.ok(base+'unlock',{version:(await f.doc()).version});
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite')),row=db.prepare('SELECT draft,config FROM creative_plans WHERE project_id=?').get(f.id),draft=JSON.parse(row.draft),config=JSON.parse(row.config),project=db.prepare('SELECT * FROM projects WHERE id=?').get(f.id);
  draft.characters.push({...structuredClone(draft.characters[1]),name:joined,description:'Named dialogue speaker. Appearance has not been specified.',identity:{...draft.characters[1].identity,id:'a'.repeat(32),fields:{}}});
  draft.scenes[0].characters.push(joined);draft.scenes[0].dialogue=[{speaker:joined,line:'Uwi!'}];
  draft.stagedPlanning.approvedScript=scriptFingerprint(draft,project,config);draft.stagedPlanning.planned[f.sceneId]=sceneBasis(draft,draft.scenes[0],project,config);
  db.prepare('UPDATE creative_plans SET draft=? WHERE project_id=?').run(JSON.stringify(draft),f.id);db.close();
  const before=await f.doc();assert.equal(before.staging.scriptApproved,true);assert.equal(before.staging.scenes[0].planned,true);
  const next=joinSpeakers(before.draft,joined);
  for(const change of [d=>{d.scenes[0].dialogue[0].line='Iba na.';},d=>{d.scenes[0].narration='Dagdag.';}]){
    const other=structuredClone(next);change(other);const refused=await f.call(base+'draft',{version:before.version,draft:other});assert.equal(refused.status,409,JSON.stringify(refused.body));assert.match(refused.body.error,/Unlock the approved script/);
  }
  const without=structuredClone(next);without.characters.pop();without.scenes[0].characters.pop();assert.ok((await f.call(base+'draft',{version:before.version,draft:without})).status>=400,'a real character is not taken out this way');
  const saved=await f.ok(base+'draft',{version:before.version,draft:next});
  assert.deepEqual(saved.draft.characters.map(c=>c.name),['Mira','Basti']);assert.deepEqual(saved.draft.scenes[0].dialogue,[{speaker:'Mira',line:'Uwi!'}]);
  assert.equal(saved.staging.scriptApproved,true);assert.equal(saved.staging.scenes[0].planned,true);
});
