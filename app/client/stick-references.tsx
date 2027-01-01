import { Popup } from './popup.tsx';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Box, Check, Package, Sparkles } from 'lucide-react';
import { PlaceViews } from './place-views.tsx';
import { ofShape, type PlaceView } from '../shared/stick/views.mjs';
import type { Draft } from '../shared/creative.ts';
import { drawReference } from './reference-picture.ts';
import { WATCH, type CharacterAction } from './character-actions.ts';
import { designKey, inShots, settingOf } from '../shared/stick/designs.mjs';
import { cinema3d, drawsPeople, storybook } from '../shared/stick/build.mjs';
import { castHints, peopleOf } from '../shared/stick/hints.mjs';
import { firstReady, readyLooks } from '../shared/stick/ready-looks.mjs';
import { menHeads, womenHeads } from '../shared/stick/heads.mjs';
import { readyOutdoors, readyPlaceOf, readyPlaces } from '../shared/stick/ready-places.mjs';
import { tablesOf } from '../shared/stick/tables.mjs';
import { readyThings } from '../shared/stick/ready-things.mjs';
import { savedPlaces } from '../shared/saved-places.ts';
import { designProblems } from '../shared/stick/design-check.mjs';
import { effectKinds, effectFor } from '../shared/stick/effects.mjs';
import {isPortrait,portraitLinks} from '../shared/stick/portraits.mjs';
import { request } from './api.ts';
import { runLifecycle } from './action-lifecycle.ts';
import { Progress } from './progress.tsx';

type Kind='character'|'object'|'place'|'effect';
type Design={id:string};
type SavedName={id:string;kind:'character'|'object'|'location'|'effect';name:string};
type Saved=SavedName&{design:{id:string}};
const libraryKind={character:'character',object:'object',place:'location',effect:'effect'} as const;
const readyMade=['Short hair','Long hair','Bun','Ponytail','Cap','Glasses'];
/** What Choose offers: in the cartoon styles their own looks, each kind of person and each way of drawing in its own list, then head shapes; Storybook Cartoon 3D and Cinematic Cartoon 3D have lists of their own people and hair first; in the others the six every style has.
 * A head shape goes with any hair; the look beside it is only what a picture without a person wears. */
/** Both styles share the hair sheets; each has people of its own. */
const bookName=(style:string)=>style===storybook?'Storybook ':style===cinema3d?'Cinematic ':'';
export const ofBook=(title:string)=>/^(Storybook|Cinematic) /.test(title),wholePeople=(title:string)=>ofBook(title)&&title.endsWith(' characters');
export type Choice={name:string;n:number;head?:string};
export const choices=(style:string,man:boolean):{title:string;looks:Choice[]}[]=>drawsPeople(style)?[...(bookName(style)?['characters',...(man?['men','boys','women']:['women','men','boys'])].map(who=>({title:bookName(style)+who,looks:readyLooks.flatMap(({name,sheet},n)=>sheet===(who==='characters'?bookName(style):'Storybook ')+who?[{name,n:n+firstReady}]:[])})):[]),...[!man,man].flatMap(fem=>[...[undefined,'comic'].map(face=>({title:face?(fem?'Comic women':'Comic men'):fem?'Women & girls':'Men & boys',
  looks:readyLooks.flatMap(({name,look,gone,sheet},n)=>!gone&&!sheet&&look.fem===fem&&look.face===face?[{name,n:n+firstReady}]:[])})),
  {title:fem?'Women’s heads':'Men’s heads',looks:(fem?womenHeads:menHeads).map(([name,head=''])=>({name,head,n:firstReady+readyLooks.findIndex(l=>l.name===(fem?'Top bun':'Buzz cut'))}))}])]:[{title:'Ready-made',looks:readyMade.map((name,n)=>({name,n}))}];
/** How the picture of a storybook choice is taken: hair from close by, whole people in full and in their real size next to each other. */
export const portrait=(title:string)=>({environment:'stage',...(wholePeople(title)?{shot:'medium',sized:true}:{shot:'close'})});
const onlyDesign=(kind:Kind,design:{id:string}|null)=>({characters:design&&kind==='character'?[design]:[],models:design&&(kind==='object'||kind==='place')?[design]:[],effects:[],movements:[],approved:{}});
const kindLabel:Record<Kind,string>={character:'Character',object:'Object',place:'Environment',effect:'Effect'};
/** The picture is as tall as the video: portrait for 9:16, square for 1:1, wide for 16:9, and the old 4:3 when the format is not known. */
const heightOf=(width:number,format?:string)=>Math.round(width*(format==='9:16'?16/9:format==='1:1'?1:format==='16:9'?9/16:3/4));
export function StickPreview({kind,designs,id,style,label,width=320,setting,format,fit,turn,action,live=false,playback,platform}:{platform?:number;playback?:{playing:boolean;rate:number};live?:boolean;action?:CharacterAction;turn?:{face:number;view?:string;toward?:boolean};format?:string;fit?:boolean;setting?:{environment?:string;place?:string;effect?:string;time?:string;shot?:string;sized?:boolean};kind:Kind;designs:NonNullable<Draft['stickDesigns']>;id:string;style:string;label:string;width?:number}){
  const canvas=useRef<HTMLCanvasElement>(null),[failed,setFailed]=useState(''),since=useRef<{action?:CharacterAction;at:number}>({at:0}),clock=useRef({action,time:0});
  useEffect(()=>{
    const context=canvas.current?.getContext('2d');
    if(!context)return;
    // A place with a reference view is shown from there, since that is what is approved with it.
    const view=kind==='place'?(designs.models as {id:string;views?:{id:string;aspect:number}[]}[]).find(m=>m.id===id)?.views:undefined;
    const kept={},draw=(moment?:number)=>{
      try{drawReference(context,width,heightOf(width,format),{kind,id,designs,style,setting:view?.length?{environment:'room',...setting,matchView:{view:ofShape(view,format)[0]!.id}}:setting,turn,action,platform},moment,live?kept:undefined);setFailed('');return true;}
      catch(e){setFailed(e instanceof Error?e.message:'This reference could not be drawn.');return false;}
    };
    // An action was asked for by hand, as with the play button of a video, so it also moves where the device or the app asks for less motion.
    // A place has thousands of shapes: the pressed button shows first, and only the last of quick presses is drawn.
    if(playback){
      if(clock.current.action!==action)clock.current={action,time:0};
      if(!playback.playing){draw(clock.current.time);return;}
      let frame=0,last:number|undefined,next=0;
      const play=(now:number)=>{if(last!==undefined)clock.current.time=(clock.current.time+Math.min(.1,(now-last)/1000)*playback.rate)%WATCH;last=now;
        if(now>=next){if(!draw(clock.current.time))return;next=now+Math.max(30,(performance.now()-now)*2);}frame=requestAnimationFrame(play);};
      frame=requestAnimationFrame(play);return()=>cancelAnimationFrame(frame);
    }
    if(!action&&!live){if(kind!=='place'||!setting){draw();return;}const soon=setTimeout(draw,20);return()=>clearTimeout(soon);}
    // Another side or hairstyle goes on with the movement where it was.
    if(since.current.action!==action)since.current={action,at:performance.now()};
    // A slow device draws fewer pictures, so its buttons still answer.
    let frame=0,next=0;
    const play=(now:number)=>{if(now>=next){if(!draw(action?Math.max(0,now-since.current.at)/1000%WATCH:now/1000))return;next=now+Math.max(30,(performance.now()-now)*2);}frame=requestAnimationFrame(play);};
    frame=requestAnimationFrame(play);return()=>cancelAnimationFrame(frame);
  },[kind,designs,id,style,format,JSON.stringify(setting),turn,action,live,playback?.playing,playback?.rate,platform]);
  return <><canvas ref={canvas} width={width} height={heightOf(width,format)} role="img" aria-label={label+' reference'} style={fit?{width:'auto',height:'auto',maxWidth:'100%',maxHeight:'calc(100dvh - 160px)',borderRadius:8}:{maxWidth:'100%',borderRadius:8}}/>{failed&&<p className="message" role="alert">{failed}</p>}</>;
}
/** The saved drawings read so far, by the id of the saved design; null could not be read. A saved drawing never changes, so it is kept while the page is open. */
export function useSavedDrawings<T extends {design:{id:string}}>(){
  const [drawings,setDrawings]=useState<Record<string,T|null>>({});
  const load=useCallback((id:string)=>void request<T>('/stick-library/'+id).then(item=>setDrawings(old=>({...old,[id]:item})),()=>setDrawings(old=>({...old,[id]:null}))),[]);
  const retry=useCallback(()=>setDrawings(old=>Object.fromEntries(Object.entries(old).filter(([,item])=>item))),[]);
  return {drawings,load,retry};
}
/** A picture that is drawn once its card comes near, since a place has thousands of shapes and can be megabytes. `load` reads a drawing that is still `undefined`. */
export function WhenNear<T>({id,name,full,load,format,now=false,children}:{id:string;name:string;full:T|null|undefined;load?:(id:string)=>void;format?:string;now?:boolean;children:(full:T)=>ReactNode}){
  const box=useRef<HTMLDivElement>(null),[near,setNear]=useState(now);
  useEffect(()=>{
    if(near||!box.current)return;
    const watch=new IntersectionObserver(seen=>{if(seen.some(s=>s.isIntersecting))setNear(true);},{root:box.current.closest('.artwork-results-body'),rootMargin:'80px'});
    watch.observe(box.current);return()=>watch.disconnect();
  },[near]);
  useEffect(()=>{if(near&&full===undefined)load?.(id);},[near,id,full,load]);
  return near&&full?<>{children(full)}</>
    :<div ref={box} className="ref-blank" style={{aspectRatio:`320/${heightOf(320,format)}`,maxHeight:'70dvh'}}>{full===null?<p className="message" role="alert">This drawing could not be read. Open this page again to retry.</p>:<Progress label={'Reading '+name}/>}</div>;
}
/** One of the saved designs to choose. Pressing a view of one home draws only that home again. */
const SavedPicture=memo(function SavedPicture({kind,item,full,load,style,format}:{kind:Kind;item:SavedName;full?:Saved|null;load:(id:string)=>void;style:string;format?:string}){
  const designs=useMemo(()=>onlyDesign(kind,full?.design??null) as unknown as NonNullable<Draft['stickDesigns']>,[kind,full]);
  return <WhenNear id={item.id} name={item.name} full={full} load={load} format={format}>{({design})=><StickPreview kind={kind} designs={designs} id={design.id} style={style} label={item.name} format={format}/>}</WhenNear>;
});
export function StickReferences({draft,change,style,design,projectId,designing,format,provided}:{provided?:{environments:Record<string,string>;objects:Record<string,string>};format?:string;designing?:{running:string[];queued:string[]};projectId:string;draft:Draft;change:(next:Draft)=>void;style:string;design:(ids:string[],instruction:string,fresh?:boolean,view?:boolean)=>void}){
  const [notes,setNotes]=useState<Record<string,string>>({});
  const targets=[
    ...draft.characters.flatMap(c=>c.identity?[{id:c.identity.id,name:c.name,kind:'character' as Kind}]:[]),
    ...(draft.props??[]).map(p=>({id:p.id,name:p.name,kind:'object' as Kind})),
    ...draft.environments.flatMap(e=>e.identity?[{id:'place-'+e.identity.id,name:e.name,kind:'place' as Kind}]:[]),
  ];
  const supplied=(id:string)=>provided?.environments[id]??provided?.objects[id];
  const designs=draft.stickDesigns??{characters:[],models:[],movements:[],effects:[],approved:{}};
  // The cast order picks each built-in look, the same way the shots do. It is for drawing only and is never saved.
  const shownDesigns=useMemo(()=>({...designs,portraits:portraitLinks(draft),cast:draft.characters.map(c=>c.identity?.id),hints:castHints(draft.characters),people:peopleOf(style,draft.characters),tables:tablesOf(draft.environments)}),[draft,style]);
  const cartoon=drawsPeople(style??'');
  const hairOf=(id:string)=>draft.characters.find(c=>c.identity?.id===id)?.identity?.fields?.Hair;
  const stock=draft.characters.filter(c=>c.identity&&!designs.characters.some(d=>(d as Design).id===c.identity!.id)&&designs.looks?.[c.identity.id]===undefined);
  const effects=designs.effects as {id:string;name:string;kind:string}[];
  const found=(id:string):Design|undefined=>[...designs.characters,...designs.models,...effects].find(d=>d.id===id);
  const [busy,setBusy]=useState(''),[message,setMessage]=useState(''),[enlarged,setEnlarged]=useState(''),[picking,setPicking]=useState(''),[viewing,setViewing]=useState(''),[tab,setTab]=useState(''),[rooms,setRooms]=useState<Record<string,number>>({}),[library,setLibrary]=useState<SavedName[]|null>(null);
  const {drawings,load:readDrawing,retry}=useSavedDrawings<Saved>();
  const save=(id:string,name:string)=>void runLifecycle({begin:()=>{setBusy('Saving '+name+' to the library');setMessage('');},fail:setMessage,end:()=>setBusy('')},async()=>{
    await request('/stick-library',{projectId,designId:id});
    setMessage(name+' saved to the library, as last saved in the plan.');
  },'The design could not be saved to the library.');
  const openPicker=(id:string)=>{
    setPicking(id);setTab('');setLibrary(null);retry();
    void request<SavedName[]>('/stick-library?names').then(setLibrary,()=>{setLibrary([]);setMessage('The asset library could not be read.');});
  };
  // A choice replaces this reference's own design, so say so first. It needs approval again.
  const give=(t:{id:string;name:string;kind:Kind},choice:{look:number}|{design:{id:string};saved?:string})=>{
    if(found(t.id)&&!window.confirm(`Replace ${t.name}’s current design? Save it to the library first to keep it.`))return;
    const key=t.kind==='character'?'characters':'models',looks={...designs.looks},approved={...designs.approved};
    delete looks[t.id];delete approved[t.id];
    const list=(designs[key] as {id:string}[]).filter(d=>d.id!==t.id);
    if('look' in choice)looks[t.id]=choice.look;else list.push({...choice.design,id:t.id});
    // Hair chosen for the look somebody had goes with it.
    const {[t.id]:_,...hairs}=designs.hairs??{},{[t.id]:_was,...picks}=designs.picks??{};
    if('design' in choice&&choice.saved)picks[t.id]={saved:choice.saved};
    change({...draft,stickDesigns:{...designs,hairs,looks,approved,picks,[key]:list}});
    setPicking('');
  };
  // The head changes on its own: hair, clothes and an approved design stay.
  const shape=(id:string,head:string)=>{const {[id]:_,...heads}=designs.heads??{};change({...draft,stickDesigns:{...designs,heads:head?{...heads,[id]:head}:heads}});setPicking('');};
  const asked=(id:string)=>designs.requests?.[id]??[];
  const forget=(id:string)=>{const {[id]:_,...requests}=designs.requests??{};change({...draft,stickDesigns:{...designs,requests}});};
  const removeEffect=(id:string)=>change({...draft,stickDesigns:{...designs,effects:effects.filter(e=>e.id!==id)}});
  // A ready-made look counts as chosen, so "design missing" leaves it alone.
  const isReady=(t:{id:string;kind:Kind})=>t.kind==='place'?readyPlaceOf(t.id,designs)!==undefined:designs.looks?.[t.id]!==undefined;
  const missing=targets.filter(t=>!supplied(t.id)&&!(cartoon&&t.kind==='character')&&!found(t.id)&&!isReady(t)).map(t=>t.id);
  const unused=(t:{id:string;kind:Kind})=>t.kind==='object'&&!found(t.id)&&!inShots(draft,t.id);
  const all=[...targets.filter(t=>!supplied(t.id)).map(t=>t.id),...effects.map(e=>e.id)];
  const pending=all.map(found).filter((d):d is Design=>!!d&&designs.approved[d.id]!==designKey(d));
  const approveAll=()=>change({...draft,stickDesigns:{...designs,approved:{...designs.approved,...Object.fromEntries(pending.map(d=>[d.id,designKey(d)]))}}});
  const waiting=(id:string)=>designing?.running.includes(id)?'designing':designing?.queued.includes(id)?'queued':'';
  const approve=(id:string,key:string|null)=>{
    const approved={...designs.approved};
    if(key)approved[id]=key;else delete approved[id];
    change({...draft,stickDesigns:{...designs,approved}});
  };
  return <section className="vi-group"><div className="vi-group-head"><h3>Three.js references</h3><span className="chip">{targets.length-missing.length} of {targets.length} designed</span><span className="vi-spacer"/>
    <div className="vi-controls">
      {!!missing.length&&<button type="button" className="ai-button" onClick={()=>design(missing.slice(0,24),'')}><Sparkles size={15}/> {missing.length===targets.length?'Design all':'Design missing references'}</button>}
      {all.some(found)&&<button type="button" className="ai-button" onClick={()=>design(all.slice(0,24),'')}><Sparkles size={15}/> Redesign all</button>}
      {!!pending.length&&<button type="button" className="primary" onClick={approveAll}><Check size={15}/> Approve all</button>}
    </div></div>
    <label>Add atmosphere effect<select value="" onChange={e=>{const added=effectFor(e.target.value);if(added)change({...draft,stickDesigns:{...designs,effects:[...effects,added]}});}}>
      <option value="" disabled>Choose an effect</option>{effectKinds.filter(k=>!effects.some(e=>e.kind===k)).map(k=><option key={k} value={k}>{k}</option>)}</select></label>
    {busy&&<Progress label={busy}/>}{message&&<p className="message" role="status">{message}</p>}
    <small className="muted">Drawn from shapes in the project’s artwork style. Approve each one before you approve the shots that use it.{cartoon?'':' An undesigned character uses the built-in stickman.'}</small>
    {cartoon&&draft.characters.length>0&&<p role="status" className="message">In this style people are drawn from their descriptions: skin, hair, clothing, shoes, age and build. To change someone, edit those words in Creative Studio. No AI request is needed. Someone who has a design wears what the design shows: change those clothes with Redraw or Adjust.</p>}
    {!cartoon&&stock.length>0&&<p role="status" className="message">Not designed yet: {stock.map(c=>c.name).join(', ')}. They are drawn as a stock figure that follows only their described hair and trousers. Design them before you approve their shots.</p>}
    <div className="ref-gallery">{[...targets,...effects.map(e=>({id:e.id,name:e.name,kind:'effect' as Kind}))].map(t=>{
      const current=found(t.id),approved=!!current&&designs.approved[t.id]===designKey(current);
      // An undesigned character is drawn anyway, as the built-in figure; other things have nothing to show yet.
      const problems=designProblems(current,t.kind,{hair:hairOf(t.id)});
      if(supplied(t.id))return <div className="ref-tile" key={t.id} role="group" aria-label={t.name}>
        <span className="ref-kind">{t.kind==='place'?'Environment':'Object'}</span><strong>{t.name}</strong>
        <span className="vi-pill approved">3D world provided {t.kind==='place'?'Environment':'Object'}</span>
        <small className="muted">{supplied(t.id)} · Uses the world’s existing scenery.</small>
      </div>;
      return <div className="ref-tile" key={t.id} role="group" aria-label={t.name}>
        {current||t.kind==='character'||isReady(t)?<button type="button" className="ref-zoom" aria-label={'Enlarge '+t.name} onClick={()=>setEnlarged(t.id)}><StickPreview kind={t.kind} designs={shownDesigns} id={t.id} style={style} label={t.name} format={format} setting={settingOf(draft,t.id)}/></button>:<span className="ref-blank" aria-hidden="true"><Package size={28}/></span>}
        <span className="ref-kind">{kindLabel[t.kind]}</span><strong>{t.name}</strong><span className={'vi-pill '+(approved&&!waiting(t.id)?'approved':'draft')}>{waiting(t.id)||(current?(approved?'approved':'draft'):isReady(t)?'ready-made':cartoon&&t.kind==='character'?'from description':'not designed')}</span>
        {current&&designs.picks?.[t.id]?.saved&&<small className="muted">{designs.picks[t.id]!.change?'New, made from your saved ':'Your saved '}“{designs.picks[t.id]!.saved}”</small>}
        {unused(t)&&<small className="muted">No shot shows this, so the video does not need a design for it.</small>}
        {t.kind==='object'&&isPortrait(t.name)&&<fieldset className="portrait-subjects">
          <legend>People in this picture</legend>
          {(draft.characters??[]).filter(c=>c.identity).map(c=>{
            const id=c.identity!.id,selected=portraitLinks(draft)[t.id]??[];
            return <label key={id}><input type="checkbox" checked={selected.includes(id)} onChange={e=>{
              const next=e.target.checked?[...selected,id]:selected.filter(x=>x!==id);
              change({...draft,portraitLinks:{...draft.portraitLinks,[t.id]:next}});
            }}/>{c.name}</label>;
          })}
          {!(portraitLinks(draft)[t.id]?.length)&&<small className="muted">Choose the cast members to show in the frame.</small>}
        </fieldset>}
        {problems.length>0&&<div className="ref-problems"><p role="status" className="warn-text">{problems.join(' ')}</p>
          <button type="button" className="ai-button" disabled={!!waiting(t.id)} onClick={()=>design([t.id],('Fix this: '+problems.join(' ')).slice(0,500))}><Sparkles size={15}/> Fix with AI</button></div>}
        <div className="ref-actions">
          {current&&<input maxLength={500} value={notes[t.id]??''} aria-label={'Change request for '+t.name} placeholder="What should it be?" onChange={e=>setNotes({...notes,[t.id]:e.target.value})}/>}
          {asked(t.id).length>0&&<small className="muted ref-asked">You asked: {asked(t.id).map(r=>`“${r}”`).join(', ')} <button type="button" className="subtle" onClick={()=>forget(t.id)}>Forget</button></small>}
          <button type="button" className="ai-button" title={current?'Draws it again from nothing and follows what you asked':undefined} disabled={!!waiting(t.id)} onClick={()=>design([t.id],current?notes[t.id]?.trim()??'':'',!!current)}><Sparkles size={15}/> {!current?'Design':'Redraw'}</button>
          {current&&!!notes[t.id]?.trim()&&<button type="button" className="ai-button" title="Keeps this drawing and changes the detail you name" disabled={!!waiting(t.id)} onClick={()=>design([t.id],notes[t.id]!.trim())}><Sparkles size={15}/> Adjust</button>}
          {current&&<button type="button" className={approved?'subtle':'primary'} onClick={()=>approve(t.id,approved?null:designKey(current))}><Check size={15}/> {approved?'Revoke':'Approve'}</button>}
          {current&&<button type="button" disabled={!!busy} onClick={()=>save(t.id,t.name)}>Save to library</button>}
          {t.kind==='place'&&current&&<button type="button" aria-label={'Reference view of '+t.name} onClick={()=>setViewing(t.id)}><Box size={15}/> {(current as {views?:object[]}).views?.length?'Check reference view':'Add reference view'}</button>}
          {t.kind!=='effect'&&<button type="button" aria-label={(t.kind==='place'?'Choose environment for ':'Choose for ')+t.name} onClick={()=>openPicker(t.id)}><Package size={15}/> {t.kind==='place'?'Choose environment':'Choose'}</button>}
          {t.kind==='effect'&&<button type="button" className="subtle" onClick={()=>removeEffect(t.id)}>Remove</button>}
        </div>
      </div>;
    })}</div>
    {targets.filter(t=>t.id===picking).map(t=>{
      const saved=(library??[]).filter(item=>item.kind===libraryKind[t.kind]),man=(shownDesigns.people as Record<string,{fem?:boolean}>)[t.id]?.fem===false;
      const mine={title:'My library'},things={title:'Ready-made',things:readyThings},first=t.kind==='object'&&readyThings.some(x=>x.words.test(t.name));
      const groups:{title:string;looks?:Choice[];things?:typeof readyThings}[]=[...(first?[things]:[]),...(t.kind==='character'?choices(style,man):t.kind==='place'?[mine,{title:'Outside Environments',looks:readyOutdoors.map(n=>({name:readyPlaces[n]!.name,n}))}]:[]),...(t.kind==='place'?[]:[mine]),...(t.kind==='object'&&!first?[things]:[])],open=groups.find(g=>g.title===tab)??groups[0]!;
      // As in Assets: a place in the shape of the video and a home as one card with its views; a thing in a wide picture, so a jeepney fits.
      const place=t.kind==='place',wide=t.kind==='object'?'16:9':undefined,gallery='ref-gallery'+(place?' ref-places':''),{homes,outdoors}=savedPlaces(place?saved:[]),cards=[...homes,...(place?outdoors:saved).map(item=>({name:item.name,views:[{label:item.name,item}]}))];
      return <Popup key={t.id} title={(t.kind==='place'?'Choose environment for ':'Choose for ')+t.name} onClose={()=>setPicking('')}>
        {groups.length>1&&<div className="segments studio-tabs ref-tabs" role="tablist" aria-label={'Where to choose for '+t.name}>{groups.map(g=><button key={g.title} type="button" role="tab" aria-selected={g===open} aria-pressed={g===open} onClick={()=>setTab(g.title)}>{g.title}</button>)}</div>}
        {open.looks?<div className={gallery} role="tabpanel" aria-label={open.title}>{open.looks.map(({name,n,head})=><div className="ref-tile" key={name}>
          <StickPreview kind={t.kind} designs={(head!==undefined?{...shownDesigns,heads:{[t.id]:head}}:{...shownDesigns,...onlyDesign(t.kind,null),looks:{[t.id]:n},hairs:{}}) as unknown as NonNullable<Draft['stickDesigns']>} id={t.id} style={style} label={name} {...(head!==undefined||ofBook(open.title)?{setting:portrait(open.title),format:'1:1'}:place?{format}:{})}/>
          <div className="ref-actions"><button type="button" onClick={()=>head!==undefined?shape(t.id,head):give(t,{look:n})}>Use {name}</button></div></div>)}</div>
        :open.things?<div className="ref-gallery" role="tabpanel" aria-label={open.title}>{open.things.map(({words,...thing})=>{const design={...thing,id:t.id,name:t.name};return <div className="ref-tile" key={thing.name}>
          <StickPreview kind={t.kind} designs={onlyDesign(t.kind,design) as unknown as NonNullable<Draft['stickDesigns']>} id={t.id} style={style} label={thing.name} format={wide}/>
          <strong>{thing.name}</strong><div className="ref-actions"><button type="button" onClick={()=>give(t,{design})}>Use {thing.name}</button></div></div>;})}</div>
        :!library?<Progress label="Reading the library"/>:!saved.length?<p className="muted" role="tabpanel" aria-label={open.title}>Nothing saved yet. “Save to library” on a designed reference puts it here.</p>:
        <div className={gallery} role="tabpanel" aria-label={open.title}>{cards.map(({name,views})=>{const {item}=views[rooms[name]??0]??views[0]!,full=drawings[item.id];return <div className="ref-tile" key={views[0]!.item.id}>
          <SavedPicture kind={t.kind} item={item} full={full} load={readDrawing} style={style} format={place?format:wide}/>
          <strong>{name}</strong>{views.length>1&&<div className="media-views" role="group" aria-label={'Views of '+name}>{views.map(({label,item:view},i)=><button type="button" key={view.id} aria-pressed={view===item} onClick={()=>setRooms({...rooms,[name]:i})}>{label}</button>)}</div>}
          <div className="ref-actions"><button type="button" aria-label={'Use saved '+item.name} disabled={!full} onClick={()=>full&&give(t,{design:full.design,saved:item.name})}>Use</button></div></div>;})}</div>}
      </Popup>;
    })}
    {targets.filter(t=>t.id===viewing).map(t=>{const model=found(t.id) as {id:string;name?:string;views?:PlaceView[]}|undefined;
      return model&&<PlaceViews key={t.id} model={{...model,name:t.name}} style={style} designs={shownDesigns} busy={!!waiting(t.id)} draw={()=>{setViewing('');design([t.id],'',false,true);}} close={()=>setViewing('')}
        save={views=>{const {[t.id]:was,...others}=designs.approved,{views:_old,...rest}=model,next={...rest,...(views.length?{views}:{})},approved=was===designKey(next)?designs.approved:others;change({...draft,stickDesigns:{...designs,approved,models:designs.models.map(m=>(m as Design).id===t.id?next:m)}});}}/>;})}
    {targets.concat(effects.map(e=>({id:e.id,name:e.name,kind:'effect' as Kind}))).filter(t=>t.id===enlarged).map(t=><Popup key={t.id} title={t.name} onClose={()=>setEnlarged('')}>
      <div className="ref-large"><StickPreview kind={t.kind} designs={shownDesigns} id={t.id} style={style} label={t.name} width={1280} format={format} fit setting={settingOf(draft,t.id)}/></div>
    </Popup>)}
  </section>;
}
