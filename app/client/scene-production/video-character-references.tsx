import {useEffect,useMemo,useState} from 'react';
import {Package,Users} from 'lucide-react';
import {choices,StickPreview,WhenNear,useSavedDrawings} from '../stick-references.tsx';
import {Popup} from '../popup.tsx';
import type {ReferenceDesk} from '../production-references.tsx';
import type {Creative,Draft} from '../../shared/creative.ts';
import {castHints,peopleOf} from '../../shared/stick/hints.mjs';
import {settingOf} from '../../shared/stick/designs.mjs';
import {tablesOf} from '../../shared/stick/tables.mjs';
import {withCharacterLook} from '../../shared/stick/video-character-look.mjs';
import {request} from '../api.ts';
import {Progress} from '../progress.tsx';
import {runLifecycle} from '../action-lifecycle.ts';
import type {Production} from './use-production.ts';

type Design=NonNullable<Draft['stickDesigns']>['characters'][number];
type Designs=NonNullable<Draft['stickDesigns']>;
type Selection={source:string;label:string;bundle:object};
type References={version:string;characters:{id:string;name:string}[];library:{id:string;name:string}[];selections:Record<string,Selection>};

/** The video uses the same picture cards as Scene Production, with selection as its only design action. */
export function VideoCharacterReferences({production,references}:{production:Production;references?:ReferenceDesk}){
  const [data,setData]=useState<References>(),[error,setError]=useState(''),[picking,setPicking]=useState(''),[open,setOpen]=useState(false);
  const [fallback,setFallback]=useState<Draft|null>(null),[readError,setReadError]=useState(''),[retry,setRetry]=useState(0);
  const {project,setWork,setPreview,refresh,busy}=production;
  const supplied=references?.document.draft;
  useEffect(()=>{
    if(!open)return;
    let live=true,pending=true;
    setWork('Reading character references');
    setError('');setReadError('');
    const looks=request<References>('/projects/'+project.id+'/sequences/video-characters').then(x=>{if(live)setData(x);},e=>{if(live)setError(e.message);});
    const document=supplied?Promise.resolve():request<{creative:Record<string,Creative>}>('/state?project='+encodeURIComponent(project.id)).then(x=>{
      if(live){const draft=x.creative[project.id]?.draft;if(draft)setFallback(draft);else setReadError('Scene references are unavailable. Try again.');}
    },e=>{if(live)setReadError(e.message);});
    void Promise.all([looks,document]).finally(()=>{pending=false;if(live)setWork('');});
    return()=>{live=false;if(pending)setWork('');};
  },[open,project.id,supplied,retry]);
  const save=(target:string,source:string|null)=>{
    if(!data)return;
    void runLifecycle({begin:()=>{setWork('Saving character look');setError('');},fail:setError,end:()=>setWork('')},async()=>{
      const next=await request<References>('/projects/'+project.id+'/sequences/video-characters',{version:data.version,target,source});
      setData(next);setPicking('');setPreview(null);refresh();
    },'The character look could not be saved.');
  };
  const draft=supplied??fallback,style=production.sheet?.renderingStyle??'Cinematic Cartoon';
  const designs=useMemo(()=>({characters:[],models:[],movements:[],effects:[],approved:{},...draft?.stickDesigns,
    cast:draft?.characters.map(c=>c.identity?.id),hints:castHints(draft?.characters??[]),tables:tablesOf(draft?.environments??[]),
    people:peopleOf(style,draft?.characters??[])}) as Designs,[draft,style]);
  const target=data?.characters.find(c=>c.id===picking);
  return <details className="audio-group video-character-references" aria-label="Character References" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary><i className="audio-group-icon" aria-hidden="true"><Users size={17}/></i><strong>Character References</strong><span>{data?`${data.characters.length} ${data.characters.length===1?'character':'characters'}`:'Choose looks'}</span></summary>
    {open&&<div className="video-character-content">
    <p className="muted">Choose an existing look for each character in the video. Scene designs and dialogue stay unchanged. Uploaded clips keep their original appearance.</p>
    {error&&<p role="alert" className="error">{error} <button type="button" onClick={()=>setRetry(n=>n+1)}>Reload references</button></p>}
    {readError&&<p role="alert" className="error">{readError} <button type="button" onClick={()=>setRetry(n=>n+1)}>Retry</button></p>}
    {!data&&!error&&<Progress label="Reading character references"/>}
    {data&&!draft&&!readError&&<Progress label="Reading scene designs"/>}
    {data?.characters.length===0&&<p className="muted">There are no characters in this plan.</p>}
    <div className="ref-gallery">
      {data?.characters.map(c=>{const selected=data.selections[c.id],shown=selected?withCharacterLook(designs,c.id,selected.bundle):designs;
        return <div key={c.id} className="ref-tile" role="group" aria-label={c.name}>
          <StickPreview kind="character" designs={shown as Designs} id={c.id} style={style} label={c.name} format={project.format} setting={settingOf(draft??{},c.id)}/>
          <span className="ref-kind">Character</span><strong>{c.name}</strong>
          <span className="vi-pill">{selected?'Video look · '+selected.label:'From scene'}</span>
          <button type="button" disabled={busy||!draft} aria-label={'Choose for '+c.name} onClick={()=>setPicking(c.id)}><Package size={15}/> Choose</button>
        </div>;
      })}
    </div>
    {target&&data&&<CharacterPicker key={target.id} targetId={target.id} name={target.name} data={data} designs={designs} draft={draft} style={style} format={project.format} busy={busy} error={error} close={()=>setPicking('')} choose={source=>save(target.id,source)}/>}
    </div>}
  </details>;
}

function CharacterPicker({targetId,name,data,designs,draft,style,format,busy,error,close,choose}:{targetId:string;name:string;data:References;designs:Designs;draft?:Draft|null;style:string;format:string;busy:boolean;error:string;close:()=>void;choose:(source:string|null)=>void}){
  const [tab,setTab]=useState<'Scene characters'|'My library'|'Ready-made'>('Scene characters');
  const {drawings,load,retry}=useSavedDrawings<{design:Design}>();
  const [group,setGroup]=useState('');
  const looks=useMemo(()=>{const seen=new Set<number>();return [...choices(style,true),...choices(style,false)].flatMap(g=>{
    const list=g.looks.filter(l=>{if(l.head!==undefined||seen.has(l.n))return false;seen.add(l.n);return true;});
    return list.length?[{title:g.title,looks:list}]:[];
  });},[style]);
  const active=looks.find(g=>g.title===group)??looks[0];
  return <Popup title={'Choose a look for '+name} onClose={close}>
    <div className="segments studio-tabs" role="tablist" aria-label="Character sources">
      {(['Scene characters','My library','Ready-made'] as const).map(t=><button key={t} type="button" role="tab" aria-selected={tab===t} onClick={()=>{setTab(t);retry();}}>{t}</button>)}
    </div>
    {tab==='Scene characters'&&<div className="ref-gallery" role="tabpanel" aria-label={tab}>
      {data.characters.map(c=><div className="ref-tile" key={c.id}><StickPreview kind="character" designs={designs} id={c.id} style={style} label={c.name} format={format} setting={settingOf(draft??{},c.id)}/>
        <strong>{c.name}</strong><button type="button" disabled={busy} onClick={()=>choose('scene:'+c.id)}>Use {c.name}</button></div>)}
    </div>}
    {data.selections[targetId]&&<button type="button" disabled={busy} onClick={()=>choose(null)}>Restore scene look</button>}
    {tab==='My library'&&<div className="ref-gallery" role="tabpanel" aria-label={tab}>
      {!data.library.length&&<p className="muted">No character designs have been saved to the library yet.</p>}
      {data.library.map(c=><div className="ref-tile" key={c.id}>
        <WhenNear id={c.id} name={c.name} full={drawings[c.id]} load={load} format={format}>{item=><StickPreview kind="character" designs={{...designs,characters:[item.design]}} id={item.design.id} style={style} label={c.name} format={format}/>}</WhenNear>
        <strong>{c.name}</strong><button type="button" disabled={busy||!drawings[c.id]} onClick={()=>choose('library:'+c.id)}>Use {c.name}</button>
      </div>)}
    </div>}
    {tab==='Ready-made'&&<div role="tabpanel" aria-label={tab}>
      <label>Look group<select value={active?.title??''} onChange={e=>setGroup(e.target.value)}>{looks.map(g=><option key={g.title}>{g.title}</option>)}</select></label>
      <div className="ref-gallery">{active?.looks.map(l=>{const id='preview-person',shown={...designs,characters:[],looks:{[id]:l.n},heads:{},hairs:{}};
        return <div className="ref-tile" key={l.n}><StickPreview kind="character" designs={shown} id={id} style={style} label={l.name} format={format}/>
          <strong>{l.name}</strong><button type="button" disabled={busy} onClick={()=>choose('look:'+l.n)}>Use {l.name}</button></div>;
      })}</div>
    </div>}
    {error&&<p role="alert" className="error">{error}</p>}{busy&&<Progress label="Saving character look"/>}
  </Popup>;
}
