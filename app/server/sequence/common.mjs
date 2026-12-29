import {createHash} from 'node:crypto';
import {CreativeError} from '../creative/providers.mjs';

export const err=(code,text)=>new CreativeError(code,text);
export const regenerate='Regenerate this scene to draw it as stickman.';
export const isSequencePlan=draft=>!!draft?.scenes?.some(s=>s.production?.shots?.some(q=>q.sequences?.length||q.stage));
/** The languages a cloned voice can narrate in, with the code the voice engine uses. Anything but English is an experiment. */
export const cloneLanguages={English:'en',Filipino:'tl'};
export const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
