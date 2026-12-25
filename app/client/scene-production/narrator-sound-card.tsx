import {useEffect,useRef,useState} from 'react';
import {Check,Mic,Play} from 'lucide-react';
import {request} from '../api.ts';
import {Progress} from '../progress.tsx';
import type {Production} from './use-production.ts';

type Sounds={sound:string|null;lines:number;options:{id:string;label:string;note:string}[]};

/** One sound for the narrator in the whole video. The recordings and their timing stay as they are, so nothing is approved again. */
export function NarratorSoundCard({production}:{production:Production}){
  const {project,sheet,online,busy,setPreview}=production,path='/projects/'+project.id+'/narrator-sound';
  const [sounds,setSounds]=useState<Sounds|null>(null),[error,setError]=useState(''),[work,setWork]=useState(''),[sample,setSample]=useState('');
  const live=useRef(true),player=useRef<HTMLAudioElement>(null);useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const attempt=async(label:string,job:()=>Promise<void>)=>{setError('');setWork(label);try{await job();}catch(e){if(live.current)setError(e instanceof Error?e.message:'That did not work.');}finally{if(live.current)setWork('');}};
  useEffect(()=>{let on=true;request<Sounds>(path).then(next=>{if(on)setSounds(next);}).catch(e=>{if(on)setError(e instanceof Error?e.message:'The narrator sounds could not be loaded.');});return()=>{on=false;};},[path,sheet]);
  useEffect(()=>{if(sample)void player.current?.play().catch(()=>{});},[sample]);
  if(!sounds)return error?<p role="alert" className="error">{error}</p>:null;
  if(!sounds.lines)return null;
  const locked=busy||!!work||!online,options=[{id:null,label:'Natural',note:'The recording as it is'},...sounds.options];
  const choose=(sound:string|null)=>attempt('Changing the narrator’s sound',async()=>{const next=await request<Sounds>(path,{sound});if(live.current){setSounds(next);setPreview(null);}});
  const hear=(sound:string|null)=>attempt('Making a sample',async()=>{const {src}=await request<{src:string}>(path+'/sample',{sound});if(!live.current)return;const next='/api/assets/'+src;if(next===sample){const p=player.current;if(p){p.currentTime=0;void p.play().catch(()=>{});}}else setSample(next);});
  return <details className="soft-details narrator-sound"><summary><Mic size={15} aria-hidden="true"/> Narrator sound · {options.find(o=>o.id===sounds.sound)?.label}</summary><div className="form">
    <p className="muted">Gives the narrator a sound of its own in the whole video. Nothing is recorded or approved again.</p>
    <ul>{options.map(o=><li key={o.label}><button type="button" className="narrator-sound-pick" aria-pressed={sounds.sound===o.id} disabled={locked} onClick={()=>{if(sounds.sound!==o.id)void choose(o.id);}}><strong>{sounds.sound===o.id&&<Check size={14} aria-hidden="true"/>} {o.label}</strong><small>{o.note}</small></button>
      <button type="button" disabled={locked} aria-label={'Hear '+o.label} onClick={()=>void hear(o.id)}><Play size={14} aria-hidden="true"/> Hear</button></li>)}</ul>
    {work&&<Progress label={work}/>}
    {sample&&<audio ref={player} controls src={sample} aria-label="Narrator sample"/>}
    {error&&<p role="alert" className="error">{error}</p>}
  </div></details>;
}
