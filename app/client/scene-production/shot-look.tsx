import {useEffect,useRef,useState} from 'react';
import {request} from '../api.ts';
import {AiConfirmDialog} from '../ai-confirm.tsx';
import type {Finding} from '../../shared/shot-check.ts';
import {drawScenes} from './shot-runner.ts';
import type {Production} from './use-production.ts';

export const lookLines=[['place','The place matches the story'],['subjects','The right people and things are there'],['action','Actions and expressions match the words'],['clarity','The shot is clear and well arranged'],['continuity','It follows on from the shot before'],['details','The details look right']] as const;
export type LookId=typeof lookLines[number][0];
type LookShot=Record<LookId,'good'|'problem'|'unsure'>&{problems:{check:LookId;about?:'shot'|'place';what:string;fix:string}[]};
type Look={route:{provider:string;model:string;reasoning?:string}|null;job:{id:string;state:string;stage:string;detail:string|null}|null;scenes:{sceneId:string;title:string;current:boolean;shotIds:string[];shots:LookShot[]|null}[]};
const message=(e:unknown,fallback:string)=>e instanceof Error?e.message:fallback;

/** The AI look at one project's shots: what it said, and asking for it again. `opened` while a popup shows it. */
export function useShotLook({project,base,fps,sheet}:Production,opened:boolean,signature:string){
  const [look,setLook]=useState<Look|null>(null),[error,setError]=useState(''),[confirming,setConfirming]=useState(false),[sending,setSending]=useState('');
  const live=useRef(true);useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const load=async()=>{try{const next=await request<Look>('/projects/'+project.id+'/shot-look');if(live.current){setLook(next);setError('');}return next;}catch(e){if(live.current)setError(message(e,'The AI look could not be read.'));return null;}};
  useEffect(()=>{if(opened)void load();},[opened,signature]);
  const looking=look?.job?.state==='running';
  useEffect(()=>{if(!looking)return;const timer=setInterval(()=>void load(),2500);return()=>clearInterval(timer);},[looking]);
  const stale=look?.scenes.filter(s=>!s.current)??[],targets=stale.length?stale:look?.scenes??[];
  async function send(){
    setConfirming(false);setError('');
    try{
      const out=await drawScenes({base,format:project.format,fps,order:look!.scenes.map(s=>s.sceneId),wanted:targets.map(s=>s.sceneId),step:(done,total)=>setSending(`Drawing scene ${done+1} of ${total}`)});
      setSending('Sending to the AI');
      await request('/projects/'+project.id+'/shot-look',{confirm:true,route:look!.route,scenes:out});await load();
    }catch(e){if(live.current)setError(message(e,'The AI look did not start.'));}
    finally{if(live.current)setSending('');}
  }
  const found=(look?.scenes??[]).flatMap(s=>s.current&&s.shots?s.shots.flatMap((q,i)=>q.problems.map(p=>({...p,sceneId:s.sceneId,shotId:s.shotIds[i]!}))):[]),seen=(look?.scenes??[]).filter(s=>s.current&&s.shots);
  // One request for each shot or drawing: the button beside one remark asks for everything that is wrong there.
  const remarks:Finding[]=found.map(p=>{const place=(sheet?.shots.find(q=>q.id===p.shotId) as {stage?:{place?:string}}|undefined)?.stage?.place,drawn=p.about==='place'&&(sheet?.stickDesigns?.models as {id:string}[]|undefined)?.some(m=>m.id===place);
    return {line:'framed',look:true,text:p.what+' '+p.fix,...(drawn?{tab:'References' as const,designId:place!}:{tab:'Motion & Animation' as const,sceneId:p.sceneId,shotId:p.shotId})};});
  const ask=()=>look?.route?setConfirming(true):setError('Choose an AI in Settings first.');
  const confirm=confirming&&look?.route?<AiConfirmDialog ask={{title:'Let the AI look at your shots?',route:look.route.provider+' · '+look.route.model,provider:look.route.provider,lines:[`${targets.length} ${targets.length===1?'request':'requests'}, one for each scene.`,'Sends three small pictures of every shot, with that scene’s script and character descriptions.','Nothing is changed or approved.'],confirm:'Yes, use AI'}} onCancel={()=>setConfirming(false)} onConfirm={()=>void send()}/>:null;
  return {look,error,sending,looking,stale,targets,found,seen,remarks,ask,confirm};
}
