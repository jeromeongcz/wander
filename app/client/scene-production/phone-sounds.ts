/** The sounds of a preview on an iPhone. It can neither start dozens of separate players on time nor change their volume, so every file is fetched and decoded once, and one sound path plays all of them from memory. */
import {soundPath} from '../audio-level.ts';

/** `start` is where it begins on the timeline and `offset` where that is in its file; `on` is false while it is still to come. */
export type Wanted={key:string;src:string;start:number;offset:number;seconds:number;volume:number;on:boolean};
type File={buffer?:AudioBuffer;failed?:boolean};
const BYTES=200_000_000;

export function createPhoneSounds(onProblem:(message:string)=>void){
  const files=new Map<string,File>(),voices=new Map<string,{source:AudioBufferSourceNode;gain:GainNode}>();
  // Where the timeline stood when the clock of the sound path showed `clock`: from there the clock says where the picture belongs.
  let from:{at:number;clock:number;speed:number;path:AudioContext}|undefined,holding=false,held=0,silent=false,last=0,beat=-1,stuck=0;
  // Decoding needs no tap, and what is decoded outlives a sound path that has to be made again.
  const load=(src:string)=>{
    const known=files.get(src);if(known){files.delete(src);files.set(src,known);return known;}
    const file:File={};files.set(src,file);
    void fetch(src).then(r=>{if(!r.ok)throw new Error(String(r.status));return r.arrayBuffer();}).then(b=>new OfflineAudioContext(1,1,48_000).decodeAudioData(b)).then(b=>{file.buffer=b;},()=>{file.failed=true;});
    return file;
  };
  const end=(key:string)=>{const voice=voices.get(key);voices.delete(key);if(voice){voice.source.stop();voice.source.disconnect();voice.gain.disconnect();}};
  const stop=()=>{for(const key of [...voices.keys()])end(key);from=undefined;holding=false;held=0;};
  return {
    stop,
    /** The sound path says it plays, but its clock stands still. */
    isSilent:()=>silent,
    /** The tap on Play: what went wrong before gets another chance. */
    retry(){silent=false;beat=-1;stuck=0;for(const [src,file] of files)if(file.failed)files.delete(src);},
    /** Where the picture belongs. The clock of the sound path runs on while a slow phone draws, so the two stay together. */
    follow(now:number,at:number,expected:number){
      const step=Math.min(200,now-last);last=now;
      if(silent)return expected;
      if(holding){held+=step;return at;}
      if(!from)return expected;
      const clock=from.path.currentTime;stuck=clock===beat?stuck+step:0;beat=clock;
      if(stuck>1000){stop();silent=true;onProblem('No sound is coming through. Tap Pause, then Play, to try again.');return expected;}
      return Math.max(at,from.at+Math.max(0,clock-from.clock)*from.speed);
    },
    /** Every sound of this moment and of the next seconds. While it plays each is handed over ahead of time, so it starts on time however long a picture takes. */
    play(list:Wanted[],at:number,speed:number,playing:boolean,jumped:boolean){
      for(const q of list)load(q.src);
      let kept=0;for(const [src,{buffer}] of [...files].reverse()){kept+=buffer?buffer.length*buffer.numberOfChannels*4:0;if(kept>BYTES&&!list.some(q=>q.src===src))files.delete(src);}
      if(!playing||silent){stop();return;}
      const path=soundPath();if(jumped||from&&(from.speed!==speed||from.path!==path))stop();
      if(!from){
        if(!list.length)return;
        // The first sounds may still be on their way; they hold the picture, but never for long.
        holding=held<3000&&list.some(q=>q.on&&!files.get(q.src)!.buffer&&!files.get(q.src)!.failed);if(holding)return;
        from={at,clock:path.currentTime+.05,speed,path};held=0;
      }
      const keys=new Set(list.map(q=>q.key));for(const key of [...voices.keys()])if(!keys.has(key))end(key);
      for(const q of list){
        const file=files.get(q.src)!,level=Math.max(0,Math.min(1,q.volume));
        if(file.failed&&q.on)onProblem('One sound could not play. Tap Pause, then Play, to try again.');
        const voice=voices.get(q.key);if(voice){voice.gain.gain.setTargetAtTime(level,path.currentTime,.02);continue;}
        if(!file.buffer)continue;
        // One that comes in late joins where it would be by now.
        const due=from.clock+(q.start-from.at)/speed,begin=Math.max(due,path.currentTime),gone=(begin-due)*speed;if(gone>=q.seconds)continue;
        // shortcut: at another speed than 1 the pitch changes too, since a sound path cannot keep it; stretch the sound first when that matters.
        const source=path.createBufferSource(),gain=path.createGain();source.buffer=file.buffer;source.playbackRate.value=speed;gain.gain.value=level;source.connect(gain).connect(path.destination);
        source.start(begin,q.offset+gone,q.seconds-gone);voices.set(q.key,{source,gain});
      }
    },
  };
}
