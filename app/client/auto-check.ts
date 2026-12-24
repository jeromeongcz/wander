import {drawScenes,findFraming,runChecks} from './scene-production/shot-runner.ts';

type Job={projectId:string;format:string;fps:number};
const base=(id:string)=>'/projects/'+id+'/sequences';
/** The jobs an automatic run asks of this page in a hidden browser. Nothing is shown. */
const jobs={
  check:({projectId,format,fps,scenes}:Job&{scenes:{id:string;title:string}[]})=>runChecks({base:base(projectId),format,fps,scenes,step:()=>{}}),
  framing:({projectId,format,fps,shotIds}:Job&{shotIds:string[]})=>findFraming({base:base(projectId),format,fps,shotIds}),
  pictures:({projectId,format,fps,order,wanted}:Job&{order:string[];wanted:string[]})=>drawScenes({base:base(projectId),format,fps,order,wanted}),
};
(window as unknown as {wanderCheck:typeof jobs}).wanderCheck=jobs;
