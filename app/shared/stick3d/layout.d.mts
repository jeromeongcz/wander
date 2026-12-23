export const WORLD_SCALE:number;
export const coverage3d:Record<string,string>;
export type Layout3d={scale:number;streetZ:number;seconds:number;camera:{position:number[];target:number[];fov:number};actors:{id:string;x:number;depth:number;z:number}[];actions:{subject:string;start:number;duration:number;targetDepth?:number;[key:string]:unknown}[];props:object[];objects:object[];warnings:string[]};
export function viewCamera(view?:{angle?:number;height?:number;distance?:number;fov?:number}):{position:number[];target:number[];fov:number};
export function layout3d(stage:object,options?:{seconds?:number}):Layout3d;
export function depthAt(layout:Layout3d,id:string,t:number):number;
