import {createHash} from 'node:crypto';
import {TABLE_MODULE, MODULE_IDS, inspectTables, browserOwner} from './registry.mjs';
import {analysisVersion} from '../story-dna/prompts.mjs';
import {TransferError} from './package.mjs';
import {DEFAULT_LIMITS} from '../audio-production/library.mjs';
/** The only audio settings that travel. Everything else in that table belongs to this computer: it holds the folder of the voice engine, whose interpreter WanderHub runs. New keys stay local until they are named here. */
// The active Whisper model is a safe portable preference (only a catalog ID, never a file path).
const PORTABLE_AUDIO_PREFERENCES=new Set(['whisperActiveModel']);
export const portableSetting=(table,row)=>table!=='audio_production_settings'||Object.hasOwn(DEFAULT_LIMITS,row.key)||PORTABLE_AUDIO_PREFERENCES.has(row.key);
export const quote=name=>'"'+String(name).replaceAll('"','""')+'"';
export const stable=value=>JSON.stringify(value);
export function snapshotRecords(store){
  const coverage=inspectTables(store);if(coverage.unknown.length)throw new TransferError(409,'Unclassified persistent tables: '+coverage.unknown.join(', '));
  const tables={};
  for(const {name}of coverage.tables){if(name==='heavy_lock')continue;const columns=store.all('PRAGMA table_info('+quote(name)+')');const pk=columns.filter(c=>c.pk).sort((a,b)=>a.pk-b.pk).map(c=>c.name);
    if(!pk.length)throw new TransferError(409,'Table has no portable identity: '+name);
    tables[name]={columns:columns.map(c=>c.name),pk,rows:store.all('SELECT * FROM '+quote(name))};
  }return {schemaVersion:store.get('PRAGMA user_version').user_version,tables};
}
export function nodesFor(data){const nodes=[];
  for(const [table,spec]of Object.entries(data.tables))for(const row of spec.rows){const identity=spec.pk.map(k=>row[k]);const key=table+':'+createHash('sha256').update(stable(identity)).digest('hex');nodes.push({key,table,row,pk:spec.pk,dependencies:new Set()});}
  return nodes;
}
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
/** Every record ID inside a text. It looks for the dashes first: matching a whole ID at each letter took minutes on large backups. */
function addIds(text,out){for(const m of text.matchAll(/-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-/gi)){const id=text.slice(Math.max(0,m.index-8),m.index+28);if(UUID.test(id))out.add(id);}}
// A long plan holds over a million values, most of them numbers of its drawings. All records together are limited by size (RECORDS_LIMIT); this only stops one that is built to unfold without end.
const tokens=value=>{const out=new Set();let count=0;function visit(v,depth=0){if(depth>64||++count>20_000_000)throw new TransferError(413,'Structured record exceeds dependency scan limits.');if(typeof v==='string'){out.add(v);addIds(v,out);if(/^[\[{]/.test(v)){let parsed;try{parsed=JSON.parse(v);}catch{return;}visit(parsed,depth+1);}}else if(Array.isArray(v))v.forEach(x=>visit(x,depth+1));else if(v&&typeof v==='object')Object.values(v).forEach(x=>visit(x,depth+1));}visit(value);return out;};
export function contentIdentityTokens(data){const out=new Set();for(const spec of Object.values(data.tables))for(const row of spec.rows)for(const [key,v]of Object.entries(row))if(typeof v==='string'){if(v&&(key==='id'||key.endsWith('_id')||spec.pk.includes(key)))out.add(v);addIds(v,out);}return out;}
/** Preserve original IDs/JSON/fingerprints. Resolve FK-shaped and embedded identity links, plus explicit ownership histories. */
export function selectRecords(data,{kind,selection,ids=[],modules=MODULE_IDS}){
  if(!['projects','discovery','workspace'].includes(kind)||!['all','specific'].includes(selection)||!Array.isArray(ids)||ids.some(id=>typeof id!=='string')||!Array.isArray(modules)||modules.some(m=>!MODULE_IDS.includes(m)))throw new TransferError(400,'Invalid transfer selection.');
  // Rate-limit flags describe this computer's accounts, and settings are not part of a project or a story.
  const travels=n=>n.table!=='creative_limits'&&portableSetting(n.table,n.row)&&(kind==='workspace'||!['settings','system'].includes(TABLE_MODULE[n.table]));
  const nodes=nodesFor(data).filter(travels),byKey=new Map(nodes.map(n=>[n.key,n])),identities=new Map(),owners=new Map();
  // Reverse traversal is ownership, not every consumer of a shared identity.
  // In particular audio_generations.reference_id consumes an asset; it does not belong to it.
  const parents={project_id:['projects'],scene_id:['scenes'],job_id:['jobs','creative_jobs','export_jobs','discovery_jobs','dna_jobs'],profile_id:['voice_profiles','dna_profiles'],conversation_id:['discovery_conversations'],message_id:['discovery_messages'],reference_id:['dna_references'],requirement_id:['asset_requirements'],narration_id:['narrations']};
  for(const n of nodes){if(n.pk.length===1){const v=n.row[n.pk[0]];if(typeof v==='string'){if(!identities.has(v))identities.set(v,[]);identities.get(v).push(n);}}
    if(n.table==='dna_transcripts'&&n.row.sha256){if(!identities.has(n.row.sha256))identities.set(n.row.sha256,[]);identities.get(n.row.sha256).push(n);}
    for(const [column,v]of Object.entries(n.row))if(typeof v==='string')for(const parent of (n.table==='library_entries'&&column==='asset_id'?['assets']:n.table==='sculta_library'&&column==='library_id'?['library_entries']:parents[column]??[])){const key=parent+':'+v;if(!owners.has(key))owners.set(key,[]);owners.get(key).push(n);}}
  const requested=new Set(ids),roots=nodes.filter(n=>kind==='projects'?n.table==='projects'&&(selection==='all'||requested.has(n.row.id)):kind==='discovery'?['discovery_saved','discovery_conversations','dna_profiles'].includes(n.table)&&(selection==='all'||requested.has(n.row.id)):selection==='all'||modules.includes(TABLE_MODULE[n.table]));
  if(kind==='discovery'&&selection==='all')roots.push(...nodes.filter(n=>['dna_analyses','dna_transcripts'].includes(n.table)));
  // A selected workspace module can contain browser state or unlinked files without any DB rows.
  if(!roots.length&&!(kind==='workspace'&&(selection==='all'||modules.length)))throw new TransferError(400,'Select at least one available item.');
  if(kind!=='workspace'&&selection==='specific'&&[...requested].some(id=>!roots.some(n=>n.row.id===id)))throw new TransferError(409,'Selected content changed. Refresh the list.');
  const selected=new Set(),queue=[...roots];
  for(let i=0;i<queue.length;i++){const n=queue[i];if(selected.has(n.key))continue;selected.add(n.key);
    const links=tokens(n.row);if(n.table==='dna_references')for(const text of [n.row.original,n.row.edited])if(typeof text==='string')links.add(createHash('sha256').update(analysisVersion+'\0'+text).digest('hex'));
    for(const value of links)for(const dep of identities.get(value)??[])if(dep.key!==n.key){n.dependencies.add(dep.key);if(!selected.has(dep.key))queue.push(dep);}
    if(n.pk.length===1){const value=n.row[n.pk[0]];for(const child of owners.get(n.table+':'+value)??[]){n.dependencies.add(child.key);if(!selected.has(child.key))queue.push(child);}}
    if(queue.length>1_000_000)throw new TransferError(413,'Dependency graph exceeds V1 limits.');
  }
  const kept=nodes.filter(n=>selected.has(n.key)),tables={};
  for(const [name,spec]of Object.entries(data.tables))tables[name]={...spec,rows:kept.filter(n=>n.table===name).map(n=>n.row)};
  return {data:{...data,tables},roots:roots.map(n=>n.key),nodes:kept.map(n=>({key:n.key,module:TABLE_MODULE[n.table],dependencies:[...n.dependencies].filter(k=>byKey.has(k)&&selected.has(k))}))};
}
export function captureBrowser(value,selection,projectIds){
  if(!value||typeof value!=='object'||Array.isArray(value))throw new TransferError(400,'Browser state must be captured before exporting.');
  if(Buffer.byteLength(stable(value))>8*1024**2)throw new TransferError(413,'Browser state exceeds 8 MiB.');const kept={};
  for(const [key,v]of Object.entries(value)){const owner=browserOwner(key);if(!owner||typeof v!=='string')throw new TransferError(400,'Unclassified browser state. Save or remove the affected draft before exporting.');
    if(selection.kind==='workspace'&&(selection.selection==='all'||selection.modules?.includes(owner)))kept[key]=v;
    else if(selection.kind==='projects'&&projectIds.some(id=>key==='wanderer.titles.'+id||key==='wanderer.planEdits.'+id||key.startsWith('wanderer.view.'+id+'.')))kept[key]=v;
  }return kept;
}
