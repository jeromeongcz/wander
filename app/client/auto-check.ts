import {request} from './api.ts';
import type {Sheet} from './scene-production/production-types.ts';
import {checkVideo,drawScenes,findFraming,runChecks} from './scene-production/shot-runner.ts';

type Job={projectId:string;format:string;fps:number};
const base=(id:string)=>'/projects/'+id+'/sequences';
/** The jobs an automatic run asks of this page in a hidden browser. Nothing is shown. */
const jobs={
  check:({projectId,format,fps,scenes,pictures}:Job&{pictures?:boolean;scenes:{id:string;title:string}[]})=>runChecks({base:base(projectId),format,fps,scenes,pictures,step:()=>{}}),
  video:async({projectId,format,fps,shotIds}:Job&{shotIds:string[]})=>checkVideo({base:base(projectId),format,fps,shotIds,sheet:await request<Sheet>(base(projectId)),step:()=>{}}),
  framing:({projectId,format,fps,shotIds}:Job&{shotIds:string[]})=>findFraming({base:base(projectId),format,fps,shotIds}),
  pictures:({projectId,format,fps,order,wanted}:Job&{order:string[];wanted:string[]})=>drawScenes({base:base(projectId),format,fps,order,wanted}),
};
(window as unknown as {wanderCheck:typeof jobs}).wanderCheck=jobs;
