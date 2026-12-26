import {isTestSize} from '../shared/export.ts';
import type {State} from '../shared/model.ts';

export const projectTabs=[['progress','In progress'],['review','For Review'],['all','All']] as const;
export type ProjectTab=typeof projectTabs[number][0];
/** Dates are days as a date field gives them, such as 2026-12-25. Empty means no limit. */
export type ProjectFilter={name:string;from:string;to:string};
export const noFilter:ProjectFilter={name:'',from:'',to:''};
type Work=Pick<State,'gates'|'exports'|'autopilot'>;

const fullExport=(id:string,exports:State['exports'],states:string[])=>exports.some(e=>e.project_id===id&&!e.options.sceneId&&!e.sequenceStale&&states.includes(e.state));
/** The whole video was exported and nothing changed since. A small test video does not count. */
export const isExported=(id:string,exports:State['exports'])=>fullExport(id,exports.filter(e=>!isTestSize(e.options)),['completed']);

/** For review: every shot is approved, so the whole video can be watched, but it is not exported. While the app still works on it, it is in progress. */
export function projectStage(id:string,{gates,exports,autopilot}:Work):'progress'|'review'|'finished'{
  if(autopilot?.some(r=>r.projectId===id&&r.state==='running')||fullExport(id,exports,['queued','paused','running']))return 'progress';
  return isExported(id,exports)?'finished':gates[id]?.visuals?'review':'progress';
}

// Swedish writes a local date the way a date field does: 2026-12-25.
const day=(ms:number)=>new Date(ms).toLocaleDateString('sv');
/** The projects of a tab that match the name and were last updated in the days asked for. Finished ones are only under All. */
export function filterProjects<P extends {id:string;title:string;updated:number}>(projects:P[],tab:ProjectTab,{name,from,to}:ProjectFilter,work:Work){
  const wanted=name.trim().toLowerCase();
  return projects.filter(p=>(tab==='all'||projectStage(p.id,work)===tab)&&p.title.toLowerCase().includes(wanted)
    &&(!from||day(p.updated)>=from)&&(!to||day(p.updated)<=to));
}
