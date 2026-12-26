import {useCallback,useEffect,useRef,useState} from 'react';
import {Check,Copy,ExternalLink,Search,X} from 'lucide-react';
import {request} from './api.ts';
import {AiConfirmDialog,AiMark} from './ai-confirm.tsx';
import {copyText} from './copy-text.ts';
import {Progress} from './progress.tsx';
import {moodNames} from './song-mood.tsx';
import {songMoods,type SongMood} from '../shared/auto-music.ts';
import type {Job,Project} from '../shared/model.ts';

type Kind='any'|'music'|'effect'|'background';
type Sound={id:string;title:string;creator:string;page:string;seconds:number;source:string;music:boolean;licence:string;licenceUrl:string;mustCredit:boolean;credit:string;state:'found'|'skipped'|'saved';assetId:string|null;why?:string;moods?:SongMood[]};
type Idea={scene:number;title:string;name:string;words:string[];kind:Exclude<Kind,'any'>;why:string};
type View={route:{provider:string;model:string}|null;running:{jobId:string;what:'search'|'ideas'}|null;failed:{what:'search'|'ideas';detail:string;limit:boolean}|null;left:number|null;ideas:Idea[]|null;last:{want:string;used:string[];note:string;sounds:Sound[]}|null};
const kinds:[Kind,string][]=[['any','Anything'],['music','Music'],['effect','Sound effect'],['background','Background sound']];
const lengths=[['any','Any length'],['shortest','Under 30 seconds'],['short','30 seconds to 2 minutes'],['medium','2 to 10 minutes']] as const;
const clock=(seconds:number)=>seconds<10?seconds.toFixed(1)+' s':`${Math.floor(seconds/60)}:${String(Math.round(seconds)%60).padStart(2,'0')}`;
const base='/audio-production/discovery';

/** One found sound: listen, then save it to Assets or skip it. */
function SoundCard({sound,onChange}:{sound:Sound;onChange:(sound:Sound)=>void}){
  const [moods,setMoods]=useState<SongMood[]>(sound.moods??[]),[busy,setBusy]=useState(''),[error,setError]=useState(''),[copied,setCopied]=useState(false);
  const act=async(label:string,path:string,body:object)=>{setBusy(label);setError('');try{onChange({...sound,...await request<Sound>(`${base}/sounds/${sound.id}/${path}`,body)});}catch(e){setError(e instanceof Error?e.message:'That did not work.');}finally{setBusy('');}};
  if(sound.state==='skipped')return <li className="found-sound" data-state="skipped"><span className="muted">Skipped “{sound.title}”</span><button type="button" className="subtle" disabled={!!busy} onClick={()=>void act('Undo','skip',{undo:true})}>Undo</button></li>;
  const saved=sound.state==='saved';
  return <li className="found-sound" data-state={sound.state} aria-label={sound.title}>
    <div className="found-sound-head"><strong>{sound.title}</strong><span className="pill">{clock(sound.seconds)}</span></div>
    <p className="muted">by {sound.creator} · <a href={sound.licenceUrl} target="_blank" rel="noreferrer">{sound.licence}</a>{sound.mustCredit?' · name the maker':''}</p>
    {sound.why&&<p className="found-sound-why"><AiMark/> {sound.why}</p>}
    <audio controls preload="none" src={`/api${base}/sounds/${sound.id}/listen`} aria-label={'Play '+sound.title}/>
    {sound.music&&!saved&&<div className="found-sound-moods" role="group" aria-label={'Moods of '+sound.title}><small className="muted">Create with AI may use it for these moods</small>
      <div>{songMoods.map(m=><button type="button" key={m} aria-pressed={moods.includes(m)} disabled={!!busy} onClick={()=>setMoods(moods.includes(m)?moods.filter(x=>x!==m):[...moods,m])}>{moodNames[m]}</button>)}</div></div>}
    {error&&<p role="alert" className="audio-error">{error}</p>}
    <div className="found-sound-actions">{saved
      ?<><span className="found-sound-saved" role="status"><Check size={16} aria-hidden="true"/> In Assets</span><button type="button" onClick={()=>void copyText(sound.credit).then(()=>setCopied(true)).catch(()=>setError('The browser blocked copying.'))}><Copy size={15} aria-hidden="true"/> {copied?'Copied':'Copy credit'}</button></>
      :<><button type="button" className="primary" disabled={!!busy} onClick={()=>void act('Saving…','approve',{moods})}><Check size={16} aria-hidden="true"/> {busy==='Saving…'?busy:'Save to Assets'}</button><button type="button" disabled={!!busy} onClick={()=>void act('Skip','skip',{})}><X size={16} aria-hidden="true"/> Skip</button></>}
      <a href={sound.page} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden="true"/> Where it is from</a></div>
  </li>;
}

/** Audio Discovery: find free-to-use music and sounds, listen, and save the ones you approve to Assets. */
export function AudioDiscovery({jobs,projects,shown}:{jobs:Job[];projects:Pick<Project,'id'|'title'>[];shown:boolean}){
  const [view,setView]=useState<View|null>(null),[error,setError]=useState(''),[text,setText]=useState(''),[kind,setKind]=useState<Kind>('any'),[length,setLength]=useState('any'),[projectId,setProjectId]=useState('');
  const [ask,setAsk]=useState<'search'|'ideas'|null>(null),[sending,setSending]=useState(false),results=useRef<HTMLElement>(null),wanted=useRef('');
  wanted.current=projectId;
  const read=useCallback(async()=>{const id=wanted.current;try{const next=await request<View>(base+(id?'?project='+id:''));if(wanted.current===id)setView(next);}catch(e){setError(e instanceof Error?e.message:'Audio Discovery could not load.');}},[]);
  const running=view?.running??null,job=running?jobs.find(j=>j.id===running.jobId):undefined;
  // The job list tells when a search ends; the timer covers a page that is not connected to it.
  useEffect(()=>{if(shown)void read();},[shown,projectId,read,job?.state]);
  useEffect(()=>{if(!running)return;const timer=setInterval(()=>void read(),2000);return()=>clearInterval(timer);},[running?.jobId,read]);
  const searching=running?.what==='search',before=useRef(false);
  useEffect(()=>{if(before.current&&!searching&&!view?.failed)results.current?.scrollIntoView({behavior:'smooth',block:'start'});before.current=searching;},[searching]);
  const locked=sending||!!running,route=view?.route;
  const send=async(path:string,body:object)=>{setAsk(null);setError('');setSending(true);try{await request(base+path,body);}catch(e){setError(e instanceof Error?e.message:'The search could not start.');}await read();setSending(false);};
  const ai=()=>({ai:true,confirm:true,route,confirmLimit:view?.failed?.limit===true});
  const confirm=(what:'search'|'ideas')=>{if(route){setError('');setAsk(what);}else setError('Choose an AI for Story Discovery in Settings first.');};
  const problem=(what:'search'|'ideas')=>!running&&view?.failed?.what===what?<p role="alert" className="audio-error">{view.failed.detail}</p>:null;
  const progress=(what:'search'|'ideas')=>running?.what===what&&<div className="found-progress" role="status"><Progress label={job?.stage??'Working'} done={job?.done} total={job?.total}/><button type="button" onClick={()=>void request('/jobs/'+running.jobId+'/cancel',{}).then(read,()=>{})}>Cancel</button></div>;
  const last=view?.last,change=(sound:Sound)=>setView(v=>v?.last?{...v,last:{...v.last,sounds:v.last.sounds.map(s=>s.id===sound.id?sound:s)}}:v);
  return <div className="audio-discovery">
    <section className="panel form" aria-labelledby="discovery-find"><h2 id="discovery-find">Find free music and sounds</h2>
      <p className="muted">Only audio you may use and change, also in videos that earn money. Nothing is saved until you choose Save to Assets.</p>
      <form className="found-form" onSubmit={e=>{e.preventDefault();if(text.trim()&&!locked)void send('/search',{text,kind,length});}}>
        <label>What do you need?<input value={text} maxLength={300} placeholder="rooster, sad guitar, or malungkot na gitara para kay Lolo" onChange={e=>setText(e.target.value)}/></label>
        <div className="found-options"><div className="segments" role="group" aria-label="Type of audio">{kinds.map(([id,name])=><button type="button" key={id} aria-pressed={kind===id} onClick={()=>setKind(id)}>{name}</button>)}</div>
          <label>Length<select value={length} onChange={e=>setLength(e.target.value)}>{lengths.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label></div>
        <div className="inline"><button type="button" className="primary" disabled={locked||!text.trim()} onClick={()=>confirm('search')}><AiMark/> Search with AI</button>
          <button type="submit" disabled={locked||!text.trim()}><Search size={16} aria-hidden="true"/> Search</button>{typeof view?.left==='number'&&<small className="muted">{view.left} new search{view.left===1?'':'es'} left today</small>}</div>
        <small className="muted">Search without AI works best with 1 or 2 English words. Search with AI understands Tagalog and whole sentences.</small>
      </form>
      {error&&<p role="alert" className="audio-error">{error}</p>}{problem('search')}{progress('search')}
    </section>
    <section className="panel form" aria-labelledby="discovery-video"><h2 id="discovery-video">Find sounds for a video</h2>
      <div className="found-video"><label>Video<select value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">Choose a video</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
        <button type="button" disabled={locked||!projectId} onClick={()=>confirm('ideas')}><AiMark/> {view?.ideas&&projectId?'Suggest again':'Suggest sounds'}</button></div>
      {problem('ideas')}{progress('ideas')}
      {!!projectId&&!!view?.ideas&&<ul className="found-ideas" aria-label="Suggested sounds">{view.ideas.map((idea,i)=><li key={i}><div><strong>{idea.name}</strong><small className="muted">Scene {idea.scene}: {idea.title} · {kinds.find(k=>k[0]===idea.kind)?.[1]}</small><small>{idea.why}</small></div>
        <button type="button" disabled={locked} aria-label={'Search for '+idea.name} onClick={()=>void send('/search',{text:idea.name,words:idea.words,kind:idea.kind})}><Search size={15} aria-hidden="true"/> Search</button></li>)}</ul>}
    </section>
    <section ref={results} className="found-results" aria-label="Found audio">
      {last&&<><div className="line"><h2>{last.sounds.length?`Results for “${last.want}”`:`Nothing found for “${last.want}”`}</h2></div>
        <p className="muted">{last.used.length?'Searched: '+last.used.join(', ')+'. ':''}{last.sounds.length?'':'Try fewer or other English words, or another type.'}</p>
        {last.note&&<p className="message" role="status">{last.note}</p>}
        <ul className="found-list">{last.sounds.map(s=><SoundCard key={s.id} sound={s} onChange={change}/>)}</ul></>}
      <p className="muted found-source">Sounds are found with <a href="https://openverse.org" target="_blank" rel="noreferrer">Openverse</a>, which has not endorsed or certified WanderHub. The people who upload choose the licence, so listen and look at the source before you post.</p>
    </section>
    {ask&&route&&<AiConfirmDialog ask={{title:ask==='search'?'Search with AI?':'Let the AI suggest sounds?',route:route.provider+' · '+route.model,provider:route.provider,confirm:'Yes, use AI',
      lines:ask==='search'?['Up to 2 requests: one for the search words, one to put the best sounds first.','Sends what you typed, then the names of the sounds that were found.','Openverse gets only the search words.']
        :['1 request.','Sends the scenes of this video in words. No pictures or audio.','You choose which suggestions to search for.']}} onCancel={()=>setAsk(null)}
      onConfirm={()=>void(ask==='search'?send('/search',{text,kind,length,...ai()}):send('/projects/'+projectId,ai()))}/>}
  </div>;
}
