import type {ExternalAppearanceState} from './external-prompts/appearance.ts';

const clean=(value:string)=>value.replace(/\s+/g,' ').trim();
const clauseSplit=(value:string)=>value.split(/(?<=[.!?;])\s+|\s+\|\s+/).map(clean).filter(Boolean);
const age=/\b(?:(?:early|mid|late)[ -]?\d{1,2}s?|\d{1,2}[- ]year[- ]old|young|youthful|elderly|older|aged|senior|elder|mature|middle[- ]aged|adult|adolescent|teenage|teen|childlike|child|infant|toddler)\b/gi;
const hair=/\b(?:(?:black|white|gray|grey|brown|blond|blonde|red|auburn|ginger|silver)\s+)?(?:(?:short|long|shoulder[- ]length|waist[- ]length|thinning|thick|fine|curly|straight|wavy|tied|combed|cropped)\s+)*hair\b/gi;
const agePresent=(value:string)=>age.test(value)&&(age.lastIndex=0,true);
const hairPresent=(value:string)=>hair.test(value)&&(hair.lastIndex=0,true);
const scrub=(value:string,pattern:RegExp)=>clean(value.replace(pattern,' ').replace(/\s+(?:and|with|but|who|whose)\s*$/i,'').replace(/\b(?:and|with|but|who|whose)\s+(?=[,.;])/gi,'').replace(/\s+([,.;!?])/g,'$1'));
const omitEmptyClauses=(value:string)=>clauseSplit(value).map(clause=>clause.replace(/\s+(?:and|with|but)\s*$/i,'').replace(/^\s*(?:and|with|but)\s+/i,'')).filter(Boolean).join('; ');

export type ResolvedAppearanceState={fields:Record<string,string>;description:string;stateText?:ExternalAppearanceState;replacedFields:string[]};

/** Applies only explicit state facts, removing corresponding inherited facts while preserving stable identity details. */
export function resolveAppearanceState(fields:Record<string,string>,description:string,state?:ExternalAppearanceState):ResolvedAppearanceState{
  if(!state)return {fields:{...fields},description,stateText:undefined,replacedFields:[]};
  const appearance=clean(state.appearance??''),clothing=clean(state.clothing??''),replaceAge=agePresent(appearance),replaceHair=hairPresent(appearance),replaceClothing=state.clothing!==undefined;
  const replacedFields:string[]=[],resolved:Record<string,string>={};
  for(const [key,value] of Object.entries(fields)){
    const lower=key.toLowerCase();
    if(replaceClothing&&lower==='clothing'){replacedFields.push(key);continue;}
    if(replaceAge&&lower==='age'){replacedFields.push(key);continue;}
    if(replaceHair&&lower==='hair'){replacedFields.push(key);continue;}
    let next=value;
    if(replaceAge&&/facial characteristics|physical appearance|anatomy and proportions|appearance restrictions/i.test(key))next=omitEmptyClauses(clauseSplit(next).map(clause=>scrub(clause,age)).filter(Boolean).join('; '));
    if(replaceHair&&/facial characteristics|physical appearance|anatomy and proportions|appearance restrictions/i.test(key))next=omitEmptyClauses(clauseSplit(next).map(clause=>scrub(clause,hair)).filter(Boolean).join('; '));
    if(next!==value)replacedFields.push(key);
    if(next)resolved[key]=next;
  }
  let resolvedDescription=description;
  if(replaceAge)resolvedDescription=omitEmptyClauses(clauseSplit(resolvedDescription).map(clause=>scrub(clause,age)).filter(Boolean).join('; '));
  if(replaceHair)resolvedDescription=omitEmptyClauses(clauseSplit(resolvedDescription).map(clause=>scrub(clause,hair)).filter(Boolean).join('; '));
  if(state.appearance!==undefined)replacedFields.push('description appearance');
  return {fields:resolved,description:resolvedDescription,stateText:state,replacedFields:[...new Set(replacedFields)]};
}
