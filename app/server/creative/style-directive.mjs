import {namesOtherTechnique} from '../../shared/style-conflicts.ts';
export {namesOtherTechnique};
// The selected rendering technique, stated at the start of every planning request. Wording only: no AI request is added,
// and nothing here is part of a saved plan's basis, so approvals are unaffected.
import {migrateVisualConfig} from '../../shared/image-generation-v2.ts';
import {resolveRenderingStyle,renderingStyles} from '../../shared/rendering-styles.ts';

const start='Rendering technique chosen by the user (authoritative): ';

const chosen=config=>config?migrateVisualConfig(config):null;

export function styleDirective(config,approvedArtFields){
  const visual=chosen(config),style=visual&&resolveRenderingStyle(visual.renderingStyle);
  if(!style)return '';
  return start+style.name+'. Use: '+style.positive+'. Avoid: '+style.negative+'. Write every visual direction for this technique and never name or imply another one, even if other art direction does. '+
    'Mood and atmosphere are separate from technique. This is visual direction only: it never changes narration or dialogue.\n';
}
export const withStyle=(prompt,config,approvedArtFields)=>styleDirective(config,approvedArtFields)+prompt;
/** The same request as worded before the directive, to recognise answers saved by an earlier release. */
export const withoutStyle=prompt=>prompt.startsWith(start)?prompt.slice(prompt.indexOf('\n')+1):prompt;

/** AI-proposed art direction may refine the technique, never replace it. */
export function alignArtFields(fields,config){
  const visual=chosen(config);
  if(!visual)return fields;
  const out={...fields};
  for(const key of ['Art style','Illustration technique','Shading technique','Texture preferences','Positive prompt'])
    if(key in out&&namesOtherTechnique(out[key],visual.renderingStyle)){
      if(key==='Art style')out[key]=visual.renderingStyle;else delete out[key];
    }
  return out;
}
