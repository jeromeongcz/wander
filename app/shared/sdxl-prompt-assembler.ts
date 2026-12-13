/** Deterministic section assembler for the native SDXL identity-reference compiler. */
export type SdxlPromptSections={
  opening?:string;
  identity:string[];
  style:string[];
  remainingIdentity:string[];
  composition:string[];
  lightingAndAtmosphere:string[];
  restrictions?:string[];
};
const clean=(value:string)=>value.replace(/\s+/g,' ').replace(/[\s.;,]+$/,'').trim();
const words=(value:string)=>value.split(/\s+/).filter(Boolean).length;
/** Orders identity first, style early, then remaining details, composition and authored illumination. */
export function assembleSdxlReferencePrompt(parts:SdxlPromptSections):string{
 const identity=parts.identity.map(clean).filter(Boolean),remaining=parts.remainingIdentity.map(clean).filter(Boolean);
 let count=0,index=0;while(index<identity.length&&count<20)count+=words(identity[index++]!);
 const subject=identity.slice(0,index),deferred=[...identity.slice(index),...remaining];
 return [parts.opening??'',...subject,...parts.style,...deferred,...parts.composition,...parts.lightingAndAtmosphere,...(parts.restrictions??[])].map(clean).filter(Boolean).join(', ');
}
