import { useEffect, useState } from 'react';
import { request } from './api.ts';
import { Progress } from './progress.tsx';
import { EngineCard } from './audio-engines.tsx';
import { RecognitionModels } from './audio-recognition-models.tsx';
import { ValidationPanel } from './audio-validation.tsx';
import type { Job } from '../shared/model.ts';

type Resource = { id: string; name: string; optional: boolean; state: 'ready' | 'setup' | 'none' | 'unknown'; detail: string };
type Host = { machine: string | null; platform: string | null; osVersion: string | null; architecture: string | null; cpuModel: string | null; totalMemoryBytes: number | null; availableMemoryBytes: number | null; gpu: string | null; acceleration: Record<string, unknown>; storagePath: string | null; availableDiskBytes: number | null; validation: string };
type Install = { catalog_id: string; state: string; ownership: string; actual_path: string | null; installed_bytes: number | null };
type Recognition = { models?: { installed: boolean; installedBytes: number | null }[]; storage?: { root: string; availableBytes: number | null; relocationSupported: boolean } };
type Catalog = { externalDiscovery?: { catalog?: { total_installed_bytes?: number | null; models?: { installed?: boolean; size_on_disk_bytes?: number | null }[] } }; installationRecords?: Install[] };
type StoragePlan = { planId: string; sourceRoot: string; destination: string; files: { modelId: string; name: string; file: string; bytes: number; sha256: string; source: string }[]; bytes: number; availableBytes: number; active: boolean; consequence: string };
const size = (n: number | null | undefined) => n == null ? 'Unknown' : n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(2)} GB` : `${Math.round(n / 1024 ** 2)} MB`;
const labels = [['generation', 'Voice Generation'], ['recognition', 'Speech Recognition'], ['dependencies', 'Dependencies'], ['storage', 'Storage']] as const;

/** Engine manager groups the live engine and recognition workflows with honest host, dependency and storage status. */
export function EngineManagerView({ view, setView, jobs, resources, onChange }: { view: typeof labels[number][0]; setView: (view: typeof labels[number][0]) => void; jobs: Job[]; resources: Resource[]; onChange: () => void }) {
  const [host, setHost] = useState<Host | null>(null), [catalog, setCatalog] = useState<Catalog | null>(null), [recognition, setRecognition] = useState<Recognition | null>(null), [error, setError] = useState('');
  const [destination, setDestination] = useState(''), [storagePlan, setStoragePlan] = useState<StoragePlan | null>(null), [storageBusy, setStorageBusy] = useState(false), [storageJobId, setStorageJobId] = useState('');
  useEffect(() => { let alive = true; Promise.all([request<Host>('/audio-production/host'), request<Catalog>('/audio-production/catalog'), request<Recognition>('/speech-recognition')]).then(([h, c, r]) => { if (alive) { setHost(h); setCatalog(c); setRecognition(r); setError(''); } }).catch(e => { if (alive) setError(e instanceof Error ? e.message : 'Engine status could not be loaded.'); }); return () => { alive = false; }; }, []);
  const installedRecognition = recognition?.models?.filter(m => m.installed).reduce((n, m) => n + (m.installedBytes ?? 0), 0) ?? null;
  const installedVoiceStudio = catalog?.externalDiscovery?.catalog?.total_installed_bytes ?? catalog?.externalDiscovery?.catalog?.models?.filter(m => m.installed).reduce((n, m) => n + (m.size_on_disk_bytes ?? 0), 0) ?? null;
  const managedPaths = new Map((catalog?.installationRecords ?? []).filter(i => i.ownership === 'managed' && !!i.actual_path && !['uninstalled', 'missing-files', 'failed', 'cancelled', 'interrupted'].includes(i.state)).map(i => [i.actual_path!, i.installed_bytes ?? 0]));
  const managed = [...managedPaths.values()].reduce((n, bytes) => n + bytes, 0);
  const knownSizes = [installedRecognition, managed, installedVoiceStudio].filter((value): value is number => value !== null);
  const knownTotal = knownSizes.length ? knownSizes.reduce((total, value) => total + value, 0) : null;
  const storageSegments = [{ name: 'Speech recognition models', bytes: installedRecognition, className: 'recognition' }, { name: 'WanderHub managed installs', bytes: managed, className: 'managed' }, { name: 'VoiceStudio models', bytes: installedVoiceStudio, className: 'voicestudio' }].filter(segment => segment.bytes !== null && segment.bytes > 0);
  const storageJob = jobs.find(job => job.id === storageJobId);
  useEffect(()=>{if(!storageJob||storageJob.state==='running')return;let alive=true;Promise.all([request<Recognition>('/speech-recognition'),request<Catalog>('/audio-production/catalog')]).then(([r,c])=>{if(alive){setRecognition(r);setCatalog(c);}}).catch(()=>{});return()=>{alive=false;};},[storageJob?.state]);
  const onTabKey = (event: React.KeyboardEvent) => {
    const at = labels.findIndex(([id]) => id === view);
    const to = event.key === 'ArrowRight' ? (at + 1) % labels.length : event.key === 'ArrowLeft' ? (at + labels.length - 1) % labels.length : event.key === 'Home' ? 0 : event.key === 'End' ? labels.length - 1 : -1;
    if (to < 0) return;
    event.preventDefault(); const next = labels[to]![0]; setView(next); document.getElementById('engine-tab-' + next)?.focus();
  };
  return <section className="engine-manager" aria-label="Engine and model manager">
    <div className="engine-manager-tabs" role="tablist" aria-label="Engine manager sections" onKeyDown={onTabKey}>{labels.map(([id, label]) => <button type="button" role="tab" aria-selected={view === id} tabIndex={view === id ? 0 : -1} aria-controls={'engine-panel-' + id} id={'engine-tab-' + id} key={id} onClick={() => setView(id)}>{label}</button>)}</div>
    {error && <p role="alert" className="audio-error">{error}</p>}
    {view === 'generation' && <div role="tabpanel" id="engine-panel-generation" aria-labelledby="engine-tab-generation"><EngineCard jobs={jobs} onChange={onChange} /></div>}
    {view === 'recognition' && <div role="tabpanel" id="engine-panel-recognition" aria-labelledby="engine-tab-recognition"><RecognitionModels jobs={jobs} onChange={onChange} /></div>}
    {view === 'dependencies' && <div role="tabpanel" id="engine-panel-dependencies" aria-labelledby="engine-tab-dependencies" className="panel audio-resources">
      <h2>Dependencies and host</h2><p className="muted">Hardware is detected on the WanderHub computer. Remote phone or tablet specifications are not used.</p>
      {host && <dl className="audio-host-grid"><dt>Machine</dt><dd>{host.machine ?? 'Unknown host'}</dd><dt>System</dt><dd>{host.platform ?? 'Unknown'} {host.osVersion ?? ''} · {host.architecture ?? 'architecture unknown'}</dd><dt>Processor</dt><dd>{host.cpuModel ?? 'Unknown'}{host.totalMemoryBytes ? ` · ${size(host.totalMemoryBytes)} RAM` : ''}</dd><dt>Available memory</dt><dd>{size(host.availableMemoryBytes)}</dd><dt>Graphics</dt><dd>{host.gpu ?? 'Unknown; no GPU probe is configured'}</dd><dt>Acceleration</dt><dd>{Object.entries(host.acceleration ?? {}).map(([key, value]) => `${key}: ${value === true ? 'available' : value === false ? 'unavailable' : 'unknown'}`).join(' · ') || 'Unknown'}</dd><dt>Validation</dt><dd>{host.validation === 'validated' ? 'Validated' : 'Not physically validated'}</dd></dl>}
      <h3>Detected tools</h3><ul>{resources.map(r => <li key={r.id} data-state={r.state}><div><strong>{r.name}</strong><span className="pill" data-state={r.state}>{r.state === 'ready' ? 'Ready' : r.state === 'setup' ? 'Needs setup' : r.state === 'none' ? 'Not connected' : 'Unknown'}</span></div><p>{r.detail}</p></li>)}</ul>
      <ValidationPanel />
    </div>}
    {view === 'storage' && <div role="tabpanel" id="engine-panel-storage" aria-labelledby="engine-tab-storage" className="panel audio-storage">
      <h2>Managed model storage</h2><p className="muted">Model weights are stored separately from voice references, generated audio, approved takes and video projects. Those production assets are preserved when models are removed.</p>
      <div className="audio-storage-total"><strong>{size(knownTotal)}</strong><span>Known installed model and dependency storage; unknown sources are excluded</span></div>
      <div className="audio-storage-meter" role="img" aria-label="Known model storage by category">{storageSegments.map(segment=><span key={segment.className} className={segment.className} style={{width:`${knownTotal?100*segment.bytes!/knownTotal:0}%`}} title={`${segment.name}: ${size(segment.bytes)}`}/>)}</div>
      <ul className="audio-storage-list"><li><span>Speech recognition models</span><strong>{size(installedRecognition)}</strong></li><li><span>WanderHub managed engine dependencies</span><strong>{size(managed)}</strong></li><li><span>VoiceStudio models</span><strong>{size(installedVoiceStudio)}</strong></li></ul>
      <dl className="audio-host-grid"><dt>Whisper model folder</dt><dd>{recognition?.storage?.root ?? (host?.storagePath ? `${host.storagePath}/models/whisper` : 'Unknown')}</dd><dt>Other managed installs</dt><dd>{host?.storagePath ? `${host.storagePath}/managed-models` : 'Unknown'}</dd><dt>Free space in current folder</dt><dd>{size(recognition?.storage?.availableBytes)}</dd><dt>Workspace free space</dt><dd>{size(host?.availableDiskBytes)}</dd><dt>Temporary install space</dt><dd>Shown in each verified install confirmation</dd></dl>
      <h3>Relocate Whisper model folder</h3><p className="muted">Choose a new absolute folder path on this host, including an external SSD mount if available. WanderHub copies and rechecks every managed model before switching the registry; the original files remain until the switch succeeds.</p>
      <form className="audio-storage-relocate" onSubmit={event=>{event.preventDefault();setStorageBusy(true);setError('');void request<StoragePlan>('/speech-recognition/storage/plan',{destination}).then(setStoragePlan).catch(e=>setError(e instanceof Error?e.message:'The storage plan could not be created.')).finally(()=>setStorageBusy(false));}}>
        <label>New model folder path<input value={destination} onChange={event=>setDestination(event.target.value)} placeholder="/Volumes/AudioModels/whisper or D:\\WanderHubModels\\whisper" spellCheck={false}/></label>
        <button type="submit" disabled={storageBusy||!destination.trim()||!!storageJob&&storageJob.state==='running'}>{storageBusy?'Checking…':'Review relocation'}</button>
      </form>
      <p className="muted">Safe shared-cache cleanup is unavailable because no separately owned disposable cache is tracked. Model removal remains available in its catalog and preserves production audio and project data.</p>
      {storageJob?.state==='running'&&<div role="status"><Progress label={storageJob.stage??'Relocating models'} done={storageJob.done} total={storageJob.total}/></div>}
      {storageJob&&storageJob.state!=='running'&&<p role="status" className={storageJob.state==='completed'?'audio-note':'audio-error'}>{storageJob.state==='completed'?'Model storage relocation completed.':storageJob.detail??`Relocation ${storageJob.state}.`}</p>}
      {storagePlan&&<div className="audio-model-backdrop"><div className="audio-model-confirm" role="dialog" aria-modal="true" aria-labelledby="storage-plan-title"><h3 id="storage-plan-title">Relocate Whisper models?</h3><dl><dt>Current folder</dt><dd>{storagePlan.sourceRoot}</dd><dt>New folder</dt><dd>{storagePlan.destination}</dd><dt>Files</dt><dd>{storagePlan.files.length} verified model file{storagePlan.files.length===1?'':'s'} · {size(storagePlan.bytes)}</dd><dt>Destination free space</dt><dd>{size(storagePlan.availableBytes)}</dd><dt>SHA-256</dt><dd>Every copied file will be checked against its pinned catalog digest.</dd></dl><ul>{storagePlan.files.map(file=><li key={file.modelId}>{file.name} · {size(file.bytes)}</li>)}</ul><p>{storagePlan.consequence}</p>{storagePlan.active&&<p role="alert">A recognition job is active. Wait for it to finish before relocating.</p>}<div className="inline"><button type="button" className="primary" disabled={storageBusy||storagePlan.active||!!storageJob&&storageJob.state==='running'} onClick={()=>{setStorageBusy(true);setError('');void request<{jobId:string}>('/speech-recognition/storage/relocate',{destination:storagePlan.destination,planId:storagePlan.planId,confirm:true}).then(async result=>{setStorageJobId(result.jobId);setStoragePlan(null);setRecognition(await request<Recognition>('/speech-recognition'));setCatalog(await request<Catalog>('/audio-production/catalog'));onChange();}).catch(e=>setError(e instanceof Error?e.message:'The storage operation could not start.')).finally(()=>setStorageBusy(false));}}>{storageBusy?'Starting…':'Confirm relocation'}</button><button type="button" disabled={storageBusy} onClick={()=>setStoragePlan(null)}>Cancel</button></div></div></div>}
      {catalog?.installationRecords?.length ? <details><summary>Managed engine installation records</summary><ul>{catalog.installationRecords.map((i, n) => <li key={i.catalog_id + n}>{i.catalog_id} · {i.state} · {size(i.installed_bytes)} · {i.actual_path ?? 'location unknown'}</li>)}</ul></details> : null}
    </div>}
  </section>;
}
