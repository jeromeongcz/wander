import type {ExternalPromptWarning} from './types.ts';

/** Existing per-shot override, consumed read-only. This mirrors the current resolver's state inputs. */
export type ExternalAppearanceState={identityId:string;appearance?:string;clothing?:string;pose?:string;placement?:string;expression?:string;action?:string;facing?:string;depth?:string;target?:string;changes?:boolean};

const stateText=(value:string)=>value.replace(/^\s*\d+(?:\.\d+)?\s*s?\s*[-:—]\s*/,'');
/** Expose only explicit overrides attached to existing full-frame state occurrences. */
export function externalAppearanceStateOptions(draft:any,identityId:string){
  const options:((ExternalAppearanceState&{sequenceId:string;stateId:string;state:string})[])=[];
  for(const scene of draft?.scenes??[])for(const shot of scene.production?.shots??[])for(const sequence of shot.sequences??[]){
    if(!sequence.fullFrame||sequence.method!=='frames')continue;
    const poses=sequence.poses??[];
    for(let index=0;index<poses.length;index++){
      const stateId=sequence.visualStateIds?.[index]??`state-${index+1}`;
      const state=stateText(String(poses[index]));
      const direction=sequence.stateDirections?.find((item:any)=>item.stateId===stateId)
        ??(poses.filter((pose:string)=>stateText(pose)===state).length===1?sequence.stateDirections?.find((item:any)=>!item.stateId&&item.state===state):null);
      const override=direction?.subjectStates?.find((item:ExternalAppearanceState)=>item.identityId===identityId);
      if(override)options.push({...override,sequenceId:sequence.id,stateId,state});
    }
  }
  return options;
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

export function appearanceConflictWarnings(fields:Record<string,string>,description:string):ExternalPromptWarning[]{
  const text=[...Object.entries(fields).map(([key,value])=>key+': '+value),description].join(' ');
  const warnings:ExternalPromptWarning[]=[];
  const ages=[...new Set((text.match(/\b(?:early|mid|late)\s+\d{1,2}s?|\b(?:young|youthful|elderly|older|aged)\b/gi)??[]).map(x=>x.toLowerCase()))];
  const hairs=[...new Set((text.match(/\b(?:black|white|gray|grey|brown|blond|blonde|red|auburn|ginger|silver) hair\b/gi)??[]).map(x=>x.toLowerCase()))];
  if(ages.length>1)warnings.push({code:'ambiguous-appearance-state',level:'review',message:'The approved character details describe multiple age states, and this reference has no selected appearance state.',action:'Choose an existing per-shot appearance state or edit the approved reference details.'});
  if(hairs.length>1)warnings.push({code:'ambiguous-hair-state',level:'review',message:'The approved character details describe multiple hair colors, and this reference has no selected appearance state.',action:'Choose an existing per-shot appearance state or edit the approved reference details.'});
  return warnings;
}
