export type Look={id:string;name:string;shade:string;edgeScale:number;key:number;fill:number;shadowRadius:number;exposure:number;[key:string]:unknown};
export const looks:Look[];
export function worldOf(name:unknown):Look|null;
export const defaultWorld:string;
export function currentWorld<T>(name:T):T|string;
export function knownWorld(name:unknown):boolean;
