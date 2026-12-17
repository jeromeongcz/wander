import {mkdir,readFile,writeFile,rm,lstat,realpath,link,rename} from 'node:fs/promises';
import {join,dirname,resolve,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {open} from 'node:fs/promises';
import {snapshotRecords,selectRecords,nodesFor,stable,quote,contentIdentityTokens} from './records.mjs';
import {TABLE_MODULE,browserOwner,workspacePolicy} from './registry.mjs';
/** One row per setting on every computer, so a different value is a choice to make and never a conflict. */
const SETTINGS_TABLES=new Set(['creative_routes','audio_production_settings']);
/** Present in every backup WanderHub has ever made. Other tables may have been added by a later update. */
const CORE_TABLES=['projects','scenes','assets','jobs'];
const NEWER='This package was made by a newer version of WanderHub. Update WanderHub, then try again.';
import {TransferError,portablePath} from './package.mjs';
import {copyChecked} from './archive.mjs';
export async function digestFile(path){const h=await open(path,'r');try{const hash=createHash('sha256'),b=Buffer.alloc(1024**2);for(;;){const r=await h.read(b,0,b.length,null);if(!r.bytesRead)break;hash.update(b.subarray(0,r.bytesRead));}return hash.digest('hex');}finally{await h.close();}}
/** Columns the app parses as JSON when it reads a row back. `object` columns must also hold an object. */
const JSON_COLUMNS={creative_plans:{config:'object',draft:'object'},creative_history:{draft:'object'},creative_routes:{prefs:'object'},creative_jobs:{route:'json',result_meta:'json'},creative_job_inputs:{spec:'json'},
 library_entries:{tags:'json'},asset_requirements:{scenes:'json'},imagegen_reference_versions:{metadata:'json'},imagegen_results:{meta:'json'},sequence_job_requests:{scope:'json'},sequence_visual_reviews:{review:'json'},sequence_frame_versions:{geometry:'json'},
 sequence_audio:{metadata:'json'},sequence_audio_history:{metadata:'json'},artwork_reviews:{reasons:'json',route:'json',detail:'json'},media_candidates:{provenance:'json',coverage:'json',receipt:'json'},
 discovery_conversations:{intelligent:'json'},discovery_messages:{route:'json',usage:'json'},discovery_revisions:{card:'object'},discovery_jobs:{route:'json',result:'json',result_meta:'json'},discovery_saved:{card:'object'},
 voice_profile_versions:{settings:'json',source_asset_ids:'json'},audio_library_analysis:{result:'json'},audio_generations:{settings:'json',metrics:'json'},dna_analyses:{analysis:'json'},dna_revisions:{do_not_copy:'json'},dna_jobs:{route:'json',usage:'json'}};
function validateStructured(table,row){
 if(!Object.hasOwn(JSON_COLUMNS,table))return;
 for(const [column,kind]of Object.entries(JSON_COLUMNS[table])){const raw=row[column];if(raw===null||raw===undefined||raw==='')continue;
  let value,valid=typeof raw==='string';if(valid)try{value=JSON.parse(raw);}catch{valid=false;}
  if(!valid||(kind==='object'&&value!==null&&(typeof value!=='object'||Array.isArray(value))))throw new TransferError(422,'Package contains damaged content ('+table+'.'+column+'). Nothing was imported.');
 }
}
/** A job that was running when its backup was made is not running here. */
function importedRow(table,original){const row={...original};if(['jobs','creative_jobs','export_jobs','discovery_jobs','dna_jobs'].includes(table)&&['running','queued'].includes(row.state)){row.state='interrupted';if('stage'in row)row.stage='Interrupted';}return row;}
function ensureReadable(verify){try{verify();}catch{throw new TransferError(422,'This package contains content WanderHub cannot open. Nothing was imported.');}}
export class RecoveryRequiredError extends TransferError{
 constructor(cause){super(409,'Recovery is incomplete. The import failed and WanderHub could not finish putting the original files back, so the workspace is locked. Free up disk space, then restart WanderHub to finish the recovery.');this.cause=cause;}
}
async function undo(store,dir,journal,state){
 try{await rollbackJournal(store,dir,state);await rm(journal,{force:true});}catch(error){throw new RecoveryRequiredError(error);}
}
export function validateRecords(store,data,manifest){
  const current=snapshotRecords(store);
  if(Number.isInteger(data?.schemaVersion)&&data.schemaVersion>current.schemaVersion)throw new TransferError(422,NEWER);
  if(!data||!Number.isInteger(data.schemaVersion)||!data.tables||typeof data.tables!=='object'||Array.isArray(data.tables)||!data.browser||typeof data.browser!=='object'||Array.isArray(data.browser))throw new TransferError(422,'Package records are incompatible.');
  let count=0;
  if(data.missingFiles!==undefined&&(!Array.isArray(data.missingFiles)||data.missingFiles.some(p=>typeof p!=='string'||!/^(media|exports|story-dna)\/[^/]+$/.test(p))))throw new TransferError(422,'Package records are incompatible.');
  for(const [table,spec]of Object.entries(data.tables)){
    const own=Object.hasOwn(current.tables,table)?current.tables[table]:null;
    if(!own||!Object.hasOwn(TABLE_MODULE,table))throw new TransferError(422,NEWER);
    if(!spec||!Array.isArray(spec.rows)||!Array.isArray(spec.columns)||new Set(spec.columns).size!==spec.columns.length||spec.columns.some(c=>typeof c!=='string'))throw new TransferError(422,'Package schema differs from this WanderHub version.');
    if(spec.columns.some(c=>!own.columns.includes(c)))throw new TransferError(422,NEWER);
    // An older package lacks the columns added since. SQLite fills them in, provided each one can be empty or has a default.
    const absent=own.columns.filter(c=>!spec.columns.includes(c));
    if(stable(spec.pk)!==stable(own.pk)||(absent.length&&store.all('PRAGMA table_info('+quote(table)+')').some(c=>absent.includes(c.name)&&c.notnull&&c.dflt_value===null)))throw new TransferError(422,'Package schema differs from this WanderHub version.');
    count+=spec.rows.length;if(count>100_000)throw new TransferError(413,'Package record limit exceeded.');
    const identities=new Set();for(const row of spec.rows){if(!row||typeof row!=='object'||Array.isArray(row)||stable(Object.keys(row))!==stable(spec.columns)||Object.values(row).some(v=>v!==null&&(!['number','string'].includes(typeof v)||(typeof v==='number'&&(!Number.isFinite(v)||Math.abs(v)>Number.MAX_SAFE_INTEGER))))||spec.pk.some(k=>row[k]===null))throw new TransferError(422,'Invalid package record values.');
      validateStructured(table,row);
      if(['assets','project_music','media_candidates','audio_sources'].includes(table)&&!['image/png','image/jpeg','image/webp','audio/wav','audio/x-wav','audio/mpeg','audio/mp4','audio/flac','audio/ogg','video/mp4','video/webm','video/quicktime'].includes(row.mime))throw new TransferError(422,'Package contains an unsupported or active media MIME type.');
      const key=stable(spec.pk.map(k=>row[k]));if(identities.has(key))throw new TransferError(422,'Duplicate record identity.');identities.add(key);}
  }
  for(const [key,value]of Object.entries(data.browser))if(!browserOwner(key)||typeof value!=='string')throw new TransferError(422,'Invalid captured browser state.');
  const nodes=nodesFor(data),declared=new Map(manifest.records.map(n=>[n.key,n.module]));if(nodes.length!==manifest.records.length||nodes.some(n=>declared.get(n.key)!==TABLE_MODULE[n.table]))throw new TransferError(422,'Manifest does not describe its payload records.');
  validateRequiredFiles(data,manifest.files);
  return current;
}
export function validateRequiredFiles(data,files){
 // Files that were already gone when the package was made are listed as such, and are not expected in it.
 const paths=new Set([...files.map(f=>f.path),...(data.missingFiles??[])]);
 for(const table of ['assets','project_music','media_candidates','audio_sources'])for(const row of data.tables[table]?.rows??[])if(!paths.has('media/'+row.id))throw new TransferError(422,'Package omits a required media file.');
 for(const row of data.tables.dna_media?.rows??[])if(row.has_file&&!paths.has('story-dna/'+row.sha256))throw new TransferError(422,'Package omits Story DNA reference media.');
 for(const row of data.tables.transfer_retained_files?.rows??[])if(!paths.has(row.path))throw new TransferError(422,'Package omits retained media.');
}
function retainUnlinkedMedia(store,files){
 for(const f of files){if(!/^media\/[^/]+$/.test(f.path))continue;const id=f.path.slice(6),candidate=id.endsWith('.thumb.png')?id.slice(0,-10):id;
  const known=['assets','project_music','media_candidates','audio_sources'].some(table=>store.get('SELECT 1 FROM sqlite_master WHERE name=?',table)&&store.get('SELECT 1 FROM '+quote(table)+' WHERE id=?',table==='media_candidates'?candidate:id));
  if(!known)store.run('INSERT OR REPLACE INTO transfer_retained_files VALUES (?,?,?)',f.path,f.bytes,f.sha256);
 }
}
export function rootsFor(data,kind){const tables=kind==='projects'?['projects']:kind==='discovery'?['discovery_saved','discovery_conversations','dna_profiles']:[];return tables.flatMap(table=>(data.tables[table]?.rows??[]).map(row=>({id:row.id,title:row.title??row.name??(()=>{try{return JSON.parse(row.card).title??'Saved story';}catch{return 'Saved story';}})(),type:table})));}
export function conflicts(store,data){const found=[];
  for(const node of nodesFor(data)){if(SETTINGS_TABLES.has(node.table))continue;
    const where=node.pk.map(k=>quote(k)+' IS ?').join(' AND '),existing=store.get('SELECT * FROM '+quote(node.table)+' WHERE '+where,...node.pk.map(k=>node.row[k]));if(!existing)continue;
    // Compare what the package knows about. Columns added by a later update are not differences.
    const known=stable(Object.fromEntries(Object.keys(node.row).map(k=>[k,existing[k]])));
    if(known!==stable(node.row)&&known!==stable(importedRow(node.table,node.row)))found.push(node.key);}
  return found;
}
export function scopeData(data,body){const scoped=selectRecords(data,{kind:body.kind,selection:body.selection,ids:body.ids??[],modules:body.modules}).data;return {...scoped,selection:body,browser:Object.fromEntries(Object.entries(data.browser).filter(([key])=>body.kind==='workspace'?(body.selection==='all'||body.modules?.includes(browserOwner(key))):body.kind==='projects'?(scoped.tables.projects?.rows??[]).some(p=>key==='wanderer.titles.'+p.id||key==='wanderer.planEdits.'+p.id||key.startsWith('wanderer.view.'+p.id+'.')):false))};}
const fileTokens=new WeakMap();
export function belongsFile(path,data){const [folder,file]=path.split('/');if(folder==='data')return false;
 if(folder==='story-dna')return(data.tables.dna_media?.rows??[]).some(r=>r.sha256===file&&r.has_file);
 if(folder==='exports')return(data.tables.export_jobs?.rows??[]).some(r=>file===r.id+'.mp4'||file===r.id+'.srt');
 if(folder==='media'){if(!fileTokens.has(data))fileTokens.set(data,contentIdentityTokens(data));const ids=fileTokens.get(data);return ids.has(file)||ids.has(file.split('.')[0]);}return false;
}
export async function safeDestination(dir,path){portablePath(path);if(!/^(media|exports|story-dna)\/[^/]+$/.test(path))throw new TransferError(422,'Invalid destination content location.');
  const base=await realpath(dir),folder=join(base,dirname(path));await mkdir(folder,{recursive:true,mode:0o700});if(await realpath(folder)!==resolve(folder))throw new TransferError(409,'Destination contains a symlink.');return join(base,path);
}
export async function mergeImport({store,dir,stage,manifest,data,jobId,signal,progress=()=>{},fault=()=>{},verify=()=>{},replaceSettings=false}){
  if(conflicts(store,data).length)throw new TransferError(409,'Some IDs already contain different content. Keep those items and select non-conflicting content.');
  const files=manifest.files.filter(f=>workspacePolicy(f.path).policy!=='os-file'&&(belongsFile(f.path,data)||(manifest.kind==='workspace'&&(data.selection?.selection==='all'||data.selection?.modules?.includes(f.module))&&f.path!=='data/records.json')));
  validateRequiredFiles(data,files);
  for(const f of files){const target=await safeDestination(dir,f.path),info=await lstat(target).catch(e=>{if(e.code==='ENOENT')return null;throw e;});if(info&&(info.isSymbolicLink()||!info.isFile()||await digestFile(target)!==f.sha256))throw new TransferError(409,'Existing media differs from the imported package.');}
  const journal=join(dir,'transfers','journal-'+jobId+'.json'),created=[];
  try{
    for(const f of files){signal?.throwIfAborted();const target=await safeDestination(dir,f.path);if(await lstat(target).catch(()=>null))continue;
      const temp=target+'.incoming-'+jobId;await rm(temp,{force:true});const copied=await copyChecked(join(stage,f.path),temp,{signal});if(copied.sha256!==f.sha256||copied.bytes!==f.bytes){await rm(temp,{force:true});throw new TransferError(422,'Staged media changed after inspection.');}
      const identity=await lstat(temp,{bigint:true});created.push({path:f.path,ino:String(identity.ino),dev:String(identity.dev)});const journalTemp=journal+'.part',handle=await open(journalTemp,'w',0o600);try{await handle.writeFile(JSON.stringify({jobId,created}));await handle.sync();}finally{await handle.close();}await rename(journalTemp,journal);
      await link(temp,target);await rm(temp,{force:true});fault('file-copied');progress(created.length,files.length);
    }
    signal?.throwIfAborted();
    store.tx(()=>{store.exec('PRAGMA defer_foreign_keys=ON');
      if(conflicts(store,data).length)throw new TransferError(409,'Destination records changed. Inspect the import again.');
      for(const [table,spec]of Object.entries(data.tables))for(const original of spec.rows){const row=importedRow(table,original);
        const columns=spec.columns,exists=store.get('SELECT 1 FROM '+quote(table)+' WHERE '+spec.pk.map(k=>quote(k)+' IS ?').join(' AND '),...spec.pk.map(k=>row[k]));if(!exists)store.run('INSERT INTO '+quote(table)+'('+columns.map(quote).join(',')+') VALUES ('+columns.map(()=>'?').join(',')+')',...columns.map(k=>row[k]));
        else if(replaceSettings&&SETTINGS_TABLES.has(table)){const set=columns.filter(k=>!spec.pk.includes(k));if(set.length)store.run('UPDATE '+quote(table)+' SET '+set.map(k=>quote(k)+'=?').join(',')+' WHERE '+spec.pk.map(k=>quote(k)+' IS ?').join(' AND '),...set.map(k=>row[k]),...spec.pk.map(k=>row[k]));}}
      const errors=store.all('PRAGMA foreign_key_check');if(errors.length)throw new TransferError(422,'Package is missing required relational dependencies.');
      ensureReadable(verify);
      retainUnlinkedMedia(store,files);fault('before-commit');store.run('INSERT INTO transfer_commits VALUES (?,?)',jobId,Date.now());
    });
    await rm(journal,{force:true}).catch(()=>{});return {committed:true,browser:data.browser,records:nodesFor(data).length,files:files.length,message:'Content imported. Existing items were preserved.'};
  }catch(e){if(!store.get('SELECT 1 FROM transfer_commits WHERE job_id=?',jobId))await undo(store,dir,journal,{jobId,created});throw e;}
}

export async function rollbackJournal(store,dir,value){
 if(typeof value.jobId!=='string'||!/^[a-f0-9-]{36}$/.test(value.jobId))throw new TransferError(409,'Invalid recovery identity.');
 if(store.get('SELECT 1 FROM transfer_commits WHERE job_id=?',value.jobId))return;
 if(!Array.isArray(value.created)||value.created.length>20_000||!Array.isArray(value.replaced??[])||(value.replaced??[]).length>20_000)throw new TransferError(409,'Invalid recovery journal.');
 for(const item of value.created){const path=typeof item==='string'?item:item.path,target=await safeDestination(dir,path);const info=await lstat(target,{bigint:true}).catch(e=>{if(e.code==='ENOENT')return null;throw e;});if(info&&(typeof item==='string'||(String(info.ino)===item.ino&&String(info.dev)===item.dev)))await rm(target,{force:true});await rm(target+'.incoming-'+value.jobId,{force:true});}
 for(const path of value.replaced??[]){const source=join(dir,'transfers','safety-'+value.jobId,path),target=await safeDestination(dir,path),temp=target+'.recovery-'+value.jobId;await rm(temp,{force:true});await copyChecked(source,temp);const {rename}=await import('node:fs/promises');await rename(temp,target);await rm(target+'.restore-'+value.jobId,{force:true});}
 for(const item of value.created){const target=await safeDestination(dir,typeof item==='string'?item:item.path);await rm(target+'.restore-'+value.jobId,{force:true});}
}
export async function restoreWorkspace({store,dir,stage,manifest,data,jobId,signal,progress=()=>{},fault=()=>{},verify=()=>{}}){
 const current=snapshotRecords(store);
 // V1 backups made before retained-file tracking have no rows/table for this additive registry.
 const expected=Object.keys(current.tables),provided=Object.keys(data.tables);
 if(provided.some(t=>!expected.includes(t))||CORE_TABLES.some(t=>!provided.includes(t)))throw new TransferError(422,'Complete restore requires the same initialized application schema.');
 validateRequiredFiles(data,manifest.files);
 const {rename}=await import('node:fs/promises'),base=join(dir,'transfers'),safety=join(base,'safety-'+jobId),journal=join(base,'journal-'+jobId+'.json'),state={jobId,created:[],replaced:[]};
 await mkdir(safety,{recursive:true,mode:0o700});const savedJob=store.get('SELECT * FROM jobs WHERE id=?',jobId),savedPackage=store.get('SELECT * FROM transfer_packages WHERE job_id=?',jobId);
 async function journalSync(){const temp=journal+'.part',handle=await open(temp,'w',0o600);try{await handle.writeFile(stable(state));await handle.sync();}finally{await handle.close();}await rename(temp,journal);}
 const {inspectWorkspace}=await import('./inspection.mjs'),coverage=await inspectWorkspace({store,dir,signal});if(coverage.unknown.length)throw new TransferError(409,'Unclassified destination files must be resolved before complete restore.');
 // Keep original content even if normal app startup later cleans files no longer referenced by the restored database.
 for(const file of coverage.files.filter(f=>f.policy==='preserve')){signal?.throwIfAborted();await copyChecked(join(dir,file.path),join(safety,file.path),{signal});}
 const files=manifest.files.filter(f=>f.path!=='data/records.json'&&workspacePolicy(f.path).policy!=='os-file');
 try{
  for(let i=0;i<files.length;i++){signal?.throwIfAborted();const f=files[i],target=await safeDestination(dir,f.path),existing=await lstat(target).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
    if(existing&&(existing.isSymbolicLink()||!existing.isFile()))throw new TransferError(409,'Destination content is not a regular file.');
    if(existing&&await digestFile(target)===f.sha256)continue;
    if(existing)state.replaced.push(f.path);else state.created.push(f.path);await journalSync();const temp=target+'.restore-'+jobId;await rm(temp,{force:true});const check=await copyChecked(join(stage,f.path),temp,{signal});if(check.sha256!==f.sha256||check.bytes!==f.bytes)throw new TransferError(422,'Staged content changed.');await rename(temp,target);fault('file-promoted');progress(i+1,files.length);
  }
  signal?.throwIfAborted();
  store.tx(()=>{store.exec('PRAGMA defer_foreign_keys=ON');for(const table of Object.keys(current.tables))store.run('DELETE FROM '+quote(table));
    for(const [table,spec]of Object.entries(data.tables))for(const original of spec.rows){const row=importedRow(table,original);
      store.run('INSERT INTO '+quote(table)+'('+spec.columns.map(quote).join(',')+') VALUES ('+spec.columns.map(()=>'?').join(',')+')',...spec.columns.map(k=>row[k]));}
    for(const [table,row]of [['jobs',savedJob],['transfer_packages',savedPackage]])if(row&&!store.get('SELECT 1 FROM '+quote(table)+' WHERE '+(table==='jobs'?'id':'job_id')+'=?',jobId)){const cols=Object.keys(row);store.run('INSERT INTO '+quote(table)+'('+cols.map(quote).join(',')+') VALUES ('+cols.map(()=>'?').join(',')+')',...cols.map(k=>row[k]));}
    if(store.all('PRAGMA foreign_key_check').length)throw new TransferError(422,'Restore contains broken relational dependencies.');ensureReadable(verify);retainUnlinkedMedia(store,files);fault('before-commit');store.run('INSERT OR REPLACE INTO transfer_commits VALUES (?,?)',jobId,Date.now());
  });await rm(journal,{force:true}).catch(()=>{});return {committed:true,needsRestart:true,browser:data.browser,records:nodesFor(data).length,files:files.length,safetyCopy:'transfers/safety-'+jobId,message:'Workspace restored. Restart WanderHub before continuing. Original content and the safety database copy are retained in the transfers folder.'};
 }catch(e){await undo(store,dir,journal,state);throw e;}
}
