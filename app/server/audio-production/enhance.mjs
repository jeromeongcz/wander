import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { cleanEnvironment } from '../platform.mjs';
import { createGlobalJobs } from './jobs.mjs';
import { LibraryError } from './library.mjs';

const ffmpeg = () => process.env.HYPERFRAMES_FFMPEG_PATH || 'ffmpeg';
const TARGET = { I: -16, TP: -1.5, LRA: 11 };
const LEVEL = `I=${TARGET.I}:TP=${TARGET.TP}:LRA=${TARGET.LRA}`;
const LEVEL_STEP = `Bring the level to ${TARGET.I} LUFS, a normal speech level, with peaks kept under ${TARGET.TP} dB`;
const RUMBLE = ['highpass=f=70', 'Remove rumble below 70 Hz'];
/** What each preset does. Nothing here removes noise, changes the voice or hides that speech is synthetic. */
export const PRESETS = {
  loudness: { label: 'Level only', filter: '', steps: [LEVEL_STEP] },
  clean: { label: 'Remove rumble and level', filter: RUMBLE[0], steps: [RUMBLE[1], LEVEL_STEP] },
  smooth: { label: 'Remove rumble, even out and level', filter: `${RUMBLE[0]},acompressor=threshold=0.089:ratio=2.5:attack=20:release=250`, steps: [RUMBLE[1], 'Gently even out loud and quiet words (2.5:1 above −21 dB)', LEVEL_STEP] },
};

export function run(args, signal) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpeg(), ['-nostdin', '-hide_banner', '-v', 'info', ...args], { env: cleanEnvironment(), windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'], signal });
    let log = '';
    child.stderr.on('data', d => { log = (log + d).slice(-20000); });
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve(log) : reject(Object.assign(new Error('The audio could not be processed.'), { log })));
  });
}
/** The loudness figures ffmpeg prints as a JSON block at the end of a measuring run. */
export function figures(log) {
  const json = /\{[^{}]*"input_i"[^{}]*\}/.exec(log);
  if (!json) throw new Error('The loudness of this audio could not be measured.');
  const v = JSON.parse(json[0]);
  const num = x => Number.isFinite(Number(x)) ? Math.round(Number(x) * 10) / 10 : null;
  return { raw: v, lufs: num(v.input_i), truePeak: num(v.input_tp) };
}

/** Make a processed copy of a library file next to it. The original is never changed, and the copy keeps saying where it came from. */
export function createEnhancer({ library, media, publish = () => {}, store }) {
  const jobs = createGlobalJobs({ store, publish });
  const fail = (status, message) => { throw new LibraryError(status, message); };
  const active = new Map();

  function enhance(id, { preset } = {}) {
    const recipe = typeof preset === 'string' && Object.hasOwn(PRESETS, preset) ? PRESETS[preset] : fail(400, 'Choose Level only, Remove rumble and level, or Remove rumble, even out and level.');
    const source = library.entry(id);
    if (source.kind !== 'audio' || source.status !== 'ready') fail(400, 'Only a finished audio file can be enhanced.');
    if (source.role === 'enhanced') fail(409, 'This is already an enhanced copy. Enhance the original instead, so the copies never pile up.');
    if (active.has(id)) fail(409, 'This file is already being enhanced.');
    if (store.get('SELECT 1 FROM audio_enhancements e JOIN audio_library l ON l.id=e.id WHERE e.source_id=? AND e.preset=?', id, preset)) fail(409, `This file already has a “${recipe.label}” copy.`);
    const jobId = jobs.startJob('Enhancing audio', 'Measuring the original', 6);
    const controller = new AbortController(), outputId = randomUUID(), output = join(media, outputId), input = library.file(id).path;
    active.set(id, controller);
    void (async () => {
      try {
        const before = figures(await run(['-i', input, '-af', `loudnorm=${LEVEL}:print_format=json`, '-f', 'null', '-'], controller.signal));
        jobs.stageJob(jobId, 'Measuring the effect', 1);
        const chain = recipe.filter ? `${recipe.filter},` : '';
        const trial = figures(await run(['-i', input, '-af', `${chain}loudnorm=${LEVEL}:print_format=json`, '-f', 'null', '-'], controller.signal)).raw;
        jobs.stageJob(jobId, 'Processing', 2);
        const apply = `${chain}loudnorm=${LEVEL}:measured_I=${trial.input_i}:measured_TP=${trial.input_tp}:measured_LRA=${trial.input_lra}:measured_thresh=${trial.input_thresh}:offset=${trial.target_offset}:linear=true`;
        await run(['-i', input, '-af', apply, '-ar', String(source.sampleRate || 44100), '-ac', String(source.channels || 1), '-c:a', 'pcm_s16le', '-f', 'wav', '-y', output], controller.signal);
        jobs.stageJob(jobId, 'Checking the result', 3);
        const after = figures(await run(['-i', output, '-af', `loudnorm=${LEVEL}:print_format=json`, '-f', 'null', '-'], controller.signal));
        jobs.stageJob(jobId, 'Saving the copy', 4);
        await library.addEnhanced(outputId, { sourceId: id, name: `${source.name.replace(/\.[^.]+$/, '')} (${recipe.label.toLowerCase()}).wav`, preset, steps: recipe.steps,
          before: { lufs: before.lufs, truePeak: before.truePeak }, after: { lufs: after.lufs, truePeak: after.truePeak } });
        jobs.endJob(jobId, 'completed', 'Finished', null, 6);
      } catch (error) {
        await rm(output, { force: true });
        if (controller.signal.aborted) jobs.endJob(jobId, 'cancelled', 'Cancelled', null);
        else jobs.endJob(jobId, 'failed', 'Enhancing failed', String(error.message ?? 'The audio could not be processed.').slice(0, 300));
      } finally { active.delete(id); publish(); }
    })();
    return { jobId };
  }
  function cancel(id) {
    const controller = active.get(id) ?? fail(409, 'This file is not being enhanced.');
    controller.abort(); return { cancelling: true };
  }
  return { enhance, cancel, close: async () => { for (const c of active.values()) c.abort(); while (active.size) await new Promise(r => setTimeout(r, 20)); } };
}
