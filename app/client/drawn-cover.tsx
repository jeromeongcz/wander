import {useEffect,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {request} from './api.ts';
import {Progress} from './progress.tsx';
import {drawStage} from '../shared/stick/draw.ts';
import type {Preview} from './scene-production/production-types.ts';
import './scene-production/video-stage.css';

const frames:Record<string,[number,number]>={'16:9':[960,540],'9:16':[540,960],'1:1':[720,720]};

/** What the video looks like before it plays: a drawn picture of a shot, with one large button. */
export function DrawnCover({projectId,format,shotId,fps,label,note,icon,work,disabled,onClick}:{projectId:string;format:string;shotId:string;fps:number;label:string;note?:string;icon:ReactNode;work?:string;disabled:boolean;onClick:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null),[drawn,setDrawn]=useState(false),[w,h]=frames[format]??frames['16:9']!;
  useEffect(()=>{
    let live=true;setDrawn(false);if(!shotId)return;
    // Only a nicety: without a picture the button works the same.
    void request<{shots:Preview['shots']}>('/projects/'+projectId+'/sequences/preview',{shotId,fps,visualOnly:true}).then(({shots})=>{
      const shot=shots[0] as Parameters<typeof drawStage>[3]|undefined,context=canvas.current?.getContext('2d');
      if(live&&shot?.stick&&context){drawStage(context,w,h,shot,shot.seconds/2);setDrawn(true);}
    }).catch(()=>{});
    return()=>{live=false;};
  },[projectId,shotId,fps,w,h]);
  return <button type="button" className="vp-cover" data-drawn={drawn||undefined} style={{aspectRatio:w+'/'+h}} disabled={disabled} onClick={onClick}>
    <canvas ref={canvas} width={w} height={h} aria-hidden="true"/>
    <span className="vp-cover-play">{work?<Progress label={work}/>:<><i aria-hidden="true">{icon}</i><strong>{label}</strong>{note&&<small aria-hidden="true">{note}</small>}</>}</span>
  </button>;
}
