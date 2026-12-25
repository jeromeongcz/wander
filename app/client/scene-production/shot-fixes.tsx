import {useEffect,useRef,useState} from 'react';
import {Undo2} from 'lucide-react';
import {request} from '../api.ts';
import {AiConfirmDialog,AiMark} from '../ai-confirm.tsx';
import {Progress} from '../progress.tsx';
import {drawSequence} from '../../shared/sequence-frame.ts';
import type {FixItem} from '../../shared/shot-check.ts';
import {moments,type DrawnShot} from './shot-quality.ts';
import {shotLabel,type Preview,type Sheet} from './production-types.ts';

type Route={provider:string;model:string}|null;
type Item={key:string;shotId?:string;designId?:string;name:string;text:string;state:'waiting'|'fixed'|'changed'|'not-fixed'|'undone';reason:string;before:object|null;after:object|null};
type Fixes={routes:{shot:Route;drawing:Route};run:{state:string;detail:string;done:number;total:number;updated:number;items:Item[]}|null};
const words={waiting:'Waiting',fixed:'Fixed',changed:'Changed','not-fixed':'Not fixed',undone:'Undone'},pill={waiting:'draft',fixed:'approved',changed:'draft','not-fixed':'draft',undone:'draft'};
const count=(n:number,one:string,many=one+'s')=>`${n} ${n===1?one:many}`;

/** The AI fixes of one project. `finished` is called once when a run that was going on ends. */
export function useShotFixes(projectId:string,opened:boolean,finished:()=>void){
  const [data,setData]=useState<Fixes|null>(null),[error,setError]=useState(''),live=useRef(true),ended=useRef(finished);ended.current=finished;
  const path='/projects/'+projectId+'/shot-fixes',running=data?.run?.state==='running',was=useRef(false);
  useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const attempt=async(work:()=>Promise<unknown>)=>{setError('');try{await work();const next=await request<Fixes>(path);if(live.current)setData(next);}catch(e){if(live.current)setError(e instanceof Error?e.message:'The AI fixes could not be read.');}};
  useEffect(()=>{if(opened)void attempt(async()=>{});},[opened]);
  useEffect(()=>{if(!running||!opened)return;const timer=setInterval(()=>void attempt(async()=>{}),2000);return()=>clearInterval(timer);},[running,opened]);
  useEffect(()=>{if(was.current&&!running)ended.current();was.current=running;},[running]);
  return {data,error,running,
    start:(items:FixItem[])=>attempt(()=>request(path,{confirm:true,items:items.map(({key,shotId,designId,lines,look,text})=>({key,shotId,designId,lines,look,text})),requests:items.length,routes:data!.routes})),
    cancel:()=>attempt(()=>request(path+'/cancel',{})),
    undo:(key:string)=>attempt(async()=>{await request(path+'/undo',{key});ended.current();})};
}
export type ShotFixes=ReturnType<typeof useShotFixes>;

/** One question before anything is sent, with the number of requests. */
export function FixConfirm({fixes,items,onClose}:{fixes:ShotFixes;items:FixItem[];onClose:()=>void}){
  const {shot,drawing}=fixes.data!.routes,shots=items.filter(i=>i.shotId).length,drawings=items.length-shots,name=(r:Route)=>r?r.provider+' · '+r.model:'No AI chosen';
  const used=[...new Set([...(shots?[name(shot)]:[]),...(drawings?[name(drawing)]:[])])];
  return <AiConfirmDialog ask={{title:`Let the AI fix ${count(items.length,'thing')}?`,route:used.join(' and '),provider:((shots?shot:drawing)??shot)?.provider??'',confirm:'Yes, fix with AI',lines:[
    `Up to ${count(items.length,'AI request')}: ${[shots&&count(shots,'shot'),drawings&&count(drawings,'drawing')].filter(Boolean).join(' and ')}.`,
    'Every change is checked on this device. One that does not help is taken back.','Changed shots and drawings need your approval again. You can undo each one.']}} confirmLabel="Yes, fix with AI"
    onCancel={onClose} onConfirm={()=>{onClose();void fixes.start(items);}}/>;
}

/** The same moment of the shot, before and after the change. */
function BeforeAfter({item,base,fps,format,sheet}:{item:Item;base:string;fps:number;format:string;sheet:Sheet}){
  const first=useRef<HTMLCanvasElement>(null),second=useRef<HTMLCanvasElement>(null),[failed,setFailed]=useState('');
  const shotId=item.shotId??sheet.shots.find(q=>JSON.stringify((q as {stage?:unknown}).stage??null).includes(item.designId!))?.id,[w,h]=format==='9:16'?[270,480]:format==='1:1'?[360,360]:[480,270];
  useEffect(()=>{
    let live=true;if(!shotId)return;
    void (async()=>{try{
      const shot=(await request<Preview>(base+'/preview',{shotId,fps,visualOnly:true})).shots[0] as DrawnShot;if(!live||!shot?.stick)return;
      const designs=shot.stick.designs as {characters?:{id:string}[];models?:{id:string}[]},swap=(list:{id:string}[]|undefined,design:object|null)=>list?.flatMap(d=>d.id===item.designId?design?[design as {id:string}]:[]:[d]);
      const shown=(value:object|null)=>({...shot,stick:{...shot.stick!,...(item.shotId?{stage:value}:{designs:{...designs,characters:swap(designs.characters,value),models:swap(designs.models,value)}})}});
      for(const [canvas,value] of [[first.current,item.before],[second.current,item.after]] as const)if(canvas)drawSequence(canvas.getContext('2d')!,w!,h!,shown(value) as never,new Map(),moments(shot.seconds)[1]!);
    }catch{if(live)setFailed('The pictures could not be drawn.');}})();
    return()=>{live=false;};
  },[item.key,item.state]);
  if(!shotId)return <p className="muted">No shot shows this now.</p>;
  if(failed)return <p className="muted">{failed}</p>;
  return <div className="fix-pictures"><figure><canvas ref={first} width={w} height={h} role="img" aria-label={item.name+' before'}/><figcaption>Before</figcaption></figure><figure><canvas ref={second} width={w} height={h} role="img" aria-label={item.name+' after'}/><figcaption>After</figcaption></figure></div>;
}
function Result({item,fixes,...rest}:{item:Item;fixes:ShotFixes;base:string;fps:number;format:string;sheet:Sheet}){
  const [open,setOpen]=useState(false),undoable=(item.state==='fixed'||item.state==='changed')&&!!item.after;
  const head=<><span>{item.shotId?shotLabel(rest.sheet,item.shotId)+' · ':''}{item.name}<small className="muted"> {item.reason||item.text}</small></span><span className={'vi-pill '+pill[item.state]}>{words[item.state]}</span></>;
  return <li>{undoable?<details onToggle={e=>setOpen(e.currentTarget.open)}><summary>{head}</summary>{open&&<BeforeAfter item={item} {...rest}/>}<button type="button" disabled={fixes.running} onClick={()=>void fixes.undo(item.key)}><Undo2 size={15} aria-hidden="true"/> Undo</button></details>:<div>{head}</div>}</li>;
}

/** The button for everything at once, the progress of a run, and what came of the last one. */
export function FixAll({fixes,items,blocked,onAsk,...rest}:{fixes:ShotFixes;items:FixItem[];blocked:boolean;onAsk:(items:FixItem[])=>void;base:string;fps:number;format:string;sheet:Sheet}){
  const run=fixes.data?.run;if(!items.length&&!run&&!fixes.error)return null;
  return <section aria-label="Fix with AI" className="check-ai"><h3>Fix with AI</h3>
    {fixes.error&&<p role="alert" className="error">{fixes.error}</p>}
    {fixes.running?<><Progress label={run!.detail} done={run!.done} total={run!.total}/><button type="button" onClick={()=>void fixes.cancel()}>Cancel</button></>
    :items.length>0&&<button type="button" disabled={blocked||!fixes.data} onClick={()=>onAsk(items)}><AiMark/> Fix all with AI ({count(items.length,'request')})</button>}
    {run&&!fixes.running&&<details className="check-shots fix-results"><summary><strong>What the AI changed</strong><small className="muted">{run.detail}</small></summary><ul>{run.items.map(i=><Result key={i.key} item={i} fixes={fixes} {...rest}/>)}</ul></details>}
  </section>;
}
