export type Insert={preset:string;presentation:'overlay'|'fullFrame';purpose:string;start:number;duration:number;[key:string]:unknown};
export function drawInserts(ctx:CanvasRenderingContext2D,w:number,h:number,inserts:Insert[]|undefined,time:number,renderModel?:(id:string,w:number,h:number,bg:string)=>HTMLCanvasElement|null):void;
export function validateInserts(raw:unknown,options:{seconds:number;title?:string;modelIds?:string[]}):Insert[]|undefined;
export function fitInserts(raw:unknown,options:{seconds:number;title?:string;modelIds?:string[];notes?:string[]}):Insert[]|null|undefined;
export function readability(o:Insert,w:number,h:number):{problems:string[];warnings:string[];minTextPx:number};
export function placement(o:Insert,w:number,h:number,wide?:boolean):{x:number;y:number;s:number;cw:number;ch:number};
export function phase(o:{start:number;duration:number},t:number):number;
export function readingSeconds(o:Insert):number;
