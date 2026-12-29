import {savedVersionTables} from './saved-versions.mjs';

/** Makes the tables of creative planning. */
export function createCreativeTables({store}){
  store.exec(`
    CREATE TABLE IF NOT EXISTS creative_plans (
      project_id TEXT PRIMARY KEY REFERENCES projects(id),
      config TEXT NOT NULL, draft TEXT, approved INTEGER, version INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS creative_links (
      project_id TEXT NOT NULL REFERENCES projects(id),
      position INTEGER NOT NULL, scene_id TEXT NOT NULL UNIQUE REFERENCES scenes(id),
      PRIMARY KEY(project_id,position)
    );
    CREATE TABLE IF NOT EXISTS creative_scene_keys (
      project_id TEXT NOT NULL REFERENCES projects(id), plan_id TEXT NOT NULL,
      scene_id TEXT NOT NULL UNIQUE REFERENCES scenes(id), present INTEGER NOT NULL,
      PRIMARY KEY(project_id,plan_id)
    );
    CREATE TABLE IF NOT EXISTS creative_history (
      project_id TEXT NOT NULL REFERENCES projects(id), version INTEGER NOT NULL,
      draft TEXT NOT NULL, approved INTEGER, created INTEGER NOT NULL, PRIMARY KEY(project_id,version)
    );
    -- These columns come after a draft of many megabytes, which the database would otherwise walk through to reach them.
    CREATE INDEX IF NOT EXISTS creative_plans_state ON creative_plans(project_id,version,approved);
    ${savedVersionTables}
    CREATE INDEX IF NOT EXISTS creative_history_list ON creative_history(project_id,version,approved,created);
    CREATE TABLE IF NOT EXISTS creative_routes (id INTEGER PRIMARY KEY CHECK(id=1), prefs TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS creative_limits (provider TEXT PRIMARY KEY, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS creative_cache (
      key TEXT PRIMARY KEY, result TEXT NOT NULL, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS creative_stage_cache (
      key TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), stage TEXT NOT NULL,
      result TEXT NOT NULL, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS creative_jobs (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), process TEXT NOT NULL,
      scene_position INTEGER, state TEXT NOT NULL, stage TEXT NOT NULL, route TEXT NOT NULL,
      result_meta TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL, detail TEXT
    );
    CREATE TABLE IF NOT EXISTS creative_job_inputs (
      job_id TEXT PRIMARY KEY REFERENCES creative_jobs(id), spec TEXT NOT NULL, fingerprint TEXT NOT NULL
    );
    DROP INDEX IF EXISTS one_creative_job;
    CREATE UNIQUE INDEX IF NOT EXISTS one_creative_job_per_project ON creative_jobs(project_id) WHERE state='running';
    CREATE TABLE IF NOT EXISTS creative_repair_attempts (
      project_id TEXT NOT NULL REFERENCES projects(id), version INTEGER NOT NULL,
      job_id TEXT NOT NULL UNIQUE REFERENCES creative_jobs(id), proposal TEXT,
      PRIMARY KEY(project_id,version)
    );
    CREATE TABLE IF NOT EXISTS creative_response_receipts (
      id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES creative_jobs(id),
      project_id TEXT NOT NULL REFERENCES projects(id), ordinal INTEGER NOT NULL,
      spec TEXT, fingerprint TEXT, prompt_hash TEXT NOT NULL, schema_hash TEXT NOT NULL,
      result TEXT NOT NULL, result_meta TEXT, created INTEGER NOT NULL,
      UNIQUE(job_id,ordinal)
    );
    CREATE INDEX IF NOT EXISTS creative_response_project ON creative_response_receipts(project_id,created);
    CREATE TABLE IF NOT EXISTS creative_rejected (job TEXT PRIMARY KEY, result TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS timing_notices (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL, title TEXT NOT NULL, detail TEXT NOT NULL,
      created INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS creative_notices (
      id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES creative_jobs(id),
      title TEXT NOT NULL, detail TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sequence_effect_proposals(
      job_id TEXT PRIMARY KEY REFERENCES creative_jobs(id), project_id TEXT NOT NULL REFERENCES projects(id),
      version INTEGER NOT NULL, request TEXT NOT NULL, target_ids TEXT NOT NULL, basis TEXT NOT NULL,
      proposal TEXT NOT NULL, applied INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL
    );
  `);
}
