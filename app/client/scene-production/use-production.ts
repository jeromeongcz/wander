import {useEffect,useRef,useState} from 'react';
import {request} from '../api.ts';
import type {Work} from '../progress.tsx';
import {runLifecycle} from '../action-lifecycle.ts';
import type {Asset,Job,Project,Scene} from '../../shared/model.ts';
import type {CaptionLook} from '../../shared/caption-look.ts';
import {oneOf,useRemembered} from '../remember.ts';
import {readTitles} from '../title-settings.ts';
import {exportMark,watermarkPlaces,type Watermark} from '../../shared/watermark.ts';
import type {NavigatorScene} from '../scene-navigator.tsx';
import type {Sheet,Preview,Scope} from './production-types.ts';
import type {DrawnShot} from './shot-quality.ts';

export type SequenceProductionProps={project:Project;scenes:Scene[];assets:Asset[];jobs:Job[];planVersion?:string;refresh:()=>void;online:boolean;reviewOnly?:boolean;scopeKey?:string;/** Shown on the whole-video preview, as the export will have it. */watermark?:Watermark;statsSlot?:HTMLElement|null;onWorkChange?:(work:Work)=>void;onPlanShots?:(sceneIndex?:number)=>void;
  planning?:{approvable?:boolean;scenes:NavigatorScene[]};references?:import('../production-references.tsx').ReferenceDesk;check?:import('./shot-check.tsx').CheckAsk};

const tabs=['References','Motion & Animation','Audio','Captions'] as const;
/** A caption style being tried. `covers` are the shots it will be saved for. */
export type CaptionDraft={shotId:string;look:CaptionLook;covers:string[]};
export type StickTab=typeof tabs[number];
export const stickTabs=tabs;

/** State shared by Scene Production and Automatic composition. */
export function useSequenceProduction({project,scenes,assets,jobs,planVersion,refresh,online,reviewOnly=false,scopeKey='.production',watermark,statsSlot,onWorkChange,onPlanShots,planning}:SequenceProductionProps){
  const base='/projects/'+project.id+'/sequences';
  const [sheet,setSheet]=useState<Sheet|null>(null),[error,setError]=useState(''),[status,setStatus]=useState(''),[work,setWork]=useState('');
  const [scene,setScene]=useRemembered<string>(project.id+scopeKey+'Scene','',value=>typeof value==='string'),[shot,setShot]=useRemembered<string>(project.id+scopeKey+'Shot','',value=>typeof value==='string');
  const [tab,setTab]=useRemembered<StickTab>(project.id+'.stickTab','References',oneOf(...tabs));
  const [preview,setPreview]=useState<Preview|null>(null),[upload,setUpload]=useState<{done:number;total:number}|null>(null);
  const [asking,setAsking]=useState<{title:string;lines:string[];confirm:string;run:()=>void}|null>(null);
  const [captionDraft,setCaptionDraft]=useState<CaptionDraft|null>(null);
  const [audioEditId,setAudioEditId]=useState(''),[waveformWork,setWaveformWork]=useState('');
  const [timelinePosition,setTimelinePosition]=useState(0),[timelineSeek,setTimelineSeek]=useState<{at:number;serial:number}>();
  const [timelineDirty,setTimelineDirty]=useState(false);
  const operation=useRef(false),productionRoot=useRef<HTMLDivElement>(null);
  /** `at` is a time in the preview, or in one shot of it. */
  const seekPreview=(at:number,_shotId?:string)=>setTimelineSeek(old=>({at,serial:(old?.serial??0)+1}));
  const sceneIds=new Set(scenes.map(s=>s.id));
  const relevant=jobs.filter(j=>(j.project_id===project.id||!!j.scene_id&&sceneIds.has(j.scene_id))&&j.sequence_operation==='audio');
  const active=relevant.find(j=>j.state==='running');
  const operationLabel=work||waveformWork||(active?.stage??'');
  const operationValue=!work&&!waveformWork&&active&&typeof active.done==='number'&&typeof active.total==='number'&&active.total>0?Math.min(100,Math.max(0,Math.round(100*active.done/active.total))):undefined;
  useEffect(()=>{onWorkChange?.(operationLabel?{label:operationLabel,value:operationValue}:null);},[operationLabel,operationValue,onWorkChange]);
  useEffect(()=>()=>onWorkChange?.(null),[onWorkChange]);
  const jobsKey=relevant.map(j=>j.id+j.state).join('|');
  useEffect(()=>{
    let live=true;
    request<Sheet>(base).then(x=>{if(live)setSheet(x);}).catch(e=>{if(live)setError(e.message);});
    return ()=>{live=false;};
  },[base,jobsKey,planVersion]);
  const reload=async()=>{setSheet(await request<Sheet>(base));};
  const fps=sheet?.selectedFps??30;
  useEffect(()=>{const changed=()=>{void reload().then(()=>setPreview(null)).catch(e=>setError(e.message));};window.addEventListener('wanderer-output-rate-change',changed);return()=>window.removeEventListener('wanderer-output-rate-change',changed);},[base]);
  const busy=!!work||!!active||!online;
  const scope:Scope={...(scene?{sceneId:scene}:{}),...(shot?{shotId:shot}:{})};
  const scopedShots=sheet?.shots.filter(s=>(!scene||s.sceneId===scene)&&(!shot||s.id===shot))??[];
  const displayAudio=sheet?.audio.filter(a=>scopedShots.some(q=>q.id===a.shotId))??[];
  function resetScopeFeedback(){setAudioEditId('');setTimelineSeek(undefined);setTimelinePosition(0);setPreview(null);setError('');setStatus('');}
  /** The whole video plays with its watermark; a single scene or shot is for looking at the picture itself. */
  async function marked(data:Preview):Promise<Preview>{
    const mark=reviewOnly&&!scene&&!shot&&watermark?exportMark(watermark):undefined;if(!mark)return data;
    const places=await watermarkPlaces((data.shots as DrawnShot[]).map(q=>({title:q.title,sceneId:q.sceneId,teaser:q.teaser,from:q.sourceOffset??0,to:(q.sourceOffset??0)+(q.playEnd-q.playStart),seconds:q.seconds,
      stick:q.sourceVideo||q.sourceIntervals||q.stills?null:q.stick,cues:q.cues,captionLook:q.captionLook,camera:q.camera})),mark,project.format,project.id);
    return {...data,watermark:{text:mark.text,places}};
  }
  async function act(name:string,path:string,params:unknown,previewMode=false){
    if(operation.current)return false;
    let succeeded=false;
    await runLifecycle({
      begin:()=>{operation.current=true;setError('');setStatus('');setWork(name);if(previewMode)setPreview(null);},
      // A failed shot approval reloads the sheet, so the reviewed state is current when the user retries.
      fail:message=>{setError(message);if(path==='/approve-shots'){setPreview(null);void reload().catch(()=>{});}},
      end:()=>{operation.current=false;setWork('');},
    },async()=>{
      if(previewMode)setPreview(await marked(await request<Preview>(base+path,params)));
      else{
        const result=await request<{message?:string}>(path.startsWith('/jobs/')||path.startsWith('/projects/')?path:base+path,params);
        if(path!=='/confirm-shot-motion')setPreview(null);
        refresh();await reload();
        setStatus(result.message??name+' submitted. See Jobs for any background work.');
      }
      succeeded=true;
    },'The sequence action did not finish.');
    return succeeded;
  }
  async function cancelProductionJob(id:string){
    if(operation.current)return;
    await runLifecycle({begin:()=>{operation.current=true;setWork('Cancelling production job');setError('');},fail:setError,end:()=>{operation.current=false;setWork('');refresh();}},async()=>{await request('/jobs/'+id+'/cancel',{});setStatus('Cancellation requested. See Jobs for the current state.');},'The job could not be cancelled.');
  }
  const makePreview=()=>act('Assembling preview','/preview',{all:!(scene||shot),sceneId:scene||undefined,shotId:shot||undefined,fps,composition:reviewOnly,...(reviewOnly?{titles:readTitles(project.id)}:{})},true);
  return {project,scenes,assets,sheet,refresh,online,reviewOnly,statsSlot,onPlanShots,planning,base,tab,setTab,timelineDirty,setTimelineDirty,error,setError,status,setStatus,work,setWork,
    scene,setScene,shot,setShot,fps,busy,preview,setPreview,reload,act,active,cancelProductionJob,makePreview,scope,scopedShots,displayAudio,productionRoot,resetScopeFeedback,
    audioEditId,setAudioEditId,timelinePosition,setTimelinePosition,timelineSeek,seekPreview,captionDraft,setCaptionDraft,upload,setUpload,waveformWork,setWaveformWork,asking,setAsking,
    sceneIds,sequence:'',motionTarget:scopedShots.length===1?scopedShots[0]:undefined};
}
export type Production=ReturnType<typeof useSequenceProduction>;
