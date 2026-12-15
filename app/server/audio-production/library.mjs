import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { open, rename, rm, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import { probe } from '../export/native.mjs';
import { cleanEnvironment } from '../platform.mjs';

// The Audio Production library: recordings and videos that belong to WanderHub, not to one project. Every file is stored once, untouched,
// under a random name in the media folder (an assets row with owner 'global'). A video also gets a separate extracted WAV that records
// which video it came from. Everything stays on this computer.
export const DEFAULT_LIMITS = Object.freeze({ audioMaxBytes: 256 * 1024 * 1024, videoMaxBytes: 1024 * 1024 * 1024, maxDurationSeconds: 1800 });
const BOUNDS = { audioMaxBytes: [50_000, 16 * 1024 ** 3], videoMaxBytes: [50_000, 16 * 1024 ** 3], maxDurationSeconds: [1, 4 * 3600] };
const HEAD = 32;

export class LibraryError extends Error { constructor(status, message) { super(message); this.status = status; } }
const fail = (status, message) => { throw new LibraryError(status, message); };

const megabytes = bytes => bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
const lengthText = seconds => seconds >= 120 ? `${Math.round(seconds / 60)} minutes` : `${Math.round(seconds * 10) / 10} seconds`;

/** What the first bytes say the file is. The browser's label is only a hint. Returns null for anything that is not a known audio or video container. */
export function sniffMedia(head) {
  const text = (from, to) => head.toString('latin1', from, to);
  if (head.length >= 12 && text(0, 4) === 'RIFF' && text(8, 12) === 'WAVE') return { mime: 'audio/wav', video: false };
  if (head.length >= 3 && text(0, 3) === 'ID3') return { mime: 'audio/mpeg', video: false };
  if (head.length >= 2 && head[0] === 0xff && (head[1] & 0xe0) === 0xe0) return { mime: 'audio/mpeg', video: false };
  if (head.length >= 4 && text(0, 4) === 'fLaC') return { mime: 'audio/flac', video: false };
  if (head.length >= 4 && text(0, 4) === 'OggS') return { mime: 'audio/ogg', video: false };
  if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return { mime: 'video/webm', video: true };
  if (head.length >= 12 && text(4, 8) === 'ftyp') {
    const brand = text(8, 12);
    if (brand === 'qt  ') return { mime: 'video/quicktime', video: true };
    if (brand === 'M4A ' || brand === 'M4B ') return { mime: 'audio/mp4', video: false };
    return { mime: 'video/mp4', video: true };
  }
  return null;
}

const ffmpeg = () => process.env.HYPERFRAMES_FFMPEG_PATH || 'ffmpeg';

/** Write the first audio track of a file as 16-bit WAV (at most two channels). Reports seconds done through onSeconds. */
function extractAudio(source, destination, { signal, onSeconds }) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpeg(), ['-nostdin', '-v', 'error', '-progress', 'pipe:1', '-i', source, '-vn', '-map', '0:a:0', '-ac', '2', '-c:a', 'pcm_s16le', '-f', 'wav', '-y', destination],
      { env: cleanEnvironment(), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], signal });
    let log = '', buffer = '';
    child.stderr.on('data', d => { if (log.length < 4000) log += d; });
    child.stdout.on('data', d => {
      buffer += d;
      const lines = buffer.split('\n'); buffer = lines.pop();
      for (const line of lines) { const m = /^out_time_(?:us|ms)=(\d+)/.exec(line); if (m) onSeconds(Number(m[1]) / 1e6); }
    });
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve() : reject(Object.assign(new Error('The audio could not be extracted from this video.'), { log })));
  });
}

export function createAudioLibrary({ store, media, publish = () => {}, probeFile = probe, extract = extractAudio, now = () => Date.now(),
  freeBytes = async () => { const s = await statfs(media); return s.bavail * s.bsize; } }) {
  const { get, all, run, tx } = store;
  store.exec(`
    CREATE TABLE IF NOT EXISTS audio_library(
      id TEXT PRIMARY KEY REFERENCES assets(id),
      kind TEXT NOT NULL CHECK(kind IN ('audio','video')),
      source_id TEXT REFERENCES audio_library(id),
      sha256 TEXT NOT NULL, duration REAL NOT NULL, sample_rate INTEGER, channels INTEGER, width INTEGER, height INTEGER,
      status TEXT NOT NULL CHECK(status IN ('ready','extracting','failed')), detail TEXT, job_id TEXT, created INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS audio_library_original_sha ON audio_library(sha256) WHERE source_id IS NULL;
    CREATE TABLE IF NOT EXISTS audio_production_settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  // Extraction that was running when WanderHub stopped can only be started again: the video is kept, the entry says so.
  run("UPDATE audio_library SET status='failed', detail='Extraction stopped when WanderHub closed. Delete this video and add it again.' WHERE status='extracting'");

  const running = new Map();
  let uploading = false, chain = Promise.resolve();

  const getLimits = () => {
    const out = { ...DEFAULT_LIMITS };
    for (const row of all('SELECT key, value FROM audio_production_settings')) if (row.key in out) { try { out[row.key] = JSON.parse(row.value); } catch { /* keep the default */ } }
    return out;
  };
  function setLimits(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Send the limits as an object.');
    const next = {};
    for (const key of Object.keys(DEFAULT_LIMITS)) {
      const value = body[key];
      if (!Number.isSafeInteger(value)) fail(400, `${key} must be a whole number.`);
      const [low, high] = BOUNDS[key];
      if (value < low || value > high) fail(400, `${key} must be between ${low} and ${high}.`);
      next[key] = value;
    }
    for (const key of Object.keys(body)) if (!(key in DEFAULT_LIMITS)) fail(400, `Unknown limit: ${key}.`);
    tx(() => { for (const [key, value] of Object.entries(next)) run('INSERT INTO audio_production_settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, JSON.stringify(value)); });
    return next;
  }

  // Global jobs: progress for work that belongs to no scene. Named columns, scope 'global', no scene.
  const startJob = (name, stage, total) => {
    const id = randomUUID(), at = now();
    run("INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail,scope) VALUES (?,NULL,?,'running',?,0,?,?,?,NULL,'global')", id, name, stage, total, at, at);
    publish(); return id;
  };
  const moveJob = (id, done) => run("UPDATE jobs SET done=?, updated=? WHERE id=? AND state='running'", done, now(), id);
  const endJob = (id, state, stage, detail = null, done = null) => {
    run('UPDATE jobs SET state=?, stage=?, detail=?, done=COALESCE(?,done), updated=? WHERE id=?', state, stage, detail, done, now(), id);
    publish();
  };

  const row = id => get('SELECT l.*, a.name, a.mime, a.bytes FROM audio_library l JOIN assets a ON a.id=l.id WHERE l.id=?', id);
  const view = r => ({
    id: r.id, kind: r.kind, name: r.name, mime: r.mime, bytes: r.bytes, sha256: r.sha256, duration: r.duration, sampleRate: r.sample_rate,
    channels: r.channels, width: r.width, height: r.height, status: r.status, detail: r.detail, sourceId: r.source_id,
    derivedId: get('SELECT id FROM audio_library WHERE source_id=? ORDER BY created LIMIT 1', r.id)?.id ?? null, jobId: r.job_id, created: r.created,
  });
  const need = id => row(id) ?? fail(404, 'That file is not in the audio library.');

  const insertEntry = (id, { name, mime, bytes, kind, sourceId = null, sha, duration, rate, channels, width = null, height = null, status, jobId = null }) => {
    const at = now();
    run("INSERT INTO assets(id,scene_id,project_id,name,mime,bytes,created,owner) VALUES (?,NULL,NULL,?,?,?,?,'global')", id, name, mime, bytes, at);
    run('INSERT INTO audio_library(id,kind,source_id,sha256,duration,sample_rate,channels,width,height,status,detail,job_id,created) VALUES (?,?,?,?,?,?,?,?,?,?,NULL,?,?)',
      id, kind, sourceId, sha, duration, rate, channels, width, height, status, jobId, at);
  };

  /** Extract the audio of a stored video, one at a time, as a tracked global job. */
  function queueExtraction(videoId, jobId, seconds) {
    const controller = new AbortController();
    running.set(videoId, controller);
    chain = chain.then(async () => {
      const video = row(videoId);
      if (!video || controller.signal.aborted) { if (video) run("UPDATE audio_library SET status='failed', detail='Extraction was cancelled. Delete this video and add it again.' WHERE id=?", videoId); endJob(jobId, 'cancelled', 'Cancelled'); running.delete(videoId); return; }
      const id = randomUUID(), saved = join(media, id), temp = saved + '.part';
      try {
        moveJob(jobId, 0);
        await extract(join(media, videoId), temp, { signal: controller.signal, onSeconds: s => { moveJob(jobId, Math.min(Math.round(seconds * 1000), Math.round(s * 1000))); publish(); } });
        const info = await probeFile(temp), audio = info.streams?.find(s => s.codec_type === 'audio');
        const hash = createHash('sha256'), handle = await open(temp, 'r');
        let bytes = 0;
        try { for await (const chunk of handle.createReadStream()) { hash.update(chunk); bytes += chunk.length; } } finally { await handle.close().catch(() => {}); }
        await rename(temp, saved);
        tx(() => {
          insertEntry(id, { name: video.name.replace(/\.[^.]+$/, '') + ' (audio).wav', mime: 'audio/wav', bytes, kind: 'audio', sourceId: videoId, sha: hash.digest('hex'),
            duration: Number(info.format?.duration ?? audio?.duration) || video.duration, rate: Number(audio?.sample_rate) || null, channels: Number(audio?.channels) || null, status: 'ready' });
          run("UPDATE audio_library SET status='ready', detail=NULL WHERE id=?", videoId);
        });
        endJob(jobId, 'completed', 'Audio extracted', null, Math.round(seconds * 1000));
      } catch (error) {
        await rm(temp, { force: true }); await rm(saved, { force: true });
        const stopped = controller.signal.aborted;
        if (get('SELECT 1 FROM audio_library WHERE id=?', videoId)) run("UPDATE audio_library SET status='failed', detail=? WHERE id=?", stopped ? 'Extraction was cancelled. Delete this video and add it again.' : String(error.message ?? 'The audio could not be extracted.').slice(0, 200), videoId);
        endJob(jobId, stopped ? 'cancelled' : 'failed', stopped ? 'Cancelled' : 'Extraction failed', stopped ? null : String(error.message ?? '').slice(0, 200));
      } finally { running.delete(videoId); publish(); }
    });
  }

  const usedByProfile = id => !!get('SELECT 1 FROM voice_profile_versions WHERE instr(source_asset_ids, ?) > 0', `"${id}"`);

  return {
    limits: getLimits, setLimits,
    list: () => all('SELECT id FROM audio_library ORDER BY created DESC').map(r => view(row(r.id))),
    file(id) { const r = need(id); return { path: join(media, r.id), mime: r.mime, name: r.name }; },

    /** Stream the body to a temporary file, check it, and store it. The saved bytes are never changed afterwards. */
    async upload({ name, size, stream, contentType }) {
      const limits = getLimits();
      if (typeof name !== 'string' || !name.trim() || name.length > 200) fail(400, 'Use a file name of 1 to 200 characters.');
      if (typeof contentType !== 'string' || !/^(audio|video)\//.test(contentType)) fail(415, 'Choose an audio or video file.');
      if (!Number.isSafeInteger(size) || size < 16) fail(400, 'The upload is empty or its size is unknown.');
      if (size > Math.max(limits.audioMaxBytes, limits.videoMaxBytes)) fail(413, `This file is larger than the ${megabytes(Math.max(limits.audioMaxBytes, limits.videoMaxBytes))} limit.`);
      if (uploading) fail(409, 'A file is already uploading. Wait for it to finish.');
      const needed = size * 2 + 64 * 1024 ** 2;
      if ((await freeBytes()) < needed) fail(507, `Not enough free disk space for this file. About ${megabytes(needed)} is needed.`);
      uploading = true;
      const id = randomUUID(), saved = join(media, id), temp = saved + '.part', hash = createHash('sha256');
      const jobId = startJob('Receiving recording', 'Receiving file', size);
      let handle = null, count = 0, head = Buffer.alloc(0), sniffed = null, committed = false, lastPublish = 0;
      const checkKind = () => {
        sniffed = sniffMedia(head);
        if (!sniffed) fail(415, 'This is not a WAV, MP3, FLAC, OGG, M4A, MP4, MOV or WebM file.');
        const cap = sniffed.video ? limits.videoMaxBytes : limits.audioMaxBytes;
        if (size > cap) fail(413, `This ${sniffed.video ? 'video' : 'recording'} is larger than the ${megabytes(cap)} limit. You can raise the limit if this computer has the space.`);
      };
      try {
        handle = await open(temp, 'wx', 0o600);
        // Read by hand: leaving a for-await loop early would destroy the request and its socket, so the browser would never see the reason.
        const chunks = stream[Symbol.asyncIterator]();
        for (;;) {
          const { value: chunk, done } = await chunks.next();
          if (done) break;
          count += chunk.length;
          if (count > size) fail(400, 'The upload is larger than announced.');
          if (head.length < HEAD) { head = Buffer.concat([head, chunk.subarray(0, HEAD - head.length)]); if (head.length >= HEAD) checkKind(); }
          hash.update(chunk); await handle.write(chunk);
          if (Date.now() - lastPublish > 250) { lastPublish = Date.now(); moveJob(jobId, count); publish(); }
        }
        await handle.close(); handle = null;
        if (count !== size) fail(400, 'The upload was incomplete.');
        if (!sniffed) checkKind();
        const sha = hash.digest('hex');
        const duplicate = get('SELECT a.name FROM audio_library l JOIN assets a ON a.id=l.id WHERE l.sha256=? AND l.source_id IS NULL', sha);
        if (duplicate) fail(409, `This exact file is already in the library as “${duplicate.name}”.`);
        const info = await probeFile(temp), streams = info.streams ?? [];
        const audio = streams.find(s => s.codec_type === 'audio');
        const picture = streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic);
        const duration = Number(info.format?.duration ?? audio?.duration ?? picture?.duration);
        if (!audio) fail(422, 'This file has no audio track.');
        if (!Number.isFinite(duration) || duration <= 0) fail(422, 'The file has no readable audio.');
        if (duration > limits.maxDurationSeconds) fail(422, `This file is ${lengthText(duration)} long. The limit is ${lengthText(limits.maxDurationSeconds)}.`);
        const video = sniffed.video && !!picture;
        await rename(temp, saved);
        let extractionJob = null;
        tx(() => {
          if (video) extractionJob = startJob('Extracting audio', 'Extracting audio', Math.round(duration * 1000));
          insertEntry(id, { name: name.trim(), mime: sniffed.mime, bytes: count, kind: video ? 'video' : 'audio', sha, duration, rate: Number(audio.sample_rate) || null,
            channels: Number(audio.channels) || null, width: picture ? Number(picture.width) || null : null, height: picture ? Number(picture.height) || null : null, status: video ? 'extracting' : 'ready', jobId: extractionJob });
        });
        committed = true;
        endJob(jobId, 'completed', 'Saved', null, size);
        if (video) queueExtraction(id, extractionJob, duration);
        return view(row(id));
      } catch (error) {
        const detail = String(error.message ?? 'The upload stopped.').slice(0, 200);
        if (get("SELECT 1 FROM jobs WHERE id=? AND state='running'", jobId)) endJob(jobId, error instanceof LibraryError ? 'failed' : 'cancelled', error instanceof LibraryError ? 'Not saved' : 'Upload stopped', detail);
        throw error;
      } finally {
        if (handle) await handle.close().catch(() => {});
        if (!committed) { await rm(temp, { force: true }); await rm(saved, { force: true }); }
        uploading = false;
      }
    },

    cancel(id) {
      const r = need(id);
      const controller = running.get(r.id);
      if (!controller) fail(409, 'Nothing is running for this file.');
      controller.abort(); return view(row(id));
    },

    /** Remove a file, and for a video its extracted audio too. A file a voice profile was made from stays. */
    async remove(id) {
      const r = need(id);
      if (running.has(r.id)) fail(409, 'This video is still being processed. Cancel that first.');
      const family = [r.id, ...all('SELECT id FROM audio_library WHERE source_id=?', r.id).map(x => x.id)];
      if (family.some(usedByProfile)) fail(409, 'A voice profile was made from this file. Archive or change that voice profile first.');
      tx(() => { for (const fileId of [...family].reverse()) { run('DELETE FROM audio_library WHERE id=?', fileId); run('DELETE FROM assets WHERE id=?', fileId); } });
      for (const fileId of family) await rm(join(media, fileId), { force: true });
      publish(); return { removed: true };
    },
    close() { for (const controller of running.values()) controller.abort(); },
    idle: () => chain,
  };
}
