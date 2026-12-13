/** Native Animagine XL 3.1 guidance verified against the Cagliostro model card. */
export const animagineQualityTags=['masterpiece','best quality','very aesthetic','absurdres'] as const;
export const animagineNegativeTags=['lowres','bad anatomy','bad hands','text','error','missing fingers','extra digit','fewer digits','cropped','worst quality','low quality','jpeg artifacts','signature','watermark','username','blurry'] as const;
const tags=(value:string)=>value.split(/[,;.!?\n]+/).map(x=>x.replace(/\s+/g,' ').trim().replace(/^(?:and|with|the|a|an)\s+/i,'').toLowerCase()).filter(Boolean);
const unique=(values:string[])=>{
 const out:string[]=[],canonical=(value:string)=>{const text=value.toLowerCase().trim();if(/^(?:multiple people|multiple persons|multiple characters)$/.test(text))return 'multiple characters';if(/^(?:cropped body|cropped)$/.test(text))return 'cropped';if(/^(?:duplicate characters?|duplicate people)$/.test(text))return 'duplicate person';return text;};
 for(const value of values.map(x=>x.trim()).filter(Boolean)){const key=canonical(value);if(!out.some(x=>canonical(x)===key))out.push(key);}return out;
};
export type AnimagineReferenceParts={kind:'character'|'face'|'background'|'object';name:string;identity:string[];style:string[];composition:string[];lighting:string[];visibleText:boolean;styleNegative?:string[];compositionNegative?:string[]};
/** Model-aware, tag-oriented assembler. Facts remain source-derived; subject class tags describe asset type only. */
export function assembleAnimagineReferencePrompt(input:AnimagineReferenceParts){
 const subject=input.kind==='character'?'solo, single character':input.kind==='face'?'solo, face portrait':input.kind==='background'?'scenery':'object';
 const positive=unique([...animagineQualityTags,subject,...(input.name?[input.name.toLowerCase()]:[]),...input.identity.flatMap(tags),...input.style.flatMap(tags),...input.composition.flatMap(tags),...input.lighting.flatMap(tags)]).join(', ');
 const negative=unique([...animagineNegativeTags.filter(tag=>tag!=='text'||!input.visibleText),'collage','comic panels',...(input.kind==='character'||input.kind==='face'?['multiple characters','duplicate person','character sheet','multiple views','cropped']:[]),...(input.styleNegative??[]).flatMap(tags),...(input.compositionNegative??[]).flatMap(tags)]);
 return {positive,negative:negative.join(', ')};
}
