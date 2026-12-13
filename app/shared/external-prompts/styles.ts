import {resolveRenderingStyle} from '../rendering-styles.ts';
import type {ExternalStyleDirection} from './types.ts';

export function resolveExternalStyleDirection(renderingStyle:string,{people=true,approvedDirection=''}:{people?:boolean;approvedDirection?:string}={}):ExternalStyleDirection{
  const selected=resolveRenderingStyle(renderingStyle,{people});
  if(!selected)return {styleName:renderingStyle,registryGuidance:'',registryExclusions:[],approvedDirection:approvedDirection.trim()||null,registryVersion:null,source:'unresolved-style'};
  const approved=approvedDirection.trim()||null;
  return {
    styleName:selected.name,
    registryGuidance:selected.positive,
    registryExclusions:selected.negativePhrases,
    approvedDirection:approved,
    registryVersion:selected.registryVersion,
    source:approved?'project-approved-direction':'style-registry-default',
  };
}

export function externalStyleSection(direction:ExternalStyleDirection):string{
  if(!direction.registryGuidance&&!direction.approvedDirection)return '';
  const approved=direction.approvedDirection?.trim()||'';
  const lines=[
    direction.registryGuidance?.trim()?`Use ${direction.registryGuidance.trim()} as the rendering direction.`:null,
    approved?`Also apply this approved art direction: ${approved.replace(/[.!?]+$/,'')}.`:null,
  ].filter(Boolean);
  return lines.join('\n');
}
