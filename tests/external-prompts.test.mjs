import assert from 'node:assert/strict';
import test from 'node:test';
import {app} from './helpers/imagegen-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 5: the complete external prompt for opening frames and keyframes (same identity, style and composition as generation,
// no word budget), and the video prompt for an opening interval, the entire shot, or a keyframe interval. Deterministic and offline:
// no AI request, no ComfyUI.

async function setup(f){
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const keyframes=report.assets.filter(a=>a.fingerprint!==opening&&a.uses[0].shotId===shotId).map(a=>a.fingerprint);
  return {base,report,opening,shotId,keyframes};
}

test('the external prompt of an opening frame is complete and deterministic, and the sequence report does not carry it',async t=>{
  const f=await app(t);const {base,report,opening}=await setup(f);
  const a=await f.get(base+'/sequences/prompt/'+opening);
  const b=await f.get(base+'/sequences/prompt/'+opening);
  assert.equal(a.status,200,JSON.stringify(a.body).slice(0,200));
  assert.equal(a.body.profile,'external');
  assert.equal(a.body.aspectRatio,'9:16');
  assert.equal(a.body.compilerVersion,'external-prompt-v2.6');
  assert.match(a.body.positive,/Use the actual project aspect ratio: 9:16/);
  assert.deepEqual(a.body.omitted,[],'the external profile omits nothing for length');
  assert.ok(a.body.positive.length>0);
  assert.deepEqual(a.body,b.body,'same picture, same text');
  assert.equal(Object.hasOwn(report,'externalPrompts'),false,'the large external text stays out of the report');
});

test('a keyframe’s external prompt is copied with its own profile and no omissions',async t=>{
  const f=await app(t);const {base,keyframes}=await setup(f);
  assert.ok(keyframes.length>=2,'the shot has keyframes after the opening');
  const prompt=await f.get(base+'/sequences/prompt/'+keyframes[0]);
  assert.equal(prompt.status,200,JSON.stringify(prompt.body).slice(0,200));
  assert.equal(prompt.body.profile,'external');
  assert.deepEqual(prompt.body.omitted,[]);
  assert.equal(prompt.body.aspectRatio,'9:16');
  assert.match(prompt.body.positive,/Intended visual state/);
  assert.match(prompt.body.positive,/Traveler crosses the trail/);
  assert.match(prompt.body.positive,/seconds into the shot/);
});

test('an opening video prompt states authored video coverage and exact duration for shot and opening interval',async t=>{
  const f=await app(t);const {base,opening}=await setup(f);
  const shot=await f.get(base+'/sequences/video-prompt/'+opening+'?coverage=shot');
  assert.equal(shot.status,200,JSON.stringify(shot.body).slice(0,200));
  assert.equal(shot.body.profile,'video');
  assert.equal(shot.body.coverage,'shot');
  assert.equal(shot.body.requiredSeconds,7,'the entire shot is seven seconds');
  assert.match(shot.body.positive,/Create an external video from the approved shot plan/);
  assert.match(shot.body.positive,/Create one continuous 7 second video/);
  assert.match(shot.body.positive,/Starting state/);
  assert.match(shot.body.positive,/Ending state/);
  assert.match(shot.body.positive,/Avoid\n[\s\S]*unintended cuts/);
  assert.doesNotMatch(shot.body.positive,/Starting state[\s\S]{0,1000}Create one full-body|Create one full-body/,'video prompts do not include full image-generation directions');
  const opened=await f.get(base+'/sequences/video-prompt/'+opening+'?coverage=opening');
  assert.equal(opened.status,200,JSON.stringify(opened.body).slice(0,200));
  assert.equal(opened.body.coverage,'opening');
  assert.ok(opened.body.requiredSeconds>0&&opened.body.requiredSeconds<7,'the opening interval is shorter than the shot');
  assert.ok(opened.body.positive.includes(`Create one continuous ${opened.body.requiredSeconds} second video`),'the prompt states the same length the upload needs');
  const again=await f.get(base+'/sequences/video-prompt/'+opening+'?coverage=opening');
  assert.deepEqual(again.body,opened.body,'deterministic');
});

test('a keyframe video prompt covers the keyframe’s own interval and uses the keyframe coverage',async t=>{
  const f=await app(t);const {base,keyframes}=await setup(f);
  const prompt=await f.get(base+'/sequences/video-prompt/'+keyframes[0]+'?coverage=keyframe');
  assert.equal(prompt.status,200,JSON.stringify(prompt.body).slice(0,200));
  assert.equal(prompt.body.coverage,'keyframe');
  assert.ok(prompt.body.requiredSeconds>0);
  assert.ok(prompt.body.positive.includes(`Create one continuous ${prompt.body.requiredSeconds} second video`));
});

test('generator profiles format external prompts without changing their approved content or coverage',async t=>{
  const f=await app(t);const {base,opening}=await setup(f);
  const universal=await f.get(base+'/sequences/video-prompt/'+opening+'?coverage=shot');
  const sora=await f.get(base+'/sequences/video-prompt/'+opening+'?coverage=shot&profile=sora');
  assert.equal(sora.status,200,JSON.stringify(sora.body).slice(0,200));
  assert.equal(sora.body.requiredSeconds,universal.body.requiredSeconds);
  assert.match(sora.body.positive,/Continuous scene directions/);
  assert.match(sora.body.positive,/Create one continuous 7 second video/);
  assert.equal((await f.get(base+'/sequences/video-prompt/'+opening+'?coverage=shot&profile=midjourney')).status,400);
  const sd=await f.get(base+'/sequences/prompt/'+opening+'?profile=stable-diffusion');
  assert.equal(sd.status,200);
  assert.equal(sd.body.negativeInstructions,sd.body.negative);
  assert.equal((await f.get(base+'/sequences/prompt/'+opening+'?profile=sora')).status,400);
});

test('video prompts refuse the wrong coverage and an unknown picture',async t=>{
  const f=await app(t);const {base,opening,keyframes}=await setup(f);
  assert.equal((await f.get(base+'/sequences/video-prompt/'+opening+'?coverage=keyframe')).status,400,'an opening frame has opening or shot coverage');
  assert.equal((await f.get(base+'/sequences/video-prompt/'+keyframes[0]+'?coverage=opening')).status,400,'a keyframe has keyframe coverage');
  assert.equal((await f.get(base+'/sequences/video-prompt/'+opening+'?coverage=whole')).status,400);
  assert.equal((await f.get(base+'/sequences/video-prompt/'+'0'.repeat(32)+'?coverage=shot')).status,404);
});

test('under prompt pressure the external copy keeps the optional direction the native picture drops, and nothing else changes',async()=>{
 const {compileFullFrameVisual}=await import('../app/server/sequence/visual-spec.mjs');
 const shot={composition:'Closed aperture framing',shot:'Old wide framing',fields:{Foreground:'Closed aperture',Background:'Empty hall','Visible text':'3',Lighting:'Cold lamp'}};
 const sequence={method:'frames',description:'Closed aperture before reveal',perspective:'Old camera',action:'Then reveal',positive:'Future pose',negative:'',continuity:''};
 const style={};const visual={renderingStyle:'Illustrated',visualTheme:'Long optional direction '.repeat(300)};
 const subjects=[{kind:'character',subject:{name:'Traveler',description:'Blue coat',identity:{fields:{Hair:'Black'}}}}];
 const input={shot,sequence,scene:{},subjects,style,visual,state:'The aperture is open',stateDirection:{composition:'View into opened aperture',foreground:'Open aperture',background:'',framing:'Close view',visibleText:'7',changes:'Aperture opens'},draft:{}};
 const native=compileFullFrameVisual(input),external=compileFullFrameVisual({...input,budget:'unlimited'});
 assert.equal(compileFullFrameVisual(input).positive,native.positive,'the native picture is the same on every call');
 assert.ok(native.compiler.omissions.length>0,'the native picture drops something under pressure');
 assert.doesNotMatch(native.positive,/Long optional direction/);
 assert.match(external.positive,/Long optional direction/);
 assert.deepEqual(external.compiler.omissions,[]);
 assert.deepEqual(external.compiler.requiredOmissions,[]);
 for(const part of ['View into opened aperture','Open aperture','Visible text: 7','Blue coat','Illustrated'])assert.match(external.positive,new RegExp(part));
 assert.equal(external.negative,native.negative,'the negative guidance is the same in both');
});
