import { EngineCard } from './audio-engines.tsx';
import { RecognitionModels } from './audio-recognition-models.tsx';
import type { Job } from '../shared/model.ts';

const labels = [['generation','Voice Generation'],['recognition','Speech Recognition']] as const;

/** Catalog actions remain beside Audio Production; host-wide settings live under Settings → Production. */
export function EngineManagerView({view,setView,jobs,onChange}:{view:typeof labels[number][0];setView:(view:typeof labels[number][0])=>void;jobs:Job[];onChange:()=>void}) {
  const onKeyDown=(event:React.KeyboardEvent)=>{const at=labels.findIndex(([id])=>id===view),next=event.key==='ArrowRight'?(at+1)%labels.length:event.key==='ArrowLeft'?(at+labels.length-1)%labels.length:event.key==='Home'?0:event.key==='End'?labels.length-1:-1;if(next<0)return;event.preventDefault();const id=labels[next]![0];setView(id);document.getElementById('engine-tab-'+id)?.focus();};
  return <section className="engine-manager" aria-label="Engine and model manager">
    <div className="engine-manager-tabs" role="tablist" aria-label="Engine manager sections" onKeyDown={onKeyDown}>{labels.map(([id,label])=><button type="button" role="tab" aria-selected={view===id} tabIndex={view===id?0:-1} aria-controls={'engine-panel-'+id} id={'engine-tab-'+id} key={id} onClick={()=>setView(id)}>{label}</button>)}</div>
    {view==='generation'&&<div role="tabpanel" id="engine-panel-generation" aria-labelledby="engine-tab-generation"><EngineCard jobs={jobs} onChange={onChange}/></div>}
    {view==='recognition'&&<div role="tabpanel" id="engine-panel-recognition" aria-labelledby="engine-tab-recognition"><RecognitionModels jobs={jobs} onChange={onChange}/></div>}
  </section>;
}
