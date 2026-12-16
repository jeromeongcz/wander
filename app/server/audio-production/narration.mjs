import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { cleanEnvironment } from '../platform.mjs';
import { createGlobalJobs } from './jobs.mjs';
import { EngineError } from './engines/zonos3.mjs';

const MAX_CHARS = 6000, MAX_SEGMENTS = 40, MAX_PIECE = 300;
const SENTENCE_GAP = 0.35, PARAGRAPH_GAP = 0.8;
const ffmpeg = () => process.env.HYPERFRAMES_FFMPEG_PATH || 'ffmpeg';
const ABBREVIATIONS = /\b(?:Mr|Mrs|Ms|Dr|Prof|St|Sr|Jr|vs|etc|No)\.$/;

/**
 * Cut narration text into the pieces the engine speaks one at a time: sentences, each remembering its paragraph.
 * A sentence longer than the engine takes is cut at spaces.
 */
export function splitNarration(text) {
  const pieces = [];
  String(text).replace(/\r/g, '').split(/\n\s*\n/).forEach((block, paragraph) => {
    const flat = block.replace(/\s+/g, ' ').trim();
    if (!flat) return;
    const sentences = [];
    let start = 0;
    for (const m of flat.matchAll(/[.!?…]+["'”’)\]]*(?=\s|$)/g)) {
      const end = m.index + m[0].length;
      if (ABBREVIATIONS.test(flat.slice(start, end))) continue;
      sentences.push(flat.slice(start, end).trim()); start = end;
    }
    if (start < flat.length) sentences.push(flat.slice(start).trim());
    for (let sentence of sentences.filter(Boolean)) {
      while (sentence.length > MAX_PIECE) {
        let cut = sentence.lastIndexOf(' ', MAX_PIECE);
        if (cut < MAX_PIECE / 2) cut = MAX_PIECE;
        pieces.push({ text: sentence.slice(0, cut).trim(), paragraph }); sentence = sentence.slice(cut).trim();
      }
      pieces.push({ text: sentence, paragraph });
    }
  });
  return pieces;
}

/** Join clips into one 44.1 kHz mono WAV with a short pause after each sentence and a longer one between paragraphs. */
function join_(inputs, gaps, output, signal) {
  return new Promise((resolve, reject) => {
    const filters = inputs.map((_, i) => `[${i}:a]aresample=44100,aformat=sample_fmts=s16:channel_layouts=mono${gaps[i] > 0 ? `,apad=pad_dur=${gaps[i]}` : ''}[a${i}]`);
    const graph = `${filters.join(';')};${inputs.map((_, i) => `[a${i}]`).join('')}concat=n=${inputs.length}:v=0:a=1[out]`;
    const args = ['-nostdin', '-v', 'error', ...inputs.flatMap(file => ['-i', file]), '-filter_complex', graph, '-map', '[out]', '-c:a', 'pcm_s16le', '-f', 'wav', '-y', output];
    const child = spawn(ffmpeg(), args, { env: cleanEnvironment(), windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'], signal });
    let log = '';
    child.stderr.on('data', d => { if (log.length < 2000) log += d; });
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve() : reject(new Error('The sentences could not be joined into one clip.')));
  });
}

/** Narration Studio: a script spoken in an approved voice, sentence by sentence, then joined. Each sentence can be redone alone. */
export function createNarrations({ store, library, profiles, engines, media, publish = () => {} }) {
  const { get, all, run, tx } = store;
  const jobs = createGlobalJobs({ store, publish });
  const fail = (status, message) => { throw new EngineError(status, message); };
  store.exec(`
    CREATE TABLE IF NOT EXISTS narrations(
      id TEXT PRIMARY KEY, title TEXT NOT NULL, version_id TEXT NOT NULL REFERENCES voice_profile_versions(id),
      text TEXT NOT NULL, final_id TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS narration_segments(
      id TEXT PRIMARY KEY, narration_id TEXT NOT NULL REFERENCES narrations(id) ON DELETE CASCADE,
      position INTEGER NOT NULL, text TEXT NOT NULL, paragraph INTEGER NOT NULL, clip_id TEXT, seed INTEGER
    );
  `);
  const exists = id => !!id && !!get('SELECT 1 FROM audio_library WHERE id=?', id);
  let busyId = null;

  const segmentsOf = id => all('SELECT * FROM narration_segments WHERE narration_id=? ORDER BY position', id);
  const view = row => {
    const segments = segmentsOf(row.id).map(s => ({ id: s.id, position: s.position, text: s.text, paragraph: s.paragraph, clipId: exists(s.clip_id) ? s.clip_id : null, state: exists(s.clip_id) ? 'ready' : 'empty', seed: s.seed }));
    const finalId = exists(row.final_id) ? row.final_id : null;
    const version = get('SELECT v.version, v.state, p.name, p.state AS profile_state FROM voice_profile_versions v JOIN voice_profiles p ON p.id=v.profile_id WHERE v.id=?', row.version_id);
    return { id: row.id, title: row.title, versionId: row.version_id, text: row.text, created: row.created, updated: row.updated,
      voice: version ? { name: version.name, version: version.version, approved: version.state === 'approved' && version.profile_state !== 'archived' } : null,
      segments, finalId, state: finalId && segments.length && segments.every(s => s.state === 'ready') ? 'ready' : 'draft', generating: busyId === row.id };
  };
  const need = id => get('SELECT * FROM narrations WHERE id=?', id) ?? fail(404, 'That narration does not exist.');
  const title_ = value => {
    const clean = typeof value === 'string' ? value.trim() : '';
    if (!clean || clean.length > 120) fail(400, 'Use a title of 1 to 120 characters.');
    return clean;
  };
  function script(value) {
    if (typeof value !== 'string' || !value.trim()) fail(400, 'Write the narration text.');
    if (value.length > MAX_CHARS) fail(400, `Use ${MAX_CHARS} characters or fewer. Split a longer script into several narrations.`);
    const pieces = splitNarration(value);
    if (pieces.length === 0) fail(400, 'Write the narration text.');
    if (pieces.length > MAX_SEGMENTS) fail(400, `That is ${pieces.length} sentences. Use ${MAX_SEGMENTS} or fewer for one narration.`);
    return pieces;
  }
  const drop = async ids => { for (const id of ids) if (exists(id)) await library.remove(id).catch(() => {}); };

  /** Replace a narration's sentences. A sentence whose words are unchanged keeps its audio; the joined clip is dropped. */
  async function resegment(row, pieces) {
    const old = segmentsOf(row.id), pool = old.filter(s => exists(s.clip_id)), kept = [];
    const next = pieces.map((piece, position) => {
      const at = pool.findIndex(s => s.text === piece.text);
      const reuse = at >= 0 ? pool.splice(at, 1)[0] : null;
      if (reuse) kept.push(reuse.id);
      return { id: reuse?.id ?? randomUUID(), position, ...piece, clip: reuse?.clip_id ?? null, seed: reuse?.seed ?? null };
    });
    const gone = [...pool.map(s => s.clip_id), row.final_id];
    tx(() => {
      run('DELETE FROM narration_segments WHERE narration_id=?', row.id);
      for (const s of next) run('INSERT INTO narration_segments(id,narration_id,position,text,paragraph,clip_id,seed) VALUES (?,?,?,?,?,?,?)', s.id, row.id, s.position, s.text, s.paragraph, s.clip, s.seed);
      run('UPDATE narrations SET final_id=NULL WHERE id=?', row.id);
    });
    await drop(gone);
  }

  async function create({ title, versionId, text } = {}) {
    const clean = title_(title), pieces = script(text);
    if (typeof versionId !== 'string') fail(400, 'Choose a voice.');
    profiles.forNarration(versionId);
    const id = randomUUID(), at = Date.now();
    run('INSERT INTO narrations(id,title,version_id,text,final_id,created,updated) VALUES (?,?,?,?,NULL,?,?)', id, clean, versionId, text, at, at);
    await resegment(need(id), pieces);
    publish(); return view(need(id));
  }

  async function update(id, { title, text, versionId } = {}) {
    const row = need(id);
    if (busyId === id) fail(409, 'This narration is being spoken. Wait or cancel first.');
    if (title !== undefined) run('UPDATE narrations SET title=?, updated=? WHERE id=?', title_(title), Date.now(), id);
    if (versionId !== undefined && versionId !== row.version_id) {
      profiles.forNarration(versionId);
      run('UPDATE narrations SET version_id=?, updated=? WHERE id=?', versionId, Date.now(), id);
      // A different voice means every sentence has to be spoken again.
      const stale = segmentsOf(id).map(s => s.clip_id);
      run('UPDATE narration_segments SET clip_id=NULL WHERE narration_id=?', id);
      await drop([...stale, row.final_id]); run('UPDATE narrations SET final_id=NULL WHERE id=?', id);
    }
    if (text !== undefined && text !== row.text) {
      const pieces = script(text);
      run('UPDATE narrations SET text=?, updated=? WHERE id=?', text, Date.now(), id);
      await resegment(need(id), pieces);
    }
    publish(); return view(need(id));
  }

  async function remove(id) {
    const row = need(id);
    if (busyId === id) fail(409, 'This narration is being spoken. Wait or cancel first.');
    const clips = [...segmentsOf(id).map(s => s.clip_id), row.final_id];
    run('DELETE FROM narration_segments WHERE narration_id=?', id);
    run('DELETE FROM narrations WHERE id=?', id);
    await drop(clips); publish();
    return { removed: true };
  }

  /** Join the sentences' clips into the narration clip and put it in the library. */
  async function joinSentences(row, voice) {
    const segs = segmentsOf(row.id);
    if (!segs.every(s => exists(s.clip_id))) fail(409, 'Some sentences have no audio yet.');
    const finalId = randomUUID(), output = join(media, finalId);
    const gaps = segs.map((s, i) => i === segs.length - 1 ? 0 : segs[i + 1].paragraph !== s.paragraph ? PARAGRAPH_GAP : SENTENCE_GAP);
    try {
      await joinWith(segs.map(s => library.file(s.clip_id).path), gaps, output);
      await library.addGenerated(finalId, { referenceId: voice.sourceAssetIds[0], generation: { engine: 'zonos3-mini', engineVersion: null, text: row.text.slice(0, 2000), language: 'en', seed: null,
        name: `Narration: ${row.title}`, settings: { narrationId: row.id, sentences: segs.length } } });
    } catch (error) { await rm(output, { force: true }); throw error; }
    const previous = row.final_id;
    run('UPDATE narrations SET final_id=?, updated=? WHERE id=?', finalId, Date.now(), row.id);
    await drop([previous]);
  }
  const joinWith = (inputs, gaps, output) => join_(inputs, gaps, output);

  /** Speak the sentences that have no audio (and any chosen ones again), then join all of them. */
  async function generate(id, { segmentIds, seed } = {}) {
    const row = need(id);
    if (busyId) fail(409, 'A narration is already being spoken.');
    const voice = profiles.forNarration(row.version_id);
    const reference = voice.sourceAssetIds[0];
    if (!reference) fail(409, 'This voice has no reference sample.');
    if (seed !== undefined && (!Number.isInteger(seed) || seed < 0 || seed > 2 ** 31 - 1)) fail(400, 'The seed must be a whole number.');
    const segs = segmentsOf(id);
    if (segmentIds !== undefined) {
      if (!Array.isArray(segmentIds) || segmentIds.some(s => !segs.some(x => x.id === s))) fail(400, 'Choose sentences from this narration.');
    }
    const redo = new Set(segmentIds ?? []);
    const todo = segs.filter(s => redo.has(s.id) || !exists(s.clip_id));
    if (todo.length === 0 && exists(row.final_id)) fail(409, 'Every sentence is already spoken and joined. Choose a sentence to speak again.');
    busyId = id;
    try {
      if (todo.length === 0) {
        // Only the joining is missing: no engine and no heavy job are needed.
        const jobId = jobs.startJob('Narrating', 'Joining the narration', 1);
        void joinSentences(row, voice).then(() => jobs.endJob(jobId, 'completed', 'Finished', null, 1), error => jobs.endJob(jobId, 'failed', 'Joining failed', String(error.message).slice(0, 300)))
          .finally(() => { busyId = null; publish(); });
        return { jobId };
      }
      const started = await engines.speak({
        referenceId: reference, jobName: 'Narrating', sentences: todo.map(s => s.text), seed: seed ?? 23,
        names: todo.map(s => `Narration: ${row.title}, sentence ${s.position + 1}`),
        onClip: async (index, clipId) => {
          const seg = todo[index], previous = seg.clip_id;
          run('UPDATE narration_segments SET clip_id=?, seed=? WHERE id=?', clipId, seed ?? 23, seg.id);
          run('UPDATE narrations SET final_id=NULL WHERE id=?', id);
          await drop([previous, row.final_id]); row.final_id = null; seg.clip_id = clipId;
        },
        finish: () => joinSentences(need(id), voice),
        onSettled: () => { if (busyId === id) busyId = null; },
      });
      return started;
    } catch (error) { busyId = null; throw error; }
  }

  return { list: () => all('SELECT * FROM narrations ORDER BY updated DESC, created DESC').map(view), create, update, remove, generate };
}
