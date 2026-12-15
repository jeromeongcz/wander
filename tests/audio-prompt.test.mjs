import assert from 'node:assert/strict';
import test from 'node:test';
import {audioPrompt} from '../app/shared/audio-prompt.ts';

test('a speech prompt carries the exact approved words, language, speaker, direction and length',()=>{
  const text=audioPrompt({kind:'dialogue',words:'  “Wait,” she said.  ',language:'Cebuano',speaker:'Traveler',direction:'Whispered, worried',seconds:3.456});
  assert.match(text,/Say exactly these words:\n“Wait,” she said\./);
  assert.match(text,/Language: Cebuano/);
  assert.match(text,/Voice: Traveler/);
  assert.match(text,/Delivery: Whispered, worried/);
  assert.match(text,/Target duration: 3\.5 seconds/);
  assert.match(text,/no music or sound effects/);
});

test('narration names the narrator, and a sound prompt asks for the sound without speech',()=>{
  assert.match(audioPrompt({kind:'narration',words:'The forest grew quiet.',language:'English',seconds:4}),/Voice: Narrator/);
  const sound=audioPrompt({kind:'ambience',words:'Quiet wind in the forest',language:'English',seconds:8});
  assert.match(sound,/Create this sound:\nQuiet wind in the forest/);
  assert.match(sound,/no speech/);
  assert.doesNotMatch(sound,/Language:|Voice:/);
});
