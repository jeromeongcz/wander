import {CreativeError} from './creative/providers.mjs';
import {watermarkProblem} from '../shared/watermark.ts';

/** The watermark's text and shuffle number, as saved with a project and as sent with an export. */
export function watermarkInput(raw){
  if(!raw||typeof raw.text!=='string'||!Number.isInteger(raw.shuffle)||raw.shuffle<0||raw.shuffle>1e6)throw new CreativeError(400,'Send a watermark text and its shuffle number.');
  const text=raw.text.trim(),problem=watermarkProblem(text);
  if(problem)throw new CreativeError(400,problem);
  return {text,shuffle:raw.shuffle};
}
