// Audio Production library: adding a recording and a video, limits, duplicates, extraction progress and removal, at three widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { app } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };

test('recordings and videos are added, limited, extracted and removed from the Audio Production page', async t => {
  const f = await app(t, { recognizer });
  const dir = await mkdtemp(join(tmpdir(), 'audio-ui-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const clip = join(dir, 'me-talking.mov');
  execFileSync(process.env.HYPERFRAMES_FFMPEG_PATH || 'ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=160x90:rate=10:duration=2', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=2:sample_rate=44100',
    '-c:a', 'aac', '-c:v', 'mpeg4', '-pix_fmt', 'yuv420p', clip]);
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  let round = 0;
  for (const [width, height] of [[1280, 900], [390, 844], [320, 700]]) {
    round++;
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await nav.getByRole('button', { name: 'Audio Production' }).click();
    await page.getByRole('tab', { name: 'Audio Intelligence', exact: true }).click();
    const library = page.locator('.audio-library');
    await library.getByRole('heading', { name: 'Recordings and videos' }).waitFor();
    const fits = async where => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${where} overflows at ${width}px`);
    };
    const choose = (name, buffer, mimeType) => library.getByLabel('Choose a recording or video').setInputFiles({ name, mimeType, buffer });

    // A recording is added, listed with its length, and can be played.
    const wav = wavOf([['tone', 1 + round * 0.5]]);
    await choose(`voice ${width}.wav`, wav, 'audio/wav');
    await library.getByText(`voice ${width}.wav`, { exact: true }).waitFor();
    await library.getByRole('status').filter({ hasText: 'was added' }).waitFor();
    assert.equal(await library.locator(`audio[aria-label="Play voice ${width}.wav"]`).count(), 1, 'the new recording can be played');
    await fits('the list');

    // The same file again is refused with a clear reason, and nothing is added.
    const before = await library.locator('.audio-entries > li').count();
    await choose(`voice ${width} copy.wav`, wav, 'audio/wav');
    await library.getByRole('alert').filter({ hasText: /already in the library/i }).waitFor();
    assert.equal(await library.locator('.audio-entries > li').count(), before, 'a refused copy adds nothing');

    // A file bigger than the limit is stopped before it is sent.
    await library.getByText('Upload limits').click();
    await library.getByLabel('Audio, MB').fill('0.1');
    await library.getByRole('button', { name: 'Save limits' }).click();
    await library.getByRole('status').filter({ hasText: 'limits were saved' }).waitFor();
    await choose(`big ${width}.wav`, wavOf([['tone', 6]]), 'audio/wav');
    await library.getByRole('alert').filter({ hasText: /The limit is/ }).waitFor();
    await library.getByLabel('Audio, MB').fill('256');
    await library.getByRole('button', { name: 'Save limits' }).click();
    await library.getByRole('status').filter({ hasText: 'limits were saved' }).waitFor();
    await fits('the limits form');

    if (width === 1280) {
      // A video keeps its original; its audio arrives as its own file.
      await choose('me-talking.mov', await readFile(clip), 'video/quicktime');
      await library.locator('.audio-entries > li').filter({ hasText: 'me-talking.mov' }).first().waitFor();
      await library.locator('.audio-entries > li').filter({ hasText: 'Extracted audio' }).waitFor({ timeout: 20000 });
      assert.equal(await library.getByRole('button', { name: 'Cancel extraction' }).count(), 0, 'extraction is finished');
      await library.getByText(/The original video is unchanged/).waitFor();
      await fits('the extracted audio');
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  const entries = await (await fetch(f.url() + '/api/audio-production/library')).json();
  assert.equal(entries.length, 5, 'three recordings, one video and its extracted audio');
  // Removing a video says, and means, that its audio stays.
  const page = await chrome.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
  await page.getByRole('tab', { name: 'Audio Intelligence', exact: true }).click();
  const row = page.locator('.audio-library .audio-entries > li').filter({ has: page.locator('.pill', { hasText: /^Video$/ }) });
  await row.getByRole('button', { name: 'Delete' }).click();
  await row.getByText('Only the video is deleted. The audio extracted from it stays in your library.').waitFor();
  await row.getByRole('button', { name: 'Confirm delete' }).click();
  await row.waitFor({ state: 'detached' });
  await page.locator('.audio-library .audio-entries > li').filter({ hasText: 'Extracted audio' }).waitFor();
  const left = await (await fetch(f.url() + '/api/audio-production/library')).json();
  assert.equal(left.length, 4, 'three recordings and the extracted audio');
  assert.ok(left.some(e => e.role === 'extracted') && !left.some(e => e.kind === 'video'));
});
