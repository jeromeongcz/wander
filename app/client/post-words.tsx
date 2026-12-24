import {useCallback,useEffect,useRef,useState} from 'react';
import {request} from './api.ts';
import {AiConfirmDialog} from './ai-confirm.tsx';
import type {Tone} from '../shared/publish.ts';

export type PostSuggestion={opening:string;body:string;question:string;hashtags:string[]};
type Words={route:{provider:string;model:string}|null;job:{id:string;kind:'text'|'hooks';state:string;stage:string;detail:string|null}|null;text?:PostSuggestion;hooks?:string[]};
const names={text:'the post text',hooks:'the thumbnail text'};

/** Suggestions from the chosen AI for this project's post. One request for each click, after asking. */
export function usePostWords(projectId:string){
  const path='/projects/'+projectId+'/publish/words';
  const [words,setWords]=useState<Words|null>(null),[error,setError]=useState(''),[ask,setAsk]=useState<{kind:'text'|'hooks';tone?:Tone;language?:string}|null>(null),[sending,setSending]=useState(false);
  const live=useRef(true);useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const read=useCallback(async()=>{try{const next=await request<Words>(path);if(live.current)setWords(next);}catch(e){if(live.current)setError(e instanceof Error?e.message:'The suggestions could not be read.');}},[path]);
  useEffect(()=>{void read();},[read]);
  const running=words?.job?.state==='running'?words.job.kind:null;
  useEffect(()=>{if(!running)return;const timer=setInterval(()=>void read(),2000);return()=>clearInterval(timer);},[running,read]);
  const failed=words?.job&&!['running','completed'].includes(words.job.state)?words.job:null;
  const send=async()=>{
    if(!ask||!words?.route)return;const body={...ask,confirm:true,route:words.route,confirmLimit:failed?.state==='limit'};setAsk(null);setError('');setSending(true);
    try{await request(path,body);}catch(e){if(live.current)setError(e instanceof Error?e.message:'The request could not be sent.');}
    await read();if(live.current)setSending(false);
  };
  const dialog=ask&&words?.route?<AiConfirmDialog ask={{title:'Let the AI suggest '+names[ask.kind]+'?',route:words.route.provider+' · '+words.route.model,provider:words.route.provider,confirm:'Yes, use AI',
    lines:['1 request.','Sends the plan’s title, summary and scenes in words. No pictures, and nothing from Facebook.','You see the suggestion first. Nothing is changed by itself.']}} onCancel={()=>setAsk(null)} onConfirm={()=>void send()}/>:null;
  return {text:words?.text,hooks:words?.hooks,running,stage:words?.job?.stage,sending,dialog,problem:(kind:'text'|'hooks')=>error||(failed?.kind===kind?failed.detail:'')||'',
    ask:(value:NonNullable<typeof ask>)=>{if(words?.route){setError('');setAsk(value);}else setError('Choose an AI for Publishing metadata in Settings first.');}};
}
export type PostWords=ReturnType<typeof usePostWords>;
