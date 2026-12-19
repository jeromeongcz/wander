import {Film} from 'lucide-react';
import {createPortal} from 'react-dom';
import {HeaderSlot} from './header-slot.ts';
import {useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {SequencePlayer} from './sequence-player.tsx';
import {KeyframePanel,type KeyGroup} from './keyframe-panel.tsx';
import type {Preview,SceneShot} from './production-types.ts';
import type {Production} from './use-production.ts';
import {presetCamera,savedCameraChoice,type PresetId} from '../../shared/camera-presets.ts';
import {cameraSequence} from './camera-sequence.ts';
import {scenePlayback} from '../../shared/scene-playback.ts';
import {previewEffects} from '../../shared/preview-effects.ts';
import {oneOf,useRemembered} from '../remember.ts';
import {request} from '../api.ts';
import {Progress} from '../progress.tsx';

const layouts=['4:8','6:6','8:4','12:0'] as const;
type Layout=typeof layouts[number];
type Seek={at:number;serial:number}|undefined;

/** The Display Layout selector over the preview, the keyframe panel and whatever the workspace adds. Changing it only restyles. */
function PlaybackLayout({preview,panel,extras,pinned=false}:{preview:ReactNode;panel?:ReactNode;extras?:ReactNode;pinned?:boolean}){
  const [layout,setLayout]=useRemembered<Layout>('displayLayout','4:8',oneOf(...layouts));
  const slot=useContext(HeaderSlot);
  const selector=(
    <div className="display-layout" role="group" aria-label="Display Layout"><span aria-hidden="true">Display Layout</span>
      {layouts.map(item=><button type="button" key={item} aria-pressed={layout===item} title={item==='12:0'?'Preview only':'Preview and keyframes, '+item} onClick={()=>setLayout(item)}>{item}</button>)}
    </div>
  );
  return <div className="playback-workspace" data-layout={layout} data-pinned={pinned||undefined}>
    {slot?createPortal(selector,slot):selector}
    <div className="shot-artwork-body">
      <div className="shot-preview-column">{preview}</div>
      {panel}
      {extras&&<div className="playback-extras">{extras}</div>}
    </div>
  </div>;
}

/** A seek request for the player: a new serial moves it even to the same time. Scene Editor's own seeks join in. */
function useSeek(external:Seek){
  const [seek,setSeek]=useState<Seek>();
  const goTo=useCallback((at:number)=>setSeek(value=>({at,serial:(value?.serial??0)+1})),[]);
  useEffect(()=>{if(external)goTo(external.at);},[external]);
  return {seek,goTo};
}

// Keyframes of one shot, placed on the player's clock; a shot the player does not hold cannot be sought.
function groupOf(production:Production,id:string,heading:{scene:string;prefix?:string;number:number;title:string},offset:number|undefined,cumulative=false):KeyGroup{
  const states=production.statesOf(id),visuals=production.visualsOf(states),name=`Shot ${heading.number} · ${heading.title}`;
  return {id,scene:heading.scene,name,items:visuals.map((state,i)=>({...state,key:id+':'+state.key,row:states[i]!.row,use:states[i]!.use,
    label:`${heading.prefix?heading.prefix+' · ':''}Shot ${heading.number} · ${state.title}`,shotTitle:heading.title,seek:offset===undefined?undefined:offset+state.seek,at:cumulative&&offset!==undefined?+(offset+state.at).toFixed(2):state.at}))};
}
// The player's keyframe marks. Across several shots a mark also names its shot.
const timeline=(groups:KeyGroup[],full=false)=>groups.flatMap(group=>group.items.flatMap(item=>item.seek===undefined?[]:[{...item,seek:item.seek,title:full?item.label:item.title}]));
const approvedLine=(approved:boolean)=>approved?' · Approved production version':'';

/** Scene Editor's prepared preview replaces the scope's own playback while it exists. */
const editorData=(production:Production)=>production.editing?production.preview:null;
// Any open dialog pauses the player.
const covered=(production:Production,popup:boolean)=>popup||!!production.promptDialog||!!production.versions||!!production.imageDialogFor||!!production.videoDialogFor;

// Unsaved camera and caption choices, drawn over the saved preview.
function withDraft(production:Production,data:Preview):Preview{
  const caption=production.captionDraft;
  const base=withCamera(production,data);
  if(!caption)return base;
  return {...base,shots:base.shots.map(shot=>shot.id===caption.shotId?{...shot,captionLook:caption.look,cues:caption.look.enabled?shot.cues:[]}:shot)};
}

// The unsaved camera choice, drawn over the planned or saved movement. An imported video keeps its own motion.
function withCamera(production:Production,data:Preview):Preview{
  const {cameraDraft:draft,motionTarget:playShot,sheet}=production;
  if(!draft||draft.shotId!==playShot?.id||draft.preset==='custom')return data;
  const sequence=cameraSequence(playShot),saved=savedCameraChoice(sequence&&sheet?.adjustments[sequence.id]);
  return {...data,shots:data.shots.map(shot=>{
    if(shot.id!==draft.shotId||shot.sourceVideo||!sequence)return shot;
    let camera=presetCamera(draft.preset as PresetId,draft.intensity);
    // The planned movement is only known here when it is what is playing, so only its intensity can be previewed.
    if(!camera&&saved.preset==='planned'&&saved.intensity>0){const k=draft.intensity/saved.intensity,c=shot.camera;camera={...c,pan:c.pan*k,tilt:c.tilt*k,zoom:c.zoom*k,shake:c.shake*k,easing:c.easing??'smooth'};}
    return camera?{...shot,camera:{...shot.camera,...camera}}:shot;
  })};
}

function ShotWorkspace({production,extras}:{production:Production;extras?:ReactNode}){
  const {project,sheet,playShot,playDecision,nativeShot,nativeVisual,nativeMotionLabel,currentPlayback,setShotPlaybackRetry,stillPreview,shotSeek,timelineSeek,setTimelinePosition,editing}=production;
  const [popup,setPopup]=useState(false);
  const external=editing?timelineSeek:shotSeek&&shotSeek.shotId===playShot!.id?shotSeek:undefined;
  const {seek,goTo}=useSeek(external);
  const prepared=editorData(production),shown=prepared??nativeShot??stillPreview;
  const data=useMemo(()=>withDraft(production,shown),[shown,production.cameraDraft,production.captionDraft]);
  const number=sheet!.shots.filter(q=>q.sceneId===playShot!.sceneId).indexOf(playShot!)+1;
  const offset=prepared?prepared.shots.find(q=>q.id===playShot!.id)?.playStart:0;
  const group=groupOf(production,playShot!.id,{scene:'',number,title:playShot!.title},offset);
  const states=timeline([group]);
  const kind=(!nativeShot&&!prepared?'Artwork-only preview':(prepared??nativeShot)?.missingAudio?.length?'Partial production preview':'Complete production preview')+approvedLine(!!playDecision?.approved);
  return <PlaybackLayout extras={extras} pinned={editing}
    preview={<>
      <p className="preview-kind" role="status">{kind}</p>
      {currentPlayback?.loading&&<Progress label="Loading shot preview"/>}
      {currentPlayback?.error&&<div role="alert"><p className="error">{currentPlayback.error}</p><button type="button" onClick={()=>setShotPlaybackRetry(n=>n+1)}>Retry shot preview</button></div>}
      <SequencePlayer data={data} format={project.format} states={states} seek={seek} onPosition={editing?setTimelinePosition:undefined} hold={covered(production,popup)}/>
      <p className="muted">{nativeShot?nativeMotionLabel+' · Uses the same frame timing and rendering as export. Keyframe changes can be held poses or blends.':`Still-frame preview · ${states.filter(item=>item.src).length}/${states.length} keyframes have pictures`}</p>
      {!!nativeShot?.missingAudio?.length&&<p role="status" className="muted">Visual preview only · Audio pending: {nativeShot.missingAudio.map(cue=>cue.title).join(', ')}. Prepare audio before reviewing or exporting this shot.</p>}
      {!nativeVisual?.sourceVideo&&!nativeVisual?.sourceIntervals?.length&&<small className="muted">To use an approved video here, activate it in Video versions.</small>}
    </>}
    panel={<KeyframePanel production={production} groups={[group]} listName="Visual states" single onSeek={goTo} onPopup={setPopup}/>}/>;
}

type ScenePreview={key:string;data:Preview;finished:number};
// Scenes already built since the page was loaded, so opening one again does not wait for them.
const scenePreviews=new Map<string,ScenePreview>();
const sceneStills=(shot:SceneShot)=>shot.states.map(state=>({at:state.seek,src:state.asset}));

// Every shot of a scene, or of all scenes, in order. The pictures show at once; motion is added when it is built.
// The whole-scene preview carries the export's sound. Until every shot is ready for it, each ready shot plays its own motion.
function SceneWorkspace({production,shots,sceneId,extras}:{production:Production;shots:SceneShot[];sceneId?:string;extras?:ReactNode}){
  const {project,sheet,base,fps,timelineSeek,setTimelinePosition,editing}=production;
  const slot=JSON.stringify([base,sceneId??'',fps]);
  const effectsFor=(id:string)=>previewEffects(sheet?.shots.find(q=>q.id===id)?.visualEffects);
  const key=JSON.stringify(shots.map(q=>[q.id,q.seconds,q.basis,q.states.map(s=>[s.key,s.seek,s.asset,s.status]),effectsFor(q.id)]));
  const latest=useRef(shots);latest.current=shots;
  const [loaded,setLoaded]=useState(()=>scenePreviews.get(slot)),[done,setDone]=useState(0),[popup,setPopup]=useState(false);
  const {seek,goTo}=useSeek(editing?timelineSeek:undefined);
  const position=useRef(0);
  const onPosition=useCallback((at:number)=>{position.current=at;setTimelinePosition(at);},[setTimelinePosition]);
  const current=loaded?.key===key?loaded:undefined;
  // All scenes can be many shots, and building them holds up the app, so it waits to be asked. A scene is built at once.
  const [asked,setAsked]=useState('');
  const build=!!sceneId||asked===key||!!current;
  useEffect(()=>{
    if(!build)return;
    let live=true;setDone(0);
    const show=(preview:ScenePreview)=>{scenePreviews.set(slot,preview);setLoaded(preview);goTo(position.current);};
    const cached=scenePreviews.get(slot);
    if(cached?.key===key){setLoaded(cached);return;}
    void (async()=>{
      const list=latest.current;
      const whole=()=>request<Preview>(base+'/preview',sceneId?{sceneId,fps}:{all:true,fps}).catch(()=>null);
      // Asking for the whole scene is pointless while a shot is known not to be ready.
      const all=list.every(item=>item.basis)?await whole():null;
      if(!live)return;
      if(all){show({key,data:all,finished:list.length});return;}
      const parts=[];
      let finished=0,complete=true,failed=false;
      for(const item of list){
        // A shot whose pictures are not approved cannot be built, so it is not asked for.
        const can=!!item.basis||item.states.every(state=>state.approved||state.status==='Covered by active video');
        const data=can?await request<Preview>(base+'/preview',{shotId:item.id,fps,visualOnly:true}).catch(()=>null):null;
        if(!live)return;
        if(data)finished++;
        if(!data&&item.basis)failed=true;
        if(!data||data.missingAudio?.length)complete=false;
        setDone(parts.push({id:item.id,title:item.title,seconds:item.seconds,shot:data?.shots[0],stills:sceneStills(item),effects:effectsFor(item.id)}));
      }
      const upgraded=complete&&!list.every(item=>item.basis)?await whole():null;
      if(!live)return;
      const preview={key,data:upgraded??{...scenePlayback(parts),fps} as Preview,finished};
      // A ready shot that could not be read is tried again next time.
      if(failed){setLoaded(preview);goTo(position.current);}else show(preview);
    })();
    return()=>{live=false;};
  },[slot,key,build]);
  const pictures=useMemo(()=>({...scenePlayback(shots.map(item=>({id:item.id,title:item.title,seconds:item.seconds,stills:sceneStills(item),effects:effectsFor(item.id)}))),fps} as Preview),[key]);
  const prepared=editorData(production),data=prepared??current?.data??pictures;
  const groups=shots.map((item,index)=>groupOf(production,item.id,
    {scene:item.scene&&item.scene!==shots[index-1]?.scene?item.scene:'',prefix:item.scene,number:item.number??index+1,title:item.title},
    data.shots.find(q=>q.id===item.id)?.playStart,true));
  const states=timeline(groups,true);
  const waiting=current?shots.length-current.finished:0;
  const approved=shots.every(item=>sheet?.approvals.shots.find(row=>row.id===item.id)?.approved);
  const built=prepared?shots.length:current?.finished??0;
  const kind=(!built?'Artwork-only preview':built<shots.length||data.missingAudio?.length?'Partial production preview':'Complete production preview')+approvedLine(approved);
  return <PlaybackLayout extras={extras} pinned={editing}
    preview={<>
      <p className="preview-kind" role="status">{kind}</p>
      <SequencePlayer title={sceneId?'Scene Preview':'All Scenes Preview'} data={data} format={project.format} states={states} seek={seek} onPosition={onPosition} hold={covered(production,popup)}/>
      {!build?<button type="button" className="scene-add-motion" onClick={()=>setAsked(key)}><Film size={17} aria-hidden="true"/>Add motion and sound</button>
        :!current?<Progress label="Adding motion" done={done||null} total={shots.length}/>
        :<p className="muted" role="status">All {shots.length} {shots.length===1?'shot plays':'shots play'} in order.{!!waiting&&` ${waiting} ${waiting===1?'is':'are'} not ready yet and ${waiting===1?'shows its':'show their'} pictures without motion.`}</p>}
    </>}
    panel={<KeyframePanel production={production} groups={groups} listName={sceneId?'Scene keyframes':'All scenes keyframes'} onSeek={goTo} onPopup={setPopup}/>}/>;
}

/** Scene Keyframes and Scene Editor: the same preview and keyframe panel for a shot, a scene or all scenes. */
export function PlaybackWorkspace({production,extras}:{production:Production;extras?:ReactNode}){
  const {project,playShot,statesOf,sceneShots,allShots,scene,editing,preview,timelineSeek,setTimelinePosition}=production;
  if(playShot&&statesOf(playShot.id).length)return <ShotWorkspace key={playShot.id} production={production} extras={extras}/>;
  const played=sceneShots.length?sceneShots:allShots;
  if(played.length)return <SceneWorkspace key={scene||'all'} production={production} shots={played} sceneId={scene||undefined} extras={extras}/>;
  // Older layered shots have no keyframe list here; Scene Editor still plays its prepared preview.
  if(!editing)return extras?<>{extras}</>:null;
  return <PlaybackLayout extras={extras} pinned preview={preview?<SequencePlayer data={withDraft(production,preview)} format={project.format} seek={timelineSeek} onPosition={setTimelinePosition}/>
    :<div className="v2-preview-placeholder" style={{aspectRatio:project.format==='9:16'?'9/16':project.format==='1:1'?'1':'16/9'}}><Film size={36}/><strong>Shot preview</strong><small>Prepare a preview to inspect actual playback.</small></div>}/>;
}
