import { randomUUID } from 'node:crypto';

/** Version of the wording and fields stored with a consent confirmation. Raise it when the consent record changes. */
export const CONSENT_RECORD_VERSION = 1;

/** What a voice must show before it is approved: enough clips that a person listened to and rated, and ratings that are not poor. */
export const MIN_REVIEWED = 3, MIN_AVERAGE = 3.5;

export class AudioProductionError extends Error {
  constructor(status, message, dependencies) { super(message); this.status = status; if (dependencies) this.dependencies = dependencies; }
}
const fail = (status, message) => { throw new AudioProductionError(status, message); };

const text = (value, name, max) => {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (!clean) fail(400, `${name} is required.`);
  if (clean.length > max) fail(400, `${name} must be ${max} characters or fewer.`);
  return clean;
};

/**
 * Global voice profiles: a named voice, its versions, the library files it was made from, and a consent record.
 * The consent record is a declared permission with a server time stamp. It does not verify who is speaking.
 */
export function createVoiceProfiles({ store, now = () => Date.now(), dependencies = () => [] }) {
  const { get, all, run, tx } = store;
  // Voice testing (phase 5): when a version was last tested, and the reason given if it was approved without meeting the checks.
  for (const [column, type] of [['tested_at', 'INTEGER'], ['approval_note', 'TEXT'], ['revoked_at', 'INTEGER']])
    if (!all('PRAGMA table_info(voice_profile_versions)').some(c => c.name === column)) store.exec(`ALTER TABLE voice_profile_versions ADD COLUMN ${column} ${type}`);
  // Who the voice belongs to: a gender and an age group, both optional.
  for (const column of ['gender', 'age_group'])
    if (!all('PRAGMA table_info(voice_profiles)').some(c => c.name === column)) store.exec(`ALTER TABLE voice_profiles ADD COLUMN ${column} TEXT`);
  const GENDERS = ['male', 'female'], AGE_GROUPS = ['adult', 'child'];
  const trait = (value, allowed, name) => value == null ? null : allowed.includes(value) ? value : fail(400, `${name} must be ${allowed.join(' or ')}, or left empty.`);
  for (const [column, type] of [['model_id', 'TEXT'], ['model_version', 'TEXT'], ['external_profile_id', 'TEXT']])
    if (!all('PRAGMA table_info(voice_profile_versions)').some(c => c.name === column)) store.exec(`ALTER TABLE voice_profile_versions ADD COLUMN ${column} ${type}`);

  /** Test clips of one version and how they were rated, with what is still missing before approval. */
  function testsOf(versionId) {
    let rows = [];
    try { rows = all('SELECT naturalness, similarity FROM audio_generations WHERE version_id=?', versionId); } catch { /* the library has not made its tables yet */ }
    const reviewed = rows.filter(r => r.naturalness != null && r.similarity != null);
    const mean = key => reviewed.length ? Math.round(reviewed.reduce((n, r) => n + r[key], 0) / reviewed.length * 100) / 100 : null;
    const naturalness = mean('naturalness'), similarity = mean('similarity'), reasons = [];
    if (reviewed.length < MIN_REVIEWED) reasons.push(`Listen to and rate at least ${MIN_REVIEWED} test clips first (${reviewed.length} rated so far).`);
    if (reviewed.some(r => r.naturalness === 1 || r.similarity === 1)) reasons.push('A clip was rated 1, which means a clear fault. Test again or fix the reference.');
    if (naturalness !== null && naturalness < MIN_AVERAGE) reasons.push(`The average naturalness is ${naturalness}; it needs to be ${MIN_AVERAGE} or more.`);
    if (similarity !== null && similarity < MIN_AVERAGE) reasons.push(`The average similarity is ${similarity}; it needs to be ${MIN_AVERAGE} or more.`);
    return { clips: rows.length, reviewed: reviewed.length, naturalness, similarity, ready: reasons.length === 0, reasons };
  }

  const versionOut = row => ({
    id: row.id, profileId: row.profile_id, version: row.version, state: row.state,
    engine: row.engine, engineVersion: row.engine_version,
    modelId: row.model_id ?? null, modelVersion: row.model_version ?? null, externalProfileId: row.external_profile_id ?? null,
    settings: JSON.parse(row.settings), sourceAssetIds: JSON.parse(row.source_asset_ids),
    consent: row.consent_confirmed_at == null ? null
      : { confirmedAt: row.consent_confirmed_at, statement: row.consent_statement, recordVersion: row.consent_record_version },
    created: row.created, approvedAt: row.approved_at, revokedAt: row.revoked_at ?? null, testedAt: row.tested_at ?? null, approvalNote: row.approval_note ?? null, tests: testsOf(row.id),
  });
  const profileOut = row => ({
    id: row.id, name: row.name, language: row.language, state: row.state, created: row.created, updated: row.updated,
    gender: row.gender ?? null, ageGroup: row.age_group ?? null,
    versions: all('SELECT * FROM voice_profile_versions WHERE profile_id=? ORDER BY version DESC', row.id).map(versionOut),
  });
  const need = id => get('SELECT * FROM voice_profiles WHERE id=?', id) ?? fail(404, 'That voice profile does not exist.');

  const list = () => all('SELECT * FROM voice_profiles ORDER BY updated DESC, created DESC').map(profileOut);

  function create({ name, language, gender, ageGroup } = {}) {
    const clean = text(name, 'A name', 80);
    const sex = trait(gender, GENDERS, 'The gender'), age = trait(ageGroup, AGE_GROUPS, 'The age group');
    const code = typeof language === 'string' ? language.trim() : 'en';
    if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(code)) fail(400, 'The language must be a code such as en or fil.');
    const id = randomUUID(), at = now();
    run('INSERT INTO voice_profiles(id,name,language,state,created,updated,gender,age_group) VALUES (?,?,?,?,?,?,?,?)', id, clean, code, 'draft', at, at, sex, age);
    return profileOut(get('SELECT * FROM voice_profiles WHERE id=?', id));
  }

  function addVersion(profileId, { engine, engineVersion, modelId = null, modelVersion = null, externalProfileId = null, settings, sourceAssetIds, consent } = {}) {
    const profile = need(profileId);
    if (profile.state === 'archived') fail(409, 'This voice profile is archived.');
    const engineName = text(engine, 'The engine', 60);
    if (!consent || consent.confirmed !== true) fail(400, 'Confirm that you have permission to use this voice before saving it.');
    const statement = text(consent.statement, 'The consent statement', 500);
    const sources = Array.isArray(sourceAssetIds) ? sourceAssetIds : fail(400, 'Source files must be a list.');
    for (const sourceId of sources) {
      if (typeof sourceId !== 'string' || !get("SELECT 1 FROM assets WHERE id=? AND owner='global'", sourceId))
        fail(400, 'A source file was not found in the audio library.');
    }
    const id = randomUUID(), at = now();
    tx(() => {
      const next = (get('SELECT max(version) AS v FROM voice_profile_versions WHERE profile_id=?', profileId).v ?? 0) + 1;
      run(`INSERT INTO voice_profile_versions(id,profile_id,version,state,engine,engine_version,model_id,model_version,external_profile_id,settings,source_asset_ids,
          consent_confirmed_at,consent_statement,consent_record_version,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, profileId, next, 'draft', engineName, typeof engineVersion === 'string' ? engineVersion.slice(0, 60) : null,
        typeof modelId === 'string' ? modelId.slice(0, 200) : null, typeof modelVersion === 'string' ? modelVersion.slice(0, 100) : null,
        typeof externalProfileId === 'string' ? externalProfileId.slice(0, 200) : null,
        JSON.stringify(settings && typeof settings === 'object' ? settings : {}), JSON.stringify(sources), at, statement, CONSENT_RECORD_VERSION, at);
      run('UPDATE voice_profiles SET updated=? WHERE id=?', at, profileId);
    });
    return versionOut(get('SELECT * FROM voice_profile_versions WHERE id=?', id));
  }

  function approve(versionId, { override = false, reason } = {}) {
    return decide(versionId, { override, reason });
  }
  /** Approval from the guided clone: the person listened to the test clips and said they sound right. Ratings are optional, but a rating that says it sounds wrong still counts. */
  function approveHeard(versionId) { return decide(versionId, { heard: true }); }
  function discardVersion(versionId) {
    run("DELETE FROM voice_profile_versions WHERE id=? AND approved_at IS NULL", versionId);
  }

  function decide(versionId, { override = false, reason, heard = false } = {}) {
    const row = get('SELECT * FROM voice_profile_versions WHERE id=?', versionId) ?? fail(404, 'That voice version does not exist.');
    if (!['draft', 'tested'].includes(row.state)) fail(409, `This version is already ${row.state}.`);
    if (row.consent_confirmed_at == null) fail(409, 'This version has no consent record.');
    if (row.revoked_at != null) fail(409, 'Permission to use this voice was revoked.');
    const tests = testsOf(versionId), problems = row.state === 'tested' ? tests.reasons : ['Test the voice first: speak a few sentences in it and rate them.'];
    let note = null;
    if (heard && row.state === 'tested') {
      const faults = tests.reviewed ? tests.reasons.filter(r => !r.startsWith('Listen to and rate')) : [];
      if (faults.length) fail(409, faults.join(' '));
      note = 'Approved after listening to the test sentences.';
    } else if (problems.length) {
      if (override !== true) fail(409, problems.join(' '));
      const why = typeof reason === 'string' ? reason.trim() : '';
      if (why.length < 10 || why.length > 300) fail(400, 'Explain in 10 to 300 characters why this voice is approved without meeting the checks.');
      note = `Approved without meeting the checks (${problems.join(' ')}) Reason given: ${why}`;
    }
    const at = now();
    tx(() => {
      run("UPDATE voice_profile_versions SET state='retired' WHERE profile_id=? AND state='approved'", row.profile_id);
      run("UPDATE voice_profile_versions SET state='approved', approved_at=?, approval_note=? WHERE id=?", at, note, versionId);
      run("UPDATE voice_profiles SET state='approved', updated=? WHERE id=?", at, row.profile_id);
    });
    return versionOut(get('SELECT * FROM voice_profile_versions WHERE id=?', versionId));
  }

  /** What a voice test needs to know about a version. Throws when the version or its profile cannot be tested. */
  function forTest(versionId) {
    const row = get('SELECT * FROM voice_profile_versions WHERE id=?', versionId) ?? fail(404, 'That voice version does not exist.');
    const profile = get('SELECT * FROM voice_profiles WHERE id=?', row.profile_id);
    if (profile.state === 'archived') fail(409, 'This voice profile is archived.');
    if (row.revoked_at != null) fail(409, 'Permission to use this voice was revoked, so no new audio can be made with it.');
    if (!['draft', 'tested'].includes(row.state)) fail(409, `This version is already ${row.state}.`);
    if (!/^en(-|$)/.test(profile.language)) fail(400, 'Only English has been checked so far, so only English voices can be tested.');
    return { versionId, profileId: profile.id, language: 'en', engine: row.engine, modelVersion: row.model_version ?? null, sourceAssetIds: JSON.parse(row.source_asset_ids), state: row.state };
  }
  /** What narrating needs from a version: it must be the approved one of an English voice. */
  function forNarration(versionId) {
    const row = get('SELECT * FROM voice_profile_versions WHERE id=?', versionId) ?? fail(404, 'That voice version does not exist.');
    const profile = get('SELECT * FROM voice_profiles WHERE id=?', row.profile_id);
    if (row.revoked_at != null) fail(409, 'Permission to use this voice was revoked, so no new audio can be made with it.');
    if (row.state !== 'approved' || profile.state === 'archived') fail(409, 'Choose an approved voice. Test and approve it first.');
    if (!/^(en|tl)(-|$)/.test(profile.language)) fail(400, 'Only English and Tagalog voices can narrate.');
    return { versionId, profileName: profile.name, version: row.version, engine: row.engine, engineVersion: row.engine_version,
      modelId: row.model_id ?? null, modelVersion: row.model_version ?? null, externalProfileId: row.external_profile_id ?? null,
      settings: JSON.parse(row.settings), sourceAssetIds: JSON.parse(row.source_asset_ids) };
  }
  /**
   * What speaking more audio in a version that is already in use needs. A version that was approved keeps working for whatever chose it,
   * also after a newer version is approved and after the voice is archived. Revoked permission stops it.
   */
  function forGeneration(versionId) {
    const row = get('SELECT * FROM voice_profile_versions WHERE id=?', versionId) ?? fail(404, 'That voice version does not exist.');
    if (row.revoked_at != null) fail(409, 'Permission to use this voice was revoked, so no new audio can be made with it.');
    if (row.approved_at == null || !['approved', 'retired'].includes(row.state)) fail(409, 'Choose an approved voice. Test and approve it first.');
    const profile = get('SELECT * FROM voice_profiles WHERE id=?', row.profile_id);
    if (!/^(en|tl)(-|$)/.test(profile.language)) fail(400, 'Only English and Tagalog voices can narrate.');
    return { versionId, profileId: profile.id, profileName: profile.name, version: row.version,
      engine: row.engine, engineVersion: row.engine_version, modelId: row.model_id ?? null,
      modelVersion: row.model_version ?? null, externalProfileId: row.external_profile_id ?? null,
      settings: JSON.parse(row.settings), sourceAssetIds: JSON.parse(row.source_asset_ids) };
  }
  const referenceOf = versionId => { const row = get('SELECT source_asset_ids FROM voice_profile_versions WHERE id=?', versionId); return row ? JSON.parse(row.source_asset_ids)[0] ?? null : null; };
  /** The voices a video can newly be narrated in: the approved version of each English voice that is neither archived nor revoked. */
  // A Filipino video can use Tagalog profiles as well as English ones (English stays the checked language); an English video, English only.
  const offered = (language = 'en') => all(`SELECT v.id, v.profile_id AS profileId, p.name, v.engine, v.model_id AS modelId, p.gender, p.age_group AS ageGroup, p.updated FROM voice_profile_versions v JOIN voice_profiles p ON p.id=v.profile_id
      WHERE v.state='approved' AND v.revoked_at IS NULL AND p.state='approved' AND (p.language='en' OR p.language LIKE 'en-%' OR (? AND p.language='tl')) ORDER BY p.name, p.created`, language === 'tl' ? 1 : 0);
  /** How a version that something already chose is doing now. Null when it no longer exists. */
  function describe(versionId) {
    const row = get(`SELECT v.*, p.name, p.state AS profile_state FROM voice_profile_versions v JOIN voice_profiles p ON p.id=v.profile_id WHERE v.id=?`, versionId);
    if (!row) return null;
    const state = row.revoked_at != null ? 'revoked' : row.profile_state === 'archived' ? 'archived' : row.state === 'retired' ? 'historical' : row.state === 'approved' ? 'ready' : 'unfinished';
    return { name: row.name, version: row.version, state, engine: row.engine, modelId: row.model_id ?? null, sampleId: JSON.parse(row.source_asset_ids)[0] ?? null };
  }
  /** The approved version that a video pinned to this one could move to. Null when there is none, or the voice is archived or revoked. */
  function newerThan(versionId) {
    const row = get('SELECT * FROM voice_profile_versions WHERE id=?', versionId);
    if (!row || row.revoked_at != null) return null;
    return get(`SELECT v.id FROM voice_profile_versions v JOIN voice_profiles p ON p.id=v.profile_id
      WHERE v.profile_id=? AND v.version>? AND v.state='approved' AND v.revoked_at IS NULL AND p.state='approved'`, row.profile_id, row.version)?.id ?? null;
  }
  /** A finished test marks a version that was only a draft as tested. */
  function markTested(versionId) { run("UPDATE voice_profile_versions SET state='tested', tested_at=? WHERE id=? AND state IN ('draft','tested')", now(), versionId); }

  function archive(profileId) {
    need(profileId);
    run("UPDATE voice_profiles SET state='archived', updated=? WHERE id=?", now(), profileId);
    return profileOut(get('SELECT * FROM voice_profiles WHERE id=?', profileId));
  }

  /** Rename a profile. Its versions, consent records and tests are not touched. */
  function rename(profileId, { name } = {}) {
    need(profileId);
    run('UPDATE voice_profiles SET name=?, updated=? WHERE id=?', text(name, 'A name', 80), now(), profileId);
    return profileOut(get('SELECT * FROM voice_profiles WHERE id=?', profileId));
  }

  /** Change a name, a gender or an age group. A field that is not sent is kept; null clears a trait. */
  function update(profileId, { name, gender, ageGroup } = {}) {
    need(profileId);
    const changes = [];
    if (name !== undefined) changes.push(['name', text(name, 'A name', 80)]);
    if (gender !== undefined) changes.push(['gender', trait(gender, GENDERS, 'The gender')]);
    if (ageGroup !== undefined) changes.push(['age_group', trait(ageGroup, AGE_GROUPS, 'The age group')]);
    if (changes.length) run(`UPDATE voice_profiles SET ${changes.map(([c]) => c + '=?').join(', ')}, updated=? WHERE id=?`, ...changes.map(([, v]) => v), now(), profileId);
    return profileOut(get('SELECT * FROM voice_profiles WHERE id=?', profileId));
  }

  /** Bring an archived profile back: approved when one of its versions is approved, otherwise a draft. */
  function restore(profileId) {
    const row = need(profileId);
    if (row.state !== 'archived') fail(409, 'Only an archived voice profile can be restored.');
    const approved = !!get("SELECT 1 FROM voice_profile_versions WHERE profile_id=? AND state='approved'", profileId);
    run('UPDATE voice_profiles SET state=?, updated=? WHERE id=?', approved ? 'approved' : 'draft', now(), profileId);
    return profileOut(get('SELECT * FROM voice_profiles WHERE id=?', profileId));
  }

  /**
   * Delete a profile for good, with its versions and consent records. Recordings, samples and test clips stay in the library.
   * Refused while anything depends on one of its versions: a video, a narration, a take or a running job.
   */
  function remove(profileId) {
    const row = need(profileId), versions = all('SELECT id FROM voice_profile_versions WHERE profile_id=?', profileId).map(v => v.id);
    const items = dependencies(profileId);
    if (items.length) {
      const names = [...new Set(items.map(i => `“${i.where}”`))];
      throw new AudioProductionError(409, `This voice is still used by ${names.join(', ')}. Archive it instead, or remove what uses it first.`, items);
    }
    tx(() => {
      run('DELETE FROM voice_profile_versions WHERE profile_id=?', profileId);
      run('DELETE FROM voice_profiles WHERE id=?', profileId);
    });
    return { removed: row.id, versions: versions.length };
  }

  /** Withdraw permission for a voice: none of its versions makes new audio again. Audio already approved is not touched. */
  function revoke(profileId, { confirm } = {}) {
    need(profileId);
    if (confirm !== true) fail(400, 'Confirm that you want to revoke permission for this voice. It cannot be undone.');
    run('UPDATE voice_profile_versions SET revoked_at=COALESCE(revoked_at, ?) WHERE profile_id=?', now(), profileId);
    run('UPDATE voice_profiles SET updated=? WHERE id=?', now(), profileId);
    return profileOut(get('SELECT * FROM voice_profiles WHERE id=?', profileId));
  }

  const counts = () => {
    const out = { draft: 0, approved: 0, archived: 0 };
    for (const row of all('SELECT state, count(*) AS n FROM voice_profiles GROUP BY state')) out[row.state] = row.n;
    return out;
  };
  const globalAssets = () => get("SELECT count(*) AS n FROM assets WHERE owner='global'").n;
  const globalJobs = () => get("SELECT count(*) AS n FROM jobs WHERE scope='global'").n;

  return { list, create, addVersion, approve, approveHeard, discardVersion, archive, rename, update, restore, revoke, remove, counts, globalAssets, globalJobs, forTest, forNarration, forGeneration, referenceOf, offered, describe, newerThan, markTested };
}

/** What the Audio Production page shows as local resources. It only reports state; nothing is started or downloaded. */
export async function describeResources({ recognizer, engines }) {
  let speech;
  try { speech = await recognizer.status(); } catch { speech = null; }
  const ready = !!speech?.ready || (!!speech?.engine?.found && !!speech?.model?.installed);
  const engine = engines ? (await engines.statusAll())[0] : null;
  return [
    {
      id: 'speech-recognition', name: 'Speech recognition (whisper.cpp)', optional: true,
      state: speech ? (ready ? 'ready' : 'setup') : 'unknown',
      detail: !speech ? 'The status could not be read.'
        : ready ? 'Installed. Used to check recordings against a script.'
        : !speech.engine?.found ? (speech.engine?.hint ?? 'The whisper-cli command was not found.')
        : 'The speech model is not downloaded yet. It is only downloaded after you confirm it.',
    },
    voiceEngines(engine),
  ];
}

function voiceEngines(engine) {
  if (!engine || (engine.state === 'setup' && !engine.configured)) return { id: 'voice-engines', name: 'Voice engines', optional: true, state: 'none',
    detail: 'No voice-cloning engine is connected yet, so nothing can be generated here. ' + (engine?.state === 'setup' ? engine.detail : 'Engines never install or download on their own.') };
  if (engine.state === 'unsupported') return { id: 'voice-engines', name: 'Voice engines', optional: true, state: 'none', detail: engine.detail };
  return { id: 'voice-engines', name: `Voice engine: ${engine.name}`, optional: true, state: engine.state === 'ready' ? 'ready' : 'setup', detail: engine.detail };
}
