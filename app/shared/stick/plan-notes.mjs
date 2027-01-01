/** What a person would notice watching the plan from start to end: time running backwards, a shot where nothing happens, a paper nobody gets to read. Advice only. */
const order={morning:0,day:1,midday:1,afternoon:2,sunset:3,night:4};
const paper=/notice|slip|receipt|statement|letter|ledger|schedule|\bbills?\b|document|certificate|contract|photo|ticket/i;
export function planNotes(shots,models=[]){
  const out=[],scenes=[...new Set(shots.map(s=>s.sceneId))].map(id=>shots.filter(s=>s.sceneId===id&&s.stage)).filter(s=>s.length);
  scenes.forEach((own,i)=>{
    const before=scenes[i-1]?.at(-1).stage.time??null,now=own[0].stage.time??'day',jump=before&&order[now]<order[before]&&!(before==='night'&&now==='morning');
    // Going back to an earlier hour for one scene and then on to the same one again is almost always a slip.
    if(jump&&!own[0].stage.memory&&!scenes[i-1]?.at(-1).stage.memory)out.push({kind:'time',sceneId:own[0].sceneId,title:own[0].sceneTitle,time:before,text:`“${own[0].sceneTitle}” is at ${now==='day'?'daytime':now}, but the scene before it was at ${before==='day'?'daytime':before}. That is right only if a day passes.`});
  });
  for(const s of shots.filter(s=>s.stage)){
    const busy=(s.stage.actions??[]).filter(a=>!['idle','blink','look'].includes(a.kind)).reduce((n,a)=>n+a.duration,0);
    if(s.stage.intent!=='hold'&&s.seconds>=4&&busy<s.seconds*.25&&!(s.stage.inserts??[]).length)out.push({kind:'still',shotId:s.id,title:s.title,text:`“${s.title}” lasts ${s.seconds}s and little happens in it. Consider a reaction, a shorter shot, or an intentional hold.`});
  }
  const shown=new Set(shots.flatMap(s=>(s.stage?.inserts??[]).map(o=>o.model).filter(Boolean)));
  for(const model of models.filter(m=>paper.test(m.name??'')&&!String(m.id).startsWith('place-')&&!shown.has(m.id))){
    const spoken=s=>(s.stage.actions??[]).some(a=>a.kind==='talk'),fits=shots.filter(s=>s.stage&&s.seconds>=4&&(s.stage.inserts??[]).length<6&&!(s.stage.inserts??[]).length&&(s.stage.props??[]).some(p=>p.model===model.id));
    // The first quiet shot with it: a card over someone talking would hide them.
    const shot=fits.find(s=>!spoken(s))??fits[0];if(!shot)continue;
    const duration=Math.min(3,shot.seconds-1.2);
    out.push({kind:'paper',shotId:shot.id,title:model.name,text:`“${model.name}” matters to the story but never gets a close-up.`,insert:{preset:'card',presentation:'overlay',purpose:'shows the '+model.name.toLowerCase(),start:.8,duration:+duration.toFixed(2),title:model.name.slice(0,24),model:model.id}});
  }
  return out;
}
