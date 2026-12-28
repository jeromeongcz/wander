export declare const effectKinds:string[];
export declare function effectFor(effect:string|undefined,designs?:{effects?:object[]}):{id:string;name:string;kind:string;color:string}|null;
export declare function effectNodes(design:object,t:number,view:{x:number;y:number;width:number;height:number;sky?:number;from?:{x:number;y:number;k:number}[]}):import('./render.ts').Node[];
