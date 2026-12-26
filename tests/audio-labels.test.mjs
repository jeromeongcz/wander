// Types and tags of saved sounds: guessed from what a file is, changed by a person, and kept by its copies.
import test from 'node:test';
import assert from 'node:assert/strict';
import {app,until} from './helpers/app-fixtures.mjs';
import {wavOf} from './helpers/synthetic-recording.mjs';
import {audioTags,cleanTags,guessType} from '../app/shared/audio-labels.ts';

test('a type is guessed, and tags are cleaned',()=>{
  assert.deepEqual([[true,200],[false,30],[false,31]].map(([voice,seconds])=>guessType({voice,seconds})),['voice','intro','music']);
  assert.deepEqual(cleanTags([' action  BEATS','Action beats','Lolo']),['Action beats','Lolo']);
  for(const bad of ['Intro',[1],[' '],['x'.repeat(25)],audioTags.slice(0,9)])assert.equal(cleanTags(bad),null);
});
test('a sound is sorted, relabelled and trimmed with its labels, and bad labels change nothing',async t=>{
  const recognizer={status:async()=>({engine:{found:false},model:{installed:false},languages:[],download:{state:'idle'}})},f=await app(t,{recognizer}),api=f.url()+'/api/audio-production/library';
  const settled=()=>until(async()=>(await f.state()).jobs.every(j=>j.state!=='running'),'work did not finish',40000);
  const send=async(bytes,name)=>{const made=await(await fetch(api,{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':name},body:bytes})).json();await settled();return made;};
  const put=async(id,body)=>{const r=await fetch(api+'/'+id,{method:'PUT',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
  const list=async()=>(await f.get('/audio-production/library')).body,of=async id=>{const e=(await list()).find(x=>x.id===id);return [e.category,e.tags];};
  const beat=await send(wavOf([['tone',5]]),'Beat.wav'),song=await send(wavOf([['tone',31]]),'Song.wav'),voice=await send(wavOf([['quiet',1],['tone',7],['quiet',1]]),'Boses.wav');
  assert.deepEqual([beat.category,song.category,voice.category],['intro','music','intro']);
  assert.equal((await f.post(`/audio-production/library/${voice.id}/samples`,{start:1,end:7})).status,201);assert.deepEqual(await of(voice.id),['voice',[]],'a sample was cut from it, so it is a voice');
  assert.equal((await put(beat.id,{category:'effect',tags:['action beats','Lolo']})).status,200);assert.deepEqual(await of(beat.id),['effect',['Action beats','Lolo']]);
  for(const bad of [{},{category:'song'},{tags:'Intro'},{tags:['x'.repeat(25)]},{name:'New.wav',tags:[3]}])assert.equal((await put(beat.id,bad)).status,400);
  assert.equal((await list()).find(e=>e.id===beat.id).name,'Beat.wav');assert.deepEqual(await of(beat.id),['effect',['Action beats','Lolo']]);
  const {body:copy}=await f.post(`/audio-production/library/${beat.id}/trim`,{start:0,end:2});assert.deepEqual([copy.category,copy.tags],['effect',['Action beats','Lolo']]);
  await put(beat.id,{tags:[]});assert.deepEqual(await of(beat.id),['effect',[]]);assert.deepEqual(await of(copy.id),['effect',['Action beats','Lolo']]);
});
