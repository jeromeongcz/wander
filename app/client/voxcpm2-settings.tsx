import { useCallback, useEffect, useState } from 'react';
import { request } from './api.ts';
import { isPreview } from './preview/demo-api.ts';
import { Progress } from './progress.tsx';
import type { Job } from '../shared/model.ts';

type Engine = { id: string; state: string; detail: string; version?: string };
type Plan = { available: boolean; reason: string | null; bytes: number; requiredFreeBytes: number; freeBytes: number | null;
  dir: string | null; memoryBytes: number; revision: string; version: string; source: string; consequence: string };
const gb = (n: number) => (n / 1e9).toFixed(1) + ' GB';

/** Optional CPU engine. Opening this panel never downloads or installs anything. */
export function VoxCpm2Settings({ jobs, onChange }: { jobs: Job[]; onChange: () => void }) {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const engines = await request<Engine[]>('/audio-production/engines');
      setEngine(engines.find(e => e.id === 'voxcpm2') ?? null);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not read engine status.'); }
  }, []);
  const job = jobs.filter(j => j.name === 'Installing VoxCPM2').sort((a, b) => b.created - a.created)[0];
  const [dismissedJob, setDismissedJob] = useState('');
  const [attemptedJob, setAttemptedJob] = useState('');
  const running = job?.state === 'running';
  useEffect(() => { void load(); }, [load, job?.state]);
  useEffect(() => { if (job?.state === 'running') setAttemptedJob(job.id); }, [job?.id, job?.state]);
  const act = async (work: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await work(); await load(); onChange(); }
    catch (e) { setError(e instanceof Error ? e.message : 'The operation failed.'); }
    finally { setBusy(false); }
  };
  return <section className="panel audio-engine-card" aria-labelledby="voxcpm2-title">
    <div className="audio-card-heading"><span className="eyebrow">LOCAL CPU</span><h3 id="voxcpm2-title">VoxCPM2</h3></div>
    <p className="muted">Voice cloning and narration. Windows and Mac performance remain unverified. CPU generation can be slow and use more than 7 GB RAM.</p>
    <p><span className="pill" data-state={engine?.state === 'ready' ? 'ready' : 'setup'}>{engine?.state === 'ready' ? 'Ready' : 'Needs setup'}</span> {engine?.detail}</p>
    {isPreview() ? <p className="muted">Install from local WanderHub on the host computer.</p> : running ? <div role="status">
      <Progress label={job.stage ?? 'Installing VoxCPM2'} done={job.done} total={job.total} />
      <button type="button" disabled={busy} onClick={() => void act(async () => { await request('/audio-production/engines/voxcpm2/install/cancel', {}); })}>Cancel installation</button>
    </div> : engine?.state !== 'ready' && <>
      <button type="button" className="primary" disabled={busy} onClick={() => void act(async () => {
        setPlan(await request<Plan>('/audio-production/engines/voxcpm2/plan', {}));
      })}>Review download &amp; install</button>
    </>}
    {job?.state === 'failed' && engine?.state !== 'ready' && job.id !== dismissedJob &&
      (attemptedJob === job.id ? <div className="audio-card-notice" role="alert"><strong>Installation failed</strong><p>{job.detail ?? 'The installation stopped.'}</p>
        <button type="button" onClick={() => setDismissedJob(job.id)}>Dismiss</button></div> :
      <details className="audio-card-history"><summary>Previous installation failed</summary><p>{job.detail ?? 'The installation stopped.'}</p>
        <button type="button" onClick={() => setDismissedJob(job.id)}>Dismiss</button></details>)}
    {error && <p role="alert" className="audio-error">{error}</p>}
    {plan && <div className="audio-model-backdrop"><div className="audio-model-confirm" role="dialog" aria-modal="true" aria-labelledby="vox-plan-title">
      <h3 id="vox-plan-title">Install VoxCPM2?</h3>
      <p>{plan.consequence}</p>
      <dl><dt>Model files</dt><dd>{gb(plan.bytes)}</dd><dt>Free space required</dt><dd>{gb(plan.requiredFreeBytes)}</dd>
        <dt>Machine RAM</dt><dd>{gb(plan.memoryBytes)} · 16 GB recommended</dd><dt>Sources</dt><dd>{plan.source}</dd><dt>Location</dt><dd>{plan.dir}</dd><dt>Revision</dt><dd>{plan.revision}</dd></dl>
      <p className="muted">Code and model weights are published under Apache 2.0. Python dependencies retain their own licenses.</p>
      {!plan.available && <p role="alert">{plan.reason}</p>}
      <div className="inline"><button type="button" className="primary" disabled={busy || !plan.available} onClick={() => void act(async () => {
        const started = await request<{ jobId: string }>('/audio-production/engines/voxcpm2/install', { confirm: true });
        setAttemptedJob(started.jobId); setDismissedJob(job?.id ?? ''); setPlan(null);
      })}>Confirm download &amp; install</button><button type="button" disabled={busy} onClick={() => setPlan(null)}>Cancel</button></div>
    </div></div>}
  </section>;
}
