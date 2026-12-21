import type {Node,View} from './render.ts';
export const styles:string[];
export function buildStage(stage:object,designs:object,style:string,t:number,seconds:number,cues:object[],w:number,h:number):{view:View;nodes:Node[]};
