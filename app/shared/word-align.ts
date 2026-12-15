// Fitting a known script to recognised speech (external audio Phase 3). Pure and deterministic.
// Recognition only *locates* words. A cut is trusted only when it lands where FFmpeg measured silence (see source-windows.ts).
import type {Silence} from './source-windows.ts';

export type Heard={text:string;start:number;end:number};
export type ScriptCue={id:string;text:string};
export type Located={sequenceId:string;start:number;end:number;/** Start of the last matched word and end of the first, so a cut can be searched between two cues' words. */lastStart:number;firstEnd:number;words:number;matched:number;confidence:number};
export type Gap={from:number;to:number};
export type Alignment={cues:Located[];unmatched:string[];extraWords:number;cells:number;/** For each script word in order: the heard word it was matched to and whether the spelling was identical, or null. */pairs:({heard:number;exact:boolean}|null)[]};

export const MAX_CELLS=60_000_000;
const MATCH=2,NEAR=1,MISS=-1,GAP=-1;

/** Lower-case words with punctuation removed; apostrophes inside a word are kept. */
export function wordsOf(text:string):string[]{
  return text.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").split(/[^\p{L}\p{N}']+/u).map(w=>w.replace(/^'+|'+$/g,'')).filter(Boolean);
}
function distance(a:string,b:string):number{
  const row=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){let previous=row[0]!;row[0]=i;for(let j=1;j<=b.length;j++){const keep=row[j]!;row[j]=Math.min(row[j]!+1,row[j-1]!+1,previous+(a[i-1]===b[j-1]?0:1));previous=keep;}}
  return row[b.length]!;
}
/** 2 for the same word, 1 for a close spelling (a recogniser's usual slip), otherwise a miss. */
export function likeness(a:string,b:string):number{
  if(a===b)return MATCH;
  if(Math.min(a.length,b.length)<4)return MISS;
  return 1-distance(a,b)/Math.max(a.length,b.length)>=.7?NEAR:MISS;
}

/**
 * Global alignment of the script (all cues in plan order) against everything heard.
 * A cue's start and end are the first and last heard word matched to it, so extra or missed words never move a cue's neighbours.
 */
export function alignScript(script:ScriptCue[],heard:Heard[]):Alignment{
  const mine:{cue:number;word:string}[]=script.flatMap((cue,index)=>wordsOf(cue.text).map(word=>({cue:index,word})));
  const theirs=heard.map(h=>({...h,word:wordsOf(h.text).join('')})).filter(h=>h.word);
  const n=mine.length,m=theirs.length,cells=(n+1)*(m+1);
  if(cells>MAX_CELLS)throw Object.assign(new Error('This recording is too long to align in one piece. Upload it in parts or by scene.'),{tooLong:true});
  const score=new Int32Array(cells),way=new Uint8Array(cells),at=(i:number,j:number)=>i*(m+1)+j;
  for(let i=1;i<=n;i++){score[at(i,0)]=i*GAP;way[at(i,0)]=1;}
  for(let j=1;j<=m;j++){score[at(0,j)]=j*GAP;way[at(0,j)]=2;}
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
    const diagonal=score[at(i-1,j-1)]!+likeness(mine[i-1]!.word,theirs[j-1]!.word),up=score[at(i-1,j)]!+GAP,left=score[at(i,j-1)]!+GAP;
    const best=Math.max(diagonal,up,left);score[at(i,j)]=best;way[at(i,j)]=best===diagonal?0:best===up?1:2;
  }
  const first=new Array<number>(script.length).fill(-1),last=new Array<number>(script.length).fill(-1),matched=new Array<number>(script.length).fill(0);
  const pairs:({heard:number;exact:boolean}|null)[]=new Array(n).fill(null);
  let i=n,j=m,extra=0;
  while(i>0||j>0){
    const step=way[at(i,j)]!;
    if(i>0&&j>0&&step===0){
      if(likeness(mine[i-1]!.word,theirs[j-1]!.word)>0){pairs[i-1]={heard:j-1,exact:mine[i-1]!.word===theirs[j-1]!.word};const cue=mine[i-1]!.cue;matched[cue]!++;if(last[cue]===-1)last[cue]=j-1;first[cue]=j-1;}
      else extra++;
      i--;j--;
    }else if(i>0&&(j===0||step===1))i--;
    else{extra++;j--;}
  }
  const cues:Located[]=[],unmatched:string[]=[];
  script.forEach((cue,index)=>{
    const words=wordsOf(cue.text).length;
    if(first[index]===-1||!words){unmatched.push(cue.id);return;}
    cues.push({sequenceId:cue.id,start:theirs[first[index]!]!.start,end:theirs[last[index]!]!.end,lastStart:theirs[last[index]!]!.start,firstEnd:theirs[first[index]!]!.end,words,matched:matched[index]!,confidence:Math.round(matched[index]!/words*1000)/1000});
  });
  return {cues,unmatched,extraWords:extra,cells,pairs};
}

export type WordTime={text:string;start:number;end:number};
/**
 * Per-word times for one cue's own wording, taken from words heard inside its recording. The caption words are the script's (spelling, capitals, punctuation),
 * the times are the recogniser's. Returned only when every word was heard with identical spelling, so a caption never lights the wrong word.
 */
export function scriptWordTimes(text:string,heard:Heard[]):WordTime[]|null{
  const tokens=text.split(/\s+/).filter(token=>wordsOf(token).length);
  if(!tokens.length||!heard.length)return null;
  const result=alignScript([{id:'cue',text}],heard);
  if(result.pairs.some(pair=>!pair||!pair.exact))return null;
  const spoken=heard.filter(h=>wordsOf(h.text).join(''));
  let at=0;const out:WordTime[]=[];
  for(const token of tokens){
    const count=wordsOf(token).length,first=result.pairs[at]!,last=result.pairs[at+count-1]!;at+=count;
    out.push({text:token,start:spoken[first.heard]!.start,end:spoken[last.heard]!.end});
  }
  return out.every((w,i)=>w.end>=w.start&&(i===0||w.start>=out[i-1]!.start))?out:null;
}

/**
 * Where to cut between two neighbouring cues. A recogniser's word times are padded (measured: each word starts about half a second early and ends a few tenths late),
 * so the gap between the last word of one cue and the first of the next is usually closed. The search therefore runs from where the earlier cue's last word starts
 * to where the later cue's first word ends, and takes the middle of a silence FFmpeg measured there. Cutting inside measured silence cannot touch speech.
 * With no such silence the cut falls midway between the two cues' words and is not trusted.
 */
export function cutBetween(a:Located,b:Located,silences:Silence[]):{at:number;trusted:boolean}{
  const found=cutInGap({from:a.lastStart,to:b.firstEnd},silences);
  if(found?.trusted)return found;
  return {at:Math.round((a.end+b.start)/2*1000)/1000,trusted:false};
}

/**
 * Where to cut inside a gap between words: the middle of any measured silence that overlaps it (trusted), otherwise the middle of the gap (to be checked).
 * A gap that is not at least `least` seconds wide has no room to cut without touching a word.
 */
export function cutInGap(gap:Gap,silences:Silence[],least=0.04):{at:number;trusted:boolean}|null{
  if(gap.to-gap.from<least)return null;
  let best:{from:number;to:number}|null=null;
  for(const s of silences){
    const from=Math.max(gap.from,s.start),to=Math.min(gap.to,s.end);
    if(to-from>0&&(!best||to-from>best.to-best.from))best={from,to};
  }
  return best?{at:Math.round((best.from+best.to)/2*1000)/1000,trusted:true}:{at:Math.round((gap.from+gap.to)/2*1000)/1000,trusted:false};
}

/** Caption lines of one cue moved onto the times the words were really spoken. Left as they are when the words and lines do not add up. */
export function retimeCues<T extends {start:number;end:number;text:string}>(cues:T[],words:{start:number;end:number}[]):T[]{
  const counts=cues.map(cue=>cue.text.split(/\s+/).filter(token=>wordsOf(token).length).length);
  if(!words.length||counts.reduce((a,b)=>a+b,0)!==words.length||counts.some(count=>!count))return cues;
  let at=0;
  return cues.map((cue,index)=>{const from=words[at]!,to=words[at+counts[index]!-1]!;at+=counts[index]!;return {...cue,start:from.start,end:to.end};});
}

/**
 * Speech recognisers sometimes get stuck and print one phrase again and again, dropping the real words after it.
 * A phrase of 1 to 8 words repeated 3 or more times in a row (a single word 5 or more times) is kept once; the span of the repeats is returned so cues near it can be flagged.
 */
export function collapseLoops(heard:Heard[],script:string[]=[]):{words:Heard[];loops:{start:number;end:number}[]}{
  // Repeats the script itself contains (a line said three times) are speech, not a loop.
  const scripted=' '+script.flatMap(wordsOf).join(' ')+' ';
  const key=heard.map(w=>wordsOf(w.text).join(' '));
  const words:Heard[]=[],loops:{start:number;end:number}[]=[];
  let i=0;
  while(i<heard.length){
    let hit:{size:number;times:number}|null=null;
    for(let size=1;size<=8&&!hit;size++){
      const need=size===1?5:3;let times=1;
      while(i+(times+1)*size<=heard.length&&Array.from({length:size},(_,k)=>key[i+k]===key[i+times*size+k]).every(Boolean))times++;
      if(times>=need&&key.slice(i,i+size).every(Boolean)&&!scripted.includes(' '+Array(times).fill(key.slice(i,i+size).join(' ')).join(' ')+' '))hit={size,times};
    }
    if(!hit){words.push(heard[i]!);i++;continue;}
    for(let k=0;k<hit.size;k++)words.push(heard[i+k]!);
    loops.push({start:heard[i]!.start,end:heard[i+hit.size*hit.times-1]!.end});
    i+=hit.size*hit.times;
  }
  return {words,loops};
}
