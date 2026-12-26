import assert from 'node:assert/strict';
import test from 'node:test';
import {cueWords,wordAt,attachEngineWords,captionModes,fitCues,quickPart} from '../app/shared/caption-words.ts';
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

test('captions that flash by get time from the silence and the words around them, and keep their words',()=>{
  const real=[[{start:0,end:2.639,text:'Gumawa ang bata ng isang saranggola'},{start:2.639,end:3.281,text:'para sa kanyang lolo.'}],[{start:0,end:3.342,text:'Dito nagsimula ang mahabang kuwento ng'},{start:3.342,end:3.461,text:'kanilang samahan.'}],[{start:0,end:2.815,text:'Inayos niya ang pinto gamit ang mga'},{start:2.815,end:3.06,text:'lumang kahoy.'}]];
  for(const cues of real){
    const seconds=cues.at(-1).end;assert.ok(cues.some(c=>quickPart(c,'phrase')));
    const {cues:out,fixed,left}=fitCues(cues,seconds,'phrase');
    assert.equal(fixed,1);assert.equal(left,0);assert.ok(!out.some(c=>quickPart(c,'phrase')));
    assert.deepEqual(out.map(c=>c.text),cues.map(c=>c.text));assert.equal(out.at(-1).end,seconds);
    out.forEach((c,i)=>assert.ok(c.end>c.start&&(!i||c.start>=out[i-1].end-1e-6)));
    assert.equal(fitCues(out,seconds,'phrase').fixed,0,'a second time changes nothing');
  }
  const chain=[{start:0,end:2.295,text:'May plano ang batang siyam na taong'},{start:2.295,end:2.639,text:'gulang...'},{start:2.639,end:3.281,text:'para sa kanyang lolo.'}],far=fitCues(chain,3.281,'phrase');
  assert.deepEqual([far.fixed,far.left],[1,0],'a short neighbour moves along when the one before it has the time');assert.ok(far.cues.every((c,i)=>!i||Math.abs(c.start-far.cues[i-1].end)<1e-6));
  const quiet=fitCues([{start:0,end:.1,text:'Halika na'},{start:2,end:4,text:'Sige po'}],4,'phrase').cues;
  assert.ok(quiet[0].end>.25);assert.equal(quiet[1].start,2,'silence is used before a neighbour gives anything');
});
test('a word left alone at the end of a caption is joined with the caption after it when the voice leaves no time',()=>{
  const words=[['Mga',.081,.131],['mensaheng',.206,.718],['isinulat',.718,1.206],['niya',1.206,1.431],['pero',1.581,1.768],['hindi',1.768,1.993],['niya',2.005,2.181],['ipinadala',2.181,2.768]].map(([word,start,end])=>({word,start,end}));
  const cues=[{start:.081,end:1.993,text:'Mga mensaheng isinulat niya, pero hindi'},{start:2.005,end:2.768,text:'niya ipinadala.'}],out=fitCues(cues,2.902,'phrase',words);
  assert.deepEqual([out.fixed,out.left],[1,0]);assert.deepEqual(out.cues,[{start:.081,end:2.768,text:'Mga mensaheng isinulat niya, pero hindi niya ipinadala.'}]);
  // A long line on its own is not made longer when whole lines are shown.
  const long=[{start:0,end:.4,text:'Isang mahabang pangungusap'},{start:.4,end:1.6,text:'na may kasunod pang mas mahabang bahagi'}];assert.deepEqual(fitCues(long,1.6,'sentence').cues.length,2);
});
test('a caption with no time around it is left as it is and counted',()=>{
  const cues=[{start:0,end:.2,text:'Isang mahabang pangungusap'}],out=fitCues(cues,.2,'sentence');
  assert.deepEqual([out.fixed,out.left],[0,1]);assert.deepEqual(out.cues,cues);
  const good=[{start:0,end:2,text:'Magandang umaga'}];assert.deepEqual(fitCues(good,2,'phrase'),{cues:good,fixed:0,left:0});
});
