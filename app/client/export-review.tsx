import {useEffect,useRef,useState} from 'react';
import {request} from './api.ts';

type Moment={kind:'intro'|'outro'|'teaser'|'shot';start:number;end:number;sceneId:string|null;shotId:string|null};
type Map={seconds:number;moments:Moment[]};
type Scene={id:string;title:string;shots:{id:string;title:string}[]};
const clock=(n:number)=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');

/** Review the saved MP4 against its own immutable export plan, then target a shot in the current storyboard. */
export function ExportReview({exportId,storyboard,online,stale=false,onReviewShot,onReview}:{exportId:string;storyboard:Scene[];online:boolean;stale?:boolean;onReviewShot:(sceneId:string,shotId:string,feedback:string)=>void;onReview:()=>void}){
  const video=useRef<HTMLVideoElement>(null);
  const [map,setMap]=useState<Map|null>(null),[error,setError]=useState(''),[at,setAt]=useState<number|null>(null),[feedback,setFeedback]=useState('');
  useEffect(()=>{let live=true;setMap(null);setAt(null);setError('');
    request<{map:Map|null}>('/exports/'+exportId+'/review-map').then(r=>{if(live)setMap(r.map);},()=>{if(live)setError('Could not read the saved export timing.');});
    return()=>{live=false;};
  },[exportId]);
  const moment=at===null?null:map?.moments.find(m=>at>=m.start-0.00001&&at<m.end-0.00001)??null;
  const scene=storyboard.find(s=>s.id===moment?.sceneId);
  const shot=scene?.shots.find(s=>s.id===moment?.shotId);
  return <details className="story-card"><summary><strong>Review rendered video</strong> <small>Pause at a moment to fix its shot</small></summary>
    <video ref={video} controls preload="metadata" style={{maxWidth:'100%',maxHeight:'60vh'}} src={'/api/exports/'+exportId+'/mp4'} aria-label="Rendered video"/>
    {error&&<p role="alert">{error}</p>}
    {!error&&!map&&<p>The saved timing is unavailable for this export. Review its scenes in Creative Studio.</p>}
    <button type="button" disabled={!map} onClick={()=>{video.current?.pause();setAt(video.current?.currentTime??0);}}>Mark this moment</button>
    {at!==null&&<p>{clock(at)}: {moment?.kind==='intro'?'Intro card':moment?.kind==='outro'?'Outro card':moment?.kind==='teaser'?'Teaser':shot?scene!.title+' / '+shot.title:moment?'This shot is from an older plan.':'No shot at this time.'}</p>}
    {stale&&at!==null&&<p role="alert">This MP4 uses an older plan. Review the current shot before requesting another AI change.</p>}
    {shot&&scene&&moment?.kind==='shot'&&!stale&&<><label>What should change at {clock(at!)}? <textarea rows={2} maxLength={500} value={feedback} onChange={e=>setFeedback(e.target.value)} placeholder="Describe the acting, camera, dialogue or timing issue"/></label>
      <button type="button" disabled={!online||!feedback.trim()} onClick={()=>onReviewShot(scene.id,shot.id,feedback.trim())}>Fix this shot with AI</button></>}
    {at!==null&&!shot&&<button type="button" onClick={onReview}>Review current scenes</button>}
    <small>Changes to a shot need another user-started render. The video above remains available.</small>
  </details>;
}

