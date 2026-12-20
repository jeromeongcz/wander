import {validateSubjectMotion} from '../../shared/subject-motion.ts';
import {randomUUID} from 'node:crypto';
import {validateMotionEffect,isSubjectEffect,isSubjectMotionPreset} from '../../shared/motion-effects.ts';
import {CreativeError} from '../creative/providers.mjs';

const fail=(status,message)=>{throw new CreativeError(status,message,'validation');};

/** Persists allowlisted visual effect configurations separately from authored scripts and artwork. */
export function createMotionEffects({store,creative,publish,shotsFor,changed,validMaskSource,subjectMotionRange}){
  const {all,run,tx}=store;
  store.exec(`CREATE TABLE IF NOT EXISTS sequence_visual_effects(
    project_id TEXT NOT NULL REFERENCES projects(id), instance_id TEXT NOT NULL, shot_id TEXT NOT NULL,
    preset_id TEXT NOT NULL, start REAL NOT NULL, end REAL NOT NULL, intensity REAL NOT NULL,
    direction REAL NOT NULL, speed REAL NOT NULL, source_job TEXT, request TEXT NOT NULL DEFAULT '', ordinal INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL, PRIMARY KEY(project_id,instance_id),
    UNIQUE(project_id,source_job,shot_id,ordinal)
  )`);
  if(!all('PRAGMA table_info(sequence_visual_effects)').some(row=>row.name==='mask_id'))store.exec('ALTER TABLE sequence_visual_effects ADD COLUMN mask_id TEXT');
  if(!all('PRAGMA table_info(sequence_visual_effects)').some(row=>row.name==='motion_options'))store.exec('ALTER TABLE sequence_visual_effects ADD COLUMN motion_options TEXT');
  const rows=id=>{
    const hasMasks=!!all("SELECT 1 FROM sqlite_master WHERE type='table' AND name='sequence_subject_masks'")[0];
    const base=`SELECT e.instance_id AS id,e.shot_id AS shotId,e.preset_id AS presetId,e.start,e.end,e.intensity,e.direction,e.speed,
      e.source_job AS sourceJob,e.request,e.created,e.mask_id AS maskId,e.motion_options AS motionOptionsJson`;
    const decode=row=>{const {motionOptionsJson,...rest}=row;return {...rest,...(motionOptionsJson?{motionOptions:JSON.parse(motionOptionsJson)}:{})};};
    if(!hasMasks)return all(`${base},NULL AS maskAssetId,NULL AS maskStatus FROM sequence_visual_effects e WHERE e.project_id=? ORDER BY e.created,e.instance_id`,id).map(decode);
    return all(`${base},m.mask_asset_id AS maskAssetId,m.status AS maskStatus,m.source_asset_id AS sourceAssetId,m.source_video_id AS sourceVideoId,m.shot_id AS maskShotId
      FROM sequence_visual_effects e LEFT JOIN sequence_subject_masks m ON m.project_id=e.project_id AND m.mask_id=e.mask_id
      WHERE e.project_id=? ORDER BY e.created,e.instance_id`,id).map(decode).map(row=>{
      if(!row.maskId)return row;
      if(row.maskStatus==='approved'&&(row.maskShotId!==row.shotId||!validMaskSource(id,row.shotId,row.sourceAssetId,row.sourceVideoId)))return {...row,maskStatus:'outdated'};
      const track=all('SELECT tracking_id AS trackingId FROM sequence_subject_masks WHERE project_id=? AND mask_id=?',id,row.maskId)[0]?.trackingId;
      if(!track)return row;
      const maskFrames=all(`SELECT mask_asset_id AS assetId,source_asset_id AS sourceAssetId,track_time AS at,status FROM sequence_subject_masks WHERE project_id=? AND tracking_id=? ORDER BY track_time`,id,track);
      return {...row,maskFrames};
    });
  };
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
        if(isSubjectEffect(effect.presetId))fail(400,'Subject effects require an approved mask in Scene Editor.');
        run('INSERT INTO sequence_visual_effects(project_id,instance_id,shot_id,preset_id,start,end,intensity,direction,speed,source_job,request,ordinal,created,mask_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,NULL)',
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
    let mask=null;
    if(isSubjectEffect(String(body.presetId??''))&&body.maskId===undefined)fail(400,'Choose an approved subject mask for this effect.');
    if(body.maskId!==undefined){
      if(typeof body.maskId!=='string'||ids.length!==1)fail(400,'A reviewed subject mask can be targeted to one shot at a time.');
      mask=all("SELECT mask_id,shot_id,mask_asset_id,status,source_asset_id,source_video_id FROM sequence_subject_masks WHERE project_id=? AND mask_id=?",id,body.maskId)[0];
      if(!mask||mask.status!=='approved'||mask.shot_id!==ids[0])fail(409,'Only an approved subject mask for this exact shot can be used.');
      if(!validMaskSource(id,ids[0],mask.source_asset_id,mask.source_video_id))fail(409,'The mask source changed. Create and review a new mask.');
      const tracking=all('SELECT tracking_id FROM sequence_subject_masks WHERE project_id=? AND mask_id=?',id,mask.mask_id)[0]?.tracking_id;
      if(tracking){
        const members=all('SELECT status,shot_id FROM sequence_subject_masks WHERE project_id=? AND tracking_id=?',id,tracking);
        if(members.some(member=>member.status!=='approved'||member.shot_id!==ids[0]))fail(409,'Review every mask in this tracked subject sequence before applying it.');
      }
    }
    let motionOptions=null;
    if(isSubjectMotionPreset(String(body.presetId??''))){
      if(!mask||mask.source_video_id||all('SELECT tracking_id FROM sequence_subject_masks WHERE project_id=? AND mask_id=?',id,mask.mask_id)[0]?.tracking_id)
        fail(400,'Subject motion requires one approved still-image mask. Video and tracked masks are not supported yet.');
      try{motionOptions=validateSubjectMotion(body.motionOptions);}catch(e){fail(400,e.message);}
      if(all("SELECT 1 FROM sequence_visual_effects WHERE project_id=? AND shot_id=? AND preset_id IN ('subject.swing','subject.sway','subject.rotate','subject.float','subject.bounce','subject.shake','subject.pulse') LIMIT 1",id,ids[0]).length)
        fail(409,'Remove the existing subject motion from this shot before adding another.');
    }
    let motionRange=null;
    if(motionOptions){
      motionRange=subjectMotionRange?.(id,ids[0],mask.source_asset_id);
      if(!motionRange)fail(409,'This mask has no continuous visible range in the native shot. Choose a displayed still or remove the imported video.');
      if((body.start!==undefined&&body.start<motionRange.start)||(body.end!==undefined&&body.end>motionRange.end))fail(400,'Subject motion must stay inside the visible mask range.');
    }
    const created=[];
    tx(()=>{
      for(const shotId of ids){
        const shot=byId.get(shotId);let normalized;
        try{normalized=validateMotionEffect({presetId:body.presetId,start:body.start??motionRange?.start??0,end:body.end??motionRange?.end??shot.seconds,
          intensity:motionOptions?1:body.intensity??.55,direction:body.direction??0,speed:body.speed??1},shot.seconds);}
        catch(e){fail(400,e instanceof Error?e.message:'Choose a supported effect configuration.');}
        const instanceId=randomUUID();
        run('INSERT INTO sequence_visual_effects(project_id,instance_id,shot_id,preset_id,start,end,intensity,direction,speed,source_job,request,ordinal,created,mask_id,motion_options) VALUES (?,?,?,?,?,?,?,?,?,NULL,\'\',0,?,?,?)',
          id,instanceId,shotId,normalized.presetId,normalized.start,normalized.end,normalized.intensity,normalized.direction,normalized.speed,Date.now(),mask?.mask_id??null,motionOptions?JSON.stringify(motionOptions):null);
        created.push({id:instanceId,shotId,presetId:normalized.presetId});
      }
    });
    changed(id);publish();return {applied:created.length,instances:created,message:motionRange?'Subject motion added for '+motionRange.start.toFixed(2)+' to '+motionRange.end.toFixed(2)+' seconds. Review the preview before approval.':'Library effect added as a pending motion review. Preview and review the affected shots before approving them.'};
  }
  function remove(id,body){
    if(typeof body?.instanceId!=='string')fail(400,'Choose a saved effect.');
    const result=run('DELETE FROM sequence_visual_effects WHERE project_id=? AND instance_id=?',id,body.instanceId);
    if(!result.changes)fail(404,'Saved effect not found.');
    changed(id);publish();return {removed:true};
  }
  return {rows,applyProposal,applyLibrary,remove};
}
