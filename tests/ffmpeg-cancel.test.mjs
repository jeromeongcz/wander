// Stopping FFmpeg. Windows refuses to delete a file that a program still has open, so a cancel counts only once FFmpeg has let go of it.
import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {run as enhanceRun} from '../app/server/audio-production/enhance.mjs';
import {run as analysisRun} from '../app/server/audio/source-analysis.mjs';
import {app,until} from './helpers/app-fixtures.mjs';
import {wavOf} from './helpers/synthetic-recording.mjs';

const long=out=>['-f','lavfi','-i','sine=duration=36000:sample_rate=48000','-c:a','pcm_s16le','-f','wav','-y',out];
for(const [name,run] of [['the enhancer and mixer',(args,signal)=>enhanceRun(args,signal)],['the recording analysis',(args,signal)=>analysisRun(['-nostdin','-v','error',...args],{signal})]])
  test(`the file is free as soon as a cancel is reported: ${name}`,async t=>{
    const dir=await mkdtemp(join(tmpdir(),'ffmpeg-cancel-'));t.after(()=>rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100}));
    for(let i=0;i<8;i++){
      const out=join(dir,i+'.wav'),controller=new AbortController(),work=run(long(out),controller.signal);work.catch(()=>{});
      await until(async()=>(await stat(out).catch(()=>null))?.size>0,'FFmpeg wrote nothing');
      controller.abort();
      await assert.rejects(work,{name:'AbortError'});
      await rm(out);
    }
  });
test('a program that is not there is reported, not waited for',async()=>{
  const before=process.env.HYPERFRAMES_FFMPEG_PATH;process.env.HYPERFRAMES_FFMPEG_PATH=join(tmpdir(),'no-such-ffmpeg');
  try{await assert.rejects(enhanceRun(['-version']),{code:'ENOENT'});}finally{if(before===undefined)delete process.env.HYPERFRAMES_FFMPEG_PATH;else process.env.HYPERFRAMES_FFMPEG_PATH=before;}
});

const recognizer={status:async()=>({engine:{found:false},model:{installed:false},languages:[],download:{state:'idle'}})};
test('cancelling an enhancement and a mix ends their jobs',async t=>{
  const f=await app(t,{recognizer});
  const send=async(name,parts)=>(await (await fetch(f.url()+'/api/audio-production/library',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':name},body:wavOf(parts,48000,.3)})).json()).id;
  const settled=()=>until(async()=>(await f.state()).jobs.every(j=>j.state!=='running'),'work did not finish',40_000);
  const voice=await send('voice.wav',[['tone',90]]),bed=await send('bed.wav',[[330,90]]);await settled();
  const stopAt=async(start,stop,stage)=>{
    const begun=await f.post(start.path,start.body);assert.equal(begun.status,202,JSON.stringify(begun.body));
    const job=async()=>(await f.state()).jobs.find(j=>j.id===begun.body.jobId);
    await until(async()=>(await job()).stage===stage,'never reached '+stage,20_000);
    assert.equal((await f.post(stop,{})).status<300,true);
    assert.equal((await until(async()=>{const j=await job();return j.state!=='running'&&j;},'the job never ended')).state,'cancelled');
  };
  const enhance=`/audio-production/library/${voice}/enhance`;
  await stopAt({path:enhance,body:{preset:'loudness'}},enhance+'/cancel','Processing');
  await stopAt({path:'/audio-production/mixes',body:{voiceId:voice,musicId:bed,rights:{confirmed:true,statement:'I made this music and may use it.'}}},'/audio-production/mixes/cancel','Mixing');
});
