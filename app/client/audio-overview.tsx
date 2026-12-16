import { useEffect, useMemo, useState } from 'react';
import { AudioLines, FolderPlus, Mic, Music } from 'lucide-react';
import { request } from './api.ts';
import type { Job } from '../shared/model.ts';

export type Action = 'clone' | 'narrate' | 'music' | 'recording';
type Counts = { approved: number; files: number };

/** The first section of Audio Production: what you can do here, what is waiting for you, and what this computer can do. */
export function AudioOverview({ jobs, active, counts, onDo, onVoices }: { jobs: Job[]; active: boolean; counts: Counts; onDo: (action: Action) => void; onVoices: () => void }) {
  const [unfinished, setUnfinished] = useState(0);
  const [engine, setEngine] = useState<string | null>(null);
  const signature = useMemo(() => jobs.filter(j => j.scene_id === null).map(j => j.id + j.state).join('|'), [jobs]);
  useEffect(() => {
    if (!active) return;
    void request<unknown[]>('/audio-production/clones').then(list => setUnfinished(list.length), () => {});
    void request<{ state: string }[]>('/audio-production/engines').then(list => setEngine(list[0]?.state ?? null), () => {});
  }, [active, signature, counts.approved, counts.files]);
  const unsupported = engine === 'unsupported';
  const actions = [
    ['clone', Mic, 'Clone a voice', 'From a short recording of someone talking', unsupported],
    ['narrate', AudioLines, 'Narrate a script', 'Turn text into speech in an approved voice', unsupported],
    ['music', Music, 'Add music under a voice', 'Mix a music track under a recording', false],
    ['recording', FolderPlus, 'Add a recording', 'Audio or video, to clean up or take a sample from', false],
  ] as const;
  return <div className="audio-overview">
    {unsupported && <div className="audio-platform" role="note">
      <strong>Cloning a voice needs a Mac with Apple silicon.</strong>
      <p>So does making new speech in a cloned voice. On this computer you can still:</p>
      <ul><li>Add and clean up recordings</li><li>Save voice samples</li><li>Put music under a recording</li><li>Narrate videos with this computer’s own voices or your recordings</li></ul>
    </div>}
    <div className="audio-actions">{actions.map(([id, Icon, title, help, disabled]) =>
      <button type="button" key={id} disabled={disabled} onClick={() => onDo(id)}>
        <Icon size={22} aria-hidden="true" /><span><strong>{title}</strong><small>{help}</small></span></button>)}</div>
    {unfinished > 0 && <div className="audio-waiting">
      <p>{unfinished === 1 ? '1 voice is unfinished' : `${unfinished} voices are unfinished`}</p>
      <button type="button" onClick={onVoices}>Continue</button></div>}
    <p className="muted">To narrate a video in one of your voices, press Use in Video Production under My Voices, or choose the voice in the video’s Audio &amp; Effects.</p>
  </div>;
}
