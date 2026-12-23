import {revealCue} from './production-types.ts';
import {useState} from 'react';
import {Timer,Wrench} from 'lucide-react';
import {clock} from '../../shared/audio-prompt.ts';
import type {SyncStatus} from '../../shared/sync-report.ts';
import type {Production} from './use-production.ts';

const label:Record<SyncStatus,string>={missing:'No recording','too-long':'Too long',trimmable:'Can be shortened','needs-review':'Needs a listen',waiting:'New take waiting','in-sync':'In sync'};
const attention=(status:SyncStatus)=>status!=='in-sync';

/** Every spoken cue against its slot. "Fix safe timing" shortens only measured silence; new takes always wait for you. */
export function SyncReportCard({production}:{production:Production}){
  const {sheet,busy,act,setAudioEditId,project}=production;
  const report=sheet?.syncReport;
  const [only,setOnly]=useState(true),[index,setIndex]=useState(0);
  if(!report||!report.rows.length)return null;
  const rows=only?report.rows.filter(row=>attention(row.status)):report.rows,{summary}=report,fixable=summary.trimmable;
  const long=summary['too-long']+summary.trimmable;
  const go=(cueId:string)=>{setAudioEditId(cueId);revealCue(project.id,cueId,'center');};
  const next=()=>{const list=report.rows.filter(row=>attention(row.status));if(!list.length)return;const at=index%list.length;setIndex(at+1);go(list[at]!.cueId);};
  return <details className="audio-group sync-report"><summary><i className="audio-group-icon" aria-hidden="true"><Timer size={17}/></i><strong>Synchronization report</strong>
    <span>{summary['in-sync']} of {summary.total} in sync{summary.total-summary['in-sync']?` · ${summary.total-summary['in-sync']} to look at`:''}</span></summary>
    <div className="form">
      <ul className="sync-counts" aria-label="Report summary">{(Object.keys(label) as SyncStatus[]).filter(status=>summary[status]>0).map(status=><li key={status} data-status={status}>{label[status]}: {summary[status]}</li>)}</ul>
      <div className="audio-cue-actions">
        <button type="button" className="primary" disabled={busy||!long} title={long?undefined:'No line is too long'} onClick={()=>void act('Fitting narration','/audio-fit',{auto:true})}><Wrench size={15} aria-hidden="true"/> Fix all Too Long lines ({long})</button>
        {fixable>0&&<button type="button" disabled={busy} onClick={()=>void act('Fixing safe timing','/fix-timing',{})}>Only cut silence, and let me approve each ({fixable})</button>}
        <button type="button" disabled={summary.total===summary['in-sync']} onClick={next}>Review next cue to look at</button>
        <label className="audio-enabled"><input type="checkbox" checked={only} onChange={event=>setOnly(event.target.checked)}/> Only cues to look at</label>
      </div>
      <div className="sync-table" role="table" aria-label="Synchronization report">
        <div role="row" className="sync-head"><span role="columnheader">Cue</span><span role="columnheader">Planned</span><span role="columnheader">Slot</span><span role="columnheader">Recording</span><span role="columnheader">Status</span></div>
        {rows.map(row=><div key={row.cueId} role="row" className="sync-row" data-status={row.status}>
          <span role="cell"><button type="button" className="link-button" onClick={()=>go(row.cueId)}>Cue {String(row.number).padStart(2,'0')}{row.speaker?` · ${row.speaker}`:''}</button></span>
          <span role="cell">{clock(row.start)}–{clock(row.end)}</span>
          <span role="cell">{row.slot.toFixed(2)}s</span>
          <span role="cell">{row.takeSeconds===null&&row.waitingSeconds===null?'—':`${(row.waitingSeconds??row.takeSeconds)!.toFixed(2)}s${row.difference?` (${row.difference>0?'+':''}${row.difference.toFixed(2)})`:''}`}{row.origin?` · ${row.origin}`:''}</span>
          <span role="cell"><span className={'vi-pill '+(row.status==='in-sync'?'approved':'locked')}>{label[row.status]}</span> <small className="muted">{row.detail}</small></span>
        </div>)}
        {!rows.length&&<p className="muted">Every cue fits its slot.</p>}
      </div>
      <small className="muted">The report compares each recording with the time its shot gives it. Fix all cuts the dead air around a line first, then speeds it up by 15% at most. A line that needs more is left alone. You can undo any line from Trim and speed.</small>
    </div>
  </details>;
}
