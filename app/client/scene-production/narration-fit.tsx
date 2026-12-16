import {useEffect,useRef,useState} from 'react';
import {Pause,Play,Scissors} from 'lucide-react';
import {media} from './production-types.ts';
import type {Production} from './use-production.ts';
import type {Cue} from './audio-cue-card.tsx';
import {Popup} from '../popup.tsx';
import {request} from '../api.ts';

type Measured={duration:number;slot:number;speechStart:number;speechEnd:number};
const PAD=.08,clamp=(value:number,low:number,high:number)=>Math.min(high,Math.max(low,value));
const round=(value:number)=>Math.round(value*100)/100;

function FitEditor({production,cue,close}:{production:Production;cue:Cue;close:()=>void}){
  const {project,busy,act,setError}=production;
  const [measured,setMeasured]=useState<Measured|null>(null),[failed,setFailed]=useState('');
  const [start,setStart]=useState(0),[end,setEnd]=useState(0),[speed,setSpeed]=useState(1),[playing,setPlaying]=useState(false);
  const player=useRef<HTMLAudioElement>(null);
  useEffect(()=>{let live=true;
    void request<Measured>('/projects/'+project.id+'/sequences/audio-fit',{sequenceId:cue.id,measure:true}).then(found=>{if(!live)return;
      setMeasured(found);setStart(cue.fit?.trimStart??0);setEnd(cue.fit?.trimEnd??found.duration);setSpeed(cue.fit?.speed??1);
    },e=>{if(live)setFailed(e instanceof Error?e.message:'The recording could not be read.');});
    return()=>{live=false;};
  },[project.id,cue.id]);
  // The preview plays the original recording between the two marks, at the chosen speed and the same pitch.
  useEffect(()=>{if(!playing)return;let frame=0;
    const watch=()=>{const audio=player.current;if(audio&&audio.currentTime>=end){audio.pause();setPlaying(false);return;}frame=requestAnimationFrame(watch);};
    frame=requestAnimationFrame(watch);return()=>cancelAnimationFrame(frame);
  },[playing,end]);
  if(failed)return <p role="alert" className="error">{failed}</p>;
  if(!measured)return <p role="status" className="muted">Listening to the recording…</p>;
  const length=(end-start)/speed,over=length-measured.slot;
  const cutting=start>measured.speechStart+.02||end<measured.speechEnd-.02;
  const play=()=>{const audio=player.current;if(!audio)return;
    if(playing){audio.pause();setPlaying(false);return;}
    audio.currentTime=start;audio.playbackRate=speed;audio.preservesPitch=true;
    void audio.play().then(()=>setPlaying(true),()=>setError('This browser could not play the recording.'));};
  const apply=async(body:object,label:string)=>{player.current?.pause();setPlaying(false);await act(label,'/audio-fit',{sequenceId:cue.id,...body});close();};
  return <div className="fit-editor">
    <audio ref={player} preload="auto" src={media(cue.fit?.original??cue.assetId!)} onEnded={()=>setPlaying(false)}/>
    <p className="fit-length" data-over={over>1/24||undefined}><strong>{length.toFixed(1)}s</strong> <span>for a {measured.slot.toFixed(1)}s shot · {over>1/24?`${over.toFixed(1)}s too long`:'fits'}</span></p>
    <label>Start <output>{start.toFixed(2)}s</output>
      <input type="range" aria-label="Start" min={0} max={round(measured.duration)} step={.01} value={start} onChange={e=>setStart(clamp(Number(e.target.value),0,end-.2))}/></label>
    <label>End <output>{end.toFixed(2)}s</output>
      <input type="range" aria-label="End" min={0} max={round(measured.duration)} step={.01} value={end} onChange={e=>setEnd(clamp(Number(e.target.value),start+.2,measured.duration))}/></label>
    <label>Speed <output>{speed.toFixed(2)}x</output>
      <input type="range" aria-label="Speed" min={.9} max={1.3} step={.01} value={speed} onChange={e=>{const next=Number(e.target.value);setSpeed(next);if(player.current)player.current.playbackRate=next;}}/></label>
    {cutting&&<p role="status" className="warn-text">This cuts into the voice. Listen before you use it.</p>}
    <div className="audio-cue-actions">
      <button type="button" onClick={play}>{playing?<Pause size={15} aria-hidden="true"/>:<Play size={15} aria-hidden="true"/>} {playing?'Stop':'Listen'}</button>
      <button type="button" onClick={()=>{setStart(Math.max(0,round(measured.speechStart-PAD)));setEnd(Math.min(measured.duration,round(measured.speechEnd+PAD)));}}><Scissors size={15} aria-hidden="true"/> Cut the dead air</button>
      <button type="button" className="primary" disabled={busy} onClick={()=>void apply({trimStart:start,trimEnd:end,speed},'Saving trim and speed')}>Use this</button>
      {cue.fit&&<button type="button" disabled={busy} onClick={()=>void apply({reset:true},'Restoring the original recording')}>Back to original</button>}
    </div>
    <small className="muted">The original recording is kept, so you can always go back.</small>
  </div>;
}

/** The "Trim and speed" button of one spoken line, with its popup. */
export function LineFit({production,cue}:{production:Production;cue:Cue}){
  const [open,setOpen]=useState(false);
  return <>
    <button type="button" disabled={production.busy} onClick={()=>setOpen(true)}><Scissors size={15} aria-hidden="true"/> Trim and speed</button>
    {open&&<Popup title="Trim and speed" className="fit-popup" onClose={()=>setOpen(false)}><FitEditor production={production} cue={cue} close={()=>setOpen(false)}/></Popup>}
  </>;
}

/** What has been done to a line's recording, in a few words. */
export const fitWords=(fit:NonNullable<Cue['fit']>)=>[fit.trimStart>.01||fit.trimEnd<fit.originalDuration-.01?'Trimmed':'',fit.speed!==1?`${fit.speed.toFixed(2)}x`:''].filter(Boolean).join(' · ');

/** Trim and speed for every recorded line of one scene at once. */
export function SceneFit({production,sceneId,number}:{production:Production;sceneId:string;number:number}){
  const {busy,act}=production;
  const [speed,setSpeed]=useState(1);
  return <details className="scene-fit" role="group" aria-label={`All lines in scene ${number}`}>
    <summary><Scissors size={15} aria-hidden="true"/> Trim and speed all lines in this scene</summary>
    <div className="fit-editor">
      <div className="audio-cue-actions"><button type="button" disabled={busy} onClick={()=>void act('Cutting dead air','/audio-fit',{sceneId,silence:true})}>Cut the dead air from every line</button></div>
      <label>Speed <output>{speed.toFixed(2)}x</output>
        <input type="range" aria-label={`Speed for scene ${number}`} min={.9} max={1.3} step={.01} value={speed} onChange={e=>setSpeed(Number(e.target.value))}/></label>
      <div className="audio-cue-actions"><button type="button" disabled={busy} onClick={()=>void act('Setting narration speed','/audio-fit',{sceneId,speed})}>Set speed</button></div>
    </div>
  </details>;
}
