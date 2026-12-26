import {migrateVisualConfig} from '../shared/image-generation-v2.ts';

/** The line every AI confirmation starts with: what the answer will be made for. */
export function follows(config:{renderingStyle?:string;world3d?:string|null}|undefined){
  return `Follows your selection: ${migrateVisualConfig((config??{}) as never).renderingStyle}, ${config?.world3d||'no 3D world'}.`;
}
