export type PlanNote={kind:'time'|'still'|'paper';text:string;title:string;sceneId?:string;shotId?:string;time?:string;insert?:object};
export function planNotes(shots:readonly {id:string;sceneId:string;sceneTitle:string;title:string;seconds:number;stage?:unknown}[],models?:readonly {id:string;name?:string}[]):PlanNote[];
