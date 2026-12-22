import { storyCheck } from '../shared/story-check.ts';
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
