import {randomUUID} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';

/** The queue and settings tables of the removed image generation engine. Pictures, references and the `jobs` history stay. */
export const retiredTables=['imagegen_image_tasks','imagegen_dispatch_evidence','imagegen_inspections','imagegen_job_retries','imagegen_unresolved','imagegen_jobs','imagegen_settings'];
const VERSION=6;
const detail='WanderHub no longer generates pictures. Copy the prompt, make the picture in your own tool and upload it.';

/**
 * Database version 6. Backs the database up, then in one transaction closes unfinished image jobs and drops the retired tables.
 * A failure leaves the database as it was; running it again does nothing. Media files are never touched.
 * Returns the backup path, or null when there was nothing to remove.
 */
export async function retireGeneration(store,dir){
  if(store.get('PRAGMA user_version').user_version>=VERSION)return null;
  const present=retiredTables.filter(name=>store.get("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",name));
  let backup=null;
  if(present.length){
    const folder=join(dir,'db-backups');
    await mkdir(folder,{recursive:true,mode:0o700});
    backup=join(folder,'before-removing-image-generation-'+randomUUID()+'.sqlite');
    await store.backup(backup);
  }
  store.tx(()=>{
    if(present.includes('imagegen_jobs'))
      for(const job of store.all("SELECT j.id FROM imagegen_jobs g JOIN jobs j ON j.id=g.job_id WHERE j.state IN ('queued','running')")){
        store.run("UPDATE jobs SET state='interrupted', stage='Interrupted', detail=?, updated=? WHERE id=?",detail,Date.now(),job.id);
        store.run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job.id,'Image generation stopped',detail,Date.now());
      }
    for(const name of present)store.run('DROP TABLE '+name);
    store.run('PRAGMA user_version='+VERSION);
  });
  return backup;
}
