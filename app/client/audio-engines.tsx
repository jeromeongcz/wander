import { useCallback, useEffect, useState } from 'react';
import { request } from './api.ts';
import { Progress } from './progress.tsx';
import type { Job } from '../shared/model.ts';
import type { LibraryEntry } from './audio-library.tsx';

type Engine = { id: string; name: string; state: 'ready' | 'setup' | 'unsupported'; configured: boolean; dir: string | null; detail: string; version?: string | null;
  download?: { available: boolean; reason: string | null; dir: string; size: string; running: boolean }; detected?: boolean; authorizationRequired?: boolean;
  languages: { verified: string[]; untested: string[] }; licence: { code: string; weights: string }; verification: string };
type VoiceModel = { repo_id: string; name?: string; supported?: boolean; incomplete?: boolean; installed?: boolean; catalog_available?: boolean; size_on_disk_bytes?: number; size_bytes?: number; download_size_bytes?: number; license_info?: unknown; license_acceptance?: unknown; license_dependencies?: string[] };
type ModelOperation = { job_id?: string; catalog_id: string; kind: string; state: string };
type ModelPlan = { planId: string; action: 'install'|'remove'; repoId: string; name: string; version: string|null; downloadBytes: number|null; downloadSizeApproximate?: boolean; installedBytes?: number|null; source?: string; installLocation?: string; compatibility?: { platforms?: unknown; supported?: boolean|null }; active?: boolean; activeKnown?: boolean; activeEngine?: string|null; incomplete?: boolean; license: unknown; licenseAcceptance: unknown; licenseDependenciesComplete?: boolean|null; dependencies: unknown[]; references: number; consequence: string };
const PHRASE = 'This is a short test of the voice engine, speaking in the reference voice.';
const names: Record<string, string> = { en: 'English', tl: 'Filipino (Tagalog)' };
const message = (error: unknown) => error instanceof Error ? error.message : 'That did not work.';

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
  const [models, setModels] = useState<VoiceModel[]>([]);
  const [modelOperations, setModelOperations] = useState<ModelOperation[]>([]);
  const [modelPlan, setModelPlan] = useState<ModelPlan|null>(null);
  const [modelError, setModelError] = useState('');
  const [modelBusy, setModelBusy] = useState(false);
  const [licenseAcknowledged, setLicenseAcknowledged] = useState(false);

  const load = useCallback(async () => {
    try {
      const [engines, library, catalog] = await Promise.all([request<Engine[]>('/audio-production/engines'), request<LibraryEntry[]>('/audio-production/library'), request<{externalDiscovery?:{catalog?:{models?:VoiceModel[]}};operations?:ModelOperation[]}>('/audio-production/catalog')]);
      setEngine(engines[0] ?? null); setEntries(library); setModels(catalog.externalDiscovery?.catalog?.models ?? []); setModelOperations(catalog.operations ?? []);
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
  const prepareModel = async (model: VoiceModel, action: 'install'|'remove') => {
    setModelBusy(true); setModelError('');
    try { setModelPlan(await request<ModelPlan>('/audio-production/voicestudio/models/plan', { repoId: model.repo_id, action })); setLicenseAcknowledged(false); }
    catch (e) { setModelError(message(e)); } finally { setModelBusy(false); }
  };
  const runModelPlan = async () => {
    if (!modelPlan) return;
    setModelBusy(true); setModelError('');
    try { await request('/audio-production/voicestudio/models', { ...modelPlan, confirm: true, licenseAcknowledged }); setModelPlan(null); await load(); onChange(); }
    catch (e) { setModelError(message(e)); } finally { setModelBusy(false); }
  };
  const cancelModel = async (repoId: string) => {
    setModelBusy(true); setModelError('');
    try { await request('/audio-production/voicestudio/models/cancel', { repoId }); await load(); onChange(); }
    catch (e) { setModelError(message(e)); } finally { setModelBusy(false); }
  };

  return <div className="panel audio-engine" aria-labelledby="audio-engine-title">
    <h2 id="audio-engine-title">Voice engine: {engine.name}</h2>
    <p className="muted">Creates spoken narration, dialogue and voice samples from text. Zonos3-Mini runs locally on supported Apple Silicon Macs; VoiceStudio is an optional independent voice service. Installation requires your confirmation.</p>
    <p><span className="pill" data-state={engine.state === 'ready' ? 'ready' : engine.state === 'setup' ? 'setup' : 'none'}>{engine.state === 'ready' ? 'Ready' : engine.state === 'setup' ? 'Needs setup' : 'Not available here'}</span> {engine.detail}</p>
    <section className="audio-engine-test" aria-labelledby="voicestudio-models-title">
      <h3 id="voicestudio-models-title">VoiceStudio models</h3>
      <p className="muted">Models remain listed after removal. Installing a model does not activate it or change an existing voice assignment.</p>
      {models.length ? <ul className="audio-model-list">{models.map(model => <li key={model.repo_id}>
        <div><strong>{model.name ?? model.repo_id}</strong><small className="muted">{model.repo_id} · {model.installed ? 'Installed' : model.catalog_available === false ? 'Unavailable upstream' : 'Available'}{model.size_on_disk_bytes ? ` · ${Math.round(model.size_on_disk_bytes/1024/1024)} MB installed` : ''}</small>
          <small className="muted">License: {typeof model.license_info === 'string' ? model.license_info : model.license_info ? JSON.stringify(model.license_info) : 'Unknown; review upstream terms'}{model.license_acceptance ? ` · Acceptance: ${JSON.stringify(model.license_acceptance)}` : ''}</small></div>
        {(() => { const operation=modelOperations.find(op=>op.catalog_id==='voicestudio:'+model.repo_id&&op.state==='running'); const job=operation?.job_id?jobs.find(j=>j.id===operation.job_id):undefined;
          return job ? <div role="status"><Progress label={job.stage ?? 'Working'} done={job.done} total={job.total} />{operation?.kind==='external-install'&&<button type="button" disabled={modelBusy} onClick={() => void cancelModel(model.repo_id)}>Cancel install</button>}</div> : model.installed ? <button type="button" disabled={modelBusy} onClick={() => void prepareModel(model,'remove')}>Uninstall</button>
          : <button type="button" disabled={modelBusy || model.catalog_available === false || model.supported === false} onClick={() => void prepareModel(model,'install')}>{model.incomplete ? 'Repair…' : 'Install…'}</button>
        })()}
      </li>)}</ul> : <p className="muted">{engine.state === 'ready' ? 'VoiceStudio is connected, but its model catalog is unavailable.' : 'Connect VoiceStudio to browse its model catalog.'}</p>}
      {modelError && <p role="alert" className="audio-error">{modelError}</p>}
      {modelPlan && <div className="audio-model-backdrop"><div className="audio-model-confirm" role="dialog" aria-modal="true" aria-labelledby="voice-model-confirm-title">
        <h4 id="voice-model-confirm-title">Confirm {modelPlan.action}: {modelPlan.name}</h4>
        <dl><dt>Model</dt><dd>{modelPlan.repoId}</dd><dt>Version</dt><dd>{modelPlan.version ?? 'Unknown; resolved by VoiceStudio at installation'}</dd>
          <dt>Verified source</dt><dd>{modelPlan.source ?? 'VoiceStudio catalog'}</dd>
          <dt>Download</dt><dd>{modelPlan.action === 'install' ? modelPlan.downloadBytes == null ? 'Unknown' : `${modelPlan.downloadSizeApproximate ? 'About ' : ''}${(modelPlan.downloadBytes/1024/1024).toFixed(1)} MB` : 'None'}</dd>
          <dt>Installed size</dt><dd>{modelPlan.action === 'remove' ? modelPlan.installedBytes == null ? 'Unknown' : `${(modelPlan.installedBytes/1024/1024).toFixed(1)} MB` : 'Unknown until installed'}</dd>
          <dt>Install location</dt><dd>{modelPlan.installLocation ?? 'VoiceStudio-managed location'}</dd>
          <dt>Compatibility</dt><dd>{modelPlan.compatibility?.supported === true ? `VoiceStudio reports supported${modelPlan.compatibility.platforms ? ` · ${JSON.stringify(modelPlan.compatibility.platforms)}` : ''}` : modelPlan.compatibility?.supported === false ? 'VoiceStudio reports unsupported' : 'Unknown; VoiceStudio did not report compatibility'}</dd>
          <dt>Runtime use</dt><dd>{modelPlan.active ? `Currently selected in VoiceStudio (${modelPlan.activeEngine ?? 'engine unknown'})` : modelPlan.activeKnown ? 'Not currently selected' : 'Unknown; VoiceStudio did not report its active model'}</dd>
          <dt>License details</dt><dd>{modelPlan.license ? JSON.stringify(modelPlan.license) : 'Unknown. Review the model provider terms before use.'}</dd>
          <dt>License dependencies</dt><dd>{modelPlan.dependencies?.length ? JSON.stringify(modelPlan.dependencies) : 'None reported'}{modelPlan.licenseDependenciesComplete === false ? ' · dependency disclosure incomplete' : ''}</dd>
          <dt>Existing voice versions</dt><dd>{modelPlan.references} retain this model assignment.</dd></dl>
        <p>{modelPlan.consequence}</p><p className="muted">VoiceStudio performs the operation in its managed model directory. WanderHub does not claim unknown or noncommercial rights as commercial permission.</p>
        {modelPlan.action === 'install' && <label className="clone-consent"><input type="checkbox" checked={licenseAcknowledged} onChange={e => setLicenseAcknowledged(e.target.checked)} /><span>I reviewed the model and dependency license disclosures. I understand this is not a grant of commercial rights.</span></label>}
        {modelPlan.action === 'remove' && (modelPlan.active || !modelPlan.activeKnown) && <p role="alert" className="audio-error">{modelPlan.active ? 'Switch away from this model in VoiceStudio before uninstalling it.' : 'VoiceStudio did not report its active model, so removal is paused.'}</p>}
        <div className="inline"><button type="button" className="primary" disabled={modelBusy || modelPlan.action === 'install' && !licenseAcknowledged || modelPlan.action === 'remove' && (!modelPlan.activeKnown || modelPlan.active)} onClick={() => void runModelPlan()}>{modelBusy ? 'Working…' : 'Confirm and continue'}</button><button type="button" disabled={modelBusy} onClick={() => setModelPlan(null)}>Cancel</button></div>
      </div></div>}
    </section>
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
