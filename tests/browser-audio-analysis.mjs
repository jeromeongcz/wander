// Audio Production analysis: quality card, waveform, suggested samples, saving and removing reference samples, at three widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { app } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };

test('a recording is analysed and reference samples are chosen, saved and removed at every width', async t => {
  const f = await app(t, { recognizer });
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  let round = 0;
  for (const [width, height] of [[1280, 900], [390, 844], [320, 700]]) {
    round++;
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
    await page.getByRole('tab', { name: 'Audio Intelligence', exact: true }).click();
    const library = page.locator('.audio-library');
    await library.getByRole('heading', { name: 'Recordings and videos' }).waitFor();
    const fits = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${where} overflows at ${width}px`);
    const name = `talk ${width}.wav`;
    await library.getByLabel('Choose a recording or video').setInputFiles({ name, mimeType: 'audio/wav',
      buffer: wavOf([['quiet', 1], ['tone', 7 + round * 0.1], ['quiet', 1.2], ['tone', 9], ['quiet', 1.2], ['tone', 7], ['quiet', 1]]) });
    const row = library.locator('.audio-entries > li').filter({ hasText: name });
    await row.locator('.audio-verdict .pill[data-quality]').waitFor({ timeout: 20000 });
    assert.match(await row.locator('.audio-verdict .pill[data-quality]').innerText(), /Good|Usable/);
    await row.locator('svg.audio-wave').waitFor();
    assert.ok(await row.locator('.audio-candidates > li').count() >= 1, 'suggested samples are listed');
    assert.equal(await row.locator('.audio-candidates').isVisible(), false, 'suggested samples start folded away');
    await row.getByText('Suggested samples').click();
    assert.match(await row.locator('.audio-candidates audio').first().getAttribute('src'), /#t=[\d.]+,[\d.]+$/, 'a suggestion plays only its own part');
    await fits('the analysis');

    // A suggestion is saved as its own file, and cannot be saved twice.
    await row.getByRole('button', { name: 'Save as reference sample' }).first().click();
    await row.locator('.audio-samples > li').waitFor();
    await row.getByRole('button', { name: 'Saved' }).first().waitFor();
    assert.equal(await row.locator('.audio-samples > li').count(), 1);

    // A part chosen by hand: too short is explained, a good one is saved.
    await row.getByLabel('Start, seconds').fill('2');
    await row.getByLabel('End, seconds').fill('3');
    await row.getByRole('button', { name: 'Save this part as a sample' }).click();
    await library.getByRole('alert').filter({ hasText: /at least 3 seconds/ }).waitFor();
    await row.getByLabel('End, seconds').fill('7');
    await row.getByRole('button', { name: 'Save this part as a sample' }).click();
    await row.locator('.audio-samples > li').nth(1).waitFor();
    await fits('the samples');

    // A sample can be removed after confirming; the recording stays.
    const sample = row.locator('.audio-samples > li').first();
    await sample.getByRole('button', { name: 'Delete sample' }).click();
    await sample.getByRole('button', { name: 'Confirm delete' }).click();
    await row.locator('.audio-samples > li').nth(1).waitFor({ state: 'detached' });
    assert.equal(await row.locator('.audio-samples > li').count(), 1);
    assert.equal(await row.locator('.audio-verdict').count(), 1, 'the recording and its analysis are still there');
    assert.deepEqual(errors, []);
    await page.close();
  }
  const entries = await (await fetch(f.url() + '/api/audio-production/library')).json();
  assert.equal(entries.filter(e => e.role === 'sample').length, 3);
  assert.equal(entries.filter(e => e.role === 'original').length, 3);
});
