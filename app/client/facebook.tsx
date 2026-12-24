import {useEffect,useId,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {Check,Copy,ExternalLink,Plug,Send} from 'lucide-react';
import {request} from './api.ts';
import {copyText} from './copy-text.ts';
import {Popup} from './popup.tsx';
import {Progress} from './progress.tsx';
import {FOOTER_MAX,facebookPost,tones} from '../shared/publish.ts';
import type {PublishKit,Tone} from '../shared/publish.ts';
import type {KitEditor} from './publish-kit.ts';
import type {Job} from '../shared/model.ts';
import './facebook.css';

export type FacebookPost={id:string;projectId:string;title:string;exportId:string;pageId:string;pageName:string;kind:'video'|'reel';draft:boolean;state:'uploading'|'sending'|'processing'|'posted'|'draft'|'failed'|'check'|'cancelled';detail:string|null;link:string|null;text:string;created:number;posted:number|null;jobId:string|null};
type PageDefaults={footer:string;hashtags:string[];tone:Tone|null};
export type Note={id:string;text:string};
export type FacebookState={configured:boolean;appId:string;returnTo:string;returns:string[];connected:boolean;expired:boolean;expires:number|null;page:{id:string;name:string}|null;pages:{id:string;name:string;category:string;canPost:boolean}[];socials:boolean;missing:string[];problem:string|null;posts:FacebookPost[];defaults:PageDefaults|null;notes:Note[]};
type PostCheck={page:{id:string;name:string};kind:'video'|'reel';title:string;text:string;thumbnail:boolean;subtitles:boolean;stops:string[];warns:string[];notReel:string|null;before:FacebookPost|null;basis:string};

export const said=(e:unknown,other='That did not work. Try again.')=>e instanceof Error?e.message:other;
/** Runs one action at a time and keeps its problem in words. */
export function useAction(){
  const [busy,setBusy]=useState(''),[error,setError]=useState(''),live=useRef(true);
  useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const act=async<T,>(label:string,work:()=>Promise<T>):Promise<T|undefined>=>{
    setBusy(label);setError('');
    try{return await work();}catch(e){if(live.current)setError(said(e));return undefined;}finally{if(live.current)setBusy('');}
  };
  return {busy,error,setError,act};
}
export const when=(at:number)=>new Date(at).toLocaleString([],{dateStyle:'medium',timeStyle:'short'});

/** The Meta app this computer signs in with. Only needed once. */
function Setup({fb,onClose,onDone}:{fb:FacebookState;onClose:()=>void;onDone:()=>void}){
  const [appId,setAppId]=useState(fb.appId),[secret,setSecret]=useState(''),[returnTo,setReturnTo]=useState(fb.returnTo),[copied,setCopied]=useState(''),{busy,error,act}=useAction();
  const save=()=>void act('Saving',()=>request('/facebook/setup',{appId,appSecret:secret,returnTo})).then(ok=>{if(ok)onDone();});
  return <Popup title="Set up Facebook" onClose={onClose}><form className="form fb-setup" onSubmit={e=>{e.preventDefault();save();}}>
    <p>Facebook only allows a login button for a registered app. You do this once, and it is free.</p>
    <ol><li>Open <a href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer">developers.facebook.com/apps</a> and create an app for managing Pages. Add Facebook Login.</li>
      <li>In its login settings, add this return address:
        {fb.returns.length>1&&<label>Address<select value={returnTo} onChange={e=>setReturnTo(e.target.value)}>{fb.returns.map(x=><option key={x}>{x}</option>)}</select></label>}
        <span className="fb-copy"><code>{returnTo}</code><button type="button" onClick={()=>void copyText(returnTo).then(()=>setCopied('Copied'),()=>setCopied('Select it and copy it yourself.'))}><Copy size={15}/> Copy</button></span>
        <small role="status">{copied}</small>
        {returnTo.startsWith('http://')&&<small className="muted">This address works only while your Facebook app is in development mode. Posts made then are seen only by people with a role on the app.</small>}</li>
      <li>Copy the App ID and the App Secret from its basic settings.</li>
      <li>Switch the app to Live before you post for everyone.</li></ol>
    <label>App ID<input value={appId} inputMode="numeric" autoComplete="off" required onChange={e=>setAppId(e.target.value)}/></label>
    <label>App Secret<input type="password" value={secret} autoComplete="new-password" required={!fb.configured} placeholder={fb.configured?'Saved. Leave empty to keep it.':''} onChange={e=>setSecret(e.target.value)}/></label>
    <p className="muted">Kept in the file facebook.json in WanderHub’s data folder on this computer. It is never shown again and never put in a backup.</p>
    {error&&<p role="alert" className="error">{error}</p>}
    <div className="inline"><button className="primary" disabled={!!busy}>{busy||'Save'}</button><button type="button" onClick={onClose}>Cancel</button></div>
  </form></Popup>;
}

/** Sign-in and the chosen Page, the same on the Publish step and on Socials. */
export function FacebookConnect({fb,socials=false,disabled,children}:{fb:FacebookState;socials?:boolean;disabled:boolean;children?:ReactNode}){
  const [setup,setSetup]=useState(false),[picking,setPicking]=useState(false),[leaving,setLeaving]=useState(false),[waiting,setWaiting]=useState(''),[drop,setDrop]=useState({deleteData:false,forgetApp:false}),{busy,error,act}=useAction();
  const allowed=!socials||fb.socials,ready=fb.connected&&!fb.expired&&allowed;
  useEffect(()=>{if(ready)setWaiting('');},[ready]);
  const connect=async()=>{
    // Opened on the click itself, or the browser blocks it. The address follows.
    const win=window.open('','wanderhub-facebook','width=640,height=780');
    const r=await act('Opening Facebook',()=>request<{url:string}>('/facebook/connect',{socials}));
    if(!r){win?.close();return;}
    if(win)win.location.href=r.url;setWaiting(r.url);
  };
  const button=(label:string)=><button type="button" className="primary" disabled={disabled||!!busy} onClick={()=>fb.configured?void connect():setSetup(true)}><Plug size={16}/> {busy||label}</button>;
  const pick=(id:string)=>void act('Saving',()=>request('/facebook/page',{id})).then(ok=>{if(ok)setPicking(false);});
  return <>
    {!fb.connected?<><p>Sign in on Facebook’s own page and choose your Page. WanderHub never sees your password.</p><div className="inline">{button('Connect Facebook')}{fb.configured&&<button type="button" className="subtle" onClick={()=>setSetup(true)}>App details</button>}</div></>
      :fb.expired?<><p className="message">Facebook asks you to sign in again.</p><div className="inline">{button('Reconnect')}</div></>
      :!allowed?<><p>To read statistics and answer comments, Facebook needs your permission once more.</p><div className="inline">{button('Allow access')}</div></>
      :!fb.page||picking?<fieldset className="fb-pages" disabled={disabled||!!busy}><legend>Which Page do you want to use?</legend>
        {fb.pages.map(p=><button key={p.id} type="button" aria-pressed={p.id===fb.page?.id} disabled={!p.canPost} onClick={()=>pick(p.id)}><strong>{p.name}</strong><small>{p.canPost?p.category:'Your role there does not let you post'}</small></button>)}
        {!fb.pages.length&&<p>No Pages were found. Reconnect and allow your Page in Facebook’s window.</p>}
        <div className="inline"><button type="button" className="subtle" onClick={()=>void connect()}>Page not listed? Reconnect</button>{picking&&<button type="button" className="subtle" onClick={()=>setPicking(false)}>Cancel</button>}</div></fieldset>
      :<div className="fb-connected"><span><Check size={16} aria-hidden="true"/> Connected: <strong>{fb.page.name}</strong></span>
        <button type="button" className="subtle" disabled={disabled} onClick={()=>setPicking(true)}>Change Page</button><button type="button" className="subtle" disabled={disabled} onClick={()=>setLeaving(true)}>Disconnect</button></div>}
    {waiting&&!ready&&<p role="status" className="muted">Finish in Facebook’s window. This page updates by itself. <a href={waiting} target="_blank" rel="noreferrer">Window did not open?</a></p>}
    {fb.connected&&!!fb.missing.length&&<p className="message">Some access was not allowed, so posting may fail. Reconnect and allow everything Facebook lists.</p>}
    {fb.problem&&<p role="alert" className="error">{fb.problem}</p>}{error&&<p role="alert" className="error">{error}</p>}
    {fb.connected&&!fb.expired&&allowed&&fb.page&&!picking&&children}
    {setup&&<Setup fb={fb} onClose={()=>setSetup(false)} onDone={()=>setSetup(false)}/>}
    {leaving&&<Popup title="Disconnect Facebook?" onClose={()=>setLeaving(false)}><div className="form">
      <p>WanderHub forgets your sign-in and stops posting, reading and answering comments. Your posts stay on Facebook.</p>
      <label className="checkline"><input type="checkbox" checked={drop.deleteData} onChange={e=>setDrop({...drop,deleteData:e.target.checked})}/> Also delete saved comments, statistics, rules and post history. This cannot be undone.</label>
      <label className="checkline"><input type="checkbox" checked={drop.forgetApp} onChange={e=>setDrop({...drop,forgetApp:e.target.checked})}/> Also remove the App ID and Secret</label>
      <div className="inline"><button type="button" autoFocus onClick={()=>setLeaving(false)}>Cancel</button><button type="button" className="primary" disabled={!!busy} onClick={()=>void act('Disconnecting',()=>request('/facebook/disconnect',{confirm:true,...drop})).then(ok=>{if(ok)setLeaving(false);})}>{busy||'Disconnect'}</button></div></div></Popup>}
  </>;
}

/** Roughly what people see. Facebook decides where it shortens the text. */
function Preview({name,title,text,picture,tall}:{name:string;title:string;text:string;picture:string|null;tall:boolean}){
  const lines=text.split('\n'),short=[...lines.slice(0,3).join('\n')].slice(0,125).join(''),cut=short.length<text.length;
  return <article className="fb-preview" aria-label="Post preview"><header><span aria-hidden="true">{[...name][0]}</span><div><strong>{name}</strong><small>Just now</small></div></header>
    <p>{short}{cut&&<mark>See more</mark>}{cut&&text.slice(short.length)}</p>
    {picture?<img src={picture} alt="Chosen thumbnail" data-tall={tall||undefined}/>:<div className="fb-nopicture">Facebook picks a picture</div>}
    {title&&<strong className="fb-title">{title}</strong>}
    {cut&&<small className="muted">“See more” is only a guess of where Facebook shortens the text.</small>}</article>;
}

function Defaults({value}:{value:PageDefaults}){
  const [footer,setFooter]=useState(value.footer),[tags,setTags]=useState(value.hashtags.join(' ')),[tone,setTone]=useState(value.tone??''),[saved,setSaved]=useState(false),{busy,error,act}=useAction();
  return <details className="fb-more"><summary>Always add to posts on this Page</summary><div className="form" onChange={()=>setSaved(false)}>
    <label>Footer<textarea rows={2} value={footer} maxLength={FOOTER_MAX} placeholder="Follow for more stories" onChange={e=>setFooter(e.target.value)}/></label>
    <label>Hashtags<input value={tags} placeholder="#LolaStories" onChange={e=>setTags(e.target.value)}/></label>
    <label>Tone for Write with AI<select value={tone} onChange={e=>setTone(e.target.value)}><option value="">Choose each time</option>{Object.entries(tones).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <div className="inline"><button type="button" disabled={!!busy} onClick={()=>void act('Saving',()=>request('/facebook/defaults',{footer,hashtags:tags,tone})).then(ok=>setSaved(!!ok))}>{busy||'Save'}</button>{saved&&<span role="status">Saved</span>}</div>
    {error&&<p role="alert" className="error">{error}</p>}</div></details>;
}

/** The last look before anything leaves this computer. */
export function PostDialog({projectId,editor,tall,onClose}:{projectId:string;editor:KitEditor;tall:boolean;onClose:()=>void}){
  const [plan,setPlan]=useState<PostCheck|null>(null),[draft,setDraft]=useState(true),[again,setAgain]=useState(false),{busy,error,act,setError}=useAction();
  const look=(kind?:string)=>act('Checking',async()=>{
    if(!await editor.flush())throw new Error('Your text is not saved yet. Close this and look at Post text.');
    setPlan(await request<PostCheck>('/facebook/check/'+projectId+(kind?'?kind='+kind:'')));
  });
  useEffect(()=>{void look();},[]);
  const send=async()=>{
    if(!plan)return;
    await act('Starting',async()=>{await request('/facebook/post',{projectId,kind:plan.kind,basis:plan.basis,draft,again,confirm:true});onClose();});
  };
  return <Popup title="Post to Facebook" className="fb-dialog" onClose={onClose}>
    {!plan?(error?<p role="alert" className="error">{error}</p>:<Progress label="Checking what will be sent"/>):<div className="fb-check">
      <Preview name={plan.page.name} title={plan.title} text={plan.text} tall={tall} picture={plan.thumbnail?'/api/projects/'+projectId+'/publish/thumbnail?'+plan.basis.slice(0,8):null}/>
      <div className="form">
        <p>This goes to <strong>{plan.page.name}</strong>{plan.subtitles?', with subtitles':''}.</p>
        <fieldset className="fb-choice"><legend>Post as</legend>{(['video','reel'] as const).map(k=><button key={k} type="button" aria-pressed={plan.kind===k} disabled={!!busy||(k==='reel'&&!!plan.notReel)} onClick={()=>{setError('');void look(k);}}>{k==='video'?'Video':'Reel'}</button>)}
          {plan.notReel&&<small className="muted">{plan.notReel}</small>}</fieldset>
        <fieldset className="fb-choice fb-visible"><legend>Who can see it</legend>
          <label><input type="radio" name="fb-draft" checked={draft} onChange={()=>setDraft(true)}/><span><strong>Save as draft</strong><small>Only you see it on Facebook. Publish it there when you are happy.</small></span></label>
          <label><input type="radio" name="fb-draft" checked={!draft} onChange={()=>setDraft(false)}/><span><strong>Publish now</strong><small>Everyone can see it right away.</small></span></label></fieldset>
        {!!plan.stops.length&&<div role="alert"><strong>First:</strong><ul className="error">{plan.stops.map(x=><li key={x}>{x}</li>)}</ul></div>}
        {!!plan.warns.length&&<div><strong>Good to know</strong><ul>{plan.warns.map(x=><li key={x}>{x}</li>)}</ul></div>}
        {plan.before&&<label className="checkline"><input type="checkbox" checked={again} onChange={e=>setAgain(e.target.checked)}/> This video was already sent to this Page on {when(plan.before.created)}. Send it again.</label>}
        {error&&<div role="alert"><p className="error">{error}</p><button type="button" onClick={()=>void look(plan.kind)}>Check again</button></div>}
        <div className="inline"><button type="button" onClick={onClose}>Cancel</button>
          <button type="button" className="primary" disabled={!!busy||!!plan.stops.length||(!!plan.before&&!again)} onClick={()=>void send()}><Send size={16}/> {busy||(draft?'Save draft on Facebook':'Publish now')}</button></div>
      </div></div>}
  </Popup>;
}

const stateText:Record<FacebookPost['state'],string>={uploading:'Uploading',sending:'Sending',processing:'Facebook is processing it',posted:'Posted',draft:'Draft on Facebook',failed:'Not posted',check:'Check Facebook',cancelled:'Cancelled'};
function PostRow({post,job}:{post:FacebookPost;job?:Job}){
  const {busy,error,act}=useAction(),running=post.state==='uploading'||post.state==='sending';
  const go=(label:string,path:string)=>void act(label,()=>request(path,{}));
  return <li data-state={post.state}><div className="fb-post-head"><strong>{stateText[post.state]}</strong><small>{post.pageName} · {post.kind==='reel'?'Reel':'Video'}{post.draft?' · Draft':''} · {when(post.created)}</small></div>
    {(running||(post.state==='processing'&&job?.state==='running'))&&<Progress label={job?.stage??stateText[post.state]} done={job?.done} total={job?.total}/>}
    {post.detail&&<p className={post.state==='failed'?'error':'muted'}>{post.detail}</p>}
    <div className="inline">{post.link&&<a href={post.link} target="_blank" rel="noreferrer"><ExternalLink size={15}/> Open on Facebook</a>}
      {post.state==='uploading'&&post.jobId&&<button type="button" disabled={!!busy} onClick={()=>go('Cancelling','/jobs/'+post.jobId+'/cancel')}>Cancel</button>}
      {(post.state==='check'||post.state==='draft'||(post.state==='processing'&&job?.state!=='running'))&&<button type="button" disabled={!!busy} onClick={()=>go('Looking','/facebook/posts/'+post.id+'/look')}>{busy||'Check again'}</button>}
      {post.state==='check'&&<button type="button" className="subtle" disabled={!!busy} onClick={()=>go('Saving','/facebook/posts/'+post.id+'/not-posted')}>It was not posted</button>}</div>
    <details className="fb-more"><summary>Text that was sent</summary><p className="fb-sent">{post.text}</p></details>
    {error&&<p role="alert" className="error">{error}</p>}</li>;
}

/** The Facebook card on Publish & Export. */
export function FacebookCard({fb,projectId,kit,jobs,disabled,thumbnail,tall,canPost,onPost}:{fb:FacebookState;projectId:string;kit:PublishKit;jobs:Job[];disabled:boolean;thumbnail:boolean;tall:boolean;canPost:boolean;onPost:()=>void}){
  const id=useId(),mine=fb.posts.filter(p=>p.projectId===projectId),sending=fb.posts.some(p=>p.state==='uploading'||p.state==='sending');
  const text=facebookPost(kit,{footer:fb.defaults?.footer,extraTags:fb.defaults?.hashtags,aiNote:kit.aiMade==='yes'&&!tall});
  return <section className="panel form publish-card publish-facebook" id="publish-facebook" tabIndex={-1} aria-labelledby={id}>
    <header className="publish-card-head"><span className="shots-head-icon" aria-hidden="true"><Send size={18}/></span><div><h2 id={id}>Facebook</h2></div></header>
    <FacebookConnect fb={fb} disabled={disabled}>
      <div className="inline"><button type="button" className="primary" disabled={disabled||!canPost||sending} onClick={onPost}><Send size={16}/> Post to Facebook</button>{!canPost&&<small className="muted">Render the video first.</small>}</div>
      {fb.defaults&&<Defaults key={fb.page!.id} value={fb.defaults}/>}
    </FacebookConnect>
    <details className="fb-more"><summary>Preview the post</summary><Preview name={fb.page?.name??'Your Page'} title={kit.platforms.facebook.title||kit.title} text={text} tall={tall} picture={thumbnail?'/api/projects/'+projectId+'/publish/thumbnail?'+(kit.thumbnail?.stamp??''):null}/></details>
    {!!mine.length&&<ul className="fb-posts" aria-label="Sent to Facebook">{mine.slice(0,8).map(p=><PostRow key={p.id} post={p} job={jobs.find(j=>j.id===p.jobId)}/>)}</ul>}
  </section>;
}

/** What the statistics taught, offered while a new video is planned. */
export function NextTime({notes,used,onUse}:{notes:Note[];used:string;onUse:(text:string)=>void}){
  if(!notes.length)return null;
  return <details className="fb-more next-time"><summary>Saved from your statistics ({notes.length})</summary><ul className="kept">{notes.map(n=>{const there=used.includes(n.text);return <li key={n.id}><span>{n.text}</span><button type="button" disabled={there} onClick={()=>onUse(n.text)}>{there?'Added':'Add to idea'}</button></li>;})}</ul></details>;
}
