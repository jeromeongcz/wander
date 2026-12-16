// Story DNA from video and audio references. ffmpeg is real; speech recognition and the AI provider are fakes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { app, until } from './helpers/app-fixtures.mjs';

const make=(name,args)=>{
  const dir=mkdtempSync(join(tmpdir(),'wanderhub-dna-fixture-')),path=join(dir,name);
  try{execFileSync(process.env.HYPERFRAMES_FFMPEG_PATH||'ffmpeg',['-v','error',...args,path]);return readFileSync(path);}finally{rmSync(dir,{recursive:true,force:true});}
};
const tone=['-f','lavfi','-i','sine=frequency=330:duration=2'];
const wav=make('a.wav',tone);
const mp4=make('a.mp4',['-f','lavfi','-i','color=s=64x64:d=2',...tone,'-c:v','mpeg4','-c:a','aac','-shortest']);
const silentVideo=make('s.mp4',['-f','lavfi','-i','color=s=64x64:d=1','-c:v','mpeg4']);
const words=text=>text.split(' ').map((w,i)=>({text:w,start:i,end:i+0.8}));

function recognizer({ready=true}={}){
  const r={calls:[],text:'The town had one rule.',fail:null,hold:null,
    status:async()=>({engine:{name:'whisper.cpp',found:true,hint:null},model:{installed:ready},download:{state:'idle'},languages:['English','Filipino'],ready}),
    recognize:async(path,{language,signal,onProgress})=>{
      r.calls.push(language);
      if(r.hold)await new Promise((resolve,reject)=>{signal.addEventListener('abort',()=>reject(new Error('aborted')));void r.hold.then(resolve);});
      if(r.fail)throw new Error(r.fail);
      onProgress?.(0.5);
      return {engine:'whisper.cpp',model:'whisper-small',language,words:words(r.text)};
    },
    install:async()=>({}),cancelInstall:()=>({}),close(){}};
  return r;
}
async function setup(t,options){
  const r=recognizer(options),f=await app(t,{recognizer:r,creativeAdapters:{Codex:{catalog:async()=>[{id:'m',label:'M',reasoning:['default']}],generate:async()=>{throw new Error('not used');}}}});
  const id=(await f.post('/discovery/dna',{name:'Videos'})).body.id;
  const base='/discovery/dna/'+id;
  const upload=async(bytes,name,{language='English',type='video/mp4',profile=id}={})=>{
    const res=await fetch(f.url()+'/api/discovery/dna/'+profile+'/media',{method:'POST',headers:{'x-wanderer':'1','content-type':type,'x-file-name':encodeURIComponent(name),...(language?{'x-language':language}:{})},body:bytes});
    return {status:res.status,body:await res.json()};
  };
  const read=async(p=id)=>(await f.get('/discovery/dna/'+p)).body;
  const settled=()=>until(async()=>{const p=await read();return p.references.every(x=>!['queued','transcribing'].includes(x.media?.state))?p:null;},'transcription did not finish');
  const del=path=>fetch(f.url()+'/api'+base+path,{method:'DELETE',headers:{'x-wanderer':'1'}}).then(async x=>({status:x.status,body:await x.json()}));
  const files=()=>{try{return readdirSync(join(f.dir,'story-dna'));}catch{return [];}};
  return {f,r,id,base,upload,read,settled,del,files,at:(path,body)=>f.post(base+path,body)};
}

test('a video is uploaded, transcribed locally and becomes a reference with timed lines',async t=>{
  const s=await setup(t);
  assert.equal((await s.upload(mp4,'Glowing town.mp4')).status,201);
  const [ref]=(await s.settled()).references;
  assert.deepEqual([ref.title,ref.text,ref.media.kind,ref.media.state,ref.media.language,ref.media.hasFile],['Glowing town','The town had one rule.','video','ready','English',true]);
  assert.ok(ref.media.duration>1.5&&ref.media.duration<3);
  assert.deepEqual(ref.media.lines,[{start:0,text:'The town had one rule.'}]);
  const jobs=(await s.f.state()).jobs.filter(j=>j.name==='Transcribing reference');
  assert.deepEqual(jobs.map(j=>j.state),['completed']);
});

test('an audio recording is an audio reference, in Filipino when asked',async t=>{
  const s=await setup(t);
  assert.equal((await s.upload(wav,'kwento.wav',{language:'Filipino',type:'audio/wav'})).status,201);
  const [ref]=(await s.settled()).references;
  assert.deepEqual([ref.media.kind,ref.media.language,s.r.calls],['audio','Filipino',['Filipino']]);
});

test('the language has to be chosen, and nothing is stored without one',async t=>{
  const s=await setup(t);
  for(const language of [null,'Klingon'])assert.equal((await s.upload(wav,'a.wav',{language,type:'audio/wav'})).status,400);
  assert.equal((await s.read()).references.length,0);
  assert.deepEqual(s.files(),[]);
});

test('without the speech model an upload is refused with the reason',async t=>{
  const s=await setup(t,{ready:false});
  const res=await s.upload(wav,'a.wav',{type:'audio/wav'});
  assert.equal(res.status,409);
  assert.match(res.body.error,/speech model/);
});

test('a file that is not media, or has no sound, is refused and not kept',async t=>{
  const s=await setup(t);
  assert.equal((await s.upload(Buffer.from('just some words, long enough to be sniffed properly'),'notes.mp4')).status,415);
  const silent=await s.upload(silentVideo,'silent.mp4');
  assert.equal(silent.status,422);
  assert.match(silent.body.error,/no audio/);
  assert.deepEqual(s.files(),[]);
});

test('a failed transcription says why and can be retried without uploading again',async t=>{
  const s=await setup(t);
  s.r.fail='whisper fell over';
  await s.upload(wav,'a.wav',{type:'audio/wav'});
  let [ref]=(await s.settled()).references;
  assert.deepEqual([ref.media.state,ref.media.detail,ref.text],['failed','whisper fell over','']);
  s.r.fail=null;
  assert.equal((await s.at(`/references/${ref.id}/transcribe`,{language:'English'})).status,202);
  [ref]=(await s.settled()).references;
  assert.deepEqual([ref.media.state,ref.text],['ready','The town had one rule.']);
});

test('one failure does not disturb the other references',async t=>{
  const s=await setup(t);
  await s.upload(wav,'good.wav',{type:'audio/wav'});
  await s.settled();
  s.r.fail='no luck';
  await s.upload(mp4,'bad.mp4');
  const refs=(await s.settled()).references;
  assert.deepEqual(refs.map(x=>[x.title,x.media.state]),[['good','ready'],['bad','failed']]);
});

test('a running transcription can be cancelled',async t=>{
  const s=await setup(t);
  s.r.hold=new Promise(()=>{});
  await s.upload(wav,'a.wav',{type:'audio/wav'});
  const ref=await until(async()=>{const x=(await s.read()).references[0];return x.media.state==='transcribing'?x:null;},'did not start');
  assert.equal((await s.at(`/references/${ref.id}/cancel`,{})).status,200);
  assert.equal((await s.settled()).references[0].media.state,'cancelled');
});

test('the same recording in the same language is not transcribed twice',async t=>{
  const s=await setup(t);
  await s.upload(wav,'a.wav',{type:'audio/wav'});
  await s.settled();
  const other=(await s.f.post('/discovery/dna',{name:'Second'})).body.id;
  assert.equal((await s.upload(wav,'a again.wav',{type:'audio/wav',profile:other})).status,201);
  const twin=await until(async()=>{const x=(await s.read(other)).references[0];return x.media.state==='ready'?x:null;},'cached transcript not used');
  assert.equal(twin.text,'The town had one rule.');
  assert.equal(s.r.calls.length,1);
  assert.equal(s.files().length,1,'the file is stored once');
});

test('the same file twice in one profile is refused',async t=>{
  const s=await setup(t);
  await s.upload(wav,'a.wav',{type:'audio/wav'});
  await s.settled();
  const again=await s.upload(wav,'copy.wav',{type:'audio/wav'});
  assert.equal(again.status,409);
  assert.match(again.body.error,/already in this profile/);
});

test('transcribing again never replaces corrections unless that is asked for',async t=>{
  const s=await setup(t);
  await s.upload(wav,'a.wav',{type:'audio/wav'});
  let [ref]=(await s.settled()).references;
  await s.at('/references/'+ref.id,{text:'The town had one law.'});
  const refused=await s.at(`/references/${ref.id}/transcribe`,{language:'Filipino'});
  assert.equal(refused.status,409);
  assert.match(refused.body.error,/corrections/);
  s.r.text='Isang batas lamang.';
  assert.equal((await s.at(`/references/${ref.id}/transcribe`,{language:'Filipino',replaceCorrections:true})).status,202);
  [ref]=(await s.settled()).references;
  assert.deepEqual([ref.text,ref.edited,ref.media.language],['Isang batas lamang.',false,'Filipino']);
});

test('a media reference with no transcript yet is not part of a build',async t=>{
  const s=await setup(t);
  s.r.hold=new Promise(()=>{});
  await s.f.post('/ai/routes',{default:{provider:'Codex',model:'m',reasoning:'default'},overrides:{}});
  await s.upload(wav,'a.wav',{type:'audio/wav'});
  const res=await s.at('/build',{});
  assert.equal(res.status,400);
  assert.match(res.body.error,/at least one/);
});

test('the file can be deleted while the transcript stays',async t=>{
  const s=await setup(t);
  await s.upload(wav,'a.wav',{type:'audio/wav'});
  let [ref]=(await s.settled()).references;
  assert.equal((await s.del(`/references/${ref.id}/media`)).status,200);
  [ref]=(await s.read()).references;
  assert.deepEqual([ref.text,ref.media.hasFile],['The town had one rule.',false]);
  assert.deepEqual(s.files(),[]);
  assert.equal((await s.at(`/references/${ref.id}/transcribe`,{language:'English'})).status,409);
});

test('a shared file is only deleted with the last reference that uses it',async t=>{
  const s=await setup(t);
  await s.upload(wav,'a.wav',{type:'audio/wav'});
  await s.settled();
  const copy=(await s.at('/duplicate',{})).body.id;
  assert.equal((await s.read(copy)).references[0].media.state,'ready');
  const ref=(await s.read()).references[0];
  assert.equal((await s.del('/references/'+ref.id)).status,200);
  assert.equal(s.files().length,1);
  assert.equal((await fetch(s.f.url()+'/api/discovery/dna/'+copy,{method:'DELETE',headers:{'x-wanderer':'1'}})).status,200);
  assert.deepEqual(s.files(),[]);
});

test('a transcription cut off by a restart says so and can be retried',async t=>{
  const s=await setup(t);
  s.r.hold=new Promise(()=>{});
  await s.upload(wav,'a.wav',{type:'audio/wav'});
  await until(async()=>(await s.read()).references[0].media.state==='transcribing','did not start');
  await s.f.stop();s.r.hold=null;await s.f.restart();
  let [ref]=(await s.read()).references;
  assert.ok(['failed','cancelled'].includes(ref.media.state),ref.media.state);
  assert.equal((await s.at(`/references/${ref.id}/transcribe`,{language:'English'})).status,202);
  [ref]=(await s.settled()).references;
  assert.equal(ref.media.state,'ready');
});
