/** Which song fits a story: its mood words, and a Filipino song for a story told in a Philippine language. */
export const songMoods=['happy','calm','sad','tense','hopeful','christmas'] as const;
export type SongMood=typeof songMoods[number];
export type Song={id:string;name:string;filipino:boolean;moods:SongMood[];credit:string;duration:number};
const words:Record<SongMood,RegExp>={
  christmas:/\b(?:christmas|xmas|pasko|paskong|noche ?buena|simbang gabi|parol|santa|belen|carol)\b/gi,
  sad:/\b(?:sad|grief|grieving|cry|crying|tears?|lonely|alone|loss|lost|miss(?:es|ing)?|regret|sorry|dies?|death|malungkot|lungkot|iyak|umiiyak|luha|mag-isa|nawala|paalam|sayang)\b/gi,
  tense:/\b(?:tense|tension|fear|afraid|danger|chase|angry|anger|secret|threat|panic|dread|dark|horror|takot|galit|panganib|habol|lihim|kaba)\b/gi,
  happy:/\b(?:happy|joy|joyful|fun|funny|laugh|play|party|celebrat\w*|dance|masaya|saya|tawa|laro|sayaw|diwang)\b/gi,
  hopeful:/\b(?:hope\w*|dream|promise|together|reunite\w*|home|warm|love|grateful|pag-?asa|pangarap|pangako|magkasama|uwi|umuwi|mahal|salamat)\b/gi,
  calm:/\b(?:calm|quiet|gentle|peace\w*|slow|soft|tahimik|payapa|banayad|dahan)\b/gi,
};
/** The story's moods, strongest first. Christmas counts for more: a story set at Christmas sounds like it even when it is also sad. */
export function moodsOf(text:string):SongMood[]{
  const count=(m:SongMood)=>(text.match(words[m])??[]).length;
  const scored=songMoods.map(mood=>({mood,score:count(mood)*(mood==='christmas'?4:1)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).map(x=>x.mood);
  return scored.length?scored.slice(0,3):['calm'];
}
export const philippine=(language:string)=>['Filipino','Cebuano','Taglish'].includes(language);
/** The best song for the story, or null when none is marked with a mood that fits. A song used lately comes last. */
export function pickSong(songs:Song[],{language,moods,recent=[]}:{language:string;moods:SongMood[];recent?:string[]}):Song|null{
  const local=philippine(language),scored=songs.flatMap(song=>{
    const at=moods.findIndex(m=>song.moods.includes(m));if(at<0)return [];
    // A Christmas song outside a Christmas story sounds wrong whatever else it is.
    if(song.moods.includes('christmas')&&!moods.includes('christmas'))return [];
    return [{song,score:10-at*3+(song.filipino===local?6:local?0:-6)-(recent.includes(song.id)?5+(recent.length-recent.indexOf(song.id)):0)}];
  });
  return scored.sort((a,b)=>b.score-a.score||a.song.name.localeCompare(b.song.name))[0]?.song??null;
}
