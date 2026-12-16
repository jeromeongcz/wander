// Intelligent Discovery, against a fake provider: no real request is ever made. The point of most of these is that no story field is ever lost.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { app, until } from './helpers/app-fixtures.mjs';
import { storyFields } from '../app/shared/discovery.ts';
import { projectFromStory } from '../app/shared/discovery-project.ts';
import { replyPrompt } from '../app/server/discovery/replies.mjs';
import { buildPrompt } from '../app/server/creative/schema.mjs';

const codex={provider:'Codex',model:'fixture-model',reasoning:'default'};
const key='Codex|fixture-model|default';
// Every field filled and long enough that any old 200/400/600 character clip would show.
const story=(more={})=>({...Object.fromEntries(storyFields.map(([k])=>[k,`${k}: `+'detail '.repeat(120)+`end-of-${k}`])),...more});
const card=(title,more={})=>({title,premise:title+' '+'premise '.repeat(120)+'end-of-premise',genre:'Mystery',hook:title+' '+'hook '.repeat(90)+'end-of-hook',
  type:'Fiction',details:'notes '.repeat(150)+'end-of-details',durationSeconds:60,revises:0,story:story(),...more});

function provider(){
  const p={prompts:[],schemas:[],cards:[card('The Tide Ledger'),card('Salt Choir'),card('The Keeper Below')]};
  p.adapters={Codex:{catalog:async()=>[{id:'fixture-model',label:'Fixture',reasoning:['default']}],
    generate:async(route,prompt,schema)=>{
      p.prompts.push(prompt);p.schemas.push(schema);
      if('guidance' in schema.properties)return {result:{name:'x',guidance:'Open on a town with one impossible rule.',doNotCopy:['a town on a swing']}};
      if('hook' in schema.properties)return {result:Object.fromEntries(Object.entries(schema.properties).map(([k,t])=>[k,t.type==='array'?[]:'x']))};
      return {result:{reply:'Here.',cards:structuredClone(p.cards)},usage:{input:1,output:1}};
    }}};
  return p;
}
async function setup(t){
  const p=provider(),f=await app(t,{creativeAdapters:p.adapters});
  assert.equal((await f.post('/ai/routes',{default:codex,overrides:{}})).status,200);
  const finished=id=>until(async()=>{const j=(await f.state()).jobs.find(j=>j.id===id);return j&&j.state!=='running'?j:null;},'job did not finish');
  const read=async id=>(await f.get('/discovery/conversations/'+id)).body;
  const discover=(config={},more={})=>f.post('/discovery/conversations',{clientKey:randomUUID(),intelligent:{genre:'Mystery',direction:'Strange Town',influence:'balanced',durationSeconds:60,count:3,instructions:'',profiles:[],...config},...more});
  const answer=async id=>{const r=await f.post(`/discovery/conversations/${id}/reply`,{mode:'auto',confirmRoute:key});assert.equal(r.status,202,JSON.stringify(r.body));
    const j=await finished(r.body.jobId);assert.equal(j.state,'completed',j.detail);return read(id);};
  const say=(id,text,refine)=>f.post(`/discovery/conversations/${id}/messages`,{text,clientKey:randomUUID(),...(refine?{refine}:{})});
  const started=async config=>{const r=await discover(config);assert.equal(r.status,201,JSON.stringify(r.body));return r.body.id;};
  const profile=async name=>{
    const id=(await f.post('/discovery/dna',{name})).body.id;
    await f.post(`/discovery/dna/${id}/references`,{items:[{title:'r',text:'PRIVATE TRANSCRIPT TEXT of '+name}]});
    const r=await f.post(`/discovery/dna/${id}/build`,{confirmRoute:key});
    assert.equal((await finished(r.body.jobId)).state,'completed');
    return id;
  };
  return {f,p,read,discover,answer,say,started,profile,finished};
}
const same=(actual,expected)=>{for(const [k] of storyFields)assert.equal(actual.story[k],expected.story[k],k);for(const k of ['premise','hook','details'])assert.equal(actual[k],expected[k].trim(),k);};

test('Discover Stories opens a new conversation whose first message says what was asked for',async t=>{
  const s=await setup(t),id=await s.started({instructions:'No ghosts.'});
  const talk=await s.read(id);
  assert.equal(talk.messages.length,1);
  for(const words of ['3 story ideas','Mystery','Strange Town','60 seconds','No ghosts.'])assert.ok(talk.messages[0].content.includes(words),words);
  assert.equal(s.p.prompts.length,0,'nothing is sent until the reply is confirmed');
});

test('the number of ideas is 1 to 6 on the server, and no more than asked for are kept',async t=>{
  const s=await setup(t);
  for(const count of [0,7,2.5,'3'])assert.equal((await s.discover({count})).status,400,String(count));
  const talk=await s.answer(await s.started({count:2}));
  assert.equal(talk.messages[1].cards.length,2);
});

test('structured output: every field is asked for, parsed, stored and read back',async t=>{
  const s=await setup(t),id=await s.started();
  await s.answer(id);
  const asked=s.p.schemas[0].properties.cards.items.properties.story;
  assert.deepEqual(Object.keys(asked.properties),storyFields.map(([k])=>k));
  const cards=(await s.read(id)).messages[1].cards;
  assert.equal(cards.length,3);
  same(cards[0],s.p.cards[0]);
});

test('Quick Discovery sends exactly what it sent before and gets cards without story fields',async t=>{
  const s=await setup(t);
  const id=(await s.f.post('/discovery/conversations',{text:'Ideas about a lighthouse',clientKey:randomUUID()})).body.id;
  s.p.cards=[{title:'Plain',premise:'A plain premise.',genre:'Mystery',hook:'h',type:'Fiction',details:'',durationSeconds:45,revises:0}];
  const talk=await s.answer(id);
  assert.equal(s.p.schemas[0].properties.cards.items.properties.story,undefined);
  assert.equal(s.p.prompts[0],replyPrompt([{role:'user',content:'Ideas about a lighthouse',refine:null,cards:[]}],'auto'));
  assert.ok(!s.p.prompts[0].includes('Story DNA'));
  assert.equal(talk.messages[1].cards[0].story,undefined);
});

test('refining sends the complete story, not a shortened one',async t=>{
  const s=await setup(t),id=await s.started();
  await s.answer(id);
  await s.say(id,'Make #2 darker.',2);
  s.p.cards=[card('Salt Choir',{revises:2})];
  await s.answer(id);
  const sent=s.p.prompts[1];
  for(const k of storyFields.map(([k])=>k))assert.ok(sent.includes('end-of-'+k),k);
  for(const k of ['premise','hook','details'])assert.ok(sent.includes('end-of-'+k),k);
});

test('a targeted refinement changes what it changed and keeps every other field',async t=>{
  const s=await setup(t),id=await s.started();
  const before=(await s.answer(id)).messages[1].cards[1];
  await s.say(id,'Change the ending of #2.',2);
  s.p.cards=[{...s.p.cards[1],revises:2,story:story({ending:'She stays in the water.'})}];
  const after=(await s.answer(id)).messages.at(-1).cards[0];
  assert.equal(after.revisesNumber,2);
  assert.equal(after.story.ending,'She stays in the water.');
  for(const [k] of storyFields)if(k!=='ending')assert.equal(after.story[k],before.story[k],k);
  same((await s.read(id)).messages[1].cards[1],before);
});

test('when a refinement answer leaves fields out, they are kept from the version before',async t=>{
  const s=await setup(t),id=await s.started();
  const before=(await s.answer(id)).messages[1].cards[0];
  await s.say(id,'Make #1 darker.',1);
  s.p.cards=[{title:'Darker Ledger',premise:'A darker premise.',genre:'Horror',hook:'',type:'Fiction',details:'',durationSeconds:0,revises:1,story:{tone:'Bleak.',ending:'   '}}];
  let after=(await s.answer(id)).messages.at(-1).cards[0];
  assert.deepEqual([after.premise,after.story.tone],['A darker premise.','Bleak.']);
  assert.deepEqual([after.hook,after.details,after.durationSeconds],[before.hook,before.details,before.durationSeconds]);
  for(const [k] of storyFields)if(k!=='tone')assert.equal(after.story[k],before.story[k],k);
  await s.say(id,'And shorter.',after.number);
  s.p.cards=[{title:'No story object',premise:'Short.',genre:'Horror',hook:'h',type:'Fiction',details:'',durationSeconds:30,revises:after.number}];
  const last=(await s.answer(id)).messages.at(-1).cards[0];
  assert.deepEqual(last.story,after.story);
});

test('an answer too large to keep whole is rejected instead of being cut',async t=>{
  const s=await setup(t),id=await s.started();
  s.p.cards=[card('Fine'),card('Enormous',{story:story({synopsis:'x'.repeat(20_000)})})];
  const talk=await s.answer(id);
  assert.deepEqual(talk.messages[1].cards.map(c=>c.title),['Fine']);
  assert.match(talk.messages[1].note,/could not be read/);
});

test('saving, reloading after a restart, and editing the saved story keep every field',async t=>{
  const s=await setup(t),id=await s.started();
  const original=(await s.answer(id)).messages[1].cards[0];
  const saved=await s.f.post('/discovery/stories',{revisionId:original.id});
  assert.equal(saved.status,201);
  await s.f.stop();await s.f.restart();
  let [kept]=(await s.f.get('/discovery/stories')).body.stories;
  same(kept.card,original);
  assert.equal((await s.f.post('/discovery/stories/'+kept.id,{title:'Renamed',premise:original.premise,genre:'Mystery',hook:original.hook,type:'Fiction',details:original.details,durationSeconds:60})).status,200);
  [kept]=(await s.f.get('/discovery/stories')).body.stories;
  assert.equal(kept.card.title,'Renamed');
  same(kept.card,original);
  const back=(await s.f.post(`/discovery/stories/${kept.id}/refine`)).body;
  const brought=(await s.read(back.conversationId)).messages.at(-1).cards[0];
  same(brought,original);
});

test('an earlier version can be restored as the newest one, with every field',async t=>{
  const s=await setup(t),id=await s.started();
  const first=(await s.answer(id)).messages[1].cards[0];
  await s.say(id,'Change everything in #1.',1);
  s.p.cards=[card('Something else',{revises:1,story:story({ending:'Another ending.'})})];
  const second=(await s.answer(id)).messages.at(-1).cards[0];
  const r=await s.f.post(`/discovery/conversations/${id}/restore`,{revisionId:first.id});
  assert.equal(r.status,201,JSON.stringify(r.body));
  const talk=await s.read(id),restored=talk.messages.at(-1).cards[0];
  assert.deepEqual([restored.title,restored.ideaId,restored.revisesNumber],['The Tide Ledger',first.ideaId,second.number]);
  same(restored,first);
  assert.equal(talk.messages.at(-1).origin,'restored');
  assert.equal(s.p.prompts.length,2,'no AI request');
  assert.equal((await s.f.post(`/discovery/conversations/${id}/restore`,{revisionId:randomUUID()})).status,404);
});

test('Make This Video hands over every field',()=>{
  const c=card('The Tide Ledger'),draft=projectFromStory({...c,sources:[],sourcesChecked:false});
  for(const [k,label] of storyFields){assert.ok(draft.premise.includes(label),label);assert.ok(draft.premise.includes('end-of-'+k),k);}
  assert.equal(draft.tooLong,false);
});

test('a story longer than the old 8,000 limit is accepted by a project whole and read whole by script planning',async t=>{
  const s=await setup(t);
  const {premise}=projectFromStory({...card('The Tide Ledger'),sources:[],sourcesChecked:false});
  assert.ok(premise.length>8000);
  const made=await s.f.post('/projects',{title:'Tide',kind:'Folklore',format:'16:9',premise});
  assert.equal(made.status,201,JSON.stringify(made.body));
  const project=(await s.f.state()).projects.find(p=>p.id===made.body.id);
  assert.equal(project.premise,premise);
  const planning=buildPrompt(project,{sources:[],genre:[],duration:60},null,0,null,null);
  for(const [k] of storyFields)assert.ok(planning.includes('end-of-'+k),k);
});

test('a story beyond even the new limit is flagged, not cut',()=>{
  const huge=card('Huge',{story:Object.fromEntries(storyFields.map(([k])=>[k,'x'.repeat(5000)]))});
  const draft=projectFromStory({...huge,sources:[],sourcesChecked:false});
  assert.equal(draft.tooLong,true);
  assert.ok(draft.premise.length>40_000);
});

test('a chosen profile adds its DNA and do-not-copy list, never the transcripts, and stays pinned to that version',async t=>{
  const s=await setup(t),profileId=await s.profile('Strange towns');
  const id=await s.started({profiles:[profileId],influence:'strong'});
  await s.f.post(`/discovery/dna/${profileId}/dna`,{guidance:'A completely different later version.',doNotCopy:[]});
  await s.answer(id);
  let sent=s.p.prompts.at(-1);
  for(const words of ['Open on a town with one impossible rule.','a town on a swing','Strong'])assert.ok(sent.includes(words),words);
  assert.ok(!sent.includes('PRIVATE TRANSCRIPT TEXT'));
  assert.ok(!sent.includes('completely different later version'));
  await s.say(id,'Make #1 darker.',1);
  s.p.cards=[card('Darker',{revises:1})];
  await s.answer(id);
  sent=s.p.prompts.at(-1);
  assert.ok(sent.includes('Open on a town with one impossible rule.'),'refinement keeps the creative context');
  const talk=await s.read(id);
  assert.deepEqual(talk.intelligent.profiles,[{id:profileId,name:'Strange towns',version:1}]);
});

test('without a profile there is no DNA in the request, and several profiles can be combined',async t=>{
  const s=await setup(t);
  await s.answer(await s.started());
  assert.ok(!s.p.prompts[0].includes('Story DNA'));
  const a=await s.profile('One'),b=await s.profile('Two');
  await s.answer(await s.started({profiles:[a,b],influence:'light'}));
  const sent=s.p.prompts.at(-1);
  for(const words of ['One','Two','Light'])assert.ok(sent.includes(words),words);
});

test('a profile that has never been built, or does not exist, cannot be used',async t=>{
  const s=await setup(t),draft=(await s.f.post('/discovery/dna',{name:'Empty'})).body.id;
  assert.equal((await s.discover({profiles:[draft]})).status,400);
  assert.equal((await s.discover({profiles:[randomUUID()]})).status,400);
  assert.equal((await s.f.get('/discovery/conversations')).body.conversations.length,0);
});
