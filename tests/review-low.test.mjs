import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app } from './helpers/app-fixtures.mjs';
import { start } from '../app/server/index.mjs';
import * as providers from '../app/server/creative/providers.mjs';
import { kinds } from '../app/shared/model.ts';

for (const [name, key] of [['OpenRouter', 'sk-or-v1-' + 'a1'.repeat(32)], ['Anthropic', 'sk-ant-api03-' + 'b2'.repeat(30)], ['OpenAI project', 'sk-proj-' + 'c3'.repeat(30)], ['Stripe style', 'sk_live_' + 'd4'.repeat(15)], ['GitHub', 'ghp_' + 'e5'.repeat(18)]])
test(`provider error details redact a bare ${name} key`, () => {
  assert.equal(providers.safeProviderDetail(`request failed for ${key} today`), 'request failed for [redacted credential] today');
});
test('provider error redaction leaves ordinary text alone', () => {
  assert.equal(providers.safeProviderDetail('risk-assessment-failed for task_identifier_12345'), 'risk-assessment-failed for task_identifier_12345');
});

test('the production notes length error states the limit that is enforced', async t => {
  const f = await app(t);
  const long = 'x'.repeat(40_001);
  const created = await f.post('/projects', { title: 'a', format: '16:9', kind: kinds[0], premise: long });
  const id = (await f.post('/projects', { title: 'b', format: '16:9', kind: kinds[0] })).body.id;
  const edited = await f.post('/projects/' + id, { premise: long });
  for (const r of [created, edited]) assert.deepEqual(r, { status: 400, body: { error: 'The production notes may not exceed 40,000 characters.' } });
});

const host = 'studio.example-tailnet.ts.net', origin = 'https://' + host;
const token = 'correct horse battery staple';
async function remote(t, env = { WANDERER_REMOTE_TOKEN: token }) {
  const dir = await mkdtemp(join(tmpdir(), 'remote-token-'));
  const s = await start({ dir, port: 0, remoteEnvironment: { WANDERER_ALLOWED_HOSTS: host, WANDERER_ALLOWED_ORIGINS: origin, ...env } });
  t.after(async () => { await s.close(); await rm(dir, { recursive: true, force: true }); });
  const call = (path, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: s.port, path, method, headers: { host, ...headers }, agent: false }, res => {
      if (String(res.headers['content-type']).startsWith('text/event-stream')) { res.destroy(); return resolve({ status: res.statusCode, headers: res.headers, text: '' }); }
      let text = ''; res.on('data', c => { text += c; }); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
    });
    req.on('error', reject); req.end(body);
  });
  const login = (value, headers = {}) => call('/remote-login', { method: 'POST', headers: { origin, 'content-type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams({ token: value }).toString() });
  return { call, login, port: s.port };
}

test('with a remote token set, nothing is served to a remote host before sign-in', async t => {
  const { call } = await remote(t);
  for (const path of ['/api/state', '/api/events', '/api/state?project=x']) assert.equal((await call(path)).status, 401, path);
  assert.equal((await call('/api/projects', { method: 'POST', headers: { origin, 'x-wanderer': '1' }, body: '{}' })).status, 401);
  const page = await call('/');
  assert.equal(page.status, 401);
  assert.match(page.text, /<form method="post" action="\/remote-login"/);
  assert.equal((await call('/api/state', { headers: { cookie: 'wanderhub_remote=forged' } })).status, 401);
});

test('the right token from the right origin sets a locked-down cookie that opens the app', async t => {
  const { call, login } = await remote(t);
  assert.equal((await login('wrong')).status, 401);
  assert.equal((await login(token, { origin: 'https://evil.example.net' })).status, 403);
  const ok = await login(token);
  assert.equal(ok.status, 303);
  const set = ok.headers['set-cookie'][0];
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) assert.ok(set.includes(flag), flag);
  assert.ok(!set.includes(token));
  const cookie = set.split(';')[0];
  assert.equal((await call('/api/state', { headers: { cookie } })).status, 200);
  assert.equal((await call('/api/events', { headers: { cookie } })).status, 200);
});

test('the token is not asked for on this computer, but is for a proxied request claiming to be local', async t => {
  const { call, port } = await remote(t);
  const local = { host: '127.0.0.1:' + port };
  assert.equal((await call('/api/state', { headers: local })).status, 200);
  assert.equal((await call('/api/state', { headers: { ...local, 'x-forwarded-for': '100.64.0.9' } })).status, 401);
});

test('without a remote token, remote access behaves as before', async t => {
  const { call } = await remote(t, {});
  assert.equal((await call('/api/state')).status, 200);
});

test('a remote token that is too short to be safe stops startup', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'remote-short-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await assert.rejects(start({ port: 0, dir, remoteEnvironment: { WANDERER_REMOTE_TOKEN: 'short' } }).then(s => s.close()), /WANDERER_REMOTE_TOKEN/);
});
