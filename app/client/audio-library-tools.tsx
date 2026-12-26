import { useState } from 'react';
import { request } from './api.ts';
import { Progress } from './progress.tsx';
import type { Job } from '../shared/model.ts';
import type { LibraryEntry } from './audio-library.tsx';

const PRESETS = [
  { id: 'loudness', label: 'Level only', help: 'Brings the loudness to a normal speech level.' },
  { id: 'clean', label: 'Remove rumble and level', help: 'Also removes low rumble below 70 Hz.' },
  { id: 'smooth', label: 'Remove rumble, even out and level', help: 'Also gently evens out loud and quiet words.' },
] as const;
const lufs = (n: number | null) => n === null ? 'not measured' : `${n} LUFS`;

/** Rename, note, where a file is used, and enhanced copies. Enhancing never changes the original and never removes noise or hides that speech is synthetic. */
export function LibraryItemTools({ entry, jobs, copies, onChange, onError }: { entry: LibraryEntry; jobs: Job[]; copies: LibraryEntry[]; onChange: () => void; onError: (m: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(entry.name);
  const [note, setNote] = useState(entry.note ?? '');
  const [preset, setPreset] = useState<(typeof PRESETS)[number]['id']>('clean');
  const [jobId, setJobId] = useState('');
  const [busy, setBusy] = useState(false);
  const job = jobId ? jobs.find(j => j.id === jobId) : undefined, running = job?.state === 'running';
  const act = async (work: () => Promise<unknown>) => { setBusy(true); onError(''); try { await work(); onChange(); } catch (e) { onError(e instanceof Error ? e.message : 'That did not work.'); } finally { setBusy(false); } };
  const used = [entry.usedIn.projects > 0 ? `${entry.usedIn.projects} video project${entry.usedIn.projects === 1 ? '' : 's'}` : '', ...entry.usedIn.narrations.map(n => `narration “${n}”`)].filter(Boolean);
  const e = entry.enhancement;

  return <div className="library-tools">
    {entry.note && !editing && <p className="library-note">{entry.note}</p>}
    <p className="muted">{used.length ? `Used in ${used.join(', ')}.` : 'Not used in a video or narration yet.'}</p>
    {!!entry.credits?.length && <div className="sound-credits" role="note"><strong>{entry.credits.some(c => c.required) ? 'Name the maker when you use this' : 'Free to use, no credit needed'}</strong><ul>{entry.credits.map(c => <li key={c.text}>{c.text}</li>)}</ul></div>}
    {entry.mix && <p className="audio-note">Mixed from a voice and a music bed{entry.mix.settings.duck ? ', the music lowered while the voice speaks' : ''}, music at {entry.mix.settings.musicDb} dB, fade out {entry.mix.settings.fadeOut} s. Level {lufs(entry.mix.loudness.lufs)}, peak {entry.mix.loudness.truePeak ?? '?'} dB. Music permission confirmed on {new Date(entry.mix.rights.confirmedAt).toLocaleDateString()}: “{entry.mix.rights.statement}”{entry.synthetic ? '. The voice is AI-generated.' : '.'}</p>}
    {e && <p className="audio-note">Enhanced copy ({e.steps.join('; ')}). Level changed from {lufs(e.before.lufs)} to {lufs(e.after.lufs)}, peak {e.after.truePeak ?? '?'} dB. The original is unchanged{entry.synthetic ? '. The voice is still AI-generated.' : '.'}</p>}
    {editing ? <form className="library-edit" onSubmit={ev => { ev.preventDefault(); void act(async () => { await request('/audio-production/library/' + entry.id, { name, note: note.trim() || null }, 'PUT'); setEditing(false); }); }}>
      <label>Name<input value={name} maxLength={200} onChange={ev => setName(ev.target.value)} required /></label>
      <label>Note<input value={note} maxLength={500} placeholder="For example: best take, noisy ending" onChange={ev => setNote(ev.target.value)} /></label>
      <div className="inline"><button type="submit" className="primary" disabled={busy || !name.trim()}>Save</button><button type="button" onClick={() => { setEditing(false); setName(entry.name); setNote(entry.note ?? ''); }}>Cancel</button></div>
    </form> : <button type="button" onClick={() => setEditing(true)}>Rename or add a note</button>}
    {entry.kind === 'audio' && entry.status === 'ready' && entry.role !== 'enhanced' && entry.role !== 'mix' && entry.role !== 'sample' && <div className="library-enhance">
      <label>Enhance a copy<select value={preset} disabled={running} onChange={ev => setPreset(ev.target.value as typeof preset)}>{PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
      <span className="muted">{PRESETS.find(p => p.id === preset)?.help} Makes a new file; the original stays. It does not remove noise or change the voice.</span>
      {running ? <div role="status"><Progress label={job?.stage ?? 'Working'} done={job?.done} total={job?.total} />
        <button type="button" onClick={() => void act(() => request('/audio-production/library/' + entry.id + '/enhance/cancel', {}))}>Cancel</button></div>
        : <button type="button" disabled={busy || copies.some(c => c.enhancement?.preset === preset)} onClick={() => void act(async () => { const started = await request<{ jobId: string }>('/audio-production/library/' + entry.id + '/enhance', { preset }); setJobId(started.jobId); })}>
          {copies.some(c => c.enhancement?.preset === preset) ? 'Already made' : 'Make enhanced copy'}</button>}
      {!running && job?.state === 'failed' && <p role="alert" className="audio-error">{job.detail}</p>}
    </div>}
  </div>;
}
