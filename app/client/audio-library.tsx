import { DownloadLink } from './audio-download.tsx';
import { Music, Scissors } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { request, uploadLibraryFile } from './api.ts';
import { Progress } from './progress.tsx';
import { LibraryItemTools } from './audio-library-tools.tsx';
import { AudioLabels, TagPills, TypeTabs } from './audio-labels.tsx';
import { TrimAudio } from './audio-trim.tsx';
import { SongMoods, type SongTag } from './song-mood.tsx';
import { AnalysisPanel, type Analysis } from './audio-analysis.tsx';
import type { AudioType } from '../shared/audio-labels.ts';
import type { Job } from '../shared/model.ts';

export type LibraryEntry = { category: AudioType; tags: string[]; credits?: { text: string; required: boolean }[]; id: string; kind: 'audio' | 'video'; name: string; mime: string; bytes: number; duration: number; sampleRate: number | null; channels: number | null;
  width: number | null; height: number | null; status: 'ready' | 'extracting' | 'failed'; detail: string | null; sourceId: string | null; derivedId: string | null; jobId: string | null; created: number; role: 'original' | 'extracted' | 'sample' | 'generated' | 'enhanced' | 'mix' | 'trimmed'; mix: { voiceId: string; musicId: string; settings: { musicDb: number; duck: boolean; fadeIn: number; fadeOut: number; tail: number }; steps: string[]; rights: { statement: string; confirmedAt: number }; loudness: { lufs: number | null; truePeak: number | null }; created: number } | null; note: string | null; synthetic: boolean; usedIn: { projects: number; narrations: string[] }; enhancement: { sourceId: string; preset: string; steps: string[]; created: number; before: { lufs: number | null; truePeak: number | null }; after: { lufs: number | null; truePeak: number | null } } | null; generation: { engine: string; engineVersion: string | null; text: string; language: string; seed: number | null; referenceId: string; created: number; versionId: string | null; batchId: string | null; review: { naturalness: number; similarity: number; note: string | null; reviewedAt: number } | null } | null; window: { start: number; end: number } | null;
  samples: { id: string; start: number; end: number }[]; analysis: { status: 'running' | 'ready' | 'failed'; detail: string | null; jobId: string | null; result: Analysis | null } | null };
type Limits = { audioMaxBytes: number; videoMaxBytes: number; maxDurationSeconds: number };

const MB = 1024 * 1024;
const kinds: Record<string, string> = { wav: 'audio/wav', mp3: 'audio/mpeg', m4a: 'audio/mp4', flac: 'audio/flac', ogg: 'audio/ogg', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
const mimeOf = (file: File) => kinds[file.name.split('.').pop()?.toLowerCase() ?? ''] ?? file.type;
const size = (bytes: number) => bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${Math.max(0.1, Math.round(bytes / MB * 10) / 10)} MB`;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;

/** The audio library: add a recording or a video, watch it arrive, and keep or remove it. Files stay on this computer and are never changed. */
export function AudioLibrary({ jobs, onChange, initialShow='all', adding, onTaken, onSending }: { jobs: Job[]; onChange: () => void; initialShow?:'all'|'recordings'|'ai'|'enhanced'; /** A file chosen with Add audio at the top of the page. */ adding: File | null; onTaken: () => void; onSending: (sending: boolean) => void }) {
  const [entries, setEntries] = useState<LibraryEntry[]>([]);
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<'all' | 'recordings' | 'ai' | 'enhanced'>(initialShow);
  const [type, setType] = useState<AudioType | ''>('');
  const [limits, setLimits] = useState<Limits | null>(null);
  const [draft, setDraft] = useState({ audio: '', video: '', minutes: '' });
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState<{ name: string; done: number; total: number } | null>(null);
  const [confirming, setConfirming] = useState('');
  const [trimming, setTrimming] = useState('');
  const xhr = useRef<XMLHttpRequest | null>(null);
  const taken = useRef<File | null>(null);

  const load = useCallback(async () => {
    try {
      const [list, l] = await Promise.all([request<LibraryEntry[]>('/audio-production/library'), request<Limits>('/audio-production/limits')]);
      setEntries(list); setLimits(l);
      setDraft(d => d.audio ? d : { audio: String(Math.round(l.audioMaxBytes / MB)), video: String(Math.round(l.videoMaxBytes / MB)), minutes: String(Math.round(l.maxDurationSeconds / 60)) });
    } catch (e) { setError(e instanceof Error ? e.message : 'The library could not load.'); }
  }, []);
  // Reload when a global job changes, so extraction progress and finished files appear without a refresh.
  const signature = useMemo(() => jobs.filter(j => j.scene_id === null).map(j => j.id + j.state + j.stage + j.done).join('|'), [jobs]);
  useEffect(() => { void load(); }, [load, signature]);

  const pick = async (file: File | undefined) => {
    if (!file || !limits) return;
    setError(''); setNote('');
    const mime = mimeOf(file), video = mime.startsWith('video/');
    if (!/^(audio|video)\//.test(mime)) { setError('Choose an audio file (WAV, MP3, M4A, FLAC, OGG) or a video file (MP4, MOV, WebM).'); return; }
    const cap = video ? limits.videoMaxBytes : limits.audioMaxBytes;
    if (file.size > cap) { setError(`This ${video ? 'video' : 'recording'} is ${size(file.size)}. The limit is ${size(cap)}. You can raise it under Upload limits.`); return; }
    setSending({ name: file.name, done: 0, total: file.size }); onSending(true);
    try {
      await uploadLibraryFile(file, mime, Math.max(limits.audioMaxBytes, limits.videoMaxBytes), (done, total) => setSending({ name: file.name, done, total }), x => { xhr.current = x; });
      setNote(video ? `“${file.name}” was added. Its audio is being extracted as a separate file.` : `“${file.name}” was added.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'The upload did not finish.'); }
    finally { setSending(null); onSending(false); xhr.current = null; await load(); onChange(); }
  };
  useEffect(() => { if (!adding || !limits || taken.current === adding) return; taken.current = adding; onTaken(); void pick(adding); }, [adding, limits]);
  const saveLimits = async () => {
    setError(''); setNote('');
    try {
      const next = await request<Limits>('/audio-production/limits', { audioMaxBytes: Math.round(Number(draft.audio) * MB), videoMaxBytes: Math.round(Number(draft.video) * MB), maxDurationSeconds: Math.round(Number(draft.minutes) * 60) }, 'PUT');
      setLimits(next); setNote('The upload limits were saved.');
    } catch (e) { setError(e instanceof Error ? e.message : 'The limits could not be saved.'); }
  };
  const [tags, setTags] = useState<SongTag[]>([]);
  const loadTags = useCallback(async () => setTags(await request<SongTag[]>('/music-tags')), []);
  useEffect(() => { void loadTags().catch(() => {}); }, [loadTags]);
  const remove = async (id: string) => {
    setError(''); setConfirming('');
    try { await request('/audio-production/library/' + id, undefined, 'DELETE'); await load(); onChange(); } catch (e) { setError(e instanceof Error ? e.message : 'The file could not be removed.'); }
  };
  const cancel = async (id: string) => { try { await request('/audio-production/library/' + id + '/cancel', {}); } catch (e) { setError(e instanceof Error ? e.message : 'Nothing to cancel.'); } };

  const matches = (e: LibraryEntry) => (show === 'all' || (show === 'recordings' ? ['original', 'extracted'].includes(e.role) || e.role === 'trimmed' && !e.synthetic : show === 'ai' ? e.synthetic : ['enhanced', 'mix'].includes(e.role)))
    && (!type || e.kind === 'audio' && e.category === type)
    && (!search.trim() || `${e.name} ${e.note ?? ''} ${e.tags.join(' ')}`.toLowerCase().includes(search.trim().toLowerCase()));
  const shown = entries.filter(e => e.role !== 'sample' && matches(e));
  const sourceName = (id: string | null) => entries.find(e => e.id === id)?.name;
  return <div className="panel audio-library" aria-labelledby="audio-library-title">
    <h2 id="audio-library-title">{initialShow==='ai'?'Generated audio':'Recordings and videos'}</h2>
    <p className="muted">Use Add audio at the top for your own recordings, music or videos. They are kept untouched on this computer. A video also gets its audio extracted as a separate file.{limits && ` Up to ${size(limits.audioMaxBytes)} for audio, ${size(limits.videoMaxBytes)} for video, ${Math.round(limits.maxDurationSeconds / 60)} minutes long.`}</p>
    {sending && <div className="audio-sending" role="status"><Progress label={`Uploading “${sending.name}”`} done={sending.done} total={sending.total} />
      <button type="button" onClick={() => xhr.current?.abort()}>Cancel upload</button></div>}
    {error && <p role="alert" className="audio-error">{error}</p>}
    {note && <p role="status" className="audio-note">{note}</p>}
    {entries.filter(e => e.role !== 'sample').length > 1 && <div className="library-filter inline">
      <label>Find<input type="search" value={search} placeholder="Name, note or tag" onChange={ev => setSearch(ev.target.value)} /></label>
      <label>Show<select value={show} onChange={ev => setShow(ev.target.value as typeof show)}><option value="all">Everything</option><option value="recordings">My recordings and videos</option><option value="ai">AI-generated</option><option value="enhanced">Enhanced copies and mixes</option></select></label>
    </div>}
    {initialShow !== 'ai' && entries.some(e => e.role !== 'sample' && e.kind === 'audio') && <TypeTabs open={type} all sounds={entries.filter(e => e.role !== 'sample' && e.kind === 'audio')} onOpen={setType} />}
    {shown.length === 0 && entries.some(e => e.role !== 'sample') && <p className="muted">Nothing matches. Clear the search, or choose Everything and the All tab.</p>}
    {entries.filter(e => e.role !== 'sample').length === 0 ? <p className="muted">{initialShow==='ai'?'No generated audio yet. Generated narration, dialogue and voice test clips appear here after production.':'No recordings yet.'}</p> : <ul className="audio-entries">{shown.map(e => {
      const job = e.jobId ? jobs.find(j => j.id === e.jobId) : undefined;
      return <li key={e.id} data-status={e.status}>
        <details className="audio-entry"><summary className="audio-entry-head"><i className="audio-group-icon" aria-hidden="true"><Music size={17} /></i><strong>{e.name}</strong>
          <span className="muted">{e.status === 'extracting' ? 'Extracting…' : e.status === 'failed' ? 'Failed' : clock(e.duration)}</span></summary>
        <div className="audio-entry-facts"><span className="pill">{e.kind === 'video' ? 'Video' : e.role === 'extracted' ? 'Extracted audio' : e.role === 'generated' ? 'Generated by AI' : e.role === 'enhanced' ? (e.synthetic ? 'Enhanced copy, AI voice' : 'Enhanced copy') : e.role === 'mix' ? (e.synthetic ? 'Mix, AI voice' : 'Mix') : e.role === 'trimmed' ? (e.synthetic ? 'Trimmed copy, AI voice' : 'Trimmed copy') : 'Audio'}</span>
          <span className="pill">{clock(e.duration)}</span><span className="pill">{size(e.bytes)}</span>
          {e.status === 'failed' && <span className="pill" data-state="setup">Failed</span>}{e.kind === 'audio' && <TagPills tags={e.tags} />}</div>
        {e.sourceId && e.role === 'trimmed' && <p className="muted">Trimmed from “{sourceName(e.sourceId) ?? 'another file'}”, which is unchanged.</p>}
        {e.sourceId && e.role === 'extracted' && <p className="muted">Extracted from “{sourceName(e.sourceId) ?? 'a video'}”. The original video is unchanged.</p>}
        {e.generation && <p className="muted">Made by {e.generation.engine} from “{sourceName(e.sourceId) ?? 'a deleted sample'}” on {new Date(e.generation.created).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}. This is synthetic speech, not a recording. Text: “{e.generation.text}”.</p>}
        {e.status === 'extracting' && <div role="status">{job?.state === 'running' ? <Progress label="Extracting audio" done={job.done} total={job.total} /> : <p className="muted">Waiting to extract audio…</p>}
          <button type="button" onClick={() => void cancel(e.id)}>Cancel extraction</button></div>}
        {e.status === 'failed' && e.detail && <p className="audio-error">{e.detail}</p>}
        {e.kind === 'audio' && e.status === 'ready' && <audio controls preload="none" src={'/api/audio-production/library/' + e.id + '/file'} aria-label={`Play ${e.name}`} />}
        {e.kind === 'audio' && e.status === 'ready' && (e.role === 'original' || e.role === 'extracted') && <AnalysisPanel entry={e} jobs={jobs} samples={entries.filter(x => x.role === 'sample' && x.sourceId === e.id).sort((a, b) => (a.window?.start ?? 0) - (b.window?.start ?? 0))} onChange={() => { void load(); onChange(); }} onError={setError} />}
        {e.kind === 'audio' && e.status === 'ready' && ['audio/mpeg', 'audio/wav'].includes(e.mime) && ['original', 'extracted', 'trimmed'].includes(e.role) && <SongMoods assetId={e.id} name={e.name} tag={tags.find(t => t.assetId === e.id)} onSaved={loadTags} onError={setError} />}
        {e.kind === 'audio' && e.status === 'ready' && <AudioLabels id={e.id} name={e.name} category={e.category} tags={e.tags} known={entries.flatMap(x => x.tags)} onSaved={load} />}
        <LibraryItemTools entry={e} jobs={jobs} copies={entries.filter(x => x.role === 'enhanced' && x.enhancement?.sourceId === e.id)} onChange={() => { void load(); onChange(); }} onError={setError} />
        {confirming === e.id && e.kind === 'video' && <p className="muted" role="status">Only the video is deleted. The audio extracted from it stays in your library.</p>}
        <div className="audio-entry-actions">{e.kind === 'audio' && e.status === 'ready' && <button type="button" aria-label={'Trim ' + e.name} onClick={() => { setNote(''); setTrimming(e.id); }}><Scissors size={15} aria-hidden="true" /> Trim</button>}{e.status === 'ready' && <DownloadLink id={e.id} name={e.name} />}{confirming === e.id
          ? <><button type="button" className="danger" onClick={() => void remove(e.id)}>Confirm delete</button><button type="button" onClick={() => setConfirming('')}>Keep</button></>
          : <button type="button" disabled={e.status === 'extracting'} onClick={() => setConfirming(e.id)}>Delete</button>}</div>
        </details>
      </li>;
    })}</ul>}
    {entries.filter(e => e.id === trimming).map(e => <TrimAudio key={e.id} entry={e} onClose={() => setTrimming('')} onSaved={name => { setTrimming(''); setNote(`“${name}” was added.`); void load(); onChange(); }} />)}
    <details className="audio-limits"><summary>Upload limits</summary>
      <p className="muted">Larger files need more free disk space. WanderHub checks the space before it accepts a file.</p>
      <div className="inline">
        <label>Audio, MB<input inputMode="numeric" value={draft.audio} onChange={e => setDraft({ ...draft, audio: e.target.value })} /></label>
        <label>Video, MB<input inputMode="numeric" value={draft.video} onChange={e => setDraft({ ...draft, video: e.target.value })} /></label>
        <label>Longest, minutes<input inputMode="numeric" value={draft.minutes} onChange={e => setDraft({ ...draft, minutes: e.target.value })} /></label>
        <button type="button" onClick={() => void saveLimits()}>Save limits</button></div>
    </details>
  </div>;
}
