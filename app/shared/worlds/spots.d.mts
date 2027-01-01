export type Place={key:string;label:string;x:number;y:number;z:number;front?:number;half?:number;room?:string};
export function homeSpot(scene:unknown,households:unknown,places:Place[]):string|null;
export function placesIn(world:{items:object[]}):Place[];
export function spotFor(text:unknown,places:Place[]):string|null;
export function coveredByTown(draft:unknown,config:unknown,places:Place[]):Set<string>;
export function townShot(shots:any[],i:number,sceneOf:Map<string,any>,town:any,cast?:any[],models?:any[]):any;
