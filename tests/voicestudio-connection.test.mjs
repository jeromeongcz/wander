import test from 'node:test';
import assert from 'node:assert/strict';
import { createVoiceStudioConnection } from '../app/server/audio-production/engines/voicestudio/connection.mjs';
import { voiceStudioAdapter } from '../app/server/audio-production/engines/voicestudio/adapter.mjs';

test('VoiceStudio connection defaults to loopback and discovers model and voice APIs', async () => {
  const calls = [];
  const connection = createVoiceStudioConnection({ fetchFn: async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith('/health')) return Response.json({ status: 'ok' });
    if (String(url).endsWith('/v1/models')) return Response.json({ object: 'list', data: [{ id: 'installed-model' }] });
    if (String(url).endsWith('/v1/audio/voices')) return Response.json({ voices: [{ id: 'voice-1', name: 'Voice' }] });
    return new Response(Buffer.from('RIFFaudio'), { headers: { 'content-type': 'audio/wav' } });
  } });
  assert.equal(connection.baseUrl, 'http://127.0.0.1:3900');
  assert.equal((await connection.health()).status, 'ok');
  assert.equal((await connection.models())[0].id, 'installed-model');
  assert.equal((await connection.voices())[0].id, 'voice-1');
  const audio = await connection.speak({ model: 'installed-model', input: 'Hello', voice: 'voice-1', response_format: 'wav' });
  assert.equal(audio.contentType, 'audio/wav');
  assert.ok(audio.bytes.length);
  assert.ok(calls.every(call => call.options.redirect === 'error'));
  assert.equal(calls.at(-1).options.method, 'POST');
  assert.equal(JSON.parse(calls.at(-1).options.body).input, 'Hello');
});

test('VoiceStudio address validation rejects remote destinations and URL injection', () => {
  for (const address of ['http://example.com:3900', 'https://10.0.0.1', 'http://localhost:3900', 'http://127.0.0.1:3900/path', 'http://user:pass@127.0.0.1:3900', 'file:///tmp/service'])
    assert.throws(() => createVoiceStudioConnection({ baseUrl: address }), /loopback|HTTP|HTTPS/);
});

test('VoiceStudio API responses validate shape, content type and request path', async () => {
  const connection = createVoiceStudioConnection({ fetchFn: async () => Response.json({ data: 'not-list' }) });
  await assert.rejects(connection.models(), /data list/);
  const badAudio = createVoiceStudioConnection({ fetchFn: async () => new Response('bad', { headers: { 'content-type': 'text/plain' } }) });
  await assert.rejects(badAudio.speak({}), /unsupported audio content type/);
  const badJson = createVoiceStudioConnection({ fetchFn: async () => new Response('{}', { headers: { 'content-type': 'text/html' } }) });
  await assert.rejects(badJson.health(), /non-JSON/);
  let cancelled = false;
  const oversizedJson = createVoiceStudioConnection({ fetchFn: async () => new Response(new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(4 * 1024 * 1024 + 1)); },
    cancel() { cancelled = true; },
  }), { headers: { 'content-type': 'application/json' } }) });
  await assert.rejects(oversizedJson.health(), /response is too large/);
  assert.equal(cancelled, true);
  const adapter = voiceStudioAdapter(connection);
  assert.equal(adapter.id, 'voicestudio');
  assert.equal((await adapter.capabilities()).speechGeneration, true);
});

// VoiceStudio stores a transcript with Windows line endings and can garble characters such as a dash; that is still the same profile.
test('a profile matches when only line endings or garbled symbols differ, and not when the words differ', async () => {
  const stored = 'Sample Tagalog Narration \u9226\udc94 Mystery\r\nAlas-dose na ng gabi.';
  const fetchFn = async () => new Response(JSON.stringify([{ id: 'p1', name: 'Pedro', ref_text: stored }]), { headers: { 'content-type': 'application/json' } });
  const client = createVoiceStudioConnection({ fetchFn });
  await client.assertProfileMatches({ id: 'p1', name: 'Pedro', transcript: 'Sample Tagalog Narration \u2014 Mystery\nAlas-dose na ng gabi.' });
  await assert.rejects(client.assertProfileMatches({ id: 'p1', name: 'Pedro', transcript: 'Sample Tagalog Narration \u2014 Mystery\nAlas-dose na ng umaga.' }), /same reference profile/);
  await assert.rejects(client.assertProfileMatches({ id: 'p1', name: 'Other', transcript: 'Sample Tagalog Narration \u2014 Mystery\nAlas-dose na ng gabi.' }), /same reference profile/);
});
