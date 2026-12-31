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

/** Index of the word being spoken at time t. In the small gaps between words the one just said stays; the last word is held to the end of the cue. */
export function wordAt(words:CaptionWord[],t:number){
  return Math.max(0,words.filter(w=>t>=w.start).length-1);
}

/** Gives each cue the engine's words that fall inside it, moved by `offset` onto the shot's timeline. A cue whose words do not match its text is left to the estimate. */
export function attachEngineWords<T extends TimedCue>(cues:T[],engine:EngineWord[]|undefined,offset:number):T[]{
  if(!engine?.length)return cues;
  return cues.map(cue=>{
    const inside=engine.filter(w=>w.start>=cue.start-1e-3&&w.start<cue.end-1e-3).map(w=>({text:w.word,start:+(w.start+offset).toFixed(4),end:+(w.end+offset).toFixed(4)}));
    return clean(inside.map(w=>w.text).join(''))===clean(cue.text)?{...cue,words:inside}:cue;
  });
}

/** Clip a recording-relative cue to the part of the recording that is played. */
export function trimCue(cue:TimedCue,trimStart:number,duration:number,shotStart:number):TimedCue|null{
  const end=trimStart+duration;
  if(cue.end<=trimStart||cue.start>=end)return null;
  const at=(time:number)=>shotStart+Math.max(0,Math.min(duration,time-trimStart));
  const words=cue.words?.filter(w=>w.end>trimStart&&w.start<end).map(w=>({...w,start:at(w.start),end:at(w.end)}));
  const text=words?.length&&words.length!==cue.words?.length?words.map(w=>w.text).join(' '):cue.text;
  return {start:at(cue.start),end:at(cue.end),text,...(words?.length?{words}:{})};
}

/** The part of a caption that is gone before anybody can read it: more than 25 letters a second, or a group of words shown for a blink. */
export function quickPart(cue:TimedCue,mode:CaptionMode='sentence'):CaptionWord|TimedCue|undefined{
  if(mode==='word')return undefined;
  if(mode!=='phrase')return cue.text.length/Math.max(.05,cue.end-cue.start)>25?cue:undefined;
  // The last words stay until the caption ends.
  return phrases(cueWords(cue).words).map((p,i,all)=>i===all.length-1?{...p,end:Math.max(p.end,cue.end)}:p).find(p=>p.end-p.start<.25&&p.text.length>4);
}
/** How long a caption must last for every part of it to be read. */
function timeNeeded(text:string,mode:CaptionMode,blink=.3){
  if(mode!=='phrase')return text.length/24;
  return Math.max(0,...phrases(cueWords({start:0,end:1,text}).words).filter(p=>p.text.length>4).map(p=>blink/(p.end-p.start)));
}
/** Gives captions that flash by more time: first the silence around them, then time the captions beside them can spare, nearest first. The words stay as they are.
 * One that cannot get enough is joined with the caption beside it, and only when that does not help either it keeps its times and is counted in `left`. */
export function fitCues(given:TimedCue[],seconds:number,mode:CaptionMode,engine?:EngineWord[]):{cues:{start:number;end:number;text:string}[];fixed:number;left:number}{
  let cues=given.map(({start,end,text})=>({start,end:Math.min(end,seconds),text})),fixed=0;
  const quick=(list:typeof cues,i:number)=>!!list[i]&&!!quickPart(attachEngineWords(list,engine,0)[i]!,mode);
  const hurried=(list:typeof cues)=>list.filter((_,i)=>quick(list,i)).length;
  /** The captions with number `at` and the next one as one, when they follow each other and the text stays short enough to read. */
  const joined=(at:number)=>{
    const a=cues[at],b=cues[at+1];if(!a||!b||b.start-a.end>.6||mode!=='phrase'&&(a.text+' '+b.text).length>60)return null;
    return [...cues.slice(0,at),{start:a.start,end:b.end,text:a.text+' '+b.text},...cues.slice(at+2)];
  };
  for(let i=0;i<cues.length;i++){
    if(!quick(cues,i))continue;
    const next=cues.map(c=>({...c})),cue=next[i]!,want=timeNeeded(cue.text,mode);
    const missing=()=>Math.max(0,want-(cue.end-cue.start)),spare=(c:typeof cue)=>Math.max(0,c.end-c.start-timeNeeded(c.text,mode,.26));
    cue.end+=Math.min(missing(),Math.max(0,(next[i+1]?.start??seconds)-cue.end));
    cue.start-=Math.min(missing(),Math.max(0,cue.start-(next[i-1]?.end??0)));
    // Whatever lies between the giver and the quick caption moves along.
    for(let j=i-1;j>=0&&next[j]!.end<=next[j+1]!.start+1e-6;j--){const take=Math.min(missing(),spare(next[j]!));next[j]!.end-=take;for(const c of next.slice(j+1,i)){c.start-=take;c.end-=take;}cue.start-=take;}
    for(let j=i+1;j<next.length&&next[j]!.start>=next[j-1]!.end-1e-6;j++){const take=Math.min(missing(),spare(next[j]!));next[j]!.start+=take;for(const c of next.slice(i+1,j)){c.start+=take;c.end+=take;}cue.end+=take;}
    // Never at the cost of another caption.
    if(next.some((_,at)=>quick(next,at)&&(at===i||!quick(cues,at)))){
      const one=[joined(i),joined(i-1)].find(list=>list&&hurried(list)<hurried(cues));if(one){cues=one;fixed++;i=Math.max(-1,i-2);}
    }else{cues=next;fixed++;}
  }
  return {cues,fixed,left:hurried(cues)};
}
