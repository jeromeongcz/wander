import {readVersion} from './saved-versions.mjs';
// A long plan is over 10 MB of JSON and every refresh of every open page asks for it several times, so each version is parsed once and shared.
const stores=new WeakMap(),baselines=new WeakMap(),synopses=new WeakMap();
const mapOf=(maps,store)=>maps.get(store)??maps.set(store,new Map()).get(store);
const keptFor=store=>mapOf(stores,store);
/** A plan's version and approval. The index is named because the database would otherwise walk through the whole draft to reach them. */
export const planVersion=(store,id)=>store.get('SELECT version,approved FROM creative_plans INDEXED BY creative_plans_state WHERE project_id=?',id);
/** The parsed draft of a project's plan, or null. It is shared: read it, never change it. */
export function sharedDraft(store,id){
  const kept=keptFor(store),row=planVersion(store,id);
  // The size is in the row's header, so asking for it does not read the draft. It tells an imported plan from the one it replaced.
  const size=row&&store.get('SELECT octet_length(draft) AS size FROM creative_plans WHERE project_id=?',id).size;
  if(!size){kept.delete(id);return null;}
  const key=[row.version,row.approved,size].join(':'),known=kept.get(id);
  if(known?.key===key)return known.draft;
  const draft=JSON.parse(store.get('SELECT draft FROM creative_plans WHERE project_id=?',id).draft);
  kept.set(id,{key,draft});return draft;
}
/** What the card of a project that is not open tells about its story, or null. Its plan is not parsed for it, and each version is read once. */
export function planSynopsis(store,id){
  const kept=mapOf(synopses,store),row=planVersion(store,id);
  const size=row&&store.get('SELECT octet_length(draft) AS size FROM creative_plans WHERE project_id=?',id).size;
  if(!size){kept.delete(id);return null;}
  const key=[row.version,size].join(':'),known=kept.get(id);
  if(known?.key===key)return known.synopsis;
  const read=store.get(`SELECT draft->>'$.logline' AS logline,draft->>'$.storyArc' AS storyArc FROM creative_plans WHERE project_id=? AND json_valid(draft)`,id);
  const [logline,storyArc]=[read?.logline,read?.storyArc].map(v=>String(v??'').trim());
  const synopsis=logline||storyArc?{logline,storyArc}:null;
  kept.set(id,{key,synopsis});return synopsis;
}
/** The plan approved before this version, or null. Shared as well. Only the project on screen needs it, so the last few are kept. */
export function sharedApproved(store,id,before){
  const {version}=store.get('SELECT max(version) AS version FROM creative_history WHERE project_id=? AND approved IS NOT NULL AND version<?',id,before);
  if(version===null)return null;
  const kept=mapOf(baselines,store),{size}=store.get('SELECT octet_length(draft) AS size FROM creative_history WHERE project_id=? AND version=?',id,version);
  const key=[version,size].join(':'),known=kept.get(id);
  if(known?.key===key)return known.draft;
  const draft=readVersion(store,id,store.get('SELECT draft FROM creative_history WHERE project_id=? AND version=?',id,version).draft);
  kept.delete(id);kept.set(id,{key,draft});if(kept.size>4)kept.delete(kept.keys().next().value);
  return draft;
}
/** Called when a plan is written. */
export const forgetDraft=(store,id)=>{keptFor(store).delete(id);mapOf(synopses,store).delete(id);};
