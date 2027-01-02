import {lazy,Suspense,useEffect,useState} from 'react';
import {Box,Download,X} from 'lucide-react';
import {request} from './api.ts';
import {Progress} from './progress.tsx';

const ModelViewer=lazy(()=>import('./sculta-viewer.tsx').then(m=>({default:m.ScultaViewer})));
type Template={label:string;size:number[];color:string};
type FileRef={id:string;bytes:number;mime:string;digest:string};
type View='quad'|'front'|'back'|'right'|'iso';
type Model={id:string;revision:number;settings:{template:string;scale:number;color:string};files:Record<View|'glb',FileRef>;
  script:string;checks:Record<string,{watertight:boolean;non_manifold_edges:number}>;approved:number|null;automatic:number;stale:boolean;linked:boolean};
type Row={id:string;suggestion:string|null;model:Model|null;job:{id:string;state:string;stage:string;detail:string|null}|null};
type Listing={templates:Record<string,Template>;objects:Row[]};
const views:View[]=['quad','front','back','right','iso'];

export function ScultaObjectButton({projectId,id,name,onChanged}:{projectId:string;id:string;name:string;onChanged:()=>void}){
  const [open,setOpen]=useState(false);
  return <><button type="button" onClick={()=>setOpen(true)}><Box size={16}/> Sculta model</button>
    {open&&<ScultaObjectDialog projectId={projectId} id={id} name={name} onClose={()=>setOpen(false)} onChanged={onChanged}/>}</>;
}

function ScultaObjectDialog({projectId,id,name,onClose,onChanged}:{projectId:string;id:string;name:string;onClose:()=>void;onChanged:()=>void}){
  const base='/projects/'+projectId+'/sculta-objects';
  const [data,setData]=useState<Listing|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [template,setTemplate]=useState(''),[color,setColor]=useState('#303b4c'),[scale,setScale]=useState(1);
  const [view,setView]=useState<View|'3d'>('quad'),[watch,setWatch]=useState<string|null>(null);
  const row=data?.objects.find(o=>o.id===id),model=row?.model,running=row?.job?.state==='running';
  useEffect(()=>{
    let live=true;
    const load=async()=>{try{
      const result=await request<Listing>(base);if(!live)return;
      setData(result);
      if(!data){const item=result.objects.find(o=>o.id===id),t=item?.model?.settings.template??item?.suggestion??'';
        setTemplate(t);setColor(item?.model?.settings.color??result.templates[t]?.color??'#303b4c');setScale(item?.model?.settings.scale??1);}
    }catch(e){if(live)setError((e as Error).message);}};
    void load();const timer=watch||running?setInterval(()=>void load(),1200):undefined;
    return()=>{live=false;if(timer)clearInterval(timer);};
  },[base,id,watch,running]);
  useEffect(()=>{
    if(watch&&row?.job?.id===watch&&row.job.state!=='running'){setWatch(null);onChanged();}
  },[watch,row?.job?.id,row?.job?.state,onChanged]);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[onClose]);
  const action=async(fn:()=>Promise<unknown>)=>{setBusy(true);setError('');try{await fn();}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
  const generate=()=>void action(async()=>{
    const r=await request<{jobId:string|null}>(base+'/'+id+'/generate',{template,color,scale,regenerate:true});
    setWatch(r.jobId);setView('quad');onChanged();
  });
  const approve=()=>void action(async()=>{
    await request(base+'/'+id+'/approve',{modelId:model?.id});onChanged();
    setData(await request<Listing>(base));
  });
  return <div className="ap-sheet-back"><section className="ap-sheet sculta-dialog" role="dialog" aria-modal="true" aria-label="Sculta object model">
    <header><h2>{name} · Sculta</h2><button type="button" aria-label="Close" onClick={onClose}><X size={18}/></button></header>
    {!data&&!error&&<Progress label="Loading object references"/>}
    {data&&<>
      <p>Choose a model template and adjust its color and size. Generated references can be linked to this story object.</p>
      <label>Object template<select value={template} disabled={busy||running} onChange={e=>{setTemplate(e.target.value);setColor(data.templates[e.target.value]?.color??'#303b4c');}}>
        <option value="">Choose a template</option>{Object.entries(data.templates).map(([key,t])=><option key={key} value={key}>{t.label}</option>)}
      </select></label>
      <label>Base color<input type="color" value={color} onChange={e=>setColor(e.target.value)} disabled={busy||running}/></label>
      <label>Size multiplier<input type="number" min={0.25} max={4} step={0.25} value={scale} onChange={e=>setScale(Number(e.target.value))} disabled={busy||running}/></label>
      {data.templates[template]&&<small>Base dimensions at this scale · {data.templates[template].size.map(n=>+(n*scale).toFixed(3)).join(' × ')} m</small>}
      {running?<><Progress label={row.job?.stage??'Building Sculta model'}/><button type="button" onClick={()=>void action(()=>request('/jobs/'+row.job!.id+'/cancel',{}))}>Cancel generation</button></>
        :<button type="button" className="primary" disabled={busy||!template||scale<0.25||scale>4} onClick={generate}>{model?'Regenerate model':'Generate with Sculta'}</button>}
      {row?.job&&['failed','cancelled','interrupted'].includes(row.job.state)&&<p role="status">{row.job.detail||row.job.stage}</p>}
      {model&&<>
        <h3>Reference views · revision {model.revision}</h3>
        {model.stale&&<p role="status">The story object changed. Generate a new model before linking it.</p>}
        <div className="inline sculta-views">{[...views,'3d' as const].map(v=><button type="button" key={v} aria-pressed={view===v} onClick={()=>setView(v)}>{v==='3d'?'3D':v}</button>)}</div>
        {view==='3d'?<Suspense fallback={<Progress label="Loading 3D viewer"/>}><ModelViewer assetId={model.files.glb.id}/></Suspense>:
          <img className="sculta-preview" src={'/api/assets/'+model.files[view].id} alt={name+' '+view+' reference'}/>}
        <a className="button" href={'/api/assets/'+model.files.glb.id} download={name+'.glb'}><Download size={16}/> Download GLB</a>
        <small>{Object.keys(model.checks).length} parts passed geometry checks. Visual resemblance still needs review.</small>
        <details><summary>Model script</summary><pre>{model.script}</pre></details>
        <button type="button" className="primary" disabled={busy||running||model.stale||model.linked} onClick={approve}>
          {model.linked?'Reference linked':'Approve and link reference'}</button>
      </>}
    </>}
    {error&&<p role="alert">{error}</p>}
  </section></div>;
}
