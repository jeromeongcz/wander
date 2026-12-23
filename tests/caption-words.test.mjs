import assert from 'node:assert/strict';
import test from 'node:test';
import {cueWords,wordAt,attachEngineWords,captionModes} from '../app/shared/caption-words.ts';
import {resolveCaptionLook,drawCaptionAt} from '../app/shared/caption-look.ts';

const recorder=()=>{const calls=[];const ctx=new Proxy({measureText:text=>({width:text.length*10})},{
  get:(target,key)=>key in target?target[key]:(...args)=>calls.push([key,...args]),set:(target,key,value)=>{calls.push(['set',key,value]);target[key]=value;return true;}});return {ctx,calls};};

test('a cue without word timing gets labelled estimates that fill the cue in proportion to word length',()=>{
  const {words,source}=cueWords({start:2,end:4,text:'Go home now'});
  assert.equal(source,'estimate');
  assert.deepEqual(words.map(w=>w.text),['Go','home','now']);
  assert.equal(words[0].start,2);assert.equal(words.at(-1).end,4);
  assert.ok(words[1].end-words[1].start>words[0].end-words[0].start,'a longer word takes longer');
  for(let i=1;i<words.length;i++)assert.equal(words[i].start,words[i-1].end);
});

test('engine word times are used when they spell the cue, and dropped when the text was edited',()=>{
  const engine=[{word:'The',start:0,end:.2},{word:'lantern',start:.2,end:.9},{word:'glowed.',start:.9,end:1.5}];
  const cue={start:0,end:1.5,text:'The lantern glowed.'};
  const kept=attachEngineWords([cue],engine,0)[0];
  assert.equal(cueWords(kept).source,'engine');
  assert.equal(cueWords(kept).words[1].start,.2);
  const edited=attachEngineWords([{...cue,text:'The lamp glowed.'}],engine,0)[0];
  assert.equal(cueWords(edited).source,'estimate');
  assert.equal(attachEngineWords([cue],engine,10)[0].words[0].start,10,'offset onto the shot timeline');
});

test('wordAt names the word being spoken and holds the last word to the end of the cue',()=>{
  const cue={start:0,end:3,text:'one two three'};
  const {words}=cueWords(cue);
  assert.equal(wordAt(words,0),0);
  assert.equal(wordAt(words,words[1].start+.01),1);
  assert.equal(wordAt(words,2.99),2);
});

test('sentence mode draws the whole line; word mode draws only the spoken word; karaoke draws the line and marks the word',()=>{
  const cue={start:0,end:3,text:'one two three'};
  const texts=mode=>{const {ctx,calls}=recorder();drawCaptionAt(ctx,1000,2000,[cue],1.5,resolveCaptionLook([{mode}]));return calls.filter(c=>c[0]==='fillText').map(c=>c[1]);};
  assert.deepEqual(texts('sentence'),['one two three']);
  assert.equal(texts('word').length,1);assert.ok(['one','two','three'].includes(texts('word')[0]));
  const k=texts('karaoke');assert.equal(k[0],'one two three');assert.ok(k.length>=2,'the spoken word is drawn again in the highlight colour');
  assert.deepEqual(captionModes.map(m=>m.id),['sentence','phrase','word','karaoke']);
});

test('nothing is drawn when no cue is showing',()=>{
  const {ctx,calls}=recorder();drawCaptionAt(ctx,1000,2000,[{start:0,end:1,text:'x'}],5,resolveCaptionLook([]));
  assert.equal(calls.filter(c=>c[0]==='fillText').length,0);
});
