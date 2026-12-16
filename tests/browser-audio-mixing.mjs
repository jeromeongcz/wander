// Mixing: choose a voice and music, confirm the music permission, make the mix, and read what was done, at three widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { app, until } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };

test('a voice and music are mixed with a confirmed permission, and the mix explains itself, at every width', async t => {
  const f = await app(t, { recognizer });
  const send = async (bytes, name) => { await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': encodeURIComponent(name) }, body: bytes }); await until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'analysis did not finish', 30000); };
  await send(wavOf([['tone', 3], ['quiet', 1]], 24000, 0.3), 'my voice.wav');
  await send(wavOf([[330, 2]], 24000, 0.3), 'my music.wav');
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  let round = 0;
  for (const [width, height] of [[1280, 900], [390, 844], [320, 700]]) {
    round++;
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
    await page.getByRole('tab', { name: 'Narration Studio', exact: true }).click(); await page.locator('.audio-tabpanel:visible .audio-views').getByRole('button', { name: 'Add music', exact: true }).click();
    const panel = page.locator('.audio-mix');
    await panel.getByRole('heading', { name: 'Mix with music' }).waitFor();
    const fits = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${where} overflows at ${width}px: ${await page.evaluate(w => [...document.querySelectorAll('.audio-mix *, .audio-library *')].filter(e => e.getBoundingClientRect().right > w + 1).slice(0, 4).map(e => e.tagName + '.' + e.className).join(' | '), width)}`);
    await fits('the mix panel');
    await panel.locator('select').nth(0).selectOption({ label: 'my voice.wav' });
    await panel.locator('select').nth(1).selectOption({ label: 'my music.wav' });
    const make = panel.getByRole('button', { name: 'Make the mix' });
    assert.equal(await make.isDisabled(), true, 'the music permission must be confirmed first');
    if (round === 1) {
      await panel.getByLabel(/I confirm the statement above/).check();
      await panel.getByLabel('Music level, dB (−40 to 0)').fill('50');
      assert.equal(await make.isEnabled(), true);
      await make.click();
      await panel.getByRole('alert').filter({ hasText: /music level must be a number from -40 to 0/i }).waitFor();
      await panel.getByLabel('Music level, dB (−40 to 0)').fill('-18');
      await make.click();
      await panel.getByText(/^Done\. The mix is in Recordings and videos/).waitFor({ timeout: 40000 });
    }
    await page.getByRole('tab', { name: 'Audio Library', exact: true }).click(); await page.locator('.audio-tabpanel:visible .audio-views').getByRole('button', { name: 'Recordings', exact: true }).click();
    const mixRow = page.locator('.audio-library .audio-entries > li').filter({ hasText: 'Mix: my voice with my music' });
    await mixRow.getByText(/music at -18 dB/).waitFor();
    await mixRow.getByText(/Music permission confirmed on/).waitFor();
    await mixRow.locator('audio').waitFor({ state: 'attached' });
    assert.equal(await mixRow.getByRole('button', { name: 'Make enhanced copy' }).count(), 0, 'a mix is not enhanced');
    await fits('the mix');
    assert.deepEqual(errors, []);
    await page.close();
  }
  assert.equal((await (await fetch(f.url() + '/api/audio-production/library')).json()).filter(e => e.role === 'mix').length, 1);
});
