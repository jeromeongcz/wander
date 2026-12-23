import {useState} from 'react';
import {UserRound} from 'lucide-react';
import type {Production} from './use-production.ts';
import type {VoiceProfile} from '../../shared/audio-prompt.ts';

const toLines=(items:VoiceProfile['pronunciations'])=>items.map(item=>item.word+' = '+item.say).join('\n');
const fromLines=(text:string)=>text.split('\n').map(line=>line.trim()).filter(Boolean).map(line=>{const at=line.indexOf('=');return {word:(at<0?line:line.slice(0,at)).trim(),say:(at<0?'':line.slice(at+1)).trim()};});

function ProfileForm({production,profile,cueId}:{production:Production;profile:VoiceProfile;cueId:string}){
  const {busy,act}=production;
  const [description,setDescription]=useState(profile.description),[style,setStyle]=useState(profile.style),[emotion,setEmotion]=useState(profile.emotion),[words,setWords]=useState(toLines(profile.pronunciations));
  const changed=description!==profile.description||style!==profile.style||emotion!==profile.emotion||words.trim()!==toLines(profile.pronunciations);
  return <section className="voice-profile" aria-label={'Voice profile '+profile.name}>
    <strong>{profile.id} — {profile.name}</strong>
    <label>Voice description<textarea rows={2} maxLength={300} value={description} disabled={busy} onChange={event=>setDescription(event.target.value)} placeholder="For example: warm, steady adult voice"/></label>
    <label>Speaking style<input maxLength={120} value={style} disabled={busy} onChange={event=>setStyle(event.target.value)} placeholder="For example: restrained storytelling"/></label>
    <label>Default emotion<input maxLength={80} value={emotion} disabled={busy} onChange={event=>setEmotion(event.target.value)} placeholder="For example: calm curiosity"/></label>
    <label>Pronunciations (one per line: word = how to say it)<textarea rows={2} value={words} disabled={busy} onChange={event=>setWords(event.target.value)}/></label>
    <div className="audio-cue-actions">
      <button type="button" className="primary" disabled={busy||!changed} onClick={()=>void act('Saving voice profile','/voice-profile',{sequenceId:cueId,description,style,emotion,pronunciations:fromLines(words)})}>Save profile</button>
      <button type="button" disabled={busy||!changed} onClick={()=>{setDescription(profile.description);setStyle(profile.style);setEmotion(profile.emotion);setWords(toLines(profile.pronunciations));}}>Discard</button>
    </div>
  </section>;
}

/** One profile for each speaker: the same description is used in every prompt, so a voice stays recognisable. It does not guarantee an outside tool returns the identical voice. */
export function VoiceProfilesCard({production}:{production:Production}){
  const plan=production.sheet?.audioPlan;
  if(!plan?.profiles.length)return null;
  const cues=plan.scenes.flatMap(scene=>scene.shots.flatMap(shot=>shot.cues));
  return <details className="audio-group voice-profiles"><summary><i className="audio-group-icon" aria-hidden="true"><UserRound size={17}/></i><strong>Voice profiles</strong><span>{plan.profiles.map(item=>item.id).join(' · ')}</span></summary>
    <div className="form">
      {plan.profiles.map(profile=>{const cue=cues.find(item=>item.identity===profile.identity);
        return cue?<ProfileForm key={profile.identity+JSON.stringify([profile.description,profile.style,profile.emotion,profile.pronunciations])} production={production} profile={profile} cueId={cue.id}/>:null;})}
      <small className="muted">Used in every audio prompt so each speaker keeps one description. Pace and pauses are set in the narrator card. An outside tool may still return a different voice, so check each recording.</small>
    </div>
  </details>;
}
