// Word timing for captions. Where a word starts comes from, in order: the voice engine's own timing, then an estimate that is
// always labelled as one. A cue whose text was edited no longer matches the engine's words, so it falls back to the estimate.
export type CaptionWord={text:string;start:number;end:number};
export type TimedCue={start:number;end:number;text:string;words?:CaptionWord[]};
export type EngineWord={word:string;start:number;end:number};
export type CaptionMode='sentence'|'phrase'|'word'|'karaoke';
export const captionModes:{id:CaptionMode;label:string;note:string}[]=[
  {id:'sentence',label:'Full sentence',note:'The whole line shows while it is spoken.'},
  {id:'phrase',label:'A few words',note:'Two or three words at a time: large and easy to follow on a phone.'},
  {id:'word',label:'Word by word',note:'One word at a time as it is spoken.'},
  {id:'karaoke',label:'Karaoke',note:'The whole line, with the spoken word highlighted.'},
];

const clean=(text:string)=>text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');

/** The cue's words with times, and where the times came from. */
export function cueWords(cue:TimedCue):{words:CaptionWord[];source:'engine'|'estimate'}{
  if(cue.words?.length&&clean(cue.words.map(w=>w.text).join(''))===clean(cue.text))return {words:cue.words,source:'engine'};
  const parts=cue.text.split(/\s+/).filter(Boolean),total=parts.reduce((n,p)=>n+p.length+1,0)||1,span=cue.end-cue.start;
  let at=cue.start;
  const words=parts.map((text,i)=>{
    const start=at,end=i===parts.length-1?cue.end:at+span*((text.length+1)/total);
    at=end;return {text,start:+start.toFixed(4),end:+end.toFixed(4)};
  });
  return {words,source:'estimate'};
}

/** Words in groups of up to three, each shown until the next begins. */
export function phrases(words:CaptionWord[]):CaptionWord[]{
  const groups:CaptionWord[][]=[];
  for(const word of words){
    const last=groups[groups.length-1],text=last?.map(w=>w.text).join(' ')??'';
    if(last&&last.length<3&&(text+' '+word.text).length<=20&&!/[.!?]$/.test(text))last.push(word);else groups.push([word]);
  }
  return groups.map((g,i)=>({text:g.map(w=>w.text).join(' '),start:g[0]!.start,end:groups[i+1]?.[0]!.start??g[g.length-1]!.end}));
}

/** Index of the word being spoken at time t; the last word is held to the end of the cue. */
export function wordAt(words:CaptionWord[],t:number){
  const found=words.findIndex(w=>t>=w.start&&t<w.end);
  return found>=0?found:Math.max(0,words.length-1);
}

/** Gives each cue the engine's words that fall inside it, moved by `offset` onto the shot's timeline. A cue whose words do not match its text is left to the estimate. */
export function attachEngineWords<T extends TimedCue>(cues:T[],engine:EngineWord[]|undefined,offset:number):T[]{
  if(!engine?.length)return cues;
  return cues.map(cue=>{
    const inside=engine.filter(w=>w.start>=cue.start-1e-3&&w.start<cue.end-1e-3).map(w=>({text:w.word,start:+(w.start+offset).toFixed(4),end:+(w.end+offset).toFixed(4)}));
    return clean(inside.map(w=>w.text).join(''))===clean(cue.text)?{...cue,words:inside}:cue;
  });
}
