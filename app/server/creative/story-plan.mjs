// Careful story writing: a plan of what the viewer learns and when, written and checked before the script, and a reader who sees only the script.
import {planProblems,storyShapes} from '../../shared/story-plan.mjs';

const str={type:'string'},int={type:'integer',minimum:1,maximum:30};
const shape=properties=>({type:'object',additionalProperties:false,required:Object.keys(properties),properties});
const arr=(items,maxItems)=>({type:'array',items,maxItems});
export const storyPlanSchema=shape({shape:{type:'string',enum:storyShapes},question:str,people:arr(shape({name:str,wants:str,hides:str,changes:str}),8),
  secrets:arr(shape({question:str,truth:str,asked:int,answered:int,clues:arr(shape({scene:int,what:str}),6)}),5),
  scenes:arr(shape({scene:int,happens:str,feeling:str,tension:{type:'integer',minimum:1,maximum:5},silence:str,knowledge:arr(shape({person:str,learns:str,source:str}),12)}),24)});
export const readerSchema=shape({scenes:arr(shape({scene:int,suspects:str,bored:str,concern:str}),24)});

export const planPrompt=(brief,problems=[])=>'You are a Filipino screenwriter and story editor. Plan the story below before any of it is written. Do not write narration or dialogue yet. '+
  'Choose the shape that fits: mystery, family drama, or quiet story (no twist). State the question that opens it. For each main person: what they want, what they hide, how they change. '+
  'For each secret: the question the viewer asks, the truth, the scene that raises the question, the scene that answers it, and at least two concrete clues (an object, a habit, a slip) in earlier scenes that make the truth believable afterwards without giving it away. '+
  'Let a question stay open for two scenes or more, give the viewer reason to suspect something wrong, and keep the biggest answer near the end. For every scene: what happens, what the viewer should feel, tension 1 to 5, and the moment that needs silence instead of words. For each scene list only facts a named character actually learns there, with the event or line that lets them learn it; use an empty knowledge list when nobody learns anything. A character may know a secret before the viewer; do not treat their knowledge as a viewer reveal. '+
  (problems.length?'Your last plan had these problems; fix every one: '+problems.join(' ')+' ':'')+'Story brief: '+JSON.stringify(brief);

export const planRule=plan=>' Follow this approved story plan scene by scene. Reveal nothing to the viewer before its scene, show each clue through an object or action without pointing at it, and leave room for each silence. A character may act on a hidden fact they already know, but must not act on a newly learned fact before the planned scene and source that teaches it. Write the dialogue first, as these people really talk at home, with interruptions, half sentences, po and opo where a child or visitor would use them; then narration around it that adds what the picture cannot show and never describes what is seen or names a feeling. Story plan: '+JSON.stringify(plan)+' ';

/** Speech with room to breathe, in place of filling every second. */
export const roomToBreathe='Allow up to 2.2 spoken words per second, with room for action, reactions and silence. Leave silence where the story plan asks for it, especially before and after a discovery. Never pad to fill time. ';

export const readerPrompt=(script,count)=>'You watch this short video for the first time. You know only what is said below, scene by scene. After each scene, write what you now suspect is really going on (from that scene and the ones before it only), and, if your attention drifted, why (else leave bored empty). If a reveal feels unearned, a cause is missing, or a character seems to act on information before learning it, state the concrete concern (else leave concern empty). Do not invent unseen evidence. Answer in the language of the instructions, briefly. Report only the last scene in this excerpt. Scenes: '+
  JSON.stringify(script.scenes.slice(0,count).map((s,i)=>({scene:i+1,beat:s.beat,narration:s.narration,dialogue:s.dialogue})));

/** Asks for the plan, and once more when what can be counted in it does not hold up. */
export async function writeStoryPlan(ask,brief,progress){
  progress('Planning the story');
  let plan=parse(await ask(planPrompt(brief),storyPlanSchema)),problems=planProblems(plan,brief.scenes);
  if(problems.length){
    progress('Improving the story plan');
    const again=parse(await ask(planPrompt(brief,problems),storyPlanSchema)),left=planProblems(again,brief.scenes);
    if(left.length<=problems.length){plan=again;problems=left;}
  }
  return {...plan,problems};
}
export const parse=result=>typeof result==='string'?JSON.parse(result):result;
