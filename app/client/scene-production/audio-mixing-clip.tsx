import {useState} from 'react';
import {SoundSelection,TimeInput} from '../sound-selection.tsx';
import {cueEnvelopeGain} from '../../shared/cue-envelope.ts';
import {MIN_PLACEMENT,placementProblems,scopeSeconds,timeText,type Placement,type PlacementScope,type PlanShot} from '../../shared/audio-placements.ts';
import type {MixAsset} from './audio-mixing-picker.tsx';

export type ClipDraft=Omit<Placement,'id'>&{id?:string;revision?:number};
type SceneChoice={id:string;name:string;shots:(PlanShot&{title:string})[]};
const cents=(n:number)=>Math.round(n*100)/100;

/** Choose which part of an MP3 plays, where, how loud and how it fades. Nothing is saved until Apply. */
export function ClipSelection({asset,initial,scenes,shots,busy,error,onApply,onCancel,onChange}:{asset:MixAsset;initial:ClipDraft;scenes:SceneChoice[];shots:PlanShot[];busy:boolean;error:string;onApply:(draft:ClipDraft)=>Promise<unknown>;onCancel:()=>void;onChange:(draft:ClipDraft)=>void}){
  const [draft,setDraft]=useState(initial),[refused,setRefused]=useState(false);
  const {duration}=asset,set=(part:Partial<ClipDraft>)=>{setRefused(false);setDraft(d=>({...d,...part}));};
  const length=draft.sourceEnd-draft.sourceStart,room=scopeSeconds(shots,draft),problems=placementProblems({...draft,id:draft.id??'new'},shots,duration),long=room!==null&&draft.start<room-MIN_PLACEMENT&&draft.start+length>room+1e-3,fades=draft.fadeIn+draft.fadeOut>length+1e-3;
  const scene=scenes.find(s=>s.id===draft.sceneId)??scenes.find(s=>s.shots.some(q=>q.id===draft.shotId))??scenes[0];
  const scope=(next:PlacementScope)=>set({scope:next,sceneId:next==='all'?null:scene?.id??null,shotId:next==='shot'?(scene?.shots.some(q=>q.id===draft.shotId)?draft.shotId:scene?.shots[0]?.id??null):null});
  return <div className="mix-clip">
    <div className="line"><strong>{asset.name}</strong><button type="button" onClick={()=>onChange(draft)}>Change audio</button></div>
    <SoundSelection asset={asset} start={draft.sourceStart} end={draft.sourceEnd} silent={busy} onSelect={(sourceStart,sourceEnd)=>set({sourceStart,sourceEnd})}
      level={t=>draft.gain*cueEnvelopeGain({start:draft.sourceStart,end:draft.sourceEnd,fadeIn:draft.fadeIn,fadeOut:draft.fadeOut},t)}/>
    <fieldset className="mix-fields"><legend>Where it plays</legend>
      <label>Over<select value={draft.scope} onChange={e=>scope(e.target.value as PlacementScope)}><option value="all">All scenes</option><option value="scene">One scene</option><option value="shot">One shot</option></select></label>
      {draft.scope!=='all'&&<label>Scene<select value={scene?.id??''} onChange={e=>{const next=scenes.find(s=>s.id===e.target.value);set({sceneId:e.target.value,shotId:draft.scope==='shot'?next?.shots[0]?.id??null:null});}}>{scenes.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      {draft.scope==='shot'&&<label>Shot<select value={draft.shotId??''} onChange={e=>set({shotId:e.target.value})}>{!scene?.shots.some(q=>q.id===draft.shotId)&&<option value={draft.shotId??''}>Missing shot</option>}{scene?.shots.map((q,i)=><option key={q.id} value={q.id}>Shot {i+1} · {q.title} ({q.seconds}s)</option>)}</select></label>}
      <TimeInput label="Starts at" value={draft.start} onChange={start=>set({start:cents(start)})}/>
      <small className="muted mix-wide">{room===null?'This place is no longer in the plan.':`${draft.scope==='all'?'The video':draft.scope==='scene'?'The scene':'The shot'} is ${timeText(room)} long. This plays from ${timeText(draft.start)} to ${timeText(draft.start+length)}.`}</small>
    </fieldset>
    <fieldset className="mix-fields"><legend>Level and fades</legend>
      <label className="mix-wide">Volume {Math.round(draft.gain*100)}%<input type="range" aria-label="Volume" min={0} max={100} step={1} value={Math.round(draft.gain*100)} onChange={e=>set({gain:Number(e.target.value)/100})}/></label>
      <label>Fade in (s)<input type="number" min={0} max={cents(length)} step={.1} value={draft.fadeIn} onChange={e=>set({fadeIn:Math.max(0,Number(e.target.value))})}/></label>
      <label>Fade out (s)<input type="number" min={0} max={cents(length)} step={.1} value={draft.fadeOut} onChange={e=>set({fadeOut:Math.max(0,Number(e.target.value))})}/></label>
    </fieldset>
    {problems.length>0&&<div className="mix-problems" role="alert">{problems.map(text=><p key={text} className="warn-text">{text}</p>)}
      <div className="audio-cue-actions">{long&&<button type="button" onClick={()=>{const end=draft.sourceStart+room!-draft.start;set({sourceEnd:Math.floor(end*1000)/1000});}}>Shorten to fit</button>}
        {fades&&<button type="button" onClick={()=>{const k=length/(draft.fadeIn+draft.fadeOut);set({fadeIn:Math.floor(draft.fadeIn*k*100)/100,fadeOut:Math.floor(draft.fadeOut*k*100)/100});}}>Shorten the fades</button>}</div></div>}
    {refused&&error&&<p role="alert" className="error">{error}</p>}
    <div className="mix-actions"><button type="button" onClick={onCancel}>Cancel</button><button type="button" className="primary" disabled={busy||problems.length>0} onClick={()=>void onApply(draft).then(ok=>{if(!ok)setRefused(true);})}>Apply</button></div>
  </div>;
}
