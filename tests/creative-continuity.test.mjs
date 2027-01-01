import test from 'node:test';
import assert from 'node:assert/strict';
import {continuityLedger,sceneRevisionImpact,identityRevisionImpact,dependentScenesAfterPropChange} from '../app/shared/creative-continuity.mjs';

test('continuity record follows saved IDs and catches conflicting copies in one shot',()=>{
  const shot={id:'q1',characterIds:['nico'],objectIds:['cup'],stage:{props:[{instance:'cup-1',model:'cup',holder:'nico'}]}};
  const draft={scenes:[{environment:'Home',production:{id:'scene-1',shots:[shot,{...shot,id:'q2'}]}}]};
  const good=continuityLedger(draft);
  assert.equal(good.problems.length,0);
  assert.deepEqual(good.shots.map(s=>s.shotId),['q1','q2']);
  assert.deepEqual(good.shots[0].instances,[{id:'cup-1',model:'cup',holder:'nico'}]);
  const duplicate={...shot,stage:{props:[...shot.stage.props,{instance:'cup-1',model:'cup',holder:'mara'}]}};
  assert.match(continuityLedger({scenes:[{...draft.scenes[0],production:{id:'scene-1',shots:[duplicate]}}]}).problems[0].text,/appears more than once/);
});

test('holder changes are recorded and a visible pickup explains the cut',()=>{
  const prop=holder=>({instance:'cup-1',model:'cup',holder});
  const first=actions=>({id:'q1',stage:{props:[prop(null)],actions}});
  const second={id:'q2',stage:{props:[prop('nico')],actions:[]}};
  const film=shots=>({scenes:[{environment:'Home',production:{id:'s',shots}}]});
  assert.equal(continuityLedger(film([first([]),second])).transitions[0].explained,false);
  assert.equal(continuityLedger(film([first([{kind:'pickup',object:'cup-1',subject:'nico'}]),second])).transitions[0].explained,true);
});

test('scene impact names later shots sharing explicit prop instances',()=>{
  const shot=(id,instance)=>({id,stage:{props:[{instance,model:'cup',holder:null}]}});
  const draft={scenes:[
    {production:{id:'s1',shots:[shot('a','cup-1'),shot('b','cup-2')]}},
    {production:{id:'s2',shots:[shot('c','cup-1'),shot('d','cup-3')]}}
  ]};
  assert.deepEqual(sceneRevisionImpact(draft,'s1'),{direct:['a','b'],review:['c']});
});

test('identity impact selects only shots that reference the identity',()=>{
  const draft={scenes:[{environment:'Home',production:{id:'s',shots:[
    {id:'a',characterIds:['nico'],objectIds:[],stage:{props:[]}},
    {id:'b',characterIds:[],objectIds:['cup'],stage:{props:[]}},
    {id:'c',characterIds:[],objectIds:[],stage:{props:[]}}
  ]}}]};
  assert.deepEqual(identityRevisionImpact(draft,'nico'),[{sceneId:'s',shotId:'a'}]);
  assert.deepEqual(identityRevisionImpact(draft,'cup'),[{sceneId:'s',shotId:'b'}]);
});

test('a carried object keeps its identity and holder history across scenes',()=>{
  const shot=(id,model,holder,actions=[])=>({id,stage:{props:[{instance:'bag-1',model,holder}],actions}});
  const film=second=>({scenes:[
    {production:{id:'arrival',shots:[shot('a','bag','nanay')]}},
    {production:{id:'home',shots:[second]}}
  ]});
  const changed=continuityLedger(film(shot('b','bag','nico')));
  assert.equal(changed.problems.length,0);
  assert.deepEqual(changed.transitions.map(x=>[x.fromSceneId,x.sceneId,x.from,x.to,x.explained]),[['arrival','home','nanay','nico',false]]);
  const wrong=continuityLedger(film(shot('b','bicycle','nico')));
  assert.match(wrong.problems[0].text,/Keep one object identity across the film/);
});

test('only later scenes reusing a changed prop instance become dependencies',()=>{
  const shot=(id,instance,holder)=>({id,stage:{props:[{instance,model:'bag',holder}]}});
  const before={scenes:[
    {production:{id:'a',shots:[shot('a1','bag-1','nanay')]}},
    {production:{id:'b',shots:[shot('b1','bag-1','nanay')]}},
    {production:{id:'c',shots:[shot('c1','cup-1','nico')]}}
  ]};
  const after=structuredClone(before);after.scenes[0].production.shots[0].stage.props[0].holder='nico';
  assert.deepEqual(dependentScenesAfterPropChange(before,after),['b']);
  assert.deepEqual(dependentScenesAfterPropChange(before,before),[]);
});

test('environment identity impact includes every shot in that place only',()=>{
  const draft={environments:[{name:'Home',identity:{id:'home-id'}},{name:'Market',identity:{id:'market-id'}}],scenes:[
    {environment:'Home',production:{id:'s1',shots:[{id:'a'},{id:'b'}]}},
    {environment:'Market',production:{id:'s2',shots:[{id:'c'}]}}
  ]};
  assert.deepEqual(identityRevisionImpact(draft,'home-id'),[{sceneId:'s1',shotId:'a'},{sceneId:'s1',shotId:'b'}]);
  assert.deepEqual(identityRevisionImpact(draft,'market-id'),[{sceneId:'s2',shotId:'c'}]);
});
test('unique legacy prop models get a derived identity, while repeated copies need review',()=>{
  const film=props=>({scenes:[
    {production:{id:'a',shots:[{id:'first',stage:{props:[{model:'bag',holder:'nanay'}]}}]}},
    {production:{id:'b',shots:[{id:'second',stage:{props}}]}}
  ]});
  const unique=continuityLedger(film([{model:'bag',holder:'nico'}]));
  assert.equal(unique.transitions.length,1);
  assert.equal(unique.transitions[0].instance,'inferred:model:bag');
  assert.equal(unique.untracked.length,0);
  const copies=continuityLedger(film([{model:'bag',holder:'nico'},{model:'bag',holder:'mara'}]));
  assert.equal(copies.untracked.length,2);
});
