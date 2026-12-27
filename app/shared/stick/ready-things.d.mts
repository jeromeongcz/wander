type Shape={type:string;color:string;points:number[];width:number;glow:boolean};
type Seen={shapes:Shape[];parts?:{shapes:Shape[];pivot:number[];spin:string;before?:number}[];seats?:number[][];ride?:{feet:number[];hands?:number[];toward?:boolean;before?:number}[]};
export type ReadyThing=Seen&{name:string;words:RegExp;size:string;category:string;sides?:{left?:Seen;front?:Seen;back?:Seen}};
export const readyThings:ReadyThing[];
