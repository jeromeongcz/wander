// Voice profiles: create, add a version with permission, speak tests, listen and rate, approve (and approve with a reason), at three widths.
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

test('a voice is made, tested, rated and approved, at every width', async t => {
  const root = await mkdtemp(join(tmpdir(), 'voices-ui-')); t.after(() => rm(root, { recursive: true, force: true }));
  const engine = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 50 } });
  await fetch(f.url() + '/api/audio-production/engines/zonos3', { method: 'PUT', headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify({ dir: engine.dir }) });
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  let round = 0;
  for (const [width, height] of [[1280, 900], [390, 844], [320, 700]]) {
    round++;
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
    const library = page.locator('.audio-library'), voices = page.locator('.audio-profiles');
    const fits = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${where} overflows at ${width}px: ${await page.evaluate(w => [...document.querySelectorAll('.audio-production *')].filter(e => e.getBoundingClientRect().right > w + 1).slice(0, 4).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right)).join(' | '), width)}`);

    // A recording and a saved sample to copy.
    await page.getByRole('tab', { name: 'Audio Intelligence', exact: true }).click(); await page.locator('.audio-tabpanel:visible .audio-views').getByRole('button', { name: 'Recordings', exact: true }).click();
    const name = `me ${width}.wav`;
    await library.getByLabel('Choose a recording or video').setInputFiles({ name, mimeType: 'audio/wav', buffer: wavOf([['quiet', 1], ['tone', 7 + round * 0.1], ['quiet', 1.2], ['tone', 8], ['quiet', 1]]) });
    const row = library.locator('.audio-entries > li').filter({ hasText: name });
    await row.locator('.audio-verdict .pill[data-quality]').waitFor({ timeout: 20000 });
    await row.getByText('Suggested samples').click();
    await row.getByRole('button', { name: 'Save as reference sample' }).first().click();
    await library.getByText('Reference sample').first().waitFor({ timeout: 10000 });

    // The saved sample has its own tab, and the voice is made in the Voices tab.
    await page.getByRole('tab', { name: 'Audio Intelligence', exact: true }).click(); await page.locator('.audio-tabpanel:visible .audio-views').getByRole('button', { name: 'Voice samples', exact: true }).click();
    await page.locator('.audio-sample-cards li').filter({ hasText: name.replace('.wav', '') }).first().waitFor();
    await page.getByRole('tab', { name: 'My Voices', exact: true }).click();
    if (round === 1 || !(await voices.isVisible())) await page.getByRole('button', { name: /^All voice settings/ }).click();
    // A profile and a version: permission must be confirmed.
    const profileName = `Voice ${width}`;
    await voices.getByLabel('Name', { exact: true }).fill(profileName);
    await voices.getByRole('button', { name: 'Create profile' }).click();
    const profile = voices.locator('.audio-profile-list > li').filter({ hasText: profileName });
    await profile.getByRole('button', { name: 'Add a version…' }).click();
    const add = profile.locator('.voice-add');
    await add.locator('.voice-source input[type=checkbox]').first().check();
    assert.equal(await add.getByRole('button', { name: 'Add this version' }).isDisabled(), true, 'permission is needed first');
    await add.getByLabel(/I confirm the statement above/).check();
    await add.getByRole('button', { name: 'Add this version' }).click();
    const version = profile.locator('.voice-version');
    await version.getByText('Permission confirmed').waitFor();
    await fits('the new version');

    // Untested: approval is refused unless explained.
    await version.getByText(/Test the voice first/).waitFor();
    await version.getByRole('button', { name: 'Approve anyway…' }).waitFor();

    // Speak tests, then rate them.
    await version.getByLabel(/Sentences, one per line/).fill('One short sentence.\nAnother short sentence.\nA third short sentence.');
    await version.getByRole('button', { name: 'Speak 3 test sentences' }).click();
    await version.getByText('Done. Listen to each clip below and rate it.').waitFor({ timeout: 25000 });
    const clips = version.locator('.voice-clip');
    assert.equal(await clips.count(), 3);
    assert.equal(await clips.first().locator('audio').count(), 2, 'each clip plays beside the original');
    await fits('the test clips');
    assert.equal(await version.getByRole('button', { name: 'Approve this voice' }).count(), 0, 'nothing is rated yet');
    for (let i = 0; i < 3; i++) {
      const clip = clips.nth(i), picks = clip.locator('select');
      await picks.nth(0).selectOption(round === 3 ? '2' : '4'); await picks.nth(1).selectOption(round === 3 ? '3' : '4');
      await clip.getByRole('button', { name: 'Save rating' }).click();
      await clip.getByText(/^Rated /).waitFor();
    }
    if (round === 3) {
      // Low scores: refused until a reason is given, and the reason is kept.
      await version.getByText(/average naturalness is 2/).waitFor();
      await version.getByRole('button', { name: 'Approve anyway…' }).click();
      const go = version.getByRole('button', { name: 'Approve this voice anyway' });
      assert.equal(await go.isDisabled(), true);
      await version.getByLabel('Why approve it anyway?').fill('Fine for rough drafts.');
      await go.click();
      await version.getByText(/Reason given: Fine for rough drafts\./).waitFor();
    } else {
      await version.getByRole('button', { name: 'Approve this voice', exact: true }).click();
      await version.getByText(/^Approved /).waitFor();
    }
    await version.locator('.pill[data-state=approved]').waitFor();
    await fits('the approved voice');
    assert.deepEqual(errors, []);
    await page.close();
  }
  const profiles = await (await fetch(f.url() + '/api/audio-production/profiles')).json();
  assert.equal(profiles.length, 3);
  assert.equal(profiles.filter(p => p.state === 'approved').length, 3);
});
