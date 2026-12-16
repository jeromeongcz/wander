import {useState} from 'react';
import {PencilLine,RefreshCw} from 'lucide-react';
import {media} from './production-types.ts';
import type {Production} from './use-production.ts';
import type {Cue} from './audio-cue-card.tsx';
import {Popup} from '../popup.tsx';

/** The "Edit narration" button of one spoken line. Saving speaks the new words as a draft; nothing changes until that is used. */
export function EditNarration({production,cue,words}:{production:Production;cue:Cue;words:string}){
  const {busy,act}=production;
  const [text,setText]=useState<string|null>(null);
  const clean=text?.trim()??'';
  return <>
    <button type="button" disabled={busy} onClick={()=>setText(cue.draft?.words??words)}><PencilLine size={15} aria-hidden="true"/> Edit narration</button>
    {text!==null&&<Popup title="Edit narration" className="fit-popup" onClose={()=>setText(null)}>
      <form className="fit-editor" onSubmit={event=>{event.preventDefault();if(!clean||busy)return;void act('Speaking the new words','/narration-words',{sequenceId:cue.id,words:clean}).then(()=>setText(null));}}>
        <textarea aria-label="What this line says" rows={5} maxLength={500} value={text} autoFocus onChange={event=>setText(event.target.value)}/>
        <small className="muted">Only this line’s voice and captions change. Your script, pictures and other lines stay as they are. You listen first, then use it or reject it.</small>
        <div className="audio-cue-actions">
          <button type="submit" className="primary" disabled={busy||!clean}><RefreshCw size={15} aria-hidden="true"/> Regenerate</button>
          <button type="button" onClick={()=>setText(null)}>Cancel</button>
        </div>
      </form>
    </Popup>}
  </>;
}

/** New words that have been spoken and wait for a decision, and the way back once they are in use. */
export function NarrationDraft({production,cue,planned}:{production:Production;cue:Cue;planned:number}){
  const {busy,act}=production;
  const decide=(label:string,body:object)=>void act(label,'/narration-words',{sequenceId:cue.id,...body});
  return <>
    {cue.draft&&<div className="form audio-pending" role="group" aria-label="New words for this line">
      <strong>New words, waiting for you</strong>
      <p className="audio-words">{cue.draft.words}</p>
      <small>{cue.draft.duration.toFixed(2)}s{cue.draft.overlong?` · ${(cue.draft.duration-planned).toFixed(1)}s longer than the shot. You can use it and then tap Trim and speed.`:' · fits the shot'}</small>
      <audio controls preload="none" src={media(cue.draft.assetId)} aria-label={cue.title+' new words'}/>
      <div className="audio-cue-actions">
        <button type="button" className="primary" disabled={busy} onClick={()=>decide('Using the new words',{accept:true,assetId:cue.draft!.assetId})}>Use this</button>
        <button type="button" disabled={busy} onClick={()=>decide('Rejecting the new words',{reject:true})}>Reject</button>
      </div>
    </div>}
    {cue.scriptWords&&<div className="narration-changed">
      <small className="muted">You changed this line. The script says: “{cue.scriptWords}”</small>
      <div className="audio-cue-actions"><button type="button" disabled={busy} onClick={()=>decide('Restoring the script’s words',{script:true})}>Use the script's words again</button></div>
    </div>}
  </>;
}
