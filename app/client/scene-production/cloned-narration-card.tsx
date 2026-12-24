import {ListChecks,RefreshCw,Scissors} from 'lucide-react';
import {media} from './production-types.ts';
import type {Production} from './use-production.ts';

/** One new take beside the recording it would replace, with what can be done about it. */
export function WaitingLine({production,cue}:{production:Production;cue:Production['displayAudio'][number]}){
  const {sheet,busy,act}=production,take=cue.pending;if(!take||!sheet)return null;
  const over=take.slot!==undefined?take.duration-take.slot:0,words=(id:string)=>sheet.shots.flatMap(shot=>shot.sequences).find(item=>item.id===id)?.description??'';
  return <li data-cue={cue.id}>
    <p className="audio-words">“{words(cue.id)||cue.title}”</p>
    <div className="cloned-take"><span className="muted">In the video{cue.assetId?` · ${cue.duration?.toFixed(1)} s${cue.voiceName?` · ${cue.voiceName}`:''}`:''}</span>
      {cue.assetId?<audio controls preload="none" src={media(cue.assetId)} aria-label={`${cue.title}: in the video`}/>:<span className="muted">Nothing yet</span>}</div>
    <div className="cloned-take" data-new><span className="muted">New · {take.duration.toFixed(1)} s{take.voiceName?` · ${take.voiceName}`:''}</span>
      <audio controls preload="none" src={media(take.assetId)} aria-label={`${cue.title}: new`}/></div>
    {take.overlong&&<p className="cloned-long" role="note">Too long by {over.toFixed(1)} s. It is kept at its full length. If you approve it, the video can’t be exported until you give this line more time or shorten its words.</p>}
    <div className="audio-cue-actions">
      <button type="button" className={take.overlong?'':'primary'} disabled={busy} onClick={()=>void act('Approving narration','/audio-accept',{sequenceId:cue.id,assetId:take.assetId})}>{take.overlong?'Approve anyway':'Approve'}</button>
      <button type="button" disabled={busy} onClick={()=>void act('Rejecting narration','/audio-discard',{sequenceId:cue.id,assetId:take.assetId})}>Reject</button>
      <button type="button" disabled={busy} onClick={()=>void act('Generating the line again','/audio',{sequenceId:cue.id,speechOnly:true,regenerate:true,includeWaiting:true})}><RefreshCw size={15} aria-hidden="true"/> Generate Again</button>
    </div>
  </li>;
}

/** Speaking a video's lines in a cloned voice, and deciding on what comes back. Nothing here plays in the video until it is approved. */
export function ClonedNarrationCard({production,open}:{production:Production;/** Show only the waiting list, already open. */open?:boolean}){
  const {sheet,busy,act,scope,setAsking}=production;
  if(!sheet)return null;
  const speech=sheet.audio.filter(cue=>cue.kind==='narration'||cue.kind==='dialogue');
  const cloned=speech.filter(cue=>cue.voice.startsWith('clone:'));
  const waiting=speech.filter(cue=>cue.pending);
  const upgrades=sheet.voiceUpgrades??[];
  const names=[...new Set(cloned.map(cue=>cue.clone?.name).filter(Boolean))];
  const revoked=cloned.find(cue=>cue.clone?.state==='revoked'),missing=cloned.filter(cue=>!cue.hasAudio&&!cue.pending).length;
  const generate=(body:object)=>void act('Generating narration','/audio',{cloned:true,...body});
  const regenerate=(where:string,body:{shotId?:string;sceneId?:string})=>setAsking({title:`Regenerate the narration for ${where}?`,confirm:'Regenerate',
    lines:['Every line here in a cloned voice is spoken again, including lines that already play this voice. Lines waiting for your review are skipped.','Your current recordings keep playing until you approve the new ones.'],
    run:()=>generate({regenerate:true,...body})});
  const fits=waiting.filter(cue=>!cue.pending!.overlong);
  const approve=async(cues:typeof waiting)=>{for(const cue of cues)await act('Approving narration','/audio-accept',{sequenceId:cue.id,assetId:cue.pending!.assetId});};
  const long=waiting.length-fits.length,untrimmed=waiting.filter(cue=>!cue.pending!.trimmed).length;
  // Lines waiting for review, by scene and then shot, in video order.
  const groups=[...new Set(sheet.shots.map(shot=>shot.sceneId))].map((sceneId,index)=>{
    const inScene=sheet.shots.filter(shot=>shot.sceneId===sceneId);
    const shots=inScene.map((shot,at)=>({shot,label:'Shot '+(at+1),cues:waiting.filter(cue=>cue.shotId===shot.id)})).filter(item=>item.cues.length);
    return {sceneId,label:'Scene '+(index+1),title:inScene[0]?.sceneTitle??'',shots,count:shots.reduce((n,item)=>n+item.cues.length,0)};
  }).filter(group=>group.shots.length);
  const approveAll=()=>setAsking({title:`Approve all ${waiting.length} lines?`,confirm:`Approve all ${waiting.length}`,
    lines:[`${long} of them ${long===1?'runs':'run'} longer than their time. They are kept at their full length, and the video can’t be exported until you give those lines more time or shorten their words.`,'The recordings they replace stay in each line’s history.'],
    run:()=>void act('Approving every recording','/audio-accept',{all:true})});
  return <>{!open&&(cloned.length>0||upgrades.length>0)&&<section className="cloned-card" aria-label="Cloned narration">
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
    </section>}
    <details className="audio-group" aria-label="Waiting for Review" open={open}>
      <summary><i className="audio-group-icon" aria-hidden="true"><ListChecks size={17}/></i><strong>Waiting for Review</strong><span>{waiting.length?`${waiting.length} ${waiting.length===1?'line':'lines'}`:'Nothing waiting'}</span></summary>
      {!waiting.length&&<p className="muted">New recordings you make appear here for you to hear and approve before they play in the video.</p>}
        <div className="audio-cue-actions">
          <button type="button" disabled={busy||!untrimmed} onClick={()=>void act('Trimming silence','/audio-fit',{waiting:true})}><Scissors size={15} aria-hidden="true"/> Trim Silence ({untrimmed})</button>
          {waiting.length>1&&long>0&&<button type="button" className="primary" disabled={busy} onClick={approveAll}>Approve all {waiting.length}</button>}
          {fits.length>1&&<button type="button" disabled={busy} onClick={()=>void approve(fits)}>Approve all {fits.length} that fit</button>}
        </div>
      {groups.map(group=><details className="cue-scene" key={group.sceneId} open={open}>
        <summary><strong>{group.label}</strong><span className="cue-plan-summary">{group.title}</span><span className="vi-pill">{group.count}</span></summary>
        {group.shots.map(item=><details className="cue-shot" key={item.shot.id} open={open}>
          <summary><strong>{item.label}</strong><span className="cue-plan-summary">{item.shot.title}</span><span className="vi-pill">{item.cues.length}</span></summary>
          <ul className="cloned-review">{item.cues.map(cue=><WaitingLine key={cue.id} production={production} cue={cue}/>)}</ul>
        </details>)}
      </details>)}
      {waiting.length>0&&<small className="muted">Trim Silence cuts the quiet at the start and end of each line. Untrimmed, rejected and earlier recordings stay in each line’s history.</small>}
    </details>
  </>;
}
