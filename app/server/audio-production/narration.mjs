import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { cleanEnvironment } from '../platform.mjs';
import { createGlobalJobs } from './jobs.mjs';
import { EngineError } from './engines/zonos3.mjs';

const MAX_CHARS = 6000, MAX_SEGMENTS = 40, MAX_PIECE = 300;
const SENTENCE_GAP = 0.35, TURN_GAP = 0.6, PARAGRAPH_GAP = 0.8;
const ffmpeg = () => process.env.HYPERFRAMES_FFMPEG_PATH || 'ffmpeg';
const ABBREVIATIONS = /\b(?:Mr|Mrs|Ms|Dr|Prof|St|Sr|Jr|vs|etc|No)\.$/;

const SPEAKER = /^([A-Z][\p{L}\p{N} .'’-]{0,29}?):\s*(.*)$/u;
const MAX_SPEAKERS = 6;
/** English is the checked language. Tagalog is offered as experimental: the engine has a mode for it, and a person judges the result. */
const LANGUAGES = ['en', 'tl'];

/** The sentences of one run of text, each cut at spaces if it is longer than the engine takes. */
function sentencesOf(flat) {
  const sentences = [], out = [];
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
      out.push(sentence.slice(0, cut).trim()); sentence = sentence.slice(cut).trim();
    }
    out.push(sentence);
  }
  return out;
}

/**
 * Cut narration text into the pieces the engine speaks one at a time: sentences, each remembering its paragraph.
 * With dialogue on, a line that starts with "Name:" gives the speaker; a line without a name continues the last speaker, starting with "Narrator".
 */
export function splitNarration(text, { dialogue = false } = {}) {
  const pieces = [], clean = String(text).replace(/\r/g, '');
  if (!dialogue) {
    // Lines inside one paragraph run together, so a sentence may continue onto the next line.
    clean.split(/\n\s*\n/).forEach((block, paragraph) => {
      const flat = block.replace(/\s+/g, ' ').trim();
      if (flat) for (const sentence of sentencesOf(flat)) pieces.push({ text: sentence, paragraph, speaker: null });
    });
    return pieces;
  }
  let paragraph = 0, speaker = 'Narrator', open = false;
  for (const line of clean.split('\n')) {
    const flat = line.replace(/\s+/g, ' ').trim();
    if (!flat) { if (open) { paragraph++; open = false; } continue; }
    let content = flat;
    const m = SPEAKER.exec(flat);
    if (m) { speaker = m[1].trim(); content = m[2].trim(); }
    for (const sentence of sentencesOf(content)) { pieces.push({ text: sentence, paragraph, speaker }); open = true; }
  }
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
    CREATE TABLE IF NOT EXISTS narration_voices(
      narration_id TEXT NOT NULL REFERENCES narrations(id) ON DELETE CASCADE, speaker TEXT NOT NULL, version_id TEXT NOT NULL,
      PRIMARY KEY(narration_id, speaker)
    );
  `);
  // Phase 9: a narration can be a scene with several speakers, each with a voice of their own.
  if (!all('PRAGMA table_info(narrations)').some(c => c.name === 'dialogue')) store.exec('ALTER TABLE narrations ADD COLUMN dialogue INTEGER NOT NULL DEFAULT 0');
  if (!all('PRAGMA table_info(narration_segments)').some(c => c.name === 'speaker')) store.exec('ALTER TABLE narration_segments ADD COLUMN speaker TEXT');
  if (!all('PRAGMA table_info(narrations)').some(c => c.name === 'language')) store.exec("ALTER TABLE narrations ADD COLUMN language TEXT NOT NULL DEFAULT 'en'");
  const language_ = value => LANGUAGES.includes(value) ? value : fail(400, 'Choose English or Tagalog.');
  const exists = id => !!id && !!get('SELECT 1 FROM audio_library WHERE id=?', id);
  let busyId = null;

  const segmentsOf = id => all('SELECT * FROM narration_segments WHERE narration_id=? ORDER BY position', id);
  const overrides = id => Object.fromEntries(all('SELECT speaker, version_id FROM narration_voices WHERE narration_id=?', id).map(v => [v.speaker, v.version_id]));
  const voiceOf = versionId => {
    const v = get('SELECT v.version, v.state, p.name, p.state AS profile_state FROM voice_profile_versions v JOIN voice_profiles p ON p.id=v.profile_id WHERE v.id=?', versionId);
    return v ? { name: v.name, version: v.version, approved: v.state === 'approved' && v.profile_state !== 'archived' } : null;
  };
  const view = row => {
    const segments = segmentsOf(row.id).map(s => ({ id: s.id, position: s.position, speaker: s.speaker ?? null, text: s.text, paragraph: s.paragraph, clipId: exists(s.clip_id) ? s.clip_id : null, state: exists(s.clip_id) ? 'ready' : 'empty', seed: s.seed }));
    const finalId = exists(row.final_id) ? row.final_id : null;
    const version = get('SELECT v.version, v.state, p.name, p.state AS profile_state FROM voice_profile_versions v JOIN voice_profiles p ON p.id=v.profile_id WHERE v.id=?', row.version_id);
    const mapped = overrides(row.id), names = [...new Set(segments.map(x => x.speaker).filter(Boolean))];
    return { id: row.id, title: row.title, versionId: row.version_id, text: row.text, created: row.created, updated: row.updated, dialogue: !!row.dialogue, language: row.language,
      speakers: names.map(name => ({ name, versionId: mapped[name] ?? row.version_id, custom: !!mapped[name], voice: voiceOf(mapped[name] ?? row.version_id), sentences: segments.filter(x => x.speaker === name).length })),
      voice: version ? { name: version.name, version: version.version, approved: version.state === 'approved' && version.profile_state !== 'archived' } : null,
      segments, finalId, state: finalId && segments.length && segments.every(s => s.state === 'ready') ? 'ready' : 'draft', generating: busyId === row.id };
  };
  const need = id => get('SELECT * FROM narrations WHERE id=?', id) ?? fail(404, 'That narration does not exist.');
  const title_ = value => {
    const clean = typeof value === 'string' ? value.trim() : '';
    if (!clean || clean.length > 120) fail(400, 'Use a title of 1 to 120 characters.');
    return clean;
  };
  function script(value, dialogue = false) {
    if (typeof value !== 'string' || !value.trim()) fail(400, 'Write the narration text.');
    if (value.length > MAX_CHARS) fail(400, `Use ${MAX_CHARS} characters or fewer. Split a longer script into several narrations.`);
    const pieces = splitNarration(value, { dialogue });
    if (pieces.length === 0) fail(400, 'Write the narration text.');
    if (new Set(pieces.map(p => p.speaker)).size > MAX_SPEAKERS) fail(400, `A scene can have up to ${MAX_SPEAKERS} speakers.`);
    if (pieces.length > MAX_SEGMENTS) fail(400, `That is ${pieces.length} sentences. Use ${MAX_SEGMENTS} or fewer for one narration.`);
    return pieces;
  }
  const drop = async ids => { for (const id of ids) if (exists(id)) await library.remove(id).catch(() => {}); };

  /** Replace a narration's sentences. A sentence whose words are unchanged keeps its audio; the joined clip is dropped. */
  async function resegment(row, pieces) {
    const old = segmentsOf(row.id), pool = old.filter(s => exists(s.clip_id)), kept = [];
    const next = pieces.map((piece, position) => {
      const at = pool.findIndex(s => s.text === piece.text && (s.speaker ?? null) === piece.speaker);
      const reuse = at >= 0 ? pool.splice(at, 1)[0] : null;
      if (reuse) kept.push(reuse.id);
      return { id: reuse?.id ?? randomUUID(), position, ...piece, clip: reuse?.clip_id ?? null, seed: reuse?.seed ?? null };
    });
    const gone = [...pool.map(s => s.clip_id), row.final_id];
    tx(() => {
      run('DELETE FROM narration_segments WHERE narration_id=?', row.id);
      for (const s of next) run('INSERT INTO narration_segments(id,narration_id,position,text,paragraph,clip_id,seed,speaker) VALUES (?,?,?,?,?,?,?,?)', s.id, row.id, s.position, s.text, s.paragraph, s.clip, s.seed, s.speaker);
      run('UPDATE narrations SET final_id=NULL WHERE id=?', row.id);
    });
    await drop(gone);
  }

  /** Check a speaker-to-voice choice against the speakers in the script and the approved voices. Returns the pairs to save; null clears a choice. */
  function voicesFor(voices, speakers) {
    if (voices === undefined) return [];
    if (voices === null || typeof voices !== 'object' || Array.isArray(voices)) fail(400, 'Send the voices as a list of speaker names and voices.');
    return Object.entries(voices).map(([name, versionId]) => {
      if (!speakers.has(name)) fail(400, `“${name}” does not speak in this script.`);
      if (versionId !== null) { if (typeof versionId !== 'string') fail(400, 'Choose a voice for each speaker.'); profiles.forNarration(versionId); }
      return [name, versionId];
    });
  }
  const speakersOf = pieces => new Set(pieces.map(p => p.speaker).filter(Boolean));
  const saveVoices = (id, pairs) => { for (const [name, versionId] of pairs) { run('DELETE FROM narration_voices WHERE narration_id=? AND speaker=?', id, name); if (versionId) run('INSERT INTO narration_voices(narration_id,speaker,version_id) VALUES (?,?,?)', id, name, versionId); } };
  const effective = (row, mapped, segment) => (segment.speaker && mapped[segment.speaker]) || row.version_id;

  async function create({ title, versionId, text, dialogue = false, voices, language = 'en' } = {}) {
    language_(language);
    if (typeof dialogue !== 'boolean') fail(400, 'Dialogue is on or off.');
    const clean = title_(title), pieces = script(text, dialogue);
    if (typeof versionId !== 'string') fail(400, 'Choose a voice.');
    profiles.forNarration(versionId);
    const pairs = voicesFor(voices, speakersOf(pieces));
    const id = randomUUID(), at = Date.now();
    run('INSERT INTO narrations(id,title,version_id,text,final_id,created,updated,dialogue,language) VALUES (?,?,?,?,NULL,?,?,?,?)', id, clean, versionId, text, at, at, dialogue ? 1 : 0, language);
    saveVoices(id, pairs);
    await resegment(need(id), pieces);
    publish(); return view(need(id));
  }

  async function update(id, { title, text, versionId, dialogue, voices, language } = {}) {
    const row = need(id);
    if (language !== undefined) language_(language);
    if (busyId === id) fail(409, 'This narration is being spoken. Wait or cancel first.');
    if (dialogue !== undefined && typeof dialogue !== 'boolean') fail(400, 'Dialogue is on or off.');
    const wasMapped = overrides(id), before = new Map(segmentsOf(id).map(seg => [seg.id, effective(row, wasMapped, seg)]));
    const nextDialogue = dialogue ?? !!row.dialogue, nextText = text ?? row.text;
    const pieces = (nextText !== row.text || nextDialogue !== !!row.dialogue) ? script(nextText, nextDialogue) : null;
    if (versionId !== undefined && versionId !== row.version_id) profiles.forNarration(versionId);
    const pairs = voicesFor(voices, pieces ? speakersOf(pieces) : new Set(segmentsOf(id).map(seg => seg.speaker).filter(Boolean)));
    if (title !== undefined) run('UPDATE narrations SET title=?, updated=? WHERE id=?', title_(title), Date.now(), id);
    if (pieces) {
      run('UPDATE narrations SET text=?, dialogue=?, updated=? WHERE id=?', nextText, nextDialogue ? 1 : 0, Date.now(), id);
      await resegment(need(id), pieces);
      const present = speakersOf(pieces);
      for (const name of Object.keys(wasMapped)) if (!present.has(name)) run('DELETE FROM narration_voices WHERE narration_id=? AND speaker=?', id, name);
    }
    if (versionId !== undefined && versionId !== row.version_id) run('UPDATE narrations SET version_id=?, updated=? WHERE id=?', versionId, Date.now(), id);
    saveVoices(id, pairs);
    if (language !== undefined && language !== row.language) {
      // Audio made in the other language is wrong for this one, so every sentence is spoken again.
      const clips = [...segmentsOf(id).map(seg => seg.clip_id), need(id).final_id];
      tx(() => { run('UPDATE narration_segments SET clip_id=NULL WHERE narration_id=?', id); run('UPDATE narrations SET final_id=NULL, language=?, updated=? WHERE id=?', language, Date.now(), id); });
      await drop(clips);
    }
    // A sentence is spoken again only when the voice it was made in is no longer the voice it should have.
    const now = need(id), mapped = overrides(id), stale = [];
    for (const seg of segmentsOf(id)) if (seg.clip_id && before.has(seg.id) && before.get(seg.id) !== effective(now, mapped, seg)) { stale.push(seg.clip_id); run('UPDATE narration_segments SET clip_id=NULL WHERE id=?', seg.id); }
    if (stale.length) { stale.push(now.final_id); run('UPDATE narrations SET final_id=NULL WHERE id=?', id); await drop(stale); }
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
    const gaps = segs.map((s, i) => i === segs.length - 1 ? 0 : segs[i + 1].paragraph !== s.paragraph ? PARAGRAPH_GAP : segs[i + 1].speaker !== s.speaker ? TURN_GAP : SENTENCE_GAP);
    try {
      await joinWith(segs.map(s => library.file(s.clip_id).path), gaps, output);
      await library.addGenerated(finalId, { referenceId: voice.sourceAssetIds[0], generation: { engine: 'zonos3-mini', engineVersion: null, text: row.text.slice(0, 2000), language: row.language, seed: null,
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
    const voice = profiles.forNarration(row.version_id), mapped = overrides(id);
    const reference = voice.sourceAssetIds[0];
    if (!reference) fail(409, 'This voice has no reference sample.');
    const referenceOf = seg => {
      const chosen = seg.speaker && mapped[seg.speaker] ? profiles.forNarration(mapped[seg.speaker]).sourceAssetIds[0] : reference;
      return chosen ?? fail(409, `The voice for ${seg.speaker ?? 'this narration'} has no reference sample.`);
    };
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
        referenceId: reference, references: todo.map(referenceOf), language: row.language, jobName: 'Narrating', sentences: todo.map(s => s.text), seed: seed ?? 23,
        names: todo.map(s => `Narration: ${row.title}, ${s.speaker ? s.speaker + ', ' : ''}sentence ${s.position + 1}`),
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
