import {projectSuffix,shotFileStem,type ShotFileId} from './shot-file-names.ts';
import {referenceBlock,type ReferenceRequest} from './reference-request.ts';

/** One picture of a shot, in the order the shot plays. */
export type ShotBatchState={opening:boolean;at:number;description:string;framing?:string;focus?:string;subjects?:string[];preserve?:string;
  /** In a run over a whole scene: the shot, the picture's number and filename in it, and whether an opening picture is approved. */
  shot?:{number:number;title:string};number?:number;file?:string;reused?:boolean};
export type ShotPromptMode='interactive'|'batch';
export type ShotBatchOptions={
  aspectRatio?:string;renderingStyle?:string;artisticDirection?:string;references?:{file:string;name:string;kind:string}[];
  projectName?:string;sceneTitle?:string;shotTitle?:string;seconds?:number;files?:ShotFileId;
  /** Interactive unless said otherwise. */
  mode?:ShotPromptMode;
  /** 'scene' when the pictures of several shots are asked for in one run. */
  scope?:'shot'|'scene';
  /** True only when the shot's opening picture is approved: it is then attached and not requested. */
  openingApproved?:boolean;
  /** Positions (0-based) of the pictures wanted; all of them when left out. */
  selected?:readonly number[];
  /** Interactive runs only. References to generate first, in order. */
  missingReferences?:readonly ReferenceRequest[];
  /** Approved references that cannot be downloaded; the chat asks for them and never remakes them. */
  unavailableReferences?:readonly {name:string;kind:string}[];
  /** What the project has not authored, so it cannot be generated, as "Name: what is missing". */
  missingInformation?:readonly string[];
};

const clean=(value?:string)=>(value??'').replace(/\s+/g,' ').trim();
/** One full stop at the end, however the source text ended. */
const sentence=(value:string)=>value.replace(/[.!?]+$/,'')+'.';
const list=(items:string[])=>items.map(item=>'- '+item);

/** Section titles of either mode, so a screen showing the whole text can set them apart. */
export const SHOT_PROMPT_HEADINGS=[
  'Entire Shot — Interactive Sequential Image Generation','Entire Shot — Sequential Image Generation','Generation Rules','Reference Roles','Visual Continuity',
  'Project Settings','Artistic Direction','Required Approved References','Missing Reference Requests','Missing Information','Image Requests','Interactive Execution','Quality Review','Validation','Output Requirements','ZIP Packaging','Begin Execution',
] as const;

const INTRO='Generate the requested opening frame and keyframes as separate images representing consecutive moments within the same continuous cinematic shot.';

const RULES=[
  '- Reuse all attached approved environment, character, and object references.',
  '- If no approved opening frame exists, generate IMAGE 1 first and wait for my acceptance.',
  '- If an approved opening frame is attached, retain it unchanged and begin with the first requested keyframe.',
  '- Use the accepted opening frame as the permanent master editing foundation.',
  '- Use the preceding accepted keyframe as a secondary motion continuity reference.',
  '- Apply the complete target visual state of the current image.',
  '- Generate exactly one standalone image per operation.',
  '- Never regenerate approved references or create additional environment images.',
  '- Never combine multiple visual states into one image.',
  '- Do not generate keyframes until an approved or newly accepted opening frame is available.',
];

const ROLES=[
  '- Environment: Preserve location identity, architecture, layout, and appearance.',
  '- Characters: Preserve facial identities, proportions, costumes, and accessories.',
  '- Objects: Preserve appearance, materials, and distinguishing features.',
  '- Opening frame: Permanent master shot composition.',
  '- Previous accepted keyframe: Motion and interaction continuity.',
  '- Current visual state: Required positions, poses, expressions, actions, and camera framing.',
  '',
  'Explicitly authored positions, poses, and appearance states take precedence over those depicted in approved references.',
];

const CONTINUITY=[
  'Preserve all unaffected surroundings, architecture, stationary objects, character identities, costumes, accessories, lighting, and rendering style.',
  'Modify only what the current visual state requires.',
  'Restore previously obstructed surroundings using the approved environment reference and opening-frame composition.',
  'Use masked editing whenever supported.',
  'Maintain natural movement progression, readable actions, and anatomically plausible poses.',
  'Apply only explicitly authored camera changes while preserving physical spatial relationships. Otherwise, retain the preceding accepted frame\'s camera composition.',
  'Do not introduce future actions prematurely, repeat earlier poses when movement is required, or redesign the surroundings.',
];

const INTERACTIVE=[
  'Generate one requested image at a time in chronological order.',
  'After generating each image:',
  '',
  '1. Display the generated image.',
  '2. Identify its image number, timestamp, and assigned filename.',
  '3. Briefly report noticeable continuity or action issues.',
  '4. Stop and wait for my command.',
  '',
  'Recognize the following commands:',
  '',
  '- NEXT / MOVE ON / 👍 — Accept the current image and generate the next requested image. If it is the final requested image, accept it and export the ZIP.',
  '- ACCEPT — Accept the current image without advancing.',
  '- RETRY / 👎 — Regenerate only the current image.',
  '- CORRECT: [instructions] — Generate a corrected version of the current image.',
  '- STATUS — Report accepted, pending, and remaining images.',
  '- EXPORT — Package all accepted requested images into the assigned ZIP archive.',
  '',
  'Recognize commands regardless of capitalization.',
  'A thumbs-up emoji sent as a chat message is equivalent to NEXT.',
  'If the current image has already been accepted, NEXT generates the next pending image without duplicating acceptance.',
  'Never advance, retry, or regenerate automatically.',
  'Never use rejected images as continuity references.',
  'Never regenerate accepted images without explicit authorization.',
  'Retain the references, accepted opening frame, visual states, assigned filenames, and accepted images throughout the conversation.',
];

const REVIEW=[
  'Check each generated image for character identity, correct actions, object placement, environmental continuity, camera framing, lighting, rendering style, and aspect ratio.',
  'Report noticeable issues briefly.',
  'Allow me to decide whether to accept, retry, or correct the result.',
  'Do not perform automatic retries.',
];

const OUTPUT=[
  'Generate one standalone, full-canvas, opaque PNG per requested visual state.',
  'Preserve the required aspect ratio and original generated dimensions.',
  'No storyboards, collages, grids, borders, captions, timestamps, or watermarks.',
  'Use the exact filename assigned to each image request.',
  'Preserve original image numbering, including when generating only missing or selected keyframes.',
];

const BATCH_INTRO='Generate the requested opening frame and keyframes as separate images representing consecutive moments within the same continuous cinematic shot.';

const BATCH_RULES=list([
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

const BATCH_ROLES=[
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

const BATCH_CONTINUITY=[
  'Preserve all unaffected surroundings, architecture, stationary objects, character identities, costumes, accessories, lighting, and rendering style.',
  'Modify only what the current visual state requires.',
  'Restore previously obstructed surroundings using the approved environment reference and established opening-frame composition.',
  'Use masked editing whenever supported.',
  'Maintain natural movement progression, readable actions, anatomically plausible poses, and consistent character-object interactions.',
  'Apply only explicitly authored camera changes while preserving physical spatial relationships. If no camera change is requested, retain the preceding accepted frame\'s camera composition.',
  'Do not repeat earlier poses when movement is required or introduce unrequested visual changes.',
];

const BATCH_VALIDATION=[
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

const BATCH_BEGIN=[
  'Execute the actual image generation or editing operations.',
  'Generate each requested image individually and chronologically.',
  'Do not submit this entire instruction package to the image generator as a single artwork request.',
  'Begin with the first requested visual state.',
];

const SCENE_INTRO='Generate the requested opening frames and keyframes as separate images, shot by shot, for one continuous scene. Images within a shot represent consecutive moments.';
export const shotPromptTitle=(interactive:boolean,scene:boolean)=>`Entire ${scene?'Scene':'Shot'} — ${interactive?'Interactive Sequential':'Sequential'} Image Generation`;

/** Which pictures are asked for. An approved opening frame is never asked for; an unapproved one always is, because the keyframes are built on it. */
export function requestedImages(states:readonly ShotBatchState[],openingApproved:boolean,selected?:readonly number[]):number[]{
  return states.flatMap((state,index)=>(state.opening?!(state.reused??openingApproved):!selected||selected.includes(index))?[index]:[]);
}

/** One picture's block: its number and time, its filename, then the saved visual state. Empty parts are left out. */
export function shotImageBlock(state:ShotBatchState,index:number,file?:string):string[]{
  const lines=[`${state.shot?`SHOT ${state.shot.number} · `:''}IMAGE ${state.number??index+1} — ${state.opening?'Opening Frame':'Keyframe'} (${state.at.toFixed(2)}s)`];
  const add=(label:string,value:string)=>{if(value)lines.push(`${label}: ${value}`);};
  add('Filename',state.file??file??'');
  add('Visual state',clean(state.description));
  const framing=clean(state.framing);add('Camera framing',framing&&sentence(framing));
  const focus=clean(state.focus);add('Visual focus',focus&&sentence(focus));
  const subjects=(state.subjects??[]).map(clean).filter(Boolean);add('Visible subjects',subjects.length?sentence(subjects.join(', ')):'');
  const preserve=clean(state.preserve);add('Preserve',preserve&&sentence(preserve));
  return lines;
}

/** The whole-shot prompt, built from saved data only. Empty when there is nothing to ask for. */
export function shotBatchPrompt(states:readonly ShotBatchState[],options:ShotBatchOptions={}):string{
  const interactive=(options.mode??'interactive')==='interactive';
  const approved=!!options.openingApproved;
  const wanted=requestedImages(states,approved,options.selected);
  const missing=interactive?options.missingReferences??[]:[];
  const unavailable=interactive?options.unavailableReferences??[]:[];
  const unknown=interactive?options.missingInformation??[]:[];
  if(!wanted.length&&!missing.length)return '';
  // The extra reference rules are added only when something has to be made or asked for first.
  const queued=missing.length+unavailable.length+unknown.length>0;
  const scene=options.scope==='scene';
  const shots=scene?[...new Map(states.flatMap(state=>state.shot?[[state.shot.number,state] as const]:[])).values()]:[];
  const openings=states.filter(state=>state.opening&&state.shot);
  const stem=options.files?scene?`${projectSuffix(options.files.projectId)}-scene${options.files.scene}`:shotFileStem(options.files):'shot';
  const zip=`${stem}.zip`;
  const set=(value?:string)=>clean(value)||'Not set in the project';
  const references=(options.references??[]).filter(item=>scene||approved||item.kind!=='opening');
  const opening=references.find(item=>item.kind==='opening');
  const status=approved
    ?`Approved. Reuse ${opening?.file??'the approved opening frame'} as the permanent master composition anchor. Do not generate it. If it is not attached, ask me for it; do not regenerate it.`
    :`Not approved yet. Generate IMAGE 1 first${interactive?' and wait for my acceptance':''}.`;
  const settings=[
    `Project: ${set(options.projectName)}`,`Project suffix: ${options.files?projectSuffix(options.files.projectId):'Not set in the project'}`,
    `Scene: ${options.files?.scene??'?'} — ${set(options.sceneTitle)}`,...(scene?[`Shots: ${shots.length}`]:[`Shot: ${options.files?.shot??'?'} — ${set(options.shotTitle)}`]),
    `${scene?'Scene':'Shot'} duration: ${options.seconds===undefined?'Not set in the project':options.seconds.toFixed(2)+'s'}`,
    `Aspect ratio: ${clean(options.aspectRatio)||'16:9'}`,`Rendering style: ${set(options.renderingStyle)}`,
    ...(scene?openings.map(state=>`Shot ${state.shot!.number} opening frame: ${state.reused?'Approved, attached. Do not generate it.':`Not approved yet. Generate it first${interactive?' and wait for my acceptance':''}.`}`)
      :[`Opening frame status: ${status}`]),
    ...(interactive?[`Reference generation status: ${queued?`${missing.length} to generate before the shot`+(unavailable.length?`, ${unavailable.length} approved but not attached`:'')+(unknown.length?`, ${unknown.length} missing information`:''):'All required references are approved'}`,
      `Total requested reference images: ${missing.length}`,`Total requested shot images: ${wanted.length}`,`Total generation operations: ${missing.length+wanted.length}`]
      :[`Requested images: ${wanted.length}`]),
  ];
  const attachments=references.length?references.map(item=>item.kind==='opening'
    ?scene?`- ${item.file} — approved opening frame of ${clean(item.name)}: that shot's master composition anchor, not to be generated again`
      :`- ${item.file} — approved opening frame (image 1): the permanent master composition anchor, not to be generated again`
    :`- ${item.file} — ${clean(item.name)} (${item.kind} reference)`):['No approved reference images are saved for this shot.'];
  const requests=wanted.flatMap((index,at)=>{
    const state=states[index]!,first=state.shot&&state.shot.number!==states[wanted[at-1]??-1]?.shot?.number;
    return [...(at?['']:[]),...(first?[`SHOT ${state.shot!.number} — ${clean(state.shot!.title)}`]:[]),...shotImageBlock(state,index,`${stem}-img-${index+1}.png`)];
  });
  const sceneRules=scene?list([`This run covers ${shots.length} shots. Each shot has its own opening frame, which is the master composition for that shot only.`,
    'Generate a shot\'s keyframes only after that shot\'s opening frame is approved or accepted.','Do not carry one shot\'s composition or poses into the next shot.']):[];
  const follow=['','Follow each request\'s assigned filename, timestamp, visual state, camera framing, visible subjects, and preservation instructions.'];
  const referenceZip=`${stem}-references.zip`;
  const queueRules=list([
    ...(missing.length?['Production order: the missing references first, then the opening frame if it is not approved, then the keyframes, then the ZIP files.',
      'Make each missing reference as one standalone image from its own generation instructions, and wait for my command after each.',
      'Once accepted here, keep a generated reference as a visual anchor for later images and never regenerate it without my permission.',
      'Accepting a picture in this chat does not approve it in WanderHub.']:[]),
    'Do not generate the opening frame or any keyframe until every required reference is attached or has been accepted in this chat.',
  ]);
  const sections:[string,readonly string[]][]=interactive?[
    ['Generation Rules',[...RULES,...sceneRules,...(queued?queueRules:[])]],['Reference Roles',ROLES],['Visual Continuity',CONTINUITY],['Project Settings',settings],
    ['Artistic Direction',[set(options.artisticDirection),'Apply only artistic instructions relevant to the current shot.']],
    ['Required Approved References',[...(references.length||!queued?attachments:['None are attached.']),
      ...unavailable.map(item=>`- ${clean(item.name)} (${item.kind} reference) — approved, but not attached. Ask me for it; do not regenerate it.`),
      '','Use each attached reference for its assigned purpose.',
      'If any required reference or approved opening frame becomes inaccessible, stop and request the missing attachment. Do not invent substitutes.']],
    ...(missing.length?[['Missing Reference Requests',missing.flatMap((item,index)=>[...(index?['']:[]),...referenceBlock(opening?{...item,dependencies:`Match the appearance already established in ${opening.file}. Keep this reference's own composition; do not redraw the shot.`}:item,index)])] as [string,string[]]]:[]),
    ...(unknown.length?[['Missing Information',[...list(unknown.map(clean)),'','Tell me what is missing and stop before the opening frame and keyframes. Do not invent it.']] as [string,string[]]]:[]),
    ...(wanted.length?[['Image Requests',[...requests,...follow,'Do not generate unrequested visual states.']] as [string,string[]]]:[]),
    ['Interactive Execution',INTERACTIVE],['Quality Review',REVIEW],['Output Requirements',OUTPUT],
    ['ZIP Packaging',[...(missing.length?['When the final requested asset is accepted, or when I issue EXPORT, package the accepted images into two separate archives.',
      'Newly generated references, using their assigned filenames:',referenceZip,...(wanted.length?['Shot images:',zip]:[]),
      'Create an archive only when it holds at least one newly generated and accepted image.']
      :['When the final requested image is accepted, or when I issue EXPORT, package all accepted requested images into:',zip]),
      'Include only accepted images generated for the current requests.',
      'Include the opening frame if it was newly generated and accepted during this session.',
      'Exclude any previously approved opening frame, approved references, rejected candidates, and unrequested images.',
      'Preserve exact assigned filenames and original generated dimensions.',
      'Verify that every included image corresponds to its assigned visual state.',
      'Do not resize, crop, combine, or modify images during packaging.',
      'Provide the ZIP download link when supported.',
      'If exporting an incomplete sequence, identify the remaining requests.',
      'If packaging is unavailable, report the limitation and provide the accepted images individually.',
      'Do not claim that an archive exists unless it has actually been created.']],
    ['Begin Execution',missing.length?['Execute the actual image generation operation for REFERENCE 1 only.','Display the result and wait for my command.','Begin now.']
      :unknown.length||unavailable.length?['Do not generate yet. Ask me for what is missing, listed above, then begin with the first requested visual state.','Display each result and wait for my command.','Begin now.']
      :['Execute the actual image generation operation for the first requested visual state only.',
      'If the opening frame is missing, begin with IMAGE 1.','Otherwise, begin with the first requested keyframe.',
      'Display the result and wait for my command.','Begin now.']],
  ]:[
    ['Generation Rules',[...BATCH_RULES,...sceneRules]],['Reference Roles',BATCH_ROLES],['Visual Continuity',BATCH_CONTINUITY],['Project Settings',settings],
    ['Artistic Direction',[set(options.artisticDirection),'Apply only artistic instructions relevant to the current shot.','Maintain consistent visual style, color palette, lighting, shading, textures, and rendering quality.']],
    ['Required Approved References',[...attachments,'','Use the attached references for their assigned purposes.',
      'Do not reproduce reference-sheet compositions, poses, or neutral backgrounds unless explicitly requested.',
      'If any required reference or approved opening frame is missing, stop and request it. Do not invent substitutes.']],
    ['Image Requests',[...requests,...follow,'Do not generate additional visual states.']],
    ['Validation',BATCH_VALIDATION],
    ['Output Requirements',['Generate one standalone, full-canvas, opaque PNG image per requested visual state.',
      'Preserve the required aspect ratio and original generated dimensions.',
      'No storyboards, collages, grids, split screens, borders, timestamps, unwanted text, or watermarks.',
      'Use the exact filename assigned to each image request.',
      'Preserve original image numbering, including when generating only missing or selected keyframes.']],
    ['ZIP Packaging',['After all requested images have been successfully generated and validated, package them into:',zip,
      'Include only the final accepted images requested in this batch.',
      'Do not include approved references, a previously approved opening frame, rejected candidates, unrequested images, or validation reports.',
      'Do not resize, crop, combine, or modify images during packaging.',
      'Provide the ZIP download link when packaging is supported.',
      'If packaging is unavailable, provide the accepted images individually using their assigned filenames.']],
    ['Begin Execution',BATCH_BEGIN],
  ];
  return [shotPromptTitle(interactive,scene),scene?SCENE_INTRO:interactive?INTRO:BATCH_INTRO,'',
    ...sections.flatMap(([title,lines])=>[title,...lines,''])].join('\n').trimEnd()+'\n';
}
