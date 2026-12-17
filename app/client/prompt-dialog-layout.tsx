import type {ReactNode} from 'react';
import {Clapperboard,Code2,FileText,Info,LayoutList,X} from 'lucide-react';

/** Presentation only: the approved whole-shot popup is the layout authority.
 * Callers retain their own compilation, scope, reference and clipboard state. */
export type PromptTab='overview'|'full'|'raw';
export function PromptHeader({title,subtitle,close,id,className=''}:{title:string;subtitle?:string;close:()=>void;id?:string;className?:string}){
  return <header className={'shot-prompt-head '+className}><Clapperboard aria-hidden="true"/><div><h2 id={id}>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button type="button" className="icon" aria-label="Close" onClick={close}><X/></button></header>;
}
export function PromptStat({icon,label,value}:{icon:ReactNode;label:string;value:string}){
  return <div className="shot-stat">{icon}<span><small>{label}</small><strong>{value}</strong></span></div>;
}
export function PromptColumns({children}:{children:ReactNode}){
  return <div className="shot-prompt-columns">{children}</div>;
}
export function PromptTabs({tab,onChange}:{tab:PromptTab;onChange:(tab:PromptTab)=>void}){
  return <div className="shot-prompt-tabs" role="tablist" aria-label="Prompt view">{([['overview','Overview',<LayoutList aria-hidden="true"/>],['full','Full Prompt',<FileText aria-hidden="true"/>],['raw','Raw Text',<Code2 aria-hidden="true"/>]] as const).map(([id,label,icon])=><button key={id} type="button" role="tab" aria-selected={tab===id} onClick={()=>onChange(id)}>{icon}{label}</button>)}</div>;
}
export function PromptHow({steps}:{steps:string[]}){
  return <div className="shot-how"><span><Info aria-hidden="true"/><strong>How it works</strong></span><ol>{steps.map((step,index)=><li key={index}>{step}</li>)}</ol></div>;
}
export function PromptFooter({close,status,children,className='',statusClassName=''}:{close:()=>void;status:string;children:ReactNode;className?:string;statusClassName?:string}){
  return <footer className={'shot-prompt-foot '+className}><button type="button" className="shot-cancel" onClick={close}>Cancel</button><p role="status" className={statusClassName}>{status}</p>{children}</footer>;
}
