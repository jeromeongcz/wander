import {flushSync} from 'react-dom';
import {useEffect,useRef,useState} from 'react';
import {Pause,Play} from 'lucide-react';
import {isStale,setLevel,wakeAudio} from './audio-level.ts';
import {request} from './api.ts';
import {Progress} from './progress.tsx';
import {MIN_PLACEMENT,parseTime,timeText} from '../shared/audio-placements.ts';
import './scene-production/audio-mixing.css';

const cents=(n:number)=>Math.round(n*100)/100,W=600,H=96;

/** A time that can be typed exactly. It is applied when it is a real time; otherwise it goes back to the last one. */
export function TimeInput({label,value,onChange}:{label:string;value:number;onChange:(seconds:number)=>void}){
  const [text,setText]=useState<string|null>(null);
  const finish=()=>{const next=text===null?null:parseTime(text);if(next!==null)onChange(next);setText(null);};
  return <label>{label}<input type="text" inputMode="decimal" aria-label={label} value={text??timeText(value)} onFocus={e=>e.target.select()} onChange={e=>setText(e.target.value)} onBlur={finish} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();finish();}}}/></label>;
}

/** Choose a part of a sound on its waveform, by dragging, with the keys or by typing the times, and hear it. `level` is how loud each moment plays here. */
export function SoundSelection({asset,start,end,onSelect,silent,level=()=>1}:{asset:{id:string;name:string;duration:number};start:number;end:number;onSelect:(start:number,end:number)=>void;/** Stops the sound, while the choice is being saved. */silent:boolean;level?:(seconds:number)=>number}){
  const [peaks,setPeaks]=useState<number[]|null>(null),[waveError,setWaveError]=useState(''),[playing,setPlaying]=useState(false),[at,setAt]=useState<number|null>(null),[take,setTake]=useState(0);
  const audio=useRef<HTMLAudioElement>(null),wave=useRef<HTMLDivElement>(null),drag=useRef<{kind:'start'|'end'|'move';from:number;start:number;end:number}|null>(null),now=useRef({start,end,level});now.current={start,end,level};
  const {duration}=asset;
  useEffect(()=>{let live=true;request<{peaks:number[]}>('/audio-production/library/'+asset.id+'/peaks').then(x=>{if(live)setPeaks(x.peaks);}).catch(()=>{if(live)setWaveError('The waveform could not be drawn. The times below still work.');});return()=>{live=false;};},[asset.id]);
  // The same level and fades the video will use, applied while the selection plays here.
  useEffect(()=>{
    if(!playing)return;let frame=0;
    const tick=()=>{const el=audio.current,d=now.current;if(!el)return;
      if(el.currentTime>=d.end-.01||el.currentTime<d.start-.3){el.pause();setPlaying(false);setAt(null);return;}
      setLevel(el,d.level(el.currentTime));setAt(el.currentTime);frame=requestAnimationFrame(tick);};
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[playing]);
  useEffect(()=>{if(silent)audio.current?.pause();},[silent]);
  const play=()=>{let el=audio.current;if(!el)return;if(playing){el.pause();setPlaying(false);setAt(null);return;}
    wakeAudio();if(isStale(el)){flushSync(()=>setTake(n=>n+1));el=audio.current!;}setLevel(el,level(start));el.currentTime=start;void el.play().then(()=>setPlaying(true),()=>setWaveError('This browser could not play the audio.'));};
  const bound=(from:number,to:number)=>onSelect(cents(Math.max(0,Math.min(from,to-MIN_PLACEMENT))),to>=duration-.005?duration:cents(to));
  const setStart=(v:number)=>bound(Math.min(v,end-MIN_PLACEMENT),end),setEnd=(v:number)=>bound(start,Math.max(start+MIN_PLACEMENT,Math.min(duration,v)));
  const time=(e:React.PointerEvent)=>{const r=wave.current!.getBoundingClientRect();return Math.max(0,Math.min(duration,(e.clientX-r.left)/r.width*duration));};
  const grab=(kind:'start'|'end'|'move')=>(e:React.PointerEvent)=>{e.preventDefault();e.stopPropagation();(e.currentTarget as HTMLElement).focus({preventScroll:true});wave.current!.setPointerCapture(e.pointerId);drag.current={kind,from:time(e),start,end};};
  const move=(e:React.PointerEvent)=>{const d=drag.current;if(!d)return;const v=time(e);
    if(d.kind==='start')setStart(v);else if(d.kind==='end')setEnd(v);
    else{const length=d.end-d.start,from=Math.max(0,Math.min(duration-length,d.start+v-d.from));bound(from,from+length);}};
  const keys=(kind:'start'|'end')=>(e:React.KeyboardEvent)=>{const step=(e.shiftKey?1:.1)*({ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key]??0);if(!step)return;e.preventDefault();if(kind==='start')setStart(start+step);else setEnd(end+step);};
  const x=(t:number)=>100*t/duration+'%';
  return <>
    <audio key={take} ref={audio} preload="auto" src={'/api/assets/'+encodeURIComponent(asset.id)} aria-label="Selected audio" onPause={()=>setPlaying(false)} onEnded={()=>{setPlaying(false);setAt(null);}}/>
    <div className="mix-wave" ref={wave} onPointerMove={move} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}>
      {!peaks&&!waveError&&<Progress label="Drawing the waveform"/>}
      {peaks&&<svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={'Waveform of '+asset.name}><path d={peaks.map((p,i)=>`M${(i*W/peaks.length).toFixed(2)} ${(H/2-Math.max(.8,p*H*.46)).toFixed(1)}V${(H/2+Math.max(.8,p*H*.46)).toFixed(1)}`).join('')}/></svg>}
      <div className="mix-selection" style={{left:x(start),width:x(end-start)}} onPointerDown={grab('move')} title="Drag to move the selection"/>
      {(['start','end'] as const).map(kind=>{const v=kind==='start'?start:end;return <div key={kind} className={'mix-handle is-'+kind} role="slider" tabIndex={0} aria-label={'Selection '+kind} aria-valuemin={0} aria-valuemax={cents(duration)} aria-valuenow={cents(v)} aria-valuetext={timeText(v)} style={{left:x(v)}} onPointerDown={grab(kind)} onKeyDown={keys(kind)}/>;})}
      {at!==null&&<span className="mix-playhead" aria-hidden="true" style={{left:x(at)}}/>}
    </div>
    <div className="mix-scale" aria-hidden="true"><span>0:00</span><span>{timeText(duration/2)}</span><span>{timeText(duration)}</span></div>
    {waveError&&<p role="status" className="muted">{waveError}</p>}
    <div className="mix-fields">
      <TimeInput label="From" value={start} onChange={setStart}/><TimeInput label="To" value={end} onChange={setEnd}/>
      <p className="mix-length"><small>Selected</small><strong>{timeText(end-start)}</strong></p>
      <button type="button" className="primary" onClick={play}>{playing?<Pause size={15} aria-hidden="true"/>:<Play size={15} aria-hidden="true"/>} {playing?'Stop':'Play selection'}</button>
    </div>
  </>;
}
