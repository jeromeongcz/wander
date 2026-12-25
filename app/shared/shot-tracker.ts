// Who is in every shot, read straight from the plan. No AI: it changes as soon as the plan does.
type Shot = { id: string; title: string; seconds: number; characterIds: string[]; dialogue: { speakerId: string }[]; stage?: { actors?: { id: string }[] } };
type Plan = { characters: { name: string; identity?: { id: string } }[]; scenes: { title: string; characters: string[]; production?: { id: string; shots: Shot[] } }[] };
export type Presence = 'speaks' | 'voice' | 'seen' | 'away';
export type TrackedShot = { sceneId: string; scene: number; shot: number; id: string; title: string };
export type TrackedCharacter = { id: string; name: string; seconds: number; cells: Presence[] };
export type Tracker = { shots: TrackedShot[]; characters: TrackedCharacter[]; notes: string[] };

/** A character missing for this many scenes in a row, between two appearances, is worth a look. */
const longAway = 3;
const list = (n: number[]) => n.length > 1 ? `scenes ${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : `scene ${n[0]}`;

export function shotTracker(plan: Plan): Tracker {
  const all = plan.scenes.flatMap((s, i) => (s.production?.shots ?? []).map((q, j) => ({ q, at: { sceneId: s.production!.id, scene: i + 1, shot: j + 1, id: q.id, title: q.title } })));
  const notes: string[] = [];
  const characters = !all.length ? [] : plan.characters.flatMap(({ name, identity }) => {
    if (!identity) return [];
    // A drawn stage says who is really on screen. A shot without one only has the planned list.
    const cells = all.map(({ q }): Presence => {
      const seen = q.stage?.actors ? q.stage.actors.some(a => a.id === identity.id) : q.characterIds.includes(identity.id), speaks = q.dialogue.some(d => d.speakerId === identity.id);
      return speaks ? seen ? 'speaks' : 'voice' : seen ? 'seen' : 'away';
    });
    const scenesWhere = (test: (c: Presence) => boolean) => [...new Set(all.filter((_, i) => test(cells[i]!)).map(x => x.at.scene))];
    const on = scenesWhere(c => c === 'seen' || c === 'speaks'), voice = scenesWhere(c => c === 'voice');
    if (!on.length) notes.push(`${name} is in the cast but is not on screen in any shot.`);
    else {
      const planned = plan.scenes.flatMap((s, i) => s.production?.shots.length && s.characters.includes(name) && !on.includes(i + 1) ? [i + 1] : []);
      if (planned.length) notes.push(`${name} is listed in ${list(planned)} but is not on screen there.`);
      on.forEach((n, i) => { const next = on[i + 1]; if (next && next - n > longAway) notes.push(`${name} is away from scene ${n + 1} to scene ${next - 1}.`); });
    }
    if (voice.length) notes.push(`${name} speaks in ${list(voice)} without being on screen.`);
    return [{ id: identity.id, name, cells, seconds: Math.round(all.reduce((sum, { q }, i) => sum + (cells[i] === 'seen' || cells[i] === 'speaks' ? q.seconds : 0), 0)) }];
  });
  return { shots: all.map(x => x.at), characters, notes };
}
