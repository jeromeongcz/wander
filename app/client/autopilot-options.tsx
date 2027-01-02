import {defaultWorkflow,type Workflow} from '../shared/autopilot.ts';
export {defaultWorkflow,type Workflow} from '../shared/autopilot.ts';
export function WorkflowChoice({value,onChange}:{value:Workflow;onChange:(v:Workflow)=>void}){
  return <div className="ap-mode"><label>Production mode<select value={value.mode} onChange={e=>onChange(e.target.value==='guided'?{mode:'guided',checkpoints:['script','storyboard','audio','video']}:defaultWorkflow)}>
    <option value="autopilot">Autopilot</option><option value="guided">Guided</option></select></label>
    {value.mode==='guided'&&<fieldset><legend>Pause for review</legend>{(['script','storyboard','audio','video'] as const).map(c=><label className="checkline" key={c}><input type="checkbox" checked={value.checkpoints.includes(c)} onChange={e=>onChange({...value,checkpoints:e.target.checked?[...value.checkpoints,c]:value.checkpoints.filter(x=>x!==c)})}/>{c[0]!.toUpperCase()+c.slice(1)}</label>)}</fieldset>}
  </div>;
}

