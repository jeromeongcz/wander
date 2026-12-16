// A different voice for one shot, and moving a video to a newer version of its narrator's voice. At three widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { app, until } from './helpers/app-fixtures.mjs';
import { sequenceControlFixture } from './helpers/sequence-control-fixture.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };

for (const [width, height] of [[1280, 900], [390, 844], [320, 700]])
  test(`a shot gets its own voice and the narrator is upgraded at ${width}px`, async t => {
    const f = await app(t, { creativeAdapters: {}, recognizer });
    const call = (path, method, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
    let take = 0;
    const voice = async (name, profileId = null) => {
      take++;
      const up = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': `v${take}.wav` }, body: wavOf([['quiet', 1], ['tone', 7 + take / 10], ['quiet', 1]]) })).json();
      await until(async () => (await f.state()).jobs.every(j => j.state !== 'running'));
      const sample = await call(`/library/${up.id}/samples`, 'POST', { start: 1, end: 7 });
      const id = profileId ?? (await call('/profiles', 'POST', { name, language: 'en' })).id;
      const version = await call(`/profiles/${id}/versions`, 'POST', { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent: { confirmed: true, statement: 'My own voice.' } });
      await call(`/versions/${version.id}/approve`, 'POST', { override: true, reason: 'Approved for the browser test.' });
      return { profileId: id, key: 'clone:' + version.id };
    };
    const narrator = await voice('Jerome'), ana = await voice('Ana');
    const s = await sequenceControlFixture(f, { fullFrame: true, distinct: true, audio: true, shotLengths: [4, 3, 3, 2], duration: 12 });
    const lines = async () => (await f.get(s.scope)).body.audio.filter(a => a.kind === 'narration');
    assert.equal((await f.post(s.scope + '/voice', { sequenceId: (await lines())[0].id, voice: narrator.key })).status, 200);

    const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    t.after(() => chrome.close());
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.setDefaultTimeout(30000);
    page.on('pageerror', e => errors.push(e.message));
    const fits = async locator => assert.deepEqual(await locator.evaluate(root => [root, ...root.querySelectorAll('*')].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).slice(0, 4).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right))), []);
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
    const line = () => audio.locator('.line-voice').first();
    await line().getByText('Voice: Jerome (the narrator)').click();
    await line().getByLabel('Use a different voice for').selectOption('shot');
    await line().locator('select').nth(1).selectOption(ana.key);
    await fits(line());
    await line().getByRole('button', { name: 'Use this voice' }).click();
    await line().getByText('Voice: Ana (set for this shot)').waitFor();
    for (const l of await lines()) assert.equal(l.voice, l.shotId === s.shot.id ? ana.key : narrator.key);
    assert.equal(await audio.locator('.narrator-card select').first().inputValue(), narrator.key, 'the narrator picker still shows the narrator');

    await line().getByRole('button', { name: 'Remove the voice set for this shot' }).click();
    await line().getByText('Voice: Jerome (the narrator)').waitFor();
    assert.ok((await lines()).every(l => l.voice === narrator.key));
    assert.equal(await audio.locator('.cloned-upgrade').count(), 0);

    const newer = await voice('Jerome', narrator.profileId);
    audio = await openAudio();
    const offer = audio.getByRole('group', { name: 'Newer version of Jerome' });
    await offer.getByText('Approved narration will not change', { exact: false }).waitFor();
    assert.equal(await offer.locator('audio').count(), 2);
    await fits(offer);
    assert.ok((await lines()).every(l => l.voice === narrator.key), 'nothing moves until Upgrade is pressed');
    await offer.getByRole('button', { name: 'Upgrade Voice Version' }).click();
    await offer.waitFor({ state: 'detached' });
    assert.ok((await lines()).every(l => l.voice === newer.key));
    assert.deepEqual(errors, []);
  });
