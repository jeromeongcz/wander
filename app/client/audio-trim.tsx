import {useState} from 'react';
import {request} from './api.ts';
import {Popup} from './popup.tsx';
import {Progress} from './progress.tsx';
import {SoundSelection} from './sound-selection.tsx';

/** Keep only a part of a library sound, as a file of its own. */
export function TrimAudio({entry,onClose,onSaved}:{entry:{id:string;name:string;duration:number};onClose:()=>void;onSaved:(name:string)=>void}){
  const [part,setPart]=useState({start:0,end:entry.duration}),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const save=async()=>{setBusy(true);setError('');
    try{onSaved((await request<{name:string}>(`/audio-production/library/${entry.id}/trim`,part)).name);}
    catch(e){setError(e instanceof Error?e.message:'The audio could not be trimmed.');setBusy(false);}};
  return <Popup title={'Trim '+entry.name} onClose={onClose}><div className="mix-clip">
    <SoundSelection asset={entry} {...part} silent={busy} onSelect={(start,end)=>setPart({start,end})}/>
    <p className="muted">The part you keep becomes a new file in your library. “{entry.name}” stays as it is.</p>
    {busy&&<Progress label="Trimming audio"/>}{error&&<p role="alert" className="error">{error}</p>}
    <div className="mix-actions"><button type="button" onClick={onClose}>Cancel</button><button type="button" className="primary" disabled={busy||(part.start===0&&part.end===entry.duration)} onClick={()=>void save()}>Save trimmed copy</button></div>
  </div></Popup>;
}
