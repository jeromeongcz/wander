// A voice shows what depends on it, refuses to be deleted while in use, and can have its permission revoked, at three widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { app } from './helpers/app-fixtures.mjs';
import { wavOf } from './helpers/synthetic-recording.mjs';

const recognizer = { status: async () => ({ engine: { found: false }, model: { installed: false }, languages: [], download: { state: 'idle' } }) };
const api = (f, path, method, body) => fetch(f.url() + '/api/audio-production' + path, { method, headers: { 'x-wanderer': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());

test('a voice shows what uses it and its permission can be revoked, at every width', async t => {
  const f = await app(t, { recognizer });
  const up = await (await fetch(f.url() + '/api/audio-production/library', { method: 'POST', headers: { 'x-wanderer': '1', 'content-type': 'audio/wav', 'x-file-name': 'voice.wav' }, body: wavOf([['quiet', 1], ['tone', 7], ['quiet', 1]]) })).json();
  await new Promise(r => setTimeout(r, 1500));
  const sample = await api(f, `/library/${up.id}/samples`, 'POST', { start: 1, end: 7 });
  const make = async name => {
    const profile = await api(f, '/profiles', 'POST', { name, language: 'en' });
    const version = await api(f, `/profiles/${profile.id}/versions`, 'POST', { engine: 'zonos3-mini', sourceAssetIds: [sample.id], consent: { confirmed: true, statement: 'My own voice.' } });
    await api(f, `/versions/${version.id}/approve`, 'POST', { override: true, reason: 'Approved for the browser test.' });
    return { profile, version };
  };
  const chrome = await chromium.launch({ executablePath: process.env.WANDERER_BROWSER, args: ['--no-sandbox'] });
  t.after(() => chrome.close());
  for (const [width, height] of [[1280, 900], [390, 844], [320, 700]]) {
    const name = `Jerome ${width}`, { version } = await make(name);
    await api(f, '/narrations', 'POST', { title: `Kapehan ${width}`, versionId: version.id, text: 'The tide came in.' });
    const page = await chrome.newPage({ viewport: { width, height } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(f.url() + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Audio Production' }).click();
    await page.getByRole('tab', { name: 'My Voices', exact: true }).click();
    await page.getByRole('button', { name: /^All voice settings/ }).click();
    const fits = async where => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${where} overflows at ${width}px`);
    const row = page.locator('.audio-profile-list > li').filter({ hasText: name });
    await row.getByRole('button', { name: 'View dependencies' }).click();
    const uses = row.getByRole('region', { name: `What uses ${name}` });
    await uses.getByText(`Kapehan ${width}`).waitFor();
    await fits('the dependency list');

    await row.getByRole('button', { name: 'Delete', exact: true }).click();
    await row.getByRole('button', { name: 'Confirm delete' }).click();
    await page.locator('.audio-profiles [role=alert]').filter({ hasText: `still used by “Kapehan ${width}”` }).waitFor();
    assert.equal(await row.count(), 1, 'the voice is still there');

    await row.getByRole('button', { name: 'Revoke permission…' }).click();
    const ask = row.getByRole('alertdialog');
    assert.match(await ask.innerText(), /can’t be undone/);
    await ask.getByRole('button', { name: 'Cancel' }).click();
    assert.equal(await row.locator('.pill[data-state=revoked]').count(), 0, 'cancelling revokes nothing');
    await row.getByRole('button', { name: 'Revoke permission…' }).click();
    await row.getByRole('alertdialog').getByRole('button', { name: 'Revoke permission' }).click();
    await row.locator('.pill[data-state=revoked]').waitFor();
    await row.getByText(/No new audio can be made with this voice/).waitFor();
    await fits('the revoked voice');
    assert.deepEqual(errors, []);
    await page.close();
  }
});
