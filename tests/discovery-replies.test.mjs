// Story Discovery replies, against a fake provider: no real request is ever made.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { app, until } from './helpers/app-fixtures.mjs';
import { CreativeError } from '../app/server/creative/providers.mjs';

const card=(title,more={})=>({title,premise:title+' premise.',genre:'Mystery',hook:title+' hook.',type:'Fiction',details:'',durationSeconds:45,revises:0,...more});
const three={reply:'Three directions.',cards:[card('The Tide Ledger'),card('Salt Choir'),card('The Keeper Below')]};
const codex={provider:'Codex',model:'fixture-model',reasoning:'default'};
const key='Codex|fixture-model|default';

function provider(){
  const p={prompts:[],answer:async()=>structuredClone(three)};
  p.adapters={Codex:{catalog:async()=>[{id:'fixture-model',label:'Fixture',reasoning:['default','low']}],
    generate:async(route,prompt,schema,max,signal)=>{p.prompts.push(prompt);p.schema=schema;
      return {result:await p.answer(signal),actualModel:'fixture-model',actualReasoning:null,usage:{input:120,output:80,reasoning:null}};}}};
  return p;
}
async function setup(t,{route=true}={}){
  const p=provider(),f=await app(t,{creativeAdapters:p.adapters});
  if(route)assert.equal((await f.post('/ai/routes',{default:codex,overrides:{}})).status,200);
  const read=async id=>(await fetch(f.url()+'/api/discovery/conversations/'+id)).json();
  const start=async text=>(await f.post('/discovery/conversations',{text,clientKey:randomUUID()})).body.id;
  const say=(id,text)=>f.post(`/discovery/conversations/${id}/messages`,{text,clientKey:randomUUID()});
  const ask=(id,body={})=>f.post(`/discovery/conversations/${id}/reply`,{mode:'auto',confirmRoute:key,...body});
  const job=async id=>(await f.state()).jobs.find(j=>j.id===id);
  const finished=id=>until(async()=>{const j=await job(id);return j&&j.state!=='running'?j:null;},'job did not finish');
  const answered=async(id,body)=>{const r=await ask(id,body);assert.equal(r.status,202,JSON.stringify(r.body));return finished(r.body.jobId);};
  const held=()=>{let release;const gate=new Promise(resolve=>{release=resolve;});
    p.answer=signal=>new Promise((resolve,reject)=>{signal.addEventListener('abort',()=>reject(new Error('aborted')));void gate.then(()=>resolve(structuredClone(three)));});
    return release;};
  return {f,p,read,start,say,ask,job,finished,answered,held};
}

test('a reply is confirmed once, saved as numbered story cards and reported as a job',async t=>{
  const s=await setup(t),id=await s.start('Ideas about a lighthouse');
  const unconfirmed=await s.f.post(`/discovery/conversations/${id}/reply`,{mode:'auto'});
  assert.equal(unconfirmed.status,409);
  assert.equal(s.p.prompts.length,0,'nothing is sent before the user confirms');
  const job=await s.answered(id);
  assert.equal(job.state,'completed');
  assert.deepEqual([job.process,job.name,job.route.provider],['discovery','Story Discovery','Codex']);
  const talk=await s.read(id);
  const reply=talk.messages[1];
  assert.deepEqual([reply.role,reply.origin,reply.content],['assistant','ai','Three directions.']);
  assert.deepEqual(reply.cards.map(c=>[c.number,c.title]),[[1,'The Tide Ledger'],[2,'Salt Choir'],[3,'The Keeper Below']]);
  assert.deepEqual(reply.usage,{input:120,output:80,reasoning:null});
  assert.equal(talk.confirmedRoute,key);
  assert.ok((await s.f.state()).notices.some(n=>n.job_id===job.id&&n.title==='Story ideas ready'));
  assert.equal((await s.f.state()).projects.length,0);
  await s.say(id,'More like the second.');
  assert.equal((await s.f.post(`/discovery/conversations/${id}/reply`,{mode:'auto'})).status,202,'no second confirmation on the same route');
});

test('a changed route has to be confirmed again, and no route means nothing is sent',async t=>{
  const s=await setup(t,{route:false}),id=await s.start('A desert radio');
  assert.equal((await s.ask(id)).status,400);
  await s.f.post('/ai/routes',{default:codex,overrides:{}});
  await s.answered(id);
  await s.f.post('/ai/routes',{default:codex,overrides:{discovery:{...codex,reasoning:'low'}}});
  await s.say(id,'Again.');
  assert.equal((await s.f.post(`/discovery/conversations/${id}/reply`,{mode:'auto'})).status,409);
  assert.equal((await s.ask(id,{confirmRoute:'Codex|fixture-model|low'})).status,202);
});

test('a follow-up sends the earlier cards and keeps a refined card as a new version',async t=>{
  const s=await setup(t),id=await s.start('Ideas about a lighthouse');
  await s.answered(id);
  await s.say(id,'Number three, but more disturbing.');
  s.p.answer=async()=>({reply:'Darker.',cards:[card('The Keeper Below the Keeper',{revises:3})]});
  await s.answered(id);
  const sent=s.p.prompts[1];
  for(const words of ['Number three, but more disturbing.','The Keeper Below premise.','Ideas about a lighthouse','cannot browse'])assert.ok(sent.includes(words),words);
  const talk=await s.read(id);
  const [first,second]=[talk.messages[1].cards[2],talk.messages[3].cards[0]];
  assert.deepEqual([second.number,second.revisesNumber],[4,3]);
  assert.equal(second.ideaId,first.ideaId);
  assert.equal(first.title,'The Keeper Below','the earlier version is kept');
});

test('long conversations send a bounded amount of history',async t=>{
  const s=await setup(t),id=await s.start('x'.repeat(4000));
  s.p.answer=async()=>({reply:'y'.repeat(600),cards:Array.from({length:6},(_,i)=>card('Card '+i,{premise:'z'.repeat(1200),details:'d'.repeat(2000)}))});
  await s.answered(id);
  for(let turn=0;turn<6;turn++){await s.say(id,'w'.repeat(4000));await s.answered(id);}
  assert.ok(Buffer.byteLength(s.p.prompts.at(-1))<26_000,String(Buffer.byteLength(s.p.prompts.at(-1))));
});

test('one reply at a time; an answered message is not sent twice; cancel keeps the message',async t=>{
  const s=await setup(t),a=await s.start('First'),b=await s.start('Second');
  s.held();
  const running=await s.ask(a);
  assert.equal(running.status,202);
  assert.equal((await s.ask(a)).status,409);
  assert.equal((await s.ask(b)).status,409);
  assert.equal((await fetch(s.f.url()+'/api/discovery/conversations/'+a,{method:'DELETE',headers:{'x-wanderer':'1'}})).status,409);
  assert.equal((await s.f.post(`/jobs/${running.body.jobId}/cancel`,{})).status,202);
  assert.equal((await s.finished(running.body.jobId)).state,'cancelled');
  let talk=await s.read(a);
  assert.deepEqual([talk.messages.length,talk.job.state],[1,'cancelled']);
  s.p.answer=async()=>structuredClone(three);
  await s.answered(a);
  assert.equal((await s.ask(a)).status,409,'the message already has a reply');
  assert.equal(s.p.prompts.length,2);
  assert.equal((await fetch(s.f.url()+'/api/discovery/conversations/'+a,{method:'DELETE',headers:{'x-wanderer':'1'}})).status,200);
  assert.ok(!(await s.f.state()).jobs.some(j=>j.conversation_id===a));
});

test('a usage limit pauses the provider, and other failures keep the message for a retry',async t=>{
  const s=await setup(t),id=await s.start('Ideas');
  s.p.answer=async()=>{throw new CreativeError(429,'Provider reported a usage limit. Automatic retry is off.','limit');};
  assert.equal((await s.answered(id)).state,'limit');
  assert.equal((await s.ask(id)).status,429);
  s.p.answer=async()=>{throw new Error('secret token sk-should-not-leak');};
  const failed=await s.answered(id,{confirmLimit:true});
  assert.equal(failed.state,'failed');
  assert.ok(!failed.detail.includes('sk-'));
  s.p.answer=async()=>structuredClone(three);
  assert.equal((await s.answered(id)).state,'completed');
  assert.equal(s.p.prompts.length,3,'no automatic retry');
});

test('an answer that is not story cards is kept as readable text',async t=>{
  const s=await setup(t),id=await s.start('Ideas');
  s.p.answer=async()=>'1. A bell that rings underwater.';
  await s.answered(id);
  await s.say(id,'More.');
  s.p.answer=async()=>({reply:'Mixed.',cards:[card('Good'),{title:'No premise'}]});
  await s.answered(id);
  const {messages}=await s.read(id);
  assert.equal(messages[1].content,'1. A bell that rings underwater.');
  assert.deepEqual(messages[1].cards,[]);
  assert.match(messages[1].note,/shown as text/);
  assert.deepEqual(messages[3].cards.map(c=>c.title),['Good']);
  assert.match(messages[3].note,/1 idea could not be read/);
});

test('a reply that was being written when the server stopped is marked interrupted',async t=>{
  const s=await setup(t),id=await s.start('Ideas');
  s.held();
  const running=await s.ask(id);
  await s.f.stop();await s.f.restart();
  const job=await s.job(running.body.jobId);
  assert.ok(['interrupted','cancelled'].includes(job.state),job.state);
  assert.equal((await s.read(id)).messages.length,1);
});
