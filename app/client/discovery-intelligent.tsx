import {useEffect,useState} from 'react';
import {Dna} from 'lucide-react';
import {request} from './api.ts';
import {useRemembered} from './remember.ts';
import {AiMark} from './ai-confirm.tsx';
import {genres} from '../shared/creative.ts';
import {directions,influences,type IntelligentSettings} from '../shared/discovery.ts';
import type {DnaSummary} from '../shared/story-dna.ts';

export type IntelligentRequest=Omit<IntelligentSettings,'profiles'>&{profiles:string[]};
type Saved=IntelligentRequest&{dna:boolean};
const defaults:Saved={genre:'',direction:'Surprise Me',influence:'balanced',durationSeconds:0,count:3,instructions:'',profiles:[],dna:false};
const isSaved=(value:unknown)=>!!value&&typeof value==='object'&&Array.isArray((value as Saved).profiles)&&typeof (value as Saved).instructions==='string';
const lengths=[[0,'Let the AI decide'],[30,'30 seconds'],[45,'45 seconds'],[60,'1 minute'],[90,'1 minute 30 seconds'],[120,'2 minutes'],[180,'3 minutes']] as const;

/** The Intelligent Discovery form. It only collects settings: the ideas arrive in an ordinary Story Discovery conversation. */
export function IntelligentForm({disabled,hasRoute,version,discover,manage}:{disabled:boolean;hasRoute:boolean;version:number;discover:(request:IntelligentRequest)=>void;manage:()=>void}){
  const [form,setForm]=useRemembered<Saved>('discovery.intelligent',defaults,isSaved);
  const [profiles,setProfiles]=useState<DnaSummary[]|null>(null);
  const [viewing,setViewing]=useState<Record<string,string>>({});
  useEffect(()=>{void request<{profiles:DnaSummary[]}>('/discovery/dna').then(data=>setProfiles(data.profiles.filter(p=>p.status!=='archived')),()=>setProfiles([]));},[version]);
  const set=(more:Partial<Saved>)=>setForm({...form,...more});
  const usable=(profiles??[]).filter(p=>p.version!==null);
  const chosen=form.profiles.filter(id=>usable.some(p=>p.id===id));
  const view=(id:string)=>void request<{revision:{guidance:string}|null}>('/discovery/dna/'+id).then(p=>setViewing(all=>({...all,[id]:p.revision?.guidance??''})));
  const submit=()=>discover({genre:form.genre,direction:form.direction,influence:form.influence,durationSeconds:form.durationSeconds,count:form.count,instructions:form.instructions,profiles:form.dna?chosen:[]});
  return <form className="discovery-intelligent" aria-label="Intelligent Discovery" onSubmit={e=>{e.preventDefault();submit();}}>
    <label>Genre<select value={form.genre} onChange={e=>set({genre:e.target.value})}>
      <option value="">Any genre</option>{genres.filter(g=>g!=='AI decides').map(g=><option key={g}>{g}</option>)}</select></label>
    <fieldset><legend>Creative direction</legend>
      <div className="intelligent-directions">{directions.map(d=><button key={d.name} type="button" aria-pressed={form.direction===d.name} onClick={()=>set({direction:d.name})}>
        <strong>{d.name}</strong><small>{d.blurb}</small></button>)}</div></fieldset>
    <fieldset className="intelligent-dna"><legend><Dna size={16} aria-hidden="true"/> Story DNA</legend>
      <label className="checkline"><input type="checkbox" role="switch" checked={form.dna} onChange={e=>set({dna:e.target.checked})}/> Use Story DNA</label>
      {form.dna&&<>
        {profiles===null?<small className="muted">Loading profiles…</small>
        :profiles.length?<ul>{profiles.map(p=>{const ready=p.version!==null,on=chosen.includes(p.id);return <li key={p.id}>
            <label className="checkline"><input type="checkbox" checked={on} disabled={!ready||!on&&chosen.length>=3}
              onChange={e=>set({profiles:e.target.checked?[...chosen,p.id]:chosen.filter(id=>id!==p.id)})}/>
              <span>{p.name}<small className="muted">{!ready?'Not built yet':p.status==='ready'?`Version ${p.version}`:`Version ${p.version} (has changes that are not built yet)`}</small></span></label>
            {ready&&<details onToggle={e=>{if(e.currentTarget.open)view(p.id);}}><summary>View DNA</summary><div className="dna-guidance">{viewing[p.id]??'Loading…'}</div></details>}
          </li>;})}</ul>
        :<p className="muted">You have no Story DNA profiles yet.</p>}
        <button type="button" className="text-button" onClick={manage}>Create or manage profiles, add references</button>
        {!!chosen.length&&<div><span className="intelligent-label">How much it counts</span>
          <div className="segments" role="group" aria-label="DNA influence">{influences.map(i=><button key={i.id} type="button" aria-pressed={form.influence===i.id} onClick={()=>set({influence:i.id})}>{i.label}</button>)}</div></div>}
      </>}
    </fieldset>
    <div><span className="intelligent-label">Number of ideas</span>
      <div className="segments intelligent-count" role="group" aria-label="Number of ideas">{[1,2,3,4,5,6].map(n=><button key={n} type="button" aria-label={`${n} idea${n===1?'':'s'}`} aria-pressed={form.count===n} onClick={()=>set({count:n})}>{n}</button>)}</div></div>
    <label>Video length<select value={form.durationSeconds} onChange={e=>set({durationSeconds:Number(e.target.value)})}>{lengths.map(([n,label])=><option key={n} value={n}>{label}</option>)}</select></label>
    <label>Anything else?<textarea rows={2} maxLength={2000} value={form.instructions} placeholder="Optional: a setting, a character, things to avoid…" onChange={e=>set({instructions:e.target.value})}/></label>
    {!hasRoute&&<small>Discovering needs an AI. Choose one for Story Discovery in Settings.</small>}
    <button type="submit" className="primary intelligent-go" disabled={disabled||!hasRoute||form.dna&&!chosen.length}><AiMark/>Discover Stories</button>
    {form.dna&&!chosen.length&&<small className="muted">Tick a profile, or switch Story DNA off.</small>}
  </form>;
}
