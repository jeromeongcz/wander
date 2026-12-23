import type {Node,View} from './render.ts';
export const styles:string[];
export type Figure={id:string;x:number;actor:{gateZ?:number;[key:string]:unknown};face:number;key:string;nodes:()=>Node[]};
export function buildStage(stage:object,designs:object,style:string,t:number,seconds:number,cues:object[],w:number,h:number,figures:true):{figures:Figure[];crowd:{key:string;nodes:()=>Node[]}|null};
export function buildStage(stage:object,designs:object,style:string,t:number,seconds:number,cues:object[],w:number,h:number,figures?:false):{view:View;nodes:Node[]};
