import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoiceStudioConnection } from '../app/server/audio-production/engines/voicestudio/connection.mjs';
import { voiceStudioAdapter } from '../app/server/audio-production/engines/voicestudio/adapter.mjs';

// Speech-to-text through the local VoiceStudio service: the sample is sent as a form and the text comes back trimmed.
const json = body => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
const wav = Buffer.from('RIFFxxxxWAVEfmt ');

test('transcribe sends the sample to /v1/audio/transcriptions and returns trimmed text', async () => {
  const seen = [];
  const connection = createVoiceStudioConnection({ fetchFn: async (url, init) => { seen.push({ url, init }); return json({ text: ' Hello. ' }); } });
  assert.deepEqual(await connection.transcribe({ audio: wav, language: 'tl' }), { text: 'Hello.' });
  assert.equal(seen[0].url, 'http://127.0.0.1:3900/v1/audio/transcriptions');
  assert.equal(seen[0].init.method, 'POST');
  assert.ok(seen[0].init.body instanceof FormData);
  assert.equal(seen[0].init.body.get('model'), 'whisper-1');
  assert.equal(seen[0].init.body.get('language'), 'tl');
  assert.ok(seen[0].init.body.get('file') instanceof Blob);
});

test('transcribe refuses an empty sample', async () => {
  const connection = createVoiceStudioConnection({ fetchFn: async () => json({ text: 'x' }) });
  await assert.rejects(connection.transcribe({ audio: Buffer.alloc(0) }), TypeError);
});

test('transcribe rejects when VoiceStudio returns no text', async () => {
  const connection = createVoiceStudioConnection({ fetchFn: async () => json({}) });
  await assert.rejects(connection.transcribe({ audio: wav }), /did not return text/);
});

test('the adapter exposes transcribe', async () => {
  const adapter = voiceStudioAdapter({ transcribe: async () => ({ text: 'ok' }) });
  assert.deepEqual(await adapter.transcribe({ audio: wav }), { text: 'ok' });
});
