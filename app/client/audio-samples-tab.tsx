import { useCallback, useEffect, useState } from 'react';
import { request } from './api.ts';
import { DownloadLink } from './audio-download.tsx';
import type { Job } from '../shared/model.ts';
import type { LibraryEntry } from './audio-library.tsx';

type Profile = { id: string; name: string; versions: { version: number; sourceAssetIds: string[] }[] };
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** Every reference sample in one place: what it was cut from, and which voices use it. */
export function SamplesList({ jobs, onChange, onGo }: { jobs: Job[]; onChange: () => void; onGo: (tab: 'recordings' | 'voices') => void }) {
  const [entries, setEntries] = useState<LibraryEntry[] | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState('');
  const load = useCallback(async () => {
    try {
      const [list, p] = await Promise.all([request<LibraryEntry[]>('/audio-production/library'), request<Profile[]>('/audio-production/profiles')]);
      setEntries(list); setProfiles(p);
    } catch (e) { setError(e instanceof Error ? e.message : 'The samples could not load.'); }
  }, []);
  const signature = jobs.filter(j => j.scene_id === null).map(j => j.id + j.state).join('|');
  useEffect(() => { void load(); }, [load, signature]);
  const remove = async (id: string) => {
    setError(''); setConfirming('');
    try { await request('/audio-production/library/' + id, undefined, 'DELETE'); await load(); onChange(); } catch (e) { setError(e instanceof Error ? e.message : 'The sample could not be deleted.'); }
  };
  const samples = (entries ?? []).filter(e => e.role === 'sample');
  const usedBy = (id: string) => profiles.flatMap(p => p.versions.filter(v => v.sourceAssetIds.includes(id)).map(v => `${p.name}, version ${v.version}`));

  return <div className="panel audio-sample-list" aria-labelledby="audio-samples-title">
    <h2 id="audio-samples-title">Reference samples</h2>
    <p className="muted">Short, clean parts of your recordings. A voice profile is made from these.</p>
    {error && <p role="alert" className="audio-error">{error}</p>}
    {entries && samples.length === 0 && <div className="audio-empty"><p>You have not saved any samples yet. Open a recording, open “Suggested samples” and press “Save as reference sample”.</p>
      <button type="button" className="primary" onClick={() => onGo('recordings')}>Go to Recordings</button></div>}
    {samples.length > 0 && <><ul className="audio-sample-cards">{samples.map(s => {
      const source = entries!.find(e => e.id === s.sourceId), users = usedBy(s.id);
      return <li key={s.id}>
        <strong>{s.name}</strong>
        <p className="muted">{s.duration.toFixed(1)} s{s.window ? `, from ${clock(s.window.start)} to ${clock(s.window.end)}` : ''}{source ? ` of “${source.name}”` : ''}</p>
        <audio controls preload="none" src={'/api/audio-production/library/' + s.id + '/file'} aria-label={`Play sample ${s.name}`} />
        <p className={users.length ? 'audio-note' : 'muted'}>{users.length ? `Used by ${users.join('; ')}.` : 'Not used by a voice yet.'}</p>
        <div className="audio-entry-actions"><DownloadLink id={s.id} name={s.name} />
          {confirming === s.id ? <><button type="button" className="danger" onClick={() => void remove(s.id)}>Confirm delete</button><button type="button" onClick={() => setConfirming('')}>Keep</button></>
            : <button type="button" onClick={() => setConfirming(s.id)}>Delete</button>}</div>
      </li>;
    })}</ul>
      <button type="button" className="primary audio-next" onClick={() => onGo('voices')}>Make a voice from these</button></>}
  </div>;
}
