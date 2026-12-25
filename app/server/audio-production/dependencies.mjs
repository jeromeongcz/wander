/**
 * What depends on a voice or on a library file. Deleting asks this, and "View dependencies" shows it, so the two cannot disagree.
 * Each item: { kind, where, detail } in words a person can act on.
 */
export function createDependencies({ store, running = () => null }) {
  const { get, all } = store;
  const rows = (sql, ...params) => { try { return all(sql, ...params); } catch (error) { if (/no such table/.test(String(error.message))) return []; throw error; } };
  const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

  function forVersions(versionIds) {
    if (!versionIds.length) return [];
    const marks = versionIds.map(() => '?').join(','), voices = versionIds.map(id => 'clone:' + id), items = [];
    for (const r of rows(`SELECT p.title, v.identity FROM sequence_voices v JOIN projects p ON p.id=v.project_id WHERE v.voice IN (${marks}) AND v.identity<>'@narrator-auto' ORDER BY p.title, v.identity`, ...voices))
      items.push(r.identity === '@narrator' ? { kind: 'narrator', where: r.title, detail: 'Narrator of this video' } : { kind: 'character', where: r.title, detail: 'Voice of a character in this video' });
    for (const r of rows(`SELECT p.title, o.scope FROM sequence_voice_overrides o JOIN projects p ON p.id=o.project_id WHERE o.voice IN (${marks}) ORDER BY p.title, o.scope`, ...voices))
      items.push({ kind: r.scope + '-voice', where: r.title, detail: { project: 'Default voice of this video', scene: 'Voice of a scene in this video', shot: 'Voice of a shot in this video', cue: 'Voice of a line in this video' }[r.scope] });
    for (const [table, kind, one, many] of [['sequence_audio', 'approved-take', 'approved line', 'approved lines'], ['sequence_audio_pending', 'waiting-take', 'line waiting for approval', 'lines waiting for approval'], ['sequence_narration_drafts', 'waiting-take', 'line waiting for approval', 'lines waiting for approval'], ['sequence_audio_history', 'earlier-take', 'earlier or rejected take', 'earlier or rejected takes']])
      for (const r of rows(`SELECT p.title, count(*) AS n FROM ${table} a JOIN projects p ON p.id=a.project_id
          WHERE json_valid(a.metadata) AND json_extract(a.metadata,'$.spec.voice') IN (${marks}) GROUP BY p.id ORDER BY p.title`, ...voices))
        items.push({ kind, where: r.title, detail: plural(r.n, one, many) });
    for (const r of rows(`SELECT title FROM narrations WHERE version_id IN (${marks})
        UNION SELECT n.title FROM narration_voices v JOIN narrations n ON n.id=v.narration_id WHERE v.version_id IN (${marks}) ORDER BY 1`, ...versionIds, ...versionIds))
      items.push({ kind: 'narration', where: r.title, detail: 'Narration that speaks in this voice' });
    for (const r of rows(`SELECT n.title, count(*) AS n FROM (
          SELECT narration_id FROM narration_segments WHERE clip_id IS NOT NULL AND clip_version IN (${marks})
          UNION ALL SELECT narration_id FROM narration_segments WHERE pending_clip_id IS NOT NULL AND pending_version IN (${marks})
          UNION ALL SELECT narration_id FROM narration_takes WHERE version_id IN (${marks})
        ) x JOIN narrations n ON n.id=x.narration_id GROUP BY n.id ORDER BY n.title`, ...versionIds, ...versionIds, ...versionIds))
      items.push({ kind: 'narration-audio', where: r.title, detail: plural(r.n, 'sentence recording') + ' made in this voice' });
    const job = running();
    if (job && job.versionIds.some(id => versionIds.includes(id))) items.push({ kind: 'job', where: job.name, detail: 'Audio is being made in this voice now' });
    return items;
  }

  function forFile(fileId) {
    const items = [];
    for (const r of rows(`SELECT DISTINCT p.name FROM voice_profile_versions v JOIN voice_profiles p ON p.id=v.profile_id WHERE instr(v.source_asset_ids, ?) > 0`, `"${fileId}"`))
      items.push({ kind: 'voice', where: r.name, detail: 'Voice made from this file' });
    for (const r of rows(`SELECT DISTINCT title FROM narrations WHERE final_id=?
        UNION SELECT DISTINCT n.title FROM narration_segments s JOIN narrations n ON n.id=s.narration_id WHERE s.clip_id=? OR s.pending_clip_id=?
        UNION SELECT DISTINCT n.title FROM narration_takes t JOIN narrations n ON n.id=t.narration_id WHERE t.clip_id=?`, fileId, fileId, fileId, fileId))
      items.push({ kind: 'narration-audio', where: r.title, detail: 'Audio of this narration' });
    for (const r of rows('SELECT p.title, count(*) AS n FROM audio_placements a JOIN projects p ON p.id=a.project_id WHERE a.asset_id=? GROUP BY p.id ORDER BY p.title', fileId))
      items.push({ kind: 'audio-mixing', where: r.title, detail: plural(r.n, 'Audio Mixing placement') + ' in this video' });
    for (const r of rows('SELECT p.title FROM project_intros i JOIN projects p ON p.id=i.project_id WHERE i.asset_id=? ORDER BY p.title', fileId))
      items.push({ kind: 'audio-mixing', where: r.title, detail: 'Intro audio of this video' });
    const job = running();
    if (job && job.referenceIds.includes(fileId)) items.push({ kind: 'job', where: job.name, detail: 'Audio is being made from this file now' });
    return items;
  }

  return {
    forVersions, forFile,
    forProfile: profileId => forVersions(all('SELECT id FROM voice_profile_versions WHERE profile_id=?', profileId).map(v => v.id)),
    revokedReference: fileId => !!get(`SELECT 1 FROM voice_profile_versions WHERE revoked_at IS NOT NULL AND instr(source_asset_ids, ?) > 0`, `"${fileId}"`),
  };
}
