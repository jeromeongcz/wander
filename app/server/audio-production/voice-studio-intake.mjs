import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { operation, probe } from '../export/native.mjs';
import { AudioProductionError } from './profiles.mjs';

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
export function createVoiceStudioIntake({ voiceStudio, tmpRoot = tmpdir(), ttlMs = 15 * 60_000, now = Date.now, maxBytes = 500 * 1024 * 1024 }) {
  const drafts = new Map(), working = new Set();

  async function prepare(stream, { name = 'recording', size = 0, signal } = {}) {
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
    const { text } = await voiceStudio.transcribe({ audio: sample.bytes, filename: 'sample.wav', signal });
    const draftId = randomUUID(), expiresAt = now() + ttlMs;
    drafts.set(draftId, { sample: sample.bytes, name: String(name).slice(0, 120), expiresAt });
    return { draftId, seconds: sample.seconds, transcript: text, language: 'unknown', expiresAt };
  }

  function live(draftId) {
    const draft = drafts.get(draftId);
    if (draft && draft.expiresAt <= now()) { drafts.delete(draftId); return null; }
    return draft ?? null;
  }
  /** The cleaned sample for a draft, or null once it has expired or been discarded. */
  const sample = draftId => live(draftId)?.sample ?? null;
  const discard = draftId => { drafts.delete(draftId); };
  /** Drops expired drafts and any intake folder a crash left behind. A folder in use is never touched. */
  function sweep() {
    for (const id of [...drafts.keys()]) live(id);
    return readdir(tmpRoot).then(names => Promise.all(names.filter(n => n.startsWith(FOLDER) && !working.has(join(tmpRoot, n)))
      .map(n => rm(join(tmpRoot, n), { recursive: true, force: true })))).catch(() => {});
  }
  return { prepare, sample, discard, sweep };
}
