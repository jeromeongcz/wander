/** Every AI request, first time or again, follows the artwork style and 3D world selected now.
 * A plan written under another style keeps that style's words in its art direction and descriptions; they are left out of what is sent. The saved plan is not changed here. */
import {migrateVisualConfig} from '../../shared/image-generation-v2.ts';
import {removedStyles,renderingStyles,resolveRenderingStyle} from '../../shared/rendering-styles.ts';
import {worldOf} from '../../shared/stick3d/looks.mjs';

const cartoons=['Cinematic Cartoon','Storybook Cartoon 3D','Cinematic Cartoon 3D'];
const directed=new Set(['Art style','Illustration technique','Shading technique','Texture preferences','Contrast','Character design rules','Environment design rules','Visual complexity','Positive prompt','Negative prompt','Visual restrictions','Physical appearance','Facial characteristics']);
const stick=/\bstick(?:man|men| ?figures?|[- ]limb(?:s|ed)?)\b|\bpale (?:circular|round) (?:heads?|faces?)\b|\bpale faces?\b|\bthin (?:articulated )?limbs\b/i,full=/\bfull arms and legs\b|\bcartoon people\b/i;
/** True when the words belong to a style other than the selected one. */
export function namesAnotherStyle(value,selected){
  // The selected name may hold a removed one: Storybook Cartoon is part of Storybook Cartoon 3D.
  // And Cinematic Cartoon is part of Cinematic Cartoon 3D.
  const longer=renderingStyles.filter(name=>name!==selected&&name.startsWith(selected)),text=longer.reduce((t,name)=>t.replaceAll(name,'\n'),String(value??'')).replaceAll(selected,'');
  return longer.some(name=>String(value??'').includes(name))||[...renderingStyles,...removedStyles].some(name=>name!==selected&&new RegExp('\\b'+name+'\\b','i').test(text))||(cartoons.includes(selected)?stick:full).test(text);
}
export function artField(key,value,selected){
  if(!directed.has(key)||typeof value!=='string'||!namesAnotherStyle(value,selected))return value;
  const style=resolveRenderingStyle(selected);
  if(key==='Art style')return selected;
  if(key==='Positive prompt')return style.positive;
  if(key==='Negative prompt')return style.negative;
  if(key==='Visual restrictions')return `Keep every person and setting in the ${selected} style.`;
  // Only the clauses about the other style go; "warm backgrounds" or "slim build" stay.
  return value.split(/(?<=[.;])\s+|,\s*/).filter(part=>!namesAnotherStyle(part,selected)).map(part=>part.replace(/^and\s+/i,'').trim()).filter(Boolean).join(', ').replace(/([.;]),/g,'$1');
}
export const artFields=(fields,selected)=>fields&&Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,artField(k,v,selected)]).filter(([,v])=>v!==''));
function walk(value,selected){
  if(Array.isArray(value))return value.map(v=>walk(v,selected));
  if(!value||typeof value!=='object')return value;
  if(typeof value.key==='string'&&typeof value.value==='string')return {...value,value:artField(value.key,value.value,selected)};
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,typeof v==='string'?artField(k,v,selected):walk(v,selected)]));
}
export function worldDirective(config){
  const world=worldOf(config?.world3d);
  return world?`Scenery chosen by the user (authoritative): the 3D world "${world.name}". People stay flat drawn figures standing in real 3D scenery. `+
    'A place is built as solid scenery from its shapes: draw each piece of furniture, tree or building as its own group of closed shapes, standing on y 0, complete with every leg, and apart from the others; hang windows, pictures, shelves and lamps on the wall without touching the furniture; give lamps a glow shape, because they light the room. \n':'';
}
/** What is sent to the provider in place of `prompt`. With nothing to correct and no 3D world it is the same text. */
export function followSelection(prompt,config){
  if(!config||typeof prompt!=='string')return prompt;
  const selected=migrateVisualConfig(config).renderingStyle,at=prompt.lastIndexOf('\n'),world=worldDirective(config);
  let out=prompt;
  try{
    const data=JSON.parse(prompt.slice(at+1)),clean=JSON.stringify(walk(data,selected));
    if(clean!==JSON.stringify(data))out=prompt.slice(0,at+1)+clean;
  }catch{/* Not a request that ends in data; the selected style is already stated in its words. */}
  if(cartoons.includes(selected))out=out.replace('data for a stickman scene','data for a cartoon scene').replace('stickman-style references','cartoon-style references');
  return world+out;
}
