import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { open, rename, rm, stat, statfs } from 'node:fs/promises';
import { join } from 'node:path';
import { probe } from '../export/native.mjs';
import { cleanEnvironment, ended } from '../platform.mjs';
import { cutWindow, peaksFrom, run as runFfmpeg } from '../audio/source-analysis.mjs';
import { analyseRecording } from './analysis.mjs';
import { createGlobalJobs } from './jobs.mjs';
import { setOnlineVoices as applyOnlineVoices } from '../audio/edge-voice.mjs';
import { audioTypes, cleanTags, guessType } from '../../shared/audio-labels.ts';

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
async function extractAudio(source, destination, { signal, onSeconds, codec = ['-c:a', 'pcm_s16le', '-f', 'wav'] }) {
  const child = spawn(ffmpeg(), ['-nostdin', '-v', 'error', '-progress', 'pipe:1', '-i', source, '-vn', '-map', '0:a:0', '-ac', '2', ...codec, '-y', destination],
    { env: cleanEnvironment(), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], signal });
  let log = '', buffer = '';
  child.stderr.on('data', d => { if (log.length < 4000) log += d; });
  child.stdout.on('data', d => {
    buffer += d;
    const lines = buffer.split('\n'); buffer = lines.pop();
    for (const line of lines) { const m = /^out_time_(?:us|ms)=(\d+)/.exec(line); if (m) onSeconds(Number(m[1]) / 1e6); }
  });
  if (await ended(child) !== 0) throw Object.assign(new Error('The audio could not be extracted from this video.'), { log });
}

/** Write the first audio track of a video as an MP3 of high, variable quality. */
function extractMp3(source, destination, { signal, onSeconds }) {
  return extractAudio(source, destination, { signal, onSeconds, codec: ['-c:a', 'libmp3lame', '-q:a', '2', '-map_metadata', '-1', '-f', 'mp3'] });
}

export function createAudioLibrary({ store, media, publish = () => {}, dependencies = () => [], probeFile = probe, extract = extractAudio, extractForMix = extractMp3, analyse = analyseRecording, cut = cutWindow, now = () => Date.now(),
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
  // Phase 3: what each row is (an upload, audio taken from a video, or a reference sample cut from a recording) and the analysis of a recording.
  for (const [column, type] of [['role', "TEXT NOT NULL DEFAULT 'original'"], ['sample_start', 'REAL'], ['sample_end', 'REAL']])
    if (!all('PRAGMA table_info(audio_library)').some(c => c.name === column)) store.exec(`ALTER TABLE audio_library ADD COLUMN ${column} ${type}`);
  run("UPDATE audio_library SET role='extracted' WHERE source_id IS NOT NULL AND role='original'");
  // A clip spoken in a voice that keeps no recording has no source, and two of them may sound the same. So may a trimmed copy that outlived its original.
  store.exec("DROP INDEX IF EXISTS audio_library_original_sha; DROP INDEX IF EXISTS audio_library_original_sha2; CREATE UNIQUE INDEX IF NOT EXISTS audio_library_original_sha3 ON audio_library(sha256) WHERE source_id IS NULL AND role NOT IN ('generated','trimmed')");
  // Who must be named when a file is used. Every copy made from a file keeps its credits.
  store.exec('CREATE TABLE IF NOT EXISTS audio_credits(asset_id TEXT NOT NULL, credit TEXT NOT NULL, required INTEGER NOT NULL, PRIMARY KEY(asset_id,credit))');
  store.exec(`CREATE TABLE IF NOT EXISTS audio_library_analysis(
    id TEXT PRIMARY KEY REFERENCES audio_library(id), status TEXT NOT NULL CHECK(status IN ('running','ready','failed')), detail TEXT, result TEXT, version INTEGER, job_id TEXT, updated INTEGER NOT NULL)`);
  store.exec(`CREATE TABLE IF NOT EXISTS audio_generations(
    id TEXT PRIMARY KEY REFERENCES audio_library(id), engine TEXT NOT NULL, engine_version TEXT, text TEXT NOT NULL, language TEXT NOT NULL, seed INTEGER,
    reference_id TEXT NOT NULL, settings TEXT NOT NULL DEFAULT '{}', metrics TEXT NOT NULL DEFAULT '{}', created INTEGER NOT NULL)`);
  for (const [column, type] of [['version_id', 'TEXT'], ['batch_id', 'TEXT'], ['naturalness', 'INTEGER'], ['similarity', 'INTEGER'], ['review_note', 'TEXT'], ['reviewed_at', 'INTEGER']])
    if (!all('PRAGMA table_info(audio_generations)').some(c => c.name === column)) store.exec(`ALTER TABLE audio_generations ADD COLUMN ${column} ${type}`);
  // Phase 8: a note on any file, and the record of what an enhanced copy was made from and how it measured.
  if (!all('PRAGMA table_info(audio_library)').some(c => c.name === 'note')) store.exec('ALTER TABLE audio_library ADD COLUMN note TEXT');
  // Where a sound is listed and its tags. An empty category is worked out from what the file is.
  for (const column of ['category', 'tags']) if (!all('PRAGMA table_info(audio_library)').some(c => c.name === column)) store.exec(`ALTER TABLE audio_library ADD COLUMN ${column} TEXT`);
  run("UPDATE audio_library SET category='effect' WHERE category IS NULL AND id IN (SELECT id FROM assets WHERE name LIKE 'Built-in: %')");
  store.exec(`CREATE TABLE IF NOT EXISTS audio_enhancements(
    id TEXT PRIMARY KEY REFERENCES audio_library(id), source_id TEXT NOT NULL, preset TEXT NOT NULL, steps TEXT NOT NULL,
    before_lufs REAL, before_peak REAL, after_lufs REAL, after_peak REAL, created INTEGER NOT NULL)`);
  // Phase 10: a voice mixed with a music bed, the music the person confirmed they may use, and how the result measured.
  store.exec(`CREATE TABLE IF NOT EXISTS audio_mixes(
    id TEXT PRIMARY KEY REFERENCES audio_library(id), voice_id TEXT NOT NULL, music_id TEXT NOT NULL, settings TEXT NOT NULL, steps TEXT NOT NULL,
    rights_statement TEXT NOT NULL, rights_at INTEGER NOT NULL, lufs REAL, peak REAL, created INTEGER NOT NULL)`);
  run("UPDATE audio_library_analysis SET status='failed', detail='Analysis stopped when WanderHub closed. Analyse again.' WHERE status='running'");
  // Extraction that was running when WanderHub stopped can only be started again: the video is kept, the entry says so.
  run("UPDATE audio_library SET status='failed', detail='Extraction stopped when WanderHub closed. Delete this video and add it again.' WHERE status='extracting'");

  // Edge online voices send each line's text to Microsoft. They are on unless turned off here.
  const readOnlineVoices = () => { const row = all("SELECT value FROM audio_production_settings WHERE key='onlineVoices'")[0]; try { return row ? JSON.parse(row.value) !== false : true; } catch { return true; } };
  applyOnlineVoices(readOnlineVoices());
  function setOnlineVoices(body) {
    if (typeof body?.enabled !== 'boolean') fail(400, 'Send enabled as true or false.');
    run("INSERT INTO audio_production_settings(key,value) VALUES ('onlineVoices',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", JSON.stringify(body.enabled));
    applyOnlineVoices(body.enabled);
    return { enabled: body.enabled };
  }

  const running = new Map(), analysing = new Map(), outlines = new Map();
  let uploading = false, taking = null, chain = Promise.resolve(), analysisChain = Promise.resolve();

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

  const { startJob, moveJob, endJob } = createGlobalJobs({ store, publish, now });

  const types = audioTypes.map(([id]) => id);
  /** A recording a voice was made from, or a sample was cut from. */
  const isVoiceSource = id => count("SELECT COUNT(*) AS n FROM audio_library WHERE source_id=? AND role='sample'", id) > 0 || count('SELECT COUNT(*) AS n FROM voice_profile_versions WHERE instr(source_asset_ids, ?) > 0', `"${id}"`) > 0;
  const row = id => get('SELECT l.*, a.name, a.mime, a.bytes FROM audio_library l JOIN assets a ON a.id=l.id WHERE l.id=?', id);
  const view = r => ({
    id: r.id, kind: r.kind, name: r.name, mime: r.mime, bytes: r.bytes, sha256: r.sha256, duration: r.duration, sampleRate: r.sample_rate,
    channels: r.channels, width: r.width, height: r.height, status: r.status, detail: r.detail, sourceId: r.source_id,
    derivedId: get("SELECT id FROM audio_library WHERE source_id=? AND role='extracted' ORDER BY created LIMIT 1", r.id)?.id ?? null, jobId: r.job_id, created: r.created,
    role: r.role, window: r.role === 'sample' ? { start: r.sample_start, end: r.sample_end } : null,
    samples: r.role === 'sample' ? [] : all("SELECT id, sample_start, sample_end, bytes FROM audio_library l JOIN (SELECT id AS aid, bytes FROM assets) a ON a.aid=l.id WHERE source_id=? AND role='sample' ORDER BY sample_start", r.id)
      .map(x => ({ id: x.id, start: x.sample_start, end: x.sample_end, bytes: x.bytes })),
    generation: (g => g ? { engine: g.engine, engineVersion: g.engine_version, text: g.text, language: g.language, seed: g.seed, referenceId: g.reference_id, settings: JSON.parse(g.settings), metrics: JSON.parse(g.metrics), created: g.created, versionId: g.version_id, batchId: g.batch_id,
      review: g.reviewed_at == null ? null : { naturalness: g.naturalness, similarity: g.similarity, note: g.review_note, reviewedAt: g.reviewed_at } } : null)(get('SELECT * FROM audio_generations WHERE id=?', r.id)),
    analysis: (a => a ? { status: a.status, detail: a.detail, jobId: a.job_id, result: a.result ? JSON.parse(a.result) : null } : null)(get('SELECT * FROM audio_library_analysis WHERE id=?', r.id)),
    category: types.includes(r.category) ? r.category : guessType({ voice: isSynthetic(r) || isVoiceSource(r.id), seconds: r.duration }), tags: r.tags ? cleanTags(JSON.parse(r.tags)) ?? [] : [],
    note: r.note ?? null, credits: all('SELECT credit, required FROM audio_credits WHERE asset_id=?', r.id).map(c => ({ text: c.credit, required: !!c.required })),
    synthetic: isSynthetic(r),
    mix: (m => m ? { voiceId: m.voice_id, musicId: m.music_id, settings: JSON.parse(m.settings), steps: JSON.parse(m.steps), rights: { statement: m.rights_statement, confirmedAt: m.rights_at }, loudness: { lufs: m.lufs, truePeak: m.peak }, created: m.created } : null)(get('SELECT * FROM audio_mixes WHERE id=?', r.id)),
    enhancement: (e => e ? { sourceId: e.source_id, preset: e.preset, steps: JSON.parse(e.steps), created: e.created,
      before: { lufs: e.before_lufs, truePeak: e.before_peak }, after: { lufs: e.after_lufs, truePeak: e.after_peak } } : null)(get('SELECT * FROM audio_enhancements WHERE id=?', r.id)),
    usedIn: { projects: count('SELECT COUNT(*) AS n FROM audio_sources WHERE library_id=?', r.id),
      narrations: names('SELECT DISTINCT n.title AS t FROM narrations n LEFT JOIN narration_segments s ON s.narration_id=n.id WHERE n.final_id=? OR s.clip_id=? ORDER BY n.title', r.id, r.id) },
  });
  /** Speech made by an engine stays synthetic through every copy made from it: enhanced, mixed, trimmed or all of them. A copy may be trimmed again and again. */
  const isSynthetic = (r, depth = 0) => r.role === 'generated' || (['enhanced', 'mix', 'trimmed'].includes(r.role) && depth < 100 && r.source_id != null
    && (up => up != null && isSynthetic(up, depth + 1))(get('SELECT id, role, source_id FROM audio_library WHERE id=?', r.source_id)));
  const count = (sql, ...args) => { try { return get(sql, ...args).n; } catch { return 0; } };
  const names = (sql, ...args) => { try { return all(sql, ...args).map(x => x.t); } catch { return []; } };
  const need = id => row(id) ?? fail(404, 'That file is not in the audio library.');

  const copyCredits = (from, to) => run('INSERT OR IGNORE INTO audio_credits SELECT ?, credit, required FROM audio_credits WHERE asset_id=?', to, from);
  const insertEntry = (id, { name, mime, bytes, kind, sourceId = null, sha, duration, rate, channels, width = null, height = null, status, jobId = null, role = 'original', from = null, to = null }) => {
    const at = now();
    run("INSERT INTO assets(id,scene_id,project_id,name,mime,bytes,created,owner) VALUES (?,NULL,NULL,?,?,?,?,'global')", id, name, mime, bytes, at);
    run('INSERT INTO audio_library(id,kind,source_id,sha256,duration,sample_rate,channels,width,height,status,detail,job_id,created,role,sample_start,sample_end) VALUES (?,?,?,?,?,?,?,?,?,?,NULL,?,?,?,?,?)',
      id, kind, sourceId, sha, duration, rate, channels, width, height, status, jobId, at, role, from, to);
    if (sourceId) copyCredits(sourceId, id);
    // A shorter or cleaner copy of a sound is listed with it and keeps its tags.
    if (sourceId && ['trimmed', 'enhanced'].includes(role)) run('UPDATE audio_library SET (category,tags)=(SELECT category,tags FROM audio_library WHERE id=?) WHERE id=?', sourceId, id);
  };

  /** Cut a part of a sound into a new library file, as a tracked job. */
  async function saveCut(r, { start, end, name, role, mp3 = false, job: [label, doing, done, stopped], failed }) {
    const needed = Math.ceil((end - start) * (r.sample_rate || 48000) * (r.channels || 2) * 2) + 64 * 1024 ** 2;
    if ((await freeBytes()) < needed) fail(507, `Not enough free disk space for this. About ${megabytes(needed)} is needed.`);
    const jobId = startJob(label, doing, 1), id = randomUUID(), saved = join(media, id), temp = saved + '.part';
    try {
      await cut(join(media, r.id), temp, { start, end, mp3 });
      const hash = createHash('sha256'), handle = await open(temp, 'r');
      try { for await (const chunk of handle.createReadStream()) hash.update(chunk); } finally { await handle.close().catch(() => {}); }
      const bytes = (await stat(temp)).size;
      await rename(temp, saved);
      const clock = t => `${Math.floor(t / 60)}-${String(Math.round(t % 60)).padStart(2, '0')}`;
      tx(() => insertEntry(id, { name: `${r.name.replace(/\.[^.]+$/, '').slice(0, 160)} ${name} ${clock(start)} to ${clock(end)}.${mp3 ? 'mp3' : 'wav'}`, mime: mp3 ? 'audio/mpeg' : 'audio/wav', bytes, kind: 'audio', sourceId: r.id, role,
        sha: hash.digest('hex'), duration: Math.round((end - start) * 100) / 100, rate: r.sample_rate, channels: r.channels, status: 'ready', from: start, to: end }));
      endJob(jobId, 'completed', done, null, 1);
      return view(row(id));
    } catch (error) {
      await rm(temp, { force: true }); await rm(saved, { force: true });
      endJob(jobId, 'failed', stopped, String(error.message ?? '').slice(0, 200));
      throw error instanceof LibraryError ? error : new LibraryError(422, failed);
    }
  }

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
          insertEntry(id, { name: video.name.replace(/\.[^.]+$/, '') + ' (audio).wav', mime: 'audio/wav', bytes, kind: 'audio', sourceId: videoId, role: 'extracted', sha: hash.digest('hex'),
            duration: Number(info.format?.duration ?? audio?.duration) || video.duration, rate: Number(audio?.sample_rate) || null, channels: Number(audio?.channels) || null, status: 'ready' });
          run("UPDATE audio_library SET status='ready', detail=NULL WHERE id=?", videoId);
        });
        endJob(jobId, 'completed', 'Audio extracted', null, Math.round(seconds * 1000));
        queueAnalysis(id);
      } catch (error) {
        for (const file of [temp, saved]) await rm(file, { force: true }).catch(() => {});
        const stopped = controller.signal.aborted;
        if (get('SELECT 1 FROM audio_library WHERE id=?', videoId)) run("UPDATE audio_library SET status='failed', detail=? WHERE id=?", stopped ? 'Extraction was cancelled. Delete this video and add it again.' : String(error.message ?? 'The audio could not be extracted.').slice(0, 200), videoId);
        endJob(jobId, stopped ? 'cancelled' : 'failed', stopped ? 'Cancelled' : 'Extraction failed', stopped ? null : String(error.message ?? '').slice(0, 200));
      } finally { running.delete(videoId); publish(); }
    });
  }

  /** Measure a recording's quality and find sample candidates, one at a time, as a tracked global job. */
  function queueAnalysis(id) {
    const r = row(id);
    if (!r || r.kind !== 'audio' || !['original', 'extracted'].includes(r.role)) return;
    const jobId = startJob('Analysing recording', 'Waiting', 3), controller = new AbortController();
    run(`INSERT INTO audio_library_analysis(id,status,detail,result,version,job_id,updated) VALUES (?,'running',NULL,NULL,NULL,?,?)
      ON CONFLICT(id) DO UPDATE SET status='running', detail=NULL, result=NULL, version=NULL, job_id=excluded.job_id, updated=excluded.updated`, id, jobId, now());
    analysing.set(id, controller); publish();
    analysisChain = analysisChain.then(async () => {
      try {
        if (controller.signal.aborted) throw Object.assign(new Error('Cancelled'), { aborted: true });
        const result = await analyse(join(media, id), { duration: r.duration, sampleRate: r.sample_rate, signal: controller.signal,
          onStep: (label, index, total) => { run("UPDATE jobs SET stage=?, done=?, total=?, updated=? WHERE id=? AND state='running'", label, index, total, now(), jobId); publish(); } });
        if (get('SELECT 1 FROM audio_library WHERE id=?', id)) run("UPDATE audio_library_analysis SET status='ready', detail=NULL, result=?, version=?, updated=? WHERE id=?", JSON.stringify(result), result.version, now(), id);
        endJob(jobId, 'completed', 'Analysed', null, 3);
      } catch (error) {
        const stopped = controller.signal.aborted || error.aborted;
        if (get('SELECT 1 FROM audio_library WHERE id=?', id)) run("UPDATE audio_library_analysis SET status='failed', detail=?, updated=? WHERE id=?", stopped ? 'The analysis was cancelled. Analyse again.' : String(error.message ?? 'The analysis failed.').slice(0, 200), now(), id);
        endJob(jobId, stopped ? 'cancelled' : 'failed', stopped ? 'Cancelled' : 'Analysis failed', stopped ? null : String(error.message ?? '').slice(0, 200));
      } finally { analysing.delete(id); publish(); }
    });
  }

  const usedByProfile = id => !!get('SELECT 1 FROM voice_profile_versions WHERE instr(source_asset_ids, ?) > 0', `"${id}"`);

  return {
    limits: getLimits, setLimits, onlineVoices: () => ({ enabled: readOnlineVoices() }), setOnlineVoices,
    list: () => all('SELECT id FROM audio_library ORDER BY created DESC').map(r => view(row(r.id))),
    file(id) { const r = need(id); return { path: join(media, r.id), mime: r.mime, name: r.name }; },
    entry: id => view(need(id)),

    /** Rename a file, or change its note, its type or its tags. The bytes and everything measured about them stay as they were. */
    describe(id, { name, note, category, tags } = {}) {
      need(id);
      if ([name, note, category, tags].every(x => x === undefined)) fail(400, 'Change the name, the note, the type or the tags.');
      const words = tags === undefined ? undefined : cleanTags(tags);
      if (words === null) fail(400, 'Use up to 8 tags of up to 24 characters each.');
      if (category !== undefined && !types.includes(category)) fail(400, 'Choose a type from the list.');
      if (name !== undefined) {
        const clean = typeof name === 'string' ? name.trim() : '';
        if (!clean || clean.length > 200) fail(400, 'Use a name of 1 to 200 characters.');
        run('UPDATE assets SET name=? WHERE id=?', clean, id);
      }
      if (note !== undefined) {
        if (note !== null && (typeof note !== 'string' || note.length > 500)) fail(400, 'A note can be up to 500 characters.');
        run('UPDATE audio_library SET note=? WHERE id=?', note?.trim() || null, id);
      }
      if (category !== undefined) run('UPDATE audio_library SET category=? WHERE id=?', category, id);
      if (words !== undefined) run('UPDATE audio_library SET tags=? WHERE id=?', words.length ? JSON.stringify(words) : null, id);
      publish(); return view(row(id));
    },

    /** Keep a finished mix (already written to media/<id>) next to the voice it was made from, with its settings, the music permission and its measured level. */
    async addMix(id, { voiceId, musicId, name, settings, steps, rights, loudness }) {
      const voice = need(voiceId), path = join(media, id);
      const info = await probeFile(path), audio = info.streams?.find(x => x.codec_type === 'audio');
      const duration = Number(info.format?.duration ?? audio?.duration);
      if (!audio || !Number.isFinite(duration) || duration <= 0) fail(422, 'The mix has no readable audio.');
      const hash = createHash('sha256'), handle = await open(path, 'r');
      let bytes = 0;
      try { for await (const chunk of handle.createReadStream()) { hash.update(chunk); bytes += chunk.length; } } finally { await handle.close().catch(() => {}); }
      tx(() => {
        insertEntry(id, { name, mime: 'audio/wav', bytes, kind: 'audio', sourceId: voice.id, role: 'mix', sha: hash.digest('hex'), duration,
          rate: Number(audio.sample_rate) || null, channels: Number(audio.channels) || null, status: 'ready' });
        run('INSERT INTO audio_mixes(id,voice_id,music_id,settings,steps,rights_statement,rights_at,lufs,peak,created) VALUES (?,?,?,?,?,?,?,?,?,?)',
          id, voice.id, musicId, JSON.stringify(settings), JSON.stringify(steps), rights.statement, rights.confirmedAt, loudness.lufs, loudness.truePeak, now());
        copyCredits(musicId, id);
      });
      publish(); return view(row(id));
    },

    /** Keep an enhanced copy (already written to media/<id>) next to its original, with how it was made and measured. */
    async addEnhanced(id, { sourceId, name, preset, steps, before, after }) {
      const source = need(sourceId), path = join(media, id);
      const info = await probeFile(path), audio = info.streams?.find(x => x.codec_type === 'audio');
      const duration = Number(info.format?.duration ?? audio?.duration);
      if (!audio || !Number.isFinite(duration) || duration <= 0) fail(422, 'The enhanced copy has no readable audio.');
      const hash = createHash('sha256'), handle = await open(path, 'r');
      let bytes = 0;
      try { for await (const chunk of handle.createReadStream()) { hash.update(chunk); bytes += chunk.length; } } finally { await handle.close().catch(() => {}); }
      tx(() => {
        insertEntry(id, { name, mime: 'audio/wav', bytes, kind: 'audio', sourceId: source.id, role: 'enhanced', sha: hash.digest('hex'), duration,
          rate: Number(audio.sample_rate) || null, channels: Number(audio.channels) || null, status: 'ready' });
        run('INSERT INTO audio_enhancements(id,source_id,preset,steps,before_lufs,before_peak,after_lufs,after_peak,created) VALUES (?,?,?,?,?,?,?,?,?)',
          id, source.id, preset, JSON.stringify(steps), before.lufs, before.truePeak, after.lufs, after.truePeak, now());
      });
      publish(); return view(row(id));
    },

    /** A person's rating of a test clip: how natural it sounds and how much it sounds like the reference, 1 to 5. */
    review(id, { naturalness, similarity, note } = {}) {
      const r = need(id), g = get('SELECT version_id FROM audio_generations WHERE id=?', id);
      if (r.role !== 'generated' || !g?.version_id) fail(400, 'Only clips from a voice test can be rated.');
      for (const [name, value] of [['Naturalness', naturalness], ['Similarity', similarity]]) if (!Number.isInteger(value) || value < 1 || value > 5) fail(400, `${name} must be a whole number from 1 to 5.`);
      if (note !== undefined && note !== null && (typeof note !== 'string' || note.length > 500)) fail(400, 'A note can be up to 500 characters.');
      run('UPDATE audio_generations SET naturalness=?, similarity=?, review_note=?, reviewed_at=? WHERE id=?', naturalness, similarity, note?.trim() || null, now(), id);
      publish(); return view(row(id));
    },

    /** Keep a clip an engine made (already written to media/<id>) as a library file labelled generated, with everything that produced it. */
    async addGenerated(id, { referenceId, generation }) {
      const reference = referenceId ? need(referenceId) : null, path = join(media, id);
      const info = await probeFile(path), audio = info.streams?.find(x => x.codec_type === 'audio');
      const duration = Number(info.format?.duration ?? audio?.duration);
      if (!audio || !Number.isFinite(duration) || duration <= 0) fail(422, 'The generated clip has no readable audio.');
      const hash = createHash('sha256'), handle = await open(path, 'r');
      let bytes = 0;
      try { for await (const chunk of handle.createReadStream()) { hash.update(chunk); bytes += chunk.length; } } finally { await handle.close().catch(() => {}); }
      tx(() => {
        insertEntry(id, { name: generation.name ?? `Generated test clip from ${reference?.name ?? 'a cloned voice'}`, mime: 'audio/wav', bytes, kind: 'audio', sourceId: referenceId ?? null, role: 'generated', sha: hash.digest('hex'), duration,
          rate: Number(audio.sample_rate) || null, channels: Number(audio.channels) || null, status: 'ready' });
        run('INSERT INTO audio_generations(id,engine,engine_version,text,language,seed,reference_id,settings,metrics,created,version_id,batch_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', id, generation.engine, generation.engineVersion ?? null,
          generation.text, generation.language, generation.seed ?? null, referenceId ?? '', JSON.stringify(generation.settings ?? {}), JSON.stringify(generation.metrics ?? {}), now(), generation.versionId ?? null, generation.batchId ?? null);
      });
      publish(); return view(row(id));
    },

    /** Stream the body to a temporary file, check it, and store it. The saved bytes are never changed afterwards. */
    async upload({ name, size, stream, contentType, forMixing = false }) {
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
        if (forMixing && !sniffed.video && !['audio/mpeg', 'audio/wav'].includes(sniffed.mime)) fail(415, 'Use an MP3 or WAV, or a video (MP4, MOV or WebM) to take the sound from.');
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
        const duplicate = get('SELECT a.id, a.name FROM audio_library l JOIN assets a ON a.id=l.id WHERE l.sha256=? AND l.source_id IS NULL', sha);
        // The same file again is not a mistake here: it is the asset the person means.
        if (duplicate && forMixing && !sniffed.video) { endJob(jobId, 'completed', 'Already saved', null, size); return { ...view(row(duplicate.id)), existing: true }; }
        if (duplicate && !forMixing) fail(409, `This exact file is already in the library as “${duplicate.name}”.`);
        const info = await probeFile(temp), streams = info.streams ?? [];
        const audio = streams.find(s => s.codec_type === 'audio');
        const picture = streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic);
        const duration = Number(info.format?.duration ?? audio?.duration ?? picture?.duration);
        if (!audio) fail(422, 'This file has no audio track.');
        if (!Number.isFinite(duration) || duration <= 0) fail(422, 'The file has no readable audio.');
        if (duration > limits.maxDurationSeconds) fail(422, `This file is ${lengthText(duration)} long. The limit is ${lengthText(limits.maxDurationSeconds)}.`);
        const video = sniffed.video && !!picture;
        if (forMixing && sniffed.video) {
          // Only the sound is kept. The video stays a temporary file and is removed below, whatever happens.
          const from = join(media, randomUUID() + '.part'), stop = new AbortController();
          await rename(temp, from); taking = stop;
          try {
            run("UPDATE jobs SET name='Taking the sound from a video', stage='Making an MP3', done=0, total=? WHERE id=?", Math.round(duration * 1000), jobId); publish();
            await extractForMix(from, temp, { signal: stop.signal, onSeconds: t => { moveJob(jobId, Math.min(Math.round(duration * 1000), Math.round(t * 1000))); if (Date.now() - lastPublish > 250) { lastPublish = Date.now(); publish(); } } });
          } catch (error) { fail(stop.signal.aborted ? 409 : 422, stop.signal.aborted ? 'WanderHub closed before the sound was taken from this video. Add it again.' : 'The sound could not be taken from this video.'); }
          finally { taking = null; await rm(from, { force: true }); }
          const made = await probeFile(temp), sound = made.streams?.find(x => x.codec_type === 'audio'), seconds = Number(made.format?.duration ?? sound?.duration);
          if (!sound || !Number.isFinite(seconds) || seconds <= 0) fail(422, 'This video has no sound to keep.');
          const mp3Hash = createHash('sha256'), file = await open(temp, 'r'); let bytes = 0;
          try { for await (const chunk of file.createReadStream()) { mp3Hash.update(chunk); bytes += chunk.length; } } finally { await file.close().catch(() => {}); }
          const mp3Sha = mp3Hash.digest('hex'), same = get("SELECT id FROM audio_library WHERE sha256=? AND source_id IS NULL AND role<>'generated'", mp3Sha);
          if (same) { endJob(jobId, 'completed', 'Already saved', null, Math.round(duration * 1000)); return { ...view(row(same.id)), existing: true, fromVideo: true }; }
          await rename(temp, saved);
          tx(() => insertEntry(id, { name: name.trim().replace(/\.[^.]+$/, '').slice(0, 190) + '.mp3', mime: 'audio/mpeg', bytes, kind: 'audio', sha: mp3Sha, duration: seconds, rate: Number(sound.sample_rate) || null, channels: Number(sound.channels) || null, status: 'ready' }));
          committed = true;
          endJob(jobId, 'completed', 'Saved as MP3', null, Math.round(duration * 1000)); queueAnalysis(id);
          return { ...view(row(id)), fromVideo: true };
        }
        await rename(temp, saved);
        let extractionJob = null;
        tx(() => {
          if (video) extractionJob = startJob('Extracting audio', 'Extracting audio', Math.round(duration * 1000));
          insertEntry(id, { name: name.trim(), mime: sniffed.mime, bytes: count, kind: video ? 'video' : 'audio', sha, duration, rate: Number(audio.sample_rate) || null,
            channels: Number(audio.channels) || null, width: picture ? Number(picture.width) || null : null, height: picture ? Number(picture.height) || null : null, status: video ? 'extracting' : 'ready', jobId: extractionJob });
        });
        committed = true;
        endJob(jobId, 'completed', 'Saved', null, size);
        if (video) queueExtraction(id, extractionJob, duration); else queueAnalysis(id);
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

    /** The outline of a file for drawing: the loudest sample in each of 1200 slices. */
    async peaks(id) {
      const r = need(id), known = outlines.get(id); if (known) return known;
      const decoded = await runFfmpeg(['-nostdin', '-v', 'error', '-i', join(media, r.id), '-vn', '-ac', '1', '-ar', '4000', '-f', 's16le', '-'], { collect: 'stdout' });
      const out = { duration: r.duration, peaks: peaksFrom(decoded.data) };
      if (outlines.size >= 40) outlines.delete(outlines.keys().next().value);
      outlines.set(id, out); return out;
    },

    cancel(id) {
      const r = need(id);
      const controller = running.get(r.id) ?? analysing.get(r.id);
      if (!controller) fail(409, 'Nothing is running for this file.');
      controller.abort(); return view(row(id));
    },

    /** Remove a file, and for a video its extracted audio too. A file a voice profile was made from stays. */
    async remove(id) {
      const r = need(id);
      // Audio extracted from a video outlives it: it is the person's recording now, and is only deleted when they delete it itself.
      const kept = r.kind === 'video' ? all("SELECT id FROM audio_library WHERE source_id=? AND role='extracted' AND status='ready'", r.id).map(x => x.id) : [];
      const family = [r.id, ...all("SELECT id FROM audio_library WHERE source_id=? AND role<>'trimmed'", r.id).map(x => x.id).filter(x => !kept.includes(x))];
      // A trimmed copy also stays: people trim to keep only that part. One of AI speech becomes a generated clip, so it still says so.
      const trimmed = family.flatMap(fileId => all("SELECT * FROM audio_library WHERE source_id=? AND role='trimmed'", fileId)).map(x => ({ id: x.id, role: isSynthetic(x) ? 'generated' : 'trimmed' }));
      if ([...family, ...kept].some(fileId => running.has(fileId))) fail(409, 'This video is still being processed. Cancel that first.');
      if (family.some(usedByProfile)) fail(409, 'A voice profile was made from this file. Archive or change that voice profile first.');
      const inUse = [...new Set(family.flatMap(fileId => dependencies(fileId).map(i => `“${i.where}”`)))];
      if (inUse.length) fail(409, `This file is still used by ${inUse.join(', ')}. Delete that first.`);
      // An analysis that is still measuring one of these files is stopped first, so it cannot write after the file is gone.
      for (const fileId of family) analysing.get(fileId)?.abort();
      await analysisChain;
      tx(() => { for (const copy of trimmed) run('UPDATE audio_library SET source_id=NULL, role=? WHERE id=?', copy.role, copy.id); for (const fileId of kept) run('UPDATE audio_library SET source_id=NULL WHERE id=?', fileId); for (const fileId of [...family].reverse()) { run('DELETE FROM audio_library_analysis WHERE id=?', fileId); run('DELETE FROM audio_generations WHERE id=?', fileId); run('DELETE FROM audio_enhancements WHERE id=?', fileId); run('DELETE FROM audio_mixes WHERE id=?', fileId); run('DELETE FROM audio_credits WHERE asset_id=?', fileId); run('DELETE FROM audio_library WHERE id=?', fileId); run('DELETE FROM assets WHERE id=?', fileId); } });
      for (const fileId of family) await rm(join(media, fileId), { force: true });
      publish(); return { removed: true };
    },
    analyse(id) {
      const r = need(id);
      if (r.kind !== 'audio' || !['original', 'extracted'].includes(r.role)) fail(400, r.kind === 'video' ? 'Analyse the audio extracted from this video instead.' : 'Only recordings and extracted audio are analysed.');
      if (r.status !== 'ready') fail(409, 'This file is not ready.');
      if (analysing.has(id)) fail(409, 'This recording is already being analysed.');
      queueAnalysis(id); return view(row(id));
    },

    /** Cut a chosen window of a recording into its own reference sample. The recording is only read. */
    async createSample(id, { start, end } = {}) {
      const r = need(id);
      if (r.kind !== 'audio' || !['original', 'extracted'].includes(r.role) || r.status !== 'ready') fail(400, 'Choose a sample from a ready recording or from audio extracted from a video.');
      if (!Number.isFinite(start) || !Number.isFinite(end)) fail(400, 'Send a start and an end, in seconds.');
      start = Math.round(start * 100) / 100; end = Math.round(end * 100) / 100;
      if (start < 0 || end <= start) fail(400, 'The end of a sample must come after its start.');
      if (end > r.duration + 0.05) fail(400, `This recording is only ${lengthText(r.duration)} long.`);
      end = Math.min(end, Math.round(r.duration * 100) / 100);
      if (end - start < 3) fail(400, 'A sample must be at least 3 seconds long.');
      if (end - start > 60) fail(400, 'A sample can be at most 60 seconds long.');
      if (get("SELECT 1 FROM audio_library WHERE source_id=? AND role='sample' AND sample_start=? AND sample_end=?", id, start, end)) fail(409, 'This part is already saved as a sample.');
      return saveCut(r, { start, end, name: 'sample', role: 'sample', job: ['Saving sample', 'Cutting sample', 'Sample saved', 'Sample not saved'], failed: 'The sample could not be cut from this recording.' });
    },

    /** Keep only a part of any sound, as a file of its own. The sound it is cut from is only read. */
    async trim(id, { start, end } = {}) {
      const r = need(id);
      if (r.kind !== 'audio' || r.status !== 'ready') fail(400, r.kind === 'video' ? 'Trim the audio extracted from this video instead.' : 'This file is not ready.');
      if (!Number.isFinite(start) || !Number.isFinite(end)) fail(400, 'Send a start and an end, in seconds.');
      if (start < 0 || end - start < 0.1 - 1e-6) fail(400, 'Keep at least 0.1 seconds.');
      if (end > r.duration + 0.05) fail(400, `This audio is only ${lengthText(r.duration)} long.`);
      if (start === 0 && end >= r.duration) fail(400, 'That is the whole file. Move the start or the end first.');
      if (get("SELECT 1 FROM audio_library WHERE source_id=? AND role='trimmed' AND sample_start=? AND sample_end=?", id, start, end)) fail(409, 'This part is already saved as a trimmed copy.');
      return saveCut(r, { start, end, name: 'trimmed', role: 'trimmed', mp3: r.mime === 'audio/mpeg', job: ['Trimming audio', 'Trimming audio', 'Trimmed copy saved', 'Not trimmed'], failed: 'This audio could not be trimmed.' });
    },
    /** Stop what is running and wait for it to finish, so nothing writes after the database closes. */
    async close() { taking?.abort(); for (const controller of [...running.values(), ...analysing.values()]) controller.abort(); await Promise.allSettled([chain, analysisChain]); },
    idle: () => chain,
  };
}
