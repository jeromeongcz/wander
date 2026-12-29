import {useEffect,useState,type CSSProperties} from 'react';
import {BookOpen,Captions,Check,ChevronDown,Clapperboard,Film,Image,Megaphone,Mic,Music,Pause,ScanSearch,Scissors,ShieldCheck,Sparkles,ThumbsUp,Users,type LucideIcon} from 'lucide-react';
import {request} from './api.ts';
import {Popup} from './popup.tsx';
import {steps,type AutoRun} from './create-with-ai.tsx';
import type {Job} from '../shared/model.ts';

const took=(ms:number)=>{const s=Math.max(0,Math.round(ms/1000));return s<60?s+' s':s<3600?`${Math.floor(s/60)} min ${s%60} s`:`${Math.floor(s/3600)} h ${Math.floor(s%3600/60)} min`;};
const clock=(ms:number)=>new Date(ms).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const icons:Record<string,LucideIcon>={script:BookOpen,characters:Users,shots:Clapperboard,references:Image,voices:Mic,trim:Scissors,music:Music,captions:Captions,check:ScanSearch,look:Sparkles,teaser:Megaphone,video:ShieldCheck,approve:ThumbsUp,export:Film};
const heading={running:'Working now',paused:'Paused',stopped:'Stopped',cancelled:'Cancelled',completed:'Finished'};

/** What Create with AI is doing now and what is done. It stays current while it is open. */
export function RunInfo({projectId,title,run,jobs,onClose}:{projectId:string;title:string;run:AutoRun;jobs:Job[];onClose:()=>void}){
  const running=run.state==='running',at=steps.findIndex(([id])=>id===run.step),[now,setNow]=useState(Date.now);
  useEffect(()=>{if(!running)return;const tick=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(tick);},[running]);
  // Counted from the project itself, so it is also right for what was made before this run or by hand. Without it the notes still tell what was done.
  const [made,setMade]=useState<{scenes:number;seconds:number;characters:string[];planned:number}|null>(null),change=[run.state,run.step,run.detail,run.log.length].join();
  useEffect(()=>{let live=true;request<NonNullable<typeof made>>('/projects/'+projectId+'/autopilot/made').then(m=>{if(live)setMade(m);},()=>{});return()=>{live=false;};},[projectId,change]);
  const stateOf=(i:number)=>i<at||run.state==='completed'&&i===at?'done':i>at?'next':running?'now':'halt';
  const done=steps.filter((_,i)=>stateOf(i)==='done').length,percent=Math.round(done/steps.length*100),next=steps.filter((_,i)=>stateOf(i)==='next');
  const tiles:[string,string][]=[...(made?.scenes?[[String(made.scenes),made.scenes===1?'Scene':'Scenes'],[took(made.seconds*1000).replace(' 0 s',''),'Video length'],[String(made.characters.length),made.characters.length===1?'Character':'Characters']] as [string,string][]:[]),
    ...(run.exportOnly?[]:[[`${run.requests} of ${run.budget}`,'AI requests']] as [string,string][])];
  return <Popup title={title} className="run-info" onClose={onClose}>
    <section className="run-now" data-state={run.state} aria-label="Now">
      <div className="run-ring" role="progressbar" aria-label="Steps done" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} style={{'--done':percent+'%'} as CSSProperties}><b>{percent}%</b></div>
      <div className="run-now-text"><span className="run-state">{run.pausing?'Pausing':heading[run.state]} · {done} of {steps.length} steps done</span>
        {running?<><h3>{run.doing||steps[at]?.[1]||'Working'}</h3>
          <p>{run.pausing?'This part is finished first, then it stops.':[run.detail!==run.doing&&run.detail,run.since&&took(now-run.since)].filter(Boolean).join(' · ')}</p></>:<p>{run.detail}</p>}</div>
      {!!tiles.length&&<ul className="run-tiles" aria-label="In numbers">{tiles.map(([value,label])=><li key={label}><b>{value}</b><small>{label}</small></li>)}</ul>}</section>
    <ol className="run-steps" aria-label="Steps">{steps.map(([id,name],i)=>{const state=stateOf(i),Icon=icons[id]??Sparkles,notes=run.log.filter((l,n)=>l.step===id&&!run.log.slice(n+1).some(m=>m.step===id&&m.text===l.text));if(state==='next')return null;
      const title=<><strong>{name}</strong><span className="run-badge">{state==='done'?<Check size={12} aria-hidden="true"/>:state==='halt'&&<Pause size={12} aria-hidden="true"/>}{{done:'Done',now:'Working on it',halt:'Stopped here'}[state]}</span></>;
      const inside=[id==='characters'&&!!made?.characters.length&&<ul key="people" className="run-chips">{made.characters.map(c=><li key={c}>{c}</li>)}</ul>,
        id==='shots'&&!!made?.scenes&&<div key="planned" className="run-planned"><small>{made.planned} of {made.scenes} scenes planned</small><span aria-hidden="true"><i style={{width:made.planned/made.scenes*100+'%'}}/></span></div>,
        !!notes.length&&<ul key="notes" className="run-notes">{notes.map((l,n)=><li key={n}><span>{l.text}</span>{l.at&&<time dateTime={new Date(l.at).toISOString()}>{clock(l.at)}</time>}</li>)}</ul>].filter(Boolean);
      // A step closes by itself when it is done. Until then it stays the way the user left it.
      return <li key={id} data-state={state}><span className="run-dot"><Icon size={15} aria-hidden="true"/></span>{inside.length?<details className="run-step" open={state!=='done'}><summary>{title}<ChevronDown size={16} aria-hidden="true"/></summary><div>{inside}</div></details>:<div className="run-step"><div className="run-step-title">{title}</div></div>}</li>;})}</ol>
    {!!next.length&&<section className="run-next" aria-label="Still to do"><h3>Still to do</h3><ul className="run-chips">{next.map(([id,name])=>{const Icon=icons[id]??Sparkles;return <li key={id}><Icon size={13} aria-hidden="true"/>{name}</li>;})}</ul></section>}
    {!!jobs.length&&<details><summary>Every AI request and job ({jobs.length})</summary><ul className="run-jobs">{jobs.map(j=><li key={j.id}><strong>{j.name}</strong><span className={'tag '+j.state}>{j.stage}</span>
      <small>{clock(j.created)} · {took((j.state==='running'?now:j.updated)-j.created)} · {j.route?`${j.route.provider}, ${j.route.model}`:'This computer'}</small>{j.detail&&<small>{j.detail}</small>}</li>)}</ul></details>}
  </Popup>;
}
