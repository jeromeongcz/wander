import type {Node,View} from './render.ts';
export const styles:string[];
export const storytime:string;
export function drawsPeople(style:string):boolean;
export type Figure={id:string;x:number;actor:{gateZ?:number;[key:string]:unknown};face:number;key:string;nodes:()=>Node[]};
export function buildStage(stage:object,designs:object,style:string,t:number,seconds:number,cues:object[],w:number,h:number,figures:true):{figures:Figure[];crowd:{key:string;nodes:()=>Node[]}|null;things:{id:string;model:string;holder:string|null;moving?:boolean;depth?:number;x:number;y:number;front:boolean;key:string;nodes:()=>Node[]}[]};
export function buildStage(stage:object,designs:object,style:string,t:number,seconds:number,cues:object[],w:number,h:number,figures?:false):{view:View;nodes:Node[]};
export function buildStage(stage:object,designs:object,style:string,t:number,seconds:number,cues:object[],w:number,h:number,figures:false,checking:true):{view:View;nodes:Node[];faces:{id:string;x:number;y:number;size:number;face:number;nodes:()=>Node[]}[]};
export function modelView(model:{id:string},w:number,h:number):{view:{x:number;y:number;zoom:number};nodes:object[]};
