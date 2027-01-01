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
  const people=new Set((plan.people??[]).map(p=>p.name));
  for(const scene of plan.scenes??[])for(const item of scene.knowledge??[]){
    if(!people.has(item.person))out.push(`Scene ${scene.scene} gives knowledge to an unregistered person: ${item.person}.`);
    if(!item.learns?.trim()||!item.source?.trim())out.push(`Scene ${scene.scene}: ${item.person} needs a fact and a visible source for what they learned.`);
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
    if(impression.concern?.trim())issues.push(`Scene ${impression.scene}: the first viewer questions the story. ${impression.concern.trim()}`);
  }
  if(reader.length<scenes.length)issues.push(`First-viewer review covered ${reader.length} of ${scenes.length} scenes.`);
  return issues;
}

/** A rewrite is kept only after every scene was read and fewer scenes lost attention. */
export function viewerImproved(before,after,scenes){
  const concerns=rows=>rows.reduce((n,r)=>n+!!r.bored?.trim()+!!r.concern?.trim(),0);
  return after.length===scenes&&concerns(after)<concerns(before);
}

/** Explicit story knowledge, grounded in the outline rather than inferred from narration. */
export function knowledgeLedger(plan,characters=[]){
  const ids=new Map(characters.map(c=>[c.name,c.id]));
  const known=new Map((plan?.people??[]).map(p=>[p.name,[]]));
  return (plan?.scenes??[]).map(scene=>{
    for(const item of scene.knowledge??[]){
      if(!known.has(item.person)||!item.learns?.trim()||!item.source?.trim())continue;
      const facts=known.get(item.person);
      if(!facts.some(f=>f.fact===item.learns))facts.push({fact:item.learns,source:item.source,scene:scene.scene});
    }
    const secrets=plan?.secrets??[];
    const viewer={questions:secrets.filter(s=>s.asked<=scene.scene&&s.answered>scene.scene).map(s=>s.question),
      clues:secrets.flatMap(s=>(s.clues??[]).filter(c=>c.scene<=scene.scene).map(c=>({question:s.question,what:c.what,scene:c.scene}))),
      answers:secrets.filter(s=>s.answered<=scene.scene).map(s=>({question:s.question,truth:s.truth})),
      suspects:plan?.reader?.find(r=>r.scene===scene.scene)?.suspects??null};
    return {scene:scene.scene,viewer,characters:[...known].map(([name,facts])=>({name,id:ids.get(name)??null,knows:facts.map(f=>({...f}))}))};
  });
}
/** A bounded polish may change delivery, but cannot silently replace the planned film. */
export function screenplayRewriteProblems(before,after,plan,affected=[]){
  const problems=[],same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(const key of ['title','logline','storyArc','narrator','script','continuity','artDirection','households'])
    if(!same(before[key],after[key]))problems.push('The rewrite changed '+key+'.');
  for(const key of ['characters','environments','props'])
    if(!same((before[key]??[]).map(x=>[x.name,x.description]),(after[key]??[]).map(x=>[x.name,x.description])))
      problems.push('The rewrite changed '+key+'.');
  if(before.scenes.length!==after.scenes.length)return [...problems,'The rewrite changed the scene count.'];
  const normalize=s=>String(s??'').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  for(let i=0;i<before.scenes.length;i++){
    const old=before.scenes[i],next=after.scenes[i],number=i+1;
    for(const key of ['title','beat','environment','characters','seconds','home'])
      if(!same(old[key],next[key]))problems.push('Scene '+number+' changed '+key+'.');
    if(!affected.includes(number)&&(!same(old.narration,next.narration)||!same(old.dialogue,next.dialogue)))
      problems.push('Scene '+number+' changed outside the requested repair.');
    const anchors=(plan.secrets??[]).flatMap(s=>[
      ...(s.answered===number?[s.truth]:[]),
      ...(s.clues??[]).filter(c=>c.scene===number).map(c=>c.what)
    ]).map(normalize).filter(Boolean);
    const oldWords=normalize(JSON.stringify([old.beat,old.narration,old.dialogue]));
    const nextWords=normalize(JSON.stringify([next.beat,next.narration,next.dialogue]));
    for(const anchor of anchors)if(oldWords.includes(anchor)&&!nextWords.includes(anchor))
      problems.push('Scene '+number+' removed a planned clue or answer: '+anchor+'.');
  }
  return problems;
}
