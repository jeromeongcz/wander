import {splitShotNotes} from '../../shared/shot-notes.ts';
import {createHash} from 'node:crypto';
import {CreativeError,providers} from './providers.mjs';

// The project as the script AI is told about it. The saved notes never change.
export const scriptProject=(p,leaveOut)=>leaveOut===true?{...p,premise:splitShotNotes(p.premise).rest}:p;
export const projectContext=(p,continuity)=>[p.premise,p.kind,p.format,p.title,p.title_custom,continuity];
export const error=(status,message,code)=>new CreativeError(status,message,code);
// Largest prompt a repair batch may send. A repair batch carries the full scope of each shot it names.
export const repairPromptLimit=60_000;
export const parse=(v, fallback=null)=>v?JSON.parse(v):fallback;
export const stringify=JSON.stringify;
export const hash=obj=>createHash('sha256').update(stringify(obj)).digest('hex');
export const now=Date.now;
export const isObject=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
export const exactRoute=(catalog,value)=>{
  if(!isObject(value)||!providers.includes(value.provider)||typeof value.model!=='string'||typeof value.reasoning!=='string')
    throw error(400,'Select a provider, model and supported reasoning.');
  const offered=catalog.find(m=>m.id===value.model);
  if(!offered?.reasoning.includes(value.reasoning))throw error(400,'Selected model or reasoning is not available in the provider catalog.');
  return {provider:value.provider,model:value.model,reasoning:value.reasoning};
};
export function routeFor(routes,process){return routes.overrides[process]??routes.default;}
