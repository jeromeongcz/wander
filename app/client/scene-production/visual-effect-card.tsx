import {useState} from 'react';
import type {Production} from './use-production.ts';
import type {Sequence} from '../../shared/sequences.ts';

/** A planned visual effect both renderers draw: on or off and how strong, saved as a motion adjustment. */
export function VisualEffectCard({production,sequence,kind,shotNumber}:{production:Production;sequence:Sequence;kind:string;shotNumber:number}){
  const {sheet,busy,act,setPreview}=production;
  const saved=sheet!.adjustments[sequence.id],intensity=saved?.intensity??1;
  const [draft,setDraft]=useState<number|null>(null),[pending,setPending]=useState<boolean|null>(null);
  const shown=draft??Math.round(intensity*100);
  const save=(next:number)=>void act('Saving effect','/adjust-motion',{sequenceId:sequence.id,speed:saved?.speed??1,intensity:next,
    ...(saved?.start===undefined?{}:{start:saved.start}),...(saved?.end===undefined?{}:{end:saved.end})}).then(()=>{setDraft(null);setPreview(null);}).finally(()=>setPending(null));
  return <div className="v2-cue-card audio-cue">
    <div className="audio-cue-head"><strong>{sequence.name}</strong><span className="vi-pill locked">{kind}</span></div>
    <small className="muted">Shot {shotNumber} · {saved?.start??sequence.start}–{saved?.end??sequence.end}s · {sequence.action}</small>
    <label className="audio-enabled"><input type="checkbox" checked={pending??intensity>0} disabled={busy&&pending===null} onChange={event=>{if(busy)return;setPending(event.target.checked);save(event.target.checked?1:0);}}/> Enabled</label>
    <div className="audio-volume">
      <label>Intensity<input type="range" aria-label={sequence.name+' intensity'} min={0} max={200} step={5} value={shown} disabled={busy||intensity===0} onChange={event=>setDraft(Number(event.target.value))}/><output>{shown}%</output></label>
      {draft!==null&&draft!==Math.round(intensity*100)&&<button type="button" disabled={busy} onClick={()=>save(draft/100)}>Save intensity</button>}
      <button type="button" disabled={busy||!saved} onClick={()=>save(1)}>Reset</button>
    </div>
  </div>;
}
