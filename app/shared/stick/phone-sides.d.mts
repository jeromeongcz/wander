export const phoneSides:string[];
export function hasScreen(model:unknown):boolean;
export function isPhone(model:unknown):boolean;
export function callerOf(prop:{model:string;side?:string;holder?:string},actions?:{kind:string;subject:string;object?:string}[],object?:string):string|undefined;
export function onePhone<T>(model:T,n?:number):T;
export function phoneSide<T>(model:T,side:string|undefined):T;
