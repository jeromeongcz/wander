import {useEffect,useMemo,useState} from 'react';
import {Box,Image,Package,Users} from 'lucide-react';
import {choices,StickPreview,WhenNear,useSavedDrawings} from '../stick-references.tsx';
import {Popup} from '../popup.tsx';
import type {ReferenceDesk} from '../production-references.tsx';
import type {Creative,Draft} from '../../shared/creative.ts';
import {castHints,peopleOf} from '../../shared/stick/hints.mjs';
import {drawsPeople} from '../../shared/stick/build.mjs';
import {firstReady} from '../../shared/stick/ready-looks.mjs';
import {settingOf} from '../../shared/stick/designs.mjs';
import {tablesOf} from '../../shared/stick/tables.mjs';
import {withCharacterLook} from '../../shared/stick/video-character-look.mjs';
import {withModelLook} from '../../shared/stick/video-model-look.mjs';
import {worldReferences} from '../../shared/worlds/provided.mjs';
import {request} from '../api.ts';
import {Progress} from '../progress.tsx';
import {runLifecycle} from '../action-lifecycle.ts';
import type {Production} from './use-production.ts';

type Designs=NonNullable<Draft['stickDesigns']>;
type Design=Designs['characters'][number];
type Kind='character'|'environment'|'object';
type Item={id:string;name:string};
type Selection={source:string;label:string;bundle:object};
type References={version:string;characters:Item[];environments:Item[];objects:Item[];library:(Item&{kind?:string})[];selections:Record<string,Selection>};
type Change={kind:Kind;target:string;source:string|null;selection:Selection|null};
const keyOf=(kind:Kind,id:string)=>kind==='character'?id:'model:'+id;
const groups=[{kind:'character' as const,title:'Characters',icon:Users},{kind:'environment' as const,title:'Environments',icon:Image},{kind:'object' as const,title:'Objects',icon:Box}];

/** Stage choices locally, then save them together and redraw the assembled preview. */
export function VideoCharacterReferences({production,references}:{production:Production;references?:ReferenceDesk}){
  const [data,setData]=useState<References>(),[error,setError]=useState(''),[picking,setPicking]=useState<{kind:Kind;item:Item}|null>(null),[open,setOpen]=useState(false);
  const [fallback,setFallback]=useState<Draft|null>(null),[retry,setRetry]=useState(0),[pending,setPending]=useState<Record<string,Change>>({});
  const [worlds,setWorlds]=useState<{id:string;world:{items:object[]}}[]>([]);
  const {project,setWork,setPreview,refresh,busy,makePreview}=production,supplied=references?.document.draft;
  useEffect(()=>{
    if(!open)return;
    let live=true,reading=true;setWork('Reading references');setError('');
    const looks=request<References>('/projects/'+project.id+'/sequences/video-characters').then(x=>{if(live)setData(x);},e=>{if(live)setError(e.message);});
    const document=supplied?Promise.resolve():request<{creative:Record<string,Creative>}>('/state?project='+encodeURIComponent(project.id)).then(x=>{
      if(live){const d=x.creative[project.id]?.draft;if(d)setFallback(d);else setError('Scene references are unavailable.');}
    },e=>{if(live)setError(e.message);});
    const worlds=references?.document.config?.town?request<{id:string;world:{items:object[]}}[]>('/worlds').then(x=>{if(live)setWorlds(x);},e=>{if(live)setError(e.message);}):Promise.resolve();
    void Promise.all([looks,document,worlds]).finally(()=>{reading=false;if(live)setWork('');});
    return()=>{live=false;if(reading)setWork('');};
  },[open,project.id,supplied,references?.document.config?.town,retry]);
  const draft=supplied??fallback,style=production.sheet?.renderingStyle??'Cinematic Cartoon';
  const config=references?.document.config,town=worlds.find(w=>w.id===config?.town);
  const projectTown=(draft as (Draft&{projectTown?:{items:object[]}})|null|undefined)?.projectTown;
  const provided=config?worldReferences(draft,config,config.town==='built-in-isidro'&&projectTown?projectTown:town?.world):{environments:{},objects:{}};
  const designs=useMemo(()=>({characters:[],models:[],movements:[],effects:[],approved:{},...draft?.stickDesigns,
    cast:draft?.characters.map(c=>c.identity?.id),hints:castHints(draft?.characters??[]),tables:tablesOf(draft?.environments??[]),
    people:peopleOf(style,draft?.characters??[])}) as Designs,[draft,style]);
  const items:Record<Kind,Item[]>={character:data?.characters??[],environment:data?.environments??[],object:data?.objects??[]};
  const stage=(kind:Kind,item:Item,selection:Selection|null)=>{
    setPending(old=>({...old,[keyOf(kind,item.id)]:{kind,target:item.id,source:selection?.source??null,selection}}));setPicking(null);
  };
  const save=()=>{
    if(!data)return;
    void runLifecycle({begin:()=>{setWork('Saving references');setError('');},fail:setError,end:()=>setWork('')},async()=>{
      const changes=Object.values(pending).map(({kind,target,source})=>({kind,target,source}));
      const next=await request<References>('/projects/'+project.id+'/sequences/video-characters',{version:data.version,changes});
      setData(next);setPending({});setPreview(null);refresh();
      await makePreview();
    },'The references could not be saved or the preview reloaded.');
  };
  const targetKey=picking?keyOf(picking.kind,picking.item.id):'',targetChange=pending[targetKey];
  const targetSelection=targetChange?targetChange.selection??undefined:data?.selections[targetKey];
  return <details className="audio-group video-character-references" aria-label="References" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary><i className="audio-group-icon" aria-hidden="true"><Users size={17}/></i><strong>References</strong><span>{Object.keys(pending).length?'Unsaved changes':'Video looks'}</span></summary>
    {open&&<div className="video-character-content">
      <p className="muted">Choose existing designs for this video. Locations drawn by a 3D world keep their world appearance. Uploaded clips keep their original appearance.</p>
      {error&&<p role="alert" className="error">{error} <button type="button" onClick={()=>setRetry(n=>n+1)}>Reload references</button></p>}
      {!data&&!error&&<Progress label="Reading references"/>}{data&&!draft&&<Progress label="Reading scene designs"/>}
      {groups.map(({kind,title,icon:Icon})=><details key={kind} className="audio-group video-reference-group">
        <summary><i className="audio-group-icon" aria-hidden="true"><Icon size={17}/></i><strong>{title}</strong><span>{items[kind].length}</span></summary>
        <div className="ref-gallery">{!items[kind].length&&<p className="muted">No {title.toLowerCase()} in this plan.</p>}
          {items[kind].map(item=>{
            const fromWorld=kind==='environment'?(provided.environments as Record<string,string>)[item.id]:kind==='object'?(provided.objects as Record<string,string>)[item.id]:undefined;
            if(fromWorld)return <div className="ref-tile" key={item.id} role="group" aria-label={item.name}>
              <span className="ref-kind">{kind}</span><strong>{item.name}</strong><span className="vi-pill approved">3D world provided {kind==='environment'?'Environment':'Object'}</span>
              <small className="muted">{fromWorld}</small>
            </div>;
            const key=keyOf(kind,item.id),change=pending[key],selected=change?change.selection:data?.selections[key];
            const shown=selected?(kind==='character'?withCharacterLook(designs,item.id,selected.bundle):withModelLook(designs,item.id,selected.bundle)):designs;
            return <div className="ref-tile" key={item.id} role="group" aria-label={item.name}>
              <StickPreview kind={kind==='environment'?'place':kind} designs={shown as Designs} id={item.id} style={style} label={item.name} format={project.format} setting={settingOf(draft??{},item.id)}/>
              <span className="ref-kind">{kind}</span><strong>{item.name}</strong><span className="vi-pill">{change?'Pending · ':''}{selected?.label??'From scene'}</span>
              <button type="button" disabled={busy||!draft} aria-label={'Choose for '+item.name} onClick={()=>setPicking({kind,item})}><Package size={15}/> Choose</button>
            </div>;
          })}
        </div>
      </details>)}
      <button type="button" className="primary" disabled={busy||!data||!draft} onClick={save}>Save and Reload Preview</button>
    </div>}
    {picking&&data&&<ReferencePicker key={picking.kind+':'+picking.item.id} kind={picking.kind} item={picking.item} data={data} designs={designs} draft={draft} style={style} format={project.format} busy={busy} selected={targetSelection} close={()=>setPicking(null)}
      choose={selection=>stage(picking.kind,picking.item,selection)}/>}
  </details>;
}

function ReferencePicker({kind,item,data,designs,draft,style,format,busy,selected,close,choose}:{kind:Kind;item:Item;data:References;designs:Designs;draft:Draft|null|undefined;style:string;format:string;busy:boolean;selected?:Selection;close:()=>void;choose:(selection:Selection|null)=>void}){
  const [tab,setTab]=useState<'Scene'|'My library'|'Ready-made'>('Scene'),[group,setGroup]=useState('');
  const {drawings,load,retry}=useSavedDrawings<{design:Design}>();
  const list=kind==='character'?data.characters:kind==='environment'?data.environments:data.objects;
  const libraryKind=kind==='environment'?'location':kind;
  const library=data.library.filter(c=>c.kind===libraryKind);
  const looks=useMemo(()=>{const seen=new Set<number>();return [...choices(style,true),...choices(style,false)].flatMap(g=>{
    const list=g.looks.filter(l=>{if(l.head!==undefined||seen.has(l.n))return false;seen.add(l.n);return true;});
    return list.length?[{title:g.title,looks:list}]:[];
  });},[style]);
  const active=looks.find(g=>g.title===group)??looks[0];
  const sceneBundle=(id:string):object=>{
    if(kind!=='character')return {design:designs.models.find(m=>m.id===id),look:designs.looks?.[id],pick:designs.picks?.[id]};
    const person=draft?.characters.find(c=>c.identity?.id===id),people=drawsPeople(style)?peopleOf(style,draft?.characters??[]):null;
    return {design:designs.characters.find(c=>c.id===id),look:designs.looks?.[id],head:designs.heads?.[id],hair:designs.hairs?.[id],person:people?.[id],hint:castHints(draft?.characters??[])[id],
      ...(!people&&designs.looks?.[id]===undefined?{fallback:Math.max(0,draft?.characters.indexOf(person!)??0)%firstReady}:{})};
  };
  const available=(id:string)=>kind==='character'||designs.models.some(m=>m.id===id)||designs.looks?.[id]!==undefined;
  const previewKind=kind==='environment'?'place':kind;
  return <Popup title={'Choose a look for '+item.name} onClose={close}>
    <div className="segments studio-tabs" role="tablist" aria-label="Reference sources">
      {(['Scene','My library',...(kind==='character'?['Ready-made' as const]:[])] as const).map(t=><button key={t} type="button" role="tab" aria-selected={tab===t} onClick={()=>{setTab(t);retry();}}>{t}</button>)}
    </div>
    {tab==='Scene'&&<div className="ref-gallery" role="tabpanel" aria-label="Scene">
      {list.filter(c=>available(c.id)).map(c=><div className="ref-tile" key={c.id}><StickPreview kind={previewKind} designs={designs} id={c.id} style={style} label={c.name} format={format} setting={settingOf(draft??{},c.id)}/>
        <strong>{c.name}</strong><button type="button" disabled={busy} onClick={()=>choose({source:'scene:'+c.id,label:c.name,bundle:sceneBundle(c.id)})}>Use {c.name}</button></div>)}
      {!list.some(c=>available(c.id))&&<p className="muted">No drawn references of this type are available in the scene.</p>}
    </div>}
    {tab==='My library'&&<div className="ref-gallery" role="tabpanel" aria-label="My library">
      {!library.length&&<p className="muted">No designs of this type have been saved to the library.</p>}
      {library.map(c=><div className="ref-tile" key={c.id}>
        <WhenNear id={c.id} name={c.name} full={drawings[c.id]} load={load} format={format}>{x=><StickPreview kind={previewKind} designs={{...designs,characters:kind==='character'?[x.design]:designs.characters,models:kind==='character'?designs.models:[x.design]}} id={x.design.id} style={style} label={c.name} format={format}/>}</WhenNear>
        <strong>{c.name}</strong><button type="button" disabled={busy||!drawings[c.id]} onClick={()=>{const design=drawings[c.id]?.design;if(design)choose({source:'library:'+c.id,label:c.name,bundle:{design}});}}>Use {c.name}</button></div>)}
    </div>}
    {tab==='Ready-made'&&<div role="tabpanel" aria-label="Ready-made">
      <label>Look group<select value={active?.title??''} onChange={e=>setGroup(e.target.value)}>{looks.map(g=><option key={g.title}>{g.title}</option>)}</select></label>
      <div className="ref-gallery">{active?.looks.map(l=>{const id='preview-person',shown={...designs,characters:[],looks:{[id]:l.n},heads:{},hairs:{}};
        return <div className="ref-tile" key={l.n}><StickPreview kind="character" designs={shown} id={id} style={style} label={l.name} format={format}/>
          <strong>{l.name}</strong><button type="button" disabled={busy} onClick={()=>choose({source:'look:'+l.n,label:l.name,bundle:{look:l.n}})}>Use {l.name}</button></div>;})}</div>
    </div>}
    {selected&&<button type="button" disabled={busy} onClick={()=>choose(null)}>Restore scene reference</button>}
  </Popup>;
}
