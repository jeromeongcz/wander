/** The whole brief around one saved prompt: project settings, references, continuity, output, and a run that waits for the user. */
export type InteractiveProject={name:string;aspectRatio?:string|null;renderingStyle?:string|null;artisticDirection?:string|null};
export type InteractiveOptions={kind:'image'|'video';project:InteractiveProject;references:readonly {file:string;name:string}[]};

const clean=(value?:string|null)=>(value??'').replace(/\s+/g,' ').trim();
const set=(value?:string|null)=>clean(value)||'Not set in the project';

/** Empty when there is no prompt to wrap. */
export function interactivePrompt(core:string,{kind,project,references}:InteractiveOptions):string{
  if(!core.trim())return '';
  const video=kind==='video',thing=video?'clip':'image';
  const sections:[string,readonly string[]][]=[
    ['Project Settings',[`Project: ${set(project.name)}`,`Aspect ratio: ${set(project.aspectRatio)}`,`Rendering style: ${set(project.renderingStyle)}`]],
    ['Artistic Direction',[set(project.artisticDirection)]],
    ['Reference Requirements',[...(references.length?references.map(item=>`- ${item.file} — ${clean(item.name)}`):['No approved reference images are listed for this request.']),'',
      'Use each attached reference for identity and appearance. If a required reference is not attached, ask me for it. Do not invent a substitute.',
      'Do not regenerate approved references.']],
    ['Visual Continuity Rules',['Preserve character identities, faces, proportions, costumes and accessories.',
      'Preserve the environment, architecture, layout, stationary objects, lighting, color palette and rendering style.',
      'Change only what the generation request below requires.',
      'Apply only explicitly authored camera changes.',
      'Explicitly authored positions, poses and appearance states take precedence over those shown in the references.']],
    ['Generation Request',[core.trim()]],
    ['Interactive Execution',[`Generate exactly one ${video?'continuous video clip':'standalone image'} for this request.`,
      `After generating it, display it, briefly report noticeable issues, then stop and wait for my command.`,'',
      `- ACCEPT / 👍 — Keep this ${thing}.`,`- RETRY / 👎 — Regenerate this ${thing}.`,`- CORRECT: [instructions] — Make a corrected version of this ${thing}.`,'',
      'Never retry or generate anything else automatically.']],
    ['Output Specifications',video
      ?[`Aspect ratio: ${set(project.aspectRatio)}. Follow the requested duration exactly.`,'One uninterrupted clip with no cuts.','No captions, subtitles, timestamps, borders or watermarks.']
      :[`Aspect ratio: ${set(project.aspectRatio)}. Full-canvas picture at the original generated dimensions.`,'One picture only: no storyboards, collages, grids or split screens.','No captions, borders, timestamps or watermarks.']],
    ['Begin Execution',[`Generate the ${thing} now, display it and wait for my command.`]],
  ];
  return [video?'Video — Interactive Generation':'Artwork — Interactive Generation','',
    ...sections.flatMap(([title,lines])=>[title,...lines,''])].join('\n').trimEnd()+'\n';
}
