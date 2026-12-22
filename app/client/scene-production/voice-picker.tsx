import {useEffect,useState} from 'react';
import type {Sheet} from './production-types.ts';

export const engineName=(engine:string|null|undefined)=>({voxcpm2:'VoxCPM2',voicestudio:'VoiceStudio','zonos3-mini':'Zonos3-Mini',system:'System voices',edge:'Edge (online)'}[engine??'']??engine??'System voices');
// Cloned voices belong to the engine that made them; these are always listed so it is clear when one has no voices yet.
const cloneEngines=['voxcpm2','voicestudio'];
type Option=NonNullable<Sheet['voiceOptions']>[number];
const engineOf=(item?:Option)=>item?(item.engine??'system'):'';

/** The engine first, then the voices that engine can speak. Cloned voices come from approved voice profiles: each lists under the engine its approved version was made with. */
export function VoicePicker({label,value,options,fallback,keep,disabled,compact,onChange}:{label:string;value:string;options:Option[];fallback?:Option;keep?:string;disabled?:boolean;compact?:boolean;onChange:(voice:string)=>void}){
  const all=fallback&&!options.some(item=>item.id===fallback.id)?[fallback,...options]:options;
  const current=all.find(item=>item.id===value);
  const [engine,setEngine]=useState(engineOf(current)||cloneEngines[0]!);
  useEffect(()=>{if(current)setEngine(engineOf(current));},[current?.id]);
  const engines=[...new Set([...cloneEngines,...all.map(engineOf)])];
  const voices=all.filter(item=>engineOf(item)===engine);
  const pickEngine=(next:string)=>{
    setEngine(next);
    const list=all.filter(item=>engineOf(item)===next);
    // The same voice profile on the new engine if it has one, else the first voice there; with none, the choice is left as it was.
    const same=list.find(item=>current?.profileId&&item.profileId===current.profileId);
    const chosen=same??list[0];
    if(chosen)onChange(chosen.id);else if(keep!==undefined)onChange('');
  };
  // In a card the name is already shown, so the captions are just Engine and Voice; the selects keep their full accessible names.
  return <div className={compact?'voice-picker-fields':undefined} style={compact?undefined:{display:'contents'}}>
    <label>{compact?'Engine':label+' · Engine'}<select aria-label={label+' engine'} value={engine} disabled={disabled} onChange={event=>pickEngine(event.target.value)}>
      {engines.map(item=><option value={item} key={item}>{engineName(item)}{all.some(option=>engineOf(option)===item)?'':' · no voices yet'}</option>)}</select></label>
    <label>{compact?'Voice':label+' · Voice'}<select aria-label={label} value={voices.some(item=>item.id===value)?value:''} disabled={disabled||!voices.length} onChange={event=>onChange(event.target.value)}>
      {(keep!==undefined||!voices.some(item=>item.id===value))&&<option value="">{keep??'Choose a voice'}</option>}
      {voices.map(item=><option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
    {!voices.length&&<small className="muted voice-picker-empty">No approved {engineName(engine)} voice yet.{cloneEngines.includes(engine)?' Make a voice profile with this engine in Audio Production and approve it; it will show here.':''}</small>}
  </div>;
}
