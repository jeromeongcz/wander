// Research mode. The search and the model are fakes: no real request is ever made.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { app, until } from './helpers/app-fixtures.mjs';
import { createProviders } from '../app/server/creative/providers.mjs';

const found={url:'https://example.org/keepers',title:'Lighthouse keepers'};
const invented='https://example.org/made-up';
const card=(title,sources,more={})=>({title,premise:title+' premise.',genre:'History',hook:'',type:'Fact-based',details:'',durationSeconds:60,revises:0,sources,...more});
const answer=()=>({reply:`Two leads, see ${found.url} and ${invented}.`,
  findings:[{claim:'Keepers kept a daily log.',kind:'Fact',sources:[found.url,invented]},{claim:'A keeper vanished at noon.',kind:'Fact',sources:[invented]},
    {claim:'Sailors heard bells.',kind:'Folklore',sources:[]}],
  cards:[card('The Log',[found.url]),card('The Noon Keeper',[invented])]});

async function setup(t,{provider='Claude Code',hits=[found]}={}){
  const p={searches:[],plain:[],answer:answer()};
  const reply=async()=>({result:structuredClone(p.answer),actualModel:'fixture-model',actualReasoning:null,usage:null});
  const catalog=async()=>[{id:'fixture-model',label:'Fixture',reasoning:['default']}];
  const f=await app(t,{creativeAdapters:{
    Codex:{catalog,generate:async(route,prompt)=>{p.plain.push(prompt);return reply();}},
    'Claude Code':{catalog,generate:async(route,prompt)=>{p.plain.push(prompt);return reply();},
      research:async(route,prompt,schema)=>{p.searches.push({prompt,schema});return {...await reply(),sources:structuredClone(hits)};}}}});
  await f.post('/ai/routes',{default:{provider,model:'fixture-model',reasoning:'default'},overrides:{}});
  const read=async id=>(await fetch(f.url()+'/api/discovery/conversations/'+id)).json();
  const made=await f.post('/discovery/conversations',{text:'Real lighthouse mysteries',clientKey:randomUUID()});
  const id=made.body.id;
  const base=`${provider}|fixture-model|default`;
  const ask=async(mode,confirmRoute)=>{
    const r=await f.post(`/discovery/conversations/${id}/reply`,{mode,confirmRoute});
    if(r.status===202)await until(async()=>(await f.state()).jobs.find(j=>j.id===r.body.jobId&&j.state!=='running'),'job did not finish');
    return r;
  };
  return {f,p,id,base,read,ask};
}

test('research keeps only links the search returned, and unsupported facts are marked',async t=>{
  const s=await setup(t);
  assert.equal((await s.ask('research',s.base)).status,409,'searching the web is confirmed on its own');
  assert.equal((await s.ask('research',s.base+'|research')).status,202);
  assert.equal(s.p.plain.length,0);
  assert.match(s.p.searches[0].prompt,/Real lighthouse mysteries/);
  assert.doesNotMatch(s.p.searches[0].prompt,/cannot browse/);
  const message=(await s.read(s.id)).messages[1];
  assert.ok(!JSON.stringify(message).includes(invented),'an invented link is nowhere');
  assert.ok(message.content.includes(found.url));
  assert.deepEqual(message.research.findings.map(f=>[f.kind,f.sources.length]),[['Fact',1],['Unverified',0],['Folklore',0]]);
  assert.deepEqual([message.research.checked,message.research.sources,message.research.removed>0],[true,[found],true]);
  assert.deepEqual(message.cards.map(c=>[c.sources,c.sourcesChecked]),[[[found],true],[[],false]]);
});

test('leaving research is confirmed again, and earlier findings travel with the follow-up',async t=>{
  const s=await setup(t);
  await s.ask('research',s.base+'|research');
  await s.f.post(`/discovery/conversations/${s.id}/messages`,{text:'Make one of them spooky',clientKey:randomUUID()});
  assert.equal((await s.ask('auto',s.base+'|research')).status,409);
  assert.equal((await s.ask('auto',s.base)).status,202);
  assert.match(s.p.plain[0],/Keepers kept a daily log/);
  const message=(await s.read(s.id)).messages.at(-1);
  assert.equal(message.research,null);
  assert.ok(!message.content.includes('https://'),'without a search no link is accepted');
  assert.deepEqual(message.cards[0].sources,[]);
});

test('a provider that cannot search is refused without sending anything',async t=>{
  const s=await setup(t,{provider:'Codex'});
  const r=await s.ask('research',s.base+'|research');
  assert.equal(r.status,400);
  assert.match(r.body.error,/Claude Code/);
  assert.equal(s.p.plain.length+s.p.searches.length,0,'no other provider or mode is used instead');
});

test('a search that returns nothing says that nothing is checked',async t=>{
  const s=await setup(t,{hits:[]});
  await s.ask('research',s.base+'|research');
  const message=(await s.read(s.id)).messages[1];
  assert.match(message.note,/nothing here is checked/i);
  assert.deepEqual(message.research.findings.map(f=>f.kind),['Unverified','Unverified','Folklore']);
});

test('saved stories keep their sources through edits',async t=>{
  const s=await setup(t);
  await s.ask('research',s.base+'|research');
  const [first]=(await s.read(s.id)).messages[1].cards;
  const saved=await s.f.post('/discovery/stories',{revisionId:first.id});
  await s.f.post('/discovery/stories/'+saved.body.id,{...first,title:'The Daily Log',sources:[{url:invented,title:'x'}]});
  const [story]=(await (await fetch(s.f.url()+'/api/discovery/stories')).json()).stories;
  assert.deepEqual([story.card.title,story.card.sources,story.card.sourcesChecked],['The Daily Log',[found],true]);
});

test('an outside research answer keeps its links, marked as not checked',async t=>{
  const s=await setup(t,{provider:'Codex'});
  const {body}=await s.f.post('/discovery/prompt',{conversationId:s.id,mode:'research'});
  assert.match(body.prompt,/"findings"/);
  assert.doesNotMatch(body.prompt,/cannot browse/);
  const text=JSON.stringify({...answer(),cards:[card('The Log',['https://example.net/a','javascript:alert(1)'])]});
  assert.equal((await s.f.post('/discovery/import',{text,apply:true,conversationId:s.id,clientKey:randomUUID()})).status,201);
  const message=(await s.read(s.id)).messages.at(-1);
  assert.equal(message.research.checked,false);
  assert.deepEqual(message.cards[0].sources.map(x=>x.url),['https://example.net/a']);
  assert.equal(message.cards[0].sourcesChecked,false);
  assert.ok(!JSON.stringify(message).includes('javascript:'));
});

test('the Claude Code adapter allows web search alone and returns what the search found',async()=>{
  let options;
  const sdk=async()=>({query:request=>{
    options=request.options;
    return Object.assign((async function*(){
      yield {type:'system',subtype:'init',model:'claude-fixture'};
      yield {type:'user',tool_use_result:{query:'keepers',results:[{tool_use_id:'a',content:[found,found,{title:'bad',url:'file:///etc/passwd'}]},'commentary '+invented]}};
      yield {type:'result',subtype:'success',is_error:false,structured_output:{reply:'ok'},usage:{input_tokens:1,output_tokens:2}};
    })(),{close(){}});
  }});
  const claude=createProviders({loadSdk:sdk})['Claude Code'];
  const route={provider:'Claude Code',model:'claude-fixture',reasoning:'default'};
  const got=await claude.research(route,'p',{type:'object'},null,new AbortController().signal);
  assert.deepEqual(got.sources,[found]);
  assert.deepEqual(options.tools,['WebSearch']);
  assert.equal((await options.canUseTool('WebSearch',{query:'x'})).behavior,'allow');
  assert.equal((await options.canUseTool('Bash',{command:'ls'})).behavior,'deny');
  await claude.generate(route,'p',{type:'object'},null,new AbortController().signal);
  assert.deepEqual(options.tools,[]);
  assert.equal((await options.canUseTool('WebSearch',{query:'x'})).behavior,'deny','planning never searches');
});
