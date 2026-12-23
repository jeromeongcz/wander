import {useMemo,useState} from 'react';
import {Copy,MessageSquareText} from 'lucide-react';
import {copyText} from '../copy-text.ts';
import {audioPrompts} from '../../shared/audio-prompt.ts';
import type {Production} from './use-production.ts';

const chunks=[[0,'One prompt'],[60,'Parts of about 1 minute'],[120,'Parts of about 2 minutes'],[180,'Parts of about 3 minutes']] as const;

/** One prompt for an outside audio tool: the whole project, one scene, or chosen scenes, optionally split into parts for long videos. */
export function ExternalAudioPromptCard({production}:{production:Production}){
  const {sheet,setStatus,setError}=production;
  const plan=sheet?.audioPlan;
  const [chosen,setChosen]=useState<string[]>([]),[chunk,setChunk]=useState(0),[copied,setCopied]=useState('');
  const known=chosen.filter(id=>plan?.scenes.some(scene=>scene.id===id));
  const prompts=useMemo(()=>plan?audioPrompts(plan,{sceneIds:known,chunkSeconds:chunk||null}):[],[plan,known.join(','),chunk]);
  if(!plan||!plan.count)return null;
  const everything=!known.length||known.length===plan.scenes.length;
  const noun=everything?'Entire Project':known.length===1?'Scene':'Selected Scenes';
  const copy=async(index:number)=>{
    try{await copyText(prompts[index]!.text);setError('');setCopied(prompts.length>1?`Copied part ${index+1} of ${prompts.length}.`:'Copied.');setStatus('Prompt copied. Paste it into your audio tool, then upload the recording.');}
    catch{setError('Could not copy. Open “Review prompt” and copy the text.');}
  };
  return <details className="audio-group external-prompt"><summary><i className="audio-group-icon" aria-hidden="true"><MessageSquareText size={17}/></i><strong>Prompt for an outside audio tool</strong><span>{plan.count} cues · {plan.seconds.toFixed(1)}s</span></summary>
    <div className="form">
      <fieldset className="caption-modes"><legend>Scenes</legend>
        <label className="audio-enabled"><input type="checkbox" checked={everything&&!known.length} onChange={()=>setChosen([])}/> All scenes</label>
        {plan.scenes.map(scene=>{const has=scene.shots.some(shot=>shot.cues.length);return <label key={scene.id} className="audio-enabled"><input type="checkbox" checked={known.includes(scene.id)} disabled={!has}
          onChange={event=>setChosen(event.target.checked?[...known,scene.id]:known.filter(id=>id!==scene.id))}/> {scene.title}{has?'':' (no speech)'}</label>;})}
      </fieldset>
      <label>Length<select aria-label="Prompt length" value={chunk} onChange={event=>setChunk(Number(event.target.value))}>{chunks.map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label>
      {plan.unresolved.length>0&&<p role="alert" className="warn-text">{plan.unresolved.length} dialogue {plan.unresolved.length===1?'cue has':'cues have'} no identified speaker. Resolve {plan.unresolved.length===1?'it':'them'} in Creative Studio before recording.</p>}
      {plan.timeline.outdated&&<p className="warn-text">The saved timeline edit no longer fits these shots, so the plan order is used. Review the timeline.</p>}
      <div className="audio-cue-actions">
        {prompts.map((prompt,index)=><button key={index} type="button" className="primary" onClick={()=>void copy(index)}><Copy size={15} aria-hidden="true"/> {prompts.length>1?`Copy part ${index+1} of ${prompts.length}`:`Copy ${noun} Audio Prompt`}</button>)}
      </div>
      {copied&&<p role="status">{copied}</p>}
      <details><summary>Review prompt</summary>{prompts.map((prompt,index)=><textarea key={index} className="audio-prompt" readOnly rows={14} aria-label={prompts.length>1?`Audio prompt, part ${index+1}`:'Audio prompt'} value={prompt.text}/>)}</details>
      <small className="muted">Times come from the approved timeline and are guidance for the outside tool. Upload the finished recording on each cue. Nothing is sent from here.</small>
    </div>
  </details>;
}
