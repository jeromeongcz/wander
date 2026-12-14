// Records which picture belongs to which frame and reference, so the record can be compared before and after a change.
//   node scripts/snapshot-frame-links.mjs <workspace> > before.json
//   node scripts/snapshot-frame-links.mjs <workspace> --compare before.json
// It works on a temporary copy of the database and media. The given workspace is only read, and the API key file is not copied.
import {DatabaseSync,backup} from 'node:sqlite';
import {cp,mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {start} from '../app/server/index.mjs';

const [source,flag,recorded]=process.argv.slice(2);
if(!source||(flag&&(flag!=='--compare'||!recorded))){console.error('Usage: node scripts/snapshot-frame-links.mjs <workspace> [--compare file.json]');process.exit(2);}

export async function snapshot(workspace){
  const dir=await mkdtemp(join(tmpdir(),'wanderhub-links-'));
  try{
    const live=new DatabaseSync(join(workspace,'wanderer.sqlite'),{readOnly:true});
    try{await backup(live,join(dir,'wanderer.sqlite'));}finally{live.close();}
    // A real copy: server start removes unreferenced media files, which must never happen to the originals.
    await cp(join(workspace,'media'),join(dir,'media'),{recursive:true});
    const server=await start({port:0,dir});
    try{
      const get=async path=>{const response=await fetch('http://127.0.0.1:'+server.port+'/api'+path,{headers:{'X-Wanderer':'1'}});return {status:response.status,body:await response.json()};};
      const state=(await get('/state')).body,projects={};
      for(const project of [...state.projects].sort((a,b)=>a.id.localeCompare(b.id))){
        const sheet=await get('/projects/'+project.id+'/sequences');
        // Approval records are read from the database too: one can exist for a frame the current plan no longer has.
        const copy=new DatabaseSync(join(dir,'wanderer.sqlite'),{readOnly:true});
        const approvals=Object.fromEntries(copy.prepare('SELECT fingerprint,original_id FROM sequence_frames WHERE project_id=? AND approved IS NOT NULL ORDER BY fingerprint').all(project.id).map(row=>[row.fingerprint,row.original_id]));
        copy.close();
        projects[project.id]=sheet.status!==200?{error:sheet.status,approvals}:{
          approvals,
          frames:Object.fromEntries(sheet.body.assets.map(a=>[a.fingerprint,a.binding?.approved?a.binding.original_id:null]).sort()),
          references:Object.fromEntries(state.imagegen.requirements.filter(r=>r.project_id===project.id).map(r=>[r.id,r.chosen_asset_id??null]).sort()),
        };
      }
      return {projects};
    }finally{await server.close();}
  }finally{await rm(dir,{recursive:true,force:true});}
}

/** Every frame or reference that was recorded and is now missing or points elsewhere. */
export function differences(before,after){
  const found=[];
  for(const [project,was] of Object.entries(before.projects)){
    const now=after.projects[project];
    if(!now){found.push('project '+project+' is gone');continue;}
    if(was.error!==now.error)found.push('project '+project+' now answers '+(now.error??200));
    for(const kind of ['approvals','frames','references'])for(const [key,picture] of Object.entries(was[kind]??{})){
      if(!(key in (now[kind]??{})))found.push(`${project} ${kind} ${key} is gone`);
      else if(now[kind][key]!==picture)found.push(`${project} ${kind} ${key}: ${picture} -> ${now[kind][key]}`);
    }
  }
  return found;
}

const after=await snapshot(resolve(source));
if(!recorded)console.log(JSON.stringify(after,null,1));
else{
  const found=differences(JSON.parse(await readFile(recorded,'utf8')),after);
  console.log(found.length?found.join('\n'):'No frame or reference links changed.');
  process.exitCode=found.length?1:0;
}
