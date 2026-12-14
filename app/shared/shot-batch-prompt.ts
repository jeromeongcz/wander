import {shotFileStem,type ShotFileId} from './shot-file-names.ts';

/** One picture of a shot, in the order the shot plays. */
export type ShotBatchState={opening:boolean;at:number;description:string;framing?:string;focus?:string;subjects?:string[];preserve?:string};
export type ShotBatchOptions={
  aspectRatio?:string;renderingStyle?:string;artisticDirection?:string;references?:{file:string;name:string;kind:string}[];
  projectName?:string;sceneTitle?:string;shotTitle?:string;seconds?:number;files?:ShotFileId;
};

const clean=(value?:string)=>(value??'').replace(/\s+/g,' ').trim();
/** One full stop at the end, however the source text ended. */
const sentence=(value:string)=>value.replace(/[.!?]+$/,'')+'.';
const list=(items:string[])=>items.map(item=>'- '+item);

/** Section titles, so a screen showing the whole text can set them apart. */
export const SHOT_PROMPT_HEADINGS=[
  'Entire Shot — Sequential Image Generation','Generation Rules','Reference Roles','Visual Continuity','Project Settings','Artistic Direction',
  'Required Approved References','Image Requests','Validation','Output Requirements','ZIP Packaging','Begin Execution',
] as const;

const INTRO='Generate the requested opening frame and keyframes as separate images representing consecutive moments within the same continuous cinematic shot.';

const RULES=list([
  'Reuse all attached approved environment, character, and object references.',
  'Generate the opening frame first unless an approved opening frame is already attached.',
  'Use the opening frame as the permanent master editing foundation for every keyframe.',
  'Use the preceding accepted keyframe as a secondary motion continuity reference.',
  'Apply the complete target visual state of the current image.',
  'Execute one independent image generation or editing operation per requested visual state, in chronological order.',
  'Submit only the current image instructions and relevant references to each operation.',
  'Never regenerate approved references or create additional environment images.',
  'Never combine multiple visual states into a single image.',
]);

const ROLES=[
  ...list([
    'Environment: Preserve location identity, architecture, layout, and environmental appearance.',
    'Characters: Preserve facial identities, body proportions, costumes, and accessories.',
    'Objects: Preserve appearance, proportions, materials, and distinguishing features.',
    'Opening frame: Establish and preserve the master shot composition.',
    'Previous accepted keyframe: Guide movement and interaction continuity.',
    'Current visual state: Determine the required positions, poses, expressions, actions, and camera framing.',
  ]),
  '',
  'Explicitly authored positions, poses, and appearance states take precedence over those depicted in the approved references.',
];

const CONTINUITY=[
  'Preserve all unaffected surroundings, architecture, stationary objects, character identities, costumes, accessories, lighting, and rendering style.',
  'Modify only what the current visual state requires.',
  'Restore previously obstructed surroundings using the approved environment reference and established opening-frame composition.',
  'Use masked editing whenever supported.',
  'Maintain natural movement progression, readable actions, anatomically plausible poses, and consistent character-object interactions.',
  'Apply only explicitly authored camera changes while preserving physical spatial relationships. If no camera change is requested, retain the preceding accepted frame\'s camera composition.',
  'Do not repeat earlier poses when movement is required or introduce unrequested visual changes.',
];

const VALIDATION=[
  'Before proceeding to the next image, verify:',
  '',
  ...list([
    'Correct visual state and intended action.',
    'Character identities, costumes, and accessories.',
    'Object appearance, placement, and interactions.',
    'Environment and spatial continuity.',
    'Camera framing and perspective.',
    'Lighting and rendering consistency.',
    'Required aspect ratio.',
  ]),
  '',
  'Compare each result against the approved references, opening frame, preceding accepted image, and current visual-state instructions.',
  'Accept minor texture variations that do not materially affect continuity.',
  'Reject significant continuity errors.',
  'Retry only the affected image, with a maximum of two additional attempts.',
  'Never use rejected images as continuity references or regenerate previously accepted images.',
  'If material continuity cannot be maintained, stop and report the failed request and remaining images.',
];

const BEGIN=[
  'Execute the actual image generation or editing operations.',
  'Generate each requested image individually and chronologically.',
  'Do not submit this entire instruction package to the image generator as a single artwork request.',
  'Begin with the first requested visual state.',
];

/** One picture's block: its number and time, its filename, then what it shows and must keep. */
export function shotImageBlock(state:ShotBatchState,index:number,file?:string):string[]{
  const lines=[`IMAGE ${index+1} — ${state.opening?'Opening Frame':'Keyframe'} (${state.at.toFixed(2)}s)`];
  if(file)lines.push(`Filename: ${file}`);
  const description=clean(state.description);if(description)lines.push(description);
  const framing=clean(state.framing);if(framing)lines.push(`Framing: ${sentence(framing)}`);
  const focus=clean(state.focus);if(focus)lines.push(`Visual focus: ${sentence(focus)}`);
  const subjects=(state.subjects??[]).map(clean).filter(Boolean);if(subjects.length)lines.push(`Visible subjects: ${sentence(subjects.join(', '))}`);
  const preserve=clean(state.preserve);if(preserve)lines.push(`Keep: ${sentence(preserve)}`);
  return lines;
}

/** The whole-shot prompt. With an approved opening frame attached, that picture is not requested again and the others keep their numbers. Empty when the shot has no states. */
export function shotBatchPrompt(states:readonly ShotBatchState[],options:ShotBatchOptions={}):string{
  if(!states.length)return '';
  const stem=options.files?shotFileStem(options.files):'shot';
  const references=options.references??[];
  const approved=references.find(item=>item.kind==='opening');
  const requests=states.map((state,index)=>({state,index,file:`${stem}-img-${index+1}.png`})).filter(item=>!(approved&&item.state.opening));
  const set=(value?:string)=>clean(value)||'Not set in the project';
  const sections:(readonly string[])[]=[
    RULES,ROLES,CONTINUITY,
    [`Project: ${set(options.projectName)}`,`Project suffix: ${options.files?.suffix??'Not set in the project'}`,
      `Scene: ${options.files?.scene??'?'} — ${set(options.sceneTitle)}`,`Shot: ${options.files?.shot??'?'} — ${set(options.shotTitle)}`,
      `Shot duration: ${options.seconds===undefined?'Not set in the project':options.seconds.toFixed(2)+'s'}`,
      `Aspect ratio: ${clean(options.aspectRatio)||'16:9'}`,`Rendering style: ${set(options.renderingStyle)}`,`Requested images: ${requests.length}`],
    [set(options.artisticDirection),'Apply only artistic instructions relevant to the current shot.','Maintain consistent visual style, color palette, lighting, shading, textures, and rendering quality.'],
    [...(references.length?references.map(item=>item.kind==='opening'
        ?`- ${item.file} — the approved opening frame (image 1): use it as the master composition and do not generate it again`
        :`- ${item.file} — ${clean(item.name)} (${item.kind} reference)`):['No approved reference images are saved for this shot.']),'',
      'Use the attached references for their assigned purposes.',
      'Do not reproduce reference-sheet compositions, poses, or neutral backgrounds unless explicitly requested.',
      'If any required reference is missing, stop and request it. Do not invent substitutes.'],
    [...requests.flatMap((item,at)=>[...(at?['']:[]),...shotImageBlock(item.state,item.index,item.file)]),'',
      'Follow each request\'s assigned filename, timestamp, visual state, camera framing, visible subjects, and preservation instructions.',
      'Do not generate additional visual states.'],
    VALIDATION,
    ['Generate one standalone, full-canvas, opaque PNG image per requested visual state.',
      'Preserve the required aspect ratio and original generated dimensions.',
      'No storyboards, collages, grids, split screens, borders, timestamps, unwanted text, or watermarks.',
      'Use the exact assigned filename for each image:',`${stem}-img-<image number>.png`,
      'Preserve the original image numbering:','',
      ...list(['Image 1 represents the opening frame.','Image 2 represents the first keyframe.','Subsequent images represent their corresponding keyframes.']),'',
      'Do not renumber images when generating only missing or selected visual states.'],
    ['After all requested images have been successfully generated and validated, package them into:',`${stem}.zip`,
      'Include only the final accepted images requested in this batch.',
      'Do not include approved references, rejected candidates, unrequested images, or validation reports.',
      'Do not resize, crop, combine, or modify images during packaging.',
      'Provide the ZIP download link when packaging is supported.',
      'If packaging is unavailable, provide the accepted images individually using their assigned filenames.'],
    BEGIN,
  ];
  const [title,...headings]=SHOT_PROMPT_HEADINGS;
  return [title,INTRO,'',...sections.flatMap((section,index)=>[headings[index]??'',...section,''])].join('\n').trimEnd()+'\n';
}
