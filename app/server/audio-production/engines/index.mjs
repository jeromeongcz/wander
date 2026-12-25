import { randomUUID } from 'node:crypto';
import { readFile, rm, stat } from 'node:fs/promises';
import { probe } from '../../export/native.mjs';
import { join, basename } from 'node:path';
import { createGlobalJobs } from '../jobs.mjs';
import { createVoxCpm2, VOX_REVISION } from './voxcpm2.mjs';
import { createZonos3, EngineError } from './zonos3.mjs';
import {modelRemovalPlan,removeManagedModels} from './zonos3-removal.mjs';
import { MODEL_FILES, createZonos3Installer } from './zonos3-install.mjs';
import { sequenceVoiceBudget } from './sequence-voice-budget.mjs';

export const CHECK_PHRASE = 'This is a short test of the voice engine, speaking in the reference voice.';
/** The sentences a voice is tested with by default: plain, numbers and a name, a question, and a longer one with a pause. */
export const TEST_SCRIPT = [
  'The tide came in slowly, and the village woke to the sound of gulls.',
  'Please call me at half past six, and bring the green folder.',
  'Where did the old lighthouse keeper go when the storm was over?',
  'It was the best summer of my life, and nobody wanted it to end.',
  'In the morning, we walked down to the harbour, bought warm bread from the baker, and sat on the wall to watch the boats come in.',
];
const MAX_SENTENCES = 6, MAX_LENGTH = 400;

/** Optional local voice engines and the jobs that run them. One engine job at a time, under the machine's heavy-job lock. */
export function createVoiceEngines({ store, library, profiles, media, lock, resourceManager = null, revokedReference = () => false, publish = () => {}, env = process.env, platform = process.platform, arch = process.arch, readMachine, pollMs, timeoutMs, spawnFn, searchRoots = [], home, installer: installerOptions = {} }) {
  store.exec('CREATE TABLE IF NOT EXISTS audio_production_settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  const settings = {
    get: key => { const row = store.get('SELECT value FROM audio_production_settings WHERE key=?', key); try { return row ? JSON.parse(row.value) : null; } catch { return null; } },
    set: (key, value) => value === null ? store.run('DELETE FROM audio_production_settings WHERE key=?', key)
      : store.run('INSERT INTO audio_production_settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, JSON.stringify(value)),
  };
  const zonos3 = createZonos3({ settings, env, platform, arch, readMachine, pollMs, timeoutMs, spawnFn, searchRoots,
    ...(installerOptions.files ? { expected: Object.fromEntries(Object.entries(installerOptions.files).map(([name, f]) => [name, f.size])) } : {}) });
  const vox = createVoxCpm2({ home, env, platform, arch });
  const installer = home ? createZonos3Installer({ home, env, ...installerOptions }) : null;
  let installing = null;
  const jobs = createGlobalJobs({ store, publish });
  let active = null;
  const fail = (status, message) => { throw new EngineError(status, message); };

  /**
   * Speak sentences in the voice of a reference clip, as one tracked job in one worker process. Every finished sentence is kept as a library clip
   * labelled generated, with everything that made it, even if a later sentence fails.
   */
  async function speak({ referenceId, sentences, jobName, engine = 'zonos3-mini', versionId = null, batchId = null, seed = 23, onFinished, names = [], onClip, finish, onSettled, references = [], language = 'en', provenance = [] }) {
    if (!['zonos3-mini', 'voxcpm2'].includes(engine)) fail(409, 'Unsupported local voice engine.');
    const backend = engine === 'voxcpm2' ? vox : zonos3;
    const state = await backend.status();
    if (state.state !== 'ready') fail(409, state.detail);
    const reference = library.entry(referenceId);
    if (reference.kind !== 'audio' || reference.status !== 'ready' || reference.role === 'generated' || reference.role === 'trimmed' && reference.synthetic) fail(400, 'Choose a reference sample or a recording, not a generated clip.');
    if (active) fail(409, 'A voice engine job is already running.');
    const owner = randomUUID();
    const lease = resourceManager?.acquire('voice-inference', owner) ?? { acquired: lock.acquire('voice-engine', owner) };
    if (!lease.acquired) fail(409, 'Wait for the active media job to finish.');
    const count = sentences.length, one = count === 1;
    const jobId = jobs.startJob(jobName, 'Loading voice engine', count + 3 + (finish ? 1 : 0));
    const controller = new AbortController(), beat = setInterval(() => resourceManager ? resourceManager.heartbeat(owner) : lock.beat(owner), 10_000);
    const items = sentences.map((text, i) => ({ text, language, seed, maxTokens: Math.min(1500, Math.max(120, Math.ceil(text.length * 2.2))), out: join(media, randomUUID()),
      referenceId: references[i] ?? referenceId, ref: references[i] ? library.file(references[i]).path : undefined }));
    active = { controller, jobId, name: jobName, versionIds: [versionId, ...provenance.map(p => p?.voiceVersionId)].filter(Boolean), referenceIds: [referenceId, ...references].filter(Boolean) };
    void (async () => {
      const shared = {}, perItem = [], doneBy = new Map(), skipped = [];
      let failure = null;
      try {
        await backend.synthesize({ ref: library.file(referenceId).path, signal: controller.signal, items,
          onEvent: event => {
            const { event: kind, out, ...fields } = event;
            if (kind === 'done' || kind === 'failed') {
              if (kind === 'failed') skipped.push({ out, error: fields.error }); else { perItem.push(fields); doneBy.set(out, fields); }
              const finished = perItem.length + skipped.length;
              jobs.stageJob(jobId, finished < count ? (one ? 'Speaking' : `Speaking sentence ${finished + 1} of ${count}`) : 'Saving the clips', 2 + finished);
            } else {
              Object.assign(shared, fields);
              if (kind === 'loaded') jobs.stageJob(jobId, 'Reading the reference voice', 1);
              else if (kind === 'ref_embedding' && perItem.length === 0) jobs.stageJob(jobId, one ? 'Speaking' : `Speaking sentence 1 of ${count}`, 2);
            }
          } });
      } catch (error) { failure = error; }
      // Whatever the worker finished is kept, whether or not the whole job did.
      let kept = 0;
      for (const [index, item] of items.entries()) {
        if (!(await stat(item.out).then(s => s.size > 44, () => false))) { await rm(item.out, { force: true }); await rm(item.out + '.part', { force: true }); continue; }
        try {
          const clipId = basename(item.out);
          await library.addGenerated(clipId, { referenceId: item.referenceId, generation: { engine, engineVersion: state.version ?? null, text: item.text, language, seed: item.seed,
            versionId, batchId, name: names[index], settings: provenance[index], metrics: { ...shared, ...(doneBy.get(item.out) ?? {}) } } });
          kept++; await onClip?.(index, clipId);
        } catch (error) { failure ??= error; await rm(item.out, { force: true }); }
      }
      if (!failure && skipped.length) {
        const labels = skipped.map(x => names[items.findIndex(i => i.out === x.out)] ?? 'a sentence').join('; ');
        failure = new EngineError(502, `${skipped.length === 1 ? 'One sentence' : skipped.length + ' sentences'} could not be spoken (${labels}): ${skipped[0].error}. The rest were kept; press Narrate this on the missing ones.`);
      }
      if (!failure && kept < count) failure = new EngineError(502, 'The voice engine did not finish every sentence.');
      if (!failure && finish) {
        jobs.stageJob(jobId, 'Joining the narration', count + 3);
        try { await finish(); } catch (error) { failure = error; }
      }
      try {
        if (!failure) { onFinished?.(); jobs.endJob(jobId, 'completed', 'Finished', null, count + 3 + (finish ? 1 : 0)); }
        else if (failure.cancelled) jobs.endJob(jobId, 'cancelled', 'Cancelled', null);
        else jobs.endJob(jobId, 'failed', 'Test failed', `${count > 1 ? `Only ${kept} of ${count} sentences were finished. ` : ''}${String(failure.message ?? 'The test failed.')}`.slice(0, 400));
      } finally { clearInterval(beat); resourceManager ? resourceManager.release(owner) : lock.release(owner); active = null; onSettled?.(); publish(); }
    })();
    return { jobId };
  }

  /**
   * Speak the lines of a video in approved voice versions, in one worker process. The caller owns the job and the heavy-job lock.
   * Each finished line is handed to onLine as it is ready, so a cancelled or failed run keeps what was already spoken.
   */
  async function speakLines({ lines, signal, onLine, onProgress = () => {} }) {
    if (active) fail(409, 'A voice engine job is already running.');
    const voices = lines.map(line => profiles.forGeneration(line.versionId));
    const engine = voices[0]?.engine;
    if (!['zonos3-mini', 'voxcpm2'].includes(engine) || voices.some(v => v.engine !== engine)) fail(409, 'Use one local engine per voice batch.');
    if (engine === 'voxcpm2' && voices.some(v => v.modelVersion !== VOX_REVISION)) fail(409, 'This voice requires a different VoxCPM2 model revision.');
    const backend = engine === 'voxcpm2' ? vox : zonos3;
    const controller = new AbortController(), stop = () => controller.abort();
    if (signal?.aborted) stop(); else signal?.addEventListener('abort', stop, { once: true });
    const items = lines.map((line, i) => ({ text: line.text, language: line.language ?? 'en', seed: 23, maxTokens: Math.min(1500, Math.max(120, Math.ceil(line.text.length * 2.2))),
      out: join(media, randomUUID()), ref: library.file(voices[i].sourceAssetIds[0]).path }));
    active = { controller, jobId: null, name: 'Narrating a video', versionIds: [...new Set(lines.map(l => l.versionId))], referenceIds: [...new Set(voices.map(v => v.sourceAssetIds[0]))] };
    const handed = new Set();
    let chain = Promise.resolve();
    const hand = index => {
      if (index < 0 || handed.has(index)) return;
      handed.add(index);
      chain = chain.then(async () => {
        const item = items[index];
        if (!(await stat(item.out).then(s => s.size > 44, () => false))) return;
        const info = await probe(item.out), duration = Number(info.format?.duration);
        if (!Number.isFinite(duration) || duration <= 0) throw new EngineError(422, 'The generated line has no readable audio.');
        await onLine(index, { bytes: await readFile(item.out), duration, phones: [], visemes: [], engine: engine === 'voxcpm2' ? 'VoxCPM2' : 'ZONOS3-Mini',
          provenance: { voiceVersionId: lines[index].versionId, voiceName: voices[index].profileName, voiceVersion: voices[index].version, referenceId: voices[index].sourceAssetIds[0], engine, language: items[index].language } });
      });
      chain.catch(() => {});
    };
    try {
      let failure = null;
      try {
        const timeoutMs = sequenceVoiceBudget(engine, lines);
        await backend.synthesize({ ref: items[0].ref, items, signal: controller.signal, timeoutMs,
          onEvent: event => {
            if (event.event === 'loaded') onProgress({ stage: 'Reading the reference voice', engine });
            const index = items.findIndex(i => i.out === event.out);
            if (event.event === 'speaking' && index >= 0) onProgress({ stage: 'Speaking line ' + (index + 1) + ' of ' + items.length, engine });
            if (event.event === 'done') hand(items.findIndex(i => i.out === event.out));
          } });
      } catch (error) {
        failure = /because it took longer than the time limit/.test(error.message ?? '')
          ? new EngineError(507, (engine === 'voxcpm2' ? 'VoxCPM2' : 'ZONOS3-Mini') + ' exceeded its ' + Math.round(sequenceVoiceBudget(engine, lines) / 60_000) + '-minute generation budget. Completed takes were preserved. Try a shorter line or generate it separately.')
          : error;
      }
      items.forEach((_, index) => hand(index));
      try { await chain; } catch (error) { failure ??= error; }
      if (failure) throw failure;
    } finally {
      signal?.removeEventListener('abort', stop);
      for (const item of items) { await rm(item.out, { force: true }); await rm(item.out + '.part', { force: true }); }
      active = null;
    }
  }

  const phrase = (value, label = 'Write the sentence to speak.') => {
    const clean = typeof value === 'string' ? value.trim() : '';
    if (!clean) fail(400, label);
    if (clean.length > MAX_LENGTH) fail(400, `Use ${MAX_LENGTH} characters or fewer for each sentence.`);
    return clean;
  };

  /** Speak one short phrase in the voice of a reference. A quick check that the engine works at all. */
  async function check({ referenceId, text } = {}) {
    if (typeof referenceId !== 'string') fail(400, 'Choose a reference sample.');
    if (revokedReference(referenceId)) fail(409, 'This sample belongs to a voice whose permission was revoked.');
    const sentence = text === undefined ? CHECK_PHRASE : phrase(text);
    return speak({ referenceId, sentences: [sentence], jobName: 'Testing voice engine' });
  }

  /** Test one voice version: speak several sentences in its reference voice, so a person can listen, rate and decide. */
  async function testVersion(versionId, { sentences, seed } = {}, onSpoken) {
    const found = profiles.forTest(versionId);
    const list = sentences === undefined ? TEST_SCRIPT : Array.isArray(sentences) ? sentences : fail(400, 'Send the sentences as a list.');
    if (list.length < 1 || list.length > MAX_SENTENCES) fail(400, `Test with 1 to ${MAX_SENTENCES} sentences.`);
    const clean = list.map(s => phrase(s));
    if (seed !== undefined && (!Number.isInteger(seed) || seed < 0 || seed > 2 ** 31 - 1)) fail(400, 'The seed must be a whole number.');
    if (!['zonos3-mini', 'voxcpm2'].includes(found.engine)) fail(409, 'This voice uses another engine.');
    if (found.engine === 'voxcpm2' && found.modelVersion !== VOX_REVISION) fail(409, 'This voice requires a different VoxCPM2 model revision.');
    const referenceId = found.sourceAssetIds[0];
    if (!referenceId) fail(409, 'Add a reference sample to this voice before testing it.');
    const batchId = randomUUID();
    const started = await speak({ referenceId, sentences: clean, engine: found.engine, jobName: 'Testing voice', versionId, batchId, seed: seed ?? 23, onFinished: () => { profiles.markTested(versionId); onSpoken?.(batchId); } });
    return { ...started, batchId };
  }

  function cancel() {
    if (!active) fail(409, 'No voice engine job is running.');
    active.controller.abort(); return { cancelling: true };
  }
  let voxInstall = null;
  async function installVox({ confirm } = {}) {
    if (confirm !== true) fail(400, 'Confirm the VoxCPM2 download first.');
    if (voxInstall || active || installing) fail(409, 'Wait for the active voice job to finish.');
    const owner = randomUUID(), lease = resourceManager?.acquire('model-installation', owner) ?? { acquired: lock.acquire('voice-engine-download', owner) };
    if (!lease.acquired) fail(409, 'Wait for the active media job to finish.');
    const controller = new AbortController();
    voxInstall = { controller };
    const jobId = jobs.startJob('Installing VoxCPM2', 'Preparing', 100);
    const beat = setInterval(() => resourceManager ? resourceManager.heartbeat(owner) : lock.beat(owner), 10_000);
    void (async () => {
      try {
        await vox.install({ signal: controller.signal, stage: (stage, percent) => jobs.stageJob(jobId, stage, percent) });
        jobs.endJob(jobId, 'completed', 'VoxCPM2 installed', null, 100);
      } catch (error) {
        jobs.endJob(jobId, controller.signal.aborted ? 'cancelled' : 'failed', 'Installation stopped', String(error.message).slice(0, 300));
      } finally {
        clearInterval(beat); resourceManager ? resourceManager.release(owner) : lock.release(owner);
        voxInstall = null; publish();
      }
    })();
    return { jobId };
  }
  function cancelVoxInstall() {
    if (!voxInstall) fail(409, 'No VoxCPM2 installation is running.');
    voxInstall.controller.abort(); return { cancelling: true };
  }
  async function statusAll() {
    const status = await zonos3.status();
    let removal={available:false,reason:'Only model files with a matching WanderHub installation receipt can be deleted. External or older installations can be disconnected.'};
    if(home)try{const p=await modelRemovalPlan(home,installerOptions.files??MODEL_FILES,{verify:false});removal={available:true,reason:null,bytes:p.bytes};}catch{}
    status.removal=removal;
    const voxStatus = await vox.status();
    if (!installer || status.state !== 'setup') return [status, voxStatus];
    const { available, reason, dir, size } = await installer.availability();
    return [{ ...status, download: { available, reason, dir, size, running: !!installing } }, voxStatus];
  }

  /** Download the engine into the app's own folder, as one tracked job under the heavy-job lock. Only ever with an explicit confirmation. */
  async function install({ confirm } = {}) {
    if (confirm !== true) fail(400, 'Confirm the download first. It is about 2.5 GB.');
    if (!installer || platform !== 'darwin' || arch !== 'arm64') fail(409, 'The voice engine can only be downloaded on a Mac with Apple silicon.');
    if (installing || active || voxInstall) fail(409, installing ? 'The voice engine is already downloading.' : 'Wait for the voice job to finish first.');
    const controller = new AbortController();
    installing = { controller };
    let ready;
    try { ready = await installer.availability(); } catch (error) { installing = null; throw error; }
    if (!ready.available) { installing = null; fail(409, ready.reason); }
    const owner = randomUUID();
    const lease = resourceManager?.acquire('model-installation', owner) ?? { acquired: lock.acquire('voice-engine-download', owner) };
    if (!lease.acquired) { installing = null; fail(409, 'Wait for the active media job to finish.'); }
    const beat = setInterval(() => resourceManager ? resourceManager.heartbeat(owner) : lock.beat(owner), 10_000);
    const jobId = jobs.startJob('Downloading voice engine', 'Preparing', 100);
    void (async () => {
      try {
        const dir = await installer.install({ signal: controller.signal, stage: (text, percent) => jobs.stageJob(jobId, text, percent) });
        const result = await zonos3.setDir(dir);
        if (result.state !== 'ready') throw new Error(result.detail);
        jobs.endJob(jobId, 'completed', 'Finished', null, 100);
      } catch (error) {
        if (controller.signal.aborted) jobs.endJob(jobId, 'cancelled', 'Cancelled', null);
        else jobs.endJob(jobId, 'failed', 'Download failed', String(error.message ?? 'The download did not finish.').slice(0, 300));
      } finally { clearInterval(beat); resourceManager ? resourceManager.release(owner) : lock.release(owner); installing = null; publish(); }
    })();
    return { jobId };
  }
  async function removalPlan(){
    if(!home||platform!=='darwin'||arch!=='arm64')fail(409,'Managed Zonos model deletion requires its supported local host.');
    if(active||installing)fail(409,'Wait for the active voice or installation job to finish.');
    return modelRemovalPlan(home,installerOptions.files??MODEL_FILES);
  }
  async function removeModels({confirm,planId}={}){
    if(confirm!==true)fail(400,'Confirm deletion of the installed model files.');
    await removalPlan();
    const owner=randomUUID(),lease=resourceManager?.acquire('model-removal',owner)??{acquired:lock.acquire('voice-engine-removal',owner)};
    if(!lease.acquired)fail(409,'Wait for active media work before deleting model files.');
    const jobId=jobs.startJob('Deleting Zonos model files','Verifying installed files',1);
    try{const result=await removeManagedModels(home,installerOptions.files??MODEL_FILES,planId);jobs.endJob(jobId,'completed','Model files deleted',null,1);publish();return {...result,jobId};}
    catch(error){jobs.endJob(jobId,'failed','Deletion failed',String(error.message).slice(0,300));throw error;}
    finally{resourceManager?resourceManager.release(owner):lock.release(owner);}
  }
  function cancelInstall() {
    if (!installing) fail(409, 'No download is running.');
    installing.controller.abort(); return { cancelling: true };
  }

  return { vox, installVox, cancelVoxInstall, speakLines, cloneScript: TEST_SCRIPT.slice(0, 3), zonos3, resourceManager, speak, statusAll, check, testVersion, cancel, install, cancelInstall, removalPlan, removeModels, busy: () => !!active,
    running: () => active ? { name: active.name, versionIds: active.versionIds, referenceIds: active.referenceIds } : null,
    async close() { active?.controller.abort(); installing?.controller.abort(); voxInstall?.controller.abort(); while (active || installing || voxInstall) await new Promise(r => setTimeout(r, 20)); } };
}
