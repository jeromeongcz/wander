import {useState} from 'react';
import {defaultSubjectMotion,type SubjectMotionOptions} from '../../shared/subject-motion.ts';
import {motionEffectCatalog,isSubjectMotionPreset,type MotionEffectPreset} from '../../shared/motion-effects.ts';

export function SubjectMotionControls({sourceId,disabled,onApply}:{sourceId:string;disabled:boolean;
  onApply:(preset:MotionEffectPreset['id'],options:SubjectMotionOptions)=>void}){
  const [preset,setPreset]=useState<MotionEffectPreset['id']>('subject.swing');
  const [options,setOptions]=useState<SubjectMotionOptions>(defaultSubjectMotion);
  const update=(key:keyof SubjectMotionOptions,value:number|boolean)=>setOptions(old=>({...old,[key]:value}));
  return <details className="panel subject-motion-controls"><summary><strong>Move this subject</strong></summary>
    <p className="muted">Click the artwork at the rotation pivot, such as the bell's hanging point. The selected mask moves over a locally reconstructed background. Review the result in Preview Effect.</p>
    <div style={{position:'relative',display:'inline-block',maxWidth:'min(100%, 520px)'}}>
      <img src={'/api/assets/'+encodeURIComponent(sourceId)} alt="Choose the motion pivot on the source artwork" style={{display:'block',width:'100%',cursor:'crosshair'}}
        onClick={event=>{const r=event.currentTarget.getBoundingClientRect();setOptions(old=>({...old,pivotX:Math.max(0,Math.min(1,(event.clientX-r.left)/r.width)),pivotY:Math.max(0,Math.min(1,(event.clientY-r.top)/r.height))}));}}/>
      <span aria-hidden style={{position:'absolute',pointerEvents:'none',left:options.pivotX*100+'%',top:options.pivotY*100+'%',transform:'translate(-50%,-50%)',color:'#ffdf68',fontSize:22}}>✛</span>
    </div>
    <label>Motion<select value={preset} onChange={e=>setPreset(e.target.value as MotionEffectPreset['id'])}>
      {motionEffectCatalog.filter(p=>isSubjectMotionPreset(p.id)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
    </select></label>
    <label>Amount · {Math.round(options.amount*100)}%<input type="range" min="0" max="1" step=".05" value={options.amount} onChange={e=>update('amount',Number(e.target.value))}/></label>
    <label>Cycles per second · {options.rate.toFixed(2)}<input type="range" min=".25" max="2" step=".25" value={options.rate} onChange={e=>update('rate',Number(e.target.value))}/></label>
    <label>Damping · {Math.round(options.damping*100)}%<input type="range" min="0" max="1" step=".05" value={options.damping} onChange={e=>update('damping',Number(e.target.value))}/></label>
    <label><input type="checkbox" checked={options.loop} onChange={e=>update('loop',e.target.checked)}/> Loop motion</label>
    <small className="muted">Pivot: {Math.round(options.pivotX*100)}%, {Math.round(options.pivotY*100)}%. Still-image masks only. One subject motion per shot.</small>
    <button type="button" className="primary" disabled={disabled||options.amount===0} onClick={()=>onApply(preset,options)}>Apply subject motion</button>
  </details>;
}
