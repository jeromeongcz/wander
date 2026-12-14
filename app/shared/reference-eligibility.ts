/** One answer to "what may be generated for this reference", for the server's targets and the screen's counts alike. */
export type ReferenceStage='missing'|'failed'|'review'|'approved'|'outdated';

/** Missing means no usable picture: nothing yet, or only attempts that failed. A usable draft or a current approval is not missing. */
export const needsGeneration=(stage:string|undefined)=>stage===undefined||stage==='missing'||stage==='failed';
