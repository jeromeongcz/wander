// Measures the external-audio pipeline on this computer: FFmpeg analysis time on long recordings and script alignment time and memory by length.
// Usage: node scripts/benchmark-external-audio.mjs [--whisper /path/to/ggml-small.bin]
// Synthetic audio only; nothing is uploaded or downloaded.
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {analyseFile} from '../app/server/audio/source-analysis.mjs';
import {alignScript,MAX_CELLS} from '../app/shared/word-align.ts';
import {wavOf} from '../tests/helpers/synthetic-recording.mjs';

const mb=()=>Math.round(process.memoryUsage().rss/1048576);
const peak=()=>Math.round(process.resourceUsage().maxRSS/1024);
const dir=await mkdtemp(join(tmpdir(),'wanderhub-bench-'));
console.log(`platform ${process.platform}/${process.arch}, node ${process.version}`);

// One minute of speech-like pattern (7 s of tone, 1 s of quiet) repeated; 24 kHz mono 16-bit is 2.9 MB per minute.
const minute=wavOf(Array.from({length:7},()=>[['tone',6],['quiet',1.5]]).flat().slice(0,14)).subarray(44);
for(const minutes of [5,20,40]){
  const parts=Buffer.concat(Array.from({length:minutes},()=>minute)),head=wavOf([['quiet',0.01]]).subarray(0,44);
  head.writeUInt32LE(36+parts.length,4);head.writeUInt32LE(parts.length,40);
  const file=join(dir,minutes+'.wav');await writeFile(file,Buffer.concat([head,parts]));
  const seconds=parts.length/(24000*2),t=Date.now(),a=await analyseFile(file,{duration:seconds});
  console.log(`analysis ${minutes} min (${Math.round(parts.length/1048576)} MB): ${((Date.now()-t)/1000).toFixed(1)} s, ${a.silences.length} silences, node rss ${mb()} MB`);
}
const lorem='the forest grew quiet as the traveler followed the last light and the owl asked who goes there'.split(' ');
for(const words of [500,2000,5000,7500]){
  const script=Array.from({length:Math.ceil(words/10)},(_,i)=>({id:'c'+i,text:Array.from({length:10},(_,j)=>lorem[(i*7+j)%lorem.length]).join(' ')}));
  const heard=script.flatMap((c,i)=>c.text.split(' ').map((text,j)=>({text,start:i*5+j*.4,end:i*5+j*.4+.3})));
  const t=Date.now();let note='';
  try{const r=alignScript(script,heard);note=`${r.cues.length} cues placed, ${(r.cells/1e6).toFixed(1)}M cells`;}catch(e){note=e.message;}
  console.log(`align ${words} words (about ${Math.round(words/150)} min of speech): ${((Date.now()-t)/1000).toFixed(2)} s, ${note}, peak rss ${peak()} MB`);
}
console.log(`largest alignment allowed: ${Math.floor(Math.sqrt(MAX_CELLS))} words each side`);
await rm(dir,{recursive:true,force:true});
