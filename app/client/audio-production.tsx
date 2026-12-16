import { useCallback, useEffect, useState } from 'react';
import { request } from './api.ts';
import { AudioLibrary } from './audio-library.tsx';
import { EngineCard } from './audio-engines.tsx';
import { VoiceProfiles } from './audio-voices.tsx';
import { MyVoices } from './audio-clone.tsx';
import { NarrationStudio } from './audio-narration.tsx';
import { MixPanel } from './audio-mix.tsx';
import { ValidationPanel } from './audio-validation.tsx';
import { SamplesList } from './audio-samples-tab.tsx';
import type { Job } from '../shared/model.ts';

type Resource = { id: string; name: string; optional: boolean; state: 'ready' | 'setup' | 'none' | 'unknown'; detail: string };
type Overview = { profiles: { draft: number; approved: number; archived: number }; globalAssets: number; globalJobs: number; resources: Resource[] };

export type TabId = 'recordings' | 'samples' | 'voices' | 'narration' | 'mix' | 'setup';
const stateText: Record<Resource['state'], string> = { ready: 'Ready', setup: 'Needs setup', none: 'Not connected', unknown: 'Unknown' };

/** Audio Production: voices and recordings that belong to the app, not to one video. Everything runs on this computer. */
export function AudioProduction({ jobs }: { jobs: Job[] }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<TabId>('recordings');
  // Voice Details: one voice, or all of them with the manual tools. Null shows My Voices.
  const [details, setDetails] = useState<{ profileId: string | null } | null>(null);
  const [narrateWith, setNarrateWith] = useState<{ versionId: string } | null>(null);

  const load = useCallback(async () => {
    try { setOverview(await request<Overview>('/audio-production')); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'The audio workspace could not load.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const tabs = [['recordings', 'Recordings', 'Add a recording or video'], ['samples', 'Samples', 'Short clean parts to copy a voice from'], ['voices', 'Voices', 'Clone a voice and manage yours'],
    ['narration', 'Narration', 'Speak a script in your voice'], ['mix', 'Mix music', 'Put music under a voice'], ['setup', 'Setup', 'Voice engine and this computer']] as const;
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
  const panel = (id: TabId, children: React.ReactNode) => <div role="tabpanel" id={'audio-panel-' + id} aria-labelledby={'audio-tab-' + id} className="audio-tabpanel" hidden={tab !== id}>{children}</div>;

  return <section className="audio-production">
    <header className="audio-hero">
      <div><span className="eyebrow">VOICES AND RECORDINGS</span><h1>Audio Production</h1>
        <p className="muted">Work from left to right: add a recording, save a sample from it, make a voice from the sample, then narrate. Everything stays on this computer.</p></div>
      {tiles && <div className="audio-summary" aria-label="Overview">{tiles.map(([n, label]) => <div className="audio-tile" key={label}><strong>{n}</strong><span>{label}</span></div>)}</div>}
    </header>
    {error && <p role="alert" className="audio-error">{error}</p>}
    {!overview && !error && <p role="status">Loading the audio workspace…</p>}
    {overview && <>
      <div className="audio-tabs" role="tablist" aria-label="Audio Production sections">{tabs.map(([id, label, help], i) =>
        <button type="button" role="tab" key={id} id={'audio-tab-' + id} aria-label={label} aria-controls={'audio-panel-' + id} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)} onKeyDown={onKey}>
          <span className="audio-tab-step" aria-hidden="true">{id === 'setup' ? '⚙' : i + 1}</span><span className="audio-tab-text"><strong>{label}</strong><small>{help}</small></span></button>)}</div>
      {panel('recordings', <AudioLibrary jobs={jobs} onChange={refresh} />)}
      {panel('samples', <SamplesList key={overview.globalAssets} jobs={jobs} onChange={refresh} onGo={setTab} />)}
      {panel('voices', details
        ? <div className="voice-details"><button type="button" className="voice-details-back" onClick={() => setDetails(null)}>← My Voices</button>
          <VoiceProfiles jobs={jobs} onChange={refresh} onGo={setTab} files={overview.globalAssets} only={details.profileId} /></div>
        : <MyVoices jobs={jobs} files={overview.globalAssets} onChange={refresh} onSetup={() => setTab('setup')} onDetails={profileId => setDetails({ profileId })}
          onNarrate={versionId => { setNarrateWith({ versionId }); setTab('narration'); }} />)}
      {panel('narration', <NarrationStudio jobs={jobs} voices={overview.profiles.approved} onChange={refresh} preselect={narrateWith} />)}
      {panel('mix', <MixPanel jobs={jobs} onChange={refresh} />)}
      {panel('setup', <div className="audio-cols">
        <div className="audio-col"><EngineCard jobs={jobs} onChange={refresh} />
          <div className="panel audio-resources" aria-labelledby="audio-resources-title">
            <h2 id="audio-resources-title">Local Resources</h2>
            <p className="muted">Optional tools on this computer. Nothing here installs or downloads on its own.</p>
            <ul>{overview.resources.map(r => <li key={r.id} data-state={r.state}>
              <div><strong>{r.name}</strong><span className="pill" data-state={r.state}>{stateText[r.state]}</span></div>
              <p>{r.detail}</p>
            </li>)}</ul>
          </div></div>
        <div className="audio-col"><ValidationPanel /></div>
      </div>)}
    </>}
  </section>;
}
