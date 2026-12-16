// Cloning a voice start to finish in the Voices tab: WAV, MP3 and video, each at a different width, with the page closed and reopened on the way.
import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { app } from './helpers/app-fixtures.mjs';
import { fakeEngine } from './helpers/fake-engine.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };

test('a voice is cloned from a WAV, an MP3 and a video, at every width, resuming after the page is reopened', async t => {
  const root = await mkdtemp(join(tmpdir(), 'clone-ui-')); t.after(() => rm(root, { recursive: true, force: true }));
  const engine = await fakeEngine(root);
  const f = await app(t, { recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 50 } });
  await fetch(f.url() + '/api/audio-production/engines/zonos3', { method: 'PUT', headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify({ dir: engine.dir }) });
  const recording = (format, at) => {
    const wav = wavOf([['quiet', 1], ['tone', 7 + at / 10], ['quiet', 1.2], ['tone', 8], ['quiet', 1]]);
    if (format === 'wav') return { name: 'voice.wav', mimeType: 'audio/wav', buffer: wav };
    const from = join(root, `in-${at}.wav`), to = join(root, `voice.${format}`);
    writeFileSync(from, wav);
    execFileSync('ffmpeg', format === 'mp3' ? ['-v', 'error', '-y', '-i', from, to] : ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:r=5', '-i', from, '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', to]);
    return { name: `voice.${format}`, mimeType: format === 'mp3' ? 'audio/mpeg' : 'video/mp4', buffer: readFileSync(to) };
  };
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  let at = 0;
  for (const [width, height, format] of [[1280, 900, 'wav'], [390, 844, 'mp3'], [320, 700, 'mp4']]) {
    at++;
    let page, errors = [];
    const open = async () => {
      await page?.close();
      page = await chrome.newPage({ viewport: { width, height } });
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
      await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
      await page.getByRole('tab', { name: 'My Voices', exact: true }).click();
    };
    const fits = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${where} overflows at ${width}px: ${await page.evaluate(w => [...document.querySelectorAll('.audio-production *')].filter(e => e.getBoundingClientRect().right > w + 1).slice(0, 4).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right)).join(' | '), width)}`);
    const current = () => page.locator('.clone-steps li[aria-current=step]').innerText().then(s => s.replace(/[\d✓\s]+/, '').trim());
    const name = `Jerome ${width}`;
    await open();
    await page.getByRole('button', { name: 'Clone a voice', exact: true }).click();
    let wizard = page.locator('.clone-wizard');
    await wizard.getByText('Add a recording of the voice').waitFor();
    assert.equal(await current(), 'Upload');
    await fits('the upload step');
    await wizard.getByLabel('Recording or video of the voice').setInputFiles(recording(format, at));

    await wizard.getByText('Choose the part to copy').waitFor({ timeout: 30000 });
    assert.equal(await current(), 'Sample');
    await wizard.getByText('Best part').waitFor({ timeout: 30000 });
    await wizard.getByLabel('Name of this voice').fill(name);
    assert.equal(await wizard.getByRole('button', { name: 'Continue' }).isDisabled(), true, 'permission is needed first');
    await wizard.getByLabel(/I confirm this is my own voice/).check();
    await fits('the sample step');
    await wizard.getByRole('button', { name: 'Continue' }).click();

    await wizard.getByText('Hear the voice speak').waitFor();
    assert.equal(await current(), 'Test voice');
    // Leave and come back: the voice is listed as unfinished and Continue lands on the same step.
    await open();
    const row = page.locator('.my-voice-list > li').filter({ hasText: name });
    await row.getByText('Unfinished: test the voice').waitFor();
    assert.equal(await row.getByRole('button', { name: 'Generate narration' }).count(), 0, 'an unfinished voice cannot be used');
    await row.getByRole('button', { name: 'Continue' }).click();
    wizard = page.locator('.clone-wizard');
    await wizard.getByRole('button', { name: 'Hear my clone' }).click();

    await wizard.getByText('Does it sound like the voice?').waitFor({ timeout: 30000 });
    assert.equal(await current(), 'Approve voice');
    assert.equal(await wizard.locator('.clone-clips audio').count(), 3);
    await fits('the approve step');
    await open();
    await page.locator('.my-voice-list > li').filter({ hasText: name }).getByRole('button', { name: 'Continue' }).click();
    wizard = page.locator('.clone-wizard');
    await wizard.getByRole('button', { name: 'Sounds right' }).click();

    await page.getByText(`“${name}” is ready to use.`).waitFor();
    const ready = page.locator('.my-voice-list > li').filter({ hasText: name });
    await ready.getByText('Ready to use', { exact: true }).waitFor();
    await ready.getByRole('button', { name: 'Improve voice' }).waitFor();
    await fits('My Voices');
    await ready.getByRole('button', { name: 'Voice Details' }).click();
    const details = page.locator('.audio-profiles');
    await details.getByText('Approved after listening to the test sentences.', { exact: false }).waitFor();
    assert.equal(await details.locator('.audio-profile-list > li').count(), 1, 'only this voice');
    await page.getByRole('button', { name: '← My Voices' }).click();
    await page.locator('.my-voice-list > li').filter({ hasText: name }).getByRole('button', { name: 'Generate narration' }).click();
    assert.equal(await page.getByRole('tab', { name: 'Narration Studio', exact: true }).getAttribute('aria-selected'), 'true');
    const select = page.locator('.narration-new select').first();
    await select.waitFor();
    assert.match(await select.evaluate(e => e.selectedOptions[0]?.textContent ?? ''), new RegExp(name));
    assert.deepEqual(errors, []);
    await page.close(); page = null;
  }
});

test('an improvement can be discarded without touching the approved voice', async t => {
  const f = await app(t, { recognizer });
  const call = (path, method, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
  const up = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'voice.wav' }, body: wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]) })).json();
  await new Promise(r => setTimeout(r, 1500));
  const sample = await call(`/library/${up.id}/samples`, 'POST', { start: 1, end: 7 });
  const profile = await call('/profiles', 'POST', { name: 'Me', language: 'en' });
  const version = await call(`/profiles/${profile.id}/versions`, 'POST', { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent: { confirmed: true, statement: 'My own voice.' } });
  await call(`/versions/${version.id}/approve`, 'POST', { override: true, reason: 'Approved for the browser test.' });
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  const page = await chrome.newPage();
  await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
  await page.getByRole('tab', { name: 'My Voices', exact: true }).click();
  const row = page.locator('.my-voice-list > li').filter({ hasText: 'Me' });
  await row.getByRole('button', { name: 'Improve voice' }).click();
  const wizard = page.locator('.clone-wizard');
  await wizard.getByRole('heading', { name: 'Improve Me' }).waitFor();
  await wizard.getByRole('button', { name: 'Finish later' }).click();
  await row.getByText('A newer version is unfinished').waitFor();
  await row.getByRole('button', { name: 'Continue' }).click();
  await wizard.getByRole('button', { name: 'Discard…' }).click();
  await wizard.getByText('The voice you already approved is not touched.', { exact: false }).waitFor();
  await wizard.getByRole('button', { name: 'Discard', exact: true }).click();
  await row.getByRole('button', { name: 'Improve voice' }).waitFor();
  const after = await (await fetch(f.url() + '/api/audio-production/profiles')).json();
  assert.deepEqual(after.map(p => [p.id, p.state, p.versions.map(v => v.state)]), [[profile.id, 'approved', ['approved']]]);
});
