import {armCopy} from './copy-text.ts';
import {useEffect,useRef,useState} from 'react';
import {Bookmark,Dna,MessagesSquare,Plus,Trash2} from 'lucide-react';
import {StoryDna} from './story-dna.tsx';
import {request} from './api.ts';
import {Dialog} from './dialog.tsx';
import {Elapsed,Progress} from './progress.tsx';
import {ProjectMenu} from './project-menu.tsx';
import {useRemembered,oneOf} from './remember.ts';
import {AiConfirmDialog,AiMark,type AiAsk} from './ai-confirm.tsx';
import {ResearchNotes,StoryCards} from './discovery-cards.tsx';
import {ImportDialog,PromptDialog} from './discovery-outside.tsx';
import {SavedStories} from './discovery-library.tsx';
import {IntelligentForm,type IntelligentRequest} from './discovery-intelligent.tsx';
import {confirmKey,refinements,researchProviders,type DiscoveryConversation,type CardText,type DiscoveryMessage,type DiscoveryMode,type StoryCard} from '../shared/discovery.ts';
import type {Provider,Route} from '../shared/creative.ts';
import type {Job} from '../shared/model.ts';

type Summary={id:string;title:string;created:number;updated:number};
type Target={number:number;title:string};
/** What is typed but not saved yet. The key makes sending the same text twice save it once. */
type Draft={text:string;key:string};
const path='/discovery/conversations';
const date=(ms:number)=>new Date(ms).toLocaleString([], {dateStyle:'medium',timeStyle:'short'});
const surpriseText='Surprise me with some story ideas.';
const meta=(m:DiscoveryMessage)=>m.role==='user'?'':m.origin==='imported'?'Imported':m.origin==='saved'?'From Saved Stories':m.origin==='restored'?'Restored':
  [m.route?.provider,m.route?.model,m.usage?`${m.usage.input??'?'} tokens in, ${m.usage.output??'?'} out`:''].filter(Boolean).join(' · ');
const isDrafts=(value:unknown)=>!!value&&typeof value==='object'&&Object.values(value).every(d=>typeof d?.text==='string'&&typeof d?.key==='string');

export function StoryDiscovery({online,route,limits,jobs,dnaJobs,openSettings,createProject}:{online:boolean;route:Route|null;limits:Provider[];jobs:Job[];dnaJobs:Job[];openSettings:()=>void;createProject:(card:CardText)=>void}){
  const [selected,setSelected]=useRemembered('discovery.conversation','',value=>typeof value==='string');
  const [drafts,setDrafts]=useRemembered<Record<string,Draft>>('discovery.drafts',{},isDrafts);
  const [query,setQuery]=useState('');
  const [list,setList]=useState<Summary[]|null>(null);
  const [talk,setTalk]=useState<DiscoveryConversation|null>(null);
  const [mode,setMode]=useRemembered<'auto'|'brainstorm'|'research'>('discovery.mode','auto',oneOf('auto','brainstorm','research'));
  const [kind,setKind]=useRemembered<'quick'|'intelligent'>('discovery.kind','quick',oneOf('quick','intelligent'));
  const [asking,setAsking]=useState<{ask:AiAsk;go:()=>void}|null>(null);
  const [outside,setOutside]=useState<{prompt:string}|'import'|null>(null);
  const [version,setVersion]=useState(0);
  const [view,setView]=useRemembered<'talk'|'saved'|'dna'>('discovery.view','talk',oneOf('talk','saved','dna'));
  const [refining,setRefining]=useState<Target|null>(null);
  const [custom,setCustom]=useState('');
  const [unsaving,setUnsaving]=useState<StoryCard|null>(null);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [listOpen,setListOpen]=useState(false);
  const [renaming,setRenaming]=useState<Summary|null>(null);
  const [deleting,setDeleting]=useState<Summary|null>(null);
  const working=useRef(false),input=useRef<HTMLTextAreaElement>(null),last=useRef<HTMLLIElement>(null);
  // Reload when a reply starts, moves on or ends.
  const progress=jobs.map(j=>j.id+j.state+j.stage).join();
  const message=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';

  useEffect(()=>{
    if(!online)return;
    let current=true;
    const wait=setTimeout(()=>void request<{conversations:Summary[]}>(path+(query.trim()?'?q='+encodeURIComponent(query.trim()):''))
      .then(data=>{if(current)setList(data.conversations);},e=>{if(current)setError(message(e));}),query?200:0);
    return()=>{current=false;clearTimeout(wait);};
  },[query,version,online,progress]);
  useEffect(()=>{
    if(!selected){setTalk(null);return;}
    if(!online)return;
    let current=true;
    void request<DiscoveryConversation>(path+'/'+selected).then(data=>{if(current)setTalk(data);},e=>{
      if(!current)return;
      // Deleted in another window: go back to a new discovery.
      if(message(e)==='Conversation not found.')setSelected('');else setError(message(e));
    });
    return()=>{current=false;};
  },[selected,version,online,progress]);
  const shown=talk&&talk.id===selected?talk:null;
  // A new reply is read from its start; your own message only needs to be in view.
  useEffect(()=>{last.current?.scrollIntoView({block:shown?.messages.at(-1)?.role==='assistant'?'start':'nearest'});},[shown?.messages.length]);

  // Screen readers are told when a reply arrives; on screen the reply itself shows it.
  const [announcement,setAnnouncement]=useState('');
  const seen=useRef({id:'',count:0});
  useEffect(()=>{
    if(!shown){setAnnouncement('');return;}
    const newest=shown.messages.at(-1);
    if(seen.current.id===shown.id&&shown.messages.length>seen.current.count&&newest?.role==='assistant')
      setAnnouncement(newest.cards.length?`Reply added: ${newest.cards.length} story idea${newest.cards.length===1?'':'s'}.`:'Reply added.');
    seen.current={id:shown.id,count:shown.messages.length};
  },[shown?.id,shown?.messages.length]);

  async function act(label:string,run:()=>Promise<void>){
    if(working.current)return;
    working.current=true;setBusy(label);setError('');
    try{await run();}catch(e){setError(message(e));}
    finally{working.current=false;setBusy('');setVersion(v=>v+1);}
  }
  const slot=selected||'new';
  const canResearch=!!route&&researchProviders.includes(route.provider);
  // Research is never quietly swapped for another provider or for made-up ideas.
  const blocked=mode==='research'&&!!route&&!canResearch;
  const draft=drafts[slot]??{text:'',key:''};
  const forget=(id:string)=>setDrafts(all=>{const {[id]:_,...rest}=all;return rest;});
  const choose=(id:string)=>{setSelected(id);setView('talk');setListOpen(false);setError('');if(!id)setTimeout(()=>input.current?.focus(),0);};
  const messages=shown?.messages??[];
  const waiting=messages.at(-1)?.role==='user'?messages.at(-1)!:null;
  const running=jobs.find(j=>j.state==='running');
  const writing=running&&running.conversation_id===selected?running:null;
  const failed=waiting&&shown?.job?.messageId===waiting.id&&shown.job.state!=='running'?shown.job:null;

  /** Saves what is typed and answers with the conversation it belongs to. */
  const store=async(text:string,key:string,refine:number|null=null,typed=true)=>{
    const saved=await request<{id:string}>(selected?path+'/'+selected+'/messages':path,{text,clientKey:key,...(refine?{refine}:{})});
    if(typed)forget(slot);
    if(!selected)setSelected(saved.id);
    return selected||saved.id;
  };
  const save=()=>{if(online&&draft.text.trim())void act('Saving your idea',async()=>{await store(draft.text,draft.key);});};
  /** Asks before the first request of a conversation, after a change of route, and after a usage limit. */
  const confirmed=(how:DiscoveryMode,go:(confirmLimit:boolean)=>void,sent='Your message and a short summary of this conversation are sent. Nothing else from your projects.')=>{
    if(!route)return;
    const limited=limits.includes(route.provider),web=how==='research';
    if(!limited&&talk?.id===selected&&selected&&talk.confirmedRoute===confirmKey(route,how)){go(false);return;}
    setAsking({ask:{title:'Send to AI?',route:[route.provider,route.model,route.reasoning].join(' · '),provider:route.provider,
      lines:[sent,
        ...(web?[route.provider+' will search the web, so words from your idea go into search queries. This uses more of your allowance.']:[]),
        'You are asked again only if the provider, model or Research mode changes.'],
      ...(limited?{warn:route.provider+' reported a usage limit. Confirm to try again.'}:{}),confirm:'Send'},go:()=>go(limited)});
  };
  const reply=(how:DiscoveryMode,message?:{text:string;key:string;refine?:number|null;typed?:boolean})=>{
    if(!online||!route||running||how==='research'&&!canResearch)return;
    confirmed(how,confirmLimit=>void act('Sending',async()=>{
      const id=message?await store(message.text,message.key,message.refine,message.typed):selected;
      await request(path+'/'+id+'/reply',{mode:how,confirmRoute:confirmKey(route,how),confirmLimit});
    }));
  };
  /** A new conversation with the form's settings, then an ordinary reply in it. */
  const discover=(settings:IntelligentRequest)=>{
    if(!online||!route||running)return;
    confirmed('auto',confirmLimit=>void act('Starting discovery',async()=>{
      const {id}=await request<{id:string}>(path,{intelligent:settings,clientKey:crypto.randomUUID()});
      setSelected(id);
      await request(path+'/'+id+'/reply',{mode:'auto',confirmRoute:confirmKey(route,'auto'),confirmLimit});
    }),settings.profiles.length?'Your settings and the Story DNA of the profiles you ticked are sent. Your reference texts and recordings are not.':'Your settings are sent. Nothing from your projects.');
  };
  const restore=(card:StoryCard)=>void act('Restoring the version',async()=>{await request(path+'/'+selected+'/restore',{revisionId:card.id});});
  const superseded=(card:StoryCard)=>messages.some(m=>m.cards.some(c=>c.ideaId===card.ideaId&&c.number>card.number));
  const send=()=>{if(!route)save();else if(draft.text.trim()&&!blocked)reply(mode,draft);};
  const surprise=()=>reply('surprise',draft.text.trim()?draft:{text:surpriseText,key:crypto.randomUUID()});
  /** A quick change or the user's own words about one card. Without an AI it is only saved, ready for Copy Discovery Prompt. */
  const refineCard=(text:string,refine:number|null)=>{
    const message={text,key:crypto.randomUUID(),refine,typed:false};
    setRefining(null);setCustom('');
    if(route)reply('auto',message);
    else void act('Saving your request',async()=>{await store(message.text,message.key,refine,false);});
  };
  const unsave=(savedId:string)=>void act('Removing the saved story',async()=>{await request('/discovery/stories/'+savedId,undefined,'DELETE');setUnsaving(null);});
  /** Saved again to remove it, after a warning when the saved copy has edits of its own. */
  const toggleSave=(card:StoryCard)=>{
    if(!card.savedId)void act('Saving the story',async()=>{await request('/discovery/stories',{revisionId:card.id});});
    else if(card.savedEdited)setUnsaving(card);
    else unsave(card.savedId);
  };
  const copyPrompt=()=>void act('Preparing the prompt',async()=>{
    const id=draft.text.trim()?await store(draft.text,draft.key):selected;
    const {prompt}=await request<{prompt:string}>('/discovery/prompt',{mode,...(id?{conversationId:id}:{})});
    setOutside({prompt});
  });

  return <section className="discovery">
    <div className="line discovery-head"><div><span className="eyebrow">YOUR IDEAS</span><h1>Story Discovery</h1></div>
      <button type="button" className="discovery-toggle" aria-expanded={listOpen} aria-controls="discovery-list" onClick={()=>setListOpen(!listOpen)}><MessagesSquare size={16}/> Conversations</button></div>
    {error&&<p className="error" role="alert">{error}</p>}
    <p className="visually-hidden" role="status">{announcement}</p>
    <div className="discovery-layout">
      <aside id="discovery-list" className={'panel discovery-list'+(listOpen?' open':'')} aria-label="Conversations">
        <button type="button" className="primary" disabled={!!busy} onClick={()=>choose('')}><Plus size={16}/> New Discovery</button>
        <button type="button" aria-pressed={view==='saved'} onClick={()=>{setView(view==='saved'?'talk':'saved');setListOpen(false);setError('');}}><Bookmark size={16}/> Saved Stories</button>
        <button type="button" aria-pressed={view==='dna'} onClick={()=>{setView(view==='dna'?'talk':'dna');setListOpen(false);setError('');}}><Dna size={16}/> Story DNA</button>
        <input type="search" aria-label="Search conversations" placeholder="Search conversations" maxLength={200} value={query} onChange={e=>setQuery(e.target.value)}/>
        {list===null?(error?null:<Progress label="Loading conversations"/>)
          :list.length?<ul>{list.map(c=><li key={c.id} className={c.id===selected&&view==='talk'?'selected':undefined}>
              <button type="button" className="discovery-open" aria-current={c.id===selected||undefined} disabled={!!busy} onClick={()=>choose(c.id)}><strong>{c.title}</strong><small>{date(c.updated)}</small></button>
              <ProjectMenu title={c.title} editLabel="Rename" onEdit={()=>{setError('');setRenaming(c);}} onDelete={()=>{setError('');setDeleting(c);}}/>
            </li>)}</ul>
          :<p className="muted">{query.trim()?'No conversation matches.':'No conversations yet.'}</p>}
      </aside>
      {view==='dna'?<StoryDna online={online} route={route} limits={limits} jobs={dnaJobs} openSettings={openSettings}/>
      :view==='saved'?<SavedStories online={online} createProject={createProject} openSource={choose} keepRefining={(id,card)=>{choose(id);setVersion(v=>v+1);setRefining(card);}}/>
      :<div className="panel discovery-talk">
        <h2>{shown?shown.title:selected?'Opening conversation':'New discovery'}</h2>
        {selected&&!shown&&!error&&<Progress label="Opening conversation"/>}
        {!selected&&<div className="segments discovery-kind" role="group" aria-label="Discovery type">{([['quick','Quick'],['intelligent','Intelligent']] as const).map(([id,label])=>
          <button key={id} type="button" aria-pressed={kind===id} onClick={()=>setKind(id)}>{label}</button>)}</div>}
        {!selected&&<p className="muted">{kind==='quick'?'Start with a half-formed idea, a place, a character or a question. No project is needed.':'Choose a direction, add your Story DNA if you like, and get fully developed ideas. You keep talking to them in the chat.'}</p>}
        {!selected&&kind==='intelligent'&&<>{busy&&<Progress label={busy}/>}
          <IntelligentForm disabled={!online||!!busy||!!running} hasRoute={!!route} version={version} discover={discover} manage={()=>{setView('dna');setError('');}}/></>}
        {shown&&<ol className="discovery-messages">{messages.map((m,i)=><li key={m.id} className={m.role} ref={i===messages.length-1?last:undefined}>
          {m.content&&<p>{m.content}</p>}
          {m.research&&<ResearchNotes research={m.research}/>}
          {!!m.cards.length&&<StoryCards cards={m.cards} disabled={!online||!!busy} canRefine={!running} superseded={superseded} onRestore={restore}
            onSave={toggleSave} onRefine={card=>{setCustom('');setRefining(card);}} onCreate={createProject}/>}
          {m.note&&<p className="muted">{m.note}</p>}
          <small>{[meta(m),date(m.created)].filter(Boolean).join(' · ')}</small></li>)}</ol>}
        {writing&&<div className="discovery-status" role="status"><Progress label={writing.stage}/><small><Elapsed job={writing}/></small>
          <button type="button" disabled={!online||!!busy} onClick={()=>void act('Cancelling',async()=>{await request('/jobs/'+writing.id+'/cancel',{});})}>Cancel reply</button></div>}
        {waiting&&!writing&&route&&<div className="discovery-status">
          {failed&&<p className="error" role="alert">{failed.detail}</p>}
          <button type="button" disabled={!online||!!busy||!!running||blocked} onClick={()=>reply(mode)}><AiMark/>{failed?'Try again':'Get reply'}</button></div>}
        {(selected||kind==='quick')&&<form className="discovery-composer" onSubmit={e=>{e.preventDefault();send();}}>
          {busy&&<Progress label={busy}/>}
          <div className="line">
            <div className="segments" role="group" aria-label="Mode">{([['auto','Automatic'],['brainstorm','Brainstorm'],['research','Research']] as const).map(([id,label])=>
              <button key={id} type="button" aria-pressed={mode===id} onClick={()=>setMode(id)}>{label}</button>)}</div>
            <button type="button" disabled={!online||!!busy||!route||!!running} onClick={surprise}><AiMark/>Surprise me</button>
          </div>
          {mode==='research'&&<p className="discovery-research-note" role="status">{canResearch?'Claude Code searches the web and shows the pages it found.'
            :'Live research needs Claude Code. Choose it for Story Discovery in Settings, or use Copy Discovery Prompt with an assistant that can search.'}</p>}
          <textarea ref={input} aria-label="Your story idea" rows={3} maxLength={4000} value={draft.text} disabled={!!busy}
            placeholder={selected?'Add to this idea…':'A lighthouse keeper hears the sea answer back…'}
            onChange={e=>{const text=e.target.value;if(text)setDrafts(all=>({...all,[slot]:{text,key:crypto.randomUUID()}}));else forget(slot);}}
            onKeyDown={e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();send();}}}/>
          <div className="line">
            <small>{route?<>{[route.provider,route.model,route.reasoning].join(' · ')} · <button type="button" className="text-button" onClick={openSettings}>Change</button></>
              :<>No AI is chosen, so ideas are only saved. <button type="button" className="text-button" onClick={openSettings}>Choose in Settings</button></>}
              {running&&!writing?' · Another reply is being written.':''}</small>
            <button type="submit" className="primary" disabled={!online||!!busy||!draft.text.trim()||!!route&&(!!running||blocked)}>{route?<><AiMark/>Send</>:'Save idea'}</button></div>
          <div className="inline discovery-outside">
            <button type="button" className="text-button" disabled={!online||!!busy} onClick={()=>{armCopy();copyPrompt();}}>Copy Discovery Prompt</button>
            <button type="button" className="text-button" disabled={!online||!!busy||!!writing} onClick={()=>setOutside('import')}>Import AI Response</button></div>
        </form>}
      </div>}
    </div>
    {refining&&<Dialog title={`Refine #${refining.number}: ${refining.title}`} close={()=>setRefining(null)}>
      <form className="form dialog-form" onSubmit={e=>{e.preventDefault();if(custom.trim())refineCard(`For #${refining.number}: ${custom.trim()}`,refining.number);}}>
        <div className="segments">{refinements.map(([label,text])=><button key={label} type="button" disabled={!online||!!busy||!!running}
          onClick={()=>refineCard(text.replace('#n','#'+refining.number),label==='Similar stories'?null:refining.number)}>{label}</button>)}</div>
        <label>Or describe the change<textarea rows={3} maxLength={3900} value={custom} onChange={e=>setCustom(e.target.value)}/></label>
        <p className="muted">{route?'The earlier version is kept.':'No AI is chosen. Your request is saved, ready for Copy Discovery Prompt.'}</p>
        <button type="submit" className="primary" disabled={!online||!!busy||!custom.trim()||!!route&&!!running}>{route?<><AiMark/>Send</>:'Save request'}</button>
      </form>
    </Dialog>}
    {unsaving&&<Dialog title="Remove saved story?" close={()=>setUnsaving(null)}>
      <div className="form dialog-form"><p>You edited <strong>{unsaving.title}</strong> in Saved Stories. Removing it discards those edits.</p>
        <div className="inline"><button type="button" onClick={()=>setUnsaving(null)}>Cancel</button>
          <button type="button" className="danger" disabled={!online||!!busy} onClick={()=>unsave(unsaving.savedId!)}>Remove</button></div>
      </div>
    </Dialog>}
    {asking&&<AiConfirmDialog ask={asking.ask} confirmLabel="Send" onCancel={()=>setAsking(null)} onConfirm={()=>{const {go}=asking;setAsking(null);go();}}/>}
    {outside==='import'?<ImportDialog conversationId={selected} online={online} close={()=>setOutside(null)} done={id=>{setOutside(null);setSelected(id);setVersion(v=>v+1);}}/>
      :outside&&<PromptDialog prompt={outside.prompt} close={()=>setOutside(null)}/>}
    {renaming&&<Dialog title="Rename conversation" close={()=>setRenaming(null)}>
      <form className="form dialog-form" onSubmit={e=>{e.preventDefault();const title=new FormData(e.currentTarget).get('title');
        void act('Renaming conversation',async()=>{await request(path+'/'+renaming.id,{title});setRenaming(null);});}}>
        <label>Conversation title<input name="title" maxLength={100} required autoFocus defaultValue={renaming.title}/></label>
        <button type="submit" className="primary" disabled={!online||!!busy}>Save</button>
        {busy&&<Progress label={busy}/>}
        {error&&<p className="error" role="alert">{error}</p>}
      </form>
    </Dialog>}
    {deleting&&<Dialog title="Delete conversation?" close={()=>setDeleting(null)}>
      <div className="form dialog-form"><p>Delete <strong>{deleting.title}</strong> and its messages? This cannot be undone. Projects are not affected.</p>
        <div className="inline"><button type="button" onClick={()=>setDeleting(null)}>Cancel</button>
          <button type="button" className="danger" disabled={!online||!!busy} onClick={()=>void act('Deleting conversation',async()=>{
            await request(path+'/'+deleting.id,undefined,'DELETE');
            forget(deleting.id);if(selected===deleting.id)setSelected('');setDeleting(null);
          })}><Trash2 size={16}/> Delete</button></div>
        {busy&&<Progress label={busy}/>}
        {error&&<p className="error" role="alert">{error}</p>}
      </div>
    </Dialog>}
  </section>;
}
