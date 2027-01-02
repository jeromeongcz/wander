import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { request, uploadLibraryFile } from './api.ts';
import { Progress } from './progress.tsx';
import type { Job } from '../shared/model.ts';
import type { LibraryEntry } from './audio-library.tsx';
import { AudioFold } from './audio-fold.tsx';

type Brief = { id: string; name: string; kind: string; status: string; detail: string | null; duration: number; jobId: string | null };
type Clone = { id: string; step: 'upload' | 'sample' | 'test' | 'approve'; profileId: string | null; name: string; improving: boolean;
  recording: Brief | null; audio: Brief | null; versionId: string | null; engine?: string; modelId?: string|null; sample: Brief | null; clips: { id: string; text: string }[] };
type Version = { id: string; version: number; state: string; revokedAt: number | null; sourceAssetIds: string[] };
type Profile = { id: string; name: string; language: string; state: 'draft' | 'approved' | 'archived'; versions: Version[] };
type Engine = { id: string; state: 'ready' | 'setup' | 'unsupported' };
type Limits = { audioMaxBytes: number; videoMaxBytes: number };

const STEPS = [['upload', 'Upload'], ['sample', 'Sample'], ['test', 'Test voice'], ['approve', 'Approve voice']] as const;
const WAITING = { upload: 'add a recording', sample: 'choose a sample', test: 'test the voice', approve: 'listen and approve' };
const STATEMENT = 'I confirm this is my own voice, or I have the speaker’s permission to copy it.';
const kinds: Record<string, string> = { wav: 'audio/wav', mp3: 'audio/mpeg', m4a: 'audio/mp4', flac: 'audio/flac', ogg: 'audio/ogg', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
const file = (id: string) => '/api/audio-production/library/' + id + '/file';
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const message = (e: unknown) => e instanceof Error ? e.message : 'That did not work.';

type Common = { jobs: Job[]; entries: LibraryEntry[]; busy: boolean; act: (work: () => Promise<unknown>) => Promise<void> };

function UploadStep({ clone, jobs, entries, busy, act }: Common & { clone: Clone }) {
  const [sending, setSending] = useState<{ name: string; done: number; total: number } | null>(null);
  const xhr = useRef<XMLHttpRequest | null>(null);
  const pick = (chosen: File | undefined) => {
    if (!chosen) return;
    void act(async () => {
      const mime = kinds[chosen.name.split('.').pop()?.toLowerCase() ?? ''] ?? chosen.type;
      if (!/^(audio|video)\//.test(mime)) throw new Error('Choose an audio file (WAV, MP3, M4A, FLAC, OGG) or a video file (MP4, MOV, WebM).');
      const limits = await request<Limits>('/audio-production/limits');
      setSending({ name: chosen.name, done: 0, total: chosen.size });
      try {
        const saved = await uploadLibraryFile(chosen, mime, Math.max(limits.audioMaxBytes, limits.videoMaxBytes), (done, total) => setSending({ name: chosen.name, done, total }), x => { xhr.current = x; }) as { id: string };
        await request(`/audio-production/clones/${clone.id}`, { recordingId: saved.id }, 'PUT');
      } finally { setSending(null); xhr.current = null; }
    });
  };
  const r = clone.recording, job = r?.jobId ? jobs.find(j => j.id === r.jobId) : undefined;
  const existing = entries.filter(e => e.status === 'ready' && ['original', 'extracted'].includes(e.role) && e.kind === 'audio');
  return <div className="clone-step">
    <h3>Add a recording of the voice</h3>
    <p className="muted">One person talking, without music, for 15 seconds or more. Audio or video both work. The file stays on this computer and is never changed.</p>
    {r?.status === 'extracting' ? <div role="status"><Progress label={`Taking the audio out of “${r.name}”`} done={job?.done} total={job?.total} />
      <button type="button" onClick={() => void act(() => request(`/audio-production/library/${r.id}/cancel`, {}))}>Cancel</button></div>
    : sending ? <div role="status"><Progress label={`Uploading “${sending.name}”`} done={sending.done} total={sending.total} />
      <button type="button" onClick={() => xhr.current?.abort()}>Cancel upload</button></div>
    : <>
      {r?.status === 'failed' && <p className="audio-error" role="alert">{r.detail ?? 'That file could not be read.'} Choose another one.</p>}
      <label className="file-button">Choose a recording or video
        <input type="file" aria-label="Recording or video of the voice" disabled={busy} accept="audio/*,video/*,.wav,.mp3,.m4a,.flac,.ogg,.mp4,.mov,.webm" onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
      {existing.length > 0 && <label className="clone-field">Or use one you already added
        <select value="" disabled={busy} onChange={e => { const id = e.target.value; if (id) void act(() => request(`/audio-production/clones/${clone.id}`, { recordingId: id }, 'PUT')); }}>
          <option value="">Choose a recording</option>{existing.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>}
    </>}
  </div>;
}

function SampleStep({ clone, jobs, entries, busy, act }: Common & { clone: Clone }) {
  const audio = entries.find(e => e.id === clone.audio?.id), analysis = audio?.analysis;
  const candidates = analysis?.status === 'ready' ? analysis.result?.candidates ?? [] : [];
  const [choice, setChoice] = useState<number | 'own' | null>(null);
  const [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [name, setName] = useState(clone.name);
  const [agreed, setAgreed] = useState(false);
  const [backend, setBackend] = useState('zonos3-mini');
  const [voxReady, setVoxReady] = useState(false);
  const [zonosSupported, setZonosSupported] = useState(true);
  useEffect(() => { void request<Engine[]>('/audio-production/engines').then(es => {
    setVoxReady(es.some(e => e.id === 'voxcpm2' && e.state === 'ready'));
    const supported = es.some(e => e.id === 'zonos3' && e.state !== 'unsupported');
    setZonosSupported(supported);
    if (!supported) setBackend('');
  }, () => {}); }, []);
  const [modelId, setModelId] = useState('');
  const [transcript, setTranscript] = useState('');
  const [models, setModels] = useState<{repo_id:string;name?:string;installed?:boolean;revision?:string;engines?:string[];supported?:boolean;incomplete?:boolean}[]>([]);
  useEffect(() => { void request<{externalDiscovery?:{catalog?:{models?:typeof models}}}>('/audio-production/catalog').then(r => setModels((r.externalDiscovery?.catalog?.models ?? []).filter(m => m.installed && m.supported !== false && !m.incomplete)), () => {}); }, []);
  const picked = choice ?? (candidates.length ? 0 : 'own');
  const window_ = picked === 'own' ? (from && to ? { start: Number(from), end: Number(to) } : null) : candidates[picked] ?? null;
  const job = analysis?.jobId ? jobs.find(j => j.id === analysis.jobId) : undefined;
  const selectedModel = models.find(m => m.repo_id === modelId);
  const save = () => window_ && void act(() => request(`/audio-production/clones/${clone.id}/sample`, { start: window_.start, end: window_.end, name, engine: backend, modelId: backend === 'voicestudio' ? modelId : undefined, modelVersion: selectedModel?.revision, modelEngine: selectedModel?.engines?.[0], transcript: backend === 'voicestudio' ? transcript : undefined, language: 'en', consent: { confirmed: agreed, statement: STATEMENT } }));
  return <form className="clone-step" onSubmit={e => { e.preventDefault(); save(); }}>
    <h3>Choose the part to copy</h3>
    <p className="muted">From “{clone.recording?.name}”. Listen, and pick a part where only this person is talking.</p>
    {clone.audio && <audio controls preload="none" src={file(clone.audio.id)} aria-label="The whole recording" />}
    {analysis?.status === 'running' && <div role="status"><Progress label="Looking for good parts" done={job?.done} total={job?.total} /></div>}
    <fieldset className="clone-parts"><legend className="visually-hidden">Part of the recording</legend>
      {candidates.map((c, i) => <div key={c.start} className="clone-part" data-chosen={picked === i}>
        <label><input type="radio" name="clone-part" checked={picked === i} onChange={() => setChoice(i)} />
          <span><strong>{i === 0 ? 'Best part' : `Part ${i + 1}`}</strong> <span className="muted">{clock(c.start)} to {clock(c.end)}, {c.seconds} s</span></span></label>
        {clone.audio && <audio controls preload="none" src={`${file(clone.audio.id)}#t=${c.start},${c.end}`} aria-label={`Play part ${i + 1}`} />}
      </div>)}
      <div className="clone-part" data-chosen={picked === 'own'}>
        <label><input type="radio" name="clone-part" checked={picked === 'own'} onChange={() => setChoice('own')} /><span><strong>Choose the part myself</strong></span></label>
        {picked === 'own' && <div className="clone-times">
          <label className="clone-field">Start, seconds<input inputMode="decimal" value={from} onChange={e => setFrom(e.target.value)} /></label>
          <label className="clone-field">End, seconds<input inputMode="decimal" value={to} onChange={e => setTo(e.target.value)} /></label>
          <p className="muted">Between 3 and 60 seconds. This recording is {clock(clone.audio?.duration ?? 0)} long.</p></div>}
      </div>
    </fieldset>
    {!clone.profileId && <label className="clone-field">Name of this voice<input value={name} maxLength={80} placeholder="For example, Jerome" onChange={e => setName(e.target.value)} /></label>}
    <label className="clone-field">Voice engine and model<select value={backend==='voicestudio' ? 'voicestudio:'+modelId : backend} onChange={e => { const value=e.target.value; if(value===''||value==='zonos3-mini'||value==='voxcpm2')setBackend(value); else {setBackend('voicestudio');setModelId(value.slice('voicestudio:'.length));} }}>
      <option value="">Choose an engine</option><option value="zonos3-mini" disabled={!zonosSupported}>ZONOS3-Mini {zonosSupported ? "(this computer)" : "(Apple Silicon only)"}</option><option value="voxcpm2" disabled={!voxReady}>VoxCPM2 CPU {voxReady ? "(this computer)" : "(install in Production settings)"}</option>{models.flatMap(m => (m.engines ?? []).map(engine => <option key={m.repo_id+engine} value={'voicestudio:'+m.repo_id}>{m.name ?? m.repo_id} · {engine}</option>))}</select></label>
    {backend === 'voicestudio' && <label className="clone-field">Reference transcript<textarea value={transcript} maxLength={10000} rows={3} onChange={e => setTranscript(e.target.value)} placeholder="Type the words spoken in the selected sample." /></label>}
    <label className="clone-consent"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
      <span>{STATEMENT}<small className="muted">WanderHub saves this with the time. It cannot check who is speaking.</small></span></label>
    <div className="clone-actions"><button type="submit" className="primary" disabled={busy || !backend || !agreed || !window_ || (!clone.profileId && !name.trim()) || (backend === 'voicestudio' && (!selectedModel || !transcript.trim()))}>{busy ? 'Saving…' : 'Continue'}</button></div>
  </form>;
}

function ListenStep({ clone, jobs, busy, act, engine, onSetup, onApproved }: Common & { clone: Clone; engine: Engine | null; onSetup: () => void; onApproved: () => void }) {
  const [jobId, setJobId] = useState('');
  const job = jobs.find(j => j.id === jobId) ?? jobs.find(j => j.scene_id === null && j.state === 'running' && (j as { name?: string }).name === 'Testing voice');
  const running = job?.state === 'running';
  const speak = () => void act(async () => { const started = await request<{ jobId: string }>(`/audio-production/clones/${clone.id}/test`, {}); setJobId(started.jobId); });
  const another = () => void act(() => request(`/audio-production/clones/${clone.id}/back`, {}));
  const heard = clone.step === 'approve';
  return <div className="clone-step">
    <h3>{heard ? 'Does it sound like the voice?' : 'Hear the voice speak'}</h3>
    {clone.sample && <div className="clone-clip"><span className="muted">Your recording</span><audio controls preload="none" src={file(clone.sample.id)} aria-label="Your recording" /></div>}
    {heard && <ul className="clone-clips">{clone.clips.map(c => <li key={c.id} className="clone-clip">
      <span>“{c.text}”</span><audio controls preload="none" src={file(c.id)} aria-label={`Your clone says: ${c.text}`} /></li>)}</ul>}
    {clone.engine !== 'voicestudio' && engine && engine.state !== 'ready' ? <div className="clone-notice"><p>The voice engine is not set up on this computer yet.</p><button type="button" onClick={onSetup}>Open Setup</button></div>
      : !heard && !running && <p className="muted">WanderHub speaks three short English sentences in this voice. It runs on this computer and can take a minute or two.</p>}
    {running && <div role="status"><Progress label={job.stage || 'Working'} done={job.done} total={job.total} />
      {clone.engine !== 'voicestudio' && <button type="button" onClick={() => void act(() => request('/audio-production/engines/zonos3/cancel', {}))}>Cancel</button>}
      {clone.engine === 'voicestudio' && <p className="muted">VoiceStudio cancellation is not exposed by this generation endpoint. This request is running in the connected service.</p>}</div>}
    {job && !running && job.state !== 'completed' && <p role="alert" className="audio-error">{job.state === 'cancelled' ? 'Cancelled. Nothing was lost.' : job.detail ?? 'The voice could not be spoken. Try again.'}</p>}
    <div className="clone-actions">
      {heard ? <>
        <button type="button" disabled={busy || running || (clone.engine !== 'voicestudio' && engine?.state !== 'ready') || clone.engine === 'voicestudio' && !clone.modelId}>Generate again</button>
        <button type="button" disabled={busy || running} onClick={another}>Try another sample</button>
        <button type="button" className="primary clone-main" disabled={busy || running} onClick={() => void act(async () => { await request(`/audio-production/clones/${clone.id}/approve`, {}); onApproved(); })}>Sounds right</button>
      </> : <>
        <button type="button" disabled={busy || running} onClick={another}>Try another sample</button>
        <button type="button" className="primary clone-main" disabled={busy || running || (clone.engine !== 'voicestudio' && engine?.state !== 'ready') || clone.engine === 'voicestudio' && !clone.modelId} onClick={speak}>Hear my clone</button>
      </>}
    </div>
  </div>;
}

function Wizard({ clone, onClose, onSetup, onApproved, ...common }: Common & { clone: Clone; engine: Engine | null; onClose: () => void; onSetup: () => void; onApproved: () => void }) {
  const [discarding, setDiscarding] = useState(false);
  const at = STEPS.findIndex(s => s[0] === clone.step);
  return <div className="panel clone-wizard" aria-labelledby="clone-title">
    <div className="clone-head"><h2 id="clone-title">{clone.improving ? `Improve ${clone.name}` : clone.name ? `Clone a voice: ${clone.name}` : 'Clone a voice'}</h2>
      <button type="button" onClick={onClose}>Finish later</button></div>
    <ol className="clone-steps" aria-label="Steps">{STEPS.map(([id, label], i) => <li key={id} data-state={i < at ? 'done' : i === at ? 'current' : 'next'} aria-current={i === at ? 'step' : undefined}>
      <span className="clone-dot" aria-hidden="true">{i < at ? '✓' : i + 1}</span><span>{label}</span></li>)}</ol>
    {clone.step === 'upload' && <UploadStep clone={clone} {...common} />}
    {clone.step === 'sample' && <SampleStep clone={clone} {...common} />}
    {(clone.step === 'test' || clone.step === 'approve') && <ListenStep clone={clone} {...common} onSetup={onSetup} onApproved={onApproved} />}
    <div className="clone-discard">{discarding
      ? <><p>{clone.improving ? `Stop improving “${clone.name}”? The voice you already approved is not touched.` : 'Discard this unfinished voice?'} Your recordings stay in the library.</p>
        <div className="clone-actions"><button type="button" className="danger" disabled={common.busy} onClick={() => void common.act(async () => { await request(`/audio-production/clones/${clone.id}`, undefined, 'DELETE'); onClose(); })}>Discard</button>
          <button type="button" onClick={() => setDiscarding(false)}>Keep</button></div></>
      : <button type="button" className="clone-link" onClick={() => setDiscarding(true)}>Discard…</button>}</div>
  </div>;
}

/** Make a voice the narrator of one of the person's videos, without leaving Audio Production. */
function UseInVideo({ versionId, name, onClose }: { versionId: string; name: string; onClose: () => void }) {
  const [projects, setProjects] = useState<{ id: string; title: string }[] | null>(null);
  const [chosen, setChosen] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { void request<{ projects: { id: string; title: string }[] }>('/project-list').then(s => setProjects(s.projects), e => setError(message(e))); }, []);
  const use = async () => {
    setBusy(true); setError(''); setNote('');
    try {
      const base = `/projects/${chosen}/sequences`, title = projects?.find(p => p.id === chosen)?.title ?? 'that video';
      const sheet = await request<{ audio?: { id: string; kind: string }[] }>(base).catch(() => null);
      const line = sheet?.audio?.find(a => a.kind === 'narration');
      if (!line) throw new Error(`“${title}” has no narration yet. Plan its shots first, then choose the voice.`);
      await request(base + '/voice', { sequenceId: line.id, voice: 'clone:' + versionId });
      setNote(`${name} is now the narrator of “${title}”. Open the video’s Audio & Effects to generate the lines.`);
    } catch (e) { setError(message(e)); } finally { setBusy(false); }
  };
  return <div className="clone-use" role="group" aria-label={`Use ${name} in a video`}>
    {projects?.length === 0 ? <p className="muted">You have no videos yet. Create one first.</p>
      : <label className="clone-field">Video<select value={chosen} disabled={!projects || busy} onChange={e => { setChosen(e.target.value); setNote(''); setError(''); }}>
        <option value="">Choose a video</option>{projects?.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
    {error && <p role="alert" className="audio-error">{error}</p>}
    {note && <p role="status" className="audio-note">{note}</p>}
    <div className="clone-actions"><button type="button" className="primary" disabled={!chosen || busy || !!note} onClick={() => void use()}>Make it the narrator</button>
      <button type="button" onClick={onClose}>Close</button></div>
  </div>;
}

/** My Voices: the voices that are ready, the ones still being made, and the guided way to make one. Everything else about a voice is under Voice Details. */
export function MyVoices({ jobs, files, start = 0, onStarted, onChange, onSetup, onNarrate, onDetails, folded = false }: { folded?: boolean; jobs: Job[]; files: number; /** Above zero: open the guided flow for a new voice, once. */ start?: number; onStarted?: () => void; onChange: () => void; onSetup: () => void; onNarrate?: (versionId: string) => void; onDetails: (profileId: string | null) => void }) {
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [clones, setClones] = useState<Clone[]>([]);
  const [entries, setEntries] = useState<LibraryEntry[]>([]);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [engines, setEngines] = useState<Engine[]>([]);
  const [open, setOpen] = useState('');
  const [done, setDone] = useState('');
  const [using, setUsing] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const [p, c, l, e] = await Promise.all([request<Profile[]>('/audio-production/profiles'), request<Clone[]>('/audio-production/clones'), request<LibraryEntry[]>('/audio-production/library'), request<Engine[]>('/audio-production/engines')]);
      setProfiles(p); setClones(c); setEntries(l); setEngines(e); setEngine(e[0] ?? null);
    } catch (e) { setError(message(e)); }
  }, []);
  const signature = useMemo(() => jobs.filter(j => j.scene_id === null).map(j => j.id + j.state + j.stage + j.done).join('|'), [jobs]);
  useEffect(() => { void load(); }, [load, signature, files]);
  const act = async (work: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await work(); } catch (e) { setError(message(e)); }
    finally { await load(); onChange(); setBusy(false); }
  };
  const begin = (profileId?: string) => { setDone(''); void act(async () => {
    const made = await request<Clone>('/audio-production/clones', profileId ? { profileId } : {});
    setClones(list => [made, ...list.filter(c => c.id !== made.id)]); setOpen(made.id);
  }); };
  const asked = useRef(0);
  useEffect(() => {
    if (!start) { asked.current = 0; return; }
    if (asked.current === start) return;
    asked.current = start; onStarted?.(); begin();
  });
  const unsupported = engine?.state === 'unsupported' && !engines.some(e => e.id === 'voxcpm2' && e.state === 'ready');
  const clone = clones.find(c => c.id === open);
  const alert = error && <p role="alert" className="audio-error">{error}</p>;
  if (clone) return <div className="my-voices">{alert}<Wizard key={clone.id} clone={clone} jobs={jobs} entries={entries} engine={clone.engine === 'voxcpm2' ? engines.find(e => e.id === 'voxcpm2') ?? null : engine} busy={busy} act={act}
    onClose={() => setOpen('')} onSetup={onSetup} onApproved={() => { setDone(clone.profileId ?? ''); setOpen(''); }} /></div>;
  if (!profiles) return <div className="my-voices">{alert || <p role="status">Loading your voices…</p>}</div>;
  const unfinishedFor = (id: string) => clones.find(c => c.profileId === id);
  const unnamed = clones.filter(c => !c.profileId);
  const shown = profiles.filter(p => p.state !== 'archived'), archived = profiles.length - shown.length;
  const fresh = profiles.find(p => p.id === done);
  return <div className="my-voices panel" aria-labelledby="my-voices-title">
    <div className="clone-head"><h2 id="my-voices-title">My Voices</h2>
      <button type="button" className="primary" disabled={busy} onClick={() => begin()}>Clone a voice</button></div>
    {alert}
    {unsupported && <p className="muted">ZONOS3-Mini requires Apple Silicon. Install VoxCPM2 in Production settings to try local CPU cloning on this computer.</p>}
    {fresh?.state === 'approved' && <p role="status" className="audio-note">“{fresh.name}” is ready to use.</p>}
    {shown.length + unnamed.length === 0 && <p className="muted">No voices yet. Clone one from a short recording of someone talking.</p>}
    <ul className="my-voice-list">
      {unnamed.map(c => <li key={c.id} data-state="unfinished">
        <AudioFold folded={folded} className="my-voice-head" name="New voice" pills={<span className="pill">Unfinished: {WAITING[c.step]}</span>}>
        {c.recording && <p className="muted">{c.recording.name}</p>}
        <div className="clone-actions"><button type="button" disabled={busy} onClick={() => setOpen(c.id)}>Continue</button></div></AudioFold></li>)}
      {shown.map(p => {
        const approved = p.versions.find(v => v.state === 'approved'), revoked = p.versions.some(v => v.revokedAt), pending = unfinishedFor(p.id);
        const reference = approved?.sourceAssetIds[0];
        return <li key={p.id} data-state={revoked ? 'revoked' : p.state}>
          <AudioFold folded={folded} className="my-voice-head" name={p.name} pills={
            <span className="pill" data-state={revoked ? 'revoked' : p.state}>{revoked ? 'Permission revoked' : approved ? 'Ready to use' : `Unfinished${pending ? ': ' + WAITING[pending.step] : ''}`}</span>}>
          {approved && <p className="muted my-voice-facts">ZONOS3-Mini · {/^en(-|$)/.test(p.language) ? 'English · Tagalog (experimental)' : p.language} · Version {approved.version}</p>}
          {reference && entries.some(e => e.id === reference) && <audio controls preload="none" src={file(reference)} aria-label={`Hear ${p.name}`} />}
          {approved && pending && <p className="muted">A newer version is unfinished: {WAITING[pending.step]}. This one keeps working.</p>}
          <div className="clone-actions">
            {approved && !revoked && <button type="button" className="primary" aria-expanded={using === p.id} onClick={() => setUsing(using === p.id ? '' : p.id)}>Use in Video Production</button>}
            {approved && !revoked && onNarrate && <button type="button" onClick={() => onNarrate(approved.id)}>Generate narration</button>}
            {!revoked && <button type="button" disabled={busy} onClick={() => begin(p.id)}>{approved && !pending ? 'Improve voice' : 'Continue'}</button>}
            <button type="button" onClick={() => onDetails(p.id)}>Voice Details</button>
          </div>
          {approved && !revoked && using === p.id && <UseInVideo versionId={approved.id} name={p.name} onClose={() => setUsing('')} />}</AudioFold></li>;
      })}
    </ul>
    <div className="my-voices-more"><button type="button" className="clone-link" onClick={() => onDetails(null)}>All voice settings{archived ? ` (${archived} archived)` : ''}</button></div>
  </div>;
}
