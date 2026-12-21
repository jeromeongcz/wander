import type {Production} from './use-production.ts';
import {ComputeConfirmDialog} from '../ai-confirm.tsx';

/** Confirmation asked for before local compute work. */
export function ProductionDialogs({production}:{production:Production}){
  const {asking,setAsking}=production;
  return asking?<ComputeConfirmDialog title={asking.title} lines={asking.lines} confirm={asking.confirm} onCancel={()=>setAsking(null)} onConfirm={()=>{const run=asking.run;setAsking(null);run();}}/>:null;
}
