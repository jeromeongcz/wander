import {randomUUID} from 'node:crypto';
import {validateMotionEffect} from '../../shared/motion-effects.ts';
import {CreativeError} from '../creative/providers.mjs';

const fail=(status,message)=>{throw new CreativeError(status,message,'validation');};

/** Persists allowlisted visual effect configurations separately from authored scripts and artwork. */
export function createMotionEffects({store,creative,publish,shotsFor,changed}){
  const {all,run,tx}=store;
  store.exec(`CREATE TABLE IF NOT EXISTS sequence_visual_effects(
    project_id TEXT NOT NULL REFERENCES projects(id), instance_id TEXT NOT NULL, shot_id TEXT NOT NULL,
    preset_id TEXT NOT NULL, start REAL NOT NULL, end REAL NOT NULL, intensity REAL NOT NULL,
    direction REAL NOT NULL, speed REAL NOT NULL, source_job TEXT, request TEXT NOT NULL DEFAULT '', ordinal INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL, PRIMARY KEY(project_id,instance_id),
    UNIQUE(project_id,source_job,shot_id,ordinal)
  )`);
  const rows=id=>all('SELECT instance_id AS id,shot_id AS shotId,preset_id AS presetId,start,end,intensity,direction,speed,source_job AS sourceJob,request,created FROM sequence_visual_effects WHERE project_id=? ORDER BY created,instance_id',id);
  function applyProposal(id,body){
    if(body?.confirm!==true)fail(400,'Confirm applying the reviewed effect proposal.');
    const proposal=creative.effectProposal(id,String(body.jobId??''));
    if(!proposal)fail(404,'Effect proposal not found.');
    if(proposal.applied)fail(409,'This effect proposal has already been applied.');
    if(proposal.stale)fail(409,'The selected shot plan changed while the effect proposal was being reviewed. Request a fresh proposal.');
    const shots=shotsFor(id),byId=new Map(shots.map(x=>[x.id,x]));
    const choices=body.choices===undefined?null:body.choices;
    if(choices!==null&&(!Array.isArray(choices)||choices.length>600||choices.some(x=>!x||typeof x.shotId!=='string'||!Number.isSafeInteger(x.index)||x.index<0)))fail(400,'Choose supported proposal effects.');
    const selected=proposal.proposal.shots.flatMap(row=>row.effects.map((effect,index)=>({shotId:row.shotId,effect,index})))
      .filter(x=>!choices||choices.some(c=>c.shotId===x.shotId&&c.index===x.index));
    if(!selected.length)fail(400,'Select at least one effect from the proposal.');
    const inserted=[];
    tx(()=>{
      selected.forEach((item,ordinal)=>{
        const shot=byId.get(item.shotId);if(!shot)fail(409,'A selected shot no longer exists.');
        const effect=validateMotionEffect(item.effect,shot.seconds),instanceId=randomUUID();
        run('INSERT INTO sequence_visual_effects(project_id,instance_id,shot_id,preset_id,start,end,intensity,direction,speed,source_job,request,ordinal,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
          id,instanceId,shot.id,effect.presetId,effect.start,effect.end,effect.intensity,effect.direction,effect.speed,proposal.jobId,proposal.request,item.index,Date.now());
        inserted.push({id:instanceId,shotId:shot.id,presetId:effect.presetId,start:effect.start,end:effect.end,intensity:effect.intensity,direction:effect.direction,speed:effect.speed});
      });
      run('UPDATE sequence_effect_proposals SET applied=1 WHERE project_id=? AND job_id=? AND applied=0',id,proposal.jobId);
    });
    changed(id);publish();return {applied:inserted.length,instances:inserted,message:'Effects added as a pending motion review. Preview and review the affected shots before approving them.'};
  }
  function applyLibrary(id,body){
    if(body?.confirm!==true)fail(400,'Confirm applying this library effect.');
    const ids=body.shotIds,shots=shotsFor(id),byId=new Map(shots.map(x=>[x.id,x]));
    if(!Array.isArray(ids)||!ids.length||ids.length>150||new Set(ids).size!==ids.length||ids.some(x=>typeof x!=='string'||!byId.has(x)))fail(400,'Select 1–150 shots from this project.');
    const created=[];
    tx(()=>{
      for(const shotId of ids){
        const shot=byId.get(shotId);let normalized;
        try{normalized=validateMotionEffect({presetId:body.presetId,start:body.start??0,end:body.end??shot.seconds,
          intensity:body.intensity??.55,direction:body.direction??0,speed:body.speed??1},shot.seconds);}
        catch(e){fail(400,e instanceof Error?e.message:'Choose a supported effect configuration.');}
        const instanceId=randomUUID();
        run('INSERT INTO sequence_visual_effects(project_id,instance_id,shot_id,preset_id,start,end,intensity,direction,speed,source_job,request,ordinal,created) VALUES (?,?,?,?,?,?,?,?,?,NULL,\'\',0,?)',
          id,instanceId,shotId,normalized.presetId,normalized.start,normalized.end,normalized.intensity,normalized.direction,normalized.speed,Date.now());
        created.push({id:instanceId,shotId,presetId:normalized.presetId});
      }
    });
    changed(id);publish();return {applied:created.length,instances:created,message:'Library effect added as a pending motion review. Preview and review the affected shots before approving them.'};
  }
  function remove(id,body){
    if(typeof body?.instanceId!=='string')fail(400,'Choose a saved effect.');
    const result=run('DELETE FROM sequence_visual_effects WHERE project_id=? AND instance_id=?',id,body.instanceId);
    if(!result.changes)fail(404,'Saved effect not found.');
    changed(id);publish();return {removed:true};
  }
  return {rows,applyProposal,applyLibrary,remove};
}
