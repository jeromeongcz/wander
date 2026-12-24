import {useState} from 'react';
import {Check,Copy,PenLine} from 'lucide-react';
import {copyText} from './copy-text.ts';
import {limits,parseTags,platformNames,platformText,platforms} from '../shared/publish.ts';
import type {Platform} from '../shared/publish.ts';
import type {KitEditor} from './publish-kit.ts';

const textMax=(p:Platform)=>p==='tiktok'?limits.tiktok:p==='instagram'?limits.instagram:p==='facebook'?limits.facebook:limits.youtubeText;
const Count=({n,max}:{n:number;max:number})=><small className={n>max?'error':'muted'}>{n}/{max}</small>;
const savedText={idle:'',saving:'Saving…',saved:'Saved',error:'Not saved',conflict:'Not saved'};

/** The words that go with the video: shared title, description and hashtags, then the text of each platform. */
export function PostText({editor,disabled}:{editor:KitEditor;disabled:boolean}){
  const {kit,patch,state,error,saved}=editor;
  const [tagText,setTagText]=useState<string|null>(null),[platform,setPlatform]=useState<Platform>('facebook'),[note,setNote]=useState('');
  const meta=kit.platforms[platform],setMeta=(v:Partial<{title:string;text:string}>)=>patch({platforms:{...kit.platforms,[platform]:{...meta,...v}}});
  const off=disabled||state==='conflict';
  return <section className="panel form publish-card" id="publish-text" tabIndex={-1} aria-label="Post text">
    <header className="publish-card-head"><span className="shots-head-icon" aria-hidden="true"><PenLine size={18}/></span><div><h2>Post text</h2></div>
      <small role="status" className={state==='error'||state==='conflict'?'error':'muted'}>{state==='saved'&&<Check size={13} aria-hidden="true"/>} {savedText[state]}</small></header>
    {state==='conflict'&&<div className="message" role="alert"><span>Another window saved this text.</span><button type="button" onClick={()=>editor.load(saved)}>Use the other one</button><button type="button" onClick={editor.keepMine}>Keep mine</button></div>}
    {state==='error'&&<div className="message" role="alert"><span className="error">{error}</span><button type="button" onClick={()=>void editor.flush()}>Try again</button></div>}
    <fieldset className="form" disabled={off}>
      <label><span>Video title <Count n={kit.title.length} max={limits.title}/></span><input value={kit.title} maxLength={limits.title} onChange={e=>patch({title:e.target.value})}/></label>
      <label><span>Description <Count n={kit.description.length} max={limits.description}/></span><textarea rows={5} value={kit.description} maxLength={limits.description} placeholder="What is this video about?" onChange={e=>patch({description:e.target.value})}/></label>
      <label><span>Hashtags <Count n={kit.hashtags.length} max={limits.hashtags}/></span><input value={tagText??kit.hashtags.join(' ')} placeholder="#folklore #shortfilm"
        onChange={e=>{setTagText(e.target.value);patch({hashtags:parseTags(e.target.value)});}} onBlur={()=>setTagText(null)}/></label>
      <div className="inline"><button type="button" onClick={()=>{setTagText(null);editor.fromPlan();setNote('Filled in from your plan. No AI request was made.');}}>Fill from plan</button></div>
    </fieldset>
    <div className="publish-platforms">
      <div className="segments" role="tablist" aria-label="Platform text">{platforms.map(p=>
        <button key={p} type="button" role="tab" aria-selected={platform===p} aria-pressed={platform===p} onClick={()=>setPlatform(p)}>{platformNames[p]}</button>)}</div>
      <fieldset className="form" disabled={off}>
        {(platform==='youtube'||platform==='facebook')&&<label><span>{platformNames[platform]} title <Count n={meta.title.length} max={limits.title}/></span>
          <input value={meta.title} maxLength={limits.title} onChange={e=>setMeta({title:e.target.value})}/></label>}
        <label><span>{platformNames[platform]} {platform==='tiktok'||platform==='instagram'?'caption':'description'} <Count n={meta.text.length} max={textMax(platform)}/></span>
          <textarea rows={5} value={meta.text} maxLength={textMax(platform)} onChange={e=>setMeta({text:e.target.value})}/></label>
        <div className="inline"><button type="button" onClick={()=>setMeta({title:kit.title,text:platformText(kit,platform)})}>Same as above</button>
          <button type="button" onClick={()=>{void copyText(meta.text).catch(()=>setNote('The browser blocked copying. Select the text instead.'));}}><Copy size={15}/> Copy</button></div>
      </fieldset>
    </div>
    {note&&<p role="status">{note}</p>}
  </section>;
}
