import type {RenderingStyle} from './image-generation-v2.ts';

export type Checkpoint='script'|'storyboard'|'audio'|'video';
export type Workflow={mode:'autopilot'|'guided';checkpoints:Checkpoint[]};
export type AutopilotPreferences={artChoice:'AI Decide'|RenderingStyle;artResolved?:boolean;workflow:Workflow;output?:{resolution:'720p'|'1080p';captions:'embedded'|'srt'|'off'}};
export const defaultWorkflow:Workflow={mode:'autopilot',checkpoints:[]};
