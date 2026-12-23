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
    {sheet.teller&&<div role="status" className="message"><p>The narration says “I” as {sheet.teller.name}, but it is spoken by {sheet.teller.now}.</p>
      <button type="button" disabled={busy} onClick={()=>void act('Saving narrator voice','/voice',{sequenceId:cue.id,voice:sheet.teller!.voice})}>Use {sheet.teller.name}’s voice</button></div>}
    {sheet.sharedVoices?.map(s=><div role="status" className="message" key={s.name}><p>{s.name} and {s.with} have the same voice.</p>
      <button type="button" disabled={busy} onClick={()=>void act('Saving voice','/voice',{sequenceId:s.sequenceId,voice:s.voice})}>Give {s.name} {s.label}</button></div>)}
    <h4>Narrator pace and pauses</h4>
    {!installed&&<p className="muted cloned-note">The narrator’s saved voice is not available. Choose another in the voice cards below.</p>}
    {!english&&cloned&&<p className="muted cloned-note">{cue.language} in a cloned voice is experimental. Listen to each line closely before you approve it.</p>}
    {cloned?<>
      {pinned&&notes[pinned.state]&&<p className="muted cloned-note">{notes[pinned.state]}</p>}
      {pinned?.sampleId&&<audio controls preload="none" src={'/api/audio-production/library/'+pinned.sampleId+'/file'} aria-label="The recording this voice copies"/>}
      <small className="muted">A cloned voice speaks at its own pace. Every new line waits for you to approve it.</small>
    </>:<div className="narrator-delivery">
    <label>Pace · {pace}%<input type="range" min={60} max={140} step={5} value={pace} disabled={busy} onChange={event=>setPace(Number(event.target.value))}/></label>
    <label>Pause after sentences<select value={pause} disabled={busy} onChange={event=>setPause(Number(event.target.value))}>{pauses.map(([ms,name])=><option key={ms} value={ms}>{name}</option>)}</select></label></div>}
    <div className="audio-cue-actions">
      {!cloned&&<button type="button" disabled={busy||hearing||!installed} onClick={()=>void hear()}><Play size={15} aria-hidden="true"/> {hearing?'Making sample…':'Hear a sample'}</button>}
      <button type="button" className="primary" disabled={busy||!changed||!installed} onClick={()=>void save()}>Save</button>
      <button type="button" disabled={busy||!changed} onClick={()=>{setVoice(cue.baseVoice);setPace(Math.round(cue.delivery.pace*100));setPause(cue.delivery.pause);}}>Discard</button>
    </div>
    {sample&&<audio ref={player} controls src={sample} aria-label="Narrator voice sample"/>}
    <small className="muted">Recordings already made keep playing until you approve a new take.</small>
  </section>;
}
