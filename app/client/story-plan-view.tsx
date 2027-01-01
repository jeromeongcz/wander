import {planProblems,readerConcerns,type StoryPlan} from '../shared/story-plan.mjs';

/** What the script was written from, what does not hold up in it, and what a first viewer suspects. */
export function StoryPlanView({plan,scenes,onImprove}:{plan:StoryPlan;scenes:number;onImprove?:(scene:number,reason:string)=>void}){
  const problems=[...planProblems(plan,scenes),...readerConcerns(plan)];
  return <details className="story-card" open={problems.length>0}><summary><strong>Story plan</strong> <small>{plan.shape} �� {problems.length?problems.length+' to look at':'holds up'}</small></summary>
    <p>{plan.question}</p>
    {problems.map(p=><p key={p} role="alert">{p}</p>)}
    {plan.secrets.map((s,i)=><p key={i}><strong>{s.question}</strong> asked in scene {s.asked}, answered in scene {s.answered}: {s.truth}<br/><small>Clues: {s.clues.map(c=>`scene ${c.scene}, ${c.what}`).join('; ')||'none'}</small></p>)}
    <ol>{plan.scenes.map(s=>{const seen=plan.reader?.find(r=>r.scene===s.scene);
      return <li key={s.scene}>{s.happens} <small>Feel: {s.feeling} �� tension {s.tension}/5{s.silence?' �� silence: '+s.silence:''}</small>{seen&&<><br/><small>A first viewer suspects: {seen.suspects}{seen.bored?' �� drifted: '+seen.bored:''}</small>{seen.bored&&onImprove&&<button type="button" onClick={()=>onImprove(s.scene,seen.bored)}>Improve scene {s.scene} with AI</button>}</>}</li>;})}</ol>
  </details>;
}
