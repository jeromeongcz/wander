// Dialogue: a script with several speakers, a voice for each, spoken and joined, at three widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { app, until } from './helpers/app-fixtures.mjs';
import { fakeEngine } from './helpers/fake-engine.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const api = (f, path, method, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());

test('a scene with two speakers is written, given two voices and spoken, at every width', async t => {
  const root = await mkdtemp(join(tmpdir(), 'dialogue-ui-')); t.after(() => rm(root, { recursive: true, force: true }));
  const engine = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 50 } });
  await api(f, '/engines/zonos3', 'PUT', { dir: engine.dir });
  const up = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'voices.wav' }, body: wavOf([['quiet', 1], ['tone', 6], ['quiet', 1], ['tone', 6], ['quiet', 1]]) })).json();
  await until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'analysis did not finish', 30000);
  for (const [name, start, end] of [['Voice A', 1, 7], ['Voice B', 8, 14]]) {
    const sample = await api(f, `/library/${up.id}/samples`, 'POST', { start, end });
    const profile = await api(f, '/profiles', 'POST', { name, language: 'en' });
    const version = await api(f, `/profiles/${profile.id}/versions`, 'POST', { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent: { confirmed: true, statement: 'My own voice.' } });
    await api(f, `/versions/${version.id}/approve`, 'POST', { override: true, reason: 'Approved for the browser test.' });
  }
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  let round = 0;
  for (const [width, height] of [[1280, 900], [390, 844], [320, 700]]) {
    round++;
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
    await page.getByRole('tab', { name: 'Narration Studio', exact: true }).click();
    const studio = page.locator('.audio-narration');
    const fits = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${where} overflows at ${width}px: ${await page.evaluate(w => [...document.querySelectorAll('.audio-narration *')].filter(e => e.getBoundingClientRect().right > w + 1).slice(0, 4).map(e => e.tagName + '.' + e.className).join(' | '), width)}`);
    const title = `Scene ${width}`;
    await studio.getByLabel('Title', { exact: true }).fill(title);
    await studio.getByRole('checkbox', { name: /several speakers/ }).check();
    await studio.getByLabel('Narration text').first().fill('Narrator: The door opened.\nAnna: Who is there?\nBen: Only me.');
    await studio.getByRole('button', { name: 'Create narration' }).click();
    const card = studio.locator('.narration').filter({ hasText: title });
    await card.getByText('Who speaks, and in which voice').waitFor();
    await card.getByText('All speakers use the same voice.').waitFor();
    await card.getByLabel('Voice for Anna').selectOption({ label: 'Voice A, version 1' });
    await card.getByText('All speakers use the same voice.').waitFor({ state: 'detached' });
    await fits('the speakers');
    await card.getByRole('button', { name: 'Speak the narration' }).click();
    await card.getByRole('button', { name: 'Approve all 3 sentences' }).click({ timeout: 30000 });
    await card.getByText('Ready', { exact: true }).waitFor({ timeout: 30000 });
    await card.locator('summary').click();
    await card.locator('.narration-segments strong', { hasText: 'Anna:' }).waitFor();
    assert.equal(await card.locator('.narration-segments audio').count(), 3);
    await fits('the sentence list');
    assert.deepEqual(errors, []);
    await page.close();
  }
  const list = await (await fetch(f.url() + '/api/audio-production/narrations')).json();
  assert.equal(list.filter(n => n.dialogue && n.state === 'ready').length, 3);
});
