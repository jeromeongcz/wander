export type Insert={preset:string;presentation:'overlay'|'fullFrame';purpose:string;start:number;duration:number;[key:string]:unknown};
export function drawInserts(ctx:CanvasRenderingContext2D,w:number,h:number,inserts:Insert[]|undefined,time:number,renderModel?:(id:string,w:number,h:number,bg:string)=>HTMLCanvasElement|null):void;
