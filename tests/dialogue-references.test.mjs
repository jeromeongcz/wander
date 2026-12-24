import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validatePlan,configDefault} from '../app/server/creative/schema.mjs';
import {joinSpeakers,joinedMembers} from '../app/shared/group-speaker.ts';
import {repairPlanReferences} from '../app/server/creative/repair.mjs';

const draft=()=>({title:'The radio',logline:'A voice answers.',storyArc:'A call receives an unexpected reply.',
  characters:[{name:'Mara Venn',description:'Station keeper.',identity:{id:'char_mara'}}],environments:[{name:'Station',description:'An empty station.'}],
  scenes:[{title:'Reply',seconds:5,beat:'A voice answers.',narration:'',characters:['Mara Venn'],environment:'Station',
    dialogue:[{speaker:'Mara Venn',line:'Identify yourself.'},{speaker:'Unknown Voice',line:'Below you.'}],
    shot:'Wide',art:'Dim station',motion:'Still',transition:'Cut',audio:'Radio',sourceIds:[]}]});
const config={...configDefault,duration:5,dialogue:true};

test('AI dialogue registers omitted named speakers and preserves every line without mutating the response',()=>{
  const raw=draft(),before=structuredClone(raw);
  const saved=validatePlan(raw,config,'Folklore',false,{ai:true});
  assert.deepEqual(saved.scenes[0].characters,['Mara Venn','Unknown Voice']);
  assert.deepEqual(saved.scenes[0].dialogue,raw.scenes[0].dialogue);
  assert.equal(saved.characters[1].name,'Unknown Voice');
  assert.deepEqual(raw,before);
});
test('AI speaker identity IDs resolve to registered names',()=>{
  const raw=draft();raw.scenes[0].dialogue=[{speaker:'char_mara',line:'Hello.'}];
  assert.equal(validatePlan(raw,config,'Folklore',false,{ai:true}).scenes[0].dialogue[0].speaker,'Mara Venn');
});
test('manual edits still reject unknown speakers and dialogue-off remains enforced',()=>{
  assert.throws(()=>validatePlan(draft(),config,'Folklore'),/Invalid dialogue speaker/);
  assert.throws(()=>validatePlan(draft(),{...config,dialogue:false},'Folklore',false,{ai:true}),/Dialogue is off/);
});

test('a line said together goes to one of the speakers and never makes a new character',()=>{
  const who=(...names)=>names.map(name=>({name,description:name})),plan=(speaker,characters=['Nico','Mila','Romy'],cast=who('Nico','Mila','Romy'))=>repairPlanReferences({characters:cast,scenes:[{characters,dialogue:[{speaker,line:'Maligayang Pasko!'}]}]});
  for(const speaker of ['Nico, Mila, at Romy','Nico at Mila','NICO & Romy','Nico, Mila and Romy','Nico/Mila','Lahat','Everyone','Sabay-sabay']){
    const out=plan(speaker);assert.deepEqual(out.characters.map(c=>c.name),['Nico','Mila','Romy'],speaker);assert.equal(out.scenes[0].dialogue[0].speaker,'Nico',speaker);assert.equal(out.scenes[0].dialogue[0].line,'Maligayang Pasko!');
  }
  // Everyone named is in the scene, and a joined name in the cast list is taken apart too.
  assert.deepEqual(plan('Mila at Romy',['Nico']).scenes[0].characters,['Nico','Mila','Romy']);assert.equal(plan('Mila at Romy',['Nico']).scenes[0].dialogue[0].speaker,'Mila');
  assert.deepEqual(plan('Nico',['Nico, Mila, at Romy']).scenes[0].characters,['Nico','Mila','Romy']);
  // Someone who really has such a name, or is not all known, stays as written.
  assert.equal(plan('Rosa at Lino',['Rosa at Lino'],who('Rosa at Lino','Rosa','Lino')).scenes[0].dialogue[0].speaker,'Rosa at Lino');
  assert.equal(plan('Nico at Tindera').scenes[0].dialogue[0].speaker,'Nico at Tindera');assert.equal(plan('Tindera').characters.at(-1).name,'Tindera');
  assert.equal(plan('Lahat',[],[]).scenes[0].dialogue[0].speaker,'Lahat','with nobody known there is no one to give it to');
});

test('a joined speaker already saved as a character can be taken out, unless a shot draws it',()=>{
  const c=(name,id)=>({name,description:name,identity:{id}}),joined='Nico, Mila, at Romy';
  const draft={characters:[c('Nico','n1'),c('Mila','m1'),c('Romy','r1'),c(joined,'g1')],scenes:[{characters:['Romy'],dialogue:[{speaker:'Romy',line:'Hi.'}],production:{shots:[]}},{characters:['Nico',joined],dialogue:[{speaker:joined,line:'Maligayang Pasko!'}],production:{shots:[]}}]},before=structuredClone(draft);
  const out=joinSpeakers(draft,joined);assert.deepEqual(draft,before);assert.deepEqual(out.characters.map(x=>x.name),['Nico','Mila','Romy']);
  assert.deepEqual(out.scenes[1].characters,['Nico','Mila','Romy']);assert.deepEqual(out.scenes[1].dialogue,[{speaker:'Nico',line:'Maligayang Pasko!'}]);assert.equal(out.scenes[0],draft.scenes[0]);
  assert.deepEqual(joinedMembers(draft,'Nico'),[]);draft.scenes[1].production={shots:[{characterIds:['g1']}]};assert.equal(joinSpeakers(draft,joined),draft);
});
