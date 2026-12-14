import assert from 'node:assert/strict';
import test from 'node:test';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { app } from './helpers/app-fixtures.mjs';

// Opens a copy of the phase 0 workspace in the real app: the stepper and step bar must use the four stage names.
const fixture = join(dirname(fileURLToPath(import.meta.url)), 'fixtures/legacy-workspace/wanderer.sqlite');

test('a project saved by the phase 0 build opens in the browser with the four stage names', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'wanderer-legacy-browser-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await copyFile(fixture, join(dir, 'wanderer.sqlite'));
  const f = await app(t, { dir });
  const approved = (await f.state()).projects.find(p => p.title === 'Legacy approved');
  assert.ok(approved, 'legacy project is listed');
  const browser = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(f.url() + '/#project=' + approved.id);
  const nav = page.getByRole('navigation', { name: 'Production steps' });
  await nav.getByRole('button', { name: /Scene Production/ }).waitFor();
  const labels = (await nav.getByRole('button').allInnerTexts()).map(text => text.split('\n').map(line => line.trim()).find(line => line && !/^\d+$/.test(line) && line !== 'completed'));
  assert.deepEqual(labels, ['Creative Studio', 'Scene Production', 'Video Production', 'Publish & Export']);
  assert.equal(await nav.locator('[aria-current=step]').count(), 1);
  await page.getByRole('region', { name: 'Scene Production actions' }).waitFor();
  assert.equal(await nav.getByRole('button', { name: /Video Production/ }).isDisabled(), true);
  assert.deepEqual(errors, []);
});
