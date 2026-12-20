import {useEffect,useRef,useState} from 'react';
import {Play} from 'lucide-react';
import {requestAudio} from '../api.ts';
import type {Production} from './use-production.ts';

const pauses=[[0,'Natural'],[250,'Short'],[500,'Medium'],[800,'Long']] as const;
const notes={historical:'This video uses an earlier version of this voice. You approved a newer one since. It keeps using this one.',archived:'This voice is archived. This video keeps using it.',revoked:'Permission to use this voice was revoked. Audio you approved keeps playing, and no new lines can be made with it.',missing:'This voice no longer exists. Choose another one.',unfinished:'This voice is not approved yet.'} as Record<string,string>;
const groups=[['clone','My cloned voices'],['premium','Premium voices'],['enhanced','Enhanced voices'],['standard','Standard voices']] as const;

/** The narrator's voice, pace and pauses, with a short sample to hear before any recording is made. It applies to the whole project. */
export function NarratorVoiceCard({production}:{production:Production}){
  const {sheet,base,busy,act,setError}=production;
  const cue=sheet?.audio.find(item=>item.kind==='narration');
  const [voice,setVoice]=useState(cue?.baseVoice??''),[pace,setPace]=useState(Math.round((cue?.delivery.pace??1)*100)),[pause,setPause]=useState(cue?.delivery.pause??0);
  const [sample,setSample]=useState(''),[hearing,setHearing]=useState(false),player=useRef<HTMLAudioElement>(null);
  // A saved change (or another tab) updates the card; unsaved edits stay until saved or reset.
  useEffect(()=>{if(cue){setVoice(cue.baseVoice);setPace(Math.round(cue.delivery.pace*100));setPause(cue.delivery.pause);}},[cue?.baseVoice,cue?.delivery.pace,cue?.delivery.pause]);
  useEffect(()=>()=>{if(sample)URL.revokeObjectURL(sample);},[sample]);
  if(!sheet||!cue)return null;
  const options=sheet.voiceOptions??[],english=cue.language==='English',cloned=voice.startsWith('clone:'),pinned=voice===cue.baseVoice?cue.baseClone:null;
  if(!english&&!options.length&&!cue.baseClone)return <section className="narrator-card" aria-label="Narrator voice"><h4>Default narrator voice</h4>
    <p className="muted">{cue.engine?`${cue.language} narration uses ${cue.engine} on this computer.`:`No local ${cue.language} voice is set up. Upload a recording for each narration cue.`}</p></section>;
  // The version a video already uses stays selected even when it is no longer offered for new videos.
  const offered=options.some(item=>item.id===voice),installed=offered||(cloned&&voice===cue.baseVoice);
  const changed=voice!==cue.baseVoice||pace!==Math.round(cue.delivery.pace*100)||pause!==cue.delivery.pause;
  const hear=async()=>{
    setHearing(true);setError('');
    try{const url=await requestAudio(base+'/voice-audition',{voice,pace:pace/100,pause});setSample(url);setTimeout(()=>void player.current?.play(),50);}
    catch(e){setError(e instanceof Error?e.message:'Could not make the sample.');}
    finally{setHearing(false);}
  };
  const save=async()=>{
    if(voice!==cue.baseVoice)await act('Saving narrator voice','/voice',{sequenceId:cue.id,voice});
    if(!cloned)await act('Saving narrator delivery','/voice-delivery',{sequenceId:cue.id,pace:pace/100,pause});
  };
  return <section className="narrator-card" aria-label="Narrator voice">
    <h4>Default narrator voice</h4>
    <small className="muted">Applies across the project unless a scene, shot or line has its own voice below.</small>
    <label>Voice<select value={voice} disabled={busy} onChange={event=>setVoice(event.target.value)}>
      {!offered&&<option value={voice}>{pinned?pinned.name+(pinned.state==='historical'?' (earlier version)':pinned.state==='ready'?'':` (${pinned.state})`):voice.startsWith('cmu_us_')?(english?'Default Flite voice (choose another if it is not installed)':'Choose a cloned voice'):'Saved voice (not currently available)'}</option>}
      {groups.map(([quality,name])=>{const list=options.filter(item=>item.quality===quality);return list.length?<optgroup key={quality} label={name}>{list.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</optgroup>:null;})}
      {options.some(item=>!item.quality)&&<optgroup label="Flite">{options.filter(item=>!item.quality).map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</optgroup>}
    </select></label>
    {!english&&<p className="muted cloned-note">{cue.language} in a cloned voice is experimental. Listen to each line closely before you approve it.</p>}
    {!options.some(item=>['clone','premium','enhanced'].includes(item.quality??''))&&options.some(item=>item.quality==='standard')&&<small className="muted">Only standard system voices are available. Add enhanced voices in your computer’s voice settings, then reload.</small>}
    {cloned?<>
      {pinned&&notes[pinned.state]&&<p className="muted cloned-note">{notes[pinned.state]}</p>}
      {pinned?.sampleId&&<audio controls preload="none" src={'/api/audio-production/library/'+pinned.sampleId+'/file'} aria-label="The recording this voice copies"/>}
      <small className="muted">A cloned voice speaks at its own pace. Every new line waits for you to approve it.</small>
    </>:<>
    <label>Pace<input type="range" min={60} max={140} step={5} value={pace} disabled={busy} onChange={event=>setPace(Number(event.target.value))}/><output>{pace}%</output></label>
    <label>Pause after sentences<select value={pause} disabled={busy} onChange={event=>setPause(Number(event.target.value))}>{pauses.map(([ms,name])=><option key={ms} value={ms}>{name}</option>)}</select></label></>}
    <div className="audio-cue-actions">
      {!cloned&&<button type="button" disabled={busy||hearing||!installed} onClick={()=>void hear()}><Play size={15} aria-hidden="true"/> {hearing?'Making sample…':'Hear a sample'}</button>}
      <button type="button" className="primary" disabled={busy||!changed||!installed} onClick={()=>void save()}>Save narrator voice</button>
      <button type="button" disabled={busy||!changed} onClick={()=>{setVoice(cue.baseVoice);setPace(Math.round(cue.delivery.pace*100));setPause(cue.delivery.pause);}}>Discard</button>
    </div>
    {sample&&<audio ref={player} controls src={sample} aria-label="Narrator voice sample"/>}
    <small className="muted">Changing the voice, pace or pauses does not touch recordings already made. They keep playing until you make a new take and approve it.</small>
  </section>;
}
