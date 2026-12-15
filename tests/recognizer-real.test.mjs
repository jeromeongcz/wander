import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRecognizer} from '../app/server/audio/recognizer.mjs';
import {alignScript,cutBetween} from '../app/shared/word-align.ts';
import {analyseFile} from '../app/server/audio/source-analysis.mjs';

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

test('real whisper.cpp timing: cue times are within a second of the measured speech, and every cut falls in silence outside true speech',{skip:!model||process.platform!=='darwin'},async ctx=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-real-acc-'));ctx.after(()=>rm(dir,{recursive:true,force:true}));
const lines=[['Samantha','The forest grew quiet as the traveler followed the last light.'],['Daniel','Who goes there, asked the old owl from the branch.'],['Samantha','Only the wind, whispered the traveler.'],['Daniel','Then follow me, said the owl, and I will show you the river.'],['Moira','The river was wider than any road she had ever walked.'],['Daniel','Cross it before the moon rises, and do not look back.']];
  const gaps=[.9,.6,1.2,.5,.8,.7];
  const clips=[];
  lines.forEach(([voice,text],i)=>{const aiff=join(dir,i+'.aiff'),wav=join(dir,i+'.wav');execFileSync('say',['-v',voice,'-o',aiff,text]);execFileSync('ffmpeg',['-v','error','-i',aiff,'-ar','24000','-ac','1','-y',wav]);clips.push(wav);});
  const dur=wav=>+execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',wav]).toString();
  // Build the recording with exact placement: each clip starts at a known offset.
  let t=.5;const placed=[];
  const inputs=[];const filters=[];
  clips.forEach((c,i)=>{placed.push({start:t,dur:dur(c)});inputs.push('-i',c);filters.push(`[${i}:a]adelay=${Math.round(t*1000)}|${Math.round(t*1000)}[a${i}]`);t+=dur(c)+gaps[i];});
  const all=join(dir,'all.wav');
  execFileSync('ffmpeg',['-v','error',...inputs,'-filter_complex',filters.join(';')+';'+clips.map((_,i)=>`[a${i}]`).join('')+`amix=inputs=${clips.length}:normalize=0:duration=longest`,'-ar','24000','-ac','1','-y',all]);
  const total=dur(all);
  // Independent truth: speech extent of each clip by FFmpeg silence detection on the clip alone.
  const truth=[];
  for(let i=0;i<clips.length;i++){const a=await analyseFile(clips[i],{duration:placed[i].dur});const s=a.silences;
    const lead=s.find(x=>x.start<=.01)?.end??0,tail=s.find(x=>x.end>=placed[i].dur-.01)?.start??placed[i].dur;
    truth.push({from:placed[i].start+lead,to:placed[i].start+tail});}
  const r=createRecognizer({dir});
  const heard=await r.recognize(all,{language:'English'});
  const res=alignScript(lines.map(([,text],i)=>({id:'c'+i,text})),heard.words);
  const whole=await analyseFile(all,{duration:total});
  
  let worst=0;
  res.cues.forEach(c=>{const tr=truth[+c.sequenceId.slice(1)];worst=Math.max(worst,Math.abs(c.start-tr.from),Math.abs(c.end-tr.to));});
  assert.equal(res.unmatched.length,0);
  assert.ok(worst<1,'worst cue time error '+worst);
  const order=[...res.cues].sort((a,b)=>a.start-b.start);
  order.slice(0,-1).forEach((c,i)=>{const g=cutBetween(c,order[i+1],whole.silences);
    assert.ok(g.trusted,'a cut between cues '+(i+1)+' and '+(i+2)+' is in measured silence');
    assert.ok(g.at>=truth[+c.sequenceId.slice(1)].to&&g.at<=truth[+order[i+1].sequenceId.slice(1)].from,'the cut does not touch true speech');});
  });
