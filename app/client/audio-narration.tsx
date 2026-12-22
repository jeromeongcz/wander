import { TextDownload } from './audio-download.tsx';
import { useCallback, useEffect, useState } from 'react';
import { request } from './api.ts';
import { Progress } from './progress.tsx';
import type { Job } from '../shared/model.ts';

type Speaker = { name: string; versionId: string; custom: boolean; voice: { name: string; version: number; approved: boolean } | null; sentences: number };
type Voice = { id: string; label: string; language: string; engine?: string };
type Segment = { id: string; position: number; speaker: string | null; text: string; paragraph: number; clipId: string | null; pendingClipId: string | null; state: 'ready' | 'waiting' | 'empty'; seed: number | null; voiceChanged: boolean };
type Take = { id: string; clipId: string; text: string | null; speaker: string | null; rejected: boolean; restorable: boolean };
type Narration = { id: string; title: string; history: Take[]; versionId: string; language: string; dialogue: boolean; speakers: Speaker[]; text: string; state: 'draft' | 'ready'; finalId: string | null; generating: boolean; queued: number; estimate: { engine: string | null; secondsPerSentence: number; loadSeconds: number }; voice: { name: string; version: number; approved: boolean } | null; segments: Segment[] };
type Profile = { id: string; name: string; language: string; state: string; versions: { id: string; version: number; state: string; engine: string }[] };

const spoken = (seconds: number) => { const m = Math.max(1, Math.round(seconds / 60)); return m < 90 ? `${m} minute${m === 1 ? '' : 's'}` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const file = (id: string) => `/api/audio-production/library/${id}/file`;
const languages = [['en', 'English'], ['tl', 'Tagalog (experimental)']] as const;
const options = languages.map(([code, name]) => <option key={code} value={code}>{name}</option>);

/** One narration: its text, the spoken sentences, and the joined clip. A sentence can be spoken again alone. */
const engineName: Record<string, string> = { voicestudio: 'VoiceStudio', voxcpm2: 'VoxCPM2', 'zonos3-mini': 'ZONOS3-Mini' };
function NarrationCard({ n, voices, jobs, jobId, onJob, onChange, onError }: { n: Narration; voices: Voice[]; jobs: Job[]; jobId: string; onJob: (id: string) => void; onChange: () => void; onError: (m: string) => void }) {
  const [text, setText] = useState(n.text);
  const [busy, setBusy] = useState(false);
  const job = jobId ? jobs.find(j => j.id === jobId) : undefined, running = n.generating || job?.state === 'running';
  const act = async (work: () => Promise<unknown>) => { setBusy(true); onError(''); try { await work(); onChange(); } catch (e) { onError(e instanceof Error ? e.message : 'That did not work.'); } finally { setBusy(false); } };
  const speak = (body: object) => act(async () => { const started = await request<{ jobId?: string; queued?: number }>(`/audio-production/narrations/${n.id}/generate`, body); if (started.jobId) onJob(started.jobId); });
  const missing = n.segments.filter(s => s.state === 'empty').length, waiting = n.segments.filter(s => s.state === 'waiting').length;
  const decide = (what: 'approve' | 'reject' | 'restore', body: object) => act(() => request(`/audio-production/narrations/${n.id}/${what}`, body));
  const changed = text !== n.text;
  const paragraphs = new Set(n.segments.map(s => s.paragraph)).size;

  return <li className="narration" data-state={n.state}>
    <div className="narration-head"><strong>{n.title}</strong><span className="pill" data-state={n.state}>{waiting ? 'Waiting for approval' : n.state === 'ready' ? 'Ready' : 'Not finished'}</span>
      <span className="muted">{n.voice ? `${n.voice.name}, version ${n.voice.version}${n.voice.approved ? '' : ' (no longer approved)'}` : 'voice removed'} · {n.segments.length} sentences, {paragraphs} paragraph{paragraphs === 1 ? '' : 's'}</span></div>
    {n.dialogue && n.speakers.length > 0 && <fieldset className="narration-speakers"><legend>Who speaks, and in which voice</legend>
      {n.speakers.map(sp => <label key={sp.name}>{sp.name} <span className="muted">({sp.sentences} sentence{sp.sentences === 1 ? '' : 's'})</span>
        <select value={sp.versionId} disabled={busy || running} aria-label={`Voice for ${sp.name}`} onChange={e => void act(() => request(`/audio-production/narrations/${n.id}`, { voices: { [sp.name]: e.target.value } }, 'PUT'))}>
          {voices.some(v => v.id === sp.versionId) ? null : <option value={sp.versionId}>{sp.voice ? `${sp.voice.name}, version ${sp.voice.version} (no longer approved)` : 'Voice removed'}</option>}
          {voices.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label>)}
      {n.speakers.length > 1 && new Set(n.speakers.map(sp => sp.versionId)).size === 1 && <p className="muted">All speakers use the same voice. Choose a different voice for each if you want them to sound different.</p>}
    </fieldset>}
    <label className="narration-language">Language<select value={n.language} disabled={busy || running} aria-label={`Language of ${n.title}`} onChange={e => { const language = e.target.value; if (n.segments.every(s => s.state === 'empty') || window.confirm('The sentences will need speaking again in the new language. The audio you have now is kept under Earlier audio. Change the language?')) void act(() => request(`/audio-production/narrations/${n.id}`, { language }, 'PUT')); }}>{options}</select></label>
    <label>Text<textarea rows={5} value={text} maxLength={6000} onChange={e => setText(e.target.value)} disabled={running} aria-label={`Text of ${n.title}`} /></label>
    <div className="inline">
      {changed && <button type="button" disabled={busy || running || !text.trim()} onClick={() => void act(() => request(`/audio-production/narrations/${n.id}`, { text }, 'PUT'))}>Save text</button>}
      {running ? <button type="button" onClick={() => void act(() => request(`/audio-production/narrations/${n.id}/cancel`, {}))}>Cancel</button>
        : (missing > 0 || !waiting) && <button type="button" className={waiting ? '' : 'primary'} disabled={busy || changed || (missing === 0 && n.state === 'ready')} onClick={() => void speak({})}>
          {n.state === 'ready' ? 'Spoken' : missing === n.segments.length ? 'Speak the narration' : `Speak ${missing || 'the'} missing sentence${missing === 1 ? '' : 's'}`}</button>}
      {waiting > 0 && <button type="button" className="primary" disabled={busy || changed} onClick={() => void decide('approve', {})}>{waiting === 1 ? 'Approve the new sentence' : `Approve all ${waiting} sentences`}</button>}
      <button type="button" disabled={busy || running} onClick={() => { if (window.confirm(`Delete “${n.title}” and its audio? The voice and its samples stay.`)) void act(() => request(`/audio-production/narrations/${n.id}`, {}, 'DELETE')); }}>Delete</button>
    </div>
    {!running && missing > 0 && <p className="muted" data-testid="narration-estimate">About {spoken(missing * n.estimate.secondsPerSentence + n.estimate.loadSeconds)} to speak {missing === 1 ? 'this sentence' : `these ${missing} sentences`} on this computer ({engineName[n.estimate.engine ?? ''] ?? 'this voice engine'}).</p>}
    {!running && waiting > 0 && <p className="audio-note">Listen below before you approve. {n.finalId ? 'The narration keeps playing as it is until you do.' : 'The whole narration is put together once every sentence is approved.'}</p>}
    {n.queued > 0 && <p role="status" className="muted">{n.queued} sentence{n.queued === 1 ? '' : 's'} waiting in line. {running ? 'They start when this one ends.' : 'Starting now.'}</p>}
    {running && <div role="status"><Progress label={job?.stage ?? 'Working'} done={job?.done} total={job?.total} /></div>}
    {!running && job?.state === 'failed' && <p role="alert" className="audio-error">{job.detail ?? 'The narration failed.'} The sentences that finished were kept.</p>}
    {!running && job?.state === 'cancelled' && <p role="status" className="muted">Cancelled. The sentences that finished were kept.</p>}
    {n.finalId && <div className="narration-final"><h4>Whole narration</h4><audio controls preload="none" src={file(n.finalId)} aria-label={`Play ${n.title}`} />
      <a className="download-link" href={file(n.finalId)} download={`${n.title}.wav`}>Download WAV</a></div>}
    <div className="narration-script-download"><TextDownload filename={`${n.title.replace(/[^\w.-]+/g, '-')}-script.txt`} text={n.text} label="Download script" /></div>
    <details className="narration-sentences"><summary>Sentences ({n.segments.filter(s => s.clipId).length} of {n.segments.length} approved{waiting ? `, ${waiting} waiting` : ''})</summary>
      <ol className="narration-segments sentence-cards">{n.segments.map(s => <li key={s.id} data-state={s.state}>
        <span className="sentence-status" data-state={s.state}>{s.pendingClipId ? 'Waiting for you' : s.clipId ? 'Approved' : 'Not spoken yet'}</span>
        <span className="sentence-text">{s.speaker && <strong>{s.speaker}: </strong>}{s.text}</span>
        {s.clipId && <div className="narration-take"><span className="muted">{s.pendingClipId ? 'Approved now' : 'Approved'}{s.voiceChanged ? ', in the earlier voice' : ''}</span><audio controls preload="none" src={file(s.clipId)} aria-label={`Play sentence ${s.position + 1}`} /></div>}
        {s.pendingClipId ? <div className="narration-take" data-waiting><span className="muted">New, waiting for you</span><audio controls preload="none" src={file(s.pendingClipId)} aria-label={`Play new sentence ${s.position + 1}`} />
          <div className="inline"><button type="button" className="primary" disabled={busy} onClick={() => void decide('approve', { segmentIds: [s.id] })}>Approve</button><button type="button" disabled={busy} onClick={() => void decide('reject', { segmentIds: [s.id] })}>Reject</button></div></div>
          : null}
        <button type="button" className={s.clipId || s.pendingClipId ? '' : 'primary'} disabled={busy || changed} onClick={() => void speak({ segmentIds: [s.id], seed: Math.floor(Math.random() * 1_000_000) })}>{s.clipId || s.pendingClipId ? 'Narrate again' : 'Narrate this'}</button>
      </li>)}</ol></details>
    {n.history.length > 0 && <details className="narration-history"><summary>Earlier audio ({n.history.length})</summary>
      <ul className="narration-segments">{n.history.map(h => <li key={h.id}>
        <span>{h.text ? <>{h.speaker && <strong>{h.speaker}: </strong>}{h.text}</> : 'The whole narration, as it was'}{h.rejected && <span className="pill">Rejected</span>}</span>
        <audio controls preload="none" src={file(h.clipId)} aria-label={h.text ? `Play earlier audio: ${h.text}` : 'Play the earlier narration'} />
        {h.restorable ? <button type="button" disabled={busy || running || changed} onClick={() => void decide('restore', { takeId: h.id })}>Restore</button> : h.text && <span className="muted">These words are not in the script now.</span>}
      </li>)}</ul></details>}
  </li>;
}

/** Narration Studio: write or paste a script, choose an approved voice, and speak it. Everything stays on this computer. */
export function NarrationStudio({ jobs, onChange, voices: approvedVoices = 0, preselect = null }: { jobs: Job[]; onChange: () => void; voices?: number; preselect?: { versionId: string } | null }) {
  const [items, setItems] = useState<Narration[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [versionId, setVersionId] = useState('');
  const [engine, setEngine] = useState('');
  useEffect(() => { if (preselect) setVersionId(preselect.versionId); }, [preselect]);
  const [text, setText] = useState('');
  const [dialogue, setDialogue] = useState(false);
  const [language, setLanguage] = useState('en');
  const [jobIds, setJobIds] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try { const [n, p] = await Promise.all([request<Narration[]>('/audio-production/narrations'), request<Profile[]>('/audio-production/profiles')]); setItems(n); setProfiles(p); }
    catch (e) { setError(e instanceof Error ? e.message : 'The narrations could not load.'); }
  }, []);
  const signature = jobs.filter(j => j.scene_id === null).map(j => j.id + j.state + j.stage).join('|');
  useEffect(() => { void load(); }, [load, signature, approvedVoices]);

  const voices = profiles.flatMap(p => p.state === 'archived' ? [] : p.versions.filter(v => v.state === 'approved').map(v => ({ id: v.id, label: `${p.name}, ${engineName[v.engine] ?? v.engine}, version ${v.version}`, language: p.language, engine: v.engine })));
  // The engine is part of the voice, so choosing one narrows the voices to those made with it.
  const shown = engine ? voices.filter(v => v.engine === engine) : voices;
  const chosen = shown.some(v => v.id === versionId) ? versionId : shown[0]?.id || '';
  // A Tagalog voice narrates in Tagalog unless the language is changed afterwards; the narration would otherwise be read as English.
  const chosenLanguage = voices.find(v => v.id === chosen)?.language;
  useEffect(() => { if (chosenLanguage === 'tl' || chosenLanguage === 'en') setLanguage(chosenLanguage); }, [chosen, chosenLanguage]);
  const refresh = () => { void load(); onChange(); };

  return <div className="panel audio-narration" aria-labelledby="audio-narration-title">
    <h2 id="audio-narration-title">Narration Studio</h2>
    <p className="muted">Write a script, pick an approved voice, and WanderHub speaks it one sentence at a time, then joins the sentences into one clip. A sentence you do not like can be spoken again alone. English is the checked language; Tagalog is experimental.</p>
    {error && <p role="alert" className="audio-error">{error}</p>}
    {voices.length === 0 ? <p className="muted">Approve a voice first, in the Voices tab.</p> :
      <form className="narration-new" onSubmit={e => { e.preventDefault(); setBusy(true); setError('');
        void request('/audio-production/narrations', { title, versionId: chosen, text, dialogue, language }).then(() => { setTitle(''); setText(''); setDialogue(false); refresh(); }, e2 => setError(e2 instanceof Error ? e2.message : 'That did not work.')).finally(() => setBusy(false)); }}>
        <div className="inline">
          <label>Title<input value={title} maxLength={120} onChange={e => setTitle(e.target.value)} required /></label>
          <label>Engine<select aria-label="Engine" value={engine} onChange={e => setEngine(e.target.value)}><option value="">Any engine</option>{[...new Set(voices.map(v => v.engine ?? ''))].filter(Boolean).map(id => <option key={id} value={id}>{engineName[id] ?? id}</option>)}</select></label>
          <label>Voice<select value={chosen} onChange={e => setVersionId(e.target.value)}>{shown.map(v => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
          <label>Language<select value={language} onChange={e => setLanguage(e.target.value)}>{options}</select></label>
        </div>
        {language === 'tl' && <p className="muted">Tagalog is experimental. Listen before you use it: words and accent can come out wrong, and Taglish and Cebuano are not supported.</p>}
        <label className="narration-check"><input type="checkbox" checked={dialogue} onChange={e => setDialogue(e.target.checked)} />This script has several speakers. Start each line with the speaker’s name and a colon, for example “Anna: Who is there?”. Up to 6 speakers; you choose a voice for each after creating it.</label>
        <label>Narration text<textarea rows={5} value={text} maxLength={6000} onChange={e => setText(e.target.value)} placeholder={dialogue ? 'Narrator: The door opened.\nAnna: Who is there?\nBen: Only me.' : 'Paste or write the script. A blank line starts a new paragraph.'} required /></label>
        <button type="submit" className="primary" disabled={busy || !title.trim() || !text.trim()}>Create narration</button>
      </form>}
    {items.length === 0 ? <p className="muted">No narrations yet.</p> :
      <ul className="narration-list">{items.map(n => <NarrationCard key={n.id} n={n} voices={voices} jobs={jobs} jobId={jobIds[n.id] ?? ''} onJob={id => setJobIds(j => ({ ...j, [n.id]: id }))} onChange={refresh} onError={setError} />)}</ul>}
  </div>;
}
