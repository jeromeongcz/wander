export type StoryPlan={shape:string;question:string;people:{name:string;wants:string;hides:string;changes:string}[];secrets:{question:string;truth:string;asked:number;answered:number;clues:{scene:number;what:string}[]}[];scenes:{scene:number;happens:string;feeling:string;tension:number;silence:string}[];problems?:string[];reader?:{scene:number;suspects:string;bored:string}[]};
export const storyShapes:string[];
export function planProblems(plan:StoryPlan,scenes?:number):string[];
export function readerConcerns(plan:StoryPlan):string[];
export function viewerImproved(before:{bored:string}[],after:{bored:string}[],scenes:number):boolean;
