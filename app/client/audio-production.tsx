import { useCallback, useEffect, useState } from 'react';
import { request } from './api.ts';
import { AudioLibrary } from './audio-library.tsx';
import { EngineCard } from './audio-engines.tsx';
import { VoiceProfiles } from './audio-voices.tsx';
import { NarrationStudio } from './audio-narration.tsx';
import { MixPanel } from './audio-mix.tsx';
import { ValidationPanel } from './audio-validation.tsx';
import type { Job } from '../shared/model.ts';

type Resource = { id: string; name: string; optional: boolean; state: 'ready' | 'setup' | 'none' | 'unknown'; detail: string };
type Overview = { profiles: { draft: number; approved: number; archived: number }; globalAssets: number; globalJobs: number; resources: Resource[] };

const stateText: Record<Resource['state'], string> = { ready: 'Ready', setup: 'Needs setup', none: 'Not connected', unknown: 'Unknown' };

/** Audio Production: voices and recordings that belong to the app, not to one video. Everything runs on this computer. */
export function AudioProduction({ jobs }: { jobs: Job[] }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setOverview(await request<Overview>('/audio-production')); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'The audio workspace could not load.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return <section className="audio-production">
    <div className="line"><div><span className="eyebrow">VOICES AND RECORDINGS</span><h1>Audio Production</h1></div></div>
    <p className="muted">Voices and recordings that belong to WanderHub, not to one video. Add your recordings, choose clean samples, then create a voice, test it and approve it. Everything stays on this computer.</p>
    {error && <p role="alert" className="audio-error">{error}</p>}
    {!overview && !error && <p role="status">Loading the audio workspace…</p>}
    {overview && <>
      <div className="audio-summary" aria-label="Overview">
        <div className="panel"><strong>{overview.profiles.draft + overview.profiles.approved}</strong><span>Voice profiles</span></div>
        <div className="panel"><strong>{overview.profiles.approved}</strong><span>Approved</span></div>
        <div className="panel"><strong>{overview.globalAssets}</strong><span>Library files</span></div>
        <div className="panel"><strong>{overview.globalJobs}</strong><span>Audio jobs</span></div>
      </div>

      <div className="panel audio-resources" aria-labelledby="audio-resources-title">
        <h2 id="audio-resources-title">Local Resources</h2>
        <p className="muted">Optional tools on this computer. Nothing here installs or downloads on its own.</p>
        <ul>{overview.resources.map(r => <li key={r.id} data-state={r.state}>
          <div><strong>{r.name}</strong><span className="pill" data-state={r.state}>{stateText[r.state]}</span></div>
          <p>{r.detail}</p>
        </li>)}</ul>
      </div>

      <EngineCard jobs={jobs} onChange={() => void load()} />

      <AudioLibrary jobs={jobs} onChange={() => void load()} />

      <VoiceProfiles jobs={jobs} onChange={() => void load()} />

      <NarrationStudio jobs={jobs} onChange={() => void load()} />

      <MixPanel jobs={jobs} onChange={() => void load()} />

      <ValidationPanel />
    </>}
  </section>;
}
