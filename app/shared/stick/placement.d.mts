export function spread<A extends {x:number;scale?:number}>(actors:A[]):A[];
export function spaced<S extends {actors?:object[];actions?:object[]}>(stage:S):S;
