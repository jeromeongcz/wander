import {normalizeExternalPromptDraft} from './context.ts';
import {externalStyleSection,resolveExternalStyleDirection} from './styles.ts';
import type {ExternalPromptDraft,ExternalPromptResult} from './types.ts';

export const externalPromptCompilerVersion='external-prompt-v2.6';
const uniqueInstructions=(values:string[])=>{
  const seen=new Set<string>();
  return values.map(value=>value.trim().replace(/\s+/g,' ')).filter(value=>{
    const key=value.toLocaleLowerCase();if(!value||seen.has(key))return false;seen.add(key);return true;
  });
};

/** Deterministic presentation only: no planning, AI request, provider call, or project mutation. */
export function compileExternalPrompt(input:ExternalPromptDraft):ExternalPromptResult{
  const draft=normalizeExternalPromptDraft(input);
  const blocks=[draft.objective,...draft.sections.map(section=>`${section.heading}\n${section.text}`)];
  const styleDirection=resolveExternalStyleDirection(draft.renderingStyle,{people:draft.subjectHasPeople??true,approvedDirection:draft.approvedStyleDirection??''});
  const styleText=draft.manualOverride?'':externalStyleSection(styleDirection);
  if(styleText)blocks.splice(draft.objective?1:0,0,`Artistic direction\n${styleText}`);
  const prompt=draft.manualOverride?draft.manualText??'':blocks.filter(Boolean).join('\n\n');
  const negativeInstructions=draft.manualOverride||draft.manualNegativeOverride?draft.negativeInstructions??'':uniqueInstructions([
    ...(draft.negativeInstructions??'').split(',').map(value=>value.trim()).filter(Boolean),
    ...styleDirection.registryExclusions,
    ...(!draft.manualNegativeOverride?(draft.exclusions??[]):[]),
  ]).join(', ');
  const warnings=[...(draft.warnings??[]),...(styleDirection.source==='unresolved-style'?[{
    code:'unresolved-rendering-style',level:'review' as const,
    message:`The saved rendering style “${draft.renderingStyle}” is not in the current style registry, so no style direction was substituted.`,
    action:'Review the historical style or select a current project style.',
  }]:[])];
  return {
    prompt,positive:prompt,negativeInstructions,negative:negativeInstructions,
    assetType:draft.assetType,generatorProfile:draft.generatorProfile??'universal',renderingStyle:draft.renderingStyle,styleDirection,
    aspectRatio:draft.aspectRatio??null,attachments:draft.attachments??[],warnings,
    compilerVersion:externalPromptCompilerVersion,manualOverride:draft.manualOverride===true||draft.manualNegativeOverride===true,
  };
}

export type * from './types.ts';
