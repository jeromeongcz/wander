import {normalizeExternalPromptDraft} from './context.ts';
import type {ExternalPromptDraft,ExternalPromptResult} from './types.ts';

export const externalPromptCompilerVersion='external-prompt-v2.1';

/** Deterministic presentation only: no planning, AI request, provider call, or project mutation. */
export function compileExternalPrompt(input:ExternalPromptDraft):ExternalPromptResult{
  const draft=normalizeExternalPromptDraft(input);
  const blocks=[draft.objective,...draft.sections.map(section=>`${section.heading}\n${section.text}`)];
  if(!draft.manualOverride&&draft.exclusions?.length)blocks.push(`Avoid\n${draft.exclusions.join(', ')}`);
  const prompt=draft.manualOverride?draft.manualText??'':blocks.filter(Boolean).join('\n\n');
  return {
    prompt,positive:prompt,negativeInstructions:draft.negativeInstructions??'',negative:draft.negativeInstructions??'',
    assetType:draft.assetType,generatorProfile:draft.generatorProfile??'universal',renderingStyle:draft.renderingStyle,
    aspectRatio:draft.aspectRatio??null,attachments:draft.attachments??[],warnings:draft.warnings??[],
    compilerVersion:externalPromptCompilerVersion,manualOverride:draft.manualOverride??false,
  };
}

export type * from './types.ts';
