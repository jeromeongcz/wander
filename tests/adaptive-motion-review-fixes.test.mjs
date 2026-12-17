import test from 'node:test';
import assert from 'node:assert/strict';
import {compileScene,plannedShotRefinement,scenePlanningPrompt} from '../app/server/creative/staged.mjs';
import {motionStepStates} from '../app/shared/motion-intent.ts';
import {correctionSuggestions} from '../app/shared/visual-review.ts';
import {p,config,fixture,response,compile} from './fixtures/adaptive-motion-scene.mjs';

// Fixes from the review of main: steps survive refinement and planner output, step times are shot-relative in the prompt,
// the world-rule correction appears only when a rule applies, and step text is short.

function withSteps(draft){
  const shot=draft.scenes[0].production.shots[0],intent=shot.motionIntents[0];
  intent.steps=[{at:intent.start+0.5,visible:'left foot lands'},{at:intent.start+1,visible:'weight shifts forward'}];
  return intent.steps;
}

test('shot refinement keeps the existing steps of a retained movement when the reply has none',()=>{
  const draft=compile(fixture()),scene=draft.scenes[0];
  const first=withSteps(draft);
  const target=plannedShotRefinement({type:'shot',sceneId:scene.production.id,shotId:scene.production.shots[0].id,instruction:'Improve the walking progression'},draft,p,config,'adaptive-scene');
  assert.ok(target,'refinement is available for this shot');
  const input=response(draft,true).shots[0];
  assert.equal(input.movements[0].steps,undefined,'the reply carries no steps');
  const next=target.apply(input);
  assert.deepEqual(next.scenes[0].production.shots[0].motionIntents[0].steps,first);
});

test('planner output keeps the steps of a movement',()=>{
  const draft=fixture(),scene=draft.scenes[0];
  const reply=response(draft,true);
  const steps=[{at:reply.shots[0].movements[0].start+0.5,visible:'left foot lands'}];
  reply.shots[0].movements[0].steps=steps;
  const next=compileScene(reply,draft,scene,p,config,'adaptive-scene');
  assert.deepEqual(next.scenes[0].production.shots[0].motionIntents[0].steps,steps);
});

test('the planning prompt says step times are seconds from the start of the shot',()=>{
  const draft=fixture(),scene=draft.scenes[0];
  const prompt=scenePlanningPrompt(draft,scene,p,{...config});
  assert.match(prompt,/seconds from the start of the shot/);
});

test('the world-rule correction appears only when the caller says a rule applies',()=>{
  const checks={playback:'issue'};
  assert.doesNotMatch(correctionSuggestions(checks).map(s=>s.text).join(' '),/world rule/);
  assert.match(correctionSuggestions(checks,{worldRule:true}).map(s=>s.text).join(' '),/world rule/);
});

test('a movement without visible text cannot break step timing, and step text is short',()=>{
  const out=motionStepStates([{start:0,end:4,steps:[{at:1,visible:'left foot lands'}]}],0,4);
  assert.deepEqual(out,[]);
  const walk=motionStepStates([{start:0,end:4,visible:'Sela walks along the canal path toward the gate',type:'walk',steps:[{at:1,visible:'left foot lands'}]}],0,4);
  assert.deepEqual(walk,[{at:1,text:'walk: left foot lands'}]);
});

// Round 4: the planner's steps go through compileScene, whose validation is not marked as AI output.
test('a bad planner step through the real compile path is dropped with a note, not fatal',()=>{
  const draft=fixture(),scene=draft.scenes[0],reply=response(draft,true),m=reply.shots[0].movements[0];
  m.steps=[{at:m.start+0.5,visible:'left foot lands'},{at:m.end,visible:'at the very end'},{at:m.start+0.5,visible:'same time'},{at:m.start+1,visible:'weight shifts'}];
  const notes=[];
  const next=compileScene(reply,draft,scene,p,config,'adaptive-scene',notes);
  assert.deepEqual(next.scenes[0].production.shots[0].motionIntents[0].steps.map(s=>s.visible),['left foot lands','weight shifts']);
  assert.match(notes.join(' '),/dropped 2 movement steps/);
});

test('compiling the same scene twice with one notes list says a dropped step once',()=>{
  const draft=fixture(),scene=draft.scenes[0],reply=response(draft,true),m=reply.shots[0].movements[0];
  m.steps=[{at:m.start+0.5,visible:'left foot lands'},{at:m.end,visible:'at the very end'}];
  const notes=[];
  compileScene(reply,draft,scene,p,config,'adaptive-scene',notes);
  compileScene(reply,draft,scene,p,config,'adaptive-scene',notes);
  assert.equal(notes.filter(n=>/dropped 1 movement step/.test(n)).length,1);
});
