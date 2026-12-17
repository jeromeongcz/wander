// A cloned voice as a video's narrator: chosen from My Voices, generated and approved in Audio & Effects, then marked after its permission is revoked. At three widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { app, until } from './helpers/app-fixtures.mjs';
import { sequenceControlFixture } from './helpers/sequence-control-fixture.mjs';
import { fakeEngine } from './helpers/fake-engine.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };

for (const [width, height] of [[1280, 900], [390, 844], [320, 700]])
  test(`a video is narrated in a cloned voice, line by line approved, at ${width}px`, async t => {
    const root = await mkdtemp(join(tmpdir(), 'clone-video-ui-')); t.after(() => rm(root, { recursive: true, force: true }));
    const engine = await fakeEngine(root);
    await engine.force('seconds:1');
    const f = await app(t, { creativeAdapters: {}, recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 50 } });
    const call = (path, method, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
    await call('/engines/zonos3', 'PUT', { dir: engine.dir });
    const up = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'voice.wav' }, body: wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]) })).json();
    await until(async () => (await f.state()).jobs.every(j => j.state !== 'running'));
    const sample = await call(`/library/${up.id}/samples`, 'POST', { start: 1, end: 7 });
    const profile = await call('/profiles', 'POST', { name: 'Jerome', language: 'en' });
    const version = await call(`/profiles/${profile.id}/versions`, 'POST', { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent: { confirmed: true, statement: 'My own voice.' } });
    await call(`/versions/${version.id}/approve`, 'POST', { override: true, reason: 'Approved for the browser test.' });
    const s = await sequenceControlFixture(f, { fullFrame: true, distinct: true, audio: true, shotLengths: [4, 3, 3, 2], duration: 12 });
    const lines = async () => (await f.get(s.scope)).body.audio.filter(a => a.kind === 'narration');
    const total = (await lines()).length, inShot = (await lines()).filter(l => l.shotId === s.shot.id).length;
    assert.ok(total > inShot && inShot > 0);

    const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    t.after(() => chrome.close());
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.setDefaultTimeout(30000);
    page.on('pageerror', e => errors.push(e.message));
    const fits = async (selector, where) => assert.deepEqual(await page.locator(selector).evaluate(root => [root, ...root.querySelectorAll('*')].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).slice(0, 4).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right))), [], `${where} overflows at ${width}px`);

    // My Voices: make it the narrator of the video.
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
    await page.getByRole('tab', { name: 'My Voices', exact: true }).click();
    await page.getByRole('button', { name: 'Use in Video Production' }).click();
    const use = page.getByRole('group', { name: 'Use Jerome in a video' });
    await use.getByLabel('Video').selectOption({ label: 'Sequence controls' });
    await fits('.clone-use', 'choosing a video');
    await use.getByRole('button', { name: 'Make it the narrator' }).click();
    await use.getByText('Jerome is now the narrator of “Sequence controls”', { exact: false }).waitFor();

    const openAudio = async () => {
      await page.goto(f.url() + '/#project=' + s.id, { waitUntil: 'domcontentloaded' });
      await page.reload({ waitUntil: 'domcontentloaded' });
      const panel = page.getByRole('region', { name: 'Automatic sequence production' });
      await page.locator('[data-scene-id="' + s.sceneId + '"]').click();
      await page.locator('[data-shot-id="' + s.shot.id + '"]').click();
      await panel.getByRole('button', { name: 'Scene Editor', exact: true }).click();
      await panel.getByRole('tab', { name: 'Audio & Effects', exact: true }).click();
      return panel.getByRole('tabpanel', { name: 'Audio & Effects' });
    };
    let audio = await openAudio();
    const card = () => audio.locator('.cloned-card');
    await card().getByRole('heading', { name: 'Generate narration in Jerome' }).waitFor();
    assert.equal(await audio.locator('.narrator-card select').first().inputValue(), 'clone:' + version.id);
    assert.equal(await audio.locator('.narrator-card input[type=range]').count(), 0, 'pace belongs to system voices');

    // This shot only.
    await card().getByRole('button', { name: 'This shot', exact: true }).click();
    await until(async () => (await lines()).filter(l => l.pending).length === inShot, 'the shot was not spoken', 40000);
    await card().getByRole('heading', { name: new RegExp(`^${inShot} lines? waiting for review$`) }).waitFor();
    assert.ok((await lines()).every(l => !l.hasAudio), 'nothing is in the video before it is approved');
    await card().locator('.cloned-review li').first().getByText('Nothing yet').waitFor();
    await fits('.cloned-card', 'the review list');

    // Reject one: it leaves the list, and the video is unchanged.
    await card().locator('.cloned-review li').first().getByRole('button', { name: 'Reject' }).click();
    await until(async () => (await lines()).filter(l => l.pending).length === inShot - 1, 'the line was not rejected');

    // Everything that is missing, then approve.
    const missing = (await lines()).filter(l => !l.hasAudio && !l.pending).length;
    await card().getByRole('button', { name: `Missing only (${missing})` }).click();
    await until(async () => (await lines()).every(l => l.pending), 'the missing lines were not spoken', 40000);
    if (total > 1) await card().getByRole('button', { name: `Approve all ${total} that fit` }).click();
    else await card().getByRole('button', { name: 'Approve', exact: true }).click();
    await until(async () => (await lines()).every(l => l.hasAudio && !l.pending), 'the lines were not approved', 40000);
    await card().locator('.cloned-review').waitFor({ state: 'detached' });

    // Revoked: the audio stays and is marked, and no new lines are offered.
    await call(`/profiles/${profile.id}/revoke`, 'POST', { confirm: true });
    audio = await openAudio();
    await card().getByText('Permission to use “Jerome” was revoked', { exact: false }).waitFor();
    assert.equal(await card().getByRole('button', { name: 'Whole project' }).count(), 0);
    await audio.locator('.cue-revoked').first().waitFor();
    assert.ok((await lines()).every(l => l.hasAudio && l.consentRevoked));
    assert.deepEqual(errors, []);
  });

for (const [width, height] of [[1280, 900], [390, 844], [320, 700]])
  test(`lines that run too long are approved together after a warning, at ${width}px`, async t => {
    const root = await mkdtemp(join(tmpdir(), 'clone-approve-all-')); t.after(() => rm(root, { recursive: true, force: true }));
    const engine = await fakeEngine(root);
    await engine.force('seconds:20');
    const f = await app(t, { creativeAdapters: {}, recognizer, engine: { readMachine: async () => ({ pressure: 1, swapMb: 100 }), pollMs: 50 } });
    const call = (path, method, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
    await call('/engines/zonos3', 'PUT', { dir: engine.dir });
    const up = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'voice.wav' }, body: wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]) })).json();
    await until(async () => (await f.state()).jobs.every(j => j.state !== 'running'));
    const sample = await call(`/library/${up.id}/samples`, 'POST', { start: 1, end: 7 });
    const profile = await call('/profiles', 'POST', { name: 'Jerome', language: 'en' });
    const version = await call(`/profiles/${profile.id}/versions`, 'POST', { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent: { confirmed: true, statement: 'My own voice.' } });
    await call(`/versions/${version.id}/approve`, 'POST', { override: true, reason: 'Approved for the browser test.' });
    const s = await sequenceControlFixture(f, { fullFrame: true, distinct: true, audio: true, shotLengths: [4, 3, 3, 2], duration: 12 });
    const lines = async () => (await f.get(s.scope)).body.audio.filter(a => a.kind === 'narration');
    assert.equal((await f.post(s.scope + '/voice', { sequenceId: (await lines())[0].id, voice: 'clone:' + version.id })).status, 200);
    const made = await f.post(s.scope + '/audio', { cloned: true });
    assert.equal(made.status, 202);
    await until(async () => (await lines()).every(l => l.pending?.overlong), 'the long lines were not made', 40000);
    const total = (await lines()).length;

    const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    t.after(() => chrome.close());
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.setDefaultTimeout(30000);
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(f.url() + '/#project=' + s.id, { waitUntil: 'domcontentloaded' });
    const panel = page.getByRole('region', { name: 'Automatic sequence production' });
    await page.locator('[data-scene-id="' + s.sceneId + '"]').click();
    await page.locator('[data-shot-id="' + s.shot.id + '"]').click();
    await panel.getByRole('button', { name: 'Scene Editor', exact: true }).click();
    await panel.getByRole('tab', { name: 'Audio & Effects', exact: true }).click();
    const card = panel.locator('.cloned-card');
    const all = card.getByRole('button', { name: `Approve all ${total}`, exact: true });
    await all.click();
    const ask = page.getByRole('dialog');
    await ask.getByText(`${total} of them run longer than their time`, { exact: false }).waitFor();
    assert.ok((await lines()).every(l => !l.hasAudio && l.pending), 'nothing is approved before confirming');
    await ask.getByRole('button', { name: `Approve all ${total}`, exact: true }).click();
    await until(async () => (await lines()).every(l => l.hasAudio && !l.pending), 'the lines were not all approved', 40000);
    await card.locator('.cloned-review').waitFor({ state: 'detached' });

    // Every line says which scene and shot it belongs to, and the panel fits the screen.
    const label = panel.locator('.audio-cue .cue-where').first();
    await label.waitFor();
    assert.equal(await label.innerText(), 'Scene 1 · Shot 1');
    assert.deepEqual(await panel.locator('.audio-cue').first().evaluate(root => [root, ...root.querySelectorAll('*')].filter(e => e.getClientRects().length && !e.closest('details:not([open]) > :not(summary)') && e.getBoundingClientRect().right > root.getBoundingClientRect().right + 1).slice(0, 4).map(e => e.tagName + '.' + e.className)), []);

    // Regenerate asks first, then makes new takes to review while the approved ones keep playing.
    const playing = (await lines()).map(l => l.assetId);
    await engine.force('seconds:1');
    await card.getByRole('button', { name: 'Regenerate this scene' }).click();
    const again = page.getByRole('dialog');
    await again.getByText('keep playing until you approve', { exact: false }).waitFor();
    assert.ok((await lines()).every(l => !l.pending), 'nothing is made before confirming');
    await again.getByRole('button', { name: 'Regenerate', exact: true }).click();
    await until(async () => (await lines()).every(l => l.pending), 'the lines were not made again', 40000);
    assert.deepEqual((await lines()).map(l => l.assetId), playing);
    await card.locator('.cloned-review .cue-where').first().waitFor();
    assert.deepEqual(errors, []);
  });

for (const [width, height] of [[1280, 900], [390, 844], [320, 700]])
  test(`narration is grouped into scene and shot toggles at ${width}px`, async t => {
    const f = await app(t, { creativeAdapters: {}, recognizer });
    const s = await sequenceControlFixture(f, { fullFrame: true, distinct: true, audio: true, shotLengths: [4, 3, 3, 2], duration: 12 });
    const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    t.after(() => chrome.close());
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.setDefaultTimeout(30000);
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(f.url() + '/#project=' + s.id, { waitUntil: 'domcontentloaded' });
    const panel = page.getByRole('region', { name: 'Automatic sequence production' });
    await page.locator('[data-scene-id="' + s.sceneId + '"]').click();
    await panel.getByRole('button', { name: 'Scene Editor', exact: true }).click();
    await panel.getByRole('tab', { name: 'Audio & Effects', exact: true }).click();
    const group = panel.getByRole('group', { name: 'Narration', exact: true });
    const scene = group.locator('details.cue-scene'), shots = group.locator('details.cue-shot');
    await shots.nth(3).waitFor({ state: 'attached' });
    assert.equal(await scene.count(), 1);
    assert.match(await scene.locator(':scope > summary').innerText(), /Scene 1\s+.*4 shots/);
    assert.deepEqual(await shots.evaluateAll(list => list.map(d => d.open)), [true, false, false, false], 'only the first shot starts open');
    assert.match(await shots.nth(1).locator(':scope > summary').innerText(), /Shot 2\s+.*Not prepared/is);
    const second = shots.nth(1).locator('.audio-cue');
    assert.equal(await second.isVisible(), false);
    await shots.nth(1).locator(':scope > summary').click();
    await second.waitFor();
    await scene.locator(':scope > summary').click();
    assert.equal(await second.isVisible(), false, 'closing the scene hides its shots');
    // Picking a line on the cue timeline opens whatever it is folded inside.
    await panel.locator('.audio-timing > summary').click();
    await panel.locator('.audio-timing .v2-audio-lane').first().locator('.v2-timeline-clip').nth(2).click();
    await shots.nth(2).locator('.audio-cue').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width + 1 || width === 320, `the page overflows at ${width}px`);
    assert.deepEqual(errors, []);
  });
