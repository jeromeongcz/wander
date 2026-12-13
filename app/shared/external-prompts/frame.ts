import {compileExternalPrompt} from './index.ts';
import type {ExternalPromptResult,ExternalPromptSection,ExternalPromptWarning} from './types.ts';
import type {ExternalAppearanceState} from './appearance.ts';
import {resolveFrameVisualContext,type ResolvedVisualContext} from '../visual-context.ts';

export type ExternalFrameFragment={label:string;value:string};
export type ExternalFrameIdentity={id:string;name:string;kind:'character'|'object'|'background';fields?:Record<string,string>;description?:string};
export type ExternalFrameInput={
  assetType:'opening-frame'|'keyframe'; renderingStyle:string; approvedStyleDirection?:string;
  aspectRatio:string|null; state:string; previousState?:string|null; stateAt?:number;
  fragments:ExternalFrameFragment[]; negativeInstructions?:string; subjectStates?:ExternalAppearanceState[];
  identities?:ExternalFrameIdentity[]; warnings?:ExternalPromptWarning[]; resolvedContext?:ResolvedVisualContext;
};
const section=(heading:string,text:string):ExternalPromptSection=>({heading,text});
const stateText=(state:ExternalAppearanceState)=>[
  state.appearance&&`Appearance: ${state.appearance}`,state.clothing&&`Clothing: ${state.clothing}`,
  state.pose&&`Pose: ${state.pose}`,state.placement&&`Placement: ${state.placement}`,
  state.expression&&`Expression: ${state.expression}`,state.action&&`Visible action: ${state.action}`,
  state.facing&&`Facing: ${state.facing}`,state.depth&&`Depth: ${state.depth}`,state.target&&`Interaction target: ${state.target}`,
].filter(Boolean).join('; ');
const heading=(label:string)=>({
  'Current visual state':'Intended composition','Shot description':'Shot objective','Shot composition':'Composition',
  'Shot framing':'Camera framing','Framing':'Camera framing','Perspective':'Perspective','Camera direction':'Camera direction',
  'Lighting':'Lighting','Atmosphere':'Atmosphere','Visible text':'Required visible text','Elements changing now':'Changes in this state',
  'Preserve in this state':'Continuity','Shot continuity':'Continuity','State continuity':'Continuity','Project continuity':'Project continuity',
  'Rendering style':'Rendering style','Character identity if visible':'Character identity','Location appearance':'Environment','Object identity if visible':'Object identity',
}[label]??label);

/** Formats only the already-resolved approved specification and schedule. */
export function compileExternalFrameImage(input:ExternalFrameInput):ExternalPromptResult{
  const context=input.resolvedContext??resolveFrameVisualContext(input);
  const fragments=context.source.fragments;
  const identities=input.identities??[];
  const subjectStates=input.subjectStates??[];
  const characterStates=new Map(subjectStates.map(s=>[s.identityId,s]));
  const known=new Set(identities.map(i=>i.id));
  const warnings=[...(input.warnings??[])];
  for(const state of input.subjectStates??[])if(!known.has(state.identityId))warnings.push({code:'unavailable-appearance-state-subject',level:'review',message:'An appearance-state override refers to a subject that is not visible in this frame.',action:'Review the approved shot visibility and subject-state selection.'});
  const sections:ExternalPromptSection[]=[];
  const moment=[input.stateAt!==undefined?`${input.stateAt.toFixed(2)} seconds into the shot. `:'',input.state.trim()].join('');
  sections.push(section('Intended visual state',moment));
  if(input.previousState&&input.previousState!==input.state)sections.push(section('State progression',`Previous approved state for comparison: ${input.previousState}. Use it only to identify the authored change. Build the image from the current approved state and current framing below; preserve only continuity directions explicitly listed here. Do not invent an intermediate pose.`));
  for(const fragment of fragments){
    if(!fragment.value?.trim()||fragment.label==='Current visual state'||['Character identity if visible','Location appearance','Object identity if visible'].includes(fragment.label))continue;
    sections.push(section(heading(fragment.label),fragment.value));
  }
  for(const identity of identities){
    if(identity.kind==='character'){
      const state=characterStates.get(identity.id);
      if(state){
        const values=[stateText(state)].filter(Boolean);
        const stable=Object.entries(identity.fields??{}).filter(([key])=>!['Age','Physical appearance','Anatomy and proportions','Facial characteristics','Hair','Appearance restrictions',...(state.clothing!==undefined?['Clothing','Accessories']:[])].includes(key)).map(([key,value])=>`${key}: ${value}`);
        values.push(...stable);
        // The selected override replaces mixed free-text identity descriptions for mutable facts.
        sections.push(section('Character identity and selected appearance state',[identity.name,...values].filter(Boolean).join('; ')));
      }else{
        const facts=[identity.name,identity.description,...Object.entries(identity.fields??{}).map(([k,v])=>`${k}: ${v}`)].filter(Boolean).join('; ');
        if(facts)sections.push(section('Character identity',facts));
      }
    }
  }
  if(input.aspectRatio)sections.push(section('Requested image format',`Use the actual project aspect ratio: ${input.aspectRatio}.`));
  if(input.assetType==='keyframe'&&input.previousState&&input.previousState!==input.state)sections.push(section('Continuity requirement','Preserve unaffected identity, environment, object construction and artistic direction while showing the current approved visual state. Do not copy the previous pose when the current state changes it.'));
  const objective=input.assetType==='opening-frame'?'Create one complete opening-frame image for the approved shot.':'Create one complete image for this approved visual state in the shot.';
  const excluded=['photographic rendering','storyboard grid','character sheet','expression sheet','collage','split screen','watermark'];
  return compileExternalPrompt({assetType:input.assetType,renderingStyle:input.renderingStyle,approvedStyleDirection:input.approvedStyleDirection,subjectHasPeople:identities.some(i=>i.kind==='character'),aspectRatio:input.aspectRatio,objective,sections,negativeInstructions:input.negativeInstructions,warnings,exclusions:excluded});
}
