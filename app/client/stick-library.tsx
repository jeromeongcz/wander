import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { request } from './api.ts';
import { runLifecycle } from './action-lifecycle.ts';
import { Progress } from './progress.tsx';
import { StickPreview } from './stick-references.tsx';
import type { Creative } from '../shared/creative.ts';

export type LibraryDesign={id:string;kind:'character'|'object'|'location'|'effect';name:string;design:{id:string;kind?:string}};
const targetsOf=(kind:LibraryDesign['kind'],draft:Creative['draft'])=>!draft?[]:
  kind==='character'?draft.characters.flatMap(c=>c.identity?[{id:c.identity.id,name:c.name}]:[]):
  kind==='object'?(draft.props??[]).map(p=>({id:p.id,name:p.name})):
  draft.environments.flatMap(e=>e.identity?[{id:'place-'+e.identity.id,name:e.name}]:[]);

export function StickDesignLibrary({projects}:{projects:{id:string;title:string}[]}){
  const [items,setItems]=useState<LibraryDesign[]|null>(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[done,setDone]=useState('');
  const [projectId,setProjectId]=useState(''),[creative,setCreative]=useState<Creative|null>(null),[targets,setTargets]=useState<Record<string,string>>({});
  const run=(label:string,work:()=>Promise<void>)=>runLifecycle({begin:()=>{setBusy(label);setError('');setDone('');},fail:setError,end:()=>setBusy('')},work,'The design library action failed.');
  const load=async()=>setItems(await request<LibraryDesign[]>('/stick-library'));
  const choose=(id:string)=>{
    setProjectId(id);setCreative(null);
    if(id)void run('Reading the project',async()=>setCreative((await request<{creative:Record<string,Creative>}>('/state?project='+id)).creative[id]??null));
  };
  useEffect(()=>{void run('Loading stickman designs',load);},[]);
  return <div className="form">
    <p className="muted">Characters, objects, places and effects saved from your projects. A project gets its own copy, which needs approval there.</p>
    <label>Add to project<select value={projectId} onChange={e=>choose(e.target.value)}><option value="">Choose a project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
    {busy&&<Progress label={busy}/>}
    {error&&<p className="message" role="alert">{error}</p>}
    {done&&<p className="message" role="status">{done}</p>}
    {items&&!items.length&&<p className="vi-empty">Nothing saved yet. Use “Save to library” on a reference in Visual Identity.</p>}
    <div className="vi-grid">{items?.map(item=>{
      const choices=targetsOf(item.kind,creative?.draft??null),target=targets[item.id]??'';
      const designs={characters:item.kind==='character'?[item.design]:[],models:item.kind==='object'||item.kind==='location'?[item.design]:[],effects:item.kind==='effect'?[item.design]:[],movements:[],approved:{}};
      return <div className="vi-card" key={item.id}><strong>{item.name}</strong> <span className="chip">{item.kind}</span>
        <StickPreview kind={item.kind==='location'?'place':item.kind} designs={designs} id={item.design.id} style="Bold Line Stickman" label={item.name}/>
        {creative?.draft&&item.kind!=='effect'&&<label>Give this look to<select value={target} onChange={e=>setTargets({...targets,[item.id]:e.target.value})}><option value="">Choose one</option>{choices.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        <div className="vi-controls">
          <button type="button" className="primary" disabled={!!busy||!creative?.draft||(item.kind!=='effect'&&!target)} onClick={()=>void run('Adding '+item.name,async()=>{
            await request(`/stick-library/${item.id}/use`,{projectId,targetId:target||undefined,version:creative!.version});
            setCreative((await request<{creative:Record<string,Creative>}>('/state?project='+projectId)).creative[projectId]??null);
            setDone(item.name+' added. Approve it in Visual Identity.');
          })}>Add to project</button>
          <button type="button" className="subtle" disabled={!!busy} onClick={()=>{if(window.confirm(`Delete “${item.name}” from the design library? Projects keep their copies.`))void run('Deleting '+item.name,async()=>{await request('/stick-library/'+item.id,undefined,'DELETE');await load();});}}><Trash2 size={14}/> Delete</button>
        </div>
      </div>;
    })}</div>
  </div>;
}
