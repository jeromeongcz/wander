export const TEXTURE_CAP:number;
export const stats:{figures:number};
export type FigureEntry={texture:import('three').Texture;dispose:()=>void;[key:string]:unknown};
export function figureEntry<T extends FigureEntry>(key:string,make:()=>T):T;
export function peekFigure(key:string):FigureEntry|undefined;
export function onRelease(fn:()=>void):()=>void;
export function cacheSizes():{textures:number};
export function releaseCaches():void;
export function figureKeys():string[];
