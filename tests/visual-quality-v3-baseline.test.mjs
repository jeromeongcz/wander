// V3 baseline and Phases 1-6. The passing tests record what the app does today; the `todo` tests state the behaviour a later phase
// must deliver and currently fail. Uploaded pictures and pure functions only: nothing here says how a picture looks.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {app} from './helpers/app-fixtures.mjs';
import {scenarioDraft,scenarioProject} from '../benchmarks/visual-quality-v3/project.mjs';
import {compileReferencePrompt} from '../app/shared/reference-prompt.ts';
import {formatCheckpointPrompt} from '../app/server/sequence/visual-spec.mjs';
import {checkVisualStates} from '../app/shared/visual-state-checks.ts';
import {changedShare} from '../app/shared/motion-visibility.ts';
import {selectShotReference} from '../app/shared/image-generation-v2.ts';
import {visualReviewCriteria} from '../app/shared/visual-review.ts';
import {inspectArtwork} from '../app/server/images/inspection.mjs';
import {encodePng} from '../app/server/images/codec.mjs';

test('between equal characters the conditioning identity follows who acts, not an id',()=>{
  const choose=(mateo,mara,mateoActs)=>selectShotReference([
    {id:mateo,name:'Mateo',kind:'character',enabled:true,available:true,importance:'primary',acting:mateoActs},
    {id:mara,name:'Mara',kind:'character',enabled:true,available:true,importance:'secondary',acting:!mateoActs}],'Medium two-shot').references.find(r=>r.selected).name;
  assert.equal(choose('1','2',true),'Mateo');assert.equal(choose('2','1',true),'Mateo');
  assert.equal(choose('1','2',false),'Mara');assert.equal(choose('2','1',false),'Mara');
});

// Saves a changed benchmark plan, approves it and returns what the app then says about its frames.
async function planned(t,change){
  const f=await app(t),project=await scenarioProject(f);
  const draft=scenarioDraft();change(id=>draft.scenes[0].production.shots.find(s=>s.id===id));
  const version=async()=>(await f.state()).creative[project.id].version;
  await f.post(project.base+'/creative/unlock',{version:await version()});
  const saved=await f.post(project.base+'/creative/draft',{draft,version:await version()});
  assert.equal(saved.status,200,JSON.stringify(saved.body).slice(0,600));
  assert.equal((await f.post(project.base+'/creative/approve',{version:await version(),continue:true})).status,200);
  const frames=(await f.get(project.scope)).body.assets;
  return {warnings:id=>frames.filter(a=>a.sequenceId===id+'-sequence').flatMap(a=>a.compiler?.reviewWarnings??[]),
    prompts:id=>frames.filter(a=>a.sequenceId===id+'-sequence').map(a=>a.prompt)};
}

test('two identical states in a row are flagged',async t=>{
  const p=await planned(t,shot=>{const sequence=shot('walking').sequences[0];
    sequence.poses[1]='2s - '+sequence.stateDirections[0].state;sequence.stateDirections[1].state=sequence.stateDirections[0].state;
    // With persistent state ids, as AI-written plans have, the repeat is not ambiguous.
    sequence.visualStateIds=['a','b','c'];sequence.stateDirections.forEach((d,i)=>{d.stateId=sequence.visualStateIds[i];});});
  assert.match(p.warnings('walking').join(' '),/State 2: it repeats the state before it/);
});

test('a facial expression asked of a distant wide shot is flagged',async t=>{
  const p=await planned(t,shot=>{const direction=shot('portrait').sequences[0].stateDirections[0];
    shot('portrait').fields.Framing='Extreme wide establishing shot';direction.framing='Extreme wide establishing shot';direction.expression='one eyebrow slightly raised';});
  assert.match(p.warnings('portrait').join(' '),/faces are too small/);
});

test('who does what is saved and sent, and importance stays out of the prompt',async t=>{
  const p=await planned(t,shot=>{const direction=shot('three-interacting').sequences[0].stateDirections[1];
    direction.faceImportance='useful';direction.subjectStates=[{identityId:'mateo',action:'turns the brass handle',importance:'primary'},{identityId:'mara',action:'stays seated',importance:'secondary'}];});
  const prompt=p.prompts('three-interacting')[1];
  assert.match(prompt,/Mateo;[^,]*.*action: turns the brass handle/);assert.match(prompt,/action: stays seated/);
  assert.doesNotMatch(prompt,/primary|secondary|useful/);
});

test('the benchmark plans themselves raise no warning, and each check needs its cause',()=>{
  const subjects=[{id:'mateo',name:'Mateo'},{id:'mara',name:'Mara'}];
  const shots=scenarioDraft().scenes[0].production.shots;
  for(const shot of shots)assert.deepEqual(checkVisualStates(shot.sequences[0],{framing:shot.fields.Framing,subjects}),[],shot.id);
  const one=(direction,framing,state='Mateo stands still')=>checkVisualStates({fullFrame:true,method:'static',description:state,poses:[],stateDirections:[{state:'Static composition',change:'unknown',preserve:'',...direction}]},{framing,subjects}).map(x=>x.code);
  assert.deepEqual(one({},'Close-up portrait','Mateo walks to the gate'),['action-outside-frame']);
  assert.deepEqual(one({visibleSubjectIds:['mateo']},'Medium shot','Mateo watches Mara'),['named-but-hidden']);
  assert.deepEqual(one({subjectStates:[{identityId:'mateo',placement:'left'},{identityId:'mara',placement:'Left'}]},'Medium shot'),['same-placement']);
  assert.deepEqual(one({faceImportance:'required'},'Medium wide shot'),[],'a medium wide shot can still show a face');
});

test('review can record why a face, a body, a count or an action is wrong',()=>{
  const ids=visualReviewCriteria.map(c=>c.id);
  for(const id of ['face','anatomy','count','action'])assert.ok(ids.includes(id),'no criterion: '+id);
});

const picture=(armUp)=>{
  const size=640,rgba=Buffer.alloc(size*size*4,255);
  // A dark "arm" 18 pixels wide that moves from hanging to raised, between the sampled points.
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const on=armUp?x>=240&&x<378&&y>=262&&y<280:x>=262&&x<280&&y>=262&&y<400;if(on)rgba.set([20,20,20,255],(y*size+x)*4);}
  return encodePng({width:size,height:size,rgba});
};
test('a moved arm is not reported as a near-identical picture',()=>{
  const before=inspectArtwork(picture(false)),after=inspectArtwork(picture(true),{previous:before});
  assert.notEqual(after.digest,before.digest);
  assert.ok(!after.warnings.some(w=>/identical/i.test(w)),after.warnings.join(' '));
});

test('an unchanged picture is still reported, and the changed share ignores older records',()=>{
  const before=inspectArtwork(picture(false));
  assert.ok(inspectArtwork(picture(false),{previous:before}).warnings.some(w=>/Identical/.test(w)));
  assert.ok(changedShare(before.cells,inspectArtwork(picture(true)).cells)>.003);
  // Pictures inspected before areas were recorded keep the earlier behaviour.
  assert.equal(changedShare(undefined,before.cells),null);
  assert.ok(inspectArtwork(picture(true),{previous:{...before,cells:undefined}}).warnings.some(w=>/Near-identical/.test(w)));
});

test('a large movement marked as a subtle change is flagged',()=>{
  const state=(text,change)=>({state:text,change,preserve:''});
  const run=change=>checkVisualStates({fullFrame:true,method:'frames',description:'',poses:['0s - Mara waits at the door','2s - Mara walks across the room'],
    stateDirections:[state('Mara waits at the door','new-composition'),state('Mara walks across the room',change)]}).map(x=>x.code);
  assert.deepEqual(run('subtle'),['change-too-subtle']);
  assert.deepEqual(run('structural'),[]);
});

test('a reference prompt states the face before the clothing, even when both are long',()=>{
  const long=prefix=>Array.from({length:30},(_,i)=>prefix+' detail number '+i).join('; ');
  const built=compileReferencePrompt({kind:'character',name:'Mateo',fields:{'Facial characteristics':'square jaw, deep-set brown eyes',Clothing:long('shirt'),Hair:long('hair')}});
  assert.match(built.positive,/square jaw, deep-set brown eyes, .*shirt detail number 0/);
});

test('a list of subjects that says more than the registered names is kept',()=>{
  const fragments=[{label:'Visible subjects',value:'Mateo'},{label:'Visible subjects',value:'Mateo, five shoppers'}];
  const positive='Visible subjects: Mateo, Visible subjects: Mateo, five shoppers';
  assert.equal(formatCheckpointPrompt(positive,{model:'sdxl',fragments,identities:[{name:'Mateo'}]}).positive,positive);
});
