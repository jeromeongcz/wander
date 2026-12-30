import {isTestSize} from '../shared/export.ts';
import type {State} from '../shared/model.ts';

export const projectTabs=[['running','Running'],['continue','Continue'],['review','Review'],['draft','Drafts'],['finished','Finished'],['all','All']] as const;
export type ProjectTab=typeof projectTabs[number][0];
/** Dates are days as a date field gives them, such as 2026-12-25. Empty means no limit. */
export type ProjectFilter={name:string;from:string;to:string};
export const noFilter:ProjectFilter={name:'',from:'',to:''};
type Work=Pick<State,'gates'|'exports'|'autopilot'>;

const fullExport=(id:string,exports:State['exports'],states:string[])=>exports.some(e=>e.project_id===id&&!e.options.sceneId&&!e.sequenceStale&&states.includes(e.state));
/** The whole video was exported and nothing changed since. A small test video does not count. */
export const isExported=(id:string,exports:State['exports'])=>fullExport(id,exports.filter(e=>!isTestSize(e.options)),['completed']);

/** Running: the app works on it now. Finished: exported, and nothing changed since. Continue: it stopped, was paused or cancelled, and waits for the user.
    Review: every shot is approved, so the whole video can be watched, but it is not exported. Draft: everything else. */
export function projectStage(id:string,{gates,exports,autopilot}:Work):Exclude<ProjectTab,'all'>{
  const run=autopilot?.find(r=>r.projectId===id)?.state;
  if(run==='running'||fullExport(id,exports,['queued','running']))return 'running';
  if(isExported(id,exports))return 'finished';
  if(run&&run!=='completed'||fullExport(id,exports,['paused']))return 'continue';
  return gates[id]?.visuals?'review':'draft';
}

// Swedish writes a local date the way a date field does: 2026-12-25.
const day=(ms:number)=>new Date(ms).toLocaleDateString('sv');
/** The projects of a tab that match the name and were last updated in the days asked for. */
export function filterProjects<P extends {id:string;title:string;updated:number}>(projects:P[],tab:ProjectTab,{name,from,to}:ProjectFilter,work:Work){
  const wanted=name.trim().toLowerCase();
  return projects.filter(p=>(tab==='all'||projectStage(p.id,work)===tab)&&p.title.toLowerCase().includes(wanted)
    &&(!from||day(p.updated)>=from)&&(!to||day(p.updated)<=to));
}

type Told={logline?:string;storyArc?:string}|null|undefined;
/** What a project card tells about the story: the synopsis somebody wrote in the notes, or else the hook and the story arc of the plan. */
export function synopsisOf(notes:string,plan:Told):string[]{
  const own=/^\s*synopsis\s*:[^\S\n]*\n?[^\S\n]*(\S[\s\S]*?)\s*(?:\n\s*\n|(?![\s\S]))/im.exec(notes.replace(/\r/g,''))?.[1];
  return own?[own]:[...new Set([plan?.logline,plan?.storyArc])].filter((text):text is string=>!!text?.trim());
}
