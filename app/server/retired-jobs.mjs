import {randomUUID} from 'node:crypto';

/** Image jobs left queued or running by a version that could generate pictures can never finish now. */
export function interruptImageJobs({get,all,run,tx}){
  if(!get("SELECT name FROM sqlite_master WHERE type='table' AND name='imagegen_jobs'"))return;
  const detail='WanderHub no longer generates pictures. Copy the prompt, make the picture in your own tool and upload it.';
  tx(()=>{
    for(const job of all("SELECT j.id FROM imagegen_jobs g JOIN jobs j ON j.id=g.job_id WHERE j.state IN ('queued','running')")){
      run("UPDATE jobs SET state='interrupted', stage='Interrupted', detail=?, updated=? WHERE id=?",detail,Date.now(),job.id);
      run('INSERT INTO notices VALUES (?,?,?,?,?,0)',randomUUID(),job.id,'Image generation stopped',detail,Date.now());
    }
  });
}
