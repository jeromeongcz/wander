export function paintNodes(ctx:CanvasRenderingContext2D,w:number,h:number,view:{x:number;y:number;zoom:number;background?:string},nodes:readonly object[],rich?:boolean,kept?:object,behind?:{light:(ctx:CanvasRenderingContext2D)=>void;apart?:boolean;key?:string}):void;
export function drawItems(ctx:CanvasRenderingContext2D,items:readonly unknown[]):void;
export function needsPaint(nodes:readonly object[]):boolean;
export function blend(c:string,d:string,k:number):string;
