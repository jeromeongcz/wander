import { useCallback, useEffect, useState } from 'react';
import { request } from './api.ts';
import './voice-studio-clone.css';

type Version = { id: string; engine: string; state: string; externalProfileId: string | null; sourceAssetIds: string[]; consent: { confirmedAt: number; statement: string } | null };
type Profile = { id: string; name: string; language: string; state: 'draft' | 'approved' | 'archived'; created: number; gender: 'male' | 'female' | null; ageGroup: 'adult' | 'child' | null; versions: Version[] };
/** "Adult · Female", "Child", or nothing when neither is set. */
const traitsOf = (voice: Profile) => [voice.ageGroup && (voice.ageGroup === 'adult' ? 'Adult' : 'Child'), voice.gender && (voice.gender === 'male' ? 'Male' : 'Female')].filter(Boolean).join(' · ');
const message = (e: unknown) => e instanceof Error ? e.message : 'That did not work.';
const engines: Record<string, string> = { voicestudio: 'VoiceStudio', voxcpm2: 'VoxCPM2', 'zonos3-mini': 'ZONOS3-Mini' };
const languages: Record<string, string> = { en: 'English', tl: 'Tagalog', fil: 'Filipino' };
const states = { approved: 'Ready', draft: 'Not approved', archived: 'Archived' } as const;

/** Where a voice's stored reference sample can be played from, if it has one. */
const sampleOf = (voice: Profile) => {
  const live = voice.versions.find(v => v.state === 'approved') ?? voice.versions[0];
  if (!live) return null;
  if (live.engine === 'voicestudio' && live.externalProfileId) return `/api/audio-production/voice-studio/profiles/${voice.id}/sample`;
  return live.sourceAssetIds[0] ? `/api/audio-production/library/${live.sourceAssetIds[0]}/file` : null;
};

/** Voice Profiles: the cloned voices, each playable, renamable and deletable. */
export function VoiceProfileList({ refreshKey, onClone }: { refreshKey: number; onClone: () => void }) {
  const [voices, setVoices] = useState<Profile[] | null>(null);
  const [error, setError] = useState(''), [note, setNote] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; name: string; gender: '' | 'male' | 'female'; age: '' | 'adult' | 'child' } | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null), [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setVoices(await request<Profile[]>('/audio-production/profiles')); setError(''); }
    catch (e) { setError(message(e)); }
  }, []);
  useEffect(() => { void load(); }, [load, refreshKey]);

  const act = async (work: () => Promise<void>) => { setBusy(true); setError(''); try { await work(); await load(); } catch (e) { setError(message(e)); } finally { setBusy(false); } };
  const rename = () => renaming && act(async () => { await request(`/audio-production/profiles/${renaming.id}`, { name: renaming.name.trim(), gender: renaming.gender || null, ageGroup: renaming.age || null }, 'PUT'); setRenaming(null); });
  const remove = (id: string) => act(async () => {
    const done = await request<{ note: string | null }>(`/audio-production/voice-studio/profiles/${id}`, undefined, 'DELETE');
    setDeleting(null); setNote(done.note ?? '');
  });

  return <section className="panel voice-profiles" aria-labelledby="voice-profiles-title">
    <h2 id="voice-profiles-title">Voice Profiles</h2>
    {error && <p role="alert" className="audio-error">{error}</p>}
    {note && <p role="status" className="muted">{note}</p>}
    {!voices && !error && <p role="status">Loading voices…</p>}
    {voices?.length === 0 && <div className="voice-profiles-empty"><p className="muted">No cloned voices yet.</p><button type="button" onClick={onClone}>Clone a voice</button></div>}
    <ul className="voice-profile-cards">{voices?.map(voice => {
      const sample = sampleOf(voice), live = voice.versions.find(v => v.state === 'approved') ?? voice.versions[0];
      return <li key={voice.id} className="voice-profile-card">
        <div className="voice-profile-head">
          {renaming?.id === voice.id
            ? <form className="voice-profile-rename" onSubmit={e => { e.preventDefault(); void rename(); }}>
              <input aria-label="Voice name" value={renaming.name} maxLength={80} autoFocus onChange={e => setRenaming({ ...renaming, name: e.target.value })} />
              <select aria-label="Voice" value={renaming.gender} onChange={e => setRenaming({ ...renaming, gender: e.target.value as '' | 'male' | 'female' })}><option value="">Not specified</option><option value="male">Male</option><option value="female">Female</option></select>
              <select aria-label="Age" value={renaming.age} onChange={e => setRenaming({ ...renaming, age: e.target.value as '' | 'adult' | 'child' })}><option value="">Not specified</option><option value="adult">Adult</option><option value="child">Child</option></select>
              <button type="submit" disabled={busy || !renaming.name.trim()}>Save</button><button type="button" onClick={() => setRenaming(null)}>Cancel</button></form>
            : <h3>{voice.name}</h3>}
          <span className={'voice-profile-state ' + voice.state}>{states[voice.state]}</span>
          {traitsOf(voice) && <span className="voice-profile-traits">{traitsOf(voice)}</span>}
        </div>
        <p className="muted">{languages[voice.language] ?? voice.language} · {engines[live?.engine ?? ''] ?? live?.engine ?? 'No version yet'} · {new Date(voice.created).toLocaleDateString()}</p>
        {sample ? <audio controls preload="none" src={sample} aria-label={`Sample of ${voice.name}`} /> : <p className="muted">No stored sample to play.</p>}
        {deleting === voice.id
          ? <div role="alert" className="voice-profile-confirm"><p>Delete “{voice.name}”? It is removed from WanderHub and, for a VoiceStudio voice, from VoiceStudio too. This cannot be undone.</p>
            <button type="button" className="danger" disabled={busy} onClick={() => void remove(voice.id)}>Delete voice</button><button type="button" disabled={busy} onClick={() => setDeleting(null)}>Keep it</button></div>
          : <div className="voice-profile-actions"><button type="button" disabled={busy} onClick={() => { setRenaming({ id: voice.id, name: voice.name, gender: voice.gender ?? '', age: voice.ageGroup ?? '' }); setNote(''); }}>Edit</button>
            <button type="button" disabled={busy} onClick={() => { setDeleting(voice.id); setNote(''); }}>Delete</button></div>}
      </li>;
    })}</ul>
  </section>;
}
