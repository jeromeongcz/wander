import type {Draft} from './creative.ts';
export function sceneRevisionImpact(draft:Draft,sceneId:string):{direct:string[];review:string[]};
export function identityRevisionImpact(draft:Draft,id:string):{sceneId:string;shotId:string}[];
