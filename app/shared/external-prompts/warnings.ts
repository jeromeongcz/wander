export type ExternalWarningLike={code?:string;level:string;message:string;action?:string};

const levelRank={info:0,review:1,blocking:2} as const;
function topic(code:string|undefined,message:string){
  const value=((code??'')+' '+message).toLocaleLowerCase();
  if(/age/.test(value))return 'appearance-age';
  if(/hair/.test(value))return 'appearance-hair';
  if(/framing/.test(value))return 'prompt-framing';
  if(/(?:conflicting-style|style-exclusion-conflict)/.test(value))return 'prompt-style';
  if(/duration/.test(value))return 'video-duration';
  if(/character-(?:identity|details)|missing identity/.test(value))return 'character-identity';
  if(/occupan|people|figure/.test(value))return 'occupancy';
  if(/visib|conceal/.test(value))return 'visibility';
  if(/attachment|reference image/.test(value))return 'attachment';
  if(/movement|stillness|motion/.test(value))return 'movement';
  return '';
}

/** Keep one actionable finding for the same underlying prompt issue. */
export function dedupeExternalWarnings<T extends ExternalWarningLike>(warnings:T[]):T[]{
  const result:T[]=[],byKey=new Map<string,number>();
  for(const warning of warnings){
    const semantic=topic(warning.code,warning.message);
    const normalized=(warning.message+' '+(warning.action??'')).toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
    const key=semantic||warning.code||normalized;
    const existingIndex=byKey.get(key);
    if(existingIndex===undefined){byKey.set(key,result.length);result.push(warning);continue;}
    const current=result[existingIndex]!;
    if((levelRank[warning.level as keyof typeof levelRank]??0)>(levelRank[current.level as keyof typeof levelRank]??0))
      result[existingIndex]={...current,...warning,action:warning.action||current.action};
    else if(!current.action&&warning.action)result[existingIndex]={...current,action:warning.action};
  }
  return result;
}

export function isRevalidatedPromptWarning(warning:ExternalWarningLike){
  return /^(?:conflicting|ambiguous|edited-|invalid-video-duration|occupancy-exclusion|style-exclusion|framing-exclusion|visibility-exclusion|text-instruction|missing-video|missing-character-identity|missing-attachment)/.test(warning.code??'');
}
