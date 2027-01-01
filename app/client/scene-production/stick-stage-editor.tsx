import {placeWorldStages,placementModels} from '../../shared/worlds/anchors.mjs';
import {useEffect,useState} from 'react';
import {ChevronDown,MapPin,Plus,Trash2,Users,Zap} from 'lucide-react';
import {actionKinds,environments,handKinds,workKinds} from '../../shared/stick/stage.mjs';
import {dayTimeName,dayTimes,floors} from '../../shared/stick/kinds.mjs';
import {effectKinds} from '../../shared/stick/effects.mjs';
import {resolveProps} from '../../shared/stick/props.mjs';
import {hasScreen,isPhone,callerOf,onScreen,onVideo,phoneScreens,thingSides} from '../../shared/stick/phone-sides.mjs';
import {spaced} from '../../shared/stick/placement.mjs';
import {homeViews,readyPlaceOf,readyPlaces} from '../../shared/stick/ready-places.mjs';
import {validateStage} from '../../shared/stick/stage.mjs';
import {smartKind} from '../../shared/worlds/smart-objects.mjs';
import {worldCameraKinds} from '../../shared/worlds/camera-kinds.mjs';
import {worldWarnings} from '../../shared/stick3d/world.mjs';
import {layout3d} from '../../shared/stick3d/layout.mjs';
import {worldOf} from '../../shared/stick3d/looks.mjs';
import {StickInsertsEditor,type InsertReview} from './stick-inserts-editor.tsx';
import {MatchView,type Drawn} from './match-view.tsx';
import {viewOf,type Match} from '../../shared/stick/views.mjs';
import {useOf,usable} from '../../shared/stick/furnish.mjs';
import {ofPlace,thingActions} from '../../shared/stick/seating.mjs';
import {cinematic} from '../../shared/stick/build.mjs';
import {isBook} from '../../shared/stick/treatment.mjs';
import type {Production} from './use-production.ts';
import './stick-stage-editor.css';

type Action={subject:string;kind:string;start:number;duration:number;targetX?:number;targetDepth?:number;object?:string;targetAnchor?:string;worldTarget?:string;onto?:string;spot?:[number,number];with?:string;at?:string;camera?:string;shot?:string};
export type Stage={environment:string;effect:string;camera:string;shot?:string;focus?:string;refocus?:{to:string;start:number};time?:string;place?:string;floor?:string;homeView?:string;crowd?:{count:number;activity:string};actors:{id:string;x:number;depth?:number;scale?:number;fixed?:boolean;worldStart?:string}[];view3d?:{angle?:number;height?:number;distance?:number;fov?:number};worldCamera?:{kind:string;target?:string};inserts?:never[];auto?:boolean;matchView?:Match;ownView?:boolean;viewAsked?:string;actions:Action[];objects?:{id:string;model?:string;face?:number;view?:string;riders?:object[]}[];props?:{model:string;instance?:string;anchor?:string;caller?:string;side?:string}[]};
const travels=['walk','run','drive','sail'],partnered=['give','hug','holdhands','push'];
const title=(text:string)=>text.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const cameraName=(camera:string)=>({push:'Strong move in',reveal:'Pull back'})[camera]??title(camera);
const sameAsShot=(text:string)=>text?title(text):'Same as shot';

/** Location, camera, effect, positions and actions of one drawn shot. Every change is previewed at once; the server checks it on save. */
export function StickStageEditor({production,shot,onPreview,openActions=false,drawn}:{openActions?:boolean;/** The loaded preview of this shot: how its people look and what they say. */drawn?:Drawn;production:Production;shot:{id:string;sceneId?:string;seconds:number;stage?:unknown;stageEdited?:boolean;insertReview?:InsertReview};onPreview:(id:string,stage:Stage|null)=>void}){
  const {sheet,act,busy}=production;
  const saved=JSON.stringify(shot.stage);
  const [stage,setStage]=useState<Stage>(()=>JSON.parse(saved));
  useEffect(()=>setStage(JSON.parse(saved)),[saved]);
  const current=JSON.stringify(stage),dirty=current!==saved;
  useEffect(()=>{onPreview(shot.id,dirty?JSON.parse(current):null);return()=>onPreview(shot.id,null);},[current,dirty]);
  const name=(id:string)=>sheet?.stickCast?.find(c=>c.id===id)?.name??id;
  const effects=['none',...effectKinds,...((sheet?.stickDesigns?.effects??[]) as {id:string}[]).map(e=>e.id)];
  const places=((sheet?.stickDesigns?.models??[]) as {id:string;name?:string}[]).filter(m=>m.id.startsWith('place-'));
  // Whoever is on a video call can speak and show feelings on the screen.
  const people=(sheet?.stickCast??[]).map(c=>c.id),callers=(stage.props??[]).flatMap(p=>p.side==='video'&&p.caller?[p.caller]:[]);
  const subjects=[...new Set([...stage.actors.map(a=>a.id),...(stage.objects??[]).map(o=>o.id),...callers])],kindsOf=(id:string)=>callers.includes(id)&&!stage.actors.some(a=>a.id===id)?onScreen:
    actionKinds.filter(kind=>!smartKind(kind)||(sheet?.townSmartTargets?.[place]??[]).some(t=>t.actions.includes(kind)));
  const missing=[...new Set(resolveProps(stage.props??[],(sheet?.stickDesigns?.models??[]) as unknown[]).missing)];
  const home=readyPlaces[readyPlaceOf(stage.place,sheet?.stickDesigns,stage.homeView)??-1];
  // The positions as drawn: people planned too close are shown moved apart until one is set by hand.
  const shown=spaced(stage).actors;
  // Only with a 3D world on: depth, the camera's own settings, and what the world cannot draw as asked.
  const matched=viewOf(stage,sheet?.stickDesigns),world=matched?null:worldOf(sheet?.world3d);
  // What is drawn on a table of the place can be taken from it while the shot matches the reference.
  const things=matched?useOf(matched).things.filter(usable):[],plates=things.filter(t=>t.kind==='plate'),others=(own:string)=>stage.actors.map(a=>a.id).filter(id=>id!==own);
  const takes=(kind:string)=>[...new Set((stage.props??[]).map(p=>p.instance??p.model))].concat(thingActions.includes(kind)?things.filter(t=>t.moves||kind==='reach').map(t=>t.id):[]);
  const thingName=(id:string)=>((stage.props??[]).some(p=>p.instance===id)?((sheet?.stickDesigns?.models??[]) as {id:string;name?:string}[]).find(m=>m.id===stage.props?.find(p=>p.instance===id)?.model)?.name:undefined)??things.find(t=>t.id===id)?.name??((sheet?.stickDesigns?.models??[]) as {id:string;name?:string}[]).find(m=>m.id===id)?.name??(ofPlace(id)?'A thing that is no longer there':id);
  // The storybook styles have a lens: somebody can be in focus, and the camera can move in strongly or pull back.
  const moves=isBook(sheet?.renderingStyle??''),first=stage.actors.find(a=>a.id===stage.focus)?.id??stage.actors[0]?.id??'';
  const layout=world?layout3d(stage,{seconds:shot.seconds}):null;
  const warnings=world?worldWarnings({stage,world3d:sheet?.world3d} as never,shot.seconds):[];
  let refusal='';
  if(world)try{validateStage(stage,{characterIds:stage.actors.map(a=>a.id),seconds:shot.seconds,title:shot.id,movementIds:((sheet?.stickDesigns?.movements??[]) as {id:string}[]).map(m=>m.id)});}catch(e){const text=(e as Error).message;if(/depth|camera|view3d/.test(text))refusal=text;}
  const view=(key:'angle'|'height'|'distance'|'fov',value:number|undefined)=>setStage({...stage,view3d:{...stage.view3d,...(value===undefined?{}:{[key]:value})}});
  const scene=sheet?.townScenes?.find(s=>s.id===shot.sceneId),place=scene?.chosen||scene?.auto||'';
  const anchors=sheet?.townAnchors?.[place]??[];
  const cameraDoors=(sheet?.townTargets??[]).filter(t=>t.kind==='door'&&/\/door\/(kitchen|living)$/.test(t.id));
  const cameraFocus=stage.actors.find(a=>a.id===stage.focus)?.id??stage.actors[0]?.id;
  const cameraTargets=[...stage.actors.filter(a=>a.id!==cameraFocus).map(a=>a.id),...cameraDoors.map(d=>d.id)];
  const placementWarnings=!dirty?(sheet?.townPlacementWarnings?.[shot.id]??[]):anchors.length?placeWorldStages([{id:shot.id,stage,spot:{x:0,y:0,z:0},anchors}],
    placementModels((sheet?.stickDesigns?.models??[]) as {id:string;name?:string}[],Object.entries(sheet?.townObjectNames??{}).map(([id,name])=>({id,name})))).get(shot.id)?.warnings??[]:[];
  const anchorLabel=(id:string)=>anchors.find(a=>a.id===id)?.label??(id||'Automatic');
  const depthOf=(id:string)=>layout?.actors.find(a=>a.id===id)?.depth??0;
  const select=(label:string,value:string,options:string[],set:(value:string)=>void,text:(option:string)=>string=title)=><label>{label}<select value={value} disabled={busy} onChange={e=>set(e.target.value)}>
    {[...new Set([value,...options])].map(option=><option key={option} value={option}>{text(option)}</option>)}</select></label>;
  const chips=(label:string,value:string,options:string[],set:(value:string)=>void,text:(option:string)=>string=title)=><div className="stage-chips" role="group" aria-label={label}><span>{label}</span>
    <div>{options.map(option=><button type="button" key={option} aria-pressed={value===option} disabled={busy} onClick={()=>set(option)}>{text(option)}</button>)}</div></div>;
  const number=(label:string,value:number|undefined,set:(value:number)=>void,step=.25)=><label>{label}<input type="number" step={step} value={value??0} disabled={busy} onChange={e=>set(Number(e.target.value))}/></label>;
  const actor=(at:number,x:number)=>setStage({...stage,actors:shown.map((a,i)=>({...stage.actors[i]!,x:i===at?x:a.x,fixed:true}))});
  const action=(at:number,change:Partial<Action>)=>setStage({...stage,actions:stage.actions.map((a,i)=>{
    if(i!==at)return a;
    const next={...a,...change};
    if(change.kind&&(!['walk','run','sit','stand','moveFurniture'].includes(change.kind)||smartKind(a.kind)))delete next.worldTarget;
    if(change.kind&&!['putdown','moveFurniture'].includes(change.kind))delete next.targetAnchor;
    return next;
  })});
  return <section className="stick-stage-editor" aria-label="Shot staging">
    {missing.length>0&&<p role="status" className="message">Not drawn in this shot, because there is no design for it: {missing.join(', ')}. Regenerate the scenes, or design it in References.</p>}
    <section className="stage-card">
      <h4><MapPin size={16} aria-hidden="true"/>Scene</h4>
      <div className="stage-fields">
        {/* A designed room belongs to the planned location, so choosing another one leaves it behind. */}
        {select('Location',stage.environment,environments,environment=>{const {place,matchView:_match,viewAsked:_asked,ownView:_own,...rest}=stage,planned=JSON.parse(saved) as Stage;
          setStage({...rest,environment,...(environment===planned.environment&&planned.place?{place:planned.place}:{})});})}
        {places.length>0&&select('Designed place',stage.place??'',places.map(p=>p.id),place=>{const known=sheet?.shots.map(q=>q.stage as Stage|undefined).find(s=>s?.place===place),{matchView:_match,viewAsked:_asked,ownView:_own,...rest}=stage;
          setStage({...rest,place,...(known?{environment:known.environment}:{})});},id=>places.find(p=>p.id===id)?.name??'None')}
        {select('Effect',stage.effect,effects,effect=>setStage({...stage,effect}))}
        {select('Floor, for footsteps',stage.floor??floors[0]!,floors,floor=>setStage({...stage,floor}))}
      </div>
      {home?.view&&chips('View of the home',home.view,homeViews,homeView=>setStage({...stage,homeView}))}
      {matched?<>{moves&&chips('Camera',['push','reveal'].includes(stage.camera)?stage.camera:'static',['static','push','reveal'],camera=>setStage({...stage,camera}),cameraName)}<small className="muted">The place stays as the reference shows it. Choose how close it is under Reference view.</small></>:<>{chips('Camera',stage.camera,['static','track','pan','zoom',...(moves?['push','reveal']:[])],camera=>setStage({...stage,camera}),cameraName)}
      {chips('Shot size',stage.shot??'wide',['wide','medium','close','shoulder'],size=>setStage({...stage,shot:size}))}</>}
      {moves&&stage.actors.length>1&&<div className="stage-fields">
        {select(stage.camera==='reveal'?'Starts close on':'In focus',first,stage.actors.map(a=>a.id),focus=>setStage({...stage,focus}),name)}
      </div>}
      {chips('Automatic acting and camera',stage.auto===false?'off':'on',['on','off'],value=>{const {auto,...rest}=stage;setStage(value==='off'?{...rest,auto:false}:rest);})}
      {chips('People in the background',!stage.crowd?'automatic':stage.crowd.count===0?'none':stage.crowd.count<=4?'a few':'many',['automatic','none','a few','many'],value=>{const {crowd,...rest}=stage;
        setStage(value==='automatic'?rest:{...rest,crowd:{count:value==='none'?0:value==='a few'?3:8,activity:crowd?.activity??(/stop|terminal|station|church/i.test(places.find(p=>p.id===stage.place)?.name??'')?'stand':'walk')}});})}
      <small className="muted">Automatic puts strangers in public places, unless the story says the place is empty. </small>
      <small className="muted">Talking hands, listeners who react, cuts to whoever speaks, and a slow push in. What you plan yourself always wins.</small>
      {chips('Time of day',stage.time??'day',dayTimes,time=>setStage({...stage,time}),dayTimeName)}
    </section>
    <MatchView stage={stage} drawn={drawn??{designs:sheet?.stickDesigns??{},style:sheet?.renderingStyle??cinematic}} designs={sheet?.stickDesigns} seconds={shot.seconds} format={production.project.format} busy={busy} name={id=>stage.actors.some(a=>a.id===id)?name(id):((sheet?.stickDesigns?.models??[]) as {id:string;name?:string}[]).find(m=>m.id===id)?.name??'Thing'} onChange={setStage} share={dirty||!shot.sceneId?undefined:()=>void act('Seating the scene','/stick-stage',{sceneId:shot.sceneId,seatsFrom:shot.id})}/>
    {!matched&&<section className="stage-card">
      <h4><Users size={16} aria-hidden="true"/>Cast positions <small className="muted">left to right</small></h4>
      {sheet?.townTargets&&stage.actors.map((a,i)=><div className="stage-fields" key={'spot-'+a.id}>
        {select(name(a.id)+' standing spot',a.worldStart??'',['',...sheet.townTargets!.filter(t=>['spot','door'].includes(t.kind)).map(t=>t.id)],
          worldStart=>setStage({...stage,actors:stage.actors.map((b,j)=>j===i?{...b,worldStart:worldStart||undefined}:b)}),
          id=>sheet.townTargets?.find(t=>t.id===id)?.label??'Previous shot or stage position')}
      </div>)}
      {shown.map((a,i)=><label className="stage-position" key={a.id}><span>{name(a.id)}<output>{a.x.toFixed(2)}</output></span>
        <input type="range" aria-label={name(a.id)+' position'} min={-5} max={5} step={.25} value={a.x} disabled={busy} onChange={e=>actor(i,Number(e.target.value))}/></label>)}
    </section>}
    {anchors.length>0&&<section className="stage-card">
      <h4><MapPin size={16} aria-hidden="true"/>World object placement</h4>
      <small className="muted">Choose a location in this scene’s world. Automatic uses a free surface or floor slot.</small>
      {(stage.props??[]).map((p,i)=>{
        const model=((sheet?.stickDesigns?.models??[]) as {id:string;name?:string}[]).find(m=>m.id===p.model);
        return <div className="stage-fields" key={i}>{select(model?.name??sheet?.townObjectNames?.[p.model]??p.model,p.anchor??'',['',...anchors.filter(a=>a.kind!=='furniture').map(a=>a.id)],anchor=>setStage({...stage,props:stage.props!.map((q,j)=>j===i?{...q,anchor:anchor||undefined}:q)}),anchorLabel)}</div>;
      })}
      {placementWarnings.map(w=><p className="warn-text" role="status" key={w}>{w}</p>)}
    </section>}
    <section className="stage-card stage-screens">
      {(stage.objects??[]).map((o,i)=>{
        const model=((sheet?.stickDesigns?.models??[]) as {id:string;name?:string;sides?:Record<string,object>}[]).find(m=>m.id===o.model);
        return model?.sides?.front&&<div className="stage-fields" key={o.id}>{select((model.name??'Vehicle')+' is seen from',o.view??((o.face??1)<0?'left':'right'),o.riders?.length?['right','left']:['right','left','front','back'],side=>setStage({...stage,objects:stage.objects!.map((q,j)=>{const {view:_view,...rest}=q;return j!==i?q:side==='left'||side==='right'?{...rest,face:side==='left'?-1:1}:{...rest,view:side};})}),side=>({right:'Its right side, facing right',left:'Its left side, facing left',front:'The front',back:'The back'})[side]??side)}</div>;})}
      {(stage.props??[]).map((p,i)=>{
        const model=((sheet?.stickDesigns?.models??[]) as {id:string;name?:string;sides?:Record<string,object>}[]).find(m=>m.id===p.model);
        const holder=(p as {holder?:string}).holder,calling=!!callerOf({...p,holder},stage.actions),sides=[...(hasScreen(model)?calling?['front','off']:['front','off','back']:['front']),...Object.keys(phoneScreens).filter(s=>model?.sides?.[s]),...(holder?['ear']:[])];
        const seen=Object.keys(thingSides).filter(s=>model?.sides?.[s]);
        if(!isPhone(model)&&seen.length)return <div className="stage-fields" key={i}>{select((model!.name??'Object')+' is seen from',p.side??'',['',...seen],side=>setStage({...stage,props:stage.props!.map((q,j)=>{const {side:_side,...rest}=q;return j!==i?q:side?{...rest,side}:rest;})}),side=>(thingSides as Record<string,string>)[side]??'As it is usually seen')}</div>;
        return isPhone(model)&&sides.length>1&&<div className="stage-fields" key={i}>{select((model!.name??'Phone')+' shows',calling?'ear':sides.includes(p.side??'')?p.side!:'front',sides,side=>setStage({...stage,props:stage.props!.map((q,j)=>j===i?{...q,side,caller:side==='video'?onVideo({...q,holder},stage.actors,people,stage.actions).them:undefined}:q)}),side=>({front:'Its lit screen',off:'A dark screen',back:'Its back',ear:'Held to the ear on a call',...phoneScreens})[side]??side)}
          {p.side==='video'&&!!model?.sides?.video&&select('On the video call',onVideo({...p,holder},stage.actors,people,stage.actions).them??'',people.filter(id=>id!==holder),caller=>setStage({...stage,props:stage.props!.map((q,j)=>j===i?{...q,caller}:q)}),id=>id?name(id):'Nobody else in the story')}</div>;})}
    </section>
    {world&&<section className="stage-card" aria-label="3D staging">
      <h4><MapPin size={16} aria-hidden="true"/>3D depth and camera <small className="muted">{world.name}</small></h4>
      <div className="stage-fields">
        {select('World camera',stage.worldCamera?.kind??'', ['',...worldCameraKinds],kind=>{
          const {worldCamera,...rest}=stage;
          const target=kind==='doorPeek'?cameraDoors[0]?.id:kind==='pov'?cameraTargets[0]:undefined;
          setStage(kind?{...rest,worldCamera:{kind,...(target?{target}:{})}}:rest);
        },kind=>({ '':'Shot camera',low:'Low angle',high:'High angle',pov:'Point of view',sideFollow:'Side follow',orbit:'Slow orbit',doorPeek:'Door peek'}[kind]??kind))}
        {stage.worldCamera&&stage.actors.length>1&&select('Camera character',cameraFocus??'',stage.actors.map(a=>a.id),
          focus=>setStage({...stage,focus,worldCamera:stage.worldCamera?.kind==='pov'?{kind:'pov',target:stage.actors.find(a=>a.id!==focus)?.id??cameraDoors[0]?.id}:stage.worldCamera}),name)}
        {stage.worldCamera&&['pov','doorPeek'].includes(stage.worldCamera.kind)&&select('Look toward',stage.worldCamera.target??'',
          ['',...(stage.worldCamera.kind==='doorPeek'?cameraDoors.map(d=>d.id):cameraTargets)],
          target=>setStage({...stage,worldCamera:{kind:stage.worldCamera!.kind,target}}),
          id=>cameraDoors.find(d=>d.id===id)?.label??(id?name(id):'Choose a target'))}
      </div>
      {stage.worldCamera&&<small className="muted">World views check walls and furniture. If no clear view fits, the shot camera is used. Side follow needs a walking route.</small>}
      {stage.actors.map((a,i)=><label className="stage-position" key={a.id}><span>{name(a.id)} depth<output>{depthOf(a.id).toFixed(2)}</output></span>
        <input type="range" aria-label={name(a.id)+' depth'} min={-2} max={10} step={.25} value={depthOf(a.id)} disabled={busy}
          onChange={e=>setStage({...stage,actors:stage.actors.map((b,j)=>j===i?{...b,depth:Number(e.target.value)}:b)})}/></label>)}
      {([['angle','Camera angle',-25,25,1,0],['height','Camera height',.8,5,.1,2],['distance','Camera distance',6.5,14,.1,10.4],['fov','Field of view',28,55,1,40]] as const).map(([key,label,min,max,step,fallback])=>
        <label className="stage-position" key={key}><span>{label}<output>{(stage.view3d?.[key]??fallback).toFixed(key==='angle'||key==='fov'?0:1)}</output></span>
          <input type="range" aria-label={label} min={min} max={max} step={step} value={stage.view3d?.[key]??fallback} disabled={busy} onChange={e=>view(key,Number(e.target.value))}/></label>)}
      {refusal&&<p role="alert" className="warn-text">{refusal}</p>}
      {warnings.length>0&&<ul role="status" className="stage-warnings">{warnings.map(w=><li key={w}>{w}</li>)}</ul>}
    </section>}
    <StickInsertsEditor inserts={(stage.inserts??[]) as never} seconds={shot.seconds} busy={busy} models={(sheet?.stickDesigns?.models??[]) as {id:string;name?:string}[]} review={shot.insertReview} onChange={inserts=>setStage({...stage,inserts:inserts as never})}/>
    <section className="stage-card">
      <h4><Zap size={16} aria-hidden="true"/>Actions</h4>
      {(sheet?.navigationWarnings?.[shot.id]??[]).map(w=><p key={w} className="warn-text" role="status">{w}</p>)}
      {stage.actions.map((a,i)=><details className="stage-fold stage-action" key={i} open={openActions}>
        <summary><span><strong>{name(a.subject)} · {title(a.kind)}</strong><small>{a.start}s to {a.start+a.duration}s</small></span><ChevronDown size={20} aria-hidden="true"/></summary>
        <div className="stage-fields">
          {select('Who',a.subject,subjects,subject=>action(i,{subject}),name)}
          {select('Action',a.kind,kindsOf(a.subject),kind=>action(i,{kind,...(handKinds.includes(kind)&&!workKinds.includes(kind)&&!a.object?{object:takes(kind)[0]}:{}),...(ofPlace(a.object)&&!thingActions.includes(kind)?{object:undefined}:{}),...(kind==='look'?{at:a.at??others(a.subject)[0]}:partnered.includes(kind)?{with:a.with??others(a.subject)[0]}:{}),...(travels.includes(kind)?{targetX:a.targetX??0}:{})}))}
          {number('Starts (s)',a.start,start=>action(i,{start}))}
          {number('Lasts (s)',a.duration,duration=>action(i,{duration}))}
          {sheet?.townTargets&&['walk','run','sit','stand'].includes(a.kind)&&select('World target',a.worldTarget??'',
            ['',...sheet.townTargets.filter(t=>['sit','stand'].includes(a.kind)?t.kind==='seat':t.kind!=='smart'||sheet.townSmartTargets?.[place]?.some(q=>q.id===t.id)).map(t=>t.id),
              ...(['walk','run'].includes(a.kind)?others(a.subject).map(id=>'person:'+id):[])],
            worldTarget=>action(i,{worldTarget:worldTarget||undefined,...(['walk','run'].includes(a.kind)?{targetX:a.targetX??1}:{})}),
            id=>id.startsWith('person:')?'Walk to '+name(id.slice(7)):sheet.townTargets?.find(t=>t.id===id)?.label??'Free staging')}
          {a.kind==='moveFurniture'&&sheet?.townFurniture&&select('Furniture',a.worldTarget??'',
            ['',...sheet.townFurniture.filter(f=>anchors.some(q=>q.id.startsWith(f.houseId+'/'+f.room+'/floor/'))).map(f=>f.id)],
            worldTarget=>action(i,{worldTarget:worldTarget||undefined}),id=>sheet.townFurniture?.find(f=>f.id===id)?.label??'Choose furniture')}
          {smartKind(a.kind)&&select('Room object',a.worldTarget??'',
            ['',...(sheet?.townSmartTargets?.[place]??[]).filter(t=>t.actions.includes(a.kind)).map(t=>t.id)],
            worldTarget=>action(i,{worldTarget:worldTarget||undefined}),
            id=>sheet?.townSmartTargets?.[place]?.find(t=>t.id===id)?.label??'Choose a room object')}
          {a.kind==='moveFurniture'&&select('Move to floor spot',a.targetAnchor??'',['',...anchors.filter(q=>q.kind==='furniture'&&q.furnitureId===a.worldTarget||q.kind==='floor').map(q=>q.id)],
            targetAnchor=>action(i,{targetAnchor:targetAnchor||undefined}),anchorLabel)}
          {travels.includes(a.kind)&&!a.worldTarget&&number('Goes to',a.targetX,targetX=>action(i,{targetX}))}
          {a.kind==='look'&&select('Looks at',a.at??'',others(a.subject),at=>action(i,{at}),name)}
          {partnered.includes(a.kind)&&select(a.kind==='give'?'Gives it to':'With',a.with??'',others(a.subject),other=>action(i,{with:other}),name)}
          {(handKinds.includes(a.kind)||a.kind==='give'&&takes('give').length>0)&&select('Which thing',a.object??'',[...(workKinds.includes(a.kind)||a.kind==='give'?['']:[]),...takes(a.kind)],object=>action(i,{object:object||undefined,onto:undefined,spot:undefined}),id=>id?thingName(id):workKinds.includes(a.kind)?'Part of the place':'Choose a thing')}
          {a.kind==='putdown'&&anchors.length>0&&select('World destination',a.targetAnchor??'',['',...anchors.filter(q=>!q.provided&&q.kind!=='furniture').map(q=>q.id)],targetAnchor=>action(i,{targetAnchor:targetAnchor||undefined}),anchorLabel)}
          {a.kind==='putdown'&&ofPlace(a.object)&&select('Puts it',a.onto??'',['',...(things.find(t=>t.id===a.object)?.kind==='food'?plates.map(t=>t.id):[])],onto=>action(i,{onto:onto||undefined,spot:undefined}),id=>id?'On '+thingName(id):a.spot?'Where you dragged it':'Back where it was')}
          {world&&['walk','run'].includes(a.kind)&&number('Ends at depth',a.targetDepth??depthOf(a.subject),targetDepth=>action(i,{targetDepth}),.5)}
          {select('Camera',a.camera??'',['','static','track','pan','zoom',...(moves?['push','reveal']:[])],camera=>action(i,{camera:camera||undefined}),camera=>camera?cameraName(camera):sameAsShot(camera))}
          {select('Shot size',a.shot??'',['','wide','medium','close','shoulder'],size=>action(i,{shot:size||undefined}),sameAsShot)}
        </div>
        <button type="button" className="stage-remove" aria-label={'Remove action '+(i+1)} disabled={busy} onClick={()=>setStage({...stage,actions:stage.actions.filter((_,at)=>at!==i)})}><Trash2 size={15} aria-hidden="true"/>Remove action</button>
      </details>)}
      <button type="button" className="stage-add" disabled={busy||!subjects.length} onClick={()=>setStage({...stage,actions:[...stage.actions,{subject:subjects[0]!,kind:'wave',start:0,duration:Math.min(1,shot.seconds)}]})}><Plus size={15} aria-hidden="true"/>Add action</button>
    </section>
    <div className="stage-save">
      {dirty&&<small role="status">Previewing unsaved changes</small>}
      <button type="button" className="primary" disabled={busy||!dirty} onClick={()=>void act('Saving shot','/stick-stage',{shotId:shot.id,stage})}>Save shot</button>
      <button type="button" disabled={busy||!dirty} onClick={()=>setStage(JSON.parse(saved))}>Discard changes</button>
      {shot.stageEdited&&<button type="button" disabled={busy} onClick={()=>void act('Restoring the planned shot','/stick-stage',{shotId:shot.id,stage:null})}>Return to the planned shot</button>}
    </div>
  </section>;
}
