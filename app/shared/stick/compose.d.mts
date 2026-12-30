type Built={faces:object[];things:{id:string;name:string;kind:string;on:string;box:number[];nodes:()=>never[]}[];sitters:Map<string,{table?:{id:string}}>};
/** From here on a face, or the food, counts as hidden. */
export const HIDDEN:{face:number;meal:number;body:number};
export function blockersOf(built:object):Map<string,string>;
/** Of everybody on foot, how much of what the picture shows below their chin something else covers, and what covers most of it. */
export function coveredBodies(built:object,stage:object,frame:{x:number;y:number;w:number;h:number}):{id:string;share:number;by:{id:string;name?:string;kind:string}|null}[];
export function mattersOf(built:object,stage:object):Built['things'];
export function withoutGlow<T extends object>(nodes:readonly T[]):T[];
