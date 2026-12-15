import {useEffect,useState} from 'react';
import {request} from './api.ts';
import {Dialog} from './dialog.tsx';
import {Progress} from './progress.tsx';
import {StoryBody} from './discovery-cards.tsx';
import {storyTypes,type CardText,type SavedStory} from '../shared/discovery.ts';

const path='/discovery/stories';
type Library={stories:SavedStory[];genres:string[]};

export function SavedStories({online,openSource,keepRefining,createProject}:{online:boolean;openSource:(conversationId:string)=>void;createProject:(card:CardText)=>void;
  keepRefining:(conversationId:string,card:{number:number;title:string})=>void}){
  const [query,setQuery]=useState(''),[genre,setGenre]=useState(''),[type,setType]=useState('');
  const [library,setLibrary]=useState<Library|null>(null);
  const [version,setVersion]=useState(0),[busy,setBusy]=useState(''),[error,setError]=useState('');
  const [editing,setEditing]=useState<SavedStory|null>(null),[deleting,setDeleting]=useState<SavedStory|null>(null);
  const message=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';

  useEffect(()=>{
    if(!online)return;
    let current=true;
    const filters=new URLSearchParams(Object.entries({q:query.trim(),genre,type}).filter(([,v])=>v));
    const wait=setTimeout(()=>void request<Library>(path+(filters.size?'?'+filters:''))
      .then(data=>{if(current)setLibrary(data);},e=>{if(current)setError(message(e));}),query?200:0);
    return()=>{current=false;clearTimeout(wait);};
  },[query,genre,type,version,online]);

  async function act(label:string,run:()=>Promise<void>){
    if(busy)return;
    setBusy(label);setError('');
    try{await run();}catch(e){setError(message(e));}
    finally{setBusy('');setVersion(v=>v+1);}
  }
  const refine=(story:SavedStory)=>void act('Opening the story',async()=>{
    const {conversationId,number}=await request<{conversationId:string;number:number}>(path+'/'+story.id+'/refine',{});
    keepRefining(conversationId,{number,title:story.card.title});
  });

  return <div className="panel discovery-talk discovery-library">
    <h2>Saved Stories</h2>
    <div className="discovery-filters">
      <input type="search" aria-label="Search saved stories" placeholder="Search saved stories" maxLength={200} value={query} onChange={e=>setQuery(e.target.value)}/>
      <select aria-label="Genre" value={genre} onChange={e=>setGenre(e.target.value)}><option value="">All genres</option>
        {[...new Set([...(library?.genres??[]),...(genre?[genre]:[])])].map(g=><option key={g}>{g}</option>)}</select>
      <select aria-label="Type" value={type} onChange={e=>setType(e.target.value)}><option value="">All types</option>{storyTypes.map(t=><option key={t}>{t}</option>)}</select>
    </div>
    {busy&&<Progress label={busy}/>}
    {error&&!editing&&!deleting&&<p className="error" role="alert">{error}</p>}
    {!library?(error?null:<Progress label="Loading saved stories"/>)
      :library.stories.length?<ul className="discovery-cards">{library.stories.map(story=><li key={story.id}>
          <StoryBody card={story.card} label={'Saved story: '+story.card.title} note={[story.edited?'Edited':'',story.conversationId?'':'Conversation deleted'].filter(Boolean).join(' · ')}>
            <button type="button" onClick={()=>createProject(story.card)}>Create Project</button>
            <button type="button" disabled={!online||!!busy} onClick={()=>refine(story)}>Keep refining</button>
            {story.conversationId&&<button type="button" onClick={()=>openSource(story.conversationId!)}>Source conversation</button>}
            <button type="button" disabled={!!busy} onClick={()=>{setError('');setEditing(story);}}>Edit</button>
            <button type="button" className="danger" disabled={!!busy} onClick={()=>{setError('');setDeleting(story);}}>Delete</button>
          </StoryBody>
        </li>)}</ul>
      :<p className="muted">{query.trim()||genre||type?'No saved story matches.':'Nothing saved yet. Press Save on a story card to keep it here.'}</p>}
    {editing&&<Dialog title="Edit saved story" close={()=>setEditing(null)}>
      <form className="form dialog-form" onSubmit={e=>{e.preventDefault();const form=Object.fromEntries(new FormData(e.currentTarget));
        void act('Saving changes',async()=>{await request(path+'/'+editing.id,{...form,durationSeconds:Number(form.durationSeconds)||0});setEditing(null);});}}>
        <label>Title<input name="title" maxLength={120} required autoFocus defaultValue={editing.card.title}/></label>
        <label>Premise<textarea name="premise" rows={4} maxLength={1200} required defaultValue={editing.card.premise}/></label>
        <label>Genre<input name="genre" maxLength={60} defaultValue={editing.card.genre}/></label>
        <label>Hook<textarea name="hook" rows={2} maxLength={400} defaultValue={editing.card.hook}/></label>
        <label>Type<select name="type" defaultValue={editing.card.type}>{storyTypes.map(t=><option key={t}>{t}</option>)}</select></label>
        <label>Details<textarea name="details" rows={3} maxLength={2000} defaultValue={editing.card.details}/></label>
        <label>Length in seconds (0 if undecided)<input name="durationSeconds" type="number" min={0} max={600} step={1} defaultValue={editing.card.durationSeconds}/></label>
        <p className="muted">This changes the saved story. Its conversation keeps what was written there.</p>
        <button type="submit" className="primary" disabled={!online||!!busy}>Save changes</button>
        {error&&<p className="error" role="alert">{error}</p>}
      </form>
    </Dialog>}
    {deleting&&<Dialog title="Delete saved story?" close={()=>setDeleting(null)}>
      <div className="form dialog-form"><p>Delete <strong>{deleting.card.title}</strong> from Saved Stories? Its conversation and your projects are not affected.</p>
        <div className="inline"><button type="button" onClick={()=>setDeleting(null)}>Cancel</button>
          <button type="button" className="danger" disabled={!online||!!busy} onClick={()=>void act('Deleting story',async()=>{await request(path+'/'+deleting.id,undefined,'DELETE');setDeleting(null);})}>Delete</button></div>
        {error&&<p className="error" role="alert">{error}</p>}
      </div>
    </Dialog>}
  </div>;
}
