import {useCallback,useEffect,useRef,useState} from 'react';
import {request} from './api.ts';
import {blankKit,follow,localDraft} from '../shared/publish.ts';
import type {PublishKit} from '../shared/publish.ts';
import type {Watermark} from '../shared/watermark.ts';
import type {Project} from '../shared/model.ts';
import type {Creative} from '../shared/creative.ts';

export type SaveState='idle'|'saving'|'saved'|'error'|'conflict';
const PAUSE=800;

/**
 * The project's post text and choices, saved by themselves a moment after the last change.
 * Saves run one after another, so a later one always carries the version the earlier one made.
 */
export function usePublishKit({project,saved,plan,watermark,refresh}:{watermark:Watermark;project:Project;saved?:PublishKit;plan?:Creative;refresh:()=>void}){
  const draft=()=>({...localDraft(project.title,plan?.draft?.logline??'',project.kind,plan?.config.genre??[],[plan?.config.language??'',plan?.config.renderingStyle??'']),watermark});
  // Nothing saved yet: open filled in from the plan, ready to edit.
  const [kit,setKit]=useState<PublishKit>(()=>saved?{...saved,watermark:saved.watermark??watermark}:draft()),[state,setState]=useState<SaveState>('idle'),[error,setError]=useState('');
  const now=useRef(kit),version=useRef(saved?.version??0),edited=useRef(false),timer=useRef<number|undefined>(undefined),running=useRef<Promise<boolean>|null>(null),alive=useRef(true),stopped=useRef(false);
  const again=useRef(refresh);again.current=refresh;
  const flush=useCallback(async():Promise<boolean>=>{
    window.clearTimeout(timer.current);
    if(running.current)await running.current;
    if(!edited.current&&version.current)return !stopped.current;
    if(stopped.current)return false;
    const sent=now.current,task=(async()=>{
      if(alive.current){setState('saving');setError('');}
      try{
        const r=await request<PublishKit>('/projects/'+project.id+'/publish',{version:version.current,kit:sent});
        version.current=r.version;if(now.current===sent)edited.current=false;
        if(alive.current)setState(edited.current?'saving':'saved');
        again.current();return true;
      }catch(e){
        const message=e instanceof Error?e.message:'Could not save.',conflict=/changed in another action/.test(message);
        stopped.current=conflict;if(alive.current){setState(conflict?'conflict':'error');setError(message);}
        return false;
      }
    })();
    running.current=task;const ok=await task;running.current=null;
    // Something was typed while the last save was on its way.
    return ok&&edited.current?flush():ok;
  },[project.id]);
  const put=(next:PublishKit)=>{
    now.current=next;edited.current=true;setKit(next);if(stopped.current)return;
    setState('saving');window.clearTimeout(timer.current);timer.current=window.setTimeout(()=>void flush(),PAUSE);
  };
  const patch=(value:Partial<PublishKit>)=>put(follow(now.current,{...now.current,...value}));
  const load=(value:PublishKit)=>{now.current=value;version.current=value.version;edited.current=false;stopped.current=false;setKit(value);setState('saved');setError('');};
  /** After a conflict: keep what is on this screen and save it over the other edit. */
  const keepMine=()=>{version.current=saved?.version??version.current;stopped.current=false;edited.current=true;void flush();};
  useEffect(()=>{if(saved&&saved.version>version.current&&!edited.current&&!running.current)load(saved);},[saved?.version]);
  useEffect(()=>{
    alive.current=true;
    const warn=(e:BeforeUnloadEvent)=>{if(edited.current)e.preventDefault();};
    window.addEventListener('beforeunload',warn);
    return()=>{alive.current=false;window.removeEventListener('beforeunload',warn);if(edited.current)void flush();};
  },[flush]);
  return {kit,patch,put,flush,state,error,load,keepMine,fromPlan:()=>put({...now.current,...draft(),version:now.current.version,thumbnailAssetId:now.current.thumbnailAssetId,watermark:now.current.watermark}),saved:saved??blankKit};
}
export type KitEditor=ReturnType<typeof usePublishKit>;
