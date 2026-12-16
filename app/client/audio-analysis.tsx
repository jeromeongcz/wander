import { useState } from 'react';
import { request } from './api.ts';
import { Progress } from './progress.tsx';
import type { Job } from '../shared/model.ts';
import type { LibraryEntry } from './audio-library.tsx';

type Warning = { code: string; severity: 'warning' | 'error'; message: string };
type Candidate = { start: number; end: number; seconds: number; score: number; note: string };
export type Analysis = { quality: 'good' | 'usable' | 'poor'; warnings: Warning[]; segments: { start: number; end: number }[]; speechSeconds: number; speechLevelDb: number | null;
  noiseFloorDb: number | null; snrDb: number | null; peakDb: number | null; clipping: boolean; peaks: number[]; candidates: Candidate[]; method: string };

const verdict = { good: 'Good', usable: 'Usable, with warnings', poor: 'Poor' } as const;
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const file = (id: string) => '/api/audio-production/library/' + id + '/file';

/** The outline of a recording with the sound found in it and the suggested sample windows marked. */
function Waveform({ analysis, duration }: { analysis: Analysis; duration: number }) {
  const width = 600, mid = 30, n = analysis.peaks.length;
  const x = (t: number) => Math.max(0, Math.min(width, t / duration * width));
  const outline = analysis.peaks.map((p, i) => `M${(i * width / n).toFixed(1)} ${(mid - p * 28).toFixed(1)}V${(mid + p * 28).toFixed(1)}`).join('');
  return <svg className="audio-wave" viewBox={`0 0 ${width} 66`} preserveAspectRatio="none" role="img"
    aria-label={`Waveform with ${analysis.segments.length} stretches of sound and ${analysis.candidates.length} suggested samples`}>
    {analysis.segments.map((s, i) => <rect key={i} x={x(s.start)} y={0} width={Math.max(1, x(s.end) - x(s.start))} height={60} className="wave-sound" />)}
    <path d={outline} className="wave-line" />
    {analysis.candidates.map((c, i) => <rect key={i} x={x(c.start)} y={62} width={Math.max(2, x(c.end) - x(c.start))} height={4} className="wave-candidate" />)}
  </svg>;
}

/** Quality of one recording, the stretches of sound found in it, and the reference samples to keep. Everything here is measured by loudness only. */
export function AnalysisPanel({ entry, jobs, samples, onChange, onError }: { entry: LibraryEntry; jobs: Job[]; samples: LibraryEntry[]; onChange: () => void; onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [confirming, setConfirming] = useState('');
  const analysis = entry.analysis;
  const job = analysis?.jobId ? jobs.find(j => j.id === analysis.jobId) : undefined;
  const act = async (work: () => Promise<unknown>) => {
    setBusy(true); onError('');
    try { await work(); onChange(); } catch (e) { onError(e instanceof Error ? e.message : 'That did not work.'); } finally { setBusy(false); }
  };
  const save = (start: number, end: number) => act(() => request(`/audio-production/library/${entry.id}/samples`, { start, end }));
  const result = analysis?.result as Analysis | null | undefined;

  return <div className="audio-analysis" aria-label={`Analysis of ${entry.name}`}>
    {!analysis && <div><p className="muted">This recording has not been analysed yet.</p><button type="button" disabled={busy} onClick={() => void act(() => request(`/audio-production/library/${entry.id}/analyse`, {}))}>Analyse recording</button></div>}
    {analysis?.status === 'running' && <div role="status">{job?.state === 'running' ? <Progress label={job.stage || 'Analysing'} done={job.done} total={job.total} /> : <p className="muted">Waiting to analyse…</p>}
      <button type="button" onClick={() => void act(() => request(`/audio-production/library/${entry.id}/cancel`, {}))}>Cancel analysis</button></div>}
    {analysis?.status === 'failed' && <div><p className="audio-error" role="alert">{analysis.detail ?? 'The analysis failed.'}</p>
      <button type="button" disabled={busy} onClick={() => void act(() => request(`/audio-production/library/${entry.id}/analyse`, {}))}>Analyse again</button></div>}
    {analysis?.status === 'ready' && result && <>
      <div className="audio-verdict"><span className="pill" data-quality={result.quality}>{verdict[result.quality]}</span>
        <span className="pill">{result.speechSeconds} s of sound</span>
        {result.speechLevelDb !== null && <span className="pill">Voice level {result.speechLevelDb} dB</span>}
        <span className="pill">{result.snrDb === null ? 'No pauses to measure noise' : `${result.snrDb} dB above the noise`}</span></div>
      {result.warnings.length > 0 && <ul className="audio-warnings">{result.warnings.map(w => <li key={w.code} data-severity={w.severity}>{w.message}</li>)}</ul>}
      <Waveform analysis={result} duration={entry.duration} />
      <p className="muted audio-method">{result.method} Make sure only the person you are cloning speaks in the parts you keep.</p>
      <details className="audio-suggested"><summary><span>Suggested samples</span><span className="pill">{result.candidates.length}</span></summary>
      {result.candidates.length === 0 ? <p className="muted">No stretch was clear and long enough to suggest. You can still choose a part yourself below.</p> :
        <ul className="audio-candidates">{result.candidates.map((c, i) => <li key={c.start}>
          <div><strong>Part {i + 1}</strong> {clock(c.start)} to {clock(c.end)} <span className="pill">{c.seconds} s</span> <span className="muted">{c.note}</span></div>
          <audio controls preload="none" src={`${file(entry.id)}#t=${c.start},${c.end}`} aria-label={`Play part ${i + 1}`} />
          <button type="button" disabled={busy || samples.some(s => s.window?.start === c.start && s.window?.end === c.end)} onClick={() => void save(c.start, c.end)}>
            {samples.some(s => s.window?.start === c.start && s.window?.end === c.end) ? 'Saved' : 'Save as reference sample'}</button></li>)}</ul>}
      <div className="inline audio-manual">
        <label>Start, seconds<input inputMode="decimal" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label>End, seconds<input inputMode="decimal" value={to} onChange={e => setTo(e.target.value)} /></label>
        <button type="button" disabled={busy || !from || !to} onClick={() => void save(Number(from), Number(to))}>Save this part as a sample</button></div>
      <p className="muted">A sample is 3 to 60 seconds. The recording itself is never changed.</p>
      </details>
      <button type="button" disabled={busy} onClick={() => void act(() => request(`/audio-production/library/${entry.id}/analyse`, {}))}>Analyse again</button>
    </>}
    {samples.length > 0 && <><h3>Reference samples</h3><ul className="audio-samples">{samples.map(s => <li key={s.id}>
      <div><strong>{s.name}</strong> <span className="pill">{s.duration.toFixed(1)} s</span></div>
      <audio controls preload="none" src={file(s.id)} aria-label={`Play ${s.name}`} />
      {confirming === s.id ? <><button type="button" className="danger" onClick={() => void act(async () => { setConfirming(''); await request('/audio-production/library/' + s.id, undefined, 'DELETE'); })}>Confirm delete</button>
        <button type="button" onClick={() => setConfirming('')}>Keep</button></> : <button type="button" onClick={() => setConfirming(s.id)}>Delete sample</button>}
    </li>)}</ul></>}
  </div>;
}
