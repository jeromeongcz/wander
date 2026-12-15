import assert from 'node:assert/strict';
import {until,job} from './app-fixtures.mjs';

// Local speech is not available on every machine, so tests give narration a recording: a plain generated tone.
function toneWav(seconds,rate=16000){
  const samples=Math.round(seconds*rate),data=Buffer.alloc(44+samples*2);
  data.write('RIFF',0);data.writeUInt32LE(36+samples*2,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);
  data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28);data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(samples*2,40);
  for(let i=0;i<samples;i++)data.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*220*i/rate)),44+i*2);
  return data;
}

/** Upload a recording and assign it to a speech cue, the way a user does. */
export async function recordCue(f,setup,sequenceId,seconds=4){
  const sheet=(await f.get(setup.scope)).body,shot=sheet.shots.find(q=>q.sequences.some(s=>s.id===sequenceId));
  const uploaded=await fetch(f.url()+'/api/scenes/'+shot.localSceneId+'/sound/import/voice',{method:'POST',headers:{'Content-Type':'audio/wav','X-Wanderer':'1','X-File-Name':'voice.wav'},body:toneWav(seconds)});
  assert.equal(uploaded.status,201,await uploaded.clone().text());
  const made=await f.post(setup.scope+'/audio',{sequenceId,sourceId:(await uploaded.json()).id});
  assert.equal(made.status,202,JSON.stringify(made.body));
  await until(async()=>(await job(f,made.body.id))?.state!=='running','the recording was not assigned',60000);
  assert.equal((await job(f,made.body.id)).state,'completed');
}
