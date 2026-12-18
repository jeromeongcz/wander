import {openProductionSettings} from './helpers/production-settings-page.mjs';
// "This computer": check it, read the plain results and copy the report, at three widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { app } from './helpers/app-fixtures.mjs';

test('the computer check lists tools and features and gives a report to copy, at every width', async t => {
  const f = await app(t);
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  for (const [width, height] of [[1280, 900], [390, 844], [320, 700]]) {
    const context = await chrome.newContext({ viewport: { width, height }, permissions: ['clipboard-read', 'clipboard-write'] }), page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
    await openProductionSettings(page);
    await page.getByRole('tab', { name: 'Host & resources', exact: true }).click();
    const panel = page.locator('.audio-validation');
    await panel.getByRole('heading', { name: 'This computer' }).waitFor();
    assert.equal(await panel.locator('.validation-list').count(), 0, 'nothing is shown before the person asks');
    await panel.getByRole('button', { name: 'Check this computer' }).click();
    await panel.locator('.validation-list li').first().waitFor();
    for (const name of ['FFmpeg', 'Recordings, videos and reference samples', 'Enhanced copies', 'Mixing with music', 'Narration and dialogue in your voice', 'Using audio in a video'])
      await panel.locator('.validation-list strong', { hasText: name }).first().waitFor();
    await panel.locator('p', { hasText: /Tested: macOS on Apple silicon/ }).waitFor();
    await panel.locator('p', { hasText: /Not tested: Windows, Linux/ }).waitFor();
    await panel.getByRole('button', { name: 'Copy report' }).click();
    await panel.getByText('Copied.').waitFor();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^Audio Production report/);
    assert.ok(await page.evaluate(w => document.documentElement.scrollWidth <= w, width), `the panel overflows at ${width}px`);
    assert.deepEqual(errors, []);
    await context.close();
  }
});
