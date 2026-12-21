import { useState } from 'react';
import {motionSummaryLabel,shotMotionSummary} from '../shared/motion-coverage.ts';
import type {ShotSpec} from '../shared/creative-v2.ts';
import { ChevronLeft, ChevronRight, Check, ChevronDown } from 'lucide-react';
export { sceneStatus } from '../shared/scene-status.ts';

/** One shot in the approved plan, as the Scene Production sheet lists it. */
export type NavigatorShot = { id: string; sceneId: string; sceneTitle: string; title: string; seconds: number; approved?: boolean; sequences: ShotSpec['sequences']; motionIntents?:ShotSpec['motionIntents']; /** Replaces the picture-motion summary for a drawn shot. */ note?: string };
/** One scene of the creative plan, planned or not (CR-012). */
export type NavigatorScene = { id: string; title: string; planned: boolean; approved?: boolean; seconds?: number };

/**
 * Scene Production's left navigator: every scene of the plan, including unplanned ones, with its status, shot count and length.
 * It changes only the scene and shot selection the workspace already uses; it does not edit the plan.
 */
export function SceneNavigator({ shots, scenes, composed = false, scene, shot, disabled, onScene, onShot }: {
  shots: NavigatorShot[]; scenes?: NavigatorScene[]; composed?: boolean; scene: string; shot: string; disabled: boolean;
  onScene: (sceneId: string) => void; onShot: (shotId: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const planned: NavigatorScene[] = scenes ?? [...new Map<string, NavigatorScene>(shots.map(q => [q.sceneId, { id: q.sceneId, title: q.sceneTitle, planned: true, approved: true }])).values()];
  const groups = planned.map(s => {
    const own = shots.filter(q => q.sceneId === s.id);
    const approvedShots=own.filter(q=>q.approved).length;
    const complete=s.planned&&s.approved&&own.length>0&&approvedShots===own.length;
    return { id:s.id,title:s.title,shots:own,approvedShots,complete,status:complete?(composed?'Completed':'Shots approved'):!s.planned?'Not planned':!s.approved?'Plan awaiting approval':'In production',seconds:s.seconds??own.reduce((sum,q)=>sum+q.seconds,0) };
  });
  return <nav className={'scene-navigator' + (open ? '' : ' is-collapsed')} aria-label="Scene navigator">
    <div className="scene-navigator-head">
      {open && <div><strong>Scenes</strong><small className="muted">{groups.length} scenes · {shots.length} shots</small></div>}
      <button type="button" className="icon" aria-expanded={open} aria-controls="scene-navigator-list"
        aria-label={open ? 'Collapse scene list' : 'Expand scene list'} title={open ? 'Collapse scene list' : 'Expand scene list'}
        onClick={() => setOpen(value => !value)}>{open ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}</button>
    </div>
    {open && <div id="scene-navigator-list" className="scene-navigator-list">
      <button type="button" className="scene-nav-all" aria-pressed={!scene} disabled={disabled} onClick={() => onScene('')}>
        All scenes <small>{shots.length} {shots.length === 1 ? 'shot' : 'shots'}</small>
      </button>
      {groups.map((group, index) => <div key={group.id} className={'scene-nav-scene'+(scene===group.id?' is-selected':'')}>
        <button type="button" aria-pressed={scene === group.id} data-scene-id={group.id} aria-label={`Open scene ${group.title}`} disabled={disabled} onClick={() => onScene(group.id)}>
          <span className="scene-nav-number">{group.complete?<Check size={13}/>:index + 1}</span>
          <span className="scene-nav-copy">
            <strong>{group.title}</strong>
            <small>{group.seconds}s · {group.shots.length} shots</small>
            <span className="scene-nav-status">{group.status}</span>
            {group.shots.length>0&&<span className="scene-nav-progress"><progress aria-label={group.title+' approved shots'} value={group.approvedShots} max={group.shots.length}/><small>{group.approvedShots}/{group.shots.length}</small></span>}
          </span>
          <ChevronDown size={14} className="scene-nav-expand" aria-hidden="true"/>
        </button>
        {scene === group.id && group.shots.length > 0 && <ol className="scene-nav-shots" aria-label={`Shots in ${group.title}`}>
          {group.shots.map((q, position) => {
            const summary=shotMotionSummary([q]);
            const representation=summary.animated?'Animated shot':summary.still?'Still shot':summary.fullFrame?'Complete shot':`${summary.sequences} ${summary.sequences===1?'sequence':'sequences'}`;
            return <li key={q.id}>
            <button type="button" aria-pressed={shot === q.id} data-shot-id={q.id} aria-label={`Open shot ${q.title}`} disabled={disabled} onClick={() => onShot(q.id)}>
              <span className="scene-nav-shot-number">{position+1}</span><span className="scene-nav-shot-copy">{q.title}<small>{q.seconds}s · {q.approved?'Approved':'Draft'} · {q.note??representation+' · '+motionSummaryLabel([q])}</small></span>{q.approved&&<Check size={13} aria-hidden="true"/>}
            </button>
          </li>;})}
        </ol>}
      </div>)}
    </div>}
  </nav>;
}
