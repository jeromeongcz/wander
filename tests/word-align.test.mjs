import assert from 'node:assert/strict';
import test from 'node:test';
import {wordsOf,likeness,alignScript,cutInGap} from '../app/shared/word-align.ts';

const speak=(text,start,pace=.4)=>wordsOf(text).map((w,i)=>({text:w,start:+(start+i*pace).toFixed(3),end:+(start+i*pace+pace*.8).toFixed(3)}));
const script=[{id:'a',text:'The forest grew quiet.'},{id:'b',text:'Who goes there? asked the traveler.'},{id:'c',text:'Only the wind, said the owl.'}];

test('words are lower-cased without punctuation, keeping inner apostrophes and non-English letters',()=>{
  assert.deepEqual(wordsOf('Don’t go, "Ka-ibigan"! Ñandú 42.'),["don't",'go','ka','ibigan','ñandú','42']);
});
test('close spellings count as near matches, short different words do not',()=>{
  assert.equal(likeness('traveler','traveller'),1);assert.equal(likeness('owl','how'),-1);assert.equal(likeness('wind','wind'),2);
});
test('a clean recording places every cue at the times it was spoken',()=>{
  const heard=[...speak(script[0].text,1),...speak(script[1].text,6),...speak(script[2].text,12)];
  const {cues,unmatched}=alignScript(script,heard);
  assert.deepEqual(unmatched,[]);
  assert.deepEqual(cues.map(c=>[c.sequenceId,c.start,c.confidence]),[['a',1,1],['b',6,1],['c',12,1]]);
  assert.ok(Math.abs(cues[0].end-(1+3*.4+.32))<1e-9);
});
test('misheard, dropped and invented words lower confidence but do not move other cues',()=>{
  const heard=[...speak('the forrest grew',1),{text:'um',start:2.4,end:2.6},...speak('who goes there asked the travellers',6),...speak('only the wind said owl',12)];
  const {cues,extraWords}=alignScript(script,heard);
  const by=Object.fromEntries(cues.map(c=>[c.sequenceId,c]));
  assert.equal(by.a.start,1);assert.ok(by.a.confidence<1&&by.a.confidence>=.5,String(by.a.confidence));
  assert.equal(by.b.start,6);assert.equal(by.c.start,12);assert.ok(by.c.confidence<1);
  assert.ok(extraWords>=1);
});
test('a cue that was never spoken is reported, not invented',()=>{
  const {cues,unmatched}=alignScript(script,[...speak(script[0].text,1),...speak(script[2].text,12)]);
  assert.deepEqual(unmatched,['b']);assert.deepEqual(cues.map(c=>c.sequenceId),['a','c']);
});
test('the same line said twice goes to the cue that comes next in the script, in order',()=>{
  const twice=[{id:'x',text:'Come home.'},{id:'y',text:'Come home.'}];
  const {cues}=alignScript(twice,[...speak('come home',1),...speak('come home',5)]);
  assert.deepEqual(cues.map(c=>c.start),[1,5]);
});
test('an oversized alignment is refused with a plain reason',()=>{
  const big=[{id:'z',text:Array(9000).fill('word').join(' ')}];
  assert.throws(()=>alignScript(big,Array.from({length:9000},(_,i)=>({text:'word',start:i,end:i+.5}))),/too long to align/);
});
test('cuts go to measured silence when there is one, and nowhere when words touch',()=>{
  assert.deepEqual(cutInGap({from:4,to:6},[{start:4.5,end:5.5}]),{at:5,trusted:true});
  assert.deepEqual(cutInGap({from:4,to:6},[]),{at:5,trusted:false});
  assert.equal(cutInGap({from:4,to:4.02},[]),null);
});

import {cutBetween} from '../app/shared/word-align.ts';
test('padded recogniser words that touch still get a cut inside the measured silence between the cues',()=>{
  // Cue A is spoken until 3.7 and cue B from 4.6, but the recogniser pads each word by about half a second, so they overlap.
  const a={sequenceId:'a',start:.5,end:4.2,lastStart:3.3,firstEnd:1,words:5,matched:5,confidence:1};
  const b={sequenceId:'b',start:4.1,end:8,lastStart:7,firstEnd:5.4,words:5,matched:5,confidence:1};
  assert.deepEqual(cutBetween(a,b,[{start:3.72,end:4.62}]),{at:4.17,trusted:true});
  const none=cutBetween(a,b,[]);assert.equal(none.trusted,false);assert.equal(none.at,4.15);
  assert.equal(cutBetween(a,b,[{start:1.2,end:2}]).trusted,false,'a pause inside cue A is not the gap between the cues');
});

import {scriptWordTimes} from '../app/shared/word-align.ts';
test('caption words keep the script spelling and take the heard times, only when every word was heard exactly',()=>{
  const heard=speak('the forest grew quiet',2);
  const words=scriptWordTimes('The forest grew quiet.',heard);
  assert.deepEqual(words.map(w=>w.text),['The','forest','grew','quiet.']);
  assert.equal(words[0].start,2);assert.equal(words[3].end,heard[3].end);
  assert.equal(scriptWordTimes('The forest grew quiet.',speak('the forrest grew quiet',2)),null,'a misheard word means no word times');
  assert.equal(scriptWordTimes('The forest grew quiet.',speak('the forest grew',2)),null,'a missing word means no word times');
  const hyphen=scriptWordTimes('Ka-ibigan, come.',speak('ka ibigan come',0));
  assert.deepEqual(hyphen.map(w=>w.text),['Ka-ibigan,','come.']);assert.equal(hyphen[0].end,.4+.32);
  assert.equal(scriptWordTimes('...',speak('x',0)),null);
});

import {retimeCues} from '../app/shared/word-align.ts';
test('caption lines move onto the spoken word times, and are left alone when the counts differ',()=>{
  const lines=[{start:0,end:1,text:'The forest grew'},{start:1,end:2,text:'quiet, again.'}];
  const words=speak('the forest grew quiet again',.3);
  const timed=retimeCues(lines,words);
  [timed[0].start,timed[0].end,timed[1].start,timed[1].end].forEach((v,i)=>assert.ok(Math.abs(v-[.3,1.42,1.5,2.22][i])<1e-9,String(v)));
  assert.deepEqual(retimeCues(lines,words.slice(1)),lines);
  assert.deepEqual(retimeCues(lines,[]),lines);
});

import {collapseLoops} from '../app/shared/word-align.ts';
test('a phrase the recogniser repeats three or more times in a row is kept once and reported as a loop',()=>{
  const heard=[...speak('sa isang pakikipagtulungan',0),...speak('sa pag tapangin ng magw',2,.4),...speak('sa pag tapangin ng magw',4.4,.4),...speak('sa pag tapangin ng magw',6.8,.4),...speak('sa pag tapangin ng magw',9.2,.4),...speak('at ito ang wakas',12)];
  const {words,loops}=collapseLoops(heard);
  assert.equal(words.map(w=>w.text).join(' '),'sa isang pakikipagtulungan sa pag tapangin ng magw at ito ang wakas');
  assert.equal(loops.length,1);
  assert.ok(Math.abs(loops[0].start-2)<.01&&loops[0].end>11&&loops[0].end<12,'the loop spans the repeats');
});
test('ordinary repetition is not a loop',()=>{
  const heard=[...speak('no no',0),...speak('very very good good',2),...speak('the cat and the cat sat',5)];
  const out=collapseLoops(heard);
  assert.equal(out.words.length,heard.length);assert.deepEqual(out.loops,[]);
  const three=collapseLoops(speak('go go go now',0));
  assert.equal(three.words.map(w=>w.text).join(' '),'go go go now','a word said three times can be real speech');
});
test('a line the script really repeats is not mistaken for a loop',()=>{
  const heard=[...speak('run away run away run away now',0)];
  assert.equal(collapseLoops(heard,['Run away run away run away now.']).words.length,heard.length);
  assert.ok(collapseLoops(heard,['Run away now.']).loops.length===1,'the same audio against a script without the repeats is a loop');
});
