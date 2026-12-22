import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { rm, writeFile } from 'node:fs/promises';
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
/** Seconds one sentence takes on this computer: the middle of the last sentences this engine spoke, else a measured default. */
export function secondsPerSentence(engine, genSeconds = []) {
  const seen = genSeconds.filter(n => typeof n === 'number' && Number.isFinite(n)).sort((a, b) => a - b);
  if (seen.length) return Math.round(seen[Math.floor(seen.length / 2)]);
  return engine === 'voxcpm2' ? 370 : engine === 'voicestudio' ? 330 : 60;
}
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
export function createNarrations({ store, library, profiles, engines, voiceStudio = null, media, publish = () => {} }) {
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
  // A sentence has the clip that was approved (clip_id) and may have one waiting to be approved (pending_clip_id). Each remembers the voice version that spoke it.
  const tracked = all('PRAGMA table_info(narration_segments)').some(c => c.name === 'clip_version');
  for (const [column, type] of [['pending_clip_id', 'TEXT'], ['pending_seed', 'INTEGER'], ['clip_version', 'TEXT'], ['pending_version', 'TEXT']])
    if (!all('PRAGMA table_info(narration_segments)').some(c => c.name === column)) store.exec(`ALTER TABLE narration_segments ADD COLUMN ${column} ${type}`);
  // Sentences spoken before approvals existed count as approved, in the voice their narration had.
  if (!tracked) run(`UPDATE narration_segments AS s SET clip_version=COALESCE((SELECT v.version_id FROM narration_voices v WHERE v.narration_id=s.narration_id AND v.speaker=s.speaker), (SELECT version_id FROM narrations WHERE id=s.narration_id)) WHERE s.clip_id IS NOT NULL`);
  // Sentences asked for while another was being spoken. They wait here so a restart does not lose them.
  store.exec(`CREATE TABLE IF NOT EXISTS narration_queue(
      n INTEGER PRIMARY KEY AUTOINCREMENT, narration_id TEXT NOT NULL REFERENCES narrations(id) ON DELETE CASCADE, segment_ids TEXT, seed INTEGER, created INTEGER NOT NULL
    );`);
  // Clips that were replaced, rejected or belonged to earlier wording. They stay until the narration is deleted. text is null for a joined narration.
  store.exec(`CREATE TABLE IF NOT EXISTS narration_takes(
      id TEXT PRIMARY KEY, narration_id TEXT NOT NULL REFERENCES narrations(id) ON DELETE CASCADE,
      clip_id TEXT NOT NULL, text TEXT, speaker TEXT, language TEXT NOT NULL, seed INTEGER, version_id TEXT, rejected INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL
    );`);
  if (!all('PRAGMA table_info(narrations)').some(c => c.name === 'language')) store.exec("ALTER TABLE narrations ADD COLUMN language TEXT NOT NULL DEFAULT 'en'");
  const language_ = value => LANGUAGES.includes(value) ? value : fail(400, 'Choose English or Tagalog.');
  const exists = id => !!id && !!get('SELECT 1 FROM audio_library WHERE id=?', id);
  let busyId = null;
  // Sentences asked for while another is being spoken wait here and run one after the other. shortcut: the line is kept in memory, so a restart empties it; and a queued request that cannot start later (the narration was deleted, the voice removed) is dropped without a message.
  const queue = all('SELECT * FROM narration_queue ORDER BY n').map(q => ({ n: q.n, id: q.narration_id, body: { segmentIds: q.segment_ids ? JSON.parse(q.segment_ids) : undefined, seed: q.seed ?? undefined } })), joinLater = new Set();
  // A queued request stays saved until it has started. If another heavy job (or a lock left by a restart) is in the way, it tries again a little later.
  function start(next, tries = 0) {
    generate(next.id, next.body).then(() => run('DELETE FROM narration_queue WHERE n=?', next.n), error => {
      if (error?.status === 409 && /heavy job/i.test(error.message ?? '') && tries < 60) { queue.unshift(next); setTimeout(() => { const at = queue.indexOf(next); if (at >= 0) { queue.splice(at, 1); start(next, tries + 1); } }, 5000).unref(); return; }
      run('DELETE FROM narration_queue WHERE n=?', next.n);
    }).finally(publish).catch(() => { /* the store was closed while this waited */ });
  }
  function idle() {
    busyId = null;
    const next = queue.shift();
    if (next) setTimeout(() => start(next), 500);
    else for (const id of joinLater) { joinLater.delete(id); void joinIfComplete(id).catch(() => {}).finally(publish); }
  }

  const segmentsOf = id => all('SELECT * FROM narration_segments WHERE narration_id=? ORDER BY position', id);
  const overrides = id => Object.fromEntries(all('SELECT speaker, version_id FROM narration_voices WHERE narration_id=?', id).map(v => [v.speaker, v.version_id]));
  const voiceOf = versionId => {
    const v = get('SELECT v.version, v.state, p.name, p.state AS profile_state FROM voice_profile_versions v JOIN voice_profiles p ON p.id=v.profile_id WHERE v.id=?', versionId);
    return v ? { name: v.name, version: v.version, approved: v.state === 'approved' && v.profile_state !== 'archived' } : null;
  };
  // How long a sentence takes with this narration's voice engine, for the time estimate on the screen.
  const estimateOf = versionId => {
    const engine = get('SELECT engine FROM voice_profile_versions WHERE id=?', versionId)?.engine ?? null;
    const times = engine ? all("SELECT json_extract(metrics,'$.gen_s') AS g FROM audio_generations WHERE engine=? AND metrics IS NOT NULL ORDER BY created DESC LIMIT 20", engine).map(r => r.g) : [];
    return { engine, secondsPerSentence: secondsPerSentence(engine, times), loadSeconds: engine === 'voxcpm2' ? 110 : 0 };
  };
  const view = row => {
    const mapped = overrides(row.id);
    const segments = segmentsOf(row.id).map(s => {
      const clipId = exists(s.clip_id) ? s.clip_id : null, pendingClipId = exists(s.pending_clip_id) ? s.pending_clip_id : null;
      return { id: s.id, position: s.position, speaker: s.speaker ?? null, text: s.text, paragraph: s.paragraph, clipId, pendingClipId,
        state: pendingClipId ? 'waiting' : clipId ? 'ready' : 'empty', seed: s.seed, voiceChanged: !!clipId && !!s.clip_version && s.clip_version !== effective(row, mapped, s) };
    });
    const finalId = exists(row.final_id) ? row.final_id : null;
    const names = [...new Set(segments.map(x => x.speaker).filter(Boolean))];
    const history = all('SELECT * FROM narration_takes WHERE narration_id=? ORDER BY created DESC, rowid DESC', row.id).filter(t => exists(t.clip_id)).map(t => ({ id: t.id, clipId: t.clip_id, text: t.text, speaker: t.speaker,
      rejected: !!t.rejected, created: t.created, restorable: !!slotFor(row, t) }));
    return { id: row.id, title: row.title, versionId: row.version_id, text: row.text, created: row.created, updated: row.updated, dialogue: !!row.dialogue, language: row.language,
      speakers: names.map(name => ({ name, versionId: mapped[name] ?? row.version_id, custom: !!mapped[name], voice: voiceOf(mapped[name] ?? row.version_id), sentences: segments.filter(x => x.speaker === name).length })),
      voice: voiceOf(row.version_id), estimate: estimateOf(row.version_id), history,
      segments, finalId, state: finalId && segments.length && segments.every(s => s.clipId) ? 'ready' : 'draft', generating: busyId === row.id, queued: queue.filter(q => q.id === row.id).length };
  };
  /** The sentence an earlier clip can go back to: same words, same speaker, same language. */
  function slotFor(row, take) {
    if (take.text == null || take.language !== row.language) return null;
    return segmentsOf(row.id).find(s => s.text === take.text && (s.speaker ?? null) === (take.speaker ?? null) && s.clip_id !== take.clip_id) ?? null;
  }
  const keepTake = (row, { clip, text = null, speaker = null, seed = null, version = null, rejected = false }) => {
    if (!exists(clip)) return;
    run('DELETE FROM narration_takes WHERE narration_id=? AND clip_id=?', row.id, clip);
    run('INSERT INTO narration_takes(id,narration_id,clip_id,text,speaker,language,seed,version_id,rejected,created) VALUES (?,?,?,?,?,?,?,?,?,?)', randomUUID(), row.id, clip, text, speaker, row.language, seed, version, rejected ? 1 : 0, Date.now());
  };
  /** Move what a sentence has (approved and waiting) into the narration's history. */
  const keepSegment = (row, s) => {
    keepTake(row, { clip: s.clip_id, text: s.text, speaker: s.speaker, seed: s.seed, version: s.clip_version });
    keepTake(row, { clip: s.pending_clip_id, text: s.text, speaker: s.speaker, seed: s.pending_seed, version: s.pending_version });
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

  /** Replace a narration's sentences. A sentence whose words are unchanged keeps its audio; audio for words that are gone moves to the history. */
  function resegment(row, pieces) {
    const pool = segmentsOf(row.id);
    const next = pieces.map((piece, position) => {
      const at = pool.findIndex(s => s.text === piece.text && (s.speaker ?? null) === piece.speaker);
      const reuse = at >= 0 ? pool.splice(at, 1)[0] : null;
      return { ...(reuse ?? { id: randomUUID() }), position, ...piece };
    });
    tx(() => {
      for (const s of pool) keepSegment(row, s);
      keepTake(row, { clip: row.final_id });
      run('DELETE FROM narration_segments WHERE narration_id=?', row.id);
      for (const s of next) run('INSERT INTO narration_segments(id,narration_id,position,text,paragraph,clip_id,seed,speaker,pending_clip_id,pending_seed,clip_version,pending_version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
        s.id, row.id, s.position, s.text, s.paragraph, s.clip_id ?? null, s.seed ?? null, s.speaker, s.pending_clip_id ?? null, s.pending_seed ?? null, s.clip_version ?? null, s.pending_version ?? null);
      run('UPDATE narrations SET final_id=NULL WHERE id=?', row.id);
    });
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
    resegment(need(id), pieces);
    publish(); return view(need(id));
  }

  async function update(id, { title, text, versionId, dialogue, voices, language } = {}) {
    const row = need(id);
    if (language !== undefined) language_(language);
    if (busyId === id) fail(409, 'This narration is being spoken. Wait or cancel first.');
    if (dialogue !== undefined && typeof dialogue !== 'boolean') fail(400, 'Dialogue is on or off.');
    const wasMapped = overrides(id);
    const nextDialogue = dialogue ?? !!row.dialogue, nextText = text ?? row.text;
    const pieces = (nextText !== row.text || nextDialogue !== !!row.dialogue) ? script(nextText, nextDialogue) : null;
    if (versionId !== undefined && versionId !== row.version_id) profiles.forNarration(versionId);
    const pairs = voicesFor(voices, pieces ? speakersOf(pieces) : new Set(segmentsOf(id).map(seg => seg.speaker).filter(Boolean)));
    if (title !== undefined) run('UPDATE narrations SET title=?, updated=? WHERE id=?', title_(title), Date.now(), id);
    if (pieces) {
      run('UPDATE narrations SET text=?, dialogue=?, updated=? WHERE id=?', nextText, nextDialogue ? 1 : 0, Date.now(), id);
      resegment(need(id), pieces);
      const present = speakersOf(pieces);
      for (const name of Object.keys(wasMapped)) if (!present.has(name)) run('DELETE FROM narration_voices WHERE narration_id=? AND speaker=?', id, name);
    }
    if (versionId !== undefined && versionId !== row.version_id) run('UPDATE narrations SET version_id=?, updated=? WHERE id=?', versionId, Date.now(), id);
    saveVoices(id, pairs);
    if (language !== undefined && language !== row.language) {
      // Audio in the other language does not belong to these sentences any more. It moves to the history, where switching back finds it.
      const now = need(id);
      tx(() => {
        for (const seg of segmentsOf(id)) keepSegment(now, seg);
        keepTake(now, { clip: now.final_id });
        run('UPDATE narration_segments SET clip_id=NULL, pending_clip_id=NULL WHERE narration_id=?', id);
        run('UPDATE narrations SET final_id=NULL, language=?, updated=? WHERE id=?', language, Date.now(), id);
      });
    }
    publish(); return view(need(id));
  }

  async function remove(id) {
    const row = need(id);
    if (busyId === id) fail(409, 'This narration is being spoken. Wait or cancel first.');
    const clips = [...new Set([...segmentsOf(id).flatMap(s => [s.clip_id, s.pending_clip_id]), row.final_id, ...all('SELECT clip_id FROM narration_takes WHERE narration_id=?', id).map(t => t.clip_id)])];
    run('DELETE FROM narration_takes WHERE narration_id=?', id);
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
      await library.addGenerated(finalId, { referenceId: voice.sourceAssetIds[0], generation: { engine: voice.engine, engineVersion: voice.engineVersion ?? null, text: row.text.slice(0, 2000), language: row.language, seed: null,
        name: `Narration: ${row.title}`, settings: { narrationId: row.id, sentences: segs.length } } });
    } catch (error) { await rm(output, { force: true }); throw error; }
    tx(() => {
      keepTake(row, { clip: need(row.id).final_id });
      run('UPDATE narrations SET final_id=?, updated=? WHERE id=?', finalId, Date.now(), row.id);
    });
  }
  const joinWith = (inputs, gaps, output) => join_(inputs, gaps, output);

  /** Speak the sentences that have no audio (and any chosen ones again), then join all of them. */
  // The narration being spoken through VoiceStudio, so Cancel can stop it. shortcut: VoiceStudio itself has no way to stop a sentence it already started, so it may keep working on that one in the background until it ends.
  let studioRun = null;
  function cancel(id) {
    if (!studioRun || studioRun.id !== id) fail(409, 'This narration is not being spoken now.');
    studioRun.controller.abort(); return { cancelling: true };
  }

  async function generate(id, { segmentIds, seed } = {}) {
    const row = need(id);
    const voice = profiles.forGeneration(row.version_id), mapped = overrides(id);
    const reference = voice.sourceAssetIds[0];
    // A voice made in Voice Cloning keeps no recording: VoiceStudio holds its sample, so its clips are made without a reference file.
    if (!reference && voice.engine !== 'voicestudio') fail(409, 'This voice has no reference sample.');
    const referenceOf = seg => {
      const speaking = seg.speaker && mapped[seg.speaker] ? profiles.forGeneration(mapped[seg.speaker]) : voice;
      return speaking.sourceAssetIds[0] ?? (speaking.engine === 'voicestudio' ? null : fail(409, `The voice for ${seg.speaker ?? 'this narration'} has no reference sample.`));
    };
    if (seed !== undefined && (!Number.isInteger(seed) || seed < 0 || seed > 2 ** 31 - 1)) fail(400, 'The seed must be a whole number.');
    const segs = segmentsOf(id);
    if (segmentIds !== undefined) {
      if (!Array.isArray(segmentIds) || segmentIds.some(s => !segs.some(x => x.id === s))) fail(400, 'Choose sentences from this narration.');
    }
    if (busyId) {
      const saved = get('INSERT INTO narration_queue(narration_id, segment_ids, seed, created) VALUES (?,?,?,?) RETURNING n', id, segmentIds ? JSON.stringify(segmentIds) : null, seed ?? null, Date.now());
      queue.push({ n: saved.n, id, body: { segmentIds, seed } }); publish(); return { queued: queue.length };
    }
    const redo = new Set(segmentIds ?? []);
    const todo = segs.filter(s => redo.has(s.id) || !exists(s.clip_id) && !exists(s.pending_clip_id));
    if (todo.length === 0 && segs.some(s => !exists(s.clip_id))) fail(409, 'Listen to the sentences that are waiting, then approve or reject them.');
    if (todo.length === 0 && exists(row.final_id)) fail(409, 'Every sentence is already spoken and joined. Choose a sentence to speak again.');
    busyId = id;
    try {
      if (todo.length === 0) {
        // Only the joining is missing: no engine and no heavy job are needed.
        const jobId = jobs.startJob('Narrating', 'Joining the narration', 1);
        void joinSentences(row, voice).then(() => jobs.endJob(jobId, 'completed', 'Finished', null, 1), error => jobs.endJob(jobId, 'failed', 'Joining failed', String(error.message).slice(0, 300)))
          .finally(() => { idle(); publish(); });
        return { jobId };
      }
      const voiceVersions = todo.map(s => profiles.forGeneration(effective(row, mapped, s)));
      if (voiceVersions.some(v => v.engine === 'voicestudio')) {
        if (!voiceStudio || voiceVersions.some(v => v.engine !== 'voicestudio')) fail(409, 'This narration mixes VoiceStudio and local voice versions. Generate only one engine type at a time; existing approved audio is preserved.');
        const batchId = randomUUID();
        const lease = engines.resourceManager?.acquire('voice-generation', batchId) ?? { acquired: true };
        if (!lease.acquired) fail(409, 'Wait for the active heavy job to finish before generating this narration.');
        const heartbeat = setInterval(() => { try { engines.resourceManager?.heartbeat(batchId); } catch { /* the store was closed; nothing is left to keep alive */ } }, 10_000).unref();
        const jobId = jobs.startJob('Narrating with VoiceStudio', 'Checking the pinned model', todo.length);
        const stopper = new AbortController(); studioRun = { id, controller: stopper };
        void (async () => {
          const created = [];
          try {
            for (let i=0;i<todo.length;i++) {
              stopper.signal.throwIfAborted();
              const seg=todo[i], voice=voiceVersions[i], settings=voice.settings;
              if (!voice.modelId || !voice.externalProfileId) throw new Error(`The pinned VoiceStudio model or profile for sentence ${seg.position+1} is unavailable. Reinstall the same model before generating; WanderHub did not select another model.`);
              await voiceStudio.assertProfileMatches({ id: voice.externalProfileId, name: settings.profileName, transcript: settings.transcript });
              await voiceStudio.assertModelActive({ repoId: voice.modelId, engineId: settings.modelEngine });
              const audio=await voiceStudio.speak({ model:settings.modelEngine,input:seg.text,voice:voice.externalProfileId,response_format:'wav',language:row.language==='tl'?'Tagalog':'English',seed:(seed??23)+i },{ signal: stopper.signal });
              const clipId=randomUUID(); await writeFile(join(media,clipId),audio.bytes,{flag:'wx',mode:0o600}); created.push(clipId);
              await library.addGenerated(clipId,{referenceId:referenceOf(seg),generation:{name:`Narration: ${row.title}, sentence ${seg.position+1}`,engine:'voicestudio',engineVersion:voice.modelVersion,text:seg.text,language:row.language,seed:(seed??23)+i,settings:{modelId:voice.modelId,modelEngine:settings.modelEngine,externalProfileId:voice.externalProfileId},versionId:voice.versionId,batchId}});
              const current=segmentsOf(id).find(x=>x.id===seg.id);
              tx(()=>{keepTake(row,{clip:current.pending_clip_id,text:current.text,speaker:current.speaker,seed:current.pending_seed,version:current.pending_version});run('UPDATE narration_segments SET pending_clip_id=?,pending_seed=?,pending_version=? WHERE id=?',clipId,(seed??23)+i,effective(row,mapped,current),current.id);});
              jobs.stageJob(jobId,'Generating pending takes',i+1,todo.length); publish();
            }
            jobs.endJob(jobId,'completed','Pending takes ready',null,todo.length);
          } catch(error) {
            for (const clipId of created) if (!get('SELECT 1 FROM assets WHERE id=?',clipId)) await rm(join(media,clipId),{force:true}).catch(()=>{});
            if (stopper.signal.aborted) jobs.endJob(jobId,'cancelled','Cancelled',null,created.length);
            else jobs.endJob(jobId,'failed','Narration failed',String(error.message??'VoiceStudio could not generate the narration.').slice(0,300));
          } finally { studioRun = null; clearInterval(heartbeat); engines.resourceManager?.release(batchId); idle(); publish(); }
        })();
        return { jobId };
      }
      if (voiceVersions.some(v => v.engine !== voiceVersions[0].engine)) fail(409, 'Generate one local voice engine type at a time.');
      if (voiceVersions.some(v => v.engine === 'voxcpm2' && v.modelVersion !== voiceVersions[0].modelVersion)) fail(409, 'The pinned model revisions differ.');
      if (voiceVersions[0].engine === 'voxcpm2' && voiceVersions[0].modelVersion !== (await import('./engines/voxcpm2.mjs')).VOX_REVISION) fail(409, 'The pinned VoxCPM2 revision is unavailable.');
      const started = await engines.speak({
        engine: voiceVersions[0].engine, referenceId: reference, references: todo.map(referenceOf), language: row.language, jobName: 'Narrating',
        provenance: todo.map(s => { const v = profiles.forGeneration(effective(row, mapped, s)); return { narrationId: id, voiceVersionId: v.versionId, voiceName: v.profileName, voiceVersion: v.version }; }), sentences: todo.map(s => s.text), seed: seed ?? 23,
        names: todo.map(s => `Narration: ${row.title}, ${s.speaker ? s.speaker + ', ' : ''}sentence ${s.position + 1}`),
        onClip: async (index, clipId) => {
          const seg = segmentsOf(id).find(s => s.id === todo[index].id);
          tx(() => {
            keepTake(row, { clip: seg.pending_clip_id, text: seg.text, speaker: seg.speaker, seed: seg.pending_seed, version: seg.pending_version });
            run('UPDATE narration_segments SET pending_clip_id=?, pending_seed=?, pending_version=? WHERE id=?', clipId, seed ?? 23, effective(row, mapped, seg), seg.id);
          });
        },
        onSettled: () => { if (busyId === id) idle(); },
      });
      return started;
    } catch (error) { idle(); throw error; }
  }

  /** Join the approved sentences once every one of them has audio. No engine is involved; the previous joined clip is kept in the history. */
  async function joinIfComplete(id) {
    const row = need(id);
    if (!segmentsOf(id).every(s => exists(s.clip_id))) return;
    const jobId = jobs.startJob('Narrating', 'Joining the narration', 1);
    busyId = id;
    try {
      const pinned = get('SELECT engine, engine_version FROM voice_profile_versions WHERE id=?', row.version_id);
      await joinSentences(row, { sourceAssetIds: [profiles.referenceOf(row.version_id)], engine: pinned.engine, engineVersion: pinned.engine_version }); jobs.endJob(jobId, 'completed', 'Finished', null, 1); }
    catch (error) { jobs.endJob(jobId, 'failed', 'Joining failed', String(error.message).slice(0, 300)); throw error; }
    finally { idle(); }
  }
  function chosen(id, segmentIds) {
    const segs = segmentsOf(id);
    if (segmentIds !== undefined && (!Array.isArray(segmentIds) || segmentIds.some(x => !segs.some(s => s.id === x)))) fail(400, 'Choose sentences from this narration.');
    const waiting = segs.filter(s => exists(s.pending_clip_id) && (segmentIds === undefined || segmentIds.includes(s.id)));
    if (!waiting.length) fail(409, 'No sentence is waiting for a decision.');
    return waiting;
  }
  async function approve(id, { segmentIds } = {}) {
    const row = need(id);
    const waiting = chosen(id, segmentIds);
    tx(() => {
      for (const s of waiting) {
        keepTake(row, { clip: s.clip_id, text: s.text, speaker: s.speaker, seed: s.seed, version: s.clip_version });
        run('UPDATE narration_segments SET clip_id=pending_clip_id, seed=pending_seed, clip_version=pending_version, pending_clip_id=NULL, pending_seed=NULL, pending_version=NULL WHERE id=?', s.id);
      }
    });
    if (busyId) joinLater.add(id); else await joinIfComplete(id);
    publish(); return view(need(id));
  }
  async function reject(id, { segmentIds } = {}) {
    const row = need(id);
    const waiting = chosen(id, segmentIds);
    tx(() => {
      for (const s of waiting) {
        keepTake(row, { clip: s.pending_clip_id, text: s.text, speaker: s.speaker, seed: s.pending_seed, version: s.pending_version, rejected: true });
        run('UPDATE narration_segments SET pending_clip_id=NULL, pending_seed=NULL, pending_version=NULL WHERE id=?', s.id);
      }
    });
    publish(); return view(need(id));
  }
  async function restore(id, { takeId } = {}) {
    const row = need(id);
    if (busyId) fail(409, 'A narration is being spoken. Wait or cancel first.');
    const take = get('SELECT * FROM narration_takes WHERE id=? AND narration_id=?', String(takeId ?? ''), id);
    if (!take || !exists(take.clip_id)) fail(404, 'That earlier audio does not exist.');
    const seg = slotFor(row, take) ?? fail(409, 'That audio says different words or is in another language. Change the text or language back first.');
    tx(() => {
      run('DELETE FROM narration_takes WHERE id=?', take.id);
      keepTake(row, { clip: seg.clip_id, text: seg.text, speaker: seg.speaker, seed: seg.seed, version: seg.clip_version });
      run('UPDATE narration_segments SET clip_id=?, seed=?, clip_version=? WHERE id=?', take.clip_id, take.seed, take.version_id, seg.id);
    });
    await joinIfComplete(id);
    publish(); return view(need(id));
  }

  // After a restart the saved line starts again, one sentence group at a time.
  if (queue.length) setTimeout(() => { if (!busyId) idle(); }, 1000);
  return { list: () => all('SELECT * FROM narrations ORDER BY updated DESC, created DESC').map(view), create, update, remove, generate, cancel, approve, reject, restore };
}
