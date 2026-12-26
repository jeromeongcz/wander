import {useState} from 'react';
import {Plus} from 'lucide-react';
import {request} from './api.ts';
import {MAX_TAGS,TAG_LENGTH,audioTags,audioTypes,cleanTags,type AudioType} from '../shared/audio-labels.ts';

type Labels={category:AudioType;tags:string[]};
/** The type and the tags of a saved sound. Each press is saved at once. */
export function AudioLabels({id,name,category,tags,known=[],onSaved}:Labels&{id:string;name:string;/** Tags already used on other sounds. */known?:string[];onSaved:(change:Partial<Labels>)=>unknown}){
  const [own,setOwn]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),full=tags.length>=MAX_TAGS;
  const choices=[...new Set([...audioTags,...[...known,...tags].filter(t=>!audioTags.includes(t)).sort((a,b)=>a.localeCompare(b))])];
  const save=async(change:Partial<Labels>)=>{setBusy(true);setError('');try{await request('/audio-production/library/'+id,change,'PUT');await onSaved(change);return true;}catch(e){setError(e instanceof Error?e.message:'It was not saved.');return false;}finally{setBusy(false);}};
  const add=async()=>{const next=cleanTags([...tags,own],choices);if(next&&await save({tags:next}))setOwn('');};
  return <div className="song-mood audio-labels" role="group" aria-label={'Type and tags of '+name}>
    <label>Type<select value={category} disabled={busy} onChange={e=>void save({category:e.target.value as AudioType})}>{audioTypes.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    <small className="muted">Tags, up to {MAX_TAGS}</small>
    <div>{choices.map(tag=>{const on=tags.includes(tag);return <button type="button" key={tag} aria-pressed={on} disabled={busy||!on&&full} onClick={()=>void save({tags:on?tags.filter(t=>t!==tag):[...tags,tag]})}>{tag}</button>;})}</div>
    <form className="mix-rename" onSubmit={e=>{e.preventDefault();e.stopPropagation();void add();}}><input aria-label="Your own tag" placeholder="Your own tag" maxLength={TAG_LENGTH} value={own} disabled={full} onChange={e=>setOwn(e.target.value)}/><button type="submit" disabled={busy||full||!own.trim()}><Plus size={14} aria-hidden="true"/> Add tag</button></form>
    {error&&<p role="alert" className="error">{error}</p>}
  </div>;
}
/** One tab for each type, with how many sounds it holds. */
export const TypeTabs=<T extends AudioType|''>({open,sounds,all,onOpen}:{open:T|null;sounds:{category?:AudioType}[];/** Adds a tab for everything. */all?:boolean;onOpen:(type:T)=>void})=><div className="segments studio-tabs type-tabs" role="tablist" aria-label="Kinds of audio">
  {[...(all?[['','All'] as const]:[]),...audioTypes].map(([id,label])=><button type="button" role="tab" key={id} aria-selected={id===open} aria-pressed={id===open} onClick={()=>onOpen(id as T)}>{label} <small>{id?sounds.filter(s=>s.category===id).length:sounds.length}</small></button>)}</div>;
export const TagPills=({tags}:{tags:string[]})=>tags.length>0&&<span className="tag-pills" aria-label="Tags">{tags.map(t=><span className="vi-pill" key={t}>{t}</span>)}</span>;
