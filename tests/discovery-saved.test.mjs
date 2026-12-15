// Saved Stories and refining, against a fake provider: no real request is ever made.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { app, until } from './helpers/app-fixtures.mjs';

const card=(title,more={})=>({title,premise:title+' premise.',genre:'Mystery',hook:title+' hook.',type:'Fiction',details:'',durationSeconds:45,revises:0,...more});
const key='Codex|fixture-model|default';

async function setup(t){
  const p={prompts:[],answer:{reply:'Two.',cards:[card('The Tide Ledger'),card('Salt Choir',{type:'Folklore',genre:'Horror'})]}};
  const f=await app(t,{creativeAdapters:{Codex:{catalog:async()=>[{id:'fixture-model',label:'Fixture',reasoning:['default']}],
    generate:async(route,prompt)=>{p.prompts.push(prompt);return {result:structuredClone(p.answer),actualModel:'fixture-model',actualReasoning:null,usage:null};}}}});
  await f.post('/ai/routes',{default:{provider:'Codex',model:'fixture-model',reasoning:'default'},overrides:{}});
  const url=path=>f.url()+'/api/discovery'+path;
  const read=async id=>(await fetch(url('/conversations/'+id))).json();
  const library=async(query='')=>(await fetch(url('/stories'+query))).json();
  const remove=path=>fetch(url(path),{method:'DELETE',headers:{'x-wanderer':'1'}});
  const say=(id,text,refine)=>f.post(`/discovery/conversations/${id}/messages`,{text,clientKey:randomUUID(),...(refine?{refine}:{})});
  const answer=async id=>{
    const r=await f.post(`/discovery/conversations/${id}/reply`,{mode:'auto',confirmRoute:key});
    assert.equal(r.status,202,JSON.stringify(r.body));
    await until(async()=>(await f.state()).jobs.find(j=>j.id===r.body.jobId&&j.state!=='running'),'job did not finish');
  };
  const made=await f.post('/discovery/conversations',{text:'Coast ideas',clientKey:randomUUID()});
  const id=made.body.id;
  await answer(id);
  const [ledger,choir]=(await read(id)).messages[1].cards;
  const save=revisionId=>f.post('/discovery/stories',{revisionId});
  return {f,p,id,ledger,choir,read,library,remove,say,answer,save};
}

test('a saved story is kept once, searched, filtered and outlives its conversation',async t=>{
  const s=await setup(t);
  const first=await s.save(s.ledger.id);
  assert.equal(first.status,201);
  assert.equal((await s.save(s.ledger.id)).body.id,first.body.id,'saving twice keeps one');
  await s.save(s.choir.id);
  assert.equal((await s.read(s.id)).messages[1].cards[0].savedId,first.body.id);
  const titles=async q=>(await s.library(q)).stories.map(x=>x.card.title);
  assert.deepEqual(await titles(''),['Salt Choir','The Tide Ledger']);
  assert.deepEqual(await titles('?q=ledger'),['The Tide Ledger']);
  assert.deepEqual(await titles('?genre=Horror'),['Salt Choir']);
  assert.deepEqual(await titles('?type=Fiction'),['The Tide Ledger']);
  assert.deepEqual((await s.library()).genres,['Horror','Mystery']);
  assert.equal((await s.remove('/conversations/'+s.id)).status,200);
  await s.f.stop();await s.f.restart();
  const {stories}=await s.library();
  assert.equal(stories.length,2);
  assert.equal(stories[0].conversationId,null,'the source conversation is gone, the story is not');
  assert.equal((await s.f.state()).projects.length,0);
});

test('a saved story is edited and deleted without touching its conversation',async t=>{
  const s=await setup(t),{body}=await s.save(s.ledger.id);
  const edit=fields=>s.f.post('/discovery/stories/'+body.id,{...s.ledger,...fields});
  assert.equal((await edit({title:'  '})).status,400);
  assert.equal((await edit({type:'Rumour'})).status,400);
  assert.equal((await edit({title:'The Tide Book',durationSeconds:90})).status,200);
  const [story]=(await s.library()).stories;
  assert.deepEqual([story.card.title,story.card.durationSeconds,story.edited],['The Tide Book',90,true]);
  assert.equal((await s.read(s.id)).messages[1].cards[0].title,'The Tide Ledger');
  assert.equal((await s.remove('/stories/'+body.id)).status,200);
  assert.equal((await s.remove('/stories/'+body.id)).status,404);
  assert.equal((await s.read(s.id)).messages[1].cards[0].savedId,null);
});

test('keep refining reopens the source, carries edits forward as a version, and survives deletion',async t=>{
  const s=await setup(t),{body}=await s.save(s.ledger.id);
  const keep=()=>s.f.post(`/discovery/stories/${body.id}/refine`,{});
  assert.deepEqual((await keep()).body,{conversationId:s.id,number:1});
  assert.equal((await s.read(s.id)).messages.length,2,'nothing is added for an unchanged story');
  await s.f.post('/discovery/stories/'+body.id,{...s.ledger,title:'The Tide Book'});
  assert.deepEqual((await keep()).body,{conversationId:s.id,number:3});
  assert.deepEqual((await keep()).body,{conversationId:s.id,number:3},'the same edit is not added twice');
  let added=(await s.read(s.id)).messages.at(-1);
  assert.deepEqual([added.origin,added.cards[0].title,added.cards[0].ideaId,added.cards[0].revisesNumber],['saved','The Tide Book',s.ledger.ideaId,1]);
  await s.remove('/conversations/'+s.id);
  const again=(await keep()).body;
  assert.notEqual(again.conversationId,s.id);
  added=(await s.read(again.conversationId)).messages[0];
  assert.deepEqual([added.cards[0].title,added.cards[0].ideaId],['The Tide Book',s.ledger.ideaId]);
  assert.equal((await s.library()).stories[0].conversationId,again.conversationId);
  assert.equal(s.p.prompts.length,1,'no AI request');
});

test('refining one card always makes a new version of it',async t=>{
  const s=await setup(t);
  assert.equal((await s.say(s.id,'Darker.',9)).status,400,'no card 9');
  await s.say(s.id,'Make it darker.',1);
  s.p.answer={reply:'Darker.',cards:[card('The Black Ledger')]};
  await s.answer(s.id);
  const sent=s.p.prompts.at(-1);
  assert.match(sent,/"refining":1/);
  assert.ok(sent.includes('The Tide Ledger premise.'));
  const talk=await s.read(s.id);
  assert.equal(talk.messages[2].refine,1);
  const [version]=talk.messages[3].cards;
  assert.deepEqual([version.ideaId,version.revisesNumber],[s.ledger.ideaId,1]);
  await s.say(s.id,'Add a twist.',version.number);
  assert.equal((await s.f.post('/discovery/import',{text:JSON.stringify({reply:'Twist.',cards:[card('The Drowned Ledger')]}),apply:true,conversationId:s.id,clientKey:randomUUID()})).status,201);
  assert.equal((await s.read(s.id)).messages.at(-1).cards[0].revisesNumber,version.number,'an imported answer is a version too');
});
