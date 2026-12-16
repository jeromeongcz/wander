// Narration Studio: write a script, speak it, edit one sentence, speak that one again, at three widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { app } from './helpers/app-fixtures.mjs';
import { fakeEngine } from './helpers/fake-engine.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const api = (f, path, method, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());

test('a narration is written, spoken, edited and one sentence redone, at every width', async t => {
  const root = await mkdtemp(join(tmpdir(), 'narration-ui-')); t.after(() => rm(root, { recursive: true, force: true }));
  const engine = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 50 } });
  await api(f, '/engines/zonos3', 'PUT', { dir: engine.dir });
  // An approved voice, made through the API so this test is about the narration page.
  const up = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'voice.wav' }, body: wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]) })).json();
  await new Promise(r => setTimeout(r, 1500));
  const sample = await api(f, `/library/${up.id}/samples`, 'POST', { start: 1, end: 7 });
  const profile = await api(f, '/profiles', 'POST', { name: 'Me', language: 'en' });
  const version = await api(f, `/profiles/${profile.id}/versions`, 'POST', { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent: { confirmed: true, statement: 'My own voice.' } });
  await api(f, `/versions/${version.id}/approve`, 'POST', { override: true, reason: 'Approved for the browser test.' });
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  let round = 0;
  for (const [width, height] of [[1280, 900], [390, 844], [320, 700]]) {
    round++;
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => void d.accept());
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
    await page.getByRole('tab', { name: 'Narration Studio', exact: true }).click();
    const studio = page.locator('.audio-narration');
    await studio.getByRole('heading', { name: 'Narration Studio' }).waitFor();
    const fits = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${where} overflows at ${width}px: ${await page.evaluate(w => [...document.querySelectorAll('.audio-narration *')].filter(e => e.getBoundingClientRect().right > w + 1).slice(0, 4).map(e => e.tagName + '.' + e.className).join(' | '), width)}`);
    const title = `Opening ${width}`;
    await studio.getByLabel('Title', { exact: true }).fill(title);
    await studio.getByLabel('Narration text').first().fill('The tide came in.\n\nThe gulls woke. Then the village did.');
    await studio.getByRole('button', { name: 'Create narration' }).click();
    const card = studio.locator('.narration').filter({ hasText: title });
    await card.getByText('3 sentences, 2 paragraphs').waitFor();
    await card.getByRole('button', { name: 'Speak the narration' }).click();
    // Spoken sentences wait to be heard and approved; only then is there a narration clip.
    await card.getByText('Waiting for approval').waitFor({ timeout: 30000 });
    assert.equal(await card.locator('.narration-final audio').count(), 0);
    await card.getByRole('button', { name: 'Approve all 3 sentences' }).click();
    await card.getByText('Ready', { exact: true }).waitFor({ timeout: 30000 });
    assert.equal(await card.locator('.narration-final audio').count(), 1, 'the whole narration plays');
    assert.equal(await card.getByRole('link', { name: 'Download WAV' }).count(), 1);
    await fits('a spoken narration');

    // Change one sentence: only it needs speaking again.
    await card.getByLabel(`Text of ${title}`).fill('The tide came in.\n\nThe gulls woke early. Then the village did.');
    await card.getByRole('button', { name: 'Save text' }).click();
    await card.getByRole('button', { name: 'Speak 1 missing sentence' }).waitFor();
    await card.getByText('Not finished').waitFor();
    await card.getByRole('button', { name: 'Speak 1 missing sentence' }).click();
    await card.getByRole('button', { name: 'Approve the new sentence' }).click();
    await card.getByText('Ready', { exact: true }).waitFor({ timeout: 30000 });

    // One sentence spoken again alone.
    await card.locator('.narration-sentences summary').click();
    const sentences = card.locator('.narration-sentences');
    const approvedSrc = await sentences.locator('li').nth(1).locator('audio').getAttribute('src');
    await sentences.getByRole('button', { name: 'Speak this one again' }).nth(1).click();
    const fresh = sentences.locator('.narration-take[data-waiting]');
    await fresh.waitFor({ timeout: 30000 });
    assert.equal(await sentences.locator('li').nth(1).locator('audio').first().getAttribute('src'), approvedSrc, 'the approved sentence is still there beside the new one');
    assert.equal(await card.locator('.narration-final audio').count(), 1, 'the narration still plays');
    await fits('a sentence waiting for approval');
    // Rejected, it goes to the earlier audio and can be restored from there.
    await fresh.getByRole('button', { name: 'Reject' }).click();
    await fresh.waitFor({ state: 'detached' });
    assert.equal(await sentences.locator('.narration-segments audio').count(), 3);
    await card.locator('.narration-history summary').click();
    const rejected = card.locator('.narration-history li').filter({ hasText: 'Rejected' });
    await rejected.getByRole('button', { name: 'Restore' }).click();
    await card.locator('.narration-history li').filter({ hasText: 'Rejected' }).waitFor({ state: 'detached' });
    await card.getByText('Ready', { exact: true }).waitFor({ timeout: 30000 });
    await fits('the sentence list');
    assert.deepEqual(errors, []);
    await page.close();
  }
  const list = await (await fetch(f.url() + '/api/audio-production/narrations')).json();
  assert.equal(list.length, 3);
  assert.ok(list.every(n => n.state === 'ready' && n.segments.length === 3));
});
