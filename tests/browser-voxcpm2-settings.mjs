import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { app } from './helpers/app-fixtures.mjs';
import { openProductionSettings } from './helpers/production-settings-page.mjs';

test('voice engine cards stay separate and stale failures remain in history at desktop and mobile widths', async t => {
  const f = await app(t);
  const browser = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => browser.close());
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.route('**/api/state*', async route => {
      const response = await route.fetch(), data = await response.json(), now = Date.now();
      data.jobs.unshift(
        { id: 'new', scene_id: null, name: 'Installing VoxCPM2', state: 'failed', stage: 'Installation stopped', detail: 'Previous failure', created: now, updated: now },
        { id: 'old', scene_id: null, name: 'Installing VoxCPM2', state: 'failed', stage: 'Installation stopped', detail: 'Older failure', created: now - 1000, updated: now - 1000 }
      );
      await route.fulfill({ response, json: data });
    });
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await openProductionSettings(page);
    const cards = page.locator('.audio-engine-cards > .audio-engine-card');
    await cards.nth(2).waitFor();
    assert.equal(await cards.count(), 3);
    const vox = page.getByRole('region', { name: 'VoxCPM2' });
    await vox.getByText('Previous installation failed').click();
    await vox.getByText('Previous failure', { exact: true }).waitFor();
    assert.equal(await vox.getByText('Older failure').count(), 0);
    await vox.getByRole('button', { name: 'Dismiss' }).click();
    await vox.getByRole('button', { name: 'Review download & install' }).click();
    await page.getByRole('dialog', { name: 'Install VoxCPM2?' }).waitFor();
    await page.getByRole('dialog', { name: 'Install VoxCPM2?' }).getByRole('button', { name: 'Cancel' }).click();
    assert.ok(await page.evaluate(w => document.documentElement.scrollWidth <= w, width), 'layout fits ' + width);
    await page.close();
  }
});
