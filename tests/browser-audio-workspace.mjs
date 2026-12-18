import {openProductionSettings} from './helpers/production-settings-page.mjs';
// Audio Production's five production sections keep the existing voice, narration, intelligence and engine workflows reachable.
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
const SECTIONS = ['Overview', 'My Voices', 'Voice Cloning', 'Narration', 'Audio Intelligence'];

async function open(t, { viewport = { width: 1280, height: 900 }, windows = false } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'audio-workspace-')); t.after(() => rm(root, { recursive: true, force: true }));
  const f = await app(t, { recognizer, engine: windows ? { platform: 'win32', arch: 'x64' } : { platform: 'darwin', arch: 'arm64', readMachine: async () => ({ pressure: 1, swapMb: 100 }) } });
  const call = (path, method, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
  if (!windows) await call('/engines/zonos3', 'PUT', { dir: (await fakeEngine(root)).dir });
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  t.after(() => chrome.close());
  const page = await chrome.newPage({ viewport }), errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.message));
  const go = async () => {
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
    await page.locator('.audio-tabs').waitFor();
  };
  const section = async name => {if(name==='Engines')return openProductionSettings(page);await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Audio Production'}).click();await page.getByRole('tab', { name, exact: true }).click();};
  const view = name => page.locator('.audio-tabpanel:visible .audio-views').getByRole('button', { name, exact: true }).click();
  const overview = page.locator('.audio-overview');
  return { f, call, page, errors, go, section, view, overview };
}
async function sampleFor(x) {
  const up = await (await fetch(x.f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'voice.wav' }, body: wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]) })).json();
  await until(async () => (await x.f.state()).jobs.every(j => j.state !== 'running'), 'analysis did not finish', 30000);
  return x.call(`/library/${up.id}/samples`, 'POST', { start: 1, end: 7 });
}

test('the page has five sections and opens on Overview', async t => {
  const x = await open(t); await x.go();
  assert.deepEqual(await x.page.getByRole('tab').evaluateAll(tabs => tabs.map(e => e.getAttribute('aria-label'))), SECTIONS);
  assert.equal(await x.page.getByRole('tab', { name: 'Overview', exact: true }).getAttribute('aria-selected'), 'true');
  await x.overview.waitFor();
  assert.deepEqual(x.errors, []);
});

test('arrow keys move between the five sections', async t => {
  const x = await open(t); await x.go();
  await x.page.getByRole('tab', { name: 'Overview', exact: true }).focus();
  await x.page.keyboard.press('ArrowRight');
  assert.equal(await x.page.getByRole('tab', { name: 'My Voices', exact: true }).getAttribute('aria-selected'), 'true');
  await x.page.keyboard.press('End');
  assert.equal(await x.page.getByRole('tab', { name: 'Audio Intelligence', exact: true }).getAttribute('aria-selected'), 'true');
});

test('Overview starts a clone in one click', async t => {
  const x = await open(t); await x.go();
  await x.overview.getByRole('button', { name: /^Clone a voice/ }).click();
  await x.page.getByLabel(/recording or video/i).locator('visible=true').first().waitFor({ state: 'attached' });
  assert.equal(await x.page.getByRole('tab', { name: 'Voice Cloning', exact: true }).getAttribute('aria-selected'), 'true');
  assert.equal((await (await fetch(x.f.url() + '/api/audio-production/clones')).json()).length, 1);
});

for (const [action, sectionName, shows] of [['Narrate a script', 'Narration', '.audio-narration'], ['Add music under a voice', 'Narration', '.audio-mix'], ['Add a recording', 'Audio Intelligence', '.audio-library']])
  test(`Overview: ${action} opens the right tool`, async t => {
    const x = await open(t); await x.go();
    await x.overview.getByRole('button', { name: new RegExp('^' + action) }).click();
    await x.page.locator(shows).locator('visible=true').waitFor();
    assert.equal(await x.page.getByRole('tab', { name: sectionName, exact: true }).getAttribute('aria-selected'), 'true');
  });

test('an unfinished voice is waiting on Overview', async t => {
  const x = await open(t);
  await x.call('/clones', 'POST', {});
  await x.go();
  await x.overview.getByText('1 voice is unfinished').waitFor();
  await x.overview.getByRole('button', { name: 'Continue', exact: true }).click();
  await x.page.locator('.my-voice-list').getByText('New voice').waitFor();
});

test('a voice card says its engine, languages and version', async t => {
  const x = await open(t);
  const sample = await sampleFor(x);
  const profile = await x.call('/profiles', 'POST', { name: 'Jerome', language: 'en' });
  const version = await x.call(`/profiles/${profile.id}/versions`, 'POST', { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent: { confirmed: true, statement: 'My own voice.' } });
  await x.call(`/versions/${version.id}/approve`, 'POST', { override: true, reason: 'Approved for the browser test.' });
  await x.go(); await x.section('My Voices');
  await x.page.locator('.my-voice-list li').getByText('ZONOS3-Mini · English · Tagalog (experimental) · Version 1').waitFor();
});

for (const [width, height] of [[1280, 900], [768, 1024], [390, 844], [320, 700]])
  test(`every earlier tool is reachable without sideways scrolling at ${width}px`, async t => {
    const x = await open(t, { viewport: { width, height } });
    await sampleFor(x);
    await x.go();
    const check = async (selector, where) => {
      await x.page.locator(selector).locator('visible=true').first().waitFor();
      assert.ok(await x.page.evaluate(() => document.documentElement.scrollWidth) <= width, `${where} overflows at ${width}px`);
    };
    await check('.audio-overview', 'Overview');
    await x.section('My Voices'); await check('.my-voices', 'My Voices');
    await x.page.getByRole('button', { name: /^All voice settings/ }).click();
    await check('.voice-details', 'All voice settings');
    await x.section('Voice Cloning'); await check('.audio-cloning-entry', 'Voice Cloning');
    await x.page.getByRole('button', { name: 'Start voice cloning' }).click(); await check('.my-voices', 'Clone a voice');
    await x.section('Narration'); await check('.audio-narration', 'Narrate');
    await x.view('Add music'); await check('.audio-mix', 'Add music');
    assert.equal(await x.page.locator('.audio-narration').isVisible(), false);
    await x.section('Audio Intelligence'); await check('.audio-library', 'Recordings');
    await x.view('Voice samples'); await check('.audio-sample-list', 'Voice samples');
    assert.equal(await x.page.locator('.audio-library').isVisible(), false);
    await x.section('Engines');
    await check('.audio-engine', 'Voice engine');
    await x.page.getByRole('tab', { name: 'Speech Recognition', exact: true }).click();
    await check('.recognition-models', 'Speech recognition models');
    await x.page.getByRole('button', { name: 'Production settings', exact: true }).click();
    await x.page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Settings', exact: true }).waitFor();
    await x.page.getByRole('tab', { name: 'Host & resources', exact: true }).waitFor();
    await x.page.getByRole('tab', { name: 'Storage', exact: true }).click();
    await check('.production-storage-card', 'Production storage settings');
    assert.deepEqual(x.errors, []);
  });

test('on Windows the page says what works there and that voice generation needs a Mac', async t => {
  const x = await open(t, { windows: true, viewport: { width: 390, height: 844 } }); await x.go();
  const note = x.overview.getByRole('note');
  await note.getByText('Cloning a voice needs a Mac with Apple silicon', { exact: false }).waitFor();
  for (const works of ['Add and clean up recordings', 'Save voice samples', 'Put music under a recording']) await note.getByText(works, { exact: false }).waitFor();
  assert.equal(await x.overview.getByRole('button', { name: /^Clone a voice/ }).isDisabled(), true);
  assert.equal(await x.overview.getByRole('button', { name: /^Narrate a script/ }).isDisabled(), true);
  assert.equal(await x.overview.getByRole('button', { name: /^Add a recording/ }).isDisabled(), false);
  await x.section('My Voices');
  const clone = x.page.locator('.my-voices').getByRole('button', { name: 'Clone a voice' });
  await clone.waitFor();
  assert.equal(await clone.isDisabled(), true);
  await x.page.locator('.my-voices').getByText('needs a Mac with Apple silicon', { exact: false }).waitFor();
  assert.ok(await x.page.evaluate(() => document.documentElement.scrollWidth) <= 390);
});
