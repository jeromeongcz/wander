// Library tools: rename and note, find, enhance a copy and see its measured change, at three widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };

test('a file is renamed, found, enhanced and the copy explains itself, at every width', async t => {
  const f = await app(t, { recognizer });
  const send = async (bytes, name) => { await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': encodeURIComponent(name) }, body: bytes }); await until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'analysis did not finish', 30000); };
  await send(wavOf([['quiet', 0.5], ['tone', 4], ['quiet', 0.5]], 24000, 0.03), 'quiet voice.wav');
  await send(wavOf([['quiet', 0.5], ['tone', 3], ['quiet', 0.5]], 24000, 0.4), 'loud voice.wav');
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
    const fits = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${where} overflows at ${width}px`);
    const row = name => library.locator('.audio-entries > li').filter({ has: page.locator('.audio-entry-head strong', { hasText: new RegExp('^' + name.replace('.', '\\.')) }) });
    await row(round === 1 ? 'quiet voice.wav' : 'Opening take.wav').waitFor();
    if (round === 1) {
      const quiet = row('quiet voice.wav');
      await quiet.getByRole('button', { name: 'Rename or add a note' }).click();
      await quiet.getByLabel('Name', { exact: true }).fill('Opening take.wav');
      await quiet.getByLabel('Note').fill('Too quiet, needs a level.');
      await quiet.getByRole('button', { name: 'Save', exact: true }).click();
    }
    const take = row('Opening take.wav');
    await take.getByText('Too quiet, needs a level.').waitFor();
    await fits('the library');
    await library.getByLabel('Find').fill('quiet');
    assert.equal(await library.locator('.audio-entries > li').count(), 1, 'the search finds the note');
    await library.getByLabel('Find').fill('zzz');
    await library.getByText('Nothing matches').waitFor();
    await library.getByLabel('Find').fill('');
    await take.getByLabel('Enhance a copy').selectOption('smooth');
    if (round === 1) {
      await take.getByRole('button', { name: 'Make enhanced copy' }).click();
      await library.locator('.pill', { hasText: 'Enhanced copy' }).waitFor({ timeout: 40000 });
    }
    await take.getByRole('button', { name: 'Already made' }).waitFor();
    const copy = library.locator('.audio-entries > li').filter({ hasText: 'Enhanced copy' }).first();
    await copy.getByText(/Level changed from -\d+(\.\d)? LUFS to -1[5-7](\.\d)? LUFS/).waitFor();
    await copy.getByText(/The original is unchanged/).waitFor();
    assert.equal(await copy.getByRole('button', { name: 'Make enhanced copy' }).count(), 0, 'a copy is not enhanced again');
    await library.getByLabel('Show').selectOption('enhanced');
    assert.equal(await library.locator('.audio-entries > li').count(), 1);
    await library.getByLabel('Show').selectOption('all');
    await fits('the enhanced copy');
    assert.deepEqual(errors, []);
    await page.close();
  }
});
