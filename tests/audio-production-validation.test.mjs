import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from './helpers/app-fixtures.mjs';
import { createValidation } from '../app/server/audio-production/validation.mjs';

const FILTERS = ['loudnorm', 'highpass', 'acompressor', 'sidechaincompress', 'amix', 'afade', 'apad', 'asplit', 'aresample', 'aformat', 'concat', 'atrim', 'volume'];
const filterListing = (names, flags = '...') => ' T.. = Timeline support\n' + names.map(n => ` ${flags} ${n.padEnd(18)} A->A       Some filter`).join('\n');
const exec = ({ ffmpeg = true, ffprobe = true, filters = FILTERS, flags } = {}) => async (cmd, args) => {
  if (cmd.includes('ffprobe')) { if (!ffprobe) throw Object.assign(new Error('missing'), { code: 'ENOENT' }); return 'ffprobe version 7.1.1 Copyright'; }
  if (!ffmpeg) throw Object.assign(new Error('missing'), { code: 'ENOENT' });
  return args.includes('-filters') ? filterListing(filters, flags) : 'ffmpeg version 7.1.1 Copyright';
};
const make = (over = {}) => createValidation({
  store: { all: () => over.metrics ?? [], get: () => ({ n: 0 }) }, media: '/tmp',
  engines: { statusAll: async () => [over.engine ?? { state: 'ready', name: 'ZONOS3-Mini', detail: 'Ready.' }] },
  recognizer: { status: async () => ({ engine: { found: false }, model: { installed: false } }) },
  platform: over.platform ?? 'darwin', arch: over.arch ?? 'arm64', os: { release: () => '25.1.0', totalmem: () => 16 * 1024 ** 3, cpus: () => new Array(8).fill({}), freemem: () => 4 * 1024 ** 3 },
  freeDisk: async () => over.disk ?? 200 * 1024 ** 3, exec: exec(over.tools), now: () => 1_700_000_000_000,
});
const feature = (report, id) => report.features.find(f => f.id === id);

test('on the tested computer every feature works and the report says exactly what was tested', async () => {
  const r = await make().report();
  assert.equal(r.computer.platform, 'darwin'); assert.equal(r.computer.arch, 'arm64'); assert.equal(r.computer.memoryGb, 16);
  assert.equal(r.tools.find(t => t.id === 'ffmpeg').state, 'ready'); assert.match(r.tools.find(t => t.id === 'ffmpeg').detail, /7\.1\.1/);
  for (const id of ['upload', 'enhance', 'mix', 'narrate', 'video']) assert.equal(feature(r, id).state, 'works', id);
  assert.equal(r.verified.matchesThisComputer, true);
  assert.deepEqual(r.verified.notTested, ['Windows', 'Linux', 'Macs with an Intel processor']);
  assert.match(r.text, /Audio Production report/); assert.match(r.text, /macOS/);
});

test('the filter list is read in the older three-column and the newer two-column FFmpeg formats', async () => {
  for (const flags of ['...', '..', 'TS', 'T.C']) assert.equal(feature(await make({ tools: { flags } }).report(), 'mix').state, 'works', flags);
});

test('a computer without FFmpeg or a needed filter says which features are lost and why, and keeps the others', async () => {
  const none = await make({ tools: { ffmpeg: false, ffprobe: false } }).report();
  assert.equal(none.tools.find(t => t.id === 'ffmpeg').state, 'missing');
  assert.equal(feature(none, 'upload').state, 'unavailable');
  assert.match(feature(none, 'upload').detail, /FFmpeg/);
  const noDuck = await make({ tools: { filters: FILTERS.filter(f => f !== 'sidechaincompress') } }).report();
  assert.equal(feature(noDuck, 'mix').state, 'unavailable');
  assert.match(feature(noDuck, 'mix').detail, /sidechaincompress/);
  assert.equal(feature(noDuck, 'enhance').state, 'works', 'a missing mixing filter does not take enhancement with it');
});

test('Windows, Linux and Intel Macs are reported honestly: the engine is unavailable and nothing is claimed as tested', async () => {
  for (const [platform, arch] of [['win32', 'x64'], ['linux', 'x64'], ['darwin', 'x64']]) {
    const r = await make({ platform, arch, engine: { state: 'unsupported', name: 'ZONOS3-Mini', detail: 'ZONOS3-Mini runs through MLX, which needs a Mac with Apple silicon.' } }).report();
    assert.equal(r.verified.matchesThisComputer, false, platform + arch);
    assert.equal(feature(r, 'narrate').state, 'unavailable');
    assert.match(feature(r, 'narrate').detail, /Apple silicon/);
    assert.equal(feature(r, 'upload').state, 'works', 'the parts that only need FFmpeg are expected to work');
    assert.match(feature(r, 'upload').detail, /not been tested on this kind of computer/i);
  }
});

test('an engine that is not set up is a next step, not a failure, and measured speed comes from real clips only', async () => {
  const setup = await make({ engine: { state: 'setup', name: 'ZONOS3-Mini', detail: 'Choose the engine folder.' } }).report();
  assert.equal(feature(setup, 'narrate').state, 'needs-setup');
  assert.equal(setup.measured.engine, null, 'nothing is claimed before something was measured');
  const rows = [{ metrics: JSON.stringify({ load_s: 5, rtf: 0.2, mlx_peak_gb: 2.6, peak_rss_gb: 2.4 }) }, { metrics: JSON.stringify({ load_s: 5.2, rtf: 0.4, mlx_peak_gb: 2.7, peak_rss_gb: 2.5 }) }, { metrics: '{}' }, { metrics: 'not json' }];
  const measured = (await make({ metrics: rows }).report()).measured.engine;
  assert.deepEqual(measured, { clips: 2, loadSeconds: 5.1, realTimeFactor: 0.3, peakMemoryGb: 2.7 });
});

test('low disk space is flagged, and the report is plain text that can be shared', async () => {
  const r = await make({ disk: 2 * 1024 ** 3 }).report();
  assert.equal(r.computer.diskFreeGb, 2);
  assert.match(r.warnings.join(' '), /disk space/i);
  assert.match(r.text, /Free disk space: 2 GB/);
  assert.ok(!r.text.includes(process.env.HOME ?? '\u0000'), 'the report names no folders or user names');
});

test('the report is served by the app and needs no settings', async t => {
  const f = await app(t);
  const r = await f.get('/audio-production/validation');
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.body.features) && r.body.features.length >= 6);
  assert.equal(typeof r.body.text, 'string');
  assert.ok(['ready', 'missing'].includes(r.body.tools[0].state));
});
