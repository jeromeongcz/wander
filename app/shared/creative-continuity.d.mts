import type {Draft} from './creative.ts';
export function sceneRevisionImpact(draft:Draft,sceneId:string):{direct:string[];review:string[]};
export function identityRevisionImpact(draft:Draft,id:string):{sceneId:string;shotId:string}[];
export function continuityLedger(draft:Draft):{
  shots:{sceneId:string;shotId:string;environment:string;environmentId:string|null;characterIds:string[];objectIds:string[];instances:{id:string;model:string;holder:string|null}[]}[];
  problems:{sceneId:string;shotId:string;instance:string;text:string}[];
  transitions:{sceneId:string;fromSceneId:string;fromShotId:string;shotId:string;instance:string;from:string|null;to:string|null;explained:boolean}[];
  untracked:{sceneId:string;shotId:string;model:string}[];
};
export function dependentScenesAfterPropChange(before:Draft,after:Draft):string[];
