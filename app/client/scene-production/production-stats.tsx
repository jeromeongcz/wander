import type {Production} from './use-production.ts';
import {CircleCheck,CircleAlert,Clapperboard} from 'lucide-react';

/** Progress figures for the whole project. */
export function ProductionStats({production}:{production:Production}){
  const {statsSlot,sheet}=production;
  if(!sheet)return null;
  const approved=sheet.approvals.shots.filter(q=>q.approved).length,missing=sheet.audio.filter(a=>!a.hasAudio).length;
  return <div className={'seq-stats'+(statsSlot?' panel compact':'')} aria-label="Production progress">
    {([[Clapperboard,'shots planned',sheet.shots.length,''],[CircleCheck,'shots approved',`${approved} of ${sheet.shots.length}`,sheet.shots.length&&approved===sheet.shots.length?'good':''],[CircleAlert,'sound cues not prepared',missing,missing?'warn':'good']] as const).map(([Icon,label,value,tone])=>
      <div key={label} className={'seq-stat '+tone}><Icon size={18}/><strong>{value}</strong><small>{label}</small></div>)}
  </div>;
}
