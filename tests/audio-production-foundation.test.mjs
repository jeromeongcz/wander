import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createStore } from '../app/server/store.mjs';

const fresh = async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wh-foundation-'));
  const file = join(dir, 'wanderhub.sqlite');
  return { dir, file, cleanup: () => rm(dir, { recursive: true, force: true }) };
};

// The schema as it was before this change (user_version 5): jobs.scene_id NOT NULL and ten positional columns.
const legacy = file => {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
    CREATE TABLE projects (id TEXT PRIMARY KEY, title TEXT NOT NULL, format TEXT NOT NULL, kind TEXT NOT NULL, premise TEXT NOT NULL DEFAULT '', step INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL, title_custom INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE scenes (id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), title TEXT NOT NULL, asset_id TEXT, created INTEGER NOT NULL);
    CREATE TABLE assets (id TEXT PRIMARY KEY, scene_id TEXT REFERENCES scenes(id), project_id TEXT REFERENCES projects(id), name TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE jobs (id TEXT PRIMARY KEY, scene_id TEXT NOT NULL REFERENCES scenes(id), name TEXT NOT NULL, state TEXT NOT NULL, stage TEXT NOT NULL, done INTEGER, total INTEGER, created INTEGER NOT NULL, updated INTEGER NOT NULL, detail TEXT);
    CREATE UNIQUE INDEX job_one_import ON jobs(scene_id) WHERE state = 'running';
    CREATE TABLE notices (id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES jobs(id), title TEXT NOT NULL, detail TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE project_music(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), name TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, duration REAL NOT NULL, gain REAL NOT NULL DEFAULT 0.25, loop INTEGER NOT NULL DEFAULT 1, duck INTEGER NOT NULL DEFAULT 1, fade_in REAL NOT NULL DEFAULT 1, fade_out REAL NOT NULL DEFAULT 2, created INTEGER NOT NULL, updated INTEGER NOT NULL, trim_start REAL NOT NULL DEFAULT 0, trim_end REAL);
    INSERT INTO projects VALUES ('p1','Old project','vertical','story','',0,1,1);
    INSERT INTO scenes VALUES ('s1','p1','Scene one',NULL,1);
    INSERT INTO assets VALUES ('a-scene','s1','p1','scene.png','image/png',10,1);
    INSERT INTO assets VALUES ('a-project',NULL,'p1','project.png','image/png',20,2);
    INSERT INTO jobs VALUES ('j-done','s1','Import','completed','Saved',10,10,1,2,NULL);
    INSERT INTO jobs VALUES ('j-run','s1','Import','running','Receiving file',5,10,3,4,NULL);
    INSERT INTO notices VALUES ('n1','j-done','Imported','ok',5,0);
    PRAGMA user_version = 5;
  `);
  db.close();
};

test('a new database allows global jobs with no scene and keeps the one-running-job-per-scene rule', async () => {
  const f = await fresh();
  try {
    const store = createStore(f.file);
    store.run("INSERT INTO projects(id,title,format,kind,updated) VALUES ('p','P','vertical','story',1)");
    store.run("INSERT INTO scenes VALUES ('s','p','S',NULL,1)");
    store.run("INSERT INTO jobs(id,scene_id,name,state,stage,created,updated) VALUES ('j1','s','A','running','x',1,1)");
    assert.throws(() => store.run("INSERT INTO jobs(id,scene_id,name,state,stage,created,updated) VALUES ('j2','s','B','running','x',1,1)"), /UNIQUE/);
    store.run("INSERT INTO jobs(id,scene_id,scope,name,state,stage,created,updated) VALUES ('g1',NULL,'global','Prepare voice sample','running','x',1,1)");
    store.run("INSERT INTO jobs(id,scene_id,scope,name,state,stage,created,updated) VALUES ('g2',NULL,'global','Analyze recording','running','x',1,1)");
    assert.equal(store.get("SELECT count(*) AS n FROM jobs WHERE scope='global'").n, 2);
    assert.equal(store.get("SELECT scope FROM jobs WHERE id='j1'").scope, 'scene');
    store.close();
  } finally { await f.cleanup(); }
});

test('a scene job still needs a scene, and a global job must not have one', async () => {
  const f = await fresh();
  try {
    const store = createStore(f.file);
    assert.throws(() => store.run("INSERT INTO jobs(id,scene_id,name,state,stage,created,updated) VALUES ('bad1',NULL,'A','running','x',1,1)"), /CHECK|constraint/i);
    store.run("INSERT INTO projects(id,title,format,kind,updated) VALUES ('p','P','vertical','story',1)");
    store.run("INSERT INTO scenes VALUES ('s','p','S',NULL,1)");
    assert.throws(() => store.run("INSERT INTO jobs(id,scene_id,scope,name,state,stage,created,updated) VALUES ('bad2','s','global','A','running','x',1,1)"), /CHECK|constraint/i);
    assert.throws(() => store.run("INSERT INTO jobs(id,scene_id,scope,name,state,stage,created,updated) VALUES ('bad3',NULL,'galaxy','A','running','x',1,1)"), /CHECK|constraint/i);
    store.close();
  } finally { await f.cleanup(); }
});

test('upgrading an existing database keeps every job, notice and asset id and adds the new columns', async () => {
  const f = await fresh();
  try {
    legacy(f.file);
    const store = createStore(f.file);
    assert.equal(store.get('PRAGMA user_version').user_version, 5, 'version 6 is reserved for retire-generation, so this change must leave the number alone');
    const jobs = store.all('SELECT id,scene_id,scope,state FROM jobs ORDER BY id');
    assert.deepEqual(jobs.map(j => [j.id, j.scene_id, j.scope, j.state]), [['j-done', 's1', 'scene', 'completed'], ['j-run', 's1', 'scene', 'running']]);
    assert.equal(store.get("SELECT job_id FROM notices WHERE id='n1'").job_id, 'j-done');
    assert.deepEqual(store.all('SELECT id,owner FROM assets ORDER BY id').map(a => [a.id, a.owner]), [['a-project', 'linked'], ['a-scene', 'linked']]);
    assert.throws(() => store.run("INSERT INTO jobs(id,scene_id,name,state,stage,created,updated) VALUES ('j3','s1','Again','running','x',5,5)"), /UNIQUE/);
    assert.deepEqual(store.all('PRAGMA foreign_key_check'), []);
    store.close();
    const again = createStore(f.file); // a second start changes nothing
    assert.equal(again.get('SELECT count(*) AS n FROM jobs').n, 2);
    again.close();
  } finally { await f.cleanup(); }
});

test('global assets need no scene and no project; linked ones need at least one link', async () => {
  const f = await fresh();
  try {
    const store = createStore(f.file);
    store.run("INSERT INTO assets(id,scene_id,project_id,owner,name,mime,bytes,created) VALUES ('ga',NULL,NULL,'global','voice.wav','audio/wav',100,1)");
    assert.equal(store.get("SELECT owner FROM assets WHERE id='ga'").owner, 'global');
    assert.throws(() => store.run("INSERT INTO assets(id,scene_id,project_id,owner,name,mime,bytes,created) VALUES ('bad',NULL,NULL,'linked','x.wav','audio/wav',1,1)"), /CHECK|constraint/i);
    assert.throws(() => store.run("INSERT INTO assets(id,scene_id,project_id,owner,name,mime,bytes,created) VALUES ('bad2',NULL,NULL,'moon','x.wav','audio/wav',1,1)"), /CHECK|constraint/i);
    store.run("INSERT INTO projects(id,title,format,kind,updated) VALUES ('p','P','vertical','story',1)");
    store.run("INSERT INTO scenes VALUES ('s','p','S',NULL,1)");
    store.run("INSERT INTO assets(id,scene_id,project_id,name,mime,bytes,created) VALUES ('sa','s','p','pic.png','image/png',5,1)");
    assert.equal(store.get("SELECT owner FROM assets WHERE id='sa'").owner, 'linked');
    store.run("UPDATE assets SET scene_id=NULL,project_id=NULL,owner='retained' WHERE id='sa'"); // what removing a project does
    assert.equal(store.get("SELECT owner FROM assets WHERE id='sa'").owner, 'retained');
    assert.throws(() => store.run("UPDATE assets SET owner='linked' WHERE id='ga'"), /CHECK|constraint/i); // a global asset cannot pretend to be linked
    store.close();
  } finally { await f.cleanup(); }
});

test('voice profiles keep versions, sources and a timestamped consent record', async () => {
  const f = await fresh();
  try {
    const store = createStore(f.file);
    store.run("INSERT INTO assets(id,scene_id,project_id,owner,name,mime,bytes,created) VALUES ('src1',NULL,NULL,'global','my-voice.wav','audio/wav',100,1)");
    store.run("INSERT INTO voice_profiles(id,name,language,state,created,updated) VALUES ('vp1','My voice','en','draft',1,1)");
    store.run(`INSERT INTO voice_profile_versions(id,profile_id,version,state,engine,engine_version,source_asset_ids,consent_confirmed_at,consent_statement,consent_record_version,created)
      VALUES ('v1','vp1',1,'draft','zonos3-mini','77a3bafd','["src1"]',1000,'This is my own voice.',1,1)`);
    const row = store.get('SELECT * FROM voice_profile_versions WHERE id=?', 'v1');
    assert.equal(row.consent_record_version, 1);
    assert.deepEqual(JSON.parse(row.source_asset_ids), ['src1']);
    assert.throws(() => store.run("INSERT INTO voice_profile_versions(id,profile_id,version,state,engine,source_asset_ids,created) VALUES ('v1b','vp1',1,'draft','x','[]',1)"), /UNIQUE/);
    assert.throws(() => store.run("INSERT INTO voice_profile_versions(id,profile_id,version,state,engine,source_asset_ids,created) VALUES ('v9','nope',1,'draft','x','[]',1)"), /FOREIGN/i);
    assert.throws(() => store.run("INSERT INTO voice_profiles(id,name,language,state,created,updated) VALUES ('vp2','X','en','magic',1,1)"), /CHECK|constraint/i);
    store.close();
  } finally { await f.cleanup(); }
});
