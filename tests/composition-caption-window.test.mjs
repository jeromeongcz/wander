import test from 'node:test';
import assert from 'node:assert/strict';
import {applyComposition} from '../app/server/sequence/composition.mjs';
import {cueWords,wordAt} from '../app/shared/caption-words.ts';

test('trimmed captions keep engine word timing on the window clock',()=>{
  const shot={id:'q',seconds:5,layers:[],audio:[],cues:[{start:2,end:4,text:'hello world',
    words:[{text:'hello',start:2,end:3},{text:'world',start:3,end:4}]}]};
  const [window]=applyComposition([shot],[{id:'q',start:2.5,end:4,hidden:[],audio:{}}]);
  const cue=window.cues[0],words=cueWords(cue).words;
  assert.equal(cue.start,0);
  assert.equal(wordAt(words,.25),0);
  assert.equal(wordAt(words,.75),1);
  assert.equal(cueWords(cue).source,'engine');
});
