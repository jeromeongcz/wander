import type {PlaceView} from './views.mjs';
export declare function openingsOf(item:PlaceView['items'][number],front?:boolean):{from:number;bands:number;to:number;box:number[];line:number;warm:boolean}[];
export declare function atHour(view:PlaceView,time?:string,effect?:string,lit?:boolean):PlaceView;
