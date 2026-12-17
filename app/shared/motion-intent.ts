export const motionTypes=['walk','run','stair-descent','climb','turn','reach','speak','react','blink','idle','lift','interact','environment-motion','other'] as const;
export type MotionType=typeof motionTypes[number];
export type MotionPlanningHints={category?:string;pattern?:string;complexity?:'simple'|'moderate'|'complex';continuous?:boolean;storyCritical?:boolean};
export type MotionIntent={
  planning?:MotionPlanningHints;
  /** Open-ended creative direction; executable actions retain their own verified method taxonomy. */
  id:string; subjectId:string; type:string; visible:string; start:number; end:number;
  evidence:string; importance:'required'|'optional'; actionIds:string[]; sequenceIds?:string[];
  coverage:'covered'|'unresolved'; reason:string;
  /** Optional text-only physical progression inside the movement. It is never a picture. */
  steps?:MotionStep[];
};
export type MotionStep={at:number;visible:string};
/** The steps of movements overlapping a video interval, at their absolute shot times (like the frame states). The video compiler measures them from the interval's start. Text only: no picture is required for these. */
export function motionStepStates(intents:readonly {start:number;end:number;type?:string;visible?:string;steps?:readonly MotionStep[]}[],startSeconds:number,endSeconds:number){
 return intents.filter(intent=>intent.start<endSeconds&&intent.end>startSeconds&&typeof intent.visible==='string'&&intent.visible.trim()).flatMap(intent=>(intent.steps??[])
  .filter(step=>step.at>=startSeconds-1e-6&&step.at<endSeconds-1e-6)
  // A short label from the movement type: the full movement description is already listed once in the prompt.
  .map(step=>({at:step.at,text:(intent.type?.trim()||'movement')+': '+step.visible.trim()})));
}
