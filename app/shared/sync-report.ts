// The synchronisation report (external audio Phase 4): one row per spoken cue, compared with the timeline slot the cue has.
// Pure and deterministic. Thresholds match the speech-length guard the server already enforces (one frame at 24 fps).
import type {Silence} from './source-windows.ts';
import {MIN_WINDOW} from './source-windows.ts';

export const FRAME=1/24;
export const TRIM_PAD=0.08;
export type SyncStatus='missing'|'too-long'|'trimmable'|'needs-review'|'waiting'|'in-sync';
export type SyncRow={cueId:string;number:number;speaker:string|null;text:string;sceneId:string;start:number;end:number;slot:number;
  takeSeconds:number|null;waitingSeconds:number|null;difference:number|null;origin:'recording window'|'uploaded'|'local voice'|null;
  confidence:number|null;status:SyncStatus;detail:string;fix:{start:number;end:number}|null};
export type SyncInput={cueId:string;number:number;speaker:string|null;text:string;sceneId:string;start:number;end:number;slot:number;
  takeSeconds:number|null;waitingSeconds:number|null;origin:SyncRow['origin'];confidence:number|null;
  window:{start:number;end:number;state:'verified'|'confirmed'|'needs-check'}|null;silences:Silence[]};

const round=(value:number)=>Math.round(value*1000)/1000;

/**
 * Shorter window for a take that runs past its slot, using only silence the recording was measured to have at its start and end.
 * Words are never touched: leave a pad of quiet on each side, and give up (null) when the silence cannot cover the overrun.
 */
export function silenceTrim(window:{start:number;end:number},slot:number,silences:Silence[],pad=TRIM_PAD):{start:number;end:number}|null{
  const length=window.end-window.start,need=length-slot;
  if(need<=1e-6)return null;
  const lead=silences.find(s=>s.start<=window.start+1e-6&&s.end>window.start),tail=silences.find(s=>s.end>=window.end-1e-6&&s.start<window.end);
  const spareLead=lead?Math.max(0,Math.min(lead.end,window.end)-window.start-pad):0,spareTail=tail?Math.max(0,window.end-Math.max(tail.start,window.start)-pad):0;
  const want=need+0.002;
  if(spareLead+spareTail<want)return null;
  const fromTail=Math.min(spareTail,want),fromLead=want-fromTail;
  const next={start:round(window.start+fromLead),end:round(window.end-fromTail)};
  return next.end-next.start>=MIN_WINDOW&&next.end-next.start<=slot+1e-6?next:null;
}

export function syncRow(input:SyncInput):SyncRow{
  const {takeSeconds,waitingSeconds,slot}=input,length=waitingSeconds??takeSeconds;
  const base={cueId:input.cueId,number:input.number,speaker:input.speaker,text:input.text,sceneId:input.sceneId,start:input.start,end:input.end,slot:round(slot),
    takeSeconds:takeSeconds===null?null:round(takeSeconds),waitingSeconds:waitingSeconds===null?null:round(waitingSeconds),
    difference:length===null?null:round(length-slot),origin:input.origin,confidence:input.confidence,fix:null as SyncRow['fix']};
  if(length===null)return {...base,status:'missing',detail:'No recording yet.'};
  if(length>slot+FRAME){
    const fix=!waitingSeconds&&input.window?silenceTrim(input.window,slot,input.silences):null;
    return fix?{...base,fix,status:'trimmable',detail:`${(length-slot).toFixed(2)}s too long. The extra is silence, so the recording can be shortened without touching a word.`}
      :{...base,status:'too-long',detail:`${(length-slot).toFixed(2)}s longer than its slot. Shorten the line, extend the shot or choose another recording.`};
  }
  if(waitingSeconds!==null)return {...base,status:'waiting',detail:'A new recording fits and waits for you to use it.'};
  if(input.window?.state==='needs-check')return {...base,status:'needs-review',detail:'The window cuts through speech. Listen to it and confirm.'};
  if(input.confidence!==null&&input.confidence<.7)return {...base,status:'needs-review',detail:`Only ${Math.round(input.confidence*100)}% of the words matched the script. Listen to it.`};
  return {...base,status:'in-sync',detail:length<slot-1?`Finishes ${(slot-length).toFixed(1)}s before the end of its slot.`:'Fits its slot.'};
}

export const summarise=(rows:SyncRow[])=>({total:rows.length,...Object.fromEntries((['missing','too-long','trimmable','needs-review','waiting','in-sync'] as SyncStatus[]).map(s=>[s,rows.filter(r=>r.status===s).length])) as Record<SyncStatus,number>});
