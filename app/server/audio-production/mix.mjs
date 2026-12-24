import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createGlobalJobs } from './jobs.mjs';
import { LibraryError } from './library.mjs';
import { figures, run } from './enhance.mjs';

const TARGET = 'I=-16:TP=-1.5:LRA=11';
const MAX_SECONDS = 30 * 60;
const LIMITS = { musicDb: [-40, 0, -20], fadeIn: [0, 10, 1], fadeOut: [0, 10, 2], tail: [0, 5, 2] };

/** Mix a voice with a music bed the person supplied: the music sits under the voice, steps down while it speaks, loops to fit and fades out. */
export function createMixer({ library, media, publish = () => {}, store }) {
  const jobs = createGlobalJobs({ store, publish });
  const fail = (status, message) => { throw new LibraryError(status, message); };
  let active = null;

  function settingsOf(body) {
    const out = {};
    for (const [key, [low, high, fallback]] of Object.entries(LIMITS)) {
      const value = body[key] === undefined ? fallback : body[key];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) fail(400, `${{ musicDb: 'The music level', fadeIn: 'The fade in', fadeOut: 'The fade out', tail: 'The music tail' }[key]} must be a number from ${low} to ${high}.`);
      out[key] = value;
    }
    if (body.duck !== undefined && typeof body.duck !== 'boolean') fail(400, 'Lowering the music under the voice is on or off.');
    out.duck = body.duck ?? true;
    return out;
  }

  function mix(body = {}) {
    const { voiceId, musicId, rights } = body;
    if (!rights || rights.confirmed !== true || typeof rights.statement !== 'string' || rights.statement.trim().length < 10 || rights.statement.length > 500)
      fail(400, 'Confirm that you may use this music, with a statement of at least 10 characters. WanderHub cannot check it.');
    if (typeof voiceId !== 'string' || typeof musicId !== 'string') fail(400, 'Choose a voice recording and a music file.');
    if (voiceId === musicId) fail(400, 'The voice and the music must be different files.');
    const settings = settingsOf(body);
    const voice = library.entry(voiceId), music = library.entry(musicId);
    for (const [entry, what] of [[voice, 'voice recording'], [music, 'music file']]) if (entry.kind !== 'audio' || entry.status !== 'ready') fail(400, `Choose a finished audio file as the ${what}.`);
    if (voice.duration + settings.tail > MAX_SECONDS) fail(400, 'A mix can be up to 30 minutes long.');
    if (active) fail(409, 'A mix is already being made. Wait for it or cancel it.');
    const confirmedAt = Date.now(), total = Math.round((voice.duration + settings.tail) * 1000) / 1000;
    const jobId = jobs.startJob('Mixing audio', 'Preparing', 6);
    const controller = new AbortController(), outputId = randomUUID(), output = join(media, outputId), pre = output + '.pre';
    const voicePath = library.file(voiceId).path, musicPath = library.file(musicId).path;
    active = controller;
    void (async () => {
      try {
        const stereo = 'aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo';
        const fades = [settings.fadeIn > 0 ? `afade=t=in:st=0:d=${settings.fadeIn}` : '', settings.fadeOut > 0 ? `afade=t=out:st=${Math.max(0, total - settings.fadeOut)}:d=${settings.fadeOut}` : ''].filter(Boolean);
        const bed = [stereo, `atrim=0:${total}`, 'asetpts=PTS-STARTPTS', `volume=${settings.musicDb}dB`, ...fades].join(',');
        const graph = [`[0:a]${stereo},apad=pad_dur=${settings.tail}${settings.duck ? ',asplit=2[v][side]' : '[v]'}`, `[1:a]${bed}[m]`,
          settings.duck ? '[m][side]sidechaincompress=threshold=0.03:ratio=8:attack=15:release=350:makeup=1[bed]' : '[m]anull[bed]',
          '[v][bed]amix=inputs=2:duration=first:normalize=0[mixed]'].join(';');
        jobs.stageJob(jobId, 'Mixing', 1);
        await run(['-i', voicePath, '-stream_loop', '-1', '-i', musicPath, '-filter_complex', graph, '-map', '[mixed]', '-t', String(total), '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', '-f', 'wav', '-y', pre], controller.signal);
        jobs.stageJob(jobId, 'Setting the level', 2);
        const measured = figures(await run(['-i', pre, '-af', `loudnorm=${TARGET}:print_format=json`, '-f', 'null', '-'], controller.signal)).raw;
        await run(['-i', pre, '-af', `loudnorm=${TARGET}:measured_I=${measured.input_i}:measured_TP=${measured.input_tp}:measured_LRA=${measured.input_lra}:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}:linear=true`,
          '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', '-f', 'wav', '-y', output], controller.signal);
        jobs.stageJob(jobId, 'Checking the result', 4);
        const after = figures(await run(['-i', output, '-af', `loudnorm=${TARGET}:print_format=json`, '-f', 'null', '-'], controller.signal));
        jobs.stageJob(jobId, 'Saving the mix', 5);
        const steps = ['Put the music under the voice at ' + settings.musicDb + ' dB', settings.duck ? 'Lower the music while the voice speaks' : 'Keep the music at one level',
          `Loop the music to fit and fade it in ${settings.fadeIn} s and out ${settings.fadeOut} s`, `Keep ${settings.tail} s of music after the voice ends`, 'Bring the whole mix to -16 LUFS with peaks under -1.5 dB'];
        await library.addMix(outputId, { voiceId, musicId, name: `Mix: ${voice.name.replace(/\.[^.]+$/, '')} with ${music.name.replace(/\.[^.]+$/, '')}.wav`.slice(0, 200), settings, steps,
          rights: { statement: rights.statement.trim(), confirmedAt }, loudness: { lufs: after.lufs, truePeak: after.truePeak } });
        jobs.endJob(jobId, 'completed', 'Finished', null, 6);
      } catch (error) {
        await rm(output, { force: true }).catch(() => {});
        if (controller.signal.aborted) jobs.endJob(jobId, 'cancelled', 'Cancelled', null);
        else jobs.endJob(jobId, 'failed', 'Mixing failed', String(error.message ?? 'The audio could not be mixed.').slice(0, 300));
      } finally { await rm(pre, { force: true }).catch(() => {}); active = null; publish(); }
    })();
    return { jobId };
  }
  const cancel = () => { if (!active) fail(409, 'No mix is being made.'); active.abort(); return { cancelling: true }; };
  return { mix, cancel, close: async () => { active?.abort(); while (active) await new Promise(r => setTimeout(r, 20)); } };
}
