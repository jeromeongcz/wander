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
  'Entire Shot — Interactive Sequential Image Generation','1. Generation Rules','2. Reference Roles','3. Visual Continuity','4. Project Settings','5. Artistic Direction',
  '6. Required Approved References','7. Image Requests','8. Interactive Execution','9. Quality Review','10. Output Requirements','11. ZIP Packaging','12. Begin Execution',
] as const;

const INTRO='Generate the requested opening frame and keyframes as individual images representing consecutive moments within the same continuous cinematic shot.';

const RULES=[
  '- Reuse all attached approved environment, character, and object references.',
  '- Generate the opening frame first unless an approved opening frame is already attached.',
  '- Use the accepted opening frame as the permanent master editing foundation for every keyframe.',
  '- Use the preceding accepted keyframe as a secondary motion continuity reference.',
  '- Apply the complete target visual state of the current image.',
  '- Generate exactly one standalone image per operation.',
  '- Never regenerate approved references or create additional environment images.',
  '- Never combine multiple visual states into one image.',
  '- Generate only the current requested image and wait for my approval before continuing.',
];

const ROLES=[
  '- Environment: Preserve location identity, architecture, layout, and environmental appearance.',
  '- Characters: Preserve facial identities, body proportions, costumes, and accessories.',
  '- Objects: Preserve appearance, proportions, materials, and distinguishing features.',
  '- Opening frame: Establish the permanent master shot composition.',
  '- Previous accepted keyframe: Guide movement and interaction continuity.',
  '- Current visual state: Determine the required positions, poses, expressions, actions, and camera framing.',
  '',
  'Explicitly authored positions, poses, and appearance states take precedence over those depicted in the approved references.',
];

const CONTINUITY=[
  'Preserve all unaffected surroundings, architecture, stationary objects, character identities, costumes, accessories, lighting, and rendering style.',
  'Modify only what the current visual state requires.',
  'Restore previously obstructed surroundings using the approved environment reference and established opening-frame composition.',
  'Use masked editing whenever supported.',
  'Maintain natural movement progression, clearly readable actions, anatomically plausible poses, and consistent character-object interactions.',
  'Apply only explicitly authored camera changes while preserving physical spatial relationships. When no camera change is requested, retain the preceding accepted frame\'s camera composition.',
  'Do not:',
  '',
  '- Redesign the environment.',
  '- Relocate stationary objects.',
  '- Reset characters to their opening positions.',
  '- Repeat earlier poses when movement is required.',
  '- Introduce actions belonging to future visual states.',
  '- Introduce unrequested characters, objects, or visual changes.',
];

const INTERACTIVE=[
  'Generate one requested image at a time in chronological order.',
  'For each image operation, use only the current visual-state instructions and relevant references.',
  'After generating an image:',
  '',
  '1. Display the generated image.',
  '2. Identify its image number, timestamp, and assigned filename.',
  '3. Briefly report any noticeable continuity or action issues.',
  '4. Stop and wait for my command.',
  '',
  'Recognize the following commands:',
  '',
  '- NEXT / MOVE ON / 👍 — Accept the current image and generate the next requested image. If the current image is the final requested image, accept it and export the ZIP archive.',
  '- ACCEPT — Accept the current image without advancing.',
  '- RETRY / 👎 — Regenerate only the current image using its original instructions.',
  '- CORRECT: [instructions] — Generate a corrected version of the current image using the supplied correction.',
  '- STATUS — Report accepted, pending, and remaining images.',
  '- EXPORT — Package all accepted requested images into the assigned ZIP archive.',
  '',
  'Recognize commands regardless of capitalization.',
  'A thumbs-up emoji sent as a chat message is equivalent to NEXT or MOVE ON.',
  'Do not automatically advance, retry, or regenerate images without my instruction.',
  'Retain the supplied references, opening frame, visual-state instructions, accepted images, original numbering, and assigned filenames throughout the conversation.',
  'Never use rejected images as continuity references.',
  'Never regenerate previously accepted images without explicit authorization.',
];

const REVIEW=[
  'Review each generated image for:',
  '',
  '- Correct visual state and intended action.',
  '- Character identities, costumes, and accessories.',
  '- Character positions, poses, and expressions.',
  '- Object appearance, placement, and interactions.',
  '- Environment and spatial continuity.',
  '- Camera framing and perspective.',
  '- Lighting and rendering consistency.',
  '- Required aspect ratio.',
  '',
  'Compare the result against the approved opening frame, relevant approved references, preceding accepted image, and current visual-state instructions.',
  'Briefly report material issues without lengthy explanations.',
  'Allow me to decide whether to accept, retry, or correct the image.',
  'Do not perform automatic retries.',
  'If a required reference or previously accepted image becomes inaccessible, stop and request the necessary attachment.',
];

const BEGIN=[
  'Execute the actual image generation or editing operation for the first requested visual state only.',
  'Do not submit this entire instruction package to the image generator as a single artwork request.',
  'Display the generated result and wait for my command.',
  'Do not generate the remaining images until instructed.',
  'Begin now.',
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
    [set(options.artisticDirection),'Apply only artistic instructions relevant to the current shot.','Maintain consistent visual style, color palette, lighting, shading, textures, atmosphere, and rendering quality.'],
    [...(references.length?references.map(item=>item.kind==='opening'
        ?`- ${item.file} — the approved opening frame (image 1): use it as the master composition and do not generate it again`
        :`- ${item.file} — ${clean(item.name)} (${item.kind} reference)`):['No approved reference images are saved for this shot.']),'',
      'Use the attached references for their assigned purposes.',
      'Do not reproduce reference-sheet compositions, poses, or neutral backgrounds unless explicitly requested.',
      'If an approved opening frame is attached, retain it unchanged and begin with the first requested keyframe.',
      'If a required reference is missing, stop and request it. Do not invent substitutes.'],
    [...requests.flatMap((item,at)=>[...(at?['']:[]),...shotImageBlock(item.state,item.index,item.file)]),'',
      'Follow each request\'s assigned filename, timestamp, visual state, camera framing, visible subjects, and preservation instructions.',
      'Do not generate additional or unrequested visual states.'],
    INTERACTIVE,REVIEW,
    ['Generate one standalone, full-canvas, opaque PNG image per requested visual state.',
      'Preserve the required aspect ratio and original generated dimensions.',
      'Do not produce:','',
      ...list(['Storyboards or collages.','Grids or contact sheets.','Split screens or multiple panels.','Borders or captions.','Timestamps or unwanted text.','Watermarks.','Additional environment or reference images.']),'',
      'Use the exact assigned filename for every image:',`${stem}-img-<image number>.png`,
      'Preserve original image numbering:','',
      ...list(['Image 1 represents the opening frame.','Image 2 represents the first keyframe.','Subsequent images represent their corresponding keyframes.']),'',
      'Do not renumber images when generating only missing or selected visual states.'],
    ['When the final requested image is accepted, or when I issue the EXPORT command, package all accepted requested images into:',`${stem}.zip`,
      'Include only the final accepted images requested in this session.',
      'Do not include:','',
      ...list(['Existing approved references.','Previously approved opening frames that were not requested for generation.','Rejected candidates.','Unrequested images.','Validation reports.']),'',
      'Preserve the exact assigned filenames and original generated dimensions.',
      'Do not resize, crop, combine, or modify images during packaging.',
      'Verify that every included image corresponds to its assigned visual state.',
      'Provide the ZIP download link when packaging is supported.',
      'If exporting an incomplete sequence, clearly identify the remaining images.',
      'If packaging is unavailable, provide the accepted images individually using their assigned filenames.',
      'Do not claim that an archive has been created unless it actually exists.'],
    BEGIN,
  ];
  const [title,...headings]=SHOT_PROMPT_HEADINGS;
  return [title,INTRO,'',...sections.flatMap((section,index)=>[headings[index]??'',...section,''])].join('\n').trimEnd()+'\n';
}
