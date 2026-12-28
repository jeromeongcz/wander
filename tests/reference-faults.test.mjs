// Faults found in a real project's references: each one is drawn right from the saved data, and the request that caused it now says better.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage,storytime} from '../app/shared/stick/build.mjs';
import {flatten} from '../app/shared/stick/paint.mjs';
import {resolveProps,resolveInserts} from '../app/shared/stick/props.mjs';
import {categoryOf} from '../app/shared/stick/moves.mjs';
import {stageFacts} from '../app/shared/stick/designs.mjs';
import {storyLook} from '../app/shared/stick/hints.mjs';
import {cleanModels} from '../app/shared/stick/models.mjs';
import {strangersFor} from '../app/shared/stick/strangers.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';
import {placeKind} from '../app/shared/stick/dressing.mjs';
import {layTable,setDown} from '../app/shared/stick/placement.mjs';
import {designProblems} from '../app/shared/stick/design-check.mjs';
import {stickDesignPrompt,compileStickDesigns} from '../app/server/creative/stick-design.mjs';

const r=(color,...points)=>({type:'rect',color,points,width:0,glow:false}),o=(color,...points)=>({type:'ellipse',color,points,width:0,glow:false});
const wheel=x=>({pivot:[x,.4],spin:'wheel',shapes:[o('#222222',0,0,.4,.4)]});
const jeep={id:'jeep',name:'Last jeepney',category:'object',shapes:[r('#2255aa',-3,.4,3,2)],parts:[wheel(-2),wheel(2)],seats:[]};
const tag={id:'tag',name:'Ana’s name tag',category:'object',shapes:[r('#ffffff',-1.5,0,1.5,1.8)]},bag={id:'bag',name:'Work bag',category:'object',shapes:[r('#aa2233',-1,0,1,2)]};
const table={id:'set',name:'Set table',category:'object',shapes:[r('#6b392f',-2.7,0,2.7,1.3),r('#f6e5c2',-2.8,1.18,2.8,1.48),r('#c93535',-2.8,.15,-2.1,1.18),o('#fff7e7',-1.2,1.51,.64,.17),o('#fff7e7',1.2,1.51,.64,.17)]};
const designs=models=>({characters:[],models,movements:[],effects:[],cast:['a']}),actor={id:'a',x:0,face:1,scale:1,color:'#cf3f3a'};
const stage=extra=>({environment:'room',effect:'none',camera:'static',shot:'medium',actors:[actor],actions:[],props:[],objects:[],comic:[],...extra});
const build=(s,models,t=1,style=storytime)=>buildStage(s,designs(models),style,t,4,[],720,1280),prop=(model,x=0,y=0,more={})=>({model,x,y,scale:1,front:true,motion:'none',...more});

test('a vehicle saved as a plain object still drives, because it has wheels',()=>{
  assert.equal(categoryOf(jeep),'land');assert.equal(categoryOf(bag),'object');assert.equal(stageFacts({models:[jeep]},[]).categories.jeep,'land');
  const s=stage({environment:'stage',objects:[{id:'jeep',model:'jeep',x:0,y:0,scale:1,face:1,riders:[]}],actions:[{subject:'jeep',kind:'drive',start:0,duration:3,targetX:4}]});
  for(const style of [storytime,'Cinematic Cartoon'])assert.doesNotThrow(()=>build(s,[jeep],1,style));
});
test('medium brown skin is brown, and medium alone is not',()=>{
  const skin=text=>storyLook({name:'x',identity:{fields:{'Facial characteristics':text}}}).skin;
  assert.equal(skin('medium brown skin'),'#a56a45');assert.equal(skin('warm brown skin'),skin('brown skin'));assert.equal(skin('light brown skin'),'#cf9768');assert.equal(skin('warm beige skin'),'#e6b88f');assert.equal(skin('medium skin'),'#e6b88f');
});
test('words are matched whole: a four-legged chair is not an egg',()=>{
  assert.deepEqual(resolveProps([{model:'four-legged chair'}]).missing,['four-legged chair']);assert.match(resolveProps([{model:'plate of rice and eggs'}]).props[0].model,/^app:plate/);
});
test('a close-up that names its design in words finds it, or is shown without a picture',()=>{
  const clock={id:'c1',name:'Mall wall clock',shapes:[o('#ffffff',0,1,1,1)]};
  const out=resolveInserts([{preset:'card',model:'illuminated street clock'},{preset:'card',model:'moon'},{preset:'card',model:'c1'},{preset:'sign'}],[clock]);
  assert.deepEqual(out.map(x=>x.model),['c1',undefined,'c1',undefined]);assert.equal('model' in out[1],false);
});
test('a name tag is small and worn on the chest; a second thing goes in the other hand',()=>{
  const find=(models,held)=>flatten(build(stage({props:held.map(m=>prop(m,0,0,{holder:'a'}))}),models).nodes).filter(({n})=>n.kind==='poly').map(({m,n})=>({color:n.color,w:Math.abs(m[0])*(Math.max(...n.points.map(p=>p[0]))-Math.min(...n.points.map(p=>p[0]))),x:m[4],y:m[5]}));
  const badge=find([tag],['tag']).find(p=>Math.abs(p.w-.5)<.01);assert.ok(badge,'half a unit wide');assert.ok(badge.y>1.4&&badge.y<2.2);
  const two=find([bag,{...bag,id:'b2'}],['bag','b2']).filter(p=>Math.abs(p.w-1.05)<.01).map(p=>Math.sign(p.x));assert.deepEqual([...new Set(two)].sort(),[-1,1]);
});
test('a design of a laid table gives what lies on it, and the painted table carries it',()=>{
  const {props,models,laid}=layTable([prop('set'),prop('bag',1,1.05)],[table,bag]);assert.ok(laid);
  assert.equal(models.find(m=>m.id==='set-laid').shapes.length,2);assert.equal(props[1].y,0);
  const bare={...table,shapes:table.shapes.slice(0,3)};assert.equal(layTable([prop('set')],[bare]).props[0],null);assert.doesNotThrow(()=>build(stage({props:[prop('set')]}),[bare]));
  const candle={id:'k',name:'Candle',shapes:[r('#ffffff',-1,0,1,3)]};assert.ok(setDown([prop('k')],[candle],'room').props[0].scale<=.3);
});
test('places are known by name: a mall is lit at night, a closed one is not, a street is outdoors',()=>{
  const kind=(name,environment='stage')=>placeKind({environment,place:'p'},[{id:'p',name}]);
  assert.deepEqual(['Mall checkout','Closed checkout','Jeepney stop','Christmas street','Kitchen'].map(n=>kind(n)),['lit','work',null,null,'home']);
  assert.equal(kind('Home gate and doorway','village'),null);assert.equal(kind('Dining','room'),'home');assert.equal(placeKind({environment:'stage'},[]),null);
});
test('the roof of a waiting shed is not a table that is too high',()=>{
  const shapes=[r('#88aacc',-20,-12,20,18),r('#776655',-20,-12,20,0),r('#885522',-2,3.2,2,3.5),r('#664411',-1.9,0,-1.7,3.2),r('#664411',1.7,0,1.9,3.2)],said=name=>designProblems({name,shapes},'place').join();
  assert.doesNotMatch(said('Jeepney stop'),/too high/);assert.match(said('Kitchen'),/too high/);
});
const draft={title:'T',logline:'',characters:[],props:[{id:'jeep',name:'Last jeepney',description:'Leaves'}],environments:[{name:'Jeepney stop',description:'Outside',identity:{id:'e1',fields:{}}}],
  scenes:[{beat:'It leaves',environment:'Jeepney stop',production:{shots:[{stage:stage({objects:[{id:'jeep',model:'jeep',x:0,y:0,scale:1,face:1,riders:[]}],actions:[{subject:'jeep',kind:'drive',start:0,duration:2,targetX:4}]})}]}}]};
test('the design request says what travels and what belongs outdoors, and the answer keeps the vehicle a vehicle',()=>{
  const ask=stickDesignPrompt(draft,{ids:['jeep','place-e1'],style:storytime,format:'9:16'});
  assert.match(ask,/tall 9:16/);assert.match(ask,/colours it has in daylight/);assert.match(ask,/leave them out of a place: Last jeepney/);assert.doesNotMatch(stickDesignPrompt(draft,{ids:['jeep']}),/daylight|leave them out of a place/);
  assert.match(ask,/"moves":"drive"/);assert.match(ask,/from the side facing right/);assert.match(ask,/nothing that belongs on an inside wall/);assert.match(ask,/no shine or spot/);
  const out=compileStickDesigns({characters:[],effects:[],models:[{...jeep,parts:[]}]},draft,['jeep']);assert.equal(out.stickDesigns.models[0].category,'land');
});

test('a wish for what a thing is starts a new drawing; a wish for a detail changes the old one',()=>{
  const drawn={...draft,stickDesigns:{characters:[],models:[jeep],movements:[],effects:[],looks:{},approved:{}}},ask=more=>stickDesignPrompt(drawn,{ids:['jeep'],instruction:'Pinoy Jeepney',style:storytime,language:'Filipino',...more}),models=text=>JSON.parse(text.split('\n').at(-1)).models[0];
  const fresh=ask({fresh:true});assert.equal(models(fresh).current,undefined,'the old shapes are not sent, so they cannot be copied');
  assert.match(fresh,/The person asks: Pinoy Jeepney/);assert.match(fresh,/again from nothing/);assert.match(fresh,/never a car or a van/);assert.match(fresh,/told in Filipino/);assert.match(fresh,/recognise first/);
  const adjust=ask({});assert.ok(models(adjust).current);assert.match(adjust,/copy none of its outline/);assert.match(adjust,/change only what the request needs/);assert.match(adjust,/only writing words on it/);
  assert.doesNotMatch(stickDesignPrompt({...draft,props:[{id:'cup',name:'Cup',description:'A cup'}]},{ids:['cup']}),/jeepney is a long/);
});
test('what was asked is remembered for the next drawing, and can be forgotten',()=>{
  const start={...draft,stickDesigns:{characters:[],models:[jeep],movements:[],effects:[],looks:{},approved:{}}},answer=shapes=>({characters:[],effects:[],models:[{...jeep,shapes}]}),notes=[];
  const once=compileStickDesigns(answer([r('#ffffff',-3,0,3,3)]),start,['jeep'],notes,{instruction:'Pinoy Jeepney',fresh:true});
  assert.deepEqual(once.stickDesigns.requests,{jeep:['Pinoy Jeepney']});assert.deepEqual(notes,[]);
  const next=stickDesignPrompt(once,{ids:['jeep']});assert.match(next,/"askedBefore":\["Pinoy Jeepney"\]/);assert.match(next,/jeepney is a long/);
  assert.deepEqual(compileStickDesigns(answer(jeep.shapes),once,['jeep'],[],{instruction:'Fix this: it floats'}).stickDesigns.requests,{jeep:['Pinoy Jeepney']});
  const pan={...jeep,id:'pan',name:'Pan',category:'object',size:'table'},had={...draft,props:[{id:'pan',name:'Pan',description:'A pan'}],stickDesigns:{characters:[],models:[pan],movements:[],effects:[],looks:{},approved:{}}},sized=instruction=>compileStickDesigns({characters:[],effects:[],models:[{...pan,size:'big'}]},had,['pan'],[],{instruction}).stickDesigns.models[0].size;
  assert.deepEqual([sized('Fix this: it is much larger than a person'),sized('Make it a giant pan')],['table','big'],'a fix keeps the real size, a wish may change it');
  assert.equal('requests' in compileStickDesigns(answer(jeep.shapes),start,['jeep']).stickDesigns,false,'nothing asked, nothing added');
});
test('an adjustment that kept the old drawing says so',()=>{
  const four={...jeep,shapes:[0,1,2,3].map(i=>r('#2255aa',i,0,i+1,2))},start={...draft,stickDesigns:{characters:[],models:[four],movements:[],effects:[],looks:{},approved:{}}},notes=[];
  compileStickDesigns({characters:[],effects:[],models:[{...four,shapes:[...four.shapes,r('#ffffff',0,2,1,3)]}]},start,['jeep'],notes,{instruction:'Pinoy Jeepney'});
  assert.match(notes.join(),/most of the old drawing was kept.*Redraw/);
});

test('a wheel given where it belongs is not moved twice',()=>{
  const at=(x,y)=>({pivot:[2,.5],spin:'wheel',shapes:[o('#222222',x,y,.4,.4),r('#ffffff',x-.1,y-.1,x+.1,y+.1)]}),clean=part=>cleanModels([{...jeep,parts:[part]}])[0].parts[0];
  assert.deepEqual(clean(at(2,.5)).shapes.map(s=>s.points.map(n=>+n.toFixed(6))),clean(at(0,0)).shapes.map(s=>s.points.map(n=>+n.toFixed(6))));
  assert.deepEqual(clean(at(0,0)).shapes[0].points,[0,0,.4,.4]);
});

test('a public place has strangers in it unless the story says it is empty',()=>{
  assert.deepEqual(strangersFor('Mall checkout','Christmas Eve rush'),{count:6,activity:'walk'});assert.equal(strangersFor('Jeepney stop','Too late at the curb').activity,'stand');assert.equal(strangersFor('Christmas street').count,3);
  for(const [place,words] of [['Closed checkout',''],['Jeepney stop','Alone at the stop'],['Jeepney stop','Dread at the empty stop'],['Palengke','Walang tao'],['Home dining table',''],[undefined,'']])assert.equal(strangersFor(place,words),null,place);
});
test('strangers stand behind everything, on the ground, and the shot\'s own word wins',()=>{
  const at=(crowd,strangers,style=storytime,t=1)=>flatten(buildStage(stage({environment:'stage',...(crowd?{crowd}:{})}),{...designs([]),strangers},style,t,4,[],720,1280).nodes),people=nodes=>nodes.filter(({n,z})=>n.kind==='art'&&Math.abs(z+.004)<1e-9),six={count:6,activity:'walk'};
  const none=people(at()).length,auto=people(at(null,six));assert.equal(none,0);assert.ok(auto.length>=6*5);
  assert.equal(people(at({count:0,activity:'walk'},six)).length,0);assert.equal(people(at({count:30,activity:'stand'})).length/people(at({count:1,activity:'stand'})).length,8,'more would only hide one another');
  assert.equal(at(null,six,'plain').length,at(null,undefined,'plain').length,'the plain figures keep the pictures they had');
  assert.notDeepEqual(auto.map(p=>p.m[4]),people(at(null,six,storytime,2)).map(p=>p.m[4]),'walkers move');
  assert.equal(validateStage(stage({crowd:{count:0,activity:'walk'}}),{characterIds:['a'],seconds:4}).crowd.count,0);
});

test('strangers are seen in front of a place with every detail it can have',()=>{
  const wall=[r('#446655',-20,-12,20,18),r('#885544',-20,-12,20,0),...Array.from({length:58},(_,i)=>r('#aa8844',-3+i*.1,5,-2.9+i*.1,6))],place={id:'place-m',name:'Mall checkout',shapes:wall};
  const nodes=flatten(build(stage({environment:'stage',place:'place-m',time:'night',crowd:{count:6,activity:'walk'}}),[place]).nodes),z=Math.min(...nodes.filter(({n})=>n.kind==='art').map(q=>q.z));
  assert.equal(z,-.004);assert.ok(nodes.filter(({n,z:at})=>n.kind!=='art'&&at<0).every(q=>q.z<z),'nothing of the place is drawn over them');
});
