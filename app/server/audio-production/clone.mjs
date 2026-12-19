import { VOX_REVISION, VOX_VERSION } from './engines/voxcpm2.mjs';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { AudioProductionError } from './profiles.mjs';
import { createGlobalJobs } from './jobs.mjs';

const fail = (status, message) => { throw new AudioProductionError(status, message); };

/**
 * The guided clone: Upload, Sample, Test, Approve. A clone in progress is a row that remembers what has been chosen so far.
 * The step is worked out from what exists, never stored, so closing the app or deleting a file leaves it in a step that is true.
 */
export function createVoiceClones({ store, library, profiles, engines, voiceStudio = null, media, publish = () => {}, now = () => Date.now() }) {
  const { get, all, run } = store;
  store.exec(`CREATE TABLE IF NOT EXISTS voice_clones(
    id TEXT PRIMARY KEY, profile_id TEXT, owns_profile INTEGER NOT NULL DEFAULT 0, recording_id TEXT, version_id TEXT, owns_version INTEGER NOT NULL DEFAULT 0,
    heard_batch TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL)`);
  const busy = new Set();
  const studioRuns = new Set();
  const jobs = createGlobalJobs({ store, publish, now });

  const file = id => { try { return id ? library.entry(id) : null; } catch { return null; } };
  const profileOf = id => id ? get('SELECT * FROM voice_profiles WHERE id=?', id) ?? null : null;
  const versionOf = id => id ? get('SELECT * FROM voice_profile_versions WHERE id=?', id) ?? null : null;
  const set = (id, fields) => run(`UPDATE voice_clones SET ${Object.keys(fields).map(k => k + '=?').join(', ')}, updated=? WHERE id=?`, ...Object.values(fields), now(), id);

  function view(row) {
    const profile = profileOf(row.profile_id), version = versionOf(row.version_id);
    const recording = file(row.recording_id), audio = recording?.kind === 'video' ? file(recording.derivedId) : recording;
    const clips = version && row.heard_batch ? all(`SELECT g.id, g.text FROM audio_generations g JOIN audio_library l ON l.id=g.id
      WHERE g.version_id=? AND g.batch_id=? ORDER BY g.created, g.rowid`, version.id, row.heard_batch).map(c => ({ id: c.id, text: c.text })) : [];
    const sampleId = version ? JSON.parse(version.source_asset_ids)[0] : null, sample = file(sampleId);
    const step = version ? (clips.length ? 'approve' : 'test') : audio?.status === 'ready' && audio.kind === 'audio' ? 'sample' : 'upload';
    const brief = e => e ? { id: e.id, name: e.name, kind: e.kind, status: e.status, detail: e.detail, duration: e.duration, jobId: e.jobId } : null;
    return { id: row.id, step, profileId: profile?.id ?? null, name: profile?.name ?? '',
      improving: !!profile && !!get('SELECT 1 FROM voice_profile_versions WHERE profile_id=? AND approved_at IS NOT NULL', profile.id),
      recording: brief(recording), audio: brief(audio?.kind === 'audio' ? audio : null), versionId: version?.id ?? null, engine: version?.engine ?? 'zonos3-mini', modelId: version?.model_id ?? null, sample: brief(sample), clips, updated: row.updated };
  }
  function need(id) {
    const row = get('SELECT * FROM voice_clones WHERE id=?', id) ?? fail(404, 'That unfinished voice does not exist any more.');
    if (busy.has(id)) fail(409, 'Wait for the previous step to finish.');
    return row;
  }
  /** Clones whose voice was deleted or finished somewhere else are over. */
  function prune() {
    for (const row of all('SELECT * FROM voice_clones WHERE profile_id IS NOT NULL')) {
      const version = versionOf(row.version_id);
      if (!profileOf(row.profile_id) || version?.approved_at != null) run('DELETE FROM voice_clones WHERE id=?', row.id);
    }
  }
  const list = () => { prune(); return all('SELECT * FROM voice_clones ORDER BY updated DESC, rowid DESC').map(view); };

  function start({ profileId } = {}) {
    prune();
    let versionId = null, batch = null;
    if (profileId !== undefined) {
      const profile = profileOf(String(profileId)) ?? fail(404, 'That voice does not exist.');
      if (profile.state === 'archived') fail(409, 'This voice is archived. Restore it first.');
      if (get('SELECT 1 FROM voice_profile_versions WHERE profile_id=? AND revoked_at IS NOT NULL', profile.id)) fail(409, 'Permission to use this voice was revoked, so it cannot be cloned again.');
      const existing = get('SELECT * FROM voice_clones WHERE profile_id=?', profile.id);
      if (existing) return view(existing);
      // A version made before and never approved is picked up where it was.
      const open = get(`SELECT * FROM voice_profile_versions WHERE profile_id=? AND approved_at IS NULL AND state IN ('draft','tested')
        AND consent_confirmed_at IS NOT NULL AND source_asset_ids != '[]' ORDER BY version DESC LIMIT 1`, profile.id);
      if (open) {
        versionId = open.id;
        if (open.state === 'tested') batch = get(`SELECT g.batch_id AS b FROM audio_generations g JOIN audio_library l ON l.id=g.id WHERE g.version_id=? AND g.batch_id IS NOT NULL ORDER BY g.created DESC, g.rowid DESC LIMIT 1`, open.id)?.b ?? null;
      }
    }
    const id = randomUUID(), at = now();
    run('INSERT INTO voice_clones(id,profile_id,version_id,heard_batch,created,updated) VALUES (?,?,?,?,?,?)', id, profileId ?? null, versionId, batch, at, at);
    publish(); return view(need(id));
  }

  function choose(id, { recordingId } = {}) {
    const row = need(id);
    if (versionOf(row.version_id)) fail(409, 'This voice is already being tested. Choose “Try another sample” to use something else.');
    const entry = file(typeof recordingId === 'string' ? recordingId : null) ?? fail(400, 'Choose a recording or a video from your library.');
    if (entry.kind !== 'video' && !['original', 'extracted'].includes(entry.role)) fail(400, 'Choose a recording or a video, not a sample or generated audio.');
    set(id, { recording_id: entry.id });
    publish(); return view(need(id));
  }

  /** Keep the chosen part as the reference, record the permission, and make the voice version to test. */
  async function sample(id, { start: from, end, name, consent, engine = 'zonos3-mini', modelId, modelVersion, modelEngine, transcript, language = 'en' } = {}) {
    const row = need(id), now_ = view(row);
    if (now_.step !== 'sample') fail(409, now_.step === 'upload' ? 'Add a recording first.' : 'A sample was already chosen for this voice.');
    if (!consent || consent.confirmed !== true || typeof consent.statement !== 'string' || !consent.statement.trim()) fail(400, 'Confirm that you have permission to use this voice first.');
    if (consent.statement.trim().length > 500) fail(400, 'The consent statement must be 500 characters or fewer.');
    let profile = profileOf(row.profile_id);
    const clean = typeof name === 'string' ? name.trim() : '';
    if (!profile && !clean) fail(400, 'Give the voice a name.');
    if (clean.length > 80) fail(400, 'A name must be 80 characters or fewer.');
    if (profile?.state === 'archived') fail(409, 'This voice is archived. Restore it first.');
    if (!['zonos3-mini','voxcpm2','voicestudio'].includes(engine)) fail(400, 'Choose a supported voice engine.');
    if (engine === 'voicestudio' && (!voiceStudio || !modelId || !modelEngine || !transcript?.trim())) fail(400, 'For VoiceStudio cloning, choose an installed model engine and include the reference transcript.');
    busy.add(id);
    try {
      if (engine === 'voxcpm2' && (await engines.vox.status()).state !== 'ready') fail(409, 'Install VoxCPM2 first.');
      if (engine === 'voicestudio') await voiceStudio.assertModelActive({ repoId: modelId, engineId: modelEngine });
      const round = t => Math.round(t * 100) / 100;
      const saved = Number.isFinite(from) && Number.isFinite(end)
        ? library.entry(now_.audio.id).samples.find(s => s.start === round(from) && s.end === round(end)) : null;
      const sampleId = saved ? saved.id : (await library.createSample(now_.audio.id, { start: from, end })).id;
      let owns = row.owns_profile;
      if (!profile) { profile = { id: profiles.create({ name: clean, language: 'en' }).id }; owns = 1; }
      let externalProfileId = null;
      if (engine === 'voicestudio') {
        const ref = file(sampleId);
        const external = await voiceStudio.createProfile({ name: clean || profile.name, audio: await readFile(join(media, sampleId)), filename: ref?.name ?? 'reference.wav', transcript, language: language === 'fil' ? 'Filipino' : language === 'tl' ? 'Tagalog' : 'English', engine: modelEngine });
        externalProfileId = external.id;
      }
      const version = profiles.addVersion(profile.id, { engine, engineVersion: engine === 'voicestudio' ? 'external' : engine === 'voxcpm2' ? VOX_VERSION : null,
        modelId: engine === 'voicestudio' ? modelId : engine === 'voxcpm2' ? 'openbmb/VoxCPM2' : null, modelVersion: engine === 'voicestudio' ? modelVersion : engine === 'voxcpm2' ? VOX_REVISION : null, externalProfileId,
        settings: engine === 'voicestudio' ? { modelEngine, transcript: transcript.trim(), profileName: clean || profile.name, language } : {}, sourceAssetIds: [sampleId], consent });
      set(id, { profile_id: profile.id, owns_profile: owns, version_id: version.id, owns_version: 1, heard_batch: null });
    } finally { busy.delete(id); }
    publish(); return view(need(id));
  }

  async function test(id) {
    const row = need(id);
    if (!versionOf(row.version_id)) fail(409, 'Choose a sample and confirm permission first.');
    // Each try after the first uses another seed, so “Generate again” gives a different reading.
    const seed = row.heard_batch ? Math.floor(Math.random() * 1_000_000) : 23;
    const sentences = engines.cloneScript;
    const version = versionOf(row.version_id);
    if (version.engine !== 'voicestudio') {
      const started = await engines.testVersion(row.version_id, { sentences, seed }, batchId => set(id, { heard_batch: batchId }));
      return { jobId: started.jobId };
    }
    if (!voiceStudio || !version.external_profile_id || !version.model_id) fail(409, 'This VoiceStudio voice version is incomplete. Create a new version with its original model installed.');
    const settings = JSON.parse(version.settings || '{}');
    await voiceStudio.assertProfileMatches({ id: version.external_profile_id, name: settings.profileName, transcript: settings.transcript });
    await voiceStudio.assertModelActive({ repoId: version.model_id, engineId: settings.modelEngine });
    if (studioRuns.has(id)) fail(409, 'A VoiceStudio voice test is already running.');
    const batchId = randomUUID(), jobId = jobs.startJob('Testing VoiceStudio voice', 'Generating test clips', sentences.length);
    const lease = engines.resourceManager?.acquire('voice-generation', batchId) ?? { acquired: true };
    if (!lease.acquired) { jobs.endJob(jobId,'failed','Could not start','Another heavy job is active.'); fail(409, 'Wait for the active heavy job to finish before testing this voice.'); }
    const heartbeat = setInterval(() => engines.resourceManager?.heartbeat(batchId),10_000);
    studioRuns.add(id); set(id, { heard_batch: batchId });
    void (async () => {
      const created = [];
      try {
        for (let i=0;i<sentences.length;i++) {
          const sentence = sentences[i], clipId = randomUUID();
          const settings = JSON.parse(version.settings || '{}');
          const result = await voiceStudio.speak({ model: settings.modelEngine, input: sentence, voice: version.external_profile_id, response_format: 'wav', language: settings.language === 'fil' ? 'Filipino' : settings.language === 'tl' ? 'Tagalog' : 'English', seed: seed + i });
          await writeFile(join(media, clipId), result.bytes, { flag: 'wx', mode: 0o600 });
          created.push(clipId);
          await library.addGenerated(clipId, { referenceId: JSON.parse(version.source_asset_ids)[0], generation: { name: `VoiceStudio test ${i + 1}`, engine: 'voicestudio', engineVersion: version.model_version, text: sentence, language: settings.language ?? 'en', seed: seed+i, settings: { modelId: version.model_id, modelEngine: settings.modelEngine, externalProfileId: version.external_profile_id }, versionId: version.id, batchId } });
          jobs.stageJob(jobId, 'Generating test clips', i+1, sentences.length);
        }
        profiles.markTested(version.id); jobs.endJob(jobId, 'completed', 'Test clips ready', null, sentences.length);
      } catch (error) {
        for (const clipId of created) if (!get('SELECT 1 FROM assets WHERE id=?',clipId)) await rm(join(media,clipId),{force:true}).catch(()=>{});
        jobs.endJob(jobId, 'failed', 'Voice test failed', String(error.message ?? 'VoiceStudio could not generate this test.').slice(0,300));
      }
      finally { clearInterval(heartbeat); engines.resourceManager?.release(batchId); studioRuns.delete(id); publish(); }
    })();
    return { jobId };
  }

  const speaking = row => !!row.version_id && (studioRuns.has(row.id) || !!engines.running()?.versionIds.includes(row.version_id));
  function approve(id) {
    const row = need(id);
    if (speaking(row)) fail(409, 'Wait until the voice has finished speaking.');
    if (view(row).step !== 'approve') fail(409, 'Listen to the voice before approving it.');
    const profileId = row.profile_id;
    profiles.approveHeard(row.version_id);
    run('DELETE FROM voice_clones WHERE id=?', id);
    publish(); return profiles.list().find(p => p.id === profileId);
  }

  function back(id) {
    const row = need(id);
    if (!versionOf(row.version_id)) fail(409, 'No sample has been chosen yet.');
    if (speaking(row)) fail(409, 'Wait until the voice has finished speaking, or cancel first.');
    if (row.owns_version) profiles.discardVersion(row.version_id);
    set(id, { version_id: null, owns_version: 0, heard_batch: null });
    publish(); return view(need(id));
  }

  /** Give up on a clone. What it made and nothing else uses goes with it: the unapproved version, and the voice if it was new. Files stay. */
  function discard(id) {
    const row = need(id);
    if (speaking(row)) fail(409, 'Wait until the voice has finished speaking, or cancel first.');
    if (row.owns_version && versionOf(row.version_id)) profiles.discardVersion(row.version_id);
    if (row.owns_profile && profileOf(row.profile_id) && !get('SELECT 1 FROM voice_profile_versions WHERE profile_id=?', row.profile_id)) profiles.remove(row.profile_id);
    run('DELETE FROM voice_clones WHERE id=?', id);
    publish(); return { removed: id };
  }

  return { list, start, choose, sample, test, approve, back, discard };
}
