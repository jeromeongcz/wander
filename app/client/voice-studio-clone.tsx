import { useEffect, useRef, useState } from 'react';
import { request, uploadVoiceSample } from './api.ts';
import { Progress } from './progress.tsx';
import './voice-studio-clone.css';

type Draft = { draftId: string; seconds: number; jobId?: string };
type Status = { state: 'listening' | 'ready' | 'failed'; transcript: string; error: string | null; seconds: number };
const MAX = 500 * 1024 * 1024;
const kinds: Record<string, string> = { wav: 'audio/wav', mp3: 'audio/mpeg', m4a: 'audio/mp4', flac: 'audio/flac', ogg: 'audio/ogg', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
const message = (e: unknown) => e instanceof Error ? e.message : 'That did not work.';

/** Voice Cloning: upload a recording or video, check what was heard, confirm permission, and a voice is made. The file itself is never saved. */
export function VoiceStudioClone({ onCreated }: { onCreated: (name: string) => void }) {
  const [sending, setSending] = useState<{ name: string; done: number; total: number } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [name, setName] = useState(''), [language, setLanguage] = useState<'en' | 'tl'>('en'), [transcript, setTranscript] = useState('');
  const [permission, setPermission] = useState(false), [statement, setStatement] = useState('This is my own voice.');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [made, setMade] = useState('');
  const xhr = useRef<XMLHttpRequest | null>(null);

  // While VoiceStudio listens, ask the server how far it got.
  useEffect(() => {
    if (!draft || status?.state === 'ready' || status?.state === 'failed') return;
    let alive = true;
    const look = async () => {
      try { const next = await request<Status>('/audio-production/voice-studio/intake/' + draft.draftId); if (!alive) return;
        setStatus(next); if (next.state === 'ready') setTranscript(next.transcript); }
      catch (e) { if (alive) { setError(message(e)); setDraft(null); setStatus(null); } }
    };
    void look(); const timer = setInterval(look, 1500);
    return () => { alive = false; clearInterval(timer); };
  }, [draft, status?.state]);

  const reset = () => { setDraft(null); setStatus(null); setTranscript(''); setName(''); setPermission(false); setError(''); };
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(''); setMade('');
    const mime = kinds[file.name.split('.').pop()?.toLowerCase() ?? ''] ?? file.type;
    setSending({ name: file.name, done: 0, total: file.size });
    try {
      const started = await uploadVoiceSample(file, mime, MAX, (done, total) => setSending({ name: file.name, done, total }), x => { xhr.current = x; }) as Draft;
      setDraft(started); setStatus({ state: 'listening', transcript: '', error: null, seconds: started.seconds });
      setName(file.name.replace(/\.[^.]+$/, '').slice(0, 80));
    } catch (e) { setError(message(e)); }
    finally { setSending(null); xhr.current = null; }
  };
  const create = async () => {
    if (!draft) return;
    setBusy(true); setError('');
    try {
      await request('/audio-production/voice-studio/intake/' + draft.draftId + '/create', { name: name.trim(), language, transcript: transcript.trim(), consent: { confirmed: permission, statement: statement.trim() } });
      setMade(name.trim()); onCreated(name.trim()); reset();
    } catch (e) { setError(message(e)); } finally { setBusy(false); }
  };
  const cancel = async () => { const id = draft?.draftId; reset(); if (id) await request('/audio-production/voice-studio/intake/' + id, undefined, 'DELETE').catch(() => {}); };
  const ready = status?.state === 'ready';
  const valid = ready && name.trim() && transcript.trim() && permission && statement.trim() && !busy;

  return <section className="panel voice-studio" aria-labelledby="voice-studio-title">
    <h2 id="voice-studio-title">Voice Cloning</h2>
    <p className="muted">Upload a video or audio file of one person talking. <strong>Your file is not saved.</strong> VoiceStudio keeps a short sample inside the voice it makes.</p>
    <p className="muted voice-studio-note">VoiceStudio must be open. Cloned voices take several minutes per sentence on a computer without a graphics card.</p>
    {error && <p role="alert" className="audio-error">{error}</p>}
    {made && <p role="status" className="voice-studio-done">“{made}” is ready. Find it in Voice Profiles.</p>}
    {sending ? <div role="status"><Progress label={`Uploading “${sending.name}”`} done={sending.done} total={sending.total} />
      <button type="button" onClick={() => xhr.current?.abort()}>Cancel upload</button></div>
    : !draft ? <label className="file-button">Choose a video or audio file
      <input type="file" aria-label="Video or audio file of the voice" accept="audio/*,video/*,.wav,.mp3,.m4a,.flac,.ogg,.mp4,.mov,.webm" onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
    : status?.state === 'listening' ? <div role="status"><Progress label="Listening to the recording" />
      <p className="muted">Picked a clear {status.seconds.toFixed(0)} seconds. This can take a minute or two.</p><button type="button" onClick={() => void cancel()}>Cancel</button></div>
    : status?.state === 'failed' ? <div role="alert"><p className="audio-error">{status.error}</p><button type="button" onClick={() => void cancel()}>Choose another file</button></div>
    : <form className="voice-studio-form" onSubmit={e => { e.preventDefault(); void create(); }}>
      <p className="muted">Used {status?.seconds.toFixed(0)} seconds of the recording as the sample.</p>
      <div className="voice-studio-row">
        <label>Voice name<input value={name} maxLength={80} onChange={e => setName(e.target.value)} /></label>
        <label>Language<select value={language} onChange={e => setLanguage(e.target.value as 'en' | 'tl')}><option value="en">English</option><option value="tl">Tagalog</option></select></label>
      </div>
      <label>What is said in the sample (fix any mistakes)<textarea rows={5} value={transcript} maxLength={10000} onChange={e => setTranscript(e.target.value)} /></label>
      <label className="voice-studio-check"><input type="checkbox" checked={permission} onChange={e => setPermission(e.target.checked)} /> This is my own voice, or I have the speaker’s permission to clone it.</label>
      <label>Permission statement<input value={statement} maxLength={500} onChange={e => setStatement(e.target.value)} /></label>
      <p className="muted voice-studio-note">The VoiceStudio voice model (OmniVoice) is licensed for non-commercial use.</p>
      <div className="voice-studio-actions"><button type="submit" disabled={!valid}>{busy ? 'Creating…' : 'Create voice'}</button><button type="button" disabled={busy} onClick={() => void cancel()}>Cancel</button></div>
      {busy && <div role="status"><Progress label="Creating the voice in VoiceStudio" /></div>}
    </form>}
  </section>;
}
