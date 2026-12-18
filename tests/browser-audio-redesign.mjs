import {openProductionSettings} from './helpers/production-settings-page.mjs';
// The page in tabs: one job per tab at every width, and managing voices (rename, archive, restore, delete) and downloading files.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };

test('the page is split into tabs, voices can be renamed, archived, restored and deleted, and files can be downloaded', async t => {
  const f = await app(t, { recognizer });
  await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'my voice.wav' }, body: wavOf([['tone', 4]]) });
  await until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'analysis did not finish', 30000);
  await f.post('/audio-production/profiles', { name: 'Narrator', language: 'en' });
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  let round = 0;
  for (const [width, height] of [[1600, 1000], [900, 900], [390, 844], [320, 700]]) {
    round++;
    const context = await chrome.newContext({ viewport: { width, height }, acceptDownloads: true }), page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
    await page.locator('.audio-hero').waitFor();
    await page.getByRole('tablist', { name: 'Audio Production sections' }).waitFor();
    // One section at a time, opening on Overview.
    assert.deepEqual(await page.getByRole('tab').evaluateAll(tabs => tabs.map(e => e.getAttribute('aria-label'))), ['Overview', 'My Voices', 'Voice Cloning', 'Narration', 'Audio Intelligence']);
    assert.equal(await page.locator('.audio-tabpanel:visible').count(), 1);
    await page.locator('.audio-overview').waitFor();
    for (const [name, shows] of [['Audio Intelligence', '.audio-library'], ['Narration', '.audio-narration'], ['My Voices', '.my-voices']]) {
      await page.getByRole('tab', { name, exact: true }).click();
      await page.locator(shows).waitFor();
      assert.equal(await page.locator('.audio-tabpanel:visible').count(), 1, `${name} shows alone`);
      assert.ok(await page.evaluate(w => document.documentElement.scrollWidth <= w, width), `${name} overflows at ${width}px`);
    }

    await page.getByRole('button', { name: /^All voice settings/ }).click();
    const list = page.locator('.audio-profile-list > li');
    if (round === 1) {
      // download a library file with its own name
      await page.getByRole('tab', { name: 'Audio Intelligence', exact: true }).click(); await page.locator('.audio-tabpanel:visible .audio-views').getByRole('button', { name: 'Recordings', exact: true }).click();
      const row = page.locator('.audio-entries > li').filter({ hasText: 'my voice.wav' });
      const [download] = await Promise.all([page.waitForEvent('download'), row.getByRole('link', { name: /Download/ }).click()]);
      assert.equal(download.suggestedFilename(), 'my voice.wav');
      await page.getByRole('tab', { name: 'My Voices', exact: true }).click();
      // the permission record is made in the page and saved
      const [record] = await Promise.all([page.waitForEvent('download'), list.first().getByRole('button', { name: 'Download record' }).click()]);
      assert.match(record.suggestedFilename(), /^Narrator-voice-record\.json$/);
      // rename
      await list.first().getByRole('button', { name: 'Rename', exact: true }).click();
      await list.first().getByLabel('New name').fill('Story narrator');
      await list.first().getByRole('button', { name: 'Save name' }).click();
      await list.first().getByText('Story narrator', { exact: true }).waitFor();
      // archive then restore
      await list.first().getByRole('button', { name: 'Archive', exact: true }).click();
      await list.first().locator('.pill', { hasText: 'archived' }).waitFor();
      await list.first().getByRole('button', { name: 'Restore', exact: true }).click();
      await list.first().locator('.pill', { hasText: 'draft' }).waitFor();
      // delete asks first, and Keep changes nothing
      await list.first().getByRole('button', { name: 'Delete', exact: true }).click();
      await page.getByRole('alert').filter({ hasText: /cannot be undone/ }).waitFor();
      await list.first().getByRole('button', { name: 'Keep' }).click();
      assert.equal((await f.get('/audio-production/profiles')).body.length, 1);
      await list.first().getByRole('button', { name: 'Delete', exact: true }).click();
      await list.first().getByRole('button', { name: 'Confirm delete' }).click();
      await until(async () => (await f.get('/audio-production/profiles')).body.length === 0, 'the profile was not deleted');
      await page.getByText('No voice profiles yet.').waitFor();
      assert.equal((await f.get('/audio-production/library')).body.filter(e => e.role === 'original').length, 1, 'the recording stays');
      // the report can be saved
      await openProductionSettings(page);
      await page.getByRole('tab', { name: 'Host & resources', exact: true }).click();
      await page.getByRole('button', { name: 'Check this computer' }).click();
      const [report] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download report' }).click()]);
      assert.equal(report.suggestedFilename(), 'audio-production-report.txt');
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
});
