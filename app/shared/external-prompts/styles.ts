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
  const lines=[direction.registryGuidance?`Selected style: ${direction.styleName}. Style registry defaults: ${direction.registryGuidance}.`:null,
    direction.approvedDirection?`Project-approved direction: ${direction.approvedDirection}.`:null].filter(Boolean);
  return lines.join('\n');
}
