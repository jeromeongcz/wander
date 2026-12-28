import type {Node,View} from './render.ts';
import type {Problem} from './seating.mjs';
export const styles:string[];
export const storytime:string;
export const cinematic:string;
export const storybook:string;
export const cinema3d:string;
export function isPainted(style:string|undefined):boolean;
export function drawsPeople(style:string):boolean;
export type Figure={id:string;x:number;wide?:boolean;actor:{gateZ?:number;[key:string]:unknown};face:number;key:string;nodes:()=>Node[]};
export function buildStage(stage:object,designs:object,style:string,t:number,seconds:number,cues:object[]|undefined,w:number,h:number,figures:true):{figures:Figure[];crowd:{key:string;nodes:()=>Node[]}|null;things:{id:string;model:string;holder:string|null;moving?:boolean;depth?:number;x:number;y:number;front:boolean;key:string;nodes:()=>Node[]}[]};
export function buildStage(stage:object,designs:object,style:string,t:number,seconds:number,cues:object[]|undefined,w:number,h:number,figures?:false):{view:View;nodes:Node[];/** In a shot that matches its reference view: where everybody and every loose thing stands in the picture. */stands?:{id:string;x:number;y:number;/** The seat of the place they sit on. */seat?:string;n?:number}[];/** The part of the picture that is shown. */frame?:{x:number;y:number;w:number;h:number};/** What smokes in it, with how large somebody beside it is. */steam?:{x:number;y:number;k:number}[]};
export function buildStage(stage:object,designs:object,style:string,t:number,seconds:number,cues:object[]|undefined,w:number,h:number,figures:false,checking:true):{view:View;nodes:Node[];faces:{id:string;x:number;y:number;size:number;face:number;/** Seen from behind, so no face shows. */back?:boolean;nodes:()=>Node[]}[];/** In a shot that matches its reference view: what lies on the tables of the place. */things?:{id:string;name:string;kind:string;on:string;box:number[];nodes:()=>Node[]}[]};
export function buildStage(stage:object,designs:object,style:string,t:number,seconds:number,cues:object[]|undefined,w:number,h:number,figures:boolean,checking:'faces'):{view:{x:number;y:number;zoom:number};faces:{id:string;at:number;x:number;y:number;size:number}[]};
export function modelView(model:{id:string},w:number,h:number):{view:{x:number;y:number;zoom:number};nodes:object[]};
/** In a shot that matches its reference view: what was planned with seats and things of the place and cannot be done. */
export function buildStage(stage:object,designs:object,style:string,t:number,seconds:number,cues:object[]|undefined,w:number,h:number,figures:false,checking:'problems'):Problem[];
