import type {Production} from './use-production.ts';
import {CircleCheck,CircleAlert,Clapperboard,Image as ImageIcon,Images,RefreshCw,Clock3} from 'lucide-react';

/** Progress figures for the current selection; they sit beside the workspace they describe. */
export function ProductionStats({production}:{production:Production}){
  const {reviewOnly,statsSlot,sheet,rows,requiredStates,approvedStates,coveredStates,missing,referenceStage,referenceCounts,scopeReady,withImage,readyShots,referenceTotal}=production;
  const referenceStats=sheet&&!reviewOnly&&referenceStage?<div className={'seq-stats is-references'+(statsSlot?' panel compact':'')} role="group" aria-label="Reference progress">
      {([[ImageIcon,'missing references',referenceCounts.missing??0,referenceCounts.missing?'warn':'good'],[RefreshCw,'outdated references',referenceCounts.outdated??0,referenceCounts.outdated?'warn':''],[Clock3,'needs approval',referenceCounts.review??0,referenceCounts.review?'warn':''],[CircleAlert,'failed references',referenceCounts.failed??0,referenceCounts.failed?'warn':''],[CircleCheck,'approved references',referenceCounts.approved??0,referenceTotal&&referenceCounts.approved===referenceTotal?'good':'']] as const).map(([Icon,label,value,tone])=>
        <div key={label} className={'seq-stat '+tone}><Icon size={18}/><strong>{value}</strong><small>{label}</small></div>)}
      <div className="seq-meter" role="progressbar" aria-label="References approved" aria-valuemin={0} aria-valuemax={referenceTotal} aria-valuenow={referenceCounts.approved??0}><span style={{width:referenceTotal?`${100*(referenceCounts.approved??0)/referenceTotal}%`:'0%'}}/></div></div>:null;
  const stats=sheet&&!reviewOnly&&!referenceStage?<div className={'seq-stats'+(statsSlot?' panel compact':'')} aria-label="Progress in this selection">
      {([[Images,'planned keyframes',requiredStates,''],[ImageIcon,'missing images',missing,missing?'warn':'good'],[CircleCheck,'keyframes approved / covered',`${approvedStates} approved${coveredStates?' · '+coveredStates+' covered':' of '+requiredStates}`,requiredStates&&approvedStates+coveredStates===requiredStates?'good':''],[Clapperboard,'shots approved',`${readyShots} of ${scopeReady.length}`,scopeReady.length&&readyShots===scopeReady.length?'good':'']] as const).map(([Icon,label,value,tone])=>
        <div key={label} className={'seq-stat '+tone}><Icon size={18}/><strong>{value}</strong><small>{label}</small></div>)}
      <div className="seq-meter" role="progressbar" aria-label="Frames with an image" aria-valuemin={0} aria-valuemax={rows.length} aria-valuenow={withImage}><span style={{width:rows.length?`${100*withImage/rows.length}%`:'0%'}}/></div></div>:null;
  return referenceStats??stats;
}
