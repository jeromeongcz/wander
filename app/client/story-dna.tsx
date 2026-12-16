import {useEffect,useRef,useState} from 'react';
import {Archive,ArchiveRestore,ArrowLeft,Copy,Dna,Download,FileVideo,Pencil,Plus,Trash2,Upload} from 'lucide-react';
import {request} from './api.ts';
import {copyText} from './copy-text.ts';
import {Dialog} from './dialog.tsx';
import {Progress} from './progress.tsx';
import {useRemembered} from './remember.ts';
import {AiConfirmDialog,AiMark,type AiAsk} from './ai-confirm.tsx';
import {routeKey} from '../shared/discovery.ts';
import {dnaLanguages,dnaLimits as limits,splitReferences,type DnaLanguage,type DnaProfile,type DnaReference,type DnaStatus,type DnaSummary} from '../shared/story-dna.ts';
import type {Provider,Route} from '../shared/creative.ts';
import type {Job} from '../shared/model.ts';

const path='/discovery/dna';
const labels:Record<DnaStatus,string>={draft:'Draft',processing:'Building',ready:'Ready','needs-update':'Needs update',failed:'Not finished',archived:'Archived'};
const Status=({value}:{value:DnaStatus})=><span className="dna-status" data-status={value}>{labels[value]}</span>;
const count=(n:number)=>`${n} reference${n===1?'':'s'}`;
const made={ai:'Made by AI',edited:'Edited by you',restored:'Restored'};
const date=(ms:number)=>new Date(ms).toLocaleString([], {dateStyle:'medium',timeStyle:'short'});
const clock=(seconds:number)=>`${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;
function state(r:DnaReference){
  if(r.media&&r.media.state!=='ready')return {queued:'Waiting to transcribe',transcribing:'Transcribing',failed:'Not transcribed',cancelled:'Cancelled'}[r.media.state];
  return r.excluded?'Left out':r.analyzed?'Read':r.error?'Could not be read':'Not read yet';
}
const transcribing=(r:DnaReference)=>r.media?.state==='queued'||r.media?.state==='transcribing';
type Open={kind:'new'}|{kind:'rename'}|{kind:'add'}|{kind:'media'}|{kind:'view';ref:DnaReference}|{kind:'remove';ref:DnaReference}|{kind:'edit'}|{kind:'delete'};

/** Story DNA profiles, inside Story Discovery: reference stories in, reusable storytelling guidance out. */
export function StoryDna({online,route,limits:paused,jobs,openSettings}:{online:boolean;route:Route|null;limits:Provider[];jobs:Job[];openSettings:()=>void}){
  const [selected,setSelected]=useRemembered('discovery.dna','',value=>typeof value==='string');
  const [profiles,setProfiles]=useState<DnaSummary[]|null>(null);
  const [loaded,setLoaded]=useState<DnaProfile|null>(null);
  const [archived,setArchived]=useState(false);
  const [open,setOpen]=useState<Open|null>(null);
  const [asking,setAsking]=useState<{ask:AiAsk;go:()=>void}|null>(null);
  const [version,setVersion]=useState(0),[busy,setBusy]=useState(''),[error,setError]=useState('');
  const working=useRef(false);
  const progress=jobs.map(j=>j.id+j.state+j.stage).join();
  const message=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';

  useEffect(()=>{
    if(!online)return;
    let current=true;
    void request<{profiles:DnaSummary[]}>(path).then(data=>{if(current)setProfiles(data.profiles);},e=>{if(current)setError(message(e));});
    if(selected)void request<DnaProfile>(path+'/'+selected).then(data=>{if(current)setLoaded(data);},e=>{
      if(!current)return;
      if(message(e)==='Story DNA profile not found.')setSelected('');else setError(message(e));
    });
    else setLoaded(null);
    return()=>{current=false;};
  },[selected,version,online,progress]);
  const profile=loaded&&loaded.id===selected?loaded:null;
  const base=path+'/'+selected;

  async function act(label:string,run:()=>Promise<void>){
    if(working.current)return;
    working.current=true;setBusy(label);setError('');
    try{await run();}catch(e){setError(message(e));}
    finally{working.current=false;setBusy('');setVersion(v=>v+1);}
  }
  const show=(what:Open)=>{setError('');setOpen(what);};
  const close=()=>{setError('');setOpen(null);};
  const running=jobs.find(j=>j.state==='running'&&j.process==='story-dna');
  const building=profile?.job?.state==='running'?running??null:null;
  const included=profile?.references.filter(r=>!r.excluded&&r.text)??[];
  const mediaJob=(r:DnaReference)=>transcribing(r)?jobs.find(j=>j.state==='running'&&j.name==='Transcribing reference'):undefined;
  const unread=included.filter(r=>!r.analyzed).length;

  /** Every build is confirmed first: reference text leaves this computer. */
  const build=(more:{referenceId?:string;recombine?:boolean;reanalyze?:boolean}={})=>{
    if(!route||!profile)return;
    const sending=more.reanalyze?included.length:unread;
    const limited=paused.includes(route.provider);
    setAsking({ask:{title:'Build Story DNA?',route:[route.provider,route.model,route.reasoning].join(' · '),provider:route.provider,
      lines:[sending?`The text of ${count(sending)} is sent to ${route.provider} to be read.${more.reanalyze?'':' References already read are not sent again.'}`
          :'Every reference has been read already. Only the saved readings are sent, not the texts.',
        sending?`${sending+1} requests: one for each reference, then one to combine them.`:'1 request, to combine them.',
        ...(profile.revision?['Your current version is kept under Earlier versions.']:[])],
      ...(limited?{warn:route.provider+' reported a usage limit. Confirm to try again.'}:{}),confirm:'Send'},
      go:()=>void act('Starting',async()=>{await request(base+'/build',{...more,confirmRoute:routeKey(route),confirmLimit:limited});})});
  };
  const problem=error&&<p className="error" role="alert">{error}</p>;
  const listed=(profiles??[]).filter(p=>(p.status==='archived')===archived);
  const archivedCount=(profiles??[]).filter(p=>p.status==='archived').length;

  return <section className="panel discovery-talk dna" aria-label="Story DNA">
    {!open&&problem}
    {!selected?<>
      <div className="line"><h2>Story DNA</h2><button type="button" className="primary" disabled={!online||!!busy} onClick={()=>show({kind:'new'})}><Plus size={16}/> New profile</button></div>
      <p className="muted">Add stories or narration you like. WanderHub learns how they are told, so new ideas can use the same techniques without copying them.</p>
      {profiles===null?(error?null:<Progress label="Loading profiles"/>)
        :listed.length?<ul className="dna-list">{listed.map(p=><li key={p.id}>
            <button type="button" onClick={()=>{setError('');setSelected(p.id);}}><Dna size={18} aria-hidden="true"/>
              <span><strong>{p.name}</strong><small>{[count(p.references),p.description].filter(Boolean).join(' · ')}</small></span><Status value={p.status}/></button></li>)}</ul>
        :<p className="muted">{archived?'No archived profiles.':'No profiles yet.'}</p>}
      {(archivedCount>0||archived)&&<button type="button" className="text-button" onClick={()=>setArchived(!archived)}>{archived?'Back to profiles':`Archived (${archivedCount})`}</button>}
    </>:!profile?(error?<button type="button" onClick={()=>setSelected('')}>All profiles</button>:<Progress label="Opening profile"/>):<>
      <button type="button" className="text-button dna-back" onClick={()=>{setError('');setSelected('');}}><ArrowLeft size={16}/> All profiles</button>
      <div className="dna-head"><h2>{profile.name}</h2><Status value={profile.status}/></div>
      {profile.description&&<p className="muted">{profile.description}</p>}
      <div className="dna-actions">
        <button type="button" disabled={!online||!!busy} onClick={()=>show({kind:'rename'})}><Pencil size={15}/> Rename</button>
        <button type="button" disabled={!online||!!busy} onClick={()=>void act('Duplicating',async()=>{const {id}=await request<{id:string}>(base+'/duplicate',{});setSelected(id);})}><Copy size={15}/> Duplicate</button>
        <button type="button" disabled={!online||!!busy} onClick={()=>void act('Saving',async()=>{await request(base,{archived:profile.status!=='archived'});})}>{profile.status==='archived'?<><ArchiveRestore size={15}/> Unarchive</>:<><Archive size={15}/> Archive</>}</button>
        <button type="button" className="danger" disabled={!online||!!busy||!!building} onClick={()=>show({kind:'delete'})}><Trash2 size={15}/> Delete profile</button>
      </div>

      <div className="dna-block">
        <div className="line"><h3>References</h3></div>
        <div className="dna-actions">
          <button type="button" disabled={!online||!!busy} onClick={()=>show({kind:'add'})}><Plus size={16}/> Add references</button>
          <button type="button" disabled={!online||!!busy} onClick={()=>show({kind:'media'})}><FileVideo size={16}/> Add videos or audio</button>
        </div>
        {profile.references.length?<ul className="dna-refs" aria-label="References">{profile.references.map(r=><li key={r.id} data-excluded={r.excluded}>
            <div><strong>{r.title}</strong><small>{[state(r),r.media?`${r.media.kind==='video'?'Video':'Audio'} · ${clock(r.media.duration)} · ${r.media.language}`:'',r.edited?'Corrected':''].filter(Boolean).join(' · ')}</small>
              {r.error&&!r.analyzed&&!r.excluded&&<small className="error">{r.error}</small>}
              {r.media&&(r.media.state==='failed'||r.media.state==='cancelled')&&r.media.detail&&<small className="error">{r.media.detail}</small>}
              {(job=>job&&<Progress label={job.stage} done={job.stage==='Transcribing'?job.done:null} total={job.stage==='Transcribing'?job.total:null}/>)(mediaJob(r))}</div>
            <div className="dna-ref-actions">
              {transcribing(r)&&<button type="button" disabled={!online||!!busy} onClick={()=>void act('Cancelling',async()=>{await request(base+'/references/'+r.id+'/cancel',{});})}>Cancel</button>}
              {r.media?.hasFile&&(r.media.state==='failed'||r.media.state==='cancelled')&&<button type="button" disabled={!online||!!busy} onClick={()=>void act('Starting',async()=>{await request(base+'/references/'+r.id+'/transcribe',{language:r.media!.language,replaceCorrections:false});})}>Retry</button>}
              {r.error&&!r.analyzed&&!r.excluded&&<button type="button" disabled={!online||!!busy||!route||!!running} onClick={()=>build({referenceId:r.id})}><AiMark/>Retry</button>}
              <button type="button" onClick={()=>show({kind:'view',ref:r})}>View</button>
              <button type="button" className="icon" aria-label={'Remove '+r.title} disabled={!online||!!busy} onClick={()=>show({kind:'remove',ref:r})}><Trash2 size={16}/></button>
            </div></li>)}</ul>
          :<p className="muted">No references yet. Paste a story or transcript, or choose text files.</p>}
      </div>

      <div className="dna-block">
        <div className="line"><h3>DNA</h3>{profile.revision&&<small className="muted">Version {profile.revision.number} · {made[profile.revision.origin]}</small>}</div>
        {building?<div className="discovery-status" role="status"><Progress label={building.stage} done={building.done} total={building.total}/>
            <button type="button" disabled={!online||!!busy} onClick={()=>void act('Cancelling',async()=>{await request('/jobs/'+building.id+'/cancel',{});})}>Cancel</button></div>
          :profile.job&&profile.job.state!=='completed'&&profile.job.detail&&profile.status!=='ready'&&<p className="message" role="status">{profile.job.detail}</p>}
        {profile.revision?<>
          <div className="dna-guidance">{profile.revision.guidance}</div>
          {!!profile.revision.doNotCopy.length&&<details><summary>Never copied ({profile.revision.doNotCopy.length})</summary><ul>{profile.revision.doNotCopy.map((x,i)=><li key={i}>{x}</li>)}</ul></details>}
          {profile.revisions.length>1&&<details><summary>Earlier versions ({profile.revisions.length-1})</summary>
            <ul className="dna-versions">{profile.revisions.slice(1).map(v=><li key={v.id}><details><summary>Version {v.number} · {made[v.origin]} · {date(v.created)}</summary><div className="dna-guidance">{v.guidance}</div></details>
              <button type="button" disabled={!online||!!busy||!!building} onClick={()=>void act('Restoring',async()=>{await request(base+'/revisions/'+v.id+'/restore',{});})}>Restore version {v.number}</button></li>)}</ul></details>}
        </>:!building&&<p className="muted">Nothing yet. Add references, then build.</p>}
        {!building&&<div className="dna-actions">
          {profile.revision&&<button type="button" disabled={!online||!!busy} onClick={()=>show({kind:'edit'})}><Pencil size={15}/> Edit DNA</button>}
          {profile.status==='ready'
            ?<><button type="button" disabled={!online||!!busy||!route||!!running} onClick={()=>build({recombine:true})}><AiMark/>Make another version</button>
              <button type="button" disabled={!online||!!busy||!route||!!running} onClick={()=>build({reanalyze:true})}><AiMark/>Read all again</button></>
            :<button type="button" className="primary" disabled={!online||!!busy||!route||!!running||!included.length} onClick={()=>build()}><AiMark/>{profile.revision?'Update DNA':'Build DNA'}</button>}
        </div>}
        {!route&&<small>Building needs an AI. <button type="button" className="text-button" onClick={openSettings}>Choose in Settings</button></small>}
      </div>
    </>}
    {busy&&!open&&<Progress label={busy}/>}

    {(open?.kind==='new'||open?.kind==='rename')&&<Dialog title={open.kind==='new'?'New Story DNA profile':'Rename profile'} close={close}>
      <form className="form dialog-form" onSubmit={e=>{e.preventDefault();const form=Object.fromEntries(new FormData(e.currentTarget));
        void act('Saving',async()=>{const {id}=await request<{id:string}>(open.kind==='new'?path:base,form);setSelected(id);setArchived(false);setOpen(null);});}}>
        <label>Name<input name="name" maxLength={limits.name} required autoFocus placeholder="Strange towns" defaultValue={open.kind==='rename'?profile?.name:''}/></label>
        <label>Description (optional)<textarea name="description" rows={2} maxLength={limits.description} defaultValue={open.kind==='rename'?profile?.description:''}/></label>
        {problem}
        <button type="submit" className="primary" disabled={!online||!!busy}>{open.kind==='new'?'Create profile':'Save'}</button>
      </form></Dialog>}
    {open?.kind==='add'&&<AddReferences online={online} busy={!!busy} problem={problem} close={close}
      add={items=>void act('Adding references',async()=>{await request(base+'/references',{items});setOpen(null);})}/>}
    {open?.kind==='media'&&<AddMedia online={online} profile={selected} close={close} changed={()=>setVersion(v=>v+1)}/>}
    {open?.kind==='view'&&<ViewReference reference={open.ref} online={online} busy={!!busy} problem={problem} close={close}
      change={input=>void act('Saving',async()=>{await request(base+'/references/'+open.ref.id,input);setOpen(null);})}
      transcribe={input=>void act('Starting',async()=>{await request(base+'/references/'+open.ref.id+'/transcribe',input);setOpen(null);})}
      deleteFile={()=>void act('Deleting',async()=>{await request(base+'/references/'+open.ref.id+'/media',undefined,'DELETE');setOpen(null);})}/>}
    {open?.kind==='remove'&&<Dialog title="Remove reference?" close={close}>
      <div className="form dialog-form"><p>Remove <strong>{open.ref.title}</strong> and its text from this profile? To keep the text but stop using it, open it and choose Leave out instead.</p>
        {problem}
        <div className="inline"><button type="button" onClick={close}>Cancel</button>
          <button type="button" className="danger" disabled={!online||!!busy} onClick={()=>void act('Removing',async()=>{await request(base+'/references/'+open.ref.id,undefined,'DELETE');setOpen(null);})}>Remove</button></div></div></Dialog>}
    {open?.kind==='edit'&&profile?.revision&&<Dialog title="Edit DNA" close={close}>
      <form className="form dialog-form" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);
        void act('Saving',async()=>{await request(base+'/dna',{guidance:String(form.get('guidance')),doNotCopy:String(form.get('doNotCopy')).split('\n')});setOpen(null);});}}>
        <label>Storytelling guidance<textarea name="guidance" rows={12} maxLength={limits.guidance} required defaultValue={profile.revision.guidance}/></label>
        <label>Never copy (one per line)<textarea name="doNotCopy" rows={6} defaultValue={profile.revision.doNotCopy.join('\n')}/></label>
        {problem}
        <button type="submit" className="primary" disabled={!online||!!busy}>Save as new version</button>
      </form></Dialog>}
    {open?.kind==='delete'&&profile&&<Dialog title="Delete profile?" close={close}>
      <div className="form dialog-form"><p>Delete <strong>{profile.name}</strong>, its {count(profile.references.length)} and every version of its DNA? This cannot be undone. Your stories and projects are not affected.</p>
        {problem}
        <div className="inline"><button type="button" onClick={close}>Cancel</button>
          <button type="button" className="danger" disabled={!online||!!busy} onClick={()=>void act('Deleting',async()=>{await request(base,undefined,'DELETE');setOpen(null);setSelected('');})}><Trash2 size={16}/> Delete</button></div></div></Dialog>}
    {asking&&<AiConfirmDialog ask={asking.ask} confirmLabel="Send" onCancel={()=>setAsking(null)} onConfirm={()=>{const {go}=asking;setAsking(null);go();}}/>}
  </section>;
}

function AddReferences({online,busy,problem,close,add}:{online:boolean;busy:boolean;problem:React.ReactNode;close:()=>void;add:(items:{title:string;text:string}[])=>void}){
  const [title,setTitle]=useState(''),[text,setText]=useState(''),[files,setFiles]=useState<{title:string;text:string}[]>([]),[split,setSplit]=useState(true),[fileError,setFileError]=useState('');
  const [saved,setSaved]=useState<{id:string;title:string;text:string}[]|null>(null),[picked,setPicked]=useState<string[]>([]);
  useEffect(()=>{void request<{stories:{id:string;card:{title:string;premise:string;hook:string;details:string}}[]}>('/discovery/stories')
    .then(data=>setSaved(data.stories.map(s=>({id:s.id,title:s.card.title,text:[s.card.premise,s.card.hook,s.card.details].filter(Boolean).join('\n\n')}))),()=>setSaved([]));},[]);
  const whole=[...files,...(saved??[]).filter(s=>picked.includes(s.id)).map(({title,text})=>({title,text})),...(text.trim()?[{title:title.trim()||text.trim().split('\n')[0]!.replace(/^#+\s*/,'').slice(0,60),text}]:[])];
  const parts=whole.flatMap(item=>splitReferences(item.title,item.text));
  const items=split?parts:whole;
  const choose=async(list:FileList|null)=>{
    setFileError('');
    const chosen=[...list??[]];
    const wrong=chosen.find(f=>!/\.(txt|md|markdown)$/i.test(f.name));
    if(wrong){setFileError(`“${wrong.name}” is not a .txt or .md file.`);return;}
    try{const read=await Promise.all(chosen.map(async f=>({title:f.name.replace(/\.[^.]+$/,''),text:await f.text()})));setFiles(before=>[...before,...read]);}
    catch{setFileError('A file could not be read. Choose it again.');}
  };
  return <Dialog title="Add references" close={close}>
    <form className="form dialog-form" onSubmit={e=>{e.preventDefault();if(items.length)add(items);}}>
      <label>Title (optional)<input value={title} maxLength={limits.title} onChange={e=>setTitle(e.target.value)}/></label>
      <label>Text<textarea rows={8} value={text} autoFocus placeholder="Paste a story or a narration transcript" onChange={e=>setText(e.target.value)}/></label>
      <label className="dna-file"><span><Upload size={16} aria-hidden="true"/> Or choose .txt or .md files</span>
        <input type="file" multiple accept=".txt,.md,.markdown,text/plain,text/markdown" onChange={e=>{void choose(e.target.files);e.target.value='';}}/></label>
      {!!files.length&&<ul className="dna-files">{files.map((f,i)=><li key={i}><span>{f.title}</span><button type="button" className="text-button" onClick={()=>setFiles(files.filter((_,n)=>n!==i))}>Remove</button></li>)}</ul>}
      {!!saved?.length&&<details><summary>Or use your Saved Stories{picked.length?` (${picked.length})`:''}</summary>
        <ul className="dna-files">{saved.map(s=><li key={s.id}><label className="checkline"><input type="checkbox" checked={picked.includes(s.id)} onChange={e=>setPicked(e.target.checked?[...picked,s.id]:picked.filter(x=>x!==s.id))}/> {s.title}</label></li>)}</ul></details>}
      {parts.length>whole.length&&<label className="checkline"><input type="checkbox" checked={split} onChange={e=>setSplit(e.target.checked)}/> {parts.length} stories found. Add each as its own reference.</label>}
      {fileError&&<p className="error" role="alert">{fileError}</p>}
      {problem}
      <button type="submit" className="primary" disabled={!online||busy||!items.length}>{items.length>1?`Add ${items.length} references`:'Add reference'}</button>
    </form>
  </Dialog>;
}

type Speech={engine:{found:boolean;hint:string|null};model:{name:string;file:string;source:string;bytes:number;licence:string;installed:boolean};download:{state:string;done:number;total:number;detail:string|null};ready:boolean};
const mediaTypes:Record<string,string>={mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm',mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4'};

function AddMedia({online,profile,close,changed}:{online:boolean;profile:string;close:()=>void;changed:()=>void}){
  const [speech,setSpeech]=useState<Speech|null>(null),[language,setLanguage]=useState<DnaLanguage|''>('');
  const [files,setFiles]=useState<File[]>([]),[sending,setSending]=useState(''),[error,setError]=useState('');
  const load=()=>request<Speech>('/speech-recognition').then(setSpeech,e=>setError(e instanceof Error?e.message:'Could not check transcription.'));
  useEffect(()=>{void load();},[]);
  const downloading=speech?.download.state==='downloading';
  useEffect(()=>{if(!downloading)return;const timer=setInterval(()=>void load(),1000);return()=>clearInterval(timer);},[downloading]);
  async function install(){
    setError('');
    try{await request('/speech-recognition/install',{confirm:speech!.model.file});await load();}catch(e){setError(e instanceof Error?e.message:'Could not start the download.');}
  }
  async function add(){
    setError('');
    const left=[...files];
    while(left.length){
      const file=left[0]!;
      setSending(files.length>1?`Adding ${files.length-left.length+1} of ${files.length}: ${file.name}`:'Adding '+file.name);
      try{
        const response=await fetch(`/api${path}/${profile}/media`,{method:'POST',headers:{'x-wanderer':'1','content-type':file.type||mediaTypes[file.name.split('.').pop()!.toLowerCase()]||'application/octet-stream','x-file-name':encodeURIComponent(file.name),'x-language':language},body:file});
        if(!response.ok)throw new Error((await response.json().catch(()=>null))?.error??'The file could not be added.');
      }catch(e){setFiles(left);setSending('');setError(`${file.name}: ${e instanceof Error?e.message:'The file could not be added.'}`);changed();return;}
      left.shift();changed();
    }
    close();
  }
  return <Dialog title="Add videos or audio" close={close}>
    <div className="form dialog-form">
      {!speech?(!error&&<Progress label="Checking transcription"/>)
      :!speech.engine.found?<p className="message">Transcribing needs whisper.cpp on this computer. {speech.engine.hint} You can still add text references.</p>
      :!speech.model.installed?<div className="dna-setup">
          <p>Transcribing happens on this computer and needs a speech model once.</p>
          <ul>
            <li>{speech.model.name}, {Math.round(speech.model.bytes/1e6)} MB download and disk space</li>
            <li>From {new URL(speech.model.source).hostname}, licence {speech.model.licence}</li>
            <li>Uses about 1 GB of memory while transcribing</li>
          </ul>
          {downloading?<><Progress label="Downloading speech model" done={speech.download.done} total={speech.download.total}/>
              <button type="button" onClick={()=>void request('/speech-recognition/cancel',{}).then(load)}>Cancel download</button></>
            :<button type="button" className="primary" disabled={!online} onClick={()=>void install()}><Download size={16}/> Download speech model</button>}
          {speech.download.state==='failed'&&speech.download.detail&&<p className="error" role="alert">{speech.download.detail}</p>}
        </div>
      :<>
        <label>Language spoken<select value={language} disabled={!!sending} onChange={e=>setLanguage(e.target.value as DnaLanguage|'')}>
          <option value="">Choose a language</option>{dnaLanguages.map(l=><option key={l}>{l}</option>)}</select></label>
        <label className="dna-file"><span><Upload size={16} aria-hidden="true"/> MP4, MOV, WebM, MP3, WAV or M4A</span>
          <input type="file" multiple disabled={!!sending} accept=".mp4,.mov,.webm,.mp3,.wav,.m4a" onChange={e=>{const chosen=[...e.target.files??[]];e.target.value='';setFiles(before=>[...before,...chosen]);}}/></label>
        {!!files.length&&<ul className="dna-files">{files.map((f,i)=><li key={i}><span>{f.name}</span>{!sending&&<button type="button" className="text-button" onClick={()=>setFiles(files.filter((_,n)=>n!==i))}>Remove</button>}</li>)}</ul>}
        <small className="muted">The file stays on this computer. Only the transcript is sent to your AI, and only when you build the DNA.</small>
        {sending?<Progress label={sending}/>
          :<button type="button" className="primary" disabled={!online||!files.length||!language} onClick={()=>void add()}>Add and transcribe</button>}
      </>}
      {error&&<p className="error" role="alert">{error}</p>}
    </div>
  </Dialog>;
}

function ViewReference({reference,online,busy,problem,close,change,transcribe,deleteFile}:{reference:DnaReference;online:boolean;busy:boolean;problem:React.ReactNode;close:()=>void;change:(input:object)=>void;transcribe:(input:object)=>void;deleteFile:()=>void}){
  const [text,setText]=useState(reference.text),[copied,setCopied]=useState('');
  const media=reference.media,[language,setLanguage]=useState<DnaLanguage>(media?.language??'English'),[sure,setSure]=useState(false);
  return <Dialog title={reference.title} close={close}>
    <form className="form dialog-form" onSubmit={e=>{e.preventDefault();change({text});}}>
      <label>Text<textarea rows={14} value={text} onChange={e=>setText(e.target.value)}/></label>
      {!!media?.lines.length&&<details><summary>With timestamps</summary><ol className="dna-lines">{media.lines.map(l=><li key={l.start}><time>{clock(l.start)}</time><span>{l.text}</span></li>)}</ol></details>}
      {media&&<details><summary>Recording</summary><div className="dna-recording">
        <p className="muted">{media.kind==='video'?'Video':'Audio'} · {clock(media.duration)} · {media.language}</p>
        {media.hasFile?<>
          <label>Language spoken<select value={language} onChange={e=>setLanguage(e.target.value as DnaLanguage)}>{dnaLanguages.map(l=><option key={l}>{l}</option>)}</select></label>
          {reference.edited&&<p className="message">Transcribing again replaces your corrections.</p>}
          <div className="dna-actions">
            <button type="button" disabled={!online||busy||transcribing(reference)} onClick={()=>transcribe({language,replaceCorrections:reference.edited})}>{reference.edited?'Replace my corrections and transcribe again':'Transcribe again'}</button>
            {sure?<button type="button" className="danger" disabled={!online||busy} onClick={deleteFile}>Yes, delete the file</button>
              :<button type="button" disabled={!online||busy||transcribing(reference)} onClick={()=>setSure(true)}>Delete the file, keep the transcript</button>}
          </div></>:<p className="muted">The file is no longer stored.</p>}
      </div></details>}
      {reference.edited&&<details><summary>Original text</summary><div className="dna-guidance">{reference.original}</div></details>}
      {problem}
      <div className="dna-actions">
        <button type="button" onClick={()=>void copyText(text).then(()=>setCopied('Copied'),()=>setCopied('Copy refused'))}>{copied||'Copy'}</button>
        <button type="button" disabled={!online||busy} onClick={()=>change({excluded:!reference.excluded})}>{reference.excluded?'Include':'Leave out'}</button>
        {reference.edited&&<button type="button" disabled={!online||busy} onClick={()=>change({reset:true})}>Undo corrections</button>}
        <button type="submit" className="primary" disabled={!online||busy||!text.trim()||text===reference.text}>Save correction</button>
      </div>
    </form>
  </Dialog>;
}
