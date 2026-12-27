import { useEffect, useState, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { request } from './api.ts';
import { runLifecycle } from './action-lifecycle.ts';
import { Enlarge } from './popup.tsx';
import { Progress } from './progress.tsx';
import { savedPlaces } from './saved-places.ts';
import { choices, portrait, StickPreview } from './stick-references.tsx';
import { cinematic, drawsPeople, styles } from '../shared/stick/build.mjs';
import { storyLook } from '../shared/stick/hints.mjs';
import { effectKinds } from '../shared/stick/effects.mjs';
import { homeViews, readyHomes, readyOutdoors, readyPlaces } from '../shared/stick/ready-places.mjs';
import type { Creative } from '../shared/creative.ts';

export type LibraryDesign={id:string;kind:'character'|'object'|'location'|'effect';name:string;design:{id:string;kind?:string}};
const targetsOf=(kind:LibraryDesign['kind'],draft:Creative['draft'])=>!draft?[]:
  kind==='character'?draft.characters.flatMap(c=>c.identity?[{id:c.identity.id,name:c.name}]:[]):
  kind==='object'?(draft.props??[]).map(p=>({id:p.id,name:p.name})):
  draft.environments.flatMap(e=>e.identity?[{id:'place-'+e.identity.id,name:e.name}]:[]);

const empty:NonNullable<NonNullable<Creative['draft']>['stickDesigns']>={characters:[],models:[],movements:[],effects:[],approved:{}};
const mediaTabs=['Characters','Houses & Interiors','Outside Environments','Objects','Atmosphere','Artwork Designs'] as const;
const hours=['morning','day','sunset','night'],title=(text:string)=>text.charAt(0).toUpperCase()+text.slice(1);
/** Everything the app can draw ready-made, and the artwork kept from projects. A project's character, location or scene is given one; only the choice is saved. */
export function MediaLibrary({projects,artwork}:{projects:{id:string;title:string}[];artwork:ReactNode}){
  const [tab,setTab]=useState<typeof mediaTabs[number]>('Characters'),[group,setGroup]=useState(''),[views,setViews]=useState<Record<string,number>>({}),[hour,setHour]=useState('day'),[artStyle,setArtStyle]=useState(cinematic);
  const [busy,setBusy]=useState(''),[error,setError]=useState(''),[done,setDone]=useState(''),[projectId,setProjectId]=useState(''),[creative,setCreative]=useState<Creative|null>(null),[targets,setTargets]=useState<Record<string,string>>({}),[saved,setSaved]=useState<LibraryDesign[]|null>(null);
  useEffect(()=>{void request<LibraryDesign[]>('/stick-library').then(setSaved,()=>setError('Your saved designs could not be read.'));},[]);
  const run=(label:string,work:()=>Promise<void>)=>runLifecycle({begin:()=>{setBusy(label);setError('');setDone('');},fail:setError,end:()=>setBusy('')},work,'It could not be added to the project.');
  const read=async(id:string)=>{const found=(await request<{creative:Record<string,Creative>}>('/state?project='+id)).creative[id]??null;setCreative(found);return found;};
  const choose=(id:string)=>{setProjectId(id);setCreative(null);setTargets({});setDone('');if(id)void run('Reading the project',async()=>{const used=(await read(id))?.config.renderingStyle;if(used&&styles.includes(used))setArtStyle(used);});};
  const kind=tab==='Characters'?'character':tab==='Atmosphere'?'scene':tab==='Objects'?'object':'location',draft=creative?.draft,own=creative?.config.renderingStyle??'';
  const fits=own===artStyle;
  const options=kind==='scene'?(draft?.scenes??[]).flatMap((scene,i)=>(scene.production?.shots as {stage?:unknown}[]|undefined)?.some(q=>q.stage)?[{id:scene.production!.id,name:`${i+1}. ${scene.title}`}]:[]):targetsOf(kind,draft??null);
  const target=options.find(o=>o.id===targets[kind]),ready=!busy&&!!target&&fits;
  const give=(name:string,n:number)=>{
    const id=target!.id,key=kind==='character'?'characters':'models',designs=draft!.stickDesigns??empty,{[id]:_,...approved}=designs.approved,list=designs[key] as {id:string}[];
    if(list.some(d=>d.id===id)&&!window.confirm(`Replace ${target!.name}’s current design? Save it to the library first to keep it.`))return;
    void run('Adding '+name,async()=>{
      await request(`/projects/${projectId}/creative/draft`,{version:creative!.version,draft:{...draft!,stickDesigns:{...designs,approved,[key]:list.filter(d=>d.id!==id),looks:{...designs.looks,[id]:n}}}});
      await read(projectId);setDone(name+' is now '+target!.name+'. Its shots need approval again.');
    });
  };
  const giveSaved=(item:LibraryDesign)=>{
    const id=target!.id;
    if((draft!.stickDesigns?.models as {id:string}[]|undefined)?.some(d=>d.id===id)&&!window.confirm(`Replace ${target!.name}’s current design? Save it to the library first to keep it.`))return;
    void run('Adding '+item.name,async()=>{
      await request(`/stick-library/${item.id}/use`,{projectId,targetId:id,version:creative!.version});
      await read(projectId);setDone(item.name+' is now '+target!.name+'. Its shots need approval again.');
    });
  };
  const shape=(name:string,head:string)=>{
    const id=target!.id,designs=draft!.stickDesigns??empty,{[id]:_,...heads}=designs.heads??{};
    void run('Adding '+name,async()=>{
      await request(`/projects/${projectId}/creative/draft`,{version:creative!.version,draft:{...draft!,stickDesigns:{...designs,heads:head?{...heads,[id]:head}:heads}}});
      await read(projectId);setDone(target!.name+' now has this: '+name+'. Shots with '+target!.name+' need approval again.');
    });
  };
  const air=(effect:string,name:string)=>void run('Setting the atmosphere',async()=>{
    await request(`/projects/${projectId}/sequences/stick-stage`,{sceneId:target!.id,time:hour,effect});
    setDone(`${name}, ${hour}, is now the atmosphere of scene ${target!.name} Its shots need approval again.`);
  });
  const action=(name:string,use:()=>void)=><button type="button" className="primary" aria-label={'Use '+name} disabled={!ready} onClick={use}>{kind==='scene'?'Use in scene':'Add to project'}</button>;
  const picture=(name:string,n:number,setting?:{environment:string;effect?:string;time?:string;shot?:string;sized?:boolean},head?:string,child?:boolean)=><Enlarge name={name}>{large=><StickPreview kind={kind==='character'?'character':'place'} designs={{...empty,looks:{sample:n},...(head?{heads:{sample:head}}:{}),...(child?{people:{sample:{...storyLook({name:'sample'}),child:true}}}:{})}} id="sample" style={artStyle} label={name} width={large?1280:kind==='character'?400:640} format={kind==='character'?'1:1':'16:9'} fit={large} setting={setting}/>}</Enlarge>;
  const savedPicture=({name,kind,design}:LibraryDesign)=><Enlarge name={name}>{large=><StickPreview kind={kind==='location'?'place':'object'} designs={{...empty,models:[design]}} id={design.id} style={artStyle} label={name} width={large?1280:640} format="16:9" fit={large}/>}</Enlarge>;
  const savedCard=(item:LibraryDesign)=><section className="media-card" key={item.id} aria-label={item.name}>{savedPicture(item)}<strong>{item.name}</strong>{action(item.name,()=>giveSaved(item))}</section>;
  const {homes,outdoors}=savedPlaces(saved??[]),objects=(saved??[]).filter(i=>i.kind==='object');
  const tabs=(names:string[],open:string,set:(name:string)=>void,label:string)=><div className="segments studio-tabs" role="tablist" aria-label={label}>{names.map(name=><button type="button" role="tab" key={name} aria-selected={name===open} aria-pressed={name===open} onClick={()=>set(name)}>{name}</button>)}</div>;
  const groups=choices(artStyle,false),people=groups.find(g=>g.title===group)??groups[0]!;
  const word=kind==='character'?'character':kind==='scene'?'scene':kind==='object'?'object':'location';
  return <div className="media-library">
    {tabs([...mediaTabs],tab,name=>{setTab(name as typeof tab);setDone('');setError('');},'Artwork and media')}
    {tab==='Artwork Designs'?artwork:<>
      <p className="muted">{{Characters:'People the app draws. Skin and clothes stay as the story describes them; the choice sets the hair and the face, or only the shape of the head. Storybook characters bring their own age and clothes.','Houses & Interiors':'The homes you saved come first: each view is added on its own, to its own location. Ready-made homes have four views. The view you add is where the location starts; each shot can then show another side of the same home, under Scene in its shot settings.','Outside Environments':'Places outdoors. They follow the hour and the weather of each shot.',Objects:'Things saved from your projects. Delete them under Stickman Designs.',Atmosphere:'Weather and light over a scene. Choose the hour, then use it for every shot of a scene.'}[tab]} No AI request is needed.</p>
      <div className="media-bar">
        <label>Art style<select value={artStyle} onChange={e=>setArtStyle(e.target.value)}>{styles.map(name=><option key={name}>{name}</option>)}</select></label>
        <label>Project<select value={projectId} onChange={e=>choose(e.target.value)}><option value="">Choose a project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
        {draft&&fits&&!!options.length&&<label>Use for this {word}<select value={target?.id??''} onChange={e=>setTargets({...targets,[kind]:e.target.value})}><option value="">Choose one</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
      </div>
      {creative&&!busy&&!options.length&&<p className="message" role="status">This project has no planned {word}s yet. Plan its {kind==='scene'?'shots':'story'} first.</p>}
      {draft&&!fits&&<p className="message" role="status">This project is drawn in {own||'another style'}. Choose that art style to add to it.</p>}
      {busy&&<Progress label={busy}/>}
      {error&&<p className="message" role="alert">{error}</p>}
      {done&&<p className="message" role="status">{done}</p>}
      {tab==='Characters'&&<>{groups.length>1&&tabs(groups.map(g=>g.title),people.title,setGroup,'Kinds of characters')}
        <div className="media-grid people">{people.looks.map(({name,n,head})=><section className="media-card" key={name} aria-label={name}>{picture(name,n,head===undefined&&!people.title.startsWith('Storybook')?{environment:'stage',shot:'medium'}:portrait(people.title),head,people.title==='Storybook boys')}<strong>{name}</strong>{action(name,()=>head!==undefined?shape(name,head):give(name,n))}</section>)}</div></>}
      {tab==='Houses & Interiors'&&<div className="media-grid">{homes.map(home=>{const n=views['saved '+home.name]??0,{item}=home.views[n]??home.views[0]!;return <section className="media-card" key={home.views[0]!.item.id} aria-label={home.name}>{savedPicture(item)}<strong>{home.name}</strong>
        {home.views.length>1&&<div className="media-views" role="group" aria-label={'Views of '+home.name}>{home.views.map(({label,item:view},i)=><button type="button" key={view.id} aria-pressed={view===item} onClick={()=>setViews({...views,['saved '+home.name]:i})}>{label}</button>)}</div>}{action(item.name,()=>giveSaved(item))}</section>;})}{readyHomes.map(home=>{const n=views[home.name]??home.views[0]!,{name}=readyPlaces[n]!;return <section className="media-card" key={home.name} aria-label={home.name}>{picture(name,n)}<strong>{home.name}</strong>
        <div className="media-views" role="group" aria-label={'Views of '+home.name}>{home.views.map((view,i)=><button type="button" key={view} aria-pressed={view===n} onClick={()=>setViews({...views,[home.name]:view})}>{title(homeViews[i]!)}</button>)}</div>{action(name,()=>give(name,n))}</section>;})}</div>}
      {tab==='Objects'&&(saved&&!objects.length?<p className="vi-empty">Nothing saved yet. Use “Save to library” on an object in Visual Identity.</p>:<div className="media-grid">{objects.map(savedCard)}</div>)}
      {tab==='Outside Environments'&&<div className="media-grid">{outdoors.map(savedCard)}{readyOutdoors.map(n=>{const {name}=readyPlaces[n]!;return <section className="media-card" key={name} aria-label={name}>{picture(name,n)}<strong>{name}</strong>{action(name,()=>give(name,n))}</section>;})}</div>}
      {tab==='Atmosphere'&&<>{tabs(hours.map(title),title(hour),name=>setHour(name.toLowerCase()),'Time of day')}
        <div className="media-grid">{['none',...effectKinds].map(effect=>{const name=effect==='none'?'Clear':title(effect);return <section className="media-card" key={effect} aria-label={name}>{picture(name,readyOutdoors[0]!,{environment:'village',effect,time:hour})}<strong>{name}</strong>{action(name,()=>air(effect,name))}</section>;})}</div></>}
    </>}
  </div>;
}

export function StickDesignLibrary({projects}:{projects:{id:string;title:string}[]}){
  const [items,setItems]=useState<LibraryDesign[]|null>(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[done,setDone]=useState('');
  const [projectId,setProjectId]=useState(''),[creative,setCreative]=useState<Creative|null>(null),[targets,setTargets]=useState<Record<string,string>>({});
  const run=(label:string,work:()=>Promise<void>)=>runLifecycle({begin:()=>{setBusy(label);setError('');setDone('');},fail:setError,end:()=>setBusy('')},work,'The design library action failed.');
  const load=async()=>setItems(await request<LibraryDesign[]>('/stick-library'));
  const choose=(id:string)=>{
    setProjectId(id);setCreative(null);
    if(id)void run('Reading the project',async()=>setCreative((await request<{creative:Record<string,Creative>}>('/state?project='+id)).creative[id]??null));
  };
  useEffect(()=>{void run('Loading stickman designs',load);},[]);
  return <div className="form media-library">
    <p className="muted">Characters, objects, places and effects saved from your projects. A project gets its own copy, which needs approval there.</p>
    <label>Add to project<select value={projectId} onChange={e=>choose(e.target.value)}><option value="">Choose a project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
    {busy&&<Progress label={busy}/>}
    {error&&<p className="message" role="alert">{error}</p>}
    {done&&<p className="message" role="status">{done}</p>}
    {items&&!items.length&&<p className="vi-empty">Nothing saved yet. Use “Save to library” on a reference in Visual Identity.</p>}
    <div className="vi-grid">{items?.map(item=>{
      const choices=targetsOf(item.kind,creative?.draft??null),target=targets[item.id]??'';
      const designs={characters:item.kind==='character'?[item.design]:[],models:item.kind==='object'||item.kind==='location'?[item.design]:[],effects:item.kind==='effect'?[item.design]:[],movements:[],approved:{}};
      return <div className="vi-card" key={item.id}><strong>{item.name}</strong> <span className="chip">{item.kind}</span>
        <Enlarge name={item.name}>{large=><StickPreview kind={item.kind==='location'?'place':item.kind} designs={designs} id={item.design.id} style={cinematic} label={item.name} {...large&&{width:1280,fit:true}}/>}</Enlarge>
        {creative?.draft&&item.kind!=='effect'&&<label>Give this look to<select value={target} onChange={e=>setTargets({...targets,[item.id]:e.target.value})}><option value="">Choose one</option>{choices.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        <div className="vi-controls">
          <button type="button" className="primary" disabled={!!busy||!creative?.draft||(item.kind!=='effect'&&!target)} onClick={()=>void run('Adding '+item.name,async()=>{
            await request(`/stick-library/${item.id}/use`,{projectId,targetId:target||undefined,version:creative!.version});
            setCreative((await request<{creative:Record<string,Creative>}>('/state?project='+projectId)).creative[projectId]??null);
            setDone(item.name+' added. Approve it in Visual Identity.');
          })}>Add to project</button>
          <button type="button" className="subtle" disabled={!!busy} onClick={()=>{if(window.confirm(`Delete “${item.name}” from the design library? Projects keep their copies.`))void run('Deleting '+item.name,async()=>{await request('/stick-library/'+item.id,undefined,'DELETE');await load();});}}><Trash2 size={14}/> Delete</button>
        </div>
      </div>;
    })}</div>
  </div>;
}
