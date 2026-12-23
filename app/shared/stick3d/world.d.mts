import type {Node} from '../stick/render.ts';
import type {StickData} from '../stick/draw.ts';
export const CUT:{w:number;h:number;zoom:number;width:number;height:number;foot:number;centerY:number};
export const CROWD:{width:number;height:number;foot:number;centerY:number;depth:number};
export const FIGURE_FPS:number;
export type Picture={w:number;h:number;zoom:number;centerY:number;nodes:()=>Node[]};
export type Cutout3d={id:string;position:[number,number,number];width:number;height:number;foot:number;key:string;picture:Picture};
export function cutoutsFor(stick:StickData,seconds:number,time:number,h:number,options?:{figureFps?:number}):{layout:{camera:{position:number[];target:number[];fov:number};streetZ:number;warnings:string[]};cutouts:Cutout3d[]};
