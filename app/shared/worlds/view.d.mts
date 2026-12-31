export declare function openWorld(element:HTMLElement,world:unknown,options?:{designs?:Record<string,unknown>;tick?:(t:number,camera:unknown,controls:unknown)=>void}):{spots:Record<string,unknown>;go(name:string,seconds?:number):void;flyIn():void;circle():void;still():void;dispose():void};
export function worldPicture(world:unknown,designs?:unknown):string;
