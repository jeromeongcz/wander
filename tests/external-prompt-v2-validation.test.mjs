import assert from 'node:assert/strict';
import test from 'node:test';
import {profileExternalPrompt,formatExternalProfile} from '../app/shared/external-prompts/profiles.ts';
import {compileExternalPrompt} from '../app/shared/external-prompts/index.ts';
import {validateExternalPrompt} from '../app/shared/external-prompts/validation.ts';
import {compileExternalVideo} from '../app/shared/external-prompts/video.ts';

test('prompt validation reports authored conflicts without treating negative exclusions as conflicting facts',()=>{
  const warnings=validateExternalPrompt({assetType:'character-reference',positive:'Create a full-body portrait of a youthful character with black hair.',negative:'elderly, white hair, close-up'});
  assert.equal(warnings.some(w=>w.code==='conflicting-age'),false);
  assert.equal(warnings.some(w=>w.code==='conflicting-hair'),false);
  assert.equal(warnings.some(w=>w.code==='conflicting-framing'),false);
  const conflict=validateExternalPrompt({assetType:'character-reference',positive:'Create a youthful elderly character with black hair and white hair in full-body close-up framing.'});
  assert.deepEqual(conflict.map(w=>w.code).sort(),['conflicting-age','conflicting-framing','conflicting-hair']);
});

test('video compiler preserves exact resolved duration, explicit stillness and warns on missing authored movement',()=>{
  const input={coverage:'opening',renderingStyle:'Illustrated',aspectRatio:'16:9',durationSeconds:2,startSeconds:0,endSeconds:2,startState:'Standing beside the hatch',endingState:'Standing beside the hatch',subjectMovements:[],environmentMovements:[],cameraDirection:[],continuity:[],dialogueDirection:[],still:true};
  const still=compileExternalVideo(input);
  assert.equal(still.durationSeconds,2);
  assert.match(still.positive,/Hold the approved composition/);
  assert.equal(still.warnings.some(w=>w.code==='missing-video-movement'),false);
  const unresolved=compileExternalVideo({...input,still:false,durationSeconds:3});
  assert.equal(unresolved.warnings.find(w=>w.code==='invalid-video-duration')?.level,'blocking');
  assert.ok(unresolved.warnings.some(w=>w.code==='missing-video-movement'));
  const incomplete=compileExternalVideo({...input,startState:'',endingState:'',still:false});
  assert.ok(incomplete.warnings.some(w=>w.code==='missing-video-start-state'));
  assert.ok(incomplete.warnings.some(w=>w.code==='missing-video-ending-state'));
});

test('generator formatting keeps the intended positive and negative instructions',()=>{
  const formatted=formatExternalProfile('Create one illustrated traveler.','No extra people.','gemini');
  assert.match(formatted.positive,/Create one illustrated traveler/);
  assert.match(formatted.positive,/Avoid\nNo extra people\./);
  assert.equal(formatted.negative,'');
  const stable=formatExternalProfile('Create one illustrated traveler.','No extra people.','stable-diffusion');
  assert.equal(stable.positive,'Create one illustrated traveler.');
  assert.equal(stable.negative,'No extra people.');
  const manual=compileExternalPrompt({assetType:'character-reference',renderingStyle:'Illustrated',objective:'',sections:[],manualText:'Use this exact approved wording.',manualOverride:true});
  const manualGemini=profileExternalPrompt(manual,'gemini');
  assert.equal(manualGemini.positive,'Use this exact approved wording.');
  assert.equal(manualGemini.negative,'');
});

test('inline and separate negative profiles have one authoritative exclusion collection',()=>{
  const compiled=compileExternalPrompt({assetType:'object-reference',renderingStyle:'Illustrated',objective:'Create one lantern.',sections:[],exclusions:['extra people','cropped edges'],negativeInstructions:'extra people, text'});
  const universal=profileExternalPrompt(compiled,'universal');
  assert.equal((universal.positive.match(/\bAvoid\b/g)??[]).length,1);
  assert.match(universal.positive,/Avoid\nextra people, text, .*cropped edges/);
  assert.equal(universal.negative,'');
  const stable=profileExternalPrompt(compiled,'stable-diffusion');
  assert.doesNotMatch(stable.positive,/\bAvoid\b/);
  assert.match(stable.negative,/extra people, text/);
  assert.match(stable.negative,/cropped edges/);
});

test('edited video prompt duration mismatch is a blocking validation error',()=>{
  const result=validateExternalPrompt({assetType:'video',positive:'Create one continuous 8 second video. Walk slowly.',requiredDurationSeconds:5,durationSeconds:5});
  assert.equal(result.find(item=>item.code==='edited-video-duration-mismatch')?.level,'blocking');
});

test('validation flags occupancy, visibility, style and exclusion conflicts as advisory findings',()=>{
  const warnings=validateExternalPrompt({assetType:'environment-reference',positive:'Show the guests clearly visible in a photorealistic room. Keep the full-body figure fully visible.',negative:'people, photographic rendering, full-body framing, visible'});
  for(const code of ['occupancy-exclusion-conflict','style-exclusion-conflict','framing-exclusion-conflict','visibility-exclusion-conflict']){
    assert.equal(warnings.find(item=>item.code===code)?.level,'review',code+' remains advisory');
  }
  assert.equal(warnings.some(item=>item.level==='blocking'),false,'artistic conflicts remain copyable');
});
