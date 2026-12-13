import {resolveEnvironmentOccupancy} from './environment-occupancy.ts';

export type ReferenceComposition={positive:string;negative:string[];environmentOccupancy?:'empty'|'populated'|'unresolved';installed?:boolean;compound?:boolean;emissive?:boolean;}
const text=(fields:Record<string,string>)=>Object.entries(fields).map(([k,v])=>k+': '+v).join(' ');
const has=(source:string,re:RegExp)=>re.test(source);
/** Composable, conservative policies over authored identity fields. Missing values never imply a visual state. */
export function resolveReferenceComposition(kind:string,description:string,fields:Record<string,string>,visibleText:boolean):ReferenceComposition{
 const source=(description+' '+text(fields)).toLowerCase();
 if(kind==='background'){
   const occupancy=resolveEnvironmentOccupancy(description,fields);
   return {positive:occupancy==='empty'?'empty location, no people, wide establishing view':occupancy==='populated'?'wide establishing view, preserve authored occupants and figures':'wide establishing view',negative:occupancy==='empty'?['people','person','character','figure']:[],environmentOccupancy:occupancy};
 }
 if(kind!=='object')return {positive:kind==='character'?'one person, full body head to toe in frame, standing, neutral pose, plain studio background':'one person, head and shoulders portrait, front view, face clearly visible, plain studio background',negative:kind==='character'?['multiple people','duplicate person','character sheet','multiple views','cropped body','scenery','deformed anatomy','extra fingers']:[]};
 const installed=has(source,/\b(?:installed|mounted|attached|fastened|set into|built into|fixed to|hanging from|on the wall|on the door|in the floor|architectural fixture)\b/);
 const compound=has(source,/\b(?:components?|parts|assembl(?:y|ed)|with (?:its|the|a|an) [\w-]+|including|consists of|made up of|braided|hinges?|fittings?|streamers?|talismans?)\b/);
 const emissive=has(source,/\b(?:emits?|emission|glows?|glow|candlelit|candle light|warm candle|lit candle|lit wick|unlit wick|illuminat(?:ed|es|ion))\b/);
 const explicit=fields['Reference composition']??fields['Composition']??fields['Composition preferences'];
 const composition=explicit?.trim()||'only the object, complete and uncropped, with its full silhouette and authored construction.';
 const positive=[composition,installed?'Show it installed with only the necessary mounting surface.':'Plain neutral studio background.',compound?'All required components together in their authored arrangement.':'',emissive?'Authored emission and lit or unlit condition.':''].filter(Boolean).join(' ');
 const negative=['person','people','hands','fingers',...(has(source,/\b(?:photo|photograph|portrait|picture)\b/)?[]:['face']),'holding',...(installed?[]:['room','unrelated scenery']),'unrelated objects',...(visibleText?[]:['text'])];
 return {positive,negative,installed,compound,emissive};
}
