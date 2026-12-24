import { useCallback, useEffect, useState } from 'react';
import { request } from './api.ts';
import { Progress } from './progress.tsx';
import type { Job } from '../shared/model.ts';
import type { LibraryEntry } from './audio-library.tsx';
import { DownloadLink, TextDownload } from './audio-download.tsx';
import { AudioFold } from './audio-fold.tsx';

type Tests = { clips: number; reviewed: number; naturalness: number | null; similarity: number | null; ready: boolean; reasons: string[] };
type Version = { id: string; version: number; state: 'draft' | 'tested' | 'approved' | 'retired'; engine: string; sourceAssetIds: string[]; consent: { confirmedAt: number; statement: string } | null;
  approvedAt: number | null; revokedAt: number | null; testedAt: number | null; approvalNote: string | null; tests: Tests };
type Dependency = { kind: string; where: string; detail: string };
const stateLabel = (v: Version) => v.revokedAt ? 'revoked' : v.state === 'retired' && v.approvedAt ? 'historical' : v.state;
type Profile = { id: string; name: string; language: string; state: 'draft' | 'approved' | 'archived'; versions: Version[] };
type Engine = { id: string; state: 'ready' | 'setup' | 'unsupported' };

const SCRIPT = ['The tide came in slowly, and the village woke to the sound of gulls.', 'Please call me at half past six, and bring the green folder.',
  'Where did the old lighthouse keeper go when the storm was over?', 'It was the best summer of my life, and nobody wanted it to end.'];
const STATEMENT = 'I confirm this is my own voice, or I have the speaker’s permission to copy it.';
const when = (ms: number) => new Date(ms).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const file = (id: string) => '/api/audio-production/library/' + id + '/file';

/** One generated test clip beside the original it copies, with a rating a person gives after listening. */
function ClipReview({ clip, original, onSaved, onError }: { clip: LibraryEntry; original: LibraryEntry | undefined; onSaved: () => void; onError: (message: string) => void }) {
  const review = clip.generation?.review;
  const [naturalness, setNaturalness] = useState(String(review?.naturalness ?? ''));
  const [similarity, setSimilarity] = useState(String(review?.similarity ?? ''));
  const [note, setNote] = useState(review?.note ?? '');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); onError('');
    try { await request(`/audio-production/clips/${clip.id}/review`, { naturalness: Number(naturalness), similarity: Number(similarity), note }); onSaved(); }
    catch (e) { onError(e instanceof Error ? e.message : 'The rating was not saved.'); } finally { setBusy(false); }
  };
  const scale = (value: string, set: (v: string) => void, label: string) => <label>{label}
    <select value={value} onChange={e => set(e.target.value)}><option value="">Choose</option>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</select></label>;
  return <li className="voice-clip">
    <p className="voice-clip-text">“{clip.generation?.text}”</p>
    <div className="voice-ab">
      <div><span className="muted">Generated</span><audio controls preload="none" src={file(clip.id)} aria-label={`Play generated: ${clip.generation?.text}`} /><DownloadLink id={clip.id} label="Download clip" /></div>
      {original && <div><span className="muted">Original reference</span><audio controls preload="none" src={file(original.id)} aria-label={`Play original: ${original.name}`} /></div>}
    </div>
    <div className="voice-rate">
      {scale(naturalness, setNaturalness, 'Naturalness (1 robotic, 5 human)')}
      {scale(similarity, setSimilarity, 'Similarity (1 different, 5 same person)')}
      <label className="voice-note">Note<input value={note} maxLength={500} onChange={e => setNote(e.target.value)} placeholder="What did you hear?" /></label>
      <button type="button" disabled={busy || !naturalness || !similarity} onClick={() => void save()}>{review ? 'Update rating' : 'Save rating'}</button>
    </div>
    {review && <p className="muted">Rated {when(review.reviewedAt)}: naturalness {review.naturalness}, similarity {review.similarity}.</p>}
  </li>;
}

/** One version of a voice: its sources and permission, spoken tests, ratings, and the decision to approve it. */
function VersionCard({ profile, version, entries, jobs, engineReady, onChange, onError }: { profile: Profile; version: Version; entries: LibraryEntry[]; jobs: Job[]; engineReady: boolean; onChange: () => void; onError: (message: string) => void }) {
  const [sentences, setSentences] = useState(SCRIPT.join('\n'));
  const [jobId, setJobId] = useState('');
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState('');
  const [showOverride, setShowOverride] = useState(false);
  const job = jobId ? jobs.find(j => j.id === jobId) : undefined, running = job?.state === 'running';
  const reference = entries.find(e => e.id === version.sourceAssetIds[0]);
  const clips = entries.filter(e => e.role === 'generated' && e.generation?.versionId === version.id).sort((a, b) => b.created - a.created);
  const act = async (work: () => Promise<unknown>) => { setBusy(true); onError(''); try { await work(); onChange(); } catch (e) { onError(e instanceof Error ? e.message : 'That did not work.'); } finally { setBusy(false); } };
  const testable = (version.state === 'draft' || version.state === 'tested') && profile.state !== 'archived' && !version.revokedAt;
  const lines = sentences.split('\n').map(s => s.trim()).filter(Boolean);
  const problems = version.state === 'tested' ? version.tests.reasons : ['Test the voice first: speak a few sentences in it and rate them.'];

  return <li className="voice-version" data-state={version.state}>
    <div className="voice-version-head"><strong>Version {version.version}</strong><span className="pill" data-state={stateLabel(version)}>{stateLabel(version)}</span><span className="pill">{version.engine}</span>
      {version.consent && <span className="muted">Permission confirmed {when(version.consent.confirmedAt)}</span>}</div>
    <p className="muted">Reference voice: {reference ? reference.name : version.sourceAssetIds.length ? 'a deleted file' : 'none chosen'}.
      {version.tests.clips > 0 && ` ${version.tests.clips} test clip${version.tests.clips === 1 ? '' : 's'}, ${version.tests.reviewed} rated${version.tests.naturalness !== null ? `, average naturalness ${version.tests.naturalness}, similarity ${version.tests.similarity}` : ''}.`}</p>
    {version.revokedAt ? <p className="audio-error">Permission was revoked {when(version.revokedAt)}. No new audio can be made with this voice.</p>
      : version.state === 'retired' && version.approvedAt ? <p className="muted">A newer version is approved. Narrations and videos that chose this one keep using it.</p> : null}
    {version.state === 'approved' && !version.revokedAt && <p className="audio-note">Approved {version.approvedAt ? when(version.approvedAt) : ''}.{version.approvalNote ? ` ${version.approvalNote}` : ''}</p>}

    {testable && <div className="voice-test">
      <h4>Test this voice</h4>
      {!engineReady ? <p className="muted">Connect the voice engine in the Setup tab to test this voice.</p> : !reference ? <p className="muted">This version has no reference sample to copy.</p> : <>
        <label>Sentences, one per line (up to 6)<textarea rows={4} value={sentences} onChange={e => setSentences(e.target.value)} /></label>
        {running ? <div role="status"><Progress label={job?.stage ?? 'Working'} done={job?.done} total={job?.total} />
          <button type="button" onClick={() => void act(() => request('/audio-production/engines/zonos3/cancel', {}))}>Cancel test</button></div>
          : <button type="button" className="primary" disabled={busy || lines.length === 0 || lines.length > 6}
            onClick={() => void act(async () => { const started = await request<{ jobId: string }>(`/audio-production/versions/${version.id}/tests`, { sentences: lines }); setJobId(started.jobId); })}>Speak {lines.length} test sentence{lines.length === 1 ? '' : 's'}</button>}
        {job && job.state !== 'running' && <p role="status" className={job.state === 'completed' ? 'audio-note' : 'audio-error'}>{job.state === 'completed' ? 'Done. Listen to each clip below and rate it.' : job.state === 'cancelled' ? 'The test was cancelled.' : job.detail ?? 'The test failed.'}</p>}</>}
    </div>}

    {clips.length > 0 && <><h4>Listen and rate</h4><ul className="voice-clips">{clips.map(c => <ClipReview key={c.id + (c.generation?.review?.reviewedAt ?? '')} clip={c} original={reference} onSaved={onChange} onError={onError} />)}</ul></>}

    {testable && <div className="voice-approve">
      <h4>Approve</h4>
      {problems.length > 0 ? <><ul className="audio-warnings">{problems.map(p => <li key={p}>{p}</li>)}</ul>
        {!showOverride ? <button type="button" onClick={() => setShowOverride(true)}>Approve anyway…</button> : <div className="voice-override">
          <label>Why approve it anyway?<input value={why} maxLength={300} onChange={e => setWhy(e.target.value)} placeholder="At least 10 characters. This is saved with the approval." /></label>
          <button type="button" disabled={busy || why.trim().length < 10} onClick={() => void act(() => request(`/audio-production/versions/${version.id}/approve`, { override: true, reason: why }))}>Approve this voice anyway</button></div>}</>
        : <button type="button" className="primary" disabled={busy} onClick={() => void act(() => request(`/audio-production/versions/${version.id}/approve`, {}))}>Approve this voice</button>}
    </div>}
  </li>;
}

/** What is kept about a profile, saved on request: its versions, permission statements and test results. */
const recordOf = (p: Profile) => ({ name: p.name, language: p.language, state: p.state, versions: p.versions.map(v => ({ version: v.version, state: v.state, engine: v.engine, sources: v.sourceAssetIds.length,
  permission: v.consent && { confirmedAt: new Date(v.consent.confirmedAt).toISOString(), statement: v.consent.statement, note: 'Declared by the person. WanderHub cannot verify who is speaking.' },
  testedClips: v.tests.clips, ratedClips: v.tests.reviewed, averageNaturalness: v.tests.naturalness, averageSimilarity: v.tests.similarity, approvedAt: v.approvedAt && new Date(v.approvedAt).toISOString(), approvalNote: v.approvalNote })) });

/** Voice profiles: create one, add a version from chosen samples with a permission confirmation, then test, rate and approve it. */
export function VoiceProfiles({ jobs, onChange, onGo, files, only = null, folded = false }: { folded?: boolean; jobs: Job[]; onChange: () => void; onGo: (tab: 'recordings') => void; files: number; only?: string | null }) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [entries, setEntries] = useState<LibraryEntry[]>([]);
  const [engines, setEngines] = useState<Engine[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('en');
  const [adding, setAdding] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const [agreed, setAgreed] = useState(false);
  const [statement, setStatement] = useState(STATEMENT);
  const [renaming, setRenaming] = useState('');
  const [newName, setNewName] = useState('');
  const [deleting, setDeleting] = useState('');
  const [revoking, setRevoking] = useState('');
  const [usage, setUsage] = useState<{ id: string; items: Dependency[] } | null>(null);
  const showUsage = (id: string) => act(async () => { const r = await request<{ items: Dependency[] }>(`/audio-production/profiles/${id}/dependencies`); setUsage({ id, items: r.items }); });

  const load = useCallback(async () => {
    try {
      const [p, library, engines] = await Promise.all([request<Profile[]>('/audio-production/profiles'), request<LibraryEntry[]>('/audio-production/library'), request<Engine[]>('/audio-production/engines')]);
      setProfiles(p); setEntries(library); setEngines(engines);
    } catch (e) { setError(e instanceof Error ? e.message : 'The voices could not load.'); }
  }, []);
  const signature = jobs.filter(j => j.scene_id === null).map(j => j.id + j.state + j.stage).join('|');
  useEffect(() => { void load(); }, [load, signature, files]);
  const act = async (work: () => Promise<unknown>) => { setBusy(true); setError(''); try { await work(); await load(); onChange(); } catch (e) { setError(e instanceof Error ? e.message : 'That did not work.'); } finally { setBusy(false); } };
  const refresh = () => { void load(); onChange(); };

  const sources = entries.filter(e => e.kind === 'audio' && e.status === 'ready' && ['sample', 'original', 'extracted'].includes(e.role)).sort((a, b) => Number(b.role === 'sample') - Number(a.role === 'sample'));
  const toggle = (id: string) => setChosen(list => list.includes(id) ? list.filter(x => x !== id) : [...list, id].slice(0, 5));

  return <div className="panel audio-profiles" aria-labelledby="audio-profiles-title">
    <h2 id="audio-profiles-title">{only ? 'Voice Details' : 'All voice settings'}</h2>
    <p className="muted">A voice profile names a voice and keeps its versions, the samples it was made from, and a record of the permission you confirmed. Only voices you own or have permission to copy.</p>
    {!only && <form className="inline" onSubmit={e => { e.preventDefault(); void act(async () => { await request('/audio-production/profiles', { name, language }); setName(''); }); }}>
      <label>Name<input value={name} maxLength={80} onChange={e => setName(e.target.value)} required /></label>
      <label>Language code<input value={language} maxLength={12} onChange={e => setLanguage(e.target.value)} required /></label>
      <button type="submit" className="primary" disabled={busy || !name.trim()}>{busy ? 'Saving…' : 'Create profile'}</button>
    </form>}
    {error && <p role="alert" className="audio-error">{error}</p>}
    {only && profiles.length > 0 && !profiles.some(p => p.id === only) && <p className="muted">This voice was deleted.</p>}
    {profiles.length === 0 ? <p className="muted">No voice profiles yet.</p> :
      <ul className="audio-profile-list">{profiles.filter(p => !only || p.id === only).map(p => <li key={p.id} data-state={p.state}><AudioFold folded={folded && !only} name={p.name} pills={<><span className="pill">{p.language}</span><span className="pill" data-state={p.state}>{p.state}</span></>}>
        <div className="voice-head">
          {renaming === p.id ? <form className="inline voice-rename" onSubmit={e => { e.preventDefault(); void act(async () => { await request(`/audio-production/profiles/${p.id}`, { name: newName }, 'PUT'); setRenaming(''); }); }}>
            <label>New name<input autoFocus value={newName} maxLength={80} onChange={e => setNewName(e.target.value)} /></label>
            <button type="submit" className="primary" disabled={busy || !newName.trim()}>Save name</button><button type="button" onClick={() => setRenaming('')}>Cancel</button></form>
            : !(folded && !only) && <><strong>{p.name}</strong><span className="pill">{p.language}</span><span className="pill" data-state={p.state}>{p.state}</span></>}
          <span className="voice-head-actions">
            {renaming !== p.id && <button type="button" disabled={busy} onClick={() => { setRenaming(p.id); setNewName(p.name); }}>Rename</button>}
            {p.state === 'archived'
              ? <button type="button" disabled={busy} onClick={() => void act(() => request(`/audio-production/profiles/${p.id}/restore`, {}))}>Restore</button>
              : <button type="button" disabled={busy} onClick={() => void act(() => request(`/audio-production/profiles/${p.id}/archive`, {}))}>Archive</button>}
            <button type="button" disabled={busy} aria-expanded={usage?.id === p.id} onClick={() => usage?.id === p.id ? setUsage(null) : void showUsage(p.id)}>View dependencies</button>
            {p.versions.some(v => !v.revokedAt) && <button type="button" disabled={busy} onClick={() => setRevoking(p.id)}>Revoke permission…</button>}
            <TextDownload filename={`${p.name.replace(/[^\w.-]+/g, '-')}-voice-record.json`} type="application/json" label="Download record" text={() => JSON.stringify(recordOf(p), null, 2)} />
            {deleting === p.id
              ? <><button type="button" className="danger" disabled={busy} onClick={() => void act(async () => { await request(`/audio-production/profiles/${p.id}`, undefined, 'DELETE'); setDeleting(''); })}>Confirm delete</button><button type="button" onClick={() => setDeleting('')}>Keep</button></>
              : <button type="button" disabled={busy} onClick={() => setDeleting(p.id)}>Delete</button>}
          </span></div>
        {usage?.id === p.id && <div className="voice-usage" role="region" aria-label={`What uses ${p.name}`}>
          {usage.items.length === 0 ? <p className="muted">Nothing uses this voice. It can be deleted.</p> : <><p>This voice can’t be deleted while these use it. Archive it to keep them working and hide it from new work.</p>
            <ul>{usage.items.map((i, at) => <li key={at}><strong>{i.where}</strong><span className="muted">{i.detail}</span></li>)}</ul></>}</div>}
        {revoking === p.id && <div className="voice-revoke" role="alertdialog" aria-label={`Revoke permission for ${p.name}`}>
          <p>No new audio will be made with “{p.name}”, in any video or narration, and this can’t be undone. Audio you already approved keeps playing.</p>
          <div className="inline"><button type="button" className="danger" disabled={busy} onClick={() => void act(async () => { await request(`/audio-production/profiles/${p.id}/revoke`, { confirm: true }); setRevoking(''); })}>Revoke permission</button>
            <button type="button" onClick={() => setRevoking('')}>Cancel</button></div></div>}
        {deleting === p.id && <p className="audio-error" role="alert">Delete “{p.name}” for good, with its {p.versions.length} {p.versions.length === 1 ? 'version' : 'versions'} and permission records? Your recordings, samples and test clips stay in the library. This cannot be undone.</p>}
        {p.versions.length === 0 ? <p className="muted">No versions yet.</p> : <ul className="voice-versions">{p.versions.map(v =>
          <VersionCard key={v.id} profile={p} version={v} entries={entries} jobs={jobs} engineReady={engines.some(e => e.id === (v.engine === 'zonos3-mini' ? 'zonos3' : v.engine) && e.state === 'ready')} onChange={refresh} onError={setError} />)}</ul>}
        {p.state !== 'archived' && (adding === p.id ? <form className="voice-add" onSubmit={e => { e.preventDefault(); void act(async () => {
          await request(`/audio-production/profiles/${p.id}/versions`, { engine: 'zonos3-mini', sourceAssetIds: chosen, consent: { confirmed: agreed, statement } });
          setAdding(''); setChosen([]); setAgreed(false); }); }}>
          <fieldset><legend>Choose the samples this voice is made from. The first one you choose is the reference voice.</legend>
            {!sources.some(s => s.role === 'sample') && <div className="audio-empty"><p>You have no saved samples yet. A voice copies best from a clean sample of 10 to 20 seconds.</p>
              <button type="button" onClick={() => onGo('recordings')}>Open Audio Library to save one</button></div>}
            {([['Your saved samples', sources.filter(s => s.role === 'sample')], ['Whole recordings (less precise)', sources.filter(s => s.role !== 'sample')]] as const).map(([group, list]) => list.length > 0 && <div key={group} className="voice-source-group">
              <h4>{group}</h4>{list.map(s => <div key={s.id} className="voice-source-row"><label className="voice-source">
              <input type="checkbox" checked={chosen.includes(s.id)} onChange={() => toggle(s.id)} /><span>{s.name} <span className="muted">({s.duration.toFixed(1)} s{chosen.includes(s.id) ? `, choice ${chosen.indexOf(s.id) + 1}` : ''})</span>{s.window && s.sourceId ? <small className="muted"> from “{entries.find(e => e.id === s.sourceId)?.name ?? 'a deleted recording'}”, {Math.floor(s.window.start / 60)}:{String(Math.floor(s.window.start % 60)).padStart(2, '0')} to {Math.floor(s.window.end / 60)}:{String(Math.floor(s.window.end % 60)).padStart(2, '0')}</small> : null}</span></label>
              <audio controls preload="none" src={file(s.id)} aria-label={`Listen to ${s.name}`} /></div>)}</div>)}</fieldset>
          <label>Permission statement<textarea rows={2} value={statement} maxLength={500} onChange={e => setStatement(e.target.value)} /></label>
          <label className="voice-source"><input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />I confirm the statement above is true. WanderHub saves it with the time. It cannot check who is speaking.</label>
          <div className="inline"><button type="submit" className="primary" disabled={busy || chosen.length === 0 || !agreed || !statement.trim()}>Add this version</button>
            <button type="button" onClick={() => setAdding('')}>Cancel</button></div></form>
          : <button type="button" onClick={() => { setAdding(p.id); setChosen([]); setAgreed(false); }}>Add a version…</button>)}
      </AudioFold></li>)}</ul>}
  </div>;
}
