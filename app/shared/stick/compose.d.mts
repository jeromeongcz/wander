type Built={faces:object[];things:{id:string;name:string;kind:string;on:string;box:number[];nodes:()=>never[]}[];sitters:Map<string,{table?:{id:string}}>};
/** From here on a face, or the food, counts as hidden. */
export const HIDDEN:{face:number;meal:number};
export function blockersOf(built:object):Map<string,string>;
export function mattersOf(built:object,stage:object):Built['things'];
export function withoutGlow<T extends object>(nodes:readonly T[]):T[];
