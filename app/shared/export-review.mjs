/** Read-only review map for a completed native export. Times use the same frame rounding as the renderer. */
export function exportReviewMap(manifest,result){
  const fps=manifest?.options?.fps;
  if(!Number.isInteger(fps)||fps<1||!Array.isArray(manifest.scenes)||!result||!Number.isFinite(result.seconds))return null;
  const frames=n=>Math.max(1,Math.round(n*fps));
  const title=n=>n?.text?.trim()?frames(n.seconds):0;
  const lead=title(manifest.options.intro),tail=title(manifest.options.outro);
  let cursor=0,inserted=false;
  const moments=[];
  for(const scene of manifest.scenes){
    if(!scene.teaser&&!inserted){
      if(lead)moments.push({kind:'intro',start:cursor/fps,end:(cursor+lead)/fps});
      cursor+=lead;inserted=true;
    }
    if(!Number.isFinite(scene.seconds)||scene.seconds<=0)return null;
    const count=frames(scene.seconds);
    moments.push({kind:scene.teaser?'teaser':'shot',start:cursor/fps,end:(cursor+count)/fps,sceneId:scene.sceneId??null,shotId:scene.shotId??scene.id??null});
    cursor+=count;
  }
  if(!inserted&&lead){moments.push({kind:'intro',start:cursor/fps,end:(cursor+lead)/fps});cursor+=lead;}
  if(tail)moments.push({kind:'outro',start:cursor/fps,end:(cursor+tail)/fps});cursor+=tail;
  // An older source clip may have changed duration after staging. Do not guess its timestamps.
  if(Math.abs(cursor/fps-result.seconds)>1/fps+0.001)return null;
  return {seconds:result.seconds,moments};
}

