import {useState} from 'react';
import {Pencil} from 'lucide-react';
import {request} from '../api.ts';

/** Rename a saved audio file where it is used. Only the name changes, everywhere the file is listed; the ending (.mp3) is kept. */
export function RenameAudio({id,name,onRenamed}:{id:string;name:string;onRenamed:()=>unknown}){
  const ending=/\.[a-z0-9]{2,4}$/i.exec(name)?.[0]??'',plain=ending?name.slice(0,-ending.length):name;
  const [draft,setDraft]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  if(draft===null)return <button type="button" aria-label={'Rename '+name} onClick={()=>{setError('');setDraft(plain);}}><Pencil size={14} aria-hidden="true"/> Rename</button>;
  const save=async()=>{
    setBusy(true);setError('');
    try{await request('/audio-production/library/'+id,{name:draft.trim()+ending},'PUT');await onRenamed();setDraft(null);}
    catch(e){setError(e instanceof Error?e.message:'The name was not saved.');}
    finally{setBusy(false);}
  };
  return <form className="mix-rename" onSubmit={e=>{e.preventDefault();if(draft.trim())void save();}}>
    <input aria-label="New name" value={draft} maxLength={190} autoFocus onFocus={e=>e.target.select()} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setDraft(null);}}}/>
    <button type="submit" className="primary" disabled={busy||!draft.trim()}>Save</button><button type="button" disabled={busy} onClick={()=>setDraft(null)}>Cancel</button>
    {error&&<p role="alert" className="error">{error}</p>}
  </form>;
}
