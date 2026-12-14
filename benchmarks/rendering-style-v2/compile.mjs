// Local, deterministic: compiles prompts with the production compilers. No AI request, no image generation.
import {compileReferencePrompt} from '../../app/shared/reference-prompt.ts';
import {compileImagePrompt} from '../../app/shared/image-generation-v2.ts';
import {compileFullFrameVisual,formatCheckpointPrompt} from '../../app/server/sequence/visual-spec.mjs';
import {renderingStyleRegistry,renderingStyleByName} from '../../app/shared/rendering-styles.ts';

export const styles=renderingStyleRegistry.map(s=>s.name);
export const priorityStyles=['Anime','Graphic Novel','Semi-realistic','Stylized 3D','Painterly','2D Cartoon'];
// The two prompt shapes the stored frame prompts were compiled with: tag order for anime styles, plain sentences otherwise.
export const route=style=>({id:['Anime','2D Cartoon'].includes(style)&&renderingStyleByName(style)?.recommendedModels.includes('animagine')?'animagine':'sdxl'});
const traveler={name:'Traveler',kind:'character',fields:{Age:'early 30s',Clothing:'dark collared shirt',Hair:'short black hair'}};
export function compileFor(style){
  const model=route(style).id,tags=model==='animagine';
  const reference=kind=>compileReferencePrompt({kind,name:kind==='character'?'Traveler':kind==='background'?'Forest road':'Brass lantern',
    description:kind==='character'?'A traveler on a forest road':kind==='background'?'A narrow wet road between trees':'A small brass lantern',
    fields:kind==='character'?traveler.fields:{},style,tags});
  const keyframe=compileImagePrompt({subject:'Traveler',pose:'walking toward the house',perspective:'wide shot',style,kind:'character',role:'character',tags:style==='Anime'});
  const fullFrame=compileFullFrameVisual({
    shot:{shot:'Wide shot',fields:{Framing:'Wide shot'}},sequence:{method:'frames',poses:['0s - start'],fields:{}},scene:{art:'Rainy evening'},style:{},
    visual:{renderingStyle:style,visualTheme:'quiet unease'},state:'Traveler stands on the wet road facing the house',stateDirection:null,draft:{},
    subjects:[{kind:'character',subject:{name:'Traveler',identity:{id:'char_traveler',fields:traveler.fields}}}]});
  const dispatched=formatCheckpointPrompt(fullFrame.positive,{model,renderingStyle:style,fragments:fullFrame.compiler.resolvedSpecification.fragments,prioritizeSubject:true});
  return {style,model,reference:{character:reference('character'),background:reference('background'),object:reference('object')},keyframe,fullFrame:{...fullFrame,dispatched:dispatched.positive,strategy:dispatched.strategy}};
}
