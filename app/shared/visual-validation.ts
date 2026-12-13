import {conflictingAppearanceFields} from './external-prompts/appearance.ts';
import {resolveReferenceNegative} from './reference-negative.ts';

export type VisualFindingSeverity='blocking'|'review'|'information';
export type VisualFinding={code:string;severity:VisualFindingSeverity;subjectId:string;field?:string;message:string;action:string};
export type ReferenceVisualValidationInput={kind:string;subjectId:string;name:string;description:string;fields:Record<string,string>;style:string;positive:string;negative:string;appearanceResolved?:boolean;visibleText:boolean};
const has=(value:string,re:RegExp)=>re.test(value);
/** Subject-scoped, conservative validation for a single reference request. It reports findings without rewriting prompts. */
export function validateReferenceVisual(input:ReferenceVisualValidationInput):VisualFinding[]{
 const findings:VisualFinding[]=[],add=(code:string,field:string|undefined,message:string,action:string,severity:VisualFindingSeverity='review')=>{
  if(!findings.some(x=>x.code===code&&x.subjectId===input.subjectId&&x.field===field))findings.push({code,severity,subjectId:input.subjectId,...(field?{field}:{}),message,action});
 };
 const appearance=conflictingAppearanceFields([input.description,...Object.entries(input.fields).map(([k,v])=>k+': '+v)].join(' '));
 if(!input.appearanceResolved&&input.kind==='character'&&appearance.age)add('conflicting-age','Age','This character source contains incompatible age descriptions.','Resolve the approved appearance state or select an explicit state.');
 if(!input.appearanceResolved&&input.kind==='character'&&appearance.hair)add('conflicting-hair','Hair','This character source contains incompatible hair colors.','Resolve the approved appearance state or select an explicit state.');
 if(input.kind==='background'){
  const occupancySource=[input.description,...Object.entries(input.fields).map(([k,v])=>k+': '+v)].join(' ');
  const empty=/\b(?:no (?:people|occupants|characters|figures)|unoccupied|vacant|empty (?:environment|location|room|space))\b/i.test(occupancySource);
  const populated=/\b(?:people|characters|figures|occupants|villagers|guests|staff|children|crowd)\b/i.test(occupancySource.replace(/\bno (?:people|occupants|characters|figures)\b/ig,''));
  if(empty&&populated)add('conflicting-occupancy','Occupancy','The environment source both excludes and requires occupants.','Resolve occupancy and visibility in the approved environment state.');
 }
 const visibility=input.fields['Visibility']??'';
 if(has(visibility,/\b(?:concealed|hidden|covered|not visible)\b/i)&&has(visibility,/\b(?:fully visible|clearly visible|uncovered|in plain view)\b/i))add('conflicting-visibility','Visibility','This subject is described as both concealed and visible.','Resolve the approved visibility state.');
 if(has(input.positive,/\bfull[- ]body\b/i)&&has(input.positive,/\bclose[- ]up\b/i))add('conflicting-framing','Composition','The prompt requests both full-body and close-up framing.','Choose the intended reference framing.');
 if(has(input.positive,/\b(?:photorealistic|photographic rendering)\b/i)&&has(input.positive,/\b(?:flat cartoon|cartoon style|flat illustration)\b/i))add('conflicting-style','Rendering style','The prompt combines incompatible photographic and illustrative directions.','Review the approved rendering style and direction.');
 const negative=resolveReferenceNegative({kind:input.kind,name:input.name,description:input.description,fields:input.fields,style:input.style,visibleText:input.visibleText,manual:input.negative});
 for(const [index,message] of negative.warnings.entries())add('negative-conflict-'+index,'Negative prompt',message,'Review the manual exclusion against approved visual requirements.');
 return findings;
}
/** Validate identities independently so unrelated ages, hair colors, visibility and conditions do not conflict. */
export function validateVisualSubjects(subjects:ReferenceVisualValidationInput[]):VisualFinding[]{
 return subjects.flatMap(subject=>validateReferenceVisual(subject));
}
