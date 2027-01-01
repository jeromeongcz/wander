import {planProblems,readerConcerns,knowledgeLedger,type StoryPlan} from '../shared/story-plan.mjs';

/** What the script was written from, what does not hold up in it, and what a first viewer suspects. */
export function StoryPlanView({plan,scenes,onImprove,cast=[]}:{plan:StoryPlan;scenes:number;cast?:{name:string;id:string}[];onImprove?:(scene:number,reason:string)=>void}){
  const problems=[...planProblems(plan,scenes),...readerConcerns(plan)],knowledge=knowledgeLedger(plan,cast);
  return <details className="story-card" open={problems.length>0}><summary><strong>Story plan</strong> <small>{plan.shape} · {problems.length?problems.length+' to look at':'holds up'}</small></summary>
    <p>{plan.question}</p>
    {problems.map(p=><p key={p} role="alert">{p}</p>)}
    {plan.secrets.map((s,i)=><p key={i}><strong>{s.question}</strong> asked in scene {s.asked}, answered in scene {s.answered}: {s.truth}<br/><small>Clues: {s.clues.map(c=>`scene ${c.scene}, ${c.what}`).join('; ')||'none'}</small></p>)}
    <ol>{plan.scenes.map(s=>{const seen=plan.reader?.find(r=>r.scene===s.scene);const known=knowledge.find(k=>k.scene===s.scene);
      return <li key={s.scene}>{s.happens} <small>Feel: {s.feeling} · tension {s.tension}/5{s.silence?' · silence: '+s.silence:''}</small>{seen&&<><br/><small>A first viewer suspects: {seen.suspects}{seen.bored?' | attention drifted: '+seen.bored:''}{seen.concern?' | story concern: '+seen.concern:''}</small>{(seen.bored||seen.concern)&&onImprove&&<button type="button" onClick={()=>onImprove(s.scene,[seen.bored,seen.concern].filter(Boolean).join(' '))}>Improve scene {s.scene} with AI</button>}</>}
        {known&&<details><summary>Planned knowledge by scene {s.scene}</summary><p>Planned viewer questions: {known.viewer.questions.join('; ')||'none open'}. Clues planned through here: {known.viewer.clues.map(c=>c.what).join('; ')||'none'}. Answers planned through here: {known.viewer.answers.map(a=>a.question).join('; ')||'none'}.</p>
          {known.characters.filter(c=>c.knows.length).map(c=><p key={c.id??c.name}><strong>{c.name}</strong>{c.id?'':' (identity not resolved)'}: {c.knows.map(f=>`${f.fact} (scene ${f.scene}: ${f.source})`).join('; ')}</p>)}
        </details>}</li>;})}</ol>
  </details>;
}
