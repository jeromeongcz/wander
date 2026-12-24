import {inEnglish} from './filipino.mjs';
/** 'male' or 'female' from what the story says about a character (name, description and appearance), else null.
 * shortcut: counts gendered words, so a character written without any of them has no gender; the choice is then made by hand. */
const FEMALE_WORDS=/\b(she|her|hers|woman|women|girl|mother|mom|mum|aunt|auntie|grandmother|grandma|lola|nanay|tita|ate|babae|daughter|sister|niece|wife|lady|mrs|ms)\b/gi;
const MALE_WORDS=/\b(he|him|his|man|men|boy|father|dad|uncle|grandfather|grandpa|lolo|tatay|kuya|tito|lalaki|son|brother|nephew|husband|mr|sir)\b/gi;
export function characterGender(character){
  const text=inEnglish([character?.name,character?.description,...Object.values(character?.identity?.fields??{})].filter(x=>typeof x==='string').join(' '));
  const female=(text.match(FEMALE_WORDS)??[]).length,male=(text.match(MALE_WORDS)??[]).length;
  if(female!==male)return female>male?'female':'male';
  // Nothing says so in words, but the clothes do.
  return !female&&/\b(?:skirt|blouse|gown|dress(?! (?:shirt|shoes|pants)))\b/i.test(inEnglish(character?.identity?.fields?.Clothing))?'female':null;
}
