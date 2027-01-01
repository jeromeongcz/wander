export function resolveProps<P extends {model:string}>(props:P[],models?:unknown[]):{props:P[];models:unknown[];missing:string[]};
export function resolveInserts<T extends object>(inserts:readonly T[]|undefined,models?:readonly object[],props?:readonly object[]):T[];
