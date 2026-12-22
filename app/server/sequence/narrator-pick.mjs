import { edgeVoice } from '../audio/edge-voice.mjs';
// Choosing a narrator voice from what the story says about the narrator. Pure: it only ranks the voices it is given.
// shortcut: a system voice's gender comes from a short list of well-known names, so an unknown voice has no gender and is never picked; extend the list when a voice is missed.
const MALE = ['david', 'mark', 'george', 'james', 'richard', 'ravi', 'guy', 'daniel', 'alex', 'fred', 'tom', 'oliver', 'arthur', 'rishi', 'aaron', 'kal', 'awb', 'rms'];
const FEMALE = ['zira', 'hazel', 'susan', 'heather', 'samantha', 'victoria', 'karen', 'moira', 'fiona', 'tessa', 'ava', 'allison', 'kate', 'serena', 'veena', 'catherine', 'slt'];

const FEMALE_WORDS = /\b(she|her|hers|woman|women|girl|mother|mom|mum|aunt|auntie|grandmother|grandma|lola|nanay|tita|babae|daughter|wife|lady|mrs|ms)\b/gi;
const MALE_WORDS = /\b(he|him|his|man|men|boy|father|dad|uncle|grandfather|grandpa|lolo|tatay|kuya|tito|lalaki|son|husband|mr|sir)\b/gi;
/**
 * 'male' or 'female' from what the story says about a character (name, description and appearance), else null.
 * shortcut: counts gendered words, so a character written without any of them has no gender; the voice is then chosen by hand.
 */
export function characterGender(character) {
  const text = [character?.name, character?.description, ...Object.values(character?.identity?.fields ?? {})].filter(x => typeof x === 'string').join(' ');
  const female = (text.match(FEMALE_WORDS) ?? []).length, male = (text.match(MALE_WORDS) ?? []).length;
  return female > male ? 'female' : male > female ? 'male' : null;
}

/** 'male' or 'female' for a system voice id such as 'win:Microsoft Zira Desktop' or 'cmu_us_slt', else null. */
export function systemVoiceGender(id) {
  const edge = edgeVoice(id);
  if (edge) return edge.gender;
  const words = String(id).toLowerCase().split(/[^a-z]+/);
  if (words.some(w => FEMALE.includes(w))) return 'female';
  if (words.some(w => MALE.includes(w))) return 'male';
  return null;
}

/**
 * Voice ids that fit the narrator, best first.
 * 1) a cloned voice that matches every trait the story names, 2) a cloned voice of the same gender whose age is not the other group,
 * 3) a system voice of the same gender (adults only). Ties go to the most recently updated voice, then by id.
 */
export function rankNarrators(narrator, { cloned = [], system = [] } = {}) {
  const gender = narrator?.gender ?? null, age = narrator?.ageGroup ?? null;
  if (!gender && !age) return [];
  const newest = (a, b) => (b.updated ?? 0) - (a.updated ?? 0) || String(a.id).localeCompare(String(b.id));
  const exact = cloned.filter(v => (!gender || v.gender === gender) && (!age || v.ageGroup === age)).sort(newest);
  const same = gender && age !== 'child'
    ? cloned.filter(v => v.gender === gender && v.ageGroup !== 'child' && !exact.includes(v)).sort(newest) : [];
  const fallback = gender && age !== 'child' ? system.filter(v => v.gender === gender).sort((a, b) => String(a.id).localeCompare(String(b.id))) : [];
  return [...exact, ...same, ...fallback].map(v => v.id);
}

export const pickNarrator = (narrator, voices) => rankNarrators(narrator, voices)[0] ?? null;
