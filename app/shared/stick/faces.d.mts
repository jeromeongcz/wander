export type FaceBox={id:string;cx:number;cy:number;rx:number;ry:number};
export function faceBox(face:{id:string;x:number;y:number;size:number},view:{x:number;y:number;zoom:number},w:number,h:number):FaceBox;
export function facesOnScreen(stick:object,seconds:number,time:number,w:number,h:number,camera?:object|null):FaceBox[];
