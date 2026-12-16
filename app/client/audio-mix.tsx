import { useCallback, useEffect, useState } from 'react';
import { request } from './api.ts';
import { Progress } from './progress.tsx';
import type { Job } from '../shared/model.ts';
import type { LibraryEntry } from './audio-library.tsx';

const RIGHTS = 'I made this music, or I have the right to use it in my videos.';

/** Mix a voice with a music bed: the music sits under the voice, steps down while it speaks, loops to fit and fades out. */
export function MixPanel({ jobs, onChange }: { jobs: Job[]; onChange: () => void }) {
  const [entries, setEntries] = useState<LibraryEntry[]>([]);
  const [voiceId, setVoiceId] = useState('');
  const [musicId, setMusicId] = useState('');
  const [musicDb, setMusicDb] = useState('-20');
  const [fadeIn, setFadeIn] = useState('1');
  const [fadeOut, setFadeOut] = useState('2');
  const [tail, setTail] = useState('2');
  const [duck, setDuck] = useState(true);
  const [agreed, setAgreed] = useState(false);
  const [statement, setStatement] = useState(RIGHTS);
  const [jobId, setJobId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setEntries(await request<LibraryEntry[]>('/audio-production/library')); } catch (e) { setError(e instanceof Error ? e.message : 'The library could not load.'); } }, []);
  const signature = jobs.filter(j => j.scene_id === null).map(j => j.id + j.state).join('|');
  useEffect(() => { void load(); }, [load, signature]);

  const audio = entries.filter(e => e.kind === 'audio' && e.status === 'ready' && e.role !== 'sample');
  const voices = audio.filter(e => e.role !== 'mix'), job = jobId ? jobs.find(j => j.id === jobId) : undefined, running = job?.state === 'running';
  const voice = voiceId || voices.find(e => e.role === 'generated' || e.role === 'enhanced')?.id || voices[0]?.id || '';
  const music = musicId || voices.find(e => e.id !== voice)?.id || '';
  const number = (value: string) => value.trim() === '' ? NaN : Number(value);
  const act = async (work: () => Promise<unknown>) => { setBusy(true); setError(''); try { await work(); onChange(); } catch (e) { setError(e instanceof Error ? e.message : 'That did not work.'); } finally { setBusy(false); } };
  if (audio.length < 2) return <div className="panel audio-mix" aria-labelledby="audio-mix-title"><h2 id="audio-mix-title">Mix with music</h2>
    <p className="muted">Add a voice recording or narration and a music file of your own to the library to make a mix.</p></div>;

  return <div className="panel audio-mix" aria-labelledby="audio-mix-title">
    <h2 id="audio-mix-title">Mix with music</h2>
    <p className="muted">Put a music bed under a voice. The music steps down while the voice speaks, loops to fit, fades out, and the whole mix is brought to a normal speech level. The originals stay as they are. Use music you made or may use: WanderHub does not supply or check music.</p>
    {error && <p role="alert" className="audio-error">{error}</p>}
    <div className="inline">
      <label>Voice<select value={voice} disabled={running} onChange={e => setVoiceId(e.target.value)}>{voices.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      <label>Music<select value={music} disabled={running} onChange={e => setMusicId(e.target.value)}>{voices.filter(e => e.id !== voice).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
    </div>
    <div className="inline">
      <label>Music level, dB (−40 to 0)<input inputMode="decimal" value={musicDb} disabled={running} onChange={e => setMusicDb(e.target.value)} /></label>
      <label>Fade in, s<input inputMode="decimal" value={fadeIn} disabled={running} onChange={e => setFadeIn(e.target.value)} /></label>
      <label>Fade out, s<input inputMode="decimal" value={fadeOut} disabled={running} onChange={e => setFadeOut(e.target.value)} /></label>
      <label>Music after the voice, s<input inputMode="decimal" value={tail} disabled={running} onChange={e => setTail(e.target.value)} /></label>
    </div>
    <label className="narration-check"><input type="checkbox" checked={duck} disabled={running} onChange={e => setDuck(e.target.checked)} />Lower the music while the voice speaks</label>
    <label>Music permission statement<input value={statement} maxLength={500} disabled={running} onChange={e => setStatement(e.target.value)} /></label>
    <label className="narration-check"><input type="checkbox" checked={agreed} disabled={running} onChange={e => setAgreed(e.target.checked)} />I confirm the statement above is true. WanderHub saves it with the mix and cannot check it.</label>
    {running ? <div role="status"><Progress label={job?.stage ?? 'Working'} done={job?.done} total={job?.total} />
      <button type="button" onClick={() => void act(() => request('/audio-production/mixes/cancel', {}))}>Cancel</button></div>
      : <button type="button" className="primary" disabled={busy || !voice || !music || !agreed || statement.trim().length < 10 || [musicDb, fadeIn, fadeOut, tail].some(v => Number.isNaN(number(v)))}
        onClick={() => void act(async () => { const started = await request<{ jobId: string }>('/audio-production/mixes', { voiceId: voice, musicId: music, musicDb: number(musicDb), fadeIn: number(fadeIn), fadeOut: number(fadeOut), tail: number(tail), duck, rights: { confirmed: true, statement } }); setJobId(started.jobId); })}>Make the mix</button>}
    {!running && job?.state === 'completed' && <p role="status" className="audio-note">Done. The mix is in Recordings and videos, with a player and its measured level.</p>}
    {!running && job?.state === 'failed' && <p role="alert" className="audio-error">{job.detail}</p>}
    {!running && job?.state === 'cancelled' && <p role="status" className="muted">The mix was cancelled.</p>}
  </div>;
}
