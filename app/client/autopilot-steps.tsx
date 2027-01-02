import './autopilot-steps.css';
import {autopilotSteps,type AutopilotStep,type AutopilotStepStatus} from '../shared/autopilot.ts';

/** Before a project exists, later steps are a preview of the workflow. */
export function AutopilotSteps({active,onSelect,statuses}:{active:AutopilotStep;onSelect?:(step:AutopilotStep)=>void;statuses?:Record<AutopilotStep,AutopilotStepStatus>}){
  return <nav className={'ap-step-navigation'+(onSelect?'':' ap-step-intro')} aria-label="Create steps">
    {!onSelect&&<div className="ap-step-heading"><strong>Autopilot AI</strong><small>Six steps from story to export</small></div>}
    <ol className="ap-step-list">{autopilotSteps.map((step,i)=>{
      const current=step===active;
      const content=<><span className="ap-step-number" aria-hidden="true">{i+1}</span><span className="ap-step-name">{step}
        {(!onSelect||statuses)&&<small>{statuses?.[step]??(current?'Active':'Pending')}</small>}</span></>;
      return <li key={step} data-current={current||undefined}>
        {onSelect?<button type="button" aria-current={current?'step':undefined} onClick={()=>onSelect(step)}>{content}</button>:
          <div aria-current={current?'step':undefined}>{content}</div>}
      </li>;
    })}</ol>
    {!onSelect&&<small className="ap-step-help">You can review and edit each step after creating or saving the project.</small>}
  </nav>;
}
