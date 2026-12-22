import { useState } from 'react';
import { Mic, Sparkles, AudioLines } from 'lucide-react';
import type { Job } from '../shared/model.ts';
import { NarrationStudio } from './audio-narration.tsx';
import { VoiceStudioClone } from './voice-studio-clone.tsx';
import { VoiceProfileList } from './voice-profile-list.tsx';

type TabId = 'cloning' | 'voices' | 'narration';
const tabs = [['cloning', 'Voice Cloning', Sparkles], ['voices', 'Voice Profiles', Mic], ['narration', 'Narration', AudioLines]] as const;

/** Audio Production: clone a voice from an uploaded recording, and keep the cloned voices. Everything runs on this computer. */
export function AudioProduction({ jobs }: { jobs: Job[] }) {
  const [tab, setTab] = useState<TabId>('cloning');
  const [refreshKey, setRefreshKey] = useState(0);
  const onKey = (event: React.KeyboardEvent) => {
    const at = tabs.findIndex(t => t[0] === tab);
    const to = event.key === 'ArrowRight' ? at + 1 : event.key === 'ArrowLeft' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null;
    if (to === null) return;
    event.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length]![0];
    setTab(next); document.getElementById('audio-tab-' + next)?.focus();
  };
  // Both tabs stay mounted, so an upload in progress is not interrupted by looking at the voices.
  const panel = (id: TabId, children: React.ReactNode) => <div role="tabpanel" id={'audio-panel-' + id} aria-labelledby={'audio-tab-' + id} className="audio-tabpanel" hidden={tab !== id}>{children}</div>;
  return <section className="audio-production">
    <header className="audio-hero">
      <div><span className="eyebrow">VOICES</span><h1>Audio Production</h1>
        <p className="muted">Clone a voice from a recording, keep it in Voice Profiles, then have it read a script in Narration and download the audio. Everything stays on this computer.</p></div>
    </header>
    <div className="audio-tabs" role="tablist" aria-label="Audio Production sections">{tabs.map(([id, label, Icon]) =>
      <button type="button" role="tab" key={id} id={'audio-tab-' + id} aria-label={label} aria-controls={'audio-panel-' + id} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)} onKeyDown={onKey}>
        <Icon size={18} aria-hidden="true" /><strong>{label}</strong></button>)}</div>
    {panel('cloning', <VoiceStudioClone onCreated={() => setRefreshKey(n => n + 1)} />)}
    {panel('voices', <VoiceProfileList refreshKey={refreshKey} onClone={() => setTab('cloning')} />)}
    {panel('narration', <NarrationStudio jobs={jobs} voices={refreshKey} onChange={() => {}} />)}
  </section>;
}
