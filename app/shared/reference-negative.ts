import {resolveEnvironmentOccupancy} from './environment-occupancy.ts';

export type ReferenceNegativeInput={kind:string;name:string;description:string;fields:Record<string,string>;style:string;visibleText:boolean;manual?:string|null};
export type ReferenceNegativeResolution={manual:string|null;warnings:string[]};
/** Reports contradictions in a user negative without editing it. Automatic exclusions are resolved by the reference compiler. */
export function resolveReferenceNegative(input:ReferenceNegativeInput):ReferenceNegativeResolution{
 const authored=[input.name,input.description,...Object.values(input.fields)].join(' '),manual=input.manual??null,warnings:string[]=[];
 if(!manual?.trim())return {manual,warnings};
 const add=(message:string)=>{if(!warnings.includes(message))warnings.push(message);};
 const negative=(pattern:RegExp)=>pattern.test(manual);
 if(input.kind==='background'&&resolveEnvironmentOccupancy(input.description,input.fields)==='populated'&&negative(/\b(?:people|person|characters?|figures?|occupants?|villagers|guests|children)\b/i))
   add('The manual negative prompt excludes occupants described by the approved environment source. Review occupancy; the manual text was preserved.');
 if(input.kind==='object'){
   const required=input.fields['Required components']??input.fields['Components']??input.fields['Parts']??'';
   const parts=required.split(/[,;\n]/).map(x=>x.trim()).filter(x=>x.length>2);
   const excluded=parts.filter(part=>manual.toLowerCase().includes(part.toLowerCase()));
   if(excluded.length||/\bmultiple objects\b/i.test(manual))add('The manual negative prompt may remove required object components or their assembly. Review the listed components; the manual text was preserved.');
 }
 if(input.visibleText&&negative(/\b(?:text|lettering|words|writing|inscription)\b/i))add('The manual negative prompt excludes text that the approved visual source requires. Review the lettering requirement; the manual text was preserved.');
 if(/\b(?:emission|emits?|glow|glows|lit|candlelight|illumination|illuminated)\b/i.test(authored)&&negative(/\b(?:light|glow|glowing|illumination|lit|bright)\b/i))
   add('The manual negative prompt may suppress an authored light source or emission state. Review lighting; the manual text was preserved.');
 if(/^photorealistic$/i.test(input.style)&&negative(/\b(?:photographic|photorealistic|photo rendering)\b/i))add('The manual negative prompt conflicts with the selected photorealistic style. Review style exclusions; the manual text was preserved.');
 return {manual,warnings};
}
