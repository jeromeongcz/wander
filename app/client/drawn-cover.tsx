import {useEffect,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {request} from './api.ts';
import {Progress} from './progress.tsx';
import {drawStage} from '../shared/stick/draw.ts';
import type {Preview} from './scene-production/production-types.ts';
import './scene-production/video-stage.css';

const frames:Record<string,[number,number]>={'16:9':[960,540],'9:16':[540,960],'1:1':[720,720]};

// Covers are drawn one after another, so a page full of projects stays usable.
let turn:Promise<unknown>=Promise.resolve();
/** Draws the middle of a shot, or of the first one, on a canvas. Without a shot, or when it cannot be drawn, `drawn` is false. A new `version` draws again over the old picture. */
export function useDrawnCover(projectId:string,format:string,shot:{shotId:string}|{first:true}|null,fps?:number,version?:number){
  const canvas=useRef<HTMLCanvasElement>(null),[drawn,setDrawn]=useState(false),[w,h]=frames[format]??frames['16:9']!,which=shot?JSON.stringify(shot):'';
  useEffect(()=>{
    let live=true;if(!which){setDrawn(false);return;}
    // Only a nicety: without a picture everything works the same.
    turn=turn.then(async()=>{
      if(!live)return;
      const {shots}=await request<{shots:Preview['shots']}>('/projects/'+projectId+'/sequences/preview',{...JSON.parse(which),fps,visualOnly:true});
      const q=shots[0] as Parameters<typeof drawStage>[3]|undefined,context=canvas.current?.getContext('2d');if(!live)return;
      if(q?.stick&&context)drawStage(context,w,h,q,q.seconds/2);
      setDrawn(!!(q?.stick&&context));
    }).catch(()=>{if(live)setDrawn(false);});
    return()=>{live=false;};
  },[projectId,which,fps,version,w,h]);
  return {canvas,drawn,w,h};
}
/** What the video looks like before it plays: a drawn picture of a shot, with one large button. */
export function DrawnCover({projectId,format,shotId,fps,label,note,icon,work,disabled,onClick}:{projectId:string;format:string;shotId:string;fps:number;label:string;note?:string;icon:ReactNode;work?:string;disabled:boolean;onClick:()=>void}){
  const {canvas,drawn,w,h}=useDrawnCover(projectId,format,shotId?{shotId}:null,fps);
  return <button type="button" className="vp-cover" data-drawn={drawn||undefined} style={{aspectRatio:w+'/'+h}} disabled={disabled} onClick={onClick}>
    <canvas ref={canvas} width={w} height={h} aria-hidden="true"/>
    <span className="vp-cover-play">{work?<Progress label={work}/>:<><i aria-hidden="true">{icon}</i><strong>{label}</strong>{note&&<small aria-hidden="true">{note}</small>}</>}</span>
  </button>;
}
