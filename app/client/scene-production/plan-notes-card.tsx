import {Lightbulb} from 'lucide-react';
import {planNotes} from '../../shared/stick/plan-notes.mjs';
import type {Production} from './use-production.ts';

/** Things a viewer would notice in the plan, each with a one-tap fix where there is a safe one. */
export function PlanNotesCard({production}:{production:Production}){
  const {sheet,act,busy}=production;
  if(!sheet)return null;
  const notes=planNotes(sheet.shots,(sheet.stickDesigns?.models??[]) as {id:string;name?:string}[]);
  if(!notes.length)return null;
  const stageOf=(id:string)=>sheet.shots.find(q=>q.id===id)?.stage as {inserts?:object[]}|undefined;
  return <details className="audio-group plan-notes"><summary><i className="audio-group-icon" aria-hidden="true"><Lightbulb size={17}/></i><strong>Suggestions</strong><span>{notes.length} to look at</span></summary>
    <ul>{notes.map((n,i)=><li key={i}><p>{n.text}</p>
      {n.kind==='time'&&<button type="button" disabled={busy} onClick={()=>void act('Changing the time of day','/stick-stage',{sceneId:n.sceneId,time:n.time})}>Make it {n.time}</button>}
      {n.kind==='paper'&&<button type="button" disabled={busy} onClick={()=>void act('Adding a close-up','/stick-stage',{shotId:n.shotId,stage:{...stageOf(n.shotId!),inserts:[...(stageOf(n.shotId!)?.inserts??[]),n.insert]}})}>Show it close up</button>}
    </li>)}</ul></details>;
}
