import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {wavOf} from './helpers/synthetic-recording.mjs';
import {analyseFile,parseSilences,parseLevels,peaksFrom} from '../app/server/audio/source-analysis.mjs';

test('silences and levels are read from FFmpeg output',()=>{
  const log='[silencedetect @ 0x1] silence_start: 2.001\n[silencedetect @ 0x1] silence_end: 3.5 | silence_duration: 1.499\n[silencedetect @ 0x1] silence_start: 9.5\n[Parsed_volumedetect_1 @ 0x2] mean_volume: -20.5 dB\n[Parsed_volumedetect_1 @ 0x2] max_volume: -0.0 dB\n';
  assert.deepEqual(parseSilences(log,10),[{start:2.001,end:3.5},{start:9.5,end:10}],'a silence to the end of the file is closed at the duration');
  assert.deepEqual(parseLevels(log),{meanDb:-20.5,peakDb:-0});
  assert.equal(parseLevels('nothing').peakDb,null);
});

test('peaks are the loudest sample in each slice',()=>{
  const pcm=Buffer.alloc(8);pcm.writeInt16LE(16384,0);pcm.writeInt16LE(-32768,2);pcm.writeInt16LE(0,4);pcm.writeInt16LE(8192,6);
  assert.deepEqual(peaksFrom(pcm,2),[1,.25]);
});

test('a known recording: silences, duration-bound levels and the waveform outline are measured',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-analysis-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'known.wav');
  await writeFile(file,wavOf([['tone',1.5],['quiet',1],['tone',2],['quiet',.6],['tone',1]]));
  const a=await analyseFile(file,{duration:6.1});
  assert.equal(a.silences.length,2);
  assert.ok(Math.abs(a.silences[0].start-1.5)<.08&&Math.abs(a.silences[0].end-2.5)<.08,JSON.stringify(a.silences));
  assert.ok(Math.abs(a.silences[1].start-4.5)<.08&&Math.abs(a.silences[1].end-5.1)<.08);
  assert.equal(a.clipping,false);
  assert.ok(a.peakDb<-3&&a.peakDb>-9,'a half-scale tone peaks near -6 dB: '+a.peakDb);
  assert.ok(a.peaks.length>100&&Math.max(...a.peaks)>.4);
  const loud=join(dir,'loud.wav');await writeFile(loud,wavOf([['tone',1]],24000,1));
  assert.equal((await analyseFile(loud,{duration:1})).clipping,true,'a full-scale tone is flagged');
});
