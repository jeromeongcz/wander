/** Deterministic checks for wording that contradicts the project style. They match known technique names only:
 * a contradiction expressed some other way is not detected, and nothing here judges meaning. */
import {resolveRenderingStyle} from './rendering-styles.ts';

const techniques:[RegExp,string[]][]=[
  [/photo[- ]?realis\w*|photograph\w*|live[- ]action/i,['Photorealistic','Documentary']],
  [/\banime\b|\bmanga\b/i,['Anime']],
  [/\bcartoon\b/i,['2D Cartoon','Cinematic Cartoon','Storybook Cartoon 3D','Cinematic Cartoon 3D']],
  [/\b3d\b|\bcgi\b/i,['Realistic 3D','Stylized 3D','Storybook Cartoon 3D','Cinematic Cartoon 3D']],
  [/\bwatercolou?r\b/i,['Watercolor']],
  [/\bpainterly\b|\boil paint\w*/i,['Painterly']],
  [/\bpixel art\b/i,['Pixel Art']],
  [/\bclaymation\b/i,['Claymation']],
  [/\bflat vector\b|\bvector art\b/i,['Flat Vector']],
  [/\bpaper cut[- ]?out\b/i,['Paper Cutout']],
  [/\bgraphic novel\b|\bcomic book\b/i,['Graphic Novel']],
  [/\bpencil (?:drawing|sketch)\b|\bink drawing\b/i,['Pencil & Ink']],
];
/** True when the wording asks for a technique other than the selected one. "No photographs" is not a request. */
export function namesOtherTechnique(value:unknown,selected:string){
  const text=String(value??'').replace(/\b(?:no|not|without|avoid(?:ing)?)\b[^,.;]*/gi,'');
  return techniques.some(([pattern,own])=>!own.includes(selected)&&pattern.test(text));
}
/** Exclusions that name the selected technique or one of its own phrases. */
export function excludedByNegative(negative:string,selected:string){
  const style=resolveRenderingStyle(selected);if(!style)return [];
  const phrases=new Set(style.positivePhrases.map(x=>x.toLowerCase()));
  return negative.split(/[,\n]/).map(x=>x.trim()).filter(piece=>{
    const key=piece.toLowerCase().replace(/[.;]+$/,'');
    return !!key&&(phrases.has(key)||key.includes(selected.toLowerCase())||techniques.some(([pattern,own])=>own.includes(selected)&&pattern.test(key)));
  });
}
export const negativeConflict=(pieces:string[],style:string)=>'The negative prompt excludes the project style, '+style+': "'+pieces.join(', ')+'". Revise it before generating.';
export const instructionConflict=(style:string)=>'The correction asks for a different technique from the project style, '+style+'. Reword it, or change the project style first.';
