import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoiceRouter} from '../app/server/audio-production/engines/voice-router.mjs';

const profiles={forGeneration(id){
  if(id==='local')return {engine:'zonos3-mini'};
  if(id==='studio')return {engine:'voicestudio',modelId:'org/model',modelVersion:'v1',externalProfileId:'profile',settings:{profileName:'Voice',transcript:'hello',modelEngine:'tts'}};
  throw new Error('Unapproved');
}};

test('video voices use their pinned engine and preserve callback order',async()=>{
  const calls=[];
  const router=createVoiceRouter({profiles,probeAudio:async()=>({format:{duration:'1.25'}}),
    local:{statusAll:async()=>[{state:'ready'}],speakLines:async({lines,onLine})=>{calls.push('local');for(let i=0;i<lines.length;i++)await onLine(i,{engine:'ZONOS3-Mini'});}},
    studio:{assertProfileMatches:async p=>calls.push(p.id),assertModelActive:async p=>calls.push(p.repoId),speak:async p=>{calls.push(p.model);return {bytes:Buffer.from('wav')};}}});
  const results=[];
  await router.speakLines({lines:[{versionId:'local',text:'A'},{versionId:'studio',text:'B'},{versionId:'local',text:'C'}],onLine:async(i,r)=>results.push([i,r.engine])});
  assert.deepEqual(results,[[0,'ZONOS3-Mini'],[1,'VoiceStudio'],[2,'ZONOS3-Mini']]);
  assert.deepEqual(calls,['local','profile','org/model','tts','local']);
});

test('missing or mismatched external voice never falls back to local',async()=>{
  let localCalls=0;
  const router=createVoiceRouter({profiles,local:{speakLines:async()=>localCalls++},
    studio:{assertProfileMatches:async()=>{},assertModelActive:async()=>{throw new Error('Model changed');}}});
  await assert.rejects(router.speakLines({lines:[{versionId:'studio',text:'hello'}],onLine:async()=>{}}),/Model changed/);
  assert.equal(localCalls,0);
});
