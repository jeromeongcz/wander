import {nativePromptMaxCharacters} from './native-prompt-limits.ts';
import {excludedByNegative,negativeConflict} from './style-conflicts.ts';
/** The project's rendering style is not part of the editable instructions: whatever a prompt was edited, corrected or
 * copied from, it is dispatched with the selected style and without another style's wording. Local text only. */
import {renderingStyleRegistry,resolveRenderingStyle} from './rendering-styles.ts';

const phrases=(value:string)=>value.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
type Piece={text:string;joint:string};
const split=(value:string):Piece[]=>{
  const parts=value.split(/(,\s*|\n+)/),out:Piece[]=[];
  for(let i=0;i<parts.length;i+=2)if(parts[i]!.trim())out.push({text:parts[i]!.trim(),joint:parts[i+1]??''});
  return out;
};
const join=(pieces:Piece[])=>pieces.map((p,i)=>p.text+(i<pieces.length-1?p.joint||', ':'')).join('');
const key=(text:string)=>text.toLowerCase().replace(/[.;]+$/,'');

/** Styles other than the selected one whose wording the text carries: a labelled style line, or two of its phrases. */
function staleStyles(pieces:Piece[],selected:string){
  const keys=pieces.map(p=>key(p.text)),own=new Set(phrases(resolveRenderingStyle(selected)!.positive));
  return renderingStyleRegistry.filter(style=>{
    if(style.name===selected)return false;
    const name=style.name.toLowerCase();
    if(keys.some(k=>k.startsWith('rendering style: '+name+';')||k==='rendering style: '+name))return true;
    const theirs=phrases(style.positive).filter(x=>!own.has(x)),found=theirs.filter(x=>keys.includes(x)).length;
    return found>=2||found===1&&keys.includes(name);
  });
}

export function protectStyle(positive:string,negative:string,styleName:string,{edited=false,limit=nativePromptMaxCharacters,people=true}={}){
  const style=resolveRenderingStyle(styleName,{people});
  if(!style)return {positive,negative,notes:[] as string[],conflicts:[] as string[]};
  const notes:string[]=[];
  let pieces=split(positive),unwanted=split(negative);
  // Only edited or copied wording can carry an old style; compiled prompts come from the selected one.
  const stale=edited?staleStyles(pieces,style.name):[];
  if(stale.length){
    const drop=new Set(stale.flatMap(s=>[s.name.toLowerCase(),...phrases(s.positive)]).filter(x=>!phrases(style.positive).includes(x)));
    pieces=pieces.filter(p=>!drop.has(key(p.text))&&!stale.some(s=>key(p.text).startsWith('rendering style: '+s.name.toLowerCase())));
    // Photographic styles also had the compilers exclude drawn looks; those exclusions leave with them.
    const drawn=stale.some(s=>resolveRenderingStyle(s.name)!.photographic)&&!style.photographic?['anime','manga','cartoon rendering']:[];
    const old=new Set([...stale.flatMap(s=>phrases(s.negative)),...drawn].filter(x=>!phrases(style.negative).includes(x)));
    unwanted=unwanted.filter(p=>!old.has(key(p.text)));
    notes.push('Wording from the '+stale.map(s=>s.name).join(', ')+' style was removed. This project uses '+style.name+'.');
  }
  const text=join(pieces).toLowerCase();
  // Every phrase of the style must be there; one of them is not protection.
  const absent=style.positivePhrases.filter(x=>!text.includes(x.toLowerCase()));
  if(absent.length){
    pieces.splice(Math.min(1,pieces.length),0,{text:'Rendering style: '+style.name+'; '+absent.join(', '),joint:', '});
    if(pieces[0]&&pieces.length>1&&!pieces[0].joint)pieces[0]={...pieces[0],joint:', '};
    notes.push(absent.length===style.positivePhrases.length?'The project style, '+style.name+', was added to this prompt.':'Missing guidance for the project style, '+style.name+', was added to this prompt.');
  }
  const excluded=unwanted.map(p=>p.text).join(', ').toLowerCase();
  const missing=phrases(style.negative).filter(x=>!excluded.includes(x));
  if(missing.length)unwanted=[...unwanted.map((p,i)=>i===unwanted.length-1?{...p,joint:', '}:p),...missing.map(x=>({text:x,joint:', '}))];
  // Nothing is deleted to make room or to resolve a contradiction: it is reported, and the person revises it.
  const conflicts:string[]=[];
  const excluded2=excludedByNegative(join(unwanted),style.name);
  if(excluded2.length)conflicts.push(negativeConflict(excluded2,style.name));
  if(join(pieces).length>limit||join(unwanted).length>limit)conflicts.push('The prompt and the project style together are longer than '+limit+' characters. Shorten the prompt.');
  return {positive:notes.length?join(pieces):positive,negative:stale.length||missing.length?join(unwanted):negative,notes:[...notes,...conflicts],conflicts};
}
