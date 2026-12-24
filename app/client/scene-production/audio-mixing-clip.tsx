import {flushSync} from 'react-dom';
import {isStale,setLevel,wakeAudio} from '../audio-level.ts';
import {useEffect,useRef,useState} from 'react';
import {Pause,Play} from 'lucide-react';
import {request} from '../api.ts';
import {Progress} from '../progress.tsx';
import {cueEnvelopeGain} from '../../shared/cue-envelope.ts';
import {MIN_PLACEMENT,parseTime,placementProblems,scopeSeconds,timeText,type Placement,type PlacementScope,type PlanShot} from '../../shared/audio-placements.ts';
import type {MixAsset} from './audio-mixing-picker.tsx';

export type ClipDraft=Omit<Placement,'id'>&{id?:string;revision?:number};
type SceneChoice={id:string;name:string;shots:(PlanShot&{title:string})[]};
const cents=(n:number)=>Math.round(n*100)/100,W=600,H=96;

/** A time that can be typed exactly. It is applied when it is a real time; otherwise it goes back to the last one. */
function TimeInput({label,value,onChange}:{label:string;value:number;onChange:(seconds:number)=>void}){
  const [text,setText]=useState<string|null>(null);
  const finish=()=>{const next=text===null?null:parseTime(text);if(next!==null)onChange(next);setText(null);};
  return <label>{label}<input type="text" inputMode="decimal" aria-label={label} value={text??timeText(value)} onFocus={e=>e.target.select()} onChange={e=>setText(e.target.value)} onBlur={finish} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();finish();}}}/></label>;
}

/** Choose which part of an MP3 plays, where, how loud and how it fades. Nothing is saved until Apply. */
export function ClipSelection({asset,initial,scenes,shots,busy,error,onApply,onCancel,onChange}:{asset:MixAsset;initial:ClipDraft;scenes:SceneChoice[];shots:PlanShot[];busy:boolean;error:string;onApply:(draft:ClipDraft)=>Promise<unknown>;onCancel:()=>void;onChange:(draft:ClipDraft)=>void}){
  const [draft,setDraft]=useState(initial),[peaks,setPeaks]=useState<number[]|null>(null),[waveError,setWaveError]=useState(''),[playing,setPlaying]=useState(false),[at,setAt]=useState<number|null>(null),[refused,setRefused]=useState(false),[take,setTake]=useState(0);
  const audio=useRef<HTMLAudioElement>(null),wave=useRef<HTMLDivElement>(null),drag=useRef<{kind:'start'|'end'|'move';from:number;start:number;end:number}|null>(null),now=useRef(draft);now.current=draft;
  const {duration}=asset,set=(part:Partial<ClipDraft>)=>{setRefused(false);setDraft(d=>({...d,...part}));};
  useEffect(()=>{let live=true;request<{peaks:number[]}>('/audio-production/library/'+asset.id+'/peaks').then(x=>{if(live)setPeaks(x.peaks);}).catch(()=>{if(live)setWaveError('The waveform could not be drawn. The times below still work.');});return()=>{live=false;};},[asset.id]);
  // The same level and fades the video will use, applied while the selection plays here.
  useEffect(()=>{
    if(!playing)return;let frame=0;
    const tick=()=>{const el=audio.current,d=now.current;if(!el)return;
      if(el.currentTime>=d.sourceEnd-.01||el.currentTime<d.sourceStart-.3){el.pause();setPlaying(false);setAt(null);return;}
      setLevel(el,d.gain*cueEnvelopeGain({start:d.sourceStart,end:d.sourceEnd,fadeIn:d.fadeIn,fadeOut:d.fadeOut},el.currentTime));setAt(el.currentTime);frame=requestAnimationFrame(tick);};
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[playing]);
  const play=()=>{let el=audio.current;if(!el)return;if(playing){el.pause();setPlaying(false);setAt(null);return;}
    wakeAudio();if(isStale(el)){flushSync(()=>setTake(n=>n+1));el=audio.current!;}setLevel(el,draft.fadeIn>0?0:draft.gain);el.currentTime=draft.sourceStart;void el.play().then(()=>setPlaying(true),()=>setWaveError('This browser could not play the audio.'));};
  const bound=(start:number,end:number)=>({sourceStart:cents(Math.max(0,Math.min(start,end-MIN_PLACEMENT))),sourceEnd:end>=duration-.005?duration:cents(end)});
  const setStart=(v:number)=>set(bound(Math.min(v,draft.sourceEnd-MIN_PLACEMENT),draft.sourceEnd)),setEnd=(v:number)=>set(bound(draft.sourceStart,Math.max(draft.sourceStart+MIN_PLACEMENT,Math.min(duration,v))));
  const time=(e:React.PointerEvent)=>{const r=wave.current!.getBoundingClientRect();return Math.max(0,Math.min(duration,(e.clientX-r.left)/r.width*duration));};
  const grab=(kind:'start'|'end'|'move')=>(e:React.PointerEvent)=>{e.preventDefault();e.stopPropagation();(e.currentTarget as HTMLElement).focus({preventScroll:true});wave.current!.setPointerCapture(e.pointerId);drag.current={kind,from:time(e),start:draft.sourceStart,end:draft.sourceEnd};};
  const move=(e:React.PointerEvent)=>{const d=drag.current;if(!d)return;const v=time(e);
    if(d.kind==='start')setStart(v);else if(d.kind==='end')setEnd(v);
    else{const length=d.end-d.start,start=Math.max(0,Math.min(duration-length,d.start+v-d.from));set(bound(start,start+length));}};
  const keys=(kind:'start'|'end')=>(e:React.KeyboardEvent)=>{const step=(e.shiftKey?1:.1)*({ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key]??0);if(!step)return;e.preventDefault();if(kind==='start')setStart(draft.sourceStart+step);else setEnd(draft.sourceEnd+step);};
  const length=draft.sourceEnd-draft.sourceStart,room=scopeSeconds(shots,draft),problems=placementProblems({...draft,id:draft.id??'new'},shots,duration),long=room!==null&&draft.start<room-MIN_PLACEMENT&&draft.start+length>room+1e-3,fades=draft.fadeIn+draft.fadeOut>length+1e-3;
  const scene=scenes.find(s=>s.id===draft.sceneId)??scenes.find(s=>s.shots.some(q=>q.id===draft.shotId))??scenes[0];
  const scope=(next:PlacementScope)=>set({scope:next,sceneId:next==='all'?null:scene?.id??null,shotId:next==='shot'?(scene?.shots.some(q=>q.id===draft.shotId)?draft.shotId:scene?.shots[0]?.id??null):null});
  const x=(t:number)=>100*t/duration+'%';
  return <div className="mix-clip">
    <div className="line"><strong>{asset.name}</strong><button type="button" onClick={()=>onChange(draft)}>Change audio</button></div>
    <audio key={take} ref={audio} preload="auto" src={'/api/assets/'+encodeURIComponent(asset.id)} aria-label="Selected audio" onPause={()=>setPlaying(false)} onEnded={()=>{setPlaying(false);setAt(null);}}/>
    <div className="mix-wave" ref={wave} onPointerMove={move} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}>
      {!peaks&&!waveError&&<Progress label="Drawing the waveform"/>}
      {peaks&&<svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={'Waveform of '+asset.name}><path d={peaks.map((p,i)=>`M${(i*W/peaks.length).toFixed(2)} ${(H/2-Math.max(.8,p*H*.46)).toFixed(1)}V${(H/2+Math.max(.8,p*H*.46)).toFixed(1)}`).join('')}/></svg>}
      <div className="mix-selection" style={{left:x(draft.sourceStart),width:x(length)}} onPointerDown={grab('move')} title="Drag to move the selection"/>
      {(['start','end'] as const).map(kind=>{const v=kind==='start'?draft.sourceStart:draft.sourceEnd;return <div key={kind} className={'mix-handle is-'+kind} role="slider" tabIndex={0} aria-label={'Selection '+kind} aria-valuemin={0} aria-valuemax={Math.round(duration*100)/100} aria-valuenow={Math.round(v*100)/100} aria-valuetext={timeText(v)} style={{left:x(v)}} onPointerDown={grab(kind)} onKeyDown={keys(kind)}/>;})}
      {at!==null&&<span className="mix-playhead" aria-hidden="true" style={{left:x(at)}}/>}
    </div>
    <div className="mix-scale" aria-hidden="true"><span>0:00</span><span>{timeText(duration/2)}</span><span>{timeText(duration)}</span></div>
    {waveError&&<p role="status" className="muted">{waveError}</p>}
    <div className="mix-fields">
      <TimeInput label="From" value={draft.sourceStart} onChange={setStart}/><TimeInput label="To" value={draft.sourceEnd} onChange={setEnd}/>
      <p className="mix-length"><small>Selected</small><strong>{timeText(length)}</strong></p>
      <button type="button" className="primary" onClick={play}>{playing?<Pause size={15} aria-hidden="true"/>:<Play size={15} aria-hidden="true"/>} {playing?'Stop':'Play selection'}</button>
    </div>
    <fieldset className="mix-fields"><legend>Where it plays</legend>
      <label>Over<select value={draft.scope} onChange={e=>scope(e.target.value as PlacementScope)}><option value="all">All scenes</option><option value="scene">One scene</option><option value="shot">One shot</option></select></label>
      {draft.scope!=='all'&&<label>Scene<select value={scene?.id??''} onChange={e=>{const next=scenes.find(s=>s.id===e.target.value);set({sceneId:e.target.value,shotId:draft.scope==='shot'?next?.shots[0]?.id??null:null});}}>{scenes.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
      {draft.scope==='shot'&&<label>Shot<select value={draft.shotId??''} onChange={e=>set({shotId:e.target.value})}>{!scene?.shots.some(q=>q.id===draft.shotId)&&<option value={draft.shotId??''}>Missing shot</option>}{scene?.shots.map((q,i)=><option key={q.id} value={q.id}>Shot {i+1} · {q.title} ({q.seconds}s)</option>)}</select></label>}
      <TimeInput label="Starts at" value={draft.start} onChange={start=>set({start:cents(start)})}/>
      <small className="muted mix-wide">{room===null?'This place is no longer in the plan.':`${draft.scope==='all'?'The video':draft.scope==='scene'?'The scene':'The shot'} is ${timeText(room)} long. This plays from ${timeText(draft.start)} to ${timeText(draft.start+length)}.`}</small>
    </fieldset>
    <fieldset className="mix-fields"><legend>Level and fades</legend>
      <label className="mix-wide">Volume {Math.round(draft.gain*100)}%<input type="range" aria-label="Volume" min={0} max={100} step={1} value={Math.round(draft.gain*100)} onChange={e=>set({gain:Number(e.target.value)/100})}/></label>
      <label>Fade in (s)<input type="number" min={0} max={cents(length)} step={.1} value={draft.fadeIn} onChange={e=>set({fadeIn:Math.max(0,Number(e.target.value))})}/></label>
      <label>Fade out (s)<input type="number" min={0} max={cents(length)} step={.1} value={draft.fadeOut} onChange={e=>set({fadeOut:Math.max(0,Number(e.target.value))})}/></label>
    </fieldset>
    {problems.length>0&&<div className="mix-problems" role="alert">{problems.map(text=><p key={text} className="warn-text">{text}</p>)}
      <div className="audio-cue-actions">{long&&<button type="button" onClick={()=>{const end=draft.sourceStart+room!-draft.start;set({sourceEnd:Math.floor(end*1000)/1000});}}>Shorten to fit</button>}
        {fades&&<button type="button" onClick={()=>{const k=length/(draft.fadeIn+draft.fadeOut);set({fadeIn:Math.floor(draft.fadeIn*k*100)/100,fadeOut:Math.floor(draft.fadeOut*k*100)/100});}}>Shorten the fades</button>}</div></div>}
    {refused&&error&&<p role="alert" className="error">{error}</p>}
    <div className="mix-actions"><button type="button" onClick={onCancel}>Cancel</button><button type="button" className="primary" disabled={busy||problems.length>0} onClick={()=>{audio.current?.pause();void onApply(draft).then(ok=>{if(!ok)setRefused(true);});}}>Apply</button></div>
  </div>;
}
