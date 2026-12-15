import {useEffect,useRef,useState} from 'react';
import {MessagesSquare,Plus,Trash2} from 'lucide-react';
import {request} from './api.ts';
import {Dialog} from './dialog.tsx';
import {Progress} from './progress.tsx';
import {ProjectMenu} from './project-menu.tsx';
import {useRemembered} from './remember.ts';

type Summary={id:string;title:string;created:number;updated:number};
type Conversation=Summary&{messages:{id:string;role:string;content:string;created:number}[]};
/** What is typed but not saved yet. The key makes sending the same text twice save it once. */
type Draft={text:string;key:string};
const path='/discovery/conversations';
const date=(ms:number)=>new Date(ms).toLocaleString([], {dateStyle:'medium',timeStyle:'short'});
const isDrafts=(value:unknown)=>!!value&&typeof value==='object'&&Object.values(value).every(d=>typeof d?.text==='string'&&typeof d?.key==='string');

export function StoryDiscovery({online}:{online:boolean}){
  const [selected,setSelected]=useRemembered('discovery.conversation','',value=>typeof value==='string');
  const [drafts,setDrafts]=useRemembered<Record<string,Draft>>('discovery.drafts',{},isDrafts);
  const [query,setQuery]=useState('');
  const [list,setList]=useState<Summary[]|null>(null);
  const [talk,setTalk]=useState<Conversation|null>(null);
  const [version,setVersion]=useState(0);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const [listOpen,setListOpen]=useState(false);
  const [renaming,setRenaming]=useState<Summary|null>(null);
  const [deleting,setDeleting]=useState<Summary|null>(null);
  const working=useRef(false),input=useRef<HTMLTextAreaElement>(null),last=useRef<HTMLLIElement>(null);
  const message=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';

  useEffect(()=>{
    if(!online)return;
    let current=true;
    const wait=setTimeout(()=>void request<{conversations:Summary[]}>(path+(query.trim()?'?q='+encodeURIComponent(query.trim()):''))
      .then(data=>{if(current)setList(data.conversations);},e=>{if(current)setError(message(e));}),query?200:0);
    return()=>{current=false;clearTimeout(wait);};
  },[query,version,online]);
  useEffect(()=>{
    if(!selected){setTalk(null);return;}
    if(!online)return;
    let current=true;
    void request<Conversation>(path+'/'+selected).then(data=>{if(current)setTalk(data);},e=>{
      if(!current)return;
      // Deleted in another window: go back to a new discovery.
      if(message(e)==='Conversation not found.')setSelected('');else setError(message(e));
    });
    return()=>{current=false;};
  },[selected,version,online]);
  const shown=talk&&talk.id===selected?talk:null;
  useEffect(()=>{last.current?.scrollIntoView({block:'nearest'});},[shown?.messages.length]);

  async function act(label:string,run:()=>Promise<void>){
    if(working.current)return;
    working.current=true;setBusy(label);setError('');
    try{await run();}catch(e){setError(message(e));}
    finally{working.current=false;setBusy('');setVersion(v=>v+1);}
  }
  const slot=selected||'new';
  const draft=drafts[slot]??{text:'',key:''};
  const forget=(id:string)=>setDrafts(all=>{const {[id]:_,...rest}=all;return rest;});
  const choose=(id:string)=>{setSelected(id);setListOpen(false);setError('');if(!id)setTimeout(()=>input.current?.focus(),0);};
  const save=()=>{
    if(!online||!draft.text.trim())return;
    void act('Saving your idea',async()=>{
      const body={text:draft.text,clientKey:draft.key};
      const saved=await request<{id:string}>(selected?path+'/'+selected+'/messages':path,body);
      forget(slot);
      if(!selected)setSelected(saved.id);
    });
  };

  return <section className="discovery">
    <div className="line discovery-head"><div><span className="eyebrow">YOUR IDEAS</span><h1>Story Discovery</h1></div>
      <button type="button" className="discovery-toggle" aria-expanded={listOpen} aria-controls="discovery-list" onClick={()=>setListOpen(!listOpen)}><MessagesSquare size={16}/> Conversations</button></div>
    {error&&<p className="error" role="alert">{error}</p>}
    <div className="discovery-layout">
      <aside id="discovery-list" className={'panel discovery-list'+(listOpen?' open':'')} aria-label="Conversations">
        <button type="button" className="primary" disabled={!!busy} onClick={()=>choose('')}><Plus size={16}/> New Discovery</button>
        <input type="search" aria-label="Search conversations" placeholder="Search conversations" maxLength={200} value={query} onChange={e=>setQuery(e.target.value)}/>
        {list===null?(error?null:<Progress label="Loading conversations"/>)
          :list.length?<ul>{list.map(c=><li key={c.id} className={c.id===selected?'selected':undefined}>
              <button type="button" className="discovery-open" aria-current={c.id===selected||undefined} disabled={!!busy} onClick={()=>choose(c.id)}><strong>{c.title}</strong><small>{date(c.updated)}</small></button>
              <ProjectMenu title={c.title} editLabel="Rename" onEdit={()=>{setError('');setRenaming(c);}} onDelete={()=>{setError('');setDeleting(c);}}/>
            </li>)}</ul>
          :<p className="muted">{query.trim()?'No conversation matches.':'No conversations yet.'}</p>}
      </aside>
      <div className="panel discovery-talk">
        <h2>{shown?shown.title:selected?'Opening conversation':'New discovery'}</h2>
        {selected&&!shown&&!error&&<Progress label="Opening conversation"/>}
        {!selected&&<p className="muted">Start with a half-formed idea, a place, a character or a question. No project is needed.</p>}
        {shown&&<ol className="discovery-messages">{shown.messages.map((m,i)=><li key={m.id} ref={i===shown.messages.length-1?last:undefined}>
          <p>{m.content}</p><small>{date(m.created)}</small></li>)}</ol>}
        <form className="discovery-composer" onSubmit={e=>{e.preventDefault();save();}}>
          {busy&&<Progress label={busy}/>}
          <textarea ref={input} aria-label="Your story idea" rows={3} maxLength={4000} value={draft.text} disabled={!!busy}
            placeholder={selected?'Add to this idea…':'A lighthouse keeper hears the sea answer back…'}
            onChange={e=>{const text=e.target.value;if(text)setDrafts(all=>({...all,[slot]:{text,key:crypto.randomUUID()}}));else forget(slot);}}
            onKeyDown={e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();save();}}}/>
          <div className="line"><small>AI replies are not connected yet. What you write is saved on this computer.</small>
            <button type="submit" className="primary" disabled={!online||!!busy||!draft.text.trim()}>Save idea</button></div>
        </form>
      </div>
    </div>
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
