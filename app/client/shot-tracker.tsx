import { useMemo } from 'react';
import { ChevronDown, Grid3x3 } from 'lucide-react';
import type { Draft } from '../shared/creative.ts';
import { shotTracker } from '../shared/shot-tracker.ts';
import type { Presence, TrackedShot } from '../shared/shot-tracker.ts';

const says: Record<Presence, string> = { speaks: 'speaks', voice: 'speaks off screen', seen: 'is on screen', away: 'is not in the shot' };
const legend: [Presence, string][] = [['seen', 'On screen'], ['speaks', 'Speaks'], ['voice', 'Speaks off screen'], ['away', 'Not in the shot']];

/** A map of the whole story: one row for each character, one column for each shot. Selecting a shot opens it. */
export function ShotTracker({ draft, onOpen }: { draft: Draft; onOpen: (sceneId: string, shotId: string) => void }) {
  const { shots, characters, notes } = useMemo(() => shotTracker(draft), [draft]);
  if (!shots.length || !characters.length) return null;
  const scenes = shots.filter(s => s.shot === 1).map(s => ({ n: s.scene, shots: shots.filter(x => x.scene === s.scene).length }));
  const place = (s: TrackedShot) => `Scene ${s.scene}, shot ${s.shot}: ${s.title}`, first = (s: TrackedShot) => s.shot === 1 ? 'first' : undefined;
  const used = new Set(characters.flatMap(c => c.cells));
  return <details className="vi-group vi-collapsible tracker" open>
    <summary className="vi-group-head"><span className="asset-group-icon"><Grid3x3 size={15} /></span><h3>Shot tracker</h3>
      <span className="chip">{scenes.length} scene{scenes.length === 1 ? '' : 's'}, {shots.length} shot{shots.length === 1 ? '' : 's'}</span>{!!notes.length && <span className="chip">{notes.length} to look at</span>}
      <span className="vi-spacer" /><ChevronDown size={16} className="vi-chevron" /></summary>
    <p className="muted">Who is in every shot. Select a shot to open it.</p>
    <div className="tracker-scroll" role="region" aria-label="Characters in every shot" tabIndex={0}><table>
      <thead>
        <tr><th scope="col" rowSpan={2}>Character</th>{scenes.map(s => <th key={s.n} scope="colgroup" colSpan={s.shots} className="first"><span className="visually-hidden">Scene </span>{s.n}</th>)}<th scope="col" rowSpan={2}>On screen</th></tr>
        <tr>{shots.map(s => <th key={s.id} scope="col" className={first(s)}><button type="button" aria-label={place(s)} title={place(s)} onClick={() => onOpen(s.sceneId, s.id)}>{s.shot}</button></th>)}</tr>
      </thead>
      <tbody>{characters.map(c => <tr key={c.id}><th scope="row" title={c.name}>{c.name}</th>
        {c.cells.map((is, i) => <td key={shots[i]!.id} className={first(shots[i]!)} title={`${c.name} ${says[is]}. ${place(shots[i]!)}`} onClick={() => onOpen(shots[i]!.sceneId, shots[i]!.id)}><i data-is={is}><span className="visually-hidden">{says[is]}</span></i></td>)}
        <td>{c.seconds}s</td></tr>)}</tbody>
    </table></div>
    <div className="tracker-legend">{legend.filter(([is]) => used.has(is)).map(([is, label]) => <span key={is}><i data-is={is} aria-hidden="true" />{label}</span>)}</div>
    {!!notes.length && <div><strong>Worth a look</strong><ul>{notes.map(n => <li key={n}>{n}</li>)}</ul><small className="muted">These can be what you intended. Nothing here stops your video.</small></div>}
  </details>;
}
