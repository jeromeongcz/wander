// Reference prompts, seeds and inspect-before-generate. Temporary workspaces only.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {app,job,until} from './helpers/app-fixtures.mjs';
import {compileReferencePrompt} from '../app/shared/reference-prompt.ts';
import {configDefault} from '../app/server/creative/schema.mjs';

const {cases}=JSON.parse(readFileSync(new URL('./fixtures/reference-identities.json',import.meta.url)));
const compiled=name=>{const c=cases.find(x=>x.name===name);return {c,...compileReferencePrompt({...c,style:'Photorealistic',theme:'Cinematic fantasy'})};};

test('authored identity details reach the reference prompt, ahead of framing and style',()=>{
  for(const c of cases){
    const r=compiled(c.name);
    for(const word of c.promptMustMention)assert.match(r.positive.toLowerCase(),new RegExp(word),c.name+' mentions '+word);
    for(const word of c.negativeMustNotMention)assert.doesNotMatch(r.negative,new RegExp('\\b'+word+'\\b'),c.name+' does not exclude '+word);
    assert.doesNotMatch(r.positive,/follow this|preserve|keep it consistent|specified identity|prop_/i,c.name+' carries no instructions');
  }
  const mateo=compiled('Mateo Reyes').positive;
  assert.ok(mateo.indexOf('White office shirt')<mateo.indexOf('one person'));
  // The style follows the opening identity details rather than trailing the whole prompt.
  assert.ok(mateo.indexOf('Photorealistic')>0&&mateo.indexOf('Photorealistic')<mateo.indexOf('one person'));
  assert.doesNotMatch(mateo,/elevator|frightened/,'story events stay out of a character reference');
});

test('object references exclude irrelevant people while environment occupancy stays authored; required lettering is not suppressed',()=>{
  const paper=compiled('Future newspaper');
  assert.doesNotMatch(paper.positive,/anatomy|no text/);
  assert.match(paper.negative,/person, people, hands/);
  assert.doesNotMatch(paper.negative,/\bface\b/,'the page carries a photograph');
  assert.doesNotMatch(paper.positive,/\bheld\b/);
  assert.equal(paper.visibleText,true);
  assert.match(paper.positive,/Missing Office Worker Finally Found After 20 Years\./,'the headline is whole');
  const office=compiled('Night Office Tower');
  assert.doesNotMatch(office.positive,/no people|empty location/,'unspecified office occupancy remains unresolved');assert.doesNotMatch(office.negative,/people|person|character|figure/);assert.match(office.positive,/no text/);
  assert.doesNotMatch(compileReferencePrompt({kind:'background',name:'Forest',description:'Ancient cedars',style:'Illustrated'}).positive,/subjects/);
});

test('an object prompt starts with its name, which says what the object is',()=>{
  const bell=compileReferencePrompt({kind:'object',name:'Blue Bicycle Bell',description:"Nico's bell, which he leaves beside the frame."});
  assert.match(bell.positive,/^Blue Bicycle Bell, Nico's bell/);
  assert.match(compileReferencePrompt({kind:'object',name:'Lantern'}).positive,/^Lantern, Illustrated,/,'selected style follows the object identity');
  assert.match(compileReferencePrompt({kind:'object',name:'Lantern'}).positive,/only the object/,'framing appears once');
  assert.match(compileReferencePrompt({kind:'object',name:'Lantern',description:'Brass.',tags:true}).positive,/^masterpiece, best quality, very aesthetic, absurdres, object, lantern, brass,/);
  assert.doesNotMatch(compileReferencePrompt({kind:'object',name:"Eli's Portrait",description:'The frame she brings.'}).negative,/\bface\b/,'a portrait keeps its face');
  assert.doesNotMatch(compileReferencePrompt({kind:'character',name:'Nico',description:'A boy in a blue shirt.'}).positive,/Nico/);
});

test('a long field is kept whole: no word budget drops authored detail',()=>{
  const long=Array.from({length:130},(_,i)=>'detail'+i).join(' ');
  const r=compileReferencePrompt({kind:'object',name:'Lantern',description:'A brass lantern.',fields:{Materials:long,Colors:'Warm gold.'}});
  assert.deepEqual(r.omitted,[]);
  assert.ok(r.positive.includes('detail0 ')&&r.positive.includes('detail129'));
  assert.match(r.positive,/A brass lantern/);assert.match(r.positive,/Warm gold/);
});

const plan={title:'E',logline:'L',storyArc:'A',characters:[{name:'Kael',description:'a young adventurer with a crimson scarf'}],environments:[{name:'Temple',description:'a black stone temple'}],
  scenes:[{title:'Arrival',seconds:15,beat:'b',narration:'n',dialogue:[],characters:['Kael'],environment:'Temple',shot:'s',art:'a',motion:'m',transition:'Cut',audio:'x',sourceIds:[]}]};
async function setup(t,{generation={},quality='Draft',mock:options}={}){
  const f=await app(t);
  const {body:{id}}=await f.post('/projects',{title:'E',kind:'Folklore',format:'16:9'});
  await f.post(`/projects/${id}/creative/config`,{version:0,config:{...configDefault,duration:15,quality,renderingStyle:'Illustrated',generation}});
  const d=await f.post(`/projects/${id}/creative/draft`,{version:1,draft:plan});
  assert.equal((await f.post(`/projects/${id}/creative/approve`,{version:d.body.version})).status,200);
  await f.post(`/projects/${id}/asset-list/sync`);
  const requirement=async()=>(await f.state()).imagegen.requirements.find(r=>r.project_id===id&&r.key==='character:kael');
  const r=await requirement(),selection={scope:'selected',requirementIds:[r.id]};
  return {f,mock,id,r,requirement,selection,base:`/projects/${id}/imagegen/`};
}
async function finished(f,started,ms=8000){
  assert.equal(started.status,202,JSON.stringify(started.body));
  await until(async()=>(await job(f,started.body.id))?.state!=='running','job did not finish',ms);
  return job(f,started.body.id);
}
