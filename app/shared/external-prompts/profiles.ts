import type {ExternalGeneratorProfile,ExternalPromptResult} from './types.ts';

export type ExternalPromptMedia='image'|'video';
export const externalProfileCatalog={
  universal:{media:'image',label:'Universal',prefix:'',negative:'inline'},
  'chatgpt-images':{media:'image',label:'ChatGPT Images',prefix:'Image instructions',negative:'inline'},
  gemini:{media:'image',label:'Gemini',prefix:'Image description',negative:'inline'},
  midjourney:{media:'image',label:'Midjourney',prefix:'Plain-language visual description',negative:'inline'},
  flux:{media:'image',label:'FLUX',prefix:'Visual description',negative:'inline'},
  'stable-diffusion':{media:'image',label:'Stable Diffusion',prefix:'',negative:'separate'},
  'universal-video':{media:'video',label:'Universal Video',prefix:'',negative:'inline'},
  sora:{media:'video',label:'Sora',prefix:'Continuous scene directions',negative:'inline'},
  veo:{media:'video',label:'Veo',prefix:'Cinematic video directions',negative:'inline'},
  kling:{media:'video',label:'Kling',prefix:'Subject motion directions',negative:'inline'},
  runway:{media:'video',label:'Runway',prefix:'Visual motion and camera directions',negative:'inline'},
} as const satisfies Record<ExternalGeneratorProfile,{media:ExternalPromptMedia;label:string;prefix:string;negative:'inline'|'separate'}>;

export function externalProfileOptions(media:ExternalPromptMedia){
  return Object.entries(externalProfileCatalog).filter(([,profile])=>profile.media===media).map(([id,profile])=>({id:id as ExternalGeneratorProfile,label:profile.label}));
}
export function isExternalProfileForMedia(profile:string,media:ExternalPromptMedia):profile is ExternalGeneratorProfile{
  return Object.hasOwn(externalProfileCatalog,profile)&&externalProfileCatalog[profile as ExternalGeneratorProfile].media===media;
}
/** Presentation only: same approved prompt and negative instructions, with no provider call or parameter syntax. */
export function formatExternalProfile(positive:string,negative:string,profile:ExternalGeneratorProfile){
  const settings=externalProfileCatalog[profile];
  const formatted=positive.trim()+(settings.negative==='inline'&&negative.trim()?`\n\nAvoid\n${negative.trim()}`:'');
  return {profile,profileLabel:settings.label,positive:settings.prefix?`${settings.prefix}\n\n${formatted}`:formatted,negative:settings.negative==='separate'?negative:'',
    note:'Formatting profile only. This does not connect to or verify an external generator.'};
}

/** Clipboard presentation follows the selected profile's field model. Prompt bodies stay byte-for-byte intact. */
/** The generator a reference's prompt is written for: the chosen one when it makes images, otherwise the universal image format. */
export function referencePromptProfile(selected:string):ExternalGeneratorProfile{
  return isExternalProfileForMedia(selected,'image')?selected:'universal';
}
export function externalClipboardText(positive:string,negative:string,profile:ExternalGeneratorProfile){
  const settings=externalProfileCatalog[profile];
  if(settings.negative==='inline'){
    if(!negative||positive.includes(`Avoid\n${negative}`))return positive;
    return `${positive}\n\nAvoid\n${negative}`;
  }
  if(!negative)return positive;
  return `Positive prompt:\n${positive}\n\nNegative prompt:\n${negative}`;
}
export function externalProfileHasSeparateNegative(profile:string):profile is ExternalGeneratorProfile{
  return isExternalProfileForMedia(profile,externalProfileCatalog[profile as ExternalGeneratorProfile]?.media??'image')
    &&externalProfileCatalog[profile as ExternalGeneratorProfile].negative==='separate';
}

export function profileExternalPrompt(result:ExternalPromptResult,profile:ExternalGeneratorProfile):ExternalPromptResult{
  const formatted=result.manualOverride?{profile,profileLabel:externalProfileCatalog[profile].label,positive:result.positive,negative:result.negative,
    note:'Saved manual prompt text is preserved exactly; profile formatting is not appended.'}:formatExternalProfile(result.positive,result.negative,profile);
  return {...result,...formatted,prompt:formatted.positive,positive:formatted.positive,negativeInstructions:formatted.negative,negative:formatted.negative,generatorProfile:profile};
}
