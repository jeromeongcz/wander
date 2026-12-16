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

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const sections = [['audio-sec-library', 'Library'], ['audio-sec-voices', 'Voices'], ['audio-sec-studio', 'Narration and mixing'], ['audio-sec-system', 'This computer']] as const;
  const tiles = overview && [[overview.profiles.draft + overview.profiles.approved, 'Voice profiles'], [overview.profiles.approved, 'Approved voices'], [overview.profiles.archived, 'Archived'], [overview.globalAssets, 'Library files'], [overview.globalJobs, 'Audio jobs']] as const;

  return <section className="audio-production">
    <header className="audio-hero">
      <div><span className="eyebrow">VOICES AND RECORDINGS</span><h1>Audio Production</h1>
        <p className="muted">Voices and recordings that belong to WanderHub, not to one video. Add your recordings, choose clean samples, create a voice, test and approve it, then narrate and mix. Everything stays on this computer.</p></div>
      {tiles && <div className="audio-summary" aria-label="Overview">{tiles.map(([n, label]) => <div className="audio-tile" key={label}><strong>{n}</strong><span>{label}</span></div>)}</div>}
    </header>
    {error && <p role="alert" className="audio-error">{error}</p>}
    {!overview && !error && <p role="status">Loading the audio workspace…</p>}
    {overview && <>
      <nav className="audio-nav" aria-label="Audio Production sections">{sections.map(([id, label]) => <button type="button" key={id} onClick={() => go(id)}>{label}</button>)}</nav>

      <section id="audio-sec-library" className="audio-section" aria-label="Library">
        <p className="audio-eyebrow">1 · Library</p>
        <AudioLibrary jobs={jobs} onChange={() => void load()} />
      </section>

      <section id="audio-sec-voices" className="audio-section audio-cols" aria-label="Voices">
        <p className="audio-eyebrow">2 · Voices</p>
        <div className="audio-col wide"><VoiceProfiles jobs={jobs} onChange={() => void load()} /></div>
        <div className="audio-col narrow"><EngineCard jobs={jobs} onChange={() => void load()} /></div>
      </section>

      <section id="audio-sec-studio" className="audio-section audio-cols" aria-label="Narration and mixing">
        <p className="audio-eyebrow">3 · Narration and mixing</p>
        <div className="audio-col wide"><NarrationStudio jobs={jobs} onChange={() => void load()} /></div>
        <div className="audio-col narrow"><MixPanel jobs={jobs} onChange={() => void load()} /></div>
      </section>

      <section id="audio-sec-system" className="audio-section audio-cols even" aria-label="This computer">
        <p className="audio-eyebrow">4 · This computer</p>
        <div className="audio-col">
          <div className="panel audio-resources" aria-labelledby="audio-resources-title">
            <h2 id="audio-resources-title">Local Resources</h2>
            <p className="muted">Optional tools on this computer. Nothing here installs or downloads on its own.</p>
            <ul>{overview.resources.map(r => <li key={r.id} data-state={r.state}>
              <div><strong>{r.name}</strong><span className="pill" data-state={r.state}>{stateText[r.state]}</span></div>
              <p>{r.detail}</p>
            </li>)}</ul>
          </div>
        </div>
        <div className="audio-col"><ValidationPanel /></div>
      </section>
    </>}
  </section>;
}
