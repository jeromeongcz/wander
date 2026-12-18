import { useCallback, useEffect, useState } from 'react';
import { AudioLines, Boxes, FolderOpen, LayoutGrid, Mic, MonitorCog, Sparkles } from 'lucide-react';
import { AudioOverview, type Action } from './audio-overview.tsx';
import { request } from './api.ts';
import { AudioLibrary } from './audio-library.tsx';
import { EngineManagerView } from './audio-engine-manager.tsx';
import { VoiceProfiles } from './audio-voices.tsx';
import { MyVoices } from './audio-clone.tsx';
import { NarrationStudio } from './audio-narration.tsx';
import { MixPanel } from './audio-mix.tsx';
import { SamplesList } from './audio-samples-tab.tsx';
import { ValidationPanel } from './audio-validation.tsx';
import type { Job } from '../shared/model.ts';

type Resource = { id: string; name: string; optional: boolean; state: 'ready' | 'setup' | 'none' | 'unknown'; detail: string };
type Overview = { profiles: { draft: number; approved: number; archived: number }; globalAssets: number; globalJobs: number; resources: Resource[] };

type TabId = 'overview' | 'voices' | 'cloning' | 'narration' | 'intelligence' | 'engines';
/** Where a tool sends you next. Recordings and samples are two views of the Audio Library. */
type Place = TabId | 'recordings' | 'samples';
const stateText: Record<Resource['state'], string> = { ready: 'Ready', setup: 'Needs setup', none: 'Not connected', unknown: 'Unknown' };
const tabs = [['overview', 'Overview', LayoutGrid], ['voices', 'My Voices', Mic], ['cloning', 'Voice Cloning', Sparkles], ['narration', 'Narration', AudioLines], ['intelligence', 'Audio Intelligence', FolderOpen], ['engines', 'Engines', Boxes]] as const;

/** Audio Production: voices and recordings that belong to the app, not to one video. Everything runs on this computer. */
export function AudioProduction({ jobs, openProductionSettings }: { jobs: Job[]; openProductionSettings: () => void }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<TabId>('overview');
  const [libraryView, setLibraryView] = useState<'recordings' | 'samples'>('recordings');
  const [studioView, setStudioView] = useState<'narrate' | 'music'>('narrate');
  const [engineView, setEngineView] = useState<'generation' | 'recognition'>('generation');
  // Voice Details: one voice, or all of them with the manual tools. Null shows My Voices.
  const [details, setDetails] = useState<{ profileId: string | null } | null>(null);
  const [narrateWith, setNarrateWith] = useState<{ versionId: string } | null>(null);
  const [startClone, setStartClone] = useState(0);
  const cloneStarted = useCallback(() => {}, []);

  const load = useCallback(async () => {
    try { setOverview(await request<Overview>('/audio-production')); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'The audio workspace could not load.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const go = (place: Place) => {
    if (place === 'recordings' || place === 'samples') { setLibraryView(place); setTab('intelligence'); } else setTab(place);
  };
  const act = (action: Action) => {
    if (action === 'clone') { setDetails(null); setStartClone(n => n + 1); setTab('cloning'); }
    if (action === 'recording') go('recordings');
    if (action === 'narrate' || action === 'music') { setStudioView(action); setTab('narration'); }
  };
  const onKey = (event: React.KeyboardEvent) => {
    const at = tabs.findIndex(t => t[0] === tab);
    const to = event.key === 'ArrowRight' ? at + 1 : event.key === 'ArrowLeft' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null;
    if (to === null) return;
    event.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length]![0];
    setTab(next); document.getElementById('audio-tab-' + next)?.focus();
  };
  const tiles = overview && [[overview.profiles.draft + overview.profiles.approved, 'Voice profiles'], [overview.profiles.approved, 'Approved voices'], [overview.profiles.archived, 'Archived'], [overview.globalAssets, 'Library files'], [overview.globalJobs, 'Audio jobs']] as const;
  const refresh = () => void load();
  // Every tab stays mounted, so an upload or a running job is not interrupted by looking at another tab.
  const views = <V extends string>(label: string, value: V, set: (v: V) => void, options: readonly (readonly [V, string])[]) => <div className="audio-views" role="group" aria-label={label}>
    {options.map(([id, name]) => <button type="button" key={id} aria-pressed={value === id} onClick={() => set(id)}>{name}</button>)}</div>;
  const panel = (id: TabId, children: React.ReactNode) => <div role="tabpanel" id={'audio-panel-' + id} aria-labelledby={'audio-tab-' + id} className="audio-tabpanel" hidden={tab !== id}>{children}</div>;

  return <section className="audio-production">
    <header className="audio-hero">
      <div><span className="eyebrow">VOICES AND RECORDINGS</span><h1>Audio Production</h1>
        <p className="muted">Clone a voice, narrate with it, and keep your recordings in one place. Everything stays on this computer.</p></div>
      {tiles && <div className="audio-summary" aria-label="Overview">{tiles.map(([n, label]) => <div className="audio-tile" key={label}><strong>{n}</strong><span>{label}</span></div>)}</div>}
    </header>
    {error && <p role="alert" className="audio-error">{error}</p>}
    {!overview && !error && <p role="status">Loading the audio workspace…</p>}
    {overview && <>
      <div className="audio-tabs" role="tablist" aria-label="Audio Production sections">{tabs.map(([id, label, Icon]) =>
        <button type="button" role="tab" key={id} id={'audio-tab-' + id} aria-label={label} aria-controls={'audio-panel-' + id} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)} onKeyDown={onKey}>
          <Icon size={18} aria-hidden="true" /><strong>{label}</strong></button>)}</div>
      {panel('overview', <AudioOverview jobs={jobs} active={tab === 'overview'} counts={{ approved: overview.profiles.approved, files: overview.globalAssets }} onDo={act} onVoices={() => { setDetails(null); setTab('voices'); }} />)}
      {panel('voices', details
        ? <div className="voice-details"><button type="button" className="voice-details-back" onClick={() => setDetails(null)}>← My Voices</button>
          <VoiceProfiles jobs={jobs} onChange={refresh} onGo={go} files={overview.globalAssets} only={details.profileId} /></div>
        : <MyVoices jobs={jobs} files={overview.globalAssets} start={0} onStarted={cloneStarted} onChange={refresh} onSetup={() => setTab('engines')} onDetails={profileId => setDetails({ profileId })}
          onNarrate={versionId => { setNarrateWith({ versionId }); setStudioView('narrate'); setTab('narration'); }} />)}
      {panel('cloning', startClone === 0 ? <div className="panel audio-cloning-entry"><h2>Voice Cloning</h2><p className="muted">Create a voice from an authorized reference recording, then generate and review test samples before approval.</p><button type="button" className="primary" onClick={() => setStartClone(n => n + 1)}>Start voice cloning</button></div>
        : <MyVoices key={'clone-flow-' + startClone} jobs={jobs} files={overview.globalAssets} start={startClone} onStarted={() => {}} onChange={refresh} onSetup={() => setTab('engines')} onDetails={profileId => { setDetails({ profileId }); setTab('voices'); }} onNarrate={versionId => { setNarrateWith({ versionId }); setStudioView('narrate'); setTab('narration'); }} />)}
      {panel('narration', <>
        {views('Narration Studio tools', studioView, setStudioView, [['narrate', 'Narrate'], ['music', 'Add music']] as const)}
        <div hidden={studioView !== 'narrate'}><NarrationStudio jobs={jobs} voices={overview.profiles.approved} onChange={refresh} preselect={narrateWith} /></div>
        <div hidden={studioView !== 'music'}><MixPanel jobs={jobs} onChange={refresh} /></div>
      </>)}
      {panel('intelligence', <>
        <div className="panel audio-intelligence-intro"><h2>Audio Intelligence</h2><p className="muted">Inspect recordings, run waveform and silence analysis, review script matching, and check local recognition readiness. Analysis keeps the original recording and transcript evidence.</p><ValidationPanel /></div>
        {views('Audio Library views', libraryView, setLibraryView, [['recordings', 'Recordings'], ['samples', 'Voice samples']] as const)}
        <div hidden={libraryView !== 'recordings'}><AudioLibrary jobs={jobs} onChange={refresh} /></div>
        <div hidden={libraryView !== 'samples'}><SamplesList key={overview.globalAssets} jobs={jobs} onChange={refresh} onGo={go} /></div>
      </>)}
      {panel('engines', <><div className="audio-engines-heading"><div><h2>Engines &amp; Models</h2><p className="muted">Browse and manage supported local engines and speech models.</p></div><button type="button" onClick={openProductionSettings}><MonitorCog size={16}/>Production settings</button></div><EngineManagerView view={engineView} setView={setEngineView} jobs={jobs} onChange={refresh} /></>)}
    </>}
  </section>;
}
