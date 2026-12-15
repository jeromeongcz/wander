import assert from 'node:assert/strict';
import test from 'node:test';
import {wavSeconds,windowsSpeechCommand,runWindowsSpeech} from '../app/server/audio/windows-voice.mjs';

function wav(seconds,rate=22050){
  const data=Buffer.alloc(Math.round(seconds*rate*2)),head=Buffer.alloc(44);
  head.write('RIFF',0);head.writeUInt32LE(36+data.length,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(1,22);
  head.writeUInt32LE(rate,24);head.writeUInt32LE(rate*2,28);head.writeUInt16LE(2,32);head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(data.length,40);
  return Buffer.concat([head,data]);
}
test('the length of a WAV file is read from its own format, not assumed',()=>{
  assert.equal(wavSeconds(wav(2,22050)),2);
  assert.equal(wavSeconds(wav(1.5,16000)),1.5);
  assert.throws(()=>wavSeconds(Buffer.from('nope')),/WAV/);
});
test('Windows speech runs PowerShell on a script file with fixed arguments, never with the text on the command line',()=>{
  const [bin,args]=windowsSpeechCommand('C:\\t\\run.ps1','C:\\t\\a.ssml','C:\\t\\a.wav',2);
  assert.equal(bin,'powershell.exe');
  assert.deepEqual(args,['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File','C:\\t\\run.ps1','-Ssml','C:\\t\\a.ssml','-Wav','C:\\t\\a.wav','-Rate','2']);
});
test('Windows speech refuses to run anywhere else, and says so',async()=>{
  if(process.platform==='win32')return;
  await assert.rejects(runWindowsSpeech('Hello.','win:Microsoft Zira Desktop',new AbortController().signal),/Windows/);
});

// Runs only on Windows (the CI Windows job): a real voice, a real WAV and real word timings.
test('on Windows an installed voice speaks a line with word timings',{skip:process.platform!=='win32'&&'Windows only'},async()=>{
  const {installedWindowsVoices}=await import('../app/server/audio/windows-voice.mjs');
  const voice=installedWindowsVoices()[0];
  assert.ok(voice,'at least one English Windows voice is installed');
  const result=await runWindowsSpeech('The lantern glowed softly.',voice.id,new AbortController().signal,{pace:1,pause:200});
  assert.ok(result.duration>.5&&result.duration<10);
  assert.ok(result.words.length>=3,'word timings were reported');
  assert.ok(result.words.every((w,i)=>i===0||w.start>=result.words[i-1].start));
});
