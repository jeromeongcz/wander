import {useEffect,useState} from 'react';
import {request} from '../api.ts';
import type {Production} from './use-production.ts';

/** Edge online voices are the default voices. They send each line's text to Microsoft, so they can be turned off here. */
export function OnlineVoicesSwitch({production}:{production:Production}){
  const {reload,busy,setError}=production;
  const [enabled,setEnabled]=useState<boolean|null>(null),[saving,setSaving]=useState(false);
  useEffect(()=>{void request<{enabled:boolean}>('/audio-production/online-voices').then(x=>setEnabled(x.enabled),()=>{});},[]);
  if(enabled===null)return null;
  const change=async(next:boolean)=>{
    setSaving(true);setError('');
    try{await request('/audio-production/online-voices',{enabled:next},'PUT');setEnabled(next);await reload();}
    catch(e){setError(e instanceof Error?e.message:'Could not change online voices.');}
    finally{setSaving(false);}
  };
  return <label className="online-voices-switch"><input type="checkbox" checked={enabled} disabled={busy||saving} onChange={event=>void change(event.target.checked)}/>
    <span><strong>Edge online voices</strong> <small className="muted">{enabled?'On: each line of text is sent to Microsoft to be spoken, and no other voice is used if it fails.':'Off: nothing is sent to Microsoft.'}</small></span></label>;
}
