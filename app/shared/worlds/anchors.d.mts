export type WorldAnchor={id:string;label:string;kind:string;surface:string;x:number;y:number;z:number;provided?:string;providedId?:string;furnitureId?:string};
export type WorldPlacement={bindings:Record<string,WorldAnchor>;destinations:Record<string,WorldAnchor>;resting:Record<string,{x:number;y:number;z:number}>;warnings:string[]};
export function placementModels(models?:{id:string;name?:string}[],props?:{id:string;name?:string}[]):{id:string;name?:string}[];
export function anchorsAt(world:unknown,spot:unknown):WorldAnchor[];
export function placeWorldStages(entries:{id:string;stage:unknown;world?:unknown;spot:unknown;anchors?:WorldAnchor[]}[],models?:{id:string;name?:string}[]):Map<string,WorldPlacement>;
