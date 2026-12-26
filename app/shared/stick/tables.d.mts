export type PlaceTable={kind:string;n:number};
export function tablesOf(environments?:readonly object[]):Map<string,PlaceTable>;
