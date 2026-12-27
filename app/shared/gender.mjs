import {inEnglish} from './filipino.mjs';
/** 'male' or 'female' from what the story says about a character (name, description and appearance), else null.
 * shortcut: counts gendered words, so a character written without any of them has no gender; the choice is then made by hand. */
// Words about other people are taken out first; see OTHERS.
const FEMALE_WORDS=/\b(she|her|hers|woman|women|girl|mother|mom|mum|aunt|auntie|grandmother|grandma|lola|nanay|tita|ate|babae|daughter|sister|niece|wife|lady|mrs|ms)\b/gi;
const MALE_WORDS=/\b(he|him|his|man|men|boy|father|dad|uncle|grandfather|grandpa|lolo|tatay|kuya|tito|lalaki|son|brother|nephew|husband|mr|sir)\b/gi;
const KIN='(?:mother|mom|mum|aunt|auntie|grandmother|grandma|lola|nanay|tita|ate|daughter|sister|niece|wife|mrs|ms|father|dad|uncle|grandfather|grandpa|lolo|tatay|kuya|tito|son|brother|nephew|husband|mr)';
const ANYONE=KIN.replace(')','|woman|girl|lady|man|boy|sir)');
const rule=(source,flags='giu')=>new RegExp(source,flags);
// Ni, nina and kay always come before somebody else: anak ni Nanay, apo nina Lola Rosa, Lolo Ben at Tita Baby.
const NAMED=rule('\\b(?:[Nn]ina|[Kk]ina)\\s+\\p{L}+(?:\\s+\\p{Lu}\\p{L}*)*(?:(?:,\\s*(?:at\\s+)?|\\s+at\\s+)\\p{Lu}\\p{L}*(?:\\s+\\p{Lu}\\p{L}*)*)*|\\b(?:[Nn]i\\s+\\p{L}+|[Kk]ay\\s+\\p{Lu}\\p{L}*)','gu');
const OTHERS=[
  // Mother ng dalawang lalaki, kaibigan ng kanyang nanay.
  [rule('\\b('+KIN+'|anak|apo|kapatid|asawa|kaibigan|pamangkin|pinsan|kapitbahay|katrabaho|kasintahan|nobyo|nobya)\\s+(?:ng|sa)\\s+(?:\\p{L}+\\s+){0,2}?'+ANYONE+'\\b'),'$1'],
  // "His older sister" is a sister; the "his" is somebody else.
  [rule('^\\s*(?:his|her)\\b(?=(?:\\s+[\\p{L}-]+){0,2}?\\s+'+KIN+'\\b)'),''],
  // "She lives with her father and brother": only the "her" is about this person.
  [rule('(?<=\\S\\s*)\\b(his|her)((?:\\s+[\\p{L}-]+){0,2}?)\\s+'+KIN+'\\b(?:(?:\\s*,\\s*(?:and\\s+)?|\\s+and\\s+)'+KIN+'\\b)*'),'$1$2'],
  [rule('\\b'+KIN+'\\.?(?:\\s+\\p{L}+)?[\u2019\']s\\b'),''],
  [rule('\\b(?:of|with|for|to|by|from)\\s+(?:(?:the|an?)\\s+)?'+ANYONE+'\\b'),'']
];
/** The description without the people this character is only related to. */
export const aboutSelf=text=>OTHERS.reduce((out,[from,to])=>out.replace(from,to),inEnglish(text.replace(NAMED,' ')));
export function characterGender(character){
  // A saved character without the mark is older than this rule and is read as before, so that its look, voice and approvals stay.
  const older=character?.identity?.id&&!character.identity.ownGender;
  const read=list=>list.filter(x=>typeof x==='string'),text=[...read([character?.name,character?.description]).map(older?inEnglish:aboutSelf),inEnglish(read(Object.values(character?.identity?.fields??{})).join(' '))].join(' ');
  const female=(text.match(FEMALE_WORDS)??[]).length,male=(text.match(MALE_WORDS)??[]).length;
  if(female!==male)return female>male?'female':'male';
  // Nothing says so in words, but the clothes do.
  return !female&&/\b(?:skirt|blouse|gown|dress(?! (?:shirt|shoes|pants)))\b/i.test(inEnglish(character?.identity?.fields?.Clothing))?'female':null;
}
