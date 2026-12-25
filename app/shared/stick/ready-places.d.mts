export const homeViews:string[];
export const readyPlaces:{name:string;home?:string;view?:string;environment:string}[];
export const readyOutdoors:number[];
export const readyHomes:{name:string;views:number[]}[];
export function readyPlaceOf(id:string|undefined,designs:object|undefined,view?:string):number|undefined;
export function withReadyPlace<T extends {place?:unknown;environment?:string;homeView?:string}>(stage:T,designs:object|undefined):T;
