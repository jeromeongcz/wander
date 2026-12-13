// V2.1 Phase 2: server-assembled corrections, style conflicts and a budget that never cuts essentials. Mock ComfyUI only.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app,mockComfy,job,until,productionAssets} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {assembleCorrection} from '../app/shared/prompt-assembly.ts';
import {renderingStyles,resolveRenderingStyle} from '../app/shared/rendering-styles.ts';
import {excludedByNegative,namesOtherTechnique} from '../app/shared/style-conflicts.ts';
import {compileFor} from '../benchmarks/rendering-style-v2/compile.mjs';

const settled=(f,id)=>until(async()=>['completed','failed'].includes((await job(f,id))?.state),'job did not finish',20000);
const sent=mock=>[...mock.state.jobs.values()].map(j=>({positive:j.workflow[2].inputs.text,negative:j.workflow[3].inputs.text}));
const fragments=[
  {label:'Visible subjects',value:'Traveler'},{label:'Current visual state',value:'Traveler stands on the wet road'},{label:'Framing',value:'Wide shot'},
  {label:'Character identity if visible',value:'Traveler; Hair: short black hair'},{label:'Continuity',value:'Keep the coat'},
  {label:'Rendering style',value:'Anime; old line'},{label:'Color palette',value:Array(300).fill('teal').join(' ')},{label:'Texture preferences',value:Array(300).fill('grain').join(' ')},
];
const anime=resolveRenderingStyle('Anime');

test('an assembled correction follows precedence and retains all approved visual details',()=>{
  const {positive,omitted}=assembleCorrection({prompt:'',fragments,style:anime,correction:'Lift the left hand.'});
  const at=text=>positive.indexOf(text);
  assert.ok(at('Rendering style: Anime')===0&&at('Current visual state')<at('Correction: Lift the left hand.')&&at('Correction:')<at('Character identity')&&at('Continuity')<at('Framing'),positive);
  assert.deepEqual(omitted,[]);
  assert.ok(positive.includes('teal')&&positive.includes('grain'),'approved visual details are not silently omitted');
});

test('long corrections are retained without arbitrary compiler cutoffs',()=>{
  const long=Array(400).fill('detail').join(' ');
  assert.ok(assembleCorrection({prompt:'',fragments,style:anime,correction:long}).positive.includes(long));
  assert.ok(assembleCorrection({prompt:long,fragments:[],style:anime,correction:'Lift the hand.'}).positive.includes(long));
});

test('conflict detection flags explicit contradictions and none of the compiled prompts',()=>{
  assert.deepEqual(excludedByNegative('blurry, anime artwork, anime','Anime'),['anime artwork','anime']);
  assert.ok(namesOtherTechnique('make it a photograph','Anime'));
  assert.ok(!namesOtherTechnique('lift the left hand, no photographs','Anime'));
  for(const style of renderingStyles){
    const c=compileFor(style);
    for(const built of [c.keyframe,...Object.values(c.reference),c.fullFrame])assert.deepEqual(excludedByNegative(built.negative,style),[],style+': '+built.negative);
  }
});

async function shot(t,style='Anime'){
  const mock=await mockComfy();t.after(()=>mock.close());
  const f=await app(t,{mock}),setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,renderingStyle:style});
  const made=await productionAssets(f,'/projects/'+setup.id,{shotId:setup.shot.id,confirm:true});await settled(f,made.body.id);
  const row=(await f.get(setup.scope)).body.assets.find(a=>a.uses.some(u=>u.shotId===setup.shot.id)&&a.candidates.length);
  const request={shotId:setup.shot.id,sceneId:setup.sceneId,shotArtwork:'opening',targets:[row.fingerprint],intent:'regenerate',replace:true,confirm:true};
  return {mock,f,setup,row,request};
}

test('a motion correction is rebuilt on the server for the selected state only, and can be inspected first',async t=>{
  const {mock,f,setup,row,request}=await shot(t);
  const before=mock.state.submissions,correction='Lift the left hand higher.';
  const inspected=await f.post(setup.scope+'/inspect-generation',{...request,motionCorrection:correction});
  assert.equal(inspected.status,200,JSON.stringify(inspected.body));
  const [item]=inspected.body.items;
  assert.equal(inspected.body.items.length,1);assert.equal(mock.state.submissions,before,'inspection dispatches nothing');
  assert.equal(item.recipe.editable.correction,correction);
  const answer=await f.post(setup.scope,{...request,motionCorrection:correction});
  assert.equal(answer.status,202,JSON.stringify(answer.body));await settled(f,answer.body.id);
  assert.equal(mock.state.submissions,before+1);
  const {positive}=sent(mock).at(-1);
  assert.equal(positive,item.recipe.dispatched.positive,'what was inspected is what was sent');
  for(const needed of ['Rendering style: Anime','Current visual state','Correction: '+correction,'Visible subjects'])assert.ok(positive.includes(needed),needed+': '+positive);
  assert.equal(row.candidates.length,1);
});

test('contradictions are refused before anything is sent, with the reason',async t=>{
  const {mock,f,setup,row,request}=await shot(t);
  const before=mock.state.submissions;
  const swapped=await f.post(setup.scope,{...request,motionCorrection:'Render it as a photograph.'});
  assert.equal(swapped.status,409);assert.match(swapped.body.error,/different technique/);
  const negated=await f.post(setup.scope,{replace:true,confirm:true,corrections:{[row.fingerprint]:{positive:row.prompt,negative:'anime artwork'}}});
  assert.equal(negated.status,409,JSON.stringify(negated.body));assert.match(negated.body.error,/negative prompt excludes the project style/);
  const forged=await f.post(setup.scope,{...request,motionCorrection:'x'.repeat(2001)});
  assert.equal(forged.status,400);
  assert.equal(mock.state.submissions,before);
});
