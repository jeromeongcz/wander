import test from 'node:test';
import assert from 'node:assert/strict';
import { shotTracker } from '../app/shared/shot-tracker.ts';

const cast = ['Ana', 'Ben', 'Lolo'].map(name => ({ name, identity: { id: name.toLowerCase() } }));
const shot = (id, on, { says = [], listed = on, stage = true, seconds = 4 } = {}) => ({ id, title: 'Shot ' + id, seconds, characterIds: listed, dialogue: says.map(speakerId => ({ speakerId, line: 'Oo.' })), ...(stage ? { stage: { actors: on.map(id => ({ id })) } } : {}) });
const plan = (...scenes) => ({ characters: cast, scenes: scenes.map((shots, i) => ({ title: 'S' + (i + 1), characters: [], production: { id: 'scene-' + (i + 1), shots } })) });

test('every shot says who is on screen, who speaks and for how long', () => {
  const t = shotTracker(plan([shot('a', ['ana', 'lolo'], { says: ['ana'] }), shot('b', ['ben'], { seconds: 2.6, says: ['ana'] })], [shot('c', ['ana', 'ben', 'lolo'])]));
  assert.deepEqual(t.shots.map(s => [s.sceneId, s.scene, s.shot, s.id]), [['scene-1', 1, 1, 'a'], ['scene-1', 1, 2, 'b'], ['scene-2', 2, 1, 'c']]);
  assert.deepEqual(t.characters.map(c => [c.name, c.cells, c.seconds]), [['Ana', ['speaks', 'voice', 'seen'], 8], ['Ben', ['away', 'seen', 'seen'], 7], ['Lolo', ['seen', 'away', 'seen'], 8]]);
  assert.deepEqual(t.notes, ['Ana speaks in scene 1 without being on screen.']);
});
test('the drawn stage counts, and the planned list is used only when nothing is drawn yet', () => {
  const t = shotTracker(plan([shot('a', ['ana'], { listed: ['ana', 'ben'] }), shot('b', ['ben'], { stage: false }), shot('c', ['lolo'])]));
  assert.deepEqual(t.characters[1].cells, ['away', 'seen', 'away']);
});
test('it points at a character never seen, listed but not drawn, or away for three scenes in a row', () => {
  const p = plan([shot('a', ['ana'])], [shot('b', ['ben'])], [shot('c', ['ben'])], [shot('d', ['ben'])], [shot('e', ['ana'])], [shot('f', ['ben'])], [shot('g', ['ben'])], [shot('h', ['ana'])]);
  p.scenes[2].characters = ['Ana', 'Ben']; p.scenes[5].characters = ['Ana'];
  assert.deepEqual(shotTracker(p).notes, ['Ana is listed in scenes 3 and 6 but is not on screen there.', 'Ana is away from scene 2 to scene 4.', 'Lolo is in the cast but is not on screen in any shot.']);
});
test('a story without planned shots has nothing to show', () => {
  assert.deepEqual(shotTracker({ characters: cast, scenes: [{ title: 'S1', characters: ['Ana'] }] }), { shots: [], characters: [], notes: [] });
});
