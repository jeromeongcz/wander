import {useEffect,useState} from 'react';
import {Check,Copy,PenLine} from 'lucide-react';
import {copyText} from './copy-text.ts';
import {CREDITS_MAX,limits,missingCredits,parseTags,platformNames,platformText,platforms,tones} from '../shared/publish.ts';
import type {Platform,Tone} from '../shared/publish.ts';
import {languages} from '../shared/creative.ts';
import {AiMark} from './ai-confirm.tsx';
import {Progress} from './progress.tsx';
import type {PostSuggestion,PostWords} from './post-words.tsx';
import type {KitEditor} from './publish-kit.ts';

const textMax=(p:Platform)=>p==='tiktok'?limits.tiktok:p==='instagram'?limits.instagram:p==='facebook'?limits.facebook:limits.youtubeText;
const Count=({n,max}:{n:number;max:number})=><small className={n>max?'error':'muted'}>{n}/{max}</small>;
const savedText={idle:'',saving:'Saving…',saved:'Saved',error:'Not saved',conflict:'Not saved'};

const suggested=(s:PostSuggestion)=>[s.opening,s.body,s.question].filter(Boolean).join('\n\n');
export type PostFacts={aiVoices:string[];noncommercial:string[];sound:boolean;credits:string[]};

/** A description written by the chosen AI. It stays a suggestion until someone takes it. */
function WriteWithAi({editor,words,language,pageTone}:{pageTone?:Tone|null;editor:KitEditor;words:PostWords;language:string}){
  const {kit,patch}=editor,[hidden,setHidden]=useState<PostSuggestion|null>(null),[note,setNote]=useState('');
  const tone=kit.tone??pageTone??'story',own=kit.language||language,shown=words.text&&words.text!==hidden&&suggested(words.text)!==kit.description?words.text:null,locked=!!words.running||words.sending;
  const ask=()=>{setNote('');words.ask({kind:'text',tone,...(languages.includes(own)?{language:own}:{})});};
  const take=(s:PostSuggestion)=>{
    const ownText=kit.platforms.facebook.text!==platformText(kit,'facebook');
    patch({description:suggested(s).slice(0,limits.description),hashtags:s.hashtags.length?s.hashtags:kit.hashtags});setHidden(s);
    setNote(ownText?'Used above. Facebook keeps the text you wrote for it.':'Used in your post text.');
  };
  return <div className="post-ai">
    <div className="post-ai-ask">
      <label>Tone<select value={tone} onChange={e=>patch({tone:e.target.value as Tone})}>{Object.entries(tones).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>Language<select value={own} onChange={e=>patch({language:e.target.value})}>{!languages.includes(own)&&<option value={own}>{own}</option>}{languages.map(x=><option key={x}>{x}</option>)}</select></label>
      <button type="button" disabled={locked} onClick={ask}><AiMark/> Write with AI</button>
    </div>
    {words.running==='text'&&<Progress label={words.stage??'Asking the AI'}/>}
    {words.problem('text')&&<p role="alert" className="error">{words.problem('text')}</p>}
    {shown&&!words.running&&<article className="post-suggestion" aria-label="Suggested text"><p><strong>{shown.opening}</strong></p><p>{shown.body}</p>{shown.question&&<p>{shown.question}</p>}{!!shown.hashtags.length&&<p className="muted">{shown.hashtags.join(' ')}</p>}
      <div className="inline"><button type="button" className="primary" onClick={()=>take(shown)}>Use this</button><button type="button" disabled={locked} onClick={ask}>Try again</button><button type="button" className="subtle" onClick={()=>setHidden(shown)}>Keep mine</button></div></article>}
    {note&&<p role="status">{note}</p>}
  </div>;
}

/** Was this made with AI? The person answers; an AI voice suggests yes. */
function AiMade({editor,facts}:{editor:KitEditor;facts:PostFacts|null}){
  const {kit,patch}=editor,voices=facts?.aiVoices??[];
  // An AI voice preselects yes. It is only the first answer, never changed again.
  useEffect(()=>{if(voices.length&&kit.aiMade==null)patch({aiMade:'yes'});},[voices.length,kit.aiMade]);
  return <fieldset className="post-question"><legend>Tell viewers this was made with AI?</legend>
    <p className="muted">{voices.length?'This video uses computer-made voices: '+voices.join(', ')+'. Facebook asks for a label on realistic AI voices.':facts?.sound?'No computer-made voices were found in this video.':'This video has no voices.'} A cartoon picture alone usually needs no label.</p>
    <div className="segments">{(['yes','no'] as const).map(x=><button key={x} type="button" aria-pressed={kit.aiMade===x} onClick={()=>patch({aiMade:x})}>{x==='yes'?'Yes':'No'}</button>)}</div></fieldset>;
}

/** The words that go with the video: shared title, description and hashtags, then the text of each platform. */
export function PostText({editor,words,facts,language,pageTone,disabled}:{pageTone?:Tone|null;editor:KitEditor;words:PostWords;facts:PostFacts|null;language:string;disabled:boolean}){
  const {kit,patch,state,error,saved}=editor;
  const [tagText,setTagText]=useState<string|null>(null),[platform,setPlatform]=useState<Platform>('facebook'),[note,setNote]=useState('');
  const meta=kit.platforms[platform],setMeta=(v:Partial<{title:string;text:string}>)=>patch({platforms:{...kit.platforms,[platform]:{...meta,...v}}});
  const off=disabled||state==='conflict',credits=facts?.credits??[];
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
    <WriteWithAi editor={editor} words={words} language={language} pageTone={pageTone}/>
    <div className="publish-platforms">
      <div className="segments" role="tablist" aria-label="Platform text">{platforms.map(p=>
        <button key={p} type="button" role="tab" aria-selected={platform===p} aria-pressed={platform===p} onClick={()=>setPlatform(p)}>{platformNames[p]}</button>)}</div>
      <fieldset className="form" disabled={off}>
        {(platform==='youtube'||platform==='facebook')&&<label><span>{platformNames[platform]} title <Count n={meta.title.length} max={limits.title}/></span>
          <input value={meta.title} maxLength={limits.title} onChange={e=>setMeta({title:e.target.value})}/></label>}
        <label><span>{platformNames[platform]} {platform==='tiktok'||platform==='instagram'?'caption':'description'} <Count n={meta.text.length} max={textMax(platform)}/></span>
          <textarea rows={5} value={meta.text} maxLength={textMax(platform)} onChange={e=>setMeta({text:e.target.value})}/></label>
        <div className="inline"><button type="button" onClick={()=>setMeta({title:kit.title,text:platformText(kit,platform)})}>Same as above</button>
          <button type="button" onClick={()=>{void copyText([meta.text,missingCredits(meta.text,credits)].filter(Boolean).join('\n\n')).catch(()=>setNote('The browser blocked copying. Select the text instead.'));}}><Copy size={15}/> Copy</button></div>
        {platform==='facebook'&&<><AiMade editor={editor} facts={facts}/>
          <label><span>Credits <small className="muted">Optional</small></span><input value={kit.credits??''} maxLength={CREDITS_MAX} placeholder="Music or voices that must be named" onChange={e=>patch({credits:e.target.value})}/></label></>}
      </fieldset>
    </div>
    {!!credits.length&&<div className="sound-credits" role="note"><strong>Sounds you must credit</strong><ul>{credits.map(c=><li key={c}>{c}</li>)}</ul><small className="muted">Added by itself when you copy a text or post to Facebook.</small></div>}
    {note&&<p role="status">{note}</p>}
  </section>;
}
