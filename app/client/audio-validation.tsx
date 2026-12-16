import {copyText} from './copy-text.ts';
import { useState } from 'react';
import { request } from './api.ts';
import { TextDownload } from './audio-download.tsx';

type Item = { id: string; name: string; state: 'works' | 'needs-setup' | 'unavailable'; detail: string };
type Report = { computer: { osName: string; osRelease: string; arch: string; memoryGb: number; diskFreeGb: number | null }; tools: { id: string; name: string; state: 'ready' | 'missing'; detail: string }[]; features: Item[];
  verified: { tested: string[]; notTested: string[]; matchesThisComputer: boolean }; measured: { engine: { clips: number; loadSeconds: number; realTimeFactor: number; peakMemoryGb: number } | null }; warnings: string[]; text: string };
const label = { works: 'Works', 'needs-setup': 'Needs setup', unavailable: 'Not available' } as const;

/** What this computer can do for Audio Production, found by looking, with a plain-text report to share. */
export function ValidationPanel() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const check = async () => { setBusy(true); setError(''); setCopied(false); try { setReport(await request<Report>('/audio-production/validation')); } catch (e) { setError(e instanceof Error ? e.message : 'The check did not work.'); } finally { setBusy(false); } };
  const copy = async () => { try { await copyText(report!.text); setCopied(true); } catch { setError('The report could not be copied. Select it and copy it by hand.'); } };

  return <div className="panel audio-validation" aria-labelledby="audio-validation-title">
    <h2 id="audio-validation-title">This computer</h2>
    <p className="muted">Check what Audio Production can do here: the tools it needs, which features work, and what has and has not been tested. Nothing is installed or sent anywhere.</p>
    <button type="button" className="primary" disabled={busy} onClick={() => void check()}>{busy ? 'Checking…' : report ? 'Check again' : 'Check this computer'}</button>
    {error && <p role="alert" className="audio-error">{error}</p>}
    {report && <>
      <p>{report.computer.osName} {report.computer.osRelease}, {report.computer.arch}, {report.computer.memoryGb} GB memory{report.computer.diskFreeGb !== null ? `, ${report.computer.diskFreeGb} GB free disk space` : ''}.</p>
      {report.warnings.map(w => <p key={w} className="audio-error">{w}</p>)}
      <ul className="validation-list">{[...report.tools.map(t => ({ id: t.id, name: t.name, state: t.state === 'ready' ? 'works' as const : 'unavailable' as const, detail: t.state === 'ready' ? t.detail : t.detail })), ...report.features].map(f =>
        <li key={f.id} data-state={f.state}><div><strong>{f.name}</strong><span className="pill" data-state={f.state}>{label[f.state]}</span></div><p>{f.detail}</p></li>)}</ul>
      <p className={report.verified.matchesThisComputer ? 'audio-note' : 'audio-error'}>{report.verified.matchesThisComputer ? 'This kind of computer is the one the features were tested on.' : 'This kind of computer has not been tested.'} Tested: {report.verified.tested.join('; ')}. Not tested: {report.verified.notTested.join(', ')}.</p>
      {report.measured.engine && <p className="muted">Measured on this computer from {report.measured.engine.clips} voice clips: the engine loads in {report.measured.engine.loadSeconds} s, speaks at {report.measured.engine.realTimeFactor}× real time, and used up to {report.measured.engine.peakMemoryGb} GB.</p>}
      <div className="inline"><button type="button" onClick={() => void copy()}>Copy report</button><TextDownload filename="audio-production-report.txt" text={report.text} label="Download report" />{copied && <span role="status" className="audio-note">Copied.</span>}</div>
      <textarea readOnly rows={6} value={report.text} aria-label="Report text" />
    </>}
  </div>;
}
