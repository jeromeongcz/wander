import { DatabaseSync, backup } from 'node:sqlite';
import { existsSync } from 'node:fs';

export function createStore(file) {
  const db = new DatabaseSync(file);
  // Before the update that tracks approved speech first touches an existing workspace, keep one copy of the database as it was.
  const has = name => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
  const safetyCopy = file + '.before-voice-safeguards';
  if (file !== ':memory:' && has('sequence_audio') && !has('sequence_audio_held') && !existsSync(safetyCopy)) db.prepare('VACUUM INTO ?').run(safetyCopy);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, format TEXT NOT NULL,
      kind TEXT NOT NULL, premise TEXT NOT NULL DEFAULT '', step INTEGER NOT NULL DEFAULT 0,
      updated INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS scenes (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL, asset_id TEXT, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY, scene_id TEXT NOT NULL REFERENCES scenes(id),
      name TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY, scene_id TEXT NOT NULL REFERENCES scenes(id),
      name TEXT NOT NULL, state TEXT NOT NULL, stage TEXT NOT NULL, done INTEGER,
      total INTEGER, created INTEGER NOT NULL, updated INTEGER NOT NULL, detail TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS job_one_import
      ON jobs(scene_id) WHERE state = 'running';
    CREATE TABLE IF NOT EXISTS notices (
      id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES jobs(id),
      title TEXT NOT NULL, detail TEXT NOT NULL, created INTEGER NOT NULL,
      seen INTEGER NOT NULL DEFAULT 0
    );
  `);
  // title_custom: 1 when the user typed the title (kept as is); 0 when it follows the creative plan. Existing projects count as custom.
  if (!db.prepare('PRAGMA table_info(projects)').all().some(c => c.name === 'title_custom'))
    db.exec('ALTER TABLE projects ADD COLUMN title_custom INTEGER NOT NULL DEFAULT 1');
  // Versioned, idempotent migrations (PRAGMA user_version). v2: five workflow steps -> four.
  // Old 0 Create and 1 Creative Studio -> 0 Creative Studio; old 2 Visuals -> 1; old 3 Compose -> 2; old 4 Export -> 3.
  if (db.prepare('PRAGMA user_version').get().user_version < 2) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec('UPDATE projects SET step = CASE WHEN step <= 1 THEN 0 ELSE step - 1 END');
      db.exec('PRAGMA user_version = 2');
      db.exec('COMMIT');
    } catch (err) { db.exec('ROLLBACK'); throw err; }
  }
  // Assets are retained independently when a project is removed. Existing assets stay scene-linked.
  const assetsInfo=db.prepare('PRAGMA table_info(assets)').all();
  if(!assetsInfo.some(column=>column.name==='project_id'))db.exec('ALTER TABLE assets ADD COLUMN project_id TEXT REFERENCES projects(id)');
  if(db.prepare('PRAGMA user_version').get().user_version<3){
    db.exec('PRAGMA foreign_keys=OFF');
    db.exec('BEGIN IMMEDIATE');
    try{
      db.exec(`CREATE TABLE assets_new(id TEXT PRIMARY KEY,scene_id TEXT REFERENCES scenes(id),project_id TEXT REFERENCES projects(id),name TEXT NOT NULL,mime TEXT NOT NULL,bytes INTEGER NOT NULL,created INTEGER NOT NULL);
        INSERT INTO assets_new(id,scene_id,name,mime,bytes,created) SELECT id,scene_id,name,mime,bytes,created FROM assets;
        DROP TABLE assets;
        ALTER TABLE assets_new RENAME TO assets;
        PRAGMA user_version=3;`);
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');db.exec('PRAGMA foreign_keys=ON');throw error;}
    db.exec('PRAGMA foreign_keys=ON');
  }
  // v4: project-level background music (additive; no existing table or row changes).
  if(db.prepare('PRAGMA user_version').get().user_version<4){
    db.exec('BEGIN IMMEDIATE');
    try{
      db.exec(`CREATE TABLE IF NOT EXISTS project_music(
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id),
        name TEXT NOT NULL,
        mime TEXT NOT NULL,
        bytes INTEGER NOT NULL,
        duration REAL NOT NULL,
        gain REAL NOT NULL DEFAULT 0.25,
        loop INTEGER NOT NULL DEFAULT 1,
        duck INTEGER NOT NULL DEFAULT 1,
        fade_in REAL NOT NULL DEFAULT 1,
        fade_out REAL NOT NULL DEFAULT 2,
        created INTEGER NOT NULL,
        updated INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS project_music_project ON project_music(project_id);
        PRAGMA user_version=4;`);
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  // v5: music trims (additive). The start is an offset into the file; a null end means the end of the file.
  if(db.prepare('PRAGMA user_version').get().user_version<5){db.exec('BEGIN IMMEDIATE');try{db.exec(`ALTER TABLE project_music ADD COLUMN trim_start REAL NOT NULL DEFAULT 0; ALTER TABLE project_music ADD COLUMN trim_end REAL; PRAGMA user_version=5;`);db.exec('COMMIT');}catch(error){db.exec('ROLLBACK');throw error;}}
  // Owner scope for jobs and assets, so global (project-free) work and files need no dummy scene. Detected by structure, not by PRAGMA user_version:
  // version 6 belongs to retire-generation.mjs, which runs after this and skips itself when the version is already 6 or higher.
  // jobs: scene_id becomes nullable; scope 'scene' (needs a scene) or 'global' (must not have one). Every existing row keeps its id and becomes 'scene'.
  // assets: owner 'linked' (has a scene and/or project link, as before) | 'global' (app-wide, no links) | 'retained' (kept after its project was removed).
  if(!db.prepare('PRAGMA table_info(jobs)').all().some(column=>column.name==='scope')){
    db.exec('PRAGMA foreign_keys=OFF');
    db.exec('BEGIN IMMEDIATE');
    try{
      db.exec(`CREATE TABLE jobs_new(
          id TEXT PRIMARY KEY, scene_id TEXT REFERENCES scenes(id), name TEXT NOT NULL, state TEXT NOT NULL, stage TEXT NOT NULL,
          done INTEGER, total INTEGER, created INTEGER NOT NULL, updated INTEGER NOT NULL, detail TEXT,
          scope TEXT NOT NULL DEFAULT 'scene' CHECK(scope IN ('scene','global')),
          CHECK((scope='scene' AND scene_id IS NOT NULL) OR (scope='global' AND scene_id IS NULL)));
        INSERT INTO jobs_new(id,scene_id,name,state,stage,done,total,created,updated,detail) SELECT id,scene_id,name,state,stage,done,total,created,updated,detail FROM jobs;
        DROP TABLE jobs;
        ALTER TABLE jobs_new RENAME TO jobs;
        CREATE UNIQUE INDEX IF NOT EXISTS job_one_import ON jobs(scene_id) WHERE state = 'running';
        CREATE TABLE assets_new(
          id TEXT PRIMARY KEY, scene_id TEXT REFERENCES scenes(id), project_id TEXT REFERENCES projects(id),
          name TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, created INTEGER NOT NULL,
          owner TEXT NOT NULL DEFAULT 'linked' CHECK(owner IN ('linked','global','retained')),
          CHECK((owner='linked' AND (scene_id IS NOT NULL OR project_id IS NOT NULL))
            OR (owner IN ('global','retained') AND scene_id IS NULL AND project_id IS NULL)));
        INSERT INTO assets_new(id,scene_id,project_id,name,mime,bytes,created,owner)
          SELECT id,scene_id,project_id,name,mime,bytes,created,
            CASE WHEN scene_id IS NOT NULL OR project_id IS NOT NULL THEN 'linked' ELSE 'retained' END FROM assets;
        DROP TABLE assets;
        ALTER TABLE assets_new RENAME TO assets;`);
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');db.exec('PRAGMA foreign_keys=ON');throw error;}
    db.exec('PRAGMA foreign_keys=ON');
  }
  // Global voice profiles with versions, source files and a timestamped consent record (additive; CREATE IF NOT EXISTS makes it idempotent).
  {
    db.exec('BEGIN IMMEDIATE');
    try{
      db.exec(`CREATE TABLE IF NOT EXISTS voice_profiles(
          id TEXT PRIMARY KEY, name TEXT NOT NULL, language TEXT NOT NULL,
          state TEXT NOT NULL CHECK(state IN ('draft','approved','archived')),
          created INTEGER NOT NULL, updated INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS voice_profile_versions(
          id TEXT PRIMARY KEY, profile_id TEXT NOT NULL REFERENCES voice_profiles(id), version INTEGER NOT NULL,
          state TEXT NOT NULL CHECK(state IN ('draft','tested','approved','retired')),
          engine TEXT NOT NULL, engine_version TEXT, settings TEXT NOT NULL DEFAULT '{}',
          source_asset_ids TEXT NOT NULL DEFAULT '[]',
          consent_confirmed_at INTEGER, consent_statement TEXT, consent_record_version INTEGER,
          created INTEGER NOT NULL, approved_at INTEGER,
          UNIQUE(profile_id,version));
        CREATE INDEX IF NOT EXISTS voice_profile_versions_profile ON voice_profile_versions(profile_id);`);
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  const get = (sql, ...params) => db.prepare(sql).get(...params);
  const all = (sql, ...params) => db.prepare(sql).all(...params);
  const run = (sql, ...params) => db.prepare(sql).run(...params);
  const tx = (fn) => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (err) { db.exec('ROLLBACK'); throw err; }
  };
  return { get, all, run, tx, backup:destination=>backup(db,destination), exec:sql=>db.exec(sql), close: () => db.close() };
}
