import {useRef} from 'react';
import type {KeyboardEvent,ReactNode} from 'react';
import {noFilter,projectTabs,type ProjectFilter,type ProjectTab} from './project-filter.ts';

const empty:Record<ProjectTab,[string,string]>={
  progress:['Nothing in progress','Your other videos are under For Review or All.'],
  review:['Nothing to review','A video comes here when all its shots are approved and it is not exported yet.'],
  all:['No projects yet',''],
};

/** The tabs and the name and date filters above the project cards. */
export function ProjectFilters({tab,setTab,filter,setFilter,found,children}:{tab:ProjectTab;setTab:(tab:ProjectTab)=>void;filter:ProjectFilter;setFilter:(filter:ProjectFilter)=>void;/** How many cards are shown. */found:number;children:ReactNode}){
  const name=useRef<HTMLInputElement>(null),filtered=!!(filter.name.trim()||filter.from||filter.to);
  const keyDown=(e:KeyboardEvent)=>{
    const at=projectTabs.findIndex(([id])=>id===tab),last=projectTabs.length-1;
    const next=e.key==='ArrowRight'?(at===last?0:at+1):e.key==='ArrowLeft'?(at===0?last:at-1):e.key==='Home'?0:e.key==='End'?last:-1;
    if(next<0)return;e.preventDefault();setTab(projectTabs[next]![0]);document.getElementById('project-tab-'+projectTabs[next]![0])?.focus();
  };
  const [title,help]=filtered?['No projects match','Try another name or date, or clear the filters.']:empty[tab];
  return <>
    <div className="segments settings-tabs" role="tablist" aria-label="Projects by progress" onKeyDown={keyDown}>{projectTabs.map(([id,label])=>
      <button type="button" role="tab" key={id} id={'project-tab-'+id} aria-controls="project-tab-panel" aria-selected={tab===id} tabIndex={tab===id?0:-1} onClick={()=>setTab(id)}>{label}</button>)}</div>
    <div role="tabpanel" id="project-tab-panel" aria-labelledby={'project-tab-'+tab}>
      <div className="library-filter project-filter" role="group" aria-label="Filter projects">
        <label>Name<input ref={name} type="search" value={filter.name} placeholder="Project name" maxLength={100} onChange={e=>setFilter({...filter,name:e.target.value})}/></label>
        <label>Updated from<input type="date" value={filter.from} max={filter.to||undefined} onChange={e=>setFilter({...filter,from:e.target.value})}/></label>
        <label>Updated to<input type="date" value={filter.to} min={filter.from||undefined} onChange={e=>setFilter({...filter,to:e.target.value})}/></label>
        {filtered&&<button type="button" onClick={()=>{setFilter(noFilter);name.current?.focus();}}>Clear filters</button>}
      </div>
      <div role="status">{!found&&<div className="projects-empty"><h2>{title}</h2><p>{help}</p></div>}</div>
      {children}
    </div>
  </>;
}
