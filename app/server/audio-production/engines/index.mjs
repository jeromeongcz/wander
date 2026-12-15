import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createGlobalJobs } from '../jobs.mjs';
import { createZonos3, EngineError } from './zonos3.mjs';

export const CHECK_PHRASE = 'This is a short test of the voice engine, speaking in the reference voice.';

/** Optional local voice engines and the jobs that run them. One engine job at a time, under the machine's heavy-job lock. */
export function createVoiceEngines({ store, library, media, lock, publish = () => {}, env = process.env, platform = process.platform, arch = process.arch, readMachine, pollMs, timeoutMs, spawnFn }) {
  store.exec('CREATE TABLE IF NOT EXISTS audio_production_settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  const settings = {
    get: key => { const row = store.get('SELECT value FROM audio_production_settings WHERE key=?', key); try { return row ? JSON.parse(row.value) : null; } catch { return null; } },
    set: (key, value) => value === null ? store.run('DELETE FROM audio_production_settings WHERE key=?', key)
      : store.run('INSERT INTO audio_production_settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, JSON.stringify(value)),
  };
  const zonos3 = createZonos3({ settings, env, platform, arch, readMachine, pollMs, timeoutMs, spawnFn });
  const jobs = createGlobalJobs({ store, publish });
  let active = null;
  const fail = (status, message) => { throw new EngineError(status, message); };

  /** Speak a short phrase in the voice of a reference sample and keep the clip, labelled as generated, with everything that made it. */
  async function check({ referenceId, text } = {}) {
    if (typeof referenceId !== 'string') fail(400, 'Choose a reference sample.');
    const phrase = text === undefined ? CHECK_PHRASE : typeof text === 'string' ? text.trim() : '';
    if (!phrase) fail(400, 'Write the sentence to speak.');
    if (phrase.length > 400) fail(400, 'Use 400 characters or fewer for a test.');
    const state = await zonos3.status();
    if (state.state !== 'ready') fail(409, state.detail);
    const reference = library.entry(referenceId);
    if (reference.kind !== 'audio' || reference.status !== 'ready' || reference.role === 'generated') fail(400, 'Choose a reference sample or a recording, not a generated clip.');
    if (active) fail(409, 'A voice engine job is already running.');
    const owner = randomUUID();
    if (!lock.acquire('voice-engine', owner)) fail(409, 'Wait for the active media job to finish.');
    const jobId = jobs.startJob('Testing voice engine', 'Loading voice engine', 4);
    const controller = new AbortController(), beat = setInterval(() => lock.beat(owner), 10_000), outId = randomUUID(), out = join(media, outId);
    active = { controller, jobId };
    void (async () => {
      try {
        const metrics = {};
        const events = await zonos3.synthesize({ ref: library.file(referenceId).path, signal: controller.signal,
          items: [{ text: phrase, language: 'en', seed: 23, maxTokens: Math.min(1500, Math.max(120, Math.ceil(phrase.length * 2.2))), out }],
          onEvent: event => {
            Object.assign(metrics, Object.fromEntries(Object.entries(event).filter(([key]) => key !== 'event' && key !== 'out')));
            if (event.event === 'loaded') jobs.stageJob(jobId, 'Reading the reference voice', 1);
            else if (event.event === 'ref_embedding') jobs.stageJob(jobId, 'Speaking', 2);
            else if (event.event === 'done') jobs.stageJob(jobId, 'Saving the clip', 3);
          } });
        if (!events.some(e => e.event === 'done')) fail(502, 'The voice engine finished without reporting a result.');
        await library.addGenerated(outId, { referenceId, generation: { engine: 'zonos3-mini', engineVersion: state.version ?? null, text: phrase, language: 'en', seed: 23, metrics } });
        jobs.endJob(jobId, 'completed', 'Finished', null, 4);
      } catch (error) {
        await rm(out, { force: true }); await rm(out + '.part', { force: true });
        const stopped = error.cancelled;
        jobs.endJob(jobId, stopped ? 'cancelled' : 'failed', stopped ? 'Cancelled' : 'Test failed', stopped ? null : String(error.message ?? 'The test failed.').slice(0, 300));
      } finally { clearInterval(beat); lock.release(owner); active = null; publish(); }
    })();
    return { jobId };
  }
  function cancel() {
    if (!active) fail(409, 'No voice engine job is running.');
    active.controller.abort(); return { cancelling: true };
  }
  return { zonos3, statusAll: async () => [await zonos3.status()], check, cancel, busy: () => !!active,
    async close() { active?.controller.abort(); while (active) await new Promise(r => setTimeout(r, 20)); } };
}
