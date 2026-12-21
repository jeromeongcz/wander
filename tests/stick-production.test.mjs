import test from 'node:test';
import assert from 'node:assert/strict';
import {stickProject} from './helpers/stick-project.mjs';

test('a hand-edited shot plays the edit, needs a new review, and can return to the plan',async t=>{
  const {ok,call,id,who}=await stickProject(t),base=`/projects/${id}/sequences`;
  const sheet=()=>ok(base);
  const first=await sheet(),shot=first.shots[0];
  assert.equal(shot.stage.camera,'static');
  assert.deepEqual(first.stickCast,[{id:who,name:'Mira'}]);
  assert.ok(first.stickDesigns.characters.length);
  const play=async()=>ok(base+'/preview',{shotId:shot.id,fps:30,visualOnly:true});
  const planned=await play();
  await ok(base+'/confirm-shot-motion',{shotId:shot.id,fps:30,basis:planned.motionReviewVersions[shot.id],confirmed:true});
  assert.equal((await sheet()).approvals.shots[0].motionReviewed,true);

  await ok(base+'/stick-stage',{shotId:shot.id,stage:{...shot.stage,camera:'pan',environment:'room'}});
  const edited=(await play()).shots[0].stick.stage;
  assert.deepEqual([edited.camera,edited.environment,edited.place],['pan','room',shot.stage.place]);
  assert.equal((await sheet()).approvals.shots[0].motionReviewed,false);
  assert.equal((await sheet()).shots[0].stageEdited,true);

  const bad=await call(base+'/stick-stage',{shotId:shot.id,stage:{...shot.stage,actions:[{subject:who,kind:'fly',start:0,duration:1}]}});
  assert.equal(bad.status,400);assert.match(bad.body.error,/Shot Walk: a human .* cannot fly/);
  assert.equal((await call(base+'/stick-stage',{shotId:'nope',stage:shot.stage})).status,404);

  await ok(base+'/stick-stage',{shotId:shot.id,stage:null});
  assert.equal((await play()).shots[0].stick.stage.camera,'static');
});
