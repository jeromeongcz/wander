/** One picture of a shot, in the order the shot plays. */
export type ShotBatchState={opening:boolean;at:number;description:string;framing?:string;focus?:string;subjects?:string[];preserve?:string};
export type ShotBatchOptions={aspectRatio?:string;renderingStyle?:string};

const clean=(value?:string)=>(value??'').replace(/\s+/g,' ').trim();
/** One full stop at the end, however the source text ended. */
const sentence=(value:string)=>value.replace(/[.!?]+$/,'')+'.';

const EXECUTION_RULES=[
  'Generate all requested images individually, starting with the opening frame, followed by each keyframe in chronological order.',
  '',
  '- Execute exactly one independent image generation request per visual state.',
  '- Complete the opening frame before generating any keyframes.',
  '- Generate exactly one standalone, full-canvas image per request.',
  '- Never submit multiple visual states to a single image generation operation.',
  '- Never combine images into a storyboard, collage, grid, or contact sheet.',
  '- Do not skip, merge, duplicate, or reorder requests.',
  '- If a required character, object or place reference is not attached, stop and ask me for that reference before generating that image. Do not invent a substitute.',
];

const PHASE_ONE=[
  'Generate the opening frame using its individual instructions and the attached approved character, environment, and object references.',
  'The opening frame must establish:',
  '',
  '- Character identities, facial features, and costumes.',
  '- Environment layout and architecture.',
  '- Object appearances and positions.',
  '- Camera perspective and composition.',
  '- Lighting, color palette, and atmosphere.',
  '- Rendering style and project aspect ratio.',
  '',
  'Once successfully generated, retain this opening frame as the permanent visual foundation for the entire shot.',
  'Do not proceed if the opening frame fails to generate.',
];

const PHASE_TWO=[
  'Generate each remaining keyframe individually and in chronological order.',
  'For every keyframe:',
  '',
  '- Use the generated opening frame as the primary visual foundation.',
  '- Use the immediately preceding generated image as a secondary motion continuity reference, where supported.',
  '- Continue using the approved character references to preserve identity.',
  '- Apply only the movement, pose, expression, positioning, and appearance changes specified in the current visual state.',
  '- Preserve all unaffected visual elements.',
  '- Maintain environment geometry, lighting, costumes, and object appearances.',
  '- Preserve camera perspective unless an explicit camera change is requested.',
  '- Do not copy the opening frame\'s poses when the current visual state requires movement.',
  '- Do not reset characters or objects to their original positions.',
  '- Make the intended action clearly visible.',
];

const VALIDATION=[
  'Before proceeding to the next request, check that the current image:',
  '',
  '- Is a single standalone image.',
  '- Matches the required aspect ratio.',
  '- Represents the intended visual state.',
  '- Preserves character and environment continuity.',
  '- Contains the required subjects and objects.',
  '- Does not introduce unintended changes.',
  '',
  'If a generation fails, retry only the affected request. If completion is prevented by generation limits, report the remaining requests.',
];

const CLOSING='Begin by generating the opening frame only. After it is successfully generated, continue with each keyframe as an independent image generation operation, using the opening frame as the permanent visual foundation.';

/** One picture's block: its time, then what the picture shows and must keep. */
export function shotImageBlock(state:ShotBatchState,index:number):string[]{
  const lines=[`IMAGE ${index+1} — ${state.opening?'Opening Frame':'Keyframe'} (${state.at.toFixed(2)}s)`];
  const description=clean(state.description);if(description)lines.push(description);
  const framing=clean(state.framing);if(framing)lines.push(`Framing: ${sentence(framing)}`);
  const focus=clean(state.focus);if(focus)lines.push(`Visual focus: ${sentence(focus)}`);
  const subjects=(state.subjects??[]).map(clean).filter(Boolean);if(subjects.length)lines.push(`Visible subjects: ${sentence(subjects.join(', '))}`);
  const preserve=clean(state.preserve);if(preserve)lines.push(`Keep: ${sentence(preserve)}`);
  return lines;
}

/** The sequential entire-shot prompt: execution rules, the two phases, the global output requirements, validation, then one block per picture in order. Empty when the shot has no states. */
export function shotBatchPrompt(states:readonly ShotBatchState[],options:ShotBatchOptions={}):string{
  if(!states.length)return '';
  const aspect=clean(options.aspectRatio)||'16:9';
  const style=clean(options.renderingStyle)||'Not set in the project';
  const lines=[
    'Entire Shot — Sequential Image Generation','','Execution Rules',...EXECUTION_RULES,'',
    'Phase 1 — Generate the Opening Frame',...PHASE_ONE,'',
    'Phase 2 — Generate All Keyframes',...PHASE_TWO,'',
    'Global Output Requirements',
    `- Aspect ratio: ${aspect}`,
    `- Rendering style: ${style}`,
    '- Exactly one standalone image per request.',
    '- Complete full-frame cinematic composition.',
    '- Consistent character identities and visual quality.',
    '- Clear and readable character actions.',
    '- No storyboards, collages, panels, grids, borders, timestamps, text, or watermarks.','',
    'Generation Validation',...VALIDATION,'',
    'Image Requests',
  ];
  states.forEach((state,index)=>{lines.push(...shotImageBlock(state,index),'');});
  lines.push(CLOSING);
  return lines.join('\n')+'\n';
}
