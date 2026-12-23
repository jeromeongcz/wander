import type {Look} from '../looks.mjs';
export const sets:Record<string,(time?:string)=>unknown>;
export const daylight:Record<string,{bg:string}>;
export function buildSet(scene:unknown,options:{environment?:string;time?:string;look:Look}):void;
