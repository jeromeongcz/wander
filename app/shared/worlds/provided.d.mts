import type {Draft,CreativeConfig} from '../creative.ts';
export function objectKind(name:unknown):string|null;
export function suppliedInRoom(name:unknown,room:unknown):boolean;
export function worldReferences(draft:Draft|null|undefined,config:CreativeConfig,world:{items:object[]}|null|undefined):{environments:Record<string,string>;objects:Record<string,string>};
