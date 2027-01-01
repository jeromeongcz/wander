/** Choose a subject only when the planner has supplied a dramatic intent.
 * A manually chosen focus always wins. */
export function directedFocus(stage){
  if(stage.focus)return stage.focus;
  const actors=stage.actors??[],actions=stage.actions??[];
  if(stage.intent==='discover')return (stage.props??[]).find(p=>p.reader)?.reader??actions.find(a=>['pickup','open','look'].includes(a.kind))?.subject??actors[0]?.id;
  if(stage.intent==='react')return actions.find(a=>['surprised','cry','sad','fear','worried','think','confused'].includes(a.kind))?.subject??actors.find(a=>!actions.some(m=>m.subject===a.id&&m.kind==='talk'))?.id??actors[0]?.id;
  return undefined;
}

/** A short, eased beat for a listener or reader. Explicit movement takes priority. */
export function performanceBeat(scene,id,t){
  if((scene.actions??[]).some(a=>(a.subject===id||a.with===id)&&t>=a.start-.2&&t<a.start+a.duration+.2&&['look','turn','walk','run','think','read','tap'].includes(a.kind)))return 0;
  if(scene.readers?.includes(id))return .65;
  if(scene.intent!=='react'&&scene.intent!=='discover')return 0;
  if(scene.focus!==id)return 0;
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  return smooth(t/.55)*smooth(((scene.duration??0)-t)/.4)*.8;
}
