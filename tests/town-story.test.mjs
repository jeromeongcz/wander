import assert from 'node:assert/strict';
import test from 'node:test';
import {builtInWorlds} from '../app/shared/worlds/world.mjs';
import {coveredByTown,placesIn,spotFor,townShot} from '../app/shared/worlds/spots.mjs';
import {townCamera,townCutouts,townStick} from '../app/shared/stick3d/town.mjs';
import {settingsInput} from '../app/server/creative/schema.mjs';
import {stickProject} from './helpers/stick-project.mjs';
import {narrativePrompt} from '../app/server/creative/staged.mjs';
import {configDefault} from '../app/shared/creative.ts';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';

const places=placesIn(builtInWorlds[0].world),kitchen=places.find(p=>p.key==='kitchen'),town={id:'built-in-isidro',at:kitchen};
test('a scene is played where its setting says, or keeps its own setting',()=>{
  assert.equal(spotFor('Family kitchen at night',places),'kitchen');
  assert.equal(spotFor('Bus terminal',places),'terminal');
  assert.equal(spotFor('Shopping mall',places),null);
  assert.equal(spotFor('School exterior',places),'school');
  assert.equal(spotFor('Market outside',places),'market');
  assert.equal(spotFor('Hospital room',places),null);
});
test('environments the town has need no drawing',()=>{
  const env=(id,name)=>({identity:{id},name}),draft={environments:[env('a','Kitchen'),env('b','Shopping mall'),env('c','Market')],scenes:[{environment:'Kitchen',production:{id:'s1'}},{environment:'Market',production:{id:'s2'}}]};
  assert.deepEqual([...coveredByTown(draft,{},places)],['place-a','place-c']);
  assert.deepEqual([...coveredByTown(draft,{townSpots:{s2:'own'}},places)],['place-a']);
  assert.deepEqual([...coveredByTown(draft,{townSpots:{s2:'no-such-place'}},places)],['place-a']);
});
test('indoors the camera stays within the cutaway and the room keeps its own furniture',()=>{
  const cam=townCamera(town,{position:[0,1.6,8],target:[0,1.1,0],fov:40},0);
  assert.ok(cam.position[2]<=kitchen.front+5.5+1e-9&&cam.fov>40);
  const things=[{id:'prop0',thing:'t',position:[1,0,0]},{id:'prop1',thing:'t',of:'lia',position:[1,0,0]},{id:'prop2',thing:'b',position:[9,0,0]}];
  const left=townCutouts(town,things,{models:[{id:'t',name:'Dining table'},{id:'b',name:'Paper bag'}]},{},0);
  assert.deepEqual(left.map(c=>c.id),['prop1','prop2']);
  assert.ok(left[1].position[0]<=kitchen.half);
});
test('the story keeps its town and its chosen places',()=>{
  const base={renderingStyle:'Cinematic Cartoon 3D',genre:['Drama'],style:'Painterly',language:'Filipino',mode:'Automatic',dialogue:true,captions:true,sceneCount:4,sources:[],duration:60,quality:'Draft'};
  const out=settingsInput({...base,town:'built-in-isidro',townSpots:{s1:'market'}});
  assert.equal(out.town,'built-in-isidro');assert.equal(out.townSpots.s1,'market');
});

test('a story in a town: every shot knows its place, moving the staging requires approval again',async t=>{
  const f=await stickProject(t),base=`/projects/${f.id}/sequences`;await f.compose();
  await f.ok(base+'/artwork-style',{world3d:'Soft Studio 3D',town:'built-in-isidro'});
  let sheet=await f.ok(base);
  assert.equal(sheet.town,'built-in-isidro');assert.equal(sheet.approvals.compose,false);
  const [scene]=sheet.townScenes;
  const wrong=await f.call(base+'/artwork-style',{spot:{scene:scene.id,place:'nonexistent'}});
  assert.equal(wrong.status,400);
  const shot=async()=>(await f.ok(base+'/preview',{all:true,fps:30,visualOnly:true})).shots[0].stick;
  await f.ok(base+'/artwork-style',{spot:{scene:scene.id,place:'market'}});
  assert.equal((await shot()).town.at.key,'market');
  await f.ok(base+'/artwork-style',{spot:{scene:scene.id,place:'own'}});
  assert.equal((await shot()).town,undefined);
  // A room the town has is never drawn, so it is not listed as missing; one that keeps its own setting is.
  const places=async()=>(await f.ok(base)).stickThings.filter(x=>x.id.startsWith('place-')).length;
  assert.equal(await places(),1);
  await f.ok(base+'/artwork-style',{spot:{scene:scene.id,place:'market'}});assert.equal(await places(),0);
  await f.ok(base+'/artwork-style',{town:''});
  sheet=await f.ok(base);assert.equal(sheet.town,'');assert.equal((await shot()).town,undefined);
});

test('a town shot knows who walks in, who mends the sink and who rides',()=>{
  const places=placesIn(builtInWorlds[0].world),a={id:'s1',environment:'Market'},b={id:'s2',environment:'Old wooden house kitchen',narration:'the leaking faucet'},sceneOf=new Map([['1',a],['2',b],['3',a]]);
  const shots=[{id:'1',title:'Ride',fields:{Objective:'Noel is seen seated in the tricycle; Lia watches.'},stage:{actors:[],objects:[{id:'t',model:'m'}]}},
    {id:'2',title:'Sink',stage:{actors:[{id:'l',x:3}],actions:[{subject:'n',kind:'fix'}]}},{id:'3',title:'A knock on the door',stage:{actors:[]}}];
  const town={places},cast=[{id:'l',name:'Lia'},{id:'n',name:'Noel'}],at=i=>townShot(shots,i,sceneOf,town,cast,[{id:'m',name:'Tricycle'}]);
  assert.deepEqual(at(0).ride,{actor:'n',object:'t'});
  assert.deepEqual([at(1).at.key,at(1).enter,at(1).arrive,at(1).sink],['old-kitchen',true,['l'],'n']);
  assert.equal(at(2).at.key,'market');
});

test('an in-use town is protected; a missing town blocks rendering but can be replaced',async t=>{
  const f=await stickProject(t),base=`/projects/${f.id}/sequences`,copy=await f.ok('/worlds',{from:'built-in-isidro'},201);
  await f.ok(base+'/artwork-style',{world3d:'Soft Studio 3D',town:copy.id,spot:{scene:f.sceneId,place:'market'}});
  const response=await fetch(f.url+'/api/worlds/'+copy.id,{method:'DELETE',headers:{'x-wanderer':'1'}});
  assert.equal(response.status,409);
  const preview=()=>f.call(base+'/preview',{all:true,fps:30,visualOnly:true});
  assert.equal((await preview()).body.shots[0].stick.town.at.key,'market');
  // Simulate an older workspace whose selected town was already removed.
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  try{db.prepare('DELETE FROM story_worlds WHERE id=?').run(copy.id);}finally{db.close();}
  const missing=await preview();assert.equal(missing.status,409);assert.match(missing.body.error,/world is missing/);
  const sheet=await f.ok(base);assert.equal(sheet.town,copy.id);assert.match(sheet.townProblem,/missing/);
  await f.ok(base+'/artwork-style',{town:'built-in-isidro',spot:{scene:f.sceneId,place:'market'}});
  assert.equal((await preview()).body.shots[0].stick.town.at.key,'market');
});

test('the writer and the shot planner are told about the town that was chosen',()=>{
  const p={premise:'p',kind:'Story',title:'',format:'9:16'};
  const write=town=>narrativePrompt(p,{...configDefault,duration:60,...(town?{town}:{})});
  assert.match(write('built-in-isidro'),/one 3D town with these places: Kitchen/);assert.doesNotMatch(write(),/one 3D town/);
});

test('the camera does what the shot is for',()=>{
  const town={at:{key:'market'}},cam={position:[0,1.6,9],target:[0,1.4,2],fov:40},actors=[{id:'a',x:1,z:2}];
  const at=(intent,time,more={})=>townCamera(town,cam,2.4,{stage:{intent,camera:'push',...more},actors,seconds:6,time});
  assert.deepEqual(at('hold',5).position,cam.position);
  assert.ok(at('establish',0).position[2]>cam.position[2]);
  assert.ok(at('confront',3).position[1]<cam.position[1]-.3);
  assert.ok(at('discover',5,{props:[{holder:'a'}]}).target[1]<1.1);
  assert.ok(at('react',3).position[2]<at(undefined,3).position[2]);
});

test('whoever sweeps is shown down to the floor',()=>{
  const cam={position:[0,1.6,6],target:[0,1.6,2],fov:40};
  const shown=townCamera({at:{key:'market'}},cam,2.4,{stage:{actions:[{subject:'a',kind:'sweep'}]},actors:[{id:'a',x:2,z:2}],seconds:5,time:3});
  assert.deepEqual([shown.target,shown.position[2]],[[2,.95,2],7.6]);
});

test('a project blocks removal of its world until it is detached',async t=>{
  const f=await stickProject(t),base=`/projects/${f.id}/sequences`;
  const copy=await f.ok('/worlds',{from:'built-in-isidro'},201);
  const remove=()=>fetch(f.url+'/api/worlds/'+copy.id,{method:'DELETE',headers:{'x-wanderer':'1'}});
  await f.ok(base+'/artwork-style',{town:copy.id,world3d:'Soft Studio 3D'});
  const denied=await remove();
  assert.equal(denied.status,409);
  assert.match(await denied.text(),/Grove/);
  assert.equal((await f.ok(base)).town,copy.id);
  await f.ok(base+'/artwork-style',{town:''});
  assert.equal((await remove()).status,200);
});

test('vehicle blocking seats the named driver rather than someone mentioned earlier',()=>{
  const cast=[{id:'lia',name:'Lia'},{id:'noel',name:'Noel (Kuya)'}],models=[{id:'trike',name:'Tricycle'}];
  const stage={actors:[{id:'lia',x:-1}],objects:[{id:'t',model:'trike',x:0}],actions:[{kind:'drive',subject:'t',targetX:3}]};
  const shots=[{id:'shot',stage,fields:{Objective:'Lia watches as Noel (Kuya) is driving the tricycle.'}}];
  const sceneOf=new Map([['shot',{environment:'Market'}]]),town=townShot(shots,0,sceneOf,{places},cast,models);
  assert.deepEqual(town.ride,{actor:'noel',object:'t',driver:true});
  const staged=townStick({stage,town,designs:{models}}).stage;
  assert.deepEqual(staged.objects[0].riders,[{actor:'noel',seat:0}]);
  assert.deepEqual(staged.actors.map(a=>a.id),['lia','noel']);
});
