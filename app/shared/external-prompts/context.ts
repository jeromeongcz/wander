import type {ExternalPromptDraft,ExternalPromptSection,ExternalPromptWarning} from './types.ts';

const tidy=(value:string|undefined|null)=>typeof value==='string'?value.trim().replace(/\s+/g,' '):'';

/** Normalize only whitespace and empty sections; authored wording is not paraphrased or capped. */
export function normalizeExternalPromptDraft(input:ExternalPromptDraft):ExternalPromptDraft{
  return {
    ...input,
    generatorProfile:input.generatorProfile??'universal',
    aspectRatio:input.aspectRatio??null,
    objective:tidy(input.objective),
    sections:(input.sections??[]).map((section:ExternalPromptSection)=>({heading:tidy(section?.heading),text:tidy(section?.text)})).filter(section=>section.heading&&section.text),
    exclusions:(input.exclusions??[]).map(tidy).filter(Boolean),
    negativeInstructions:input.manualOverride||input.manualNegativeOverride?input.negativeInstructions??'':tidy(input.negativeInstructions??''),
    manualText:input.manualOverride?input.manualText??'':undefined,
    warnings:(input.warnings??[]).map((warning:ExternalPromptWarning)=>({...warning,message:tidy(warning.message),action:warning.action?tidy(warning.action):undefined})),
    attachments:[...(input.attachments??[])],
    manualOverride:input.manualOverride??false,
  };
}
