import {openProductionSettings} from './helpers/production-settings-page.mjs';
// The voice engine card when no engine is found: a download button that asks first, shows progress and can be cancelled, at three widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { app, until } from './helpers/app-fixtures.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };

test('the engine is only downloaded after the person confirms, with progress and a cancel, at every width', async t => {
  let runs = 0;
  const installer = { findTool: async name => '/fake/' + name, freeBytes: async () => 100e9, fetchFn: async () => { throw new Error('not reached'); },
    run: (command, args, { signal }) => { runs++; return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })); } };
  const f = await app(t, { recognizer, engine: { platform: 'darwin', arch: 'arm64', env: {}, searchRoots: [], installer } });
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  for (const [width, height] of [[1280, 900], [390, 844], [320, 700]]) {
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
    await openProductionSettings(page);
    const card = page.locator('.audio-engine'), before = runs;
    await card.getByText(/was not found on this Mac/).waitFor();
    await card.getByRole('button', { name: 'Find it on this Mac' }).waitFor();
    await card.getByRole('button', { name: 'Download & install Zonos3-Mini' }).click();
    await card.getByText(/about 2\.5 GB to download/).waitFor();
    assert.ok(await page.evaluate(w => document.documentElement.scrollWidth <= w, width), `the confirmation overflows at ${width}px`);
    await card.getByRole('button', { name: 'Not now' }).click();
    assert.equal(runs, before, 'nothing started without the confirmation');
    await card.getByRole('button', { name: 'Download & install Zonos3-Mini' }).click();
    await card.getByRole('button', { name: 'Download & install', exact:true }).click();
    await card.getByRole('button', { name: 'Cancel download' }).click();
    await until(async () => (await f.state()).jobs.every(j => j.state !== 'running'), 'the download did not stop', 15000);
    await card.getByRole('button', { name: 'Download & install Zonos3-Mini' }).waitFor();
    assert.deepEqual(errors, []);
    await page.close();
  }
});
