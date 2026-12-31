export type Place={key:string;label:string;x:number;y:number;z:number;front?:number;half?:number};
export function placesIn(world:{items:object[]}):Place[];
export function spotFor(text:unknown,places:Place[]):string|null;
export function coveredByTown(draft:unknown,config:unknown,places:Place[]):Set<string>;
