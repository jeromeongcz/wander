import {request} from './api.ts';
import {drawReference,type Look} from './reference-picture.ts';
import type {Sheet} from './scene-production/production-types.ts';
import {checkVideo,drawScenes,findFraming,runChecks} from './scene-production/shot-runner.ts';

type Job={projectId:string;format:string;fps:number};
const base=(id:string)=>'/projects/'+id+'/sequences';
/** The jobs an automatic run asks of this page in a hidden browser. Nothing is shown. */
const jobs={
  /** One designed object or environment as a JPEG, for the AI to compare with the photo it was drawn from. */
  reference:({format,...look}:Omit<Look,'kind'>&{format:string})=>{
    const place=look.id.startsWith('place-'),canvas=document.createElement('canvas'),context=canvas.getContext('2d');
    canvas.width=place&&format==='9:16'?540:800;canvas.height=place?format==='9:16'?960:format==='16:9'?450:800:800;
    if(!context)throw new Error('This browser cannot draw.');
    drawReference(context,canvas.width,canvas.height,{...look,kind:place?'place':'object'});
    return canvas.toDataURL('image/jpeg',.9).split(',')[1]!;
  },
  check:({projectId,format,fps,scenes,pictures}:Job&{pictures?:boolean;scenes:{id:string;title:string}[]})=>runChecks({base:base(projectId),format,fps,scenes,pictures,step:()=>{}}),
  video:async({projectId,format,fps,shotIds}:Job&{shotIds:string[]})=>checkVideo({base:base(projectId),format,fps,shotIds,sheet:await request<Sheet>(base(projectId)),step:()=>{}}),
  framing:({projectId,format,fps,shotIds}:Job&{shotIds:string[]})=>findFraming({base:base(projectId),format,fps,shotIds}),
  pictures:({projectId,format,fps,order,wanted}:Job&{order:string[];wanted:string[]})=>drawScenes({base:base(projectId),format,fps,order,wanted}),
};
(window as unknown as {wanderCheck:typeof jobs}).wanderCheck=jobs;
