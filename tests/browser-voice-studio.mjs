import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { app } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

// Audio Production is three tabs: Voice Cloning (upload, check, create), Voice Profiles (play, rename, delete) and Narration (speak a script in a voice, download it). The upload is never saved.
const json = body => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
const sample = wavOf([['tone', 2]]);
const studio = (down = false) => async (url, init = {}) => {
  const path = new URL(url).pathname, method = init.method ?? 'GET';
  if (down) throw new Error('connect ECONNREFUSED');
  if (path === '/v1/audio/transcriptions') return json({ text: 'Hello there, this is a test.' });
  if (path === '/models') return json({ models: [{ repo_id: 'k2-fsa/OmniVoice', installed: true, engines: ['omnivoice'], runtime_revision: 'rev1', license_acceptance: { accepted: true } }] });
  if (path === '/engines') return json({ tts: { active: 'omnivoice', active_model: 'k2-fsa/OmniVoice' } });
  if (path === '/v1/audio/speech') return new Response(wavOf([['tone', 2]]), { headers: { 'content-type': 'audio/wav' } });
  if (path === '/profiles' && method === 'POST') return json({ id: 'ext01' });
  if (path === '/profiles') return json([{ id: 'ext01', name: 'Narrator', ref_text: 'Hello there, this is a test.' }]);
  if (path === '/profiles/ext01/audio') return new Response(sample, { headers: { 'content-type': 'audio/wav' } });
  if (path === '/profiles/ext01' && method === 'DELETE') return json({ ok: true });
  return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
};
const file = { name: 'my voice.wav', mimeType: 'audio/wav', buffer: wavOf([['quiet', 1], ['tone', 10], ['quiet', 1]]) };

async function open(t, width, fetchFn) {
  const f = await app(t, { engineManager: { voiceStudio: { fetchFn } } });
  const browser = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
  await page.getByRole('heading', { name: 'Audio Production', level: 1 }).waitFor();
  return { f, page };
}

for (const width of [1280, 390]) test(`clone from an upload, then play, rename and delete the voice at ${width}px`, async t => {
  const { f, page } = await open(t, width, studio());
  assert.deepEqual(await page.getByRole('tab').allInnerTexts(), ['Voice Cloning', 'Voice Profiles', 'Narration']);
  await page.getByLabel('Video or audio file of the voice').setInputFiles(file);
  const transcript = page.getByLabel(/What is said in the sample/);
  await transcript.waitFor({ timeout: 30000 });
  assert.equal(await transcript.inputValue(), 'Hello there, this is a test.');
  const create = page.getByRole('button', { name: 'Create voice' });
  assert.equal(await create.isDisabled(), true, 'permission is required first');
  await page.getByLabel('Voice name', { exact: true }).fill('Narrator');
  assert.equal(await page.getByLabel('Voice', { exact: true }).inputValue(), 'female', 'the 220 Hz sample is guessed as a woman');
  assert.equal(await page.getByLabel('Age', { exact: true }).inputValue(), 'adult');
  await page.getByText('Guessed from the sample, please check.').waitFor();
  await page.getByLabel('Age', { exact: true }).selectOption('child');
  assert.match(await page.getByLabel('Permission statement').inputValue(), /guardian/);
  await page.getByLabel('Age', { exact: true }).selectOption('adult');
  assert.equal(await page.getByLabel('Permission statement').inputValue(), 'This is my own voice.');
  await page.getByLabel(/own voice, or I have/).check();
  await create.click();
  await page.getByText('“Narrator” is ready').waitFor();
  assert.ok(await page.evaluate(w => document.documentElement.scrollWidth <= w, width), 'layout fits ' + width);

  await page.getByRole('tab', { name: 'Voice Profiles' }).click();
  const card = page.locator('.voice-profile-card');
  await card.getByRole('heading', { name: 'Narrator' }).waitFor();
  await card.getByText('Adult · Female').waitFor();
  assert.match(await card.locator('audio').getAttribute('src'), /voice-studio\/profiles\/.+\/sample$/);
  await card.getByRole('button', { name: 'Edit' }).click();
  await card.getByLabel('Voice name', { exact: true }).fill('Storyteller');
  await card.getByLabel('Voice', { exact: true }).selectOption('male');
  await card.getByRole('button', { name: 'Save' }).click();
  await page.locator('.voice-profile-card', { hasText: 'Storyteller' }).waitFor();
  await page.getByText('Adult · Male').waitFor();
  await page.locator('.voice-profile-card').getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete voice' }).click();
  await page.getByText('No cloned voices yet.').waitFor();
  assert.deepEqual(await (await fetch(f.url() + '/api/audio-production/library', { headers: { 'x-wanderer': '1' } })).json(), [], 'the upload was not saved');
});

test('with VoiceStudio closed the upload explains what to do', async t => {
  const { page } = await open(t, 1280, studio(true));
  await page.getByLabel('Video or audio file of the voice').setInputFiles(file);
  await page.getByText(/VoiceStudio could not be reached/).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Choose another file' }).click();
  await page.getByLabel('Video or audio file of the voice').waitFor({ state: 'attached' });
});

test('a cloned voice narrates a script, and the narration can be downloaded', async t => {
  const { f, page } = await open(t, 390, studio());
  await page.getByLabel('Video or audio file of the voice').setInputFiles(file);
  await page.getByLabel(/What is said in the sample/).waitFor({ timeout: 30000 });
  await page.getByLabel('Voice name', { exact: true }).fill('Narrator');
  await page.getByLabel(/own voice, or I have/).check();
  await page.getByRole('button', { name: 'Create voice' }).click();
  await page.getByRole('tab', { name: 'Voice Profiles', exact: true }).click();
  await page.getByRole('heading', { name: 'Narrator' }).waitFor();
  await page.getByRole('tab', { name: 'Narration', exact: true }).click();
  const narration = page.locator('.audio-narration');
  await narration.getByRole('heading', { name: 'Narration Studio' }).waitFor();
  await narration.getByLabel('Title', { exact: true }).waitFor();
  assert.deepEqual(await narration.getByLabel('Engine').locator('option').allTextContents(), ['Any engine', 'VoiceStudio']);
  assert.deepEqual(await narration.locator('label', { hasText: /^Voice/ }).locator('select').locator('option').allTextContents(), ['Narrator, VoiceStudio, version 1']);
  await narration.getByLabel('Title', { exact: true }).fill('Opening');
  await narration.getByLabel('Narration text').first().fill('The tide came in.');
  await narration.getByRole('button', { name: 'Create narration' }).click();
  const card = narration.locator('.narration').filter({ hasText: 'Opening' });
  await card.getByRole('button', { name: 'Speak the narration' }).click();
  await card.getByText('Waiting for approval').waitFor({ timeout: 60000 });
  await card.getByRole('button', { name: 'Approve the new sentence' }).click();
  await card.getByText('Ready', { exact: true }).waitFor({ timeout: 60000 });
  const href = await card.getByRole('link', { name: 'Download WAV' }).getAttribute('href');
  const download = await fetch(f.url() + href);
  assert.equal(download.status, 200);
  assert.ok((await download.arrayBuffer()).byteLength > 1000, 'the download is the narration audio');
});

test('a Tagalog voice starts a narration in Tagalog', async t => {
  const { page } = await open(t, 390, studio());
  await page.getByLabel('Video or audio file of the voice').setInputFiles(file);
  await page.getByLabel(/What is said in the sample/).waitFor({ timeout: 30000 });
  await page.getByLabel('Voice name', { exact: true }).fill('Narrator');
  await page.locator('label', { hasText: /^Language/ }).locator('select').selectOption('tl');
  await page.getByLabel(/own voice, or I have/).check();
  await page.getByRole('button', { name: 'Create voice' }).click();
  await page.getByRole('tab', { name: 'Voice Profiles', exact: true }).click();
  await page.getByRole('heading', { name: 'Narrator' }).waitFor();
  await page.getByRole('tab', { name: 'Narration', exact: true }).click();
  const narration = page.locator('.audio-narration');
  await narration.getByLabel('Title', { exact: true }).waitFor();
  assert.equal(await narration.locator('select').nth(2).inputValue(), 'tl', 'the language follows the voice');
});

test('words that cannot fit in the sample are flagged and block Create', async t => {
  const { page } = await open(t, 390, studio());
  await page.getByLabel('Video or audio file of the voice').setInputFiles(file);
  const transcript = page.getByLabel(/What is said in the sample/);
  await transcript.waitFor({ timeout: 30000 });
  await page.getByLabel('Voice name', { exact: true }).fill('Narrator');
  await page.getByLabel(/own voice, or I have/).check();
  const create = page.getByRole('button', { name: 'Create voice' });
  assert.equal(await create.isDisabled(), false);
  await transcript.fill(Array.from({ length: 200 }, (_, i) => 'salita' + i).join(' '));
  await page.getByRole('alert').filter({ hasText: 'longer than the' }).waitFor();
  assert.equal(await create.isDisabled(), true);
  await transcript.fill('Hello there, this is a test.');
  assert.equal(await create.isDisabled(), false);
});

test('the engine can be chosen, and VoxCPM2 is greyed out with the reason when it is not installed', async t => {
  const { page } = await open(t, 390, studio());
  const engine = page.getByLabel('Engine');
  await engine.waitFor();
  assert.equal(await engine.inputValue(), 'voicestudio');
  const options = await engine.locator('option').evaluateAll(list => list.map(o => [o.value, o.disabled]));
  assert.deepEqual(options, [['voicestudio', false], ['voxcpm2', true]]);
  await page.getByText(/VoxCPM2 is not installed or not ready/).waitFor();
  assert.ok(!(await page.getByText(/needs a recording to copy/).count()), 'the library note only shows for VoxCPM2');
  await page.getByLabel('Video or audio file of the voice').setInputFiles(file);
  await page.getByLabel(/What is said in the sample/).waitFor({ timeout: 30000 });
  await page.getByText('Engine: VoiceStudio (OmniVoice).').waitFor();
});
