import { useEffect, useState } from 'react';
import { request } from './api.ts';
import { EngineCard } from './audio-engines.tsx';
import { RecognitionModels } from './audio-recognition-models.tsx';
import { ValidationPanel } from './audio-validation.tsx';
import type { Job } from '../shared/model.ts';

type Resource = { id: string; name: string; optional: boolean; state: 'ready' | 'setup' | 'none' | 'unknown'; detail: string };
type Host = { machine: string | null; platform: string | null; osVersion: string | null; architecture: string | null; cpuModel: string | null; totalMemoryBytes: number | null; availableMemoryBytes: number | null; gpu: string | null; acceleration: Record<string, unknown>; storagePath: string | null; availableDiskBytes: number | null; validation: string };
type Install = { catalog_id: string; state: string; ownership: string; actual_path: string | null; installed_bytes: number | null };
type Recognition = { models?: { installed: boolean; installedBytes: number | null }[] };
type Catalog = { externalDiscovery?: { catalog?: { total_installed_bytes?: number | null; models?: { installed?: boolean; size_on_disk_bytes?: number | null }[] } }; installationRecords?: Install[] };
const size = (n: number | null | undefined) => n == null ? 'Unknown' : n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(2)} GB` : `${Math.round(n / 1024 ** 2)} MB`;
const labels = [['generation', 'Voice Generation'], ['recognition', 'Speech Recognition'], ['dependencies', 'Dependencies'], ['storage', 'Storage']] as const;

/** Engine manager groups the live engine and recognition workflows with honest host, dependency and storage status. */
export function EngineManagerView({ view, setView, jobs, resources, onChange }: { view: typeof labels[number][0]; setView: (view: typeof labels[number][0]) => void; jobs: Job[]; resources: Resource[]; onChange: () => void }) {
  const [host, setHost] = useState<Host | null>(null), [catalog, setCatalog] = useState<Catalog | null>(null), [recognition, setRecognition] = useState<Recognition | null>(null), [error, setError] = useState('');
  useEffect(() => { let alive = true; Promise.all([request<Host>('/audio-production/host'), request<Catalog>('/audio-production/catalog'), request<Recognition>('/speech-recognition')]).then(([h, c, r]) => { if (alive) { setHost(h); setCatalog(c); setRecognition(r); setError(''); } }).catch(e => { if (alive) setError(e instanceof Error ? e.message : 'Engine status could not be loaded.'); }); return () => { alive = false; }; }, []);
  const installedRecognition = recognition?.models?.filter(m => m.installed).reduce((n, m) => n + (m.installedBytes ?? 0), 0) ?? null;
  const installedVoiceStudio = catalog?.externalDiscovery?.catalog?.total_installed_bytes ?? catalog?.externalDiscovery?.catalog?.models?.filter(m => m.installed).reduce((n, m) => n + (m.size_on_disk_bytes ?? 0), 0) ?? null;
  const managed = catalog?.installationRecords?.filter(i => i.ownership === 'managed' && !!i.actual_path && !['uninstalled', 'missing-files', 'failed', 'cancelled', 'interrupted'].includes(i.state)).reduce((n, i) => n + (i.installed_bytes ?? 0), 0) ?? 0;
  const knownSizes = [installedRecognition, managed, installedVoiceStudio].filter((value): value is number => value !== null);
  const knownTotal = knownSizes.length ? knownSizes.reduce((total, value) => total + value, 0) : null;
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
      <ul className="audio-storage-list"><li><span>Speech recognition models</span><strong>{size(installedRecognition)}</strong></li><li><span>WanderHub managed engine dependencies</span><strong>{size(managed)}</strong></li><li><span>VoiceStudio models</span><strong>{size(installedVoiceStudio)}</strong></li></ul>
      <dl className="audio-host-grid"><dt>Managed model root</dt><dd>{host?.storagePath ? `${host.storagePath}/models and ${host.storagePath}/managed-models` : 'Unknown'}</dd><dt>Free space there</dt><dd>{size(host?.availableDiskBytes)}</dd><dt>Temporary install space</dt><dd>Shown in each verified install confirmation</dd></dl>
      <p className="muted">Storage relocation and cache cleanup are unavailable until a verified, rollback-safe operation is supported. No cleanup action is exposed here, so project audio and shared dependencies cannot be mistaken for disposable cache.</p>
      {catalog?.installationRecords?.length ? <details><summary>Managed engine installation records</summary><ul>{catalog.installationRecords.map((i, n) => <li key={i.catalog_id + n}>{i.catalog_id} · {i.state} · {size(i.installed_bytes)} · {i.actual_path ?? 'location unknown'}</li>)}</ul></details> : null}
    </div>}
  </section>;
}
