import {createResults} from './results.mjs';
import {createReferenceResolver} from './resolve.mjs';
import {createExternalReferencePrompt} from './external-prompt.mjs';

/** Saved pictures and the references they were made from. Pictures arrive by upload; nothing is generated here. */
export function createPictures({store,publish,requirements=null}){
  const {all}=store;
  store.exec(`CREATE TABLE IF NOT EXISTS imagegen_results (
    id TEXT PRIMARY KEY REFERENCES assets(id), job_id TEXT NOT NULL, scene_id TEXT NOT NULL, project_id TEXT NOT NULL,
    state TEXT NOT NULL, meta TEXT NOT NULL, created INTEGER NOT NULL
  );`);
  // Results can belong to a requirement in the project's asset list (added after the first release; idempotent).
  if(!all('PRAGMA table_info(imagegen_results)').some(c=>c.name==='requirement_id'))store.exec('ALTER TABLE imagegen_results ADD COLUMN requirement_id TEXT');
  const resolver=createReferenceResolver({store,requirements});
  return {
    requirements,
    ...createResults({store,publish}),
    referenceCompatibility:resolver.referenceCompatibility,
    resolveFrameReference:resolver.resolveFrameReference,
    externalPrompt:createExternalReferencePrompt({store,requirements,projectPolicy:resolver.projectPolicy}),
  };
}
