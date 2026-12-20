import {useState} from 'react';
import {AudioLines} from 'lucide-react';
import type {Production} from './use-production.ts';
import {media,shotLabel} from './production-types.ts';

/** Generate a reviewed take for one authored speech cue without changing its words or selected voice. */
export function VoiceGeneratorCard({production}:{production:Production}){
  const {sheet,displayAudio,busy,act}=production;
  const [selected,setSelected]=useState('');
  if(!sheet)return null;
  const cues=displayAudio.filter(cue=>cue.kind==='narration'||cue.kind==='dialogue');
  const cue=cues.find(item=>item.id===selected)??cues.find(item=>!item.hasAudio&&!item.pending)??cues[0];
  const sequence=cue&&sheet.shots.flatMap(shot=>shot.sequences).find(item=>item.id===cue.id);
  const voice=cue&&(cue.clone?.name??sheet.voiceOptions?.find(option=>option.id===cue.voice)?.label??cue.voiceName??cue.voice);
  const unavailable=cue&&(cue.consentRevoked||['revoked','missing','unfinished'].includes(cue.clone?.state??''));
  const canGenerate=!!cue&&!!sequence?.description?.trim()&&!!cue.engine&&!cue.pending&&!unavailable;
  const generate=()=>{
    if(!cue||!canGenerate)return;
    void act('Generating voice take','/audio',{sequenceId:cue.id,...(cue.hasAudio?{replaceSpeech:true}:{})});
  };
  return <section className="voice-generator-card" aria-label="Voice Generator">
    <div className="voice-generator-head"><span className="voice-generator-icon"><AudioLines size={20} aria-hidden="true"/></span><div><h3>Voice Generator</h3><p className="muted">Create a local narration or dialogue take for the selected line. Listen and approve it before it plays in the video.</p></div></div>
    {!cues.length?<p className="muted">No narration or dialogue is planned in this selection. Add speech in the shot plan first.</p>:<>
      <label>Line to speak<select value={cue?.id??''} disabled={busy} onChange={event=>setSelected(event.target.value)}>
        {cues.map(item=><option key={item.id} value={item.id}>{shotLabel(sheet,item.shotId)} · {item.kind==='narration'?'Narration':'Dialogue'} · {item.title}</option>)}
      </select></label>
      {cue&&<div className="voice-generator-line">
        <p className="audio-words">“{sequence?.description||cue.title}”</p>
        <div className="voice-generator-facts"><span>Voice: {voice||'Not set'}</span><span>Engine: {cue.engine||'Not available'}</span><span>{cue.language}</span><span>{cue.hasAudio?'Recording in use':cue.pending?'Awaiting review':'No recording yet'}</span></div>
        {!sequence?.description?.trim()&&<p className="muted">This line has no approved words to speak. Update its script in Creative Studio.</p>}
        {!cue.engine&&<p className="muted">Set up a compatible voice engine in Settings → Production or upload a recording on this cue below.</p>}
        {unavailable&&<p className="muted">This voice is unavailable for new takes. Choose an approved voice on the cue below.</p>}
        {cue.pending?<div className="voice-generator-review"><strong>New take · pending review</strong><small>{cue.pending.duration.toFixed(2)}s{cue.pending.overlong?' · longer than planned':''}. Your current recording stays in use until you approve this take.</small>
          <audio controls preload="none" src={media(cue.pending.assetId)} aria-label={'New voice take for '+cue.title}/>
          <div className="audio-cue-actions"><button type="button" className="primary" disabled={busy} onClick={()=>void act('Approving voice take','/audio-accept',{sequenceId:cue.id,assetId:cue.pending!.assetId})}>Approve take</button>
            <button type="button" disabled={busy} onClick={()=>void act('Rejecting voice take','/audio-discard',{sequenceId:cue.id,assetId:cue.pending!.assetId})}>Reject take</button></div>
        </div>:<button type="button" className="primary" disabled={busy||!canGenerate} onClick={generate}>{cue.hasAudio?'Generate new take':'Generate voice take'}</button>}
        <small className="muted">Uses this line’s saved voice and exact script. New takes enter review; existing recordings and history are preserved.</small>
      </div>}
    </>}
  </section>;
}
