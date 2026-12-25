import {useState} from 'react';
import {Pencil,Trash2} from 'lucide-react';
import {request} from '../api.ts';

type Settings={gain:number;loop:boolean;duck:boolean;fadeIn:number;fadeOut:number;trimStart:number;trimEnd:number|null};
export type MusicTrack={id:string;name:string;duration:number;settings:Settings};

/** The one track under the whole video, such as the beat Create with AI chooses. Unlike a placement it repeats to the end and gives way to speech. */
export function BackgroundMusic({projectId,track,busy,onChange}:{projectId:string;track:MusicTrack;busy:boolean;onChange:(track:MusicTrack|null)=>void}){
  // A change shows at once, and goes back only if it could not be saved.
  const [sending,setSending]=useState<Partial<Settings>>({}),base='/projects/'+projectId+'/music',s={...track.settings,...sending};
  const [open,setOpen]=useState(false),[removing,setRemoving]=useState(false),[gain,setGain]=useState(s.gain),[error,setError]=useState('');
  const send=async(patch?:Partial<Settings>)=>{
    setError('');setSending(patch??{});
    try{const next=await request<MusicTrack>(base,patch,patch?'PATCH':'DELETE');onChange(patch?next:null);}
    catch(e){setError(e instanceof Error?e.message:'The music could not be changed.');setGain(track.settings.gain);}
    finally{setSending({});}
  };
  const seconds=(label:string,key:'trimStart'|'trimEnd'|'fadeIn'|'fadeOut',max:number)=><label>{label}<input type="number" min={0} max={max} step={.5} disabled={busy} key={String(s[key])} defaultValue={s[key]??''} placeholder={key==='trimEnd'?'End of the file':undefined}
    onBlur={e=>{const value=e.target.value===''&&key==='trimEnd'?null:+e.target.value;if(value!==s[key])void send({[key]:value});}}/></label>;
  const saveGain=()=>{if(gain!==s.gain)void send({gain});};
  return <li aria-label={track.name+', All scenes'}>
    <div className="mix-row"><strong>{track.name}</strong><span className="vi-pill">All scenes</span></div>
    <small className="muted">Background music · {Math.round(gain*100)}%{s.loop?' · repeats to the end':''}{s.duck?' · lower while people speak':''}</small>
    {open&&<>
      <audio controls preload="none" src={'/api'+base+'/file'} aria-label="Listen to the background music"/>
      <div className="mix-fields">
        <label className="mix-wide">Volume<input type="range" min={0} max={100} step={1} disabled={busy} value={Math.round(gain*100)} onChange={e=>setGain(+e.target.value/100)} onPointerUp={saveGain} onKeyUp={saveGain} onBlur={saveGain}/></label>
        {seconds('Start at (s)','trimStart',600)}{seconds('End at (s)','trimEnd',600)}{seconds('Fade in (s)','fadeIn',10)}{seconds('Fade out (s)','fadeOut',10)}
      </div>
      <label className="inline"><input type="checkbox" disabled={busy} checked={s.loop} onChange={e=>void send({loop:e.target.checked})}/> Repeat to the end of the video</label>
      <label className="inline"><input type="checkbox" disabled={busy} checked={s.duck} onChange={e=>void send({duck:e.target.checked})}/> Lower while people speak</label>
    </>}
    {error&&<p role="alert" className="error">{error}</p>}
    <div className="audio-cue-actions">{removing
      ?<><button type="button" className="danger" disabled={busy} onClick={()=>void send()}>Remove</button><button type="button" onClick={()=>setRemoving(false)}>Keep</button><small className="muted">This file is deleted with it.</small></>
      :<><button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}><Pencil size={14} aria-hidden="true"/> {open?'Done':'Trim and edit'}</button>
        <button type="button" disabled={busy} onClick={()=>setRemoving(true)}><Trash2 size={14} aria-hidden="true"/> Remove</button></>}</div>
  </li>;
}
