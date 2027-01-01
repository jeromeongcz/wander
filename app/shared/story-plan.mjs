/** Whether a story plan earns its turns: what can be counted in it, so nobody has to take the writer's word. */
export const storyShapes=['mystery','family drama','quiet story'];

/** Problems in plain words; none when the plan holds up. \`scenes\` is how many the script has. */
export function planProblems(plan,scenes=plan?.scenes?.length??0){
  const out=[],secrets=plan?.secrets??[],count=scenes||plan?.scenes?.length||0,quiet=plan?.shape==='quiet story';
  if(!count)return ['The plan has no scenes.'];
  if(scenes&&(plan.scenes?.length??0)!==scenes)out.push(`The plan has ${plan.scenes?.length??0} scenes and the story ${scenes}.`);
  if(plan.scenes.some((s,i)=>s.scene!==i+1))out.push('Number the scenes consecutively starting at 1.');
  if(!secrets.length&&!quiet)out.push('Nothing is held back from the viewer.');
  for(const s of secrets){
    const name=`“${s.question}”`;
    if(!(Number.isInteger(s.asked)&&Number.isInteger(s.answered)&&s.asked>=1&&s.answered<=count&&s.answered>s.asked)){out.push(`${name} is not asked before it is answered.`);continue;}
    if(count>=4&&s.answered-s.asked<2)out.push(`${name} is answered in scene ${s.answered}, right after it is asked in scene ${s.asked}. Leave it open longer.`);
    const valid=(s.clues??[]).filter(c=>Number.isInteger(c.scene)&&c.scene>=1&&c.scene<s.answered&&c.what?.trim());
    const clues=new Set(valid.map(c=>c.what.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()).filter(Boolean));
    if(valid.length!==(s.clues??[]).length)out.push(`${name} has a clue outside the scenes before the answer.`);
    if(!quiet&&count>=4&&clues.size<2)out.push(`${name} needs two clues before scene ${s.answered}; it has ${clues.size}.`);
  }
  if(secrets.length&&count>=5){
    const last=Math.max(...secrets.map(s=>s.answered));
    if(last<Math.ceil(count*.7))out.push(`Everything is answered by scene ${last} of ${count}. Keep the biggest answer for later.`);
    const first=Math.min(...secrets.map(s=>s.answered));
    if(first<=Math.floor(count*.4))out.push(`The first answer comes in scene ${first} of ${count}, before the viewer has had time to suspect anything.`);
  }
  const tension=(plan.scenes??[]).map(s=>s.tension);
  if(!quiet&&tension.length>=4&&Math.max(...tension.slice(Math.floor(tension.length*.55)))<Math.max(...tension))out.push('The tension peaks too early.');
  return out;
}

/** First-viewer impressions are review signals, never a guaranteed artistic score. */
export function readerConcerns(plan){
  const reader=plan?.reader??[],scenes=plan?.scenes??[],issues=[];
  for(const impression of reader){
    if(impression.bored?.trim())issues.push(`Scene ${impression.scene}: the first viewer lost interest. ${impression.bored.trim()}`);
  }
  if(reader.length<scenes.length)issues.push(`First-viewer review covered ${reader.length} of ${scenes.length} scenes.`);
  return issues;
}

/** A rewrite is kept only after every scene was read and fewer scenes lost attention. */
export function viewerImproved(before,after,scenes){
  return after.length===scenes&&after.filter(r=>r.bored?.trim()).length<before.filter(r=>r.bored?.trim()).length;
}
