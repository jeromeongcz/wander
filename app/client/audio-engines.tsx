import { useCallback, useEffect, useState } from 'react';
import { isPreview } from './preview/demo-api.ts';
import { request } from './api.ts';
import { VoxCpm2Settings } from './voxcpm2-settings.tsx';
import { Progress } from './progress.tsx';
import { voiceLicenseSummary } from './voice-license.ts';
import './voice-license.css';
import type { Job } from '../shared/model.ts';
import type { LibraryEntry } from './audio-library.tsx';

type Engine = { id: string; name: string; state: 'ready' | 'setup' | 'unsupported'; configured: boolean; dir: string | null; detail: string; version?: string | null;
  removal?:{available:boolean;reason:string|null;bytes?:number};
  download?: { available: boolean; reason: string | null; dir: string; size: string; running: boolean }; detected?: boolean; authorizationRequired?: boolean;
  languages: { verified: string[]; untested: string[] }; licence: { code: string; weights: string }; verification: string };
type VoiceModel = { repo_id: string; name?: string; supported?: boolean; incomplete?: boolean; installed?: boolean; catalog_available?: boolean; size_on_disk_bytes?: number; size_bytes?: number; download_size_bytes?: number; license_info?: unknown; license_acceptance?: unknown; license_dependencies?: string[] };
type StudioInstaller = { version:string; filename:string; url:string; bytes:number; sha256:string; platformLabel:string; signed:boolean };
type ModelOperation = { job_id?: string; catalog_id: string; kind: string; state: string };
type ModelPlan = { planId: string; action: 'install'|'remove'; repoId: string; name: string; version: string|null; downloadBytes: number|null; downloadSizeApproximate?: boolean; installedBytes?: number|null; source?: string; installLocation?: string; compatibility?: { platforms?: unknown; supported?: boolean|null }; active?: boolean; activeKnown?: boolean; activeEngine?: string|null; incomplete?: boolean; license: unknown; licenseAcceptance: unknown; licenseDependenciesComplete?: boolean|null; dependencies: unknown[]; references: number; consequence: string };
const PHRASE = 'This is a short test of the voice engine, speaking in the reference voice.';
const names: Record<string, string> = { en: 'English', tl: 'Filipino (Tagalog)' };
const message = (error: unknown) => error instanceof Error ? error.message : 'That did not work.';

/** The optional voice engine: where it is, whether it is ready, and a short spoken test. The engine only runs when a test starts, then unloads. */
export function EngineCard({ jobs, onChange }: { jobs: Job[]; onChange: () => void }) {
  const [removePlan,setRemovePlan]=useState<{planId:string;bytes:number;preserve:string[]}|null>(null);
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
  const [studioAddress, setStudioAddress] = useState('http://127.0.0.1:3900');
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [studioMatches, setStudioMatches] = useState<{baseUrl:string;state:'ready'|'starting'}[]|null>(null);
  const [studioInstaller, setStudioInstaller] = useState<StudioInstaller|null>(null);
  const [studioStatus,setStudioStatus]=useState<{state:string;error?:string|null}>({state:'unknown'});
  const [modelPlan, setModelPlan] = useState<ModelPlan|null>(null);
  const [modelError, setModelError] = useState('');
  const [modelBusy, setModelBusy] = useState(false);
  const [licenseAcknowledged, setLicenseAcknowledged] = useState(false);

  const load = useCallback(async () => {
    try {
      const [engines, library, catalog] = await Promise.all([request<Engine[]>('/audio-production/engines'), request<LibraryEntry[]>('/audio-production/library'), request<{voiceStudioInstaller?:StudioInstaller|null;voiceStudioConnection?:{baseUrl:string|null};externalDiscovery?:{state:string;error?:string|null;catalog?:{models?:VoiceModel[]}};operations?:ModelOperation[]}>('/audio-production/catalog')]);
      setEngine(engines[0] ?? null); setEntries(library); setModels(catalog.externalDiscovery?.catalog?.models ?? []); setModelOperations(catalog.operations ?? []);
      setStudioStatus({state:catalog.externalDiscovery?.state??'unknown',error:catalog.externalDiscovery?.error});
      setStudioInstaller(catalog.voiceStudioInstaller ?? null);
      if (catalog.voiceStudioConnection?.baseUrl) setStudioAddress(catalog.voiceStudioConnection.baseUrl);
    } catch (e) { setError(e instanceof Error ? e.message : 'The engine status could not load.'); }
  }, []);
  const signature = jobs.filter(j => j.scene_id === null).map(j => j.id + j.state + j.stage).join('|');
  useEffect(() => { void load(); }, [load, signature]);

  const references = entries.filter(e => e.kind === 'audio' && e.status === 'ready' && e.role !== 'generated' && !(e.role === 'trimmed' && e.synthetic));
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

  const connectStudio = async () => {
    setSetupBusy(true); setSetupError('');
    try {
      await request('/audio-production/voicestudio/connection', { baseUrl: studioAddress.trim() });
      await load(); onChange();
    } catch (e) { setSetupError(message(e)); }
    finally { setSetupBusy(false); }
  };
  const findStudio = async () => {
    setSetupBusy(true); setSetupError(''); setStudioMatches(null);
    try {
      setStudioMatches(await request<{baseUrl:string;state:'ready'|'starting'}[]>('/audio-production/voicestudio/discover', {}));
    } catch (e) { setSetupError(message(e)); }
    finally { setSetupBusy(false); }
  };

  return <div className="audio-engine audio-engine-catalog" aria-labelledby="audio-engine-title">
    <header className="audio-catalog-heading">
      <div><span className="eyebrow">VOICE GENERATION</span><h2 id="audio-engine-title">Voice engines</h2>
        <p className="muted">Choose and manage local voice engines. Your saved voices keep their original engine and model.</p></div>
    </header>
    <div className="audio-engine-cards">
      <VoxCpm2Settings jobs={jobs} onChange={onChange} />
      <section className="panel audio-engine-card" aria-labelledby="zonos-card-title">
        <div className="audio-card-heading"><span className="eyebrow">APPLE SILICON</span><h3 id="zonos-card-title">{engine.name}</h3></div>
        <p className="muted">Local voice cloning and narration on supported Apple Silicon Macs.</p>
        <p><span className="pill" data-state={engine.state === 'ready' ? 'ready' : engine.state === 'setup' ? 'setup' : 'none'}>{engine.state === 'ready' ? 'Ready' : engine.state === 'setup' ? 'Needs setup' : 'Not available here'}</span></p>
        <p className="muted">{engine.detail}</p>
    <details><summary>Engine details and licenses</summary><p className="muted">Checked languages: {engine.languages.verified.map(l => names[l] ?? l).join(', ')}. Not yet checked: {engine.languages.untested.map(l => names[l] ?? l).join(', ')}.
      {' '}Licence: code {engine.licence.code}, model {engine.licence.weights}. {engine.verification}{engine.version ? ` Version ${engine.version}.` : ''}</p></details>
    {engine.state !== 'unsupported' && <section className="audio-engine-download" aria-label="Zonos installation controls"><h3>Zonos3-Mini installation</h3><p className="muted">Download and install sets up the engine and its model files. Delete installed model files keeps the engine runtime, saved voices, recordings, project assignments and Zonos catalog entry. Download again to restore generation.</p>
      {isPreview()&&<><button type="button" disabled>Download &amp; install Zonos3-Mini</button><p className="muted">{isPreview()?'Installation requires local WanderHub on a supported Apple Silicon Mac.':'Zonos3-Mini installation requires an Apple Silicon Mac.'}</p></>}
      <button type="button" disabled={busy||isPreview()||!engine.removal?.available} onClick={()=>void act(async()=>setRemovePlan(await request('/audio-production/engines/zonos3/remove/plan',{})))}>Delete installed model files</button>
      {!engine.removal?.available&&<p className="muted">{isPreview()?'Deletion is unavailable in this web preview.':engine.removal?.reason??'Only verified WanderHub-managed model files can be deleted. External installations can be disconnected below.'}</p>}
    </section>}
    {removePlan&&<div className="audio-model-backdrop"><div className="audio-model-confirm" role="dialog" aria-modal="true" aria-labelledby="zonos-remove-title"><h3 id="zonos-remove-title">Delete Zonos3-Mini model files?</h3><p>Deletes only verified managed checkpoint files ({Math.round(removePlan.bytes/1024**2)} MB). The Zonos entry remains available to reinstall. Generation is unavailable until its model files are restored.</p><p>Preserved: {removePlan.preserve.join(', ')}.</p>{error&&<p role="alert">{error}</p>}<button type="button" disabled={busy} onClick={()=>void act(async()=>{await request('/audio-production/engines/zonos3/remove',{planId:removePlan.planId,confirm:true});setRemovePlan(null);})}>Delete installed model files</button><button type="button" disabled={busy} onClick={()=>setRemovePlan(null)}>Cancel</button></div></div>}
    {engine.state === 'setup' && !engine.authorizationRequired && (engine.download || downloading) && <div className="audio-engine-download">
      {downloading ? <div role="status"><Progress label={download.stage ?? 'Downloading'} done={download.done} total={download.total} />
        <button type="button" onClick={() => void act(() => request('/audio-production/engines/zonos3/install/cancel', {}))}>Cancel download</button></div>
      : !engine.download?.available ? <><button type="button" className="primary" disabled>Download &amp; install Zonos3-Mini</button><p className="muted">{engine.download?.reason}</p></>
      : confirming ? <><p>This downloads ZONOS3-Mini from github.com and huggingface.co, and Python with its packages: {engine.download.size}. It goes into <code>{engine.download.dir}</code> and nothing else on your Mac is changed. It can take a while, and you can cancel.</p>
        <div className="inline"><button type="button" className="primary" disabled={busy} onClick={() => { setConfirming(false); void act(() => request('/audio-production/engines/zonos3/install', { confirm: true })); }}>Download &amp; install</button>
          <button type="button" onClick={() => setConfirming(false)}>Not now</button></div></>
      : <button type="button" className="primary" disabled={busy} onClick={() => setConfirming(true)}>Download &amp; install Zonos3-Mini</button>}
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
    </section>
    <section className="panel audio-engine-card audio-studio-card" aria-labelledby="voicestudio-models-title">
      <div className="audio-card-heading"><span className="eyebrow">EXTERNAL SERVICE</span><h3 id="voicestudio-models-title">VoiceStudio</h3></div>
      <p className="muted">Manage models through the optional local VoiceStudio service. Installing preserves saved voices and assignments.</p>
      <p role="status"><span className="pill" data-state={studioStatus.state==='connected'?'ready':'none'}>{studioStatus.state==='connected'?'Connected':'Not connected'}</span> {studioStatus.error??''}</p>
      <button type="button" disabled={busy||isPreview()} onClick={()=>void act(async()=>{})}>Refresh VoiceStudio status</button>
      <details className="audio-studio-setup" open={studioStatus.state !== 'connected'}>
        <summary>Set up VoiceStudio</summary>
        {!isPreview() && studioInstaller && <div className="audio-studio-download">
          <a className="audio-setup-link" href={studioInstaller.url} download={studioInstaller.filename}>
            Download VoiceStudio for {studioInstaller.platformLabel} ↗
          </a>
          <p className="muted">v{studioInstaller.version} · {Math.round(studioInstaller.bytes / 1024 / 1024)} MB · {studioInstaller.signed ? 'Signed per upstream' : 'Unsigned per upstream'}. Your browser saves the installer to Downloads.</p>
          <details><summary>Release checksum (SHA-256)</summary><code>{studioInstaller.sha256}</code></details>
        </div>}
        {!isPreview() && <a className="audio-setup-link" href="https://github.com/debpalash/VoiceStudio/releases/latest" target="_blank" rel="noopener noreferrer">Other platforms and releases ↗</a>}
        <ol><li>Run the downloaded installer on the computer running WanderHub.</li>
          <li>Open VoiceStudio and finish its first-run runtime setup. This can take several minutes and may download dependencies.</li>
          <li>Keep VoiceStudio open, then select Find local VoiceStudio below.</li></ol>
        <div>
          <button type="button" disabled={setupBusy||isPreview()} onClick={()=>void findStudio()}>{setupBusy?'Checking…':'Find local VoiceStudio'}</button>
          <p className="muted">Checks VoiceStudio’s local fallback ports on this computer.</p>
          {studioMatches?.length === 0 && <p role="status">No VoiceStudio backend found. Open VoiceStudio, finish its setup, then search again or enter its local API address below.</p>}
          {!!studioMatches?.length && <ul>{studioMatches.map(match=><li key={match.baseUrl}>
            {match.baseUrl} · {match.state === 'ready' ? 'Ready' : 'Starting'}
            {' '}<button type="button" disabled={setupBusy||match.state!=='ready'} onClick={()=>{setStudioAddress(match.baseUrl);setSetupError('');}}>Select address</button>
          </li>)}</ul>}
        </div>
        <form onSubmit={e=>{e.preventDefault();void connectStudio();}}>
          <label>Local API address<input type="url" value={studioAddress} onChange={e=>setStudioAddress(e.target.value)} disabled={setupBusy||isPreview()} required /></label>
          <button type="submit" className="primary" disabled={setupBusy||isPreview()||!studioAddress.trim()}>{setupBusy?'Checking…':'Connect & verify'}</button>
        </form>
        {setupError&&<p role="alert" className="audio-error">{setupError}</p>}
        <p className="muted">The local API runs on the WanderHub server computer. If you use Vercel or a remote WanderHub address, install and connect on the computer running the local server. WanderHub saves the address only after verification.</p>
      </details>
      {models.length ? <ul className="audio-model-list">{models.map(model => <li key={model.repo_id}>
        <div><strong>{model.name ?? model.repo_id}</strong><small className="muted">{model.repo_id} · {model.installed ? 'Installed' : model.catalog_available === false ? 'Unavailable upstream' : 'Available'}{model.size_on_disk_bytes ? ` · ${Math.round(model.size_on_disk_bytes/1024/1024)} MB installed` : ''}</small>
          {(() => { const license=voiceLicenseSummary(model.license_info,model.license_acceptance); return <>
            <small className="muted">License · {license.name} · Commercial use {license.commercial.toLowerCase()}</small>
            <details className="voice-license-details"><summary>License details</summary>
              <p className="muted">Review · {license.review ?? 'Not reported'}{license.acceptance ? ` · ${license.acceptance}` : ''}</p>
              {license.notes&&<p className="muted">{license.notes}</p>}
              {!!license.blockers.length&&<p className="muted">Open checks · {license.blockers.join(', ')}</p>}
              {license.sourceUrl&&<a href={license.sourceUrl} target="_blank" rel="noopener noreferrer">Upstream license evidence ↗</a>}
            </details>
          </>; })()}</div>
        {(() => { const operation=modelOperations.find(op=>op.catalog_id==='voicestudio:'+model.repo_id&&op.state==='running'); const job=operation?.job_id?jobs.find(j=>j.id===operation.job_id):undefined;
          return job ? <div role="status"><Progress label={job.stage ?? 'Working'} done={job.done} total={job.total} />{operation?.kind==='external-install'&&<button type="button" disabled={modelBusy} onClick={() => void cancelModel(model.repo_id)}>Cancel install</button>}</div> : model.installed ? <button type="button" disabled={modelBusy||studioStatus.state!=='connected'} onClick={() => void prepareModel(model,'remove')}>Delete installed model</button>
          : <button type="button" disabled={modelBusy || studioStatus.state!=='connected' || model.catalog_available === false || model.supported === false} onClick={() => void prepareModel(model,'install')}>{model.incomplete ? 'Repair installation…' : 'Download & install…'}</button>
        })()}
      </li>)}</ul> : <p className="muted">{isPreview()?'VoiceStudio is not connected in this web preview. Open local WanderHub and connect the service to discover its models.':'No VoiceStudio model catalog is available. Connect the independent service locally to discover models and supported installation actions.'}</p>}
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
          <dt>License</dt><dd>{voiceLicenseSummary(modelPlan.license).name}</dd>
          <dt>Review</dt><dd>{voiceLicenseSummary(modelPlan.license).review ?? 'Not reported'}</dd>
          <dt>Commercial use</dt><dd>{voiceLicenseSummary(modelPlan.license).commercial}</dd>
          <dt>Acceptance</dt><dd>{voiceLicenseSummary(modelPlan.license,modelPlan.licenseAcceptance).acceptance ?? 'Not reported'}</dd>
          <dt>License evidence</dt><dd>{voiceLicenseSummary(modelPlan.license).sourceUrl ? <a href={voiceLicenseSummary(modelPlan.license).sourceUrl!} target="_blank" rel="noopener noreferrer">Open upstream evidence ↗</a> : 'Not provided'}
            {voiceLicenseSummary(modelPlan.license).notes&&<p>{voiceLicenseSummary(modelPlan.license).notes}</p>}
            {!!voiceLicenseSummary(modelPlan.license).blockers.length&&<p>Open checks · {voiceLicenseSummary(modelPlan.license).blockers.join(', ')}</p>}</dd>
          <dt>License dependencies</dt><dd>{modelPlan.dependencies?.length ? modelPlan.dependencies.map((item,index)=>typeof item==='string'?item:voiceLicenseSummary(item).name!=='Unknown'?voiceLicenseSummary(item).name:`Dependency ${index+1} · review in VoiceStudio`).join(', ') : 'None reported'}{modelPlan.licenseDependenciesComplete === false ? ' · dependency disclosure incomplete' : ''}</dd>
          <dt>Existing voice versions</dt><dd>{modelPlan.references} retain this model assignment.</dd></dl>
        <p>{modelPlan.consequence}</p><p className="muted">VoiceStudio performs the operation in its managed model directory. WanderHub does not claim unknown or noncommercial rights as commercial permission.</p>
        {modelPlan.action === 'install' && <label className="clone-consent"><input type="checkbox" checked={licenseAcknowledged} onChange={e => setLicenseAcknowledged(e.target.checked)} /><span>I reviewed the model and dependency license disclosures. I understand this is not a grant of commercial rights.</span></label>}
        {modelPlan.action === 'remove' && (modelPlan.active || !modelPlan.activeKnown) && <p role="alert" className="audio-error">{modelPlan.active ? 'Switch away from this model in VoiceStudio before uninstalling it.' : 'VoiceStudio did not report its active model, so removal is paused.'}</p>}
        <div className="inline"><button type="button" className="primary" disabled={modelBusy || modelPlan.action === 'install' && !licenseAcknowledged || modelPlan.action === 'remove' && (!modelPlan.activeKnown || modelPlan.active)} onClick={() => void runModelPlan()}>{modelBusy ? 'Working…' : 'Confirm and continue'}</button><button type="button" disabled={modelBusy} onClick={() => setModelPlan(null)}>Cancel</button></div>
      </div></div>}
    </section>
    </div>
  </div>;
}
