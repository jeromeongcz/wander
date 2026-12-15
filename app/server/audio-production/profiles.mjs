import { randomUUID } from 'node:crypto';

/** Version of the wording and fields stored with a consent confirmation. Raise it when the consent record changes. */
export const CONSENT_RECORD_VERSION = 1;

export class AudioProductionError extends Error {
  constructor(status, message) { super(message); this.status = status; }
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
export function createVoiceProfiles({ store, now = () => Date.now() }) {
  const { get, all, run, tx } = store;

  const versionOut = row => ({
    id: row.id, profileId: row.profile_id, version: row.version, state: row.state,
    engine: row.engine, engineVersion: row.engine_version,
    settings: JSON.parse(row.settings), sourceAssetIds: JSON.parse(row.source_asset_ids),
    consent: row.consent_confirmed_at == null ? null
      : { confirmedAt: row.consent_confirmed_at, statement: row.consent_statement, recordVersion: row.consent_record_version },
    created: row.created, approvedAt: row.approved_at,
  });
  const profileOut = row => ({
    id: row.id, name: row.name, language: row.language, state: row.state, created: row.created, updated: row.updated,
    versions: all('SELECT * FROM voice_profile_versions WHERE profile_id=? ORDER BY version DESC', row.id).map(versionOut),
  });
  const need = id => get('SELECT * FROM voice_profiles WHERE id=?', id) ?? fail(404, 'That voice profile does not exist.');

  const list = () => all('SELECT * FROM voice_profiles ORDER BY updated DESC, created DESC').map(profileOut);

  function create({ name, language } = {}) {
    const clean = text(name, 'A name', 80);
    const code = typeof language === 'string' ? language.trim() : 'en';
    if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(code)) fail(400, 'The language must be a code such as en or fil.');
    const id = randomUUID(), at = now();
    run('INSERT INTO voice_profiles(id,name,language,state,created,updated) VALUES (?,?,?,?,?,?)', id, clean, code, 'draft', at, at);
    return profileOut(get('SELECT * FROM voice_profiles WHERE id=?', id));
  }

  function addVersion(profileId, { engine, engineVersion, settings, sourceAssetIds, consent } = {}) {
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
      run(`INSERT INTO voice_profile_versions(id,profile_id,version,state,engine,engine_version,settings,source_asset_ids,
          consent_confirmed_at,consent_statement,consent_record_version,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, profileId, next, 'draft', engineName, typeof engineVersion === 'string' ? engineVersion.slice(0, 60) : null,
        JSON.stringify(settings && typeof settings === 'object' ? settings : {}), JSON.stringify(sources), at, statement, CONSENT_RECORD_VERSION, at);
      run('UPDATE voice_profiles SET updated=? WHERE id=?', at, profileId);
    });
    return versionOut(get('SELECT * FROM voice_profile_versions WHERE id=?', id));
  }

  function approve(versionId) {
    const row = get('SELECT * FROM voice_profile_versions WHERE id=?', versionId) ?? fail(404, 'That voice version does not exist.');
    if (!['draft', 'tested'].includes(row.state)) fail(409, `This version is already ${row.state}.`);
    if (row.consent_confirmed_at == null) fail(409, 'This version has no consent record.');
    const at = now();
    tx(() => {
      run("UPDATE voice_profile_versions SET state='retired' WHERE profile_id=? AND state='approved'", row.profile_id);
      run("UPDATE voice_profile_versions SET state='approved', approved_at=? WHERE id=?", at, versionId);
      run("UPDATE voice_profiles SET state='approved', updated=? WHERE id=?", at, row.profile_id);
    });
    return versionOut(get('SELECT * FROM voice_profile_versions WHERE id=?', versionId));
  }

  function archive(profileId) {
    need(profileId);
    run("UPDATE voice_profiles SET state='archived', updated=? WHERE id=?", now(), profileId);
    return profileOut(get('SELECT * FROM voice_profiles WHERE id=?', profileId));
  }

  const counts = () => {
    const out = { draft: 0, approved: 0, archived: 0 };
    for (const row of all('SELECT state, count(*) AS n FROM voice_profiles GROUP BY state')) out[row.state] = row.n;
    return out;
  };
  const globalAssets = () => get("SELECT count(*) AS n FROM assets WHERE owner='global'").n;
  const globalJobs = () => get("SELECT count(*) AS n FROM jobs WHERE scope='global'").n;

  return { list, create, addVersion, approve, archive, counts, globalAssets, globalJobs };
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
