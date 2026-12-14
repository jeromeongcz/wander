/** Prompts for identity references. Local and deterministic. Shot artwork has its own compiler. */
import {resolveRenderingStyle} from './rendering-styles.ts';
import {resolveReferenceVisualContext} from './visual-context.ts';
import {resolveAppearanceState} from './appearance-state.ts';
import {resolveReferenceComposition} from './reference-composition.ts';
import {resolveLightingDirection} from './lighting-resolution.ts';
import {resolveReferenceNegative} from './reference-negative.ts';
import {validateReferenceVisual} from './visual-validation.ts';
import {assembleSdxlReferencePrompt} from './sdxl-prompt-assembler.ts';
import {assembleAnimagineReferencePrompt} from './animagine-prompt.ts';
import {promptDiagnostics} from './prompt-diagnostics.ts';
import type {ExternalAppearanceState} from './external-prompts/appearance.ts';

export const referenceCompilerVersion='reference-5';

type Part={label:string;value:string};
export type ReferencePrompt={positive:string;negative:string;omitted:string[];visibleText:boolean;compiler:{version:string;wordBudget:null;profile?:'external';appearanceState?:ExternalAppearanceState;replacedAppearanceFields?:string[];checkpointWarnings?:string[];negativeWarnings?:string[];validationFindings?:import('./visual-validation.ts').VisualFinding[];tokenDiagnostics?:ReturnType<typeof promptDiagnostics>}};

const fieldOrder:Record<string,string[]>={
  // The face comes before clothing, so a long description does not leave it out.
  character:['Ethnicity and race','Age','Physical appearance','Facial characteristics','Hair','Clothing','Accessories','Anatomy and proportions'],
  background:['Architecture','Location description','Environmental details','Lighting','Color palette','Landscape','Atmosphere'],
  // Relative scale describes handling (held, on a desk), which draws hands and furniture into a reference.
  object:['Shape','Construction','Components','Required components','Condition','Visibility','Placement','Orientation','Materials','Colors','Lighting','Emission','Illumination','Required text','Lettering','Reference composition','Composition'],
};
const animagineFieldOrder:Record<string,string[]>={character:['Ethnicity and race','Age','Facial characteristics','Clothing','Hair','Physical appearance','Accessories','Anatomy and proportions'],background:['Architecture','Location description','Environmental details','Lighting','Color palette','Landscape','Atmosphere'],object:['Materials','Colors']};
const framing:Record<string,string>={
  character:'one person, full body head to toe in frame, standing, neutral pose, plain studio background',
  background:'wide establishing view',
  object:'show the complete object without cropping',
};
const unwanted:Record<string,string>={
  character:'multiple people, duplicate person, character sheet, multiple views, cropped body, scenery, deformed anatomy, extra fingers',
  background:'split screen, multiple views',
  object:'person, people, hands, fingers, face, holding, room, scenery, unrelated objects',
};

// Instructions to an author or renderer, and internal ids, describe nothing a picture can show.
const instruction=/\b(?:do not|don't|keep|maintain|preserve|follow|ensure|infer|alter|consistent|fixed canon|specified by|the brief|throughout)\b|\b[a-z]+_[a-z0-9_]+\b/i;
const absent=/^(?:no|none|not)\b/i;
// A reference shows one moment; how someone changes during the story belongs to shots.
const overTime=/\b(?:becomes?|later|initially|at first|as events)\b/i;
/** Only wording that asks for lettering to be seen. "No text" or "text artifacts" do not count. */
export const requiresVisibleText=(text:string)=>/\b(?:headline|masthead|signage|sign (?:reading|saying)|labell?ed|lettering|inscription|text (?:message|reading|saying)|reads?|written|message)\b/i.test(text)||/[“"][^“”"]{3,}[”"]/.test(text);

const words=(value:string)=>value.split(/\s+/).filter(Boolean).length;
const tidy=(value:string)=>value.replace(/\s+/g,' ').replace(/[\s.;,]+$/,'').trim();
/** Whole sentences and semicolon clauses. A phrase is never cut. */
const clauses=(value:string)=>String(value??'').split(/(?:[.!?](?=\s|$)(?![”"])|;|\n)+/).map(tidy).filter(Boolean);

export function compileReferencePrompt({kind,name,description='',fields={},style='Illustrated',theme='',tags=false,face=false,profile='native'}:{face?:boolean;kind:string;name:string;description?:string;fields?:Record<string,string>;style?:string;theme?:string;tags?:boolean;profile?:'native'|'external'}):ReferencePrompt{
  const type=Object.hasOwn(framing,kind)?kind:'object';
  const technique=resolveRenderingStyle(style,{people:type==='character',assetType:face?'face':type==='background'?'environment':type==='object'?'object':'character'});
  const styleText=[style,...technique?.positivePhrases??[],technique?.assetGuidance??''].map(s=>s.trim()).filter(Boolean);
  const styleWords=[...new Set(styleText.filter(Boolean))],lighting=resolveLightingDirection(fields,theme?'frame':type==='background'?'environment':type==='object'?'object':'character'),atmosphere=[...new Set([tidy(theme),lighting.guidance,'detailed texture'].filter(Boolean))].filter(x=>!styleWords.includes(x));
  const shot=face?'one person, head and shoulders portrait, front view, face clearly visible, plain studio background':type==='object'&&technique?.photographic?framing[type]!.replace('plain studio background','product photograph, plain studio background'):framing[type]!;
  const authored=description+' '+Object.values(fields).join(' ');
  const visibleText=requiresVisibleText(authored);
  // A page or frame that carries a photograph needs the face in it.
  const showsPicture=type==='object'&&/\b(?:photo|photograph|portrait|picture)\b/i.test(name+' '+authored);
  const composition=resolveReferenceComposition(type,description,fields,visibleText);
  const objectComposition=technique?.photographic&&!composition.installed?composition.positive.replace(/plain neutral studio background/i,'product photograph, plain neutral studio background'):composition.positive;
  const effectiveShot=type==='background'?composition.positive:type==='object'?objectComposition:shot;
  const tail=[effectiveShot,...atmosphere].join(', ')+(visibleText?'':', no text');
  const head=profile==='external'&&tags?'masterpiece, best quality':'';

  const detail:Part[]=(face?['Ethnicity and race','Age','Facial characteristics','Hair','Physical appearance']:(tags?animagineFieldOrder[type]:fieldOrder[type])!).map(label=>({label,value:fields[label]??''}));
  // A character description tells the story and can pull scenery into the picture, so authored appearance wins.
  const described=['Physical appearance','Clothing','Hair'].some(label=>fields[label]?.trim());
  const summary:Part={label:'Description',value:description||name};
  const parts=type!=='character'?[summary,...detail]:described?detail:[...detail,summary];
  // The style is reserved before any authored detail, so a long description cannot displace it.
  const look=styleWords.join(', ');
  // Keep every eligible authored clause. Estimates are diagnostic only; no CLIP tokenizer runs here.
  const kept:string[]=[],keptParts:Part[]=[],omitted:string[]=[],filtered:{field:string;reason:string}[]=[],seen=new Set<string>();
  // An object's name says what it is ("Blue Bicycle Bell"); a description often says only whose it is.
  const title=type==='object'?tidy(name):'';
  if(title){seen.add(title.toLowerCase());kept.push(title);keptParts.push({label:'Identity',value:title});}
  for(const {label,value} of parts){
    for(const clause of clauses(value)){
      const reason=instruction.test(clause)?'Instruction describes how to preserve or generate the image, not visible content':absent.test(clause)?'Explicit absence statement is not rendered as positive visual content':overTime.test(clause)?'Temporal narrative spans multiple states and cannot describe one static reference':null;
      if(reason){filtered.push({field:label,reason});continue;}
      const key=clause.toLowerCase();
      if(seen.has(key))continue;
      seen.add(key);kept.push(clause);keptParts.push({label,value:clause});
    }
  }
  // Without any authored detail the name is the only identity available.
  if(!kept.length)kept.push(tidy(name));
  // Subject first, then the technique: image models weigh the opening words most.
  // After about twenty words of subject; a short subject is never split and is followed by its framing as before.
  const closing=[...atmosphere,...(visibleText?[]:['no text'])];
  const primaryLabels=type==='character'?new Set(['Ethnicity and race','Age','Physical appearance','Facial characteristics','Identity']):type==='background'?new Set(['Architecture','Location description','Spatial layout','Description','Identity']):new Set(['Description','Identity','Shape','Construction','Components','Required components']);
  const lightingLabels=new Set(['Lighting','Emission','Illumination','Lighting direction','Lighting intensity','Time of day','Atmosphere']);
  const identityParts=keptParts.filter(part=>primaryLabels.has(part.label)).map(part=>part.value);
  const lightingParts=keptParts.filter(part=>lightingLabels.has(part.label)).map(part=>part.value);
  const remainingParts=keptParts.filter(part=>!primaryLabels.has(part.label)&&!lightingLabels.has(part.label)).map(part=>part.value);
  const nativeSdxl=tags===false&&profile==='native',nativeAnimagine=tags===true&&profile==='native';
  const assembled=nativeSdxl?assembleSdxlReferencePrompt({identity:type==='object'?[...identityParts,...remainingParts]:identityParts,style:styleWords,remainingIdentity:type==='object'?[]:remainingParts,composition:[effectiveShot],lightingAndAtmosphere:[...lightingParts,...closing]}):nativeAnimagine?assembleAnimagineReferencePrompt({kind:type==='character'?(face?'face':'character'):type==='background'?'background':'object',name:keptParts.some(p=>p.label==='Identity')&&type==='object'?name:type==='character'?name:'',identity:[...keptParts.filter(p=>p.label!=='Identity').map(p=>p.value)],style:styleWords,composition:[effectiveShot],lighting:[...lightingParts,...closing],visibleText,styleNegative:technique?.negativePhrases,compositionNegative:composition.negative}).positive:(()=>{
    let split=0,count=0;while(split<kept.length&&count<20)count+=words(kept[split++]!);
    return split<kept.length?[...kept.slice(0,split),look,...kept.slice(split),effectiveShot,...closing].join(', '):[...kept,effectiveShot,look,...closing].join(', ');
  })();
  const positive=[head,assembled].filter(Boolean).join(', ');
  const negative=nativeAnimagine?assembleAnimagineReferencePrompt({kind:type==='character'?(face?'face':'character'):type==='background'?'background':'object',name,identity:[],style:[],composition:[],lighting:[],visibleText,styleNegative:technique?.negativePhrases,compositionNegative:composition.negative}).negative.split(', '):[
    technique?.photographic?'anime, manga, cartoon rendering':'',
    technique?.negative??'',face?'multiple people, duplicate person, character sheet, multiple views, full body, hidden face, scenery, deformed eyes':(type==='background'||type==='object'?[...composition.negative,'split screen','multiple views'].join(', '):unwanted[type]),'collage, comic panels, lowres, watermark',visibleText?'':'text',
    style==='Watercolor'||style==='Pixel Art'?'':'blurry',
  ].join(',').split(',').map(s=>s.trim()).filter(s=>s&&!(showsPicture&&s==='face')&&!(visibleText&&/\b(?:text|lettering|words)\b/i.test(s)));
  const checkpointWarnings=tags&&!['Anime','2D Cartoon'].includes(style)?[`Animagine XL 3.1 is registered for Anime and 2D Cartoon, while this reference uses ${style}; the selected style and checkpoint were preserved.`]:[];
  // The native compiler record keeps its exact shape: it is stored with generated pictures and read by approval checks.
  const finalNegative=[...new Set(negative)].join(', '),diagnostics=promptDiagnostics(positive,finalNegative,{priorityOrder:[...primaryLabels,...lightingLabels],omissions:filtered});
  return {positive,negative:finalNegative,omitted,visibleText,compiler:{version:referenceCompilerVersion,wordBudget:null,...(profile==='external'?{profile:'external' as const}:{}),tokenDiagnostics:diagnostics,...(checkpointWarnings.length?{checkpointWarnings}:{})}};
}

export type ReferencePromptInput={face?:boolean;kind:string;name:string;description?:string;fields?:Record<string,string>;style:string;theme?:string;prompt?:string|null;negative?:string|null;appearanceState?:ExternalAppearanceState};

/**
 * The reference prompt for one asset. The native profile is matched against saved pictures and must not change for unchanged inputs.
 * The external profile is copied for an outside image generator: same identity, style and composition, no word budget.
 */
export function referencePromptPlan(input:ReferencePromptInput,{profile='native',model='sdxl'}:{profile?:'native'|'external';model?:string}={}):ReferencePrompt&{identity:{appearance:Record<string,string>}}{
  // Both native and external reference paths adapt the same approved source facts.
  const appearance=resolveAppearanceState(input.fields??{},input.description??'',input.appearanceState);
  const context=resolveReferenceVisualContext({...input,assetType:input.kind,fields:appearance.fields,description:appearance.description,appearanceState:input.appearanceState});
  const fields=context.source.fields;
  const built=compileReferencePrompt({face:!!input.face,kind:input.kind,name:context.asset.name,description:context.source.description,fields,style:context.style.name,theme:input.theme??'',
    tags:model==='animagine',profile});
  // A hand-written prompt is used as written, apart from a specified ethnicity it does not mention.
  const ethnicity=(fields['Ethnicity and race']??'').split(/[;.\n]/)[0]?.trim()??'';
  const prompt=input.prompt??null;
  const manual=prompt&&ethnicity&&!prompt.toLowerCase().includes(ethnicity.toLowerCase())?ethnicity+', '+prompt:prompt;
  const stateText=input.appearanceState?[input.appearanceState.appearance,input.appearanceState.clothing].filter(Boolean).join('; '):'';
  const positive=manual??(stateText?`${stateText}, ${built.positive}`:built.positive);
  const negativeResolution=resolveReferenceNegative({kind:input.kind,name:input.name,description:input.description??'',fields,style:input.style,visibleText:built.visibleText,manual:input.negative});
  const validationFindings=validateReferenceVisual({kind:input.kind,subjectId:input.appearanceState?.identityId??input.name,name:input.name,description:appearance.description,fields:appearance.fields,style:input.style,positive,negative:input.negative??built.negative,appearanceResolved:!!input.appearanceState,visibleText:built.visibleText});
  return {positive,negative:input.negative??built.negative,omitted:manual?[]:built.omitted,visibleText:built.visibleText,
    compiler:{...built.compiler,...(negativeResolution.warnings.length?{negativeWarnings:negativeResolution.warnings}:{}),...(validationFindings.length?{validationFindings}:{}),...(input.appearanceState?{appearanceState:input.appearanceState,replacedAppearanceFields:appearance.replacedFields}:{})},identity:{appearance:fields}};
}
