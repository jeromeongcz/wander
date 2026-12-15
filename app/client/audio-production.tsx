import { useCallback, useEffect, useState } from 'react';
import { request } from './api.ts';
import { AudioLibrary } from './audio-library.tsx';
import { EngineCard } from './audio-engines.tsx';
import type { Job } from '../shared/model.ts';

type Resource = { id: string; name: string; optional: boolean; state: 'ready' | 'setup' | 'none' | 'unknown'; detail: string };
type Overview = { profiles: { draft: number; approved: number; archived: number }; globalAssets: number; globalJobs: number; resources: Resource[] };
type Version = { id: string; version: number; state: string; engine: string; consent: { confirmedAt: number; statement: string; recordVersion: number } | null; approvedAt: number | null };
type Profile = { id: string; name: string; language: string; state: 'draft' | 'approved' | 'archived'; versions: Version[] };

const stateText: Record<Resource['state'], string> = { ready: 'Ready', setup: 'Needs setup', none: 'Not connected', unknown: 'Unknown' };
const when = (ms: number) => new Date(ms).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

/** Audio Production: a workspace for voices and recordings that belong to the app, not to one video. Phase 1 holds the foundation only. */
export function AudioProduction({ jobs }: { jobs: Job[] }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('en');

  const load = useCallback(async () => {
    try {
      const [o, p] = await Promise.all([request<Overview>('/audio-production'), request<Profile[]>('/audio-production/profiles')]);
      setOverview(o); setProfiles(p); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'The audio workspace could not load.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const act = async (work: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await work(); await load(); } catch (e) { setError(e instanceof Error ? e.message : 'That did not work.'); } finally { setBusy(false); }
  };
  const create = (e: React.FormEvent) => {
    e.preventDefault();
    void act(async () => { await request('/audio-production/profiles', { name, language }); setName(''); });
  };

  return <section className="audio-production">
    <div className="line"><div><span className="eyebrow">VOICES AND RECORDINGS</span><h1>Audio Production</h1></div></div>
    <p className="muted">A place for voices and recordings that belong to WanderHub, not to one video. This first step sets up the foundation. Nothing is recorded, cloned or generated here yet.</p>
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

      <div className="panel audio-profiles" aria-labelledby="audio-profiles-title">
        <h2 id="audio-profiles-title">Voice profiles</h2>
        <p className="muted">A profile names a voice and keeps its versions with a record of the permission you confirmed. A profile cannot make speech until a voice engine is connected in a later step.</p>
        <form className="inline" onSubmit={create}>
          <label>Name<input value={name} maxLength={80} onChange={e => setName(e.target.value)} required /></label>
          <label>Language code<input value={language} maxLength={12} onChange={e => setLanguage(e.target.value)} required /></label>
          <button type="submit" className="primary" disabled={busy || !name.trim()}>{busy ? 'Saving…' : 'Create profile'}</button>
        </form>
        {profiles.length === 0 ? <p className="muted">No voice profiles yet.</p> :
          <ul className="audio-profile-list">{profiles.map(p => <li key={p.id} data-state={p.state}>
            <div><strong>{p.name}</strong><span className="pill">{p.language}</span><span className="pill">{p.state}</span>
              {p.state !== 'archived' && <button type="button" disabled={busy} onClick={() => void act(() => request(`/audio-production/profiles/${p.id}/archive`, {}))}>Archive</button>}</div>
            {p.versions.length === 0 ? <p className="muted">No versions yet.</p> :
              <ul>{p.versions.map(v => <li key={v.id}>Version {v.version} · {v.state} · {v.engine}{v.consent ? ` · permission confirmed ${when(v.consent.confirmedAt)}` : ' · no consent record'}</li>)}</ul>}
          </li>)}</ul>}
      </div>
    </>}
  </section>;
}
