import {Copy,Upload,Volume2,VolumeX} from 'lucide-react';
import {useState} from 'react';
import {media,shotLabel,type Sheet,type Shot} from './production-types.ts';
import type {Production} from './use-production.ts';
import {CueMixEditor} from '../production-timelines.tsx';
import {Popup} from '../popup.tsx';
import {LineFit,fitWords} from './narration-fit.tsx';
import {EditNarration,NarrationDraft} from './narration-edit.tsx';
import {uploadSound} from '../api.ts';
import {copyText} from '../copy-text.ts';
import {audioPrompt,cuePrompt} from '../../shared/audio-prompt.ts';
import type {Sequence} from '../../shared/sequences.ts';

export type Cue=Sheet['audio'][number];
const planned_cue=(sheet:Sheet|null|undefined,id:string)=>sheet?.audioPlan?.scenes.flatMap(scene=>scene.shots.flatMap(shot=>shot.cues)).find(item=>item.id===id);

/** Emotion, emphasis and delivery for one cue. They guide an outside tool; the approved words are never changed. */
function DirectionEditor({production,cue}:{production:Production;cue:Cue}){
  const {sheet,busy,act}=production,saved=planned_cue(sheet,cue.id);
  const [emotion,setEmotion]=useState(saved?.emotion??''),[emphasis,setEmphasis]=useState(saved?.emphasis??''),[delivery,setDelivery]=useState(saved?.deliveryNote??'');
  if(!saved)return null;
  return <details><summary>Voice direction{saved.emotion||saved.emphasis||saved.deliveryNote?' (set)':''}</summary>
    <div className="form">
      <label>Emotion<input maxLength={80} value={emotion} disabled={busy} onChange={event=>setEmotion(event.target.value)} placeholder="For example: calm curiosity"/></label>
      <label>Emphasis (words or phrases)<input maxLength={200} value={emphasis} disabled={busy} onChange={event=>setEmphasis(event.target.value)}/></label>
      <label>Delivery notes<textarea rows={2} maxLength={300} value={delivery} disabled={busy} onChange={event=>setDelivery(event.target.value)} placeholder="For example: slow, with a pause before the last word"/></label>
      <small className="muted">Shown in the audio prompt only. It does not change the approved script or an existing recording.</small>
      <div className="audio-cue-actions">
        <button type="button" className="primary" disabled={busy||(emotion===saved.emotion&&emphasis===saved.emphasis&&delivery===(saved.deliveryNote??''))} onClick={()=>void act('Saving voice direction','/cue-direction',{sequenceId:cue.id,emotion,emphasis,delivery})}>Save direction</button>
        <button type="button" disabled={busy||(!saved.emotion&&!saved.emphasis&&!saved.deliveryNote)} onClick={()=>{setEmotion('');setEmphasis('');setDelivery('');void act('Clearing voice direction','/cue-direction',{sequenceId:cue.id});}}>Clear</button>
      </div>
    </div>
  </details>;
}

const scopeNames={cue:'This line',shot:'This shot',scene:'This scene',project:'Whole video, where no narrator or character voice is chosen'};
const fromNames={cue:'set for this line',shot:'set for this shot',scene:'set for this scene',project:'the default for this video',narrator:'the narrator',automatic:'picked automatically for the narrator',character:'this character’s voice',default:'no voice chosen yet'};

/** Which voice this line speaks in and why, with a way to give the line, its shot, its scene or the video another one. */
function LineVoice({production,cue}:{production:Production;cue:Cue}){
  const {sheet,busy,act}=production,options=sheet?.voiceOptions??[];
  const [scope,setScope]=useState<keyof typeof scopeNames>('cue'),[voice,setVoice]=useState('');
  if(!options.length||!cue.voiceFrom)return null;
  const from=cue.voiceFrom,name=cue.clone?.name??options.find(option=>option.id===cue.voice)?.label;
  const own=from==='cue'||from==='shot'||from==='scene'||from==='project'?from:null;
  const save=(target:string,value:string|null)=>void act(value?'Saving voice':'Removing voice','/voice-override',{sequenceId:cue.id,scope:target,voice:value}).then(()=>setVoice(''));
  return <details className="line-voice"><summary>Voice: {name?`${name} (${fromNames[from]})`:fromNames[from]}</summary>
    <div className="form">
      <label>Use a different voice for<select value={scope} disabled={busy} onChange={event=>setScope(event.target.value as keyof typeof scopeNames)}>
        {Object.entries(scopeNames).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label>Voice<select value={voice} disabled={busy} onChange={event=>setVoice(event.target.value)}>
        <option value="">Choose a voice</option>{options.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
      {(scope==='shot'||scope==='scene')&&<small className="muted">Every line in it will speak in this voice, characters included, except lines with a voice of their own.</small>}
      <small className="muted">A line’s own voice comes first, then its shot’s, its scene’s, its character’s or the narrator’s. Recordings you approved keep playing until you approve new ones.</small>
      <div className="audio-cue-actions">
        <button type="button" className="primary" disabled={busy||!voice} onClick={()=>save(scope,voice)}>Use this voice</button>
        {own&&<button type="button" disabled={busy} onClick={()=>save(own,null)}>Remove the voice {fromNames[own].replace('the default','set as default')}</button>}
      </div>
    </div>
  </details>;
}

/** One cue: what it says, when it plays, its recording and its mix. Exact settings stay folded away. */
export function AudioCueCard({production,cue,shot,sequence}:{production:Production;cue:Cue;shot:Shot;sequence:Sequence}){
  const {project,scenes,assets,sheet,refresh,setError,setStatus,setWork,upload,setUpload,busy,waveformWork,setWaveformWork,setAsking,audioEditId,sceneIds,act}=production;
  const speech=cue.kind==='narration'||cue.kind==='dialogue';
  const localScene=scenes.find(item=>item.id===shot.localSceneId);
  const speaker=cue.kind==='dialogue'?shot.sequences.find(item=>item.kind==='character'&&item.subjectId===sequence.subjectId)?.name??cue.title:undefined;
  const planned=sequence.end-sequence.start;
  const [volume,setVolume]=useState<number|null>(null),[prompt,setPrompt]=useState(''),[copied,setCopied]=useState('');
  const gain=Math.round(cue.mix.gain*100),shown=volume??gain;
  const saveGain=(next:number)=>void act('Saving cue mix','/audio-mix',{sequenceId:cue.id,assetId:cue.assetId,revision:cue.mix.revision,
    gain:next,trimStart:cue.mix.trimStart,trimEnd:cue.mix.trimEnd,fadeIn:cue.mix.fadeIn,fadeOut:cue.mix.fadeOut}).then(()=>setVolume(null));
  // An uploaded file is kept in the scene and assigned to this cue at once.
  async function addRecording(file:File){
    setWork('Importing audio');setError('');
    try{
      const saved=await uploadSound(localScene!.id,'voice',file,(done,total)=>setUpload({done,total})) as {id?:string}|undefined;
      refresh();
      if(!saved?.id){setStatus('Recording imported. Assign it under Advanced.');return;}
      setWork('');
      await act('Assigning recording','/audio',{sequenceId:cue.id,sourceId:saved.id});
    }catch(e){setError(e instanceof Error?e.message:'Could not import audio.');}
    finally{setUpload(null);setWork('');}
  }
  const state=cue.overlong?'long':cue.hasAudio?'ready':'empty',over=(cue.duration??0)-planned;
  return <div className="v2-cue-card audio-cue" data-state={state} id={'cue-'+project.id+'-'+cue.id} data-selected={audioEditId===cue.id}>
    <div className="audio-cue-head"><span className="cue-where">{sheet?shotLabel(sheet,shot.id):''}</span><strong>{speaker??cue.title}</strong><span className={'vi-pill '+(cue.hasAudio&&!cue.overlong?'approved':'locked')}>{cue.overlong?'Too long':cue.hasAudio?'Ready':'Not prepared'}</span></div>
    {sequence.description&&<p className={speech?'audio-words':'muted'}>{sequence.description}</p>}
    {speech&&cue.duration!=null&&<div className="cue-fit" aria-hidden="true"><i style={{width:`${Math.min(100,100*Math.min(cue.duration,planned)/Math.max(cue.duration,planned))}%`}}/>{over>1/24&&<b/>}</div>}
    <div className="cue-facts">
      <span>{sequence.start}–{sequence.end}s</span>
      <span>{planned.toFixed(1)}s planned</span>
      {cue.duration!=null&&<span data-over={cue.overlong||undefined}>{cue.duration.toFixed(2)}s recording{cue.overlong?` · ${over.toFixed(1)}s over`:''}</span>}
      {cue.fit&&fitWords(cue.fit)&&<span>{fitWords(cue.fit)}</span>}
      {speech&&<span>{cue.language}</span>}
      {speech&&cue.hasAudio&&cue.source==='imported recording'?<span>Uploaded recording</span>:speech&&cue.engine?<span>{cue.engine} local speech</span>:null}
    </div>
    {cue.overlong&&<p role="alert" className="error">This recording is longer than the {planned.toFixed(1)}s planned for this cue. It is kept, but preview and approval wait until you shorten the line, extend the sequence or choose another recording.</p>}
    {speech&&<NarrationDraft production={production} cue={cue} planned={planned}/>}
    {cue.consentRevoked&&<p className="muted cue-revoked"><span className="vi-pill locked">Permission revoked</span> This recording was made in a voice whose permission was later revoked. It still plays.</p>}
    {cue.assetId&&<audio controls preload="none" src={media(cue.assetId)} aria-label={cue.title+' recording'}/>}
    {cue.pending&&<div className="form audio-pending" role="group" aria-label={cue.title+' new recording'}>
      <strong>New recording waiting</strong>
      <small>{cue.pending.source} · {cue.pending.duration.toFixed(2)}s{cue.pending.overlong?' · longer than the planned '+planned.toFixed(1)+'s':''}. The current recording stays in use until you accept it.</small>
      <audio controls preload="none" src={media(cue.pending.assetId)} aria-label={cue.title+' new recording preview'}/>
      <div className="audio-cue-actions"><button type="button" disabled={busy} onClick={()=>void act('Accepting new recording','/audio-accept',{sequenceId:cue.id,assetId:cue.pending!.assetId})}>Use this recording</button>
        <button type="button" disabled={busy} onClick={()=>void act('Discarding new recording','/audio-discard',{sequenceId:cue.id,assetId:cue.pending!.assetId})}>Reject</button></div>
    </div>}
    {cue.assetId&&<div className="audio-volume">
      <label>Volume<input type="range" aria-label={cue.title+' volume'} min={speech?5:0} max={100} step={1} value={shown} disabled={busy} onChange={event=>setVolume(Number(event.target.value))}/><output>{shown}%</output></label>
      {volume!==null&&volume!==gain&&<button type="button" disabled={busy} onClick={()=>saveGain(volume/100)}>Save volume</button>}
      {!speech&&<button type="button" disabled={busy} onClick={()=>saveGain(cue.mix.gain===0?1:0)}>{cue.mix.gain===0?<Volume2 size={15} aria-hidden="true"/>:<VolumeX size={15} aria-hidden="true"/>} {cue.mix.gain===0?'Unmute':'Mute'}</button>}
    </div>}
    <div className="audio-cue-actions">
      {speech&&cue.assetId&&<LineFit production={production} cue={cue}/>}
      {speech&&cue.engine&&<EditNarration production={production} cue={cue} words={sequence.description}/>}
      {localScene&&<label className="audio-upload"><Upload size={15} aria-hidden="true"/> Upload recording<input type="file" accept=".wav,.mp3,audio/wav,audio/mpeg" aria-label={'Upload recording for '+cue.title} disabled={busy||!!upload}
        onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void addRecording(file);}}/></label>}
      <button type="button" onClick={()=>{const text=(speech&&sheet?.audioPlan?cuePrompt(sheet.audioPlan,cue.id):'')||audioPrompt({kind:cue.kind,words:sequence.description||cue.title,language:cue.language,speaker,direction:speech?sequence.action:undefined,seconds:planned});setCopied('');setPrompt(text);void copyText(text).then(()=>setCopied('Copied.'),()=>setCopied('Select the text and copy it.'));}}><Copy size={15} aria-hidden="true"/> Copy Audio Prompt</button>
      {speech&&cue.engine&&!cue.hasAudio&&<button type="button" disabled={busy} onClick={()=>void act('Preparing timed audio','/audio',{sequenceId:cue.id})}>Generate local speech</button>}
      {speech&&cue.engine&&cue.hasAudio&&<button type="button" disabled={busy} onClick={()=>setAsking({title:'Replace this cue with new local speech?',confirm:'Replace speech',lines:['The speech is made on this computer. No AI tokens are used.','The original recording is kept.'],
        run:()=>void act('Regenerating local speech','/audio',{sequenceId:cue.id,replaceSpeech:true})})}>Regenerate this cue</button>}
    </div>
    {speech&&!cue.engine&&<small className="muted">No local {cue.language} voice is set up. Upload a recording.</small>}
    {!!cue.versions.length&&<details><summary>Recording history ({cue.versions.length})</summary>{cue.versions.map((version,i)=><div key={version.id??version.assetId+i} className="form">
      <small>{version.rejected?'Rejected · ':''}{version.source} · {version.duration.toFixed(2)}s · {version.moved?'Saved for this line before the plan changed':version.compatible?'Matches current cue':version.blocked?'Cannot be used here. '+version.blocked:version.differences?.length?'Made with a different '+version.differences.join(' and '):'Earlier script, voice or timing'}</small>
      <audio controls preload="none" src={media(version.assetId)} aria-label={cue.title+' earlier recording'}/>
      {version.compatible&&version.id&&<button type="button" disabled={busy} onClick={()=>void act('Restoring previous recording','/audio-restore',{sequenceId:cue.id,versionId:version.id})}>Restore recording</button>}
      {!version.compatible&&!version.blocked&&<button type="button" disabled={busy} onClick={()=>void act('Keeping earlier recording','/audio-restore',{sequenceId:cue.id,assetId:version.assetId,acceptDifferences:true})}>Keep this recording for this cue</button>}
    </div>)}</details>}
    {speech&&<LineVoice production={production} cue={cue}/>}
    {speech&&<DirectionEditor key={cue.id+JSON.stringify(planned_cue(sheet,cue.id))} production={production} cue={cue}/>}
    <details><summary>Advanced</summary>
      {cue.assetId&&<CueMixEditor key={cue.id+':'+cue.assetId+':'+cue.mix.revision} src={media(cue.assetId)} title={cue.title} duration={cue.duration} mix={cue.mix} speech={speech} disabled={busy||!!waveformWork} onWaveformWork={setWaveformWork}
        onSave={edit=>void act('Saving cue mix','/audio-mix',{sequenceId:cue.id,assetId:cue.assetId,revision:cue.mix.revision,...edit})} onReset={()=>void act('Resetting cue mix','/audio-mix',{sequenceId:cue.id,assetId:cue.assetId,revision:cue.mix.revision,gain:1,trimStart:0,trimEnd:null,fadeIn:0,fadeOut:0})}/>}
      {speech&&cue.language==='English'&&<label>{cue.kind==='narration'?'Project narration voice':'Voice for this character'}<select disabled={busy} value={cue.baseVoice} onChange={event=>void act('Saving local voice','/voice',{sequenceId:cue.id,voice:event.target.value})}>
        {!sheet!.voiceOptions?.some(option=>option.id===cue.baseVoice)&&<option value={cue.baseVoice}>Saved voice (not currently available)</option>}
        {sheet!.voiceOptions?.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
      </select></label>}
      {speech&&cue.engine==='macOS system voice'&&<small>Local speech without phoneme timing. Captions use the measured audio duration.</small>}
      <form className="form" onSubmit={event=>{
        event.preventDefault();const data=new FormData(event.currentTarget);
        const transcript=String(data.get('transcript')??'').trim();
        void act('Assigning recording','/audio',{sequenceId:cue.id,sourceId:data.get('recording'),analyse:data.get('analysis')==='on',...(transcript?{transcript}:{})});
      }}>
        <label>Existing recording<select required name="recording" defaultValue="" disabled={busy}>
          <option value="">Choose WAV or MP3</option>{assets.filter(item=>['audio/wav','audio/mpeg'].includes(item.mime)&&item.scene_id&&sceneIds.has(item.scene_id)).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {speech&&<label>Recording transcript for captions (optional)<textarea name="transcript" maxLength={500} rows={2} disabled={busy} placeholder="Leave blank to use the approved script."/></label>}
        {cue.kind==='dialogue'&&<label><input type="checkbox" name="analysis" disabled={busy}/> Analyze mouth timing with local Rhubarb (approximate; review the result)</label>}
        <button disabled={busy}>Assign recording</button>
      </form>
    </details>
    {prompt&&<Popup title={'Audio prompt · '+cue.title} onClose={()=>setPrompt('')}>
      <textarea className="audio-prompt" aria-label="Audio prompt text" readOnly rows={9} value={prompt}/>
      <button type="button" className="primary" onClick={()=>void copyText(prompt).then(()=>setCopied('Copied.'),()=>setCopied('Select the text and copy it.'))}>Copy prompt</button>
      {copied&&<p role="status">{copied}</p>}
      <small className="muted">Use any recording tool, then upload the file on this cue. Nothing is sent from here.</small>
    </Popup>}
  </div>;
}
