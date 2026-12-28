export type Pick={saved:string;home?:string;change?:true;same?:string;paint?:Record<string,string>};
export declare const paintParts:string[];
export declare function cleanPaint(input:unknown):Record<string,string>;
export declare function picksOf(saved:unknown):{picks?:Record<string,Pick>};
export declare function placeStep(designs:object|undefined,id:string):'draw'|'view'|null;
