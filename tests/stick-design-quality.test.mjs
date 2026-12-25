// What the AI is told when it designs a reference, what happens without a design, and the checks shown on each reference.
import assert from 'node:assert/strict';
import test from 'node:test';
import {stickDesignPrompt,compileStickDesigns} from '../app/server/creative/stick-design.mjs';
import {cleanDesigns,inShots} from '../app/shared/stick/designs.mjs';
import {describedLook,castHints} from '../app/shared/stick/hints.mjs';
import {lookFor} from '../app/shared/stick/art/looks.mjs';
import {designProblems} from '../app/shared/stick/design-check.mjs';
import {buildStage} from '../app/shared/stick/build.mjs';

const r=(color,...points)=>({type:'rect',color,points,width:.05,glow:false}),e=(color,...points)=>({type:'ellipse',color,points,width:.05,glow:false});
const word=(text,...points)=>({type:'text',color:'#222222',points,width:0,glow:false,text});
const who=(id,name,fields)=>({name,description:name+' of the family',identity:{id,fields}});
const mara=who('mara','Mara',{Hair:'Straight black hair tied in a low bun.',Clothing:'Vivid teal blouse, dark blue trousers, black sandals.'}),nico=who('nico','Nico',{Hair:'Short, slightly uneven black hair.',Clothing:'Orange shirt, charcoal trousers.'}),lita=who('lita','Aunt Lita',{Hair:'Short gray and black hair.',Clothing:'Vivid purple house dress.'});
const person=(id,c)=>({id,type:'human',skin:'#c08a5e',head:[e('#c08a5e',0,0,1,.95)],hairBack:[e(c,0,0,1.1,1)],torso:[r(c,-.5,0,.5,.8)]});
const env=(id,name)=>({name,description:name,identity:{id,fields:{}}});
const draft={title:'T',characters:[mara,nico,lita],props:[{id:'slip',name:'Slip',description:'₱18,000',fields:{}}],environments:[env('k','Kitchen'),env('h','Hall')],scenes:[],
  stickDesigns:cleanDesigns({characters:[person('mara','#0f9b98')],models:[{id:'slip',name:'Slip',shapes:[r('#fff4de',-1,0,1,3)]},{id:'place-h',name:'Hall',shapes:[r('#eed9b0',-20,0,20,18),r('#c9a06a',-20,-12,20,0)]}]})};
const data=(ids,more={})=>JSON.parse(stickDesignPrompt(draft,{ids,style:'Bold Line Stickman',...more}).split('\n').at(-1));

test('a change request carries the design it changes; a fresh design does not',()=>{
  assert.deepEqual(data(['slip'],{instruction:'Red header'}).models[0].current.shapes[0].points,[-1,0,1,3]);
  assert.match(stickDesignPrompt(draft,{ids:['slip'],instruction:'Red header'}),/change only what/i);
  assert.equal(data(['slip']).models[0].current,undefined);
});
test('one character is designed knowing the rest of the cast, and one place knowing the colours of the others',()=>{
  const {cast}=data(['nico']);assert.deepEqual(cast.map(c=>c.name),['Mara','Aunt Lita']);assert.deepEqual(cast[0].drawn,{skin:'#c08a5e',hair:'#0f9b98',clothes:['#0f9b98']});
  assert.deepEqual(data(['place-k']).otherPlaces,[{name:'Hall',colors:['#eed9b0','#c9a06a']}]);
  assert.equal(data(['slip']).cast,undefined);
});
test('dropped shapes are reported, never silent',()=>{
  const notes=[];compileStickDesigns({models:[{id:'slip',name:'Slip',shapes:[...Array.from({length:64},()=>r('#fff4de',-1,0,1,3)),{type:'star'}]}]},draft,['slip'],notes);
  assert.match(notes.join(' '),/Slip: 1 of 65 shapes could not be used/);
});
test('without a design the stock figure follows the described hair and trousers, not the cast order',()=>{
  assert.deepEqual(describedLook(mara),{style:'bun',hair:'#1d1a22',trousers:'#263a59'});
  assert.equal(describedLook(nico).style,'short');assert.equal(describedLook(lita).hair,'#8a8790');
  assert.deepEqual(describedLook(who('x','X',{Hair:'Unruly'})),{});
  assert.equal(lookFor('mara',{...describedLook(mara),place:0}).style,'bun');assert.equal(lookFor('q',{hair:'#8a8790',place:1}).style,'long','what is not described still comes from the cast order');
  const stage={environment:'stage',effect:'none',camera:'static',actors:[{id:'nico',x:0,face:1,scale:1,color:'#f47a20'}],actions:[],props:[]},base={characters:[],models:[],movements:[],effects:[],cast:['mara','nico']};
  const nodes=d=>JSON.stringify(buildStage(stage,d,'Bold Line Stickman',1,4,[],400,400).nodes);
  assert.notEqual(nodes({...base,hints:castHints([mara,nico])}),nodes(base));
});
test('words are kept as real letters, short and only when there are some',()=>{
  const [m]=cleanDesigns({models:[{id:'a',name:'A',shapes:[word('₱18,000',-1,1,1,1.4),word('',-1,1,1,2),word('x'.repeat(90),-1,1,1,2)]}]}).models;
  assert.equal(m.shapes.length,2);assert.equal(m.shapes[0].text,'₱18,000');assert.equal(m.shapes[1].text.length,40);
  assert.equal('text' in cleanDesigns({models:[{id:'a',shapes:[{...r('#ffffff',0,0,1,1),text:'no'}]}]}).models[0].shapes[0],false);
});
const room=[r('#eeddcc',-20,0,20,18),r('#bb9977',-20,-12,20,0)],table=(top,legs)=>[r('#885522',-3,top-.3,3,top),...legs.map(x=>r('#664411',x,0,x+.2,top-.3))];
const place=shapes=>designProblems({id:'place-a',shapes},'place').join(' ');
test('a place is checked for its walls, floor and furniture',()=>{
  assert.equal(place([...room,...table(1.4,[-2.8,2.6])]),'');
  assert.match(place([...room,...table(1.4,[-2.8])]),/one leg/);
  assert.match(place([...room,...table(2.9,[-2.8,2.6])]),/too high/);
  assert.match(place(table(1.4,[-2.8,2.6])),/fill the frame/);
});
test('an object is checked for its size and for resting on its base; a character for covered eyes',()=>{
  const object=(...s)=>designProblems({id:'o',shapes:s},'object').join(' ');
  assert.equal(object(r('#fff4de',-1,0,1,3)),'');assert.match(object(r('#fff4de',-6,0,6,9)),/larger/);assert.match(object(r('#fff4de',-.05,0,.05,.1)),/tiny/);assert.match(object(r('#fff4de',-1,3,1,4)),/above/);
  const c=cleanDesigns({characters:[person('a','#111111')]}).characters[0];
  assert.deepEqual(designProblems(c,'character'),[]);
  assert.match(designProblems({...c,hairFront:[r('#111111',-1,-.2,1,.9)]},'character').join(' '),/eyes/);
  assert.match(designProblems({...c,hairBack:[],hairFront:[]},'character',{hair:'Long black'}).join(' '),/no hair/);
});
test('a drawing keeps every shape the AI drew, however many, and nothing warns about a limit',()=>{
  const many=n=>Array.from({length:n},(_,i)=>r('#a0602f',i/100,0,i/100+1,1)),[place]=cleanDesigns({models:[{id:'place-x',name:'Yard',shapes:many(400),parts:[{spin:'wheel',pivot:[0,1],shapes:many(50)}]}]}).models;
  assert.equal(place.shapes.length,400);assert.equal(place.parts[0].shapes.length,50);
  const [person]=cleanDesigns({characters:[{id:'p',head:many(40),torso:many(45),hairBack:many(41),hairFront:many(42),face:many(30)}]}).characters;
  assert.deepEqual(['head','torso','hairBack','hairFront','face'].map(k=>person[k].length),[40,45,41,42,30]);
  for(const n of [60,140])assert.doesNotMatch(designProblems({...place,shapes:many(n)},'place').join(' '),/shapes/);
});
test('an object that no planned shot shows is known, so its card can say so',()=>{
  const plan=stage=>({scenes:[{production:{shots:[{stage}]}}]});
  assert.equal(inShots(plan({objects:[{model:'slip'}]}),'slip'),true);
  assert.equal(inShots(plan({objects:[]}),'slip'),false);
  assert.equal(inShots({scenes:[{}]},'slip'),true,'before the shots are planned it may still be needed');
});
