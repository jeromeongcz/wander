export function framedView<V extends {x:number;y:number;zoom:number}>(view:V,camera:{start:number;end:number;zoom:number;pan:number;tilt:number;shake:number}|null|undefined,time:number,w:number,h:number):V;
export function adjusted<C extends {zoom:number}|null|undefined>(stick:{stage:object;style:string},camera:C):C;
