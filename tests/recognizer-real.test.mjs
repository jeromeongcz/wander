import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRecognizer} from '../app/server/audio/recognizer.mjs';
import {alignScript} from '../app/shared/word-align.ts';

// Runs only with a real whisper.cpp model on this computer: WANDERHUB_WHISPER_MODEL=/path/to/ggml-small.bin (macOS, uses the system voice to make speech).
const model=process.env.WANDERHUB_WHISPER_MODEL;
test('real whisper.cpp hears system-voice speech and the aligner places each line',{skip:!model||process.platform!=='darwin'},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-real-asr-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const lines=['The forest grew quiet as the traveler followed the last light.','Who goes there, asked the old owl.','Only the wind, whispered the traveler.'];
  const parts=lines.map((line,i)=>{const aiff=join(dir,i+'.aiff'),wav=join(dir,i+'.wav');execFileSync('say',['-o',aiff,line]);execFileSync('ffmpeg',['-v','error','-i',aiff,'-ar','22050','-ac','1','-y',wav]);return wav;});
  const joined=join(dir,'all.wav');
  execFileSync('ffmpeg',['-v','error',...parts.flatMap(p=>['-i',p]),'-filter_complex',parts.map((_,i)=>`[${i}:a]apad=pad_dur=1.2[a${i}]`).join(';')+';'+parts.map((_,i)=>`[a${i}]`).join('')+`concat=n=${parts.length}:v=0:a=1`,'-y',joined]);
  const r=createRecognizer({dir});
  const heard=await r.recognize(joined,{language:'English'});
  assert.ok(heard.words.length>=15,'words: '+heard.words.map(w=>w.text).join(' '));
  const {cues,unmatched}=alignScript(lines.map((text,id)=>({id:'c'+id,text})),heard.words);
  assert.deepEqual(unmatched,[]);
  assert.ok(cues.every(c=>c.confidence>=.7),JSON.stringify(cues));
  assert.ok(cues[0].start<cues[1].start&&cues[1].start<cues[2].start);
});
