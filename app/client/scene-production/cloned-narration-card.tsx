import {RefreshCw} from 'lucide-react';
import {media,shotLabel} from './production-types.ts';
import type {Production} from './use-production.ts';

/** Speaking a video's lines in a cloned voice, and deciding on what comes back. Nothing here plays in the video until it is approved. */
export function ClonedNarrationCard({production}:{production:Production}){
  const {sheet,busy,act,scope,scopedShots,setAsking}=production;
  if(!sheet)return null;
  const speech=sheet.audio.filter(cue=>cue.kind==='narration'||cue.kind==='dialogue');
  const cloned=speech.filter(cue=>cue.voice.startsWith('clone:'));
  const waiting=speech.filter(cue=>cue.pending);
  const upgrades=sheet.voiceUpgrades??[];
  if(!cloned.length&&!waiting.length&&!upgrades.length)return null;
  const names=[...new Set(cloned.map(cue=>cue.clone?.name).filter(Boolean))];
  const revoked=cloned.find(cue=>cue.clone?.state==='revoked'),missing=cloned.filter(cue=>!cue.hasAudio&&!cue.pending).length;
  const generate=(body:object)=>void act('Generating narration','/audio',{cloned:true,...body});
  const regenerate=(where:string,body:{shotId?:string;sceneId?:string})=>setAsking({title:`Regenerate the narration for ${where}?`,confirm:'Regenerate',
    lines:['Every line here in a cloned voice is spoken again, including lines that already play this voice. Lines waiting for your review are skipped.','Your current recordings keep playing until you approve the new ones.'],
    run:()=>generate({regenerate:true,...body})});
  const words=(id:string)=>sheet.shots.flatMap(shot=>shot.sequences).find(item=>item.id===id)?.description??'';
  const fits=waiting.filter(cue=>!cue.pending!.overlong);
  const approve=async(cues:typeof waiting)=>{for(const cue of cues)await act('Approving narration','/audio-accept',{sequenceId:cue.id,assetId:cue.pending!.assetId});};
  const long=waiting.length-fits.length;
  // Lines waiting for review, by scene and then shot, in video order.
  const groups=[...new Set(sheet.shots.map(shot=>shot.sceneId))].map((sceneId,index)=>{
    const inScene=sheet.shots.filter(shot=>shot.sceneId===sceneId);
    const shots=inScene.map((shot,at)=>({shot,label:'Shot '+(at+1),cues:waiting.filter(cue=>cue.shotId===shot.id)})).filter(item=>item.cues.length);
    return {sceneId,label:'Scene '+(index+1),title:inScene[0]?.sceneTitle??'',shots,count:shots.reduce((n,item)=>n+item.cues.length,0)};
  }).filter(group=>group.shots.length);
  const approveAll=()=>setAsking({title:`Approve all ${waiting.length} lines?`,confirm:`Approve all ${waiting.length}`,
    lines:[`${long} of them ${long===1?'runs':'run'} longer than their time. They are kept at their full length, and the video can’t be exported until you give those lines more time or shorten their words.`,'The recordings they replace stay in each line’s history.'],
    run:()=>void approve(waiting)});
  return <section className="cloned-card" aria-label="Cloned narration">
    {upgrades.map(offer=><div key={offer.from} className="cloned-upgrade" role="group" aria-label={`Newer version of ${offer.name}`}>
      <h4>You approved a newer {offer.name}</h4>
      <p className="muted">This video still uses the earlier version. Approved narration will not change if you upgrade. New lines will use the newer voice.</p>
      {([['Current',offer.fromSampleId],['Newer',offer.toSampleId]] as const).map(([label,id])=>id&&<div key={label} className="cloned-take"><span className="muted">{label} · the recording it copies</span>
        <audio controls preload="none" src={'/api/audio-production/library/'+id+'/file'} aria-label={`${offer.name}: ${label.toLowerCase()}`}/></div>)}
      <div className="audio-cue-actions"><button type="button" disabled={busy} onClick={()=>void act('Upgrading voice version','/voice-upgrade',{from:offer.from})}>Upgrade Voice Version</button></div>
    </div>)}
    {cloned.length>0&&<>
      <h4>Generate narration{names.length===1?` in ${names[0]}`:''}</h4>
      {revoked?<p className="error">Permission to use “{revoked.clone!.name}” was revoked, so no new lines can be made with it. Audio you approved keeps playing. Choose another voice to make new lines.</p>:<>
        <div className="audio-cue-actions">
          {scope.shotId&&<button type="button" disabled={busy} onClick={()=>generate({shotId:scope.shotId})}>This shot</button>}
          {scope.sceneId&&<button type="button" disabled={busy} onClick={()=>generate({sceneId:scope.sceneId})}>This scene</button>}
          <button type="button" disabled={busy} onClick={()=>generate({})}>Whole project</button>
          <button type="button" className="primary" disabled={busy||!missing} onClick={()=>generate({missingOnly:true})}>Missing only ({missing})</button>
        </div>
        <small className="muted">Spoken on this computer. Lines that already play this voice, or are waiting for your review, are skipped.</small>
        <div className="cloned-again"><span><RefreshCw size={14} aria-hidden="true"/> Make them again</span>
          <div className="audio-cue-actions">
            {scope.shotId&&<button type="button" disabled={busy} onClick={()=>regenerate('this shot',{shotId:scope.shotId})}>Regenerate this shot</button>}
            {scope.sceneId&&<button type="button" disabled={busy} onClick={()=>regenerate('this scene',{sceneId:scope.sceneId})}>Regenerate this scene</button>}
            <button type="button" disabled={busy} onClick={()=>regenerate('the whole project',{})}>Regenerate whole project</button>
          </div></div></>}
    </>}
    {waiting.length>0&&<details className="review-toggle">
      <summary><h4>{waiting.length} {waiting.length===1?'line':'lines'} waiting for review</h4></summary>
      <div className="cloned-review-head">
        <div className="audio-cue-actions">
          {waiting.length>1&&long>0&&<button type="button" className="primary" disabled={busy} onClick={approveAll}>Approve all {waiting.length}</button>}
          {fits.length>1&&<button type="button" disabled={busy} onClick={()=>void approve(fits)}>Approve all {fits.length} that fit</button>}
        </div></div>
      {groups.map(group=><details className="review-scene" key={group.sceneId}>
        <summary><strong>{group.label}{group.title?` · ${group.title}`:''}</strong><span className="review-count">{group.count}</span></summary>
        {group.shots.map(item=><details className="review-shot" key={item.shot.id}>
          <summary><span>{item.label}{item.shot.title?` · ${item.shot.title}`:''}</span><span className="review-count">{item.cues.length}</span></summary>
          <ul className="cloned-review">{item.cues.map(cue=>{
            const take=cue.pending!,over=take.slot!==undefined?take.duration-take.slot:0;
            return <li key={cue.id} data-cue={cue.id}>
              <span className="cue-where">{shotLabel(sheet,cue.shotId)}</span>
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
        </details>)}
      </details>)}
      {scopedShots.length>0&&<small className="muted">A rejected line stays in that line’s recording history, where you can restore it.</small>}
    </details>}
  </section>;
}
