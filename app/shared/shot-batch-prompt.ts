/** One picture of a shot, in the order the shot plays. */
export type ShotBatchState={opening:boolean;at:number;description:string;framing?:string;focus?:string;subjects?:string[];preserve?:string};
export type ShotBatchOptions={aspectRatio?:string;renderingStyle?:string;artisticDirection?:string;references?:{file:string;name:string;kind:string}[]};

const clean=(value?:string)=>(value??'').replace(/\s+/g,' ').trim();
/** One full stop at the end, however the source text ended. */
const sentence=(value:string)=>value.replace(/[.!?]+$/,'')+'.';
const list=(items:string[])=>items.map(item=>'- '+item);

/** Section titles, so a screen showing the whole text can set them apart. */
export const SHOT_PROMPT_HEADINGS=[
  'Entire Shot — Sequential Image Generation','Execution Rules','Phase 1 — Generate the Opening Frame','Phase 2 — Strict Environment and Composition Lock',
  'Phase 3 — Generate All Keyframes Individually','Camera Continuity','Character Consistency','Object Continuity','Lighting and Rendering Consistency',
  'Global Output Requirements','Generation Validation','Failure and Retry Handling','Required Reference Attachments','Image Requests','Final Step — Package for Upload','Begin Execution',
] as const;

const EXECUTION_RULES=[
  'Generate all requested images individually, starting with the opening frame, followed by each keyframe in chronological order.',
  '',
  ...list([
    'Execute exactly one independent image generation request per visual state.',
    'Complete and validate the opening frame before generating any keyframes.',
    'Generate exactly one standalone, full-canvas image per request.',
    'Never submit multiple visual states to a single image generation operation.',
    'Never combine images into a storyboard, collage, grid, or contact sheet.',
    'Do not skip, merge, duplicate, or reorder requests.',
    'If a required character, object, or environment reference is missing, stop and request the missing reference.',
    'Do not invent substitute references.',
  ]),
];

const PHASE_ONE=[
  'Generate the opening frame using its individual instructions and all attached approved references.',
  'The opening frame must establish:',
  '',
  ...list([
    'Character identities and facial features.',
    'Character costumes, accessories, and proportions.',
    'Environment layout and architecture.',
    'Stationary object appearances, sizes, and positions.',
    'Camera position, perspective, and composition.',
    'Lighting direction, intensity, and shadows.',
    'Color palette, atmosphere, and rendering style.',
    'Project aspect ratio.',
  ]),
  '',
  'Follow the opening frame\'s authored composition and visual state while preserving the identity and design of the supplied references.',
  'Once successfully generated and validated, retain the opening frame as the permanent visual foundation for the entire shot.',
  'Do not proceed if the opening frame fails validation.',
];

const PHASE_TWO=[
  'Treat the generated opening frame as a locked background plate.',
  'For subsequent keyframes, use image editing rather than generating a new interpretation of the scene whenever the provider supports it.',
  'Preserve all unaffected stationary elements in their original positions, proportions, geometry, perspective, colors, textures, and lighting.',
  'Do not redesign, redraw, relocate, resize, or reinterpret:',
  '',
  ...list([
    'Buildings and architectural structures.',
    'Doors, windows, roofs, walls, and floors.',
    'Roads, pathways, stairs, and terrain.',
    'Trees, vegetation, and surrounding landscapes.',
    'Stationary objects and props.',
    'Background details.',
    'Lighting sources and environmental shadows.',
  ]),
  '',
  'Only modify the visual elements explicitly identified as changing in the current image request.',
  'When a character or moving object changes position, reconstruct the previously obstructed background to match the established environment.',
  'Where masked editing is supported, restrict editing to the necessary movement regions and preserve unaffected background pixels.',
  'The environment must appear to be the same physical location throughout the entire shot.',
];

const PHASE_THREE=[
  'Generate each remaining keyframe as a separate image editing or generation operation in chronological order.',
  'For every keyframe:',
  '',
  '1. Use the opening frame as the permanent environment and composition anchor.',
  '2. Use the immediately preceding valid image as the motion continuity reference.',
  '3. Use approved character references as identity anchors.',
  '4. Use approved object references to preserve object appearances.',
  '5. Apply the current visual state\'s authored changes.',
  '6. Preserve everything not explicitly requested to change.',
  '',
  'Do not:',
  '',
  ...list([
    'Reset characters to their opening positions.',
    'Reproduce previous poses when movement is required.',
    'Introduce unrequested actions.',
    'Introduce additional characters or objects.',
    'Change costumes or accessories.',
    'Redesign the environment.',
    'Change the artistic style.',
    'Add intermediate poses that are not requested.',
  ]),
  '',
  'Every image must represent the exact intended moment described in its individual instructions.',
];

const CAMERA=[
  'Maintain the opening frame\'s camera position, viewing direction, perspective, and framing unless the current visual state explicitly specifies a camera change.',
  'When an authored camera change is required:',
  '',
  ...list([
    'Preserve the same physical environment.',
    'Maintain architectural and spatial relationships.',
    'Preserve character and object positions in world space.',
    'Apply only the specified camera movement, angle, or framing change.',
    'Do not interpret a camera change as permission to redesign the environment.',
  ]),
];

const CHARACTERS=[
  'Preserve each approved character\'s:',
  '',
  ...list([
    'Facial identity and distinguishing features.',
    'Age and body proportions.',
    'Hair color, hairstyle, and length.',
    'Skin tone.',
    'Clothing design and colors.',
    'Accessories and carried objects.',
  ]),
  '',
  'Allow changes only to authored poses, expressions, gaze, orientation, movement, and appearance states.',
  'Ensure that character actions are clearly readable and anatomically plausible.',
];

const OBJECTS=[
  'Preserve the approved appearance, dimensions, materials, colors, and distinguishing features of every required object.',
  'Stationary objects must remain stationary.',
  'Moving objects must follow the authored action and maintain logical positions between visual states.',
  'Preserve object ownership and interaction continuity, including which character holds or touches an object.',
];

const LIGHTING=[
  'Maintain the established:',
  '',
  ...list([
    'Lighting direction and intensity.',
    'Environmental color temperature.',
    'Shadow characteristics.',
    'Color palette.',
    'Linework and shading techniques.',
    'Surface textures.',
    'Atmospheric conditions.',
    'Rendering quality.',
  ]),
  '',
  'Lighting may respond naturally to character movement, but stationary lighting sources must not change unless explicitly requested.',
];

const OUTPUT=list([
  'Exactly one standalone image per request.',
  'Complete full-frame cinematic composition.',
  'Consistent visual quality.',
  'Clearly readable subjects and intended actions.',
  'No storyboards.',
  'No collages.',
  'No split screens.',
  'No contact sheets.',
  'No multiple panels.',
  'No borders.',
  'No timestamps.',
  'No unwanted text.',
  'No watermarks.',
]);

const VALIDATION=[
  'Before proceeding to the next image, verify that the current output:',
  '',
  ...list([
    'Contains exactly one standalone image.',
    'Matches the required aspect ratio.',
    'Represents the correct visual state.',
    'Contains all required visible subjects and objects.',
    'Preserves approved character identities.',
    'Preserves character costumes and accessories.',
    'Preserves object appearances.',
    'Maintains environment geometry.',
    'Maintains stationary object positions.',
    'Maintains camera continuity.',
    'Maintains lighting and rendering style.',
    'Clearly depicts the intended movement or action.',
    'Does not introduce unintended visual changes.',
  ]),
  '',
  'Compare every keyframe against both the opening frame and the immediately preceding valid keyframe.',
];

const RETRY=[
  'If a generated image fails validation:',
  '',
  ...list([
    'Reject the affected image.',
    'Retry only the affected image request.',
    'Reuse the original opening frame and approved references.',
    'Do not use the failed image as a continuity reference.',
    'Do not regenerate previously successful images.',
    'Do not continue to the next request until the current visual state passes validation.',
  ]),
  '',
  'If strict continuity cannot be maintained, stop and report the affected request.',
  'If generation limits prevent completion, report the successfully completed images and remaining requests.',
];

const PACKAGE=[
  'After the last image is generated and validated, put all of the images into one ZIP file for upload and give me the download link.',
  '',
  ...list([
    'Name each file by its image request number: IMAGE-1.png, IMAGE-2.png, and so on.',
    'Include one file for every image request, the final accepted version only. Put nothing else in the ZIP.',
    'Keep each image at its generated size. Do not resize, crop, combine or add transparency.',
    'If you cannot create a ZIP, say so and give me each image separately with those file names.',
  ]),
];

const BEGIN=[
  'Generate the opening frame only in the first image generation operation.',
  'After the opening frame successfully passes validation, generate the next keyframe using the opening frame as the permanent visual foundation.',
  'Continue processing each subsequent visual state individually.',
  'Never send this entire instruction package to the image generator as a single artwork request.',
  'The final result must consist of separate, chronologically ordered, full-resolution images that appear to be consecutive moments within the same continuous cinematic shot.',
];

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

/** The whole-shot prompt: rules, the three phases, continuity, validation, the reference files to attach, then one block per picture. Empty when the shot has no states. */
export function shotBatchPrompt(states:readonly ShotBatchState[],options:ShotBatchOptions={}):string{
  if(!states.length)return '';
  const attachments=(options.references??[]).map(item=>item.kind==='opening'?`- ${item.file} — the approved opening frame of this shot: match its environment, composition and lighting exactly`
    :`- ${item.file} — ${clean(item.name)} (${item.kind} reference)`);
  const sections:(readonly string[])[]=[
    EXECUTION_RULES,PHASE_ONE,PHASE_TWO,PHASE_THREE,CAMERA,CHARACTERS,OBJECTS,LIGHTING,
    [`- Aspect ratio: ${clean(options.aspectRatio)||'16:9'}`,`- Rendering style: ${clean(options.renderingStyle)||'Not set in the project'}`,`- Artistic direction: ${clean(options.artisticDirection)||'Not set in the project'}`,...OUTPUT],
    VALIDATION,RETRY,
    [...(attachments.length?attachments:['No approved reference images are saved for this shot. Ask me for any reference you need.']),'',
      'Use these attached images as visual references. Do not reproduce their reference-sheet compositions or neutral backgrounds unless explicitly requested.'],
    states.flatMap((state,index)=>[...(index?['']:[]),...shotImageBlock(state,index)]),
    PACKAGE,BEGIN,
  ];
  const [title,...headings]=SHOT_PROMPT_HEADINGS;
  return [title,'',...sections.flatMap((section,index)=>[headings[index]??'',...section,''])].join('\n').trimEnd()+'\n';
}
