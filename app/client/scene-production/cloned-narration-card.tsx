import {media} from './production-types.ts';
import type {Production} from './use-production.ts';

/** Speaking a video's lines in a cloned voice, and deciding on what comes back. Nothing here plays in the video until it is approved. */
export function ClonedNarrationCard({production}:{production:Production}){
  const {sheet,busy,act,scope,scopedShots}=production;
  if(!sheet)return null;
  const speech=sheet.audio.filter(cue=>cue.kind==='narration'||cue.kind==='dialogue');
  const cloned=speech.filter(cue=>cue.voice.startsWith('clone:'));
  const waiting=speech.filter(cue=>cue.pending);
  if(!cloned.length&&!waiting.length)return null;
  const names=[...new Set(cloned.map(cue=>cue.clone?.name).filter(Boolean))];
  const revoked=cloned.find(cue=>cue.clone?.state==='revoked'),missing=cloned.filter(cue=>!cue.hasAudio&&!cue.pending).length;
  const generate=(body:object)=>void act('Generating narration','/audio',{cloned:true,...body});
  const words=(id:string)=>sheet.shots.flatMap(shot=>shot.sequences).find(item=>item.id===id)?.description??'';
  const fits=waiting.filter(cue=>!cue.pending!.overlong);
  const approve=async()=>{for(const cue of fits)await act('Approving narration','/audio-accept',{sequenceId:cue.id,assetId:cue.pending!.assetId});};
  return <section className="cloned-card" aria-label="Cloned narration">
    {cloned.length>0&&<>
      <h4>Generate narration{names.length===1?` in ${names[0]}`:''}</h4>
      {revoked?<p className="error">Permission to use “{revoked.clone!.name}” was revoked, so no new lines can be made with it. Audio you approved keeps playing. Choose another voice to make new lines.</p>:<>
        <div className="audio-cue-actions">
          {scope.shotId&&<button type="button" disabled={busy} onClick={()=>generate({shotId:scope.shotId})}>This shot</button>}
          {scope.sceneId&&<button type="button" disabled={busy} onClick={()=>generate({sceneId:scope.sceneId})}>This scene</button>}
          <button type="button" disabled={busy} onClick={()=>generate({})}>Whole project</button>
          <button type="button" className="primary" disabled={busy||!missing} onClick={()=>generate({missingOnly:true})}>Missing only ({missing})</button>
        </div>
        <small className="muted">Spoken on this computer. Lines that already play this voice, or are waiting for your review, are skipped.</small></>}
    </>}
    {waiting.length>0&&<>
      <div className="cloned-review-head"><h4>{waiting.length} {waiting.length===1?'line':'lines'} waiting for review</h4>
        {fits.length>1&&<button type="button" disabled={busy} onClick={()=>void approve()}>Approve all {fits.length} that fit</button>}</div>
      <ul className="cloned-review">{waiting.map(cue=>{
        const take=cue.pending!,over=take.slot!==undefined?take.duration-take.slot:0;
        return <li key={cue.id} data-cue={cue.id}>
          <p className="audio-words">“{words(cue.id)||cue.title}”</p>
          <div className="cloned-take"><span className="muted">In the video{cue.assetId?` · ${cue.duration?.toFixed(1)} s${cue.voiceName?` · ${cue.voiceName}`:''}`:''}</span>
            {cue.assetId?<audio controls preload="none" src={media(cue.assetId)} aria-label={`${cue.title}: in the video`}/>:<span className="muted">Nothing yet</span>}</div>
          <div className="cloned-take" data-new><span className="muted">New · {take.duration.toFixed(1)} s{take.voiceName?` · ${take.voiceName}`:''}</span>
            <audio controls preload="none" src={media(take.assetId)} aria-label={`${cue.title}: new`}/></div>
          {take.overlong&&<p className="cloned-long" role="note">Too long by {over.toFixed(1)} s. It is kept at its full length. If you approve it, the video can’t be exported until you give this line more time or shorten its words.</p>}
          <div className="audio-cue-actions">
            <button type="button" className={take.overlong?'':'primary'} disabled={busy} onClick={()=>void act('Approving narration','/audio-accept',{sequenceId:cue.id,assetId:take.assetId})}>{take.overlong?'Approve anyway':'Approve'}</button>
            <button type="button" disabled={busy} onClick={()=>void act('Rejecting narration','/audio-discard',{sequenceId:cue.id,assetId:take.assetId})}>Reject</button>
          </div>
        </li>;})}</ul>
      {scopedShots.length>0&&<small className="muted">A rejected line stays in that line’s recording history, where you can restore it.</small>}
    </>}
  </section>;
}
