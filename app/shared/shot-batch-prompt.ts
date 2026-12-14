/** One picture of a shot, in the order the shot plays. */
export type ShotBatchState={opening:boolean;at:number;description:string;framing?:string;focus?:string;subjects?:string[];preserve?:string};

const RULES=[
  'Aspect ratio: 16:9 landscape',
  'Style: Cinematic digital illustration',
  'Use attached character references.',
  'If a picture needs a character, object or place reference that is not attached, stop and ask me for that reference before making the image. Do not invent a substitute.',
  'Maintain consistent character identities, costumes,\n  environment, lighting and camera perspective.',
  'Use the previous image as a continuity reference.',
  'Only change elements specified in each prompt.',
  'Generate individual full-frame images.',
  'Do not create a collage or storyboard grid.',
];

const clean=(value?:string)=>(value??'').replace(/\s+/g,' ').trim();
/** One full stop at the end, however the source text ended. */
const sentence=(value:string)=>value.replace(/[.!?]+$/,'')+'.';

/** The batch text for one shot: a header, the global rules, then one block per picture, in order. Empty when the shot has no states. */
export function shotBatchPrompt(states:readonly ShotBatchState[]):string{
  if(!states.length)return '';
  const count=states.length;
  const lines=[`Generate ${count} separate ${count===1?'image':'images'} in sequence.`,'','GLOBAL RULES',...RULES.map(rule=>'- '+rule),''];
  states.forEach((state,index)=>{
    lines.push(`IMAGE ${index+1} — ${state.opening?'Opening Frame':'Keyframe'} (${state.at.toFixed(2)}s)`);
    const description=clean(state.description);
    if(description)lines.push(description);
    const framing=clean(state.framing);if(framing)lines.push(`Framing: ${sentence(framing)}`);
    const focus=clean(state.focus);if(focus)lines.push(`Visual focus: ${sentence(focus)}`);
    const subjects=(state.subjects??[]).map(clean).filter(Boolean);if(subjects.length)lines.push(`Visible subjects: ${sentence(subjects.join(', '))}`);
    const preserve=clean(state.preserve);if(preserve)lines.push(`Keep: ${sentence(preserve)}`);
    lines.push('');
  });
  return lines.join('\n').trimEnd()+'\n';
}
