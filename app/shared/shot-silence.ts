/** How long a shot has to be for what is said in it. Read by the check that lists silent time and by the button that takes it out. */
import {estimateSeconds} from './speech-timing.ts';

type Sequence={id:string;kind:string;method:string;start:number;end:number;description?:string};
type Take={id:string;hasAudio:boolean;duration?:number|null};
/** A shot where nobody speaks is a pause in the story; longer than this it reads as a fault. */
const QUIET=3;
/** Room to breathe after the last word. */
const BREATH=.25;

/** The voice in a shot, and the whole seconds the shot can be cut to. Null while a line is not recorded: nobody knows yet how long it is.
 * shortcut: a shot is never made shorter than the estimate at 145 words a minute, because approvals hold it to that; a fast voice keeps a little silence. */
export function shotSilence(shot:{seconds:number;sequences:Sequence[];stage?:unknown},takes:Take[]){
  const intent=(shot.stage as {intent?:string}|undefined)?.intent;
  const dramatic=intent==='hold'||intent==='react'||intent==='discover';
  const lines=shot.sequences.filter(q=>q.method==='audio'&&['narration','dialogue'].includes(q.kind));
  if(!lines.length)return {voice:0,shortest:dramatic?shot.seconds:Math.min(shot.seconds,QUIET)};
  let voice=0,share=0;
  for(const line of lines){
    const take=takes.find(a=>a.id===line.id);if(!take?.hasAudio||!take.duration)return null;
    voice+=take.duration;share=Math.max(share,take.duration/Math.max(.1,line.end-line.start));
  }
  // The times of the lines shrink with the shot, so the line that fills most of its own time decides.
  const least=Math.max(Math.ceil(shot.seconds*share+BREATH),estimateSeconds(lines.map(q=>q.description??'').join(' ')),2);
  return {voice,shortest:dramatic?shot.seconds:Math.min(shot.seconds,least)};
}
