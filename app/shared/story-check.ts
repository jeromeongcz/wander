// A plain read of a written story, with no AI: it points at things a person would want to fix before approving the script.
type Scene = { seconds: number; beat: string; narration: string; dialogue: { speaker: string; line: string }[]; characters: string[]; environment: string };
type Named = { name: string; identity?: { approved?: boolean; locked?: boolean } };
export type StoryDraft = { logline: string; storyArc: string; continuity?: string; characters: Named[]; environments: Named[]; props?: Named[]; scenes: Scene[] };
export type Finding = { id: string; level: 'warn' | 'note'; text: string };

const filipino = /\b(OFW|Filipino|Filipina|Pilipinas|Philippines|Tagalog|Pinoy|Pinay|Manila|barangay)\b/i;

export function storyCheck(draft: StoryDraft, config: { language: string; cutaways?: string }, premise = ''): Finding[] {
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
  // A cutaway is a short scene (8 seconds or less) away from the place where most of the story happens.
  const length = new Map<string, number>(); for (const s of scenes) length.set(s.environment, (length.get(s.environment) ?? 0) + s.seconds);
  const main = [...length.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const cutaways = scenes.filter(s => s.seconds <= 8 && s.environment !== main), total = scenes.reduce((n, s) => n + s.seconds, 0);
  const asked = /\d+/.test(config.cutaways ?? '') ? Number(/\d+/.exec(config.cutaways!)![0]) > 0 : /few|some|several|many/i.test(config.cutaways ?? '');
  if (asked && !cutaways.length) out.push({ id: 'no-cutaways', level: 'note', text: 'You asked for cutaway scenes but the script has none. Use Add cutaways, or write the script again.' });
  if (cutaways.reduce((n, s) => n + s.seconds, 0) > total / 3) out.push({ id: 'too-many-cutaways', level: 'warn', text: 'Cutaways take up more than a third of the video. The story itself may feel thin; ask for fewer.' });
  if (cutaways.some(s => s.dialogue.length)) out.push({ id: 'cutaway-dialogue', level: 'warn', text: 'A cutaway has dialogue. Cutaways work best narrated, with the spoken scenes kept in the main place.' });
  // All scenes about the same length make a flat rhythm.
  const lengths = scenes.map(s => s.seconds), mean = total / (scenes.length || 1);
  if (scenes.length >= 6 && (Math.max(...lengths) - Math.min(...lengths)) / mean < 0.5)
    out.push({ id: 'flat-pacing', level: 'note', text: `Scene lengths are all between ${Math.min(...lengths)}s and ${Math.max(...lengths)}s. Try a shorter scene before the climax and a longer one for the ending.` });
  const unsettled = [...draft.characters, ...draft.environments, ...(draft.props ?? [])].filter(x => x.identity && !x.identity.approved && !x.identity.locked).length;
  if (unsettled) out.push({ id: 'identity', level: 'note', text: `${unsettled} look${unsettled === 1 ? ' is' : 's are'} not approved or locked yet (characters, places, props). Approve them in Visual Identity before planning shots so faces and rooms do not drift.` });
  return out;
}

/** What the popup after a new script shows: the findings, and which of them it can act on with a button. */
export type SuggestionAction = 'cutaways' | 'language' | 'identity';
export function suggestionsFor(found: Finding[]) {
  const has = (...ids: string[]) => found.some(f => ids.includes(f.id));
  const actions: SuggestionAction[] = [];
  if (has('one-place', 'alike', 'no-cutaways', 'flat-pacing')) actions.push('cutaways');
  if (has('language')) actions.push('language');
  if (has('identity')) actions.push('identity');
  return { show: found.length > 0, findings: found, canAddCutaways: actions.includes('cutaways'), actions };
}
