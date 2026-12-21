import { Check, Sparkles } from 'lucide-react';

/** Small illustrated option tiles. Single or multi select; `order` shows 1/2 on picked tiles for ordered picks. */
export function SampleGrid({items,art,selected,onPick,label,max}:{items:readonly string[];art:(name:string)=>string;selected:string[];
  onPick:(name:string)=>void;label:string;max?:number}){
  return <div className="sample-grid" role="group" aria-label={label}>{items.map(name=>{
    const i=selected.indexOf(name),on=i>=0;
    return <button key={name} type="button" className={'sample-tile'+(on?' on':'')} aria-pressed={on} onClick={()=>onPick(name)} title={name}>
      <span className="sample-cover"><img src={art(name)} alt="" width={160} height={90} loading="lazy"/>
        {on&&<span className="sample-check" aria-hidden="true">{max&&max>1?i+1:<Check size={11}/>}</span>}</span>
      <span className="sample-name">{name==='AI decides'&&<Sparkles size={11}/>} {name}</span>
    </button>;})}</div>;
}
