// Voice comparison: the same three passages in every installed English system voice, plain and with directed pace and pauses.
// Usage: node benchmarks/voices/audition.mjs <output-folder>
// It writes WAV samples, results.csv (length and time to make each) and ratings.md for a blind 1-5 rating. It installs and downloads nothing.
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {voiceOptions,auditionSpeech} from '../../app/server/sequence/audio.mjs';

const out=process.argv[2];
if(!out){console.error('Give an output folder.');process.exit(2);}
const passages={
  calm:'The forest grew quiet as the traveler followed the last light. Somewhere ahead, a lantern glowed, small and warm, in the window of the village.',
  tense:'Mira stopped at the gate of Bantay Hill. "Who goes there?" asked the old guard. The wind carried the smell of rain, and the river, black and fast, roared below.',
  exchange:'"You came back," said Lola Ines. "I told you I would," Tomas answered. "Then sit," she said, "and let me tell you what the mountain remembers."',
};
const variants={plain:{pace:1,pause:0},directed:{pace:.9,pause:350}};
const voices=voiceOptions().filter(v=>v.quality&&!/^cmu_us_/.test(v.id));
await mkdir(out,{recursive:true});
const rows=['voice,quality,passage,variant,seconds,make_ms'],sheet=[];
let n=0;
for(const voice of voices){
  for(const [name,text] of Object.entries(passages)){
    for(const [variant,delivery] of Object.entries(variants)){
      if(variant==='plain'&&name!=='calm')continue;
      const started=Date.now();
      try{
        const {bytes,duration}=await auditionSpeech(voice.id,text,delivery,AbortSignal.timeout(30_000));
        const file=String(++n).padStart(3,'0')+'-'+voice.id.replace(/[^\w]+/g,'-').replace(/^-|-$/g,'')+'-'+name+'-'+variant+'.wav';
        await writeFile(join(out,file),bytes);
        rows.push([JSON.stringify(voice.label),voice.quality,name,variant,duration.toFixed(2),Date.now()-started].join(','));
        sheet.push(`| ${file} | ${voice.label} | ${name} / ${variant} | | | |`);
      }catch(e){rows.push([JSON.stringify(voice.label),voice.quality,name,variant,'FAILED',JSON.stringify(e.message)].join(','));}
    }
  }
}
await writeFile(join(out,'results.csv'),rows.join('\n')+'\n');
await writeFile(join(out,'ratings.md'),`# Voice ratings\n\nListen without looking at the voice name if you can. Rate 1 (robotic) to 5 (natural).\n\n| File | Voice | Passage / variant | Naturalness 1-5 | Pronunciation 1-5 | Notes |\n| --- | --- | --- | --- | --- | --- |\n${sheet.join('\n')}\n`);
console.log(`${n} samples from ${voices.length} voices written to ${out}`);
