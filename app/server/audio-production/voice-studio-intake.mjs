import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { operation, probe } from '../export/native.mjs';
import { AudioProductionError } from './profiles.mjs';
import { guessTraits } from './voice-traits.mjs';
import { VOX_REVISION, VOX_VERSION } from './engines/voxcpm2.mjs';

const FOLDER = 'voice-studio-intake-';
const MAX_SAMPLE = 18, MIN_SAMPLE = 6;
const fail = (status, message) => { throw new AudioProductionError(status, message); };

/**
 * The longest stretch of speech between silences, cut to at most `max` seconds.
 * A silence with no end runs to the end of the file. Returns null when no stretch reaches `min` seconds.
 */
export function pickWindow(silences, duration, { max = MAX_SAMPLE, min = MIN_SAMPLE } = {}) {
  let at = 0, best = null;
  const consider = end => { const length = end - at; if (length > (best?.length ?? 0)) best = { start: at, length }; };
  for (const silence of [...silences].sort((a, b) => a.start - b.start)) {
    consider(silence.start);
    at = silence.end ?? duration;
  }
  consider(duration);
  return best && best.length >= min ? { start: best.start, length: Math.min(best.length, max) } : null;
}

const ffmpeg = () => process.env.HYPERFRAMES_FFMPEG_PATH || 'ffmpeg';
const silencesIn = log => {
  const found = []; let open = null;
  for (const line of log.split(/\r?\n/)) {
    const start = /silence_start: (-?[\d.]+)/.exec(line), end = /silence_end: ([\d.]+)/.exec(line);
    if (start) open = { start: Math.max(0, Number(start[1])), end: null };
    if (end && open) { open.end = Number(end[1]); found.push(open); open = null; }
  }
  if (open) found.push(open);
  return found;
};

/**
 * Turns an uploaded recording or video into one short, level-matched speech sample that lives only in memory.
 * The upload goes to a temporary folder that is always removed before this returns; nothing is kept in the library or the database.
 */
// People speak about two to four words a second. Many more than that cannot all be in the sample, and a clone made from words that are not in its audio speaks far too fast.
const MAX_WORDS_PER_SECOND = 5;
const maxWordsFor = seconds => Math.max(5, Math.floor(seconds * MAX_WORDS_PER_SECOND));
export function createVoiceStudioIntake({ voiceStudio, profiles, library = null, vox = null, tmpRoot = tmpdir(), ttlMs = 15 * 60_000, now = Date.now, maxBytes = 500 * 1024 * 1024 }) {
  const drafts = new Map(), working = new Set(), creating = new Set();

  async function prepare(stream, { name = 'recording', size = 0, signal, wait = true } = {}) {
    if (Number.isFinite(size) && size > maxBytes) fail(413, `This file is larger than ${Math.round(maxBytes / 1024 / 1024)} MB. Use a shorter recording.`);
    const dir = await mkdtemp(join(tmpRoot, FOLDER));
    working.add(dir);
    let sample;
    try {
      let bytes = 0;
      const counter = new Transform({ transform(chunk, _encoding, done) { bytes += chunk.length; done(bytes > maxBytes ? new AudioProductionError(413, `This file is larger than ${Math.round(maxBytes / 1024 / 1024)} MB. Use a shorter recording.`) : null, chunk); } });
      await pipeline(stream, counter, createWriteStream(join(dir, 'input')), { signal });
      const info = await probe(join(dir, 'input'), signal).catch(() => fail(422, 'This file could not be read as audio or video.'));
      if (!info.streams?.some(item => item.codec_type === 'audio')) fail(422, 'This file has no audio track.');
      const whole = join(dir, 'whole.wav');
      await operation(ffmpeg(), ['-v', 'error', '-y', '-i', join(dir, 'input'), '-vn', '-ac', '1', '-ar', '24000', whole], { signal, timeout: 10 * 60_000 });
      const duration = Number((await probe(whole, signal)).format?.duration);
      if (!Number.isFinite(duration) || duration <= 0) fail(422, 'This file has no speech to copy.');
      const { log } = await operation(ffmpeg(), ['-hide_banner', '-nostats', '-i', whole, '-af', 'silencedetect=noise=-35dB:d=0.5', '-f', 'null', '-'], { signal, withLog: true, timeout: 10 * 60_000 });
      const window = pickWindow(silencesIn(log), duration);
      if (!window) fail(422, `Less than ${MIN_SAMPLE} seconds of speech were found. Use a recording with at least ${MIN_SAMPLE} seconds of someone talking.`);
      const cut = join(dir, 'sample.wav');
      await operation(ffmpeg(), ['-v', 'error', '-y', '-ss', String(window.start), '-t', String(window.length), '-i', whole, '-af', 'loudnorm=I=-20:TP=-2', '-ar', '24000', '-ac', '1', cut], { signal, timeout: 5 * 60_000 });
      sample = { bytes: await readFile(cut), seconds: Math.round(window.length * 10) / 10 };
    } finally {
      working.delete(dir);
      await rm(dir, { recursive: true, force: true }).catch(() => {});
    }
    // With wait=false the draft is returned at once and the transcript arrives later (see status); the request's own signal is not used then.
    const draftId = randomUUID(), expiresAt = now() + ttlMs;
    const draft = { sample: sample.bytes, name: String(name).slice(0, 120), expiresAt, seconds: sample.seconds, state: 'listening', transcript: '', error: null, failure: null, guess: (({ gender, ageGroup }) => ({ gender, ageGroup }))(guessTraits(sample.bytes)) };
    draft.done = voiceStudio.transcribe({ audio: sample.bytes, filename: 'sample.wav', signal: wait ? signal : undefined })
      .then(({ text }) => { draft.transcript = text; draft.state = 'ready'; }, error => { draft.state = 'failed'; draft.failure = error; draft.error = friendly(error); });
    drafts.set(draftId, draft);
    if (!wait) return { draftId, seconds: draft.seconds, state: draft.state, expiresAt };
    await draft.done;
    if (draft.state === 'failed') { drafts.delete(draftId); throw draft.failure; }
    return { draftId, seconds: draft.seconds, transcript: draft.transcript, language: 'unknown', expiresAt };
  }
  const friendly = error => /ECONNREFUSED|fetch failed|timed out|not configured/i.test(String(error?.message))
    ? 'VoiceStudio could not be reached. Open VoiceStudio, let it finish starting, then upload the file again.' : String(error?.message ?? 'The sample could not be transcribed.');

  function live(draftId) {
    const draft = drafts.get(draftId);
    if (draft && draft.expiresAt <= now()) { drafts.delete(draftId); return null; }
    return draft ?? null;
  }
  /** The cleaned sample for a draft, or null once it has expired or been discarded. */
  const sample = draftId => live(draftId)?.sample ?? null;
  /** Where a draft is: listening, ready (with the transcript) or failed (with why). Null when it has expired or was discarded. */
  const status = draftId => { const d = live(draftId); return d ? { state: d.state, transcript: d.transcript, error: d.error, seconds: d.seconds, maxWords: maxWordsFor(d.seconds), expiresAt: d.expiresAt, guess: d.guess } : null; };
  const whenReady = draftId => drafts.get(draftId)?.done ?? Promise.resolve();
  const discard = draftId => { drafts.delete(draftId); };
  /** Drops expired drafts and any intake folder a crash left behind. A folder in use is never touched. */
  function sweep() {
    for (const id of [...drafts.keys()]) live(id);
    return readdir(tmpRoot).then(names => Promise.all(names.filter(n => n.startsWith(FOLDER) && !working.has(join(tmpRoot, n)))
      .map(n => rm(join(tmpRoot, n), { recursive: true, force: true })))).catch(() => {});
  }
  const LANGUAGES = { en: 'English', tl: 'Tagalog' };

  /** The engines a voice can be made with, and why one cannot be chosen yet. VoiceStudio is checked when the voice is made. */
  async function engines() {
    const found = vox ? await vox.status().catch(() => ({ state: 'unavailable' })) : { state: 'unavailable' };
    const ready = found.state === 'ready' && !!library;
    // The name is what VoiceStudio is running now, read live, so it never claims an engine that is not the active one.
    const running = await voiceStudio.engineStatus().then(value => value?.tts?.active ?? null, () => null);
    const label = { omnivoice: 'OmniVoice', voxcpm2: 'VoxCPM2' }[running] ?? running;
    return [running
      ? { id: 'voicestudio', name: `VoiceStudio (${label})`, ready: true, reason: null }
      : { id: 'voicestudio', name: 'VoiceStudio (not reachable)', ready: false, reason: 'VoiceStudio must be open. Start it, then reload.' },
      { id: 'voxcpm2', name: 'VoxCPM2', ready, reason: ready ? null : 'VoxCPM2 is not installed or not ready. Install it in the engine settings first.' }];
  }

  /**
   * Make the voice: VoiceStudio gets the sample and its transcript, WanderHub records a profile and an approved version that points at it.
   * No library file is made. If the WanderHub record fails, the VoiceStudio profile just made is removed again and the draft is kept for a retry.
   */
  async function create(draftId, { name, language, transcript, consent, gender, ageGroup, engine = 'voicestudio' } = {}) {
    if (!['voicestudio', 'voxcpm2'].includes(engine)) fail(400, 'Choose a supported voice engine.');
    const draft = live(draftId) ?? fail(404, 'This sample is no longer available. Upload it again.');
    if (draft.state !== 'ready') fail(409, draft.state === 'listening' ? 'Wait until the sample has been transcribed.' : 'The sample could not be transcribed. Upload it again.');
    const clean = typeof name === 'string' ? name.trim() : '';
    if (!clean || clean.length > 80) fail(400, 'Give the voice a name of 1 to 80 characters.');
    if (!LANGUAGES[language]) fail(400, 'Choose English or Tagalog.');
    const words = typeof transcript === 'string' ? transcript.trim() : '';
    if (!words || words.length > 10_000) fail(400, 'The transcript is empty. Type what is said in the sample.');
    const count = words.split(/\s+/).length, allowed = maxWordsFor(draft.seconds);
    if (count > allowed) fail(400, `The words are longer than the sample: ${count} words for ${Math.round(draft.seconds)} seconds. Keep only what is said in the sample (about ${allowed} words at most), or the cloned voice will speak too fast and be unclear.`);
    if (!consent || consent.confirmed !== true || typeof consent.statement !== 'string' || !consent.statement.trim()) fail(400, 'Confirm that you have permission to use this voice first.');
    if (gender != null && !['male', 'female'].includes(gender)) fail(400, 'The voice must be male, female, or left empty.');
    if (ageGroup != null && !['adult', 'child'].includes(ageGroup)) fail(400, 'The age group must be adult, child, or left empty.');
    if (creating.has(draftId)) fail(409, 'This voice is already being created.');
    creating.add(draftId);
    let external = null, profile = null, asset = null;
    try {
      if (engine === 'voxcpm2') {
        if (!(await engines())[1].ready) fail(409, 'VoxCPM2 is not installed or not ready. Install it in the engine settings first.');
        // VoxCPM2 speaks from a reference recording, so the cleaned sample (not the upload) is kept in the audio library until the voice is deleted.
        asset = (await library.upload({ name: `${clean} voice sample.wav`, size: draft.sample.length, stream: Readable.from([draft.sample]), contentType: 'audio/wav' })
          .catch(error => error?.status === 409 && /already in the library/.test(error.message) ? fail(409, 'A voice made from this same recording already exists. Delete it in Voice Profiles first, or choose a different recording.') : Promise.reject(error))).id;
        profile = profiles.create({ name: clean, language, gender, ageGroup });
        const version = profiles.addVersion(profile.id, { engine: 'voxcpm2', engineVersion: VOX_VERSION, modelId: 'openbmb/VoxCPM2', modelVersion: VOX_REVISION,
          settings: { transcript: words, profileName: clean, language }, sourceAssetIds: [asset], consent });
        profiles.approve(version.id, { override: true, reason: 'Added in Audio Production from a recording; not listened to yet.' });
        drafts.delete(draftId);
        return profiles.list().find(item => item.id === profile.id);
      }
      const [catalog, running] = await Promise.all([voiceStudio.modelCatalog(), voiceStudio.engineStatus()]);
      const active = running.tts?.active;
      const model = (catalog.models ?? []).find(item => item.installed && (item.engines ?? []).includes(active));
      if (!active || !model) fail(409, 'VoiceStudio has no installed voice model. Open VoiceStudio, install its voice model, then try again.');
      if (model.license_acceptance?.accepted !== true) fail(409, 'Accept the licence of the VoiceStudio voice model in VoiceStudio first. WanderHub does not accept licences for you.');
      await voiceStudio.assertModelActive({ repoId: model.repo_id, engineId: active });
      external = await voiceStudio.createProfile({ name: clean, audio: draft.sample, filename: 'sample.wav', transcript: words, language: LANGUAGES[language], engine: active });
      profile = profiles.create({ name: clean, language, gender, ageGroup });
      const version = profiles.addVersion(profile.id, { engine: 'voicestudio', engineVersion: 'external', modelId: model.repo_id, modelVersion: model.runtime_revision ?? null,
        externalProfileId: external.id, settings: { modelEngine: active, transcript: words, profileName: clean, language }, sourceAssetIds: [], consent });
      profiles.approve(version.id, { override: true, reason: 'Added in Audio Production from a recording; not listened to yet.' });
      drafts.delete(draftId);
      return profiles.list().find(item => item.id === profile.id);
    } catch (error) {
      if (profile) try { profiles.remove(profile.id); } catch { /* it has no versions, so nothing depends on it */ }
      if (asset) await library.remove(asset).catch(() => {});
      if (external) await voiceStudio.deleteProfile(external.id).catch(() => {});
      throw error;
    } finally { creating.delete(draftId); }
  }

  /** Rename the voice in WanderHub. VoiceStudio keeps the name it was created with, which is what generation checks. */
  const rename = async (profileId, { name } = {}) => profiles.rename(profileId, { name });

  /** Delete the voice from WanderHub (refused while a video uses it), then the profile it made in VoiceStudio. */
  async function remove(profileId) {
    const voice = profiles.list().find(item => item.id === profileId) ?? fail(404, 'That voice profile does not exist.');
    const ids = voice.versions.filter(v => v.engine === 'voicestudio' && v.externalProfileId).map(v => v.externalProfileId);
    const samples = voice.versions.filter(v => v.engine === 'voxcpm2').flatMap(v => v.sourceAssetIds ?? []);
    const done = profiles.remove(profileId);
    let note = null;
    for (const id of samples) await library?.remove(id).catch(() => { note = 'The voice was removed, but its saved sample is still in the audio library because something uses it. Delete it there if you no longer need it.'; });
    for (const id of ids) {
      try { await voiceStudio.deleteProfile(id); }
      catch { note = 'The voice was removed from WanderHub, but VoiceStudio could not be reached, so its copy of the sample is still inside VoiceStudio. Delete that profile in VoiceStudio.'; }
    }
    return { ...done, note };
  }

  return { prepare, sample, status, engines, whenReady, discard, sweep, create, rename, remove };
}
