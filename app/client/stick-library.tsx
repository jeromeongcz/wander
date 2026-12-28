import { memo, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { request } from './api.ts';
import { runLifecycle } from './action-lifecycle.ts';
import { Enlarge, Popup } from './popup.tsx';
import { Progress } from './progress.tsx';
import { savedPlaces } from '../shared/saved-places.ts';
import { characterActions, type CharacterAction, type Side } from './character-actions.ts';
import { choices, ofBook, portrait, StickPreview, wholePeople, type Choice } from './stick-references.tsx';
import { cinema3d, cinematic, drawsPeople, styles } from '../shared/stick/build.mjs';
import { isBook } from '../shared/stick/treatment.mjs';
import { castHints, peopleOf, storyLook } from '../shared/stick/hints.mjs';
import { phoneScreens } from '../shared/stick/phone-sides.mjs';
import { firstReady, hairsFor, headHeight, readyLooks } from '../shared/stick/ready-looks.mjs';
import { effectKinds } from '../shared/stick/effects.mjs';
import { dayTimeName, dayTimes } from '../shared/stick/kinds.mjs';
import { readyThings } from '../shared/stick/ready-things.mjs';
import { readyOutdoors, readyPlaces } from '../shared/stick/ready-places.mjs';
import type { Creative } from '../shared/creative.ts';

export type LibraryDesign={id:string;kind:'character'|'object'|'location'|'effect';name:string;design:{id:string;kind?:string}};
const targetsOf=(kind:LibraryDesign['kind'],draft:Creative['draft'])=>!draft?[]:
  kind==='character'?draft.characters.flatMap(c=>c.identity?[{id:c.identity.id,name:c.name}]:[]):
  kind==='object'?(draft.props??[]).map(p=>({id:p.id,name:p.name})):
  draft.environments.flatMap(e=>e.identity?[{id:'place-'+e.identity.id,name:e.name}]:[]);

const empty:NonNullable<NonNullable<Creative['draft']>['stickDesigns']>={characters:[],models:[],movements:[],effects:[],approved:{}};
const mediaTabs=['Characters','Houses & Interiors','Outside Environments','Objects','Atmosphere','Artwork Designs'] as const;
// The sides somebody is seen from. Only Storybook Cartoon 3D and Cinematic Cartoon 3D draw people in profile; in the other styles left and right are the front, a little turned.
const sides={Front:{face:1,toward:true},'Left side':{face:-1,view:'side'},Back:{face:1,view:'back',toward:true},'Right side':{face:1,view:'side'}} satisfies Record<Side,object>,sidesOf=(style:string)=>(Object.keys(sides) as Side[]).filter(side=>isBook(style)||!side.endsWith('side'));
// A vehicle drawn from every side is turned like a person. It is drawn from its right side.
const objectTurns={Front:{face:1,view:'front'},'Left side':{face:-1},Back:{face:1,view:'back'},'Right side':{face:1}} satisfies Record<Side,object>;
// A phone is seen from its front and back, and with each thing that can be on its screen.
const phoneTurns={Front:{face:1},Back:{face:1,view:'back'},...Object.fromEntries(Object.entries(phoneScreens).map(([view,label])=>[label,{face:1,view}]))};
const turnsOf=({sides}:{sides?:Record<string,object>}):Record<string,{face:number;view?:string}>|null=>!sides?null:sides.video?phoneTurns:objectTurns;
// Who is on its video call while no project is chosen.
const callOf=(them:string,me:string)=>{const pick=Object.entries({them,me}).map(([id,name])=>({id,at:readyLooks.findIndex(l=>l.name===name)}));return {cast:['them','me'],looks:Object.fromEntries(pick.map(p=>[p.id,firstReady+p.at])),people:Object.fromEntries(pick.map(p=>[p.id,{...storyLook({name:p.id}),...readyLooks[p.at]!.look}]))};};
const bookCall=callOf('Storybook grandfather','Little girl'),sampleCall=callOf('Father','Mother');
const appThings=readyThings.map(({words:_words,...thing}):LibraryDesign=>({id:'ready:'+thing.name,kind:'object',name:thing.name,design:{id:'sample',...thing}}));
// Who the hair sheets are shown on; silver hair names a grandparent.
const models:Record<string,string>={'Storybook men':'Father','Storybook women':'Mother','Storybook boys':'Little boy','Storybook grandfather':'Storybook grandfather','Storybook grandmother':'Storybook grandmother','Cinematic men':'Cinematic man','Cinematic women':'Cinematic woman','Cinematic boys':'Cinematic boy','Cinematic grandfather':'Cinematic grandfather','Cinematic grandmother':'Cinematic grandmother'};
const samples=Object.fromEntries(Object.entries(models).map(([sheet,name])=>[sheet,{sample:{...storyLook({name:'sample'}),...readyLooks.find(l=>l.name===name)!.look}}]));
const sampleOf=(n:number,sheet:string)=>samples[(readyLooks[n-firstReady]?.on??sheet).replace(/^\w+/,sheet.split(' ')[0]!)];
const inFull={environment:'stage',shot:'medium'},upClose={environment:'stage',shot:'close'};
/** One of the people to choose. Its props are plain values, so pressing a button in the popup draws only the pictures that change. */
const Person=memo(function Person({n,hair=n,head,side='Front',sheet,framing,label,width=400,style,action}:{action?:CharacterAction;n:number;hair?:number;head?:string;side?:Side;sheet:string;framing?:'full'|'close';label:string;width?:number;style:string}){
  const designs=useMemo(()=>({...empty,looks:{sample:n},...(hair!==n?{hairs:{sample:hair}}:{}),...(head?{heads:{sample:head}}:{}),...(sampleOf(n,sheet)?{people:sampleOf(n,sheet)}:{})}),[n,hair,head,sheet]);
  return <StickPreview kind="character" designs={designs} id="sample" style={style} label={label} width={width} format="1:1" turn={sides[side]} action={action} setting={framing==='full'?inFull:framing==='close'?upClose:portrait(sheet)}/>;
});
const title=(text:string)=>text.charAt(0).toUpperCase()+text.slice(1);
/** Everything the app can draw ready-made, and the artwork kept from projects. A project's character, location or scene is given one; only the choice is saved. */
export function MediaLibrary({projects,artwork}:{projects:{id:string;title:string}[];artwork:ReactNode}){
  const [tab,setTab]=useState<typeof mediaTabs[number]>('Characters'),[group,setGroup]=useState(''),[views,setViews]=useState<Record<string,number>>({}),[turned,setTurned]=useState<Record<string,string>>({}),[hour,setHour]=useState('day'),[artStyle,setArtStyle]=useState(cinematic);
  const [busy,setBusy]=useState(''),[error,setError]=useState(''),[done,setDone]=useState(''),[projectId,setProjectId]=useState(''),[creative,setCreative]=useState<Creative|null>(null),[targets,setTargets]=useState<Record<string,string>>({}),[saved,setSaved]=useState<LibraryDesign[]|null>(null);
  // The home in the popup, with the hour and the weather it is shown in. Without an hour it stays as it was drawn.
  const [placeRatio,setPlaceRatio]=useState<'9:16'|'16:9'>('16:9'),[home,setHome]=useState<{name:string;time?:string;effect:string;asked?:boolean}|null>(null);
  // The person in the popup: which card, from which side, what they do, and the hairstyle chosen for them.
  const [open,setOpen]=useState<(Choice&{side:Side;action?:CharacterAction;hair:number;asked?:boolean})|null>(null);
  useEffect(()=>{void request<LibraryDesign[]>('/stick-library').then(setSaved,()=>setError('Your saved designs could not be read.'));},[]);
  // Only the row moves to the chosen hairstyle: the popup itself opens at the top, on the person.
  useEffect(()=>{const chosen=open&&document.querySelector<HTMLElement>('.person-hair [aria-pressed=true]'),row=chosen?.parentElement;if(row)row.scrollLeft+=chosen.getBoundingClientRect().left-row.getBoundingClientRect().left-(row.clientWidth-chosen.offsetWidth)/2;},[!!open]);
  useEffect(()=>{if(open?.asked||home?.asked)document.querySelector('.person-popup label')?.scrollIntoView({block:'center'});},[open?.asked,home?.asked]);
  const run=(label:string,work:()=>Promise<void>)=>runLifecycle({begin:()=>{setBusy(label);setError('');setDone('');},fail:setError,end:()=>setBusy('')},work,'It could not be added to the project.');
  const read=async(id:string)=>{const found=(await request<{creative:Record<string,Creative>}>('/state?project='+id)).creative[id]??null;setCreative(found);return found;};
  const choose=(id:string)=>{setProjectId(id);setCreative(null);setTargets({});setDone('');if(id)void run('Reading the project',async()=>{const used=(await read(id))?.config.renderingStyle;if(used&&styles.includes(used)&&!open&&!home)setArtStyle(used);});};
  const kind=tab==='Characters'?'character':tab==='Atmosphere'?'scene':tab==='Objects'?'object':'location',draft=creative?.draft,own=creative?.config.renderingStyle??'';
  const fits=own===artStyle;
  // Places can be seen in the shape of either video. The other tabs stay wide.
  const onlyPlaces=tab==='Houses & Interiors'||tab==='Outside Environments',ratio=onlyPlaces?placeRatio:'16:9',[wide,half]=ratio==='9:16'?[720,360]:[1280,640],grid='media-grid'+(ratio==='9:16'?' people tall':'');
  const options=kind==='scene'?(draft?.scenes??[]).flatMap((scene,i)=>(scene.production?.shots as {stage?:unknown}[]|undefined)?.some(q=>q.stage)?[{id:scene.production!.id,name:`${i+1}. ${scene.title}`}]:[]):targetsOf(kind,draft??null);
  const target=options.find(o=>o.id===targets[kind]),ready=!busy&&!!target&&fits;
  const give=(name:string,n:number,hair=n)=>{
    const id=target!.id,{[id]:_hair,...hairs}=draft!.stickDesigns?.hairs??{},key=kind==='character'?'characters':'models',designs=draft!.stickDesigns??empty,{[id]:_,...approved}=designs.approved,list=designs[key] as {id:string}[];
    if(list.some(d=>d.id===id)&&!window.confirm(`Replace ${target!.name}’s current design? Save it to the library first to keep it.`))return;
    void run('Adding '+name,async()=>{
      await request(`/projects/${projectId}/creative/draft`,{version:creative!.version,draft:{...draft!,stickDesigns:{...designs,approved,[key]:list.filter(d=>d.id!==id),looks:{...designs.looks,[id]:n},hairs:hair===n?hairs:{...hairs,[id]:hair}}}});
      await read(projectId);setDone(name+' is now '+target!.name+'. Its shots need approval again.');
    });
  };
  const giveSaved=(item:LibraryDesign)=>{
    const id=target!.id;
    if((draft!.stickDesigns?.models as {id:string}[]|undefined)?.some(d=>d.id===id)&&!window.confirm(`Replace ${target!.name}’s current design? Save it to the library first to keep it.`))return;
    void run('Adding '+item.name,async()=>{
      if(item.id.startsWith('ready:')){
        const designs=draft!.stickDesigns??empty,{[id]:_,...approved}=designs.approved;
        await request(`/projects/${projectId}/creative/draft`,{version:creative!.version,draft:{...draft!,stickDesigns:{...designs,approved,models:[...(designs.models as {id:string}[]).filter(d=>d.id!==id),{...item.design,id,name:target!.name}]}}});
      }else await request(`/stick-library/${item.id}/use`,{projectId,targetId:id,version:creative!.version});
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
    setDone(`${name}, ${dayTimeName(hour).toLowerCase()}, is now the atmosphere of scene ${target!.name} Its shots need approval again.`);
  });
  const action=(name:string,use:()=>void)=><button type="button" className="primary" aria-label={'Use '+name} disabled={!ready} onClick={use}>{kind==='scene'?'Use in scene':'Add to project'}</button>;
  const picture=(name:string,n:number,setting?:{environment:string;effect?:string;time?:string})=><Enlarge name={name}>{large=><StickPreview kind="place" designs={{...empty,looks:{sample:n}}} id="sample" style={artStyle} label={name} width={large?wide:half} format={ratio} fit={large} setting={setting}/>}</Enlarge>;
  const groups=choices(artStyle,false),people=groups.find(g=>g.title===group)??groups[0]!;
  const word=kind==='character'?'character':kind==='scene'?'scene':kind==='object'?'object':'location';
  const choosers=<>
      <label>Project<select value={projectId} onChange={e=>choose(e.target.value)}><option value="">Choose a project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
      {draft&&fits&&!!options.length&&<label>Use for this {word}<select value={target?.id??''} onChange={e=>setTargets({...targets,[kind]:e.target.value})}><option value="">Choose one</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
  </>,notes=<>
    {creative&&!busy&&!options.length&&<p className="message" role="status">This project has no planned {word}s yet. Plan its {kind==='scene'?'shots':'story'} first.</p>}
    {draft&&!fits&&<p className="message" role="status">This project is drawn in {own||'another style'}. Choose that art style to add to it.</p>}
    {busy&&<Progress label={busy}/>}
    {error&&<p className="message" role="alert">{error}</p>}
    {done&&<p className="message" role="status">{done}</p>}
  </>;
  const whole=wholePeople(people.title),heads=people.looks[0]?.head!==undefined;
  const popup=()=>{
    const shown=open!,{name,n,head,side,hair,action:doing}=shown,can=sidesOf(artStyle),seenFrom=(a?:CharacterAction)=>{const some=can.filter(s=>a?.from?.includes(s));return some.length?some:can;},hairs=heads?[]:whole?hairsFor(n):people.looks,use=()=>{
      if(!ready)return setOpen({...shown,asked:true});
      if(head!==undefined)shape(name,head);else if(whole)give(name,n,hair);else give(name,n);
    };
    // People of the storybook rig have small heads: their hair is shown from closer by.
    const near=(h:number)=>{const of=whole?readyLooks[n-firstReady]!.look:sampleOf(h,people.title)?.sample;return of?{className:'near',style:{'--head':((1.9*headHeight({...of,cinema:artStyle===cinema3d})-.44)/.9*100).toFixed(0)+'%'} as CSSProperties}:{};};
    return <Popup title={name} className="person-popup" onClose={()=>setOpen(null)}>
      <Person n={n} hair={whole?hair:n} head={head} side={side} sheet={people.title} framing="full" label={name} width={1000} style={artStyle} action={doing}/>
      <div className="media-views" role="group" aria-label={'Sides of '+name}>{sidesOf(artStyle).map(s=><button type="button" key={s} aria-pressed={s===side} disabled={!seenFrom(doing).includes(s)} title={seenFrom(doing).includes(s)?undefined:doing!.name+' cannot be seen from this side'} onClick={()=>setOpen({...shown,side:s})}>{s}</button>)}</div>
      <div className="person-actions"><strong id="person-actions">Action</strong><div role="group" aria-labelledby="person-actions">{[undefined,...characterActions].map(a=><button type="button" key={a?.name??''} aria-pressed={a===doing} onClick={()=>setOpen({...shown,action:a,side:seenFrom(a).includes(side)?side:seenFrom(a)[0]!})}>{a?.name??'Stand'}</button>)}</div></div>
      {hairs.length>1&&<div className="person-hair"><strong id="person-hair">Hairstyle</strong><div role="group" aria-labelledby="person-hair">{hairs.map(h=><button type="button" key={h.n} aria-pressed={h.n===(whole?hair:n)} onClick={()=>setOpen(whole?{...shown,hair:h.n}:{...shown,...h,hair:h.n})}>
        <span {...near(h.n)}><Person n={whole?n:h.n} hair={h.n} sheet={people.title} framing="close" label={h.name} width={220} style={artStyle}/></span>{h.name}</button>)}</div></div>}
      {(shown.asked||!!projectId)&&choosers}
      <div className="person-add">{shown.asked&&!target&&!busy&&(!draft||fits)&&<p className="message" role="status">Choose the project and the character who gets this look.</p>}
      {notes}
      <button type="button" className="primary" disabled={!!busy||!!shown.asked&&!ready} onClick={use}>Add to project</button></div>
    </Popup>;
  };
  const pills=(label:string,options:[string,boolean,()=>void][])=>{const id='pick-'+label.toLowerCase().replace(/ /g,'-');return <div className="person-actions"><strong id={id}>{label}</strong><div role="group" aria-labelledby={id}>{options.map(([name,pressed,use])=><button type="button" key={name} aria-pressed={pressed} onClick={use}>{name}</button>)}</div></div>;};
  const savedDesigns=({design}:LibraryDesign)=>({...empty,models:[design]});
  const homePopup=()=>{
    const shown=home!,{views:all}=homes.find(h=>h.name===shown.name)!,n=views[shown.name]??0,{item,label}=all[n]??all[0]!;
    return <Popup title={shown.name} className="person-popup home-popup" onClose={()=>setHome(null)}>
      <StickPreview kind="place" designs={savedDesigns(item)} id={item.design.id} style={artStyle} label={item.name} width={wide} format={ratio} fit={ratio==='9:16'} setting={{time:shown.time,effect:shown.effect}} live={shown.effect!=='none'}/>
      <div className="home-picks">{shapes}{all.length>1&&<div className="media-views" role="group" aria-label={'Views of '+shown.name}>{all.map((v,i)=><button type="button" key={v.item.id} aria-pressed={v.label===label} onClick={()=>setViews({...views,[shown.name]:i})}>{v.label}</button>)}</div>}
      {pills('Time of day',[undefined,...dayTimes].map(time=>[time?dayTimeName(time):'As drawn',time===shown.time,()=>setHome({...shown,time})]))}
      {pills('Atmosphere',['none',...effectKinds].map(effect=>[effect==='none'?'Clear':title(effect),effect===shown.effect,()=>setHome({...shown,effect})]))}
      <p className="muted">This shows how the home looks. In a video every shot has its own hour and weather: choose them for a scene under Atmosphere.</p>
      {(shown.asked||!!projectId)&&choosers}
      <div className="person-add">{shown.asked&&!target&&!busy&&(!draft||fits)&&<p className="message" role="status">Choose the project and the location that gets this view.</p>}
      {notes}
      <button type="button" className="primary" disabled={!!busy||!!shown.asked&&!ready} onClick={()=>ready?giveSaved(item):setHome({...shown,asked:true})}>Add to project</button></div></div>
    </Popup>;
  };
  // On a video call are the people of the chosen project.
  const callers=draft?.characters.length?{...(draft.stickDesigns??empty),cast:draft.characters.map(c=>c.identity?.id),hints:castHints(draft.characters),people:peopleOf(artStyle,draft.characters)}:isBook(artStyle)?bookCall:sampleCall;
  const savedPicture=(item:LibraryDesign,{name,kind,design}=item)=><Enlarge name={name}>{large=><StickPreview kind={kind==='location'?'place':'object'} designs={savedDesigns(item)} id={design.id} style={artStyle} label={name} width={large?wide:half} format={ratio} fit={large}/>}</Enlarge>;
  const savedCard=(item:LibraryDesign)=><section className="media-card" key={item.id} aria-label={item.name}>{savedPicture(item)}<strong>{item.name}</strong>{action(item.name,()=>giveSaved(item))}</section>;
  const objectCard=(item:LibraryDesign)=>{
    const {name,design}=item,turns=turnsOf(design as {sides?:Record<string,object>}),side=turned[item.id]??(turns===phoneTurns?'Front':'Right side'),shown=turns===phoneTurns?{...callers,...savedDesigns(item),characters:(callers as {characters?:never[]}).characters??[]}:savedDesigns(item);
    const pick=turns&&<div className="media-views" role="group" aria-label={'Sides of '+name}>{Object.keys(turns).map(s=><button type="button" key={s} aria-pressed={s===side} onClick={()=>setTurned({...turned,[item.id]:s})}>{s}</button>)}</div>;
    return <section className="media-card" key={item.id} aria-label={name}><Enlarge name={name}>{large=><><StickPreview kind="object" designs={shown} id={design.id} style={artStyle} label={turns?name+', '+side.toLowerCase():name} width={large?1280:640} format="16:9" fit={large} turn={turns?.[side]}/>{large&&pick}</>}</Enlarge><strong>{name}</strong>{pick}{action(name,()=>giveSaved(item))}</section>;
  };
  const shapes=pills('Video shape',(['9:16','16:9'] as const).map(name=>[name,name===ratio,()=>setPlaceRatio(name)]));
  const {homes,outdoors}=savedPlaces(saved??[]),objects=[...(saved??[]).filter(i=>i.kind==='object'),...appThings];
  const tabs=(names:string[],open:string,set:(name:string)=>void,label:string)=><div className="segments studio-tabs" role="tablist" aria-label={label}>{names.map(name=><button type="button" role="tab" key={name} aria-selected={name===open} aria-pressed={name===open} onClick={()=>set(name)}>{name}</button>)}</div>;
  return <div className="media-library">
    {tabs([...mediaTabs],tab,name=>{setTab(name as typeof tab);setDone('');setError('');},'Artwork and media')}
    {tab==='Artwork Designs'?artwork:<>
      <p className="muted">{{Characters:'People the app draws. Skin and clothes stay as the story describes them; the choice sets the hair and the face, or only the shape of the head. Storybook and Cinematic characters bring their own age and clothes.','Houses & Interiors':'The homes and buildings you saved. Each view is added on its own, to its own location. Delete them under Stickman Designs.','Outside Environments':'Places outdoors. They follow the hour and the weather of each shot.',Objects:'Things saved from your projects, and things the app draws itself. Delete saved ones under Stickman Designs.',Atmosphere:'Weather and light over a scene. Choose the hour, then use it for every shot of a scene.'}[tab]} No AI request is needed.</p>
      <div className="media-bar">
        <label>Art style<select value={artStyle} onChange={e=>setArtStyle(e.target.value)}>{styles.map(name=><option key={name}>{name}</option>)}</select></label>
        {choosers}
      </div>
      {!!onlyPlaces&&shapes}
      {notes}
      {tab==='Characters'&&<>{groups.length>1&&tabs(groups.map(g=>g.title),people.title,setGroup,'Kinds of characters')}
        <div className="media-grid people">{people.looks.map(look=><section className="media-card" key={look.name} aria-label={look.name}><button type="button" className="ref-zoom" aria-label={'Enlarge '+look.name} onClick={()=>{setDone('');setError('');setOpen({...look,side:'Front',hair:look.n});}}><Person n={look.n} head={look.head} sheet={people.title} framing={heads||ofBook(people.title)?undefined:'full'} label={look.name} style={artStyle}/></button><strong>{look.name}</strong>{action(look.name,()=>look.head!==undefined?shape(look.name,look.head):give(look.name,look.n))}</section>)}</div>{open&&popup()}</>}
      {tab==='Houses & Interiors'&&(saved&&!homes.length?<p className="vi-empty">Nothing saved yet. Use “Save to library” on a home or a room in Visual Identity.</p>:<div className={grid}>{homes.map(home=>{const n=views[home.name]??0,{item}=home.views[n]??home.views[0]!;return <section className="media-card" key={home.views[0]!.item.id} aria-label={home.name}><button type="button" className="ref-zoom" aria-label={'Enlarge '+item.name} onClick={()=>{setDone('');setError('');setHome({name:home.name,effect:'none'});}}><StickPreview kind="place" designs={savedDesigns(item)} id={item.design.id} style={artStyle} label={item.name} width={half} format={ratio}/></button><strong>{home.name}</strong>
        {home.views.length>1&&<div className="media-views" role="group" aria-label={'Views of '+home.name}>{home.views.map(({label,item:view},i)=><button type="button" key={view.id} aria-pressed={view===item} onClick={()=>setViews({...views,[home.name]:i})}>{label}</button>)}</div>}{action(item.name,()=>giveSaved(item))}</section>;})}</div>)}{home&&homePopup()}
      {tab==='Objects'&&<div className="media-grid">{objects.map(objectCard)}</div>}
      {tab==='Outside Environments'&&<div className={grid}>{outdoors.map(savedCard)}{readyOutdoors.map(n=>{const {name}=readyPlaces[n]!;return <section className="media-card" key={name} aria-label={name}>{picture(name,n)}<strong>{name}</strong>{action(name,()=>give(name,n))}</section>;})}</div>}
      {tab==='Atmosphere'&&<>{tabs(dayTimes.map(dayTimeName),dayTimeName(hour),name=>setHour(dayTimes.find(t=>dayTimeName(t)===name)!),'Time of day')}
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
