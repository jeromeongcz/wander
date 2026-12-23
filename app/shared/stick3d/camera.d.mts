export const ANGLE_LIMIT:number;
export const SET_HALF_WIDTH:number;
export function cameraAt(input:{stage:{view3d?:{angle?:number;height?:number;distance?:number;fov?:number};shot?:string;camera?:string;focus?:string};actors?:{id:string;x:number;z:number}[];t?:number;seconds?:number;aspect?:number;adjust?:{start:number;end:number;zoom:number;pan:number;tilt:number}}):{position:[number,number,number];target:[number,number,number];fov:number;warnings:string[]};
