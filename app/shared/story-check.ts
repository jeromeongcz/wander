// A plain read of a written story, with no AI: it points at things a person would want to fix before approving the script.
type Scene = { beat: string; narration: string; dialogue: { speaker: string; line: string }[]; characters: string[]; environment: string };
type Named = { name: string };
export type StoryDraft = { logline: string; storyArc: string; continuity?: string; characters: Named[]; environments: Named[]; props?: Named[]; scenes: Scene[] };
export type Finding = { id: string; level: 'warn' | 'note'; text: string };

const filipino = /\b(OFW|Filipino|Filipina|Pilipinas|Philippines|Tagalog|Pinoy|Pinay|Manila|barangay)\b/i;

export function storyCheck(draft: StoryDraft, config: { language: string }, premise = ''): Finding[] {
  const out: Finding[] = [], scenes = draft.scenes;
  // Three or more scenes in a row with the same place and the same people tend to blur together.
  for (let i = 0; i < scenes.length;) {
    const key = (s: Scene) => s.environment + '|' + [...s.characters].sort().join(',');
    let j = i; while (j + 1 < scenes.length && key(scenes[j + 1]!) === key(scenes[i]!)) j++;
    if (j - i >= 2) out.push({ id: 'alike', level: 'note', text: `Scenes ${i + 1}–${j + 1} happen in the same place with the same people. Give each a different staging, camera distance or pace so they do not blur together.` });
    i = j + 1;
  }
  if (draft.environments.length === 1 && scenes.length >= 4)
    out.push({ id: 'one-place', level: 'warn', text: `All ${scenes.length} scenes use one environment (“${draft.environments[0]?.name}”). Split it into separate areas, such as an entryway and a table, so the shots do not all look the same.` });
  const said = scenes.map(s => [s.beat, s.narration, ...s.dialogue.map(d => d.line)].join(' ')).join(' ').toLowerCase();
  for (const prop of draft.props ?? []) {
    const stem = prop.name.trim().split(/\s+/).pop()!.toLowerCase().replace(/s$/, '');
    if (stem.length >= 3 && !said.includes(stem)) out.push({ id: 'unused-prop', level: 'warn', text: `The prop “${prop.name}” is never mentioned in any scene. Remove it or put it in the scene where it matters.` });
  }
  for (const c of draft.characters)
    if (!scenes.some(s => s.characters.includes(c.name) || s.dialogue.some(d => d.speaker === c.name)))
      out.push({ id: 'unused-character', level: 'warn', text: `${c.name} is in the cast but never appears in a scene.` });
  if (config.language === 'English' && filipino.test([premise, draft.logline, draft.storyArc].join(' ')))
    out.push({ id: 'language', level: 'note', text: 'This story reads as Filipino. Set the language to Filipino or Taglish if you want the narration in Tagalog.' });
  if (!draft.continuity?.trim())
    out.push({ id: 'no-facts', level: 'note', text: 'No fixed facts are written (names, ages, amounts, dates). Add them so every scene agrees, for example the tuition and loan figures.' });
  return out;
}
