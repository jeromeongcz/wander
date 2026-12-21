export function spread<A extends {x:number;scale?:number}>(actors:A[],actions:{kind:string}[]):A[];
