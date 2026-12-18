import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm,mkdir,writeFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRecognizer,parseWords,MODEL} from '../app/server/audio/recognizer.mjs';

const tmp=async t=>{const dir=await mkdtemp(join(tmpdir(),'wanderer-asr-'));t.after(()=>rm(dir,{recursive:true,force:true}));return dir;};

test('whisper.cpp JSON becomes timed words, dropping markers',()=>{
  const words=parseWords({transcription:[{offsets:{from:0,to:400},text:' The'},{offsets:{from:400,to:900},text:' forest'},{offsets:{from:900,to:900},text:'[_BEG_]'},{offsets:{from:1000,to:900},text:' bad'}]});
  assert.deepEqual(words,[{text:'The',start:0,end:.4},{text:'forest',start:.4,end:.9}]);
});

test('with no binary and no model it reports what is missing and downloads nothing',async t=>{
  const dir=await tmp(t);let fetched=0;
  const r=createRecognizer({dir,exec:async()=>{throw Object.assign(new Error('nope'),{code:127});},fetchFile:async()=>{fetched++;},env:{}});
  const s=await r.status();
  assert.equal(s.ready,false);assert.equal(s.engine.found,false);assert.equal(s.model.installed,false);
  assert.equal(s.model.file,'ggml-small.bin');assert.match(s.model.source,/^https:\/\/huggingface\.co\//);
  await assert.rejects(r.recognize('x.wav',{language:'English'}),/not installed/);
  await assert.rejects(r.install({}),/Confirm the model file/);
  assert.equal(fetched,0);
});

test('a confirmed install streams to a part file, checks the size and keeps nothing when it is wrong',async t=>{
  const dir=await tmp(t);
  const small=new Response(new Uint8Array(2000),{headers:{'content-length':'2000'}});
  const r=createRecognizer({dir,exec:async()=>({out:'',err:''}),fetchFile:async()=>small,env:{}});
  const plan=r.modelPlan(MODEL.id,'install');
  await r.install({confirm:MODEL.file,planId:plan.planId,licenseAcknowledged:true});
  for(let i=0;i<50&&(await r.status()).download.state==='downloading';i++)await new Promise(x=>setTimeout(x,50));
  const s=await r.status();
  assert.equal(s.download.state,'failed');assert.match(s.download.detail,/unexpected size/);assert.equal(s.model.installed,false);
  assert.deepEqual(await readdir(join(dir,'models','whisper')),[],'no partial file remains');
});

test('an unsupported language is refused before anything runs',async t=>{
  const dir=await tmp(t);await mkdir(join(dir,'m'));await writeFile(join(dir,'m','model.bin'),Buffer.alloc(2_000_000));
  const r=createRecognizer({dir,exec:async()=>({out:'',err:''}),env:{WANDERHUB_WHISPER_MODEL:join(dir,'m','model.bin')}});
  await assert.rejects(r.recognize('x.wav',{language:'Japanese'}),/English and Filipino/);
  assert.equal((await r.status()).model.usesOwnFile,true);
});

test('progress printed by whisper.cpp is passed on as a fraction while it runs',async t=>{
  const dir=await tmp(t);await mkdir(join(dir,'m'));await writeFile(join(dir,'m','model.bin'),Buffer.alloc(2_000_000));
  const {wavOf}=await import('./helpers/synthetic-recording.mjs');
  await writeFile(join(dir,'in.wav'),wavOf([['tone',1]]));
  const seen=[];
  const r=createRecognizer({dir,env:{WANDERHUB_WHISPER_MODEL:join(dir,'m','model.bin')},exec:async(command,args,options)=>{
    if(args.includes('--help'))return {out:'',err:''};
    for(const p of [10,55,100])options.onError?.(`whisper_print_progress_callback: progress = ${p}%\n`);
    await writeFile(args[args.indexOf('-of')+1]+'.json',JSON.stringify({transcription:[{offsets:{from:0,to:500},text:' hello'}]}));
    return {out:'',err:''};
  }});
  const heard=await r.recognize(join(dir,'in.wav'),{language:'English',onProgress:x=>seen.push(x)});
  assert.deepEqual(seen,[.1,.55,1]);assert.deepEqual(heard.words,[{text:'hello',start:0,end:.5}]);
});
