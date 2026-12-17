/** User assessment, never an inference from image generation or technical readiness. */
export const visualReviewCriteria=[
 {id:'composition',label:'Correct complete-shot composition',optional:false},
 {id:'state',label:'Current visual state is recognizable',optional:false},
 {id:'identity',label:'Character identity, clothing and proportions',optional:true},
 {id:'environment',label:'Environment, objects and lighting continuity',optional:true},
 {id:'framing',label:'Camera framing and subject placement',optional:false},
 {id:'progression',label:'Meaningful action progression versus preceding state',optional:true},
 {id:'reference',label:'No unwanted reference pose or background replication',optional:true},
 {id:'cropping',label:'No unintended cropping or missing required subjects',optional:false},
 {id:'text',label:'Required visible text or indicator is readable',optional:true},
 // Image quality (V3 Phase 6). Optional: older reviews stay valid, and a criterion that does not apply is not-applicable.
 {id:'style',label:'Rendering style matches the project',optional:true},
 {id:'face',label:'Facial clarity and expression where a face is shown',optional:true},
 {id:'anatomy',label:'Body anatomy and hands are correct',optional:true},
 {id:'object',label:'Required objects look and sit as planned',optional:true},
 {id:'count',label:'Number of characters matches this state',optional:true},
 // Motion quality (V3 Phase 6).
 {id:'action',label:'Each character does its assigned action',optional:true},
 {id:'preservation',label:'Stationary subjects stay where they were',optional:true},
 {id:'continuity',label:'Continuous with the preceding keyframe',optional:true},
 {id:'playback',label:'The change is readable at playback speed',optional:true},
] as const;
/** pass: checked and correct. issue: visibly wrong. not-applicable: nothing to check. unverified: could not be judged. */
export type VisualReviewChoice='pass'|'issue'|'not-applicable'|'unverified';
export type VisualReviewStatus='accepted'|'needs-correction'|'unverified';
export type VisualReview={basis:string;checks:Record<string,VisualReviewChoice>;notes:string;status:VisualReviewStatus;reviewedAt:number;override?:{reason:string;acknowledgedAt:number}};
const choices:readonly VisualReviewChoice[]=['pass','issue','not-applicable','unverified'];
export function validateVisualReview(value:unknown,requiredCriteria:readonly string[]=[]){
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Review every visual criterion.');
 const record=value as Record<string,unknown>;
 if(Object.keys(record).length!==visualReviewCriteria.length)throw new Error('Review every visual criterion.');
 const checks:Record<string,VisualReviewChoice>={};
 for(const criterion of visualReviewCriteria){
   const choice=record[criterion.id];
   if(!choices.includes(choice as VisualReviewChoice))throw new Error('Review '+criterion.label+'.');
   if(choice==='not-applicable'&&(!criterion.optional||requiredCriteria.includes(criterion.id)))throw new Error('Review '+criterion.label+'.');
   checks[criterion.id]=choice as VisualReviewChoice;
 }
 // A visible problem outranks everything; an unverified criterion keeps the picture from being accepted.
 const status:VisualReviewStatus=Object.values(checks).includes('issue')?'needs-correction':Object.values(checks).includes('unverified')?'unverified':'accepted';
 return {checks,status};
}
const suggestionFor:Record<string,string>={
 face:'Improve facial detail in the face region.',
 identity:'Correct facial identity, clothing and proportions to match the approved character.',
 anatomy:'Correct the body pose and anatomy, including hands.',
 count:'Correct the number of characters to match this state.',
 framing:'Correct character position and framing to match this state.',
 action:'Increase movement visibility: show each character’s assigned action clearly. Walking characters should show stride and feet changing position.',
 progression:'Increase movement visibility compared with the preceding state. Match the planned direction of movement, and show enough displacement to read it.',
 object:'Correct the object appearance and interaction so the object is in its state for this moment.',
 preservation:'Preserve stationary characters in their preceding positions. Surroundings and architecture should stay still unless the planned movement moves them.',
 continuity:'Improve continuity with the preceding keyframe.',
 environment:'Improve environment continuity with the preceding state.',
 style:'Match the project rendering style.',
 state:'Show the planned physical state clearly.',
 composition:'Correct the complete-shot composition.',
 reference:'Remove the unwanted reference pose or background.',
 cropping:'Keep required subjects inside the frame.',
 text:'Correct the required visible text.',
 playback:'Make the change larger so it reads at playback speed.',
};
/** Deterministic suggested corrections for each criterion marked as an issue, in criteria order. The user edits them before use. */
/** Added only when the project has an approved fictional rule. Without one, no world-physics text is offered. */
const worldRuleNote='Check that the approved world rule is followed: movement must go the way the rule says, for the subjects it affects only.';
export function correctionSuggestions(checks:Partial<Record<string,VisualReviewChoice>>,{worldRule=false}:{worldRule?:boolean}={}){
 return visualReviewCriteria.filter(c=>checks[c.id]==='issue').map(c=>({criterion:c.id,label:c.label,text:[suggestionFor[c.id]??'Correct '+c.label.toLowerCase()+'.',...(worldRule&&c.id==='playback'?[worldRuleNote]:[])].join(' ')}));
}
