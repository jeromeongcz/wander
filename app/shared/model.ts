import type { Series } from './series.ts';
import type { Timeline } from './timeline.ts';
import type { ExportRecord } from './export.ts';
import type { SceneSound } from './sound.ts';
import type { MotionRecord } from './motion.ts';
import type { AiMeta, Creative, Provider, Route, Routes } from './creative.ts';
// Four workflow stages. The stored project step is the stage index (0–3) and is never renumbered; schema version 2 set that
// numbering (see app/server/store.mjs). Scope says what a stage works on: the whole project, one scene at a time, or the
// master timeline built from approved scene versions. Scene Production is scene-scoped; later phases add its workspace.
export const workflowStages = [
  { label: 'Creative Studio', scope: 'project' },
  { label: 'Scene Production', scope: 'scene' },
  { label: 'Video Production', scope: 'timeline' },
  { label: 'Publish & Export', scope: 'project' },
] as const;
export type WorkflowStageScope = typeof workflowStages[number]['scope'];
export const steps = workflowStages.map(stage => stage.label) as readonly (typeof workflowStages)[number]['label'][];
export const formats = ['16:9', '9:16', '1:1'] as const;
export const kinds = ['Original short story','Original series','Facts & discoveries','Mysteries','Folklore','History & documentary','Science & education','Custom'] as const;
export type Project = { id:string; title:string; format:typeof formats[number]; kind:typeof kinds[number]; premise:string; step:number; updated:number; title_custom:number };
export type Scene = { id:string; project_id:string; title:string; asset_id:string|null; duration:number|null; trim_in:number; created:number };
export type Asset = { id:string; scene_id:string|null; project_id?:string; process?:string; localArtwork?:boolean; nativeExport?:boolean; priority?:number; saved_plan?:number; route?:Route; resultMeta?:AiMeta|null; name:string; mime:string; bytes:number; created:number };
export type JobState = 'queued'|'paused'|'running'|'completed'|'failed'|'interrupted'|'cancelled'|'limit';
export type Job = {styleLine?:string; sequence_operation?:string|null; imagegen?:boolean; targets?:string[]; imageRetry?:boolean; creativeRetry?:boolean; creativeRecover?:boolean; creativeRecoveryReview?:boolean; creativeRecoveryIssue?:string; sequenceRetry?:boolean; importRetry?:boolean; id:string; scene_id:string|null; project_id?:string; process?:string; localArtwork?:boolean; nativeExport?:boolean; priority?:number; saved_plan?:number; route?:Route; resultMeta?:AiMeta|null; name:string; state:JobState; stage:string; done:number|null; total:number|null; created:number; updated:number; detail:string|null };
export type Notice = { id:string; job_id:string; title:string; detail:string; created:number; seen:0|1 };
export type LibraryEntry = {id:string;asset_id:string;digest:string;role:string;title:string;license:string;tags:string[]; approved:number|null;parent_id:string|null;created:number; mime:string;bytes:number};
export type ArtLayer = {scene_id:string;item_id:string};
import type { PublishKit } from './publish.ts';
export type Gate = { plan:boolean; visuals:boolean; compose:boolean; max:number; issue?:string };
export const gateMessages = ['Approve the creative plan in Creative Studio first.','Every scene needs artwork and approved motion in Scene Production first.','Approve the composition in Video Production first.'] as const;
export type ImageModel = string;
export type ImageSampling={steps:number;cfg:number;sampler:string;scheduler:string};
export type ImageGenSettings = { url:string; quality:'draft'|'standard'|'high'; customStyles?:Record<string,string[]>;explicitRoleDefaults?:string[];roleDefaults:Record<'background'|'character'|'object',ImageModel>;
  models:Record<ImageModel,ImageSampling>&{sdxl:ImageSampling;animagine:ImageSampling} };
export type ImageGenResult = { id:string; job_id:string; scene_id:string; project_id:string; state:string; created:number;
  meta:{model:ImageModel;label:string;kind:string;quality:string;seed:number;width:number;height:number;steps:number;cfg:number;sampler:string;renderingStyle?:string;visualReview?:{status:string}|null;reason?:string|null;parentId?:string|null;recipeHash?:string|null;dispatchedPositive?:string;dispatchedNegative?:string;
    scheduler:string;positive:string;negative:string;seconds:number;alpha:boolean;flags:string[];rights:string;name?:string|null;
    checkpoint?:string;method?:string;denoise?:number;dispatchEvidence?:string;dispatchedWorkflow?:Record<string,unknown>|null;
    continuityDecision?:{reason:string;change:string;method:string;denoise:number}|null;
    reference?:{asset:string;libraryId?:string;purpose?:string;weight?:number;startAt?:number;endAt?:number}|null;
    referenceSelection?:{references:{id:string;name:string;kind:string;selected:boolean;reason:string}[]}|null;source?:{asset:string;provisional?:boolean}|null};
  requirement_id?:string|null };
export type ModelFile = { file:string; bytes:number; onDisk:number|null; folder:string|null; path:string|null; canInstall:boolean; canDelete:boolean;
  download:{state:'downloading'|'verifying'|'done'|'failed'|'cancelled';received:number;total:number;error:string|null}|null };
export type SetupGuide = { use:string; folder:string; file:string|null; size:string|null; page:string; url:string|null; command:string|null; after:string };
export type ImageGenStatus = { settings:ImageGenSettings; connection:{ok:boolean;version?:string;ramFree?:number|null;ramTotal?:number|null;device?:string|null;error?:string};
  diskFreeBytes?:number|null;registry?:{id:string;filename:string;label:string;compatible:boolean;verified:boolean;custom:boolean;styles:string[];reason:string;license:string;bytes:number|null}[];installed:Partial<Record<ImageModel,string|null>>; system:{id:string;label:string;need:string;ok:boolean;detail:string;setup?:SetupGuide|null;manage?:ModelFile|null}[]; busy:{kind:string;owner:string}|null; averages:Record<string,number>;
  models:Record<ImageModel,{label:string;use:string}> };
export type ImageGenRequirement = { id:string; project_id:string; key:string; kind:'background'|'character'|'object'; name:string; description:string;
  model:ImageModel|null; required:boolean; scenes:string[]; prompt:string|null; negative:string|null; chosen_asset_id:string|null; library_id:string|null;
  identityRevision?:string;referenceStale?:boolean;referenceStyle?:'match'|'other'|'unverified'|null;renderingStyle?:string|null;referenceStatus?:'missing'|'outdated'|'review'|'approved'|'failed';identity_source?:string|null;face_of?:string|null;appearanceStates?:{sequenceId:string;stateId:string;state:string;appearance?:string;clothing?:string}[];versions?:{version:number;asset_id:string;library_id:string;metadata:ImageGenResult['meta'];created:number}[];last_error:string|null; source:'plan'|'manual'; edited:boolean };
export type BatchPlan = { inspectionId:string; images:number; byModel:Partial<Record<ImageModel,number>>; swaps:number; estimateSeconds:number|null; quality:string;
  assets:{requirementId:string;name:string;kind:string;model:ImageModel;count:number}[]; items:{requirementId:string;name:string;positive:string;negative:string;seed:number;checkpoint:string;width:number;height:number;steps:number;cfg:number;sampler:string;scheduler:string;warnings?:string[];appearanceStates?:{sequenceId:string;stateId:string;state:string;appearance?:string;clothing?:string}[];appearanceState?:{sequenceId:string;stateId:string}|null;reference?:unknown;protectedStyle?:string;recipe?:unknown}[] };
export type State = { projects:Project[]; scenes:Scene[]; assets:Asset[]; jobs:Job[]; notices:Notice[]; unread:number; aiRoutes:Routes; aiLimits:Provider[]; creative:Record<string,Creative>; library:LibraryEntry[]; artLayers:ArtLayer[]; motion:Record<string,MotionRecord>; sound:Record<string,SceneSound>; exports:ExportRecord[]; timelines:Record<string,Timeline>;publish:Record<string,PublishKit>; imagegen:{settings:ImageGenSettings;results:ImageGenResult[];requirements:ImageGenRequirement[]}; gates:Record<string,Gate>; series:Series[] };
