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
  await assert.rejects(runEdgeSpeech('Ate & Kuya <ok> "bahay"', 'edge:fil-PH-BlessicaNeural', undefined, undefined, { transport: async args => { sent = args; throw new Error('socket exploded: Ate & Kuya'); }, waits: [] }),
    error => { assert.match(error.message, /did not answer.*no other voice was used/); assert.doesNotMatch(error.message, /Kuya|socket/); return true; });
  assert.equal(sent.text, 'Ate &amp; Kuya &lt;ok&gt; &quot;bahay&quot;');
  assert.equal(sent.voice, 'fil-PH-BlessicaNeural');
});
test('a failed line says why in plain words, and never repeats the service\'s own text', async () => {
  for (const [thrown, why] of [['Edge TTS connection timed out after 10000 milliseconds.', /connecting took too long/], ['Edge TTS synthesis timed out after 8000 milliseconds without activity.', /sent no sound/],
    ['Unexpected server response: 403', /refused the request \(403\)/], ['Edge TTS WebSocket error: getaddrinfo ENOTFOUND speech (code=ENOTFOUND)', /could not reach the internet/], ['Stream closed before the end: Ate Kuya', /connection was cut/], ['Ate Kuya', /unknown error/]])
    await assert.rejects(runEdgeSpeech('Ate Kuya', 'edge:fil-PH-BlessicaNeural', undefined, undefined, { transport: async () => { throw new Error(thrown); }, waits: [] }),
      error => { assert.match(error.message, why); assert.match(error.message, /did not answer/); assert.doesNotMatch(error.message, /Kuya/); assert.ok(error.message.length < 175, 'fits in the job'); return true; });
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
test('a line without an answer is asked again in the same voice, and a service that is away is not asked over and over', async () => {
  const wav = Buffer.alloc(44 + 9600); wav.write('RIFF', 0); wav.writeUInt32LE(36 + 9600, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(48000, 24); wav.writeUInt32LE(96000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(9600, 40);
  let calls = []; const speak = (answers, options = {}) => { calls = []; return runEdgeSpeech('Magandang umaga po.', 'edge:fil-PH-AngeloNeural', options.signal, undefined, { waits: [1, 1, 1], transport: async args => { calls.push(args.voice); if (!answers(calls.length)) throw new Error('silent'); return { audio: answers(calls.length) === 'empty' ? Buffer.alloc(0) : wav, words: [] }; } }); };
  await speak(() => true);
  const line = await speak(n => n >= 3); assert.equal(calls.length, 3); assert.deepEqual([...new Set(calls)], ['fil-PH-AngeloNeural']); assert.ok(line.duration > 0);
  await speak(n => n === 1 ? 'empty' : true); assert.equal(calls.length, 2);
  await assert.rejects(speak(() => 'empty'), /returned no audio/); assert.equal(calls.length, 4);
  await assert.rejects(speak(() => false), /did not answer/); assert.equal(calls.length, 4);
  await assert.rejects(speak(() => false), /did not answer/); assert.equal(calls.length, 1, 'the service is away');
  await speak(() => true); await speak(n => n === 2); assert.equal(calls.length, 2, 'it is back, so lines get their tries again');
  const stop = new AbortController(); await assert.rejects(speak(() => { stop.abort(); return false; }, { signal: stop.signal })); assert.equal(calls.length, 1, 'cancelling stops at once');
});
