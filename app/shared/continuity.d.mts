export function endOfShot(stage?:any):{held:Set<string>;down:Set<string>;at:Map<string,number>;depth:Map<string,number>};
export function continuityProblems(shots:{id:string;sceneId:string;stage?:unknown}[],name?:(id:string)=>string):{shotId:string;text:string;blocking?:boolean}[];
