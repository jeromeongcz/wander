import {useMemo,useState} from 'react';
import {Sparkles} from 'lucide-react';
import {motionEffectCatalog,isSubjectEffect,type MotionEffectPreset} from '../shared/motion-effects.ts';

export function MotionEffectLibrary({onApply,disabled=false}:{onApply?:(preset:MotionEffectPreset)=>void;disabled?:boolean}){
  const [query,setQuery]=useState(''),[category,setCategory]=useState('All');
  const fullFrame=motionEffectCatalog.filter(item=>!isSubjectEffect(item.id));
  const categories=['All',...new Set(fullFrame.map(item=>item.category))];
  const shown=useMemo(()=>fullFrame.filter(item=>(category==='All'||item.category===category)&&
    (item.name+' '+item.description+' '+item.category).toLowerCase().includes(query.trim().toLowerCase())),[category,query]);
  return <section className="panel motion-effect-library" aria-label="Motion and effects library">
    <div className="line"><h2><Sparkles size={18}/> Motion &amp; Effects Library</h2><small>{fullFrame.length} built-in presets</small></div>
    <p className="muted">Reusable deterministic overlays rendered with the current shot preview and export. They never replace source artwork. For subject-only effects, use an approved SAM 2 mask in Motion &amp; Animation.</p>
    <div className="inline"><input aria-label="Search motion effects" placeholder="Search effects" value={query} onChange={event=>setQuery(event.target.value)}/>
      <select aria-label="Filter effect category" value={category} onChange={event=>setCategory(event.target.value)}>{categories.map(item=><option key={item}>{item}</option>)}</select></div>
    {!shown.length&&<p className="muted">No effects match this search.</p>}
    <div className="cards">{shown.map(item=><article className="library-card motion-effect-card" key={item.id}>
      <span className="tag">{item.category}</span><strong>{item.name}</strong><small>{item.description}</small>
      <small>Full-frame overlay · local renderer · no image generation</small>
      {onApply&&<button type="button" className="subtle" disabled={disabled} onClick={()=>onApply(item)}>Use for selected shots</button>}
    </article>)}</div>
    {!onApply&&<small className="muted">To apply a preset, open a project’s Scene Editor → Motion &amp; Animation.</small>}
  </section>;
}
