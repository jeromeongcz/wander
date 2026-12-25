import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStage,stageSchema} from '../app/shared/stick/stage.mjs';
import {compileNarrative,approveNarrative,compileScene,assertSceneSpeech} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/shared/creative.ts';

const actor=(id,x=0)=>({id,x,face:1,scale:1,color:'#d5a64e'});
const base={environment:'village',effect:'none',camera:'static',actors:[actor('a',-1),actor('b',1)],actions:[],props:[]};
const check=(extra,options={})=>validateStage({...base,...extra},{characterIds:['a','b'],seconds:4,title:'Gate',...options});
const action=(kind,extra)=>({actions:[{subject:'a',kind,start:0,duration:1,...extra}]});

test('a valid stage round-trips, and nulls from a strict answer are dropped',()=>{
  const stage=check({shot:'close',focus:'a',time:'night',life:'gentle',transition:'Fade',crowd:{count:5,activity:'walk'},
    comic:[{kind:'sweat',subject:'a',start:0,duration:1}],...action('walk',{targetX:2,height:null,movement:null})});
  assert.deepEqual(check(stage),stage);assert.ok(!('height' in stage.actions[0]));assert.equal(stage.shot,'close');
});
test('impossible actions are refused and name the shot',()=>{
  for(const [extra,pattern,options] of [
    [action('walk',{targetX:2,duration:.1}),/walk/],[action('walk'),/targetX/],[{actors:[actor('zz')]},/zz/],
    [action('wave',{start:3.8}),/shot/],[action('fly',{height:2}),/fly/],[action('kneel'),/kneel/,{characterTypes:{a:'bird'}}],
    [{actions:[...action('walk',{targetX:2,duration:2}).actions,...action('sit',{start:1}).actions]},/overlap/],
    [action('hug',{with:'zz'}),/zz/],[action('dance'),/dance/],[action('custom',{movement:'nope'}),/nope/],
    [{actors:[actor('a',9)]},/-5/],[{environment:'moon'},/environment/]
  ])assert.throws(()=>check(extra,options),error=>/^Shot Gate: /.test(error.message)&&pattern.test(error.message),JSON.stringify(extra));
});
test('body type decides what an animal can do, and objects move by category',()=>{
  assert.ok(check(action('fly',{height:2,targetX:1}),{characterTypes:{a:'bird'}}));
  assert.ok(check(action('jump',{height:1}),{characterTypes:{a:'quadruped'}}));
  assert.throws(()=>check(action('sit'),{characterTypes:{a:'fish'}}),/sit/);
  const boat={objects:[{id:'o',model:'m',x:0,y:0,scale:1,face:1}],actions:[{subject:'o',kind:'sail',start:0,duration:2,targetX:3}]};
  assert.ok(check(boat,{categories:{m:'water'}}));
  assert.throws(()=>check(boat,{categories:{m:'land'}}),/sail/);
});
test('the schema is strict: every property is required',()=>{
  const walk=node=>{if(node?.properties){assert.equal(node.additionalProperties,false);assert.deepEqual(node.required,Object.keys(node.properties));Object.values(node.properties).forEach(walk)}
    if(node?.items)walk(node.items);node?.anyOf?.forEach(walk)};
  walk(stageSchema);
});

const p={title:'Elevator',title_custom:1,premise:'A worker encounters an impossible floor',kind:'Original short story',format:'9:16'};
const config={...configDefault,duration:187,sceneCount:2,details:{research:'automatic',fields:{'Production plan format':'Sequences'}}};
const raw={title:'Elevator',logline:'A worker enters an impossible elevator',storyArc:'He discovers the abandoned office and escapes.',script:[{key:'Setup',value:'After work'},{key:'Meaningful ending',value:'He escapes'}],characters:[{name:'Mateo',description:'Young office worker',appearance:{age:'28 years old',hair:'Short black hair',clothing:'White office shirt',physicalDescription:'Lean build, oval face'}}],environments:[{name:'Tower',description:'Office tower'}],props:[{name:'Phone',description:'Black smartphone'}],scenes:[{title:'After Hours',seconds:30,beat:'Mateo walks into the elevator',narration:'The shift is over.',dialogue:[{speaker:'Mateo',line:'Ground floor.'}],characters:['Mateo'],environment:'Tower',sourceIds:[]},{title:'Impossible floor',seconds:157,beat:'Mateo discovers the abandoned office and escapes',narration:'',dialogue:[],characters:['Mateo'],environment:'Tower',sourceIds:[]}]};
const namespace='fixture';

test('a scene answer with a stage per shot compiles without any picture, keeping speech word for word',()=>{
  const draft=approveNarrative(compileNarrative(raw,null,p,config,namespace),p,config,namespace),scene=draft.scenes[0];
  const who=draft.characters[0].identity.id;
  const shot=(title,seconds,narrationWords,dialogueLines)=>({title,seconds,fields:[],characterIds:[who],objectIds:[],camera:'Static',narrationWords,dialogueLines,
    stage:{environment:'room',effect:'none',camera:'static',actors:[{id:who,x:0,face:1,scale:1,color:'#d5a64e'}],actions:[{subject:who,kind:'custom',movement:'bow',start:0,duration:2}],props:[],objects:[],comic:[],crowd:null}});
  const words=scene.narration.split(/\s+/).filter(Boolean).length,lines=scene.dialogue.length;
  const frames=[{at:0,lean:0},{at:1,lean:.6}];
  const answer={objective:scene.beat,emotion:'Uneasy',style:[],movements:[{id:'bow',name:'Bow',type:'human',seconds:2,frames}],
    shots:[shot('One',Math.ceil(scene.seconds/2),words,0),shot('Two',Math.floor(scene.seconds/2),0,lines)]};
  const next=compileScene(answer,draft,scene,p,config,namespace),shots=next.scenes[0].production.shots;
  assert.equal(shots[0].stage.environment,'room');assert.match(shots[0].stage.place,/^place-/);
  assert.ok(shots.every(s=>s.sequences.every(q=>q.method==='audio')));
  assertSceneSpeech(next,next.scenes[0]);
  assert.equal(next.stickDesigns.movements[0].id,'bow');
  const bad=structuredClone(answer);bad.shots[0].stage.actions[0]={subject:who,kind:'walk',start:0,duration:.1,targetX:1};
  assert.throws(()=>compileScene(bad,draft,scene,p,config,namespace),/Shot One: walk/);
  // One small mistake does not cost the whole scene: a card is fitted, and one impossible movement among others is left out.
  const near=structuredClone(answer),notes=[];near.shots[0].stage.inserts=[{preset:'phone',presentation:'fullFrame',purpose:'shows who is calling',start:1,duration:1.5,title:'Nanay',layout:'call'}];
  near.shots[0].stage.actions.push({subject:who,kind:'custom',movement:'opens the door slowly',start:3,duration:1});
  const kept=compileScene(near,draft,scene,p,config,namespace,notes).scenes[0].production.shots[0].stage;
  assert.ok(kept.inserts[0].duration>=2.1);assert.deepEqual(kept.actions.map(a=>a.movement),['bow']);assert.equal(notes.filter(n=>/^One: /.test(n)).length,2);
});

test('a single stage shot can be refined without touching its neighbour or the speech',async()=>{
  const {plannedShotRefinement}=await import('../app/server/creative/staged.mjs');
  const draft=approveNarrative(compileNarrative(raw,null,p,config,namespace),p,config,namespace),scene=draft.scenes[0],who=draft.characters[0].identity.id;
  const words=scene.narration.split(/\s+/).filter(Boolean).length;
  const shot=(title,seconds,narrationWords,dialogueLines)=>({title,seconds,fields:[],characterIds:[who],objectIds:[],camera:'Static',narrationWords,dialogueLines,
    stage:{environment:'room',actors:[{id:who,x:0,face:1,scale:1,color:'#d5a64e'}],actions:[]}});
  const first=shot('One',Math.ceil(scene.seconds/2),words,0),second=shot('Two',Math.floor(scene.seconds/2),0,scene.dialogue.length);
  const planned=compileScene({objective:scene.beat,emotion:'Calm',style:[],shots:[first,second]},draft,scene,p,config,namespace);
  const [a,b]=planned.scenes[0].production.shots;
  const target=plannedShotRefinement({type:'shot',sceneId:scene.production.id,shotId:a.id,instruction:'Make it night'},planned,p,config,namespace);
  assert.ok(target.schema.properties.stage);
  const next=target.apply({...first,stage:{...first.stage,time:'night'}}).scenes[0].production.shots;
  assert.equal(next[0].stage.time,'night');assert.equal(next[0].id,a.id);assert.deepEqual(next[1],b);
  assert.throws(()=>target.apply({...first,seconds:first.seconds+1}),/exact duration/);
});

test('fixing one shot tells the AI the stage rules, loses only what cannot be used, and leaves every other shot where it is',async()=>{
  const {plannedShotRefinement}=await import('../app/server/creative/staged.mjs'),story={...raw,environments:[...raw.environments,{name:'Roof',description:'The roof'}],scenes:[raw.scenes[0],{...raw.scenes[1],environment:'Roof'}]};
  const draft=approveNarrative(compileNarrative(story,null,p,config,namespace),p,config,namespace),scene=draft.scenes[0],who=draft.characters[0].identity.id;
  const elsewhere=draft.environments.find(e=>e.name!==scene.environment);assert.ok(elsewhere,'the story has a second place');
  const words=scene.narration.split(/\s+/).filter(Boolean).length;
  const shot=(title,seconds,narrationWords,dialogueLines,place)=>({title,seconds,fields:[],characterIds:[who],objectIds:[],camera:'Static',narrationWords,dialogueLines,
    stage:{environment:'room',place,actors:[{id:who,x:0,face:1,scale:1,color:'#d5a64e'}],actions:[]}});
  const first=shot('One',Math.ceil(scene.seconds/2),words,0,null),second=shot('Two',Math.floor(scene.seconds/2),0,scene.dialogue.length,elsewhere.name);
  const bow={id:'bow',name:'Bow',type:'human',seconds:2,frames:[{at:0,lean:0},{at:1,lean:.6}]};
  const planned=compileScene({objective:scene.beat,emotion:'Calm',style:[],movements:[bow],shots:[first,second]},draft,scene,p,config,namespace);
  const [a,b]=planned.scenes[0].production.shots;assert.equal(b.stage.place,'place-'+elsewhere.identity.id);
  const target=plannedShotRefinement({type:'shot',sceneId:scene.production.id,shotId:a.id,instruction:'She is in the wrong place.'},planned,p,config,namespace);
  assert.ok(target.prompt.includes(elsewhere.name)&&/"bow"/.test(target.prompt)&&/actors lists who is on screen/.test(target.prompt),'the rules, the places and the movements are in the request');
  const act=(subject,kind,extra)=>({subject,kind,start:0,duration:1,...extra}),notes=[];
  const next=target.apply({...first,stage:{...first.stage,place:elsewhere.name,crowd:{count:4,activity:'stand'},comic:[{kind:'sweat',subject:'crowd',start:0,duration:1}],
    actions:[act(who,'smile'),act(who,'custom',{movement:'bow'}),act(who,'custom',{movement:'He rides the bike away.'}),act('crowd','custom',{movement:'They play.'}),act('departing-bus','drive',{targetX:3})]}},notes).scenes[0].production.shots;
  assert.deepEqual(next[0].stage.actions.map(q=>q.kind+(q.movement??'')),['smile','custombow']);assert.equal(next[0].stage.crowd.count,4);assert.deepEqual(next[0].stage.comic,[]);
  assert.equal(next[0].stage.place,b.stage.place,'the shot can move to another place');assert.deepEqual(next[1],b,'the other shot stays where it was');
  assert.match(notes.join(' '),/One: left out 3 movements and 1 mark that could not be drawn/);
  assert.throws(()=>target.apply({...first,stage:{...first.stage,actions:[act('crowd','talk')]}}),/unknown character "crowd"/,'an answer with nothing usable is refused');
});
