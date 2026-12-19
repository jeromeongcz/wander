export function creativeApprovalReasons(input: {
  unavailable:boolean; stale:boolean; configDirty:boolean; draftDirty:boolean;
  hasSavedDraft:boolean; blocked:boolean; stagePending:boolean; speechOverflow:boolean;
  needsSources:boolean; sourcesConfirmed:boolean;
}):string[] {
  const reasons:string[]=[];
  if(input.unavailable)reasons.push('Wait for the current operation or reconnect to WanderHub.');
  if(input.stale)reasons.push('Load the latest saved version before approving.');
  if(input.configDirty||input.draftDirty)reasons.push('Save your pending edits before approving.');
  if(!input.hasSavedDraft)reasons.push('Save a creative draft first.');
  if(input.stagePending)reasons.push('Approve the script before approving the creative plan.');
  if(input.blocked)reasons.push('Resolve the blocking issues in Production readiness.');
  if(input.speechOverflow)reasons.push('Correct speech timing before approving.');
  if(input.needsSources&&!input.sourcesConfirmed)reasons.push('Confirm the cited sources support the factual claims.');
  return reasons;
}
