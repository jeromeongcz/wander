import {useRef,useState} from 'react';
import type {KeyboardEvent,ReactNode} from 'react';
import {CalendarDays,Search} from 'lucide-react';
import {noFilter,projectTabs,type ProjectFilter,type ProjectTab} from './project-filter.ts';

const empty:Record<ProjectTab,[string,string]>={
  running:['Nothing is running','A video is here while the app makes or exports it.'],
  continue:['Nothing to continue','A video comes here when it stopped, or when you paused or cancelled it.'],
  review:['Nothing to review','A video comes here when all its shots are approved and it is not exported yet.'],
  draft:['No drafts','A video is here when you started it and nothing is running, waiting or ready to review.'],
  finished:['Nothing finished yet','A video comes here when it is exported and nothing changed since.'],
  all:['No projects yet',''],
};

/** An empty date says so in words: an iPhone shows nothing in it, and a computer a pattern such as mm/dd/yyyy. */
function DayField({label,value,min,max,onChange}:{label:string;value:string;min?:string;max?:string;onChange:(value:string)=>void}){
  return <label className="day-field" data-empty={!value||undefined}>{label}<span className="day-box"><input type="date" value={value} min={min||undefined} max={max||undefined} onChange={e=>onChange(e.target.value)}/>{!value&&<span aria-hidden="true">Any day</span>}</span></label>;
}

/** The tabs, the search and the dates, which stay folded until they are asked for, above the project cards. */
export function ProjectFilters({tab,setTab,filter,setFilter,counts,children}:{tab:ProjectTab;setTab:(tab:ProjectTab)=>void;filter:ProjectFilter;setFilter:(filter:ProjectFilter)=>void;/** How many projects each tab shows with these filters. */counts:Record<ProjectTab,number>;children:ReactNode}){
  const name=useRef<HTMLInputElement>(null),dated=!!(filter.from||filter.to),filtered=!!filter.name.trim()||dated,[dates,setDates]=useState(dated);
  const keyDown=(e:KeyboardEvent)=>{
    const at=projectTabs.findIndex(([id])=>id===tab),last=projectTabs.length-1;
    const next=e.key==='ArrowRight'?(at===last?0:at+1):e.key==='ArrowLeft'?(at===0?last:at-1):e.key==='Home'?0:e.key==='End'?last:-1;
    if(next<0)return;e.preventDefault();setTab(projectTabs[next]![0]);document.getElementById('project-tab-'+projectTabs[next]![0])?.focus();
  };
  const [title,help]=filtered?['No projects match','Try another name or date, or clear the filters.']:empty[tab];
  return <>
    <div className="project-tabs" role="tablist" aria-label="Projects by progress" onKeyDown={keyDown}>{projectTabs.map(([id,label])=>
      <button type="button" role="tab" key={id} id={'project-tab-'+id} data-stage={counts[id]?id:undefined} aria-controls="project-tab-panel" aria-selected={tab===id} tabIndex={tab===id?0:-1} onClick={()=>setTab(id)}><span>{label}</span> <strong>{counts[id]}</strong></button>)}</div>
    <div role="tabpanel" id="project-tab-panel" aria-labelledby={'project-tab-'+tab}>
      <div className="library-filter project-filter" role="group" aria-label="Filter projects">
        <label className="project-search"><Search size={16} aria-hidden="true"/><input ref={name} type="search" aria-label="Name" value={filter.name} placeholder="Search projects" maxLength={100} onChange={e=>setFilter({...filter,name:e.target.value})}/></label>
        <button type="button" aria-expanded={dates} aria-controls="project-dates" data-on={dated||undefined} title={dated?'Only projects updated on the chosen days':'Filter by the day a project was updated'} onClick={()=>setDates(!dates)}><CalendarDays size={16} aria-hidden="true"/> Dates</button>
        {filtered&&<button type="button" aria-label="Clear filters" onClick={()=>{setFilter(noFilter);name.current?.focus();}}>Clear</button>}
        <div className="project-dates" id="project-dates" hidden={!dates}>
          <DayField label="Updated from" value={filter.from} max={filter.to} onChange={from=>setFilter({...filter,from})}/>
          <DayField label="Updated to" value={filter.to} min={filter.from} onChange={to=>setFilter({...filter,to})}/>
        </div>
      </div>
      <div role="status">{!counts[tab]&&<div className="projects-empty"><h2>{title}</h2><p>{help}</p></div>}</div>
      {children}
    </div>
  </>;
}
