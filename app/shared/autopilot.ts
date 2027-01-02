import type {RenderingStyle} from './image-generation-v2.ts';

export type Checkpoint='script'|'storyboard'|'audio'|'video';
export type Workflow={mode:'autopilot'|'guided';checkpoints:Checkpoint[]};
export type AutopilotPreferences={artChoice:'AI Decide'|RenderingStyle;artResolved?:boolean;workflow:Workflow;output?:{resolution:'720p'|'1080p';captions:'embedded'|'srt'|'off'}};
export const defaultWorkflow:Workflow={mode:'autopilot',checkpoints:[]};

export const autopilotSteps=['Story','Script','Storyboard','Audio','Video','Export'] as const;
export type AutopilotStep=typeof autopilotSteps[number];
export type AutopilotStepStatus='Active'|'Pending'|'Preparing'|'Done'|'Paused'|'Needs attention'|'Ready';

const productionStep:Record<string,AutopilotStep>={
  script:'Script',characters:'Storyboard',shots:'Storyboard',references:'Storyboard',
  voices:'Audio',trim:'Audio',music:'Audio',captions:'Audio',
  check:'Video',look:'Video',teaser:'Video',video:'Video','video-fix':'Video',approve:'Video',export:'Export'
};

/** Production status is independent of the step currently open for editing. */
export function autopilotStepStatuses(run?:{step:string;state:string},hasFullExport=false):Record<AutopilotStep,AutopilotStepStatus>{
  const status:Record<AutopilotStep,AutopilotStepStatus>={Story:'Active',Script:'Pending',Storyboard:'Pending',Audio:'Pending',Video:'Pending',Export:'Pending'};
  if(!run)return status;
  const current=productionStep[run.step];
  if(!current)return status;
  const index=autopilotSteps.indexOf(current);
  for(let i=0;i<index;i++)status[autopilotSteps[i]!]='Done';
  if(run.state==='completed'){
    for(let i=0;i<=index;i++)status[autopilotSteps[i]!]='Done';
    if(index>=autopilotSteps.indexOf('Video'))status.Export=hasFullExport?'Done':'Ready';
  }else status[current]=run.state==='running'?'Preparing':run.state==='paused'?'Paused':'Needs attention';
  if(hasFullExport&&current!=='Export')status.Export='Done';
  return status;
}
