export type Problem={kind:string;id:string;action?:string;name?:string;waiting?:number;/** Whose face is hidden, and whether they speak then. */other?:string;speaks?:boolean;kept?:boolean};
export const thingActions:string[];
export function ofPlace(id:unknown):boolean;
export function sayProblems(problems:Problem[],name?:(id:string)=>string):string[];
