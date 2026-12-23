import assert from 'node:assert/strict';
import test from 'node:test';
import {captionPresets,resolveCaptionLook,drawCaption,cueProblems} from '../app/shared/caption-look.ts';
import {applyComposition} from '../app/server/sequence/composition.mjs';
import {subtitleFile} from '../app/server/export/native.mjs';

const recorder=()=>{const calls=[];const ctx=new Proxy({measureText:text=>({width:text.length*10})},{
  get:(target,key)=>key in target?target[key]:(...args)=>calls.push([key,...args]),set:(target,key,value)=>{calls.push(['set',key,value]);target[key]=value;return true;}});return {ctx,calls};};

test('the classic bottom caption is drawn exactly as exports have always drawn it',()=>{
  const {ctx,calls}=recorder();
  drawCaption(ctx,1000,2000,'Hello',resolveCaptionLook([]));
  assert.deepEqual(calls.filter(c=>c[0]==='fillRect'),[['fillRect',(1000-(50+84))/2,1800-56,50+84,112]]);
  assert.deepEqual(calls.filter(c=>c[0]==='fillText'),[['fillText','Hello',500,1800,920-70]]);
  assert.ok(calls.some(c=>c[1]==='font'&&c[2]==='600 70px sans-serif'));
  assert.equal(calls.some(c=>c[0]==='strokeText'),false);
});

test('a shot style overrides the scene and project, field by field',()=>{
  const look=resolveCaptionLook([{preset:'boxed',position:'top'},{size:'large'},{preset:'outline'}]);
  assert.deepEqual([look.preset,look.size,look.position,look.enabled],['outline','large','top',true]);
  assert.equal(resolveCaptionLook([{enabled:false},{}]).enabled,false);
});

test('each preset draws something of its own with the shared renderer',()=>{
  assert.deepEqual(captionPresets.map(p=>p.id),['classic','cinematic','boldSocial','minimal','boxed','outline','storytime']);
  const drawn=captionPresets.map(p=>{const {ctx,calls}=recorder();drawCaption(ctx,1000,2000,'Hello',resolveCaptionLook([{preset:p.id}]));return JSON.stringify(calls);});
  assert.equal(new Set(drawn).size,captionPresets.length);
});

test('cue rows are checked: order and length are errors, overlap is a warning',()=>{
  assert.match(cueProblems([{start:1,end:1,text:'a'}],5).errors[0],/end after it starts/);
  assert.match(cueProblems([{start:0,end:6,text:'a'}],5).errors[0],/5\.00s/);
  assert.match(cueProblems([{start:0,end:1,text:' '}],5).errors[0],/text/);
  const overlap=cueProblems([{start:0,end:2,text:'a'},{start:1,end:3,text:'b'}],5);
  assert.equal(overlap.errors.length,0);assert.match(overlap.warnings[0],/overlap/i);
});

test('captions stay with their words after a leading trim and inside a video window',()=>{
  const shot={id:'a',seconds:8,layers:[],audio:[],cues:[{start:3,end:5,text:'later words'}],camera:{}};
  const [trimmed]=applyComposition([shot],[{id:'a',start:2,end:8,hidden:[],audio:{}}]);
  assert.deepEqual(trimmed.cues,[{start:1,end:3,text:'later words'}]);
  const whole=subtitleFile([{start:0,seconds:6,sequence:trimmed}]);
  assert.match(whole,/00:00:01,000 --> 00:00:03,000/);
  const windows=subtitleFile([{start:0,seconds:2,animationOffset:0,animationSeconds:6,sequence:trimmed},{start:2,seconds:4,animationOffset:2,animationSeconds:6,sequence:trimmed}]);
  assert.match(windows,/00:00:01,000 --> 00:00:02,000/);assert.match(windows,/00:00:02,000 --> 00:00:03,000/);
});
