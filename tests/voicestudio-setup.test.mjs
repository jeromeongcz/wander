import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from './helpers/app-fixtures.mjs';
import { discoverLocalVoiceStudio } from '../app/server/audio-production/engines/voicestudio/connection.mjs';

test('discovery checks only loopback fallback ports and recognizes marked health responses', async () => {
  const calls = [];
  const fetchFn = async (url, options) => {
    calls.push(String(url));
    assert.equal(options.redirect, 'error');
    if (url === 'http://127.0.0.1:3900/health')
      return Response.json({ status: 'ok' }); // An unrelated service.
    if (url === 'http://127.0.0.1:4900/health')
      return Response.json({ status: 'ok' }, { headers: { 'x-omnivoice-backend': '1' } });
    if (url === 'http://127.0.0.1:5900/health')
      return Response.json({ status: 'starting' }, { status: 503, headers: { 'x-omnivoice-backend': '1' } });
    throw new Error('connection refused');
  };
  assert.deepEqual(await discoverLocalVoiceStudio({ fetchFn }), [
    { baseUrl: 'http://127.0.0.1:4900', state: 'ready' },
    { baseUrl: 'http://127.0.0.1:5900', state: 'starting' },
  ]);
  assert.deepEqual(calls, Array.from({ length: 17 }, (_, i) => `http://127.0.0.1:${3900 + i * 1000}/health`));
});

test('discovery requires local access and never saves an address', async t => {
  const fetchFn = async url => url === 'http://127.0.0.1:4900/health'
    ? Response.json({ status: 'ok' }, { headers: { 'x-omnivoice-backend': '1' } })
    : Promise.reject(new Error('connection refused'));
  const f = await app(t, { engineManager: { voiceStudio: { fetchFn } } });
  const found = await f.post('/audio-production/voicestudio/discover', {});
  assert.equal(found.status, 200);
  assert.deepEqual(found.body, [{ baseUrl: 'http://127.0.0.1:4900', state: 'ready' }]);
  const remote = await fetch(f.url() + '/api/audio-production/voicestudio/discover', {
    method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'application/json', 'x-forwarded-for': '100.64.0.5' }, body: '{}',
  });
  assert.equal(remote.status, 403);
  const catalog = await f.get('/audio-production/catalog');
  assert.equal(catalog.body.voiceStudioConnection.baseUrl, 'http://127.0.0.1:3900');
});

test('VoiceStudio setup verifies a local address before saving and restores it on restart', async t => {
  const calls = [];
  const fetchFn = async url => {
    calls.push(String(url));
    return new Response(JSON.stringify({ status: 'ok' }), { headers: { 'content-type': 'application/json' } });
  };
  const f = await app(t, { engineManager: { voiceStudio: { fetchFn } } });
  const path = '/audio-production/voicestudio/connection';
  const bad = await f.post(path, { baseUrl: 'https://example.com' });
  assert.equal(bad.status, 400);
  assert.equal(calls.length, 0);
  const good = await f.post(path, { baseUrl: 'http://127.0.0.1:3911' });
  assert.equal(good.status, 200);
  assert.equal(good.body.baseUrl, 'http://127.0.0.1:3911');
  assert.deepEqual(calls, ['http://127.0.0.1:3911/health']);
  await f.restart();
  const catalog = await f.get('/audio-production/catalog');
  assert.equal(catalog.body.voiceStudioConnection.baseUrl, 'http://127.0.0.1:3911');
});

test('unreachable and remote setup requests never replace the saved address', async t => {
  const fetchFn = async () => { throw new Error('connection refused'); };
  const f = await app(t, { engineManager: { voiceStudio: { fetchFn } } });
  const response = await f.post('/audio-production/voicestudio/connection', { baseUrl: 'http://127.0.0.1:3912' });
  assert.equal(response.status, 409);
  const remote = await fetch(f.url() + '/api/audio-production/voicestudio/connection', {
    method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'application/json', 'x-forwarded-for': '100.64.0.5' },
    body: JSON.stringify({ baseUrl: 'http://127.0.0.1:3912' })
  });
  assert.equal(remote.status, 403);
  const catalog = await f.get('/audio-production/catalog');
  assert.equal(catalog.body.voiceStudioConnection.baseUrl, 'http://127.0.0.1:3900');
});
