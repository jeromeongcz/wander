import type {ReactNode} from 'react';
import {useEffect,useRef,useState} from 'react';
import {Play,Pause,Volume2,VolumeX,Maximize,Download} from 'lucide-react';
import {Popup} from './popup.tsx';
import type {OpeningVideo} from './api.ts';

const candidateUrl=(project:string,id:string)=>`/api/projects/${encodeURIComponent(project)}/media-candidates/${encodeURIComponent(id)}`;
export const videoCoverageLabel=(video:OpeningVideo)=>video.coverage?.coverage==='shot'?'Entire shot':video.coverage?.coverage==='opening'?'Opening interval':video.coverage?.coverage==='keyframe'?'Keyframe interval':'No coverage';
const seconds=(value:number)=>Number.isFinite(value)?value.toFixed(2)+' s':'Unknown duration';
const versionLabel=(video:OpeningVideo)=>video.provenance?.coverageChange?'Coverage version':video.provenance?.derivedFrom?(video.provenance.timing?.speed===1?'Trimmed video':'Retimed video'):'Original upload';

/** Thumbnails fetch images only. The video stream is attached only while its player is open. */
export function VideoThumbnail({project,video,active=false,frameLabel}:{project:string;video:OpeningVideo;active?:boolean;frameLabel?:string}){
 const [open,setOpen]=useState(false),[failed,setFailed]=useState(false);
 const duration=video.duration??video.coverage?.clipSeconds??0;
 return <div className="uploaded-video-preview" data-video-id={video.id}>
  <button type="button" className="uploaded-video-thumb" aria-label={'Play '+video.name} aria-haspopup="dialog" onClick={()=>setOpen(true)}>
   {failed?<span>Thumbnail unavailable</span>:<img loading="lazy" alt={video.name+' video thumbnail'} src={candidateUrl(project,video.id)+'/thumbnail?t='+(video.receipt?.trimStartSeconds??0)} onError={()=>setFailed(true)}/>}
   {frameLabel&&<span className="frame-n">{frameLabel}</span>}
   <span className="play-badge" aria-hidden="true"><Play size={22}/></span><span className="video-duration">{seconds(duration)}</span>
  </button>
  <small>{versionLabel(video)} · {videoCoverageLabel(video)}</small>
  <span className={'pill '+(active?'good':video.approved?'good':'neutral')}>{active?'Active in production':video.approved?'Approved':'Needs approval'}</span>
  {video.outdated&&<small className="warn-text">Outdated coverage</small>}
  {open&&<VideoPlayer project={project} video={video} active={active} close={()=>setOpen(false)}/>}
 </div>;
}
export function VideoPlayer({project,video,active,close,children}:{project:string;video:OpeningVideo;active:boolean;close:()=>void;children?:ReactNode}){
 const ref=useRef<HTMLVideoElement>(null);
 const [playing,setPlaying]=useState(false),[position,setPosition]=useState(0),[duration,setDuration]=useState(video.duration??video.coverage?.clipSeconds??0),[volume,setVolume]=useState(1),[muted,setMuted]=useState(true),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const url=candidateUrl(project,video.id)+'/file';
 useEffect(()=>{const element=ref.current;return()=>{if(element){element.pause();element.removeAttribute('src');element.load();}};},[]);
 const dismiss=()=>{ref.current?.pause();close();};
 async function toggle(){const element=ref.current;if(!element)return;if(element.paused){try{await element.play();}catch{setError('Playback could not start. Try the video controls or download this version.');}}else element.pause();}
 async function fullscreen(){const element=ref.current as (HTMLVideoElement&{webkitEnterFullscreen?:()=>void})|null;if(!element)return;try{if(element.requestFullscreen)await element.requestFullscreen();else if(element.webkitEnterFullscreen)element.webkitEnterFullscreen();else setError('Fullscreen is unavailable in this browser.');}catch{setError('Fullscreen could not open. Try the video’s native fullscreen control.');}}
 return <Popup title={'Video preview · '+video.name} className="video-player-popup" onClose={dismiss}>
  <video ref={ref} className="candidate-video-player" src={url} poster={candidateUrl(project,video.id)+'/thumbnail?t='+(video.receipt?.trimStartSeconds??0)} controls playsInline preload="metadata" muted={muted}
   onLoadedMetadata={event=>{setDuration(event.currentTarget.duration);setLoading(false);}} onWaiting={()=>setLoading(true)} onCanPlay={()=>setLoading(false)}
   onTimeUpdate={event=>setPosition(event.currentTarget.currentTime)} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)}
   onVolumeChange={event=>{setVolume(event.currentTarget.volume);setMuted(event.currentTarget.muted);}} onError={()=>{setLoading(false);setError('This video could not be played in the browser. Download this version to view it.');}}/>
  {loading&&<small role="status">Loading video…</small>}{error&&<p role="status" className="warn-text">{error}</p>}
  <div className="video-player-controls">
   <button type="button" onClick={()=>void toggle()}>{playing?<Pause size={16}/>:<Play size={16}/>} {playing?'Pause':'Play'}</button>
   <label>Seek<input type="range" aria-label="Seek video" min={0} max={Number.isFinite(duration)?duration:0} step={0.01} value={position} onChange={event=>{if(ref.current){ref.current.currentTime=Number(event.target.value);setPosition(Number(event.target.value));}}}/></label>
   <button type="button" aria-pressed={muted} onClick={()=>{if(ref.current){ref.current.muted=!muted;setMuted(!muted);}}}>{muted?<VolumeX size={16}/>:<Volume2 size={16}/>} {muted?'Unmute':'Mute'}</button>
   <label>Volume<input type="range" aria-label="Video volume" min={0} max={1} step={0.05} value={volume} onChange={event=>{if(ref.current){const value=Number(event.target.value);ref.current.volume=value;ref.current.muted=value===0;setVolume(value);setMuted(value===0);}}}/></label>
   <button type="button" onClick={()=>void fullscreen()}><Maximize size={16}/> Fullscreen</button>
   <a className="video-download" href={url} download={video.name}><Download size={16}/> Download video</a>
  </div>
  <dl className="video-player-details"><div><dt>Version</dt><dd>{versionLabel(video)}</dd></div><div><dt>Duration</dt><dd>{seconds(duration)}</dd></div><div><dt>Coverage</dt><dd>{videoCoverageLabel(video)}{video.coverage?` · ${seconds(video.coverage.startSeconds)}–${seconds(video.coverage.endSeconds)} · ${seconds(video.coverage.requiredSeconds)} required`:''}</dd></div><div><dt>Status</dt><dd>{active?'Active in production':video.approved?'Approved':'Needs approval'}{video.outdated?' · Outdated':''}</dd></div>{video.receipt?.fit==='long'&&<div><dt>Approved trim</dt><dd>{seconds(video.receipt.trimStartSeconds)}–{seconds(video.receipt.trimStartSeconds+video.receipt.requiredSeconds)} of this source video</dd></div>}</dl>
  {children}
 </Popup>;
}
