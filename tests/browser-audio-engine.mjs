import {openProductionSettings} from './helpers/production-settings-page.mjs';
// Voice engine card: connect a folder, speak a test, cancel one, and see the generated clip labelled as synthetic, at three widths.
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

test('the voice engine is connected, tested, cancelled and its clip labelled, at every width', async t => {
  const root = await mkdtemp(join(tmpdir(), 'engine-ui-')); t.after(() => rm(root, { recursive: true, force: true }));
  const engine = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 50 } });
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  let round = 0;
  for (const [width, height] of [[1280, 900], [390, 844], [320, 700]]) {
    round++;
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
    await openProductionSettings(page);
    const card = page.getByRole('region', {name:'ZONOS3-Mini'}), library = page.locator('.audio-library');
    await card.getByRole('heading', { name: /ZONOS3-Mini/ }).waitFor();
    const fits = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${where} overflows at ${width}px`);
    if (round === 1) {
      // Nothing is claimed until a folder is connected, and only English is called checked.
      await card.getByText('Needs setup').waitFor();
      await card.getByText('Engine details and licenses').click();
      assert.match(await card.innerText(), /Checked languages: English\. Not yet checked: Filipino/);
      await card.getByLabel('Engine folder').fill('relative/folder');
      await card.getByRole('button', { name: 'Connect folder' }).click();
      await card.getByRole('alert').filter({ hasText: /full path/i }).waitFor();
      await card.getByLabel('Engine folder').fill(engine.dir);
      await card.getByRole('button', { name: 'Connect folder' }).click();
      await card.getByText('Ready', { exact: true }).waitFor();
    }
    await card.getByText('Ready', { exact: true }).waitFor();
    await fits('the engine card');
    // A recording to copy: one upload per width, so its sample is new.
    await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Audio Production'}).click();
    await page.getByRole('tab', { name: 'Audio Intelligence', exact: true }).click(); await page.locator('.audio-tabpanel:visible .audio-views').getByRole('button', { name: 'Recordings', exact: true }).click();
    const name = `me ${width}.wav`;
    await library.getByLabel('Choose a recording or video').setInputFiles({ name, mimeType: 'audio/wav', buffer: wavOf([['quiet', 1], ['tone', 7 + round * 0.1], ['quiet', 1.2], ['tone', 8], ['quiet', 1]]) });
    const row = library.locator('.audio-entries > li').filter({ hasText: name });
    await row.locator('.audio-verdict .pill[data-quality]').waitFor({ timeout: 20000 });
    await openProductionSettings(page);
    await card.locator('select').selectOption({ label: name });

    // Cancel a slow test: the card says so, and no clip is made.
    await card.getByLabel('Sentence to speak').fill('MODE:slow take your time');
    await card.getByRole('button', { name: 'Speak a test' }).click();
    await card.getByRole('button', { name: 'Cancel test' }).waitFor({ timeout: 10000 });
    await card.getByRole('button', { name: 'Cancel test' }).click();
    await card.getByText('The test was cancelled.').waitFor({ timeout: 10000 });
    assert.equal((await f.get('/audio-production/library')).body.filter(entry=>entry.role==='generated').length, round - 1,'cancellation preserves existing generated recordings');

    // A normal test makes a labelled clip with its provenance.
    await card.getByLabel('Sentence to speak').fill(`A short test for width ${width}.`);
    await card.getByRole('button', { name: 'Speak a test' }).click();
    await card.getByText(/Done\. The clip is in Recordings and videos/).waitFor({ timeout: 20000 });
    await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Audio Production'}).click();
    await page.getByRole('tab', { name: 'Audio Intelligence', exact: true }).click(); await page.locator('.audio-tabpanel:visible .audio-views').getByRole('button', { name: 'Recordings', exact: true }).click();
    await library.getByText('Generated by AI').nth(round - 1).waitFor();
    const clip = library.locator('.audio-entries > li').filter({ hasText: `A short test for width ${width}.` });
    assert.match(await clip.innerText(), /synthetic speech, not a recording/);
    assert.equal(await clip.locator('audio').count(), 1, 'the clip can be played');
    assert.equal(await clip.locator('.audio-analysis').count(), 0, 'a generated clip is not analysed as a recording');
    await fits('the generated clip');
    assert.deepEqual(errors, []);
    await page.close();
  }
  assert.equal((await (await fetch(f.url() + '/api/audio-production/library')).json()).filter(e => e.role === 'generated').length, 3);
});
