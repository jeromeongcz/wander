import type {ExternalAssetType,ExternalPromptAttachment,ExternalPromptWarning} from './types.ts';

export type ExternalValidationInput={assetType:ExternalAssetType;positive:string;negative?:string;attachments?:ExternalPromptAttachment[];durationSeconds?:number;requiredDurationSeconds?:number};
const add=(warnings:ExternalPromptWarning[],code:string,message:string,action:string,level:'blocking'|'review'|'info'='review')=>{
  if(!warnings.some(warning=>warning.code===code))warnings.push({code,level,message,action});
};
const has=(value:string,pattern:RegExp)=>pattern.test(value);

/** Lightweight conflict checks. Findings describe the source text; validation never rewrites it. */
export function validateExternalPrompt(input:ExternalValidationInput):ExternalPromptWarning[]{
  const warnings:ExternalPromptWarning[]=[],positive=input.positive,negative=input.negative??'';
  const ageMatches=(positive.match(/\b(?:early|mid|late)\s+\d{1,2}s?|\b(?:young|youthful|elderly|older|aged)\b/gi)??[]).map(v=>v.toLowerCase());
  if(new Set(ageMatches).size>1)add(warnings,'conflicting-age','The prompt contains more than one age or age-state description.','Choose one state or edit the source appearance details.');
  const hairMatches=(positive.match(/\b(?:black|white|gray|grey|brown|blond|blonde|red|auburn|ginger|silver) hair\b/gi)??[]).map(v=>v.toLowerCase());
  if(new Set(hairMatches).size>1)add(warnings,'conflicting-hair','The prompt describes multiple hair colors.','Resolve the character appearance state in the approved source.');
  if(has(positive,/\bfull[- ]body\b/i)&&has(positive,/\bclose[- ]up\b/i))add(warnings,'conflicting-framing','The prompt asks for full-body and close-up framing at the same time.','Choose the intended framing for this asset.');
  if(has(positive,/\bphotorealistic\b/i)&&has(positive,/\b(?:flat cartoon|cartoon style|flat illustration)\b/i))add(warnings,'conflicting-style','The prompt combines photographic and flat-cartoon rendering directions.','Review the selected rendering style and approved project direction.');
  if(has(positive,/\bplain neutral studio\b/i)&&has(positive,/\b(?:inside|within|inside the|guest room|detailed room)\b/i))add(warnings,'conflicting-environment','The prompt combines an isolated studio background with a detailed room setting.','Keep the room for scene artwork or remove the studio background direction.');
  const requiresText=has(positive,/\b(?:readable text|visible text|exact wording|lettering)\b/i);
  if(requiresText&&has(negative,/\b(?:no text|unwanted text|text|letters|typography)\b/i))add(warnings,'text-instruction-conflict','Required visible text conflicts with a negative text exclusion.','Review the authored text and negative instructions.');
  if(['character-reference','face-reference'].includes(input.assetType)&&!has(positive,/\b(?:identity|facial|face|character|features)\b/i))add(warnings,'missing-character-identity','The character prompt has no clear identity instruction.','Add approved character identity details.');
  if(input.assetType==='object-reference'&&has(positive,/\bexpressive face\b/i))add(warnings,'irrelevant-face-guidance','An isolated object prompt contains people-specific face guidance.','Remove unrelated face guidance from the object source.','info');
  if(input.assetType==='video'&&!has(positive,/\b(?:move|moves|moving|movement|walk|run|reach|turn|lift|pan|tilt|zoom|dolly|track(?:ing)?|shake|focus pull|hold the approved composition|stillness)\b/i))add(warnings,'missing-video-movement','The video prompt does not contain an explicit movement or stillness direction.','Add movement to the approved plan or mark this as an intentional still.');
  const refersToAttachment=has(positive,/\b(?:attached reference|reference image|reference \d+|supplied (?:opening|ending) frame|attached image)\b/i);
  if(refersToAttachment&&!(input.attachments?.length))add(warnings,'missing-attachment','The prompt refers to an image attachment that is not available in its manifest.','Remove the attachment instruction or select the available approved image.');
  if(input.requiredDurationSeconds!==undefined&&input.durationSeconds!==undefined&&Math.abs(input.requiredDurationSeconds-input.durationSeconds)>0.011)
    add(warnings,'invalid-video-duration','The prompt duration differs from the selected upload coverage duration.','Reload the approved schedule and copy the prompt again.','blocking');
  return warnings;
}
