/** Makes the tables of scene production, and adds the columns that older workspaces do not have yet. */
export function createSequenceTables({store}){
  const {all,run}=store;
  // Phase 3C: the approved full-shot video a shot uses in export. One row per shot; absent means the native picture is used.
  store.exec(`CREATE TABLE IF NOT EXISTS shot_video_sources(project_id TEXT NOT NULL REFERENCES projects(id), shot_id TEXT NOT NULL,
    candidate_id TEXT NOT NULL, fingerprint TEXT NOT NULL, sha256 TEXT NOT NULL, mime TEXT NOT NULL,
    start_seconds REAL NOT NULL, end_seconds REAL NOT NULL, required_seconds REAL NOT NULL, receipt TEXT NOT NULL, activated INTEGER NOT NULL,
    PRIMARY KEY(project_id,shot_id))`);
  // Phase 6, additive: the seconds of the clip where the shot's picture starts (0 for a clip of the exact length).
  if(!all('PRAGMA table_info(shot_video_sources)').some(c=>c.name==='trim_start'))store.exec('ALTER TABLE shot_video_sources ADD COLUMN trim_start REAL NOT NULL DEFAULT 0');
  // Words changed for one spoken line from the audio screen. They replace the script's words for that line's voice and captions only,
  // and only while the script still says what it said when they were changed. A draft is a new take waiting to be used or rejected.
  store.exec(`CREATE TABLE IF NOT EXISTS sequence_narration_words(project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL,
      script TEXT NOT NULL, words TEXT NOT NULL, PRIMARY KEY(project_id,sequence_id));
    CREATE TABLE IF NOT EXISTS sequence_narration_drafts(project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL,
      script TEXT NOT NULL, words TEXT NOT NULL, asset_id TEXT NOT NULL REFERENCES assets(id), duration REAL NOT NULL, metadata TEXT NOT NULL,
      created INTEGER NOT NULL, PRIMARY KEY(project_id,sequence_id))`);
  // Phase 8 intervals: approved clips that own part of a shot (a keyframe interval, or the opening interval).
  store.exec(`CREATE TABLE IF NOT EXISTS shot_interval_sources(project_id TEXT NOT NULL REFERENCES projects(id), shot_id TEXT NOT NULL,
    candidate_id TEXT NOT NULL, fingerprint TEXT NOT NULL, sha256 TEXT NOT NULL, mime TEXT NOT NULL, start_seconds REAL NOT NULL,
    end_seconds REAL NOT NULL, trim_start REAL NOT NULL, required_seconds REAL NOT NULL, receipt TEXT NOT NULL,
    PRIMARY KEY(project_id,shot_id,candidate_id))`);
  store.exec(`
    CREATE TABLE IF NOT EXISTS sequence_job_requests(
      job_id TEXT PRIMARY KEY REFERENCES jobs(id), project_id TEXT NOT NULL REFERENCES projects(id),
      kind TEXT NOT NULL, plan_version INTEGER NOT NULL, scope TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sequence_job_items(
      job_id TEXT NOT NULL REFERENCES jobs(id), project_id TEXT NOT NULL REFERENCES projects(id), fingerprint TEXT NOT NULL,
      candidate_id TEXT NOT NULL, state TEXT NOT NULL, detail TEXT, updated INTEGER NOT NULL,
      PRIMARY KEY(job_id,fingerprint,candidate_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_frames(
      project_id TEXT NOT NULL REFERENCES projects(id), fingerprint TEXT NOT NULL,
      original_id TEXT NOT NULL REFERENCES assets(id), asset_id TEXT NOT NULL REFERENCES assets(id),
      updated INTEGER NOT NULL, approved INTEGER, PRIMARY KEY(project_id,fingerprint)
    );
    CREATE TABLE IF NOT EXISTS sequence_visual_reviews(
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, fingerprint TEXT NOT NULL,
      candidate_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE, basis TEXT NOT NULL, review TEXT NOT NULL,
      PRIMARY KEY(project_id,fingerprint,candidate_id,basis)
    );
    CREATE TABLE IF NOT EXISTS sequence_frame_versions(
      project_id TEXT NOT NULL REFERENCES projects(id), fingerprint TEXT NOT NULL,
      original_id TEXT NOT NULL REFERENCES assets(id), asset_id TEXT NOT NULL REFERENCES assets(id),
      geometry TEXT NOT NULL, digest TEXT NOT NULL, created INTEGER NOT NULL,
      PRIMARY KEY(project_id,fingerprint,original_id)
    );
    CREATE TABLE IF NOT EXISTS caption_styles(
      project_id TEXT NOT NULL REFERENCES projects(id), scope TEXT NOT NULL, target_id TEXT NOT NULL,
      revision INTEGER NOT NULL, style TEXT NOT NULL, PRIMARY KEY(project_id,scope,target_id)
    );
    CREATE TABLE IF NOT EXISTS caption_edits(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, key TEXT NOT NULL, asset_id TEXT NOT NULL,
      revision INTEGER NOT NULL, cues TEXT NOT NULL, PRIMARY KEY(project_id,sequence_id,key,asset_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_default_engine(project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE, kind TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sequence_voices(
      project_id TEXT NOT NULL REFERENCES projects(id), identity TEXT NOT NULL, voice TEXT NOT NULL, PRIMARY KEY(project_id,identity)
    );
    CREATE TABLE IF NOT EXISTS sequence_audio_levels(
      project_id TEXT NOT NULL REFERENCES projects(id), kind TEXT NOT NULL, gain REAL NOT NULL, PRIMARY KEY(project_id,kind)
    );
    CREATE TABLE IF NOT EXISTS sequence_stick_sounds(
      project_id TEXT NOT NULL REFERENCES projects(id), kind TEXT NOT NULL, asset_id TEXT NOT NULL, gain REAL NOT NULL, PRIMARY KEY(project_id,kind)
    );
    CREATE TABLE IF NOT EXISTS sequence_stick_stages(
      project_id TEXT NOT NULL REFERENCES projects(id), shot_id TEXT NOT NULL, base TEXT NOT NULL, stage TEXT NOT NULL, PRIMARY KEY(project_id,shot_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_voice_overrides(
      project_id TEXT NOT NULL REFERENCES projects(id), scope TEXT NOT NULL CHECK(scope IN ('project','scene','shot','cue')), target TEXT NOT NULL, voice TEXT NOT NULL,
      PRIMARY KEY(project_id,scope,target)
    );
    CREATE TABLE IF NOT EXISTS sequence_voice_delivery(
      project_id TEXT NOT NULL REFERENCES projects(id), identity TEXT NOT NULL, pace REAL NOT NULL, pause INTEGER NOT NULL, PRIMARY KEY(project_id,identity)
    );
    CREATE TABLE IF NOT EXISTS sequence_cue_direction(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, emotion TEXT NOT NULL DEFAULT '', emphasis TEXT NOT NULL DEFAULT '',
      delivery TEXT NOT NULL DEFAULT '', PRIMARY KEY(project_id,sequence_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_audio(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, key TEXT NOT NULL,
      asset_id TEXT NOT NULL REFERENCES assets(id), duration REAL NOT NULL, metadata TEXT NOT NULL,
      created INTEGER NOT NULL, PRIMARY KEY(project_id,sequence_id,key)
    );
    CREATE TABLE IF NOT EXISTS sequence_audio_held(
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, sequence_id TEXT NOT NULL, words TEXT NOT NULL, key TEXT NOT NULL,
      PRIMARY KEY(project_id,sequence_id,words)
    );
    CREATE TABLE IF NOT EXISTS sequence_audio_history(
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, key TEXT NOT NULL,
      asset_id TEXT NOT NULL REFERENCES assets(id), duration REAL NOT NULL, metadata TEXT NOT NULL, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sequence_audio_pending(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, key TEXT NOT NULL,
      asset_id TEXT NOT NULL REFERENCES assets(id), duration REAL NOT NULL, metadata TEXT NOT NULL,
      created INTEGER NOT NULL, PRIMARY KEY(project_id,sequence_id)
    );
    CREATE INDEX IF NOT EXISTS sequence_audio_history_cue ON sequence_audio_history(project_id,sequence_id,created DESC);
    CREATE TABLE IF NOT EXISTS sequence_audio_mix(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, key TEXT NOT NULL,
      asset_id TEXT NOT NULL REFERENCES assets(id), revision INTEGER NOT NULL, gain REAL NOT NULL,
      trim_start REAL NOT NULL, trim_end REAL, PRIMARY KEY(project_id,sequence_id,key,asset_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_shot_approvals(
      project_id TEXT NOT NULL REFERENCES projects(id), shot_id TEXT NOT NULL, fingerprint TEXT NOT NULL, approved INTEGER NOT NULL,
      PRIMARY KEY(project_id,shot_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_motion_reviews(
      project_id TEXT NOT NULL REFERENCES projects(id), shot_id TEXT NOT NULL, basis TEXT NOT NULL, reviewed INTEGER NOT NULL,
      PRIMARY KEY(project_id,shot_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_continuity_reviews(
      project_id TEXT NOT NULL REFERENCES projects(id), fingerprint TEXT NOT NULL,
      PRIMARY KEY(project_id,fingerprint)
    );
    CREATE TABLE IF NOT EXISTS sequence_scene_versions(
      project_id TEXT NOT NULL REFERENCES projects(id), scene_id TEXT NOT NULL, fps INTEGER NOT NULL,
      format TEXT NOT NULL, fingerprint TEXT NOT NULL, snapshot TEXT NOT NULL, created INTEGER NOT NULL,
      PRIMARY KEY(project_id,scene_id,fps,format,fingerprint)
    );
    CREATE TABLE IF NOT EXISTS sequence_scene_heads(
      project_id TEXT NOT NULL REFERENCES projects(id), scene_id TEXT NOT NULL, fps INTEGER NOT NULL,
      format TEXT NOT NULL, fingerprint TEXT NOT NULL, approved INTEGER NOT NULL,
      PRIMARY KEY(project_id,scene_id,fps,format)
    );
    CREATE TABLE IF NOT EXISTS sequence_composition_edits(
      project_id TEXT PRIMARY KEY REFERENCES projects(id), version INTEGER NOT NULL, basis TEXT, edits TEXT
    );
    CREATE TABLE IF NOT EXISTS sequence_compose_approvals(
      project_id TEXT PRIMARY KEY REFERENCES projects(id), fingerprint TEXT NOT NULL, approved INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sequence_timing_overrides(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, fingerprint TEXT NOT NULL,
      start REAL NOT NULL, end REAL NOT NULL, PRIMARY KEY(project_id,sequence_id,fingerprint)
    );
    CREATE TABLE IF NOT EXISTS sequence_landmarks(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, version TEXT NOT NULL,
      result TEXT NOT NULL, auto_mouth INTEGER NOT NULL, PRIMARY KEY(project_id,sequence_id)
    );
    CREATE TABLE IF NOT EXISTS sequence_attachments(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, fingerprint TEXT NOT NULL,
      settings TEXT NOT NULL, PRIMARY KEY(project_id,sequence_id,fingerprint)
    );
    CREATE TABLE IF NOT EXISTS sequence_motion_adjustments(
      project_id TEXT NOT NULL REFERENCES projects(id), sequence_id TEXT NOT NULL, fingerprint TEXT NOT NULL,
      speed REAL NOT NULL, intensity REAL NOT NULL, PRIMARY KEY(project_id,sequence_id,fingerprint)
    );
    CREATE TABLE IF NOT EXISTS sequence_output_settings(
      project_id TEXT PRIMARY KEY REFERENCES projects(id),fps INTEGER NOT NULL CHECK(fps IN (24,30))
    );
    CREATE INDEX IF NOT EXISTS seq_image_candidates ON imagegen_results(project_id,json_extract(meta,'$.sequenceKey')) WHERE state!='discarded';
  `);
  // What nobody has recorded for yet gets the present default narrator, a man.
  run(`UPDATE sequence_default_engine SET kind='edge-cast-man' WHERE kind='edge-cast' AND project_id NOT IN (SELECT project_id FROM sequence_audio UNION SELECT project_id FROM sequence_audio_pending)`);
  // Additive: the approved composition keeps a snapshot of its shots. Approvals made before this column exist fall back to the current shots.
  if(!all('PRAGMA table_info(sequence_compose_approvals)').some(column=>column.name==='snapshot'))store.exec('ALTER TABLE sequence_compose_approvals ADD COLUMN snapshot TEXT');
  // Additive and idempotent for databases created before cue fades.
  // Voice profile text beside pace and pauses (prompt-only: it never changes a recording's key).
  for(const [name,type] of [['description',"TEXT NOT NULL DEFAULT ''"],['style',"TEXT NOT NULL DEFAULT ''"],['emotion',"TEXT NOT NULL DEFAULT ''"],['pronunciations',"TEXT NOT NULL DEFAULT '[]'"]])if(!all('PRAGMA table_info(sequence_voice_delivery)').some(c=>c.name===name))store.exec('ALTER TABLE sequence_voice_delivery ADD COLUMN '+name+' '+type);
  for(const name of ['fade_in','fade_out'])if(!all('PRAGMA table_info(sequence_audio_mix)').some(c=>c.name===name))store.exec('ALTER TABLE sequence_audio_mix ADD COLUMN '+name+' REAL NOT NULL DEFAULT 0');
  if(!all('PRAGMA table_info(sequence_motion_adjustments)').some(c=>c.name==='camera'))store.exec('ALTER TABLE sequence_motion_adjustments ADD COLUMN camera TEXT');
  if(!all('PRAGMA table_info(sequence_shot_approvals)').some(c=>c.name==='motion_basis'))store.exec('ALTER TABLE sequence_shot_approvals ADD COLUMN motion_basis TEXT');
}
