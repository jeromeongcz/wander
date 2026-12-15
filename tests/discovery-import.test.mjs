// Copying a Discovery prompt to an outside assistant and bringing its answer back. No provider is involved.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { app } from './helpers/app-fixtures.mjs';

const card={title:'The Glass Orchard',premise:'Fruit that remembers who picked it.',genre:'Fantasy',hook:'One pear says your name.',type:'Folklore',details:'',durationSeconds:60,revises:0};
const answer=JSON.stringify({reply:'One idea.',cards:[card]});
async function setup(t){
  const f=await app(t,{creativeAdapters:{}});
  const read=async id=>(await fetch(f.url()+'/api/discovery/conversations/'+id)).json();
  const load=(text,more={})=>f.post('/discovery/import',{text,clientKey:randomUUID(),...more});
  return {f,read,load};
}

test('the copied prompt carries the conversation and the answer format',async t=>{
  const s=await setup(t);
  const fresh=await s.f.post('/discovery/prompt',{mode:'surprise'});
  assert.equal(fresh.status,200);
  assert.match(fresh.body.prompt,/Surprise me/);
  assert.match(fresh.body.prompt,/Reply with only one JSON object/);
  const made=await s.f.post('/discovery/conversations',{text:'A haunted orchard',clientKey:randomUUID()});
  const {body}=await s.f.post('/discovery/prompt',{conversationId:made.body.id,mode:'brainstorm'});
  assert.match(body.prompt,/A haunted orchard/);
});

test('an answer is checked first and saved only on request',async t=>{
  const s=await setup(t);
  const preview=await s.load('Here you go:\n```json\n'+answer+'\n```');
  assert.equal(preview.status,200);
  assert.deepEqual([preview.body.reply,preview.body.cards.map(c=>c.title),preview.body.plain],['One idea.',['The Glass Orchard'],false]);
  assert.deepEqual((await (await fetch(s.f.url()+'/api/discovery/conversations')).json()).conversations,[],'checking saves nothing');
  const clientKey=randomUUID();
  const saved=await s.load(answer,{apply:true,clientKey});
  assert.equal(saved.status,201);
  assert.equal((await s.load(answer,{apply:true,clientKey})).body.id,saved.body.id,'importing twice saves once');
  const talk=await s.read(saved.body.id);
  assert.equal(talk.title,'The Glass Orchard');
  assert.deepEqual(talk.messages.map(m=>[m.role,m.origin,m.cards.length]),[['assistant','imported',1]]);
  assert.equal(talk.messages[0].cards[0].number,1);
});

test('an answer is added to the open conversation, and plain text is kept as text',async t=>{
  const s=await setup(t);
  const made=await s.f.post('/discovery/conversations',{text:'Orchard ideas',clientKey:randomUUID()});
  const preview=await s.load('Just a thought: a bell under the sea.',{conversationId:made.body.id});
  assert.equal(preview.body.plain,true);
  assert.equal((await s.load('Just a thought: a bell under the sea.',{conversationId:made.body.id,apply:true})).status,201);
  const talk=await s.read(made.body.id);
  assert.deepEqual(talk.messages.map(m=>m.role),['user','assistant']);
  assert.equal(talk.messages[1].content,'Just a thought: a bell under the sea.');
  assert.equal((await s.load('  ')).status,400);
  assert.equal((await s.load('x'.repeat(60_001))).status,400);
  assert.equal((await s.load(answer,{conversationId:randomUUID(),apply:true})).status,404);
});
