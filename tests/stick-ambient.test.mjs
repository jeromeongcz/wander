import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ambientNodes} from '../app/shared/stick/ambient.mjs';
import {cleanModels} from '../app/shared/stick/models.mjs';
import {buildStage,styles} from '../app/shared/stick/build.mjs';

const none={characters:[],models:[],movements:[],effects:[]};
const build=(extra,t,designs=none,style=styles[0])=>JSON.stringify(buildStage({environment:'village',effect:'none',camera:'static',actors:[],actions:[],props:[],...extra},designs,style,t,4,[],640,360).nodes);
const view={x:0,y:2,zoom:60},calm={life:'gentle',wind:0,seed:1};

test('every built-in setting lives when gentle and holds when still',()=>{
  for(const environment of ['village','room','forest','school','stage'])for(const style of styles){
    assert.notEqual(build({environment},0,none,style),build({environment},1.3,none,style),environment+style);
    assert.equal(build({environment,life:'still'},0,none,style),build({environment,life:'still'},1.3,none,style),environment+style);
  }
});
test('lively moves more than gentle, and far shapes follow the camera',()=>{
  const nodes=[{kind:'group',x:0,y:0,rot:0,scale:1,z:0,ambient:'bob',children:[]}];
  const moved=life=>Math.abs(ambientNodes(nodes,1,{...calm,life},view)[0].y);
  assert.ok(moved('lively')>moved('gentle'));assert.equal(moved('still'),0);
  const [near,far]=ambientNodes([0,1].map(depth=>({kind:'oval',x:0,y:0,depth})),0,calm,{...view,x:5});
  assert.ok(far.x>near.x);
});
test('untagged shapes such as ground and feet never move, and rain sways harder',()=>{
  const ground={kind:'oval',x:1,y:0};
  assert.equal(ambientNodes([ground],3,{...calm,life:'lively'},view)[0],ground);
  const tree=[{kind:'group',rot:0,x:0,y:0,ambient:'sway',children:[]}];
  assert.ok(Math.abs(ambientNodes(tree,1,{...calm,wind:1},view)[0].rot)>Math.abs(ambientNodes(tree,1,calm,view)[0].rot));
});
test('an AI shape keeps its motion tag and moves',()=>{
  const models=cleanModels([{id:'m',shapes:[{type:'ellipse',color:'#ff0000',points:[0,1,1,1],ambient:'bob',depth:.5}]}]);
  assert.equal(models[0].shapes[0].ambient,'bob');
  const draw=t=>build({props:[{model:'m',x:0,y:0,scale:1,front:false}]},t,{...none,models});
  assert.notEqual(draw(0),draw(.6));
});
