import { useCallback, useEffect, useState } from 'react';
import { request } from './api.ts';
import { Progress } from './progress.tsx';
import type { Job } from '../shared/model.ts';
import type { LibraryEntry } from './audio-library.tsx';

type Engine = { id: string; name: string; state: 'ready' | 'setup' | 'unsupported'; configured: boolean; dir: string | null; detail: string; version?: string | null;
  download?: { available: boolean; reason: string | null; dir: string; size: string; running: boolean }; detected?: boolean; authorizationRequired?: boolean;
  languages: { verified: string[]; untested: string[] }; licence: { code: string; weights: string }; verification: string };
const PHRASE = 'This is a short test of the voice engine, speaking in the reference voice.';
const names: Record<string, string> = { en: 'English', tl: 'Filipino (Tagalog)' };

/** The optional voice engine: where it is, whether it is ready, and a short spoken test. The engine only runs when a test starts, then unloads. */
export function EngineCard({ jobs, onChange }: { jobs: Job[]; onChange: () => void }) {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [entries, setEntries] = useState<LibraryEntry[]>([]);
  const [folder, setFolder] = useState('');
  const [reference, setReference] = useState('');
  const [text, setText] = useState(PHRASE);
  const [jobId, setJobId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async () => {
    try {
      const [engines, library] = await Promise.all([request<Engine[]>('/audio-production/engines'), request<LibraryEntry[]>('/audio-production/library')]);
      setEngine(engines[0] ?? null); setEntries(library);
    } catch (e) { setError(e instanceof Error ? e.message : 'The engine status could not load.'); }
  }, []);
  const signature = jobs.filter(j => j.scene_id === null).map(j => j.id + j.state + j.stage).join('|');
  useEffect(() => { void load(); }, [load, signature]);

  const references = entries.filter(e => e.kind === 'audio' && e.status === 'ready' && e.role !== 'generated');
  useEffect(() => { if (!reference && references[0]) setReference(references[0].id); }, [references, reference]);
  const job = jobId ? jobs.find(j => j.id === jobId) : undefined;
  const running = job?.state === 'running';
  const act = async (work: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await work(); await load(); onChange(); } catch (e) { setError(e instanceof Error ? e.message : 'That did not work.'); } finally { setBusy(false); }
  };
  if (!engine) return error ? <p role="alert" className="audio-error">{error}</p> : null;
  const generated = entries.filter(e => e.role === 'generated').length;
  const download = jobs.filter(j => j.name === 'Downloading voice engine').sort((a, b) => Number(b.state === 'running') - Number(a.state === 'running'))[0];
  const downloading = download?.state === 'running';

  return <div className="panel audio-engine" aria-labelledby="audio-engine-title">
    <h2 id="audio-engine-title">Voice engine: {engine.name}</h2>
    <p className="muted">An optional engine that runs only on this computer. WanderHub looks for it on this Mac first, downloads it only if you say so, and loads it only while it speaks.</p>
    <p><span className="pill" data-state={engine.state === 'ready' ? 'ready' : engine.state === 'setup' ? 'setup' : 'none'}>{engine.state === 'ready' ? 'Ready' : engine.state === 'setup' ? 'Needs setup' : 'Not available here'}</span> {engine.detail}</p>
    <p className="muted">Checked languages: {engine.languages.verified.map(l => names[l] ?? l).join(', ')}. Not yet checked: {engine.languages.untested.map(l => names[l] ?? l).join(', ')}.
      {' '}Licence: code {engine.licence.code}, model {engine.licence.weights}. {engine.verification}{engine.version ? ` Version ${engine.version}.` : ''}</p>
    {engine.state === 'setup' && !engine.authorizationRequired && (engine.download || downloading) && <div className="audio-engine-download">
      {downloading ? <div role="status"><Progress label={download.stage ?? 'Downloading'} done={download.done} total={download.total} />
        <button type="button" onClick={() => void act(() => request('/audio-production/engines/zonos3/install/cancel', {}))}>Cancel download</button></div>
      : !engine.download?.available ? <><button type="button" className="primary" disabled>Download voice engine</button><p className="muted">{engine.download?.reason}</p></>
      : confirming ? <><p>This downloads ZONOS3-Mini from github.com and huggingface.co, and Python with its packages: {engine.download.size}. It goes into <code>{engine.download.dir}</code> and nothing else on your Mac is changed. It can take a while, and you can cancel.</p>
        <div className="inline"><button type="button" className="primary" disabled={busy} onClick={() => { setConfirming(false); void act(() => request('/audio-production/engines/zonos3/install', { confirm: true })); }}>Start download</button>
          <button type="button" onClick={() => setConfirming(false)}>Not now</button></div></>
      : <button type="button" className="primary" disabled={busy} onClick={() => setConfirming(true)}>Download voice engine</button>}
      {!downloading && download?.state === 'failed' && <p role="alert" className="audio-error">{download.detail}</p>}
    </div>}
    {engine.state !== 'unsupported' && <form className="inline audio-engine-folder" onSubmit={e => { e.preventDefault(); void act(() => request('/audio-production/engines/zonos3', { dir: folder.trim() || (engine.authorizationRequired ? engine.dir : '') }, 'PUT')); }}>
      <label>Engine folder<input value={folder} placeholder={engine.dir ?? '/full/path/to/the/folder'} onChange={e => setFolder(e.target.value)} /></label>
      <button type="submit" disabled={busy || (!folder.trim() && !(engine.authorizationRequired && engine.dir))}>{engine.authorizationRequired ? 'Authorize this folder' : 'Connect folder'}</button>
      {engine.configured && <button type="button" disabled={busy || running} onClick={() => void act(() => request('/audio-production/engines/zonos3', { dir: null }, 'PUT'))}>Disconnect</button>}
      {engine.state !== 'ready' && !downloading && <button type="button" disabled={busy} onClick={() => void act(() => request('/audio-production/engines/zonos3/detect', {}))}>Find it on this Mac</button>}</form>}
    {engine.state === 'ready' && engine.dir && <p className="muted audio-engine-path">Folder: <code>{engine.dir}</code></p>}
    {error && <p role="alert" className="audio-error">{error}</p>}
    {engine.state === 'ready' && <div className="audio-engine-test">
      <h3>Speak a test</h3>
      {references.length === 0 ? <p className="muted">Add a recording or save a reference sample first. The test copies that voice.</p> : <>
        <label>Reference voice<select value={reference} onChange={e => setReference(e.target.value)}>{references.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        <label>Sentence to speak<textarea value={text} maxLength={400} rows={2} onChange={e => setText(e.target.value)} /></label>
        <p className="muted">Use only a voice you have permission to copy. English is the checked language. The clip is saved in the library and labelled as generated.</p>
        {running ? <div role="status"><Progress label={job?.stage ?? 'Working'} done={job?.done} total={job?.total} />
          <button type="button" onClick={() => void act(() => request('/audio-production/engines/zonos3/cancel', {}))}>Cancel test</button></div>
          : <button type="button" className="primary" disabled={busy || !reference || !text.trim()} onClick={() => void act(async () => { const started = await request<{ jobId: string }>('/audio-production/engines/zonos3/check', { referenceId: reference, text }); setJobId(started.jobId); })}>Speak a test</button>}
        {job && job.state !== 'running' && <p role="status" className={job.state === 'completed' ? 'audio-note' : 'audio-error'}>{job.state === 'completed' ? 'Done. The clip is in Recordings and videos below.' : job.state === 'cancelled' ? 'The test was cancelled.' : job.detail ?? 'The test failed.'}</p>}
        {generated > 0 && <p className="muted">{generated} generated clip{generated === 1 ? '' : 's'} in the library.</p>}</>}
    </div>}
  </div>;
}
