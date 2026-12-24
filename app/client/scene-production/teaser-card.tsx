import {useEffect,useRef,useState} from 'react';
import {Film} from 'lucide-react';
import {request} from '../api.ts';
import {AiConfirmDialog,AiMark} from '../ai-confirm.tsx';
import {Progress} from '../progress.tsx';
import {shotLabel} from './production-types.ts';
import type {Production} from './use-production.ts';

type Teaser={shotId:string|null;reason:string;picked:'ai'|'person'|null;off:boolean;gone:boolean;choices:string[];offered:string[];
  route:{provider:string;model:string}|null;job:{id:string;state:string;stage:string;detail:string|null}|null};

/** One finished shot that plays before the title, chosen by the AI on a tap or by hand. */
export function TeaserCard({production}:{production:Production}){
  const {project,sheet,online,busy,setPreview}=production,path='/projects/'+project.id+'/teaser';
  const [teaser,setTeaser]=useState<Teaser|null>(null),[error,setError]=useState(''),[asking,setAsking]=useState(false),[saving,setSaving]=useState(false),[changing,setChanging]=useState(false);
  const live=useRef(true);useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const send=async(to:string,body?:unknown)=>{
    setError('');setSaving(true);
    try{if(body)await request(to,body);const next=await request<Teaser>(path);if(live.current){setTeaser(old=>{if(old&&old.shotId!==next.shotId){setPreview(null);setChanging(false);}return next;});}}
    catch(e){if(live.current)setError(e instanceof Error?e.message:'The teaser could not be saved.');}
    finally{if(live.current)setSaving(false);}
  };
  useEffect(()=>{void send(path);},[path,sheet]);
  const picking=teaser?.job?.state==='running';
  useEffect(()=>{if(!picking)return;const timer=setInterval(()=>void send(path),2000);return()=>clearInterval(timer);},[picking,path]);
  if(!sheet||!teaser)return error?<p role="alert" className="error">{error}</p>:null;
  const shot=sheet.shots.find(q=>q.id===teaser.shotId),locked=busy||saving||picking||!online,failed=teaser.job&&!picking&&teaser.job.state!=='completed';
  return <section className="panel form teaser-card" aria-label="Teaser">
    <h3><Film size={17} aria-hidden="true"/> Teaser</h3>
    {!shot&&<p className="muted">One shot from the middle plays first, so people want to see the rest. It is a copy of a finished shot and makes the video a little longer.</p>}
    {shot?<div className="teaser-pick"><span className="vi-pill">{teaser.picked==='ai'?'Picked by AI':'Chosen by you'}</span><strong>{shotLabel(sheet,shot.id)} · {shot.title}</strong>{teaser.reason&&<span className="muted">{teaser.reason}</span>}<small className="muted">{shot.seconds} seconds</small></div>
      :<p>{teaser.gone?'The teaser’s shot is no longer in the plan. Pick another one.':'No teaser'}</p>}
    {picking?<Progress label={teaser.job!.stage}/>:<>
      {shot&&<div className="teaser-actions"><button type="button" aria-expanded={changing} disabled={locked} onClick={()=>setChanging(!changing)}>Change</button><button type="button" disabled={locked} onClick={()=>void send(path,{shotId:null})}>Turn off</button></div>}
      {(!shot||changing)&&<>
      <button type="button" className={shot?'':'primary'} disabled={locked||!teaser.offered.length} title={teaser.offered.length?undefined:'This video has no shot of 2 to 8 seconds before its last part.'} onClick={()=>teaser.route?setAsking(true):setError('Choose an AI in Settings first.')}><AiMark/> Let AI pick (1 request)</button>
      <label>Or choose a shot<select aria-label="Teaser shot" disabled={locked} value={teaser.shotId??''} onChange={e=>{if(e.target.value)void send(path,{shotId:e.target.value});}}>
        {!shot&&<option value="">Choose a shot</option>}{sheet.shots.filter(q=>teaser.choices.includes(q.id)).map(q=><option key={q.id} value={q.id}>{shotLabel(sheet,q.id)} · {q.title} ({q.seconds}s)</option>)}</select></label></>}
    </>}
    {(error||failed)&&<p role="alert" className="error">{error||teaser.job!.detail}</p>}
    {asking&&teaser.route&&<AiConfirmDialog ask={{title:'Let the AI pick a teaser?',route:teaser.route.provider+' · '+teaser.route.model,provider:teaser.route.provider,confirm:'Yes, use AI',
      lines:['1 request.',`Sends the story in words and ${teaser.offered.length} ${teaser.offered.length===1?'shot':'shots'} to choose from, without pictures.`,'Shots near the ending are left out. You can change its choice.']}} onCancel={()=>setAsking(false)} onConfirm={()=>{setAsking(false);void send(path+'/pick',{confirm:true,route:teaser.route});}}/>}
  </section>;
}
