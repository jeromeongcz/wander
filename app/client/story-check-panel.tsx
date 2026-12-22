import { useEffect, useRef } from 'react';
import { storyCheck, suggestionsFor } from '../shared/story-check.ts';
import type { StoryDraft } from '../shared/story-check.ts';

/** What a quick read of the written story found, shown above the script so it can be fixed before approval. */
export function StoryCheckPanel({ draft, language, premise, cutaways }: { draft: StoryDraft; language: string; premise: string; cutaways?: string }) {
  const found = storyCheck(draft, { language, cutaways }, premise);
  if (!found.length) return null;
  return <details className="story-check" open={found.some(f => f.level === 'warn')}>
    <summary>Story check: {found.length} thing{found.length === 1 ? '' : 's'} to look at</summary>
    <ul>{found.map((f, i) => <li key={i} data-level={f.level}>{f.text}</li>)}</ul>
  </details>;
}

/** Shown once after a script is generated or regenerated: what a quick read of the story found, with a shortcut to add cutaways. */
export function StorySuggestions({ draft, language, premise, cutaways, onClose, onAddCutaways, onUseFilipino, onOpenIdentity }: { draft: StoryDraft; language: string; premise: string; cutaways?: string; onClose: () => void; onAddCutaways?: () => void; onUseFilipino?: () => void; onOpenIdentity?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const found = storyCheck(draft, { language, cutaways }, premise), { show, actions } = suggestionsFor(found);
  useEffect(() => { const d = ref.current; if (show) d?.show(); return () => d?.close(); }, [show]);
  if (!show) return null;
  return <dialog ref={ref} className="story-suggest" aria-label="Suggestions for the story" onCancel={e => { e.preventDefault(); onClose(); }}>
    <h3>Suggestions for your story</h3>
    <p className="muted">A quick read of the new script found {found.length} thing{found.length === 1 ? '' : 's'} worth a look.</p>
    <ul>{found.map((f, i) => <li key={i} data-level={f.level}>{f.text}</li>)}</ul>
    <div className="inline">
      {actions.includes('cutaways') && onAddCutaways && <button type="button" className="primary" onClick={() => { onClose(); onAddCutaways(); }}>Add cutaways</button>}
      {actions.includes('language') && onUseFilipino && <button type="button" onClick={() => { onClose(); onUseFilipino(); }}>Use Filipino</button>}
      {actions.includes('identity') && onOpenIdentity && <button type="button" onClick={() => { onClose(); onOpenIdentity(); }}>Open Visual Identity</button>}
      <button type="button" autoFocus onClick={onClose}>Close</button>
    </div>
  </dialog>;
}
