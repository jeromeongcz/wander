/** Explicit persistence ownership. Unknown runtime tables fail coverage; prefix matching is deliberately not used. */
export const REGISTRY_VERSION = 1;
const groups = {
  'video-projects': 'caption_edits caption_styles compose_approvals creative_cache creative_history creative_history_drawings creative_job_inputs creative_jobs creative_links creative_notices creative_plans creative_rejected creative_repair_attempts creative_response_receipts creative_scene_keys creative_stage_cache export_jobs export_notices export_plans project_music projects publish_kits project_teasers video_check_kept video_check_passed project_narrator_sound scene_motion scenes sequence_attachments sequence_compose_approvals shot_looks reference_photos shot_fixes autopilot_runs sequence_composition_edits sequence_continuity_reviews sequence_effect_proposals sequence_frame_versions sequence_frames sequence_job_items sequence_job_requests sequence_landmarks sequence_motion_adjustments sequence_motion_reviews sequence_output_settings sequence_scene_heads sequence_scene_versions sequence_shot_approvals sequence_stick_sounds sequence_stick_stages sequence_subject_masks sequence_timing_overrides sequence_visual_effects sequence_visual_reviews sequence_video_characters shot_interval_sources shot_video_sources timeline_cursor timeline_history timeline_managed timing_notices'.split(' '),
  'references-artwork': 'artwork_reviews asset_requirements imagegen_reference_versions imagegen_results'.split(' '),
  'audio-production': 'audio_enhancements audio_generations audio_library audio_library_analysis audio_mixes audio_placements project_intros music_tags auto_music_uses audio_found audio_searches audio_ideas audio_credits audio_source_transcript_corrections audio_source_windows audio_source_words audio_sources engine_installations external_model_catalog speech_recognition_installations narration_queue narration_segments narration_takes narration_voices narrations scene_sound sequence_audio sequence_audio_held sequence_audio_history sequence_audio_levels sequence_audio_mix sequence_audio_pending narrator_sound_files sequence_cue_direction sequence_default_engine sequence_narration_drafts sequence_narration_words sequence_voice_delivery sequence_voice_overrides sequence_voices sound_jobs sound_tracks voice_clones voice_profile_versions voice_profiles'.split(' '),
  'story-discovery': 'discovery_conversations discovery_jobs discovery_messages discovery_notices discovery_revisions discovery_saved'.split(' '),
  'story-dna': 'dna_analyses dna_jobs dna_media dna_notices dna_profiles dna_references dna_revisions dna_transcripts'.split(' '),
  'asset-library': 'artwork_job_meta artwork_layers artwork_renders assets library_entries media_candidates stick_library story_worlds transfer_retained_files'.split(' '),
  'series': 'episodes series'.split(' '),
  'settings': 'audio_production_settings creative_limits creative_routes'.split(' '),
  'activity': 'engine_operations speech_recognition_operations jobs notices scene_import_jobs transfer_reports transfer_packages transfer_uploads transfer_commits'.split(' '),
  'system': 'heavy_lock imagegen_identity_migration'.split(' '),
};
groups['video-projects'].push('sculta_models','sculta_jobs');
groups['asset-library'].push('sculta_library');
export const MODULE_IDS = Object.freeze(Object.keys(groups));
export const TABLE_MODULE = Object.freeze(Object.fromEntries(Object.entries(groups).flatMap(([module, names]) => names.map(name => [name, module]))));
export function inspectTables(store) {
  const rows = store.all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' ORDER BY name");
  const tables = rows.map(({name}) => ({name, module: Object.hasOwn(TABLE_MODULE,name) ? TABLE_MODULE[name] : null, policy: name === 'heavy_lock' ? 'rebuild' : 'preserve'}));
  return {tables, unknown: tables.filter(t => !t.module).map(t => t.name)};
}

export {browserOwner} from '../../shared/transfer-browser.ts';

/** No bytes from credentials, engine/model installations or recovery databases enter an ordinary package implicitly. */
export function workspacePolicy(path) {
  // Finder and Explorer leave these in any folder they open. They are not content and belong to their computer.
  if (/(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(path)) return {module:'system', policy:'os-file'};
  if (path === 'wanderer.sqlite' || path === 'wanderer.sqlite-wal' || path === 'wanderer.sqlite-shm') return {module:'system', policy:'sqlite-snapshot'};
  if (path === 'openrouter.key') return {module:'settings', policy:'credential-review'};
  // The Facebook sign-in, and other people's names and comments. Neither ever enters a package.
  if (path === 'facebook.json' || /^facebook\.sqlite(-journal|-wal|-shm)?$/.test(path)) return {module:'settings', policy:'credential-review'};
  // How loud each recording is, measured again when it is missing.
  if (path === 'loudness.json') return {module:'video-projects', policy:'rebuild'};
  if (path.startsWith('transfers/')) return {module:'activity', policy:'rebuild'};
  if (/^(media|exports|story-dna)\/.*\.(incoming|restore|recovery)-[a-f0-9-]{36}$/.test(path)) return {module:'system',policy:'rebuild'};
  if (path.startsWith('media/')) return {module:'asset-library', policy:'preserve'};
  if (path.startsWith('exports/')) return {module:'video-projects', policy:'preserve'};
  // Drawn again from the choices saved with the project.
  if (path.startsWith('post-pictures/')) return {module:'video-projects', policy:'rebuild'};
  if (path.startsWith('story-dna/')) return {module:'story-dna', policy:'preserve'};
  if (path.startsWith('native-render/')) return {module:'video-projects', policy:'rebuild'};
  if (path.startsWith('engines/') || path.startsWith('models/')) return {module:'audio-production', policy:'installation-review'};
  if (path.startsWith('managed-models/')) return {module:'audio-production', policy:'installation-review'};
  if (path.startsWith('runtimes/')) return {module:'audio-production', policy:'installation-review'};
  if (path.startsWith('db-backups/') || path.startsWith('plan-repair-backups/') || path === 'wanderer.sqlite.before-voice-safeguards') return {module:'system', policy:'recovery-review'};
  return {module:null, policy:'unclassified'};
}
/** Whether a full backup would lose the person's work by leaving this path out. */
export const holdsContent=path=>[path,path+'/'].some(p=>['preserve','sqlite-snapshot'].includes(workspacePolicy(p).policy));
