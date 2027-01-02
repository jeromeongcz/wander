import type {Draft} from '../shared/creative.ts';
import {isPreview} from './preview/demo-api.ts';
import fixture from './preview/scene-fixture.json';

/** A compact view of the saved plan. Scenes and shots appear as Autopilot saves them. */
export function Storyboard({draft,onEdit}:{draft:Draft|null|undefined;onEdit?:(sceneId:string)=>void}){
  const scenes=draft?.scenes??[];
  const shots=scenes.reduce((n,s)=>n+(s.production?.shots?.length??0),0);
  const names=new Map((draft?.characters??[]).flatMap(c=>c.identity?[[c.identity.id,c.name] as const]:[]));
  return <section className="panel form" aria-label="Storyboard">
    <header><h2>Storyboard</h2><p className="muted">{scenes.length
      ? `${scenes.length} scenes · ${shots} planned shots`
      : 'Autopilot will fill this in as it writes and plans your video.'}</p></header>
    {!scenes.length&&isPreview()&&<details><summary>View sample storyboard</summary>
      <Storyboard draft={fixture.creative.draft as unknown as Draft}/>
    </details>}
    {!!scenes.length&&<ol style={{paddingLeft:"1.5rem",display:"grid",gap:".65rem"}}>{scenes.map((scene,i)=><li key={scene.production?.id??i} style={{border:"1px solid var(--border)",borderRadius:10,padding:".75rem",overflowWrap:"anywhere"}}>
      <details open={i===0||undefined}>
        <summary style={{cursor:"pointer"}}><strong>{scene.title||`Scene ${i+1}`}</strong> <small>· {scene.seconds}s{scene.environment?' · '+scene.environment:''}</small></summary>
        {scene.beat&&<p>{scene.beat}</p>}
        {scene.narration&&<p><strong>Narration</strong> {scene.narration}</p>}
        {!!scene.dialogue?.length&&<ul>{scene.dialogue.map((d,j)=><li key={j}><strong>{d.speaker}</strong> {d.line}</li>)}</ul>}
        {scene.production?.shots?.length?<ol>{scene.production.shots.map((shot,j)=><li key={shot.id}>
          <strong>{shot.title||`Shot ${j+1}`}</strong> <small>· {shot.seconds}s · {shot.camera}</small>
          {shot.fields?.Objective&&<p>{shot.fields?.Objective}</p>}
          {!!shot.motions?.length&&<p>Actions {shot.motions.map(m=>m.action).join(', ')}</p>}
          {shot.dialogue?.map((d,k)=><p key={k}><strong>{names.get(d.speakerId)??d.speakerId}</strong> {d.line}</p>)}
        </li>)}</ol>:<p className="muted">Shot directions have not been saved yet.</p>}
        {onEdit&&scene.production&&<button type="button" onClick={()=>onEdit(scene.production!.id)}>Edit scene</button>}
      </details>
    </li>)}</ol>}
  </section>;
}
