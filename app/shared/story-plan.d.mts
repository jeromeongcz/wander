export type StoryPlan={shape:string;question:string;people:{name:string;wants:string;hides:string;changes:string}[];secrets:{question:string;truth:string;asked:number;answered:number;clues:{scene:number;what:string}[]}[];scenes:{scene:number;happens:string;feeling:string;tension:number;silence:string;knowledge?:{person:string;learns:string;source:string}[]}[];problems?:string[];reader?:{scene:number;suspects:string;bored:string;concern?:string}[]};
export const storyShapes:string[];
export function planProblems(plan:StoryPlan,scenes?:number):string[];
export function readerConcerns(plan:StoryPlan):string[];
export function viewerImproved(before:{bored:string;concern?:string}[],after:{bored:string;concern?:string}[],scenes:number):boolean;
export function knowledgeLedger(plan:StoryPlan,characters?:{name:string;id:string}[]):{scene:number;viewer:{questions:string[];clues:{question:string;what:string;scene:number}[];answers:{question:string;truth:string}[];suspects:string|null};characters:{name:string;id:string|null;knows:{fact:string;source:string;scene:number}[]}[]}[];
export function screenplayRewriteProblems(before:Record<string,any>&{scenes:any[]},after:Record<string,any>&{scenes:any[]},plan:StoryPlan,affected?:number[]):string[];
