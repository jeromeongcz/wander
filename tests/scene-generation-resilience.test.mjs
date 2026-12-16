// Slips in an AI scene answer that used to throw away the whole scene.
import test from 'node:test';
import assert from 'node:assert/strict';
import {compileNarrative,approveNarrative,compileScene} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/shared/creative.ts';

const p={title:'Elevator',title_custom:1,premise:'A worker encounters an impossible floor',kind:'Original short story',format:'9:16'};
const config={...configDefault,duration:120,sceneCount:2,details:{research:'automatic',fields:{'Production plan format':'Sequences'}}};
const sentences='Mateo waited by the lift all night. Owen never came down to meet him. The doors opened on an empty floor.';
const build=(narration=sentences,dialogue=[{speaker:'Mateo',line:'Ground floor.'}])=>{
 const raw={title:'Elevator',logline:'A worker enters an impossible elevator',storyArc:'He escapes.',script:[{key:'Setup',value:'After work'},{key:'Meaningful ending',value:'He escapes'}],characters:[{name:'Mateo',description:'Young office worker'},{name:'Owen',description:'Guard'}],environments:[{name:'Tower',description:'Office tower'}],props:[{name:'Phone',description:'Black smartphone'}],scenes:[{title:'One',seconds:100,beat:'Mateo walks',narration,dialogue,characters:['Mateo','Owen'],environment:'Tower',sourceIds:[]},{title:'Two',seconds:20,beat:'Mateo escapes',narration:'',dialogue:[],characters:['Mateo'],environment:'Tower',sourceIds:[]}]};
 return approveNarrative(compileNarrative(raw,null,p,config,'f'),p,config,'f');
};
const draft=build();
const [M,O]=draft.characters.map(x=>x.identity.id),E=draft.environments[0].identity.id,P=draft.props[0].id;
const state=(at,description)=>({at,description,change:at===0?'new-composition':'structural',preserve:'Same',visibleSubjectIds:[M,E],primaryConditioningId:null,overrides:[],subjectStates:[],focus:'Lift',framing:'Medium',visibleText:'',faceImportance:null});
// 7 + 7 + 7 words: one sentence in each shot.
const plan=()=>({objective:'Walk',emotion:'Uneasy',style:[],shots:[
 {title:'A',seconds:34,fields:[{key:'Framing',value:'Medium'}],characterIds:[M],objectIds:[],camera:'Static',narrationWords:7,dialogueLines:0,states:[state(0,'Mateo walks to the lift'),state(20,'Mateo stops at the doors')],movements:[]},
 {title:'B',seconds:33,fields:[{key:'Framing',value:'Close'}],characterIds:[M],objectIds:[],camera:'Static',narrationWords:7,dialogueLines:1,states:[state(0,'Mateo presses the button'),state(20,'Mateo steps back')],movements:[]},
 {title:'C',seconds:33,fields:[{key:'Framing',value:'Wide'}],characterIds:[M],objectIds:[],camera:'Static',narrationWords:7,dialogueLines:0,states:[state(0,'The doors slide open'),state(20,'Mateo stares into the dark floor')],movements:[]}]});
const compile=(mutate,d=draft)=>{
 const input=plan();mutate?.(input,input.shots[0],input.shots[0].states[0]);
 const notes=[],out=compileScene(input,d,d.scenes[0],p,config,'f',notes);
 return {notes:notes.join('\n'),shots:out.scenes[0].production.shots,draft:out};
};
const spoken=(shots,kind='narration')=>shots.map(s=>s.sequences.filter(q=>q.kind===kind).map(q=>q.description).join(' '));
const frames=shot=>shot.sequences.find(q=>q.fullFrame);
const words=sentences.split(' ').length;

test('the fixture compiles as it is',()=>{
 assert.equal(words,21);
 assert.equal(compile().shots.length,3);
});

for(const [name,counts] of [['short by one',[7,7,6]],['over by one',[7,8,7]],['wrong in the first shot',[6,7,7]],['short by four',[6,5,6]]])
 test(`narration word counts ${name} still save, with every word once and in order`,()=>{
  const r=compile(x=>x.shots.forEach((s,i)=>{s.narrationWords=counts[i];}));
  assert.equal(spoken(r.shots).filter(Boolean).join(' '),sentences);
  assert.match(r.notes,/narration words/);
 });

test('a balanced split lands on sentence ends when one is close',()=>{
 const r=compile(x=>{x.shots[0].narrationWords=6;});
 assert.deepEqual(spoken(r.shots),['Mateo waited by the lift all night.','Owen never came down to meet him.','The doors opened on an empty floor.']);
});

test('word counts that are nowhere near the script are still refused',()=>{
 assert.throws(()=>compile(x=>x.shots.forEach(s=>{s.narrationWords=1;})),/approved narration words/);
});

test('a dialogue line no shot claimed still gets spoken once',()=>{
 const r=compile(x=>{x.shots[1].dialogueLines=0;});
 assert.deepEqual(spoken(r.shots,'dialogue').filter(Boolean),['Ground floor.']);
 assert.match(r.notes,/dialogue line/);
});

test('a dialogue line two shots claimed is spoken once',()=>{
 const r=compile((x,s)=>{s.dialogueLines=1;});
 assert.deepEqual(spoken(r.shots,'dialogue').filter(Boolean),['Ground floor.']);
 assert.match(r.notes,/dialogue line/);
});

const move=extra=>({subjectId:M,type:'walk',visible:'He walks',start:5,end:30,importance:'required',...extra});
test('a cast member who moves joins the shot',()=>{
 const r=compile((x,s)=>{s.movements=[move({subjectId:O})];});
 assert.ok(r.shots[0].characterIds.includes(O));
 assert.match(r.notes,/added Owen to the cast because they move/);
});
test('a prop that moves joins the shot',()=>{
 const r=compile((x,s)=>{s.movements=[move({subjectId:P})];});
 assert.ok(r.shots[0].objectIds.includes(P));
});
test('a movement for an identity that does not exist is still refused',()=>{
 assert.throws(()=>compile((x,s)=>{s.movements=[move({subjectId:'a-stranger'})];}),/motion intent subject/);
});

for(const [name,given,start,end] of [['ends after its shot',{end:35},5,34],['has no length',{start:5,end:5},5,34],['starts after its shot',{start:40,end:50},0,34],['starts before zero',{start:-1},0,30]])
 test(`a movement that ${name} is fitted inside the shot`,()=>{
  const r=compile((x,s)=>{s.movements=[move(given)];});
  const [m]=r.shots[0].motionIntents;
  assert.deepEqual([m.start,m.end],[start,end]);
  assert.match(r.notes,/movement/);
 });

test('a movement with no label is labelled, and one with no description uses its label',()=>{
 assert.equal(compile((x,s)=>{s.movements=[move({type:''})];}).shots[0].motionIntents[0].type,'movement');
 assert.equal(compile((x,s)=>{s.movements=[move({visible:''})];}).shots[0].motionIntents[0].visible,'walk');
});
test('a movement with neither label nor description is left out',()=>{
 const r=compile((x,s)=>{s.movements=[move({type:'',visible:''})];});
 assert.deepEqual(r.shots[0].motionIntents,[]);
});

test('a long shot title is shortened',()=>{
 const r=compile((x,s)=>{s.title='A very long title '.repeat(7);});
 assert.ok(r.shots[0].title.length<=100&&r.shots[0].title.startsWith('A very long title'));
 assert.match(r.notes,/shortened/);
});
test('a shot with no title is numbered',()=>{
 assert.equal(compile((x,s)=>{s.title='';}).shots[0].title,'Shot 1');
});
test('a long camera angle keeps its full text in the shot directions',()=>{
 const angle='Low angle from the floor '.repeat(8).trim();
 const r=compile((x,s)=>{s.fields.push({key:'Camera angle',value:angle});});
 assert.equal(r.shots[0].fields['Camera angle'],angle);
 assert.ok(frames(r.shots[0]).perspective.length<=160);
});
test('a shot direction written twice is kept once',()=>{
 assert.equal(compile((x,s)=>{s.fields.push({key:'Framing',value:'Medium'});}).shots[0].fields.Framing,'Medium');
 assert.equal(compile((x,s)=>{s.fields.push({key:'Framing',value:'From behind'});}).shots[0].fields.Framing,'Medium; From behind');
});
test('a shot direction over the length limit is shortened',()=>{
 const r=compile((x,s)=>{s.fields[0].value='wide '.repeat(200);});
 assert.ok(r.shots[0].fields.Framing.length<=800);
 assert.match(r.notes,/shortened/);
});
test('a shot direction that does not exist is still refused',()=>{
 assert.throws(()=>compile((x,s)=>{s.fields.push({key:'Smell',value:'Damp'});}),/invalid or duplicate shot directions/);
});

test('two frames with the same description become one still',()=>{
 const r=compile((x,s)=>{s.states[1].description=s.states[0].description;});
 assert.equal(frames(r.shots[0]).method,'static');
 assert.equal(frames(r.shots[0]).description,'Mateo walks to the lift');
 assert.match(r.notes,/same/);
});
for(const index of [0,1])
 test(`frame ${index+1} saying only "Unchanged" is dropped`,()=>{
  const r=compile((x,s)=>{s.states[index].description='Unchanged';});
  assert.equal(frames(r.shots[0]).method,'static');
  assert.equal(frames(r.shots[0]).description,index?'Mateo walks to the lift':'Mateo stops at the doors');
 });
test('a shot with no described frame at all is still refused',()=>{
 assert.throws(()=>compile((x,s)=>{s.states.forEach(t=>{t.description='Unchanged';});}),/concrete visible action/);
});

const long=Array.from({length:17},(_,i)=>`Floor number ${i+1} passed by the glass without a single light on.`).join(' ');
const longDraft=build(long);
const allInA=(x,s)=>{s.narrationWords=long.split(' ').length;x.shots[1].narrationWords=0;x.shots[2].narrationWords=0;};
test('more narration than one line holds is split into lines at sentence ends, inside the same shot',()=>{
 assert.ok(long.length>1000&&long.length<1200);
 const r=compile(allInA,longDraft);
 const cues=r.shots[0].sequences.filter(q=>q.kind==='narration');
 assert.ok(cues.length>=3);
 assert.ok(cues.every(q=>q.description.length<=500&&/on\.$/.test(q.description)));
 assert.equal(cues.map(q=>q.description).join(' '),long);
 assert.equal(cues[0].start,0);
 assert.equal(cues.at(-1).end,34);
 cues.slice(1).forEach((q,i)=>assert.equal(q.start,cues[i].end));
 assert.equal(new Set(cues.map(q=>q.id)).size,cues.length);
 assert.equal(r.shots[0].fields.Narration,long);
});
test('a long stretch of narration over one image is pointed out',()=>{
 const r=compile((x,s)=>{allInA(x,s);s.states=[s.states[0]];},longDraft);
 assert.match(r.notes,/A: holds one image for 34s of narration/);
});
test('the request asks for a new visual state as the narration moves on',async()=>{
 const {scenePlanningPrompt}=await import('../app/server/creative/staged.mjs');
 const prompt=scenePlanningPrompt(draft,draft.scenes[0],p,config);
 assert.match(prompt,/new visual state about every sentence or two of narration/);
 assert.doesNotMatch(prompt,/within 500 characters per shot/);
});

// Regenerating a scene that has a frame the user edited by hand.
const editedDraft=(shotIndex=0,prepare)=>{
 const out=compile(x=>prepare?.(x)).draft,next=structuredClone(out);
 const d=frames(next.scenes[0].production.shots[shotIndex]).stateDirections[0];
 d.manualOverride=true;d.focus='MY HAND EDIT';
 return next;
};
const held=shot=>frames(shot).stateDirections.filter(d=>d.manualOverride);
const describedFrames=shot=>{const q=frames(shot);return q.method==='static'?[q.description]:q.poses.map(x=>x.replace(/^[\d.]+s: /,''));};

test('regenerating keeps a hand-edited frame when the AI words it differently',()=>{
 const before=editedDraft();
 const r=compile((x,s,t)=>{t.description='Mateo crosses the lobby';s.states[1].description='Mateo waits, arms folded';},before);
 assert.deepEqual(describedFrames(r.shots[0]),['Mateo walks to the lift','Mateo waits, arms folded']);
 assert.deepEqual(held(r.shots[0]).map(d=>d.focus),['MY HAND EDIT']);
 assert.match(r.notes,/A: kept the visual state you edited by hand/);
});
test('regenerating keeps a hand-edited frame when the AI renames its shot',()=>{
 const before=editedDraft();
 const r=compile((x,s,t)=>{s.title='Across the lobby';t.description='Mateo crosses the lobby';},before);
 assert.equal(r.shots[0].title,'A');
 assert.equal(r.shots[0].id,before.scenes[0].production.shots[0].id);
 assert.deepEqual(held(r.shots[0]).map(d=>d.focus),['MY HAND EDIT']);
});
test('regenerating keeps a hand-edited frame when the AI turns its shot into a still',()=>{
 const before=editedDraft();
 const r=compile((x,s)=>{s.states=[state(0,'Mateo alone in the lobby')];},before);
 assert.equal(frames(r.shots[0]).method,'frames');
 assert.ok(describedFrames(r.shots[0]).includes('Mateo walks to the lift'));
 assert.equal(held(r.shots[0]).length,1);
});
test('regenerating keeps a hand-edited still when the AI animates its shot',()=>{
 const before=editedDraft(0,x=>{x.shots[0].states=[state(0,'Mateo leans on the wall')];});
 const r=compile(null,before);
 assert.equal(frames(r.shots[0]).method,'static');
 assert.deepEqual(describedFrames(r.shots[0]),['Mateo leans on the wall']);
 assert.equal(held(r.shots[0]).length,1);
});
test('regenerating keeps a hand-edited frame when the AI returns fewer shots',()=>{
 const before=editedDraft(2);
 const r=compile(x=>{x.shots.pop();x.shots[1].seconds=66;x.shots[1].narrationWords=14;},before);
 assert.equal(r.shots.length,2);
 assert.equal(held(r.shots[1]).length,1);
 assert.ok(describedFrames(r.shots[1]).includes('The doors slide open'));
});
test('a hand-edited frame brings the people it shows into the regenerated shot',()=>{
 const before=editedDraft(0,x=>{x.shots[0].characterIds=[M,O];x.shots[0].states[0].visibleSubjectIds=[M,O,E];});
 const next=structuredClone(before),d=frames(next.scenes[0].production.shots[0]).stateDirections[0];
 assert.ok(d.visibleSubjectIds.includes(O));
 const r=compile((x,s,t)=>{t.description='Mateo crosses the lobby';},next);
 assert.ok(r.shots[0].characterIds.includes(O));
});
test('a scene with no hand edits is replaced as before',()=>{
 const before=compile().draft;
 const r=compile((x,s,t)=>{s.title='Across the lobby';t.description='Mateo crosses the lobby';},before);
 assert.equal(r.shots[0].title,'Across the lobby');
 assert.doesNotMatch(r.notes,/by hand/);
});
