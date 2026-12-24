import {createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {BarChart3,Bookmark,CalendarClock,Check,Clapperboard,Clock3,ExternalLink,Eye,EyeOff,Heart,Inbox as InboxIcon,Lightbulb,MessageCircle,MessagesSquare,Play,Plus,RefreshCw,Send,Share2,Trash2,TrendingDown,Users} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import {request} from './api.ts';
import {AiConfirmDialog,AiMark,ComputeConfirmDialog} from './ai-confirm.tsx';
import {Popup} from './popup.tsx';
import {Progress} from './progress.tsx';
import {FacebookConnect,said,useAction,when,type FacebookState,type Note} from './facebook.tsx';
import {COMMENT_MAX,MIN_POSTS,biggestDrop,clock,numberText} from '../shared/socials.ts';
import type {AutoSettings,Point,Rule,SocialVideo} from '../shared/socials.ts';
import './socials.css';

type Route={provider:string;model:string;reasoning:string}|null;
type VideoLink={id:string;title:string;link:string|null;created:number};
type Overview={page:{id:string;name:string};numbers:{views:number|null;reach:number|null;engagements:number|null;followers:number|null}|null;refreshing:boolean;problem:string|null;videos:SocialVideo[];points:Point[]|null;advice:{points:{title:string;advice:string}[];at:number}|null;notes:Note[];route:Route};
type Comment={id:string;videoId:string;parentId:string|null;name:string|null;text:string;created:number;mine:boolean;hidden:boolean;state:'new'|'needs'|'answered';reason:string|null;question:boolean};
type Out={id:string;kind:'reply'|'auto'|'scheduled'|'comment'|'share';videoId:string|null;postRow:string|null;commentId:string|null;text:string;link:string|null;author:string;state:'waiting'|'ask'|'sending'|'sent'|'late'|'skipped'|'failed'|'check'|'cancelled';detail:string|null;due:number|null;afterMinutes:number|null;late:'send'|'skip';created:number;updated:number;pageName?:string;pageId?:string};
type Inbox={reading:boolean;read:number|null;problem:string|null;comments:Comment[];outbox:Out[];videos:VideoLink[];waitingPosts:{id:string;title:string;state:string}[];auto:AutoSettings;route:Route};
type Shares={page:{id:string;name:string};pages:{id:string;name:string;canPost:boolean}[];videos:(VideoLink&Pick<SocialVideo,'seconds'|'projectId'|'picture'>)[];done:Out[]};

/** Server data that keeps itself fresh while the page is looked at. */
function useLive<T>(path:string,every=5000){
  const [data,setData]=useState<T|null>(null),[error,setError]=useState(''),last=useRef(''),live=useRef(true);
  const load=useCallback(async()=>{try{const next=await request<T>(path),text=JSON.stringify(next);if(!live.current)return;setError('');if(text!==last.current){last.current=text;setData(next);}}catch(e){if(live.current)setError(said(e));}},[path]);
  useEffect(()=>{live.current=true;void load();const timer=setInterval(()=>{if(!document.hidden)void load();},every);return()=>{live.current=false;clearInterval(timer);};},[load,every]);
  return {data,error,load};
}
/** Providers that reported a usage limit. */
const Limits=createContext<string[]>([]);
/** Asks before each request to the AI, with the route that will be used. */
function useAiAsk(route:Route|undefined){
  const [ask,setAsk]=useState<{title:string;line:string;go:(body:object)=>void}|null>(null),limits=useContext(Limits),limited=!!route&&limits.includes(route.provider);
  return {ask:(title:string,line:string,go:(body:object)=>void)=>setAsk({title,line,go}),
    dialog:ask&&(route?<AiConfirmDialog ask={{title:ask.title,route:route.provider+' · '+route.model,provider:route.provider,confirm:'Yes, use AI',lines:['1 request.',ask.line,'You see the result first. Nothing is sent to Facebook by itself.'],...(limited?{warn:route.provider+' reported a usage limit. Confirm to try again.'}:{})}} onCancel={()=>setAsk(null)} onConfirm={()=>{setAsk(null);ask.go({confirm:true,confirmLimit:limited,route});}}/>
      :<Popup title="No AI chosen" onClose={()=>setAsk(null)}><p>Choose an AI for Publishing metadata in Settings first.</p></Popup>)};
}
const ago=(at:number)=>{
  const s=(at-Date.now())/1000,a=Math.abs(s),f=new Intl.RelativeTimeFormat('en',{numeric:'auto'});
  return a<60?'just now':a<3600?f.format(Math.round(s/60),'minute'):a<86_400?f.format(Math.round(s/3600),'hour'):a<604_800?f.format(Math.round(s/86_400),'day'):new Date(at).toLocaleDateString([],{dateStyle:'medium'});
};
const Ago=({at}:{at:number})=><time className="ago" dateTime={new Date(at).toISOString()} title={when(at)}>{ago(at)}</time>;
const Face=({name}:{name:string})=><i className="face" aria-hidden="true">{[...name.trim()][0]?.toUpperCase()??'?'}</i>;
/** The picture on Facebook, else the thumbnail made in WanderHub, else a plain card. */
function Thumb({video}:{video:Pick<SocialVideo,'id'|'seconds'|'projectId'|'picture'>}){
  const [failed,setFailed]=useState(0),src=[video.picture&&`/api/facebook/videos/${video.id}/picture`,video.projectId&&`/api/projects/${video.projectId}/publish/thumbnail`].filter(Boolean)[failed];
  return <span className="thumb" aria-hidden="true">{src?<img src={src} alt="" loading="lazy" onError={()=>setFailed(failed+1)}/>:<Clapperboard size={30}/>}{!!video.seconds&&<i>{clock(video.seconds)}</i>}</span>;
}
const Empty=({icon:Icon,title,children}:{icon:LucideIcon;title:string;children?:ReactNode})=><div className="socials-empty"><span className="tint"><Icon size={22}/></span><strong>{title}</strong>{children&&<p>{children}</p>}</div>;
const Title=({icon:Icon,children,note}:{icon:LucideIcon;children:ReactNode;note?:ReactNode})=><div className="socials-title"><span className="tint"><Icon size={18}/></span><div><h2>{children}</h2>{note&&<small>{note}</small>}</div></div>;
const Problem=({text}:{text:string})=>text?<p role="alert" className="error">{text}</p>:null;

// ---- Overview ----
/** How many viewers are still watching, from start to end. */
function Watching({points,seconds,drop}:{points:number[];seconds:number|null;drop:number|null}){
  const [at,setAt]=useState<number|null>(null),w=300,h=84,x=(i:number)=>i/(points.length-1)*w,y=(v:number)=>h-v*h;
  const label=(i:number)=>`${seconds?Math.round(i/(points.length-1)*seconds)+' s':Math.round(i/(points.length-1)*100)+'% in'}: ${Math.round(points[i]!*100)}% still watching`;
  return <figure className="watching"><figcaption>Viewers still watching <output>{at===null?'':label(at)}</output></figcaption>
    <div><span aria-hidden="true"><i>100%</i><i>0%</i></span><svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" tabIndex={0} role="img" aria-label={'Viewers still watching. '+[0,Math.floor((points.length-1)/2),points.length-1].map(label).join('. ')} onPointerLeave={()=>setAt(null)} onBlur={()=>setAt(null)}
      onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();setAt(Math.max(0,Math.min(points.length-1,Math.round((e.clientX-r.left)/r.width*(points.length-1)))));}}
      onKeyDown={e=>{const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(step){e.preventDefault();setAt(a=>Math.max(0,Math.min(points.length-1,(a??0)+step)));}}}>
      {[0,.5,1].map(v=><line key={v} x1={0} x2={w} y1={y(v)} y2={y(v)} className="grid"/>)}
      <polygon points={`0,${h} ${points.map((v,i)=>x(i)+','+y(v)).join(' ')} ${w},${h}`}/>{drop!==null&&!!seconds&&<line x1={drop/seconds*w} x2={drop/seconds*w} y1={0} y2={h} className="drop"/>}<polyline points={points.map((v,i)=>x(i)+','+y(v)).join(' ')}/>{at!==null&&<line x1={x(at)} x2={x(at)} y1={0} y2={h} className="cross"/>}</svg></div>
    <small><span>Start</span><span>{seconds?Math.round(seconds)+' s':'End'}</span></small></figure>;
}
const change=(now:number|null|undefined,before:number|null|undefined)=>now!=null&&before!=null&&now!==before?`${now>before?'+':'−'}${numberText(Math.abs(now-before))} this week`:'';
/** A number that Facebook did not give is a dash, never a zero. */
const Value=({n,text}:{n:number|null|undefined;text?:string})=>n==null?<strong data-none><span aria-hidden="true">–</span><span className="visually-hidden">Not available</span></strong>:<strong>{text??numberText(n)}</strong>;
const Stat=({icon:Icon,name,value}:{icon:LucideIcon;name:string;value:number|null|undefined})=><div className="stat"><span className="tint"><Icon size={18}/></span><div><Value n={value}/><small>{name}</small></div></div>;

const orders=[['created','Newest'],['views','Most watched'],['reactions','Most liked'],['comments','Most comments']] as const;
type Order=typeof orders[number][0];
function VideoCard({v,best}:{v:SocialVideo;best:boolean}){
  const n=v.numbers,drop=biggestDrop(v),grown=change(n?.views,v.before?.views);
  return <li className="video-card"><Thumb video={v}/><div className="video-body">
    <div className="video-name"><strong title={v.title}>{v.title}</strong><small><Ago at={v.created}/>{best&&<span className="pill good">Most watched</span>}</small></div>
    <div className="video-numbers"><div><Heart size={16}/><Value n={n?.reactions}/><small>Likes</small></div><div><Play size={16}/><Value n={n?.views}/><small>Watched</small></div><div><MessageCircle size={16}/><Value n={n?.comments}/><small>Comments</small></div></div>
    <p className="video-more">{n?.avgSeconds!=null&&<span><Clock3 size={14}/> {n.avgSeconds.toFixed(1)} s watched on average</span>}{n?.shares!=null&&<span><Share2 size={14}/> {numberText(n.shares)} {n.shares===1?'share':'shares'}</span>}{grown&&<span>{grown}</span>}{!n&&<span>Numbers are not read yet</span>}</p>
    {n?.retention&&<Watching points={n.retention} seconds={v.facts?.seconds??v.seconds} drop={drop?.at??null}/>}{drop&&<p className="leave"><TrendingDown size={16}/> <span>{drop.text}</span></p>}
    {v.link&&<a href={v.link} target="_blank" rel="noreferrer"><ExternalLink size={15}/> Open on Facebook</a>}</div></li>;
}
function Videos({videos}:{videos:SocialVideo[]}){
  const [order,setOrder]=useState<Order>('created'),[shown,setShown]=useState(9);
  const by=(v:SocialVideo)=>order==='created'?v.created:v.numbers?.[order]??-1,list=[...videos].sort((a,b)=>by(b)-by(a)||b.created-a.created);
  const seen=videos.filter(v=>v.numbers?.views),top=seen.length>1?seen.reduce((a,b)=>b.numbers!.views!>a.numbers!.views!?b:a).id:'';
  // Only what Facebook gave is added up.
  const total=(k:'reactions'|'views'|'comments')=>{const got=videos.flatMap(v=>v.numbers?.[k]??[]);return got.length?numberText(got.reduce((n,x)=>n+x,0)):null;};
  const sums=[[total('reactions'),'likes'],[total('views'),'watched'],[total('comments'),'comments']].filter(x=>x[0]).map(x=>x.join(' ')).join(' · ');
  return <section className="panel" aria-label="Uploaded videos"><div className="line"><Title icon={Clapperboard} note={videos.length?`${videos.length} ${videos.length===1?'video':'videos'}${sums&&' · '+sums}`:undefined}>Uploaded videos</Title>
      {videos.length>1&&<div className="segments" role="group" aria-label="Order">{orders.map(([k,name])=><button key={k} type="button" aria-pressed={order===k} onClick={()=>setOrder(k)}>{name}</button>)}</div>}</div>
    {videos.length?<ul className="video-grid">{list.slice(0,shown).map(v=><VideoCard key={v.id} v={v} best={v.id===top}/>)}</ul>:<Empty icon={Clapperboard} title="No videos on this Page yet">Post one from Publish &amp; Export. Its likes, views and comments appear here.</Empty>}
    {list.length>shown&&<button type="button" onClick={()=>setShown(shown+9)}>Show more</button>}</section>;
}

function OverviewTab({box,open}:{box:Inbox|null;open:()=>void}){
  const {data,error,load}=useLive<Overview>('/facebook/overview'),{busy,error:problem,act}=useAction(),ai=useAiAsk(data?.route);
  useEffect(()=>{void request('/facebook/refresh',{}).then(()=>load(),()=>{});},[load]);
  if(!data)return error?<Problem text={error}/>:<Progress label="Reading statistics"/>;
  const keep=(text:string)=>void act('Saving',()=>request('/facebook/notes',{text})).then(load),measured=data.videos.filter(v=>v.numbers?.views!=null).length;
  const point=(title:string,advice:string,numbers?:string)=>{const text=title+': '+advice,kept=data.notes.some(n=>n.text===text);return <li key={title}><span className="tint"><Lightbulb size={18}/></span><div><strong>{title}</strong><p>{advice}</p>{numbers&&<small>{numbers}</small>}<button type="button" className="subtle" disabled={kept||!!busy} onClick={()=>keep(text)}>{kept?<Check size={15}/>:<Bookmark size={15}/>} {kept?'Saved for next time':'Use this next time'}</button></div></li>;};
  const fresh=box?sorted(box,'new').length:0,needs=box?sorted(box,'needs').length:0;
  return <div className="socials-stack">
    {!!(fresh+needs)&&<button type="button" className="attention" onClick={open}><span className="tint"><MessagesSquare size={18}/></span><span><strong>{[fresh&&`${fresh} new ${fresh===1?'comment':'comments'}`,needs&&`${needs} ${needs===1?'needs':'need'} you`].filter(Boolean).join(', ')}</strong><small>People like a quick answer.</small></span><b>Open comments</b></button>}
    <section className="panel"><div className="line"><Title icon={BarChart3} note="The last 28 days">Your Page</Title><button type="button" disabled={data.refreshing||!!busy} onClick={()=>void act('Asking Facebook',()=>request('/facebook/refresh',{force:true})).then(load)}><RefreshCw size={15}/> Refresh</button></div>
      {data.refreshing&&<Progress label="Reading numbers from Facebook"/>}<Problem text={problem||error||data.problem||''}/>
      <div className="stats"><Stat icon={Users} name="Followers" value={data.numbers?.followers}/><Stat icon={Play} name="Views" value={data.numbers?.views}/><Stat icon={Eye} name="People reached" value={data.numbers?.reach}/><Stat icon={Heart} name="Reactions, comments, shares" value={data.numbers?.engagements}/></div>
      <small>Facebook updates these about once a day, and only for Pages with at least 100 likes. A dash means it gave no number.</small></section>
    <Videos videos={data.videos}/>
    <section className="panel"><div className="line"><Title icon={Lightbulb} note="Compared from your own posts">What to improve</Title>{data.points&&<button type="button" disabled={!!busy} onClick={()=>ai.ask('Let the AI explain your numbers?','Sends the numbers, video titles and scene names. No comments and no names of people.',body=>void act('Asking the AI',()=>request('/facebook/explain',body)).then(load))}><AiMark/> Explain with AI</button>}</div>
      {busy==='Asking the AI'&&<Progress label={busy}/>}
      {data.points===null?<div className="toward"><div><strong>{measured} of {MIN_POSTS} posts</strong><p>After {MIN_POSTS} posts with numbers, this shows what works best for your viewers.</p></div><span aria-hidden="true">{Array.from({length:MIN_POSTS},(_,i)=><i key={i} data-on={i<measured||undefined}/>)}</span></div>:data.points.length?<ul className="points">{data.points.map(p=>point(p.title,p.advice,p.numbers))}</ul>:<p>No clear difference between your posts yet.</p>}
      {data.advice&&<><h3>From the AI <small><Ago at={data.advice.at}/></small></h3><ul className="points">{data.advice.points.map(p=>point(p.title,p.advice))}</ul></>}
      {!!data.notes.length&&<><h3>Saved for next time</h3><ul className="kept">{data.notes.map(n=><li key={n.id}><span>{n.text}</span><button type="button" className="icon" aria-label={'Remove: '+n.text} disabled={!!busy} onClick={()=>void act('Saving',()=>request('/facebook/notes',{remove:n.id})).then(load)}><Trash2 size={15}/></button></li>)}</ul></>}</section>
    {ai.dialog}</div>;
}

// ---- Comments ----
const outText:Record<Out['state'],string>={waiting:'Waiting',ask:'Waiting for your OK',sending:'Sending',sent:'Sent',late:'Late',skipped:'Skipped',failed:'Failed',check:'Check Facebook',cancelled:'Cancelled'};
const outTone=(state:Out['state'])=>state==='sent'?'good':state==='failed'?'bad':['ask','late','check'].includes(state)?'warn':'neutral';
const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
const local=(at:number)=>{const d=new Date(at);return new Date(at-d.getTimezoneOffset()*60_000).toISOString().slice(0,16);};

/** One message that goes out: a prepared reply, a scheduled comment, or one that needs a look. */
function OutRow({item,title,reload}:{item:Out;title?:string;reload:()=>void}){
  const {busy,error,act}=useAction(),[edit,setEdit]=useState<string|null>(null),[at,setAt]=useState('');
  const go=(label:string,body:object)=>void act(label,()=>request('/facebook/outbox/'+item.id,body)).then(ok=>{if(ok)setEdit(null);reload();}),open=['waiting','ask','late'].includes(item.state);
  const time=item.state==='waiting'?item.due?(item.kind==='auto'?'Goes out about ':'')+when(item.due):item.afterMinutes!==null?`${span(item.afterMinutes)} after posting`:'':when(item.updated);
  return <li className="out" data-state={item.state}><div className="line"><span className={'pill '+outTone(item.state)}>{outText[item.state]}</span><small>{item.author!=='You'&&item.author+' · '}{time}{title&&' · '+title}</small></div>
    {edit===null?item.text?<p>{item.text}</p>:item.link&&<a href={item.link} target="_blank" rel="noreferrer"><ExternalLink size={15}/> Open the video</a>:<div className="form"><label>Text<textarea rows={3} maxLength={COMMENT_MAX} value={edit} onChange={e=>setEdit(e.target.value)}/></label>
      {item.kind==='scheduled'&&<label>Time ({zone})<input type="datetime-local" value={at} onChange={e=>setAt(e.target.value)}/></label>}
      <div className="inline"><button type="button" className="primary" disabled={!!busy||!edit.trim()} onClick={()=>go('Saving',{action:'edit',text:edit,...(at?{at:new Date(at).getTime()}:{})})}>Save</button><button type="button" onClick={()=>setEdit(null)}>Cancel</button></div></div>}
    {item.detail&&<p className="muted">{item.detail}</p>}
    {edit===null&&(open||item.state==='failed'||item.state==='check')&&<div className="inline">
      {(['ask','late','failed'].includes(item.state)||(item.state==='waiting'&&item.videoId))&&item.kind!=='share'&&<button type="button" className={item.state==='ask'?'primary':''} disabled={!!busy} onClick={()=>go('Sending',{action:'send'})}><Send size={15}/> {item.state==='failed'?'Try again':'Send now'}</button>}
      {item.state==='check'&&<><button type="button" disabled={!!busy} onClick={()=>go('Looking',{action:'look'})}>Look again</button><button type="button" disabled={!!busy} onClick={()=>go('Saving',{action:'was-sent'})}>It was sent</button><button type="button" disabled={!!busy} onClick={()=>go('Saving',{action:'not-sent'})}>It was not sent</button></>}
      {open&&<><button type="button" disabled={!!busy} onClick={()=>{setEdit(item.text);setAt(item.kind==='scheduled'&&item.due?local(item.due):'');}}>Edit</button><button type="button" className="subtle" disabled={!!busy} onClick={()=>go('Cancelling',{action:'cancel'})}>{item.state==='ask'?'Do not send':'Cancel'}</button></>}
      {item.state==='failed'&&item.kind!=='share'&&<button type="button" className="subtle" disabled={!!busy} onClick={()=>go('Saving',{action:'cancel'})}>Dismiss</button>}</div>}
    {busy&&<Progress label={busy}/>}<Problem text={error}/></li>;
}
const span=(m:number)=>m===0?'Right':m%1440===0?m/1440+(m===1440?' day':' days'):m%60===0?m/60+(m===60?' hour':' hours'):m+' minutes';

function CommentRow({c,box,answers,reload}:{c:Comment;box:Inbox;answers:Out[];reload:()=>void}){
  const {busy,error,act}=useAction(),[text,setText]=useState<string|null>(null),[sure,setSure]=useState<'hide'|'delete'|null>(null),ai=useAiAsk(box.route);
  const post=box.videos.find(v=>v.id===c.videoId),go=(label:string,action:string,body:object={})=>act(label,()=>request('/facebook/comments/'+c.id+'/'+action,body)).then(ok=>{reload();return ok;});
  return <li className="comment" data-state={c.state}><Face name={c.name??'F'}/><div className="comment-body"><div className="bubble"><div className="line"><strong>{c.mine?'You':c.name??'Facebook user'}</strong>{c.question&&<span className="pill neutral">Question</span>}{c.hidden&&<span className="pill warn">Hidden</span>}</div>
    <p>{c.text||'(a picture or sticker)'}</p></div><small><Ago at={c.created}/>{post&&' · '+post.title}</small>{c.reason&&<p className="message">{c.reason}</p>}
    {!!answers.length&&<ul className="outs">{answers.map(o=><OutRow key={o.id} item={o} reload={reload}/>)}</ul>}
    {text!==null&&<form className="form" onSubmit={e=>{e.preventDefault();void go('Sending','reply',{text}).then(ok=>{if(ok)setText(null);});}}><label>Your reply<textarea autoFocus rows={3} maxLength={COMMENT_MAX} value={text} onChange={e=>setText(e.target.value)}/></label>
      <div className="inline"><button className="primary" disabled={!!busy||!text.trim()}><Send size={15}/> Reply</button><button type="button" onClick={()=>setText(null)}>Cancel</button></div></form>}
    {text===null&&<div className="inline comment-actions">{!c.mine&&<><button type="button" disabled={!!busy} onClick={()=>setText('')}><MessageCircle size={15}/> Reply</button>
      <button type="button" disabled={!!busy} onClick={()=>ai.ask('Let the AI suggest a reply?','Sends this comment, the video’s title and text, and your facts. Not the person’s name.',body=>void act('Asking the AI',()=>request<{text:string}>('/facebook/comments/'+c.id+'/suggest',body)).then(r=>{if(r)setText(r.text);}))}><AiMark/> Suggest reply</button>
      {c.state!=='answered'&&<button type="button" className="subtle" disabled={!!busy} onClick={()=>void go('Saving','done')}><Check size={15}/> Done</button>}
      <button type="button" className="subtle" disabled={!!busy} onClick={()=>c.hidden?void go('Showing','show'):setSure('hide')}>{c.hidden?<Eye size={15}/>:<EyeOff size={15}/>} {c.hidden?'Show':'Hide'}</button></>}
      <button type="button" className="subtle" disabled={!!busy} onClick={()=>setSure('delete')}><Trash2 size={15}/> Delete</button></div>}
    {busy&&<Progress label={busy}/>}<Problem text={error}/>{ai.dialog}
    {sure&&<ComputeConfirmDialog title={sure==='hide'?'Hide this comment?':'Delete this comment?'} lines={[sure==='hide'?'Only the writer and their friends still see it on Facebook. You can show it again.':'It is removed from Facebook, with its replies. This cannot be undone.']} confirm={sure==='hide'?'Hide':'Delete'} onCancel={()=>setSure(null)} onConfirm={()=>{setSure(null);void go(sure==='hide'?'Hiding':'Deleting',sure);}}/>}</div></li>;
}

/** A comment on your own post: now, at a time, or a while after posting. */
function WriteComment({box,onClose,reload}:{box:Inbox;onClose:()=>void;reload:()=>void}){
  const {busy,error,act}=useAction(),first=box.videos[0]?'v:'+box.videos[0].id:box.waitingPosts[0]?'p:'+box.waitingPosts[0].id:'';
  const [post,setPost]=useState(first),[text,setText]=useState(''),[mode,setMode]=useState<'now'|'at'|'after'>(first.startsWith('p:')?'after':'at'),[at,setAt]=useState(local(Date.now()+3_600_000)),[amount,setAmount]=useState(1),[unit,setUnit]=useState(60),[late,setLate]=useState<'send'|'skip'>('send'),notYet=post.startsWith('p:');
  const send=()=>act(mode==='now'?'Sending':'Saving',()=>request('/facebook/outbox',{[notYet?'postId':'videoId']:post.slice(2),text,late,...(mode==='at'?{at:new Date(at).getTime()}:mode==='after'?{afterMinutes:amount*unit}:{})})).then(ok=>{reload();if(ok)onClose();});
  return <Popup title="Comment on your post" onClose={onClose}>{!first?<p>There is no post to comment on yet.</p>:<form className="form" onSubmit={e=>{e.preventDefault();void send();}}>
    <label>Post<select value={post} onChange={e=>{setPost(e.target.value);if(e.target.value.startsWith('p:')&&mode==='now')setMode('after');}}>{box.videos.map(v=><option key={v.id} value={'v:'+v.id}>{v.title} · {when(v.created)}</option>)}{box.waitingPosts.map(p=><option key={p.id} value={'p:'+p.id}>{p.title} · {p.state==='draft'?'Draft':'Not out yet'}</option>)}</select></label>
    <label>Comment<textarea rows={3} maxLength={COMMENT_MAX} value={text} placeholder="Part 2 is out!" required onChange={e=>setText(e.target.value)}/></label>
    <fieldset className="fb-choice"><legend>When</legend>{([['now','Now'],['at','At a time'],['after','After posting']] as const).map(([k,n])=><button key={k} type="button" aria-pressed={mode===k} disabled={notYet&&k==='now'} onClick={()=>setMode(k)}>{n}</button>)}</fieldset>
    {mode==='at'&&<label>Date and time ({zone})<input type="datetime-local" value={at} required onChange={e=>setAt(e.target.value)}/></label>}
    {mode==='after'&&<div className="inline"><label>After<input type="number" min={0} max={999} value={amount} required onChange={e=>setAmount(Math.max(0,Math.round(e.target.valueAsNumber)||0))}/></label><label>Unit<select value={unit} onChange={e=>setUnit(Number(e.target.value))}><option value={1}>Minutes</option><option value={60}>Hours</option><option value={1440}>Days</option></select></label></div>}
    {mode!=='now'&&<><label>If WanderHub is off at that time<select value={late} onChange={e=>setLate(e.target.value as 'send'|'skip')}><option value="send">Send when I am back, up to a day late</option><option value="skip">Skip it</option></select></label><p className="muted">WanderHub must be running and online to send it.</p></>}
    <Problem text={error}/><div className="inline"><button className="primary" disabled={!!busy||!text.trim()}>{busy||(mode==='now'?'Comment now':'Schedule')}</button><button type="button" onClick={onClose}>Cancel</button></div></form>}</Popup>;
}

const newRule=():Rule=>({id:crypto.randomUUID?.()??'',name:'',on:true,when:'words',words:[],replies:['']});
function AutoReply({box,reload}:{box:Inbox;reload:()=>void}){
  const [s,setS]=useState(box.auto),[dirty,setDirty]=useState(false),[confirm,setConfirm]=useState<AutoSettings|null>(null),{busy,error,act}=useAction();
  // The server may switch it off by itself.
  const saved=JSON.stringify(box.auto);useEffect(()=>{if(!dirty)setS(box.auto);},[saved]);
  const patch=(v:Partial<AutoSettings>)=>{setS({...s,...v});setDirty(true);},rule=(i:number,v:Partial<Rule>)=>patch({rules:s.rules.map((r,n)=>n===i?{...r,...v}:r)});
  const save=async(next:AutoSettings,confirmAi=false)=>{
    // Switching off saves only that. What was typed stays, still to be saved.
    const keep=!next.on&&box.auto.on&&dirty&&next.rules===box.auto.rules;
    if(next.on&&next.ai&&!confirmAi&&JSON.stringify(box.route)!==JSON.stringify(box.auto.route)){setConfirm(next);return;}
    const ok=await act('Saving',()=>request<AutoSettings>('/facebook/auto',{...next,confirmAi}));if(ok&&keep)setS(now=>({...now,on:false}));else if(ok){setS(ok);setDirty(false);}reload();
  };
  const today=box.outbox.filter(o=>o.kind==='auto'&&o.state==='sent'&&o.updated>Date.now()-86_400_000).length;
  const rules=box.auto.rules.filter(r=>r.on).length,quietHours=box.auto.quietFrom&&box.auto.quietTo;
  return <section className="panel auto-card" aria-label="Automatic replies"><div className="line"><Title icon={MessagesSquare} note={box.auto.on?`On, ${today} sent in the last day`:'Off'}>Auto-reply</Title>
      <button type="button" role="switch" aria-checked={box.auto.on} aria-label="Auto-reply" className="switch" disabled={!!busy} onClick={()=>void save(box.auto.on?{...box.auto,on:false}:{...s,on:true})}><i/></button></div>
    {box.auto.on||rules?<div className="chips"><span className="chip">{rules} {rules===1?'rule':'rules'}</span><span className="chip">{box.auto.mode==='ask'?'Asks you first':'Sends by itself'}</span>{box.auto.ai&&<span className="chip">AI helps</span>}{quietHours&&<span className="chip">Quiet {box.auto.quietFrom} to {box.auto.quietTo}</span>}</div>:<p className="muted">Answers new comments for you, with replies you wrote. Add a rule to start.</p>}
    {box.auto.stopped&&<p className="message" role="alert">Stopped by itself: {box.auto.stopped}</p>}<Problem text={error}/>
    <details className="fb-more"><summary>Rules and limits</summary><div className="form auto-form">
      <p className="muted">Only new comments are answered. Complaints, insults, links, and anything about health, law, money or personal details always wait for you under Needs you.</p>
      <h3>Your rules</h3>
      {s.rules.map((r,i)=><fieldset key={r.id||i} className="rule"><legend className="visually-hidden">Rule {i+1}</legend><div className="line"><label className="checkline"><input type="checkbox" checked={r.on} onChange={e=>rule(i,{on:e.target.checked})}/> On</label><button type="button" className="icon" aria-label={'Remove rule '+(r.name||i+1)} onClick={()=>patch({rules:s.rules.filter((_,n)=>n!==i)})}><Trash2 size={15}/></button></div>
        <label>Name<input value={r.name} maxLength={60} placeholder="Next part" onChange={e=>rule(i,{name:e.target.value})}/></label>
        <label>When a comment<select value={r.when} onChange={e=>rule(i,{when:e.target.value as Rule['when']})}><option value="words">contains one of these words</option><option value="next">asks about the next part</option><option value="emoji">is only emoji</option></select></label>
        {r.when==='words'&&<label>Words, separated by commas<input defaultValue={r.words.join(', ')} onChange={e=>rule(i,{words:e.target.value.split(',').map(w=>w.trim()).filter(Boolean)})}/></label>}
        <label>Replies, one per line. They take turns.<textarea rows={3} value={r.replies.join('\n')} onChange={e=>rule(i,{replies:e.target.value.split('\n')})}/></label></fieldset>)}
      <div className="inline"><button type="button" disabled={s.rules.length>29} onClick={()=>patch({rules:[...s.rules,newRule()]})}><Plus size={15}/> Add a rule</button></div>
      <label>Replies from rules<select value={s.mode} onChange={e=>patch({mode:e.target.value as 'ask'|'auto'})}><option value="ask">Ask me first</option><option value="auto">Send automatically</option></select></label>
      <h3>AI replies</h3>
      <label className="checkline"><input type="checkbox" checked={s.ai} onChange={e=>patch({ai:e.target.checked})}/> Let the AI answer comments that no rule matches</label>
      {s.ai&&<><small>{box.route?'Uses '+box.route.provider+' · '+box.route.model+', one request for each comment.':'Choose an AI for Publishing metadata in Settings first.'}</small>
        <label>Replies from the AI<select value={s.aiMode} onChange={e=>patch({aiMode:e.target.value as 'ask'|'auto'})}><option value="ask">Ask me first</option><option value="auto">Send automatically</option></select></label>
        <label>Facts it may use<textarea rows={3} maxLength={1500} value={s.facts} placeholder="New stories every Friday evening." onChange={e=>patch({facts:e.target.value})}/></label></>}
      <h3>Limits</h3>
      <div className="limits"><label>Most in an hour<input type="number" min={1} max={30} value={s.perHour} onChange={e=>patch({perHour:e.target.valueAsNumber||1})}/></label><label>Most in a day<input type="number" min={1} max={200} value={s.perDay} onChange={e=>patch({perDay:e.target.valueAsNumber||1})}/></label>
        <label>Quiet from<input type="time" value={s.quietFrom} onChange={e=>patch({quietFrom:e.target.value})}/></label><label>Quiet until<input type="time" value={s.quietTo} onChange={e=>patch({quietTo:e.target.value})}/></label></div>
      <p className="muted">One reply for each person on each post, 1 to 10 minutes after the comment. WanderHub must be running.</p>
      <div className="inline"><button type="button" className="primary" disabled={!dirty||!!busy} onClick={()=>void save(s)}>{busy||'Save'}</button>{dirty&&<small>Not saved yet</small>}</div></div></details>
    {confirm&&(box.route?<AiConfirmDialog ask={{title:'Let the AI answer comments?',route:box.route.provider+' · '+box.route.model,provider:box.route.provider,confirm:'Yes',lines:['One request for each new comment that no rule matches, up to '+confirm.perDay+' a day.','Sends the comment, the video’s title and text, and your facts. Not the person’s name.',confirm.aiMode==='auto'?'Replies are sent to Facebook without asking you.':'You approve each reply before it is sent.']}} onCancel={()=>setConfirm(null)} onConfirm={()=>{const next=confirm;setConfirm(null);void save(next,true);}}/>
      :<Popup title="No AI chosen" onClose={()=>setConfirm(null)}><p>Choose an AI for Publishing metadata in Settings first.</p></Popup>)}
  </section>;
}

const filters=[['new','New'],['question','Questions'],['needs','Needs you'],['answered','Answered']] as const;
/** The comments under one filter. A prepared reply waits for an OK, so its comment needs you too. */
function sorted(box:Inbox,f:typeof filters[number][0]){
  const asks=new Set(box.outbox.filter(o=>['ask','check','failed'].includes(o.state)&&o.commentId).map(o=>o.commentId!));
  return box.comments.filter(c=>!c.mine&&(f==='answered'?c.state==='answered'&&!asks.has(c.id):f==='needs'?c.state==='needs'||asks.has(c.id):c.state==='new'&&!asks.has(c.id)&&(f==='new'||c.question)));
}
function CommentsTab({data,error,load}:{data:Inbox|null;error:string;load:()=>Promise<void>}){
  const {busy,error:problem,act}=useAction(),[filter,setFilter]=useState<typeof filters[number][0]>('new'),[writing,setWriting]=useState(false),[shown,setShown]=useState(50);
  if(!data)return error?<Problem text={error}/>:<Progress label="Reading comments"/>;
  const list=sorted(data,filter),planned=data.outbox.filter(o=>['scheduled','comment'].includes(o.kind)),title=(o:Out)=>data.videos.find(v=>v.id===o.videoId)?.title??data.waitingPosts.find(p=>p.id===o.postRow)?.title;
  return <div className="comments-layout"><AutoReply box={data} reload={load}/>
    <section className="panel inbox"><div className="line"><Title icon={InboxIcon} note={data.read?<>Last looked <Ago at={data.read}/></>:'Not looked yet'}>Comments</Title><button type="button" disabled={data.reading||!!busy} onClick={()=>void act('Asking Facebook',()=>request('/facebook/inbox/look',{})).then(load)}><RefreshCw size={15}/> Look now</button></div>
      {data.reading&&<Progress label="Looking for new comments"/>}<Problem text={problem||error||data.problem||''}/>
      <div className="segments" role="group" aria-label="Which comments">{filters.map(([k,n])=>{const count=sorted(data,k).length;return <button key={k} type="button" aria-pressed={filter===k} data-alert={k==='needs'&&!!count||undefined} onClick={()=>{setFilter(k);setShown(50);}}>{n} {k!=='answered'&&<span className="count">{count}</span>}</button>;})}</div>
      {list.length?<ul className="comments">{list.slice(0,shown).map(c=><CommentRow key={c.id} c={c} box={data} answers={data.outbox.filter(o=>o.commentId===c.id&&o.state!=='cancelled')} reload={load}/>)}</ul>:filter==='needs'?<Empty icon={Check} title="Nothing needs you right now"/>:<Empty icon={MessageCircle} title="No comments here">{filter==='new'?'New comments on your videos appear here by themselves.':''}</Empty>}
      {list.length>shown&&<button type="button" onClick={()=>setShown(shown+50)}>Show more</button>}</section>
    <section className="panel planned"><Title icon={CalendarClock} note="On your own posts">Your comments</Title>
      <button type="button" onClick={()=>setWriting(true)}><Plus size={15}/> Write or schedule</button>
      {planned.length?<ul className="outs">{planned.slice(0,40).map(o=><OutRow key={o.id} item={o} title={title(o)} reload={load}/>)}</ul>:<p className="muted">For example “Part 2 is out!”, a few hours after you post.</p>}</section>
    {writing&&<WriteComment box={data} onClose={()=>setWriting(false)} reload={load}/>}</div>;
}

// ---- Share ----
function ShareTab(){
  const {data,error,load}=useLive<Shares>('/facebook/share'),{busy,error:problem,act}=useAction(),[video,setVideo]=useState(''),[to,setTo]=useState<Record<string,string>>({}),[sure,setSure]=useState(false),[again,setAgain]=useState(false),[results,setResults]=useState<Out[]|null>(null);
  if(!data)return error?<Problem text={error}/>:<Progress label="Reading your Pages"/>;
  const picked=data.videos.find(v=>v.id===video)??data.videos[0],pages=data.pages.filter(p=>p.id in to),already=pages.filter(p=>data.done.some(o=>o.pageId===p.id&&o.videoId===picked?.id&&['sent','check'].includes(o.state)));
  const share=()=>act('Sharing',()=>request<{results:Out[]}>('/facebook/share',{videoId:picked!.id,to:pages.map(p=>({pageId:p.id,message:to[p.id]})),confirm:true,again})).then(r=>{if(r){setResults(r.results);setTo({});setAgain(false);}void load();});
  return <div className="share-layout"><section className="panel"><Title icon={Share2} note="Posted there as a link to your video">Share to your other Pages</Title>
    {!picked?<Empty icon={Clapperboard} title="Nothing to share yet">Post a video first. Then you can share it here.</Empty>:!data.pages.length?<Empty icon={Users} title="Only one Page is connected">Reconnect Facebook and allow your other Pages to share to them.</Empty>:<div className="form">
      <div className="share-video"><Thumb key={picked.id} video={picked}/><label>Video<select value={picked.id} onChange={e=>setVideo(e.target.value)}>{data.videos.map(v=><option key={v.id} value={v.id}>{v.title} · {when(v.created)}</option>)}</select></label></div>
      <fieldset className="share-pages"><legend>Pages</legend>{data.pages.map(p=><div key={p.id} className="share-page" data-on={p.id in to||undefined}><label className="checkline"><input type="checkbox" checked={p.id in to} disabled={!p.canPost} onChange={e=>{const next={...to};if(e.target.checked)next[p.id]='';else delete next[p.id];setTo(next);setResults(null);}}/><Face name={p.name}/><span><strong>{p.name}</strong>{!p.canPost&&<small>Your role does not let you post</small>}</span></label>
        {p.id in to&&<label>Message for {p.name}<textarea rows={2} maxLength={COMMENT_MAX} value={to[p.id]} placeholder="Say why people there will like it." onChange={e=>setTo({...to,[p.id]:e.target.value})}/></label>}</div>)}</fieldset>
      {pages.length>1&&<p className="message">Facebook shows the same video to fewer people when it appears on several Pages at once.</p>}
      {!!already.length&&<label className="checkline"><input type="checkbox" checked={again} onChange={e=>setAgain(e.target.checked)}/> Already shared to {already.map(p=>p.name).join(', ')}. Share again.</label>}
      <div className="inline"><button type="button" className="primary" disabled={!pages.length||!!busy||(!!already.length&&!again)} onClick={()=>setSure(true)}><Share2 size={15}/> Share</button>{!pages.length&&<small>Choose a Page first.</small>}</div></div>}
    {busy&&<Progress label={busy}/>}<Problem text={problem||error}/>
    {results&&<p role="status" className="message">{results.filter(r=>r.state==='sent').length} of {results.length} shared.</p>}</section>
    <section className="panel"><Title icon={Clock3}>Shared before</Title>{data.done.length?<ul className="outs">{data.done.map(o=><OutRow key={o.id} item={o} title={o.pageName} reload={load}/>)}</ul>:<p className="muted">What you share is listed here.</p>}</section>
    {sure&&picked&&<ComputeConfirmDialog title="Share this video?" lines={[`“${picked.title}” is posted as a link on ${pages.map(p=>p.name).join(', ')}.`,'Everyone can see it right away.']} confirm="Share" onCancel={()=>setSure(false)} onConfirm={()=>{setSure(false);void share();}}/>}</div>;
}

const tabs=[['Overview',BarChart3],['Comments',MessagesSquare],['Share',Share2]] as const;
function Ready({name}:{name:string}){
  const [tab,setTab]=useState(0),box=useLive<Inbox>('/facebook/inbox'),waiting=box.data?sorted(box.data,'new').length+sorted(box.data,'needs').length:0;
  return <><div className="segments settings-tabs" role="tablist" aria-label="Socials">{tabs.map(([label,Icon],i)=><button key={label} type="button" role="tab" aria-selected={tab===i} onClick={()=>setTab(i)}><Icon size={16}/> {label}{i===1&&waiting>0&&<span className="waiting">{waiting>99?'99+':waiting}<span className="visually-hidden"> waiting</span></span>}</button>)}</div>
    <div role="tabpanel" aria-label={tabs[tab]![0]+', '+name}>{tab===0?<OverviewTab box={box.data} open={()=>setTab(1)}/>:tab===1?<CommentsTab {...box}/>:<ShareTab/>}</div></>;
}
const offers:[LucideIcon,string,string][]=[[BarChart3,'See what works','Likes, views, how long people watch, and the moment they leave.'],[MessagesSquare,'Answer every comment','All in one place, with suggested, scheduled and automatic replies.'],[Share2,'Reach more people','Share a video to your other Pages in a few clicks.']];
/** How the posts are doing, what people say, and sharing. */
export function Socials({fb,limits,online}:{fb?:FacebookState;limits:string[];online:boolean}){
  if(!fb)return <Progress label="Opening Socials"/>;
  const ready=fb.connected&&!fb.expired&&fb.page&&fb.socials;
  return <Limits value={limits}><section className="socials"><header><h1>Socials</h1><p className="muted">How your videos are doing, what people say, and where to share next.</p></header>
    <section className={'panel form socials-page'+(ready?'':' socials-start')} aria-label="Facebook Page">{ready?<FacebookConnect fb={fb} socials disabled={!online}/>:<>
      <div className="start-connect"><h2>{!fb.connected?'Bring your Facebook Page here':fb.expired?'Sign in to Facebook again':!fb.socials?'One more permission':'Choose your Page'}</h2><FacebookConnect fb={fb} socials disabled={!online}/>{!fb.configured&&<small>The first time, WanderHub guides you through a one-time setup on Meta’s site.</small>}</div>
      <ul>{offers.map(([Icon,title,text])=><li key={title}><span className="tint"><Icon size={20}/></span><div><strong>{title}</strong><p>{text}</p></div></li>)}</ul></>}</section>
    {ready&&<Ready key={fb.page!.id} name={fb.page!.name}/>}</section></Limits>;
}
