import type {ExternalPromptWarning} from './types.ts';

/** Existing per-shot override, consumed read-only. This mirrors the current resolver's state inputs. */
export type ExternalAppearanceState={identityId:string;appearance?:string;clothing?:string;pose?:string;placement?:string;expression?:string;action?:string;facing?:string;depth?:string;target?:string;changes?:boolean};

const stateText=(value:string)=>value.replace(/^\s*\d+(?:\.\d+)?\s*s?\s*[-:—]\s*/,'');
const normalizedStateText=(value:string)=>value.toLocaleLowerCase().replace(/\bgrey\b/g,'gray').replace(/\bblonde\b/g,'blond').replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
const appearanceFields=new Set(['age','physical appearance','anatomy and proportions','facial characteristics','hair','appearance restrictions']);
const clothingFields=new Set(['clothing','accessories']);
function conciseStateLabel(appearance:string,clothing:string){
  const full=[appearance,clothing].filter(Boolean).join(' · ').replace(/\s+/g,' ').trim();
  if(full.length<=60)return full;
  const primary=appearance||clothing;
  if(primary.length<=60)return primary;
  const shortened=primary.slice(0,59).replace(/\s+\S*$/,'').trim();
  return (shortened||primary.slice(0,59).trim())+'…';
}
/** Expose only explicit overrides attached to existing full-frame state occurrences. */
export function externalAppearanceStateOptions(draft:any,identityId:string,identityFields:Record<string,string>={},identityDescription=''){
  const options:((ExternalAppearanceState&{sequenceId:string;stateId:string;state:string})[])=[];
  const baseAppearance=normalizedStateText([...Object.entries(identityFields).filter(([key])=>appearanceFields.has(key.toLowerCase())).map(([,value])=>value),identityDescription].join(' '));
  const baseClothing=normalizedStateText(Object.entries(identityFields).filter(([key])=>clothingFields.has(key.toLowerCase())).map(([,value])=>value).join(' '));
  const seen=new Set<string>();
  let onlyStateMatchesBase=false;
  for(const scene of draft?.scenes??[])for(const shot of scene.production?.shots??[])for(const sequence of shot.sequences??[]){
    if(!sequence.fullFrame||sequence.method!=='frames')continue;
    const poses=sequence.poses??[];
    for(let index=0;index<poses.length;index++){
      const stateId=sequence.visualStateIds?.[index]??`state-${index+1}`;
      const state=stateText(String(poses[index]));
      const direction=sequence.stateDirections?.find((item:any)=>item.stateId===stateId)
        ??(poses.filter((pose:string)=>stateText(pose)===state).length===1?sequence.stateDirections?.find((item:any)=>!item.stateId&&item.state===state):null);
      const override=direction?.subjectStates?.find((item:ExternalAppearanceState)=>item.identityId===identityId);
      if(!override)continue;
      const appearance=String(override.appearance??'').trim(),clothing=String(override.clothing??'').trim();
      if(!appearance&&!clothing)continue;
      const normalizedAppearance=normalizedStateText(appearance),normalizedClothing=normalizedStateText(clothing);
      const repeatsBaseAppearance=!normalizedAppearance||baseAppearance.includes(normalizedAppearance);
      const repeatsBaseClothing=!normalizedClothing||baseClothing.includes(normalizedClothing);
      const key=[normalizedAppearance,normalizedClothing].join('|');
      if(seen.has(key))continue;
      seen.add(key);
      onlyStateMatchesBase=repeatsBaseAppearance&&repeatsBaseClothing;
      options.push({...override,sequenceId:sequence.id,stateId,state:conciseStateLabel(appearance,clothing)});
    }
  }
  return options.length===1&&onlyStateMatchesBase?[]:options;
}

export function selectExternalAppearanceState(options:ReturnType<typeof externalAppearanceStateOptions>,sequenceId:string,stateId:string){
  return options.find(option=>option.sequenceId===sequenceId&&option.stateId===stateId)??null;
}

const mutableAppearance=new Set(['age','physical appearance','anatomy and proportions','facial characteristics','hair','appearance restrictions']);
const mutableClothing=new Set(['clothing','accessories']);

/** Resolve only explicit existing state fields; no appearance is inferred or persisted. */
export function resolveExternalAppearance(fields:Record<string,string>,description:string,state?:ExternalAppearanceState){
  const kept:Record<string,string>={};
  for(const [key,value] of Object.entries(fields)){
    const normalized=key.toLowerCase();
    if(state?.appearance!==undefined&&mutableAppearance.has(normalized))continue;
    if(state?.clothing!==undefined&&mutableClothing.has(normalized))continue;
    kept[key]=value;
  }
  return {fields:kept,description:state?.appearance!==undefined?'':description,stateText:state};
}

function ageCategory(value:string){
  const decade=value.match(/\b(?:early|mid|late)[ -]?(\d{1,2})s\b/i);
  if(decade){const start=Number(decade[1]);return [start<13?'child':start<20?'teen':start<40?'adult':start<60?'middle-aged':'senior'];}
  const years=value.match(/\b(\d{1,2})[- ]year[- ]old\b/i);
  if(years){const age=Number(years[1]);return [age<13?'child':age<20?'teen':age<40?'adult':age<60?'middle-aged':'senior'];}
  const categories:string[]=[];
  if(/\b(?:child|childlike|infant|toddler)\b/i.test(value))categories.push('child');
  if(/\b(?:teen|teenage|adolescent)\b/i.test(value))categories.push('teen');
  if(/\b(?:young|youthful|adult)\b/i.test(value))categories.push('adult');
  if(/\b(?:middle[- ]aged|mature)\b/i.test(value))categories.push('middle-aged');
  if(/\b(?:elderly|older|aged|senior|elder)\b/i.test(value))categories.push('senior');
  return categories;
}
const ageCategories=(value:string)=>[...new Set(ageCategory(value))];
const hairColor=(value:string)=>value.toLowerCase().replace(/\bgrey\b/g,'gray').replace(/\bblonde\b/g,'blond');
export function conflictingAppearanceFields(text:string){
  const ages:string[]=[];
  for(const match of text.matchAll(/\b(?:(?:early|mid|late)[ -]?\d{1,2}s?|\d{1,2}[- ]year[- ]old|young|youthful|elderly|older|aged|senior|elder|mature|middle[- ]aged|adult|adolescent|teenage|teen|childlike|child|infant|toddler)\b/gi))
    ages.push(...ageCategories(match[0]));
  const hair=(text.match(/\b(?:black|white|gray|grey|brown|blond|blonde|red|auburn|ginger|silver) hair\b/gi)??[]).map(value=>hairColor(value.replace(/\s+hair$/i,'')));
  return {age: new Set(ages).size>1, hair:new Set(hair).size>1};
}
export function appearanceConflictWarnings(fields:Record<string,string>,description:string):ExternalPromptWarning[]{
  const text=[...Object.entries(fields).map(([key,value])=>key+': '+value),description].join(' ');
  const conflicts=conflictingAppearanceFields(text),warnings:ExternalPromptWarning[]=[];
  if(conflicts.age)warnings.push({code:'ambiguous-appearance-state',level:'review',message:'The approved character details describe incompatible age states, and this reference has no selected appearance state.',action:'Choose an existing per-shot appearance state or edit the approved reference details.'});
  if(conflicts.hair)warnings.push({code:'ambiguous-hair-state',level:'review',message:'The approved character details describe incompatible hair colors, and this reference has no selected appearance state.',action:'Choose an existing per-shot appearance state or edit the approved reference details.'});
  return warnings;
}
