import {requiresVisibleText} from '../reference-prompt.ts';
import {compileExternalPrompt} from './index.ts';
import type {ExternalAssetType,ExternalPromptResult,ExternalPromptSection,ExternalPromptWarning} from './types.ts';
import {appearanceConflictWarnings,resolveExternalAppearance,type ExternalAppearanceState} from './appearance.ts';
import {resolveReferenceVisualContext} from '../visual-context.ts';

export type ExternalReferenceImageInput={
  assetType:'character-reference'|'face-reference'|'environment-reference'|'object-reference';
  name:string;
  description?:string;
  fields?:Record<string,string>;
  renderingStyle:string;
  approvedStyleDirection?:string;
  aspectRatio?:string|null;
  /** An existing, explicitly selected per-shot state. It is never stored by this compiler. */
  appearanceState?:ExternalAppearanceState;
  promptOverride?:string|null;
  negativeOverride?:string|null;
};

const genericPlaceholder=/^(?:authored|approved|specified)\s+(?:occupants|occupancy|people|figures|visibility|architecture|lighting|atmosphere|composition|style|details)$/i;
const detail=(fields:Record<string,string>,keys:string[])=>keys.map(key=>fields[key]?.trim()).filter((value):value is string=>!!value&&!genericPlaceholder.test(value)).join('; ');
const rawDetail=(fields:Record<string,string>,keys:string[])=>keys.map(key=>fields[key]?.trim()).filter(Boolean).join('; ');
const entries=(fields:Record<string,string>,skip:Set<string>)=>Object.entries(fields).filter(([key,value])=>!skip.has(key.toLowerCase())&&value.trim()&&!genericPlaceholder.test(value.trim())).map(([key,value])=>`${key}: ${value.trim()}`).join('; ');
const section=(heading:string,text:string):ExternalPromptSection=>({heading,text});

const scenePlacement=/\b(?:installed|situated|located|placed|positioned)\s+(?:in|inside|within|on|at|beside|near)\b|\b(?:inside|within|in)\s+(?:the|a|an)\s+(?:guest room|bedroom|living room|room|house|building|hall|temple|inn|kitchen|corridor)\b/i;
const sentenceParts=(text:string)=>text.split(/(?<=[.!?])\s+|;\s*/).map(value=>value.trim()).filter(Boolean);
function isolatedObjectDescription(description:string){
  const kept:string[]=[],omitted:string[]=[];
  for(const part of sentenceParts(description)){
    (scenePlacement.test(part)?omitted:kept).push(part);
  }
  return {description:kept.join(' '),omitted};
}

function isolatedObjectFields(fields:Record<string,string>){
  const kept:Record<string,string>={},omitted:string[]=[];
  for(const [key,value] of Object.entries(fields)){
    if(key.toLowerCase()==='relative scale')continue;
    const safe:string[]=[],parts=sentenceParts(value);
    for(const part of parts)(scenePlacement.test(part)?omitted:safe).push(part);
    if(safe.length)kept[key]=safe.join(' ');
  }
  return {fields:kept,omitted};
}

function identityStateWarnings(fields:Record<string,string>,description:string):ExternalPromptWarning[]{
  const warnings:ExternalPromptWarning[]=[];
  const age=[fields['Age']??'',description].join(' ');
  const ageGroups=[...new Set((age.match(/\b(?:(?:early|mid|late)\s+\d{1,2}(?:s(?:[–-]\d{1,2}s?)?)?|\d{1,2}[-–]\d{1,2}|(?:young|youthful|teen(?:age)?|child|elderly|older|aged))\b/gi)??[]).map(x=>x.toLowerCase().replace(/\s+/g,' ')))];
  if(ageGroups.length>1)warnings.push({code:'conflicting-appearance-age',level:'review',message:'The reference contains more than one age or age-state description. No appearance state was selected.',action:'Edit the saved appearance details so this static reference describes one age state.'});
  const hair=[fields['Hair']??''];
  const hairColors=[...new Set((hair.join(' ').match(/\b(?:black|white|gray|grey|brown|blond|blonde|red|auburn|ginger|silver)\b/gi)??[]).map(x=>x.toLowerCase()))];
  if(hairColors.length>1)warnings.push({code:'conflicting-appearance-hair',level:'review',message:'The hair field contains multiple hair colors; the reference keeps the saved wording and does not choose one.',action:'Edit the hair field to describe the intended static appearance.'});
  if(/\byouthful\b|\byoung face\b/i.test(description+' '+(fields['Facial characteristics']??''))&&/\bwrinkl(?:e|es|ed)\b/i.test(description+' '+(fields['Facial characteristics']??''))){
    warnings.push({code:'conflicting-facial-state',level:'review',message:'The facial description combines youthful features with deep wrinkles; no state was inferred.',action:'Edit the facial details to match the intended appearance state.'});
  }
  return warnings;
}

function missingDetailWarning(assetType:ExternalAssetType,description:string,fields:Record<string,string>):ExternalPromptWarning[]{
  const available=Boolean(description.trim()||Object.values(fields).some(value=>value.trim()));
  if(available)return [];
  const label=assetType==='character-reference'||assetType==='face-reference'?'character':assetType==='environment-reference'?'location':'object';
  return [{code:`missing-${label}-details`,level:'review',message:`The ${label} reference has a name but no usable appearance or construction details.`,action:`Add approved ${label} details before relying on the copied reference prompt.`}];
}

function frameSections(input:ExternalReferenceImageInput,fields:Record<string,string>,description:string):{sections:ExternalPromptSection[];warnings:ExternalPromptWarning[]}{
  const name=input.name.trim(),desc=description.trim();
  const sections:ExternalPromptSection[]=[];
  const warnings:ExternalPromptWarning[]=[];
  if(input.assetType==='character-reference'){
    sections.push(section('Character identity',[name,desc].filter(Boolean).join(' — ')));
    const identity=detail(fields,['Ethnicity and race','Age','Facial characteristics']);
    const hair=detail(fields,['Hair']);
    const proportions=detail(fields,['Physical appearance','Anatomy and proportions']);
    const clothing=detail(fields,['Clothing']);
    const accessories=detail(fields,['Accessories']);
    if(identity)sections.push(section('Identity and facial features',identity));
    if(hair)sections.push(section('Hair',hair));
    if(proportions)sections.push(section('Body proportions',proportions));
    if(clothing)sections.push(section('Clothing',clothing));
    if(accessories)sections.push(section('Accessories',accessories));
    if(input.appearanceState){
      const state=[input.appearanceState.appearance&&`Appearance: ${input.appearanceState.appearance}`,input.appearanceState.clothing&&`Clothing: ${input.appearanceState.clothing}`,input.appearanceState.pose&&`Current pose: ${input.appearanceState.pose}`,input.appearanceState.expression&&`Current expression: ${input.appearanceState.expression}`,input.appearanceState.action&&`Visible action: ${input.appearanceState.action}`].filter(Boolean).join('; ');
      if(state)sections.push(section('Selected appearance state',state));
    }
    const other=entries(fields,new Set(['ethnicity and race','age','facial characteristics','hair','physical appearance','anatomy and proportions','clothing','accessories']));
    if(other)sections.push(section('Additional character details',other));
    sections.push(section('Composition','Show one character standing naturally in a neutral pose, facing the viewer. Include the complete body from head to toe without cropping. Use a plain neutral studio background.'));
    sections.push(section('Quality requirements','Keep the specified facial features, clothing and body proportions clear. Use natural anatomy, believable hands and detailed material surfaces.'));
  }else if(input.assetType==='face-reference'){
    sections.push(section('Character identity',[name,desc].filter(Boolean).join(' — ')));
    const identity=detail(fields,['Ethnicity and race','Age','Facial characteristics']);
    const hair=detail(fields,['Hair']);
    if(identity)sections.push(section('Identity and facial features',identity));
    if(hair)sections.push(section('Hair',hair));
    const other=entries(fields,new Set(['ethnicity and race','age','facial characteristics','hair','physical appearance','anatomy and proportions','clothing','accessories']));
    if(other)sections.push(section('Additional visible identity details',other));
    sections.push(section('Composition','Show one head-and-shoulders portrait facing the viewer. Keep the face large, unobstructed and clearly visible against a plain neutral studio background.'));
    sections.push(section('Quality requirements','Keep the supplied facial structure, age, hair and recognizable features consistent. Do not add or change identity details.'));
  }else if(input.assetType==='environment-reference'){
    sections.push(section('Location identity',[name,desc].filter(Boolean).join(' — ')));
    const architecture=detail(fields,['Architecture']);
    const layout=detail(fields,['Spatial layout','Layout','Location description','Perspective']);
    const materials=detail(fields,['Materials','Environmental details']);
    const atmosphere=detail(fields,['Atmosphere','Lighting','Color palette','Landscape']);
    if(architecture)sections.push(section('Architecture',architecture));
    if(layout)sections.push(section('Spatial layout and perspective',layout));
    if(materials)sections.push(section('Materials and environmental details',materials));
    if(atmosphere)sections.push(section('Atmosphere, lighting and palette',atmosphere));
    const occupancy=detail(fields,['Occupancy','Visible occupants','People','Characters','Figures','Presence']);
    const rawOccupancy=rawDetail(fields,['Occupancy','Visible occupants','People','Characters','Figures','Presence']);
    const placeholderOccupancy=rawOccupancy&&genericPlaceholder.test(rawOccupancy.trim());
    if(occupancy&&!placeholderOccupancy)sections.push(section('Visible occupants',occupancy));
    const rawVisibility=fields['Visibility']?.trim();
    const visibility=rawVisibility&&!genericPlaceholder.test(rawVisibility)?rawVisibility:undefined;
    const placeholderVisibility=rawVisibility&&genericPlaceholder.test(rawVisibility);
    if(visibility&&!placeholderVisibility)sections.push(section('Visibility',visibility));
    const known=new Set(['architecture','spatial layout','layout','location description','perspective','materials','environmental details','atmosphere','lighting','color palette','landscape','occupancy','visible occupants','people','characters','figures','presence','visibility']);
    const other=entries(fields,known);
    if(other)sections.push(section('Additional location details',other));
    const occupancyText=[occupancy??'',desc].join(' '),explicitlyEmpty=/\b(?:no (?:people|occupants|characters|figures)|without (?:people|occupants)|unoccupied|vacant|empty environment)\b/i.test(occupancyText);
    const authoredOccupancy=Boolean(occupancy&&!placeholderOccupancy)||/\b(?:inhabited|occupied|people|characters|figures|occupants|villagers|guests|staff)\b/i.test(desc);
    const occupancyConflicts=explicitlyEmpty&&/\b(?:inhabited|occupied|people|characters|figures|occupants|villagers|guests|staff)\b/i.test(occupancyText.replace(/\b(?:no (?:people|occupants|characters|figures)|without (?:people|occupants)|unoccupied|vacant|empty environment)\b/ig,''));
    if(occupancyConflicts)warnings.push({code:'conflicting-environment-occupancy',level:'review',message:'The environment details both exclude occupants and describe people as present.',action:'Resolve occupancy and visibility in the approved environment plan.'});
    const visibleFacts=[architecture,layout,materials].filter(Boolean);
    const composition=occupancyConflicts
      ?`Frame ${name} to show ${visibleFacts.join('; ')||'the described location'}. The occupancy details conflict and need clarification.`
      :`Frame ${name} to show ${visibleFacts.join('; ')||desc||'the described location'}.${occupancy&&!placeholderOccupancy?` ${occupancy}.`:''}`;
    sections.push(section('Composition',composition));
    if(placeholderOccupancy)warnings.push({code:'vague-environment-occupancy',level:'review',message:'The occupancy field does not identify who or what is visible.',action:'Specify the visible people, figures or an explicitly empty state in the approved environment details.'});
    if(placeholderVisibility)warnings.push({code:'vague-environment-visibility',level:'review',message:'The visibility field does not identify what can be seen.',action:'Describe the visible or concealed elements in the approved environment details.'});
    const genericFields=Object.entries(fields).filter(([,value])=>genericPlaceholder.test(value.trim())).map(([key])=>key);
    if(genericFields.some(key=>!['Occupancy','Visible occupants','People','Characters','Figures','Presence','Visibility'].includes(key)))warnings.push({code:'vague-environment-visual-details',level:'review',message:`These environment fields do not contain actionable visual details: ${genericFields.join(', ')}.`,action:'Replace placeholder wording with the intended visible facts.'});
  }else{
    const isolated=isolatedObjectDescription(desc);
    const objectFields=isolatedObjectFields(fields);
    sections.push(section('Object identity',[name,isolated.description].filter(Boolean).join(' — ')));
    const shape=detail(objectFields.fields,['Shape','Construction','Distinctive details','Surface details']);
    const materials=detail(objectFields.fields,['Materials','Colors']);
    const view=detail(objectFields.fields,['Viewing angle','View angle','Perspective']);
    if(shape)sections.push(section('Shape, construction and distinctive details',shape));
    if(materials)sections.push(section('Materials and colors',materials));
    if(view)sections.push(section('Viewing angle',view));
    const skip=new Set(['shape','construction','distinctive details','surface details','materials','colors','viewing angle','view angle','perspective','relative scale','location','environment','scene context']);
    const other=entries(objectFields.fields,skip);
    if(other)sections.push(section('Additional object details',other));
    sections.push(section('Composition','Show the complete object and its components in isolation against a plain neutral background. Keep every edge visible. Use a clear viewing angle that reveals its shape and construction. Follow any lighting or emission condition described above; if none is specified, use neutral presentation lighting.'));
    for(const clause of isolated.omitted)warnings.push({code:'object-scene-placement-excluded',level:'info',message:`Scene placement was left out of the isolated object prompt: “${clause}”`,action:'Keep this location context in scene artwork.'});
    for(const clause of objectFields.omitted)warnings.push({code:'object-scene-placement-excluded',level:'info',message:`Object field placement context was left out of the isolated object prompt: “${clause}”`,action:'Keep this location context in scene artwork.'});
    if(fields['Relative scale']?.trim())warnings.push({code:'object-relative-scale-excluded',level:'info',message:'Relative scale/handling was left out to keep the object reference isolated.',action:'Use relative scale when composing the object into scene artwork.'});
  }
  return {sections,warnings};
}

const exclusionsFor=(assetType:ExternalReferenceImageInput['assetType'],visibleText:boolean)=>{
  const values=assetType==='character-reference'
    ?['additional people','duplicate characters','character sheets','multiple views','scenery','distorted anatomy','extra fingers','cropped body','text','watermarks']
    :assetType==='face-reference'
      ?['additional people','duplicate faces','full-body framing','hidden face','scenery','distorted facial features','text','watermarks']
      :assetType==='environment-reference'
        ?['unrelated buildings','split views','collages','text','watermarks']
        :['people','hands','room or flooring','unrelated objects','cropped object','text','watermarks'];
  return visibleText?values.filter(value=>value!=='text'):values;
};

const objectiveFor=(input:ExternalReferenceImageInput)=>{
  const name=input.name.trim();
  if(input.assetType==='character-reference')return `Create one full-body reusable character reference for “${name}”.`;
  if(input.assetType==='face-reference')return `Create one close-up face reference for the same character, “${name}”.`;
  if(input.assetType==='environment-reference')return `Create one reusable environment reference of “${name}”.`;
  return `Create one isolated, reusable object reference of “${name}”.`;
};

/** Asset-specific deterministic formatter for reference images. */
export function compileExternalReferenceImage(input:ExternalReferenceImageInput):ExternalPromptResult{
  const baseFields=input.fields??{};
  const resolved=input.appearanceState?resolveExternalAppearance(baseFields,input.description??'',input.appearanceState):{fields:baseFields,description:input.description??'',stateText:undefined};
  const context=resolveReferenceVisualContext({...input,fields:resolved.fields,description:resolved.description});
  const fields=context.source.fields;
  const prepared=frameSections(input,fields,context.source.description);
  const authored=Object.values(fields).join(' ')+' '+context.source.description;
  const visibleText=requiresVisibleText(authored);
  const warnings=input.promptOverride?(input.appearanceState?[{code:'manual-prompt-appearance-state',level:'review' as const,message:'The saved manual prompt is preserved as written and may not reflect the selected appearance state.',action:'Review the manual prompt if you intend to generate this selected appearance.'}]:[]):[
    ...((input.assetType==='character-reference'||input.assetType==='face-reference')?input.appearanceState?[]:[...identityStateWarnings(fields,context.source.description),...appearanceConflictWarnings(fields,context.source.description)]:[]),
    ...missingDetailWarning(input.assetType,input.description??'',fields),
    ...prepared.warnings,
  ];
  const sections=[...prepared.sections];
  const draft={
    assetType:input.assetType,generatorProfile:'universal' as const,renderingStyle:input.renderingStyle,
    approvedStyleDirection:input.approvedStyleDirection,subjectHasPeople:input.assetType==='character-reference'||input.assetType==='face-reference',
    aspectRatio:input.aspectRatio??null,objective:objectiveFor(input),sections,
    exclusions:exclusionsFor(input.assetType,visibleText),warnings,
  };
  const compiled=compileExternalPrompt(draft);
  if(input.promptOverride){
    return compileExternalPrompt({...draft,manualOverride:true,manualText:input.promptOverride,
      manualNegativeOverride:true,negativeInstructions:input.negativeOverride??compiled.negativeInstructions,
      warnings:[...warnings,{code:'manual-prompt-context-not-appended',level:'info',message:'The saved manual prompt is copied exactly; compiled style, format and template instructions are not appended.',action:'Edit the saved manual prompt if it should include those instructions.'}]});
  }
  if(input.negativeOverride!==undefined&&input.negativeOverride!==null){
    return compileExternalPrompt({...draft,manualNegativeOverride:true,negativeInstructions:input.negativeOverride});
  }
  return compiled;
}
