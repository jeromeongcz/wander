import {useEffect,useRef,useState} from 'react';
import {request} from './api.ts';
import {copyArmed,copyIsArmed,copyText} from './copy-text.ts';
import {Dialog} from './dialog.tsx';
import {Progress} from './progress.tsx';
import type {StoryCard} from '../shared/discovery.ts';

/** The prompt is shown as well as copied, so it can still be selected by hand where the clipboard is refused. */
export function PromptDialog({prompt,close}:{prompt:string;close:()=>void}){
  const [done,setDone]=useState(''),[quiet,setQuiet]=useState(copyIsArmed);
  useEffect(()=>{void copyArmed(prompt)?.then(copied=>{if(copied){close();return;}setQuiet(false);setDone('Tap Copy to copy it.');});},[prompt]);
  if(quiet)return null;
  return <Dialog title="Discovery prompt" close={close}>
    <div className="form dialog-form">
      <p>Paste this into any assistant, then bring its answer back with Import AI Response. No AI request is made here.</p>
      <label>Prompt<textarea readOnly rows={10} value={prompt}/></label>
      <button type="button" className="primary" onClick={()=>void copyText(prompt).then(()=>setDone('Copied.'),()=>setDone('The browser refused to copy. Select the text above.'))}>Copy</button>
      {done&&<p role="status">{done}</p>}
    </div>
  </Dialog>;
}

type Preview={reply:string;cards:StoryCard[];note:string;plain:boolean};
export function ImportDialog({conversationId,online,close,done}:{conversationId:string;online:boolean;close:()=>void;done:(id:string)=>void}){
  const [text,setText]=useState(''),[preview,setPreview]=useState<Preview|null>(null),[busy,setBusy]=useState(''),[error,setError]=useState('');
  const key=useRef('');
  const send=async(apply:boolean)=>{
    setBusy(apply?'Importing':'Checking the answer');setError('');
    try{
      const result=await request<Preview&{id:string}>('/discovery/import',{text,apply,clientKey:key.current,...(conversationId?{conversationId}:{})});
      if(apply)done(result.id);else setPreview(result);
    }catch(e){setError(e instanceof Error?e.message:'Something went wrong.');}
    finally{setBusy('');}
  };
  return <Dialog title="Import AI Response" close={close}>
    <form className="form dialog-form" onSubmit={e=>{e.preventDefault();void send(!!preview);}}>
      <label>Answer from your assistant<textarea rows={8} maxLength={60000} required autoFocus value={text} disabled={!!busy}
        onChange={e=>{setText(e.target.value);setPreview(null);key.current=crypto.randomUUID();}}/></label>
      {preview&&<div className="discovery-preview" role="status">
        <p>{preview.plain?'No story cards were found. It will be saved as plain text; edit it above to fix the format.':`${preview.cards.length} story idea${preview.cards.length===1?'':'s'} found.`}</p>
        {!!preview.cards.length&&<ul>{preview.cards.map((card,i)=><li key={i}>{card.title} <small>{card.type}</small></li>)}</ul>}
        {preview.note&&!preview.plain&&<p>{preview.note}</p>}
      </div>}
      <button type="submit" className="primary" disabled={!online||!!busy||!text.trim()}>{preview?'Import':'Check answer'}</button>
      {busy&&<Progress label={busy}/>}
      {error&&<p className="error" role="alert">{error}</p>}
    </form>
  </Dialog>;
}
