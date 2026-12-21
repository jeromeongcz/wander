import {useEffect,useState} from 'react';
import {actionKinds,environments} from '../../shared/stick/stage.mjs';
import {effectKinds} from '../../shared/stick/effects.mjs';
import {resolveProps} from '../../shared/stick/props.mjs';
import type {Production} from './use-production.ts';

type Action={subject:string;kind:string;start:number;duration:number;targetX?:number};
type Stage={environment:string;effect:string;camera:string;shot?:string;time?:string;actors:{id:string;x:number}[];actions:Action[];objects?:{id:string}[];props?:{model:string}[]};
const travels=['walk','run','drive','sail'];

/** Location, camera, effect, positions and actions of one drawn shot. The server checks the result before keeping it. */
export function StickStageEditor({production,shot}:{production:Production;shot:{id:string;seconds:number;stage?:unknown;stageEdited?:boolean}}){
  const {sheet,act,busy}=production;
  const saved=JSON.stringify(shot.stage);
  const [stage,setStage]=useState<Stage>(()=>JSON.parse(saved));
  useEffect(()=>setStage(JSON.parse(saved)),[saved]);
  const dirty=JSON.stringify(stage)!==saved;
  const name=(id:string)=>sheet?.stickCast?.find(c=>c.id===id)?.name??id;
  const effects=['none',...effectKinds,...((sheet?.stickDesigns?.effects??[]) as {id:string}[]).map(e=>e.id)];
  const subjects=[...stage.actors.map(a=>a.id),...(stage.objects??[]).map(o=>o.id)];
  const missing=[...new Set(resolveProps(stage.props??[],(sheet?.stickDesigns?.models??[]) as unknown[]).missing)];
  const select=(label:string,value:string,options:string[],set:(value:string)=>void,text=(option:string)=>option)=><label>{label}<select value={value} disabled={busy} onChange={e=>set(e.target.value)}>
    {[...new Set([value,...options])].map(option=><option key={option} value={option}>{text(option)}</option>)}</select></label>;
  const number=(label:string,value:number|undefined,set:(value:number)=>void,step=.25)=><label>{label}<input type="number" step={step} value={value??0} disabled={busy} onChange={e=>set(Number(e.target.value))}/></label>;
  const actor=(at:number,x:number)=>setStage({...stage,actors:stage.actors.map((a,i)=>i===at?{...a,x}:a)});
  const action=(at:number,change:Partial<Action>)=>setStage({...stage,actions:stage.actions.map((a,i)=>i===at?{...a,...change}:a)});
  return <section className="stick-stage-editor" aria-label="Shot staging">
    {missing.length>0&&<p role="status">Not drawn in this shot, because there is no design for it: {missing.join(', ')}. Regenerate the scenes, or design it in References.</p>}
    <div className="audio-cue-actions">
      {select('Location',stage.environment,environments,environment=>setStage({...stage,environment}))}
      {select('Camera',stage.camera,['static','track','pan','zoom'],camera=>setStage({...stage,camera}))}
      {select('Shot size',stage.shot??'wide',['wide','medium','close','shoulder'],size=>setStage({...stage,shot:size}))}
      {select('Time of day',stage.time??'day',['morning','day','sunset','night'],time=>setStage({...stage,time}))}
      {select('Effect',stage.effect,effects,effect=>setStage({...stage,effect}))}
    </div>
    <h4>Cast positions</h4>
    <div className="audio-cue-actions">{stage.actors.map((a,i)=><div key={a.id}>{number(name(a.id)+' position',a.x,x=>actor(i,x))}</div>)}</div>
    <h4>Actions</h4>
    {stage.actions.map((a,i)=><div className="audio-cue-actions" key={i}>
      {select('Who',a.subject,subjects,subject=>action(i,{subject}),name)}
      {select('Action',a.kind,actionKinds,kind=>action(i,{kind,...(travels.includes(kind)?{targetX:a.targetX??0}:{})}))}
      {number('Starts (s)',a.start,start=>action(i,{start}))}
      {number('Lasts (s)',a.duration,duration=>action(i,{duration}))}
      {travels.includes(a.kind)&&number('Goes to',a.targetX,targetX=>action(i,{targetX}))}
      <button type="button" disabled={busy} onClick={()=>setStage({...stage,actions:stage.actions.filter((_,at)=>at!==i)})}>Remove action {i+1}</button>
    </div>)}
    <div className="audio-cue-actions">
      <button type="button" disabled={busy||!subjects.length} onClick={()=>setStage({...stage,actions:[...stage.actions,{subject:subjects[0]!,kind:'wave',start:0,duration:Math.min(1,shot.seconds)}]})}>Add action</button>
      <button type="button" className="primary" disabled={busy||!dirty} onClick={()=>void act('Saving shot','/stick-stage',{shotId:shot.id,stage})}>Save shot</button>
      <button type="button" disabled={busy||!dirty} onClick={()=>setStage(JSON.parse(saved))}>Discard changes</button>
      {shot.stageEdited&&<button type="button" disabled={busy} onClick={()=>void act('Restoring the planned shot','/stick-stage',{shotId:shot.id,stage:null})}>Return to the planned shot</button>}
    </div>
  </section>;
}
