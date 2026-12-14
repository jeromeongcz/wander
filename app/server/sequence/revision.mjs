import {createHash} from 'node:crypto';

/** Detects that a project's authored inputs, pictures or reviews changed. \`settings\` is included while the generation engine exists. */
export function createRevision({store,settings}){
  const {get,all}=store;
  const signatureOf=projectId=>{
    const project=get('SELECT format FROM projects WHERE id=?',projectId);
    const plan=get('SELECT config,draft,approved FROM creative_plans WHERE project_id=?',projectId);
    const refs=all('SELECT id,description,prompt,negative,identity_source,library_id,chosen_asset_id FROM asset_requirements WHERE project_id=? ORDER BY id',projectId);
    const bindings=all('SELECT fingerprint,original_id,asset_id,approved FROM sequence_frames WHERE project_id=? ORDER BY fingerprint',projectId);
    const libraries=all('SELECT id,asset_id,approved FROM library_entries ORDER BY id');
    return createHash('sha256').update(JSON.stringify([project,plan,refs,bindings,libraries,settings()])).digest('hex');
  };
  // Include candidate availability in the short-lived compilation lease, without changing persisted retry signatures.
  const reviewRevision=projectId=>get("SELECT name FROM sqlite_master WHERE type='table' AND name='sequence_visual_reviews'")?all('SELECT fingerprint,candidate_id,basis,review FROM sequence_visual_reviews WHERE project_id=? ORDER BY fingerprint,candidate_id,basis',projectId):[];
  const generationRevision=projectId=>createHash('sha256').update(JSON.stringify([signatureOf(projectId),all('SELECT id,state,meta FROM imagegen_results WHERE project_id=? ORDER BY id',projectId),reviewRevision(projectId)])).digest('hex');
  return {signatureOf,reviewRevision,generationRevision};
}
