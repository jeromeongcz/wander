import {isMust,planFindings} from '../../shared/shot-check.ts';
import {continuityLedger} from '../../shared/creative-continuity.mjs';
import {readerConcerns} from '../../shared/story-plan.mjs';

/** Review saved planning data only. Render measurements are reported separately by the export. */
export function productionReview({draft,sheet,approved,staging,unavailable=false}){
  const scenes=(draft?.scenes??[]).map((s,i)=>({id:s.production?.id??'',title:s.title||'Scene '+(i+1)}));
  const findings=[];
  const add=(kind,source,text,location={})=>{
    const {sceneId,shotId,tab}=location;
    if(findings.some(f=>f.kind===kind&&f.text===text&&f.sceneId===sceneId&&f.shotId===shotId))return;
    findings.push({kind,source,text,...(sceneId?{sceneId}:{}),...(shotId?{shotId}:{}),...(tab?{tab}:{})});
  };
  if(!draft)add('unverified','Plan','The screenplay and shots have not been created.');
  if(draft&&!approved)add('blocker','Approval','The creative plan needs approval.',{tab:'Storyboard'});
  for(const s of staging?.scenes??[])if(!s.planned)add('blocker','Planning','This scene needs its shot plan checked again.',{sceneId:s.id,tab:'Storyboard'});
  if(unavailable)add('unverified','Production','The production sheet is unavailable. Finish scene planning to check shots and audio.');
  if(sheet){
    for(const f of planFindings(sheet,scenes)){
      const tab=f.tab==='Audio'||f.tab==='Captions'?'Audio':'Storyboard';
      add(isMust(f)?'blocker':'suggestion','Shot plan',f.text,{sceneId:f.sceneId,shotId:f.shotId,tab});
    }
    for(const f of sheet.preflight?.findings??[])
      add(f.severity==='blocking'?'blocker':'suggestion','Preflight',f.detail,{tab:'Storyboard'});
    if(sheet.staleClips?.length)add('blocker','Media',sheet.staleClips.length+' source clips no longer match the current shots.',{tab:'Video'});
  }
  const continuity=continuityLedger(draft);
  for(const p of continuity.problems)add('blocker','Continuity',p.text,{sceneId:p.sceneId,shotId:p.shotId,tab:'Storyboard'});
  for(const t of continuity.transitions)if(!t.explained)
    add('suggestion','Continuity','Review the change of holder for '+t.instance+'.',{sceneId:t.sceneId,shotId:t.shotId,tab:'Storyboard'});
  const plan=draft?.stagedPlanning?.storyPlan;
  if(plan){
    for(const text of readerConcerns(plan)){
      const number=Number(/^Scene (\d+):/.exec(text)?.[1]);
      add('suggestion','First viewer',text,{sceneId:scenes[number-1]?.id,tab:'Script'});
    }
    if(draft.stagedPlanning.storyPlanStale)add('unverified','First viewer','The story review predates the latest script changes.',{tab:'Script'});
  }else if(draft)add('unverified','First viewer','No first-viewer review is saved for this script.',{tab:'Script'});
  add('unverified','Playback','Inspect acting, physical contact, pronunciation and emotional pacing in a preview or rendered video.',{tab:'Video'});
  return {scenes,findings};
}
