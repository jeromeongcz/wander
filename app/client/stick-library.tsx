import { memo, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Pause, Play, Trash2 } from 'lucide-react';
import { request } from './api.ts';
import { ScultaAssets } from './sculta-assets.tsx';
import { runLifecycle } from './action-lifecycle.ts';
import { Enlarge, Popup } from './popup.tsx';
import { Progress } from './progress.tsx';
import { savedPlaces } from '../shared/saved-places.ts';
import { characterActions, type CharacterAction, type Side } from './character-actions.ts';
import { CharacterPlatform } from './character-platform.tsx';
import { portrait, StickPreview, useSavedDrawings, WhenNear, type Choice } from './stick-references.tsx';
import { cinema3d, storybook, styles } from '../shared/stick/build.mjs';
import { isBook } from '../shared/stick/treatment.mjs';
import { castHints, peopleOf, storyLook } from '../shared/stick/hints.mjs';
import { phoneScreens } from '../shared/stick/phone-sides.mjs';
import { firstReady, hairsFor, headHeight, readyLooks } from '../shared/stick/ready-looks.mjs';
import { effectKinds } from '../shared/stick/effects.mjs';
import { dayTimeName, dayTimes } from '../shared/stick/kinds.mjs';
import { readyThings } from '../shared/stick/ready-things.mjs';
import { readyOutdoors, readyPlaces } from '../shared/stick/ready-places.mjs';
import type { Creative } from '../shared/creative.ts';

type LibraryItem={id:string;kind:'character'|'object'|'location'|'effect';name:string};
export type LibraryDesign=LibraryItem&{design:{id:string;kind?:string}};
const targetsOf=(kind:LibraryDesign['kind'],draft:Creative['draft'])=>!draft?[]:
  kind==='character'?draft.characters.flatMap(c=>c.identity?[{id:c.identity.id,name:c.name}]:[]):
  kind==='object'?(draft.props??[]).map(p=>({id:p.id,name:p.name})):
  draft.environments.flatMap(e=>e.identity?[{id:'place-'+e.identity.id,name:e.name}]:[]);

const empty:NonNullable<NonNullable<Creative['draft']>['stickDesigns']>={characters:[],models:[],movements:[],effects:[],approved:{}};
// The same picture is the same object every time, so a press on the page redraws only what it changes.
const ofDesign=new WeakMap<object,typeof empty>(),ofLook=new Map<number,typeof empty>();
const savedDesigns=({design}:LibraryDesign)=>{const kept=ofDesign.get(design)??{...empty,models:[design]};ofDesign.set(design,kept);return kept;};
const looksOf=(n:number)=>{const kept=ofLook.get(n)??{...empty,looks:{sample:n}};ofLook.set(n,kept);return kept;};
const mediaTabs=['Characters','Houses & Interiors','Outside Environments','Objects','Atmosphere','Artwork Designs'] as const;
// The sides somebody is seen from. Only Storybook Cartoon 3D and Cinematic Cartoon 3D draw people in profile; in the other styles left and right are the front, a little turned.
const sides={Front:{face:1,toward:true},'Left side':{face:-1,view:'side'},Back:{face:1,view:'back',toward:true},'Right side':{face:1,view:'side'}} satisfies Record<Side,object>,sidesOf=(style:string)=>(Object.keys(sides) as Side[]).filter(side=>isBook(style)||!side.endsWith('side'));
// A vehicle drawn from every side is turned like a person. It is drawn from its right side.
const objectTurns={Front:{face:1,view:'front'},'Left side':{face:-1},Back:{face:1,view:'back'},'Right side':{face:1}} satisfies Record<Side,object>;
// A phone is seen from its front and back, and with each thing that can be on its screen.
const phoneTurns={Front:{face:1},Back:{face:1,view:'back'},...Object.fromEntries(Object.entries(phoneScreens).map(([view,label])=>[label,{face:1,view}]))};
// A small thing is drawn as it usually lies, then from each side, and broken where there is a drawing of that.
const thingTurns=(sides:Record<string,object>)=>({[sides.front?'Whole':'Front']:{face:1},...Object.fromEntries(Object.entries({front:'Front',back:'Back',left:'Left side',right:'Right side',broken:'Broken'}).filter(([view])=>sides[view]).map(([view,label])=>[label,{face:1,view}]))});
const turnsOf=({sides}:{sides?:Record<string,object>}):Record<string,{face:number;view?:string}>|null=>!sides?null:sides.video?phoneTurns:sides.right?thingTurns(sides):objectTurns;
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
const Person=memo(function Person({n,hair=n,head,side='Front',sheet,framing,label,width=400,style,action,playback,platform}:{platform?:number;playback?:{playing:boolean;rate:number};action?:CharacterAction;n:number;hair?:number;head?:string;side?:Side;sheet:string;framing?:'full'|'close';label:string;width?:number;style:string}){
  const designs=useMemo(()=>({...empty,looks:{sample:n},...(hair!==n?{hairs:{sample:hair}}:{}),...(head?{heads:{sample:head}}:{}),...(sampleOf(n,sheet)?{people:sampleOf(n,sheet)}:{})}),[n,hair,head,sheet]);
  return <StickPreview kind="character" designs={designs} id="sample" style={style} label={label} width={width} format="1:1" turn={sides[side]} action={action} playback={playback} platform={platform} setting={framing==='full'?inFull:framing==='close'?upClose:portrait(sheet)}/>;
});
type AssetCharacter=Choice&{saved?:LibraryItem};
const characterStyles=[cinema3d,storybook];
const isCharacterStyle=(style:string)=>characterStyles.includes(style);
/** The library lists whole people. Hair sheets belong to the appearance panel. */
const characterGroups=(style:string,saved:LibraryItem[]|null)=>{
  const sheet=style===cinema3d?'Cinematic characters':'Storybook characters';
  const groups=['Saved characters','Women','Men','Children & teens','Older adults'].map(title=>({title,sheet,looks:[] as AssetCharacter[]}));
  groups[0]!.looks=(saved??[]).filter(item=>item.kind==='character').map((item,i)=>({name:item.name,n:-1-i,saved:item}));
  readyLooks.forEach(({name,look,gone,sheet:from},i)=>{
    if(gone||from!==sheet)return;
    const group=look.old?4:look.child||look.teen||look.baby||look.toddler?3:look.fem?1:2;
    const label=name.replace(/^(Storybook|Cinematic) /,'');
    groups[group]!.looks.push({name:label.charAt(0).toUpperCase()+label.slice(1),n:i+firstReady});
  });
  return groups.filter(group=>group.looks.length);
};
const SavedCharacter=memo(function SavedCharacter({full,style,label,width,side,action,playback,platform}:{platform?:number;full:LibraryDesign;style:string;label:string;width:number;side:Side;action?:CharacterAction;playback?:{playing:boolean;rate:number}}){
  const designs=useMemo(()=>({...empty,characters:[full.design]}) as unknown as typeof empty,[full]);
  return <StickPreview kind="character" designs={designs} id={full.design.id} style={style} label={label} width={width} format="1:1" turn={sides[side]} action={action} playback={playback} platform={platform} setting={inFull}/>;
});
const idleAction:CharacterAction={name:'Idle',kind:'idle'};
const title=(text:string)=>text.charAt(0).toUpperCase()+text.slice(1);
/** Everything the app can draw ready-made, and the artwork kept from projects. A project's character, location or scene is given one; only the choice is saved. */
export function MediaLibrary({projects,artwork}:{projects:{id:string;title:string}[];artwork:ReactNode}){
  const [tab,setTab]=useState<typeof mediaTabs[number]>('Characters'),[group,setGroup]=useState(''),[views,setViews]=useState<Record<string,number>>({}),[turned,setTurned]=useState<Record<string,string>>({}),[hour,setHour]=useState('day'),[artStyle,setArtStyle]=useState(cinema3d);
  const [busy,setBusy]=useState(''),[error,setError]=useState(''),[done,setDone]=useState(''),[projectId,setProjectId]=useState(''),[creative,setCreative]=useState<Creative|null>(null),[targets,setTargets]=useState<Record<string,string>>({}),[saved,setSaved]=useState<LibraryItem[]|null>(null),{drawings,load}=useSavedDrawings<LibraryDesign>();
  // The home in the popup, with the hour and the weather it is shown in. Without an hour it stays as it was drawn.
  const [placeRatio,setPlaceRatio]=useState<'9:16'|'16:9'>('16:9'),[home,setHome]=useState<{name:string;time?:string;effect:string;asked?:boolean}|null>(null);
  // The person in the popup: which card, from which side, what they do, and the hairstyle chosen for them.
  const [open,setOpen]=useState<(Choice&{side:Side;action?:CharacterAction;hair:number;asked?:boolean})|null>(null);
  const [selected,setSelected]=useState(''),[hairChoice,setHairChoice]=useState<number|null>(null),[side,setSide]=useState<Side>('Front'),
    [motion,setMotion]=useState<CharacterAction>(idleAction),[playing,setPlaying]=useState(true),[rate,setRate]=useState(1);
  // A project read can finish after switching tabs. Keep the character workspace in 3D.
  useEffect(()=>{if(tab==='Characters'&&!isCharacterStyle(artStyle)){setArtStyle(cinema3d);setGroup('');setSelected('');setHairChoice(null);setSide('Front');setMotion(idleAction);}},[tab,artStyle]);
  useEffect(()=>{void request<LibraryItem[]>('/stick-library?names').then(setSaved,()=>setError('Your saved designs could not be read.'));},[]);
  // Only the row moves to the chosen hairstyle: the popup itself opens at the top, on the person.
  useEffect(()=>{const chosen=open&&document.querySelector<HTMLElement>('.person-hair [aria-pressed=true]'),row=chosen?.parentElement;if(row)row.scrollLeft+=chosen.getBoundingClientRect().left-row.getBoundingClientRect().left-(row.clientWidth-chosen.offsetWidth)/2;},[!!open]);
  useEffect(()=>{if(open?.asked||home?.asked)document.querySelector('.person-popup label')?.scrollIntoView({block:'center'});},[open?.asked,home?.asked]);
  const run=(label:string,work:()=>Promise<void>,failed='It could not be added to the project.')=>runLifecycle({begin:()=>{setBusy(label);setError('');setDone('');},fail:setError,end:()=>setBusy('')},work,failed);
  const read=async(id:string)=>{const found=(await request<{creative:Record<string,Creative>}>('/state?project='+id)).creative[id]??null;setCreative(found);return found;};
  const choose=(id:string)=>{setProjectId(id);setCreative(null);setTargets({});setDone('');if(id)void run('Reading the project',async()=>{const used=(await read(id))?.config.renderingStyle;if(used&&styles.includes(used)&&(tab!=='Characters'||isCharacterStyle(used))&&!open&&!home)setArtStyle(used);});};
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
  // What the app draws itself comes with its drawing; what was saved is read when it is shown.
  const fullOf=(item:LibraryItem)=>'design' in item?item as LibraryDesign:drawings[item.id];
  const giveSaved=(item:LibraryItem)=>{
    const id=target!.id;
    const existing=item.kind==='character'?draft!.stickDesigns?.characters:draft!.stickDesigns?.models;
    if((existing as {id:string}[]|undefined)?.some(d=>d.id===id)&&!window.confirm(`Replace ${target!.name}’s current design? Save it to the library first to keep it.`))return;
    void run('Adding '+item.name,async()=>{
      if('design' in item){
        const designs=draft!.stickDesigns??empty,{[id]:_,...approved}=designs.approved;
        await request(`/projects/${projectId}/creative/draft`,{version:creative!.version,draft:{...draft!,stickDesigns:{...designs,approved,models:[...(designs.models as {id:string}[]).filter(d=>d.id!==id),{...(item as LibraryDesign).design,id,name:target!.name}]}}});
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
  // Only what was saved can be deleted; what the app draws itself stays.
  const remove=(item:LibraryItem)=>!item.id.startsWith('ready:')&&<button type="button" className="subtle" aria-label={'Delete '+item.name} disabled={!!busy} onClick={()=>{if(window.confirm(`Delete “${item.name}” from Assets? Projects keep their copies.`))void run('Deleting '+item.name,async()=>{await request('/stick-library/'+item.id,undefined,'DELETE');setSaved(await request<LibraryItem[]>('/stick-library?names'));setDone(item.name+' is deleted from Assets.');},'It could not be deleted.');}}><Trash2 size={14}/> Delete</button>;
  const picture=(name:string,n:number,setting?:{environment:string;effect?:string;time?:string})=><Enlarge name={name}>{large=><WhenNear id={name} name={name} full format={ratio} now={large}>{()=><StickPreview kind="place" designs={looksOf(n)} id="sample" style={artStyle} label={name} width={large?wide:half} format={ratio} fit={large} setting={setting}/>}</WhenNear>}</Enlarge>;
  const groups=characterGroups(artStyle,saved),people=groups.find(g=>g.title===group)??groups[0]!;
  const word=kind==='character'?'character':kind==='scene'?'scene':kind==='object'?'object':'location';
  const choosers=<>
      <label>Project<select value={projectId} onChange={e=>choose(e.target.value)}><option value="">Choose a project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
      {draft&&fits&&!!options.length&&<label>Use for this {word}<select value={target?.id??''} onChange={e=>setTargets({...targets,[kind]:e.target.value})}><option value="">Choose one</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
  </>,notes=<>
    {creative&&!busy&&!options.length&&<p className="message" role="status">This project has no planned {word}s yet. Plan its {kind==='scene'?'shots':'story'} first.</p>}
    {draft&&!fits&&<p className="message" role="status">This project is drawn in {own||'another style'}. {tab==='Characters'&&!isCharacterStyle(own)?'Choose a 3D project to use this character.':'Choose that art style to add to it.'}</p>}
    {busy&&<Progress label={busy}/>}
    {error&&<p className="message" role="alert">{error}</p>}
    {done&&<p className="message" role="status">{done}</p>}
  </>;
  const whole=true,heads=false;
  const active=people.looks.find(l=>String(l.n)===selected)??people.looks[0],hair=hairChoice??active?.n;
  const resetCharacter=()=>{setSelected('');setHairChoice(null);setSide('Front');setMotion(idleAction);};
  const turnCharacter=(view:Side)=>{setSide(view);if(motion.from&&!motion.from.includes(view))setMotion(idleAction);};
  const selectLook=(look:Choice)=>{setSelected(String(look.n));setHairChoice(null);setSide('Front');setDone('');setError('');};
  const useLook=()=>{
    if(!active)return;
    if(active.saved){if(ready)giveSaved(active.saved);else setDone('Choose a project and character to use this design.');return;}
    if(!ready){const chosen=!whole&&!heads?people.looks.find(l=>l.n===hair)??active:active;setOpen({...chosen,side,hair:hair??active.n,action:motion,asked:true});return;}
    if(heads)shape(active.name,active.head!);
    else if(whole)give(active.name,active.n,hair??active.n);
    else {const chosen=people.looks.find(l=>l.n===hair)??active;give(chosen.name,chosen.n);}
  };
  const characterPicture=(look:AssetCharacter,{width=400,framing='full',view='Front',selectedHair=look.n,action,playback,platform}:{platform?:number;width?:number;framing?:'full'|'close';view?:Side;selectedHair?:number;action?:CharacterAction;playback?:{playing:boolean;rate:number}}={})=>look.saved?
    <WhenNear id={look.saved.id} name={look.name} full={fullOf(look.saved)} load={load} format="1:1" now={width>400}>{full=><SavedCharacter full={full} style={artStyle} label={look.name} width={width} side={view} action={action} playback={playback} platform={platform}/>}</WhenNear>:
    <Person n={look.n} hair={selectedHair} side={view} sheet={people.sheet} framing={framing} label={look.name} width={width} style={artStyle} action={action} playback={playback} platform={platform}/>;
  const studio=()=>active&&<div className="character-studio">
    <aside className="character-studio-library" aria-label="Character library">
      <h3>Character library</h3>
      <label className="character-studio-style">Art style<select value={artStyle} onChange={e=>{setArtStyle(e.target.value);setGroup('');resetCharacter();}}>{characterStyles.map(name=><option key={name}>{name}</option>)}</select></label>
      <div className="character-studio-groups" role="group" aria-label="Character categories">{groups.map(g=><button type="button" key={g.title} aria-pressed={g===people} onClick={()=>{setGroup(g.title);resetCharacter();}}>{g.title}</button>)}</div>
      <div className="character-studio-list" role="group" aria-label="Characters">{people.looks.map(look=><button type="button" key={look.n} className="character-studio-card" aria-label={look.name} aria-pressed={look===active} onClick={()=>selectLook(look)}>
        {characterPicture(look,{width:140})}<span>{look.name}</span>
      </button>)}</div>
    </aside>
    <section className="character-studio-center" aria-label="Character preview">
      <div className="character-studio-stage"><span className="character-studio-caption">{active.name} · {artStyle}</span>
        <CharacterPlatform key={active.n} side={side} onView={turnCharacter}>
          {angle=>characterPicture(active,{width:800,view:side,selectedHair:hair??active.n,action:motion,playback:{playing,rate},platform:angle})}
        </CharacterPlatform>
      </div>
      <div className="character-studio-transport">
        <div className="character-studio-play"><button type="button" aria-label={playing?'Pause preview':'Play preview'} onClick={()=>setPlaying(!playing)}>{playing?<Pause size={18}/>:<Play size={18}/>}</button><span>{playing?'Playing':'Paused'}</span>
          <label>Speed <select value={rate} onChange={e=>setRate(Number(e.target.value))}>{[.5,1,1.5,2].map(r=><option key={r} value={r}>{r}×</option>)}</select></label></div>
        <div className="character-studio-actions" role="group" aria-label="Preview actions">{[idleAction,...characterActions].map(a=><button type="button" key={a.name} aria-pressed={motion===a} onClick={()=>{setMotion(a);setPlaying(true);if(a.from&&!a.from.includes(side))setSide(a.from[0]!);}}>{a.name}</button>)}</div>
      </div>
    </section>
    <aside className="character-studio-appearance" aria-label="Appearance">
      <h3>Appearance</h3>
      <div className="character-studio-views"><strong>View</strong><div role="group" aria-label="Character view">{sidesOf(artStyle).map(s=><button type="button" key={s} aria-pressed={s===side} disabled={!!motion.from&&!motion.from.includes(s)} onClick={()=>setSide(s)}>{s}</button>)}</div></div>
      {active.saved?<p className="muted">This saved character keeps its own appearance.</p>:<div className="character-studio-hair"><strong>Hairstyles</strong><div role="group" aria-label="Hairstyles">{hairsFor(active.n).map(h=><button type="button" key={h.n} title={h.name} aria-pressed={h.n===hair} onClick={()=>setHairChoice(h.n)}>
        <Person n={active.n} hair={h.n} sheet={people.sheet} framing="close" label={h.name} width={140} style={artStyle}/><span>{h.name}</span>
      </button>)}</div></div>}
      {heads&&<div className="character-studio-hair"><strong>Head shapes</strong><div role="group" aria-label="Head shapes">{people.looks.map(h=><button type="button" key={h.name} aria-pressed={h===active} onClick={()=>selectLook(h)}><Person n={h.n} head={h.head} sheet={people.title} framing="close" label={h.name} width={140} style={artStyle}/><span>{h.name}</span></button>)}</div></div>}
      <div className="character-studio-project">{choosers}<button type="button" className="primary" disabled={!!busy} onClick={useLook}>Use in project</button>
        {!active.saved&&<button type="button" aria-label={'Enlarge '+active.name} onClick={()=>setOpen({...active,side,hair:hair??active.n,action:motion})}>Open detailed preview</button>}
        {active.saved&&remove(active.saved)}</div>
    </aside>
  </div>;
  const popup=()=>{
    const shown=open!,{name,n,head,side,hair,action:doing}=shown,can=sidesOf(artStyle),seenFrom=(a?:CharacterAction)=>{const some=can.filter(s=>a?.from?.includes(s));return some.length?some:can;},hairs=heads?[]:whole?hairsFor(n):people.looks,use=()=>{
      if(!ready)return setOpen({...shown,asked:true});
      if(head!==undefined)shape(name,head);else if(whole)give(name,n,hair);else give(name,n);
    };
    // People of the storybook rig have small heads: their hair is shown from closer by.
    const near=(h:number)=>{const of=whole?readyLooks[n-firstReady]!.look:sampleOf(h,people.sheet)?.sample;return of?{className:'near',style:{'--head':((1.9*headHeight({...of,cinema:artStyle===cinema3d})-.44)/.9*100).toFixed(0)+'%'} as CSSProperties}:{};};
    return <Popup title={name} className="person-popup" onClose={()=>setOpen(null)}>
      <Person n={n} hair={whole?hair:n} head={head} side={side} sheet={people.sheet} framing="full" label={name} width={1000} style={artStyle} action={doing}/>
      <div className="media-views" role="group" aria-label={'Sides of '+name}>{sidesOf(artStyle).map(s=><button type="button" key={s} aria-pressed={s===side} disabled={!seenFrom(doing).includes(s)} title={seenFrom(doing).includes(s)?undefined:doing!.name+' cannot be seen from this side'} onClick={()=>setOpen({...shown,side:s})}>{s}</button>)}</div>
      <div className="person-actions"><strong id="person-actions">Action</strong><div role="group" aria-labelledby="person-actions">{[undefined,...characterActions].map(a=><button type="button" key={a?.name??''} aria-pressed={a===doing} onClick={()=>setOpen({...shown,action:a,side:seenFrom(a).includes(side)?side:seenFrom(a)[0]!})}>{a?.name??'Stand'}</button>)}</div></div>
      {hairs.length>1&&<div className="person-hair"><strong id="person-hair">Hairstyle</strong><div role="group" aria-labelledby="person-hair">{hairs.map(h=><button type="button" key={h.n} aria-pressed={h.n===(whole?hair:n)} onClick={()=>setOpen(whole?{...shown,hair:h.n}:{...shown,...h,hair:h.n})}>
        <span {...near(h.n)}><Person n={whole?n:h.n} hair={h.n} sheet={people.sheet} framing="close" label={h.name} width={220} style={artStyle}/></span>{h.name}</button>)}</div></div>}
      {(shown.asked||!!projectId)&&choosers}
      <div className="person-add">{shown.asked&&!target&&!busy&&(!draft||fits)&&<p className="message" role="status">Choose the project and the character who gets this look.</p>}
      {notes}
      <button type="button" className="primary" disabled={!!busy||!!shown.asked&&!ready} onClick={use}>Add to project</button></div>
    </Popup>;
  };
  const pills=(label:string,options:[string,boolean,()=>void][])=>{const id='pick-'+label.toLowerCase().replace(/ /g,'-');return <div className="person-actions"><strong id={id}>{label}</strong><div role="group" aria-labelledby={id}>{options.map(([name,pressed,use])=><button type="button" key={name} aria-pressed={pressed} onClick={use}>{name}</button>)}</div></div>;};
  const homePopup=()=>{
    const shown=home!,{views:all}=homes.find(h=>h.name===shown.name)!,n=views[shown.name]??0,{item,label}=all[n]??all[0]!;
    return <Popup title={shown.name} className="person-popup home-popup" onClose={()=>setHome(null)}>
      <WhenNear id={item.id} name={item.name} full={fullOf(item)} load={load} format={ratio} now>{full=><StickPreview kind="place" designs={savedDesigns(full)} id={full.design.id} style={artStyle} label={item.name} width={wide} format={ratio} fit={ratio==='9:16'} setting={{time:shown.time,effect:shown.effect}} live={shown.effect!=='none'}/>}</WhenNear>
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
  const savedPicture=(item:LibraryItem,{id,name,kind}=item)=><Enlarge name={name}>{large=><WhenNear id={id} name={name} full={fullOf(item)} load={load} format={ratio} now={large}>{full=><StickPreview kind={kind==='location'?'place':'object'} designs={savedDesigns(full)} id={full.design.id} style={artStyle} label={name} width={large?wide:half} format={ratio} fit={large}/>}</WhenNear>}</Enlarge>;
  const savedCard=(item:LibraryItem)=><section className="media-card" key={item.id} aria-label={item.name}>{savedPicture(item)}<strong>{item.name}</strong>{action(item.name,()=>giveSaved(item))}{remove(item)}</section>;
  const objectCard=(item:LibraryItem)=>{
    const {name}=item,whole=fullOf(item),turns=turnsOf((whole?.design??{}) as {sides?:Record<string,object>}),side=turned[item.id]??(turns===objectTurns?'Right side':Object.keys(turns??{})[0]!),shown=!whole?empty:turns===phoneTurns?{...callers,...savedDesigns(whole),characters:(callers as {characters?:never[]}).characters??[]}:savedDesigns(whole);
    const pick=turns&&<div className="media-views" role="group" aria-label={'Sides of '+name}>{Object.keys(turns).map(s=><button type="button" key={s} aria-pressed={s===side} onClick={()=>setTurned({...turned,[item.id]:s})}>{s}</button>)}</div>;
    return <section className="media-card" key={item.id} aria-label={name}><Enlarge name={name}>{large=><><WhenNear id={item.id} name={name} full={whole} load={load} format="16:9" now={large}>{({design})=><StickPreview kind="object" designs={shown} id={design.id} style={artStyle} label={turns?name+', '+side.toLowerCase():name} width={large?1280:640} format="16:9" fit={large} turn={turns?.[side]}/>}</WhenNear>{large&&pick}</>}</Enlarge><strong>{name}</strong>{pick}{action(name,()=>giveSaved(item))}{remove(item)}</section>;
  };
  const shapes=pills('Video shape',(['9:16','16:9'] as const).map(name=>[name,name===ratio,()=>setPlaceRatio(name)]));
  const {homes,outdoors}=savedPlaces(saved??[]),objects=[...(saved??[]).filter(i=>i.kind==='object'),...appThings];
  const tabs=(names:string[],open:string,set:(name:string)=>void,label:string)=><div className="segments studio-tabs" role="tablist" aria-label={label}>{names.map(name=><button type="button" role="tab" key={name} aria-selected={name===open} aria-pressed={name===open} onClick={()=>set(name)}>{name}</button>)}</div>;
  return <div className="media-library">
    {tabs([...mediaTabs],tab,name=>{setTab(name as typeof tab);if(name==='Characters'&&!isCharacterStyle(artStyle)){setArtStyle(cinema3d);setGroup('');resetCharacter();}setDone('');setError('');},'Artwork and media')}
    {tab==='Artwork Designs'?artwork:<>
      <p className="muted">{{Characters:'Choose a character on the left, preview their actions, and adjust their hairstyle on the right. No AI request is needed.','Houses & Interiors':'The homes and buildings you saved. Each view is added and deleted on its own.','Outside Environments':'Places outdoors. They follow the hour and the weather of each shot.',Objects:'Things saved from your projects, and things the app draws itself.',Atmosphere:'Weather and light over a scene. Choose the hour, then use it for every shot of a scene.'}[tab]}{tab!=='Characters'&&' No AI request is needed.'}</p>
      {tab!=='Characters'&&<div className="media-bar">
        <label>Art style<select value={artStyle} onChange={e=>setArtStyle(e.target.value)}>{styles.map(name=><option key={name}>{name}</option>)}</select></label>
        {choosers}
      </div>}
      {!!onlyPlaces&&shapes}
      {notes}
      {tab==='Characters'&&<>{studio()}{open&&popup()}</>}
      {tab==='Houses & Interiors'&&(saved&&!homes.length?<p className="vi-empty">Nothing saved yet. Use “Save to library” on a home or a room in Visual Identity.</p>:<div className={grid}>{homes.map(home=>{const n=views[home.name]??0,{item}=home.views[n]??home.views[0]!;return <section className="media-card" key={home.views[0]!.item.id} aria-label={home.name}><button type="button" className="ref-zoom" aria-label={'Enlarge '+item.name} onClick={()=>{setDone('');setError('');setHome({name:home.name,effect:'none'});}}><WhenNear id={item.id} name={item.name} full={fullOf(item)} load={load} format={ratio}>{full=><StickPreview kind="place" designs={savedDesigns(full)} id={full.design.id} style={artStyle} label={item.name} width={half} format={ratio}/>}</WhenNear></button><strong>{home.name}</strong>
        {home.views.length>1&&<div className="media-views" role="group" aria-label={'Views of '+home.name}>{home.views.map(({label,item:view},i)=><button type="button" key={view.id} aria-pressed={view===item} onClick={()=>setViews({...views,[home.name]:i})}>{label}</button>)}</div>}{action(item.name,()=>giveSaved(item))}{remove(item)}</section>;})}</div>)}{home&&homePopup()}
      {tab==='Objects'&&<><ScultaAssets/><div className="media-grid">{objects.map(objectCard)}</div></>}
      {tab==='Outside Environments'&&<div className={grid}>{outdoors.map(savedCard)}{readyOutdoors.map(n=>{const {name}=readyPlaces[n]!;return <section className="media-card" key={name} aria-label={name}>{picture(name,n)}<strong>{name}</strong>{action(name,()=>give(name,n))}</section>;})}</div>}
      {tab==='Atmosphere'&&<>{tabs(dayTimes.map(dayTimeName),dayTimeName(hour),name=>setHour(dayTimes.find(t=>dayTimeName(t)===name)!),'Time of day')}
        <div className="media-grid">{['none',...effectKinds].map(effect=>{const name=effect==='none'?'Clear':title(effect);return <section className="media-card" key={effect} aria-label={name}>{picture(name,readyOutdoors[0]!,{environment:'village',effect,time:hour})}<strong>{name}</strong>{action(name,()=>air(effect,name))}</section>;})}</div></>}
    </>}
  </div>;
}
