import type {ExternalAssetType,ExternalPromptAttachment,ExternalPromptWarning} from './types.ts';

export type ExternalValidationInput={assetType:ExternalAssetType;positive:string;negative?:string;attachments?:ExternalPromptAttachment[];durationSeconds?:number;requiredDurationSeconds?:number};
const add=(warnings:ExternalPromptWarning[],code:string,message:string,action:string,level:'blocking'|'review'|'info'='review')=>{
  if(!warnings.some(warning=>warning.code===code))warnings.push({code,level,message,action});
};
const has=(value:string,pattern:RegExp)=>pattern.test(value);

/** Lightweight conflict checks. Findings describe the source text; validation never rewrites it. */
export function validateExternalPrompt(input:ExternalValidationInput):ExternalPromptWarning[]{
  const warnings:ExternalPromptWarning[]=[],positive=input.positive,negative=input.negative??'';
  if(!positive.trim())add(warnings,'empty-prompt','The prompt is empty.','Restore or enter prompt instructions before copying.','blocking');
  const ageMatches=(positive.match(/\b(?:early|mid|late)\s+\d{1,2}s?|\b(?:young|youthful|elderly|older|aged)\b/gi)??[]).map(v=>v.toLowerCase());
  if(new Set(ageMatches).size>1)add(warnings,'conflicting-age','The prompt contains more than one age or age-state description.','Choose one state or edit the source appearance details.');
  const hairMatches=(positive.match(/\b(?:black|white|gray|grey|brown|blond|blonde|red|auburn|ginger|silver) hair\b/gi)??[]).map(v=>v.toLowerCase());
  if(new Set(hairMatches).size>1)add(warnings,'conflicting-hair','The prompt describes multiple hair colors.','Resolve the character appearance state in the approved source.');
  if(has(positive,/\bfull[- ]body\b/i)&&has(positive,/\bclose[- ]up\b/i))add(warnings,'conflicting-framing','The prompt asks for full-body and close-up framing at the same time.','Choose the intended framing for this asset.');
  if(has(positive,/\b(?:photorealistic|photographic rendering)\b/i)&&has(positive,/\b(?:flat cartoon|cartoon style|flat illustration|illustrated forms)\b/i))add(warnings,'conflicting-style','The prompt combines photographic and illustrative rendering directions.','Review the selected rendering style and approved project direction.');
  if(has(positive,/\bplain neutral (?:studio|background)\b/i)&&has(positive,/\b(?:inside|within|guest room|detailed room|installed in)\b/i))add(warnings,'conflicting-environment','The prompt combines an isolated background with a detailed room or installed-scene setting.','Keep scene context in full-frame artwork or remove the isolation instruction.');
  if(has(positive,/\b(?:no people|empty environment|without people|unoccupied|vacant)\b/i)&&has(positive,/\b(?:people present|occupied|inhabited|with (?:the )?(?:guests|villagers|staff|occupants)|occupants visible|\d+ (?:guests|villagers|occupants|people) visible)\b/i))add(warnings,'conflicting-occupancy','The prompt both excludes people and requires occupants to be present.','Review approved environment occupancy and visibility.');
  if(has(positive,/\b(?:concealed|hidden from view|not visible|covered)\b/i)&&has(positive,/\b(?:fully visible|clearly visible|in plain view|uncovered)\b/i))add(warnings,'conflicting-visibility','The prompt both conceals and reveals the same visual state.','Resolve the approved object visibility state.');
  const requiresText=has(positive,/\b(?:readable text|visible text|exact wording|lettering)\b/i);
  if(requiresText&&has(negative,/\b(?:no text|unwanted text|text|letters|typography)\b/i))add(warnings,'text-instruction-conflict','Required visible text conflicts with a negative text exclusion.','Review the authored text and negative instructions.');
  if(has(positive,/\b(?:guests|villagers|staff|occupants|people|characters)\s+(?:are )?(?:clearly )?visible\b|\bshow (?:the )?(?:guests|villagers|staff|occupants|people|characters)\b/i)&&has(negative,/\b(?:people|characters|figures|occupants)\b/i))add(warnings,'occupancy-exclusion-conflict','The positive prompt requires visible occupants, while the exclusions remove them.','Align the approved occupancy and negative instructions.');
  if(has(positive,/\b(?:photorealistic|photographic|live-action photography)\b/i)&&has(negative,/\b(?:photographic rendering|photorealism|photorealistic)\b/i))add(warnings,'style-exclusion-conflict','The selected visual direction conflicts with a style exclusion.','Review the approved rendering style and exclusions.');
  if(has(positive,/\bfull[- ]body\b/i)&&has(negative,/\bfull[- ]body(?: framing)?\b/i))add(warnings,'framing-exclusion-conflict','The positive prompt requests a full-body view that the exclusions prohibit.','Align framing and exclusions.');
  if(has(positive,/\b(?:fully visible|clearly visible|in plain view)\b/i)&&has(negative,/\b(?:visible|in view)\b/i))add(warnings,'visibility-exclusion-conflict','The positive prompt requires visibility that the exclusions prohibit.','Resolve the approved visibility state and exclusions.');
  if(['character-reference','face-reference'].includes(input.assetType)&&!has(positive,/\b(?:identity|facial|face|character|features)\b/i))add(warnings,'missing-character-identity','The character prompt has no clear identity instruction.','Add approved character identity details.');
  if(input.assetType==='object-reference'&&has(positive,/\bexpressive face\b/i))add(warnings,'irrelevant-face-guidance','An isolated object prompt contains people-specific face guidance.','Remove unrelated face guidance from the object source.','info');
  if(input.assetType==='video'&&!has(positive,/\b(?:move|moves|moving|movement|walk|run|reach|turn|lift|pan|tilt|zoom|dolly|track(?:ing)?|shake|focus pull|hold the approved composition|stillness)\b/i))add(warnings,'missing-video-movement','The video prompt does not contain an explicit movement or stillness direction.','Add movement to the approved plan or mark this as an intentional still.');
  const refersToAttachment=has(positive,/\b(?:attached reference|reference image|reference \d+|supplied (?:opening|ending) frame|attached image)\b/i);
  if(refersToAttachment&&!(input.attachments?.length))add(warnings,'missing-attachment','The prompt refers to an image attachment that is not available in its manifest.','Remove the attachment instruction or select the available approved image.');
  if(input.requiredDurationSeconds!==undefined&&input.durationSeconds!==undefined&&Math.abs(input.requiredDurationSeconds-input.durationSeconds)>0.011)
    add(warnings,'invalid-video-duration','The prompt duration differs from the selected upload coverage duration.','Reload the approved schedule and copy the prompt again.','blocking');
  if(input.requiredDurationSeconds!==undefined){
    const authored=positive.match(/\bCreate one continuous\s+(\d+(?:\.\d+)?)\s+second(?:s)?\s+video\b/i);
    if(authored&&Math.abs(Number(authored[1])-input.requiredDurationSeconds)>0.011)add(warnings,'edited-video-duration-mismatch','The edited video prompt duration differs from the selected upload coverage duration.','Restore the compiled duration or edit the approved schedule before copying.','blocking');
  }
  return warnings;
}
