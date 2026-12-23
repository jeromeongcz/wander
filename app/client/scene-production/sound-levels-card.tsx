import {useState} from 'react';
import {SlidersHorizontal} from 'lucide-react';
import type {Production} from './use-production.ts';

const kinds=[['narration','Narration'],['dialogue','Character dialogue'],['ambience','Ambience'],['sound','Sound effects']] as const;
const limits:Record<string,[number,number]>={narration:[5,120],dialogue:[5,120],ambience:[0,200],sound:[0,200]};

/** One level for each kind of sound in the project. Preview and export use the same levels. */
export function SoundLevelsCard({production}:{production:Production}){
  const {sheet,displayAudio,busy,act}=production;
  const [draft,setDraft]=useState<Record<string,number>>({});
  if(!sheet?.levels)return null;
  const present=kinds.filter(([kind])=>displayAudio.some(cue=>cue.kind===kind));
  if(!present.length)return null;
  const saved=(kind:string)=>Math.round((sheet.levels![kind]??1)*100);
  const shown=(kind:string)=>draft[kind]??saved(kind);
  const changed=present.filter(([kind])=>shown(kind)!==saved(kind));
  const save=async()=>{for(const [kind] of changed)await act('Saving sound level','/audio-levels',{kind,gain:shown(kind)/100});setDraft({});};
  return <details className="audio-group sound-levels"><summary><i className="audio-group-icon" aria-hidden="true"><SlidersHorizontal size={17}/></i><strong>Sound levels</strong><span>{present.map(([kind])=>saved(kind)+'%').join(' · ')}</span></summary>
    <div className="form">
      {present.map(([kind,name])=><label key={kind}>{name}
        <input type="range" aria-label={name+' level'} min={limits[kind]![0]} max={limits[kind]![1]} step={5} value={shown(kind)} disabled={busy} onChange={event=>setDraft({...draft,[kind]:Number(event.target.value)})}/>
        <output>{shown(kind)}%</output></label>)}
      <small className="muted">These set the balance for every shot. Narration and dialogue lower beds and effects while someone speaks. Each cue's own volume still applies on top. Saving needs the affected shots reviewed again.</small>
      <div className="audio-cue-actions">
        <button type="button" className="primary" disabled={busy||!changed.length} onClick={()=>void save()}>Save levels</button>
        <button type="button" disabled={busy||!changed.length} onClick={()=>setDraft({})}>Discard</button>
        <button type="button" disabled={busy||!present.some(([kind])=>saved(kind)!==100)} onClick={()=>void (async()=>{for(const [kind] of present)if(saved(kind)!==100)await act('Resetting sound level','/audio-levels',{kind,gain:1});setDraft({});})()}>Reset all to 100%</button>
      </div>
    </div>
  </details>;
}
