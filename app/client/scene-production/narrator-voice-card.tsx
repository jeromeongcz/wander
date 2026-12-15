import {useEffect,useRef,useState} from 'react';
import {Play} from 'lucide-react';
import {requestAudio} from '../api.ts';
import type {Production} from './use-production.ts';

const pauses=[[0,'Natural'],[250,'Short'],[500,'Medium'],[800,'Long']] as const;
const groups=[['premium','Premium voices'],['enhanced','Enhanced voices'],['standard','Standard voices']] as const;

/** The narrator's voice, pace and pauses, with a short sample to hear before any recording is made. It applies to the whole project. */
export function NarratorVoiceCard({production}:{production:Production}){
  const {sheet,base,busy,act,setError}=production;
  const cue=sheet?.audio.find(item=>item.kind==='narration');
  const [voice,setVoice]=useState(cue?.voice??''),[pace,setPace]=useState(Math.round((cue?.delivery.pace??1)*100)),[pause,setPause]=useState(cue?.delivery.pause??0);
  const [sample,setSample]=useState(''),[hearing,setHearing]=useState(false),player=useRef<HTMLAudioElement>(null);
  // A saved change (or another tab) updates the card; unsaved edits stay until saved or reset.
  useEffect(()=>{if(cue){setVoice(cue.voice);setPace(Math.round(cue.delivery.pace*100));setPause(cue.delivery.pause);}},[cue?.voice,cue?.delivery.pace,cue?.delivery.pause]);
  useEffect(()=>()=>{if(sample)URL.revokeObjectURL(sample);},[sample]);
  if(!sheet||!cue)return null;
  if(cue.language!=='English')return <section className="narrator-card" aria-label="Narrator voice"><h4>Narrator voice</h4>
    <p className="muted">{cue.engine?`${cue.language} narration uses ${cue.engine} on this computer.`:`No local ${cue.language} voice is set up. Upload a recording for each narration cue.`}</p></section>;
  const options=sheet.voiceOptions??[],installed=options.some(item=>item.id===voice);
  const changed=voice!==cue.voice||pace!==Math.round(cue.delivery.pace*100)||pause!==cue.delivery.pause;
  const hear=async()=>{
    setHearing(true);setError('');
    try{const url=await requestAudio(base+'/voice-audition',{voice,pace:pace/100,pause});setSample(url);setTimeout(()=>void player.current?.play(),50);}
    catch(e){setError(e instanceof Error?e.message:'Could not make the sample.');}
    finally{setHearing(false);}
  };
  const save=async()=>{
    if(voice!==cue.voice)await act('Saving narrator voice','/voice',{sequenceId:cue.id,voice});
    await act('Saving narrator delivery','/voice-delivery',{sequenceId:cue.id,pace:pace/100,pause});
  };
  return <section className="narrator-card" aria-label="Narrator voice">
    <h4>Narrator voice</h4>
    <label>Voice<select value={voice} disabled={busy} onChange={event=>setVoice(event.target.value)}>
      {!installed&&<option value={voice}>{voice.startsWith('cmu_us_')?'Default Flite voice (choose another if it is not installed)':'Saved voice (not currently available)'}</option>}
      {groups.map(([quality,name])=>{const list=options.filter(item=>item.quality===quality);return list.length?<optgroup key={quality} label={name}>{list.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</optgroup>:null;})}
      {options.some(item=>!item.quality)&&<optgroup label="Flite">{options.filter(item=>!item.quality).map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</optgroup>}
    </select></label>
    {!options.some(item=>item.quality==='premium'||item.quality==='enhanced')&&options.some(item=>item.quality)&&<small className="muted">Only standard voices are installed. Enhanced and Premium voices sound more natural; add them in macOS System Settings, then reload.</small>}
    <label>Pace<input type="range" min={60} max={140} step={5} value={pace} disabled={busy} onChange={event=>setPace(Number(event.target.value))}/><output>{pace}%</output></label>
    <label>Pause after sentences<select value={pause} disabled={busy} onChange={event=>setPause(Number(event.target.value))}>{pauses.map(([ms,name])=><option key={ms} value={ms}>{name}</option>)}</select></label>
    <div className="audio-cue-actions">
      <button type="button" disabled={busy||hearing||!installed} onClick={()=>void hear()}><Play size={15} aria-hidden="true"/> {hearing?'Making sample…':'Hear a sample'}</button>
      <button type="button" className="primary" disabled={busy||!changed||!installed} onClick={()=>void save()}>Save narrator voice</button>
      <button type="button" disabled={busy||!changed} onClick={()=>{setVoice(cue.voice);setPace(Math.round(cue.delivery.pace*100));setPause(cue.delivery.pause);}}>Discard</button>
    </div>
    {sample&&<audio ref={player} controls src={sample} aria-label="Narrator voice sample"/>}
    <small className="muted">Changing the voice, pace or pauses does not touch recordings already made. They stay in each cue's history, and you can keep one on purpose.</small>
  </section>;
}
