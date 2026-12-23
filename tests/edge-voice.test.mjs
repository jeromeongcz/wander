import test from 'node:test';
import assert from 'node:assert/strict';
import {EDGE_VOICES,defaultEdgeVoice,edgeFits,edgeRate,isEdgeVoice,runEdgeSpeech,setOnlineVoices} from '../app/server/audio/edge-voice.mjs';
import {characterGender,systemVoiceGender} from '../app/server/sequence/narrator-pick.mjs';
import {voiceOptions} from '../app/server/sequence/audio.mjs';

// A tiny real MP3 is not needed: the fake transport returns bytes and ffmpeg is bypassed by testing only what happens before and after it.
test('the four Edge voices are offered, two per language, one of each gender', () => {
  assert.deepEqual(EDGE_VOICES.map(v => v.name).sort(), ['en-PH-JamesNeural', 'en-PH-RosaNeural', 'fil-PH-AngeloNeural', 'fil-PH-BlessicaNeural']);
  assert.ok(voiceOptions().filter(v => v.engine === 'edge').length === 12);
});
test('a voice fits only the language of its locale', () => {
  assert.equal(edgeFits('edge:fil-PH-BlessicaNeural', 'Filipino'), true);
  assert.equal(edgeFits('edge:fil-PH-BlessicaNeural', 'English'), false);
  assert.equal(edgeFits('edge:en-PH-JamesNeural', 'English'), true);
  assert.equal(isEdgeVoice('edge:made-up'), false);
});
test('the default voice matches the speaker\'s gender in the project language', () => {
  assert.equal(defaultEdgeVoice('Filipino', 'female'), 'edge:fil-PH-BlessicaNeural');
  assert.equal(defaultEdgeVoice('Filipino', 'male'), 'edge:fil-PH-AngeloNeural');
  assert.equal(defaultEdgeVoice('English', 'female'), 'edge:en-PH-RosaNeural');
  assert.equal(defaultEdgeVoice('English', 'male'), 'edge:en-PH-JamesNeural');
  assert.equal(defaultEdgeVoice('Filipino', null), 'edge:fil-PH-BlessicaNeural');
});
test('a character\'s gender is read from the story text', () => {
  assert.equal(characterGender({ name: 'Aunt Lita', description: 'She keeps the shop.' }), 'female');
  assert.equal(characterGender({ name: 'Nico', identity: { fields: { 'Physical appearance': 'A boy of ten, his hair cut short' } } }), 'male');
  assert.equal(characterGender({ name: 'Mara', identity: { fields: { Age: '34', 'Physical appearance': 'A woman with a tired face' } } }), 'female');
  assert.equal(characterGender({ name: 'Robot', description: 'Round and quiet.' }), null);
  assert.equal(systemVoiceGender('edge:fil-PH-BlessicaNeural'), 'female');
  assert.equal(systemVoiceGender('edge:fil-PH-AngeloNeural'), 'male');
});
test('pace becomes a speaking rate', () => {
  assert.equal(edgeRate(1), '+0%'); assert.equal(edgeRate(0.8), '-20%'); assert.equal(edgeRate(1.25), '+25%');
});
test('the text sent is escaped, and a failure is one plain sentence without the text', async () => {
  let sent;
  await assert.rejects(runEdgeSpeech('Ate & Kuya <ok> "bahay"', 'edge:fil-PH-BlessicaNeural', undefined, undefined, { transport: async args => { sent = args; throw new Error('socket exploded: Ate & Kuya'); } }),
    error => { assert.match(error.message, /did not answer.*no other voice was used/); assert.doesNotMatch(error.message, /Kuya|socket/); return true; });
  assert.equal(sent.text, 'Ate &amp; Kuya &lt;ok&gt; &quot;bahay&quot;');
  assert.equal(sent.voice, 'fil-PH-BlessicaNeural');
});
test('an aborted request stops before anything is sent', async () => {
  let calls = 0; const controller = new AbortController(); controller.abort();
  await assert.rejects(runEdgeSpeech('hi', 'edge:fil-PH-BlessicaNeural', controller.signal, undefined, { transport: async () => { calls++; return Buffer.from('x'); } }));
  assert.equal(calls, 0);
});
test('with online voices turned off nothing is offered or sent', async () => {
  setOnlineVoices(false);
  try {
    assert.equal(voiceOptions().some(v => v.engine === 'edge'), false);
    let calls = 0;
    await assert.rejects(runEdgeSpeech('hi', 'edge:fil-PH-BlessicaNeural', undefined, undefined, { transport: async () => { calls++; return Buffer.from('x'); } }), /turned off/);
    assert.equal(calls, 0);
  } finally { setOnlineVoices(true); }
});
